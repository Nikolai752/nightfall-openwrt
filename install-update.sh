#!/bin/sh
# Установка и обновление Nightfall на роутере (OpenWrt, busybox sh).
#
#   wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
#   (или curl -fsSL ... | sh)
#
# Параметры (после «| sh -s --»):
#   --check            только показать установленную и последнюю версию
#   --force            переустановить, даже если версия уже последняя
#   --list             показать последние версии (потом: --version vX.Y.Z)
#   --version vX.Y.Z   поставить конкретную версию (в том числе более старую)
#   --activate         сразу выбрать Nightfall темой по умолчанию
#   --file ПУТЬ        поставить из локального архива nightfall-root.tar.gz (без интернета)
#   -h, --help         эта справка
#
# Вручную без интернета: положите nightfall-root.tar.gz и этот скрипт в одну папку на роутере и запустите
#   sh install-update.sh
#
# Что делает: узнаёт последнюю версию -> скачивает именно её архив -> сверяет sha256 и подпись (usign) ->
# проверяет, что версия внутри архива совпадает с ожидаемой -> сохраняет копию заменяемых файлов ->
# распаковывает (при ошибке возвращает прежние файлы) -> сверяет версию после установки.
# Старые архивы, оставшиеся в /tmp от прошлых установок, НЕ используются.
#
# Для тестов: NF_ROOT (корень вместо /), NF_TMP, NF_API, NF_RAW, NF_DL.

REPO="Nikolai752/nightfall-openwrt"
ROOT=${NF_ROOT:-}
TMP=${NF_TMP:-/tmp}
API=${NF_API:-https://api.github.com/repos/$REPO/releases/latest}
APILIST=${NF_APILIST:-https://api.github.com/repos/$REPO/releases?per_page=15}
RAW=${NF_RAW:-https://raw.githubusercontent.com/$REPO/main}
DL=${NF_DL:-https://github.com/$REPO/releases}
VERF="$ROOT/www/luci-static/nightfall/version.json"
PUB="$ROOT/etc/nightfall-release.pub"
WORK="$TMP/nightfall-install.$$"

say() { echo "$*"; }
die() { echo "ОШИБКА: $*" >&2; exit 1; }
usage() {
	cat <<'EOT'
Установка и обновление Nightfall: wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
Параметры (после «| sh -s --»):
  --check            показать установленную и последнюю версию
  --force            переустановить, даже если версия уже последняя
  --list             показать последние версии (потом: --version vX.Y.Z)
  --version vX.Y.Z   поставить конкретную версию (в том числе старую)
  --activate         сразу выбрать Nightfall темой по умолчанию
  --file ПУТЬ        поставить из локального архива nightfall-root.tar.gz
  -h, --help         эта справка
EOT
}

FORCE=0; ACTIVATE=0; CHECK=0; LIST=0; WANT=; FILE=
while [ $# -gt 0 ]; do
	case "$1" in
	--force|-f) FORCE=1 ;;
	--activate) ACTIVATE=1 ;;
	--check) CHECK=1 ;;
	--list) LIST=1 ;;
	--version) shift; WANT=$1; [ -n "$WANT" ] || die "после --version нужен номер, например v1.16.2" ;;
	--file) shift; FILE=$1; [ -f "$FILE" ] || die "файл не найден: $FILE" ;;
	-h|--help) usage; exit 0 ;;
	*) die "неизвестный параметр: $1 (справка: --help)" ;;
	esac
	shift
done

rm -rf "$WORK"; mkdir -p "$WORK" || die "не удалось создать рабочую папку $WORK"
trap 'rm -rf "$WORK"' EXIT

ensure_base64() {
 command -v base64 >/dev/null 2>&1 && return 0
 if command -v busybox >/dev/null 2>&1 && busybox base64 </dev/null >/dev/null 2>&1; then return 0; fi
 say "Не найдена утилита base64. Устанавливаю coreutils-base64…"
 if command -v apk >/dev/null 2>&1; then
  apk update >/dev/null 2>&1 && apk add coreutils-base64 >/dev/null 2>&1 || die "не удалось установить coreutils-base64 через apk. Выполните: apk update && apk add coreutils-base64"
 elif command -v opkg >/dev/null 2>&1; then
  opkg update >/dev/null 2>&1 && opkg install coreutils-base64 >/dev/null 2>&1 || die "не удалось установить coreutils-base64 через opkg. Выполните: opkg update && opkg install coreutils-base64"
 else
  die "не найдена base64 и не обнаружен apk/opkg. Установите coreutils-base64 вручную"
 fi
 command -v base64 >/dev/null 2>&1 || { command -v busybox >/dev/null 2>&1 && busybox base64 </dev/null >/dev/null 2>&1; } || die "coreutils-base64 установлен, но команда base64 недоступна"
}
fetch_direct() { # url out
	if command -v curl >/dev/null 2>&1; then
		curl -fsSL --connect-timeout 15 --max-time 300 --speed-limit 2048 --speed-time 20 -o "$2" "$1"
	elif command -v uclient-fetch >/dev/null 2>&1; then
		uclient-fetch -q -O "$2" "$1"
	elif command -v wget >/dev/null 2>&1; then
		wget -q -O "$2" "$1"
	else
		return 127
	fi
}

