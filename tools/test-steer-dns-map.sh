#!/bin/sh
# Collector adapter fixture: emulate the jshn interface using Python's JSON parser.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
LIB="$ROOT/luci-app-nightfall-monitor/root/usr/libexec"
RULES="$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
export NF_DNSMAP="$LIB/nightfall-dns-map" NF_JSHN="$TMP/jshn.sh" NF_STEER_BIN="$TMP/steer" FIXTURES="$TMP"
cat > "$TMP/steer" <<'SH'
#!/bin/sh
[ "$1" = dns-map ] && [ "$2" = --limit ] && [ "$3" = 64 ] || exit 1
case "${SCENARIO:-ok}:${5:-}" in
  ok:) cat "$FIXTURES/first.json" ;;
  ok:page2) cat "$FIXTURES/empty.json" ;;
  ok:page3) cat "$FIXTURES/final.json" ;;
  openai:) cat "$FIXTURES/openai.json" ;;
  bad-family:) sed 's/"family":4/"family":6/g' "$FIXTURES/openai.json" ;;
  repeat:) cat "$FIXTURES/first.json" ;;
  repeat:page2) cat "$FIXTURES/first.json" ;;
  malformed-later:) cat "$FIXTURES/first.json" ;;
  malformed-later:page2) printf '%s' '{' ;;
  malformed:) printf '%s' '{' ;;
  old:) exit 1 ;;
  disabled:) printf '%s' '{"schema":1,"running":false,"entries":[],"next":null}' ;;
  schema:) printf '%s' '{"schema":2,"running":true,"entries":[],"next":null}' ;;
  *) exit 1 ;;
