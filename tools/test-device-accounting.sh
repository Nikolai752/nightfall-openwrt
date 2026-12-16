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
cat >> "$TMP/classifier.awk" <<'AWK'
BEGIN {
  while ((getline l < ENVIRON["NF_TEST_NETS"]) > 0) nets[++nn] = l
  close(ENVIRON["NF_TEST_NETS"])
  while ((getline l < ENVIRON["NF_TEST_ROUTER"]) > 0) router[l] = 1
  close(ENVIRON["NF_TEST_ROUTER"])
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
  "-4 route show table main") echo "192.168.1.0/24 dev br-lan proto kernel scope link src 192.168.1.1" ;;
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
sort() { if [ "$1" = -nr ]; then return 2; fi; command sort "$@"; }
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
