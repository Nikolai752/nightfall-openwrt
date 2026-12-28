#!/bin/sh
# Regression tests for persistent history, mount loss, recovery and internal flash opt-in.
set -eu
cd "$(dirname "$0")/.."
COLLECTOR="luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector"
CONFIG="luci-app-nightfall-monitor/root/usr/libexec/nightfall-config"
LIFECYCLE="luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector-lifecycle"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
mkdir -p "$T/usb/nightfall" "$T/ram"
: > "$T/events"

# Existing archive on USB.
echo 'old persistent history' > "$T/usb/nightfall/hist.coarse"
echo '20261117' > "$T/usb/nightfall/day.date"
echo '192.168.1.2 100 200' > "$T/usb/nightfall/dev.day"
echo '192.168.1.2|video|Direct|1000|2000' > "$T/usb/nightfall/apps.day"
echo '2' > "$T/usb/nightfall/apps.v"
echo '20261117 10000 20000' > "$T/usb/nightfall/traffic.daily"
echo '20261116 192.168.1.2 500 600 aa:bb:cc:dd:ee:ff' > "$T/usb/nightfall/dev.daily"
echo '20261116|192.168.1.2|video|Direct|700|800' > "$T/usb/nightfall/apps.hist"
echo '20261116|192.0.2.9|video|VPN|100|60|70|9' >> "$T/usb/nightfall/apps.hist"

# Extract the production persistence functions; tests exercise the real collector logic.
awk '
  /^PFILES=/ { print; next }
  /^(restore_recover|archive_devday|traffic_day|traffic_flush|traffic_defer|compact_apps|persist_mount_info|on_flash|persist_overlay_space_ok|persist_warn|persist|persist_check|restore)\(\) \{/ { inside=1 }
  inside { print }
  inside && /^}/ { inside=0 }
' "$COLLECTOR" > "$T/functions.sh"
event() { printf '%s|%s\n' "$1" "$2" >> "$T/events"; }
. "$T/functions.sh"

PERSIST_DIR="$T/usb/nightfall"
DIR="$T/ram"
PFILES="hist.coarse day.date dev.day dev.attributed quota.day apps.day apps.v traffic.daily dev.daily apps.hist"
PERSIST_ANY=0
persist_ok=1
persist_error=0
persist_error_notified=0
persist_need_restore=1
AGG=1
PERSIST_HOURS=1
tick=1
NF_MOUNTS="$T/mounts"
ok=0
bad=0
pass() { ok=$((ok + 1)); echo "ok   $1"; }
fail() { bad=$((bad + 1)); echo "FAIL $1" >&2; }
expect_external() { if on_flash "$1"; then fail "$2"; else pass "$2"; fi; }
expect_internal() { if on_flash "$1"; then pass "$2"; else fail "$2"; fi; }

# Unmounted USB resolves to root: never create a fallback directory there.
printf '/dev/root / ext4 rw 0 0\n' > "$NF_MOUNTS"
expect_internal "$PERSIST_DIR" "unmounted USB path resolves to root filesystem"
PERSIST_DIR="$T/not-mounted/nightfall"
if persist; then fail "do not create a missing USB path on root storage"; else pass "do not create a missing USB path on root storage"; fi
[ ! -e "$T/not-mounted" ] && pass "no fallback directory is created on root storage" || fail "no fallback directory is created on root storage"
PERSIST_DIR="$T/usb/nightfall"

# RAM data collected while USB is unavailable.
echo '20261117' > "$DIR/day.date"
echo '192.168.1.2 30 40' > "$DIR/dev.day"
echo '20261117 02:00:00:00:00:01 70' > "$DIR/quota.day"
echo '20261117 02:00:00:00:00:01 300' > "$PERSIST_DIR/quota.day"
echo '192.168.1.2|video|Direct|300|400' > "$DIR/apps.day"
echo '2' > "$DIR/apps.v"
echo '20261117 300 400' > "$DIR/traffic.daily"
echo '20261117 192.0.2.2 02:00:00:00:00:01 4 5' >"$DIR/dev.attributed"
echo '20261117 192.0.2.2 02:00:00:00:00:01 10 20' >"$PERSIST_DIR/dev.attributed"
echo '20261116 192.168.1.2 50 60 aa:bb:cc:dd:ee:ff' > "$DIR/dev.daily"
echo '20261116|192.168.1.2|video|Direct|70|80' > "$DIR/apps.hist"
echo '20261116|192.0.2.9|video|VPN|20|30|10|2' >> "$DIR/apps.hist"
echo 'new RAM history' > "$DIR/hist.coarse"
if persist; then fail "refuse persistence when USB is absent"; else pass "refuse persistence when USB is absent"; fi
grep -q 'old persistent history' "$PERSIST_DIR/hist.coarse" && pass "USB history is not overwritten while unmounted" || fail "USB history is not overwritten while unmounted"
[ "$persist_ok" = 0 ] && pass "storage status becomes unavailable" || fail "storage status becomes unavailable"

