#!/bin/sh
# Регрессионная проверка классификатора и сквозного учёта трафика.
set -eu
cd "$(dirname "$0")/.."
COLLECTOR="${NF_TEST_COLLECTOR:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector}"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
printf '%s\n' '192.168.1.0/24' > "$TMP/nets"
printf '%s\n' '192.168.1.1' '10.108.218.227' '172.16.0.2' > "$TMP/router"
sed -n '/^[[:space:]]*function isprivate(ip)/,/^[[:space:]]*BEGIN {/p' "$COLLECTOR" | sed '$d' > "$TMP/classifier.awk"
sed -n '/function hexdec(s/,/# Never project dev.day/p' "$COLLECTOR" | sed '$d' >> "$TMP/classifier.awk"
cat >> "$TMP/classifier.awk" <<'AWK'
BEGIN {
  while ((getline l < ENVIRON["NF_TEST_NETS"]) > 0) nets[++nn] = l
  close(ENVIRON["NF_TEST_NETS"])
  while ((getline l < ENVIRON["NF_TEST_ROUTER"]) > 0) router[l] = 1
  close(ENVIRON["NF_TEST_ROUTER"])
  n6=1; bits6[1]=61; nets6[1]="20010db8000110080000000000000001"; router[normip("2001:db8:1:1008::1")]=1
}
{
  got = (islan($2) && !isrouter($2)) ? 1 : 0
  if (got != $3) {
    printf "FAIL %s: expected=%s got=%s\n", $1, $3, got
    failed = 1
  } else {
    printf "OK %s\n", $1
  }
}
END { exit failed }
AWK
NF_TEST_NETS="$TMP/nets" NF_TEST_ROUTER="$TMP/router" awk -f "$TMP/classifier.awk" <<'CASES'
lan-client 192.168.1.214 1
lan-router-address 192.168.1.1 0
private-wan-address 10.108.218.227 0
vpn-tunnel-address 172.16.0.2 0
public-address 8.8.8.8 0
ula-client fd61:bde8:2d8d::805 1
lan-delegated 2001:db8:1:100b::12 1
lan-delegated-expanded 2001:0db8:0001:100b:0000:0000:0000:0012 1
wg-transit 2001:db8:beef::22 0
not-lan-global 2001:db8:1:1000::12 0
router6 2001:db8:1:1008::1 0
CASES
echo "Классификатор LAN: все проверки пройдены."

fail() { echo "FAIL: $*" >&2; exit 1; }
ok() { echo "OK: $*"; }

# Берём саму production-функцию do_devices из collector; AWK-блок не дублируется.
sed -n '/^do_devices() {/,/^write_info() {/p' "$COLLECTOR" | sed '$d' > "$TMP/do_devices.sh"
[ -s "$TMP/do_devices.sh" ] || fail "не нашли do_devices в $COLLECTOR"

# Используем те же overrides, что поддерживает collector. NF_LOOPS ограничивает тест двумя проходами.
NF_DIR="$TMP/state"
NF_CT="$TMP/conntrack"
NF_LOOPS=2
DIR=$NF_DIR
CT=$NF_CT
mkdir -p "$DIR" "$TMP/bin"
# The production collector refreshes this map when APPS=1. This legacy
# accounting fixture keeps its original DNS-only scope and supplies an empty map.
DEVICE_MAP="$DIR/device.ipmac.map"
DEVICE_MAP_BIN="$TMP/bin/device-map-not-installed"
printf '%s\n' '192.168.1.1' > "$DIR/router.ips"
# dns.map: IP|имя приложения|timestamp
NOW=$(date +%s)
# YouTube and Netflix shared an address in the old 24h map. The stale
# Netflix answer must expire before the production do_devices classifier runs.
printf '%s\n' "203.0.113.10|YouTube|$NOW|r1---sn.googlevideo.com" "203.0.113.10|Netflix|$((NOW - 30000))|static.netflix.com" "198.51.100.7|Telegram|$NOW|api.telegram.org" > "$DIR/dns.map"
NF_DNS_KEEP=21600
export NF_DNS_KEEP

# Поддельный ip: LAN на br-lan, основной маршрут Direct через eth1,
# отдельное policy rule ведёт помеченный поток через VPN-интерфейс zm_vpn2.
cat > "$TMP/bin/ip" <<'IPEOF'
#!/bin/sh
case "$*" in
  "-4 route show table main") echo "192.168.1.0/24 dev br-lan proto kernel scope link src 192.168.1.1"; echo "10.23.0.0/24 dev wg0 proto kernel scope link" ;;
  "-o -6 addr show") printf '%s\n' '12: br-lan inet6 2001:db8:1:1008::1/61 scope global' '21: wg0 inet6 2001:db8:beef::1/64 scope global' '20: eth1 inet6 2001:db8:ffff::1/64 scope global' ;;
  "-4 route show default"|"-4 route show table main default") echo "default via 192.168.1.254 dev eth1" ;;
  "-4 route show table 400 default") echo "default dev zm_vpn2" ;;
  "-4 addr show") echo "    inet 192.168.1.1/24 brd 192.168.1.255 scope global br-lan" ;;
  "-o link show")
    printf '%s\n' '2: eth1: <BROADCAST,UP,LOWER_UP> mtu 1500' '3: zm_vpn2: <POINTOPOINT,UP,LOWER_UP> mtu 1420'
    ;;
  "-d link show dev zm_vpn2") echo "3: zm_vpn2: <POINTOPOINT,UP,LOWER_UP> type wireguard" ;;
  "-4 rule show") echo "100: from all fwmark 0x400000/0xff0000 lookup 400" ;;
esac
exit 0
IPEOF
chmod +x "$TMP/bin/ip"
PATH="$TMP/bin:$PATH"
export PATH

