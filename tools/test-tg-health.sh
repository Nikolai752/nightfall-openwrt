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
for a in "$@"; do case "$a" in text@*) cat "${a#text@}" >> "$NF_DIR/sent.log"; echo >> "$NF_DIR/sent.log" ;; esac; done
cat "$NF_DIR/reply"
printf '\n@@NF_T=%s' "${NF_CURL_TIMING:-0.142 0.020 0.050 0.110 0.140}"
SH
chmod +x "$T/curl"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\n' "$TOKEN" > "$T/conf"
export NF_CONF="$T/conf" NF_DIR="$T" NF_CURL="$T/curl" NF_TG_ROUTE_BIN="$T/нет-такого-помощника"   # маршрут Telegram на роутере тест не трогает
echo '{"ok":true,"result":{"id":1,"username":"my_router_bot"}}' > "$T/reply"

R=$(sh "$NOTIFY" health)
case "$R" in *'"api":true'*'"bot":"my_router_bot"'*) ok "health: успешный ответ" ;; *) fail "health: $R" ;; esac
[ "$(wc -l < "$T/tg.health")" = 1 ] || fail "в tg.health должна быть одна строка"
case "$R" in *'"parts":[20,30,60,30]'*) ok "health: задержка разобрана на DNS 20, соединение 30, TLS 60, ответ 30 мс" ;; *) fail "health: нет разбивки: $R" ;; esac
grep -q '^[0-9]* 1 142 20 30 60 30$' "$T/tg.health" || fail "в tg.health ожидалась строка с разбивкой: $(cat "$T/tg.health")"
R2=$(sh "$NOTIFY" health)
case "$R2" in *'"cached":true'*) ok "health: повтор за 10 секунд берётся из кэша" ;; *) fail "кэш не сработал: $R2" ;; esac
[ "$(wc -l < "$T/tg.health")" = 1 ] || fail "кэшированный вызов не должен писать в журнал"
[ "$(wc -l < "$T/argv.log")" = 1 ] || fail "кэшированный вызов не должен вызывать curl"

# сбой Telegram
sleep 11
echo '{"ok":false,"description":"Unauthorized"}' > "$T/reply"
R=$(sh "$NOTIFY" health)
case "$R" in *'"api":false'*'Unauthorized'*) ok "health: сбой API виден как api:false" ;; *) fail "health при сбое: $R" ;; esac
case "$R" in *'"parts":[20,30,60,30]'*) ok "health: частичные этапы сохраняются при ошибке API" ;; *) fail "health: этапы потеряны при ошибке: $R" ;; esac
grep -q '^[0-9]* 0 142 20 30 60 30$' "$T/tg.health" || fail "неуспешная проба должна сохранить измеренные этапы: $(tail -n 1 "$T/tg.health")"

# DNS lookup can be measured even when TCP connection never completes.
sed '$s/^[0-9][0-9]* /1 /' "$T/tg.health" > "$T/tg.health.n" && mv "$T/tg.health.n" "$T/tg.health"
printf '{"ok":false,"description":"Could not connect"}' > "$T/reply"
R=$(NF_CURL_TIMING="0.210 0.035 0.000 0.000 0.000" sh "$NOTIFY" health)
case "$R" in *'"parts":[35,-1,-1,-1]'*) ok "health: DNS измерение сохраняется при обрыве до TCP" ;; *) fail "health: потеряно DNS измерение при ошибке соединения: $R" ;; esac
grep -q '^[0-9]* 0 210 35 -1 -1 -1$' "$T/tg.health" || fail "неверная запись частичного DNS измерения: $(tail -n 1 "$T/tg.health")"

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
assert d["stat"]["n"]>=2 and d["stat"]["parts"][0]>=0, "stat"
assert d["outage"]==[0,0] or len(d["outage"])==2
assert len(d["api"])>=2 and all(len(x)==7 for x in d["api"]), "api"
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