td_date=20261117; td_rx=312; td_tx=406; td_file_rx=300; td_file_tx=400; td_flush=0
# USB returns: merge history and counters exactly once.
printf '/dev/root / ext4 rw 0 0\n/dev/sda1 %s exfat rw 0 0\n' "$T/usb" > "$NF_MOUNTS"
expect_external "$PERSIST_DIR" "USB mount is recognized through nested data directory"
if persist; then pass "persistence resumes after USB mount returns"; else fail "persistence resumes after USB mount returns"; fi
grep -q 'old persistent history' "$PERSIST_DIR/hist.coarse" && grep -q 'new RAM history' "$PERSIST_DIR/hist.coarse" && pass "USB and RAM history are merged" || fail "USB and RAM history are merged"
grep -q '^192\.168\.1\.2 130 240$' "$PERSIST_DIR/dev.day" && pass "device daily counters are added" || fail "device daily counters are added"
grep -q ' 02:00:00:00:00:01 370$' "$PERSIST_DIR/quota.day" && pass "daily MAC quotas are added" || fail "daily MAC quotas are added"
grep -q '^192\.168\.1\.2|video|Direct|1300|2400$' "$PERSIST_DIR/apps.day" && pass "application daily counters are added" || fail "application daily counters are added"
grep -q '^20261117 10300 20400$' "$PERSIST_DIR/traffic.daily" && pass "WAN daily counters are added" || fail "WAN daily counters are added"
grep -q '^20261116 192\.168\.1\.2 550 660 aa:bb:cc:dd:ee:ff$' "$PERSIST_DIR/dev.daily" && pass "historical device counters are merged" || fail "historical device counters are merged"
grep -q '^20261116|192\.168\.1\.2|video|Direct|770|880$' "$PERSIST_DIR/apps.hist" && pass "historical application counters are merged" || fail "historical application counters are merged"
grep -Fxq '20261116|192.0.2.9|video|VPN|120|90|80|11' "$PERSIST_DIR/apps.hist" && pass "Steer counters survive restore" || fail "Steer counters lost on restore"
[ "$persist_ok" = 1 ] && pass "storage status returns to available" || fail "storage status returns to available"

[ "$td_rx $td_tx" = "10312 20406" ] || fail "unflushed increments lost on late USB mount"
# Simulate the following real WAN sample and flush, then undo the fixture clock.
date() { if [ "$1" = +%Y%m%d ]; then echo 20261117; else command date "$@"; fi; }
now=500; dtm=2; rx=3; tx=4; traffic_day 6 8
unset -f date
grep -qx "20261117 10318 20414" "$DIR/traffic.daily" && pass "next flush keeps restored USB and unflushed WAN bytes" || fail "next flush overwrites recovered WAN history"
td_date=
(
	DIR="$T/wan"; mkdir "$DIR"; PERSIST_DIR=
	date() { echo "$day"; }
	day=20261117; dtm=15; rx=0; tx=0
	now=100; traffic_day 7 3
	now=115; traffic_day 12 4
	day=20261118
	now=130; traffic_day 5 1
	now=145; traffic_day 4 3
	collector_stopping=1; persist
	grep -Fxq '20261117 19 7' "$DIR/traffic.daily"
	grep -Fxq '20261118 9 4' "$DIR/traffic.daily"
	[ "$(wc -l < "$DIR/traffic.daily")" -eq 2 ]
)
pass "WAN preserves sub-byte/s samples across midnight and service stop"