# Фикстура содержит 45000 LAN↔LAN строк, а полезные соединения идут ПОСЛЕ 40000-й.
# mkct ВВЕРХ_110 ВНИЗ_110 ВВЕРХ_214 ВНИЗ_214 НЕУЧИТЫВАЕМЫЕ_БАЙТЫ
mkct() {
  awk 'BEGIN {
    for (i = 0; i < 45000; i++)
      printf "ipv4 2 udp 17 30 src=192.168.1.50 dst=192.168.1.60 sport=%d dport=5000 packets=1 bytes=100 src=192.168.1.60 dst=192.168.1.50 sport=5000 dport=%d packets=1 bytes=100 mark=0 zone=0 use=2\n", 10000 + i, 10000 + i
  }' > "$CT"
  cat >> "$CT" <<CTEOF
ipv4 2 tcp 6 300 ESTABLISHED src=192.168.1.110 dst=203.0.113.10 sport=40000 dport=443 packets=10 bytes=$1 src=203.0.113.10 dst=192.168.1.110 sport=443 dport=40000 packets=10 bytes=$2 mark=0 zone=0 use=2
ipv4 2 tcp 6 300 ESTABLISHED src=192.168.1.214 dst=198.51.100.7 sport=41000 dport=443 packets=10 bytes=$3 src=198.51.100.7 dst=192.168.1.214 sport=443 dport=41000 packets=10 bytes=$4 mark=4194304 zone=0 use=2
ipv4 2 udp 17 30 src=192.168.1.110 dst=192.168.1.1 sport=58307 dport=53 packets=1 bytes=$5 src=192.168.1.1 dst=192.168.1.110 sport=53 dport=58307 packets=1 bytes=$5 mark=0 zone=0 use=2
ipv4 2 tcp 6 300 ESTABLISHED src=192.168.1.110 dst=192.168.1.214 sport=50000 dport=8080 packets=10 bytes=$5 src=192.168.1.214 dst=192.168.1.110 sport=8080 dport=50000 packets=10 bytes=$5 mark=0 zone=0 use=2
ipv4 2 tcp 6 300 ESTABLISHED src=192.168.1.1 dst=1.1.1.1 sport=44444 dport=443 packets=10 bytes=$5 src=1.1.1.1 dst=192.168.1.1 sport=443 dport=44444 packets=10 bytes=$5 mark=0 zone=0 use=2
CTEOF
}

APPS=1
RULES="$TMP/none"; RULES_USER="$TMP/none"; LEASES="$TMP/none"; wdev=eth1
: > "$RULES"; : > "$RULES_USER"; : > "$LEASES"
archive_devday() { :; }
# В procd stdin сборщика — /dev/null. Так старый код без "$CT" гарантированно увидит пустой stdin.
exec </dev/null
# В боевом сборщике нет set -e; do_devices обрабатывает отсутствующий day.date штатно.
set +e
. "$TMP/do_devices.sh"

pass=1
while [ "$pass" -le "$NF_LOOPS" ]; do
  if [ "$pass" = 1 ]; then
    now=$NOW; dtm=0
    mkct 1000 5000 400 2000 1000
  else
    now=$((NOW + 15)); dtm=15
    mkct 2000 65000 1400 32000 900000
  fi
  do_devices
  if [ "$pass" = 1 ]; then
    if grep -q '^6 4194304 ' "$DIR/vpn.routes"; then fail "IPv4-only mark leaked into IPv6 selectors"; fi
    [ -s "$DIR/ct.state" ] || fail "после первого прохода ct.state пуст: AWK не прочитал NF_CT"
    grep -q '192.168.1.110>203.0.113.10' "$DIR/ct.state" || fail "ct.state не содержит соединение клиента 192.168.1.110"
    grep -q '192.168.1.214>198.51.100.7' "$DIR/ct.state" || fail "ct.state не содержит соединение клиента 192.168.1.214 после 40000-й строки"
    ok "ct.state запомнил обоих клиентов, включая запись после 40000-й строки"
  fi
  pass=$((pass + 1))
done

grep -q '^192\.168\.1\.110 ' "$DIR/dev.rate" || fail "dev.rate без клиента 192.168.1.110"
grep -q '^192\.168\.1\.214 ' "$DIR/dev.rate" || fail "dev.rate без клиента 192.168.1.214"
awk '$1 == "192.168.1.110" && $2 > 0 && $3 > 0 { f = 1 } END { exit !f }' "$DIR/dev.rate" || fail "скорость 192.168.1.110 нулевая"
awk '$1 == "192.168.1.214" && $2 > 0 && $3 > 0 { f = 1 } END { exit !f }' "$DIR/dev.rate" || fail "скорость 192.168.1.214 нулевая"
ok "dev.rate содержит обоих клиентов с ненулевой скоростью"

grep -qx '192.168.1.110 60000 1000' "$DIR/dev.day" || fail "неверный итог dev.day для 192.168.1.110: $(cat "$DIR/dev.day" | tr '\n' ' ')"
grep -qx '192.168.1.214 30000 1000' "$DIR/dev.day" || fail "неверный итог dev.day для 192.168.1.214: $(cat "$DIR/dev.day" | tr '\n' ' ')"
ok "dev.day учитывает оба клиента, без LAN↔LAN и обращений к роутеру"

for bad in 192.168.1.1 192.168.1.50 192.168.1.60; do
  if grep -q "^$bad " "$DIR/dev.day" "$DIR/dev.rate"; then fail "$bad не должен попадать в учёт устройств"; fi
done
ok "роутер и LAN↔LAN исключены"

grep -qx '192.168.1.110|YouTube|Direct|60000|1000' "$DIR/apps.day" || fail "apps.day не содержит YouTube/Direct: $(cat "$DIR/apps.day" | tr '\n' ' ')"
grep -qx '192.168.1.214|Telegram|VPN|30000|1000' "$DIR/apps.day" || fail "apps.day не содержит Telegram/VPN: $(cat "$DIR/apps.day" | tr '\n' ' ')"
[ "$(wc -l < "$DIR/apps.day" | tr -d ' ')" = 2 ] || fail "apps.day должен содержать ровно 2 строки: $(cat "$DIR/apps.day" | tr '\n' ' ')"
ok "apps.day определяет имя приложения и маршрут Direct/VPN"

