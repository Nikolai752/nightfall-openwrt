#!/bin/sh
# Nightfall installer v1
# Установка и обновление Nightfall на роутере (OpenWrt, busybox sh).
#
#   wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
#   (или curl -fsSL ... | sh)
#
# Параметры (после «| sh -s --»):
#   --check            только показать установленную и последнюю версию
#   --force            переустановить, даже если версия уже последняя
#   --list             показать последние версии (потом: --version vX.Y.Z)
#   --version vX.Y.Z   поставить конкретную версию
#   --activate         сразу выбрать Nightfall темой по умолчанию
#   --file ПУТЬ        поставить из локального архива nightfall-root.tar.gz (без интернета)
#   -h, --help         эта справка
#
# Вручную без интернета: положите nightfall-root.tar.gz, его .sig и этот скрипт в одну папку на роутере и запустите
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
# modules/build.sh also installs this file as nightfall-update. Restrict its
# rpcd entry point to the existing commands. CLI options are never forwarded.
ST="$TMP/nightfall-update.status"
LOCK="$TMP/nightfall-update.lock"
UI=0
LOCKED=0
state() {
	[ "$UI" = 1 ] && [ "${CHECK:-0}" = 0 ] || return 0
	# busybox tr in OpenWrt is built without FEATURE_TR_CLASSES, so [:cntrl:] would
	# match literal letters c/n/t/r/l instead of control chars. Octal ranges work everywhere.
	msg=$(printf '%s' "$3" | sed 's/["\\]/ /g' | tr -d '\000-\037\177')
	st_tmp=$(mktemp "$ST.XXXXXX") || return 1
	printf '{"state":"%s","pct":%s,"msg":"%s"}\n' "$1" "$2" "$msg" > "$st_tmp" && mv "$st_tmp" "$ST"
}
say() { [ "$UI" = 1 ] || echo "$*"; }
die() { state "${2:-error}" 100 "$1"; echo "ОШИБКА: $1" >&2; exit 1; }

case "${0##*/}" in
nightfall-update)
	case "$1" in
	status) if [ -f "$ST" ]; then cat "$ST"; else echo '{"state":"idle","pct":0,"msg":""}'; fi; exit 0 ;;
	start)
		UI=1
		if [ ! -d "$LOCK" ]; then
			state starting 1 "Запуск"
			if command -v setsid >/dev/null 2>&1; then
				setsid sh "$0" run </dev/null >/dev/null 2>&1 &
			else
				sh "$0" run </dev/null >/dev/null 2>&1 &
			fi
		fi
		cat "$ST"; exit 0 ;;
	migrate)
		UI=1
		if [ ! -d "$LOCK" ]; then
			state starting 1 "Запуск"
			if command -v setsid >/dev/null 2>&1; then
				setsid sh "$0" run-migrate </dev/null >/dev/null 2>&1 &
			else
				sh "$0" run-migrate </dev/null >/dev/null 2>&1 &
			fi
		fi
		cat "$ST"; exit 0 ;;
	run) UI=1; set -- ;;
	run-migrate) UI=1; shift 2>/dev/null; set -- --migrate "$@" ;;
	check) UI=1; set -- --check ;;
	*) echo "Использование: $0 start|status|check|run|migrate" >&2; exit 1 ;;
	esac ;;
esac
usage() {
	cat <<'EOT'
Установка и обновление Nightfall: wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
Параметры (после «| sh -s --»):
  --check            показать установленную и последнюю версию
  --force            переустановить, даже если версия уже последняя
  --list             показать последние версии (потом: --version vX.Y.Z)
  --version vX.Y.Z   поставить конкретную версию
  --activate         сразу выбрать Nightfall темой по умолчанию
  --allow-downgrade разрешить понижение с --version или --file
  --file ПУТЬ        установить локальный архив с соседней подписью .sig
  --migrate          односторонний переход с пакетной установки на подписанный TAR
  --apk-dir ПУТЬ     каталог с исходными .apk для отката (с --migrate)
  -h, --help         эта справка
EOT
}

DOWNGRADE=0; FORCE=0; ACTIVATE=0; CHECK=0; LIST=0; MIGRATE=0; WANT=; FILE=; APKDIR=
while [ $# -gt 0 ]; do
	case "$1" in
	--allow-downgrade) DOWNGRADE=1 ;;
	--force|-f) FORCE=1 ;;
	--activate) ACTIVATE=1 ;;
	--check) CHECK=1 ;;
	--list) LIST=1 ;;
	--version) shift; WANT=$1; [ -n "$WANT" ] || die "после --version нужен номер, например v1.16.2" ;;
	--file) shift; FILE=$1; [ -f "$FILE" ] || die "файл не найден: $FILE" ;;
	--migrate) MIGRATE=1 ;;
	--apk-dir) shift; APKDIR=$1; [ -d "$APKDIR" ] || die "каталог не найден: $APKDIR" ;;
	-h|--help) usage; exit 0 ;;
	*) die "неизвестный параметр: $1 (справка: --help)" ;;
	esac
	shift
done

