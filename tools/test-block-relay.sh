#!/bin/sh
# Exercise the shipped access helper (same command as LuCI) using temporary
# leases, Wi-Fi/netifd/route data and an isolated nft transaction recorder.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
B=$PWD/luci-app-nightfall-monitor/root/usr/libexec/nightfall-block
H=luci-app-nightfall-monitor/root/etc/hotplug.d/dhcp/95-nightfall-access
mkdir "$T/bin" "$T/state"
export NF_BLOCK=$T/list NF_GROUPS=$T/groups NF_DEVICES=$T/details NF_BLOCKLOG=$T/log NF_DIR=$T/state
export NF_NFT=$T/bin/nft NF_IP=$T/bin/ip NF_PROC=$T/no-proc NF_NOTIFY=true NF_PING=false
export NF_LEASES=$T/leases NF_NEIGH=$T/neigh NF_WIFI=$T/wifi NF_PORTMAP=/dev/null NF_BLOCKBIN=$B
export NF_TEST_ROOT=$T NF_TEST_LAN=br-lan NF_NOW=1200 NF_DOW=1
A=96:6a:8d:4d:2f:6e
B2=02:00:00:00:00:22
D=02:00:00:00:00:33
RELAY=02:31:70:22:00:1b
IP1=192.168.7.155
IP2=192.168.7.156
IP3=192.168.7.157
batch=$T/rules

cat > "$NF_NFT" <<'EOF'
#!/bin/sh
case "$*" in
	'-f -')
		cat > "$NF_TEST_ROOT/batch"
		[ ! -e "$NF_TEST_ROOT/fail" ] || exit 1
		mv "$NF_TEST_ROOT/batch" "$NF_TEST_ROOT/rules"
		;;
	'delete table inet nightfall') rm -f "$NF_TEST_ROOT/rules" ;;
	'list tables') [ ! -e "$NF_TEST_ROOT/rules" ] || echo 'table inet nightfall' ;;
	'get element inet nightfall blocked_relay4 '*)
		[ ! -e "$NF_TEST_ROOT/expired" ] || exit 1
		key=${6#\{ }; key=${key% \}}
		grep -Fq "$key timeout " "$NF_TEST_ROOT/rules" ;;
	'get element inet nightfall blocked '*)
		key=${6#\{ }; key=${key% \}}
		grep 'elements = ' "$NF_TEST_ROOT/rules" | head -n 1 | grep -Fq "$key" ;;
	*) exit 2 ;;
esac
EOF
cat > "$NF_IP" <<'EOF'
#!/bin/sh
case "$*" in
	'-4 route show table all proto kernel scope link')
		cat "$NF_TEST_ROOT/routes"
		;;
	'-4 route get 192.168.7.1')
		echo 'local 192.168.7.1 dev lo src 192.168.7.1'
		;;
	'-4 route get '*)
		case "$4" in
			192.168.7.*)
				[ ! -e "$NF_TEST_ROOT/via" ] || { echo "$4 via 192.168.7.1 dev br-lan"; exit; }
				echo "$4 dev br-lan src 192.168.7.1"
				;;
			*) echo "$4 via 10.1.0.1 dev wan" ;;
		esac
		;;
	*) echo "Unexpected ip: $*" >&2; exit 1 ;;
esac
EOF
cat > "$T/bin/ubus" <<'EOF'
#!/bin/sh
[ "$*" = 'call network.interface.lan status' ] || exit 1
printf '{"l3_device":"%s"}\n' "$NF_TEST_LAN"
EOF
cat > "$T/bin/jsonfilter" <<'EOF'
#!/bin/sh
[ "$*" = '-e @.l3_device' ] || exit 1
sed -n 's/^{"l3_device":"\([^"]*\)"}$/\1/p'
EOF
chmod +x "$T/bin/"*
export PATH="$T/bin:$PATH"