# An unavailable conntrack source must not erase the last
# byte baseline. When the same established flows return, only the new delta is
# counted (not their full lifetime counters a second time).
cp "$DIR/ct.state" "$TMP/ct.state.before-idle"
cp "$DIR/ct.apps.state" "$TMP/ct.apps.state.before-idle"
# Expire DNS evidence before the empty sample; resumed flows must retain their cached app labels.
: > "$DIR/dns.map"
mv "$CT" "$TMP/ct.unavailable"
now=$((NOW + 30)); dtm=15
do_devices
cmp -s "$TMP/ct.state.before-idle" "$DIR/ct.state" || fail "ct.state was erased or changed during an idle/no-client-flow cycle"
cmp -s "$TMP/ct.apps.state.before-idle" "$DIR/ct.apps.state" || fail "ct.apps.state was erased or changed during an idle/no-client-flow cycle"
ok "unavailable conntrack preserves byte baselines and cached application labels"

mkct 3000 70000 2400 36000 900000
now=$((NOW + 45)); dtm=15
do_devices
grep -qx '192.168.1.110 65000 2000' "$DIR/dev.day" || fail "traffic after idle was double-counted for 192.168.1.110: $(cat "$DIR/dev.day" | tr '\\n' ' ')"
grep -qx '192.168.1.214 34000 2000' "$DIR/dev.day" || fail "traffic after idle was double-counted for 192.168.1.214: $(cat "$DIR/dev.day" | tr '\\n' ' ')"
grep -qx '192.168.1.110|YouTube|Direct|65000|2000' "$DIR/apps.day" || fail "YouTube delta after idle was not measured from the preserved baseline: $(cat "$DIR/apps.day" | tr '\\n' ' ')"
grep -qx '192.168.1.214|Telegram|VPN|34000|2000' "$DIR/apps.day" || fail "Telegram delta after idle was not measured from the preserved baseline: $(cat "$DIR/apps.day" | tr '\\n' ' ')"
ok "same conntrack flows resume after idle and only new byte deltas are counted"

# A successful empty snapshot retires flows, unlike an unavailable input.
: > "$CT"
now=$((NOW + 60)); dtm=15
do_devices
[ -f "$DIR/ct.state" ] && [ ! -s "$DIR/ct.state" ] || fail "successful empty snapshot must retire byte baselines"
[ -f "$DIR/ct.apps.state" ] && [ ! -s "$DIR/ct.apps.state" ] || fail "successful empty snapshot must retire app labels"
printf '%s\n' "203.0.113.10|Netflix|$now|static.netflix.com" "198.51.100.7|Telegram|$now|api.telegram.org" > "$DIR/dns.map"
mkct 4000 80000 3000 40000 900000
now=$((NOW + 75)); dtm=15
do_devices
grep -qx '192.168.1.110 145000 6000' "$DIR/dev.day" || fail "new flow after empty snapshot lost bytes"
grep -qx '192.168.1.110|Netflix|Direct|80000|4000' "$DIR/apps.day" || fail "new flow inherited stale YouTube label"
ok "successful empty snapshot followed by reused tuple counts new bytes and classifies afresh"

# Both counters dropped. Reclassify the reused tuple and count it once.
printf '%s\n' "203.0.113.10|YouTube|$now|www.youtube.com" > "$DIR/dns.map"
mkct 100 900 3000 40000 900000
do_devices
do_devices
grep -qx '192.168.1.110 145900 6100' "$DIR/dev.day" || fail "counter reset or duplicate snapshot miscounted"
grep -qx '192.168.1.110|YouTube|Direct|65900|2100' "$DIR/apps.day" || fail "reset inherited old app"
APPS=0
do_devices
[ ! -e "$DIR/ct.apps.state" ] || fail "disabled APPS retained labels"
[ ! -e "$DIR/apps.other" ] && [ ! -e "$DIR/apps.sources" ] || fail "disabled APPS retained diagnostics"
APPS=1
printf '%s\n' "203.0.113.10|Netflix|$now|static.netflix.com" > "$DIR/dns.map"
mkct 200 1900 3000 40000 900000
do_devices
grep -qx '192.168.1.110|Netflix|Unknown|1000|100' "$DIR/apps.day" || fail "APPS restart reused old label"
cp "$DIR/ct.state" "$TMP/baseline"
cp "$DIR/ct.apps.state" "$TMP/labels"
grep -qx '192.168.1.110|Netflix|Direct|80000|4000' "$DIR/apps.day" || fail "old direct total changed"
awk() {
  case "$*" in *"newf=$DIR/ct.state.new"*) : > "$DIR/dev.day.tmp"; return 2 ;; esac
  command awk "$@"
}
if do_devices 2>/dev/null; then fail "AWK failure ignored"; fi
unset -f awk
cmp "$TMP/baseline" "$DIR/ct.state" && cmp "$TMP/labels" "$DIR/ct.apps.state" || fail "AWK error replaced state"
for name in ct.state.new ct.apps.state.new dev.rate.new dev.day.tmp apps.day.tmp apps.ip.day.tmp svc.raw dst.raw; do
  [ ! -e "$DIR/$name" ] || fail "AWK left $name"
done
ok "counter reset, APPS toggle and failed AWK read"