(
	DIR="$T/wan-pending"; mkdir "$DIR"; PERSIST_DIR=
	td_date=""; td_rx=0; td_tx=0; td_file_rx=0; td_file_tx=0; td_flush=0; td_pending=""
	date() { echo "$day"; }
	day=20261117; dtm=15; rx=0; tx=0
	now=100; traffic_day 10 100
	now=115; traffic_day 5 50
	mkdir "$DIR/traffic.daily.tmp"
	day=20261118; now=130
	if traffic_day 20 200; then exit 1; fi
	now=145; if traffic_day 40 400; then exit 1; fi
	day=20261119; now=160
	if traffic_day 8 80; then exit 1; fi
	# A clock correction can revisit a deferred date before the write recovers.
	day=20261118; now=120
	if traffic_day 2 20; then exit 1; fi
	grep -Fxq '20261117 10 100' "$DIR/traffic.daily"
	[ "$(wc -l < "$DIR/traffic.daily")" -eq 1 ]
	rmdir "$DIR/traffic.daily.tmp"
	day=20261119; now=175; traffic_day 10 100
	collector_stopping=1; persist; traffic_flush
	grep -Fxq '20261117 15 150' "$DIR/traffic.daily"
	grep -Fxq '20261118 62 620' "$DIR/traffic.daily"
	grep -Fxq '20261119 18 180' "$DIR/traffic.daily"
	[ "$(wc -l < "$DIR/traffic.daily")" -eq 3 ]
	[ -z "$td_pending" ]
	# A new collector reads the same-day persisted baseline exactly once.
	td_date=""; td_rx=0; td_tx=0; td_file_rx=0; td_file_tx=0; td_flush=0
	now=190; traffic_day 5 50; persist
	grep -Fxq '20261119 23 230' "$DIR/traffic.daily"
	[ "$(wc -l < "$DIR/traffic.daily")" -eq 3 ]
)
pass "WAN failed midnight writes retain each deferred date exactly once, including restart"

(
	DIR="$T/wan-stop-failure"; PERSIST_DIR="$T/usb/wan-stop-failure"
	mkdir "$DIR" "$PERSIST_DIR"
	PFILES="dev.day apps.hist traffic.daily"
	persist_need_restore=0; collector_stopping=1
	td_date=20261117; td_rx=312; td_tx=406; td_file_rx=300; td_file_tx=400; td_flush=100; td_pending=""; now=115
	printf '20261117 300 400\n' > "$DIR/traffic.daily"
	printf '20261117 300 400\n' > "$PERSIST_DIR/traffic.daily"
	printf '192.0.2.1 900 600\n' > "$DIR/dev.day"
	printf '192.0.2.1 500 300\n' > "$PERSIST_DIR/dev.day"
	printf '20261116|192.0.2.1|Video|Direct|12|34\n' > "$DIR/apps.hist"
	mkdir "$DIR/traffic.daily.tmp"
	if persist; then exit 1; fi
	[ "$persist_error" = 1 ] && [ "$persist_ok" = 0 ]
	cmp "$DIR/dev.day" "$PERSIST_DIR/dev.day"
	cmp "$DIR/apps.hist" "$PERSIST_DIR/apps.hist"
	grep -Fxq '20261117 300 400' "$PERSIST_DIR/traffic.daily"
	rmdir "$DIR/traffic.daily.tmp"
	persist; persist
	[ "$persist_ok" = 1 ] && [ "$persist_error" = 0 ]
	grep -Fxq '20261117 312 406' "$PERSIST_DIR/traffic.daily"
)
pass "WAN stop write failure does not prevent saving other USB history and is reported"

(
	DIR="$T/wan-pending-usb"; PERSIST_DIR="$T/usb/wan-pending-usb"
	mkdir "$DIR" "$PERSIST_DIR"
	PFILES="traffic.daily"
	persist_need_restore=1
	td_date=""; td_rx=0; td_tx=0; td_file_rx=0; td_file_tx=0; td_flush=0; td_pending=""
	collector_stopping=0; date() { echo "$day"; }
	day=20261117; dtm=15; rx=0; tx=0
	now=100; traffic_day 10 100; now=115; traffic_day 5 50
	printf '20261117 100 1000\n20261118 200 2000\n' > "$PERSIST_DIR/traffic.daily"
	mkdir "$DIR/traffic.daily.tmp"
	day=20261118; now=130
	if traffic_day 20 200; then exit 1; fi
	# USB merge changes the saved baseline, but not the deferred increments.
	persist
	[ "$td_rx $td_tx" = "115 1150" ]
	grep -Fxq '20261118 200 2000' "$PERSIST_DIR/traffic.daily"
	rmdir "$DIR/traffic.daily.tmp"
	now=145; traffic_day 40 400
	collector_stopping=1; persist; persist
	grep -Fxq '20261117 115 1150' "$PERSIST_DIR/traffic.daily"
	grep -Fxq '20261118 260 2600' "$PERSIST_DIR/traffic.daily"
	[ "$(wc -l < "$PERSIST_DIR/traffic.daily")" -eq 2 ]
)
pass "deferred WAN dates survive late USB merge and repeated persistence"