# фоновые проверки: журнал за сутки, старые точки прорежены до 5 минут, сводка считается по всем
now=$(date +%s)
: > "$T/tg.health"
i=0; while [ $i -lt 40 ]; do printf '%s 1 %s 10 20 30 40\n' "$((now - 80000 + i * 60))" "$((100 + i))" >> "$T/tg.health"; i=$((i + 1)); done
printf '%s 0 200 50 60 70 20\n%s 1 150 10 20 30 90\n' "$((now - 80000 + 3000))" "$((now - 60))" >> "$T/tg.health"
L=$(sh "$NOTIFY" health-log)
if command -v python3 >/dev/null 2>&1; then
	printf '%s' "$L" | python3 -c '
import json,sys
d=json.load(sys.stdin)
assert d["stat"]["n"]==42 and d["stat"]["fail"]==1, d["stat"]
assert d["stat"]["max"]==150, d["stat"]
assert d["stat"]["avg"]==120, d["stat"]
assert d["stat"]["parts"]==[10,20,30,41], d["stat"]
a=d["api"]
assert len(a)<42, "старые точки должны быть прорежены: %d" % len(a)
assert any(x[1]==0 for x in a), "сбой не должен пропадать при прореживании"
assert a[-1][2]==150, "последняя проверка должна остаться"
' || fail "health-log: сутки проверок и сводка"
	ok "health-log: сутки проверок, прореживание старше 2 часов, сбои и точная сводка"
fi
printf '%s 1 321 11 22 33 44\n' "$((now - 172800))" >> "$T/tg.health"
rm -f "$T/tg.outage"
L1=$(sh "$NOTIFY" health-log 1h)
L7=$(sh "$NOTIFY" health-log 7d)
if command -v python3 >/dev/null 2>&1; then
	printf '%s\n' "$L1" "$L7" | python3 -c '
import json,sys
one,week=map(json.loads,sys.stdin)
assert one["range"]=="1h" and one["stat"]["n"]==1, one
assert week["range"]=="7d" and week["stat"]["n"]==43, week
assert week["probe"]["enabled"] is True and week["probe"]["interval"]==300, week["probe"]
' || fail "health-log: диапазоны 1 час/7 дней и статус фонового опроса"
	ok "health-log: периоды 1 час и 7 дней; статус фоновой проверки"
fi

# простой: сообщение уходит после восстановления, и только если он длился дольше TG_OUTAGE_MIN
age() { awk -v d="$1" '{ $1 -= d; print }' "$T/tg.health" > "$T/tg.health.n" && mv "$T/tg.health.n" "$T/tg.health"; }
# VPN-маршрут как на роутере: status, id, chown и su подменены (сам маршрут тест не трогает)
mkdir -p "$T/bin"
printf '#!/bin/sh\necho 104\n' > "$T/bin/id"
printf '#!/bin/sh\nexit 0\n' > "$T/bin/chown"
printf '#!/bin/sh\nwhile [ "$1" != -- ] && [ $# -gt 0 ]; do shift; done; shift; exec "$@"\n' > "$T/bin/su"
printf '#!/bin/sh\necho '"'"'{"ok":true,"active":true}'"'"'\n' > "$T/route"
chmod +x "$T/bin/id" "$T/bin/chown" "$T/bin/su" "$T/route"
export PATH="$T/bin:$PATH" NF_TG_ROUTE_BIN="$T/route"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\nTG_OUTAGE_MIN=3\nTG_ROUTE_MODE=vpn\nTG_ROUTE_OUTPUT=steer:zm_vpn2\n' "$TOKEN" > "$T/conf"
rm -f "$T/tg.health" "$T/sent.log" "$T/tg.outage"
echo '{"ok":false,"description":"Bad Gateway"}' > "$T/reply"
sh "$NOTIFY" health >/dev/null
[ -s "$T/tg.outage" ] || fail "после сбоя должна появиться запись о простое"
sh "$NOTIFY" health >/dev/null   # кэш: второй сбой не пишется и ничего не отправляет
[ ! -s "$T/sent.log" ] || fail "во время простоя сообщение отправляться не должно"
age 20
echo '{"ok":true,"result":{"id":1,"username":"my_router_bot"}}' > "$T/reply"
# простой короче порога: тишина
sh "$NOTIFY" health >/dev/null
[ ! -s "$T/sent.log" ] || fail "короткий простой не должен давать сообщение: $(cat "$T/sent.log")"
[ ! -e "$T/tg.outage" ] || fail "запись о коротком простое должна исчезнуть"
ok "простой короче TG_OUTAGE_MIN сообщения не даёт"

