#!/bin/sh
# Test all Telegram history files across USB loss, fallback, reconnect and read-only mounts.
set -eu
STORE=${STORE:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-tg-data-dir}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/fallback" "$T/usb"

run_store() {
	env -i PATH="$PATH" \
		NF_TG_FALLBACK_DIR="$T/fallback" \
		NF_TG_MOUNTS="$T/mounts" \
		NF_TG_TEST_MOUNT_ROOT="$T" \
		"$STORE"
}
assert_row() {
	file=$1
	row=$2
	grep -Fqx "$row" "$file" || {
		echo "Missing row in $file: $row"
		exit 1
	}
}
assert_count() {
	file=$1
	row=$2
	expected=$3
	actual=$(grep -Fxc "$row" "$file" || true)
	[ "$actual" = "$expected" ] || {
		echo "Unexpected duplicate count in $file: expected $expected, got $actual"
		exit 1
	}
}

# Seed every file while USB is unavailable.
printf '%s\n' '100 1 100 10 20 30 40' > "$T/fallback/tg.health"
printf '%s\n' '101 1' > "$T/fallback/bot.health"
printf '%s\n' '102 notify getMe 1' '102 notify sendMessage 1' > "$T/fallback/tg.calls"
printf '%s\n' '103 0 network-down' > "$T/fallback/tg.outage"
printf '%s\n' '104' > "$T/fallback/tg.probe.last"

# USB becomes writable: all five files must migrate.
printf '%s\n' "device $T/usb ext4 rw,relatime 0 0" > "$T/mounts"
D=$(run_store)
USB="$T/usb/nightfall/telegram"
[ "$D" = "$USB" ] || { echo "USB path not selected: $D"; exit 1; }
for name in tg.health bot.health tg.calls tg.outage tg.probe.last; do
	[ -s "$USB/$name" ] || { echo "Missing migrated file: $name"; exit 1; }
done
assert_row "$USB/tg.health" '100 1 100 10 20 30 40'
assert_row "$USB/bot.health" '101 1'
assert_row "$USB/tg.calls" '102 notify getMe 1'
assert_row "$USB/tg.calls" '102 notify sendMessage 1'
assert_row "$USB/tg.outage" '103 0 network-down'
assert_row "$USB/tg.probe.last" '104'

# Repeated selection must not create a temporary write-probe file.
if find "$USB" -name '.write-test.*' -print | grep -q .; then
	echo "USB selector left a write-probe file behind"
	exit 1
fi

# Repeated selection of the same USB must not duplicate migrated rows.
D=$(run_store)
[ "$D" = "$USB" ] || { echo "USB selection changed unexpectedly: $D"; exit 1; }
assert_count "$USB/tg.calls" '102 notify getMe 1' 1
assert_count "$USB/tg.calls" '102 notify sendMessage 1' 1

# A read-only USB must be rejected; new records go to /tmp fallback.
printf '%s\n' "device $T/usb ext4 ro,relatime 0 0" > "$T/mounts"
D=$(run_store)
[ "$D" = "$T/fallback" ] || { echo "read-only USB was not rejected: $D"; exit 1; }
printf '%s\n' '200 1 200 20 30 40 50' >> "$T/fallback/tg.health"
printf '%s\n' '201 0' >> "$T/fallback/bot.health"
# Include an exact duplicate plus a distinct event in the same second.
printf '%s\n' '102 notify getMe 1' '202 notify getUpdates 1' '202 notify sendMessage 0' >> "$T/fallback/tg.calls"
printf '%s\n' '203 0 dns-failure' > "$T/fallback/tg.outage"
printf '%s\n' '204' > "$T/fallback/tg.probe.last"

# USB returns: merge all five files, preserving same-second distinct events.
printf '%s\n' "device $T/usb ext4 rw,relatime 0 0" > "$T/mounts"
D=$(run_store)
[ "$D" = "$USB" ] || { echo "USB was not reselected: $D"; exit 1; }
assert_row "$USB/tg.health" '100 1 100 10 20 30 40'
assert_row "$USB/tg.health" '200 1 200 20 30 40 50'
assert_row "$USB/bot.health" '101 1'
assert_row "$USB/bot.health" '201 0'
assert_row "$USB/tg.calls" '102 notify getMe 1'
assert_row "$USB/tg.calls" '102 notify sendMessage 1'
assert_row "$USB/tg.calls" '202 notify getUpdates 1'
assert_row "$USB/tg.calls" '202 notify sendMessage 0'
assert_row "$USB/tg.outage" '203 0 dns-failure'
[ "$(wc -l < "$USB/tg.outage" | tr -d ' ')" = 1 ] || { echo "outage state contains stale rows"; exit 1; }
assert_row "$USB/tg.probe.last" '204'
[ "$(wc -l < "$USB/tg.probe.last" | tr -d ' ')" = 1 ] || { echo "probe timestamp was concatenated or duplicated"; exit 1; }
assert_count "$USB/tg.calls" '102 notify getMe 1' 1

# A second disconnect/reconnect cycle must remain lossless and idempotent.
printf '%s\n' "device $T/usb ext4 ro,relatime 0 0" > "$T/mounts"
D=$(run_store)
[ "$D" = "$T/fallback" ] || { echo "second fallback failed: $D"; exit 1; }
printf '%s\n' '300 1 300 30 40 50 60' >> "$T/fallback/tg.health"
printf '%s\n' '301 1' >> "$T/fallback/bot.health"
printf '%s\n' '302 notify sendMessage 1' >> "$T/fallback/tg.calls"
printf '%s\n' '303 304 recovered' > "$T/fallback/tg.outage"
printf '%s\n' '304' > "$T/fallback/tg.probe.last"
printf '%s\n' "device $T/usb ext4 rw,relatime 0 0" > "$T/mounts"
D=$(run_store)
[ "$D" = "$USB" ] || { echo "second USB reconnect failed: $D"; exit 1; }
assert_row "$USB/tg.health" '300 1 300 30 40 50 60'
assert_row "$USB/bot.health" '301 1'
assert_row "$USB/tg.calls" '302 notify sendMessage 1'
assert_row "$USB/tg.outage" '303 304 recovered'
[ "$(wc -l < "$USB/tg.outage" | tr -d ' ')" = 1 ] || { echo "outage state duplicated after second reconnect"; exit 1; }
assert_row "$USB/tg.probe.last" '304'
[ "$(wc -l < "$USB/tg.probe.last" | tr -d ' ')" = 1 ] || { echo "probe timestamp duplicated after second reconnect"; exit 1; }
assert_count "$USB/tg.calls" '102 notify getMe 1' 1
assert_count "$USB/tg.calls" '202 notify getUpdates 1' 1
assert_count "$USB/tg.calls" '202 notify sendMessage 0' 1

echo "Telegram storage: all five files, USB fallback, read-only mount, reconnect and deduplication OK"
