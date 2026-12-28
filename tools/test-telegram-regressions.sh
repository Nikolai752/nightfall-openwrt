#!/bin/sh
# Exercise Telegram delivery and quota data as consumed by the bot and LuCI.
# Nothing reaches Telegram or the firewall. All state and commands are local.
set -eu
root=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
app="$root/luci-app-nightfall-monitor"
notify="$app/root/usr/libexec/nightfall-notify"
T=$(mktemp -d "${TMPDIR:-/tmp}/nightfall-tg-test.XXXXXX")
trap 'rm -rf "$T"' EXIT
export NF_CONF="$T/config" NF_DIR="$T" TMPDIR="$T" NF_CURL="$T/curl" NF_NOSLEEP=1
export NF_TG_STORE_LOCK="$T/lock" NF_TG_DATA_DIR="$T" NF_TG_STORE_BIN="$T/store"
export NF_TG_ROUTE_BIN="$T/route" NF_BACKUP_TOOL="$T/backup" NF_TG_MATRIX_LOCK="$T/matrix"
unset NF_TG_STORE_LOCK_HELD
printf 'TG=1\nTG_TOKEN=fixture\nTG_CHAT=42\nTG_ROUTE_MODE=system\n' > "$NF_CONF"
printf '%s\n' '#!/bin/sh' 'echo "$NF_DIR"' > "$T/store"
cat > "$T/route" <<'STUB'
#!/bin/sh
echo '{"ok":true}'
STUB
cat > "$T/curl" <<'STUB'
#!/bin/sh
cat >/dev/null
echo sent >> "$NF_DIR/sent"
echo '{"ok":true}'
STUB
cat > "$T/backup" <<'STUB'
#!/bin/sh
echo 'volume "USB"'
echo 'unavailable'
exit 1
STUB
chmod +x "$T/store" "$T/curl" "$T/route" "$T/backup"

if sh "$notify" backup > "$T/result"; then exit 1; fi
node -e '
const result = JSON.parse(require("node:fs").readFileSync(process.argv[1]));
if (result.ok !== false || !result.error.includes("USB") || !result.error.includes("unavailable")) process.exit(1);
' "$T/result"
[ ! -e "$T/sent" ]
echo "OK: multi-line backup failures return valid diagnostic JSON"

# There is one remaining slot after expiring old records. Parallel callers
# must not all claim it, even when the clock has moved backwards after boot.
awk -v now="$(date +%s)" 'BEGIN { for (i=0;i<29;i++) print now-i; print now-4000; print now+86400 }' > "$T/tg.rate"
for i in 1 2 3 4; do sh "$notify" send fixture & done
wait
[ "$(wc -l < "$T/tg.rate")" -eq 30 ]
[ "$(wc -l < "$T/sent")" -eq 1 ]
if sh "$notify" send-report fixture; then exit 1; fi
[ "$(wc -l < "$T/sent")" -eq 1 ]
echo "OK: concurrent alerts share one hourly limit and reports require delivery"

# Run the actual block command parser, quota arithmetic and JSON writers.
# Stub live discovery, group UUID generation and nftables application.
export NF_BLOCK="$T/blocks" NF_GROUPS="$T/groups" NF_DEVICES="$T/devices"
export NF_TODAY=20261201 NF_DOW=2 NF_NOW=1221 NF_LEASES="$T/leases"
B="$app/modules/block"
cat "$B/config-devices.sh.part" "$B/schedules.sh.part" "$B/quotas.sh.part" "$B/groups.sh.part" > "$T/block"
cat >> "$T/block" <<'STUB'
writer_lock() { :; }
own_macs() { :; }
wifi_macs() { :; }
device_snapshot() { :; }
remember_shared_radios() { known_relays=; }
live_list() { :; }
annotate_live() { :; }
apply_reply() { echo '{"ok":true}'; }
gset() { printf '%s|%s|%s|%s|%s|%s|%s|%s|\n' "$@" > "$GLIST"; }
STUB
cat "$B/commands.sh.part" >> "$T/block"
mac=02:10:20:30:40:50
printf '%s %s 9437184\n' "$NF_TODAY" "$mac" > "$T/quota.day"
printf '%s|Name|phone|Home\n' "$mac" > "$NF_DEVICES"
printf 'Home|0|||008||||\n' > "$NF_GROUPS"
check_limit() {
	sh "$T/block" list access > "$T/result"
	node -e '
	const a = require("node:assert/strict");
	const d = JSON.parse(require("node:fs").readFileSync(process.argv[1])).devices[0];
	a.deepEqual([d.quota,d.ownQuota,d.reason],[+process.argv[2],+process.argv[3],process.argv[4]]);
	' "$T/result" "$@"
}
check_limit 8 0 quota
sh "$T/block" gquota Home 010 | grep -q '"ok":true'
[ "$(cut -d'|' -f5 "$NF_GROUPS")" = 10 ]
check_limit 10 0 ''
sh "$T/block" quota "$mac" 008 | grep -q '"ok":true'
[ "$(cut -d'|' -f6 "$NF_BLOCK")" = 8 ]
check_limit 8 8 quota
sh "$T/block" quota "$mac" 000 | grep -q '"ok":false'
sh "$T/block" gquota Home 1000001 | grep -q '"ok":false'
echo "OK: individual and group limits use decimal MB, including existing padded records"
