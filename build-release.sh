#!/bin/sh
# Собирает dist/nightfall-root.tar.gz — файлы, которые install.sh/install-update.sh раскладывают по роутеру.
# Запуск из корня репозитория: VERSION=v1.29.1 PO2LMO=/path/to/po2lmo sh build-release.sh
set -eu
cd "$(dirname "$0")"
sh luci-theme-nightfall/modules/build.sh || exit 1
sh luci-app-nightfall-monitor/modules/build.sh || exit 1
VERSION=${VERSION:-}
OUT=$(pwd)/dist
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT

for pkg in luci-theme-nightfall luci-app-nightfall-monitor; do
	[ -d "$pkg/htdocs" ] && { mkdir -p "$STAGE/www"; cp -a "$pkg/htdocs/." "$STAGE/www/"; }
	[ -d "$pkg/root" ]   && cp -a "$pkg/root/." "$STAGE/"
	[ -d "$pkg/ucode" ]  && { mkdir -p "$STAGE/usr/share/ucode/luci"; cp -a "$pkg/ucode/." "$STAGE/usr/share/ucode/luci/"; }
done

# Only the explicit hardware trial ships the optional, disabled diagnostic service.
case "${VERSION#v}" in
	1.34.0-test.3)
		for f in tools/test-watch/init tools/test-watch/watch; do sh -n "$f"; done
		install -m 755 tools/test-watch/init "$STAGE/etc/init.d/nightfall-watch"
		install -m 755 tools/test-watch/watch "$STAGE/usr/libexec/nightfall-watch"
		;;
esac

# Ship the license with the distributed code, including the static runtime notice.
licenses="$STAGE/usr/share/nightfall/licenses"
mkdir -p "$licenses"
printf 'nightfall-tar-v1\n' > "$STAGE/usr/share/nightfall/tar-managed"
cp LICENSE NOTICE LICENSES/musl-COPYRIGHT "$licenses/"

# The universal root archive may carry the optional static AArch64 Observer binary.
# Non-AArch64 routers keep working: collector init checks the runtime architecture.
if [ -n "${DNS_OBSERVER_BIN:-}" ]; then
	[ -s "$DNS_OBSERVER_BIN" ] || { echo "ОШИБКА: DNS_OBSERVER_BIN не найден или пуст." >&2; exit 1; }
	mkdir -p "$STAGE/usr/sbin"
	cp "$DNS_OBSERVER_BIN" "$STAGE/usr/sbin/nightfall-dns-observer"
	chmod 755 "$STAGE/usr/sbin/nightfall-dns-observer"
	digest=$(sha256sum "$STAGE/usr/sbin/nightfall-dns-observer")
	printf '%s\n' "${digest%% *}" > "$STAGE/usr/share/nightfall/observer-bundled.sha256"
fi

# В исходном дереве уже есть семь штатных symlink. cp -a переносит их в staging,
# поэтому нельзя повторно вызывать ln -s поверх этих путей. Если ссылки отсутствуют
# (например, после нестандартной выгрузки исходников), создаём их; чужие пути не затираем.
ensure_symlink() {
	target=$1
	link=$2

	if [ "$target" = "nightfall" ] && [ ! -d "$(dirname "$link")/$target" ]; then
		echo "ОШИБКА: отсутствует целевой каталог темы для ссылки $link." >&2
		exit 1
	fi

	if [ -L "$link" ]; then
		actual=$(readlink "$link") || {
			echo "ОШИБКА: не удалось прочитать symlink: $link" >&2
			exit 1
		}
		[ "$actual" = "$target" ] || {
			echo "ОШИБКА: symlink $link указывает на '$actual', ожидалось '$target'; путь не изменён." >&2
			exit 1
		}
		return 0
	fi

	if [ -e "$link" ]; then
		echo "ОШИБКА: путь $link уже существует и не является symlink; путь не изменён." >&2
		exit 1
	fi

	mkdir -p "$(dirname "$link")"
	ln -s "$target" "$link"
}

ensure_symlink nightfall "$STAGE/www/luci-static/nightfall-light"
ensure_symlink nightfall "$STAGE/www/luci-static/nightfall-dark"
ensure_symlink nightfall "$STAGE/usr/share/ucode/luci/template/themes/nightfall-light"
ensure_symlink nightfall "$STAGE/usr/share/ucode/luci/template/themes/nightfall-dark"
ensure_symlink /etc/nightfall-prefs.json "$STAGE/www/luci-static/nightfall/prefs.json"
ensure_symlink /etc/nightfall-logo.json "$STAGE/www/luci-static/nightfall/logo.json"
ensure_symlink /etc/nightfall-bg.json "$STAGE/www/luci-static/nightfall/bg.json"