# Зеркала GitHub для регионов с затруднённым доступом; перебор при сбое прямого
# соединения. Подмена зеркалом исключена проверкой sha256 и подписи usign. Свой список: NF_MIRRORS.
MIRRORS=${NF_MIRRORS:-"https://ghfast.top/ https://gh-proxy.com/ https://mirror.ghproxy.com/"}
MIRCACHE="${TMPDIR:-/tmp}/nightfall-update.mirror"

# fetch url out — адреса GitHub: прямое соединение и первое зеркало соревнуются
# параллельно, кто первый. Затянувшееся (заблокированное) соединение не подвесит
# обновление: проигравший сам завершится по --speed-limit. Победившее зеркало кешируется.
fetch() { # url out
	fetch_url=$1; fetch_out=$2
	case "$fetch_url" in
	https://github.com/*|https://raw.githubusercontent.com/*|https://api.github.com/*) ;;
	*) fetch_direct "$fetch_url" "$fetch_out"; return ;;
	esac
	fetch_cached=""
	[ -f "$MIRCACHE" ] && fetch_cached=$(cat "$MIRCACHE" 2>/dev/null)
	case " $MIRRORS " in *" $fetch_cached "*) ;; *) fetch_cached="" ;; esac
	if [ -n "$fetch_cached" ]; then
		fetch_direct "$fetch_cached$fetch_url" "$fetch_out" 2>/dev/null && return 0
	fi
	fetch_m1=${MIRRORS%% *}
	fetch_fd="$fetch_out.direct"; fetch_fm="$fetch_out.mirror"
	rm -f "$fetch_fd" "$fetch_fm" "$fetch_fd.rc" "$fetch_fm.rc"
	( fetch_direct "$fetch_url" "$fetch_fd" 2>/dev/null; echo $? > "$fetch_fd.rc" ) & fetch_p1=$!
	( fetch_direct "$fetch_m1$fetch_url" "$fetch_fm" 2>/dev/null; echo $? > "$fetch_fm.rc" ) & fetch_p2=$!
	while :; do
		if [ -f "$fetch_fd.rc" ] && [ "$(cat "$fetch_fd.rc" 2>/dev/null)" = 0 ]; then
			mv "$fetch_fd" "$fetch_out"; : > "$MIRCACHE" 2>/dev/null
			rm -f "$fetch_fm" "$fetch_fd.rc" "$fetch_fm.rc"
			return 0
		fi
		if [ -f "$fetch_fm.rc" ] && [ "$(cat "$fetch_fm.rc" 2>/dev/null)" = 0 ]; then
			mv "$fetch_fm" "$fetch_out"; echo "$fetch_m1" > "$MIRCACHE" 2>/dev/null
			rm -f "$fetch_fd" "$fetch_fd.rc" "$fetch_fm.rc"
			return 0
		fi
		[ -f "$fetch_fd.rc" ] && [ -f "$fetch_fm.rc" ] && break
		sleep 1
	done
	rm -f "$fetch_fd" "$fetch_fm" "$fetch_fd.rc" "$fetch_fm.rc"
	# гонка не удалась: перебираем оставшиеся зеркала последовательно
	for fetch_m in $MIRRORS; do
		[ "$fetch_m" = "$fetch_m1" ] && continue
		[ "$fetch_m" = "$fetch_cached" ] && continue
		if fetch_direct "$fetch_m$fetch_url" "$fetch_out" 2>/dev/null; then
			echo "$fetch_m" > "$MIRCACHE" 2>/dev/null
			return 0
		fi
	done
	return 1
}

json_ver() { sed -n 's/.*"version"[^"]*"\([^"]*\)".*/\1/p' | head -n1; }
installed() { json_ver < "$VERF" 2>/dev/null; }

# версия из архива: файл version.json лежит внутри, путь с «./» или без
archive_ver() {
	{ tar -xzOf "$1" ./www/luci-static/nightfall/version.json 2>/dev/null || tar -xzOf "$1" www/luci-static/nightfall/version.json 2>/dev/null; } | json_ver
}

latest_tag() {
	t=
	if fetch "$API" "$WORK/api.json" 2>/dev/null; then
		t=$(sed -n 's/.*"tag_name"[^"]*"\([^"]*\)".*/\1/p' "$WORK/api.json" | head -n1)
	fi
	if [ -z "$t" ] && fetch "$RAW/latest.json" "$WORK/latest.json" 2>/dev/null; then
		t=$(json_ver < "$WORK/latest.json")
	fi
	[ -n "$t" ] && echo "v${t#v}"
}

if [ "$LIST" = 1 ]; then
	fetch "$APILIST" "$WORK/list.json" 2>/dev/null || die "не удалось получить список версий (нет связи с GitHub)"
	v=$(grep -o '"tag_name"[^,}]*' "$WORK/list.json" | sed 's/.*:[ ]*"\([^"]*\)".*/\1/')
	[ -n "$v" ] || die "список версий пуст"
	say "Последние версии (установленная: $(installed 2>/dev/null)):"
	echo "$v" | sed 's/^/  /'
	say "Поставить нужную: wget -qO- https://raw.githubusercontent.com/$REPO/main/install-update.sh | sh -s -- --version <номер>"
	exit 0
fi
OLD=$(installed)
say "Установленная версия: ${OLD:-не установлена}"

