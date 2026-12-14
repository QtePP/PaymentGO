"""Check the Windows release without starting Windows executables."""
import hashlib
import io
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
import zipfile
import zlib

HERE = Path(__file__).resolve().parent
LOCK = json.loads((HERE / "versions.lock.json").read_text())
MACHINES = {"x64": 0x8664, "arm64": 0xAA64, "x86": 0x014C}
# Microsoft.NET.HostModel v6 single-file header marker. A different format requires a new reader.
BUNDLE = bytes.fromhex("8b1202b96a612038727b930214d7a03213f5b9e6efae3318ee3b2dce24b36aae")


def check(condition, message):
    if not condition:
        raise ValueError(message)


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def digest(path):
    result = hashlib.sha256()
    with open(path, "rb") as stream:
        for chunk in iter(lambda: stream.read(1048576), b""):
            result.update(chunk)
    return result.hexdigest()


def image(blob, arch, gui=False):
    check(blob[:2] == b"MZ", "Windows 可执行文件头缺失")
    offset = struct.unpack_from("<I", blob, 0x3C)[0]
    signature, machine = struct.unpack_from("<4sH", blob, offset)
    check(signature == b"PE\0\0" and machine == MACHINES[arch], "处理器架构不符 " + arch)
    if gui:
        subsystem = struct.unpack_from("<H", blob, offset + 24 + 68)[0]
        check(subsystem == 2, "不是 Windows GUI")


def string(reader):
    length = 0
    for shift in range(0, 35, 7):
        part = reader.read(1)[0]
        length |= (part & 127) << shift
        if part < 128:
            return reader.read(length).decode("utf-8")
    raise ValueError("无效的程序集名称")


def contents(blob):
    marker = blob.index(BUNDLE)
    header = struct.unpack_from("<Q", blob, marker - 8)[0]
    stream = io.BytesIO(blob[header:])
    major, minor, count = struct.unpack("<III", stream.read(12))
    check((major, minor) == (6, 0) and 0 < count < 2000, "不支持的 .NET 归档格式")
    string(stream)
    stream.read(40)
    for _ in range(count):
        offset, size, packed, _kind = struct.unpack("<QQQB", stream.read(25))
        name = string(stream).replace("\\", "/")
        check(offset + (packed or size) <= header, "文件越界 " + name)
        raw = blob[offset:offset + (packed or size)]
        payload = zlib.decompress(raw, -15) if packed else raw
        check(len(payload) == size, "解压长度不符 " + name)
        yield name, payload


def verify_shell(path, arch, html=None):
    blob = path.read_bytes()
    image(blob, arch, True)
    name = "PaymentGo" if html is not None else "PaymentGo-DSH"
    required = {name + ".dll", name + ".runtimeconfig.json", "System.Windows.Forms.dll",
                "Microsoft.Web.WebView2.WinForms.dll", "Microsoft.Web.WebView2.Core.dll",
                "runtimes/win-" + arch + "/native/WebView2Loader.dll"}
    for key, data in contents(blob):
        required.discard(key)
        check(not key.endswith("Microsoft.Web.WebView2.Wpf.dll"), "意外引用 WPF 控件")
        if key.endswith("/WebView2Loader.dll"):
            image(data, arch)
            check(sha(data) == LOCK["binaries"]["win-" + arch + "/WebView2Loader.dll"], "Loader 哈希不符")
        if key == name + ".dll" and html is not None:
            check(html.read_bytes() in data, "EXE 中的工作台与前端构建不一致")
        if key == name + ".runtimeconfig.json":
            versions = json.loads(data)["runtimeOptions"]["includedFrameworks"]
            check(all(v["version"] == LOCK["dotnet"] for v in versions), ".NET 版本不符")
    check(not required, f"缺少内容 {required}")


