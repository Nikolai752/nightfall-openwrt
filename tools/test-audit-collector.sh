#!/bin/sh
# Exercise real collector and temperature RPC against a private, simulated router.
set -eu
cd "$(dirname "$0")/.."
L=$PWD/luci-app-nightfall-monitor/root/usr/libexec
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/p/sys/net/netfilter" "$T/p/net" "$T/s" "$T/d"
printf 'cpu 10 0 2 100 0 0 0 0\n' > "$T/p/stat"
printf 'MemTotal: 10000 kB\nMemAvailable: 6000 kB\n' > "$T/p/meminfo"
printf '4000.0 0\n' > "$T/p/uptime"
: > "$T/p/net/dev"
printf 'PING_TARGET=\nPING_TARGET2=\nTG=0\nAPPS=0\nWIFI_HIST=0\nJOURNAL=0\n' > "$T/config"
NF_DIR="$T/d" sh "$L/nightfall-history" temps fine |
	python3 -c 'import json,sys; d=json.load(sys.stdin); assert d["step"]==0 and not d["rows"]'
for state in absent zero; do
	[ "$state" != zero ] || echo 0 > "$T/p/sys/net/netfilter/nf_conntrack_max"
	NF_WAN_DEV=wan0 NF_GW= NF_CONF="$T/config" NF_PROC="$T/p" NF_SYS="$T/s" NF_DIR="$T/d" NF_CT="$T/no-ct" NF_KNOWN="$T/k" NF_BLOCK="$T/b" NF_GROUPS="$T/g" NF_JOURNAL="$T/j" NF_LIFECYCLE="$L/nightfall-collector-lifecycle" NF_NOTIFY=true NF_LOOPS=2 NF_STEP=1 timeout 15 sh "$L/nightfall-collector" >"$T/out" 2>&1 || { cat "$T/out"; exit 1; }
	[ -s "$T/d/hist.fine" ]
done
# Two physical interfaces may have unrelated absolute counter values.
mkdir -p "$T/bin" "$T/w"
cat >"$T/bin/ip" <<'EOT'
#!/bin/sh
if [ "$*" = "-4 route show default" ]; then
  if [ -e "$TEST_SEQ" ]; then echo "default dev wanB"; else touch "$TEST_SEQ"; echo "default dev wanA"; fi
fi
EOT
chmod +x "$T/bin/ip"
printf 'wanA: 100 0 0 0 0 0 0 0 50 0 0 0 0 0 0 0\nwanB: 999777 0 0 0 0 0 0 0 555555 0 0 0 0 0 0 0\n' >"$T/p/net/dev"
PATH="$T/bin:$PATH" TEST_SEQ="$T/seq" NF_CONF="$T/config" NF_PROC="$T/p" NF_SYS="$T/s" NF_DIR="$T/w" NF_CT="$T/no-ct" NF_KNOWN="$T/k" NF_BLOCK="$T/b" NF_GROUPS="$T/g" NF_JOURNAL="$T/j" NF_LIFECYCLE="$L/nightfall-collector-lifecycle" NF_NOTIFY=true NF_LOOPS=3 NF_STEP=1 timeout 15 sh "$L/nightfall-collector" >"$T/out" 2>&1 || { cat "$T/out"; exit 1; }
awk 'NR==1 && ($5!=-1||$6!=-1) {exit 1} NR==2 && ($5!=0||$6!=0) {exit 1} $9!=-1 {exit 1} END{if(NR!=2)exit 1}' "$T/w/hist.fine"
# First association after a known-empty poll is a join, not a baseline record.
DIR="$T/w"; now=102; : >"$DIR/wifi.cur"
ubus() { case "$*" in *assoclist*) printf '"mac":"02:00:00:00:00:01"\n"signal":-51\n';; *devices*) printf '"radio0"\n';; esac; }
awk '/^do_wifi\(\)/{v=1} v{print} v && /^}/{exit}' "$L/nightfall-collector" >"$T/wifi.fn"
. "$T/wifi.fn"; do_wifi
grep -qx '102 02:00:00:00:00:01 join radio0' "$DIR/wifi.ev"
echo 'PASS: cold RPC, missing counters, WAN failover, disabled probes, first Wi-Fi client'
