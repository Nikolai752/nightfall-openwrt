#!/bin/sh
# Установка Nightfall. Оставлен для совместимости: всё делает install-update.sh (установка и обновление
# теперь один скрипт, версия определяется автоматически). Те же параметры: --activate, --force, --file, --help.
#   Из интернета:  wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
#   Вручную:       положите nightfall-root.tar.gz рядом со скриптами и выполните  sh install.sh [--activate]
DIR=$(cd "$(dirname "$0")" && pwd)
if [ -f "$DIR/install-update.sh" ]; then
	exec sh "$DIR/install-update.sh" "$@"
fi
S=/tmp/nightfall-install-update.$$.sh
trap 'rm -f "$S"' EXIT
URL=${NF_INSTALL_URL:-https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh}
# при сбое прямого соединения перебираем зеркала GitHub (NF_MIRRORS — свой список)
MIRRORS=${NF_MIRRORS:-"https://ghfast.top/ https://gh-proxy.com/ https://mirror.ghproxy.com/"}
# таймаут попытки: «зависший» канал (wget/curl молчат в сетевой чёрной дыре)
# не должен навсегда блокировать переход к зеркалам
TMO=${NF_DL_TIMEOUT:-20}

# Скачивание строго с проверкой результата: перед попыткой удаляем целевой файл,
# после ошибки не оставляем обрезков — исполняем только целиком и успешно
# скачанный install-update.sh.
dl() {
	rm -f "$S"
	wget -q -T "$TMO" -O "$S" "$1" 2>/dev/null || \
	curl -fsSL --connect-timeout "$TMO" --max-time $((TMO * 3)) -o "$S" "$1" 2>/dev/null || {
		rm -f "$S"; return 1
	}
	# минимальная проверка содержимого: shell-скрипт nightfall, а не ошибка зеркала в HTML
	[ -s "$S" ] && head -1 "$S" | grep -q '^#!' && grep -q nightfall "$S" && return 0
	rm -f "$S"
	return 1
}

dl "$URL" || {
	for m in $MIRRORS; do
		dl "$m$URL" && break
	done
}
[ -s "$S" ] || { echo "Не удалось скачать install-update.sh. Скачайте его рядом с этим файлом."; exit 1; }
sh "$S" "$@"
