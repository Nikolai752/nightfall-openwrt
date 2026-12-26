#!/bin/sh
# Exercise the exact migration preflight on an unmodified stock APK database.
# A leaf package stands in for Nightfall. No service scripts, network or host APK.
set -eu
tmp=$(mktemp -d)
trap 'sudo rm -rf "$tmp"' EXIT
if [ "$1" = --aarch64 ]; then
	test "$(uname -m)" = aarch64
	(
		cd "$tmp"
		url=https://downloads.openwrt.org/releases/25.12.7/targets/armsr/armv8
		curl -fsSL --retry 3 --max-time 120 --max-filesize 10485760 \
			"$url/openwrt-25.12.7-armsr-armv8-rootfs.tar.gz" -o root.tar.gz
		echo 'ed4cf6fe00c0984c58f589e7f9588fcd91deff4dd354fb91610c19e962755472  root.tar.gz' | sha256sum -c -
		mkdir root
		tar -xzf root.tar.gz -C root
	)
else
	test -f "$1/etc/openwrt_release"
	cp -a "$1" "$tmp/root"
fi
mkdir -p "$tmp/root/dev" "$tmp/root/tmp"
touch "$tmp/root/dev/null"
{
	cat <<'SH'
set -e
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
WORK=$(mktemp -d)
packaged_list=urngd
LANGUAGE_UI=en
die() { cat "$WORK/plan" >&2 || :; echo "$1" >&2; exit 1; }
SH
	sed -n '/^msg() {/,/^}/p; /^recovery_msg() {/,/^}/p' install-update.sh
	sed -n '/^update_lock() {/,/^}/p; /^update_unlock() {/,/^}/p' install-update.sh
	sed -n '/^mg_field() {/,/^}/p; /^mg_iso_init() {/,/^}/p; /^mg_rehearse() {/,/^}/p' install-update.sh
	cat <<'SH'
LOCK="$WORK/nightfall-update.lock"
MIGRATE=1
(
	update_lock
	{
		sleep 45 & child=$!
		echo "$child" > "$WORK/child"
		wait "$child"
	} 9>&-
) &
owner=$!
for i in 1 2 3 4 5; do [ ! -s "$WORK/child" ] || break; sleep 1; done
child=$(cat "$WORK/child")
trap 'kill "$child" 2>/dev/null || :' EXIT
if (update_lock); then echo "concurrent writer accepted" >&2; exit 1; fi
kill -KILL "$owner"
wait "$owner" 2>/dev/null || :
(update_lock && update_unlock)
kill -0 "$child"
test ! -e "$LOCK"
echo "BusyBox lock released after SIGKILL while child remains alive"
before=$(sha256sum /lib/apk/db/installed /etc/apk/world /etc/apk/arch)
test -n "$(mg_field /lib/apk/db/installed urngd C)"
if [ "$(uname -m)" = aarch64 ]; then
	grep -Fxq aarch64_generic /etc/apk/arch
	apk --no-network --no-scripts del --simulate urngd
	# Reproduce the old root on the same package database, without feeds.
	mg_iso_init
	rm "$mg_iso/etc/apk/arch"
	if apk --root "$mg_iso" --no-network --no-scripts del urngd > "$WORK/old-plan" 2>&1; then
		echo "Expected the missing architecture to break the old rehearsal" >&2
		exit 1
	fi
	sed -n '1,12p' "$WORK/old-plan"
	grep -qi uninstallable "$WORK/old-plan"
fi
mg_rehearse
cmp /etc/apk/arch "$mg_iso/etc/apk/arch"
! grep -Fxq P:urngd "$iso_db" || exit 1
printf 'invalid apk\n' > "$WORK/broken.apk"
if apk --root "$mg_iso" --no-network --no-scripts add --force-non-repository --force-overwrite "$WORK/broken.apk" > "$WORK/reject" 2>&1; then
	echo "apk accepted an invalid local file" >&2
	exit 1
fi
if grep -Ei 'unrecognized option|unknown option|invalid option' "$WORK/reject"; then exit 1; fi
test "$before" = "$(sha256sum /lib/apk/db/installed /etc/apk/world /etc/apk/arch)"
echo "Native APK rehearsal removed only urngd in the isolated database"
SH
} > "$tmp/root/tmp/check.sh"
sudo chroot "$tmp/root" /bin/sh /tmp/check.sh
