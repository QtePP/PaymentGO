#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p "$1"
out=$(cd "$1" && pwd)
mkdir -p "$out/Windows" "$out/Server" "$out/Mac" "$out/Licenses"
cp packaging/先读我.txt "$out/"
cp packaging/Go-LICENSE.txt packaging/NSIS-COPYING.txt "$out/Licenses/"
cp web/vendor/LICENSE "$out/Licenses/Lucide-LICENSE.txt"
cp web/vendor/DOMPurify-LICENSE.txt "$out/Licenses/"
python3 packaging/offline.py "$out/PaymentGo.html"
export CGO_ENABLED=0
go run ./cmd/winpack -out "$out/Windows" -exe-only
for arch in amd64 arm64; do
  label=x64
  if [[ "$arch" = arm64 ]]; then label=ARM64; fi
  app="$out/Windows/PaymentGo-$label.exe"
  makensis -V2 "-DBINARY=$app" "-DOUTPUT=$out/Windows/PaymentGo-Setup-$label.exe" packaging/setup.nsi
  GOOS=linux GOARCH=$arch go build -buildvcs=false -trimpath -ldflags="-s -w" -o "$out/Server/paymentgo-linux-$arch" .
done
GOOS=darwin GOARCH=arm64 go build -buildvcs=false -trimpath -ldflags="-s -w" -o "$out/Mac/paymentgo" .
cp packaging/PaymentGo.command "$out/Mac/"
chmod +x "$out/Mac/PaymentGo.command"
file "$out/Windows/"*.exe "$out/Server/"paymentgo-* "$out/Mac/paymentgo"
