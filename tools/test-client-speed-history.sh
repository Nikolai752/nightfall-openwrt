#!/bin/sh
# Actual production RAM aggregation and history RPC, isolated from the router.
set -eu
cd "$(dirname "$0")/.."
L="$PWD/luci-app-nightfall-monitor/root/usr/libexec"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
DIR="$T/state"; PROC="$T/proc"
mkdir -p "$DIR" "$PROC/sys/net/netfilter" "$T/bin"
printf '1\n' > "$PROC/sys/net/netfilter/nf_conntrack_acct"
: > "$T/leases"; : > "$T/neigh"
awk '/^client_speed_record\(\)/{v=1} /^while :; do$/{v=0} v{print}' "$L/nightfall-collector" > "$T/functions"
. "$T/functions"
cat > "$T/bin/date" <<'DATE'
#!/bin/sh
case "$*" in '+%s') printf '%s\n' "$NF_NOW_TEST";; '+%Y%m%d') echo 20261229;; *) /bin/date "$@";; esac
DATE
cat > "$T/bin/uci" <<'UCI'
#!/bin/sh
printf "firewall.@defaults[0]=defaults\nfirewall.@defaults[0].flow_offloading='%s'\nfirewall.@defaults[0].flow_offloading_hw='0'\n" "${OFFLOAD_TEST:-0}"
UCI
chmod +x "$T/bin/date" "$T/bin/uci"
PATH="$T/bin:$PATH"; export PATH
client_speed_session=1800000000.123
client_speed_prev_ts=; client_speed_prev_up=
FLOW_HW=0; off=0; STEP=15; first=1; dev_rc=0
write_info_test() { printf 'step=%s\nclient_speed_session=%s\nacct=1\n' "$STEP" "$client_speed_session" > "$DIR/info"; }
write_info_test
rate() { printf '%s\n' "$now" > "$DIR/dev.rate"; cat >> "$DIR/dev.rate"; }
tick() {
	client_speed_tick
	printf 'start=%s speed_session=%s speed_sample=%s rc=%s\n' "$now" "$client_speed_session" "$client_speed_sample" "$dev_rc" > "$DIR/collector.timing"
}
rpc() { NF_NOW_TEST="$1" NF_DIR="$DIR" NF_PROC="$PROC" NF_LEASES="$T/leases" NF_NEIGH="$T/neigh" sh "$L/nightfall-history" devices; }
assert_state() {
	rpc "$1" | python3 -c 'import json,sys; v=json.load(sys.stdin)["clientSpeed"]; assert v["state"]==sys.argv[1],v; assert len(v["rows"])==int(sys.argv[2]),v' "$2" "$3"
}
now=1800000000; client_speed_up=100; dtm=15; dev_rate_published=1
rate </dev/null; tick
assert_state "$now" unavailable 0
first=0; now=$((now+15)); client_speed_up=$((client_speed_up+15))
rate <<'RATES'
192.0.2.10 100 10
2001:db8::10 200 20
192.0.2.20 300 30
198.51.100.2 400 40
192.0.2.30 50 5
RATES
cp "$DIR/dev.rate" "$T/rate-old"; tick
cmp "$DIR/dev.rate" "$T/rate-old"
rpc "$now" | python3 -c 'import json,sys; d=json.load(sys.stdin); v=d["clientSpeed"]; assert v=={"state":"ok","rows":[[1800000015,15,1050,105,0]]},v; assert all(k not in json.dumps(v) for k in ["192.0.2","2001:db8","198.51.100"]); assert "client_speed_session" not in d["info"]'
# Browser displayed IPv4 owners direct+WDS+guest = 800/80; IPv6 + offline
# still accounted by Collector are additional 250/25, no duplicate address.
echo 'PASS: observed LAN aggregate 1050/105 vs old displayed IPv4 800/80; no addresses'
# A failed or unavailable acquisition does not imply zero; the server marker
# rejects the previous value immediately, even while the old rate file exists.
now=$((now+15)); client_speed_up=$((client_speed_up+15)); dev_rate_published=0; tick
assert_state "$now" gap 1
dev_rate_published=1; now=$((now+15)); client_speed_up=$((client_speed_up+15))
rate </dev/null; tick; assert_state "$now" gap 1
now=$((now+15)); client_speed_up=$((client_speed_up+15))
rate </dev/null; tick; assert_state "$now" ok 2
rpc "$now" | python3 -c 'import json,sys; p=json.load(sys.stdin)["clientSpeed"]["rows"]; assert p[-1][2:]==[0,0,0] and p[-1][0]-p[0][0]==45,p'
echo 'PASS: real zero, skipped first recovery interval and honest gap'
# Simulate EIO on the RAM-only rename; accounting file and previous ring remain intact.
cp "$DIR/client.speed.ram" "$T/before-eio"
mv() { if [ "$*" = "-f $DIR/client.speed.ram.tmp $DIR/client.speed.ram" ]; then return 1; fi; command mv "$@"; }
now=$((now+15)); client_speed_up=$((client_speed_up+15)); rate <<'RATES'
192.0.2.10 4 5
RATES
cp "$DIR/dev.rate" "$T/rate-new"; tick
cmp "$DIR/client.speed.ram" "$T/before-eio"; cmp "$DIR/dev.rate" "$T/rate-new"
assert_state "$now" gap 2
unset -f mv
# A duplicate or malformed rate must not publish a fake total.
now=$((now+15)); client_speed_up=$((client_speed_up+15)); rate <<'RATES'
192.0.2.10 4 5
192.0.2.10 4 5
RATES
tick; cmp "$DIR/client.speed.ram" "$T/before-eio"; assert_state "$now" gap 2
echo 'PASS: EIO and invalid input isolated from accounting'
OFFLOAD_TEST=1; export OFFLOAD_TEST
now=$((now+15)); client_speed_up=$((client_speed_up+15)); rate <<'RATES'
192.0.2.10 4 5
RATES
tick; assert_state "$now" partial 3
rpc "$now" | python3 -c 'import json,sys; assert json.load(sys.stdin)["clientSpeed"]["rows"][-1][4]==1'
now=$((now+15)); client_speed_up=$((client_speed_up+15)); rate </dev/null; tick
assert_state "$now" gap 3
OFFLOAD_TEST=0
printf '0\n' > "$PROC/sys/net/netfilter/nf_conntrack_acct"
now=$((now+15)); client_speed_up=$((client_speed_up+15)); rate </dev/null; tick
assert_state "$now" disabled 3
printf '1\n' > "$PROC/sys/net/netfilter/nf_conntrack_acct"
assert_state "$((now+31))" stale 3
assert_state "$((now+181))" unavailable 0
echo 'PASS: offload partial/unknown zero, disabled accounting, stopped Collector expiry'
# Restart/session mismatch (even when old RAM file could not be removed).
client_speed_session=1800000100.456; write_info_test
assert_state "$now" unavailable 0
client_speed_prev_ts=; client_speed_prev_up=
now=$((now+15)); client_speed_up=$((client_speed_up+15)); rate </dev/null; tick; assert_state "$now" unavailable 0
now=$((now+15)); client_speed_up=$((client_speed_up+15)); rate </dev/null; tick; assert_state "$now" ok 1
# A wall clock jump compared with monotonic uptime clears the series.
now=$((now-60)); client_speed_up=$((client_speed_up+15)); rate </dev/null; tick
assert_state "$now" unavailable 0
now=$((now+15)); client_speed_up=$((client_speed_up+15)); rate </dev/null; tick; assert_state "$now" ok 1
# Never exceed the 64-record limit even at a test cadence of 1s.
dtm=1; STEP=1; write_info_test
i=0
while [ "$i" -lt 200 ]; do
	i=$((i+1)); now=$((now+1)); client_speed_up=$((client_speed_up+1)); rate </dev/null; tick
