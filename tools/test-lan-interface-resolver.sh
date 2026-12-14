#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
SYS="$TMP/sys"
INIT="$ROOT/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector"
mkdir -p "$SYS/class/net/br-lan/bridge" "$SYS/class/net/br-iot/bridge"
mkdir -p "$SYS/class/net/lan1" "$SYS/class/net/lan2" "$SYS/class/net/iot1" "$SYS/class/net/eth0"
ln -s "$SYS/class/net/br-lan" "$SYS/class/net/lan1/master"
ln -s "$SYS/class/net/br-lan" "$SYS/class/net/lan2/master"
ln -s "$SYS/class/net/br-iot" "$SYS/class/net/iot1/master"
export NF_SYSFS="$SYS"

# Minimal command stubs let the production resolver run against a temporary sysfs tree.
ubus() { :; }
jsonfilter() { printf '%s\n' "${NF_TEST_L3_DEVICE:-}"; }
uci() {
  case "$3" in
    network.lan.device) printf '%s\n' "${NF_TEST_UCI_DEVICE:-}" ;;
    network.lan.ifname) printf '%s\n' "${NF_TEST_UCI_IFNAME:-}" ;;
    *) return 1 ;;
  esac
}
. "$INIT"
fail() { echo "FAIL: $*" >&2; exit 1; }
expect_resolves() {
  NF_TEST_L3_DEVICE=$1
  NF_TEST_UCI_DEVICE=$2
  NF_TEST_UCI_IFNAME=$3
  expected=$4
  resolve_lan_device_once || fail "expected $expected, got failure ($LAN_RESOLVE_ERROR)"
  [ "$RESOLVED_LAN_DEVICE" = "$expected" ] || fail "expected $expected, got $RESOLVED_LAN_DEVICE"
  echo "OK: $1 / $2 / $3 -> $expected"
}
expect_rejects() {
  NF_TEST_L3_DEVICE=$1
  NF_TEST_UCI_DEVICE=$2
  NF_TEST_UCI_IFNAME=$3
  if resolve_lan_device_once; then fail "unexpectedly accepted $1 / $2 / $3 as $RESOLVED_LAN_DEVICE"; fi
  echo "OK: ambiguous or missing interface set rejected"
}

expect_resolves br-lan "" "" br-lan
expect_resolves lan1 "" "" br-lan
expect_resolves "" "lan1 lan2" "" br-lan
expect_resolves "" "stale0" "lan2" br-lan
expect_resolves eth0 "lan1 lan2" "" br-lan
expect_resolves "" "eth0" "" eth0
expect_rejects "" "lan1 iot1" ""
expect_rejects eth0 "lan1 iot1" ""
expect_rejects "" "lan1 missing0 lan2" ""
expect_rejects "" "" ""

echo "LAN interface resolver tests: all passed."