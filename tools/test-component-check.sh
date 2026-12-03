#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
SCRIPT="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-component-check"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
mkdir -p "$T/bin" "$T/dir" "$T/proc/100" "$T/tmp"
NOW=$(date +%s)
export NOW
: > "$T/dir/hist.fine"
touch "$T/dir/hist.fine"
printf "%s 1 12 1 2 3 4\n" "$NOW" > "$T/dir/tg.health"
printf '/bin/sh\000/usr/libexec/nightfall-collector\000' > "$T/proc/100/cmdline"
cat > "$T/bin/jsonfilter" <<'NODE'
#!/usr/bin/env node
const fs=require('fs');
const a=process.argv; const file=a[a.indexOf('-i')+1], expr=a[a.indexOf('-e')+1];
let v=JSON.parse(fs.readFileSync(file,'utf8'));
if(expr==='@'){process.stdout.write(JSON.stringify(v));process.exit(0);}
const path=expr.replace(/^@\.?/,'').replace(/\[(\d+)\]/g,'.$1').split('.').filter(Boolean);
for(const k of path){ if(v==null) process.exit(1); v=v[k]; }
if(v===undefined||v===null) process.exit(1);
process.stdout.write(typeof v==='object'?JSON.stringify(v):String(v));
NODE
chmod +x "$T/bin/jsonfilter"
cat > "$T/bin/stats" <<'EOF'
#!/bin/sh
printf '{"up":1234,"mem":{"total":524288,"avail":200000}}\n'
EOF
cat > "$T/bin/history" <<'EOF'
#!/bin/sh
case "${1:-}" in
 series) printf '{"now":%s,"rows":[[%s,1,2]],"events":[]}\n' "$NOW" "$NOW" ;;
 wifi-check) printf '{"collector":1,"iwinfo":1,"hist":"full","lines":3,"age":15,"devs":[["wlan0",2,2]]}\n' ;;
 devices) printf '{"now":%s,"ts":%s,"rate":[["192.168.1.20",10,20]],"day":[]}\n' "$NOW" "$NOW" ;;
 apps) printf '{"now":%s,"enabled":1,"dnsmap":2,"today":"2026-12-03","day":[["1.1.1.1","example.com","HTTPS",10,20]],"hist":[]}\n' "$NOW" ;;
 journal) printf '{"now":%s,"rows":[[%s,"reboot",0,"boot"]],"up":1234,"info":{}}\n' "$NOW" "$NOW" ;;
 *) exit 2 ;;
esac
EOF
cat > "$T/bin/apps" <<'EOF'
#!/bin/sh
printf '{"ok":true,"lite":0,"enabled":1,"logqueries":"1","logfacility":"/tmp/nightfall-dns.log","dnslog":128,"dnsmap":2,"acct":"1"}\n'
EOF
cat > "$T/bin/notify" <<'EOF'
#!/bin/sh
exit 0
EOF
cat > "$T/bin/route" <<'EOF'
#!/bin/sh
printf '{"ok":true,"active":true,"mode":"vpn","uid":32768,"table":100,"device":"zm_vpn2","output":"steer:zm_vpn2"}\n'
EOF
chmod +x "$T/bin/"*
printf 'TG=1\nTG_ROUTE_MODE=vpn\nTG_ROUTE_OUTPUT=steer:zm_vpn2\nTG_TOKEN=not-a-real-token\nTG_CHAT=12345\nAPPS=1\nJOURNAL=1\n' > "$T/conf"
export PATH="$T/bin:$PATH"
export NF_DIR="$T/dir" NF_CONF="$T/conf" NF_TMP="$T/tmp/check"
export NF_STATS="$T/bin/stats" NF_HISTORY="$T/bin/history" NF_APPSBIN="$T/bin/apps"
export NF_NOTIFY="$T/bin/notify" NF_ROUTE="$T/bin/route" NF_PROC="$T/proc"
cat > "$T/bin/block" <<'EOF'
#!/bin/sh
case "${1:-}" in
 list) active=false; [ "${NF_TEST_BLOCK_ACTIVE:-0}" = 1 ] && active=true; [ "${NF_TEST_BLOCK_FAIL:-0}" = 0 ] || exit 1; printf '{"ok":true,"devices":[{"mac":"aa:bb:cc:dd:ee:01","active":%s}]}\n' "$active" ;;
 groups) printf '{"ok":true,"groups":[]}\n' ;;
 *) exit 2 ;;
