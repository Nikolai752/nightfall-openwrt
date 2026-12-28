#!/bin/sh
# Exercise the command boundary as well as the parser, without any real radios.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
HISTORY="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-history"
tmp=$(mktemp -d "${TMPDIR:-/tmp}/nightfall-airscan.XXXXXX")
trap 'rm -f "$tmp/iwinfo" "$tmp/uci" "$tmp/ubus" "$tmp/airscan.tmp" "$tmp/result"; rmdir "$tmp"' EXIT
export PATH="$tmp:$PATH" NF_DIR="$tmp" NF_IWINFO="$tmp/iwinfo"

cat > "$tmp/iwinfo" <<'STUB'
#!/bin/sh
if [ "$2" = info ]; then
	[ "$1" != noinfo ] || exit 1
	cat <<'INFO'
phy0-ap0 ESSID: "Local "quoted" \ SSID"
          Access Point: 02:00:00:00:00:AA
          Mode: Master  Channel: 6 (2.437 GHz)  HT Mode: HE20
          Tx-Power: 17 dBm  Link Quality: 64/70
          Supports VAPs: yes  PHY name: phy0
INFO
	exit 0
fi
[ "$2" = scan ] || exit 1
case "$1" in
	denied) echo "Scanning not possible"; exit 0 ;;
	timeout) exit 124 ;;
	none) echo "No scan results"; exit 0 ;;
	silent) exit 0 ;;
	unknown) echo 'Unexpected driver output'; exit 0 ;;
esac
cat <<'SCAN'
Cell 01 - Address: 02:00:00:00:00:BB
	  ESSID: "Guest "quoted" \ SSID"
	  Mode: Master  Frequency: 2.412 GHz  Band: 2.4 GHz  Channel: 1
	  Signal: -53 dBm  Quality: 57/70
		Primary Channel: 1
SCAN
case "$1" in
	partial) exit 124 ;;
	incomplete) echo 'Cell 02 - Address: 02:00:00:00:00:CC'; exit 0 ;;
esac
cat <<'SCAN'
Cell 02 - Address: 02:00:00:00:00:CC
          ESSID: unknown
          Mode: Master  Channel: 11
          Signal: -71 dBm  Quality: 39/70
SCAN
STUB
cat > "$tmp/uci" <<'STUB'
#!/bin/sh
case "$3" in
	wireless.radio0.htmode) echo HE20 ;;
	wireless.radio0.channel) echo auto ;;
esac
STUB
cat > "$tmp/ubus" <<'STUB'
#!/bin/sh
[ "$1 $2 $3" = "call iwinfo devices" ] && [ -n "${TEST_DEVICES:-}" ] || exit 1
printf '%s\n' "$TEST_DEVICES"
STUB
chmod +x "$tmp/iwinfo" "$tmp/uci" "$tmp/ubus"

# A second request or a stopped collector must not affect the scan.
printf '%s\n' untouched > "$tmp/airscan.tmp"
NF_IWDEVS= TEST_DEVICES='{"devices":["denied","phy0-ap0","none","silent","timeout","partial","unknown","noinfo","incomplete","phy1-ap0"]}' sh "$HISTORY" airscan > "$tmp/result"
node - "$tmp/result" <<'JS'
const assert = require('node:assert/strict');
const data = JSON.parse(require('node:fs').readFileSync(process.argv[2], 'utf8'));
assert.deepEqual(data.radios.map(r => [r.dev,r.scan]), [
	['denied','failed'], ['phy0-ap0','ok'], ['none','empty'], ['silent','empty'],
	['timeout','failed'], ['partial','partial'], ['unknown','failed'], ['noinfo','failed'],
	['incomplete','partial'], ['phy1-ap0','ok']
]);
assert.deepEqual(data.radios[1], {
	dev:'phy0-ap0', ssid:'Local "quoted" \\ SSID', bssid:'02:00:00:00:00:aa',
	ch:6, ghz:2.437, txp:17, ht:'HE20', cfg:'auto', scan:'ok'
});
const guest = dev => [dev,'Guest "quoted" \\ SSID','02:00:00:00:00:bb',1,-53];
const hidden = dev => [dev,'','02:00:00:00:00:cc',11,-71];
assert.deepEqual(data.aps, [
	guest('phy0-ap0'), hidden('phy0-ap0'), guest('partial'), guest('incomplete'),
	guest('phy1-ap0'), hidden('phy1-ap0')
]);
JS
[ "$(cat "$tmp/airscan.tmp")" = untouched ]
NF_IWDEVS= TEST_DEVICES= sh "$HISTORY" airscan > "$tmp/result"
node -e 'if (JSON.parse(require("node:fs").readFileSync(process.argv[1])).error !== true) process.exit(1)' "$tmp/result"
echo "OK: Wi-Fi scans distinguish empty, failed, partial and complete results per radio"
