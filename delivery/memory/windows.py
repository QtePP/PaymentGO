"""Build a portable foreground Windows review package using approved Node archives."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import zipfile

HERE = Path(__file__).resolve().parent
DELIVERY = HERE.parent
VERSION = "24.24.0"
DIGESTS = {
    "x64": ("amd64", "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc",
            "48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e"),
    "arm64": ("arm64", "e182bd1026a6811c5ef22d8380dcc0bbb78006f752ee911f830f9b418e0da22f",
              "d195496fd982b3eb399836039a4e94a110c887aa500d33ac3e4c0a4f347de096"),
}

def checksum(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def build(node_archives, out, arch):
    goarch, archive_hash, binary_hash = DIGESTS[arch]
    basename = f"node-v{VERSION}-win-{arch}"
    archive = node_archives / (basename+".zip")
    if checksum(archive)!=archive_hash:
        raise ValueError("Incorrect Node archive for "+arch)
    label = "PaymentGo-Memory-"+arch
    folder = out / label
    app, runtime = folder/"app",folder/"runtime"
    app.mkdir(parents=True,exist_ok=True)
    runtime.mkdir(exist_ok=True)
    with zipfile.ZipFile(archive) as z:
        for name in ("node.exe", "LICENSE"):
            (runtime/name).write_bytes(z.read(basename+"/"+name))
    if checksum(runtime/"node.exe")!=binary_hash:
        raise ValueError("Incorrect Node binary")
    for name in ("core.mjs","store.mjs","server.mjs"):
        shutil.copyfile(HERE/name,app/name)
    shutil.copyfile(DELIVERY/"dist"/"PaymentGo-工作记忆.html",app/"index.html")
    files=[runtime/"node.exe",runtime/"LICENSE",app/"index.html",app/"core.mjs",app/"store.mjs",app/"server.mjs"]
    lock=",".join(f"{p.relative_to(folder).as_posix()}={checksum(p)}" for p in files)
    exe=folder/"PaymentGo-Memory.exe"
    subprocess.run(["go","build","-trimpath","-buildvcs=false","-ldflags","-s -w -X main.lock="+lock,"-o",str(exe),str(HERE/"launcher"/"main_windows.go")],
                   cwd=HERE,env={**os.environ,"GOOS":"windows","GOARCH":goarch,"CGO_ENABLED":"0"},check=True)
    for name in ("README.md","openapi.json"):
        shutil.copyfile(HERE/name,folder/name)
    files.extend([exe,folder/"README.md",folder/"openapi.json"])
    manifest=folder/"SHA256SUMS.txt"
    manifest.write_text("".join(checksum(f)+"  "+f.relative_to(folder).as_posix()+"\n" for f in files),encoding="utf-8")
    path=out/(label+".zip")
    with zipfile.ZipFile(path,"w",compression=zipfile.ZIP_DEFLATED) as z:
        for f in files+[manifest]:
            z.write(f,f.relative_to(out).as_posix())
    with zipfile.ZipFile(path) as z:
        if z.testzip() is not None:
            raise ValueError("Invalid package")
        for f in files:
            if hashlib.sha256(z.read(f.relative_to(out).as_posix())).hexdigest()!=checksum(f):
                raise ValueError("Archive verification failed")
    print(path.name,checksum(path))

if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("node_archives",type=Path)
    parser.add_argument("out",type=Path)
    args=parser.parse_args()
    for architecture in DIGESTS:
        build(args.node_archives.resolve(),args.out.resolve(),architecture)