cat > "$T/routes" <<'EOF'
192.168.7.0/24 dev br-lan proto kernel scope link src 192.168.7.1
192.168.2.0/24 dev br-vlan2 proto kernel scope link src 192.168.2.1
10.1.0.0/24 dev wan proto kernel scope link src 10.1.0.2
EOF
printf '%s\n' "$RELAY" "$D" > "$NF_WIFI"
dhcp() {
	printf '%s %s %s * *\n' "$(( $(date +%s) + $3 ))" "$2" "$1"
}
neigh() {
	printf '%s dev %s lladdr %s %s\n' "$1" "$3" "$2" "$4"
}
initial() {
	{ dhcp "$IP1" "$A" 32; dhcp "$IP2" "$B2" 300; dhcp 192.168.7.20 "$D" 300; } > "$NF_LEASES"
	{ neigh "$IP1" "$RELAY" br-lan REACHABLE; neigh "$IP2" "$RELAY" br-lan STALE
	  neigh 192.168.7.20 "$D" br-lan REACHABLE; neigh fd00::155 "$RELAY" br-lan REACHABLE; } > "$NF_NEIGH"
}
ask() { sh "$B" "$@"; }
ok() { ask "$@" | grep -q '"ok":true'; }
has() { if ! grep -Fq "$1" "$batch"; then echo "Missing $1" >&2; cat "$batch" >&2; exit 1; fi; }
lacks() { if grep -Fq "$1" "$batch"; then echo "Unexpected $1" >&2; cat "$batch" >&2; exit 1; fi; }
event() { ACTION="$1" IPADDR="$2" sh "$H"; }
initial
export NF_EPOCH=1000000
ok pause "$A" 60
has "$A timeout 3600s"
has "\"br-lan\" . $RELAY . $IP1 timeout "
lacks "$IP2"
ask pause "$RELAY" 60 | grep -q '"ok":false'
export NF_EPOCH=1003595
ask apply
has "$IP1 timeout 5s"
ok unblock "$A"
unset NF_EPOCH
initial
ok block "$D" iPhone
ask pause "$D" 60 | grep -q '"ok":false'
has "elements = { $D }"
lacks blocked_relay4
ok block "$A" Tablet
has "elements = { $D, $A }"
has "\"br-lan\" . $RELAY . $IP1 timeout "
ttl=$(sed -n "s/.* $IP1 timeout \([0-9][0-9]*\)s.*/\\1/p" "$batch")
test "$ttl" -ge 1
test "$ttl" -le 30
has 'oifname != "br-lan" ip daddr != @relay_local4 iifname . ether saddr . ip saddr @blocked_relay4 counter drop'
has '192.168.2.0/24'
has 'ether saddr @blocked counter drop'
lacks "oifname \"wan\""
lacks "$IP2"
lacks 'fd00::155'
ask list access | grep -q '"manual":true'
row() { ask list "$2" | tr '{' '\n' | grep -F "\"mac\":\"$1\""; }
row "$D" access | grep -q '"active":true.*"enforcement":"mac"'
row "$A" access | grep -q '"active":true.*"enforcement":"ipv4"'
touch "$T/expired"
row "$A" plain | grep -q '"active":false.*"enforcement":"pending"'
rm "$T/expired"
ask block "$RELAY" | grep -q '"ok":false'
echo 'Direct MAC and targeted relay IPv4 use separate matches; same-relay companion, LAN and IPv6 are not matched'

cp "$batch" "$T/last-good"
mkdir "$NF_DIR/block.pending"
if ask apply 2>/dev/null; then echo 'Apply ignored a state redirection error' >&2; exit 1; fi
cmp "$batch" "$T/last-good"
rmdir "$NF_DIR/block.pending"
touch "$T/fail"
ask block "$B2" Other | grep -q '"ok":false'
cmp "$batch" "$T/last-good"
grep -q "$D|manual" "$NF_DIR/block.state"
test -e "$NF_DIR/block.pending"
rm "$T/fail"
ask apply
has "\"br-lan\" . $RELAY . $IP2 timeout 90s"
ok unblock "$B2"
lacks "$IP2"
echo 'Failed transaction leaves active direct/relay rules intact; retry and unblock succeed'

# An expired lease must not become a fallback membership; the installed
# timeout is already bounded even if the collector or lease event does not run.
{ dhcp "$IP1" "$A" -1; dhcp "$IP2" "$B2" 300; dhcp 192.168.7.20 "$D" 300; } > "$NF_LEASES"
ask apply
lacks blocked_relay4
has "$D"
printf '0 %s %s * *\n' "$A" "$IP1" > "$NF_LEASES"
ask apply
lacks blocked_relay4
row "$A" access | grep -q '"active":false.*"enforcement":"pending".*"upstream"'
initial
dhcp "$IP1" "$B2" 300 >> "$NF_LEASES"
ask apply
lacks blocked_relay4
initial
dhcp "$IP3" "$A" 300 >> "$NF_LEASES"
ask apply
lacks blocked_relay4
initial
neigh "$IP1" "$RELAY" wan REACHABLE >> "$NF_NEIGH"
ask apply
lacks blocked_relay4
initial
touch "$T/via"
ask apply
lacks blocked_relay4
rm "$T/via"
NF_TEST_LAN='br-lan*' ask apply
lacks blocked_relay4
dhcp 192.168.7.1 "$A" 300 > "$NF_LEASES"
neigh 192.168.7.1 "$RELAY" br-lan REACHABLE > "$NF_NEIGH"
ask apply
lacks blocked_relay4
echo 'Expired, conflicting, multihomed, non-LAN, off-link and router addresses never create an IPv4 match'