(
	DIR="$T/wan-stop-commit"; mkdir "$DIR"; PERSIST_DIR=
	td_date=""; td_rx=0; td_tx=0; td_file_rx=0; td_file_tx=0; td_flush=0; td_pending=""
	date() { echo "$day"; }
	day=20261117; dtm=15; rx=0; tx=0
	now=100; traffic_day 10 100
	now=115; traffic_day 5 50
	mkdir "$DIR/traffic.daily.tmp"
	day=20261118; now=130
	if traffic_day 20 200; then exit 1; fi
	rmdir "$DIR/traffic.daily.tmp"
	. "$LIFECYCLE"
	collector_install_traps
	# Deliver the stop handler at the most dangerous point: the file has
	# been replaced, but traffic_flush has not cleared its queue yet.
	mv() {
		command mv "$@" || return 1
		if [ "$2" = "$DIR/traffic.daily" ] && [ -n "$td_pending" ]; then
			touch "$DIR/interrupted"
			collector_stop
		fi
	}
	now=145; traffic_day 40 400
	exit 1   # the deferred stop must have finished by now
)
[ -f "$T/wan-stop-commit/interrupted" ]
grep -Fxq '20261117 15 150' "$T/wan-stop-commit/traffic.daily"
grep -Fxq '20261118 60 600' "$T/wan-stop-commit/traffic.daily"
[ "$(wc -l < "$T/wan-stop-commit/traffic.daily")" -eq 2 ]
pass "stop during successful WAN rename does not replay pending deltas"
grep -qx "20261117 192.0.2.2 02:00:00:00:00:01 14 25" "$DIR/dev.attributed" && pass "USB restores sampled directional ownership" || fail "USB lost or reassigned owner"
# Disconnect, collect in RAM, reconnect and verify no double-counting.
printf '/dev/root / ext4 rw 0 0\n' > "$NF_MOUNTS"
echo 'changed while USB absent' >> "$DIR/hist.coarse"
if persist_check; then fail "detect USB removal"; else pass "detect USB removal"; fi
[ "$persist_ok" = 0 ] && pass "storage status marks unavailable" || fail "storage status marks unavailable"
grep -q 'old persistent history' "$PERSIST_DIR/hist.coarse" && grep -q 'new RAM history' "$PERSIST_DIR/hist.coarse" && pass "USB archive is untouched while unmounted" || fail "USB archive is untouched while unmounted"
printf '/dev/root / ext4 rw 0 0\n/dev/sda1 %s exfat rw 0 0\n' "$T/usb" > "$NF_MOUNTS"
if persist_check; then pass "persistence resumes after remount"; else fail "persistence resumes after remount"; fi
grep -q 'changed while USB absent' "$PERSIST_DIR/hist.coarse" && pass "RAM history survives remount" || fail "RAM history survives remount"
grep -q '^192\.168\.1\.2 130 240$' "$PERSIST_DIR/dev.day" && pass "daily totals are not double-counted" || fail "daily totals are not double-counted"
rm -f "$DIR/hist.coarse"
persist_need_restore=1
restore
grep -q 'changed while USB absent' "$DIR/hist.coarse" && pass "history restores from mounted USB" || fail "history restores from mounted USB"

# PERSIST_ANY may allow an explicitly selected custom non-root mount.
printf '/dev/root / ext4 rw 0 0\n/dev/mapper/data %s ext4 rw 0 0\n' "$T/usb" > "$NF_MOUNTS"
PERSIST_ANY=0
expect_internal "$PERSIST_DIR" "unknown block source denied by default"
PERSIST_ANY=1
expect_external "$PERSIST_DIR" "PERSIST_ANY permits a custom non-root mount"

