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
grep -Fqx "203.0.113.1|YouTube|$((NOW+60))|www.youtube.com" "$TMP/map"
grep -Fqx "2001:db8::1|YouTube|$((NOW+10))|www.youtube.com" "$TMP/map"
grep -Fqx "198.18.0.1|YouTube|$((NOW+30))|www.youtube.com" "$TMP/map"
[ "$(grep -c '^203\.0\.113\.1|' "$TMP/map")" -eq 2 ]
! grep -q '^203\.0\.113\.9|' "$TMP/map"
cp "$TMP/map" "$TMP/expected"
for SCENARIO in repeat malformed malformed-later old disabled schema; do
    export SCENARIO
    if run 2>/dev/null; then echo "Unexpected success: $SCENARIO" >&2; exit 1; fi
    cmp "$TMP/expected" "$TMP/map"
done
echo "Steer DNS snapshot tests passed (mock jshn)."
