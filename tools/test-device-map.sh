#!/bin/sh
# Device identity resolver regression tests: no physical test devices required.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
BIN=${NF_DEVICE_MAP_BIN:-$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-device-map}
TMP=${TMPDIR:-/tmp}/nightfall-device-map-test.$$
mkdir -p "$TMP"
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
fail() { echo "FAIL: $*" >&2; exit 1; }
pass() { echo "OK: $*"; }
run_map() {
	NF_LEASES="$TMP/leases" NF_NEIGH="$TMP/neigh" NF_HINTS_FILE="$TMP/hints" TMPDIR="$TMP" "$BIN" > "$TMP/out"
}
has() { grep -Fqx "$1" "$TMP/out" || { cat "$TMP/out" >&2; fail "missing $1"; }; }
not_has() { if grep -Fqx "$1" "$TMP/out"; then cat "$TMP/out" >&2; fail "unexpected $1"; fi; }

EXPIRY=$(($(date +%s) + 3600))
cat > "$TMP/leases" <<EOF
$EXPIRY de:4d:0a:58:83:c1 192.168.1.191 Redmi-Pad
$EXPIRY 9c:fc:28:99:43:a0 192.168.1.180 iPhone
$EXPIRY 60:3d:61:c4:8a:a4 192.168.1.132 Yandex
EOF
cat > "$TMP/neigh" <<'NEIGH'
192.168.1.110 dev br-lan lladdr de:0d:ab:73:aa:8e REACHABLE
192.168.1.132 dev br-lan lladdr de:0d:ab:73:aa:8e REACHABLE
192.168.1.180 dev br-lan lladdr de:0d:ab:73:aa:8e STALE
192.168.1.191 dev br-lan lladdr de:0d:ab:73:aa:8e REACHABLE
fd61:bde8:2d8d:0:276c:4695:2520:e8b4 dev br-lan lladdr de:0d:ab:73:aa:8e STALE
192.168.1.214 dev br-lan lladdr 04:7c:16:17:ab:ea REACHABLE
fd61:bde8:2d8d:0:1234:5678:9abc:def0 dev br-lan lladdr 04:7c:16:17:ab:ea STALE
NEIGH
cat > "$TMP/hints" <<'HINTS'
DE:4D:0A:58:83:C1|192.168.1.191
DE:4D:0A:58:83:C1|fd61:bde8:2d8d:0:276c:4695:2520:e8b4
DE:0D:AB:73:AA:8E|192.168.1.110
DE:0D:AB:73:AA:8E|192.168.1.132
DE:0D:AB:73:AA:8E|192.168.1.180
DE:0D:AB:73:AA:8E|192.168.1.191
04:7C:16:17:AB:EA|192.168.1.214
04:7C:16:17:AB:EA|fd61:bde8:2d8d:0:1234:5678:9abc:def0
HINTS
run_map
has '192.168.1.191|DE:4D:0A:58:83:C1'
has 'fd61:bde8:2d8d:0000:276c:4695:2520:e8b4|DE:4D:0A:58:83:C1'
has '192.168.1.180|9C:FC:28:99:43:A0'
has '192.168.1.132|60:3D:61:C4:8A:A4'
has '192.168.1.214|04:7C:16:17:AB:EA'
has 'fd61:bde8:2d8d:0000:1234:5678:9abc:def0|04:7C:16:17:AB:EA'
not_has '192.168.1.110|DE:0D:AB:73:AA:8E'
not_has '192.168.1.132|DE:0D:AB:73:AA:8E'
not_has '192.168.1.180|DE:0D:AB:73:AA:8E'
not_has '192.168.1.191|DE:0D:AB:73:AA:8E'
not_has 'fd61:bde8:2d8d:0000:276c:4695:2520:e8b4|DE:0D:AB:73:AA:8E'
pass 'DHCP identity wins and the shared RE3000 next-hop MAC is not used as an endpoint'

# An IP claimed by two host hints remains unresolved; never pick an arbitrary MAC.
: > "$TMP/leases"; : > "$TMP/neigh"
cat > "$TMP/hints" <<'HINTS'
02:00:00:00:00:01|fd61::100
02:00:00:00:00:02|fd61:0:0:0:0:0:0:100
HINTS
cat > "$TMP/neigh" <<'NEIGH'
fd61::100 dev br-lan lladdr 02:00:00:00:00:03 REACHABLE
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
02:00:00:00:00:01|fd61::11
HINTS
run_map
has '192.0.2.11|02:00:00:00:00:01'
has 'fd61:0000:0000:0000:0000:0000:0000:0011|02:00:00:00:00:01'
pass 'new dual-stack client addresses resolve to one endpoint without manual catalog edits'

