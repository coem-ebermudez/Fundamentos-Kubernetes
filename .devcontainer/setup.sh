#!/usr/bin/env bash
set -euo pipefail
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
scripts/ci/compatibilidad.sh base "$tmp"
arch=$(dpkg --print-architecture)
case "$arch" in
  amd64) digest=5a85507b091a02d5891c90c2265d94f3ceb87b37bd9104f463fb919e7d71c53d ;;
  arm64) digest=02f77292730706f30448a7ed30024558505b889a8d04d0a33fbb89ee9a1d3acc ;;
  *) echo "Arquitectura sin verificar: $arch" >&2; exit 1 ;;
esac
curl -fsSL --retry 3 "https://github.com/derailed/k9s/releases/download/v0.60.0/k9s_Linux_${arch}.tar.gz" -o "$tmp/k9s.tar.gz"
printf '%s  %s\n' "$digest" "$tmp/k9s.tar.gz" | sha256sum -c -
tar -xzf "$tmp/k9s.tar.gz" -C "$tmp" k9s
sudo install -m 755 "$tmp"/{helm,kubectl,kind,k9s} /usr/local/bin/
make setup
