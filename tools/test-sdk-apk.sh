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
. "$src/tools/download-pinned-https.sh"

source_only=0
if [ "${1:-}" = --check-source ]; then source_only=1; shift; fi
parent=${1:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}}
test -d "$parent"; work=$(mktemp -d "$parent/nightfall-sdk.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
# This is a multi-package source feed. Keep its root-level, canonical updater
# beside the package directories; copying just those directories loses it.
feed="$work/nightfall-source"; mkdir "$feed"
for p in $pkgs; do cp -a "$src/$p" "$feed/$p"; done
cp -p "$src/install-update.sh" "$feed/"
sh "$feed/luci-app-nightfall-monitor/modules/build.sh" "$work/preflight"
cmp "$src/install-update.sh" "$work/preflight/root/usr/libexec/nightfall-update"
printf 'Native feed assembly: canonical offline installer matches package updater.\n'
# Check the pre-install scripts against empty and TAR-populated test roots.
mkdir -p "$work/empty" "$work/tar/usr/share/nightfall"
for p in $pkgs; do
	sed -n "/^define Package\\/$p\\/preinst$/,/^endef$/p" "$feed/$p/Makefile" |
		sed '1d;$d;s/\$\$/\$/g' > "$work/preinst"
	test -s "$work/preinst"
	IPKG_INSTROOT="$work/empty" sh "$work/preinst"
	for flag in tar-managed observer-bundled.sha256; do
		touch "$work/tar/usr/share/nightfall/$flag"
		if IPKG_INSTROOT="$work/tar" sh "$work/preinst" 2>/dev/null; then
			echo "$p accepted TAR marker $flag" >&2; exit 1
		fi
		rm -f "$work/tar/usr/share/nightfall/$flag"
	done
done
echo 'TAR markers rejected by all package pre-install scripts.'
sh "$src/tools/test-pinned-download.sh" "$work"
python3 -B "$src/tools/test-sdk-ranges.py"
[ "$source_only" = 0 ] || exit 0
# Use the same HTTPS transport as the pinned Observer toolchain download.
# The 252756332-byte release object supports byte ranges. Four bounded
# HTTPS requests avoid long partial transfers monopolising the entire job.
# The same release SHA256 is checked for cache hits, ranges and fallback.
cached=${NF_SDK_CACHE_DIR:-}
if [ -n "$cached" ] && [ -f "$cached/$name" ] && printf '%s  %s\n' "$sha" "$cached/$name" | sha256sum -c -; then
	cp "$cached/$name" "$work/$name"
else
	if ! python3 "$src/tools/download-sdk-ranges.py" "$base/$name" "$work/$name" "$sha" 252756332; then
		echo 'Verified ranges unavailable; using the original pinned HTTPS resume path.' >&2
		pinned_https_download "$base/$name" "$work/$name" "$sha" 2100 1200
	fi
	printf '%s  %s\n' "$sha" "$work/$name" | sha256sum -c -
	if [ -n "$cached" ]; then
		mkdir -p "$cached"; cp "$work/$name" "$cached/$name.part"; mv -f "$cached/$name.part" "$cached/$name"
	fi
fi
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
printf 'src-link nightfall %s\n' "$feed" >> feeds.conf
./scripts/feeds update base packages luci nightfall
test "$(git -C feeds/base rev-parse HEAD)" = "$base_commit"
test "$(git -C feeds/packages rev-parse HEAD)" = "$packages"
test "$(git -C feeds/luci rev-parse HEAD)" = "$luci"
./scripts/feeds install -a
for p in $pkgs; do test -f "package/feeds/nightfall/$p/Makefile"; done
# Discovered feed packages now exist; select only these three deliverables.
for p in $pkgs; do printf 'CONFIG_PACKAGE_%s=m\n' "$p" >> .config; done
make defconfig
for p in $pkgs; do
	printf 'Compiling package/feeds/nightfall/%s and its real dependencies…\n' "$p"
	log="$work/$p.compile.log"
	if ! make -j2 "package/feeds/nightfall/$p/compile" V=s > "$log" 2>&1; then
		printf 'SDK build failed: %s\n' "$p" >&2
		# Keep Actions readable even if upstream dependencies print >100 MB.
		awk '{ s=tolower($0); if (s ~ /fatal error:|(^|[ :])error:|failed to build|no such file|no rule to make|no space left|missing or empty module|permission denied|make.*\*\*\*/) lines[++n%24]=substr($0,1,420) }
		     END { for(i=(n>24?n-23:1); i<=n; i++) print lines[i%24] }' "$log" >&2
		tail -n 24 "$log" | cut -c1-420 >&2
		df -h "$work" >&2
		exit 1
	fi
	rm -f "$log"
	apk=$(find bin -type f -name "$p-[0-9]*.apk" -size +0c | head -n 1)
	test -n "$apk" || { echo "No APK artifact for $p" >&2; exit 1; }
	staging_dir/host/bin/apk adbdump "$apk" > "$work/$p.adb"
	case "$p" in
		nightfall-dns-observer) marker=nightfall-dns-observer ;;
		luci-app-nightfall-monitor) marker=nightfall-collector ;;
		luci-theme-nightfall) marker=nightfall.js ;;
	esac
	grep -Fq "$marker" "$work/$p.adb"
	case "$p" in
		luci-app-nightfall-monitor) grep -Fq nightfall-monitor.en.lmo "$work/$p.adb" ;;
		luci-theme-nightfall) grep -Fq nightfall.en.lmo "$work/$p.adb"; grep -Fq 30_luci-theme-nightfall "$work/$p.adb" ;;
	esac
	printf 'Native APK built and inspected: %s\n' "$apk"
done