# Миграция меняет владельца файлов даже при совпадающей версии: всегда полная переустановка.
[ "$MIGRATE" = 0 ] || FORCE=1
mkdir -p "$TMP" || die "недоступна временная папка"
WORK=$(mktemp -d "$TMP/nightfall-install.XXXXXX") || die "не удалось создать рабочую папку"
direct_pid= mirror_pid=
cancel_unfinished() {
	[ -n "$1" ] && [ ! -f "$2/ok" ] && [ ! -f "$2/failed" ] || return 0
	kill "$1" 2>/dev/null
}
finish_attempts() {
	# Only signal our own workers. Reap both before removing their files.
	cancel_unfinished "$direct_pid" "$direct_dir"
	cancel_unfinished "$mirror_pid" "$d/mirror"
	if [ -n "$direct_pid" ]; then wait "$direct_pid" 2>/dev/null; direct_pid=; fi
	if [ -n "$mirror_pid" ]; then wait "$mirror_pid" 2>/dev/null; mirror_pid=; fi
}
cleanup() {
	trap '' HUP INT TERM
	finish_attempts
	rm -rf "$WORK"
	if [ "$LOCKED" = 1 ]; then rmdir "$LOCK"; fi
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
if [ "$LIST" = 0 ] && [ "$CHECK" = 0 ]; then
	mkdir "$LOCK" 2>/dev/null || { echo "Установка уже выполняется" >&2; exit 1; }
	LOCKED=1
fi

PUB="$WORK/release.pub"
cat > "$PUB" <<'KEY' || die "не удалось подготовить ключ"
untrusted comment: Nightfall release key
RWRjPPmozW9U+pdpKtqOwjdoNVx5jLQ1sLpJOKWfdA7g+blLlVC6dY1v
KEY
command -v usign >/dev/null 2>&1 || die "нужен usign (apk add usign или opkg install usign)"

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
MIRRORS=${NF_MIRRORS-"https://gh-proxy.com/ https://ghproxy.net/"}
MIRCACHE="$TMP/nightfall-update.mirror"
TMO=${NF_DL_TIMEOUT:-15}
stop_transfer() {
	trap '' HUP INT TERM
	# Only the disposable download into this worker's private directory.
	kill -KILL "$transfer" 2>/dev/null
	wait "$transfer" 2>/dev/null
	exit 1
}
fetch_direct() {
	[ "$cancelled" = 0 ] || return 1
	if command -v curl >/dev/null 2>&1; then
		set -- curl -fsSL --connect-timeout "$TMO" --max-time 300 --speed-limit 2048 --speed-time "$TMO" -o "$2" "$1"
	elif command -v uclient-fetch >/dev/null 2>&1; then
		set -- uclient-fetch -q -T "$TMO" -O "$2" "$1"
	else
		set -- wget -q -T "$TMO" -O "$2" "$1"
	fi
	# A foreground command defers shell traps. Wait explicitly instead, and
	# cover cancellation between starting the client and capturing its PID.
	"$@" & transfer=$!
	trap 'stop_transfer' HUP INT TERM
	[ "$cancelled" = 0 ] || stop_transfer
	wait "$transfer"; rc=$?
	trap 'cancelled=1' HUP INT TERM
	return "$rc"
}

verify() { usign -V -m "$1" -p "$PUB" -x "$1.sig" >/dev/null 2>&1; }
valid_version() { printf '%s\n' "$1" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9.-]+)?$'; }
newer() {
	awk -v a="$1" -v b="$2" 'BEGIN {
		split(a,p,/[.-]/); split(b,q,/[.-]/)
		for (i=1; i<=3; i++) if (p[i]+0 != q[i]+0) exit !(p[i]+0 > q[i]+0)
		if (a ~ /^[0-9]+\.[0-9]+\.[0-9]+-test\.[0-9]+$/ && b ~ /^[0-9]+\.[0-9]+\.[0-9]+-test\.[0-9]+$/ && split(a,x,/-test\./)==2 && split(b,y,/-test\./)==2 && x[1]==y[1]) {
			sub(/^0+/, "", x[2]); sub(/^0+/, "", y[2]);
			if (length(x[2]) != length(y[2])) exit !(length(x[2]) > length(y[2]));
			exit !(("v" x[2]) > ("v" y[2]));
		}
		exit !(a !~ /-/ && b ~ /-/)
	}'
}
# Only automatic stable upgrades are allowed. The CLI can request an exact,
# signed version or a local archive with --allow-downgrade.
version_policy() {
	valid_version "$1" || { echo "некорректная версия архива"; return 1; }
	if [ -n "$TAG" ] && [ "$1" != "${TAG#v}" ]; then
		echo "в релизе $TAG лежит архив версии $1"; return 1
	fi
	[ "$DOWNGRADE" = 0 ] || return 0
	if [ -z "$WANT$FILE" ]; then
		case "$1" in *-*) echo "ожидался стабильный релиз"; return 1 ;; esac
		if newer "$MIN_VERSION" "$1"; then
			echo "слишком старый релиз, нужна версия от $MIN_VERSION"; return 1
		fi
	fi
	[ -z "$OLD" ] || [ "$OLD" = "$1" ] || newer "$1" "$OLD" ||
		{ echo "понижение версии запрещено ($OLD -> $1)"; return 1; }
}

# Each candidate is verified independently. Never mix a checksum, signature
# or archive from different attempts. Never read unverified tar data.
candidate() {
	prefix=$1; dir=$2
	case "$kind" in
	list) fetch_direct "$prefix$APILIST" "$dir/list.json" ;;
	metadata)
		if [ -z "$prefix" ] && fetch_direct "$API" "$dir/api"; then
			v=$(sed -n 's/.*"tag_name"[^"]*"v\([0-9.]*\)".*/\1/p' "$dir/api" | head -n1)
			if valid_version "$v"; then echo "$v" > "$dir/version"; return $?; fi
		fi
		fetch_direct "$prefix$RAW/latest.json" "$dir/latest.json" &&
		fetch_direct "$prefix$RAW/latest.json.sig" "$dir/latest.json.sig" &&
		verify "$dir/latest.json" || return 1
		v=$(json_ver < "$dir/latest.json")
		valid_version "$v" && echo "$v" > "$dir/version" ;;
	archive)
		a="$dir/nightfall-root.tar.gz"
		url="$prefix$BASE/nightfall-root.tar.gz"
		fetch_direct "$url" "$a" && fetch_direct "$url.sha256" "$a.sha256" || return 1
		want=$(sed -n '1s/[[:space:]].*//p' "$a.sha256" | tr 'A-F' 'a-f')
		got=$(sha256sum "$a" | sed 's/[[:space:]].*//')
		if [ -z "$want" ] || [ "$want" != "$got" ]; then
			echo "контрольная сумма не совпала"; return 1
		fi
		fetch_direct "$url.sig" "$a.sig" && verify "$a" ||
			{ echo "подпись релиза отсутствует или неверна"; return 1; }
		version_policy "$(archive_ver "$a")" ;;
	esac
}

# Each attempt is already a background shell. Keep candidate in that same
# shell so the process receiving TERM owns the downloader it must reap.
attempt() {
	cancelled=0
	trap 'cancelled=1' HUP INT TERM
	if candidate "$1" "$2" > "$2/error" 2>/dev/null; then
		: > "$2/ok"
	else
		: > "$2/failed"
	fi
}

single_attempt() {
	direct_dir=$2
	attempt "$1" "$2" </dev/null >/dev/null 2>&1 & direct_pid=$!
	wait "$direct_pid"; direct_pid=
	[ -f "$2/ok" ]
}

# Race GitHub with the last verified mirror, then try the rest in order.
fetch() {
	kind=$1
	first=
	case "$2" in
	https://github.com/*|https://raw.githubusercontent.com/*|https://api.github.com/*)
		first=${MIRRORS%% *}
		cached=$(cat "$MIRCACHE" 2>/dev/null)
		for m in $MIRRORS; do [ "$m" != "$cached" ] || first=$m; done ;;
	esac
	d="$WORK/$kind"
	mkdir -p "$d/direct" "$d/mirror" || return 1
	if [ -z "$first" ]; then
		selected="$d/direct"; source_url=
		single_attempt "" "$selected"; return
	fi
	direct_dir="$d/direct"
	attempt "" "$direct_dir" </dev/null >/dev/null 2>&1 & direct_pid=$!
	attempt "$first" "$d/mirror" </dev/null >/dev/null 2>&1 & mirror_pid=$!
	while :; do
		if [ -f "$d/direct/ok" ]; then
			selected="$d/direct"; source_url=
			finish_attempts; return 0
		fi
		if [ -f "$d/mirror/ok" ]; then
			selected="$d/mirror"; source_url=$first
			finish_attempts; return 0
		fi
		[ -f "$d/direct/failed" ] && [ -f "$d/mirror/failed" ] && break
		sleep 1
	done
	finish_attempts
	for m in $MIRRORS; do
		[ "$m" != "$first" ] || continue
		selected=$(mktemp -d "$d/other.XXXXXX") || return 1
		if single_attempt "$m" "$selected"; then source_url=$m; return 0; fi
	done
	return 1
}

