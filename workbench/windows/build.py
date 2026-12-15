"""Cross-publish self-contained WinForms shells and verify each package before handoff."""
import argparse
import concurrent.futures
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

from runtime_pack import build_archive
from verify import HERE, LOCK, check, digest, verify_shell, verify_setup

DOTNET = os.environ.get("DOTNET") or shutil.which("dotnet")
NUGET = "https://api.nuget.org/v3/index.json"
NSIS = os.environ.get("MAKENSIS") or shutil.which("makensis")


def run(args, **kwargs):
    return subprocess.run([str(x) for x in args], cwd=HERE, check=True, **kwargs)


def restore_and_publish(stage, arch, page, dsh):
    work = stage / (arch + ("-preview" if dsh else "-offline"))
    target = work / "published"
    options = [
        "PaymentGo.csproj", "-r", "win-" + arch,
        "-p:BaseIntermediateOutputPath=" + str(work / "obj") + os.sep,
        "-p:BaseOutputPath=" + str(work / "bin") + os.sep,
        "-p:UseDsh=" + ("true" if dsh else "false"),
        "-p:PageFile=" + str(page),
        "--disable-build-servers",
    ]
    run([DOTNET, "restore", *options, "--source", NUGET])
    packages = Path(os.environ["NUGET_PACKAGES"])
    verified = []
    for name, checksum in LOCK["nuget"].items():
        if ".win-" in name and (".win-" + arch + ".") not in name:
            continue
        source = next(packages.glob("*/*/" + name), None)
        actual = digest(source) if source else None
        if source is None:
            # The Windows SDK ships its own apphost/runtime packs; restore resolves them from
            # DOTNET_ROOT/packs instead of downloading a .nupkg into NUGET_PACKAGES.
            # Accept only a same-id/same-version SDK pack from the pinned SDK.
            root = os.environ.get("DOTNET_ROOT")
            pack = None
            if root and (Path(root) / "packs").is_dir():
                for candidate in (Path(root) / "packs").glob("*/*"):
                    if f"{candidate.parent.name.lower()}.{candidate.name}.nupkg" == name:
                        pack = candidate
                        break
            if pack is not None:
                print("SDK-bundled pack used: " + str(pack) + " for " + name)
                continue
            check(False,
                  "NuGet 锁定版本或摘要不符 " + name + " source=None sha=None"
                  + " sdk_packs=" + repr([str(p) for p in (Path(root) / "packs").glob("*/*")] if root else []))
        check(actual == checksum,
              "NuGet 锁定版本或摘要不符 " + name + " source=" + repr(str(source)) + " sha=" + repr(actual))
        verified.append(source)
    if not dsh:
        run([DOTNET, "nuget", "verify", "--all", *verified], stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    run([DOTNET, "publish", *options, "-c", "Release", "--no-restore", "--output", target, "-warnaserror"])
    file = target / ("PaymentGo-DSH.exe" if dsh else "PaymentGo.exe")
    verify_shell(file, arch, None if dsh else page)
    return file


def test_boundary(stage):
    temp = stage / "policy"
    run([DOTNET, "build", "tests/Policy.csproj", "-c", "Release",
         "-p:BaseIntermediateOutputPath=" + str(temp / "obj") + os.sep,
         "-p:BaseOutputPath=" + str(temp / "bin") + os.sep,
         "--source", NUGET, "--disable-build-servers"])
    wv = Path(os.environ["NUGET_PACKAGES"]) / "microsoft.web.webview2" / LOCK["webview2"]
    run([DOTNET, temp / "bin/Release/net10.0/Policy.dll", wv])


def write_notices(path, arch):
    packages = Path(os.environ["NUGET_PACKAGES"])
    framework = packages / ("microsoft.netcore.app.runtime.win-" + arch) / LOCK["dotnet"]
    desktop = packages / ("microsoft.windowsdesktop.app.runtime.win-" + arch) / LOCK["dotnet"]
    files = [
        ("Microsoft.Web.WebView2", packages / "microsoft.web.webview2" / LOCK["webview2"] / "LICENSE.txt"),
        (".NET Runtime", framework / "LICENSE.TXT"),
        ("Windows Desktop Runtime", desktop / "LICENSE"),
        ("Third-party notices for .NET", framework / "THIRD-PARTY-NOTICES.TXT"),
        ("NSIS", HERE / "../../packaging/NSIS-COPYING.txt"),
        ("Lucide", HERE / "../node_modules/lucide/LICENSE"),
        ("fflate", HERE / "../node_modules/fflate/LICENSE"),
    ]
    content = ["PaymentGo · Windows 演练版。应用与安装程序未企业签名。"]
    for label, source in files:
        content.extend([label, source.read_text(encoding="utf-8-sig")])
    path.write_text("\n\n".join(content) + "\n", encoding="utf-8-sig")


def publish(args, stage, cache):
    archs = ["x64", "arm64"] if args.arch == "all" else [args.arch]
    dest = stage / "release"
    dest.mkdir()
    page = stage / "PaymentGo.html"
    original = args.html.resolve()
    shutil.copyfile(original, page)
    source = page.read_text(encoding="utf-8")
    check('name="pg-host" content="offline"' in source, "请选择独立工作台单文件")
    check(source.lower().count("<iframe") <= 1 and ("<iframe" not in source.lower() or 'id="legacy-frame"' in source),
          "页面只允许一个本地 legacy-frame iframe")
    check(DOTNET and NSIS, "请设置 DOTNET 和 MAKENSIS")
    version = run([DOTNET, "--version"], capture_output=True, text=True).stdout.strip()
    check(version == LOCK["sdk"], "需要锁定版本的 .NET SDK " + LOCK["sdk"])
    targets = [(arch, False) for arch in archs]
    if args.with_sdk:
        targets += [(arch, True) for arch in archs]
    binaries = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        jobs = {k: pool.submit(restore_and_publish, stage, k[0], page, k[1]) for k in targets}
        for key in targets:
            binaries[key] = jobs[key].result()
    test_boundary(stage)
    notice = dest / "NOTICE.txt"
    write_notices(notice, archs[0])
    for arch in archs:
        label = "x64" if arch == "x64" else "ARM64"
        app = dest / f"PaymentGo-{label}.exe"
        setup = dest / f"PaymentGo-Setup-{label}.exe"
        shutil.copyfile(binaries[(arch, False)], app)
        run([NSIS, "-V2", "-WX", "-DOUTPUT=" + str(setup), "-DBINARY=" + str(app),
             "-DNOTICE=" + str(notice), *(["-DARM64"] if arch == "arm64" else []), "setup.nsi"])
        verify_setup(setup, app, notice)
        if args.with_sdk:
            build_archive(cache, dest, arch, binaries[(arch, True)], page)
    check(digest(original) == digest(page), "验证期间页面已更新，请基于同一快照重建")
    shutil.copyfile(HERE / "versions.lock.json", dest / "versions.lock.json")
    (dest / "build.json").write_text(json.dumps({
        "pageSHA256": digest(page), "architectures": archs, "bundledSdkPreview": args.with_sdk,
        "enterpriseSigned": False, "windowsRuntimeTested": False,
        "checks": ["dotnet-publish", "nuget-signature", "pin-sha256", "pe-and-bundle",
                   "native-loader", "html-resource", "policy", "nsis-extract"] +
                  (["node-archive", "npm-lock", "native-dependencies", "zip-roundtrip"] if args.with_sdk else []),
    }, indent=2) + "\n")
    files = [path for path in sorted(dest.iterdir()) if path.is_file()]
    manifest = dest / "SHA256SUMS.txt"
    manifest.write_text("".join(digest(p) + "  " + p.name + "\n" for p in files))
    args.out.mkdir(exist_ok=True, parents=True)
    for source in files + [manifest]:
        shutil.move(str(source), str(args.out / source.name))
    print("已核验", args.out.resolve(), "，前端 SHA-256", digest(page))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arch", choices=["x64", "arm64", "all"], default="all")
    parser.add_argument("--with-sdk", action="store_true", help="另打包联调目录 ZIP")
    parser.add_argument("--cache", type=Path, help="可信构建缓存，可选")
    parser.add_argument("--out", type=Path, default=HERE / "dist")
    parser.add_argument("--html", type=Path, default=HERE / "../dist/PaymentGo.html")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="pg-build-") as temp:
        stage = Path(temp).resolve()
        cache = (args.cache or (stage / "cache")).resolve()
        cache.mkdir(exist_ok=True, parents=True)
        os.environ.update({
            "DOTNET_CLI_HOME": str(cache / "dothome"),
            "DOTNET_CLI_TELEMETRY_OPTOUT": "1",
            "DOTNET_GENERATE_ASPNET_CERTIFICATE": "false",
            "DOTNET_NOLOGO": "1",
            "NUGET_PACKAGES": str(cache / "nuget"),
            "NUGET_HTTP_CACHE_PATH": str(cache / "http"),
        })
        try:
            publish(args, stage, cache)
        except subprocess.CalledProcessError as failure:
            if failure.stdout:
                print(failure.stdout)
            raise
