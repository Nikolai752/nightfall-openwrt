#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
HELPER="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-fan-alert"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/state"
cat > "$T/conf" <<'EOF'
TG=1
TG_ALERTS=1
FAN_ALERTS=1
FAN_ALERT_LANG=ru
FAN_ALERT_PWM=100
FAN_ALERT_HOLD=60
FAN_ALERT_RISE=2
FAN_ALERT_COOLDOWN=600
EOF
cat > "$T/notify" <<EOF
#!/bin/sh
[ "\$1" = send ] || exit 1
printf '%s\\n' "\$2" >> "$T/sent"
EOF
chmod +x "$T/notify"
run() {
	NF_CONF="$T/conf" NF_DIR="$T/state" NF_NOTIFY="$T/notify" sh "$HELPER" "$1" "$2" "$3"
}
run_with_conf() {
	NF_CONF="$1" NF_DIR="$2" NF_NOTIFY="$T/notify" sh "$HELPER" "$3" "$4" "$5"
}
count() { [ -f "$T/sent" ] && wc -l < "$T/sent" | tr -d ' ' || echo 0; }

# First high-PWM sample starts the observation window; a rise after 60 s alerts.
run 100 50.0 1000
[ "$(count)" = 0 ] || { echo "FAIL: early alert"; exit 1; }
run -1 51.0 1030
run 100 52.0 1060
[ "$(count)" = 0 ] || { echo "FAIL: missing PWM sensor did not reset the observation window"; exit 1; }
run 100 54.0 1120
[ "$(count)" = 1 ] || { echo "FAIL: sustained rise did not alert after a fresh observation window"; exit 1; }

# Repeated samples do not spam; the helper starts a fresh observation window.
run 100 53.0 1120
[ "$(count)" = 1 ] || { echo "FAIL: duplicate alert"; exit 1; }

# A PWM drop resets the sustained condition.
run 90 54.0 1180
run 100 54.0 1195
run 100 56.0 1255
[ "$(count)" = 1 ] || { echo "FAIL: cooldown not respected"; exit 1; }

# Missing sensor / invalid temperature must never send.
run -1 60.0 2000
run 100 -1 2060
[ "$(count)" = 1 ] || { echo "FAIL: alert sent without valid sensors"; exit 1; }

# A non-zero fractional digit must be converted to tenths, not multiplied by ten.
run 100 50.8 3000
run 100 52.8 3060
[ "$(count)" = 2 ] || { echo "FAIL: decimal temperature rise was not detected"; exit 1; }

# Integer-to-decimal input transitions must remain numerically consistent.
run 100 50 4000
run 100 52.0 4060
[ "$(count)" = 3 ] || { echo "FAIL: integer/decimal temperature transition was misread"; exit 1; }

# Malformed fractional data must be ignored safely, not evaluated as shell arithmetic.
run 100 52..8 5000
run 100 52.8.1 5060
[ "$(count)" = 3 ] || { echo "FAIL: malformed temperature triggered an alert"; exit 1; }

# Disabling Telegram fan alerts must also discard an in-progress observation window.
sed 's/^FAN_ALERTS=1$/FAN_ALERTS=0/' "$T/conf" > "$T/conf-disabled"
run_with_conf "$T/conf" "$T/disabled-state" 100 50.0 6000
run_with_conf "$T/conf-disabled" "$T/disabled-state" 100 51.0 6030
run_with_conf "$T/conf" "$T/disabled-state" 100 52.0 6060
[ "$(count)" = 3 ] || { echo "FAIL: re-enabling alerts reused a disabled observation window"; exit 1; }
run_with_conf "$T/conf" "$T/disabled-state" 100 54.0 6120
[ "$(count)" = 4 ] || { echo "FAIL: fresh observation window after re-enabling did not alert"; exit 1; }

# Older configurations may not have TG_ALERTS; preserve the historical default of enabled.
sed '/^TG_ALERTS=/d' "$T/conf" > "$T/conf-legacy"
run_with_conf "$T/conf-legacy" "$T/legacy-state" 100 50.0 7000
run_with_conf "$T/conf-legacy" "$T/legacy-state" 100 52.0 7060
[ "$(count)" = 5 ] || { echo "FAIL: legacy config without TG_ALERTS lost the default alert behavior"; exit 1; }

# Alert text follows the explicit language setting and keeps live measurements.
for lang in en zh; do
	sed "s/^FAN_ALERT_LANG=.*/FAN_ALERT_LANG=$lang/" "$T/conf" > "$T/conf-$lang"
	run_with_conf "$T/conf-$lang" "$T/lang-$lang" 100 50.0 8000
	run_with_conf "$T/conf-$lang" "$T/lang-$lang" 100 52.0 8060
done
[ "$(count)" = 7 ] || { echo "FAIL: localized fan alerts were not sent"; exit 1; }
grep -F "Fan overheating" "$T/sent" >/dev/null || { echo "FAIL: English alert text missing"; exit 1; }
grep -F "PWM 100%" "$T/sent" >/dev/null || { echo "FAIL: English alert lost PWM value"; exit 1; }
grep -F "风扇过热" "$T/sent" >/dev/null || { echo "FAIL: Chinese alert text missing"; exit 1; }
grep -F "PWM 为 100%" "$T/sent" >/dev/null || { echo "FAIL: Chinese alert lost PWM value"; exit 1; }

# Unknown or absent language values safely fall back to Russian.
sed 's/^FAN_ALERT_LANG=.*/FAN_ALERT_LANG=invalid/' "$T/conf" > "$T/conf-invalid-lang"
run_with_conf "$T/conf-invalid-lang" "$T/lang-invalid" 100 50.0 9000
run_with_conf "$T/conf-invalid-lang" "$T/lang-invalid" 100 52.0 9060
[ "$(count)" = 8 ] || { echo "FAIL: invalid language fallback did not alert"; exit 1; }
grep -F "Перегрев: вентилятор работает" "$T/sent" >/dev/null || { echo "FAIL: invalid language did not fall back to Russian"; exit 1; }

echo "OK: fan alert decimal parsing, sustained condition, reset, cooldown and missing-sensor tests"