def verify_setup(setup, binary, notice):
    image(setup.read_bytes(), "x86", True)  # NSIS Unicode bootstrapper, payload is native 64-bit.
    tool = os.environ.get("SEVENZIP") or shutil.which("7zz") or shutil.which("7z")
    check(tool, "需要 7zz 或 7z 验证实际安装内容")
    with tempfile.TemporaryDirectory(prefix="pg-setup-") as temp:
        subprocess.run([tool, "x", str(setup), "-o" + temp, "-y"], check=True, stdout=subprocess.DEVNULL)
        check(digest(Path(temp) / "PaymentGo.new") == digest(binary), "安装包主程序不符")
        check(digest(Path(temp) / "NOTICE.txt") == digest(notice), "安装包许可说明不符")
        image((Path(temp) / "Uninstall.exe").read_bytes(), "x86", True)


def verify_zip(path):
    with zipfile.ZipFile(path) as archive:
        names = set(archive.namelist())
        check(len(names) == len(archive.infolist()) == len({name.lower() for name in names}), "压缩包文件名冲突")
        root = path.stem + "/"
        manifest = root + "SHA256SUMS.txt"
        expected = set()
        for line in archive.read(manifest).decode().splitlines():
            fingerprint, relative = line.split("  ", 1)
            filename = root + relative
            check(filename in names and sha(archive.read(filename)) == fingerprint, "归档不符 " + relative)
            expected.add(filename)
        check(names == expected | {manifest}, "压缩包存在未登记文件")
        return len(expected)


def release(folder, source):
    """Compare a handoff against the requested local page and the recorded inventory."""
    seen = set()
    for line in (folder / "SHA256SUMS.txt").read_text().splitlines():
        fingerprint, name = line.split("  ", 1)
        check(Path(name).name == name and name not in seen and not (folder / name).is_symlink(), "文件清单无效")
        check(digest(folder / name) == fingerprint, "文件哈希不符 " + name)
        seen.add(name)
    check({"build.json", "versions.lock.json", "NOTICE.txt"}.issubset(seen), "缺少应用元数据")
    info = json.loads((folder / "build.json").read_text())
    check(info["pageSHA256"] == digest(source), "当前交付物和工作台的版本不同")
    check(json.loads((folder / "versions.lock.json").read_text()) == LOCK, "版本清单不符")
    for arch in info["architectures"]:
        check(arch in {"x64", "arm64"}, "目标处理器无效")
        label = "x64" if arch == "x64" else "ARM64"
        app = folder / f"PaymentGo-{label}.exe"
        setup = folder / f"PaymentGo-Setup-{label}.exe"
        check(app.name in seen and setup.name in seen, "缺少程序或安装包")
        verify_shell(app, arch, source)
        verify_setup(setup, app, folder / "NOTICE.txt")
        if info["bundledSdkPreview"]:
            archive = folder / f"PaymentGo-DSH-{label}.zip"
            check(archive.name in seen, "缺少 SDK 联调包")
            count = verify_zip(archive)
            prefix = archive.stem + "/"
            with zipfile.ZipFile(archive) as bundle, tempfile.TemporaryDirectory(prefix="pg-review-") as temp:
                check(bundle.read(prefix + "workbench/dist/PaymentGo.html") == source.read_bytes(), "SDK 页面不符")
                for relative in ("logic/hiboard.mjs", "host/trace-tools.mjs", "tablet/geometry.json", "tablet/observe.mjs"):
                    check(bundle.read(prefix + "workbench/" + relative) == (HERE.parent / relative).read_bytes(),
                          "联调包的负一屏模块不符 " + relative)
                binary = Path(temp) / "PaymentGo-DSH.exe"
                binary.write_bytes(bundle.read(prefix + binary.name))
                verify_shell(binary, arch)
                check(sha(bundle.read(prefix + "node/node.exe")) == LOCK["binaries"]["win-" + arch + "/node.exe"],
                      "SDK Node 不符")
            print(f"{arch}: {count} 个 SDK 联调内容已核对。")
    print("已校验", len(seen), "项，工作台", digest(source))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=HERE / "dist")
    parser.add_argument("--html", type=Path, default=HERE / "../dist/PaymentGo.html")
    options = parser.parse_args()
    release(options.out, options.html)