# A full ledger must keep late-sorting clients with high RX *or* TX.
awk 'BEGIN {for (i=1; i<=5000; i++) printf "192.168.1.103|198.51.%d.%d|Direct|1|0\n",int(i/256),i%256}' > "$DIR/apps.ip.day"
printf '%s\n' '192.168.1.232|203.0.113.8|VPN|0|9000000000' >> "$DIR/apps.ip.day"
mkct 200 635001900 3000 40000 900000
do_devices || fail "full ledger processing"
[ "$(wc -l < "$DIR/apps.ip.day")" -eq 5000 ] || fail "ledger bound"
[ "$(head -1 "$DIR/apps.ip.day")" = '192.168.1.232|203.0.113.8|VPN|0|9000000000' ] || fail "large upload lost"
grep -Fxq '192.168.1.110|203.0.113.10|Direct|635000000|0' "$DIR/apps.ip.day" || fail "large download lost"
cp "$DIR/apps.ip.day" "$TMP/ranked"
cp "$DIR/ct.state" "$TMP/previous"
sort() { if [ "$1" = -r ]; then return 2; fi; command sort "$@"; }
if do_devices; then fail "sort failure ignored"; fi
unset -f sort
cmp "$TMP/ranked" "$DIR/apps.ip.day" && cmp "$TMP/previous" "$DIR/ct.state" || fail "sort error replaced counters"
ok "bounded destination ledger ranks RX + TX and survives sort failure"

# Replay two partial samples between large UDP counters (all exceed 2 GiB).
sample_udp() {
  now=$((now + 23)); dtm=23
  echo 'ipv4 2 tcp 6 300 src=192.168.1.214 dst=198.51.100.7 sport=44000 dport=443 bytes=10 bytes=50 mark=0' > "$CT"
  if [ "$1" != gap ]; then
    echo "ipv4 2 udp 17 30 src=192.168.1.120 dst=203.0.113.20 sport=39700 dport=443 bytes=$2 bytes=$1 mark=0 $3" >> "$CT"
  fi
  do_devices || fail "UDP sample $1"
}
printf '%s\n' "203.0.113.20|YouTube|$now|video.googlevideo.com" > "$DIR/dns.map"
sample_udp 2537522463 1000 ''
: > "$DIR/dns.map"
sample_udp gap
grep -q '39700>' "$DIR/ct.recent" || fail "missing baseline"
if grep -q '39700>' "$DIR/ct.state" "$DIR/ct.apps.state"; then fail "ghost flow"; fi
sample_udp 2657804616 1100 ''
grep -qx '192.168.1.120 2657804616 1100' "$DIR/dev.day" || fail "first return double billed"
sample_udp 2704162161 1200 ''
sample_udp gap
sample_udp 2816370278 1300 ''
grep -qx '192.168.1.120 2816370278 1300' "$DIR/dev.day" || fail "second return double billed"
grep -Fxq '192.168.1.120|YouTube|Direct|2816370278|1300' "$DIR/apps.day" || fail "label or delta lost"
grep -Fxq '192.168.1.120|203.0.113.20|Direct|2816370278|1300' "$DIR/apps.ip.day" || fail "destination delta lost"
sample_udp gap
sample_udp 5000 2000 id=1
sample_udp gap
sample_udp 6000 3000 id=2
grep -qx '192.168.1.120 2816381278 6300' "$DIR/dev.day" || fail "reset or ID reuse lost bytes"
sample_udp gap
now=$((now + 80))
sample_udp gap
sample_udp 7000 4000 id=2
grep -qx '192.168.1.120 2816388278 10300' "$DIR/dev.day" || fail "expired baseline reused"
ok "partial conntrack gaps, large counters, label retention, reset, ID reuse and expiry"

# A Steer subset survives a missing dump. A late Observer answer only changes new bytes.
: > "$DIR/dns.map"
echo "203.0.113.20|OpenAI|$((now+60))|chatgpt.com" > "$DIR/steer-dns.apps.map"
sample_udp 1000 100 id=3
sample_udp gap
sample_udp 2000 200 id=3
echo "203.0.113.20|GitHub|$((now+60))|github.com|192.168.1.120" > "$DIR/dns-observer.apps.map"
sample_udp 3000 300 id=3
grep -Fxq '192.168.1.120|OpenAI|Direct|2000|200|2200|1100' "$DIR/apps.day" || fail "Steer TTL or subset incorrect"
grep -Fxq '192.168.1.120|GitHub|Direct|1000|100' "$DIR/apps.day" || fail "late Observer delta incorrect"
grep -Fxq '192.168.1.120|1100|2816371578|2200|0|0|27000|0' "$DIR/apps.sources" || fail "origins across gaps: $(cat "$DIR/apps.sources")"
grep -Fxq '192.168.1.120|203.0.113.20|udp|443|Direct|nodns|27000' "$DIR/apps.other" || fail "unknown detail"
ok "Steer subset, gap and late Observer correction"
echo "203.0.113.20|GitHub|$((now+60))|github.com" > "$DIR/steer-dns.apps.map"
echo "203.0.113.20|GitHub|$((now+60))|api.github.com" >> "$DIR/steer-dns.apps.map"
sample_udp 4000 400 id=3
echo "203.0.113.20|OpenAI|$((now+60))|chatgpt.com" > "$DIR/steer-dns.apps.map"
echo "203.0.113.20|GitHub|$((now+60))|github.com|192.168.1.121" > "$DIR/dns-observer.apps.map"
echo 'ipv4 2 tcp 6 300 src=192.168.1.121 dst=203.0.113.20 sport=44001 dport=443 bytes=12 bytes=50 mark=0' >> "$CT"
do_devices
grep -Fxq '192.168.1.121|62|0|0|0|0|0|62' "$DIR/apps.sources" || fail "conflict or double counting"
grep -Fxq '192.168.1.120|GitHub|Direct|2000|200|0|1100' "$DIR/apps.day" || fail "Observer overlap double counted"
grep -Fxq '192.168.1.120|OpenAI|Direct|2000|200|2200|1100' "$DIR/apps.day" || fail "Steer history lost"

: > "$DIR/steer-dns.apps.map"
: > "$DIR/dns-observer.apps.map"
printf '203.0.113.20|YouTube|%s|youtube.com\n203.0.113.20|Google|%s|google.com\n' "$now" "$now" > "$DIR/dns.map"
sample_udp 1500 100 id=4
echo "203.0.113.20|Wildberries|$((now+60))|basket.geobasket.ru|192.168.1.120" > "$DIR/dns-observer.apps.map"
sample_udp 2000 200 id=4
grep -Fxq '192.168.1.120|Прочее · Общий IP (CDN)|Direct|1500|100' "$DIR/apps.day" || fail "ambiguous bytes rewritten"
grep -Fxq '192.168.1.120|Wildberries|Direct|500|100' "$DIR/apps.day" || fail "client-specific upgrade lost"
ok "Late per-client answer resolves a shared IP for new bytes only"