echo '{"ok":false,"description":"Bad Gateway"}' > "$T/reply"
age 20; sh "$NOTIFY" health >/dev/null
s0=$(cut -d' ' -f1 "$T/tg.outage"); printf '%s' "$((s0 - 840))" > "$T/o.s"
sed "s/^$s0 /$(cat "$T/o.s") /" "$T/tg.outage" > "$T/o.n" && mv "$T/o.n" "$T/tg.outage"   # простой начался 14 минут назад
echo '{"ok":true,"result":{"id":1,"username":"my_router_bot"}}' > "$T/reply"
age 20; sh "$NOTIFY" health >/dev/null
grep -q 'Бот был недоступен 14 мин' "$T/sent.log" || fail "нет сообщения о простое: $(cat "$T/sent.log" 2>/dev/null)"
grep -q 'Причина: Bad Gateway' "$T/sent.log" || fail "в сообщении нет причины: $(cat "$T/sent.log")"
grep -q 'Выход: zm_vpn2' "$T/sent.log" || fail "в сообщении нет выхода: $(cat "$T/sent.log")"
[ ! -e "$T/tg.outage" ] || fail "после отправки запись должна быть удалена"
n=$(grep -c 'Бот был недоступен' "$T/sent.log"); age 20; sh "$NOTIFY" health >/dev/null
[ "$(grep -c 'Бот был недоступен' "$T/sent.log")" = "$n" ] || fail "сообщение не должно повторяться"
grep -q 'SECRETtoken' "$T/sent.log" && fail "токен в сообщении о простое"
ok "простой 14 мин: одно сообщение с причиной и выходом, без повторов"

# недоставленное сообщение не теряется; TG_ALERTS=0 его не отправляет
echo '{"ok":false,"description":"Timeout"}' > "$T/reply"
age 20; sh "$NOTIFY" health >/dev/null
s0=$(cut -d' ' -f1 "$T/tg.outage"); sed "s/^$s0 /$((s0 - 600)) /" "$T/tg.outage" > "$T/o.n" && mv "$T/o.n" "$T/tg.outage"
cat > "$T/curl2" <<'SH'
#!/bin/sh
cat > /dev/null
case "$*" in *sendMessage*|*text@*) echo '{"ok":false,"description":"flood"}' ;; *) echo '{"ok":true,"result":{"username":"b"}}' ;; esac
printf '\n@@NF_T=0.1'
SH
chmod +x "$T/curl2"; age 20
NF_CURL="$T/curl2" sh "$NOTIFY" health >/dev/null
[ -s "$T/tg.outage" ] || fail "недоставленное сообщение должно остаться в очереди"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\nTG_ALERTS=0\nTG_ROUTE_MODE=vpn\n' "$TOKEN" > "$T/conf"
echo '{"ok":true,"result":{"id":1,"username":"my_router_bot"}}' > "$T/reply"
age 20; sh "$NOTIFY" health >/dev/null
[ ! -e "$T/tg.outage" ] || fail "при TG_ALERTS=0 запись должна быть снята без отправки"
ok "недоставленное сообщение о простое повторяется; при TG_ALERTS=0 не отправляется"

# сборщик: фоновая проверка запускается по расписанию, не накладывается сама на себя и отключается TG_PROBE=0
COL=${COLLECTOR:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector}
mkdir -p "$T/col"; : > "$T/col/calls"
cat > "$T/notify-stub" <<'SH'
#!/bin/sh
if [ "$1" = health ]; then
	echo "$*" >> "$NF_COLCALLS"
	sleep 3