# Internal overlay is opt-in; root and ROM remain prohibited even with opt-in.
printf '/dev/root / ext4 rw 0 0\n/dev/ubi0_1 /overlay ubifs rw 0 0\n' > "$NF_MOUNTS"
PERSIST_DIR=/overlay/nightfall
PERSIST_ANY=0
expect_internal "$PERSIST_DIR" "internal overlay denied without opt-in"
PERSIST_ANY=1
expect_external "$PERSIST_DIR" "explicit opt-in permits internal overlay"

# Internal flash must retain at least 2 MiB for the router.
cat > "$T/df-low" <<'DF'
#!/bin/sh
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/ubi0_1 20000 19000 1000 95%% /overlay\n'
DF
cat > "$T/df-high" <<'DF'
#!/bin/sh
printf 'Filesystem 1024-blocks Used Available Capacity Mounted on\n/dev/ubi0_1 20000 15000 5000 75%% /overlay\n'
DF
chmod +x "$T/df-low" "$T/df-high"
NF_DF="$T/df-low" NF_PERSIST_MIN_FREE_KB=2048
if persist_overlay_space_ok /overlay; then fail "deny internal flash with less than 2 MiB free"; else pass "deny internal flash with less than 2 MiB free"; fi
NF_DF="$T/df-high"
if persist_overlay_space_ok /overlay; then pass "allow internal flash when reserve is available"; else fail "allow internal flash when reserve is available"; fi
PERSIST_DIR="$T/rootdata"
printf '/dev/root / ext4 rw 0 0\n' > "$NF_MOUNTS"
expect_internal "$PERSIST_DIR" "PERSIST_ANY never permits root filesystem"
PERSIST_DIR=/rom/nightfall
printf '/dev/root / ext4 rw 0 0\n/dev/root /rom squashfs ro 0 0\n' > "$NF_MOUNTS"
expect_internal "$PERSIST_DIR" "PERSIST_ANY never permits ROM"

# Legacy app rows without the route-aware schema marker are not merged.
printf '/dev/root / ext4 rw 0 0\n/dev/sda1 %s exfat rw 0 0\n' "$T/usb" > "$NF_MOUNTS"
PERSIST_DIR="$T/usb/legacy"
DIR="$T/ram-legacy"
mkdir -p "$PERSIST_DIR" "$DIR"
PFILES="apps.day apps.hist apps.v"
echo '192.168.1.2|video|900|901' > "$PERSIST_DIR/apps.day"
echo '20261116|192.168.1.2|video|700|701' > "$PERSIST_DIR/apps.hist"
echo '192.168.1.2|video|Direct|100|101' > "$DIR/apps.day"
echo '20261117|192.168.1.2|video|Direct|200|201' > "$DIR/apps.hist"
echo '2' > "$DIR/apps.v"
persist_need_restore=1
restore
grep -q '^192\.168\.1\.2|video|Direct|100|101$' "$DIR/apps.day" && pass "legacy daily app rows are not merged" || fail "legacy daily app rows are not merged"
grep -q '^20261117|192\.168\.1\.2|video|Direct|200|201$' "$DIR/apps.hist" && pass "legacy app history rows are not merged" || fail "legacy app history rows are not merged"
[ "$(cat "$DIR/apps.v")" = 2 ] && pass "route-aware app schema marker is preserved" || fail "route-aware app schema marker is preserved"

PERSIST_DIR="$T/usb/new"
DIR="$T/newram"
mkdir "$DIR"
PFILES="dev.day day.date hist.long"
persist_need_restore=1
echo 20261214 > "$DIR/day.date"
echo '192.168.1.2 1 2' > "$DIR/dev.day"
persist || exit 1
[ "$persist_need_restore" = 0 ] && cmp "$DIR/dev.day" "$PERSIST_DIR/dev.day" || exit 1
echo '192.168.1.2 20 30' > "$PERSIST_DIR/dev.day"
echo 'old' > "$PERSIST_DIR/hist.long"
persist_need_restore=1
cp() { return 1; }
if persist; then fail "failed restore allowed save"; fi
unset -f cp
[ "$persist_need_restore" = 1 ] || exit 1
grep -qx '192.168.1.2 20 30' "$PERSIST_DIR/dev.day" || exit 1
grep -qx '192.168.1.2 1 2' "$DIR/dev.day" || exit 1
persist || exit 1
grep -qx '192.168.1.2 21 32' "$DIR/dev.day" || exit 1
grep -qx old "$DIR/hist.long" || exit 1
pass "empty USB, copy failure, archive protection and retry without double counting"

