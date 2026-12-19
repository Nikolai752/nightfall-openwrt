#!/bin/sh
# Exercise the real editor, both consumers of the catalog, and the two history views.
set -eu
cd "$(dirname "$0")/.."
lib=luci-app-nightfall-monitor/root/usr/libexec
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
export NF_DIR="$tmp" NF_RULES_USER="$tmp/user.list" NF_RULES="$lib/../share/nightfall/apps.list" NF_IP=false NF_CONF="$tmp/conf"
api() { sh "$lib/nightfall-apps" "$@"; }
rev() { api rules | node -pe 'JSON.parse(require("fs").readFileSync(0)).revision'; }
expect() { result=$(api rule "$2" "$3" "$4"); echo "$result" | grep -q "$1" || { echo "expected $1, got $result"; exit 1; }; }
echo "APPS=1" > "$NF_CONF"
old='Manual|legacy.test|192.0.2.'
printf '# manual\n%s\n' "$old" > "$NF_RULES_USER"
v=$(rev)
entry='Моё ТВ|stream.test|2001:db8::5/udp/443|play|1|1'
expect '"ok":true' "$v" 0 "$entry"
expect stale "$v" 3 delete
v=$(rev)
expect invalid "$v" 2 delete
expect conflict "$v" 0 'Other|stream.test||apps|1|1'
expect conflict "$v" 0 'Other||2001:0db8:0::5/udp/443|apps|1|1'
expect conflict "$v" 0 'Other|youtube.com||apps|1|1'
expect conflict "$v" 0 'Other|legacy.test||apps|1|1'
for bad in 'a||1.1.1.999/udp/80' 'a||2001:::1/tcp/22' 'a||192.0.2.1/tcp/65536' 'a||' 'a|*|' 'a|foo.test
evil|' 'Прочее|x.test|' 'a|bad\\name.test|'; do
	expect invalid "$v" 0 "$bad|apps|1|1"
done
expect '"ok":true' "$v" 3 'Моё ТВ|stream.test video.test|192.0.2.1/tcp/80 2001:db8::5/udp/443|play|1|1'
api rules | node -e 'const r=JSON.parse(require("fs").readFileSync(0)); if (!r.catalog.includes("YouTube") || r.rules.length!==1 || r.rules[0][2]!=="stream.test video.test") process.exit(1)'
echo '192.0.2.1|Прочее · video.test|1999999999|cdn.video.test' > "$tmp/map"
sh "$lib/nightfall-dns-map" "$NF_RULES" "$NF_RULES_USER" "$tmp/map" 1999999999 </dev/null
grep -q '|Моё ТВ|' "$tmp/map"
printf '192.0.2.10|Прочее · video.test|Direct|100|23\n192.0.2.10|Прочее · Нет DNS-имени|Unknown|42|0\n' > "$tmp/apps.day"
sed 's/^/20261218|/' "$tmp/apps.day" > "$tmp/apps.hist"
sh "$lib/nightfall-history" apps | node -e 'const r=JSON.parse(require("fs").readFileSync(0)); if(r.day[0][1]!=="Моё ТВ" || r.hist[0][2]!=="Моё ТВ" || r.icons[0][1]!=="play" || r.day.length!==2 || !r.day[1][1].includes("DNS"))process.exit(1)'
sh "$lib/nightfall-history" bot-day apps | grep -q '|Моё ТВ|Direct|100|23'
expect '"ok":true' "$(rev)" 3 "$entry"
! grep -q video.test "$NF_RULES_USER"
expect '"ok":true' "$(rev)" 3 'Моё ТВ|stream.test||play|1|0'
grep -q '^#nf-off:' "$NF_RULES_USER"
expect '"ok":true' "$(rev)" 3 delete
printf '# manual\n%s\n' "$old" | cmp - "$NF_RULES_USER"
echo "ok: app rules"
