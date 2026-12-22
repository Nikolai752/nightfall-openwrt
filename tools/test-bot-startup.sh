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
