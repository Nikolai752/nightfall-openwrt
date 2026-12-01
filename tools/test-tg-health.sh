#!/bin/sh
# Проверка мониторинга Telegram: health, health-log, учёт вызовов API и отсутствие секретов в журналах.
# Запуск: sh tools/test-tg-health.sh
NOTIFY=${NOTIFY:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-notify}
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
TOKEN='123456789:SECRETtokenSECRETtokenSECRETtoken12'
fail() { echo "ОШИБКА: $*"; exit 1; }
ok() { echo "  ок: $*"; }

# curl-заглушка: пишет аргументы в argv.log, ответ задаётся файлом reply
cat > "$T/curl" <<'SH'
#!/bin/sh
printf '%s\n' "$*" >> "$NF_DIR/argv.log"
cat > "$NF_DIR/stdin.log"
cat "$NF_DIR/reply"
printf '\n@@NF_T=0.142'
SH
chmod +x "$T/curl"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\n' "$TOKEN" > "$T/conf"
export NF_CONF="$T/conf" NF_DIR="$T" NF_CURL="$T/curl" NF_TG_ROUTE_BIN="$T/нет-такого-помощника"   # маршрут Telegram на роутере тест не трогает
echo '{"ok":true,"result":{"id":1,"username":"my_router_bot"}}' > "$T/reply"

R=$(sh "$NOTIFY" health)
case "$R" in *'"api":true'*'"bot":"my_router_bot"'*) ok "health: успешный ответ" ;; *) fail "health: $R" ;; esac
[ "$(wc -l < "$T/tg.health")" = 1 ] || fail "в tg.health должна быть одна строка"
R2=$(sh "$NOTIFY" health)
case "$R2" in *'"cached":true'*) ok "health: повтор за 10 секунд берётся из кэша" ;; *) fail "кэш не сработал: $R2" ;; esac
[ "$(wc -l < "$T/tg.health")" = 1 ] || fail "кэшированный вызов не должен писать в журнал"
[ "$(wc -l < "$T/argv.log")" = 1 ] || fail "кэшированный вызов не должен вызывать curl"

# сбой Telegram
sleep 11
echo '{"ok":false,"description":"Unauthorized"}' > "$T/reply"
R=$(sh "$NOTIFY" health)
case "$R" in *'"api":false'*'Unauthorized'*) ok "health: сбой API виден как api:false" ;; *) fail "health при сбое: $R" ;; esac

# учёт вызовов: источник и метод, без секретов
NF_SRC=bot sh "$NOTIFY" raw getUpdates -d offset=1 >/dev/null
NF_SRC=bot sh "$NOTIFY" raw answerCallbackQuery -d "callback_query_id=cb42" >/dev/null
sh "$NOTIFY" raw sendMessage -d "text=СЕКРЕТНЫЙ ТЕКСТ" >/dev/null
grep -q ' bot getUpdates 0$' "$T/tg.calls" || grep -q ' bot getUpdates ' "$T/tg.calls" || fail "вызов бота не записан"
grep -q ' health getMe ' "$T/tg.calls" || fail "вызов health не записан"
grep -q ' notify sendMessage ' "$T/tg.calls" || fail "вызов без источника должен считаться notify"
ok "tg.calls: источник и метод записаны"

# секреты не должны попадать ни в журналы, ни в аргументы curl
for f in tg.calls tg.health bot.health; do
	[ -f "$T/$f" ] || continue
	grep -q 'SECRETtoken\|СЕКРЕТ\|123456789:' "$T/$f" && fail "секрет в $f"
done
grep -q "SECRETtoken\|123456789:" "$T/argv.log" && fail "токен попал в аргументы curl"
grep -q 'SECRETtoken' "$T/stdin.log" || fail "токен должен идти через stdin curl"
ok "токен и тексты не попадают в журналы и аргументы curl"

# health-log: структура и JSON
now=$(date +%s)
printf '%s 1\n%s 0\n%s 1\n' "$now" "$now" "$((now - 7200))" > "$T/bot.health"
L=$(sh "$NOTIFY" health-log)
if command -v python3 >/dev/null 2>&1; then
	printf '%s' "$L" | python3 -c '
import json,sys
d=json.load(sys.stdin)
assert d["ok"] is True
assert len(d["bot"]["buckets"])==48, "48 корзин"
assert sum(b[0] for b in d["bot"]["buckets"])==2 and sum(b[1] for b in d["bot"]["buckets"])==1, "корзины"
assert d["bot"]["last"][1] in (0,1)
assert len(d["api"])>=2 and all(len(x)==3 for x in d["api"]), "api"
c={(x[0],x[1]):x for x in d["calls"]}
assert c[("bot","getUpdates")][2]==1 and c[("health","getMe")][2]>=1, "calls"
' || fail "health-log: структура JSON"
	ok "health-log: валидный JSON, 48 корзин, api и calls"
else
	case "$L" in *'"calls":['*'"api":['*) ok "health-log: поля на месте (python3 не найден)" ;; *) fail "health-log: $L" ;; esac
fi
rm -f "$T/bot.health" "$T/tg.health" "$T/tg.calls"
L=$(sh "$NOTIFY" health-log)
case "$L" in *'"api":[]'*'"calls":[]'*) ok "health-log без истории: пустые массивы" ;; *) fail "пустая история: $L" ;; esac
echo "ВСЁ В ПОРЯДКЕ"