#!/bin/sh
# Nightfall installer v1
# Установка и обновление Nightfall на роутере (OpenWrt, busybox sh).
#
#   wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
#   (или curl -fsSL ... | sh)
#
# Параметры (после «| sh -s --»):
#   --migrate          перейти с APK на TAR (подробности в docs/PACKAGED-INSTALLS.md)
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

# Use the same lock in this standalone installer and in generated rollback.sh.
# Never unlink the inode used by flock. The symlink keeps older mkdir-based
# updaters out, but is not evidence that a writer is still running.
write_lock_helper() {
	cat <<'LOCK_HELPER'
update_lock() {
	if ! command -v flock >/dev/null 2>&1; then
		# Minimal images retain the old protocol for ordinary TAR updates.
		[ "$MIGRATE" = 0 ] || { echo "Для миграции требуется flock" >&2; return 1; }
		mkdir "$LOCK" 2>/dev/null || return 1
		LOCKED=mkdir
		return 0
	fi
	mkdir -p "$LOCK.guard" || return 1
	exec 9<"$LOCK.guard"
	flock -n 9 || return 1
	if [ -L "$LOCK" ]; then
		[ "$(readlink "$LOCK")" = "$LOCK.guard" ] || return 1
	else
		# An old installer may still own a real directory. Never steal it.
		[ ! -e "$LOCK" ] && ln -s "$LOCK.guard" "$LOCK" && [ -L "$LOCK" ] || return 1
	fi
	LOCKED=flock
}
update_unlock() {
	case "$LOCKED" in
		flock) rm -f "$LOCK" ;;
		mkdir) rmdir "$LOCK" ;;
	esac
}
LOCK_HELPER
}

case "${0##*/}" in
nightfall-update)
	case "$1" in
	status) if [ -f "$ST" ]; then cat "$ST"; else echo '{"state":"idle","pct":0,"msg":""}'; fi; exit 0 ;;
	start)
		UI=1
		if [ ! -e "$LOCK" ] || { [ -L "$LOCK" ] && (flock -n 9) 9<"$LOCK.guard"; }; then
			state starting 1 "Запуск"
			if command -v setsid >/dev/null 2>&1; then
				setsid sh "$0" run </dev/null >/dev/null 2>&1 &
			else
				sh "$0" run </dev/null >/dev/null 2>&1 &
			fi
		fi
		cat "$ST"; exit 0 ;;
	run) UI=1; set -- ;;
	check) UI=1; set -- --check ;;
	*) echo "Использование: $0 start|status|check|run" >&2; exit 1 ;;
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
  --no-rollback      с --migrate, без исходных APK, подтверждение в терминале
  --resume           продолжить прерванный переход без отката из локальной копии
  --lang ru|en       язык этапов установки и предупреждения
  -h, --help         эта справка
EOT
}

DOWNGRADE=0; FORCE=0; ACTIVATE=0; CHECK=0; LIST=0; MIGRATE=0; WANT=; FILE=; APKDIR=
ONEWAY=0; RESUME=0; LANGUAGE_UI=ru; STAGE=0; STOPPED=0; MUTATING=0
KIT="$ROOT/etc/nightfall-migrate"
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
	--no-rollback) ONEWAY=1 ;;
	--resume) RESUME=1 ;;
	--lang) shift; case "$1" in ru|en) LANGUAGE_UI=$1 ;; *) die "--lang ru|en" ;; esac ;;
	--apk-dir) shift; APKDIR=$1; [ -d "$APKDIR" ] || die "каталог не найден: $APKDIR" ;;
	-h|--help) usage; exit 0 ;;
	*) die "неизвестный параметр: $1 (справка: --help)" ;;
	esac
	shift
done

if [ "$RESUME" = 1 ]; then
	[ "$MIGRATE$ONEWAY$CHECK$LIST$DOWNGRADE$ACTIVATE$FORCE$FILE$WANT$APKDIR" = 0000000 ] || die "--resume используется отдельно"
	MIGRATE=1; ONEWAY=1
