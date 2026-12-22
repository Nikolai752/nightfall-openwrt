#!/bin/sh
# Device identity resolver regression tests: no physical test devices required.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
BIN=${NF_DEVICE_MAP_BIN:-$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-device-map}
TMP=${TMPDIR:-/tmp}/nightfall-device-map-test.$$
mkdir -p "$TMP"
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
: > "$TMP/static"
export NF_DHCP6_FILE="$TMP/dhcp6" NF_V6_PAIRS="$TMP/pairs"
: > "$NF_DHCP6_FILE"; : > "$NF_V6_PAIRS"
export NF_CONFIRMED_DIR="$TMP/confirmed"
fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "OK: $*"; }
run_map() {
	NF_LEASES="$TMP/leases" NF_NEIGH="$TMP/neigh" NF_HINTS_FILE="$TMP/hints" NF_STATIC_MAP="$TMP/static" TMPDIR="$TMP" "$BIN" > "$TMP/out"
}
has() { grep -Fqx "$1" "$TMP/out" || { cat "$TMP/out" >&2; fail "missing $1"; }; }
not_has() { if grep -Fqx "$1" "$TMP/out"; then cat "$TMP/out" >&2; fail "unexpected $1"; fi; }

EXPIRY=$(($(date +%s) + 3600))
cat > "$TMP/leases" <<EOF
$EXPIRY 02:31:70:22:00:1e 192.168.7.191 Example-Tablet
$EXPIRY 02:31:70:22:00:1a 192.168.7.180 iPhone
$EXPIRY 02:31:70:22:00:19 192.168.7.132 Yandex
EOF
cat > "$TMP/neigh" <<'NEIGH'
192.168.7.110 dev br-lan lladdr 02:31:70:22:00:1d REACHABLE
192.168.7.132 dev br-lan lladdr 02:31:70:22:00:1d REACHABLE
192.168.7.180 dev br-lan lladdr 02:31:70:22:00:1d STALE
192.168.7.191 dev br-lan lladdr 02:31:70:22:00:1d REACHABLE
fd42:7a:1:1:276c:4695:2520:e8b4 dev br-lan lladdr 02:31:70:22:00:1d STALE
192.168.7.214 dev br-lan lladdr 02:31:70:22:00:13 REACHABLE
fd42:7a:1:1:1234:5678:9abc:def0 dev br-lan lladdr 02:31:70:22:00:13 STALE
NEIGH
cat > "$TMP/hints" <<'HINTS'
02:31:70:22:00:1E|192.168.7.191
02:31:70:22:00:1E|fd42:7a:1:1:276c:4695:2520:e8b4
02:31:70:22:00:1D|192.168.7.110
02:31:70:22:00:1D|192.168.7.132
02:31:70:22:00:1D|192.168.7.180
02:31:70:22:00:1D|192.168.7.191
02:31:70:22:00:13|192.168.7.214
02:31:70:22:00:13|fd42:7a:1:1:1234:5678:9abc:def0
HINTS
run_map
has '192.168.7.191|02:31:70:22:00:1E'
has 'fd42:007a:0001:0001:276c:4695:2520:e8b4|02:31:70:22:00:1E'
has '192.168.7.180|02:31:70:22:00:1A'
has '192.168.7.132|02:31:70:22:00:19'
has '192.168.7.214|02:31:70:22:00:13'
has 'fd42:007a:0001:0001:1234:5678:9abc:def0|02:31:70:22:00:13'
not_has '192.168.7.110|02:31:70:22:00:1D'
not_has '192.168.7.132|02:31:70:22:00:1D'
not_has '192.168.7.180|02:31:70:22:00:1D'
not_has '192.168.7.191|02:31:70:22:00:1D'
not_has 'fd42:007a:0001:0001:276c:4695:2520:e8b4|02:31:70:22:00:1D'
pass 'DHCP identity wins and the shared RE3000 next-hop MAC is not used as an endpoint'