esac
EOF
cat > "$T/bin/guest" <<'EOF'
#!/bin/sh
case "${1:-}" in
 status) printf '{"now":%s,"list":[]}\n' "$NOW" ;;
 cands) [ "${NF_TEST_GUEST_BAD:-0}" = 0 ] || { echo malformed; exit 0; }; [ "${NF_TEST_GUEST_EMPTY:-0}" = 1 ] || printf 'cfg123|Guest WiFi|1|\n' ;;
 *) exit 2 ;;
esac
EOF
cat > "$T/bin/uci" <<'EOF'
#!/bin/sh
case "$*" in
 "-q show wireless")
  cat <<'UCI'
wireless.cfg123=wifi-iface
wireless.cfg123.mode='ap'
wireless.cfg123.ssid='Guest WiFi'
wireless.cfg123.network='guest'
wireless.cfg123.disabled='0'
UCI
  ;;
 *) exit 1 ;;
esac
EOF
chmod +x "$T/bin/uci"
cat > "$T/bin/dns" <<'EOF'
#!/bin/sh
case "${NF_TEST_DNS_MODE:-ok}" in
 bad) echo malformed ;;
 empty) printf '{"ok":true,"enabled":true,"total":0,"nx":0,"types":[],"sites":[],"clients":[],"nxd":[]}\n' ;;
 *) printf '{"ok":true,"enabled":true,"total":42,"nx":1,"types":[["A",42]],"sites":[["example.com",42]],"clients":[["192.168.1.20",42]],"nxd":[["bad.example",1]]}\n' ;;
esac
EOF
cat > "$T/bin/nft" <<'EOF'
#!/bin/sh
[ "${NF_TEST_NFT_OK:-0}" = 1 ] || exit 1
printf 'chain forward { }\nset blocked_macs { type ether_addr; elements = { aa:bb:cc:dd:ee:01 } }\n'
EOF
chmod +x "$T/bin/block" "$T/bin/guest" "$T/bin/dns" "$T/bin/nft"
export NF_MAX_AGE=180 NF_TG_HEALTH_LOG="$T/dir/tg.health"
export NF_BLOCKBIN="$T/bin/block" NF_GUESTBIN="$T/bin/guest" NF_DNSBIN="$T/bin/dns" NF_NFT="$T/bin/nft" NF_UCI="$T/bin/uci"
cat > "$T/bin/sec" <<'EOF'
#!/bin/sh
printf '{"ok":true,"now":%s,"checks":[["ok","Пароль root задан."]] }\n' "$NOW"
EOF
cat > "$T/bin/update" <<'EOF'
#!/bin/sh
printf '{"state":"idle","pct":0,"msg":""}\n'
EOF
cat > "$T/bin/backup" <<'EOF'
#!/bin/sh
[ "${1:-}" = list ] && [ "${NF_TEST_BACKUP_OK:-0}" = 1 ] || exit 1
echo "Архив проверен."
EOF
chmod +x "$T/bin/sec" "$T/bin/update" "$T/bin/backup"
printf '{"version":"1.30.8","build":"20261203"}\n' > "$T/version.json"
mkdir -p "$T/backups" "$T/backup-tmp"
printf 'fixture archive' > "$T/backups/nightfall-backup-test.tar.gz"\nprintf '192.0.2.1|YouTube|$NOW|www.youtube.com\\n' > "$T/dir/dns.map"
export NF_SECBIN="$T/bin/sec" NF_UPDATEBIN="$T/bin/update" NF_BACKUP_BIN="$T/bin/backup"
export NF_VERSION_FILE="$T/version.json" NF_BACKUP_SCAN_DIRS="$T/backups" NF_TMP="$T/tmp/check"
export NF_TEST_BACKUP_OK=1 NF_TEST_BLOCK_ACTIVE=1 NF_TEST_NFT_OK=1
sh "$SCRIPT" report > "$T/report.json"
node - "$T/report.json" <<'NODE'
const fs=require('fs'),d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const by=Object.fromEntries(d.checks.map(x=>[x.id,x]));
for(const id of ['resource-monitor','monitor-history','wifi-clients','device-traffic','app-detection','telegram-notification','telegram-route','nightfall-journal','device-blocking','guest-wifi','dns-statistics','security-center','theme-updater','backup-integrity','overall'])
  if(!by[id]) throw new Error('missing check '+id);
for(const id of ['resource-monitor','monitor-history','wifi-clients','device-traffic','app-detection','telegram-route','nightfall-journal'])
  if(by[id].status!=='ok') throw new Error(id+' expected ok, got '+by[id].status+': '+by[id].detail);
for(const id of ['device-blocking','guest-wifi','dns-statistics','security-center','theme-updater','backup-integrity'])
  if(by[id].status!=='ok') throw new Error(id+' expected ok, got '+by[id].status+': '+by[id].detail);