# --- откуда берём архив ---
ARCH=; TAG=; SRC=remote
if [ -z "$FILE" ]; then
	# архив рядом со скриптом (ручная установка); при запуске «| sh» $0 не файл, и /tmp не просматривается
	case "$0" in */*) [ -f "$0" ] && d=$(dirname "$0") && for n in nightfall-root.tar.gz nightfall-root_tar.gz; do
		[ -f "$d/$n" ] && { FILE="$d/$n"; break; }
	done ;; esac
fi
if [ -n "$FILE" ]; then
	SRC=local; ARCH=$FILE
	say "Локальный архив: $FILE"
else
	if [ -n "$WANT" ]; then
		TAG="v${WANT#v}"
	else
		TAG=$(latest_tag)
		[ -n "$TAG" ] || say "Не удалось узнать последнюю версию через GitHub, беру архив из «latest»; версию проверю по содержимому."
	fi
	[ -n "$TAG" ] && say "Последняя версия: ${TAG#v}"
	if [ "$CHECK" = 1 ]; then
		[ -n "$TAG" ] || die "не удалось узнать последнюю версию"
		[ "$OLD" = "${TAG#v}" ] && say "Обновление не требуется." || say "Доступно обновление: ${OLD:-—} -> ${TAG#v}"
		exit 0
	fi
	if [ -n "$TAG" ] && [ "$OLD" = "${TAG#v}" ] && [ "$FORCE" = 0 ]; then
		say "Уже установлена эта версия (${OLD}). Для переустановки добавьте --force."
		exit 0
	fi
	if [ -n "$TAG" ]; then BASE="$DL/download/$TAG"; else BASE="$DL/latest/download"; fi
	command -v curl >/dev/null 2>&1 || command -v uclient-fetch >/dev/null 2>&1 || command -v wget >/dev/null 2>&1 \
		|| die "нет curl или wget. Установите: apk add curl ca-bundle"
	say "Скачиваю ${TAG:-последний релиз}…"
	ARCH="$WORK/nightfall-root.tar.gz"
	fetch "$BASE/nightfall-root.tar.gz" "$ARCH" \
		|| die "не удалось скачать архив (${TAG:-latest}). Проверьте интернет и HTTPS (apk add curl ca-bundle) или положите архив рядом со скриптом."
	fetch "$BASE/nightfall-root.tar.gz.sha256" "$WORK/new.sha256" || die "у релиза нет файла контрольной суммы, установка остановлена"
	WANTSUM=$(sed -n '1s/[[:space:]].*//p' "$WORK/new.sha256" | tr 'A-F' 'a-f')
	GOTSUM=$(sha256sum "$ARCH" | sed 's/[[:space:]].*//')
	[ -n "$WANTSUM" ] && [ "$WANTSUM" = "$GOTSUM" ] || die "контрольная сумма не совпала, архив не установлен"
	say "Контрольная сумма совпала."
	if [ -f "$PUB" ]; then
		if command -v usign >/dev/null 2>&1; then
			fetch "$BASE/nightfall-root.tar.gz.sig" "$WORK/new.sig" || die "у релиза нет подписи, установка остановлена"
			usign -V -m "$ARCH" -p "$PUB" -x "$WORK/new.sig" >/dev/null 2>&1 || die "подпись релиза не подходит, архив не установлен"
			say "Подпись проверена."
		else
			die "в системе установлен ключ проверки релизов, но usign не найден. Установка остановлена; восстановите пакет usign."
		fi
	fi
fi

# --- проверка архива ---
tar -tzf "$ARCH" > "$WORK/all.list" 2>/dev/null || die "архив повреждён"
grep -q 'luci-static/nightfall/' "$WORK/all.list" || die "в архиве нет файлов темы Nightfall"
# Проверяем каждый компонент пути, включая завершающий компонент "..".
awk '
{
  p=$0
  if (substr(p,1,1) == "/") bad=1
  if (substr(p,1,2) == "./") p=substr(p,3)
  n=split(p, part, "/")
  for (i=1; i<=n; i++) if (part[i] == "..") bad=1
}
END { exit bad }
' "$WORK/all.list" || die "в архиве недопустимые пути"
# Проверяем типы записей: разрешены только 7 штатных symlink Nightfall.
tar -tvzf "$ARCH" > "$WORK/verbose.list" 2>/dev/null || die "не удалось проверить типы записей архива"
# Разрешаем только штатные symlink Nightfall; любые другие ссылки и спецфайлы запрещены.
validate_archive_types() {
  awk '
  function allowed(p, t) {
    return (p == "./usr/share/ucode/luci/template/themes/nightfall-dark" && t == "nightfall") ||
           (p == "./usr/share/ucode/luci/template/themes/nightfall-light" && t == "nightfall") ||
           (p == "./www/luci-static/nightfall-dark" && t == "nightfall") ||
           (p == "./www/luci-static/nightfall-light" && t == "nightfall") ||
           (p == "./www/luci-static/nightfall/bg.json" && t == "/etc/nightfall-bg.json") ||
           (p == "./www/luci-static/nightfall/prefs.json" && t == "/etc/nightfall-prefs.json") ||
           (p == "./www/luci-static/nightfall/logo.json" && t == "/etc/nightfall-logo.json")
  }
  {
    type=substr($0,1,1)
    if (type == "-" || type == "d") next
    if (type != "l") { bad=1; next }
    n=split($0, pair, " -> ")
    if (n != 2) { bad=1; next }
    path=pair[1]; sub(/^.* /, "", path)
    target=pair[2]
    if (!allowed(path,target) || seen[path]++) bad=1
  }
  END { exit bad }
  ' "$1"
}
validate_archive_types "$WORK/verbose.list" || die "в архиве обнаружены недопустимые ссылки или специальные файлы"
NEW=$(archive_ver "$ARCH")
[ -n "$NEW" ] || die "в архиве нет файла версии (слишком старый или повреждённый архив)"
if [ -n "$TAG" ] && [ "$NEW" != "${TAG#v}" ]; then
	die "в релизе $TAG лежит архив версии $NEW. Сообщите об этом в Issues, установка остановлена."