json_ver() { sed -n 's/.*"version"[^"]*"\([^"]*\)".*/\1/p' | head -n1; }
installed() { [ -f "$VERF" ] && json_ver < "$VERF"; }

# версия из архива: файл version.json лежит внутри, путь с «./» или без
archive_ver() {
	{ tar -xzOf "$1" ./www/luci-static/nightfall/version.json 2>/dev/null || tar -xzOf "$1" www/luci-static/nightfall/version.json 2>/dev/null; } | json_ver
}

if [ "$LIST" = 1 ]; then
	fetch list "$APILIST" || die "не удалось получить список версий"
	grep -o '"tag_name"[^,}]*' "$selected/list.json" | sed 's/.*:[ ]*"\([^"]*\)".*/\1/' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9.-]+)?$' || die "список версий пуст"
	exit 0
fi
OLD=$(installed)
# Прерванная после начала изменений миграция блокирует любую установку — в том
# числе обычное обновление и повторную миграцию. Проверка безусловная: если все
# пакеты уже удалены, packaged_list пуст и проверка внутри миграции не сработает.
if [ "$(cat "$ROOT/etc/nightfall-migrate/state" 2>/dev/null)" = MUTATING ]; then
	die "прежняя миграция была прервана после начала изменений. Любая установка заблокирована. Запустите /etc/nightfall-migrate/rollback.sh для возврата пакетного состояния или разберитесь вручную по журналу в /etc/nightfall-migrate"
fi
if [ -f "$VERF" ] && ! valid_version "$OLD"; then die "не удалось определить установленную версию"; fi
say "Установленная версия: ${OLD:-не установлена}"
MIN_VERSION=1.30.34
TAG=
if [ "$DOWNGRADE" = 1 ] && [ -z "$WANT$FILE" ]; then
	die "для --allow-downgrade укажите --version или --file"
fi
if [ -n "$WANT" ]; then
	valid_version "${WANT#v}" || die "неверный номер версии"
	TAG="v${WANT#v}"
fi
if [ "$UI" = 0 ] && [ -z "$FILE$WANT" ] && [ "$CHECK" = 0 ]; then
	case "$0" in */*) [ -f "$0" ] && d=$(dirname "$0") && for n in nightfall-root.tar.gz nightfall-root_tar.gz; do
		[ -f "$d/$n" ] && { FILE="$d/$n"; break; }
	done ;; esac
fi

if [ -n "$FILE" ]; then
	[ "$CHECK" = 0 ] || die "--check несовместим с --file"
	# Verify a private snapshot, including archives discovered beside the script.
	ARCH="$WORK/nightfall-root.tar.gz"
	cp "$FILE" "$ARCH" && cp "$FILE.sig" "$ARCH.sig" && verify "$ARCH" ||
		die "нет действительной подписи $FILE.sig"
else
	state downloading 5 "Проверяю версию"
	if [ -z "$TAG" ] && [ -z "$NF_BASE" ] && fetch metadata "$API"; then
		TAG="v$(cat "$selected/version")"
	fi
	if [ "$CHECK" = 1 ]; then
		latest=${TAG#v}; available=0
		if [ -n "$latest" ] && { [ -z "$OLD" ] || newer "$latest" "$OLD"; }; then available=1; fi
		if [ "$UI" = 1 ]; then
			printf '{"installed":"%s","latest":"%s","new":%s}\n' "$OLD" "$latest" "$available"
			[ -n "$latest" ]; exit $?
		fi
		[ -n "$TAG" ] || die "не удалось узнать последнюю версию"
		if [ "$available" = 1 ]; then say "Доступно обновление: ${OLD:-—} -> $latest"; else say "Обновление не требуется."; fi
		exit 0
	fi
	if [ -n "$TAG" ] && [ "$OLD" = "${TAG#v}" ] && [ "$FORCE" = 0 ]; then
		state done 100 "Обновление не требуется."
		say "Уже установлена эта версия ($OLD). Для переустановки добавьте --force."
		exit 0
	fi
	if [ -n "$TAG" ]; then BASE="$DL/download/$TAG"; else BASE="$DL/latest/download"; fi
	BASE=${NF_BASE:-$BASE}
	state downloading 10 "Скачиваю и проверяю подписанный архив"
	say "Скачиваю ${TAG:-последний релиз}…"
	if ! fetch archive "$BASE"; then
		reason=$(cat "$WORK/archive"/*/error 2>/dev/null | head -n1)
		die "не удалось скачать и проверить релиз ${TAG:-latest}. $reason"
	fi
	ARCH="$selected/nightfall-root.tar.gz"
	say "Контрольная сумма и подпись проверены."
fi
state verifying 55 "Проверяю содержимое архива"

# --- проверка архива ---
tar -tzf "$ARCH" > "$WORK/all.list" 2>/dev/null || die "архив повреждён"
grep -q 'luci-static/nightfall/' "$WORK/all.list" || die "в архиве нет файлов темы Nightfall"
# Older TARs do not prune new files. Do not silently leave an enabled
# authenticated Relay-name component running after a downgrade without it.
if [ -z "$ROOT" ] && [ -f /etc/config/nightfall_relay_names ] &&
   [ "$(uci -q get nightfall_relay_names.lookup.enabled 2>/dev/null)" = 1 ] &&
   ! grep -Eq '^(\./)?usr/libexec/rpcd/nightfall\.relay\.names$' "$WORK/all.list"; then
	die "Сначала отключите поиск имён: /usr/libexec/nightfall-relay-names-setup disable"
fi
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
issue=$(version_policy "$NEW") || die "$issue"
say "Версия в архиве: $NEW"
if [ -z "$FILE" ]; then
	printf '%s\n' "$source_url" > "$WORK/mirror" && mv -f "$WORK/mirror" "$MIRCACHE"