# A downstream client's stable link-local EUI-64 can expose its DHCP MAC
# even when the neighbour table reports the repeater radio MAC (D2).
# The repeater MAC must not be assigned to privacy IPv6 addresses behind it.
cat > "$TMP/leases" <<EOF
$EXPIRY 02:31:70:22:00:18 192.0.2.238 Example-Handset
$EXPIRY 02:31:70:22:00:1a 192.0.2.180 iPhone
EOF
cat > "$TMP/neigh" <<'NEIGH'
fd42:7a:1:1:31:70ff:fe22:18 dev br-lan lladdr 02:31:70:22:00:1b STALE
fe80::31:70ff:fe22:18 dev br-lan lladdr 02:31:70:22:00:1b STALE
fd42:7a:1:1:1a6:27:dfe9:d3a4 dev br-lan lladdr 02:31:70:22:00:1b STALE
fd42:7a:1:1:4c66:33ba:b59:9155 dev br-lan lladdr 02:31:70:22:00:1b STALE
fe80::31:70ff:fe22:1a dev br-lan lladdr 02:31:70:22:00:1a REACHABLE
fd42:7a:1:1::180 dev br-lan lladdr 02:31:70:22:00:1a STALE
NEIGH
: > "$TMP/hints"
run_map
has '192.0.2.238|02:31:70:22:00:18'
has 'fe80:0000:0000:0000:0031:70ff:fe22:0018|02:31:70:22:00:18'
not_has 'fe80:0000:0000:0000:0031:70ff:fe22:0018|02:31:70:22:00:1B'
not_has 'fd42:007a:0001:0001:01a6:0027:dfe9:d3a4|02:31:70:22:00:1B'
not_has 'fd42:007a:0001:0001:4c66:33ba:0b59:9155|02:31:70:22:00:1B'
has 'fe80:0000:0000:0000:0031:70ff:fe22:001a|02:31:70:22:00:1A'
has 'fd42:007a:0001:0001:0000:0000:0000:0180|02:31:70:22:00:1A'
has 'fd42:007a:0001:0001:0031:70ff:fe22:0018|02:31:70:22:00:18'
confirm() {
  NF_LEASES="$TMP/leases" NF_NEIGH="$TMP/neigh" NF_HINTS_FILE="$TMP/hints" NF_STATIC_MAP="$TMP/static" TMPDIR="$TMP" "$BIN" --confirm-ipv6 "$1" "$2"
}
mac=02:31:70:22:00:18
old="fd42:007a:0001:0001:01a6:0027:dfe9:d3a4|$mac"
new="fd42:007a:0001:0001:4c66:33ba:0b59:9155|$mac"
confirm "$mac" fd42:7a:1:1:1a6:27:dfe9:d3a4 >/dev/null
run_map
has "$old"
not_has "$new"
if confirm 02:31:70:22:00:1a fd42:7a:1:1:1a6:27:dfe9:d3a4 2>/dev/null; then fail 'duplicate claim'; fi
if confirm "$mac" fd42:7a:1:1::9999 2>/dev/null; then fail 'absent neighbour'; fi
confirm "$mac" fd42:7a:1:1:4c66:33ba:b59:9155 >/dev/null
run_map
not_has "$old"
has "$new"
echo "$mac|fd42:7a:1:1:4c66:33ba:b59:9155|1" > "$NF_CONFIRMED_DIR/023170220018.lease"
run_map
not_has "$new"
pass 'confirmed privacy aliases rotate, expire and do not claim a proxy group'
pass 'RE3000 IPv6 proxy is excluded while the downstream DHCP endpoint is recovered from EUI-64'

# Multiple privacy IPv6 neighbours behind an ordinary endpoint do not turn
# that endpoint MAC into a proxy; each address retains its real DHCP identity.
cat > "$TMP/leases" <<EOF
$EXPIRY 02:31:70:22:00:11 192.0.2.20 phone
EOF
cat > "$TMP/neigh" <<'NEIGH'
fe80::31:70ff:fe22:11 dev br-lan lladdr 02:31:70:22:00:11 REACHABLE
fd42:7a:1:1::20a dev br-lan lladdr 02:31:70:22:00:11 STALE
fd42:7a:1:1::20b dev br-lan lladdr 02:31:70:22:00:11 STALE
NEIGH
: > "$TMP/hints"
run_map
has '192.0.2.20|02:31:70:22:00:11'
has 'fe80:0000:0000:0000:0031:70ff:fe22:0011|02:31:70:22:00:11'
has 'fd42:007a:0001:0001:0000:0000:0000:020a|02:31:70:22:00:11'
has 'fd42:007a:0001:0001:0000:0000:0000:020b|02:31:70:22:00:11'
pass 'ordinary DHCP client with multiple IPv6 privacy addresses remains a single endpoint'

