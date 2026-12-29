#!/bin/sh
# Регрессия: строки журнала обрывов генерируются сборщиком на русском и должны
# переводиться в UI. Ловит два класса ошибок:
#  1. рендер журнала вставляет r[3] без trEv() — строка остаётся на русском;
#  2. строка, которую пишет nightfall-collector, не покрыта shim'ом trEv.
cd "$(dirname "$0")/.." || exit 1
fail=0
err() { echo "ОШИБКА: $*"; fail=1; }

LOGS=luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-logs.js
MON=luci-app-nightfall-monitor/htdocs/luci-static/resources/view/nightfall/monitor.js
COL=luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector

# 1. Все ветки вывода r[3] в журнале обрывов должны быть обёрнуты в trEv().
if grep -n "Обрыв связи" "$LOGS" | grep -v "trEv(r\[3\])" | grep -q "r\[3\]"; then
	err "журнал обрывов выводит r[3] без trEv(): $(grep -n 'Обрыв связи' "$LOGS" | grep -v 'trEv(r\[3\])' | head -1)"
fi

# 2. Каждая строка причины обрыва из сборщика должна быть в shim'е trEv.
grep -oP 'cz="\K[^"]+' "$COL" | sort -u | while IFS= read -r s; do
	grep -qF "'$s'" "$MON" || err "строка сборщика не покрыта trEv: $s"
done

# 3. msgid этих строк не должны быть пустыми в zh_Hans.
PO=luci-app-nightfall-monitor/po/zh_Hans/nightfall-monitor.po
grep -oP 'cz="\K[^"]+' "$COL" | sort -u | while IFS= read -r s; do
	grep -A1 -F "msgid \"$s\"" "$PO" | grep -q 'msgstr "[^"]' || err "нет перевода zh_Hans: $s"
done

[ "$fail" = 0 ] && echo "OK: журнал обрывов переводится, shim и zh_Hans покрывают строки сборщика"
exit $fail