esac
SH
chmod +x "$TMP/steer"
cat > "$TMP/openai.json" <<'JSON'
{"schema":1,"running":true,"entries":[
{"name":"chatgpt.com","ip":"104.18.32.47","family":4,"source":"real-ip","ttl":54,"backend":null,"channel":"shared","out":"vpn"},
{"name":"chatgpt.com","ip":"172.64.155.209","family":4,"source":"real-ip","ttl":54,"backend":null,"channel":"shared","out":"vpn"},
{"name":"codex-cloud-backend.chatgpt.com","ip":"104.18.32.47","family":4,"source":"real-ip","ttl":183,"backend":null,"channel":"shared","out":"vpn"},
{"name":"codex-cloud-backend.chatgpt.com","ip":"172.64.155.209","family":4,"source":"real-ip","ttl":183,"backend":null,"channel":"shared","out":"vpn"},
{"name":"chat.openai.com","ip":"172.64.150.28","family":4,"source":"real-ip","ttl":173,"backend":null,"channel":"shared","out":"vpn"},
{"name":"chat.openai.com","ip":"104.18.37.228","family":4,"source":"real-ip","ttl":173,"backend":null,"channel":"shared","out":"vpn"}
],"next":null}
JSON
cat > "$TMP/first.json" <<'JSON'
{"schema":1,"running":true,"entries":[{"name":"www.youtube.com","ip":"203.0.113.1","family":4,"source":"real-ip","ttl":173,"backend":null}],"next":"page2"}
JSON
cat > "$TMP/empty.json" <<'JSON'
{"schema":1,"running":true,"entries":[],"next":"page3"}
JSON
cat > "$TMP/final.json" <<'JSON'
{"schema":1,"running":true,"entries":[{"name":"www.youtube.com","ip":"2001:db8::1","family":6,"source":"real-ip","ttl":10},{"name":"www.youtube.com","ip":"198.18.0.1","family":4,"source":"fake-ip","ttl":null,"backend":"203.0.113.9"},{"name":"mail.google.com","ip":"203.0.113.1","family":4,"source":"real-ip","ttl":20}],"next":null}
JSON
cat > "$TMP/jshn.sh" <<'SH'
json_init() { mock_path=""; printf '%s' '{}' > "$FIXTURES/current"; }
json_load() { printf '%s' "$1" > "$FIXTURES/current"; mock_path=""; python3 -m json.tool "$FIXTURES/current" >/dev/null; }
mock_value() {
    python3 - "$FIXTURES/current" "$mock_path" "$1" "$2" <<'PY'
import json,sys
data=json.load(open(sys.argv[1]))
for p in sys.argv[2].split('/'):
    if p: data=data[int(p)-1] if isinstance(data,list) else data[p]
key=sys.argv[4]
if key: data=data[int(key)-1] if isinstance(data,list) else data[key]
if sys.argv[3]=='type':
    print({dict:'object',list:'array',str:'string',bool:'boolean',int:'int',type(None):'null'}[type(data)])
elif sys.argv[3]=='keys':
    print(' '.join(map(str,range(1,len(data)+1))) if isinstance(data,list) else ' '.join(data))
elif isinstance(data,bool): print(int(data))
elif data is not None: print(data)
PY
}
json_get_type() { mock_out=$(mock_value type "$2") || return 1; eval "$1=\$mock_out"; }
json_get_var() { mock_out=$(mock_value var "$2") || return 1; eval "$1=\$mock_out"; }
json_get_keys() { mock_out=$(mock_value keys "") || return 1; eval "$1=\$mock_out"; }
json_select() { if [ "$1" = .. ]; then mock_path=${mock_path%/*}; else mock_path="$mock_path/$1"; fi; }
SH
NOW=1795032000
run() { sh "$LIB/nightfall-steer-dns-map" "$RULES" "$TMP/no-user" "$TMP/map" "$NOW"; }
run
grep -Eq '^3 [0-9]+ 4 3$' "$TMP/map.metrics"
grep -Fqx "203.0.113.1|YouTube|$((NOW+60))|www.youtube.com" "$TMP/map"
grep -Fqx "2001:db8::1|YouTube|$((NOW+10))|www.youtube.com" "$TMP/map"
grep -Fqx "198.18.0.1|YouTube|$((NOW+30))|www.youtube.com" "$TMP/map"
[ "$(grep -c '^203\.0\.113\.1|' "$TMP/map")" -eq 2 ]
if grep -q '^203\.0\.113\.9|' "$TMP/map"; then exit 1; fi
SCENARIO=openai
export SCENARIO
run
grep -Eq '^1 [0-9]+ 6 4$' "$TMP/map.metrics"
awk -F'|' -v now="$NOW" '
  { ips[$1]=1; if ($2!="OpenAI" || $3!=now+($4=="chatgpt.com"?54:60)) exit 1 }
  END { for (ip in ips) n++; if (NR!=6 || n!=4) exit 1 }
' "$TMP/map"
cp "$TMP/map" "$TMP/expected"
for SCENARIO in repeat malformed malformed-later old disabled schema bad-family; do
    export SCENARIO
    if run 2>/dev/null; then echo "Unexpected success: $SCENARIO" >&2; exit 1; fi
    cmp "$TMP/expected" "$TMP/map"
done
# Exercise the real collector schedule independently of the mock parser speed.
. "$ROOT/luci-app-nightfall-monitor/modules/collector/discovery-dns.sh.part"
DIR=$TMP
RULES_USER="$TMP/no-user"
NF_STEER_DNSMAP="$TMP/helper"
cat > "$NF_STEER_DNSMAP" <<'SH'
echo call >> "$FIXTURES/calls"
case "$SCENARIO" in
  ready) cp "$FIXTURES/expected" "$3" ;;
  empty) : > "$3" ;;
  *) echo partial > "$3"; exit 1 ;;
esac
SH
now=$NOW
SCENARIO=ready
do_steer_dns
cmp "$TMP/expected" "$DIR/steer-dns.apps.map"
SCENARIO=failed
now=$((NOW+29)); do_steer_dns
grep -q '^state=ready ' "$DIR/steer-dns.status"
now=$((NOW+30)); do_steer_dns
[ ! -e "$DIR/steer-dns.apps.map" ]
grep -q '^state=failed ' "$DIR/steer-dns.status"
SCENARIO=empty
now=$((NOW+329)); do_steer_dns
[ "$(wc -l < "$TMP/calls")" -eq 2 ]
now=$((NOW+330)); do_steer_dns
grep -q '^state=empty ' "$DIR/steer-dns.status"
APPS=0
do_dns
[ ! -e "$DIR/steer-dns.status" ] && [ ! -e "$DIR/steer-dns.apps.map" ] || exit 1
echo "Steer DNS snapshot and collector schedule tests passed (mock jshn)."