fi
SH
chmod +x "$T/notify-stub"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\n' "$TOKEN" > "$T/col.conf"
mkdir -p "$T/proc" "$T/sys"; cp /proc/stat "$T/proc/stat"; cp /proc/meminfo "$T/proc/meminfo"; cp /proc/uptime "$T/proc/uptime" 2>/dev/null; cp /proc/loadavg "$T/proc/loadavg" 2>/dev/null
run_col() { NF_COLCALLS="$2" NF_DIR="$T/col" NF_CONF="$1" NF_NOTIFY="$T/notify-stub" NF_PROC="$T/proc" NF_SYS="$T/sys" NF_STEP=1 NF_LOOPS=4 NF_TG_PROBE_IV=2 NF_BOTBIN=/nonexistent sh "$COL" >/dev/null 2>&1; }
run_col "$T/col.conf" "$T/col/calls.on"; sleep 4
c=$(grep -c '^health$' "$T/col/calls.on")
[ "$c" -ge 1 ] || fail "сборщик не запустил проверку (вызовов: $c)"
[ "$c" -le 2 ] || fail "проверки накладываются друг на друга (вызовов: $c, интервал 2 с, проверка длится 3 с)"
ok "сборщик: фоновая проверка health запускается и не накладывается ($c вызова)"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\nTG_PROBE=0\n' "$TOKEN" > "$T/col.conf"; run_col "$T/col.conf" "$T/col/calls.off"; sleep 1
[ ! -s "$T/col/calls.off" ] || fail "TG_PROBE=0 не отключил фоновую проверку"
printf 'TG=0\nTG_TOKEN=%s\nTG_CHAT=1\n' "$TOKEN" > "$T/col.conf"; run_col "$T/col.conf" "$T/col/calls.tg-off"; sleep 1
[ ! -s "$T/col/calls.tg-off" ] || fail "при выключенных уведомлениях проверка не нужна"
ok "сборщик: TG_PROBE=0 и TG=0 отключают фоновую проверку"
echo "ВСЁ В ПОРЯДКЕ" "$T/tg.health" || fail "неуспешная проба должна сохранить измеренные этапы: $(tail -n 1 "$T/tg.health")"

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
assert d["stat"]["n"]>=2 and d["stat"]["parts"][0]>=0, "stat"
assert d["outage"]==[0,0] or len(d["outage"])==2
assert len(d["api"])>=2 and all(len(x)==7 for x in d["api"]), "api"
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

# фоновые проверки: журнал за сутки, старые точки прорежены до 5 минут, сводка считается по всем
now=$(date +%s)
: > "$T/tg.health"
i=0; while [ $i -lt 40 ]; do printf '%s 1 %s 10 20 30 40\n' "$((now - 80000 + i * 60))" "$((100 + i))" >> "$T/tg.health"; i=$((i + 1)); done
printf '%s 0 -1 -1 -1 -1 -1\n%s 1 150 10 20 30 90\n' "$((now - 80000 + 3000))" "$((now - 60))" >> "$T/tg.health"
L=$(sh "$NOTIFY" health-log)
if command -v python3 >/dev/null 2>&1; then
	printf '%s' "$L" | python3 -c '
import json,sys
d=json.load(sys.stdin)
assert d["stat"]["n"]==42 and d["stat"]["fail"]==1, d["stat"]
assert d["stat"]["max"]==150, d["stat"]
assert d["stat"]["parts"]==[10,20,30,41], d["stat"]
a=d["api"]
assert len(a)<42, "старые точки должны быть прорежены: %d" % len(a)
assert any(x[1]==0 for x in a), "сбой не должен пропадать при прореживании"
assert a[-1][2]==150, "последняя проверка должна остаться"
' || fail "health-log: сутки проверок и сводка"
	ok "health-log: сутки проверок, прореживание старше 2 часов, сбои и точная сводка"
fi
printf '%s 1 321 11 22 33 44\n' "$((now - 172800))" >> "$T/tg.health"
rm -f "$T/tg.outage"
L1=$(sh "$NOTIFY" health-log 1h)
L7=$(sh "$NOTIFY" health-log 7d)
if command -v python3 >/dev/null 2>&1; then
	printf '%s\n' "$L1" "$L7" | python3 -c '
