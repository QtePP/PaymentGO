"""Turn existing, verified DSH ZIPs into side-by-side, current-user NSIS installations."""
import argparse
import concurrent.futures
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
from zipfile import ZipFile

from verify import HERE, LOCK, check, digest, image, sha, verify_shell, verify_zip

CODE = HERE / "installer"
GO = os.environ.get("GO") or shutil.which("go")
NSIS = os.environ.get("MAKENSIS") or shutil.which("makensis")
SEVEN = os.environ.get("SEVENZIP") or shutil.which("7zz") or shutil.which("7z")
GO_VERSION = "go1.26.12"


def inputs(folder, label):
    sha_list = {}
    for line in (folder / "SHA256SUMS.txt").read_text().splitlines():
        value, name = line.split("  ", 1)
        check(name not in sha_list, "交付清单重复")
        sha_list[name] = value
    source = folder / f"PaymentGo-DSH-{label}.zip"
    for p in (source, folder / "build.json", folder / "NOTICE.txt", folder / "versions.lock.json"):
        check(not p.is_symlink() and digest(p) == sha_list[p.name], "交付文件已改变 " + p.name)
    info = json.loads((folder / "build.json").read_text())
    check(json.loads((folder / "versions.lock.json").read_text()) == LOCK, "版本清单不符")
    check(label.lower() in info["architectures"] and info["bundledSdkPreview"], "未构建此架构的联调包")
    fingerprint = sha_list[source.name]
    entry = source.stem + "/"
    with ZipFile(source) as bundle:
        files = len(bundle.infolist()) - 1
        unpacked = sum(item.file_size for item in bundle.infolist())
        inventory = sha(bundle.read(entry + "SHA256SUMS.txt"))
        page_hash = sha(bundle.read(entry + "workbench/dist/PaymentGo.html"))
        check(page_hash == info["pageSHA256"], "联调包中的 HTML 与构建记录不符")
    return source, {
        "build": label + "-" + fingerprint[:12],
        "archiveSHA256": fingerprint, "inventorySHA256": inventory, "files": files,
        "pageSHA256": page_hash, "bytesUnpacked": unpacked,
        "node": LOCK["node"], "dsh": LOCK["dsh"], "go": GO_VERSION,
        "enterpriseSigned": False, "windowsInstallTested": False,
    }


def verify_installer(path, label, metadata, notices, work):
    """Independently extract and compare the installer payload, helper, native dependencies and shell."""
    check(digest(path) == metadata["setupSHA256"], "安装程序摘要不符")
    image(path.read_bytes(), "x86", True)
    extracted = work / "nsis"
    subprocess.run([SEVEN, "x", str(path), "-o" + str(extracted), "-y"],
                   check=True, stdout=subprocess.DEVNULL)
    payload = extracted / "$PLUGINSDIR"
    check(digest(payload / "InstallerNotices.txt") == digest(notices), "安装程序许可说明不符")
    image((extracted / "Uninstall.exe").read_bytes(), "x86", True)
    arch = label.lower()
    checker = (payload / "InstallCheck.exe").read_bytes()
    image(checker, arch)
    check(sha(checker) == metadata["helperSHA256"], "安装程序校验工具不符")
    for field in ("archiveSHA256", "inventorySHA256"):
        check(metadata[field].encode() in checker, "缺少构建锁定摘要 " + field)
    source = work / f"PaymentGo-DSH-{label}.zip"
    (payload / "PaymentGo.zip").rename(source)
    check(digest(source) == metadata["archiveSHA256"], "安装资源与已验证 ZIP 不一致")
    check(verify_zip(source) == metadata["files"], "文件计数不符")
    with ZipFile(source) as bundle:
        prefix = source.stem + "/"
        exe = work / "PaymentGo-DSH.exe"
        exe.write_bytes(bundle.read(prefix + exe.name))
        verify_shell(exe, arch)
        check(sha(bundle.read(prefix + "node/node.exe")) == LOCK["binaries"]["win-" + arch + "/node.exe"],
              "Node 摘要不符")
        check(sha(bundle.read(prefix + "workbench/dist/PaymentGo.html")) == metadata["pageSHA256"],
              "前端资源不符")
    print(f"{label} · 已核对 NSIS 来源、{metadata['files']} 个文件、随包 Node 及工作台。", flush=True)