# An IP claimed by two host hints remains unresolved; never pick an arbitrary MAC.
: > "$TMP/leases"; : > "$TMP/neigh"
cat > "$TMP/hints" <<'HINTS'
02:00:00:00:00:01|fd42:7a:1:1::100
02:00:00:00:00:02|fd42:7a:1:1::100
HINTS
cat > "$TMP/neigh" <<'NEIGH'
fd42:7a:1:1::100 dev br-lan lladdr 02:00:00:00:00:03 REACHABLE
NEIGH
run_map
[ ! -s "$TMP/out" ] || fail 'ambiguous host-hint IP was assigned by a neighbour fallback'
pass 'ambiguous host-hint IPv6 identity stays unresolved even when a neighbour row exists'

# Two different live DHCP MACs claiming one IPv4 address are explicitly ambiguous.
: > "$TMP/neigh"
cat > "$TMP/leases" <<EOF
$EXPIRY 02:00:00:00:00:01 192.0.2.10 device-a
$EXPIRY 02:00:00:00:00:02 192.0.2.10 device-b
EOF
cat > "$TMP/hints" <<'HINTS'
02:00:00:00:00:01|192.0.2.10
HINTS
run_map
[ ! -s "$TMP/out" ] || fail 'conflicting DHCP lease was assigned to one MAC'
pass 'conflicting DHCP leases stay unresolved'

# A new dual-stack client is resolved automatically from its unique host hint.
cat > "$TMP/leases" <<EOF
$EXPIRY 02:00:00:00:00:01 192.0.2.11 device-a
EOF
cat > "$TMP/hints" <<'HINTS'
02:00:00:00:00:01|192.0.2.11
02:00:00:00:00:01|fd42:7a:1:1::11
HINTS
run_map
has '192.0.2.11|02:00:00:00:00:01'
has 'fd42:007a:0001:0001:0000:0000:0000:0011|02:00:00:00:00:01'
pass 'new dual-stack client addresses resolve to one endpoint without manual catalog edits'

# A unique IPv6 neighbour must be read correctly even after IPv6 normalization.
: > "$TMP/leases"; : > "$TMP/hints"
cat > "$TMP/neigh" <<'NEIGH'
fd42:7a:1:1::100 dev br-lan lladdr 02:00:00:00:00:03 REACHABLE
NEIGH
run_map
has 'fd42:007a:0001:0001:0000:0000:0000:0100|02:00:00:00:00:03'
pass 'unique IPv6 neighbour fallback is retained'

# A manual IPv6 alias can recover a downstream DHCP endpoint behind a repeater proxy MAC.
# It must not be inferred from that shared neighbour MAC alone.
cat > "$TMP/leases" <<EOF
$EXPIRY 02:31:70:22:00:11 192.0.2.191 downstream-a
$EXPIRY 02:31:70:22:00:12 192.0.2.180 downstream-b
EOF
cat > "$TMP/neigh" <<'NEIGH'
192.0.2.110 dev br-lan lladdr 02:00:00:00:00:fe REACHABLE
192.0.2.191 dev br-lan lladdr 02:00:00:00:00:fe REACHABLE
192.0.2.180 dev br-lan lladdr 02:00:00:00:00:fe STALE
fd42:7a:1:1::55fa dev br-lan lladdr 02:00:00:00:00:fe STALE
NEIGH
: > "$TMP/hints"
cat > "$TMP/static" <<'ALIASES'
02:31:70:22:00:11|fd42:7a:1:1::55fa
ALIASES
run_map
has '192.0.2.191|02:31:70:22:00:11'
has 'fd42:007a:0001:0001:0000:0000:0000:55fa|02:31:70:22:00:11'
not_has 'fd42:007a:0001:0001:0000:0000:0000:55fa|02:00:00:00:00:FE'
pass 'trusted IPv6 alias resolves a repeater privacy address to the DHCP endpoint'

# Conflicting manual aliases stay unresolved, even if a neighbour or hint suggests one MAC.
cat > "$TMP/static" <<'ALIASES'
02:31:70:22:00:11|fd42:7a:1:1::55fa
02:31:70:22:00:12|fd42:7a:1:1::55fa
ALIASES
cat > "$TMP/hints" <<'HINTS'
02:31:70:22:00:11|fd42:7a:1:1::55fa
HINTS
run_map
not_has 'fd42:007a:0001:0001:0000:0000:0000:55fa|02:31:70:22:00:11'
not_has 'fd42:007a:0001:0001:0000:0000:0000:55fa|02:31:70:22:00:12'
pass 'conflicting trusted aliases remain unresolved'