fi
say "Версия в архиве: $NEW"
# Validate packaged executables before touching the installed system.
validate_archive_scripts() {
	while IFS= read -r entry; do
		f=$(printf '%s' "$entry" | sed 's|^\./||')
		case "$f" in
			usr/libexec/nightfall-*|etc/init.d/nightfall-collector)
				check="$WORK/check-script"
				if ! tar -xOzf "$ARCH" "./$f" > "$check" 2>/dev/null; then
					tar -xOzf "$ARCH" "$f" > "$check" 2>/dev/null || return 1
				fi
				[ -s "$check" ] || { say "В архиве пустой обязательный скрипт: $f"; return 1; }
				sh -n "$check" >/dev/null 2>&1 || { say "В архиве повреждён shell-скрипт: $f"; return 1; }
				;;
		esac
	done < "$WORK/all.list"
	return 0
}

grep -q '^\./usr/libexec/nightfall-collector$\|^usr/libexec/nightfall-collector$' "$WORK/all.list" || die "в архиве отсутствует обязательный nightfall-collector"
validate_archive_scripts || die "проверка скриптов архива не пройдена; система не изменена"

# Validate the package-owned manifest. Only explicitly tracked Nightfall paths may
# be pruned; user configuration and persistent data are deliberately outside its scope.
MANIFEST=usr/share/nightfall/installed-files.list
NEW_MANIFEST="$WORK/new-manifest"
OLD_MANIFEST="$ROOT/$MANIFEST"
STALE="$WORK/stale.list"
: > "$STALE"
MANIFEST_MODE=0

owned_path() {
	awk '
	function owned(p) {
		return p ~ /^usr\/libexec\/nightfall-[A-Za-z0-9._-]+$/ ||
		       p ~ /^usr\/sbin\/nightfall-dns-observer$/ ||
		       p ~ /^etc\/init.d\/nightfall-collector$/ ||
		       p ~ /^etc\/nightfall-release\.pub$/ ||
		       p ~ /^etc\/uci-defaults\/(30_luci-theme-nightfall|40_nightfall-collector|41_luci-i18n-nightfall-zh-cn)$/ ||
		       p ~ /^lib\/upgrade\/keep\.d\/nightfall-monitor$/ ||
		       p ~ /^usr\/lib\/lua\/luci\/i18n\/nightfall(-monitor)?\.zh-cn\.lmo$/ ||
		       p ~ /^usr\/share\/nightfall\/[A-Za-z0-9._\/-]+$/ ||
		       p ~ /^usr\/share\/luci\/menu\.d\/luci-(theme-nightfall|app-nightfall-monitor)\.json$/ ||
		       p ~ /^usr\/share\/rpcd\/acl\.d\/luci-app-nightfall-monitor\.json$/ ||
		       p ~ /^usr\/share\/ucode\/luci\/template\/themes\/nightfall\/[A-Za-z0-9._\/-]+$/ ||
		       p ~ /^usr\/share\/ucode\/luci\/template\/themes\/nightfall-(dark|light)$/ ||
		       p ~ /^www\/luci-static\/nightfall\/[A-Za-z0-9._\/-]+$/ ||
		       p ~ /^www\/luci-static\/nightfall-(dark|light)$/ ||
		       p ~ /^www\/luci-static\/resources\/menu-nightfall\.js$/ ||
		       p ~ /^www\/luci-static\/resources\/nightfall-[A-Za-z0-9._-]+\.js$/ ||
		       p ~ /^www\/luci-static\/resources\/view\/nightfall\/[A-Za-z0-9._-]+\.js$/
	}
	{
		p=$0
		if (p == "" || p ~ /[[:space:]]/ || substr(p,1,1) == "/" ||
		    p ~ /(^|\/)\.\.?($|\/)/ || p == "usr/share/nightfall/installed-files.list" ||
		    !owned(p) || seen[p]++) bad=1
	}
	END { exit bad }
	' "$1"
}