# New client, delayed DNS with a stable tuple. Exercise emptying the only detail row.
: > "$DIR/dns.map"; : > "$DIR/dns-observer.apps.map"; : > "$DIR/apps.other"
late_sample() {
  now=$((now + 15)); dtm=15
  echo "ipv4 2 tcp 6 300 src=192.168.1.122 dst=203.0.113.99 sport=44100 dport=443 bytes=$1 bytes=$2 mark=0 id=$3" > "$CT"
  do_devices || fail "late sample"
}
late_sample 100 900 101
grep -Fxq '192.168.1.122|203.0.113.99|tcp|443|Direct|nodns|1000' "$DIR/apps.other" || fail "late baseline"
echo "203.0.113.99|AnyDesk|$((now+60))|net.anydesk.com" > "$DIR/steer-dns.apps.map"
late_sample 150 950 101
late_sample 150 950 101
grep -Fxq '192.168.1.122|AnyDesk|Direct|950|150|1100|100' "$DIR/apps.day" || fail "late move or Steer snapshot: $(grep 192.168.1.122 "$DIR/apps.day")"
grep -Fxq '192.168.1.122|0|0|1100|0|0|0|0' "$DIR/apps.sources" || fail "late sources"
grep -Fxq '192.168.1.122|203.0.113.99|Direct|950|150' "$DIR/apps.ip.day" || fail "late IP double count"
[ ! -s "$DIR/apps.other" ] || fail "late ghost"
: > "$DIR/steer-dns.apps.map"
late_sample 10 70 102
echo "203.0.113.99|TeamViewer|$now|teamviewer.com" > "$DIR/dns.map"
late_sample 20 100 103
grep -Fxq '192.168.1.122|Прочее · Нет DNS-имени|Direct|70|10' "$DIR/apps.day" || fail "late crossed conntrack ID"
: > "$DIR/dns.map"
late_sample 2 98 104
echo "203.0.113.99|RustDesk|$((now+60))|rustdesk.com|192.168.1.122" > "$DIR/dns-observer.apps.map"
late_sample 2 98 104
grep -Fxq '192.168.1.122|RustDesk|Direct|98|2' "$DIR/apps.day" || fail "Observer correction with idle counters"
ok "Late DNS transfers only once, preserving route, byte totals and original snapshot"

# A long-lived QUIC flow starts under a global Google answer. A different
# client shares the CDN. Only future deltas for the verified owner can move.
(
  DIR="$TMP/late-video"; mkdir "$DIR" || exit 1
  DEVICE_MAP="$DIR/device.ipmac.map"; DEVICE_MAP_BIN="$TMP/bin/video-map"
  cat > "$DEVICE_MAP_BIN" <<'MAP'
#!/bin/sh
echo '192.168.1.214|02:00:00:00:00:01'
echo '2001:0db8:0001:1008:0000:0000:0000:0002|02:00:00:00:00:01'
echo '192.168.1.110|02:00:00:00:00:02'
MAP
  chmod +x "$DEVICE_MAP_BIN"
  now=$NOW; dtm=15
  video_sample() {
    now=$((now+15))
    cat > "$CT" <<ROWS
ipv4 2 udp 17 30 src=192.168.1.214 dst=203.0.113.77 sport=56866 dport=443 bytes=$2 bytes=$1 mark=4194304 id=41
ipv4 2 tcp 6 300 ESTABLISHED src=192.168.1.110 dst=203.0.113.77 sport=44001 dport=443 bytes=$2 bytes=$1 mark=0 id=42
ROWS
    do_devices || fail "video sample $1"
  }
  echo "203.0.113.77|Google|$((now-19789))|google.com" > "$DIR/dns.map"
  video_sample 100 10
  echo "203.0.113.77|YouTube|$((now+15))|r1.googlevideo.com|2001:db8:1:1008::2" > "$DIR/dns-observer.apps.map"
  video_sample 200 20
  grep -Fxq '192.168.1.214|Google|VPN|100|10' "$DIR/apps.day" || fail "expired media answer"
  echo "203.0.113.77|YouTube|$((now+20))|r1.googlevideo.com|2001:db8:1:1008::2" > "$DIR/dns-observer.apps.map"
  echo "203.0.113.77|YouTube|$((now+20))|r1.googlevideo.com" > "$DIR/steer-dns.apps.map"
  video_sample 43047917 30
  grep -Fxq '192.168.1.214|YouTube|VPN|43047717|10|0|43047727' "$DIR/apps.day" || fail "late video delta: $(cat "$DIR/apps.day")"
  video_sample 43048017 40
  grep -Fxq '192.168.1.214|Google|VPN|100|10' "$DIR/apps.day" || fail "historical Google bytes changed"
  grep -Fxq '192.168.1.214|YouTube|VPN|43047817|20|0|43047727' "$DIR/apps.day" || fail "media label lost after TTL"
  grep -Fxq '192.168.1.110|Google|Direct|43047917|30|0|43047727' "$DIR/apps.day" || fail "shared CDN leaked to neighbor"
  grep -Fxq '192.168.1.214|203.0.113.77|VPN|43047917|30' "$DIR/apps.ip.day" || fail "video IP totals"
  grep -Fxq '192.168.1.214 43047917 30' "$DIR/dev.day" || fail "video device totals"
) || fail "late Google video accounting"
ok "Observer media confirmation, IPv6 alias, shared CDN, expiry and unchanged past bytes"

