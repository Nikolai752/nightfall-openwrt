#!/bin/sh
# Native build in a caller-supplied scratch directory; never install on a router or publish packages.
set -eu
src=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
name=openwrt-sdk-25.12.6-mediatek-filogic_gcc-14.3.0_musl.Linux-x86_64.tar.zst
sha=1c04ac47bdfc361d6aab299eb520d570e368013dedcb8d29cf39dc7168ae642e
base=https://downloads.openwrt.org/releases/25.12.6/targets/mediatek/filogic
# Source: the SDK and pinned feeds in the release's official sha256sums / feeds.buildinfo.
packages=093d551675b1119a06ef224d419905e8d6b2af1a
luci=75a306df84a020c57a631ef5b4c02ace56d93387
pkgs='nightfall-dns-observer luci-app-nightfall-monitor luci-theme-nightfall'
if [ "${1:-}" = --plan ]; then
	printf '%s\n' "SDK: $base/$name" "SHA256: $sha" "Packages: $pkgs" "Build only: no installation, signing for release, upload or publication."
	exit 0
fi
parent=${1:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}}
test -d "$parent"; work=$(mktemp -d "$parent/nightfall-sdk.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
curl -fsSL --retry 3 "$base/$name" -o "$work/$name"
(cd "$work"; printf '%s  %s\n' "$sha" "$name" | sha256sum -c -; tar -I unzstd -xf "$name")
sdk="$work/${name%.tar.zst}"; cd "$sdk"
# SDK archive may include an outer directory named with a different case on some hosts.
test -x ./scripts/feeds
printf 'src-git packages https://github.com/openwrt/packages.git^%s\nsrc-git luci https://github.com/openwrt/luci.git^%s\n' "$packages" "$luci" > feeds.conf
./scripts/feeds update packages luci
test "$(git -C feeds/packages rev-parse HEAD)" = "$packages"
test "$(git -C feeds/luci rev-parse HEAD)" = "$luci"
./scripts/feeds install -a
for p in $pkgs; do cp -a "$src/$p" "package/$p"; done
# Discovered package directories now exist; select only these three deliverables.
for p in $pkgs; do printf 'CONFIG_PACKAGE_%s=m\n' "$p" >> .config; done
make defconfig
for p in $pkgs; do
	make -j2 "package/$p/compile" V=s
	apk=$(find bin -type f -name "$p-[0-9]*.apk" -size +0c | head -n 1)
	test -n "$apk" || { echo "No APK artifact for $p" >&2; exit 1; }
	staging_dir/host/bin/apk adbdump "$apk" > "$work/$p.adb"
	case "$p" in
		nightfall-dns-observer) marker=nightfall-dns-observer ;;
		luci-app-nightfall-monitor) marker=nightfall-collector ;;
		luci-theme-nightfall) marker=nightfall.js ;;
	esac
	grep -Fq "$marker" "$work/$p.adb"
	printf 'Native APK built and inspected: %s\n' "$apk"
done
