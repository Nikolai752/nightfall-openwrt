#!/bin/sh
# Test all Telegram history files across USB loss, fallback, reconnect and read-only mounts.
set -eu
STORE=${STORE:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-tg-data-dir}
STORE=$(cd "$(dirname "$STORE")" && pwd)/$(basename "$STORE")
STORE_LIB=${STORE_LIB:-$(dirname "$STORE")/nightfall-tg-store-lib}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/fallback" "$T/usb"
LOCK="$T/tg-store.lock"

run_env() {
	env -i PATH="$PATH" \
		NF_TG_FALLBACK_DIR="$T/fallback" \
		NF_TG_MOUNTS="$T/mounts" \
		NF_TG_TEST_MOUNT_ROOT="$T" \
		NF_TG_STORE_BIN="$STORE" \
		NF_TG_STORE_LIB="$STORE_LIB" \
		NF_TG_STORE_LOCK="$LOCK" \
		"$@"
}
run_store() { run_env "$STORE"; }
run_append() {
	run_env sh -c '. "$NF_TG_STORE_LIB"; tg_store_append "$1" "$2"' sh "$1" "$2"
}
run_replace() {
	run_env sh -c '. "$NF_TG_STORE_LIB"; tg_store_replace "$1" "$2"' sh "$1" "$2"
}
run_append_marked() {
	run_env sh -c '. "$NF_TG_STORE_LIB"; : > "$3"; tg_store_append "$1" "$2"' sh "$1" "$2" "$3"
}
run_replace_marked() {
	run_env sh -c '. "$NF_TG_STORE_LIB"; : > "$3"; tg_store_replace "$1" "$2"' sh "$1" "$2" "$3"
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

# Concurrent regression: hold migration after the fallback snapshot was merged,
# then start writers for all five files before the active path is switched.
printf '%s\n' "device $T/usb ext4 ro,relatime 0 0" > "$T/mounts"
D=$(run_store)
[ "$D" = "$T/fallback" ] || { echo "concurrency setup did not switch to fallback: $D"; exit 1; }
run_append tg.health '500 1 500 10 20 30 40'
run_append bot.health '501 0'
run_append tg.calls '502 notify concurrentSeed 1'
run_replace tg.outage '503 0 concurrent-outage'
run_replace tg.probe.last '504'

printf '%s\n' "device $T/usb ext4 rw,relatime 0 0" > "$T/mounts"
READY="$T/migration-ready"
env -i PATH="$PATH" \
	NF_TG_FALLBACK_DIR="$T/fallback" \
	NF_TG_MOUNTS="$T/mounts" \
	NF_TG_TEST_MOUNT_ROOT="$T" \
	NF_TG_STORE_BIN="$STORE" \
	NF_TG_STORE_LIB="$STORE_LIB" \
	NF_TG_STORE_LOCK="$LOCK" \
	NF_TG_TEST_MERGE_READY="$READY" \
	NF_TG_TEST_MIGRATION_PAUSE=2 \
	"$STORE" >/dev/null &
MIGRATOR=$!
wait_ready=0
while [ ! -e "$READY" ] && [ "$wait_ready" -lt 100 ]; do sleep 0.02; wait_ready=$((wait_ready + 1)); done
[ -e "$READY" ] || { echo "migration did not reach deterministic merge checkpoint"; kill "$MIGRATOR" 2>/dev/null || true; exit 1; }

run_append_marked tg.health '510 1 510 11 21 31 41' "$T/writer-health.started" &
W1=$!
run_append_marked bot.health '511 1' "$T/writer-bot.started" &
W2=$!
run_append_marked tg.calls '512 notify concurrentWrite 1' "$T/writer-calls.started" &
W3=$!
run_replace_marked tg.outage '513 514 concurrent-recovered' "$T/writer-outage.started" &
W4=$!
run_replace_marked tg.probe.last '515' "$T/writer-probe.started" &
W5=$!
for marker in "$T/writer-health.started" "$T/writer-bot.started" "$T/writer-calls.started" "$T/writer-outage.started" "$T/writer-probe.started"; do
	wait_ready=0
	while [ ! -e "$marker" ] && [ "$wait_ready" -lt 100 ]; do sleep 0.01; wait_ready=$((wait_ready + 1)); done
	[ -e "$marker" ] || { echo "concurrent writer did not reach lock: $marker"; exit 1; }
done
wait "$MIGRATOR"
wait "$W1"; wait "$W2"; wait "$W3"; wait "$W4"; wait "$W5"
assert_row "$USB/tg.health" '500 1 500 10 20 30 40'
assert_row "$USB/tg.health" '510 1 510 11 21 31 41'
assert_row "$USB/bot.health" '501 0'
assert_row "$USB/bot.health" '511 1'
assert_row "$USB/tg.calls" '502 notify concurrentSeed 1'
assert_row "$USB/tg.calls" '512 notify concurrentWrite 1'
assert_row "$USB/tg.outage" '513 514 concurrent-recovered'
[ "$(wc -l < "$USB/tg.outage" | tr -d ' ')" = 1 ] || { echo "concurrent outage state is not a single atomic value"; exit 1; }
assert_row "$USB/tg.probe.last" '515'
[ "$(wc -l < "$USB/tg.probe.last" | tr -d ' ')" = 1 ] || { echo "concurrent probe state is not a single atomic value"; exit 1; }
if grep -Fqx '510 1 510 11 21 31 41' "$T/fallback/tg.health" 2>/dev/null; then
	echo "concurrent API sample was written to stale fallback after migration"
	exit 1
fi

# A background child started while its parent owns the lock must clear the
# inherited lock-held marker and acquire its own lock instead of bypassing it.
LOCK_READY="$T/lock-owner.ready"
WRITER_DONE="$T/lock-writer.done"
run_env sh -c '. "$NF_TG_STORE_LIB"; tg_store_lock || exit 1; : > "$1"; sleep 1; tg_store_unlock' sh "$LOCK_READY" &
LOCK_OWNER=$!
wait_ready=0
while [ ! -e "$LOCK_READY" ] && [ "$wait_ready" -lt 100 ]; do sleep 0.01; wait_ready=$((wait_ready + 1)); done
[ -e "$LOCK_READY" ] || { echo "lock owner did not acquire shared lock"; exit 1; }
run_env env NF_TG_STORE_LOCK_HELD=0 sh -c '. "$NF_TG_STORE_LIB"; tg_store_append tg.calls "520 notify child-after-parent-lock 1"; : > "$1"' sh "$WRITER_DONE" &
LOCK_WRITER=$!
sleep 0.15
[ ! -e "$WRITER_DONE" ] || { echo "background writer bypassed a lock still owned by its parent"; exit 1; }
wait "$LOCK_OWNER"
wait "$LOCK_WRITER"
[ -e "$WRITER_DONE" ] || { echo "background writer did not resume after parent unlocked"; exit 1; }
assert_row "$USB/tg.calls" '520 notify child-after-parent-lock 1'

echo "Telegram storage: all five files, sequential reconnect, concurrent migration/write lock and atomic state replacement OK"