: > "$TMP/static"

# Two clients share a single L2 hop. Never learn all its addresses as one.
cat > "$TMP/leases" <<EOF
$EXPIRY 02:31:70:22:00:11 192.0.2.21 phone
$EXPIRY 02:31:70:22:00:12 192.0.2.22 phone
EOF
: > "$TMP/hints"
proxy=02:00:00:00:00:09
cat > "$TMP/neigh" <<EOF
192.0.2.21 dev br-lan lladdr $proxy REACHABLE
192.0.2.22 dev br-lan lladdr $proxy STALE
fd12::ab34:5678 dev br-lan lladdr $proxy REACHABLE
fd12::9876:1234 dev br-lan lladdr $proxy STALE
fd12::fedc:8901 dev br-lan lladdr $proxy STALE
EOF
a='fd12:0000:0000:0000:0000:0000:ab34:5678'
b='fd12:0000:0000:0000:0000:0000:9876:1234'
c='fd12:0000:0000:0000:0000:0000:fedc:8901'
one=02:31:70:22:00:11
two=02:31:70:22:00:12
echo "fd12::ab34:5678|fe80::31:70ff:fe22:11|$proxy|$EXPIRY" > "$TMP/pairs"
echo "fd12::9876:1234|fe80::31:70ff:fe22:12|$proxy|$EXPIRY" >> "$TMP/pairs"
run_map
has "$a|$one"
has "$b|$two"
not_has "$c|$one"
echo "fd12::fedc:8901|fe80::31:70ff:fe22:11|$proxy|$EXPIRY" > "$TMP/pairs"
run_map
has "$c|$one"
not_has "$a|$one"
echo "fd12::11dc:8901 dev br-lan lladdr $proxy STALE" >> "$TMP/neigh"
run_map
not_has "$c|$one"
echo "fd12::ab34:5678|fe80::31:70ff:fe22:11|$proxy|1" > "$TMP/pairs"
run_map
not_has "$a|$one"
echo "fd12::ab34:5678|fe80::31:70ff:fe22:11|$proxy|$EXPIRY" > "$TMP/pairs"
echo "fd12::ab34:5678|fe80::31:70ff:fe22:12|$proxy|$EXPIRY" >> "$TMP/pairs"
run_map
not_has "$a|$one"
not_has "$a|$two"
: > "$TMP/pairs"
cat > "$TMP/dhcp6" <<EOF
00030001023170220011|fd12::ab34:5678|600|300
0001000101020304023170220012|fd12::9876:1234|600|300
00030001023170220011|fd12::fedc:8901|600|0
EOF
run_map
has "$a|$one"
has "$b|$two"
not_has "$c|$one"
echo "$two|fd12::ab34:5678" > "$TMP/hints"
run_map
not_has "$a|$one"
not_has "$a|$two"
: > "$TMP/dhcp6"; : > "$TMP/hints"
pass 'automatic DAD/MLD rotation and DHCPv6 isolate shared clients and reject collisions, conflicts and expiry'

# Exercise both odhcpd reply layouts through the real jshn traversal.
mkdir -p "$TMP/bin"
cat > "$TMP/bin/ubus" <<'EOF'
#!/bin/sh
[ "$*" = "call dhcp ipv6leases" ] && echo '{}'
EOF
chmod +x "$TMP/bin/ubus"
cat > "$TMP/jshn.sh" <<'EOF'
json_load() { path=; }
json_select() {
  if [ "$1" = .. ]; then path=${path%/*}; return; fi
  case "$path/$1" in
    /$ROOTKEY|/$ROOTKEY/lan|/$ROOTKEY/lan/leases|/$ROOTKEY/lan/leases/[123]|/$ROOTKEY/lan/leases/[12]/ipv6_addr|/$ROOTKEY/lan/leases/[12]/ipv6_addr/1) path=$path/$1 ;;
    *) return 1 ;;
  esac
}
json_get_keys() {
  case "$path" in
    /$ROOTKEY) interfaces=lan ;;
    */leases) ids='1 2 3' ;;
    */ipv6_addr) indexes=1 ;;
    *) return 1 ;;
  esac
}
json_get_values() { flags=bound; }
json_get_var() {
  case "$path/$2" in
    */duid) duid=00030001023170220011 ;;
    */valid) valid=360 ;;
    */1/ipv6_addr/1/address) addr=fd12::ab34:5678 ;;
    */2/ipv6_addr/1/address) addr=fd12::1234 ;;
    */1/ipv6_addr/1/valid_lifetime) life=300 ;;
    */2/ipv6_addr/1/valid_lifetime) life=0 ;;
    *) return 1 ;;
  esac
}
EOF

