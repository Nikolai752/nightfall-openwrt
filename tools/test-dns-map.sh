#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
HELPER="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-dns-map"
DEFAULTS="$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/nightfall-monitor.conf.default"
COLLECTOR="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector"
DNS_KEEP_HOURS=$(grep '^DNS_KEEP_HOURS=' "$DEFAULTS" | cut -d= -f2)
case "$DNS_KEEP_HOURS" in ''|*[!0-9]*) echo "FAIL: invalid DNS_KEEP_HOURS default" >&2; exit 1 ;; esac
[ "$DNS_KEEP_HOURS" -eq 6 ] || { echo "FAIL: expected 6h production DNS retention default, got ${DNS_KEEP_HOURS}h" >&2; exit 1; }
grep -Fq "HIST_DAYS=30; DNS_KEEP_HOURS=6; PERSIST_ANY=0" "$COLLECTOR" || { echo "FAIL: collector default must match the shipped configuration" >&2; exit 1; }
NF_DNS_KEEP=$((DNS_KEEP_HOURS * 3600))
export NF_DNS_KEEP
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
NOW=1795032000
printf '192.0.2.1|YouTube|%s|r1---sn.googlevideo.com\n192.0.2.1|Netflix|%s|static.netflix.com\n192.0.2.2|WrongApp|%s|www.youtube.com\n192.0.2.3|Одноклассники|%s|cdn.okcdn.ru\n192.0.2.4|RuTube|%s|cdn.rtbcdn.ru\n192.0.2.5|LegacyApp|%s\n' "$((NOW-30000))" "$((NOW-60))" "$((NOW-60))" "$((NOW-60))" "$((NOW-60))" "$((NOW-60))" > "$TMP/map"
cat > "$TMP/dns.log" <<'LOG'
dnsmasq[1]: query[A] api.telegram.org from 127.0.0.1
dnsmasq[1]: reply graphql.kinopoisk.ru is 198.51.100.1
dnsmasq[1]: reply hd.kinopoisk.ru is 198.51.100.2
dnsmasq[1]: reply music.yandex.ru is 198.51.100.3
dnsmasq[1]: reply api.music.yandex.ru is 198.51.100.4
dnsmasq[1]: reply edge-01.strm.yandex.net is 198.51.100.5
dnsmasq[1]: reply strm.yandex.ru is 198.51.100.6
dnsmasq[1]: reply cdn.strm.yandex.net is 198.51.100.7
dnsmasq[1]: reply tracking.ott.yandex.net is 198.51.100.8
dnsmasq[1]: reply uniproxy.alice.yandex.net is 198.51.100.9
dnsmasq[1]: reply yastatic.net is 198.51.100.10
Nov 18 19:10:58 dnsmasq[1]: query[A] www.youtube.com from 127.0.0.1
Nov 18 19:10:58 dnsmasq[1]: reply www.youtube.com is <CNAME>
dnsmasq[1]: reply api.telegram.org is 203.0.113.80
dnsmasq[1]: cached edge.unknown.example is 203.0.113.81
Nov 18 19:10:58 dnsmasq[1]: reply r1---sn.googlevideo.com is 203.0.113.10
Nov 18 19:10:59 dnsmasq[1]: query[A] api.unknown.example.com from 127.0.0.1
Nov 18 19:10:59 dnsmasq[1]: reply api.unknown.example.com is 203.0.113.11
Nov 18 19:11:00 dnsmasq[1]: query[A] static.netflix.com from 127.0.0.1
Nov 18 19:11:00 dnsmasq[1]: reply static.netflix.com is 203.0.113.12
Nov 18 19:11:01 dnsmasq[1]: query[A] video.youtube.com from 127.0.0.1
Nov 18 19:11:01 dnsmasq[1]: reply video.youtube.com is 203.0.113.12
Nov 18 19:11:02 dnsmasq[1]: query[A] calls.okcdn.ru from 127.0.0.1
Nov 18 19:11:02 dnsmasq[1]: reply calls.okcdn.ru is 203.0.113.14
Nov 18 19:11:03 dnsmasq[1]: query[A] videostun17.okcdn.ru from 127.0.0.1
Nov 18 19:11:03 dnsmasq[1]: reply videostun17.okcdn.ru is 203.0.113.15
Nov 18 19:11:04 dnsmasq[1]: query[A] call123-abc.vkuser.net from 127.0.0.1
Nov 18 19:11:04 dnsmasq[1]: reply call123-abc.vkuser.net is 203.0.113.16
Nov 18 19:11:05 dnsmasq[1]: query[A] api-vs.push-apple.com.akadns.net from 127.0.0.1
Nov 18 19:11:05 dnsmasq[1]: reply api-vs.push-apple.com.akadns.net is 203.0.113.17
Nov 18 19:11:06 dnsmasq[1]: query[A] usbos2.icloud-content.com from 127.0.0.1
Nov 18 19:11:06 dnsmasq[1]: reply usbos2.icloud-content.com is 203.0.113.18
Nov 18 19:11:07 dnsmasq[1]: query[A] login.microsoftonline.com from 127.0.0.1
Nov 18 19:11:07 dnsmasq[1]: reply login.microsoftonline.com is 203.0.113.19
Nov 18 19:11:08 dnsmasq[1]: query[A] res.cdn.office.net from 127.0.0.1
Nov 18 19:11:08 dnsmasq[1]: reply res.cdn.office.net is 203.0.113.20
Nov 18 19:11:09 dnsmasq[1]: query[A] aloha46.viber.com from 127.0.0.1
Nov 18 19:11:09 dnsmasq[1]: reply aloha46.viber.com is 203.0.113.21
Nov 18 19:11:10 dnsmasq[1]: query[A] us.appbackupapi.micloud.xiaomi.net from 127.0.0.1
Nov 18 19:11:10 dnsmasq[1]: reply us.appbackupapi.micloud.xiaomi.net is 203.0.113.22
Nov 18 19:11:11 dnsmasq[1]: query[A] grs.dbankcloud.com from 127.0.0.1
Nov 18 19:11:11 dnsmasq[1]: reply grs.dbankcloud.com is 203.0.113.23
Nov 18 19:11:12 dnsmasq[1]: query[A] widget-ru.tiktokv.com.ttdns2.com from 127.0.0.1
Nov 18 19:11:12 dnsmasq[1]: reply widget-ru.tiktokv.com.ttdns2.com is 203.0.113.24
Nov 18 19:11:13 dnsmasq[1]: query[A] api.apple-cloudkit.com from 127.0.0.1
Nov 18 19:11:13 dnsmasq[1]: reply api.apple-cloudkit.com is 203.0.113.25
Nov 18 19:11:14 dnsmasq[1]: query[A] play.googleapis.com from 127.0.0.1
Nov 18 19:11:14 dnsmasq[1]: reply play.googleapis.com is 203.0.113.26
Nov 18 19:11:15 dnsmasq[1]: query[A] meet.google.com from 127.0.0.1
Nov 18 19:11:15 dnsmasq[1]: reply meet.google.com is 203.0.113.27
Nov 18 19:11:16 dnsmasq[1]: query[A] drive.google.com from 127.0.0.1
Nov 18 19:11:16 dnsmasq[1]: reply drive.google.com is 203.0.113.28
Nov 18 19:11:17 dnsmasq[1]: query[A] gsa.idms-apple.com.akadns.net from 127.0.0.1
Nov 18 19:11:17 dnsmasq[1]: reply gsa.idms-apple.com.akadns.net is 203.0.113.29
Nov 18 19:11:18 dnsmasq[1]: query[A] cdn.majestic-files.net from 127.0.0.1
Nov 18 19:11:18 dnsmasq[1]: reply cdn.majestic-files.net is 203.0.113.30
Nov 18 19:11:19 dnsmasq[1]: query[A] sentry-majestic.com from 127.0.0.1
Nov 18 19:11:19 dnsmasq[1]: reply sentry-majestic.com is 203.0.113.31
Nov 18 19:11:20 dnsmasq[1]: query[A] api.5ka.ru from 127.0.0.1
Nov 18 19:11:20 dnsmasq[1]: reply api.5ka.ru is 203.0.113.32
Nov 18 19:11:21 dnsmasq[1]: query[A] api.x5.ru from 127.0.0.1
Nov 18 19:11:21 dnsmasq[1]: reply api.x5.ru is 203.0.113.33
Nov 18 19:11:22 dnsmasq[1]: query[A] club.x5club.ru from 127.0.0.1
Nov 18 19:11:22 dnsmasq[1]: reply club.x5club.ru is 203.0.113.34
Nov 18 19:11:23 dnsmasq[1]: query[A] media.x5media.ru from 127.0.0.1
Nov 18 19:11:23 dnsmasq[1]: reply media.x5media.ru is 203.0.113.35
dnsmasq[1]: 184119 127.0.0.1/52184 query[A] vkvideo.ru from 127.0.0.1
dnsmasq[1]: 184120 127.0.0.1/52184 query[A] api.push.apple.com from 127.0.0.1
dnsmasq[1]: 184119 127.0.0.1/52184 reply vkvideo.ru is <CNAME>
dnsmasq[1]: 184120 127.0.0.1/52184 cached api.push.apple.com is <CNAME>
dnsmasq[1]: 184119 127.0.0.1/52184 reply one.example.net is <CNAME>
dnsmasq[1]: 184121 127.0.0.1/52184 reply plati.market is 203.0.113.72
dnsmasq[1]: 184119 127.0.0.1/52184 reply two.example.net is 203.0.113.70
dnsmasq[1]: 184120 127.0.0.1/52184 cached edge.example.net is 203.0.113.71
dnsmasq[1]: 184122 127.0.0.1/52184 reply plati.ru is 203.0.113.72
dnsmasq[1]: 184123 127.0.0.1/52184 reply digiseller2.mycdn.ink is 203.0.113.73
dnsmasq[1]: 184124 127.0.0.1/52184 reply unrelated.mycdn.ink is 203.0.113.74
LOG
sh "$HELPER" "$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list" "$TMP/no-user-rules" "$TMP/map" "$NOW" < "$TMP/dns.log"
has() { grep -Fqx "$1" "$TMP/map" || { echo "FAIL: missing $1" >&2; cat "$TMP/map" >&2; exit 1; }; }
lacks() { grep -Fq "$1" "$TMP/map" && { echo "FAIL: unexpected $1" >&2; exit 1; } || :; }
has "203.0.113.70|VK Видео|$NOW|vkvideo.ru"
has "198.51.100.1|Кинопоиск|$NOW|graphql.kinopoisk.ru"
has "198.51.100.2|Кинопоиск|$NOW|hd.kinopoisk.ru"
has "198.51.100.3|Яндекс Музыка|$NOW|music.yandex.ru"
has "198.51.100.4|Яндекс Музыка|$NOW|api.music.yandex.ru"
has "198.51.100.5|Яндекс · стриминг|$NOW|edge-01.strm.yandex.net"
has "198.51.100.6|Яндекс · стриминг|$NOW|strm.yandex.ru"
has "198.51.100.7|Яндекс · стриминг|$NOW|cdn.strm.yandex.net"
has "198.51.100.8|Яндекс|$NOW|tracking.ott.yandex.net"
has "198.51.100.9|Яндекс|$NOW|uniproxy.alice.yandex.net"
has "198.51.100.10|Яндекс|$NOW|yastatic.net"
lacks "203.0.113.70|Apple|"
has "203.0.113.71|Apple|$NOW|api.push.apple.com"
has "203.0.113.72|Plati.Market|$NOW|plati.market"
has "203.0.113.72|Plati.Market|$NOW|plati.ru"
has "203.0.113.73|DigiSeller|$NOW|digiseller2.mycdn.ink"
has "203.0.113.74|Прочее · mycdn.ink|$NOW|unrelated.mycdn.ink"
has "192.0.2.2|YouTube|$((NOW-60))|www.youtube.com"
has "192.0.2.3|Одноклассники|$((NOW-60))|cdn.okcdn.ru"
has "192.0.2.4|Прочее · rtbcdn.ru|$((NOW-60))|cdn.rtbcdn.ru"
lacks "192.0.2.1|YouTube|"
has "192.0.2.1|Netflix|$((NOW-60))|static.netflix.com"
lacks "192.0.2.5|"
has "203.0.113.10|YouTube|$NOW|r1---sn.googlevideo.com"
has "203.0.113.80|Telegram|$NOW|api.telegram.org"
has "203.0.113.81|Прочее · unknown.example|$NOW|edge.unknown.example"
lacks "203.0.113.80|YouTube|"
has "203.0.113.11|Прочее · example.com|$NOW|api.unknown.example.com"
has "203.0.113.12|Netflix|$NOW|static.netflix.com"
has "203.0.113.12|YouTube|$NOW|video.youtube.com"
has "203.0.113.14|MAX|$NOW|calls.okcdn.ru"
has "203.0.113.15|MAX|$NOW|videostun17.okcdn.ru"
has "203.0.113.16|MAX|$NOW|call123-abc.vkuser.net"
# Passive Observer import: same catalog classifier, strict TTL expiry, and no DNS-log dependency.
cat > "$TMP/observer.map" <<EOF
198.51.100.50|graphql.kinopoisk.ru|$((NOW+300))|192.0.2.10|02:00:00:00:00:01
198.51.100.50|strm.yandex.net|$((NOW+300))|192.0.2.11|02:00:00:00:00:02
198.51.100.50|music.yandex.ru|$((NOW+300))|192.0.2.12|02:00:00:00:00:03
203.0.113.20|rr1---sn.googlevideo.com|$((NOW+300))|192.168.7.214|02:31:70:22:00:13
203.0.113.21|api.max.ru|$((NOW+120))|192.168.7.110|02:31:70:22:00:1d
203.0.113.22|www.youtube.com|$((NOW+180))|192.168.7.214|02:31:70:22:00:13
203.0.113.22|mail.google.com|$((NOW+180))|192.168.7.110|02:31:70:22:00:1d
203.0.113.23|expired.youtube.com|$((NOW-1))|192.168.7.214|02:31:70:22:00:13
203.0.113.22|cdn.majestic-files.net|$((NOW+180))|192.168.7.180|02:31:70:22:00:13
203.0.113.40|api.5ka.ru|$((NOW+180))|192.168.7.113|02:31:70:22:00:1d
203.0.113.41|api.x5.ru|$((NOW+180))|192.168.7.113|02:31:70:22:00:1d
203.0.113.42|club.x5club.ru|$((NOW+180))|192.168.7.113|02:31:70:22:00:1d
203.0.113.43|media.x5media.ru|$((NOW+180))|192.168.7.113|02:31:70:22:00:1d
EOF
printf '192.0.2.99|YouTube|%s|expired.youtube.com\n' "$((NOW-1))" > "$TMP/observer-apps.map"
sh "$HELPER" "$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list" "$TMP/no-user-rules" "$TMP/observer-apps.map" "$NOW" observer < "$TMP/observer.map"
grep -Fqx "198.51.100.50|Кинопоиск|$((NOW+300))|graphql.kinopoisk.ru|192.0.2.10" "$TMP/observer-apps.map"
grep -Fqx "198.51.100.50|Яндекс · стриминг|$((NOW+300))|strm.yandex.net|192.0.2.11" "$TMP/observer-apps.map"
grep -Fqx "198.51.100.50|Яндекс Музыка|$((NOW+300))|music.yandex.ru|192.0.2.12" "$TMP/observer-apps.map"
grep -Fqx "203.0.113.20|YouTube|$((NOW+300))|rr1---sn.googlevideo.com|192.168.7.214" "$TMP/observer-apps.map" || { echo "FAIL: Observer YouTube import" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
grep -Fqx "203.0.113.21|MAX|$((NOW+120))|api.max.ru|192.168.7.110" "$TMP/observer-apps.map" || { echo "FAIL: Observer MAX import" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
grep -Fqx "203.0.113.22|YouTube|$((NOW+180))|www.youtube.com|192.168.7.214" "$TMP/observer-apps.map" || { echo "FAIL: shared IP YouTube association lost" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
grep -Fqx "203.0.113.22|Google|$((NOW+180))|mail.google.com|192.168.7.110" "$TMP/observer-apps.map" || { echo "FAIL: shared IP Google association lost" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
grep -Fqx "203.0.113.22|Majestic RolePlay|$((NOW+180))|cdn.majestic-files.net|192.168.7.180" "$TMP/observer-apps.map" || { echo "FAIL: shared IP Majestic association lost" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
if grep -Fq '203.0.113.23|' "$TMP/observer-apps.map" || grep -Fq '192.0.2.99|' "$TMP/observer-apps.map"; then
  echo "FAIL: expired Observer associations were retained" >&2; cat "$TMP/observer-apps.map" >&2; exit 1
fi
has "203.0.113.17|Apple|$NOW|api-vs.push-apple.com.akadns.net"
has "203.0.113.18|Apple|$NOW|usbos2.icloud-content.com"
has "203.0.113.19|Microsoft|$NOW|login.microsoftonline.com"
has "203.0.113.20|Microsoft|$NOW|res.cdn.office.net"
has "203.0.113.21|Viber|$NOW|aloha46.viber.com"
has "203.0.113.22|Xiaomi|$NOW|us.appbackupapi.micloud.xiaomi.net"
has "203.0.113.23|Huawei|$NOW|grs.dbankcloud.com"
has "203.0.113.25|Apple|$NOW|api.apple-cloudkit.com"
has "203.0.113.26|Google Play|$NOW|play.googleapis.com"
has "203.0.113.27|Google Meet|$NOW|meet.google.com"
has "203.0.113.28|Google Drive|$NOW|drive.google.com"
has "203.0.113.29|Apple|$NOW|gsa.idms-apple.com.akadns.net"
has "203.0.113.30|Majestic RolePlay|$NOW|cdn.majestic-files.net"
has "203.0.113.31|Majestic RolePlay|$NOW|sentry-majestic.com"
has "203.0.113.32|X5|$NOW|api.5ka.ru"
has "203.0.113.33|X5|$NOW|api.x5.ru"
has "203.0.113.34|X5|$NOW|club.x5club.ru"
has "203.0.113.35|X5|$NOW|media.x5media.ru"
grep -Fqx "203.0.113.40|X5|$((NOW+180))|api.5ka.ru|192.168.7.113" "$TMP/observer-apps.map" || { echo "FAIL: Observer 5ka.ru classification" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
grep -Fqx "203.0.113.41|X5|$((NOW+180))|api.x5.ru|192.168.7.113" "$TMP/observer-apps.map" || { echo "FAIL: Observer x5.ru classification" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
grep -Fqx "203.0.113.42|X5|$((NOW+180))|club.x5club.ru|192.168.7.113" "$TMP/observer-apps.map" || { echo "FAIL: Observer x5club.ru classification" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
grep -Fqx "203.0.113.43|X5|$((NOW+180))|media.x5media.ru|192.168.7.113" "$TMP/observer-apps.map" || { echo "FAIL: Observer x5media.ru classification" >&2; cat "$TMP/observer-apps.map" >&2; exit 1; }
# Duplicate hosts should keep their own timestamps. Numeric ranking must
# keep the newest entry even when its address sorts last.
awk -v now="$NOW" 'BEGIN {
  for(i=1;i<=20000;i++) printf "10.0.%d.%d|OLD|%d|www.youtube.com\n",int(i/256),i%256,now-30
  printf "203.0.113.99|OLD|%d|www.youtube.com\n",now
}' > "$TMP/full"
sh "$HELPER" "$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list" "$TMP/no-user-rules" "$TMP/full" "$NOW" < /dev/null
[ "$(wc -l < "$TMP/full")" -eq 20000 ]
[ "$(head -1 "$TMP/full")" = "203.0.113.99|YouTube|$NOW|www.youtube.com" ]
# Steer snapshot uses the same catalog, exact TTL, and no previous snapshot retention.
printf '%s\n' "203.0.113.90|www.youtube.com|$((NOW+30))" \
  "203.0.113.90|mail.google.com|$((NOW+30))" \
  "2001:db8::90|www.youtube.com|$((NOW+30))" \
  "203.0.113.91|www.youtube.com|$NOW" > "$TMP/steer.raw"
printf '%s\n' "203.0.113.99|YouTube|$((NOW+60))|www.youtube.com" > "$TMP/steer.apps"
sh "$HELPER" "$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list" "$TMP/no-user-rules" "$TMP/steer.apps" "$NOW" steer < "$TMP/steer.raw"
grep -Fqx "203.0.113.90|YouTube|$((NOW+30))|www.youtube.com" "$TMP/steer.apps"
grep -Fqx "2001:db8::90|YouTube|$((NOW+30))|www.youtube.com" "$TMP/steer.apps"
[ "$(grep -c '^203\.0\.113\.90|' "$TMP/steer.apps")" -eq 2 ]
if grep -Eq '^203\.0\.113\.(91|99)\|' "$TMP/steer.apps"; then exit 1; fi
printf '%s\n' "203.0.113.1|spb-videonme-cdn-06.geobasket.ru|$((NOW+60))" \
  "203.0.113.2|basket-01.wb-basket.ru|$((NOW+60))" \
  "203.0.113.3|apple-relay.fastly-edge.com|$((NOW+60))" \
  "203.0.113.4|other.fastly-edge.com|$((NOW+60))" \
  "203.0.113.5|notgeobasket.ru|$((NOW+60))" > "$TMP/catalog.raw"
sh "$HELPER" "$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list" "$TMP/no-user-rules" "$TMP/catalog.map" "$NOW" steer < "$TMP/catalog.raw"
grep -Fq '203.0.113.1|Wildberries|' "$TMP/catalog.map"
grep -Fq '203.0.113.2|Wildberries|' "$TMP/catalog.map"
grep -Fq '203.0.113.3|Apple|' "$TMP/catalog.map"
grep -Fq '203.0.113.4|Прочее · fastly-edge.com|' "$TMP/catalog.map"
grep -Fq '203.0.113.5|Прочее · notgeobasket.ru|' "$TMP/catalog.map"
echo "DNS application map tests: all passed."
