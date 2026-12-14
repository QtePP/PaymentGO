"""Rebuild the Windows SDK preview directory from locked Microsoft, Node and npm inputs."""
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import zipfile
from verify import HERE, LOCK, check, digest, image, verify_zip

ROOT = HERE.parent
SOURCES = [
    "server.mjs", "host/sdk.mjs", "host/trace-tools.mjs", "host/presentation.mjs", "host/rehearsal.mjs", "host/rehearsal.cordis.patch.yml",
    "logic/domain.mjs", "logic/hiboard.mjs", "logic/fixtures.mjs", "logic/knowledge.mjs", "logic/evidence.mjs", "logic/limits.mjs", "logic/device.mjs",
    "logic/workspaces.mjs", "logic/routing.mjs", "logic/portals.mjs", "control.mjs",
    "tablet/geometry.json", "tablet/observe.mjs",
    "team/worker.mjs", "team/fixture.mjs", "team/registry.mjs", "team/storage.mjs", "team/coordinator.mjs",
    "team/demo.mjs", "team/revise-demo.mjs", "team/README.md", "team/runtime.test.mjs",
]


def node_runtime(cache, arch, target):
    version = "v" + LOCK["node"]
    name = "node-" + version + "-win-" + arch
    path = cache / (name + ".zip")
    file_sha = LOCK["archives"][path.name]
    if not path.exists():
        url = "https://nodejs.org/dist/" + version + "/" + path.name
        partial = path.with_suffix(".pending")
        subprocess.run(["curl", "--proto", "=https", "--fail", "--show-error", "--silent",
                        "--retry", "2", "--max-time", "300", "-o", str(partial), url], check=True)
        check(digest(partial) == file_sha, "Node 归档校验失败")
        partial.replace(path)
    check(digest(path) == file_sha, "Node 归档校验失败")
    target.mkdir()
    with zipfile.ZipFile(path) as archive:
        for item in ("node.exe", "LICENSE"):
            (target / item).write_bytes(archive.read(name + "/" + item))
    node = target / "node.exe"
    check(digest(node) == LOCK["binaries"]["win-" + arch + "/node.exe"], "Node 二进制不符")
    image(node.read_bytes(), arch)


def npm_runtime(cache, arch, cwd):
    for filename in ("package.json", "package-lock.json"):
        shutil.copyfile(HERE / "runtime" / filename, cwd / filename)
    lock = json.loads((cwd / "package-lock.json").read_text())["packages"]
    for path, package in lock.items():
        if path:
            check(package["resolved"].startswith("https://registry.npmjs.org/") and
                  package["integrity"].startswith("sha512-"), "未锁定来源 " + path)
    npm = os.environ.get("NPM") or shutil.which("npm")
    check(npm, "请安装受支持的 npm 构建工具")
    npm_command = [npm]
    if os.environ.get("PG_BUILD_NODE"):
        cli = Path(npm).resolve()
        check(cli.suffix in (".js", ".cjs"), "请将 NPM 指向 npm-cli.js")
        npm_command = [os.environ["PG_BUILD_NODE"], str(cli)]
    args = [*npm_command, "ci", "--os=win32", "--cpu=" + arch, "--ignore-scripts", "--no-bin-links",
            "--omit=dev", "--include=optional", "--no-audit", "--no-fund",
            "--no-update-notifier", "--prefer-offline", "--cache", str(cache / "npm-cache")]
    subprocess.run(args, cwd=cwd, check=True)
    installed = json.loads((cwd / "node_modules/.package-lock.json").read_text())["packages"]
    for path, package in lock.items():
        if not path or ("os" in package and "win32" not in package["os"]) or (
                "cpu" in package and arch not in package["cpu"]) or "libc" in package:
            continue
        check(path in installed, "Windows 依赖缺失 " + path)
    for path, package in installed.items():
        original = lock[path]
        check(package["integrity"] == original["integrity"] and package["version"] == original["version"],
              "依赖不符 " + path)
        if original.get("os"):
            check("win32" in original["os"], "OS 不匹配 " + path)
        if original.get("cpu"):
            check(arch in original["cpu"], "架构不匹配 " + path)
    modules = cwd / "node_modules"
    for name in ("dsh", "dsh-sdk-client", "dsh-sdk-protocol", "dsh-llm", "dsh-tools", "dsh-session", "dsh-error"):
        value = json.loads((modules / "@deepseek-ai" / name / "package.json").read_text())["version"]
        check(value == LOCK["dsh"], "DSH 依赖版本不一致 " + name)
    for binary in (
        f"@koromix/koffi-win32-{arch}/win32_{arch}/koffi.node",
        f"@vscode/ripgrep-win32-{arch}/bin/rg.exe",
        f"@img/sharp-win32-{arch}/lib/sharp-win32-{arch}-0.35.5.node",
        f"node-pty/prebuilds/win32-{arch}/conpty.node",
        f"node-addon-require-builtin-win32-{arch}-msvc/prebuilt/win32-{arch}-msvc-napi-v9.node",
    ):
        image((modules / binary).read_bytes(), arch)
    return len(installed)