initial
ask apply
has "$IP1"
# Same IP reused by a different device, behind the same relay. A native
# dnsmasq event refreshes rules now; periodic "apply" is the fallback.
{ dhcp "$IP1" "$B2" 300; dhcp "$IP3" "$A" 300; dhcp 192.168.7.20 "$D" 300; } > "$NF_LEASES"
neigh "$IP3" "$RELAY" br-lan DELAY >> "$NF_NEIGH"
event add "$IP1"
lacks "$IP1"
has "\"br-lan\" . $RELAY . $IP3 timeout 90s"
ok unblock "$A"
lacks blocked_relay4
has "$D"
echo 'DHCP hotplug moves the match to the selected device’s new lease; reassignment is cleared and direct block remains'

# Groups and their schedules use the same writer. A legacy group membership
# for a relay radio must never turn into a source-MAC block.
ok gadd Kids
ok meta "$A" Tablet tablet Kids
ok meta "$RELAY" Relay router Kids
ok gblock Kids
has "$IP3"
lacks "elements = { $D, $RELAY"
lacks "$RELAY,"
lacks "$RELAY }"
ok gunblock Kids
lacks blocked_relay4
ok gsched Kids 10:00 13:00
has "$IP3"
NF_NOW=1300 ask apply
lacks blocked_relay4
has "$D"
# Loss of iwinfo cannot put a known shared MAC back in a scheduled block.
cp "$NF_WIFI" "$T/wifi.good"
: > "$NF_WIFI"
NF_NOW=1200 ask apply
lacks blocked_relay4
row "$A" access | grep -q '"active":false.*"enforcement":"pending"'
lacks "$RELAY"
has "$D"
ask block "$RELAY" | grep -q '"ok":false'
mv "$T/wifi.good" "$NF_WIFI"
ok gsched Kids off
printf '%s 2097152 0 2097152\n' "$IP3" > "$NF_DIR/dev.day"
ok gquota Kids 1
lacks "$IP3"
printf '%s %s 2097152\n' "$(date +%Y%m%d)" "$A" > "$NF_DIR/quota.day"
ask apply
has "$IP3"
ok gquota Kids off
lacks blocked_relay4
echo 'Group, schedule and quota follow the same filtering; a known shared MAC stays protected when discovery is unavailable'

# A management lease may arrive before the clients renew on a fresh boot.
(
	export NF_DIR=$T/cold NF_BLOCK=$T/old NF_GROUPS=$T/cold-groups
	cp "$T/groups" "$NF_GROUPS"
	mkdir "$NF_DIR"
	dhcp 192.168.7.2 "$RELAY" 600 > "$NF_LEASES"
	neigh 192.168.7.2 "$RELAY" br-lan REACHABLE >> "$NF_NEIGH"
	ask diagnose | grep -q "^H $RELAY"
	row "$RELAY" access | grep -q '"shared":true'
	ask block "$RELAY" | grep -q '"ok":false'
	ask sadd "$RELAY" 10:00 13:00 | grep -q '"ok":false'
	ask quota "$RELAY" 1 | grep -q '"ok":false'
	printf '%s|Legacy|1||||||\n%s|Direct|1||||||\n' "$RELAY" "$D" > "$NF_BLOCK"
	export NF_WIFI=/dev/null
	rm -f "$NF_DIR/block.shared"
	ok gblock Kids
	has "elements = { $D, $A }"
	lacks "$RELAY"
	row "$RELAY" access | grep -q '"active":false.*"enforcement":"pending"'
)
echo 'Cold start protects a management MAC with unleased neighbours, even without iwinfo'

if [ -n "${NF_TEST_CAPTURE:-}" ]; then
	initial
	# Optional local syntax/integration-test fixture, not used by CI.
	ok block "$A" Tablet
	cp "$batch" "$NF_TEST_CAPTURE"
fi
