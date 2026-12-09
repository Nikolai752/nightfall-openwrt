#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
if ! command -v node >/dev/null 2>&1; then
	echo "SKIP: test-fan-source requires Node.js to validate the JSON response"
	exit 0
fi
STATS="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-stats"
CONFIG="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-config"
DEF="$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/nightfall-monitor.conf.default"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
SYS="$T/sys"
CONF="$T/nightfall-monitor.conf"
mkdir -p "$SYS/class/hwmon/hwmon2" "$SYS/class/hwmon/hwmon9"
printf 'pwmfan\n' > "$SYS/class/hwmon/hwmon2/name"
printf '115\n' > "$SYS/class/hwmon/hwmon2/pwm1"
printf '255\n' > "$SYS/class/hwmon/hwmon2/pwm1_max"
printf '1250\n' > "$SYS/class/hwmon/hwmon2/fan1_input"
printf 'manualfan\n' > "$SYS/class/hwmon/hwmon9/name"
printf '700\n' > "$SYS/class/hwmon/hwmon9/pwm3"
printf '1000\n' > "$SYS/class/hwmon/hwmon9/pwm3_max"
printf '2800\n' > "$SYS/class/hwmon/hwmon9/fan3_input"
cp "$DEF" "$CONF"

run_stats() {
	NF_CONF="$CONF" NIGHTFALL_SYS="$SYS" sh "$STATS" 2>/dev/null
}
check_json() {
	expected=$1
	json=$(run_stats)
	node - "$expected" "$json" <<'NODE'
const expected = process.argv[2];
const data = JSON.parse(process.argv[3]);
const fans = data.fans;
if (!Array.isArray(fans)) throw new Error('fans is not an array');
if (expected === 'auto') {
  if (fans.length !== 2 || fans[0].pwm !== 115 || fans[0].max !== 255 || fans[0].percent !== 45 || fans[0].rpm !== 1250)
    throw new Error('auto discovery did not return the hwmon PWM/RPM values: ' + JSON.stringify(fans));
}
else if (expected === 'manual') {
  if (fans.length !== 1 || fans[0].name !== 'manual' || fans[0].pwm !== 700 || fans[0].max !== 1000 || fans[0].percent !== 70 || fans[0].rpm !== 2800)
    throw new Error('manual path/max/RPM selection failed: ' + JSON.stringify(fans));
}
else if (expected === 'manual-no-rpm') {
  if (fans.length !== 1 || Object.prototype.hasOwnProperty.call(fans[0], 'rpm'))
    throw new Error('manual mode should omit RPM when its optional path is empty: ' + JSON.stringify(fans));
}
else if (expected === 'missing') {
  if (fans.length !== 0) throw new Error('missing manual path must not fall back to auto: ' + JSON.stringify(fans));
}
else if (expected === 'off') {
  if (fans.length !== 0) throw new Error('off mode returned fan data: ' + JSON.stringify(fans));
}
NODE
}
set_conf() {
	NF_CONF="$CONF" NF_DEF="$DEF" NF_NORESTART=1 sh "$CONFIG" set "$@"
}

check_json auto
set_conf FAN_MODE=manual FAN_PWM_PATH=/sys/class/hwmon/hwmon9/pwm3 FAN_PWM_MAX=1023 FAN_RPM_PATH=/sys/class/hwmon/hwmon9/fan3_input | grep -q '"ok":true'
check_json manual
set_conf FAN_RPM_PATH= | grep -q '"ok":true'
check_json manual-no-rpm
set_conf FAN_PWM_PATH=/sys/class/hwmon/hwmon8/pwm2 | grep -q '"ok":true'
check_json missing
set_conf FAN_MODE=off | grep -q '"ok":true'
check_json off

# Bad paths and a manual mode without a PWM path must be rejected.
if set_conf FAN_MODE=manual FAN_PWM_PATH= 2>/dev/null | grep -q '"ok":true'; then
	echo "FAIL: manual mode accepted an empty PWM path"; exit 1
fi
if set_conf FAN_MODE=manual FAN_PWM_PATH=/tmp/not-sysfs/pwm1 2>/dev/null | grep -q '"ok":true'; then
	echo "FAIL: non-sysfs path was accepted"; exit 1
fi
if set_conf FAN_PWM_PATH=/sys/class/hwmon/../devices/pwm1 2>/dev/null | grep -q '"ok":true'; then
	echo "FAIL: parent traversal in sysfs path was accepted"; exit 1
fi
echo "OK: auto/manual/off modes, custom PWM scale, optional RPM, missing sensor and path validation"
