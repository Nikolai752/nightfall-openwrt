#!/bin/sh
# Build the standalone static AArch64 Observer binary for Nightfall root archives.
set -eu
OUT=${1:-dist/nightfall-dns-observer}
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM

TOOLCHAIN_FILE=openwrt-toolchain-25.12.6-mediatek-filogic_gcc-14.3.0_musl.Linux-x86_64.tar.zst
TOOLCHAIN_URL="https://downloads.openwrt.org/releases/25.12.6/targets/mediatek/filogic/$TOOLCHAIN_FILE"
TOOLCHAIN_SHA256=1f97639d6bc9606d23552f7dd9830e8fb17d4ae478dc7e8dc9e1735cb981dd63

command -v curl >/dev/null 2>&1 || { echo "curl is required to download the pinned OpenWrt toolchain" >&2; exit 1; }
command -v zstd >/dev/null 2>&1 || command -v unzstd >/dev/null 2>&1 || { echo "zstd/unzstd is required" >&2; exit 1; }
command -v readelf >/dev/null 2>&1 || { echo "readelf is required" >&2; exit 1; }

# Some OpenWrt CDN edges interrupt HTTP/2 streams after the first MiB.
# Retry the HTTPS fetch using HTTP/1.1; the pinned digest below remains mandatory.
curl --http1.1 --proto '=https' --proto-redir '=https' --fail --location \
  --retry 3 --retry-all-errors --connect-timeout 20 --max-time 600 \
  --output "$TMP/$TOOLCHAIN_FILE" "$TOOLCHAIN_URL"
echo "$TOOLCHAIN_SHA256  $TMP/$TOOLCHAIN_FILE" | sha256sum --check
mkdir -p "$TMP/toolchain"
tar --use-compress-program=unzstd -xf "$TMP/$TOOLCHAIN_FILE" -C "$TMP/toolchain"
GCC=$(find "$TMP/toolchain" -name aarch64-openwrt-linux-musl-gcc -print -quit)
[ -n "$GCC" ] && [ -x "$GCC" ] || { echo "Pinned AArch64 OpenWrt compiler not found" >&2; exit 1; }

mkdir -p "$(dirname "$OUT")"
"$GCC" -std=c99 -Os -Wall -Wextra -Werror \
  -fstack-protector-strong -D_FORTIFY_SOURCE=2 \
  -static -Wl,--build-id=none \
  "$ROOT/nightfall-dns-observer/src/nightfall-dns-observer.c" -o "$OUT"
readelf -h "$OUT" | grep -q AArch64
if readelf -l "$OUT" | grep -q INTERP; then
  echo "Observer archive binary must be statically linked" >&2
  exit 1
fi
chmod 0755 "$OUT"
sha256sum "$OUT"