fi
[ "$MIGRATE" = 1 ] || [ "$ONEWAY$APKDIR" = 0 ] || die "нужен --migrate"
if [ "$MIGRATE" = 1 ]; then
	[ -z "$ROOT" ] || die "миграция недоступна с NF_ROOT"
	[ "$CHECK$LIST$DOWNGRADE" = 000 ] || die "несовместимые параметры миграции"
	[ "$ONEWAY" = 0 ] || [ -z "$APKDIR" ] || die "--no-rollback несовместим с --apk-dir"
	FORCE=1
fi

# SSH progress only. Keep rpcd JSON and redirected logs free of terminal escapes.
label() { if [ "$LANGUAGE_UI" = en ]; then printf '%s' "$2"; else printf '%s' "$1"; fi; }
progress() {
	[ "$UI" = 0 ] || return 0
	STAGE=$((STAGE + 1))
	pct=$((100 * STAGE / TOTAL))
	if [ -t 1 ] && [ "${TERM:-}" != dumb ] && [ -z "${NO_COLOR:-}" ]; then
		bar=; n=0
		while [ "$n" -lt 16 ]; do
			if [ "$n" -lt $((16 * STAGE / TOTAL)) ]; then bar="${bar}█"; else bar="${bar}░"; fi
			n=$((n + 1))
		done
		printf '\033[36m%s\033[0m %3d%%  %s/%s  \033[32m✓\033[0m %s\n' "$bar" "$pct" "$STAGE" "$TOTAL" "$(label "$1" "$2")"
	else
		printf '[%d/%d] %s  %d%%\n' "$STAGE" "$TOTAL" "$(label "$1" "$2")" "$pct"
	fi
}
confirm_migration() {
	[ -t 0 ] && [ -t 1 ] || die "Для --no-rollback нужен терминал SSH / Interactive terminal required"
	label 'ВНИМАНИЕ • Переход на TAR без отката к APK' 'WARNING • TAR migration without APK rollback'
	printf '\n%s\n' "$packaged_list"
	label 'Эти пакеты будут удалены. При сбое может потребоваться ручное восстановление или перепрошивка.' \
	      'These packages will be removed. Recovery may require manual repair or reflashing.'
	printf '\n'
	label 'Введите MIGRATE для продолжения: ' 'Type MIGRATE to continue: '
	IFS= read -r answer && [ "$answer" = MIGRATE ] || die "Отменено / Cancelled"
}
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
	if [ "$STOPPED" = 1 ] && [ "$MUTATING" = 0 ]; then
		/etc/init.d/nightfall-collector restart || echo "Проверьте nightfall-collector" >&2
	fi
	if [ "$MUTATING" = 1 ]; then
		if [ "$ONEWAY" = 1 ]; then
			echo "MUTATING • Продолжить / Resume: sh install-update.sh --resume" >&2
		else
			echo "MUTATING • Откат / Rollback: sh $KIT/rollback.sh" >&2
		fi
	fi
	finish_attempts
	rm -rf "$WORK"
	if [ "$LOCKED" != 0 ]; then update_unlock; fi
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
if [ "$LIST" = 0 ] && [ "$CHECK" = 0 ]; then
	write_lock_helper > "$WORK/lock.sh" || die "не удалось подготовить блокировку"
	. "$WORK/lock.sh"
	update_lock || { echo "Установка уже выполняется или блокировка недоступна" >&2; exit 1; }
fi

# The shell saves fd 9 while the block runs. Do not pass the lock to
# subprocesses (a surviving sleep or daemon must not block recovery).
{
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
mg_state=
if [ -e "$KIT/state" ]; then
	mg_state=$(cat "$KIT/state") || die "не удалось прочитать состояние миграции"
	case "$mg_state" in PREPARING|PREPARED|MUTATING|DONE|ROLLEDBACK) ;; *) die "неизвестное состояние миграции" ;; esac
fi
if [ "$RESUME" = 1 ]; then
	[ "$mg_state" = MUTATING ] && [ "$(cat "$KIT/mode")" = forward ] || die "нет прерванной миграции без отката"
	(cd "$KIT" && sha256sum -c forward.sha256 >/dev/null) || die "повреждён комплект продолжения миграции"
	FILE="$KIT/release.tar.gz"
	OLD=$(cat "$KIT/old-version") || die "неизвестна исходная версия"
	MUTATING=1