# Repeated compaction must conserve both directions and Steer subsets per client, route and class.
compact="$TMP/compact"
mkdir -p "$compact"
awk 'BEGIN {
  split("Direct VPN Unknown",r," ")
  for(i=1;i<=1100;i++) printf "192.168.1.%d|%s%d|%s|%d|%d|%d|%d\n",10+i%19,(i%2?"App":"Прочее · dom"),i,r[i%3+1],i*8,i,i%2,i
  print "192.168.1.214|Ассистент|Direct|1|0"
  print "192.168.1.214|TVIP · Телевидение|VPN|1|1"
  print "192.168.1.214|Microsoft|Direct|6945000000|0"
  print "192.168.1.214|YouTube|Direct|2852000000|0"
}' > "$compact/input"
sums_by_group() {
  awk -F"|" '{k=$1 "|" $3 "|" ($2 ~ /^Прочее( ·|$)/ ? "other" : "known")
    d[k]+=$4;u[k]+=$5;s[k]+=$6;m[k]+=$7
    if(seen[$1,$2,$3]++) dup=1
  } END{ for(k in d) printf "%s|%.0f|%.0f|%.0f|%.0f\n",k,d[k],u[k],s[k],m[k]; if(dup) print "duplicate" }' "$1" | LC_ALL=C sort
}
sums_by_group "$compact/input" > "$compact/baseline"
for pass in 1 2 3; do
  awk -F"|" '{printf "%d%020.0f %s\n",($2=="Ассистент" || $2=="TVIP · Телевидение"),$4+$5,$0}' "$compact/input" > "$compact/apps.day.tmp"
  prepare_ledger "$compact/apps.day" 600 || fail "compact $pass"
  mv "$compact/apps.day.new" "$compact/input"
  [ "$(wc -l < "$compact/input")" -eq 600 ] || fail "row count"
  grep -Fq '|Ассистент|' "$compact/input" && grep -Fq '|TVIP · Телевидение|' "$compact/input" || fail "lost pinned rows"
  sed -n '3p' "$compact/input" | grep -q 'Microsoft' || fail "large totals"
  sums_by_group "$compact/input" > "$compact/actual"
  cmp "$compact/baseline" "$compact/actual" || fail "compact totals pass $pass"
done
ok "1104 records, three compactions, all client/route/recognition totals and Steer counters preserved"

# A changing relay shared by two PCs, with only one control connection. No dependence on row order.
DIR="$TMP/paired"
mkdir -p "$DIR"
RULES=luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list
DEVICE_MAP="$DIR/device.ipmac.map"
echo 192.168.1.1 > "$DIR/router.ips"
for pass in 1 2; do
  now=$((NOW+15*pass)); dtm=15
  awk -v n="$pass" '
  function row(src,dest,port,amount) {
    printf "ipv4 2 tcp 6 300 ESTABLISHED src=192.168.1.%s dst=%s sport=42424 dport=%s packets=1 bytes=%d src=%s dst=192.168.1.%s sport=%s dport=42424 packets=1 bytes=%d mark=0\n",src,dest,port,n*amount,dest,src,port,n*amount*2
  }
  BEGIN {
    row(105,"203.0.113.91",54425,10)
    row(214,"203.0.113.91",54425,20)
    row(110,"203.0.113.91",54426,30)
    row(214,"212.119.211.35",54417,40)
    row(105,"203.0.113.93",54425,50)
  }' > "$CT"
  do_devices || fail "paired pass $pass"
done
grep -Fxq '192.168.1.105|Ассистент|Direct|20|10' "$DIR/apps.day" || fail "controller"
grep -Fxq '192.168.1.214|Ассистент|Direct|120|60' "$DIR/apps.day" || fail "host"
grep -Fxq '192.168.1.110|Прочее · Нет DNS-имени|Direct|60|30' "$DIR/apps.day" || fail "unrelated port"
grep -Fxq '192.168.1.105|Прочее · Нет DNS-имени|Direct|100|50' "$DIR/apps.day" || fail "relay chaining"
ok "Remote access is scoped to the live relay, without merging devices or propagating guesses"

# Reproduce two asymmetric data channels plus rotating control endpoints.
DIR="$TMP/paired3"
mkdir -p "$DIR"
RULES=luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list
DEVICE_MAP="$DIR/device.ipmac.map"
echo 192.168.1.1 > "$DIR/router.ips"
echo "203.0.113.42|GitHub|$NOW|github.com" > "$DIR/dns.map"
for pass in 1 2; do
  now=$((NOW+15*pass)); dtm=15
  awk -v n="$pass" '
  function row(src,dest,port,tx,rx) {
    printf "ipv4 2 tcp 6 300 ESTABLISHED src=192.168.1.%s dst=%s sport=42424 dport=%s packets=1 bytes=%d src=%s dst=192.168.1.%s sport=%s dport=42424 packets=1 bytes=%d mark=0\n",src,dest,port,n*tx,dest,src,port,n*rx
  }
  BEGIN {
    row(214,"46.243.182.126",80,10000000,53192)
    row(105,"46.243.182.126",44444,144921,10000000)
    row(105,"203.0.113.40",44444,10,1000)
    row(214,"203.0.113.40",80,1000,10)
    row(110,"203.0.113.40",80,12,42)
    row(214,"203.0.113.41",80,2345,3456)
    row(105,"203.0.113.42",44444,10,1000)
    row(214,"203.0.113.42",80,1000,10)
    row(105,"82.202.247.238",54412,15,20)
    row(214,"185.193.90.41",54423,25,30)
    row(211,"203.0.113.50",44444,600,800000)
    row(212,"203.0.113.50",80,780000,900)
    row(211,"203.0.113.51",44444,600,800000)
    row(212,"203.0.113.51",80,1000,900)
    row(211,"203.0.113.52",54411,40,50)
    row(212,"203.0.113.53",54419,20,10)
  }' > "$CT"
  do_devices || fail "split ports pass $pass"
