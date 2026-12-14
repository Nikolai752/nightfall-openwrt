#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
SCRIPT="$ROOT/luci-app-nightfall-monitor/root/etc/uci-defaults/40_nightfall-collector"
DEFAULTS="$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/nightfall-monitor.conf.default"
KEEP="$ROOT/luci-app-nightfall-monitor/root/lib/upgrade/keep.d/nightfall-monitor"
grep -Fxq '/etc/nightfall-dns-keep-default-migrated-v1' "$KEEP" || { echo "FAIL: migration marker is not preserved on sysupgrade" >&2; exit 1; }
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
mkdir -p "$TMP/etc" "$TMP/init" "$TMP/state"
cat > "$TMP/init/nightfall-collector" <<'INIT'
#!/bin/sh
echo "$*" >> "$NF_INIT_LOG"
[ "$*" != "${NF_FAIL_INIT:-never}" ]
INIT
chmod 755 "$TMP/init/nightfall-collector"
export NF_INIT_LOG="$TMP/init.log"
run_defaults() {
  NF_NIGHTFALL_CONF="$TMP/etc/nightfall-monitor.conf" \
  NF_NIGHTFALL_DEF="$DEFAULTS" \
  NF_NIGHTFALL_MIGRATION_MARKER="$TMP/etc/migrated" \
  NF_NIGHTFALL_FLOW_MARKER="$TMP/etc/migrated-flow" \
  NF_NIGHTFALL_INIT="$TMP/init/nightfall-collector" \
  NF_NIGHTFALL_ETC_DIR="$TMP/etc" \
  NF_NIGHTFALL_DIR="$TMP/state" \
  sh "$SCRIPT"
}
fail() { echo "FAIL: $*" >&2; exit 1; }

# Existing explicit retention must survive even without a migration marker.
cat > "$TMP/etc/nightfall-monitor.conf" <<'CONF'
APPS=1
DNS_KEEP_HOURS=24
TG_TOKEN=preserve-me
PERSIST_DIR=/mnt/sda1/nightfall
CONF
printf 'stale app classification\n' > "$TMP/state/ct.apps.state"
printf 'conntrack byte baseline\n' > "$TMP/state/ct.state"
run_defaults
grep -qx 'DNS_KEEP_HOURS=24' "$TMP/etc/nightfall-monitor.conf" || fail "explicit 24h retention was overwritten"
grep -qx 'APPS=1' "$TMP/etc/nightfall-monitor.conf" || fail "APPS setting was changed"
grep -qx 'TG_TOKEN=preserve-me' "$TMP/etc/nightfall-monitor.conf" || fail "Telegram token was changed"
grep -qx 'PERSIST_DIR=/mnt/sda1/nightfall' "$TMP/etc/nightfall-monitor.conf" || fail "persistence path was changed"
[ -f "$TMP/etc/migrated" ] || fail "migration marker was not created"
[ -f "$TMP/etc/migrated-flow" ] || fail "flow-cache reset marker was not created"
[ ! -e "$TMP/state/ct.apps.state" ] || fail "stale per-flow app labels were not invalidated"
grep -qx "conntrack byte baseline" "$TMP/state/ct.state" || fail "conntrack byte baselines were deleted"
grep -qx 'enable' "$NF_INIT_LOG" || fail "collector service was not enabled"
grep -qx 'restart' "$NF_INIT_LOG" || fail "collector service was not restarted"

# After migration a user's explicit 24h choice survives subsequent package upgrades.
sed 's/^DNS_KEEP_HOURS=6$/DNS_KEEP_HOURS=24/' "$TMP/etc/nightfall-monitor.conf" > "$TMP/etc/custom.conf"
mv "$TMP/etc/custom.conf" "$TMP/etc/nightfall-monitor.conf"
printf 'user app classification\n' > "$TMP/state/ct.apps.state"
run_defaults
grep -qx 'DNS_KEEP_HOURS=24' "$TMP/etc/nightfall-monitor.conf" || fail "a later user-selected 24h value was overwritten"
grep -qx "user app classification" "$TMP/state/ct.apps.state" || fail "a later custom update unexpectedly cleared app labels"