if(by['telegram-notification'].status!=='warn') throw new Error('routine report must not send a Telegram message');
if(by.overall.status!=='warn') throw new Error('overall must reflect manual Telegram send test');
NODE


# Negative and empty-data paths for the first functional groups.
export NF_TEST_BLOCK_FAIL=1
sh "$SCRIPT" report > "$T/block-fail.json"
node - "$T/block-fail.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='device-blocking'); if(!x || x.status!=='fail') process.exit(1);
NODE
unset NF_TEST_BLOCK_FAIL
export NF_TEST_NFT_OK=0
sh "$SCRIPT" report > "$T/block-nft-fail.json"
node - "$T/block-nft-fail.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='device-blocking'); if(!x || x.status!=='fail') process.exit(1);
NODE
# A MAC appearing elsewhere in nft output is not proof of enforcement.
cat > "$T/bin/nft" <<'EOF'
#!/bin/sh
printf 'chain forward { }\\nset unrelated { elements = { aa:bb:cc:dd:ee:01 } }\\n'
EOF
chmod +x "$T/bin/nft"
sh "$SCRIPT" report > "$T/block-false-positive.json"
node - "$T/block-false-positive.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='device-blocking'); if(!x || x.status!=='fail') process.exit(1);
NODE
cat > "$T/bin/nft" <<'EOF'
#!/bin/sh
printf 'set blocked {\\n elements = { aa:bb:cc:dd:ee:01 }\\n}\\nchain forward {\\n ether saddr @blocked counter drop\\n}\\n'
EOF
chmod +x "$T/bin/nft"
sh "$SCRIPT" report > "$T/block-valid.json"
node - "$T/block-valid.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='device-blocking'); if(!x || x.status!=='ok') process.exit(1);
NODE
export NF_TEST_NFT_OK=1 NF_TEST_GUEST_BAD=1
sh "$SCRIPT" report > "$T/guest-bad.json"
node - "$T/guest-bad.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='guest-wifi'); if(!x || x.status!=='fail') process.exit(1);
NODE
unset NF_TEST_GUEST_BAD
# A guest AP with no active timer must never be reported as healthy.
export NF_TEST_GUEST_EMPTY=1
sh "$SCRIPT" report > "$T/guest-empty.json"
node - "$T/guest-empty.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='guest-wifi'); if(!x || x.status!=='warn') process.exit(1);
NODE
unset NF_TEST_GUEST_EMPTY
export NF_TEST_DNS_MODE=empty
sh "$SCRIPT" report > "$T/dns-empty.json"
node - "$T/dns-empty.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='dns-statistics'); if(!x || x.status!=='warn') process.exit(1);
NODE
export NF_TEST_DNS_MODE=bad
sh "$SCRIPT" report > "$T/dns-bad.json"
node - "$T/dns-bad.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='dns-statistics'); if(!x || x.status!=='fail') process.exit(1);
NODE
unset NF_TEST_DNS_MODE
# A non-empty DNS map with malformed rows must fail; a stale map must warn.
printf 'not-an-ip|YouTube|$NOW|www.youtube.com\\n' > "$T/dir/dns.map"
sh "$SCRIPT" report > "$T/dns-map-bad.json"
node - "$T/dns-map-bad.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='dns-statistics'); if(!x || x.status!=='fail') process.exit(1);
NODE
printf '192.0.2.1|YouTube|1|www.youtube.com\\n' > "$T/dir/dns.map"
sh "$SCRIPT" report > "$T/dns-map-stale.json"
node - "$T/dns-map-stale.json" <<'NODE'
const d=JSON.parse(require('fs').readFileSync(process.argv[2],'utf8'));
const x=d.checks.find(x=>x.id==='dns-statistics'); if(!x || x.status!=='warn') process.exit(1);
NODE
printf '192.0.2.1|YouTube|$NOW|www.youtube.com\\n' > "$T/dir/dns.map"

# Disabled optional features must not be reported as broken.
printf 'TG=0\nAPPS=0\nJOURNAL=0\n' > "$T/conf"
sh "$SCRIPT" report > "$T/disabled.json"
node - "$T/disabled.json" <<'NODE'
const fs=require('fs'),d=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const by=Object.fromEntries(d.checks.map(x=>[x.id,x]));
for(const id of ['app-detection','telegram-notification','telegram-route','nightfall-journal','dns-statistics'])
  if(by[id].status!=='not_applicable') throw new Error(id+' should be not_applicable');
NODE
echo "Nightfall component checks: all tests passed."