done
grep -Fxq '192.168.1.105|Ассистент|Direct|10001020|144946' "$DIR/apps.day" || fail "controller split ports"
grep -Fxq '192.168.1.214|Ассистент|Direct|53232|10001025' "$DIR/apps.day" || fail "host split ports"
grep -Fxq '192.168.1.211|Ассистент|Direct|800000|600' "$DIR/apps.day" || fail "controller all addresses rotated"
grep -Fxq '192.168.1.212|Ассистент|Direct|900|780000' "$DIR/apps.day" || fail "host all addresses rotated"
grep -Fxq '192.168.1.110|Прочее · Нет DNS-имени|Direct|42|12' "$DIR/apps.day" || fail "unrelated HTTP client"
grep -Fxq '192.168.1.214|Прочее · Нет DNS-имени|Direct|3456|2345' "$DIR/apps.day" || fail "unpaired HTTP request"
grep -Fxq '192.168.1.214|GitHub|Direct|10|1000' "$DIR/apps.day" || fail "named HTTP service"
awk 'FILENAME==ARGV[1]{s[$1]+=$2+$3;next}{split($0,a,"|");s[a[1]]-=a[4]+a[5]} END{for(i in s)if(s[i])exit 1}' "$DIR/dev.day" "$DIR/apps.day" || fail "device/app totals"
ok "Split-port relay and changing IPs, DNS priority, unrelated HTTP and per-device totals"

# Run the real collector and quota reader. Two clients use the same radio
# and successively the same IP. The address ledger must remain continuous.
(
  DIR=$TMP/quota-test
  mkdir "$DIR" || exit 1
  APPS=0
  LEASES=$DIR/leases
  NF_NEIGH=$DIR/neighbours
  A=02:00:00:00:00:01; B=02:00:00:00:00:02; C=02:00:00:00:00:03
  R=02:00:00:00:00:ff
  now=$(date +%s); dtm=15
  printf '192.168.1.113 dev br-lan lladdr %s REACHABLE\n192.168.1.114 dev br-lan lladdr %s REACHABLE\n' "$R" "$R" > "$NF_NEIGH"
  printf '192.168.1.20 dev br-lan lladdr %s REACHABLE\nfd00::20 dev br-lan lladdr %s REACHABLE\n' "$C" "$C" >> "$NF_NEIGH"
  owner() { printf '%s %s 192.168.1.113 phone *\n' "$((now+600))" "$1" > "$LEASES"; }
  flow() { echo "ipv$1 2 tcp 6 300 ESTABLISHED src=$2 dst=203.0.113.8 sport=1234 dport=443 bytes=0 bytes=$3 mark=0"; }
  sample() {
    now=$((now+15))
    { flow 4 192.168.1.113 "$1"; flow 4 192.168.1.20 "$2"; flow 6 fd00::20 "$3"; } > "$CT"
    do_devices || exit 1
  }
  . luci-app-nightfall-monitor/modules/block/quotas.sh.part
  today() { date +%Y%m%d; }
  lower() { echo "$1"; }
  in_any() { return 1; }
  owner "$A"
  sample 0 0 0
  sample 2120000 1200000000 950000000
  test "$(used_of "$A")" = 2120000 || exit 1
  test "$(used_of "$C")" = 2150000000 || exit 1
  owner "$B"
  sample 2120100 1200000000 950000000
  test "$(used_of "$B")" = 0 || exit 1
  test -z "$(calc_reason "$B" 0 '' '' 1 '' '' '')" || exit 1
  sample 2121100 1200000000 950000000
  test "$(used_of "$B")" = 1000 || exit 1
  test "$(used_of "$A")" = 2120000 || exit 1
  grep -qx '192.168.1.113 2121100 0' "$DIR/dev.day" || exit 1
  echo "0 $A 192.168.1.113 conflict *" >> "$LEASES"
  sample 3121100 1200000000 950000000
  test "$(used_of "$B")" = 1000 || exit 1
  # Consult only yesterday's sampled owners, never the current DHCP lease.
  awk '/^archive_devday\(\)/{v=1} v{print} v && /^}/{exit}' "$COLLECTOR" >"$TMP/arch"
  . "$TMP/arch"; archive_devday "$(date +%Y%m%d)" || exit 1
  awk -v a="$A" -v b="$B" '$2=="192.168.1.113"{sum+=$3; if($5==a)aa+=$3; if($5==b)bb+=$3; if($5=="?")xx+=$3} END{exit !(aa==2120000 && bb==1000 && xx==1000100 && sum==3121100)}' "$DIR/dev.daily" || exit 1
  today() { echo 20010101; }
  test "$(used_of "$A")" = 0
) || fail "per-MAC quota, conflicting leases, reuse and midnight"
ok "Quota follows the owner, not the IP, while dev.day preserves all traffic"