elif [ "$mg_state" = MUTATING ]; then
	if [ "$(cat "$KIT/mode" 2>/dev/null)" = forward ]; then
		die "прежняя миграция была прервана после начала изменений. Продолжите: sh install-update.sh --resume"
	fi
	die "прежняя миграция была прервана после начала изменений. Запустите sh /etc/nightfall-migrate/rollback.sh"
elif [ -f "$VERF" ] && ! valid_version "$OLD"; then
	die "не удалось определить установленную версию"
fi
say "$(label 'Установленная версия' 'Installed version')  ${OLD:-—}"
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
	say "$(label 'Загрузка' 'Downloading') ${TAG:-latest}…"
	if ! fetch archive "$BASE"; then
		reason=$(cat "$WORK/archive"/*/error 2>/dev/null | head -n1)
		die "не удалось скачать и проверить релиз ${TAG:-latest}. $reason"
	fi
	ARCH="$selected/nightfall-root.tar.gz"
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
packaged_list=
known_packages='luci-theme-nightfall luci-app-nightfall-monitor nightfall-dns-observer luci-i18n-nightfall-zh-cn luci-i18n-nightfall-monitor-zh-cn'
for pkg in $known_packages; do
	if [ "$pkg" = nightfall-dns-observer ] && [ "$MIGRATE" = 0 ]; then
		grep -Eq '^(\./)?usr/sbin/nightfall-dns-observer$' "$WORK/all.list" || continue
	fi
	if nf_packaged "$pkg"; then
		[ "$MIGRATE" = 1 ] || die "Пакет $pkg установлен пакетным менеджером, TAR-обновление отклонено. Обновляйте пересборкой прошивки или смените способ установки: docs/PACKAGED-INSTALLS.md"
		packaged_list="$packaged_list $pkg"
	fi
done

# Record transitions atomically. Never truncate the previous recovery marker.
mg_set() {
	printf '%s\n' "$1" > "$KIT/state.new" && mv -f "$KIT/state.new" "$KIT/state" &&
		[ "$(cat "$KIT/state")" = "$1" ] || die "не удалось записать состояние $1"
}
mg_save() {
	cp "$1" "$KIT/$2" && cmp -s "$1" "$KIT/$2" || die "не удалось сохранить $2"
}
# Read one field within the package record, independent of APK field order.
mg_field() {
	awk -v p="P:$2" -v key="$3:" '
		$0 == p {hit=1}
		index($0,key)==1 {v=substr($0,3)}
		!NF {if(hit) exit; v=""}
		END {if(hit && v!="") print v; else exit 1}' "$1"
}
mg_iso_init() {
	mg_iso=$(mktemp -d "$WORK/apk.XXXXXX") && [ -n "$mg_iso" ] &&
		mkdir -p "$mg_iso/lib" "$mg_iso/etc/apk" &&
		cp -r /lib/apk "$mg_iso/lib/apk" &&
		cp /etc/apk/world "$mg_iso/etc/apk/world" &&
		cp -r /etc/apk/keys "$mg_iso/etc/apk/keys" &&
		: > "$mg_iso/etc/apk/repositories" || die "не удалось подготовить копию базы APK"
	# apk --root reads its architecture list inside that root. OpenWrt's
	# package ABI (e.g. aarch64_cortex-a53) can differ from apk's default
	# (aarch64). Preserve the whole list for both del and offline add.
	if [ -e /etc/apk/arch ] || [ -L /etc/apk/arch ]; then
		cp /etc/apk/arch "$mg_iso/etc/apk/arch" &&
			cmp -s /etc/apk/arch "$mg_iso/etc/apk/arch" ||
			die "не удалось скопировать список архитектур /etc/apk/arch"
	fi
}
# Rehearse deletion without running scripts. Dependencies required by TAR
# must remain installed even when there will be no APK rollback.
mg_rehearse() {
	mg_iso_init
	iso_db="$mg_iso/lib/apk/db/installed"
	[ -s "$iso_db" ] || die "неподдерживаемая база APK"
	if ! apk --root "$mg_iso" --no-network --no-scripts del $packaged_list > "$WORK/plan" 2>&1; then
		sed -n '1,16p' "$WORK/plan" >&2
		die "не удалось проверить удаление APK без сети"
	fi
	awk '/^P:/{print substr($0,3)}' "$iso_db" > "$WORK/remaining" || die "ошибка чтения базы APK"
	awk '/^P:/{print substr($0,3)}' /lib/apk/db/installed > "$WORK/before" || die "ошибка чтения базы APK"
	while read -r name; do
		case " $packaged_list " in
			*" $name "*) ! grep -Fxq "$name" "$WORK/remaining" || die "APK останется установленным: $name" ;;
			*) grep -Fxq "$name" "$WORK/remaining" || die "миграция удалила бы зависимость $name. Закрепите её в apk world" ;;
		esac
	done < "$WORK/before"
}
pairing_snap=0
MG_DIR=
mg_journal() { [ -z "$MG_DIR" ] || printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null)" "$*" >> "$MG_DIR/journal.log" 2>/dev/null; }
if [ "$MIGRATE" = 1 ]; then
	[ -n "$packaged_list" ] || [ "$RESUME" = 1 ] || die "не найдены установленные APK Nightfall"
	for pkg in $packaged_list; do
		apk_db="$ROOT/lib/apk/db/installed"
		[ -f "$apk_db" ] || apk_db="$ROOT/usr/lib/apk/db/installed"
		grep -Fxq "P:$pkg" "$apk_db" || die "миграция поддерживает только APK: $pkg"
	done
	MG_DIR=$KIT
	TOTAL=7
	say "NIGHTFALL / MIGRATION     APK → TAR   •   ${OLD:-—} → $NEW"
	os=$(sed -n "s/^DISTRIB_RELEASE='\([^']*\)'/\1/p" "$ROOT/etc/openwrt_release" 2>/dev/null)
	say "OpenWrt ${os:-—}  •  $(uname -m)  •  $KIT"
	[ -z "$APKDIR" ] || say "APK  $APKDIR"
else
	TOTAL=6
	say "NIGHTFALL / INSTALLER     ${OLD:-—} → $NEW"
fi
say "────────────────────────────────────────────────────────"
progress "Архив и цифровая подпись" "Archive and signature"
progress "Версия и совместимость" "Version and compatibility"

# Keep a native Observer across the migration and subsequent TAR updates.
observer=usr/sbin/nightfall-dns-observer
keep_observer=0
case "$(uname -m)" in
	aarch64|arm64) ;;
	*) [ ! -f "$KIT/native-observer" ] || keep_observer=1 ;;
esac
if [ "$RESUME" = 1 ]; then
	for pkg in $packaged_list; do
		grep -Fxq "$pkg" "$KIT/packages" || die "состав APK изменился: $pkg"
	done
	[ ! -f "$KIT/rpcd.pairing" ] || pairing_snap=1
	[ ! -f "$KIT/native-observer" ] || keep_observer=1
	progress "Проверка комплекта продолжения" "Resume files verified"
elif [ -n "$MG_DIR" ]; then
	[ "$ONEWAY" = 0 ] || confirm_migration
	mkdir -p "$KIT" && chmod 700 "$KIT" || die "не удалось защитить $KIT"
	mg_journal "начало миграции: пакеты$packaged_list, версия $OLD -> $NEW"
	mg_set PREPARING
	free_kb=$(df -k "$KIT" | awk 'END{print $4}')
	arch_kb=$(du -k "$ARCH" | awk '{print $1}')
	need_kb=$((arch_kb * 2 + 512))
	[ -n "$arch_kb" ] && [ "$free_kb" -ge "$need_kb" ] || die "недостаточно места в $KIT"
	say "$(label 'Свободно' 'Free') ${free_kb} KiB  |  $(label 'Минимум' 'Minimum') ${need_kb} KiB"
	rm -f "$KIT"/*.pairing "$KIT/native-observer" "$KIT/rollback.sh" "$KIT/apk-world.snapshot" \
		"$KIT/forward.sha256" "$KIT/release.tar.gz" "$KIT/release.tar.gz.sig" "$KIT/extracting" || die "не удалось обновить снимки"
	keep_observer=0
	mg_save "$apk_db" apk-installed.snapshot
	if [ -f "$ROOT/etc/apk/world" ]; then mg_save "$ROOT/etc/apk/world" apk-world.snapshot; fi
	printf '%s\n' $packaged_list > "$KIT/packages" || die "не удалось сохранить список APK"
	printf '%s\n' "$NEW" > "$KIT/target-version" || die "не удалось сохранить версию TAR"
	if uci -q get rpcd.nightfall_relay_names >/dev/null 2>&1 || [ -e "$ROOT/etc/config/nightfall_relay_names" ]; then
		[ -f "$ROOT/etc/config/rpcd" ] || die "не удалось сохранить пару Relay (rpcd)"
		mg_save "$ROOT/etc/config/rpcd" rpcd.pairing
		pairing_snap=1
		if [ -f "$ROOT/etc/config/nightfall_relay_names" ]; then
			mg_save "$ROOT/etc/config/nightfall_relay_names" relay_names.pairing
		fi
	fi
	case " $packaged_list " in
		*" nightfall-dns-observer "*)
			case "$(uname -m)" in
				aarch64|arm64) grep -Eq '^(\./)?usr/sbin/nightfall-dns-observer$' "$WORK/all.list" || keep_observer=1 ;;
				*) keep_observer=1 ;;
			esac
			[ "$keep_observer" = 0 ] || mg_save "$ROOT/$observer" native-observer ;;
	esac
	if [ "$ONEWAY" = 1 ]; then
		echo forward > "$KIT/mode" && echo "$OLD" > "$KIT/old-version" || die "ошибка записи режима"
		mg_save "$ARCH" release.tar.gz
		mg_save "$ARCH.sig" release.tar.gz.sig
		(cd "$KIT" && sha256sum mode old-version packages release.tar.gz release.tar.gz.sig > forward.sha256 &&
			for f in rpcd.pairing relay_names.pairing native-observer; do
				[ ! -f "$f" ] || sha256sum "$f" >> forward.sha256 || exit 1
			done) || die "не удалось сохранить контрольные суммы"
		progress "Подписанный TAR сохранён • без отката" "Signed TAR saved • no APK rollback"
	else
		echo rollback > "$KIT/mode" || die "ошибка записи режима"
	fi
fi
if [ -n "$packaged_list" ] && [ -z "$ROOT" ]; then mg_rehearse; fi

if [ -n "$MG_DIR" ] && [ "$ONEWAY" = 0 ]; then
	# Revalidate cached packages against today's installed database.
	mkdir -p "$KIT/apks" || die "не удалось подготовить каталог APK"
	cache=
	if [ "$mg_state" = PREPARED ] && [ -s "$KIT/apks/manifest" ]; then
		sha256sum -c "$KIT/apks/manifest" >/dev/null || die "повреждён комплект APK"
		cache="$WORK/cache"
		mkdir "$cache" && cp "$KIT/apks/"*.apk "$cache/" || die "не удалось прочитать комплект APK"
		mg_journal "оригиналы используются повторно после сверки"
	fi
	rm -f "$KIT/apks/"*.apk || die "не удалось обновить комплект APK"
	: > "$KIT/apks/manifest" || die "не удалось подготовить манифест"
	mg_missing=
	for pkg in $packaged_list; do
		inst_ver=$(mg_field "$apk_db" "$pkg" V) || die "неизвестная версия $pkg"
		inst_arch=$(mg_field "$apk_db" "$pkg" A) || die "неизвестная архитектура $pkg"
		inst_c=$(mg_field "$apk_db" "$pkg" C)
		[ -n "$ROOT$inst_c" ] || die "неизвестный идентификатор $pkg"
		cand=
		if [ -n "$cache" ] && [ -s "$cache/$pkg-$inst_ver.apk" ]; then
			cand="$cache/$pkg-$inst_ver.apk"
			mg_journal "$pkg: оригинал уже в проверенном recovery kit"
		fi
		if [ -z "$cand" ] && [ -n "$APKDIR" ]; then
			for a in "$APKDIR"/*.apk; do
				[ -f "$a" ] || continue
				av=$(apk adbdump "$a" 2>/dev/null | sed -n 's/^  version: //p' | head -1)
				an=$(apk adbdump "$a" 2>/dev/null | sed -n 's/^  name: //p' | head -1)
				[ "$an" = "$pkg" ] && [ "$av" = "$inst_ver" ] && { cand=$a; break; }
			done
		fi
		if [ -z "$cand" ] && [ -z "$ROOT" ]; then
			fetch_dir=$(mktemp -d "$WORK/fetch.XXXXXX") || die "ошибка каталога APK"
			if apk fetch --from repositories -o "$fetch_dir" "$pkg><$inst_c" >/dev/null 2>&1; then
				for a in "$fetch_dir/"*.apk; do [ ! -s "$a" ] || cand=$a; done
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
		f="$KIT/apks/$pkg-$inst_ver.apk"
		mg_save "$cand" "apks/$pkg-$inst_ver.apk"
		if [ -z "$ROOT" ]; then
			apk verify "$f" >/dev/null 2>&1 || die "не подтверждена подпись $pkg"
		fi
		sha256sum "$f" >> "$KIT/apks/manifest" || die "ошибка записи манифеста"
		say "  $pkg   $inst_ver   $inst_arch"
	done
	if [ -n "$mg_missing" ]; then
		mg_journal "ОТКАЗ: нет верифицированных оригиналов:$mg_missing"
		die "миграция отклонена: нет верифицированных исходных пакетов для отката:$mg_missing. Положите оригинальные .apk в каталог и повторите с --apk-dir, либо настройте фид с ними."
	fi
	# Replay installation on the post-removal database. A stale record
	# cannot validate a failed add, even for an identical name and version.
	if [ -z "$ROOT" ]; then
		# The isolated root has no feed index. Permit local APKs while still
		# requiring trusted signatures and the original installed C: values.
		apk --root "$mg_iso" --no-network --no-scripts add --force-non-repository --force-overwrite "$KIT/apks/"*.apk \
			> "$WORK/reinstall" 2>&1 || die "миграция отклонена: офлайн-откат невозможен"
		for pkg in $packaged_list; do
			want_c=$(mg_field "$apk_db" "$pkg" C) && got_c=$(mg_field "$iso_db" "$pkg" C) &&
				[ "$want_c" = "$got_c" ] || die "оригинал $pkg не совпадает с установленным APK"
		done
	fi
	progress "Оригиналы и офлайн-откат" "Original APKs and offline rollback"
	{
		echo '#!/bin/sh'
		echo "MG_DIR='$KIT'"
		echo "ROOTP='$ROOT'"
		write_lock_helper || die "не удалось сохранить блокировку для отката"
		cat <<'ROLLBACK'
set -eu
cd "$MG_DIR/apks"
LOCK=${NF_TMP:-/tmp}/nightfall-update.lock
MIGRATE=1
update_lock || { echo "Установка уже выполняется или блокировка недоступна" >&2; exit 1; }
trap update_unlock EXIT
{
[ "$(cat ../mode)" = rollback ] || exit 1
case "$(cat ../state)" in
	MUTATING) ;;
	DONE)
		current=$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOTP/www/luci-static/nightfall/version.json")
		[ "$current" = "$(cat ../target-version)" ] || { echo "Версия TAR изменилась. Откат отменён." >&2; exit 1; } ;;
	*) exit 1 ;;
esac
echo "1/5  Проверка комплекта"
sha256sum -c manifest
sha256sum -c ../backup.sha256
# Pass exactly the covered APKs, never extra files from this directory.
set --
while read -r hash file; do set -- "$@" "$file"; done < manifest
[ "$#" -gt 0 ]
echo MUTATING > ../state.new && mv ../state.new ../state || exit 1
sync
echo "2/5  Снятие файлов TAR"
if [ -f ../extracting ]; then
	while IFS= read -r f; do
		case "$f" in etc/config/*) continue ;; /*|../*|*/../*|*/..|'') exit 1 ;; esac
		rm -f "$ROOTP/$f"
	done < ../tar-files.list
	rm ../extracting