# LuCI использует скомпилированные LMO-каталоги, а не исходные .po.
# Для zh_Hans alias в LuCI — zh-cn; имена выходных файлов соответствуют
# luci.mk: <basename>.<language-alias>.lmo.
PO2LMO=${PO2LMO:-po2lmo}
I18N_COUNT=0
HAS_ZH=0
for pkg in luci-theme-nightfall luci-app-nightfall-monitor; do
	for po in "$pkg"/po/zh_Hans/*.po "$pkg"/po/en/*.po; do
		[ -f "$po" ] || continue
		command -v "$PO2LMO" >/dev/null 2>&1 || {
			echo "ОШИБКА: найден перевод $po, но po2lmo не найден. Выполните: PO2LMO=\$(sh tools/prepare-po2lmo.sh) sh build-release.sh" >&2
			exit 1
		}
		mkdir -p "$STAGE/usr/lib/lua/luci/i18n"
		name=$(basename "$po" .po)
		case "$po" in
			*/zh_Hans/*) lang=zh-cn; HAS_ZH=1 ;;
			*/en/*) lang=en ;;
		esac
		"$PO2LMO" "$po" "$STAGE/usr/lib/lua/luci/i18n/$name.$lang.lmo"
		[ -s "$STAGE/usr/lib/lua/luci/i18n/$name.$lang.lmo" ] || {
			echo "ОШИБКА: po2lmo не создал каталог перевода для $po." >&2
			exit 1
		}
		I18N_COUNT=$((I18N_COUNT + 1))
	done
done

if [ "$HAS_ZH" = 1 ]; then
	mkdir -p "$STAGE/etc/uci-defaults"
	cat > "$STAGE/etc/uci-defaults/41_luci-i18n-nightfall-zh-cn" <<'EOF'
#!/bin/sh
uci -q set luci.languages.zh_cn='简体中文 (Simplified Chinese)' || exit 1
uci -q commit luci || exit 1
EOF
fi

# Версия темы для страницы «О теме»: из тега релиза (VERSION=v1.0.4), сборка = сегодняшняя дата.
V=${VERSION#v}
[ -n "$V" ] && printf '{ "version": "%s", "build": "%s" }\n' "$V" "$(date -u +%Y%m%d)" > "$STAGE/www/luci-static/nightfall/version.json"
# Версия кэша ассетов в header.ut (?v=…): после обновления браузер не держит старые CSS и JS.
H="$STAGE/usr/share/ucode/luci/template/themes/nightfall/header.ut"
[ -n "$V" ] && [ -f "$H" ] && sed -i -E "s/[0-9]{8}[a-z]/$V/g" "$H"
# История изменений: тема показывает её после обновления.
# Синхронизируем копию в htdocs: OpenWrt/APK упаковывает её напрямую через luci.mk.
[ -f CHANGELOG.md ] && cp CHANGELOG.md luci-theme-nightfall/htdocs/luci-static/nightfall/CHANGELOG.md
[ -f CHANGELOG.md ] && cp CHANGELOG.md "$STAGE/www/luci-static/nightfall/CHANGELOG.md"
# Only staged package files. Never follow the symlinks into /etc.
# A private checkout (umask 077) must produce the same public payload as CI.
find "$STAGE" -type f -exec chmod 644 {} +
chmod 755 "$STAGE"/usr/libexec/nightfall-* "$STAGE"/etc/init.d/nightfall-* "$STAGE"/etc/uci-defaults/*
chmod 755 "$STAGE/usr/libexec/rpcd/nightfall.relay.names"
if [ -n "${DNS_OBSERVER_BIN:-}" ]; then chmod 755 "$STAGE/usr/sbin/nightfall-dns-observer"; fi
sh -n "$STAGE/usr/libexec/rpcd/nightfall.relay.names"

# Reject incomplete staging trees before creating a release archive.
for f in "$STAGE"/usr/libexec/nightfall-* "$STAGE"/etc/init.d/nightfall-collector; do
	[ -f "$f" ] || continue
	[ -s "$f" ] || { echo "ОШИБКА: пустой обязательный скрипт: $f" >&2; exit 1; }
	sh -n "$f" || { echo "ОШИБКА: повреждённый shell-скрипт: $f" >&2; exit 1; }
done
[ -s "$STAGE/usr/libexec/nightfall-collector" ] || { echo "ОШИБКА: отсутствует nightfall-collector." >&2; exit 1; }

mkdir -p "$OUT"
# BusyBox tar as root applies directory modes even to existing /, /etc and
# /usr. Ship leaf entries only. Never fall back to archiving the entire tree.
list=$(mktemp)
trap 'rm -rf "$STAGE"; rm -f "$list"' EXIT
(cd "$STAGE" && find . ! -type d -print) > "$list"
tar --owner=0 --group=0 --numeric-owner -czf "$OUT/nightfall-root.tar.gz" -C "$STAGE" -T "$list" 2>/dev/null \
	|| tar -czf "$OUT/nightfall-root.tar.gz" -C "$STAGE" -T "$list"
tar -tvzf "$OUT/nightfall-root.tar.gz" > "$list"
LC_ALL=C awk '$1 !~ /^l/ && $1 != "-rw-r--r--" && $1 != "-rwxr-xr-x" {print "Unsafe TAR entry:",$0; bad=1} END{exit (bad || !NR)}' "$list"
( cd "$OUT" && sha256sum nightfall-root.tar.gz > nightfall-root.tar.gz.sha256 )
echo "Готово: $OUT/nightfall-root.tar.gz (+ .sha256); LMO каталогов: $I18N_COUNT"