# Global LAN prefixes are read from the interface inventory, not inferred from any global source.
(
  DIR="$TMP/gua"; mkdir "$DIR"; CT="$DIR/ct"; APPS=0; dtm=15; now=$NOW
  for n in 100 450; do
    { printf 'ipv6 2 tcp 6 300 ESTABLISHED src=2001:db8:1:100b::12 dst=2001:db8:99::8 sport=1234 dport=443 bytes=%s bytes=%s mark=0\n' "$n" "$n"
      printf 'ipv6 2 tcp 6 300 ESTABLISHED src=2001:db8:ffff::21 dst=2001:db8:99::8 sport=1234 dport=443 bytes=%s bytes=%s mark=0\n' "$n" "$n"
      printf 'ipv6 2 tcp 6 300 ESTABLISHED src=2001:db8:1:100b::12 dst=2001:db8:1:1008::1 sport=1234 dport=22 bytes=%s bytes=%s mark=0\n' "$n" "$n"; } >"$CT"
    do_devices || exit 1; now=$((now+15))
  done
  grep -qx '2001:db8:1:100b::12 350 350' "$DIR/dev.day" && [ "$(wc -l < "$DIR/dev.day")" -eq 1 ]
) || fail "global IPv6 LAN, WAN and router separation"
# Real production accounting -> optional RAM graph, including separate v4/v6
# flows of one dual-stack endpoint, two proxied WDS owners, guest and VLAN.
(
  DIR="$TMP/live-mixed"; mkdir "$DIR"; CT="$DIR/ct"; APPS=0; dtm=15; now=$NOW
  LEASES="$DIR/leases"; NF_NEIGH="$DIR/neigh"; export NF_NEIGH
  printf '%s\n' "0 02:00:00:00:00:10 192.168.1.10 direct *" "0 02:00:00:00:00:20 192.168.1.20 wds *" "0 02:00:00:00:00:20 192.168.1.30 offline *" "0 02:00:00:00:00:40 198.51.100.2 guest *" "0 02:00:00:00:00:50 192.0.2.2 vlan *" >"$LEASES"
  printf '%s\n' '2001:db8:1:100b::10 dev br-lan lladdr 02:00:00:00:00:10 REACHABLE' '192.168.1.20 dev br-lan lladdr 02:00:00:00:00:20 REACHABLE' '192.168.1.30 dev br-lan lladdr 02:00:00:00:00:20 STALE' >"$NF_NEIGH"
  ip() {
    command ip "$@"
    case "$*" in
      "-4 route show table main") printf '%s\n' '198.51.100.0/24 dev br-guest proto kernel scope link' '192.0.2.0/24 dev br-vlan proto kernel scope link' ;;
      "-4 addr show") printf '%s\n' 'inet 198.51.100.1/24 brd 198.51.100.255 scope global br-guest' 'inet 192.0.2.1/24 brd 192.0.2.255 scope global br-vlan' ;;
    esac
  }
  flow() { printf 'ipv%s 2 tcp 6 300 ESTABLISHED src=%s dst=%s sport=%s dport=443 bytes=%s bytes=%s mark=0\n' "$1" "$2" "$3" "$4" "$(($5*n))" "$(($6*n))"; }
  for n in 0 1; do
    { flow 4 192.168.1.10 203.0.113.8 10010 75 750
      flow 4 192.168.1.10 203.0.113.8 10011 75 750 # second distinct flow, same endpoint
      flow 6 2001:db8:1:100b::10 2001:db8:99::8 10011 300 3000
      flow 4 192.168.1.20 203.0.113.8 10020 450 4500
      flow 4 192.168.1.30 203.0.113.8 10030 75 750
      flow 4 198.51.100.2 203.0.113.8 10040 600 6000
      flow 4 192.0.2.2 203.0.113.8 10050 900 9000
      flow 4 192.168.1.1 203.0.113.8 10060 15000 15000
      flow 4 198.51.100.1 203.0.113.8 10061 15000 15000
      flow 4 192.168.1.10 192.168.1.20 10062 15000 15000
      flow 6 2001:db8:ffff::21 2001:db8:99::8 10063 15000 15000
      flow 4 203.0.113.9 1.1.1.1 10064 15000 15000; } > "$CT"
    do_devices || exit 1
    [ "${dev_rate_published:-0}" = 1 ] || exit 1
    [ "$n" = 1 ] || now=$((now+15))
  done
  # Only six distinct, observed Internet source addresses were accounted.
  [ "$(wc -l < "$DIR/dev.rate")" -eq 7 ] || exit 1
  grep -qx '192.168.1.10 100 10' "$DIR/dev.rate" || exit 1
  grep -qx '2001:db8:1:100b::10 200 20' "$DIR/dev.rate" || exit 1
  grep -qx '192.168.1.20 300 30' "$DIR/dev.rate" || exit 1
  grep -qx '192.168.1.30 50 5' "$DIR/dev.rate" || exit 1
  grep -qx '198.51.100.2 400 40' "$DIR/dev.rate" || exit 1
  grep -qx '192.0.2.2 600 60' "$DIR/dev.rate" || exit 1
  sha256sum "$DIR/dev.rate" "$DIR/dev.day" "$DIR/ct.state" >"$DIR/accounting.sha"
  awk '/^client_speed_record\(\)/{v=1} /^client_speed_tick\(\)/{v=0} v{print}' "$COLLECTOR" >"$DIR/fn"
  . "$DIR/fn"
  client_speed_session="fixture.1"; client_speed_partial=0
  client_speed_record || exit 1
  grep -qx "$now 15 1650 165 0" "$DIR/client.speed.ram" || exit 1
  sha256sum -c "$DIR/accounting.sha" >/dev/null || exit 1
) || fail "RAM aggregate actual IPv4/IPv6/WDS/guest/VLAN accounting"
ok "RAM aggregate actual 1650/165, previous displayed online IPv4 subset 1400/140; multiple flows per endpoint summed once and excluded traffic not counted, byte ledgers untouched"
sh -n "$COLLECTOR"

# Контроль чувствительности: искусственно возвращаем старое окончание AWK без "$CT".
# Регрессионный тест обязан упасть на этой версии, иначе он не ловит исходную ошибку.
if [ "${NF_TEST_SKIP_NEGATIVE:-0}" != 1 ]; then
  awk -v apos="$(printf '\047')" '
    index($0, apos) && $0 ~ /"\$CT"([[:space:]]|$)/ {
      sub(/ "\$CT"/, "")
      print
      changed = 1
      next
    }
    { print }
    END { if (!changed) exit 2 }
  ' "$COLLECTOR" > "$TMP/collector-with-regression" || fail "не удалось подготовить контрольную старую версию"
  if NF_TEST_COLLECTOR="$TMP/collector-with-regression" NF_TEST_SKIP_NEGATIVE=1 sh "$0" > "$TMP/negative.log" 2>&1; then
    fail "тест не обнаружил регрессию на версии без входного файла CT"
  fi
  grep -q 'ct.state пуст' "$TMP/negative.log" || { cat "$TMP/negative.log" >&2; fail "старая версия упала не на ожидаемой проверке"; }
  ok "контроль: версия без \"\$CT\" ожидаемо проваливает тест"
fi

echo "Учёт устройств и приложений (do_devices): все проверки пройдены."