fi
echo "3/5  Восстановление APK без сети"
apk --no-network add --force-non-repository --force-overwrite "$@"
while read -r pkg; do apk info -e "$pkg" >/dev/null; done < ../packages
echo "4/5  Восстановление world, Relay и служб"
world="$ROOTP/etc/apk/world"
if [ -f ../apk-world.snapshot ]; then
	awk 'FILENAME==ARGV[1] {pkg[$0]=1;next}
	     {name=$0; sub(/[@<>=~].*/, "", name)}
	     FILENAME==ARGV[2] {if (!(name in pkg)) print;next}
	     name in pkg' ../packages "$world" ../apk-world.snapshot > "$world.nightfall"
	mv "$world.nightfall" "$world"
fi
[ ! -f ../rpcd.pairing ] || cp ../rpcd.pairing "$ROOTP/etc/config/rpcd"
[ ! -f ../relay_names.pairing ] || cp ../relay_names.pairing "$ROOTP/etc/config/nightfall_relay_names"
if [ -z "$ROOTP" ]; then
	for svc in rpcd nightfall-collector nightfall-bot; do
		[ -x "/etc/init.d/$svc" ] || continue
		/etc/init.d/"$svc" restart
		/etc/init.d/"$svc" running
	done
fi
echo ROLLEDBACK > ../state.new
mv ../state.new ../state
echo "5/5  Откат завершён"
} 9>&-
ROLLBACK
	} > "$KIT/rollback.sh" && chmod 700 "$KIT/rollback.sh" || die "не удалось создать rollback.sh"