fi
if [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	state done 100 "Обновление не требуется."
	say "Уже установлена эта версия ($NEW). Для переустановки добавьте --force."
	exit 0
fi
# Refuse mixed TAR/package-manager ownership before touching services or files.
nf_packaged() {
	if [ -n "$ROOT" ]; then
		for db in "$ROOT/lib/apk/db/installed" "$ROOT/usr/lib/apk/db/installed"; do
			[ ! -f "$db" ] || ! grep -Fxq "P:$1" "$db" || return 0
		done
		[ -f "$ROOT/usr/lib/opkg/status" ] && awk -v p="$1" '$1=="Package:" { hit=($2==p) } hit && $1=="Status:" && $NF=="installed" { found=1 } END{exit !found}' "$ROOT/usr/lib/opkg/status"
		return $?
	fi
	if command -v apk >/dev/null 2>&1 && apk info -e "$1" >/dev/null 2>&1; then return 0; fi
	command -v opkg >/dev/null 2>&1 && opkg status "$1" 2>/dev/null | grep -q '^Status: .* installed$'
}
packaged_list= pkg_remove_failed=
for pkg in luci-theme-nightfall luci-app-nightfall-monitor nightfall-dns-observer luci-i18n-nightfall-zh-cn luci-i18n-nightfall-monitor-zh-cn; do
	if [ "$pkg" = nightfall-dns-observer ] && [ "$MIGRATE" = 0 ]; then
		grep -Eq '^(\./)?usr/sbin/nightfall-dns-observer$' "$WORK/all.list" || continue
	fi
	if nf_packaged "$pkg"; then
		[ "$MIGRATE" = 1 ] || die "Пакет $pkg установлен пакетным менеджером, TAR-обновление отклонено. Обновляйте пересборкой прошивки или смените способ установки: docs/PACKAGED-INSTALLS.md"
		packaged_list="$packaged_list $pkg"
	fi
done

# --- односторонняя миграция пакетной установки на TAR-владение ---
# Архив уже скачан и подпись проверена: в критическом окне сети нет.
# Recovery kit и журнал живут в постоянном хранилище (/etc), а не в /tmp:
# они обязаны пережить перезагрузку, чтобы восстановление было возможно
# даже после прерывания в самый неудачный момент. Любой сбой префлайта
# прерывает миграцию до изменений.
pairing_snap=0
MG_DIR=
mg_journal() { [ -z "$MG_DIR" ] || printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null)" "$*" >> "$MG_DIR/journal.log" 2>/dev/null; }
if [ -n "$packaged_list" ]; then
	MG_DIR="$ROOT/etc/nightfall-migrate"
	mkdir -p "$MG_DIR" || die "не удалось создать хранилище восстановления $MG_DIR: миграция отменена до изменений"
	# Стадийная машина: PREPARING (стейджинг, изменений ещё нет) -> PREPARED
	# (оригиналы верифицированы) -> MUTATING (изменения начались) -> DONE.
	# Прерванная в MUTATING миграция не перезапускается как обычная: состояние
	# устройства частично изменено, дальше — только режим восстановления.
	mg_state=$(cat "$MG_DIR/state" 2>/dev/null)
	if [ "$mg_state" = MUTATING ]; then
		mg_journal "ОТКАЗ: прежняя миграция прервана после начала изменений"
		die "прежняя миграция была прервана после начала изменений. Автоматический перезапуск запрещён: запустите $MG_DIR/rollback.sh для возврата пакетного состояния или разберитесь вручную по журналу в $MG_DIR"
	fi
	mg_journal "начало миграции: пакеты$packaged_list, версия $OLD -> $NEW"
	echo PREPARING > "$MG_DIR/state" 2>/dev/null
	[ "$(cat "$MG_DIR/state" 2>/dev/null)" = PREPARING ] || die "не удалось зафиксировать состояние миграции: миграция отменена до изменений"
	# Префлайт: свободное место должно покрывать копию файлов и recovery kit.
	free_kb=$(df -k "$ROOT/etc" 2>/dev/null | awk 'NR==2{print $4}')
	arch_kb=$(du -k "$ARCH" 2>/dev/null | awk '{print $1}')
	if [ -n "$free_kb" ] && [ -n "$arch_kb" ] && [ "$free_kb" -lt $((arch_kb * 2 + 512)) ]; then
		die "мало свободного места для миграции: доступно ${free_kb}K, нужно не менее $((arch_kb * 2 + 512))K. Миграция отменена до изменений"
	fi
	# Снапшот записей пакетной базы: что именно было установлено до миграции.
	# Существующие снапшоты не перезаписываются: первый снапшот — единственный
	# достоверный, повторная попытка не должна фиксировать изменённое состояние.
	# Снапшоты базы тоже всегда свежие — по той же причине: до MUTATING они
	# ещё не являются единственно достоверными, а MUTATING-прерывание отклонено.
	for db in "$ROOT/usr/lib/apk/db/installed" "$ROOT/lib/apk/db/installed"; do
		[ ! -f "$db" ] || cp "$db" "$MG_DIR/apk-installed.snapshot" 2>/dev/null
	done
	[ ! -f "$ROOT/usr/lib/opkg/status" ] || cp "$ROOT/usr/lib/opkg/status" "$MG_DIR/opkg-status.snapshot" 2>/dev/null
	[ ! -f "$ROOT/etc/apk/world" ] || cp "$ROOT/etc/apk/world" "$MG_DIR/apk-world.snapshot" 2>/dev/null
	# Пара Relay целиком живёт в /etc/config (пользовательские данные); отзыв
	# делает prerm пакета, поэтому состояние снапшотится заранее и
	# восстанавливается после установки — включая хеш пароля rpcd-логина.
	# Снапшоты всегда свежие: до начала изменений (PREPARING/PREPARED) пересъёмка
	# безопасна и верна — пользователь мог изменить настройки между попытками,
	# а прерванная в MUTATING миграция сюда не доходит вовсе (отклонена раньше).
	if uci -q get rpcd.nightfall_relay_names >/dev/null 2>&1 || [ -e "$ROOT/etc/config/nightfall_relay_names" ]; then
		cp "$ROOT/etc/config/rpcd" "$MG_DIR/rpcd.pairing" 2>/dev/null || { mg_journal "ОШИБКА снапшота rpcd"; die "не удалось сохранить пару Relay (rpcd): миграция отменена до изменений"; }
		cp "$MG_DIR/rpcd.pairing" "$WORK/rpcd.pairing" 2>/dev/null
		pairing_snap=1
		if [ -f "$ROOT/etc/config/nightfall_relay_names" ]; then
			cp "$ROOT/etc/config/nightfall_relay_names" "$MG_DIR/relay_names.pairing" 2>/dev/null || { mg_journal "ОШИБКА снапшота relay_names"; die "не удалось сохранить настройки Relay: миграция отменена до изменений"; }
			cp "$MG_DIR/relay_names.pairing" "$WORK/relay_names.pairing" 2>/dev/null
		fi
		mg_journal "пара Relay сохранена в recovery kit"
	fi
	# DNS Observer: TAR-архив несёт сборку только для AArch64. Если архив не
	# содержит observer, а пакетная установка его имела — сохраняем все файлы
	# пакета и возвращаем их после установки, иначе миграция лишит устройство
	# рабочего observer на прочих архитектурах.
	if case "$packaged_list" in *nightfall-dns-observer*) true ;; *) false ;; esac && ! grep -Eq '^(\./)?usr/sbin/nightfall-dns-observer$' "$WORK/all.list"; then
		mkdir -p "$MG_DIR/observer-keep" || die "не удалось подготовить сохранение DNS Observer: миграция отменена до изменений"
		obsfiles=$( { apk info -L nightfall-dns-observer 2>/dev/null || opkg files nightfall-dns-observer 2>/dev/null; } | sed -n 's|^/\?\(usr/\S*\)$|\1|p' | grep -v '^etc/config')
		for f in $obsfiles; do
			if [ -f "$ROOT/$f" ]; then
				mkdir -p "$MG_DIR/observer-keep/$(dirname "$f")" && cp -a "$ROOT/$f" "$MG_DIR/observer-keep/$f" 2>/dev/null || die "не удалось сохранить DNS Observer ($f): миграция отменена до изменений"
			fi
		done
		cp -a "$MG_DIR/observer-keep" "$WORK/observer-keep" 2>/dev/null
		mg_journal "DNS Observer сохранён в recovery kit"
	fi
	# Исходные .apk для отката: верифицируются и складываются в recovery kit
	# ДО удаления любого пакета. Нет верифицированных оригиналов — нет миграции.
	mkdir -p "$MG_DIR/apks" || die "не удалось подготовить recovery kit для пакетов: миграция отменена до изменений"
	mg_covered=
	if [ -s "$MG_DIR/apks/manifest" ] && [ "$mg_state" = PREPARED ]; then
		# Повторная попытка: манифест прежнего, завершённого стейджинга (PREPARED)
		# проверяется целиком. Покрытие — по пакетам: что покрыто, используется
		# повторно; что не покрыто — достейдживается добавлением, существующие
		# проверенные оригиналы не перезаписываются.
		mg_intact=1
		while read -r h f; do
			[ -f "$f" ] && echo "$h  $f" | sha256sum -c - >/dev/null 2>&1 || mg_intact=0
		done < "$MG_DIR/apks/manifest" 2>/dev/null
		if [ "$mg_intact" != 1 ]; then
			mg_journal "ОТКАЗ: recovery kit повреждён — перезапись запрещена"
			die "recovery kit прежней попытки повреждён, а перезапись запрещена. Разберитесь вручную: $MG_DIR"
		fi
		for pkg in $packaged_list; do
			ls "$MG_DIR/apks/$pkg"-*.apk >/dev/null 2>&1 && mg_covered="$mg_covered $pkg"
		done
		[ -z "$mg_covered" ] || mg_journal "проверенные оригиналы прежней попытки используются повторно:$mg_covered"
	elif [ -s "$MG_DIR/apks/manifest" ]; then
		# Стадия была PREPARING: стейджинг прервался до изменений, недостоверные
		# остатки уничтожаются и стейджинг начинается заново.
		rm -f "$MG_DIR/apks/manifest" "$MG_DIR/apks"/*.apk
		mg_journal "стейджинг прежней попытки прервался до изменений, недостоверные остатки уничтожены"
	fi
	[ -n "$mg_covered" ] || : > "$MG_DIR/apks/manifest" || die "не удалось подготовить манифест recovery kit: миграция отменена до изменений"
	mg_missing=
	for pkg in $packaged_list; do
		case " $mg_covered " in *" $pkg "*) mg_journal "$pkg: оригинал уже в проверенном recovery kit"; continue ;; esac
		# идентичность установленного оригинала из базы пакетов
		inst_ver= inst_arch= inst_c=
		for db in "$ROOT/usr/lib/apk/db/installed" "$ROOT/lib/apk/db/installed"; do
			[ -f "$db" ] || continue
			eval $(awk -v p="P:$pkg" '$0==p{f=1} f&&/^V:/{print "inst_ver=" substr($0,3)} f&&/^A:/{print "inst_arch=" substr($0,3)} f&&/^C:/{print "inst_c=" substr($0,3)} f&&/^$/{exit}' "$db" 2>/dev/null | sed 's/[^a-zA-Z0-9=.+~_/-]//g')
			[ -n "$inst_ver" ] && break
		done
		if [ -z "$inst_ver" ] && [ -f "$ROOT/usr/lib/opkg/status" ]; then
			eval $(awk -v p="Package: $pkg" '$0==p{f=1} f&&/^Version:/{print "inst_ver=" $2} f&&/^Architecture:/{print "inst_arch=" $2} f&&/^$/{exit}' "$ROOT/usr/lib/opkg/status" 2>/dev/null | sed 's/[^a-zA-Z0-9=.+~_-]//g')
		fi
		if [ -z "$inst_ver" ]; then
			mg_journal "ОШИБКА: не удалось прочитать версию установленного $pkg"
			mg_missing="$mg_missing $pkg(версия-не-прочитана)"
			continue
		fi
		# поиск кандидата: сперва --apk-dir, затем фиды через apk fetch
		cand=
		if [ -n "$APKDIR" ]; then
			for a in "$APKDIR"/*.apk; do
				[ -f "$a" ] || continue
				av=$(apk adbdump "$a" 2>/dev/null | sed -n 's/^  version: //p' | head -1)
				an=$(apk adbdump "$a" 2>/dev/null | sed -n 's/^  name: //p' | head -1)
				[ "$an" = "$pkg" ] && [ "$av" = "$inst_ver" ] && { cand=$a; break; }
			done
		fi
		if [ -z "$cand" ] && [ -z "$ROOT" ] && command -v apk >/dev/null 2>&1; then
			rm -f "$MG_DIR/apks/$pkg"-*.apk
			mg_sel="$pkg=$inst_ver"
			[ -n "$inst_c" ] && mg_sel="$pkg><$inst_c"
			# apk fetch возвращает 0 даже при «unable to select package» — проверяем полноту результата, а не код
			apk fetch --recursive --from repositories -o "$MG_DIR/apks" "$mg_sel" >/dev/null 2>&1
			cand=$(ls "$MG_DIR/apks/$pkg"-*.apk 2>/dev/null | head -1)
			if [ -n "$cand" ] && [ -s "$cand" ]; then
				mg_journal "$pkg: оригинал получен из фида точно по контрольной сумме (подписанный индекс, зависимости включены)"
			else
				rm -f "$MG_DIR/apks/$pkg"-*.apk
				cand=
				mg_journal "$pkg: apk fetch не дал полного результата, старые файлы уничтожены"
			fi
		fi
		if [ -z "$cand" ]; then
			mg_missing="$mg_missing $pkg(нет-оригинала-$inst_ver)"
			continue
		fi
		# тройная сверка: имя, версия, архитектура
		mv=$(apk adbdump "$cand" 2>/dev/null | sed -n 's/^  version: //p' | head -1)
		mn=$(apk adbdump "$cand" 2>/dev/null | sed -n 's/^  name: //p' | head -1)
		ma=$(apk adbdump "$cand" 2>/dev/null | sed -n 's/^  arch: //p' | head -1)
		if [ "$mn" != "$pkg" ] || [ "$mv" != "$inst_ver" ] || { [ -n "$inst_arch" ] && [ -n "$ma" ] && [ "$ma" != "$inst_arch" ] && [ "$ma" != noarch ]; }; then
			mg_journal "ОШИБКА: кандидат $cand не совпал с оригиналом ($mn/$mv/$ma против $pkg/$inst_ver/$inst_arch)"
			mg_missing="$mg_missing $pkg(версия-не-совпала)"
			continue
		fi
		# точная идентичность: индивидуальная подпись + сверка контрольной суммы C:
		# через изолированную базу-оракул (apk сам вычисляет C: при регистрации;
		# --allow-untrusted здесь безопасен: база одноразовая, скрипты не выполняются,
		# а подлинность отдельно подтверждает apk verify либо подписанный индекс фида)
		mg_ident_fail=
		if [ -z "$ROOT" ] && command -v apk >/dev/null 2>&1 && [ -n "$inst_c" ]; then
			case "$cand" in "$MG_DIR"/apks/*)
				;; # из фида: подлинность уже гарантирована подписанным индексом
			*)
				apk verify "$cand" >/dev/null 2>&1 || { mg_journal "ОШИБКА: индивидуальная подпись $cand не прошла проверку"; mg_ident_fail=1; } ;;
			esac
			if [ -z "$mg_ident_fail" ]; then
				mg_iso=$(mktemp -d) && mkdir -p "$mg_iso/lib" "$mg_iso/etc/apk" && cp -r /lib/apk "$mg_iso/lib/apk" 2>/dev/null && cp /etc/apk/world "$mg_iso/etc/apk/world" 2>/dev/null; : > "$mg_iso/etc/apk/repositories"
				# Запись целевого пакета из копии удаляется: иначе после неудачной
				# установки кандидата в базе осталась бы исходная запись с верным C:
				# и проверка ложно подтвердила бы неподходящий пакет.
				for mgdb in "$mg_iso/usr/lib/apk/db/installed" "$mg_iso/lib/apk/db/installed"; do
					[ ! -f "$mgdb" ] || awk -v p="P:$pkg" '$0==p{skip=1} skip&&/^$/{skip=0;next} !skip' "$mgdb" > "$mgdb.tmp" 2>/dev/null && mv "$mgdb.tmp" "$mgdb"
				done
				timeout 30 apk --root "$mg_iso" --no-network --no-scripts --allow-untrusted --force-non-repository --force-overwrite add "$cand" >/dev/null 2>&1
				mg_cand_c=$(awk -v p="P:$pkg" '$0==p{f=1} f&&/^C:/{print substr($0,3);exit}' "$mg_iso/lib/apk/db/installed" 2>/dev/null)
				rm -rf "$mg_iso"
				if [ -z "$mg_cand_c" ] || [ "$mg_cand_c" != "$inst_c" ]; then
					mg_journal "ОШИБКА: контрольная сумма кандидата $pkg не совпала с установленной записью"
					mg_ident_fail=1
				fi
			fi
		fi
		if [ -n "$mg_ident_fail" ]; then
			mg_missing="$mg_missing $pkg(идентичность-не-подтверждена)"
			continue
		fi
		[ -n "$cand" ] && case "$cand" in "$MG_DIR"/apks/*) ;; *) cp "$cand" "$MG_DIR/apks/" 2>/dev/null || { mg_missing="$mg_missing $pkg(не-скопирован)"; continue; } ;; esac
		f="$MG_DIR/apks/$(basename "$cand")"
		sha256sum "$f" >> "$MG_DIR/apks/manifest" 2>/dev/null || { mg_missing="$mg_missing $pkg(хеш-не-записан)"; continue; }
		mg_journal "$pkg: оригинал $inst_ver/$inst_arch верифицирован и помещён в recovery kit"
	done
	if [ -n "$mg_missing" ]; then
		mg_journal "ОТКАЗ: нет верифицированных оригиналов:$mg_missing"
		die "миграция отклонена: нет верифицированных исходных пакетов для отката:$mg_missing. Положите оригинальные .apk в каталог и повторите с --apk-dir, либо настройте фид с ними."
	fi
	# Проверка полного офлайн-отката ДО начала изменений: все оригиналы разом
	# устанавливаются в изолированной копии базы устройства без сети — то же
	# окружение зависимостей, что будет у настоящего отката.
	if [ -z "$ROOT" ] && command -v apk >/dev/null 2>&1; then
		mg_iso=$(mktemp -d) && mkdir -p "$mg_iso/lib" "$mg_iso/etc/apk" && cp -r /lib/apk "$mg_iso/lib/apk" 2>/dev/null && cp /etc/apk/world "$mg_iso/etc/apk/world" 2>/dev/null; : > "$mg_iso/etc/apk/repositories"
		# записи мигрируемых пакетов удаляем — откат должен суметь их вернуть
		for pkg in $packaged_list; do
			for mgdb in "$mg_iso/usr/lib/apk/db/installed" "$mg_iso/lib/apk/db/installed"; do
				[ ! -f "$mgdb" ] || awk -v p="P:$pkg" '$0==p{skip=1} skip&&/^$/{skip=0;next} !skip' "$mgdb" > "$mgdb.tmp" 2>/dev/null && mv "$mgdb.tmp" "$mgdb"
			done
		done
		mg_simok=1
		timeout 60 apk --root "$mg_iso" --no-network --no-scripts --force-non-repository --force-overwrite add "$MG_DIR/apks"/*.apk >/dev/null 2>&1 || mg_simok=0
		for pkg in $packaged_list; do
			grep -Fxq "P:$pkg" "$mg_iso/lib/apk/db/installed" 2>/dev/null || grep -Fxq "P:$pkg" "$mg_iso/usr/lib/apk/db/installed" 2>/dev/null || mg_simok=0
		done
		rm -rf "$mg_iso"
		if [ "$mg_simok" != 1 ]; then
			mg_journal "ОТКАЗ: офлайн-откат невозможен — оригиналы не устанавливаются в изолированной базе"
			die "миграция отклонена: проверка офлайн-отката не прошла, оригиналы не устанавливаются в изолированной базе без сети. Изменений не внесено"
		fi
		mg_journal "офлайн-откат проверен: все оригиналы устанавливаются в изолированной базе без сети"
	fi
	# Исполнитель отката: индивидуально подписанные оригиналы ставятся штатным
	# механизмом apk без --allow-untrusted — подпись проверяется доверенными
	# ключами устройства. Сперва сверка sha256-манифеста, затем снятие
	# TAR-файлов и возврат регистрации пакетов.
	{
		echo '#!/bin/sh'
		echo '# Автоматически сгенерированный откат миграции Nightfall на пакетное владение.'
		echo '# Запускать вручную по SSH при необходимости вернуть исходное состояние.'
		echo 'set -e'
		echo "MG_DIR='$MG_DIR'"
		echo "ROOTP='$ROOT'"
		echo 'cd "$MG_DIR/apks"'
		echo 'echo "1/5: проверка целостности оригиналов"'
		echo 'sha256sum -c manifest'
		echo 'echo "2/5: удаление файлов TAR-установки"'
		echo 'if [ -f "$MG_DIR/tar-files.list" ]; then'
		echo '  while IFS= read -r f; do case "$f" in etc/config/*) ;; *) rm -f "$ROOTP/$f" ;; esac; done < "$MG_DIR/tar-files.list"'
		echo 'fi'
		echo 'echo "3/5: возврат пакетов через apk (офлайн, подписи проверяются)"'
		echo 'apk --no-network add --force-overwrite ./*.apk'
		echo 'echo "4/5: восстановление ограничений world, пары Relay и служб"'
		echo '# world: строки nightfall-пакетов возвращаются из снапшота, прочие записи не трогаем'
		echo 'if [ -f "$MG_DIR/apk-world.snapshot" ] && [ -f "$ROOTP/etc/apk/world" ]; then'
		echo '  grep -i nightfall "$MG_DIR/apk-world.snapshot" 2>/dev/null | while IFS= read -r w; do'
		echo '    grep -Fxq "$w" "$ROOTP/etc/apk/world" 2>/dev/null || echo "$w" >> "$ROOTP/etc/apk/world"'
		echo '  done'
		echo 'fi'
		echo '[ ! -f "$MG_DIR/rpcd.pairing" ] || cp "$MG_DIR/rpcd.pairing" "$ROOTP/etc/config/rpcd"'
		echo '[ ! -f "$MG_DIR/relay_names.pairing" ] || cp "$MG_DIR/relay_names.pairing" "$ROOTP/etc/config/nightfall_relay_names"'
		echo '[ -n "$ROOTP" ] || /etc/init.d/rpcd restart 2>/dev/null'
		echo '[ -n "$ROOTP" ] || /etc/init.d/nightfall-collector restart 2>/dev/null'
		echo '[ -n "$ROOTP" ] || /etc/init.d/nightfall-bot restart 2>/dev/null'
		echo 'echo "5/5: снятие состояния MUTATING — повторная миграция разрешена"'
		echo 'echo ROLLEDBACK > "$MG_DIR/state"'
		echo 'echo "Откат завершён. Проверьте: apk info -e luci-theme-nightfall"'
	} > "$MG_DIR/rollback.sh" && chmod +x "$MG_DIR/rollback.sh" || { mg_journal "ОШИБКА: не удалось создать исполнитель отката"; die "не удалось создать исполнитель отката: миграция отменена до изменений"; }
	mg_journal "исполнитель отката создан: $MG_DIR/rollback.sh"
	echo PREPARED > "$MG_DIR/state" 2>/dev/null
	[ "$(cat "$MG_DIR/state" 2>/dev/null)" = PREPARED ] || die "не удалось зафиксировать состояние PREPARED: миграция отменена до изменений"
	mg_journal "префлайт завершён, стадия PREPARED"
fi
state installing 65 "Сохраняю копию текущих файлов"

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop 2>/dev/null
	# procd stops asynchronously. Never signal unrelated or manually started processes.
	waited=0
	while :; do
		running=0
		for p in /proc/[0-9]*; do
			cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
			case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot "*|"sh /usr/libexec/nightfall-bot "*|"/usr/sbin/nightfall-dns-observer "*) running=1; break ;; esac
		done
		[ "$running" = 1 ] || break
		[ "$waited" -lt 20 ] || die "Службы Nightfall ещё работают. Установка прервана до замены файлов."
		sleep 1
		waited=$((waited + 1))
	done
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then echo "$f" >> "$WORK/exist.list"; else echo "$f" >> "$WORK/added.list"; fi
done < "$WORK/files.list"
# Список TAR-файлов — в recovery kit ДО удаления пакетов: прерывание в любой
# точке оставляет откату полную информацию о том, что снимать.
[ -z "$MG_DIR" ] || cp "$WORK/files.list" "$MG_DIR/tar-files.list" 2>/dev/null
if [ -s "$WORK/exist.list" ]; then
	if ! tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null; then
		# Сборщик и бот уже остановлены перед заменой файлов — вернём их, раз обновление отменяется.
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
	fi
fi

# --- миграция: удаление пакетов ПОСЛЕ резервной копии ---
# Файлы пакетов уже в backup.tar.gz, файлы устройства ещё не тронуты:
# любой сбой удаления НЕМЕДЛЕННО останавливает миграцию до распаковки.
# Перед отказом проверяем фактическое состояние базы пакетов и честно
# сообщаем, что удалено, а что нет — догадываться не приходится.
if [ -n "$packaged_list" ]; then
	state installing 67 "Переход с пакетной установки на подписанный TAR: удаляю пакеты"
	echo MUTATING > "$MG_DIR/state" 2>/dev/null
	[ "$(cat "$MG_DIR/state" 2>/dev/null)" = MUTATING ] || die "не удалось зафиксировать состояние MUTATING: миграция отменена до изменений"
	mg_journal "стадия MUTATING: начинается удаление пакетов"
	pkg_remove_failed=
	for pkg in $packaged_list; do
		if command -v apk >/dev/null 2>&1 && apk info -e "$pkg" >/dev/null 2>&1; then
			apk del "$pkg" >/dev/null 2>&1 || pkg_remove_failed="$pkg_remove_failed $pkg"
		elif command -v opkg >/dev/null 2>&1 && opkg status "$pkg" 2>/dev/null | grep -q '^Status: .* installed$'; then
			opkg remove --force-removal-of-dependent-packages "$pkg" >/dev/null 2>&1 || opkg remove "$pkg" >/dev/null 2>&1 || pkg_remove_failed="$pkg_remove_failed $pkg"
		fi
	done
	if [ -n "$pkg_remove_failed" ]; then
		mg_journal "ОШИБКА удаления пакетов:$pkg_remove_failed — миграция остановлена до распаковки"
		still_reg= gone=
		for pkg in $packaged_list; do
			if nf_packaged "$pkg"; then still_reg="$still_reg $pkg"; else gone="$gone $pkg"; fi
		done
		mg_journal "фактическое состояние базы: зарегистрированы$still_reg, сняты$gone"
		die "не удалось удалить пакеты:$pkg_remove_failed. Установка остановлена до распаковки, файлы не изменены. Снятые пакеты:$gone, ещё зарегистрированные:$still_reg. Устраните причину и повторите с --migrate."
	fi
	mg_journal "пакеты удалены:$packaged_list"
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "Устанавливаю версию $NEW…"
rollback() {
	# Удаляем все файлы, которых не было до обновления. Ошибка удаления
	# не должна скрываться: иначе новая версия может остаться частично.
	ROLLBACK_ERROR=0
	if [ -f "$WORK/added.list" ]; then
		while IFS= read -r f; do
			[ -n "$f" ] || continue
			case "$f" in /*|../*|*/../*|*/..) ROLLBACK_ERROR=1; continue ;; esac
			rm -f "$ROOT/$f" 2>/dev/null || ROLLBACK_ERROR=1
			if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then ROLLBACK_ERROR=1; fi
		done < "$WORK/added.list"
	fi

	# Если старые файлы существовали, резервная копия обязательна.
	if [ -f "$WORK/backup.tar.gz" ]; then
		tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null || ROLLBACK_ERROR=1
	elif [ -s "$WORK/exist.list" ]; then
		ROLLBACK_ERROR=1
	fi

	# Проверяем результат восстановления, а не только код возврата tar.
	if [ -f "$WORK/exist.list" ]; then
		while IFS= read -r f; do
			[ -n "$f" ] || continue
			if [ ! -e "$ROOT/$f" ] && [ ! -L "$ROOT/$f" ]; then ROLLBACK_ERROR=1; fi
		done < "$WORK/exist.list"
	fi
	[ "$ROLLBACK_ERROR" -eq 0 ]
}