done
[ "$(wc -l < "$DIR/client.speed.ram")" -eq 65 ]
[ "$(wc -c < "$DIR/client.speed.ram")" -lt 4096 ]
assert_state "$now" ok 64
! grep -q '^PFILES=.*client.speed.ram' luci-app-nightfall-monitor/modules/collector/persistence.sh.part
echo 'PASS: session restart, wall clock rollback, bounded RAM only (64 rows)'

# Finally exercise the real Collector loop without any browser or history RPC.
# The mock route inventory advances an isolated conntrack counter each sample.
B="$T/background"; mkdir -p "$B/proc/sys/net/netfilter" "$B/proc/net" "$B/sys" "$B/ram" "$B/bin"
printf '1\n' >"$B/proc/sys/net/netfilter/nf_conntrack_acct"
printf 'cpu 10 0 2 100 0 0 0 0\n' >"$B/proc/stat"
printf 'MemTotal: 10000 kB\nMemAvailable: 6000 kB\n' >"$B/proc/meminfo"
ln -s /proc/uptime "$B/proc/uptime"
printf 'wan0: 100 0 0 0 0 0 0 0 50 0 0 0 0 0 0 0\n' >"$B/proc/net/dev"
: >"$B/ct"
printf 'PING_TARGET=\nPING_TARGET2=\nTG=0\nAPPS=0\nWIFI_HIST=0\nJOURNAL=0\n' >"$B/config"
cat >"$B/bin/ip" <<'IP'
#!/bin/sh
case "$*" in
  "-4 route show table main")
    i=0; [ ! -r "$CS_BG_SEQ" ] || read -r i < "$CS_BG_SEQ"; i=$((i+1)); echo "$i" > "$CS_BG_SEQ"
    printf 'ipv4 2 tcp 6 300 ESTABLISHED src=192.0.2.10 dst=203.0.113.8 sport=1234 dport=443 bytes=%s bytes=%s mark=0\n' "$((i*100))" "$((i*1000))" >"$CS_BG_CT"
    echo '192.0.2.0/24 dev br-lan proto kernel scope link' ;;
  "-4 addr show") echo 'inet 192.0.2.1/24 brd 192.0.2.255 scope global br-lan' ;;
