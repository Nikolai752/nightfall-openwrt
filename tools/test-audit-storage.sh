#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
L="$PWD/luci-app-nightfall-monitor/root/usr/libexec"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cat >"$T/uci" <<'EOT'
#!/bin/sh
case "$3" in *.logfacility) echo "$SRC";; *.logqueries) echo 1;; esac
EOT
printf '#!/bin/sh\necho "dnsmasq[2]: query[A] system.example from 192.0.2.2"\n' >"$T/log"
chmod +x "$T/log" "$T/uci"
printf 'dnsmasq[2]: query[A] file.example from 192.0.2.3\n' >"$T/query"
SRC="$T/query" NF_DNSLOG="$T/query" NF_UCI="$T/uci" NF_LOGREAD="$T/log" sh "$L/nightfall-dns" top | grep -q 'file.example'
SRC= NF_DNSLOG="$T/query" NF_UCI="$T/uci" NF_LOGREAD="$T/log" sh "$L/nightfall-dns" top | grep -q 'system.example'
echo 'PASS: DNS file and syslog'
cat >"$T/guest-uci" <<'EOT'
#!/bin/sh
if [ "$1" = -q ]; then
 case "$2" in get) echo wifi-iface;; changes) :;; esac; exit 0
fi
[ "$1" = -t ] || exit 1
stage=$2; shift 2
case "$1" in
 set) echo "$2" >"$stage/wireless";;
 commit) [ "${FAIL_COMMIT:-0}" != 1 ] && cat "$stage/wireless" >>"$APPLIED";;
 *) exit 1;;