{ # Parse the rest before extraction replaces the running nightfall-update.
state installing 75 "Устанавливаю версию $NEW"
if ! tar -xzf "$ARCH" -C "${ROOT:-/}" || [ "$(installed)" != "$NEW" ]; then
	if rollback && [ "$(installed)" = "$OLD" ]; then
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "Ошибка установки, прежняя версия восстановлена." rolledback
	fi
	die "КРИТИЧЕСКАЯ ОШИБКА: откат не выполнен полностью. Требуется ручное восстановление." rollback_failed
fi

# --- права и регистрация ---
while IFS= read -r f; do
	case "$f" in
		usr/libexec/nightfall-*|usr/libexec/rpcd/nightfall.relay.names|etc/init.d/nightfall-collector)
			[ -L "$ROOT/$f" ] || chmod 755 "$ROOT/$f" 2>/dev/null ;;
	esac
done < "$WORK/files.list"
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread)."
	fi
fi
chmod 644 "$ROOT"/etc/nightfall-prefs.json "$ROOT"/etc/nightfall-logo.json "$ROOT"/etc/nightfall-bg.json 2>/dev/null
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	COLLECTOR_DEFAULTS_OK=1
	COLLECTOR_DEFAULTS_STARTED=0
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] || continue
		if sh "$f"; then
			[ "$f" != /etc/uci-defaults/40_nightfall-collector ] || COLLECTOR_DEFAULTS_STARTED=1
			rm -f "$f"
		else
			say "Предупреждение: не выполнен сценарий начальной настройки $f; файл оставлен для повторной попытки."
			[ "$f" != /etc/uci-defaults/40_nightfall-collector ] || COLLECTOR_DEFAULTS_OK=0
		fi
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	if [ "$COLLECTOR_DEFAULTS_OK" = 1 ]; then
		if [ "$COLLECTOR_DEFAULTS_STARTED" = 0 ]; then
			/etc/init.d/nightfall-collector restart 2>/dev/null || die "Не удалось запустить Collector"
		fi
	else
		die "Не удалось настроить Collector: исправьте причину ошибки и выполните sh /etc/uci-defaults/40_nightfall-collector. После успешной настройки служба запустится."
	fi