fi
state installing 65 "Сохраняю копию текущих файлов"

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	if [ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop; then
		STOPPED=1
	elif [ -x /etc/init.d/nightfall-collector ]; then
		die "не удалось остановить Collector"
	fi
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
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list" || die "ошибка списка TAR"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then
		echo "$f" >> "$WORK/exist.list" || die "не удалось записать список резервной копии"
	else
		echo "$f" >> "$WORK/added.list" || die "не удалось записать список новых файлов"
	fi
done < "$WORK/files.list"
if [ -s "$WORK/exist.list" ]; then
	tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null ||
		die "не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена"
fi

if [ -n "$MG_DIR" ]; then
	if [ "$RESUME" = 0 ]; then
		mg_save "$WORK/files.list" tar-files.list
		if [ -s "$WORK/backup.tar.gz" ]; then mg_save "$WORK/backup.tar.gz" previous.tar.gz; fi
		# Check overlay space again after staging the persistent copies.
		free_kb=$(df -k "$KIT" | awk 'END{print $4}')
		[ "$free_kb" -ge "$need_kb" ] || die "после резервирования недостаточно места для TAR"
		if [ "$ONEWAY" = 0 ]; then
			sha256sum "$KIT/tar-files.list" "$KIT/target-version" "$KIT/packages" "$KIT/apks/manifest" > "$KIT/backup.sha256" || die "ошибка манифеста"
			for f in rpcd.pairing relay_names.pairing apk-world.snapshot; do
				[ ! -f "$KIT/$f" ] || sha256sum "$KIT/$f" >> "$KIT/backup.sha256" || die "ошибка манифеста"
			done
		fi
		mg_set PREPARED
		sync || die "не удалось сохранить комплект восстановления"
		mg_set MUTATING
		MUTATING=1
		sync || die "не удалось сохранить состояние миграции"
	fi
	progress "Комплект восстановления" "Recovery files ready"
	mg_journal "MUTATING: удаление APK$packaged_list"
	if [ -n "$packaged_list" ]; then
		# Use the same transaction that was rehearsed. Verify registration
		# independently: apk del can succeed while a dependency remains.
		pkg_remove_failed=
		apk --no-network del $packaged_list > "$WORK/remove.log" 2>&1 || pkg_remove_failed=1
		still_reg= gone=
		for pkg in $packaged_list; do
			if nf_packaged "$pkg" || grep -Fxq "P:$pkg" "$apk_db"; then
				still_reg="$still_reg $pkg"
			else
				gone="$gone $pkg"
			fi
		done
		if [ -n "$pkg_remove_failed$still_reg" ] || [ ! -r "$apk_db" ]; then
			mg_journal "сняты$gone, зарегистрированы$still_reg"
			die "не удалось удалить пакеты. Снятые пакеты:$gone, ещё зарегистрированные:$still_reg"
		fi
	fi
	progress "Снятие APK" "APK ownership removed"
	: > "$KIT/extracting" || die "ошибка записи этапа TAR"
	sync || die "не удалось сохранить этап установки"
else
	progress "Резервная копия" "File backup"
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "$(label 'Устанавливаю версию' 'Installing') $NEW…"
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
	[ -z "$MG_DIR" ] || die "распаковка TAR прервана, требуется восстановление"
	if rollback && [ "$(installed)" = "$OLD" ]; then
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "Ошибка установки, прежняя версия восстановлена." rolledback
	fi
	die "КРИТИЧЕСКАЯ ОШИБКА: откат не выполнен полностью. Требуется ручное восстановление." rollback_failed
fi
if [ "$keep_observer" = 1 ]; then
	cp -p "$KIT/native-observer" "$ROOT/$observer" && chmod 755 "$ROOT/$observer" ||
		die "не удалось вернуть DNS Observer"
fi
progress "Установка TAR" "TAR installed"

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
[ -n "$MG_DIR" ] || progress "Запуск служб" "Service setup"
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "после установки версия ${NOW:-не определена}, ожидалась $NEW. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force."
fi
# --- миграция: восстановление пары Relay. Сбой здесь — ошибка, а не успех. ---
if [ "$pairing_snap" = 1 ]; then
	pairing_err=
	cp "$KIT/rpcd.pairing" "$ROOT/etc/config/rpcd" 2>/dev/null && chmod 600 "$ROOT/etc/config/rpcd" 2>/dev/null || pairing_err=rpcd
	if [ -f "$KIT/relay_names.pairing" ]; then
		cp "$KIT/relay_names.pairing" "$ROOT/etc/config/nightfall_relay_names" 2>/dev/null || pairing_err="$pairing_err relay_names"
	else
		rm -f "$ROOT/etc/config/nightfall_relay_names"
	fi
	if [ -z "$pairing_err" ] && [ -z "$ROOT" ]; then
		# restart, не reload: отозванные prerm сессии не должны пережить восстановление
		/etc/init.d/rpcd restart >/dev/null 2>&1 || pairing_err=rpc_restart
	fi
	# Верификация перед успехом: побайтовое совпадение со снапшотом, а не код возврата cp.
	if [ -z "$pairing_err" ]; then
		cmp -s "$KIT/rpcd.pairing" "$ROOT/etc/config/rpcd" 2>/dev/null || pairing_err=rpcd_mismatch
		if [ -f "$KIT/relay_names.pairing" ]; then
			cmp -s "$KIT/relay_names.pairing" "$ROOT/etc/config/nightfall_relay_names" 2>/dev/null || pairing_err="$pairing_err relay_mismatch"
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
if [ -n "$MG_DIR" ] && [ -z "$ROOT" ]; then
	svc_missing=
	for svc in nightfall-collector nightfall-bot; do
		[ ! -x "/etc/init.d/$svc" ] || /etc/init.d/$svc running >/dev/null 2>&1 || svc_missing="$svc_missing $svc"
	done
	if [ -n "$svc_missing" ]; then
		mg_journal "ОШИБКА: службы не запущены после миграции:$svc_missing"
		die "установка выполнена, но службы не запущены:$svc_missing. Проверьте logread и перезапустите вручную."
	fi
fi
STOPPED=0
if [ -z "$ROOT" ] && [ -z "$NF_NORELOAD" ] && [ "$pairing_snap" = 0 ]; then
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null || die "не удалось запустить rpcd"
fi
if [ -n "$MG_DIR" ]; then
	mg_set DONE
	MUTATING=0
	mg_journal "миграция завершена успешно: версия $NOW"
	say "$(label 'Журнал' 'Log')  $KIT/journal.log"
fi
progress "Итоговая проверка" "Final verification"
say "────────────────────────────────────────────────────────"
state done 100 "Установлено: ${OLD:-—} -> $NOW"
say "✓ $(label 'Готово. Установлена версия' 'Installed') $NOW${OLD:+ ($(label 'была' 'previously') $OLD)}"
say "$(label 'ПК • Войдите в LuCI заново, затем нажмите Ctrl+F5.' 'Desktop • Sign in to LuCI again, then press Ctrl+F5.')"
say "$(label 'Телефон • Закройте и заново откройте страницу или веб-приложение.' 'Mobile • Reopen the page or web app.')"
[ -z "$OLD" ] && say "Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate)."
exit 0
}
} 9>&-
