#!/bin/sh
# Exercise the exact migration preflight on an unmodified stock APK database.
# A leaf package stands in for Nightfall. No service scripts, network or host APK.
set -eu
test -f "$1/etc/openwrt_release"
tmp=$(mktemp -d)
trap 'sudo rm -rf "$tmp"' EXIT
cp -a "$1" "$tmp/root"
mkdir -p "$tmp/root/dev" "$tmp/root/tmp"
touch "$tmp/root/dev/null"
{
	cat <<'SH'
set -e
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
WORK=$(mktemp -d)
packaged_list=urngd
die() { cat "$WORK/plan" >&2 || :; echo "$1" >&2; exit 1; }
SH
	sed -n '/^mg_field() {/,/^}/p; /^mg_iso_init() {/,/^}/p; /^mg_rehearse() {/,/^}/p' install-update.sh
	cat <<'SH'
before=$(sha256sum /lib/apk/db/installed /etc/apk/world)
test -n "$(mg_field /lib/apk/db/installed urngd C)"
mg_rehearse
! grep -Fxq P:urngd "$iso_db" || exit 1
test "$before" = "$(sha256sum /lib/apk/db/installed /etc/apk/world)"
echo "Native APK rehearsal removed only urngd in the isolated database"
SH
} > "$tmp/root/tmp/check.sh"
sudo chroot "$tmp/root" /bin/sh /tmp/check.sh