fi

# --- итог: версия после установки ---
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
# --- миграция: возврат сохранённого DNS Observer (не-AArch64) ---
if [ -d "$WORK/observer-keep" ]; then
	obs_restore_fail=
	find "$WORK/observer-keep" -type f 2>/dev/null | while read -r f; do
		rel=${f#"$WORK/observer-keep"/}
		mkdir -p "$ROOT/$(dirname "$rel")" 2>/dev/null
		cp -a "$f" "$ROOT/$rel" 2>/dev/null || echo "$rel" >> "$WORK/observer-failed"
	done
	[ ! -s "$WORK/observer-failed" ] || die "установка выполнена, но DNS Observer восстановлен не полностью"
fi

# --- миграция: восстановление пары Relay. Сбой здесь — ошибка, а не успех. ---
if [ "$pairing_snap" = 1 ]; then
	pairing_err=
	cp "$WORK/rpcd.pairing" "$ROOT/etc/config/rpcd" 2>/dev/null && chmod 600 "$ROOT/etc/config/rpcd" 2>/dev/null || pairing_err=rpcd
	if [ -f "$WORK/relay_names.pairing" ]; then
		cp "$WORK/relay_names.pairing" "$ROOT/etc/config/nightfall_relay_names" 2>/dev/null || pairing_err="$pairing_err relay_names"
	else
		rm -f "$ROOT/etc/config/nightfall_relay_names"
	fi
	if [ -z "$pairing_err" ] && [ -z "$ROOT" ]; then
		# restart, не reload: отозванные prerm сессии не должны пережить восстановление
		/etc/init.d/rpcd restart >/dev/null 2>&1 || pairing_err=rpc_restart
	fi
	# Верификация перед успехом: побайтовое совпадение со снапшотом, а не код возврата cp.
	if [ -z "$pairing_err" ]; then
		cmp -s "$WORK/rpcd.pairing" "$ROOT/etc/config/rpcd" 2>/dev/null || pairing_err=rpcd_mismatch
		if [ -f "$WORK/relay_names.pairing" ]; then
			cmp -s "$WORK/relay_names.pairing" "$ROOT/etc/config/nightfall_relay_names" 2>/dev/null || pairing_err="$pairing_err relay_mismatch"
		fi
	fi
	if [ -z "$pairing_err" ]; then
		mg_journal "пара Relay восстановлена и проверена"
		state installing 98 "Миграция завершена, пара Relay восстановлена"
	else
		mg_journal "ОШИБКА восстановления пары: $pairing_err"
		die "установка выполнена, но восстановление пары Relay не удалось: $pairing_err"
	fi
fi
# --- миграция: верификация служб перед рапортом об успехе ---
if [ -n "$packaged_list" ] && [ -z "$ROOT" ]; then
	svc_missing=
	for svc in nightfall-collector nightfall-bot; do
		[ ! -x "/etc/init.d/$svc" ] || /etc/init.d/$svc running >/dev/null 2>&1 || svc_missing="$svc_missing $svc"
	done
	if [ -n "$svc_missing" ]; then
		mg_journal "ОШИБКА: службы не запущены после миграции:$svc_missing"
		die "установка выполнена, но службы не запущены:$svc_missing. Проверьте logread и перезапустите вручную."
	fi
fi
if [ -n "$MG_DIR" ]; then
	echo DONE > "$MG_DIR/state" 2>/dev/null || mg_journal "ВНИМАНИЕ: не удалось записать состояние DONE"
	mg_journal "миграция завершена успешно: версия $NOW"
fi
state done 100 "Установлено: ${OLD:-—} -> $NOW"
if [ -z "$ROOT" ] && [ -z "$NF_NORELOAD" ] && [ "$pairing_snap" = 0 ]; then
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
fi
say "Готово. Установлена версия $NOW${OLD:+ (была $OLD)}."
say "Выйдите из LuCI и войдите снова (права обновляются при входе), затем Ctrl+F5."
say "На iPhone закройте приложение с экрана «Домой» и откройте заново."
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
}