# An intermediate v1 migration may already have converted DNS_KEEP_HOURS and
# created its marker before flow-cache cleanup was added. The new independent
# marker must still clear stale labels while preserving the user's current value.
rm -f "$TMP/etc/migrated-flow"
printf 'stale label from earlier v1 build\n' > "$TMP/state/ct.apps.state"
run_defaults
grep -qx 'DNS_KEEP_HOURS=24' "$TMP/etc/nightfall-monitor.conf" || fail "legacy v1 marker did not preserve the user DNS retention choice"
[ ! -e "$TMP/state/ct.apps.state" ] || fail "legacy v1 install retained stale flow labels"
[ -f "$TMP/etc/migrated-flow" ] || fail "legacy v1 install did not receive the flow-cache reset marker"
printf 'new label after reset\n' > "$TMP/state/ct.apps.state"
run_defaults
grep -qx "new label after reset" "$TMP/state/ct.apps.state" || fail "flow labels were repeatedly reset after the new marker"


# A failed flow-cache reset must not create its own marker. Simulate an existing
# retention v1 marker so this specifically exercises the independent cache migration.
mkdir -p "$TMP/etc"
printf 'DNS_KEEP_HOURS=24\nAPPS=1\n' > "$TMP/etc/nightfall-monitor.conf"
: > "$TMP/etc/migrated-failed"
rm -f "$TMP/state/ct.apps.state"
mkdir "$TMP/state/ct.apps.state"
if NF_NIGHTFALL_CONF="$TMP/etc/nightfall-monitor.conf" \
   NF_NIGHTFALL_DEF="$DEFAULTS" \
   NF_NIGHTFALL_MIGRATION_MARKER="$TMP/etc/migrated-failed" \
   NF_NIGHTFALL_FLOW_MARKER="$TMP/etc/migrated-flow-failed" \
   NF_NIGHTFALL_INIT="$TMP/init/nightfall-collector" \
   NF_NIGHTFALL_ETC_DIR="$TMP/etc" \
   NF_NIGHTFALL_DIR="$TMP/state" \
   sh "$SCRIPT"; then
  fail "migration succeeded despite an unremovable flow-state path"
fi
grep -qx 'DNS_KEEP_HOURS=24' "$TMP/etc/nightfall-monitor.conf" || fail "cache cleanup failure unexpectedly changed the user's DNS retention value"
[ -f "$TMP/etc/migrated-failed" ] || fail "existing retention migration marker was removed"
[ ! -e "$TMP/etc/migrated-flow-failed" ] || fail "failed cache cleanup wrote its completion marker"
rmdir "$TMP/state/ct.apps.state"

# A different existing custom value is never changed by the one-time migration.
printf 'DNS_KEEP_HOURS=48\nAPPS=1\n' > "$TMP/etc/nightfall-monitor.conf"
rm -f "$TMP/etc/migrated"
run_defaults
grep -qx 'DNS_KEEP_HOURS=48' "$TMP/etc/nightfall-monitor.conf" || fail "custom 48h value was changed"

# Fresh installs copy the shipped defaults (6h) and do not require manual migration.
rm -f "$TMP/etc/nightfall-monitor.conf" "$TMP/etc/migrated" "$TMP/etc/migrated-flow"
run_defaults
grep -qx 'DNS_KEEP_HOURS=6' "$TMP/etc/nightfall-monitor.conf" || fail "fresh install did not receive 6h default"
[ -f "$TMP/etc/migrated-flow" ] || fail "fresh install did not create the flow-cache reset marker"

for action in enable restart; do
  if NF_FAIL_INIT="$action" run_defaults; then fail "service $action failure was ignored"; fi
done

echo "DNS retention migration tests: all passed."
