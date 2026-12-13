"""Create a self-contained review archive after the binaries and handouts are ready."""
import hashlib
from pathlib import Path
import shutil
import sys
import zipfile

project = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]).resolve()
archive = out.with_suffix(".zip")
if project == out or project in out.parents:
    sys.exit("Select a separate distribution directory outside the source tree.")
required = [
    "PaymentGo-SE.docx", "PaymentGo-SE.pdf", "PaymentGo-Tour.mp4", "PaymentGo.html",
    "Windows/PaymentGo-Setup-x64.exe", "Windows/PaymentGo-x64.exe",
    "Windows/PaymentGo-Setup-ARM64.exe", "Windows/PaymentGo-ARM64.exe",
    "Server/paymentgo-linux-amd64", "Server/paymentgo-linux-arm64",
    "Mac/paymentgo", "Mac/PaymentGo.command", "先读我.txt",
]
for name in required:
    if not (out / name).is_file():
        sys.exit(f"Missing {name}")
dest = out / "Source"
sources = ["native-host", "decision.go", "decision_test.go", "brain.go", "brain_test.go", "preflight.go", "preflight_test.go", "cmd/winpack", "identity.go", "identity_test.go", "desktop_windows.go", "desktop_other.go", "go.mod", "main.go", "state.go",
           "state_test.go", "README.md", "web", "docs", "tests", "packaging"]
for name in sources:
    src = project / name
    if src.is_dir():
        shutil.copytree(src, dest / name, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns(".DS_Store", "__pycache__", "*.log", "*.pyc"))
    else:
        dest.mkdir(exist_ok=True)
        shutil.copy2(src, dest / name)
allowed = {"Windows", "Mac", "Server", "Source", "Licenses"}
files = sorted(p for p in out.rglob("*") if p.is_file() and
               (p.relative_to(out).parts[0] in allowed or p.name in required)
               and not any(part.startswith(".") for part in p.relative_to(out).parts))
for p in files:
    if p.is_symlink() or p.suffix in (".log", ".env", ".json", ".sqlite", ".pem", ".key"):
        sys.exit(f"Unexpected local data {p}")
def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
manifest = out / "SHA256SUMS.txt"
manifest.write_text("".join(f"{digest(p)}  {p.relative_to(out).as_posix()}\n" for p in files), encoding="utf-8")
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=7) as z:
    for p in [manifest, *files]:
        z.write(p, p.relative_to(out.parent).as_posix())
with zipfile.ZipFile(archive) as z:
    if z.testzip():
        sys.exit("The archive integrity test failed")
    for p in files:
        if hashlib.sha256(z.read(p.relative_to(out.parent).as_posix())).hexdigest() != digest(p):
            sys.exit(f"Archive content differs: {p.name}")
print(len(files), "verified files plus the checksum list")
print(archive.name, digest(archive))
