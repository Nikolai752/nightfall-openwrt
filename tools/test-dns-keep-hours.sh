#!/bin/sh
# Regression tests for decimal DNS_KEEP_HOURS handling in BusyBox ash.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
CONFIG="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-config"
COLLECTOR="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector"
DEFAULT="$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/nightfall-monitor.conf.default"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
CONF="$T/nightfall-monitor.conf"
cp "$DEFAULT" "$CONF"

set_hours() {
	value=$1 expected=$2
	out=$(NF_CONF="$CONF" NF_DEF="$DEFAULT" NF_NORESTART=1 sh "$CONFIG" set "DNS_KEEP_HOURS=$value")
	case "$out" in *'"ok":true'*) ;; *) echo "FAIL: cannot save DNS_KEEP_HOURS=$value: $out" >&2; exit 1 ;; esac
	actual=$(sed -n 's/^DNS_KEEP_HOURS=//p' "$CONF" | head -n 1)
	[ "$actual" = "$expected" ] || { echo "FAIL: saved $actual, expected decimal $expected" >&2; exit 1; }
	echo "OK: config stores $value as decimal $expected"
}
set_hours 008 8
set_hours 010 10
set_hours 0006 6

NF_CONF="$CONF" NF_DEF="$DEFAULT" NF_NORESTART=1 sh "$CONFIG" set \
	SPEED_HOURS=008 HIST_DAYS=010 FAN_PWM_MAX=0255 CPU_MINUTES=009 TG_CHAT=00123 | grep -q '"ok":true'
for pair in SPEED_HOURS=8 HIST_DAYS=10 FAN_PWM_MAX=255 CPU_MINUTES=9 TG_CHAT=00123; do
	awk -v pair="$pair" '$1 == pair { found=1 } END { exit !found }' "$CONF" || { echo "FAIL: missing $pair"; exit 1; }
done
echo "OK: only numeric settings are normalized"

runtime_keep() {
	value=$1 expected=$2
	actual=$(
		{
			printf 'DNS_KEEP_HOURS=%s\n' "$value"
			sed -n '/^case "\$DNS_KEEP_HOURS" in/,/^export NF_DNS_KEEP=/p' "$COLLECTOR"
			printf 'printf "%%s\\n" "$NF_DNS_KEEP"\n'
		} | sh
	)
	[ "$actual" = "$expected" ] || { echo "FAIL: runtime DNS_KEEP_HOURS=$value gave $actual seconds, expected $expected" >&2; exit 1; }
	echo "OK: Collector converts $value to $expected seconds"
}
runtime_keep 008 28800
runtime_keep 010 36000
runtime_keep 0006 21600
runtime_keep invalid 21600

echo "DNS_KEEP_HOURS decimal normalization: all checks passed."