esac
EOT
chmod +x "$T/guest-uci"
export NF_DIR="$T/runtime" NF_UCI="$T/guest-uci" NF_WIFI=true APPLIED="$T/applied" NF_GUESTF="$T/guest"
: >"$APPLIED"
G="$L/nightfall-guest"
# Timers cannot be persisted: never open the network.
if NF_GUESTF="$T/missing/guest" sh "$G" on guest 10 >/dev/null 2>&1; then exit 1; fi
[ ! -s "$APPLIED" ]
printf 'guest|1000000000\nother|1999999999\n' >"$NF_GUESTF"
cp "$NF_GUESTF" "$T/initial"
if FAIL_COMMIT=1 sh "$G" on guest 60 >/dev/null; then exit 1; fi
cmp "$NF_GUESTF" "$T/initial"
if FAIL_COMMIT=1 sh "$G" tick; then exit 1; fi
cmp "$NF_GUESTF" "$T/initial"
sh "$G" tick
grep -qx 'wireless.guest.disabled=1' "$APPLIED"
if grep -q '^guest|' "$NF_GUESTF"; then exit 1; fi
grep -q '^other|' "$NF_GUESTF"
sh "$G" on guest 60 | grep -q '"ok":true'
sh "$G" off guest | grep -q '"ok":true'
if grep -q '^guest|' "$NF_GUESTF"; then exit 1; fi
export NF_NORESTART=1 NF_CONF="$T/monitor.conf" NF_DEF="$PWD/luci-app-nightfall-monitor/root/usr/share/nightfall/nightfall-monitor.conf.default"
cp "$NF_DEF" "$NF_CONF"
sh "$L/nightfall-config" set CPU_MINUTES=8 >"$T/one" & p1=$!
sh "$L/nightfall-config" set BACKUP_KEEP=13 >"$T/two" & p2=$!
sh "$L/nightfall-config" set TEMP_WARN=77 >"$T/three" & p3=$!
wait "$p1"; wait "$p2"; wait "$p3"
for result in one two three; do grep -q '"ok":true' "$T/$result"; done
grep -q '^CPU_MINUTES=8' "$NF_CONF"
grep -q '^BACKUP_KEEP=13' "$NF_CONF"
grep -q '^TEMP_WARN=77' "$NF_CONF"
echo 'PASS: guest timer failure/retry; concurrent monitor config updates'
sh "$L/nightfall-config" set TG_PROXY=http://sample:example@localhost:80 | grep -q '"ok":true'
sh "$L/nightfall-config" get > "$T/cfg.json"
python3 -c 'import json,sys; assert json.load(open(sys.argv[1]))["values"]["TG_PROXY"]=="***"' "$T/cfg.json"
sh "$L/nightfall-config" set 'TG_PROXY=***' | grep -q '"ok":true'
grep -q '^TG_PROXY=http://sample:example@localhost:80' "$NF_CONF"
echo 'PASS: normal form saves preserve masked proxy'
awk '/^newer\(\)/{v=1} v{print} v && /^}/{exit}' install-update.sh >"$T/newer"
. "$T/newer"
newer 1.2.3-test.100 1.2.3-test.99
if newer 1.2.3-test.99 1.2.3-test.100; then exit 1; fi
if newer 1.2.3-test.01 1.2.3-test.1; then exit 1; fi
newer 1.2.3 1.2.3-test.9999
if newer 1.2.3-test.5 1.2.3; then exit 1; fi
if newer 1.2.3-any.2 1.2.3-any.1; then exit 1; fi
awk '/^forwards\(\)/{v=1} v{print} v && /^}/{exit}' "$L/nightfall-sec" > "$T/forwards"
. "$T/forwards"
cat > "$T/policy" <<'EOT'
#!/bin/sh
printf "%s\n" 'firewall.@zone[0]=zone' "firewall.@zone[0].input='DROP'" "firewall.@zone[0].name='wan'"
EOT
chmod +x "$T/policy"; UCI="$T/policy"; forwards | grep -q '"wan_input":"DROP"'
UCI=false; forwards | grep -q '"wan_input":""'
if NF_NFT=false sh "$L/nightfall-sec" unban 203.0.113.91 > "$T/unban"; then exit 1; fi
grep -q '"ok":false' "$T/unban"
echo 'PASS: test version ordering, order-independent WAN policy and unban failure'
# Only a fake root: neither the device nor any actual package is touched.
R="$T/fake-root"
mkdir -p "$R/usr/libexec" "$R/usr/share/nightfall" "$R/usr/sbin" "$R/lib/upgrade/keep.d" "$R/etc"
for path in usr/libexec/nightfall-doctor lib/upgrade/keep.d/nightfall-doctor etc/nightfall-doctor.conf usr/share/nightfall/independent.data; do echo untouched >"$R/$path"; done
echo original >"$R/usr/sbin/nightfall-dns-observer"; echo owned >"$R/usr/libexec/nightfall-collector"
sha256sum "$R/usr/sbin/nightfall-dns-observer" | cut -d' ' -f1 >"$R/usr/share/nightfall/observer-bundled.sha256"
mkdir -p "$R/lib/apk/db"; echo P:luci-app-nightfall-monitor > "$R/lib/apk/db/installed"
if NF_ROOT="$R" sh uninstall.sh --wipe >/dev/null 2>&1; then exit 1; fi
grep -qx owned "$R/usr/libexec/nightfall-collector"
: > "$R/lib/apk/db/installed"
touch "$R/etc/nightfall-app-flow-cache-reset-v1"
NF_ROOT="$R" sh uninstall.sh --wipe >/dev/null
test ! -e "$R/etc/nightfall-app-flow-cache-reset-v1"
test ! -e "$R/usr/sbin/nightfall-dns-observer"; test ! -e "$R/usr/libexec/nightfall-collector"
for path in usr/libexec/nightfall-doctor lib/upgrade/keep.d/nightfall-doctor etc/nightfall-doctor.conf usr/share/nightfall/independent.data; do grep -qx untouched "$R/$path"; done
echo original >"$R/usr/sbin/nightfall-dns-observer"
NF_ROOT="$R" sh uninstall.sh >/dev/null
grep -qx original "$R/usr/sbin/nightfall-dns-observer"
echo 'PASS: owned files only; separate Doctor and unmanaged Observer survive uninstall'