def checked_files(folder):
    unsafe = re.compile(r"(^|/)(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:[./]|$)|[<>:\"\\|?*\r\n]", re.I)
    for path in sorted(folder.rglob("*")):
        check(not path.is_symlink(), "不支持符号链接 " + str(path))
        if path.is_file():
            relative = path.relative_to(folder).as_posix()
            check(not unsafe.search(relative) and len(relative) < 207, "Windows 路径异常 " + relative)
            yield path, relative


def check_workspace_modules(work):
    """Use the build machine's Node to load the actual staged JavaScript without launching a server."""
    node = os.environ.get("PG_BUILD_NODE") or shutil.which("node")
    check(node, "请指定构建环境的 Node 路径")
    result = subprocess.run([node, "control.mjs", "route", "--question", "PG-233 游戏推荐点击"],
                            cwd=work, capture_output=True, check=True)
    route = json.loads(result.stdout.decode("utf-8"))["result"]
    check(route.get("reqId") == "PG-233" and route.get("caseId") == "C171 v1", "联调包无法按需求匹配游戏案例")
    subprocess.run([node, "--input-type=module", "-e",
                    "await import('./server.mjs'); await import('./host/trace-tools.mjs'); "
                    "await import('./team/coordinator.mjs'); await import('./tablet/observe.mjs')"],
                   cwd=work, check=True)


def build_archive(cache, destination, arch, binary, html):
    out = destination / ("PaymentGo-DSH-" + ("ARM64" if arch == "arm64" else "x64"))
    work = out / "workbench"
    (work / "dist").mkdir(parents=True)
    node_runtime(cache, arch, out / "node")
    count = npm_runtime(cache, arch, work)
    shutil.copyfile(binary, out / "PaymentGo-DSH.exe")
    shutil.copyfile(HERE / "tests/preview.mjs", out / "preview.mjs")
    (out / "Check.cmd").write_bytes(b'@echo off\r\n"%~dp0node\\node.exe" "%~dp0preview.mjs"\r\nexit /b %errorlevel%\r\n')
    (out / "Check-Team.cmd").write_bytes(b'@echo off\r\nsetlocal\r\nset "PAYMENTGO_DSH_SDK="\r\n"%~dp0node\\node.exe" "%~dp0workbench\\team\\revise-demo.mjs" --dsh\r\nexit /b %errorlevel%\r\n')
    shutil.copyfile(html, work / "dist/PaymentGo.html")
    for name in SOURCES:
        source = ROOT / name
        check(not source.is_symlink(), "源码需要是本地文件")
        (work / name).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source, work / name)
    check_workspace_modules(work)
    (out / "先读我.txt").write_text((HERE / "preview.txt").read_text(), encoding="utf-8-sig")
    shutil.copyfile(destination / "NOTICE.txt", out / "NOTICE.txt")
    shutil.copyfile(HERE / "versions.lock.json", out / "versions.lock.json")
    manifest = "".join(digest(path) + "  " + rel + "\n" for path, rel in checked_files(out))
    (out / "SHA256SUMS.txt").write_text(manifest)
    archive = out.with_suffix(".zip")
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=5) as z:
        for path, rel in checked_files(out):
            z.write(path, out.name + "/" + rel)
    total = verify_zip(archive)
    print(f"{arch}：已核对 {count} 个 npm 依赖及 {total} 个归档文件。", flush=True)
    return archive