for ROOTKEY in device interface; do
  ROOTKEY="$ROOTKEY" NF_DHCP6_FILE= NF_JSHN="$TMP/jshn.sh" PATH="$TMP/bin:$PATH" run_map
  has "$a|$one"
  not_has "fd12:0000:0000:0000:0000:0000:0000:1234|$one"
done
pass 'odhcpd device and interface layouts skip expired addresses and delegated prefixes'

# Run the production Host Hints path with a jshn compatibility fixture.
# It emulates the unset-variable access that requires set +u in OpenWrt jshn.
mkdir -p "$TMP/bin"
cat > "$TMP/bin/ubus" <<'UBUS'
#!/bin/sh
[ "$*" = "call luci-rpc getHostHints" ] || exit 1
printf '%s\n' '{"02_00_00_00_00_01":{"ipaddrs":["192.0.2.31"],"ip6addrs":["fd42:7a:1:1::31"],"name":"jshn-test.lan"}}'
UBUS
chmod +x "$TMP/bin/ubus"
cat > "$TMP/jshn.sh" <<'JSHN'
json_load() {
	[ "${parsed:-0}" = 0 ] || exit 1
	parsed=1
	case "$-" in *u*) echo "FAIL: jshn called with nounset enabled" >&2; return 1;; esac
	[ "${JSON_PREFIX+x}" = x ] || { echo "FAIL: JSON_PREFIX was not initialized" >&2; return 1; }
	: "$JSON_UNSET"
}
json_get_keys() { eval "$1='02_00_00_00_00_01 02_00_00_00_00_02'"; }
json_select() {
	if [ "$1" = .. ]; then selected=; return 0; fi
	[ -z "${selected:-}" ] || return 1
	selected=$1
}
json_get_values() {
	if [ "$selected" = 02_00_00_00_00_02 ]; then eval "$1='fd42:7a:1:1::32'"; return 0; fi
	case "$2" in
		ipaddrs) eval "$1='192.0.2.31'" ;;
		ip6addrs) eval "$1='fd42:7a:1:1::31'" ;;
		*) return 1 ;;
	esac
}
JSHN
cat > "$TMP/leases" <<EOF
$EXPIRY 02:00:00:00:00:01 192.0.2.31 jshn-test
EOF
: > "$TMP/neigh"
PATH="$TMP/bin:$PATH" NF_LEASES="$TMP/leases" NF_NEIGH="$TMP/neigh" \
	NF_HINTS_FILE= NF_JSHN="$TMP/jshn.sh" TMPDIR="$TMP" \
	"$BIN" > "$TMP/out"
has '192.0.2.31|02:00:00:00:00:01'
has 'fd42:007a:0001:0001:0000:0000:0000:0031|02:00:00:00:00:01'
has 'fd42:007a:0001:0001:0000:0000:0000:0032|02:00:00:00:00:02'
pass 'production resolver isolates jshn from set -eu and preserves dual-stack hints'

# Collector must create its temp file under umask 077 before redirection,
# and a failed refresh must not truncate the last known-good device map.
COLLECTOR="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector"
grep -Fq 'umask 077' "$COLLECTOR" || fail 'collector does not restrict device-map temp permissions'
grep -Fq ': > "$DEVICE_MAP.tmp"' "$COLLECTOR" || fail 'collector does not create the temp map under the restrictive umask'
grep -Fq 'chmod 600 "$DEVICE_MAP.tmp"' "$COLLECTOR" || fail 'collector does not enforce mode 0600 before publishing the map'
grep -Fq 'if [ ! -f "$DEVICE_MAP" ]; then' "$COLLECTOR" || fail 'collector may erase the last known-good map after a failed refresh'
if grep -Fq ': > "$DEVICE_MAP"' "$COLLECTOR"; then
  # The only allowed empty-map creation is guarded by the missing-file check.
  grep -Fq '(umask 077; : > "$DEVICE_MAP")' "$COLLECTOR" || fail 'collector creates an unprotected empty map'
fi
pass 'collector preserves the last good map and creates private temporary files'
