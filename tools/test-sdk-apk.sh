#!/bin/sh
# Native build in a caller-supplied scratch directory; never install on a router or publish packages.
set -eu
src=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
name=openwrt-sdk-25.12.6-mediatek-filogic_gcc-14.3.0_musl.Linux-x86_64.tar.zst
sha=1c04ac47bdfc361d6aab299eb520d570e368013dedcb8d29cf39dc7168ae642e
base=https://downloads.openwrt.org/releases/25.12.6/targets/mediatek/filogic
# Source: the SDK and pinned feeds in the release's official sha256sums / feeds.buildinfo.
release_commit=64900e756efa667774214f9c6b17c113222e01f7 # peeled official v25.12.6 tag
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
# OpenWrt's SDK sets --root=package for its core source feed. Omitting it
# leaves LuCI's build-only ucode/lua headers out of the SDK staging tree. Prefer
# the exact source SHA in the checksum-verified SDK; otherwise pin its release tag.
base_commit=$(awk '$1=="src-git" && $2=="--root=package" && $3=="base" { s=$4; sub(/^.*\^/,"",s); if (length(s)==40 && s !~ /[^0-9a-f]/) print s }' feeds.conf.default)
base_commit=${base_commit:-$release_commit}
printf 'Core feed base: %s\n' "$base_commit"
printf 'src-git --root=package base https://github.com/openwrt/openwrt.git^%s\nsrc-git packages https://github.com/openwrt/packages.git^%s\nsrc-git luci https://github.com/openwrt/luci.git^%s\n' "$base_commit" "$packages" "$luci" > feeds.conf
./scripts/feeds update base packages luci
test "$(git -C feeds/base rev-parse HEAD)" = "$base_commit"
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
