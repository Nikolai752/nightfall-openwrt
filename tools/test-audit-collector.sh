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
echo 'PASS: cold temperature RPC and missing/zero conntrack limits'
