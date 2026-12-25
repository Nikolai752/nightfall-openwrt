#!/bin/sh
# Read-only ownership diagnostic for the future APK channel. Does NOT update,
# change the package world, add a feed, import keys or execute apk add/upgrade.
# Direct apk transactions cannot use a failing preinst as a hard safety barrier.
set -eu
ROOT=
if [ "$#" -gt 0 ]; then
    [ "$#" = 2 ] && [ "$1" = --root ] && [ -d "$2" ] || exit 2
    ROOT=$(CDPATH= cd -- "$2" && pwd -P)
    [ "$ROOT" != / ] || exit 2
fi
fail() { printf 'APK preflight refused: %s\n' "$*" >&2; exit 1; }
command -v apk >/dev/null 2>&1 || fail 'apk unavailable'
# Do not read/download repository indexes: only the installed database matters.
query() {
    if [ -n "$ROOT" ]; then apk --root "$ROOT" --repositories-file /dev/null --no-network "$@"; else apk --repositories-file /dev/null --no-network "$@"; fi
}
for path in usr/share/nightfall/tar-managed usr/share/nightfall/observer-bundled.sha256; do
    [ ! -e "$ROOT/$path" ] && [ ! -L "$ROOT/$path" ] || fail 'TAR marker detected'
done
[ ! -e "$ROOT/tmp/nightfall-apk-upgrade" ] && [ ! -L "$ROOT/tmp/nightfall-apk-upgrade" ] || fail 'interrupted APK service upgrade'
installed=$(query info) || fail 'package database unavailable'
has_pkg() { printf '%s\n' "$installed" | grep -Fxq "$1"; }
check_owner() {
    pkg=$1; path=$2
    if [ -e "$ROOT/$path" ] || [ -L "$ROOT/$path" ]; then
        # Query the exact native owner, not a package-name prefix in info -W.
        owner=$(query query --from installed --fields name --match owner "/$path") || fail "cannot determine owner: /$path"
        [ "$owner" = "Name: $pkg" ] || fail "unowned or unexpected owner: /$path"
    elif has_pkg "$pkg"; then
        fail "registered package has a missing file: /$path"
    fi
}
check_owner luci-theme-nightfall www/luci-static/nightfall/version.json
check_owner luci-theme-nightfall www/luci-static/nightfall/cascade.css
check_owner luci-app-nightfall-monitor usr/libexec/nightfall-collector
check_owner luci-app-nightfall-monitor usr/libexec/nightfall-update
check_owner nightfall-dns-observer usr/sbin/nightfall-dns-observer
check_owner luci-i18n-nightfall-zh-cn usr/lib/lua/luci/i18n/nightfall.zh-cn.lmo
check_owner luci-i18n-nightfall-monitor-zh-cn usr/lib/lua/luci/i18n/nightfall-monitor.zh-cn.lmo
n=0
for pkg in luci-theme-nightfall luci-app-nightfall-monitor nightfall-dns-observer luci-i18n-nightfall-zh-cn luci-i18n-nightfall-monitor-zh-cn; do
    if has_pkg "$pkg"; then
        status=$(query query --from installed --fields status "$pkg") || fail "cannot read package status: $pkg"
        [ "$status" = 'Status: installed' ] || fail "package has errors: $pkg"
        n=$((n + 1))
    fi
done
if [ "$n" = 0 ]; then
    printf '%s\n' 'ownership=empty (diagnostic only; not permission to install)'
else
    for pkg in luci-theme-nightfall luci-app-nightfall-monitor nightfall-dns-observer; do
        has_pkg "$pkg" || fail 'partial APK installation; outside initial compatibility scope'
    done
    printf '%s\n' 'ownership=apk (diagnostic only; not permission to upgrade)'
fi