def helper(cache, source, label, meta, target):
    check(GO and NSIS, "请提供 Go 和 NSIS")
    go_env = dict(os.environ, CGO_ENABLED="0", GOWORK="off", GOTOOLCHAIN="local", GOPROXY="off",
                  GOCACHE=str(cache / "go-cache"), GOFLAGS="", PG_SETUP_PAYLOAD=str(source))
    go_env.pop("GOOS", None)
    go_env.pop("GOARCH", None)
    go_env.pop("GOEXPERIMENT", None)
    version = subprocess.check_output([GO, "env", "GOVERSION"], text=True, cwd=CODE, env=go_env).strip()
    check(version == GO_VERSION, "需要锁定版本 " + GO_VERSION)
    flags = (f"-X main.archiveHash={meta['archiveSHA256']} -X main.manifestHash={meta['inventorySHA256']} "
             f"-X main.arch={label}")
    # Run host-native file handling tests, including the actual ZIP. Never execute Windows artifacts.
    test_flags = flags.replace("main.", "paymentgo.local/windows-installer.")
    subprocess.run([GO, "test", "-count=1", "-v", "-ldflags", test_flags, "."], cwd=CODE, env=go_env, check=True)
    go_env.update(GOOS="windows", GOARCH="amd64" if label == "x64" else "arm64")
    subprocess.run([GO, "build", "-trimpath", "-buildvcs=false", "-ldflags", "-s -w " + flags,
                    "-o", str(target), "."], cwd=CODE, env=go_env, check=True)


def one(args, cache, stage, label, notices):
    source, meta = inputs(args.release, label)
    work = stage / label
    work.mkdir()
    name = f"PaymentGo-DSH-Setup-{label}.exe"
    if args.verify_only:
        report = args.out / "setup.json"
        stored = json.loads(report.read_text())[label]
        check(all(stored.get(k) == v for k, v in meta.items()), "安装程序与当前联调 ZIP 版本不同")
        verify_installer(args.out / name, label, stored, notices, work)
        return stored
    target = stage / name
    checker = work / "InstallCheck.exe"
    helper(cache, source, label, meta, checker)
    subprocess.run([NSIS, "-V2", "-WX", "-DOUTPUT=" + str(target), "-DCHECKER=" + str(checker),
                    "-DNOTICES=" + str(notices), "-DPAYLOAD=" + str(source), "-DRELEASE=" + meta["build"],
                    "-DKIB=" + str(meta["bytesUnpacked"] // 1024), *(["-DARM64"] if label == "ARM64" else []),
                    "sdk.nsi"], cwd=CODE, check=True)
    meta.update(setupSHA256=digest(target), helperSHA256=digest(checker))
    verify_installer(target, label, meta, notices, work)
    return meta


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arch", choices=["x64", "arm64", "all"], default="x64")
    parser.add_argument("--release", type=Path, default=HERE / "dist")
    parser.add_argument("--out", type=Path)
    parser.add_argument("--cache", type=Path)
    parser.add_argument("--verify-only", action="store_true")
    args = parser.parse_args()
    args.release = args.release.resolve()
    args.out = (args.out or args.release / "with-sdk").resolve()
    check(args.out != args.release, "安装程序目录不能覆盖原交付目录")
    check(SEVEN, "请设置 7-Zip 路径")
    labels = ["x64", "ARM64"] if args.arch == "all" else ["ARM64" if args.arch == "arm64" else "x64"]
    with tempfile.TemporaryDirectory(prefix="pg-sdk-setup-") as temp:
        stage = Path(temp).resolve()
        cache = (args.cache or stage / "cache").resolve()
        cache.mkdir(parents=True, exist_ok=True)
        notice = stage / "NOTICE.txt"
        notice.write_bytes((args.release / "NOTICE.txt").read_bytes() +
                           b"\n\nGo runtime\n\n" + (HERE / "../../packaging/Go-LICENSE.txt").read_bytes())
        with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
            jobs = {label: executor.submit(one, args, cache, stage, label, notice) for label in labels}
            report = {label: task.result() for label, task in jobs.items()}
        if not args.verify_only:
            (stage / "setup.json").write_text(json.dumps(report, indent=2) + "\n")
            args.out.mkdir(parents=True, exist_ok=True)
            files = [p for p in sorted(stage.iterdir()) if p.is_file()]
            manifest = stage / "SHA256SUMS.txt"
            manifest.write_text("".join(digest(p) + "  " + p.name + "\n" for p in files))
            for p in files + [manifest]:
                shutil.move(str(p), str(args.out / p.name))
        for line in (args.out / "SHA256SUMS.txt").read_text().splitlines():
            expected, name = line.split("  ", 1)
            check(Path(name).name == name and digest(args.out / name) == expected, "安装程序清单不符")
        print("已验证", args.out)


if __name__ == "__main__":
    main()