import json,sys
one,week=map(json.loads,sys.stdin)
assert one["range"]=="1h" and one["stat"]["n"]==1, one
assert week["range"]=="7d" and week["stat"]["n"]==43, week
assert week["probe"]["enabled"] is True and week["probe"]["interval"]==300, week["probe"]
' || fail "health-log: диапазоны 1 час/7 дней и статус фонового опроса"
	ok "health-log: периоды 1 час и 7 дней; статус фоновой проверки"
fi

# простой: сообщение уходит после восстановления, и только если он длился дольше TG_OUTAGE_MIN
age() { awk -v d="$1" '{ $1 -= d; print }' "$T/tg.health" > "$T/tg.health.n" && mv "$T/tg.health.n" "$T/tg.health"; }
# VPN-маршрут как на роутере: status, id, chown и su подменены (сам маршрут тест не трогает)
mkdir -p "$T/bin"
printf '#!/bin/sh\necho 104\n' > "$T/bin/id"
printf '#!/bin/sh\nexit 0\n' > "$T/bin/chown"
printf '#!/bin/sh\nwhile [ "$1" != -- ] && [ $# -gt 0 ]; do shift; done; shift; exec "$@"\n' > "$T/bin/su"
printf '#!/bin/sh\necho '"'"'{"ok":true,"active":true}'"'"'\n' > "$T/route"
chmod +x "$T/bin/id" "$T/bin/chown" "$T/bin/su" "$T/route"
export PATH="$T/bin:$PATH" NF_TG_ROUTE_BIN="$T/route"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\nTG_OUTAGE_MIN=3\nTG_ROUTE_MODE=vpn\nTG_ROUTE_OUTPUT=steer:zm_vpn2\n' "$TOKEN" > "$T/conf"
rm -f "$T/tg.health" "$T/sent.log" "$T/tg.outage"
echo '{"ok":false,"description":"Bad Gateway"}' > "$T/reply"
sh "$NOTIFY" health >/dev/null
[ -s "$T/tg.outage" ] || fail "после сбоя должна появиться запись о простое"
sh "$NOTIFY" health >/dev/null   # кэш: второй сбой не пишется и ничего не отправляет
[ ! -s "$T/sent.log" ] || fail "во время простоя сообщение отправляться не должно"
age 20
echo '{"ok":true,"result":{"id":1,"username":"my_router_bot"}}' > "$T/reply"
# простой короче порога: тишина
sh "$NOTIFY" health >/dev/null
[ ! -s "$T/sent.log" ] || fail "короткий простой не должен давать сообщение: $(cat "$T/sent.log")"
[ ! -e "$T/tg.outage" ] || fail "запись о коротком простое должна исчезнуть"
ok "простой короче TG_OUTAGE_MIN сообщения не даёт"

echo '{"ok":false,"description":"Bad Gateway"}' > "$T/reply"
age 20; sh "$NOTIFY" health >/dev/null
s0=$(cut -d' ' -f1 "$T/tg.outage"); printf '%s' "$((s0 - 840))" > "$T/o.s"
sed "s/^$s0 /$(cat "$T/o.s") /" "$T/tg.outage" > "$T/o.n" && mv "$T/o.n" "$T/tg.outage"   # простой начался 14 минут назад
echo '{"ok":true,"result":{"id":1,"username":"my_router_bot"}}' > "$T/reply"
age 20; sh "$NOTIFY" health >/dev/null
grep -q 'Бот был недоступен 14 мин' "$T/sent.log" || fail "нет сообщения о простое: $(cat "$T/sent.log" 2>/dev/null)"
grep -q 'Причина: Bad Gateway' "$T/sent.log" || fail "в сообщении нет причины: $(cat "$T/sent.log")"
grep -q 'Выход: zm_vpn2' "$T/sent.log" || fail "в сообщении нет выхода: $(cat "$T/sent.log")"
[ ! -e "$T/tg.outage" ] || fail "после отправки запись должна быть удалена"
n=$(grep -c 'Бот был недоступен' "$T/sent.log"); age 20; sh "$NOTIFY" health >/dev/null
[ "$(grep -c 'Бот был недоступен' "$T/sent.log")" = "$n" ] || fail "сообщение не должно повторяться"
grep -q 'SECRETtoken' "$T/sent.log" && fail "токен в сообщении о простое"
ok "простой 14 мин: одно сообщение с причиной и выходом, без повторов"