esac
IP
cat >"$B/bin/uci" <<'UCI'
#!/bin/sh
case "$*" in
  "-q show firewall.@defaults[0]") printf "firewall.@defaults[0]=defaults\nfirewall.@defaults[0].flow_offloading='0'\nfirewall.@defaults[0].flow_offloading_hw='0'\n" ;;
  "-q get firewall.@defaults[0].flow_offloading"|"-q get firewall.@defaults[0].flow_offloading_hw") echo 0 ;;
  *) exit 1 ;;
esac
UCI
chmod +x "$B/bin/ip" "$B/bin/uci"
# Use the genuine wall-clock and uptime in this subprocess.
PATH="$B/bin:/usr/sbin:/usr/bin:/sbin:/bin" CS_BG_SEQ="$B/seq" CS_BG_CT="$B/ct" NF_WAN_DEV=wan0 NF_GW= NF_CONF="$B/config" NF_PROC="$B/proc" NF_SYS="$B/sys" NF_DIR="$B/ram" NF_CT="$B/ct" NF_KNOWN="$B/known" NF_BLOCK="$B/block" NF_GROUPS="$B/groups" NF_JOURNAL="$B/journal" NF_LEASES="$T/leases" NF_NEIGH="$T/neigh" NF_LIFECYCLE="$L/nightfall-collector-lifecycle" NF_NOTIFY=true NF_LOOPS=4 NF_STEP=1 timeout 20 sh "$L/nightfall-collector" >"$B/collector.log" 2>&1 || { cat "$B/collector.log"; exit 1; }
[ -s "$B/ram/client.speed.ram" ] || { cat "$B/collector.log"; ls -l "$B/ram"; exit 1; }
PATH="$B/bin:/usr/sbin:/usr/bin:/sbin:/bin" NF_DIR="$B/ram" NF_PROC="$B/proc" NF_LEASES="$T/leases" NF_NEIGH="$T/neigh" sh "$L/nightfall-history" devices | python3 -c 'import json,sys; v=json.load(sys.stdin)["clientSpeed"]; assert v["state"]=="ok" and 1<=len(v["rows"])<=3,v; assert all(r[2]>0 and r[3]>0 for r in v["rows"]),v'
echo 'PASS: actual background Collector accumulates rows while no LuCI client is running'