# A unique IPv6 neighbour must be read correctly even after IPv6 normalization.
: > "$TMP/leases"; : > "$TMP/hints"
cat > "$TMP/neigh" <<'NEIGH'
fd61::100 dev br-lan lladdr 02:00:00:00:00:03 REACHABLE
NEIGH
run_map
has 'fd61:0000:0000:0000:0000:0000:0000:0100|02:00:00:00:00:03'
pass 'unique IPv6 neighbour fallback is retained'

# A Host Hints response must never abort the resolver or discard DHCP rows.
# This fake jshn deliberately rejects parent navigation (json_select ..), as
# some deployed jshn versions do; each MAC must be read from a freshly loaded root.
mkdir -p "$TMP/bin"
cat > "$TMP/bin/ubus" <<'UBUS'
#!/bin/sh
printf '%s\\n' '{}'
UBUS
chmod +x "$TMP/bin/ubus"
cat > "$TMP/jshn.sh" <<'JSHN'
json_load() { [ -n "${1:-}" ]; }
# Real jshn encodes MAC separators in object keys as underscores.
json_get_keys() { eval "$1='02_00_00_00_00_01'"; }
json_select() { [ "$1" = '02_00_00_00_00_01' ]; }
json_get_values() {
	case "$2" in
		ipaddrs) eval "$1='192.0.2.21'" ;;
		ip6addrs) eval "$1='fd61::21'" ;;
		*) return 1 ;;
	esac
}
JSHN
cat > "$TMP/leases" <<EOF
$EXPIRY 02:00:00:00:00:01 192.0.2.21 hints-client
EOF
: > "$TMP/neigh"
PATH="$TMP/bin:$PATH" NF_LEASES="$TMP/leases" NF_NEIGH="$TMP/neigh" \
	NF_HINTS_FILE= NF_JSHN="$TMP/jshn.sh" TMPDIR="$TMP" "$BIN" > "$TMP/out"
has '192.0.2.21|02:00:00:00:00:01'
has 'fd61:0000:0000:0000:0000:0000:0000:0021|02:00:00:00:00:01'
pass 'underscore-form jshn Host Hints keys are selected raw, normalized to colon MACs, and add IPv4/IPv6 addresses'

# Exercise the production script with the actual jshn library and nounset enabled.
cat > "$TMP/bin/ubus" <<'UBUS'
#!/bin/sh
[ "$*" = "call luci-rpc getHostHints" ] || exit 1
cat <<'JSON'
{"02_00_00_00_00_01":{"ipaddrs":["192.0.2.31"],"ip6addrs":["fd61::31"],"name":"jshn-test.lan"}}
JSON
UBUS
chmod +x "$TMP/bin/ubus"
cat > "$TMP/leases" <<EOF
$EXPIRY 02:00:00:00:00:01 192.0.2.31 jshn-test
EOF
: > "$TMP/neigh"
PATH="$TMP/bin:$PATH" NF_LEASES="$TMP/leases" NF_NEIGH="$TMP/neigh" \
	NF_HINTS_FILE= NF_JSHN=/usr/share/libubox/jshn.sh TMPDIR="$TMP" \
	"$BIN" > "$TMP/out"
has '192.0.2.31|02:00:00:00:00:01'
has 'fd61:0000:0000:0000:0000:0000:0000:0031|02:00:00:00:00:01'
pass 'production resolver handles actual jshn under set -eu'

# Run the production resolver with the real jshn library under set -eu.
# The jshn implementation uses unset internal variables, so this catches
# regressions where nounset aborts Host Hints processing before AWK runs.
cat > "$TMP/bin/ubus" <<'UBUS'
#!/bin/sh
case "$*" in
  "call luci-rpc getHostHints")
    cat <<'JSON'
{"02_00_00_00_00_01":{"ipaddrs":["192.0.2.31"],"ip6addrs":["fd61::31"],"name":"jshn-test.lan"}}
JSON
    ;;
  *) exit 1 ;;
esac
UBUS
chmod +x "$TMP/bin/ubus"
cat > "$TMP/leases" <<EOF
$EXPIRY 02:00:00:00:00:01 192.0.2.31 jshn-test
EOF
: > "$TMP/neigh"
PATH="$TMP/bin:$PATH" NF_LEASES="$TMP/leases" NF_NEIGH="$TMP/neigh" \
	NF_HINTS_FILE= NF_JSHN=/usr/share/libubox/jshn.sh TMPDIR="$TMP" \
	"$BIN" > "$TMP/out"
has '192.0.2.31|02:00:00:00:00:01'
has 'fd61:0000:0000:0000:0000:0000:0000:0031|02:00:00:00:00:01'
pass 'production resolver processes real jshn Host Hints under set -eu'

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