# New releases contain the manifest; legacy archives remain installable but cannot
# safely prune anything. Their old manifest is retired to avoid stale tracking data.
if grep -Fqx "./$MANIFEST" "$WORK/all.list" || grep -Fqx "$MANIFEST" "$WORK/all.list"; then
	if ! tar -xOzf "$ARCH" "./$MANIFEST" > "$NEW_MANIFEST" 2>/dev/null; then
		tar -xOzf "$ARCH" "$MANIFEST" > "$NEW_MANIFEST" 2>/dev/null || die "не удалось прочитать манифест файлов архива"
	fi
	[ -s "$NEW_MANIFEST" ] || die "манифест файлов архива пуст"
	owned_path "$NEW_MANIFEST" || die "манифест содержит недопустимые или повторяющиеся пути"
	awk '
	{
		p=$0
		sub(/^\.\//, "", p)
		if (p != "" && substr(p,length(p),1) != "/" && p != "usr/share/nightfall/installed-files.list") print p
	}
	' "$WORK/all.list" | LC_ALL=C sort > "$WORK/archive-files.list"
	LC_ALL=C sort "$NEW_MANIFEST" > "$WORK/manifest-sorted.list"
	cmp -s "$WORK/archive-files.list" "$WORK/manifest-sorted.list" || die "манифест не совпадает с составом архива"
	MANIFEST_MODE=1
fi

if [ -f "$OLD_MANIFEST" ] && [ ! -L "$OLD_MANIFEST" ]; then
	owned_path "$OLD_MANIFEST" || die "старый манифест повреждён или содержит посторонние пути; очистка отменена, система не изменена"
	if [ "$MANIFEST_MODE" = 1 ]; then
		while IFS= read -r oldpath; do
			grep -Fqx "$oldpath" "$NEW_MANIFEST" || {
				if [ -f "$ROOT/$oldpath" ] || [ -L "$ROOT/$oldpath" ]; then
					echo "$oldpath" >> "$STALE"
				fi
			}
		done < "$OLD_MANIFEST"
	else
		echo "$MANIFEST" >> "$STALE"
	fi
elif [ -L "$OLD_MANIFEST" ]; then
	die "старый манифест является ссылкой; очистка отменена, система не изменена"
fi


if [ "$SRC" = local ] && [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	say "Эта версия уже установлена ($NEW). Для переустановки добавьте --force."
	exit 0
fi

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	for p in /proc/[0-9]*; do
		pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
		cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
		case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot"*|"sh /usr/libexec/nightfall-bot"*) kill "$pid" 2>/dev/null ;; esac
	done
	sleep 1
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
while IFS= read -r f; do
	[ -f "$ROOT/$f" ] || [ -L "$ROOT/$f" ] || continue
	echo "$f" >> "$WORK/exist.list"
done < "$STALE"
LC_ALL=C sort -u "$WORK/exist.list" -o "$WORK/exist.list"
HAVEBAK=0
if [ -s "$WORK/exist.list" ]; then
	if tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		HAVEBAK=1
	else
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}"; then
	say "Ошибка распаковки, возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:?}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: обновление не установлено, но автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	fi
	die "не удалось распаковать архив (нет места в /overlay? проверьте: df -h)"
fi

# Remove only paths recorded by the previous Nightfall manifest. They are already
# included in the rollback archive; rm -f never follows a symlink target.
while IFS= read -r f; do
	[ -f "$ROOT/$f" ] || [ -L "$ROOT/$f" ] || continue
	if ! rm -f "$ROOT/$f"; then
		say "Не удалось удалить устаревший файл $f; возвращаю прежнюю установку…"
		while IFS= read -r added; do rm -rf "${ROOT:-}/$added"; done < "$WORK/added.list"
		if [ "$HAVEBAK" = 1 ]; then
			tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null || die "КРИТИЧЕСКАЯ ОШИБКА: не удалось восстановить резервную копию после ошибки очистки"
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "очистка отменена; прежняя установка восстановлена"
	fi
done < "$STALE"

# Проверяем результат до регистрации и перезапуска служб. Несовпадение версии — такой же сбой установки.
NOW=$(installed)
if [ "$NOW" = "$NEW" ]; then
	[ -s "$ROOT/usr/libexec/nightfall-collector" ] || NOW=""
	for f in "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector; do
		[ -f "$f" ] || continue
		[ -s "$f" ] && sh -n "$f" >/dev/null 2>&1 || { NOW=""; break; }
	done
fi
if [ "$NOW" != "$NEW" ]; then
	say "После распаковки обнаружена версия ${NOW:-не определена}, ожидалась $NEW. Возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:-}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: версия не совпала, автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
	fi
	[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	die "проверка версии после распаковки не пройдена; прежняя версия восстановлена"
fi

# --- права и регистрация ---
chmod 755 "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector 2>/dev/null
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
 "$WORK/all.list" || die "в архиве отсутствует обязательный nightfall-collector"
validate_archive_scripts || die "проверка скриптов архива не пройдена; система не изменена"
if [ "$SRC" = local ] && [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	say "Эта версия уже установлена ($NEW). Для переустановки добавьте --force."
	exit 0
fi

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	for p in /proc/[0-9]*; do
		pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
		cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
		case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot"*|"sh /usr/libexec/nightfall-bot"*) kill "$pid" 2>/dev/null ;; esac
	done
	sleep 1
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
HAVEBAK=0
if [ -s "$WORK/exist.list" ]; then
	if tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		HAVEBAK=1
	else
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}"; then
	say "Ошибка распаковки, возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:?}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: обновление не установлено, но автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	fi
	die "не удалось распаковать архив (нет места в /overlay? проверьте: df -h)"
fi

# Проверяем результат до регистрации и перезапуска служб. Несовпадение версии — такой же сбой установки.
NOW=$(installed)
if [ "$NOW" = "$NEW" ]; then
	for f in "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector; do
		[ -f "$f" ] || continue
		[ -s "$f" ] && sh -n "$f" >/dev/null 2>&1 || { NOW=""; break; }
	done
fi
if [ "$NOW" != "$NEW" ]; then
	say "После распаковки обнаружена версия ${NOW:-не определена}, ожидалась $NEW. Возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:-}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: версия не совпала, автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
	fi
	[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	die "проверка версии после распаковки не пройдена; прежняя версия восстановлена"
fi

# --- права и регистрация ---
chmod 755 "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector 2>/dev/null
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
 "$WORK/all.list" || die "в архиве отсутствует обязательный nightfall-collector"
validate_archive_scripts || die "проверка скриптов архива не пройдена; система не изменена"

if [ "$SRC" = local ] && [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	say "Эта версия уже установлена ($NEW). Для переустановки добавьте --force."
	exit 0
fi

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	for p in /proc/[0-9]*; do
		pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
		cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
		case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot"*|"sh /usr/libexec/nightfall-bot"*) kill "$pid" 2>/dev/null ;; esac
	done
	sleep 1
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
HAVEBAK=0
if [ -s "$WORK/exist.list" ]; then
	if tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		HAVEBAK=1
	else
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}"; then
	say "Ошибка распаковки, возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:?}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: обновление не установлено, но автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	fi
	die "не удалось распаковать архив (нет места в /overlay? проверьте: df -h)"
fi

# Проверяем результат до регистрации и перезапуска служб. Несовпадение версии — такой же сбой установки.
NOW=$(installed)
if [ "$NOW" = "$NEW" ]; then
	[ -s "$ROOT/usr/libexec/nightfall-collector" ] || NOW=""
	for f in "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector; do
		[ -f "$f" ] || continue
		[ -s "$f" ] && sh -n "$f" >/dev/null 2>&1 || { NOW=""; break; }
	done
fi
if [ "$NOW" != "$NEW" ]; then
	say "После распаковки обнаружена версия ${NOW:-не определена}, ожидалась $NEW. Возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:-}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: версия не совпала, автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
	fi
	[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	die "проверка версии после распаковки не пройдена; прежняя версия восстановлена"
fi

# --- права и регистрация ---
chmod 755 "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector 2>/dev/null
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
 "$WORK/all.list" || die "в архиве отсутствует обязательный nightfall-collector"
validate_archive_scripts || die "проверка скриптов архива не пройдена; система не изменена"
if [ "$SRC" = local ] && [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	say "Эта версия уже установлена ($NEW). Для переустановки добавьте --force."
	exit 0
fi

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	for p in /proc/[0-9]*; do
		pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
		cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
		case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot"*|"sh /usr/libexec/nightfall-bot"*) kill "$pid" 2>/dev/null ;; esac
	done
	sleep 1
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
HAVEBAK=0
if [ -s "$WORK/exist.list" ]; then
	if tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		HAVEBAK=1
	else
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}"; then
	say "Ошибка распаковки, возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:?}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: обновление не установлено, но автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	fi
	die "не удалось распаковать архив (нет места в /overlay? проверьте: df -h)"
fi

# Проверяем результат до регистрации и перезапуска служб. Несовпадение версии — такой же сбой установки.
NOW=$(installed)
if [ "$NOW" = "$NEW" ]; then
	for f in "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector; do
		[ -f "$f" ] || continue
		[ -s "$f" ] && sh -n "$f" >/dev/null 2>&1 || { NOW=""; break; }
	done
fi
if [ "$NOW" != "$NEW" ]; then
	say "После распаковки обнаружена версия ${NOW:-не определена}, ожидалась $NEW. Возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:-}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: версия не совпала, автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
	fi
	[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	die "проверка версии после распаковки не пройдена; прежняя версия восстановлена"
fi

# --- права и регистрация ---
chmod 755 "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector 2>/dev/null
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
 "$WORK/all.list" || die "в архиве отсутствует обязательный nightfall-collector"
validate_archive_scripts || die "проверка скриптов архива не пройдена; система не изменена"

# Validate the package-owned manifest. Only explicitly tracked Nightfall paths may
# be pruned; user configuration and persistent data are deliberately outside its scope.
MANIFEST=usr/share/nightfall/installed-files.list
NEW_MANIFEST="$WORK/new-manifest"
OLD_MANIFEST="$ROOT/$MANIFEST"
STALE="$WORK/stale.list"
: > "$STALE"
MANIFEST_MODE=0

owned_path() {
	awk '
	function owned(p) {
		return p ~ /^usr\/libexec\/nightfall-[A-Za-z0-9._-]+$/ ||
		       p ~ /^usr\/sbin\/nightfall-dns-observer$/ ||
		       p ~ /^etc\/init.d\/nightfall-collector$/ ||
		       p ~ /^etc\/nightfall-release\.pub$/ ||
		       p ~ /^etc\/uci-defaults\/(30_luci-theme-nightfall|40_nightfall-collector|41_luci-i18n-nightfall-zh-cn)$/ ||
		       p ~ /^lib\/upgrade\/keep\.d\/nightfall-monitor$/ ||
		       p ~ /^usr\/lib\/lua\/luci\/i18n\/nightfall(-monitor)?\.zh-cn\.lmo$/ ||
		       p ~ /^usr\/share\/nightfall\/[A-Za-z0-9._\/-]+$/ ||
		       p ~ /^usr\/share\/luci\/menu\.d\/luci-(theme-nightfall|app-nightfall-monitor)\.json$/ ||
		       p ~ /^usr\/share\/rpcd\/acl\.d\/luci-app-nightfall-monitor\.json$/ ||
		       p ~ /^usr\/share\/ucode\/luci\/template\/themes\/nightfall\/[A-Za-z0-9._\/-]+$/ ||
		       p ~ /^usr\/share\/ucode\/luci\/template\/themes\/nightfall-(dark|light)$/ ||
		       p ~ /^www\/luci-static\/nightfall\/[A-Za-z0-9._\/-]+$/ ||
		       p ~ /^www\/luci-static\/nightfall-(dark|light)$/ ||
		       p ~ /^www\/luci-static\/resources\/menu-nightfall\.js$/ ||
		       p ~ /^www\/luci-static\/resources\/nightfall-[A-Za-z0-9._-]+\.js$/ ||
		       p ~ /^www\/luci-static\/resources\/view\/nightfall\/[A-Za-z0-9._-]+\.js$/
	}
	{
		p=$0
		if (p == "" || p ~ /[[:space:]]/ || substr(p,1,1) == "/" ||
		    p ~ /(^|\/)\.\.?($|\/)/ || p == "usr/share/nightfall/installed-files.list" ||
		    !owned(p) || seen[p]++) bad=1
	}
	END { exit bad }
	' "$1"
}

# New releases contain the manifest; legacy archives remain installable but cannot
# safely prune anything. Their old manifest is retired to avoid stale tracking data.
if grep -Fqx "./$MANIFEST" "$WORK/all.list" || grep -Fqx "$MANIFEST" "$WORK/all.list"; then
	if ! tar -xOzf "$ARCH" "./$MANIFEST" > "$NEW_MANIFEST" 2>/dev/null; then
		tar -xOzf "$ARCH" "$MANIFEST" > "$NEW_MANIFEST" 2>/dev/null || die "не удалось прочитать манифест файлов архива"
	fi
	[ -s "$NEW_MANIFEST" ] || die "манифест файлов архива пуст"
	owned_path "$NEW_MANIFEST" || die "манифест содержит недопустимые или повторяющиеся пути"
	awk '
	{
		p=$0
		sub(/^\.\//, "", p)
		if (p != "" && substr(p,length(p),1) != "/" && p != "usr/share/nightfall/installed-files.list") print p
	}
	' "$WORK/all.list" | LC_ALL=C sort > "$WORK/archive-files.list"
	LC_ALL=C sort "$NEW_MANIFEST" > "$WORK/manifest-sorted.list"
	cmp -s "$WORK/archive-files.list" "$WORK/manifest-sorted.list" || die "манифест не совпадает с составом архива"
	MANIFEST_MODE=1
fi

if [ -f "$OLD_MANIFEST" ] && [ ! -L "$OLD_MANIFEST" ]; then
	owned_path "$OLD_MANIFEST" || die "старый манифест повреждён или содержит посторонние пути; очистка отменена, система не изменена"
	if [ "$MANIFEST_MODE" = 1 ]; then
		while IFS= read -r oldpath; do
			grep -Fqx "$oldpath" "$NEW_MANIFEST" || {
				if [ -f "$ROOT/$oldpath" ] || [ -L "$ROOT/$oldpath" ]; then
					echo "$oldpath" >> "$STALE"
				fi
			}
		done < "$OLD_MANIFEST"
	else
		echo "$MANIFEST" >> "$STALE"
	fi
elif [ -L "$OLD_MANIFEST" ]; then
	die "старый манифест является ссылкой; очистка отменена, система не изменена"
fi


if [ "$SRC" = local ] && [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	say "Эта версия уже установлена ($NEW). Для переустановки добавьте --force."
	exit 0
fi

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	for p in /proc/[0-9]*; do
		pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
		cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
		case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot"*|"sh /usr/libexec/nightfall-bot"*) kill "$pid" 2>/dev/null ;; esac
	done
	sleep 1
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
while IFS= read -r f; do
	[ -f "$ROOT/$f" ] || [ -L "$ROOT/$f" ] || continue
	echo "$f" >> "$WORK/exist.list"
done < "$STALE"
LC_ALL=C sort -u "$WORK/exist.list" -o "$WORK/exist.list"
HAVEBAK=0
if [ -s "$WORK/exist.list" ]; then
	if tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		HAVEBAK=1
	else
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}"; then
	say "Ошибка распаковки, возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:?}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: обновление не установлено, но автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	fi
	die "не удалось распаковать архив (нет места в /overlay? проверьте: df -h)"
fi

# Remove only paths recorded by the previous Nightfall manifest. They are already
# included in the rollback archive; rm -f never follows a symlink target.
while IFS= read -r f; do
	[ -f "$ROOT/$f" ] || [ -L "$ROOT/$f" ] || continue
	if ! rm -f "$ROOT/$f"; then
		say "Не удалось удалить устаревший файл $f; возвращаю прежнюю установку…"
		while IFS= read -r added; do rm -rf "${ROOT:-}/$added"; done < "$WORK/added.list"
		if [ "$HAVEBAK" = 1 ]; then
			tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null || die "КРИТИЧЕСКАЯ ОШИБКА: не удалось восстановить резервную копию после ошибки очистки"
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "очистка отменена; прежняя установка восстановлена"
	fi
done < "$STALE"

# Проверяем результат до регистрации и перезапуска служб. Несовпадение версии — такой же сбой установки.
NOW=$(installed)
if [ "$NOW" = "$NEW" ]; then
	[ -s "$ROOT/usr/libexec/nightfall-collector" ] || NOW=""
	for f in "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector; do
		[ -f "$f" ] || continue
		[ -s "$f" ] && sh -n "$f" >/dev/null 2>&1 || { NOW=""; break; }
	done
fi
if [ "$NOW" != "$NEW" ]; then
	say "После распаковки обнаружена версия ${NOW:-не определена}, ожидалась $NEW. Возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:-}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: версия не совпала, автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
	fi
	[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	die "проверка версии после распаковки не пройдена; прежняя версия восстановлена"
fi

# --- права и регистрация ---
chmod 755 "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector 2>/dev/null
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
 "$WORK/all.list" || die "в архиве отсутствует обязательный nightfall-collector"
validate_archive_scripts || die "проверка скриптов архива не пройдена; система не изменена"
if [ "$SRC" = local ] && [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	say "Эта версия уже установлена ($NEW). Для переустановки добавьте --force."
	exit 0
fi

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	for p in /proc/[0-9]*; do
		pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
		cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
		case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot"*|"sh /usr/libexec/nightfall-bot"*) kill "$pid" 2>/dev/null ;; esac
	done
	sleep 1
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
HAVEBAK=0
if [ -s "$WORK/exist.list" ]; then
	if tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		HAVEBAK=1
	else
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}"; then
	say "Ошибка распаковки, возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:?}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: обновление не установлено, но автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	fi
	die "не удалось распаковать архив (нет места в /overlay? проверьте: df -h)"
fi

# Проверяем результат до регистрации и перезапуска служб. Несовпадение версии — такой же сбой установки.
NOW=$(installed)
if [ "$NOW" = "$NEW" ]; then
	for f in "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector; do
		[ -f "$f" ] || continue
		[ -s "$f" ] && sh -n "$f" >/dev/null 2>&1 || { NOW=""; break; }
	done
fi
if [ "$NOW" != "$NEW" ]; then
	say "После распаковки обнаружена версия ${NOW:-не определена}, ожидалась $NEW. Возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:-}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: версия не совпала, автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
	fi
	[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	die "проверка версии после распаковки не пройдена; прежняя версия восстановлена"
fi

# --- права и регистрация ---
chmod 755 "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector 2>/dev/null
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
 "$WORK/all.list" || die "в архиве отсутствует обязательный nightfall-collector"
validate_archive_scripts || die "проверка скриптов архива не пройдена; система не изменена"

if [ "$SRC" = local ] && [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	say "Эта версия уже установлена ($NEW). Для переустановки добавьте --force."
	exit 0
fi

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	for p in /proc/[0-9]*; do
		pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
		cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
		case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot"*|"sh /usr/libexec/nightfall-bot"*) kill "$pid" 2>/dev/null ;; esac
	done
	sleep 1
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
HAVEBAK=0
if [ -s "$WORK/exist.list" ]; then
	if tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		HAVEBAK=1
	else
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}"; then
	say "Ошибка распаковки, возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:?}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: обновление не установлено, но автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	fi
	die "не удалось распаковать архив (нет места в /overlay? проверьте: df -h)"
fi

# Проверяем результат до регистрации и перезапуска служб. Несовпадение версии — такой же сбой установки.
NOW=$(installed)
if [ "$NOW" = "$NEW" ]; then
	[ -s "$ROOT/usr/libexec/nightfall-collector" ] || NOW=""
	for f in "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector; do
		[ -f "$f" ] || continue
		[ -s "$f" ] && sh -n "$f" >/dev/null 2>&1 || { NOW=""; break; }
	done
fi
if [ "$NOW" != "$NEW" ]; then
	say "После распаковки обнаружена версия ${NOW:-не определена}, ожидалась $NEW. Возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:-}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: версия не совпала, автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
	fi
	[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	die "проверка версии после распаковки не пройдена; прежняя версия восстановлена"
fi

# --- права и регистрация ---
chmod 755 "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector 2>/dev/null
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
 "$WORK/all.list" || die "в архиве отсутствует обязательный nightfall-collector"
validate_archive_scripts || die "проверка скриптов архива не пройдена; система не изменена"
if [ "$SRC" = local ] && [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	say "Эта версия уже установлена ($NEW). Для переустановки добавьте --force."
	exit 0
fi

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	for p in /proc/[0-9]*; do
		pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
		cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
		case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot"*|"sh /usr/libexec/nightfall-bot"*) kill "$pid" 2>/dev/null ;; esac
	done
	sleep 1
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
HAVEBAK=0
if [ -s "$WORK/exist.list" ]; then
	if tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		HAVEBAK=1
	else
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}"; then
	say "Ошибка распаковки, возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:?}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: обновление не установлено, но автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	fi
	die "не удалось распаковать архив (нет места в /overlay? проверьте: df -h)"
fi

# Проверяем результат до регистрации и перезапуска служб. Несовпадение версии — такой же сбой установки.
NOW=$(installed)
if [ "$NOW" = "$NEW" ]; then
	for f in "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector; do
		[ -f "$f" ] || continue
		[ -s "$f" ] && sh -n "$f" >/dev/null 2>&1 || { NOW=""; break; }
	done
fi
if [ "$NOW" != "$NEW" ]; then
	say "После распаковки обнаружена версия ${NOW:-не определена}, ожидалась $NEW. Возвращаю прежние файлы…"
	while IFS= read -r f; do rm -rf "${ROOT:-}/$f"; done < "$WORK/added.list"
	if [ "$HAVEBAK" = 1 ]; then
		if ! tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null; then
			die "КРИТИЧЕСКАЯ ОШИБКА: версия не совпала, автоматический возврат прежних файлов не удался. Проверьте файлы вручную и свободное место (df -h)."
		fi
	fi
	[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
	die "проверка версии после распаковки не пройдена; прежняя версия восстановлена"
fi

# --- права и регистрация ---
chmod 755 "$ROOT"/usr/libexec/nightfall-* "$ROOT"/etc/init.d/nightfall-collector 2>/dev/null
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] && { sh "$f"; rm -f "$f"; }
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
	/etc/init.d/nightfall-collector restart 2>/dev/null
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
