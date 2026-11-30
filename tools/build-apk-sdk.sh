#!/bin/sh
# Build Nightfall APK packages with an extracted OpenWrt SDK.
# Required: SDK_DIR. Optional: OUTPUT_DIR, JOBS.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
SDK_DIR=${SDK_DIR:-}
OUTPUT_DIR=${OUTPUT_DIR:-"$ROOT/dist/apk"}
JOBS=${JOBS:-$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2)}

die() {
	echo "ERROR: $*" >&2
	exit 1
}

[ -n "$SDK_DIR" ] || die "Set SDK_DIR to the extracted OpenWrt SDK directory."
[ -f "$SDK_DIR/include/toplevel.mk" ] || die "SDK_DIR does not look like an OpenWrt SDK: $SDK_DIR"
[ -x "$SDK_DIR/scripts/feeds" ] || die "OpenWrt feeds script is missing."
command -v make >/dev/null 2>&1 || die "make is required."
command -v find >/dev/null 2>&1 || die "find is required."

echo "== Prepare OpenWrt base and LuCI feeds =="
cd "$SDK_DIR"

# The release feeds.buildinfo lists external feeds only. The SDK does not
# provide a pinned base feed entry, but LuCI build dependencies such as
# ucode, Lua and libnl-tiny are sourced from OpenWrt's base feed.
# Pin base to the exact OpenWrt 25.12.6 source tag used for this SDK.
BASE_FEED_REV="64900e756efa667774214f9c6b17c113222e01f7"
if ! grep -qE '^src-git(-full)?[[:space:]]+base[[:space:]]' feeds.conf; then
	printf '%s\n' "src-git base https://git.openwrt.org/openwrt/openwrt.git^$BASE_FEED_REV" >> feeds.conf
fi

./scripts/feeds update base packages luci
./scripts/feeds install -a -p base
./scripts/feeds install -a -p packages
./scripts/feeds install -a -p luci

[ -f feeds/luci/luci.mk ] || die "LuCI feed did not provide feeds/luci/luci.mk."
[ -f package/feeds/base/utils/ucode/Makefile ] || die "Pinned OpenWrt base feed did not provide the ucode package."

echo "== Copy Nightfall package sources =="
rm -rf package/luci-theme-nightfall package/luci-app-nightfall-monitor
mkdir -p package/luci-theme-nightfall package/luci-app-nightfall-monitor
cp -a "$ROOT/luci-theme-nightfall/." package/luci-theme-nightfall/
cp -a "$ROOT/luci-app-nightfall-monitor/." package/luci-app-nightfall-monitor/

echo "== Check executable source files =="
for f in \
	package/luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector \
	package/luci-app-nightfall-monitor/root/usr/libexec/nightfall-bot \
	package/luci-app-nightfall-monitor/root/usr/libexec/nightfall-notify \
	package/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector
do
	[ -x "$f" ] || die "Expected executable bit is missing: $f"
done

echo "== Configure SDK =="
make defconfig

echo "== Build Nightfall packages =="
make -j"$JOBS" \
	package/luci-theme-nightfall/compile \
	package/luci-app-nightfall-monitor/compile \
	V=s

APKBIN="$SDK_DIR/staging_dir/host/bin/apk"
[ -x "$APKBIN" ] || die "OpenWrt host apk tool was not built: $APKBIN"

mkdir -p "$OUTPUT_DIR"
rm -f "$OUTPUT_DIR"/*.apk "$OUTPUT_DIR"/*.json "$OUTPUT_DIR"/SHA256SUMS "$OUTPUT_DIR"/apk-metadata.txt

copy_package() {
	name=$1
	found=0
	while IFS= read -r f; do
		[ -f "$f" ] || continue
		cp "$f" "$OUTPUT_DIR/"
		found=1
	done <<EOF
$(find "$SDK_DIR/bin/packages" -type f -name "$name-*.apk" -print)
EOF
	[ "$found" -eq 1 ] || die "Built APK package not found: $name"
}

echo "== Collect required APK packages =="
copy_package luci-theme-nightfall
copy_package luci-app-nightfall-monitor
copy_package luci-i18n-nightfall-zh-cn
copy_package luci-i18n-nightfall-monitor-zh-cn

echo "== Validate APK metadata with the OpenWrt APK v3 tool =="
: > "$OUTPUT_DIR/apk-metadata.txt"
for f in "$OUTPUT_DIR"/*.apk; do
	[ -f "$f" ] || continue
	{
		echo "===== $(basename "$f") ====="
		"$APKBIN" adbdump --format json "$f"
		echo
	} >> "$OUTPUT_DIR/apk-metadata.txt" || die "apk adbdump could not read $(basename "$f")"
done

(
	cd "$OUTPUT_DIR"
	sha256sum ./*.apk > SHA256SUMS
)

echo "== APK build result =="
ls -lh "$OUTPUT_DIR"/*.apk
cat "$OUTPUT_DIR/SHA256SUMS"
echo "APK build completed. No repository index was published by this script."
