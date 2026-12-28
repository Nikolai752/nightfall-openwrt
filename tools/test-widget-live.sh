#!/bin/sh
# Run the real long-poll loop with a synthetic monotonic clock and no network.
set -eu
cd "$(dirname "$0")/.."
L="$(pwd)/luci-app-nightfall-monitor/root/usr/libexec"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export T NF_DIR="$T" NF_CONF="$T/conf" NF_NOTIFY="$T/notify" NF_PROC="$T"
export NF_TG_STORE_LIB="$L/nightfall-tg-store-lib" NF_TG_STORE_LOCK="$T/lock"
export NF_TG_STORE_BIN="$T/store" NF_HISTORY="$T/history" NF_WIDGETS="$L/../share/nightfall/widgets"
export NF_NOSLEEP=1
printf '#!/bin/sh\necho "$T"\n' > "$T/store"
printf '#!/bin/sh\necho "{}"\n' > "$T/history"
printf 'TG_CHAT=111\nTG_CLEAN=0\nTG_UPDATES=0\nTG_WIDGETS=1\n' > "$NF_CONF"
echo '100.00 0' > "$T/uptime"
echo '0.1 0.1 0.1' > "$T/loadavg"
printf 'MemTotal: 1000 kB\nMemAvailable: 400 kB\n' > "$T/meminfo"
echo '1700000000 12 0 61.5 1250000 125000 0 12.3' > "$T/hist.fine"
sed 's/\[ -n "\$NF_ONCE" \]/[ -f "$T\/stop" ]/' "$L/nightfall-bot" > "$T/bot"
cat > "$NF_NOTIFY" <<'SH'
#!/bin/sh
empty() { echo '{"ok":true,"result":[]}'; }
message() {
	printf '{"ok":true,"result":[{"update_id":%s,"message":{"message_id":%s,"from":{"id":111},"chat":{"id":111,"type":"private"},"text":"/%s"}}]}\n' "$n" "$n" "$1"
}
case "$1" in
widget)
	echo widget >> "$T/trace"
	if [ -f "$T/accepted" ]; then echo '{"ok":true,"result":{"message_id":600}}'; exit 0; fi
	echo '{"ok":false,"error_code":400,"description":"Bad Request: INPUT_MEDIA_WIDGET_NOT_ALLOWED"}'
	exit 1 ;;
reply)
	echo reply >> "$T/trace"
	id=$((500 + $(grep -c '^reply$' "$T/trace")))
	printf '{"ok":true,"result":{"message_id":%s}}\n' "$id" ;;
edit-only)
	echo "tick $2" >> "$T/trace"
	printf '%s\n' "$3" >> "$T/edits"
	[ "$2" != 502 ] || exit 1 ;;
edit) echo "stop $2" >> "$T/trace" ;;
raw)
	[ "$2" = getUpdates ] || exit 0
	if [ "$4" = offset=-1 ]; then empty; exit 0; fi
	echo "$6" >> "$T/timeouts"
	n=$(wc -l < "$T/timeouts")
	case "$n" in
	1) message status ;;
	2) echo '115.00 0' > "$T/uptime"; echo '1700000015 88 0 61.5 0 0 0 1' > "$T/hist.fine"; empty ;;
	3) echo '220.00 0' > "$T/uptime"; empty ;;
	4|6|8) message live ;;
	5) echo '235.00 0' > "$T/uptime"; empty ;;
	7) echo '250.00 0' > "$T/uptime"
	   echo '{"ok":true,"result":[{"update_id":7,"callback_query":{"id":"a","from":{"id":111},"message":{"message_id":503,"chat":{"id":111}},"data":"live:stop"}}]}' ;;
	9) echo '265.00 0' > "$T/uptime"; sed -i 's/TG_WIDGETS=1/TG_WIDGETS=0/' "$NF_CONF"; empty ;;
	10) sed -i 's/TG_WIDGETS=0/TG_WIDGETS=1/' "$NF_CONF"; touch "$T/accepted"; message status ;;
	*) touch "$T/stop"; empty ;;
	esac ;;
esac
SH
chmod +x "$T/store" "$T/history" "$NF_NOTIFY"
timeout 90 sh "$T/bot"
printf '%s\n' widget reply 'tick 501' 'tick 501' reply 'tick 502' reply 'stop 503' reply widget > "$T/expected"
diff -u "$T/expected" "$T/trace"
printf 'timeout=%s\n' 30 15 15 30 15 30 15 30 15 30 30 > "$T/expected"
diff -u "$T/expected" "$T/timeouts"
grep -q '88%' "$T/edits"
grep -q 'Обновление завершено' "$T/edits"
[ ! -f "$T/bot.widget.err" ] && grep -q '^111 ' "$T/bot.widget.ok"
echo "ok: live text fallback, expiry, edit error, stop, opt-out and HTML retry"
