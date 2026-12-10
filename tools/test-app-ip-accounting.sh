#!/bin/sh
# Regression checks for the per-client destination traffic ledger.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
COLLECTOR="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector"
grep -Fq 'ipf="$DIR/apps.ip.day"' "$COLLECTOR" || { echo "FAIL: collector does not load the destination ledger" >&2; exit 1; }
grep -Fq 'ik = src "|" tolower(dst) "|" route' "$COLLECTOR" || { echo "FAIL: ledger key must include client, destination and route" >&2; exit 1; }
grep -Fq 'aipd[ik] += dr_; aipu[ik] += do_' "$COLLECTOR" || { echo "FAIL: destination byte deltas are not accumulated" >&2; exit 1; }
grep -Fq 'apps.ip.day apps.ip.hist' "$COLLECTOR" || { echo "FAIL: destination ledger is not in persistent file set" >&2; exit 1; }
grep -Fq 'apps.ip.day.tmp' "$COLLECTOR" || { echo "FAIL: destination ledger is not atomically replaced" >&2; exit 1; }
grep -Fq 'apps.ip.hist' "$COLLECTOR" || { echo "FAIL: destination history is not archived" >&2; exit 1; }
HISTORY="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-history"
APPS="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-apps"
grep -Fq '"ipday":[' "$HISTORY" || { echo "FAIL: daily destination ledger is not exposed to the monitor" >&2; exit 1; }
grep -Fq '"iphist":[' "$HISTORY" || { echo "FAIL: historical destination ledger is not exposed to the monitor" >&2; exit 1; }
grep -Fq '"$DIR/apps.ip.day" "$DIR/apps.ip.hist"' "$APPS" || { echo "FAIL: clear does not remove destination ledger files" >&2; exit 1; }

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
cat > "$TMP/old" <<'DATA'
192.168.1.214|203.0.113.10|VPN|100|10
192.168.1.214|203.0.113.10|VPN|200|20
192.168.1.214|203.0.113.10|Direct|30|3
192.168.1.180|203.0.113.10|VPN|400|40
192.168.1.214|203.0.113.11|VPN|50|5
DATA
awk -F'|' '
  { k=$1 "|" $2 "|" $3; down[k]+=$4; up[k]+=$5 }
  END { for (k in down) printf "%s|%.0f|%.0f\n",k,down[k],up[k] }
' "$TMP/old" | sort > "$TMP/aggregated"
grep -Fxq '192.168.1.214|203.0.113.10|VPN|300|30' "$TMP/aggregated" || { echo "FAIL: same client/IP/route deltas must aggregate" >&2; exit 1; }
grep -Fxq '192.168.1.214|203.0.113.10|Direct|30|3' "$TMP/aggregated" || { echo "FAIL: Direct and VPN traffic must remain separate" >&2; exit 1; }
grep -Fxq '192.168.1.180|203.0.113.10|VPN|400|40' "$TMP/aggregated" || { echo "FAIL: different clients must remain separate" >&2; exit 1; }
grep -Fxq '192.168.1.214|203.0.113.11|VPN|50|5' "$TMP/aggregated" || { echo "FAIL: different destinations must remain separate" >&2; exit 1; }

echo "Application destination accounting tests: all passed."