# недоставленное сообщение не теряется; TG_ALERTS=0 его не отправляет
echo '{"ok":false,"description":"Timeout"}' > "$T/reply"
age 20; sh "$NOTIFY" health >/dev/null
s0=$(cut -d' ' -f1 "$T/tg.outage"); sed "s/^$s0 /$((s0 - 600)) /" "$T/tg.outage" > "$T/o.n" && mv "$T/o.n" "$T/tg.outage"
cat > "$T/curl2" <<'SH'
#!/bin/sh
cat > /dev/null
case "$*" in *sendMessage*|*text@*) echo '{"ok":false,"description":"flood"}' ;; *) echo '{"ok":true,"result":{"username":"b"}}' ;; esac
printf '\n@@NF_T=0.1'
SH
chmod +x "$T/curl2"; age 20
NF_CURL="$T/curl2" sh "$NOTIFY" health >/dev/null
[ -s "$T/tg.outage" ] || fail "недоставленное сообщение должно остаться в очереди"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\nTG_ALERTS=0\nTG_ROUTE_MODE=vpn\n' "$TOKEN" > "$T/conf"
echo '{"ok":true,"result":{"id":1,"username":"my_router_bot"}}' > "$T/reply"
age 20; sh "$NOTIFY" health >/dev/null
[ ! -e "$T/tg.outage" ] || fail "при TG_ALERTS=0 запись должна быть снята без отправки"
ok "недоставленное сообщение о простое повторяется; при TG_ALERTS=0 не отправляется"

# сборщик: фоновая проверка запускается по расписанию, не накладывается сама на себя и отключается TG_PROBE=0
COL=${COLLECTOR:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector}
mkdir -p "$T/col"; : > "$T/col/calls"
cat > "$T/notify-stub" <<'SH'
#!/bin/sh
if [ "$1" = health ]; then
	echo "$*" >> "$NF_COLCALLS"
	sleep 3
fi
SH
chmod +x "$T/notify-stub"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\n' "$TOKEN" > "$T/col.conf"
mkdir -p "$T/proc" "$T/sys"; cp /proc/stat "$T/proc/stat"; cp /proc/meminfo "$T/proc/meminfo"; cp /proc/uptime "$T/proc/uptime" 2>/dev/null; cp /proc/loadavg "$T/proc/loadavg" 2>/dev/null
run_col() { NF_COLCALLS="$2" NF_DIR="$T/col" NF_CONF="$1" NF_NOTIFY="$T/notify-stub" NF_PROC="$T/proc" NF_SYS="$T/sys" NF_STEP=1 NF_LOOPS=4 NF_TG_PROBE_IV=2 NF_BOTBIN=/nonexistent sh "$COL" >/dev/null 2>&1; }
run_col "$T/col.conf" "$T/col/calls.on"; sleep 4
c=$(grep -c '^health$' "$T/col/calls.on")
[ "$c" -ge 1 ] || fail "сборщик не запустил проверку (вызовов: $c)"
[ "$c" -le 2 ] || fail "проверки накладываются друг на друга (вызовов: $c, интервал 2 с, проверка длится 3 с)"
ok "сборщик: фоновая проверка health запускается и не накладывается ($c вызова)"
printf 'TG=1\nTG_TOKEN=%s\nTG_CHAT=1\nTG_PROBE=0\n' "$TOKEN" > "$T/col.conf"; run_col "$T/col.conf" "$T/col/calls.off"; sleep 1
[ ! -s "$T/col/calls.off" ] || fail "TG_PROBE=0 не отключил фоновую проверку"
printf 'TG=0\nTG_TOKEN=%s\nTG_CHAT=1\n' "$TOKEN" > "$T/col.conf"; run_col "$T/col.conf" "$T/col/calls.tg-off"; sleep 1
[ ! -s "$T/col/calls.tg-off" ] || fail "при выключенных уведомлениях проверка не нужна"
ok "сборщик: TG_PROBE=0 и TG=0 отключают фоновую проверку"
echo "ВСЁ В ПОРЯДКЕ"