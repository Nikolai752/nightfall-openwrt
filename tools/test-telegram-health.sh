#!/bin/sh
# Isolated tests for Telegram health telemetry; no router or Telegram account required.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
CONF="$TMP/nightfall.conf"
DIR="$TMP/nightfall"
LOG="$TMP/tg-health.log"
LOCK="$TMP/health.lock"
NOTIFY="$TMP/notify"
ROUTE="$TMP/route"
cat > "$CONF" <<'CFG'
TG_TOKEN="12345:abcdefghijklmnopqrstuvwxyz"
TG_ROUTE_MODE="vpn"
TG_ROUTE_OUTPUT="steer:zm_vpn2"
CFG
cat > "$NOTIFY" <<'SH'
#!/bin/sh
echo '{"ok":true,"result":{"id":123,"is_bot":true}}'
SH
cat > "$ROUTE" <<'SH'
#!/bin/sh
echo '{"ok":true,"active":true,"mode":"vpn","output":"steer:zm_vpn2"}'
SH
chmod 700 "$NOTIFY" "$ROUTE"
run_health() {
  NF_CONF="$CONF" NF_DIR="$DIR" NF_NOTIFY="$NOTIFY" NF_TG_ROUTE_BIN="$ROUTE" \
    NF_TG_HEALTH_LOG="$LOG" NF_TG_HEALTH_LOCK="$LOCK" \
    sh "$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-telegram-health" "$1"
}
run_health check > "$TMP/ok.json"
grep -Fq '"api_ok":true' "$TMP/ok.json" || { echo "FAIL: API success not reported"; exit 1; }
grep -Fq '"route_ok":true' "$TMP/ok.json" || { echo "FAIL: active route not reported"; exit 1; }
grep -Fq '"history":[[' "$TMP/ok.json" || { echo "FAIL: history row missing"; exit 1; }
cat > "$NOTIFY" <<'SH'
#!/bin/sh
echo '{"ok":false,"description":"timeout"}'
SH
cat > "$ROUTE" <<'SH'
#!/bin/sh
echo '{"ok":true,"active":false,"mode":"vpn"}'
SH
chmod 700 "$NOTIFY" "$ROUTE"
run_health check > "$TMP/fail.json"
grep -Fq '"api_ok":false' "$TMP/fail.json" || { echo "FAIL: API failure not reported"; exit 1; }
grep -Fq '"route_ok":false' "$TMP/fail.json" || { echo "FAIL: inactive route reported as healthy"; exit 1; }
grep -Fq '"error":"timeout"' "$TMP/fail.json" || { echo "FAIL: API error detail missing"; exit 1; }
run_health status > "$TMP/status.json"
grep -Fq '"api_ok":false' "$TMP/status.json" || { echo "FAIL: status does not return last result"; exit 1; }
echo "OK: Telegram health telemetry success/failure/route/history"