(
	DIR="$T/late"; PERSIST_DIR="$T/usb/late"
	mkdir "$DIR" "$PERSIST_DIR"
	printf '/dev/root / ext4 rw 0 0\n/dev/sda1 %s exfat rw 0 0\n' "$T/usb" > "$NF_MOUNTS"
	PFILES="dev.daily dev.day dev.attributed day.date apps.day apps.hist apps.ip.day apps.ip.hist apps.v traffic.daily"
	for d in "$DIR" "$PERSIST_DIR"; do echo 20261222 > "$d/day.date"; echo 2 > "$d/apps.v"; done
	for n in 10 100; do
		d=$DIR; [ "$n" = 10 ] || d=$PERSIST_DIR
		echo "20261222 $n 0" > "$d/traffic.daily"
		echo "192.0.2.1 $n 0" > "$d/dev.day"
		echo "192.0.2.1|Google|VPN|$n|0" > "$d/apps.day"
	done
	persist_need_restore=1
	mv() { if [ "$2" = "$DIR/restored" ]; then return 1; fi; command mv "$@"; }
	if restore; then exit 1; fi
	unset -f mv
	grep -qx '192.0.2.1 10 0' "$DIR/dev.day"
	grep -qx '20261222 10 0' "$DIR/traffic.daily"
	restore; restore
	grep -qx '192.0.2.1 110 0' "$DIR/dev.day"
	grep -qx '20261222 110 0' "$DIR/traffic.daily"
	echo 20261221 > "$PERSIST_DIR/day.date"
	echo '192.0.2.2 333 0' > "$PERSIST_DIR/dev.day"
	echo '20261221 192.0.2.2 02:00:00:00:00:11 333 0' > "$PERSIST_DIR/dev.attributed"
	echo '192.0.2.2|YouTube|Direct|333|0' > "$PERSIST_DIR/apps.day"
	echo '192.0.2.2|203.0.113.1|Direct|333|0' > "$PERSIST_DIR/apps.ip.day"
	echo '20261221 333 0' > "$PERSIST_DIR/traffic.daily"
	persist_need_restore=1
	persist; persist
	grep -qx '20261221 192.0.2.2 333 0 02:00:00:00:00:11' "$PERSIST_DIR/dev.daily"
	grep -qx '20261221|192.0.2.2|YouTube|Direct|333|0' "$PERSIST_DIR/apps.hist"
	grep -qx '20261221|192.0.2.2|203.0.113.1|Direct|333|0' "$PERSIST_DIR/apps.ip.hist"
	[ "$(wc -l < "$PERSIST_DIR/apps.hist")" -eq 1 ]
	grep -qx '192.0.2.1 110 0' "$PERSIST_DIR/dev.day"
)
pass "marker failure rolls back and the USB day closes exactly once"

# Configuration validation must require opt-in for /overlay and always reject /.
printf 'PERSIST_ANY=0\n' > "$T/config.default"
if NF_CONF="$T/config" NF_DEF="$T/config.default" NF_NORESTART=1 sh "$CONFIG" set PERSIST_DIR=/overlay/nightfall PERSIST_ANY=0 > "$T/config-denied"; then :; fi
grep -q '"ok":false' "$T/config-denied" || { echo "FAIL: /overlay accepted without opt-in" >&2; exit 1; }
NF_CONF="$T/config" NF_DEF="$T/config.default" NF_NORESTART=1 sh "$CONFIG" set PERSIST_DIR=/overlay/nightfall PERSIST_ANY=1 > "$T/config-allowed"
grep -q '"ok":true' "$T/config-allowed" || { cat "$T/config-allowed"; echo "FAIL: /overlay rejected with opt-in" >&2; exit 1; }
if NF_CONF="$T/config" NF_DEF="$T/config.default" NF_NORESTART=1 sh "$CONFIG" set PERSIST_DIR=/ PERSIST_ANY=1 > "$T/config-root"; then :; fi
grep -q '"ok":false' "$T/config-root" || { echo "FAIL: root path accepted" >&2; exit 1; }

echo
echo "ИТОГО: ok=$ok, ошибок=$bad"
[ "$bad" -eq 0 ]
