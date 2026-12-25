#!/bin/sh
# Native build in a caller-supplied scratch directory; never install on a router or publish packages.
set -eu
src=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
version=${NF_SDK_VERSION:-25.12.6}
name=openwrt-sdk-$version-mediatek-filogic_gcc-14.3.0_musl.Linux-x86_64.tar.zst
base=https://downloads.openwrt.org/releases/$version/targets/mediatek/filogic
# Source: the SDK checksums and feed SHAs in each official release.
case "$version" in
  25.12.6)
    sha=1c04ac47bdfc361d6aab299eb520d570e368013dedcb8d29cf39dc7168ae642e
    release_commit=64900e756efa667774214f9c6b17c113222e01f7
    packages=093d551675b1119a06ef224d419905e8d6b2af1a
    luci=75a306df84a020c57a631ef5b4c02ace56d93387 ;;
  25.12.7)
    sha=de190954b4beff475f1b1a4dcd076ad55612a66ab3db4e01abada876ef8348bb
    release_commit=9b2171e9c4934faed2e074f9075c26686b55b505
    packages=68f46d5b72031fee03fb43cce1ec09899c4e7dc2
    luci=4574ce50db23612dffab7edd4ea2c3ac4bdc72c6 ;;
  *) echo "Unsupported SDK fixture: $version" >&2; exit 2 ;;
esac
pkgs='nightfall-dns-observer luci-app-nightfall-monitor luci-theme-nightfall'
translations='luci-i18n-nightfall-zh-cn luci-i18n-nightfall-monitor-zh-cn'
if [ "${1:-}" = --plan ]; then
	printf '%s\n' "SDK: $base/$name" "SHA256: $sha" "Packages: $pkgs $translations" "Disposable build and native tests only: no production signing, upload or publication."
	exit 0
fi
# The APK version source is also the release-tag source of truth.
if [ "${GITHUB_REF_TYPE:-}" = tag ]; then
    tag=$(python3 -c 'import json,sys; print("v"+json.load(open(sys.argv[1]))["version"])' "$src/luci-theme-nightfall/htdocs/luci-static/nightfall/version.json")
    [ "$tag" = "$GITHUB_REF_NAME" ] || { echo "APK source version does not match release tag" >&2; exit 1; }
fi
source_only=0
if [ "${1:-}" = --check-source ]; then source_only=1; shift; fi
parent=${1:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}}
test -d "$parent"; work=$(mktemp -d "$parent/nightfall-sdk.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
# This is a multi-package source feed. Keep its root-level, canonical updater
# beside the package directories; copying just those directories loses it.
feed="$work/nightfall-source"; mkdir "$feed"
for p in $pkgs; do cp -a "$src/$p" "$feed/$p"; done
cp -p "$src/install-update.sh" "$src/nightfall-apk-version.mk" "$feed/"
mkdir "$feed/tools"
cp -p "$src/tools/nightfall-apk-version.py" "$feed/tools/"
test "$(python3 "$src/tools/nightfall-apk-version.py")" = "$(python3 "$feed/tools/nightfall-apk-version.py")"
sh "$feed/luci-app-nightfall-monitor/modules/build.sh" "$work/preflight"
cmp "$src/install-update.sh" "$work/preflight/root/usr/libexec/nightfall-update"
printf 'Native feed assembly: canonical offline installer matches package updater.\n'
# Check the pre-install scripts against empty and TAR-populated test roots.
mkdir -p "$work/empty" "$work/tar/usr/share/nightfall"
for p in $pkgs $translations; do
	case "$p" in
		luci-i18n-nightfall-zh-cn) origin=luci-theme-nightfall ;;
		luci-i18n-nightfall-monitor-zh-cn) origin=luci-app-nightfall-monitor ;;
		*) origin=$p ;;
	esac
	sed -n "/^define Package\\/$p\\/preinst$/,/^endef$/p" "$feed/$origin/Makefile" |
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
[ "$source_only" = 0 ] || exit 0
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
printf 'src-link nightfall %s\n' "$feed" >> feeds.conf
./scripts/feeds update base packages luci nightfall
test "$(git -C feeds/base rev-parse HEAD)" = "$base_commit"
test "$(git -C feeds/packages rev-parse HEAD)" = "$packages"
test "$(git -C feeds/luci rev-parse HEAD)" = "$luci"
./scripts/feeds install -a
for p in $pkgs; do test -f "package/feeds/nightfall/$p/Makefile"; done
# Select the three primary packages and both separate translation packages.
printf 'CONFIG_LUCI_LANG_zh_Hans=m\n' >> .config
for p in $pkgs $translations; do printf 'CONFIG_PACKAGE_%s=m\n' "$p" >> .config; done
make defconfig
for p in $pkgs $translations; do grep -Eq "^CONFIG_PACKAGE_$p=[my]$" .config; done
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
done
mkdir "$work/artifacts"
for p in $pkgs $translations; do
	apk=$(find bin -type f -name "$p-[0-9]*.apk" -size +0c | head -n 1)
	test -n "$apk" || { echo "No APK artifact for $p" >&2; exit 1; }
	staging_dir/host/bin/apk adbdump "$apk" > "$work/$p.adb"
	case "$p" in
		nightfall-dns-observer) marker=nightfall-dns-observer ;;
		luci-app-nightfall-monitor) marker=nightfall-collector ;;
		luci-theme-nightfall) marker=nightfall.js ;;
		luci-i18n-nightfall-zh-cn) marker=nightfall.zh-cn.lmo ;;
		luci-i18n-nightfall-monitor-zh-cn) marker=nightfall-monitor.zh-cn.lmo ;;
	esac
	grep -Fq "$marker" "$work/$p.adb"
	cp "$apk" "$work/artifacts/"
	printf 'Native APK built and inspected: %s\n' "$apk"
done
PYTHONDONTWRITEBYTECODE=1 python3 "$src/tools/test-apk-native.py" --apk "$sdk/staging_dir/host/bin/apk" --packages-dir "$work/artifacts"
# Real package-upgrade wrappers are tested separately against stock x86 OpenWrt.
if [ "${NF_APK_HOOK_ROOTFS:-}" ]; then
    scripts=$(find build_dir -type f -path "*/apk-*/luci-app-nightfall-monitor/pre-upgrade" | head -n 1)
    test -n "$scripts"
    sudo python3 "$src/tools/test-apk-hooks.py" --rootfs "$NF_APK_HOOK_ROOTFS" --apk "$sdk/staging_dir/host/bin/apk" --scripts "$sdk/$(dirname "$scripts")"
fi