# Exercise the real collector report entry without contacting Telegram.
rgpart=luci-app-nightfall-monitor/modules/collector/journal-wifi-reports.sh.part
sed -n '/^do_report() {/,/^}/p' "$rgpart" > "$T/report-fn"
. "$T/report-fn"
DIR="$T/reports"; mkdir "$DIR"; REPORT_MARK="$DIR/sent"; TG=1; TG_REPORT=$(date +%H:%M)
BOTBIN="$T/fake-report"; NOTIFY="$T/fake-telegram"; export DIR
printf '#!/bin/sh\n[ "$1" = report ] && echo fixture\n' > "$BOTBIN"
printf '#!/bin/sh\n[ "$1" = send-report ] && [ -f "$DIR/online" ] || exit 1\n[ "$2" = fixture ] || exit 1\necho delivered >> "$DIR/deliveries"\n' > "$NOTIFY"
chmod +x "$BOTBIN" "$NOTIFY"; do_report; wait
printf '#!/bin/sh\necho changed\n' > "$BOTBIN"
test ! -e "$REPORT_MARK"; touch "$DIR/online"; do_report; wait; test ! -e "$REPORT_MARK"
printf '0\n' > "$DIR/report.attempt"; do_report; wait; do_report; wait
test "$(cat "$REPORT_MARK")" = "$(date +%Y-%m-%d)"; test "$(cat "$DIR/deliveries")" = delivered
# A disabled general notifier intentionally returns success; a scheduled report must not.
printf 'TG=0\n' > "$T/report.conf"
if NF_CONF="$T/report.conf" NF_DIR="$T" sh "$L/nightfall-notify" send-report fixture; then exit 1; fi
echo 'PASS: daily reports confirm delivery, throttle retries and do not duplicate'
# Initial allocation failure cannot alter a route or strand the matrix in Running.
MATRIX_STATE="$T/mstate"; MATRIX_LOCK="$T/matrix.lock"; mkdir "$MATRIX_LOCK"
if ( . luci-app-nightfall-monitor/modules/telegram-route/matrix.sh.part
     esc(){ printf '%s' "$1"; }; mktemp(){ return 1; }; matrix_worker ); then exit 1; fi
grep -q '"state":"failed"' "$MATRIX_STATE"; test ! -d "$MATRIX_LOCK"
echo 'PASS: failed matrix allocation publishes terminal state and frees only its lock'
# Restricted configuration must not expose admin identity or destinations.
printf 'TG=1\nTG_CHAT=private_fixture_id\nTG_USERS=private_fixture_users\nTG_PROXY=private_fixture_proxy\n' > "$T/rolecfg"
NF_CONF="$T/rolecfg" sh "$L/nightfall-config" get-view > "$T/viewcfg"
grep -q '"TG":"1"' "$T/viewcfg"; if grep -q 'private_fixture\|TG_CHAT\|TG_USERS\|TG_PROXY' "$T/viewcfg"; then exit 1; fi
printf 'persist_dir=/private\njournal_file=/custom\ntargets=private\nstep=15\n' > "$DIR/info"
NF_DIR="$DIR" sh "$L/nightfall-history" devices > "$T/devices.json"
python3 -c 'import json,sys; assert json.load(open(sys.argv[1]))["info"]=={"step":"15"}' "$T/devices.json"
echo 'PASS: read-only configuration excludes sensitive admin fields'
(
	. luci-app-nightfall-monitor/root/usr/share/nightfall/write-lock.sh
	nf_mutation_cleanup() { :; }
	mkdir -p "$T/minbin" "$T/guard/active"
	for cmd in mkdir ln readlink rm rmdir sleep; do
		ln -s "$(command -v "$cmd")" "$T/minbin/$cmd"
	done
	PATH="$T/minbin"
	ln -s 99999999 "$T/guard/writer.pid"
	nf_guard_acquire "$T/guard"
	test "$(readlink "$T/guard/writer.pid")" = "$$"
	nf_guard_release
	test ! -L "$T/guard/writer.pid"
)
echo 'PASS: fallback lock recovers stale owner and ignores empty legacy directory'
(
	. luci-app-nightfall-monitor/modules/bot/device-access.sh.part
	cmd_groups() { :; }
	BLOCK=fixture_block
	fixture_block() {
		if [ "$1" = groups ]; then
			echo '{"groups":[{"name":"Kids","manual":false,"gid":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"}]}'
		else
			echo "$*" >> "$T/actions"
			echo '{"ok":true}'
		fi
	}
	cb_gtoggle "v1.$(group_key Kids).1"
	test ! -e "$T/actions"
	cb_gtoggle v1.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.1
	grep -qx 'gblock Kids aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa 0' "$T/actions"
)
echo 'PASS: name-only callback cannot affect the new group'
