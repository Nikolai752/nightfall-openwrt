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
NOW=$(date +%s)
printf '%s 1\n%s 0\n' "$((NOW - 100))" "$((NOW - 50))" > "$TMP/tg-delivery.log"
run_health status > "$TMP/analytics.json"
grep -Fq '"messages_sent_24h":1' "$TMP/analytics.json" || { echo "FAIL: successful delivery count missing"; exit 1; }
grep -Fq '"messages_failed_24h":1' "$TMP/analytics.json" || { echo "FAIL: failed delivery count missing"; exit 1; }
grep -Fq '"delivery_rate":50.0' "$TMP/analytics.json" || { echo "FAIL: delivery success rate incorrect"; exit 1; }
# The notifier's health action must reuse the live VPN route, not call route apply.
ROUTE_CALLS="$TMP/route.calls"
CURL_CALLS="$TMP/curl.calls"
cat > "$ROUTE" <<'SH'
#!/bin/sh
echo "$1" >> "$ROUTE_CALLS"
[ "$1" = status ] && echo '{"ok":true,"active":true,"mode":"vpn","output":"steer:zm_vpn2"}'
SH
cat > "$TMP/curl" <<'SH'
#!/bin/sh
echo called >> "$CURL_CALLS"
cat >/dev/null
echo '{"ok":true,"result":{"id":123,"is_bot":true}}'
SH
chmod 700 "$ROUTE" "$TMP/curl"
mkdir -p "$TMP/bin"
cat > "$TMP/bin/id" <<'SH'
#!/bin/sh
case "$1:$2" in
  healthtest:) exit 0 ;;
  -u:healthtest) echo 123 ;;
  *) exec /usr/bin/id "$@" ;;
esac
SH
cat > "$TMP/bin/su" <<'SH'
#!/bin/sh
while [ "$#" -gt 0 ] && [ "$1" != "--" ]; do shift; done
[ "$#" -gt 0 ] && shift
exec "$@"
SH
chmod 700 "$TMP/bin/id" "$TMP/bin/su"
NF_CONF="$CONF" NF_TG_ROUTE_BIN="$ROUTE" NF_TG_USER=healthtest NF_CURL="$TMP/curl" PATH="$TMP/bin:$PATH" \
  ROUTE_CALLS="$ROUTE_CALLS" CURL_CALLS="$CURL_CALLS" \
  sh "$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-notify" health > "$TMP/notifier.json"
grep -Fq '"ok":true' "$TMP/notifier.json" || { echo "FAIL: read-only notifier health probe failed"; exit 1; }
grep -Fxq status "$ROUTE_CALLS" || { echo "FAIL: health probe did not verify current route"; exit 1; }
if grep -Fxq apply "$ROUTE_CALLS"; then echo "FAIL: health probe reapplied the VPN route"; exit 1; fi
grep -Fq called "$CURL_CALLS" || { echo "FAIL: health probe did not call Telegram API"; exit 1; }
# Delivery accounting stores only timestamps and success bits, never message text or bot tokens.
CONF_SYSTEM="$TMP/system.conf"
cat > "$CONF_SYSTEM" <<'CFG'
TG_TOKEN="12345:abcdefghijklmnopqrstuvwxyz"
TG_CHAT="123456789"
CFG
mkdir -p "$TMP/delivery-dir"
cat > "$TMP/curl-delivered" <<'SH'
#!/bin/sh
cat >/dev/null
echo '{"ok":true,"result":{"message_id":7}}'
SH
chmod 700 "$TMP/curl-delivered"
NF_CONF="$CONF_SYSTEM" NF_DIR="$TMP/delivery-dir" NF_CURL="$TMP/curl-delivered" \
  NF_TG_ROUTE_BIN="$TMP/no-route-helper" sh "$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-notify" test > "$TMP/delivered.json"
grep -Fq '"ok":true' "$TMP/delivered.json" || { echo "FAIL: fake Telegram delivery should succeed"; exit 1; }
grep -Eq '^[0-9]+ 1 || { echo "FAIL: successful delivery was not recorded"; exit 1; }
cat > "$TMP/curl-failed" <<'SH'
#!/bin/sh
cat >/dev/null
echo '{"ok":false,"description":"timeout"}'
SH
chmod 700 "$TMP/curl-failed"
NF_CONF="$CONF_SYSTEM" NF_DIR="$TMP/delivery-dir" NF_CURL="$TMP/curl-failed" \
  NF_TG_ROUTE_BIN="$TMP/no-route-helper" sh "$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-notify" test > "$TMP/failed.json"
grep -Eq '^[0-9]+ 0 || { echo "FAIL: failed delivery was not recorded"; exit 1; }
echo "OK: Telegram health telemetry success/failure/route/history"
 "$TMP/delivery-dir/tg-delivery.log" || { echo "FAIL: successful delivery was not recorded"; exit 1; }
cat > "$TMP/curl-failed" <<'SH'
#!/bin/sh
cat >/dev/null
echo '{"ok":false,"description":"timeout"}'
SH
chmod 700 "$TMP/curl-failed"
NF_CONF="$CONF_SYSTEM" NF_DIR="$TMP/delivery-dir" NF_CURL="$TMP/curl-failed" \
  NF_TG_ROUTE_BIN="$TMP/no-route-helper" sh "$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-notify" test > "$TMP/failed.json"
grep -Eq '^[0-9]+ 0$' $TMP/delivery-dir/tg-delivery.log" || { echo "FAIL: failed delivery was not recorded"; exit 1; }
echo "OK: Telegram health telemetry success/failure/route/history"
 "$TMP/delivery-dir/tg-delivery.log" || { echo "FAIL: failed delivery was not recorded"; exit 1; }
echo "OK: Telegram health telemetry success/failure/route/history"
 "$TMP/delivery-dir/tg-delivery.log" || { echo "FAIL: successful delivery was not recorded"; exit 1; }
cat > "$TMP/curl-failed" <<'SH'
#!/bin/sh
cat >/dev/null
echo '{"ok":false,"description":"timeout"}'
SH
chmod 700 "$TMP/curl-failed"
NF_CONF="$CONF_SYSTEM" NF_DIR="$TMP/delivery-dir" NF_CURL="$TMP/curl-failed" \
  NF_TG_ROUTE_BIN="$TMP/no-route-helper" sh "$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-notify" test > "$TMP/failed.json"
grep -Eq '^[0-9]+ 0$' $TMP/delivery-dir/tg-delivery.log" || { echo "FAIL: failed delivery was not recorded"; exit 1; }
echo "OK: Telegram health telemetry success/failure/route/history"
