#!/bin/sh
set -eu

ROOT_ARCHIVE=${1:?usage: build-apk.sh ROOT_ARCHIVE VERSION APK_TOOL OUTPUT}
VERSION=${2:?usage: build-apk.sh ROOT_ARCHIVE VERSION APK_TOOL OUTPUT}
APK_TOOL=${3:?usage: build-apk.sh ROOT_ARCHIVE VERSION APK_TOOL OUTPUT}
OUTPUT=${4:?usage: build-apk.sh ROOT_ARCHIVE VERSION APK_TOOL OUTPUT}

[ -s "$ROOT_ARCHIVE" ] || {
	echo "Release archive not found: $ROOT_ARCHIVE" >&2
	exit 1
}
[ -x "$APK_TOOL" ] || {
	echo "OpenWrt apk tool not found: $APK_TOOL" >&2
	exit 1
}

WORK_DIR=$(mktemp -d)
trap 'rm -rf "$WORK_DIR"' EXIT HUP INT TERM
PAYLOAD="$WORK_DIR/payload"
HOOKS="$WORK_DIR/hooks"
mkdir -p "$PAYLOAD" "$HOOKS" "$(dirname "$OUTPUT")"
tar -xzf "$ROOT_ARCHIVE" -C "$PAYLOAD"

cat > "$HOOKS/preinst" <<'EOF'
#!/bin/sh
[ -n "$IPKG_INSTROOT" ] || {
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
}
exit 0
EOF

cat > "$HOOKS/postinst" <<'EOF'
#!/bin/sh
[ -n "$IPKG_INSTROOT" ] || {
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	rm -f /www/luci-static/resources/view/nightfall/sysauth.js
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
}
exit 0
EOF

cat > "$HOOKS/postrm" <<'EOF'
#!/bin/sh
[ -n "$IPKG_INSTROOT" ] || {
	uci -q delete luci.themes.Nightfall
	uci -q delete luci.themes.NightfallDark
	uci -q delete luci.themes.NightfallLight
	uci commit luci
}
EOF

"$APK_TOOL" mkpkg \
	--info "name:luci-theme-nightfall" \
	--info "version:${VERSION}-r1" \
	--info "description:Nightfall theme and monitor" \
	--info "arch:noarch" \
	--info "license:Apache-2.0" \
	--info "origin:nightfall-openwrt" \
	--info "provides:luci-theme-nightfall-any" \
	--info "depends:libc luci-base coreutils-base64" \
	--script "pre-install:$HOOKS/preinst" \
	--script "pre-upgrade:$HOOKS/preinst" \
	--script "post-install:$HOOKS/postinst" \
	--script "post-upgrade:$HOOKS/postinst" \
	--script "post-deinstall:$HOOKS/postrm" \
	--files "$PAYLOAD" \
	--output "$OUTPUT"

"$APK_TOOL" verify --allow-untrusted "$OUTPUT"
CHECK_DIR="$WORK_DIR/check"
mkdir -p "$CHECK_DIR"
"$APK_TOOL" --allow-untrusted extract --destination "$CHECK_DIR" "$OUTPUT"
cmp "$PAYLOAD/www/luci-static/nightfall/cascade.css" \
	"$CHECK_DIR/www/luci-static/nightfall/cascade.css"
