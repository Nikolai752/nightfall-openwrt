#!/bin/sh
# Bounded synthetic load. On OpenWrt, use the system jshn implementation.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
DIR=$(mktemp -d)
trap 'rm -rf "$DIR"' EXIT HUP INT TERM
LIB="$ROOT/luci-app-nightfall-monitor/root/usr/libexec"
RULES="$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list"
RULES_USER="$DIR/no-user"
export NF_STEER_BIN="$DIR/steer" NF_DNSMAP="$LIB/nightfall-dns-map"
NF_STEER_DNSMAP="$LIB/nightfall-steer-dns-map"
. "$ROOT/luci-app-nightfall-monitor/modules/collector/discovery-dns.sh.part"
cat > "$NF_STEER_BIN" <<'SH'
#!/bin/sh
awk -v page="${5:-1}" 'BEGIN {
  printf "{\"schema\":1,\"running\":true,\"entries\":["
  for(i=1;i<=64;i++) printf "%s{\"name\":\"n%d.chatgpt.com\",\"ip\":\"198.18.%d.%d\",\"family\":4,\"source\":\"real-ip\",\"ttl\":60,\"backend\":null,\"channel\":\"shared\",\"out\":\"vpn\"}", i==1?"":",",i,page,i
  printf "],\"next\":%s}\n",page==32?"null":sprintf("\"%d\"",page+1)
}'
SH
chmod +x "$NF_STEER_BIN"
parser=jshn
if [ ! -r /usr/share/libubox/jshn.sh ]; then
    # CI lacks libubox. Mirror only this generated fixture, without spawning
    # a Python interpreter per field. JSON parsing is tested separately.
    parser=fixture
    export NF_JSHN="$DIR/fixture.sh"
    cat > "$NF_JSHN" <<'SH'
json_init() { :; }
json_load() { [ -n "$1" ]; }
json_get_keys() { keys="$(seq 1 64)"; }
json_select() { :; }
json_get_type() {
    case "$2" in
        running) typ=boolean ;; entries) typ=array ;;
        next) if [ "$page" -eq 32 ]; then typ=null; else typ=string; fi ;;
        ip|name|source) typ=string ;; *) typ=int ;;
    esac
}
json_get_var() {
    case "$2" in
        schema) schema=1 ;; running) running=1 ;; next) cursor=$((page+1)) ;;
        name) name="n$key.chatgpt.com" ;; ip) ip="198.18.$page.$key" ;;
        family) family=4 ;; source) source=real-ip ;; ttl) ttl=60 ;;
    esac
}
SH
fi
now=$(date +%s)
do_steer_dns
echo "Steer capacity ($parser, 2048 entries): $(cat "$DIR/steer-dns.status")"
grep -q '^state=ready .* pages=32 ' "$DIR/steer-dns.status"
grep -q ' entries=2048 unique_ips=2048$' "$DIR/steer-dns.status"
[ "$(grep -c '|OpenAI|' "$DIR/steer-dns.apps.map")" -eq 2048 ]
