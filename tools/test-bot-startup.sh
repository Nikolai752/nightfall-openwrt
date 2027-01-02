#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
L=luci-app-nightfall-monitor/root/usr/libexec
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export T NF_DIR="$T" NF_CONF="$T/conf" NF_NOTIFY="$T/notify" NF_ONCE=1
printf 'TG_CHAT=123456\nTG_UPDATES=0\n' > "$NF_CONF"
printf '#!/bin/sh\nexit 0\n' > "$T/sleep"
cat > "$NF_NOTIFY" <<'SH'
#!/bin/sh
[ "$2" = getUpdates ] || exit 0
printf '%s\n' "$4" >> "$T/offsets"
case "$(wc -l < "$T/offsets")" in
1) exit 1 ;;
2) echo '{"ok":false}' ;;
3) echo '{"ok":true,"result":[{}]}' ;;
4) echo '{"ok":true,"result":[{"update_id":42,"callback_query":{"data":"up:go"}}]}' ;;
*) echo '{"ok":true,"result":[]}' ;;
esac
SH
chmod +x "$T/sleep" "$NF_NOTIFY"
PATH="$T:$PATH" timeout 10 sh "$L/nightfall-bot"
printf 'offset=-1\noffset=-1\noffset=-1\noffset=-1\noffset=43\n' > "$T/expected"
diff -u "$T/expected" "$T/offsets"
echo "ok: polling waits for queue synchronization"

# OpenWrt builds without FEATURE_TR_CLASSES remove the literal characters
# in [:space:]. Reproduce the broken Cudy response, then verify both offsets.
REAL_TR=$(command -v tr); export REAL_TR
cat > "$T/tr" <<'SH'
#!/bin/sh
if [ "$1" = -d ] && [ "$2" = '[:space:]' ]; then
  exec "$REAL_TR" -d '[]:space'
fi
exec "$REAL_TR" "$@"
SH
chmod +x "$T/tr"
[ "$(printf '%s' '{"ok":true,"result":[]}' | "$T/tr" -d '[:space:]')" = '{"ok"tru,"rult"}' ]
cat > "$NF_NOTIFY" <<'SH'
#!/bin/sh
[ "$2" = getUpdates ] || exit 0
printf '%s\n' "$4" >> "$T/offsets"
case "$4" in
  offset=-1) printf '%s\n' "$QUEUE" ;;
  *) echo '{"ok":true,"result":[]}' ;;
esac
SH
for offset in 0 43; do
  case "$offset" in
    0) QUEUE='{"ok":true,"result":[]}' ;;
    43) QUEUE=$(printf '{ "ok":true,\r\n\t"result":[{"update_id":42,\n"message":{"text":"/menu"}}]}') ;;
  esac
  : > "$T/offsets"
  QUEUE="$QUEUE" PATH="$T:$PATH" timeout 10 sh "$L/nightfall-bot"
  printf 'offset=-1\noffset=%s\n' "$offset" > "$T/expected"
  diff -u "$T/expected" "$T/offsets"
done
echo "ok: minimal BusyBox tr, empty and multiline startup queues"

# Run several polls in one process. Only replace the single-poll test exit.
export NF_PROC="$T" NF_NOSLEEP=1 NF_TG_STORE_LOCK="$T/lock"
export NF_TG_STORE_LIB="$L/nightfall-tg-store-lib" NF_TG_STORE_BIN="$L/nightfall-tg-data-dir"
sed 's/\[ -n "\$NF_ONCE" \]/[ -f "$T\/stop" ]/' "$L/nightfall-bot" > "$T/bot"
echo '100.00 0' > "$T/uptime"
: > "$T/offsets"
cat > "$NF_NOTIFY" <<'SH'
#!/bin/sh
case "$1 $2" in
"raw getUpdates") ;;
"reply "*)
	case "$2" in
		*"связь с Telegram восстановлена"*)
			echo recovery >> "$T/events"
			[ -f "$T/retry" ] || {
				touch "$T/retry"
				if [ "$RECOVERY_MODE" = mute-retry ]; then
					printf '\nTG_RECOVERY_NOTICE=0\n' >> "$NF_CONF"
				fi
				exit 1
			} ;;
		*) echo command >> "$T/events" ;;
	esac
	exit 0 ;;
*) exit 0 ;;
esac
echo "$4" >> "$T/offsets"
command_msg() {
	printf '{"ok":true,"result":[{"update_id":%s,"message":{"chat":{"id":123456},"text":"/ping"}}]}\n' "$1"
}
case "$(wc -l < "$T/offsets")" in
1) echo '{"ok":true,"result":[]}' ;;
2) echo '145.00 0' > "$T/uptime"; exit 1 ;;
3) echo '160.00 0' > "$T/uptime"; command_msg 10 ;; # exactly 60s
4) echo '219.00 0' > "$T/uptime"; echo '{"ok":false}' ;;
5) echo '220.01 0' > "$T/uptime"; command_msg 11 ;; # crossed during retry
6) echo '{"ok":true,"result":[{}]}' ;; # failed synchronization
7) command_msg 99 ;; # last queued update must also be discarded
8) command_msg 100 ;;
9) # Re-enable after the muted iteration. It must not resend a stale notice.
    if [ "$RECOVERY_MODE" = mute-retry ]; then
      sed -i 's/^TG_RECOVERY_NOTICE=.*/TG_RECOVERY_NOTICE=1/' "$NF_CONF"
    fi
    touch "$T/stop"; echo '{"ok":true,"result":[]}' ;;
*) exit 1 ;;
esac
SH
for RECOVERY_MODE in legacy enabled disabled mute-retry; do
  export RECOVERY_MODE
  printf 'TG_CHAT=123456\nTG_UPDATES=0\nTG_ALERTS=0\n' > "$NF_CONF"
  case "$RECOVERY_MODE" in
    enabled) echo 'TG_RECOVERY_NOTICE=1' >> "$NF_CONF" ;;
    disabled) printf 'TG_RECOVERY_NOTICE=0\nTG_ALERTS=1\n' > "$T/flags"
      sed -i '/^TG_ALERTS=/d' "$NF_CONF"; cat "$T/flags" >> "$NF_CONF" ;;
  esac
  rm -f "$T/stop" "$T/retry" "$T/events" "$T/bot.health"
  echo '100.00 0' > "$T/uptime"
  : > "$T/offsets"
  timeout 20 sh "$T/bot"
  printf 'offset=%s\n' -1 0 0 11 11 -1 -1 100 101 > "$T/expected"
  diff -u "$T/expected" "$T/offsets"
  case "$RECOVERY_MODE" in
    disabled) printf '%s\n' command command ;;
    mute-retry) printf '%s\n' command recovery command ;;
    *) printf '%s\n' command recovery recovery command ;;
  esac > "$T/expected"
  diff -u "$T/expected" "$T/events"
  # A missed or muted message cannot interrupt heartbeat or fresh commands.
  awk '{print $2}' "$T/bot.health" > "$T/heartbeat"
  printf '%s\n' 0 1 0 0 1 1 1 > "$T/expected-heartbeat"
  diff -u "$T/expected-heartbeat" "$T/heartbeat"
  echo "ok: $RECOVERY_MODE, reconnect at 60s and 60.01s, queue skip, notification policy and fresh commands"
done
sh tools/test-widget-live.sh
