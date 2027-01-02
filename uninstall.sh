#!/bin/sh
# Удаление Nightfall с роутера (OpenWrt, busybox sh). Запускать прямо на роутере:
#
#   wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/uninstall.sh | sh
#   (или curl -fsSL ... | sh)
#
# По умолчанию: возвращает стандартную тему и полностью убирает Nightfall: тему, «Монитор ресурсов»,
# Telegram-бота, сборщик истории, пункты меню (в том числе «Nightfall: все элементы»), права rpcd,
# записи в настройках LuCI и кэш. Ваши НАСТРОЙКИ и данные (/etc/nightfall-*) остаются, чтобы при
# повторной установке всё вернулось.
#
# Параметры (после «| sh -s --»):
#   --theme-only   только вернуть стандартную тему, файлы не трогать
#   --wipe         удалить всё, включая настройки, списки устройств, журнал и токен бота
#   --purge        то же, что без параметров (оставлено для совместимости)
#   -h, --help     эта справка
#
# Для тестов: NF_ROOT (корень вместо /).

ROOT=${NF_ROOT:-}
THEME_ONLY=0; WIPE=0
for a in "$@"; do
	case "$a" in
	--theme-only) THEME_ONLY=1 ;;
	--wipe|--all) WIPE=1 ;;
	--purge) ;;
	-h|--help)
		cat <<'EOT'
Удаление Nightfall: wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/uninstall.sh | sh
Параметры (после «| sh -s --»):
  --theme-only   только вернуть стандартную тему, файлы не трогать
  --wipe         удалить всё, включая настройки, списки устройств, журнал и токен бота
  --purge        то же, что без параметров (для совместимости)
  -h, --help     эта справка
Без параметров: тема, монитор, бот, меню, права и кэш удаляются, ваши настройки (/etc/nightfall-*) остаются.
EOT
		exit 0 ;;
	*) echo "ОШИБКА: неизвестный параметр: $a (справка: --help)" >&2; exit 2 ;;
	esac
done
has() { command -v "$1" >/dev/null 2>&1; }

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
if [ "$THEME_ONLY" = 0 ] && { nf_packaged luci-theme-nightfall || nf_packaged luci-app-nightfall-monitor; }; then
	echo "Удалите установленные пакеты Nightfall через пакетный менеджер." >&2
	exit 1
fi

# Restore DNS before touching LuCI or deleting anything. Never let a
# legacy helper remove the snapshot after a failed UCI commit.
restore_dns_before_uninstall() {
	if [ ! -e "$1" ] && [ ! -L "$1" ]; then
		# Also protect upgrades from versions which did not preserve the snapshot.
		# Do not call a legacy disable: it would delete unrelated DNS settings.
		dns_changes=$("${NF_UCI:-uci}" -q changes dhcp) && [ -z "$dns_changes" ] || {
			echo "ОШИБКА: проверьте настройки dhcp и примените или отмените ожидающие изменения." >&2
			return 1
		}
		dns_log=$("${NF_UCI:-uci}" -q get 'dhcp.@dnsmasq[0].logfacility')
		[ "$dns_log" = "${NF_DNSLOG:-/tmp/nightfall-dns.log}" ] || return 0
		echo "ОШИБКА: нет копии dnsmasq. Смените logfacility с журнала Nightfall и перезапустите dnsmasq." >&2
		return 1
	fi
	if [ "$("$2" dns-restore-version 2>/dev/null)" != 1 ]; then
		echo "ОШИБКА: сначала обновите Nightfall до версии с безопасным восстановлением DNS. Резервная копия сохранена." >&2
		return 1
	fi
	dns_result=$("$2" disable 2>/dev/null) &&
		[ "$dns_result" = '{"ok":true}' ] && return 0
	echo "ОШИБКА: не удалось восстановить настройки dnsmasq. Файлы Nightfall и резервная копия сохранены." >&2
	return 1
}
if [ "$THEME_ONLY" = 0 ] && [ -z "$ROOT" ]; then
	restore_dns_before_uninstall /etc/nightfall-apps.prev /usr/libexec/nightfall-apps || exit 1
	# Revoke the dedicated RPC-only credential before removing its ACL/plugin.
	# An externally created or modified login is not ours to delete.
	if [ -x /usr/libexec/nightfall-relay-names-setup ] &&
	   { [ -e /etc/config/nightfall_relay_names ] || uci -q get rpcd.nightfall_relay_names >/dev/null 2>&1; }; then
		/usr/libexec/nightfall-relay-names-setup disable || {
			echo "ОШИБКА: сначала безопасно отключите связь имён Relay; удаление остановлено." >&2; exit 1;
		}
	fi
fi

# 1. вернуть стандартную тему, если сейчас выбрана Nightfall
if has uci && [ -z "$ROOT" ]; then
	cur=$(uci -q get luci.main.mediaurlbase)
	case "$cur" in
	*[Nn]ightfall*|"")
		if [ -d /www/luci-static/bootstrap ]; then
			new=/luci-static/bootstrap
		else
			new=$(uci -q show luci.themes | grep -v -i nightfall | sed -n "s/.*='\(\/luci-static\/[^']*\)'.*/\1/p" | head -n1)
		fi
		if [ -n "$new" ]; then
			uci set luci.main.mediaurlbase="$new" && uci commit luci && echo "Тема переключена на $new"
		else
			echo "Внимание: другой темы не нашлось, выберите её в «Система → Система → Язык и стиль»."
		fi ;;
	*) echo "Сейчас выбрана не Nightfall ($cur), тему не меняю." ;;
	esac
fi

if [ "$THEME_ONLY" = 0 ]; then
	# 2. вернуть системные изменения (dnsmasq/sysctl учёта по приложениям, правила блокировки)
	if [ -z "$ROOT" ]; then
		has nft && nft delete table inet nightfall 2>/dev/null
		# 3. остановить сборщик и бота (в том числе процессы вне procd)
		if [ -x /etc/init.d/nightfall-watch ]; then
			/etc/init.d/nightfall-watch disable 2>/dev/null
			/etc/init.d/nightfall-watch stop 2>/dev/null
		fi
		if [ -x /etc/init.d/nightfall-collector ]; then
			/etc/init.d/nightfall-collector stop 2>/dev/null
			/etc/init.d/nightfall-collector disable 2>/dev/null
		fi
		for p in /proc/[0-9]*; do
			pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
			cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
			case "$cmd" in
				'/bin/sh /usr/libexec/nightfall-collector '*|'sh /usr/libexec/nightfall-collector '*|'/bin/sh /usr/libexec/nightfall-bot '*|'sh /usr/libexec/nightfall-bot '*)
					kill "$pid" 2>/dev/null ;;
			esac
		done
	fi

	# 4. Only package-owned files, never all helpers beginning with "nightfall-".
	remove_owned() {
		dir=$1; shift
		for name in "$@"; do rm -f "$ROOT/$dir/$name"; done
		case "$dir" in */nightfall|*/nightfall/*) rmdir "$ROOT/$dir" 2>/dev/null || : ;; esac
	}
	# A standalone Observer package must survive theme removal. A matching
	# archive marker prevents deleting somebody else's manually installed binary.
	obs="$ROOT/usr/sbin/nightfall-dns-observer"
	marker="$ROOT/usr/share/nightfall/observer-bundled.sha256"
	if [ -f "$marker" ] && [ -f "$obs" ]; then
		package_owner=0
		nf_packaged nightfall-dns-observer && package_owner=1
		if [ -z "$ROOT" ]; then
			if has apk && { apk info -e nightfall-dns-observer >/dev/null 2>&1 || apk info -W /usr/sbin/nightfall-dns-observer >/dev/null 2>&1; }; then package_owner=1; fi
			if has opkg && [ -n "$(opkg search /usr/sbin/nightfall-dns-observer 2>/dev/null)" ]; then package_owner=1; fi
		fi
		actual=$(sha256sum "$obs" 2>/dev/null) || actual=
		[ "$package_owner" = 0 ] && [ -n "$actual" ] && [ "${actual%% *}" = "$(cat "$marker")" ] && rm -f "$obs"
	fi
	remove_owned usr/share/ucode/luci/template/themes/nightfall footer.ut header.ut sysauth.ut
	remove_owned usr/share/ucode/luci/template/themes nightfall-dark nightfall-light
	remove_owned usr/lib/lua/luci/i18n nightfall-monitor.zh-cn.lmo nightfall.zh-cn.lmo nightfall-monitor.en.lmo nightfall.en.lmo
	remove_owned www/luci-static/resources/view/nightfall devices.js gallery.js login.js monitor.js
	remove_owned usr/share/luci/menu.d luci-app-nightfall-monitor.json luci-theme-nightfall.json
	remove_owned usr/share/nightfall/licenses LICENSE NOTICE musl-COPYRIGHT
	remove_owned usr/share/nightfall/widgets status.html
	remove_owned usr/share/rpcd/acl.d luci-app-nightfall-monitor.json nightfall-relay-names.json nightfall-login-admin.json
	remove_owned usr/share/rpcd/ucode nightfall-login
	remove_owned usr/share/ucode/luci nightfall-login-policy.uc
	remove_owned usr/libexec/rpcd nightfall.relay.names
	remove_owned www/luci-static/nightfall/backgrounds aurora-waves.css dots.css flat.css fogmount-underwater-live.css garland-rainglass-forest.css grid.css mesh-drift-neon.css rain-tod-weather.css scenes.css stars.css sunset-ocean.css vicecoast.webp
	remove_owned www/luci-static/nightfall/icons alias.svg alias_disabled.svg amneziawg.svg bridge.svg bridge_disabled.svg ethernet.svg ethernet_disabled.svg port_down.svg port_pse_down.svg port_pse_up.svg port_up.svg signal-000-000.svg signal-000-025.svg signal-025-050.svg signal-050-075.svg signal-075-100.svg signal-none.svg switch.svg switch_disabled.svg tunnel.svg tunnel_disabled.svg vlan.svg vlan_disabled.svg vrf.svg vrf_disabled.svg wifi.svg wifi_disabled.svg wireguard.svg wireguard_disabled.svg
	remove_owned www/luci-static/nightfall/seasons aurora.js autumn.js fogmount.js landscape.js loader.js rain.js spring.js stars.js summer.js sunset-ocean.js underwater.js winter-landscape.js winter.js worlds.js
	remove_owned www/luci-static/nightfall/splash 1125x2436-d.png 1125x2436-l.png 1170x2532-d.png 1170x2532-l.png 1179x2556-d.png 1179x2556-l.png 1206x2622-d.png 1206x2622-l.png 1242x2688-d.png 1242x2688-l.png 1284x2778-d.png 1284x2778-l.png 1290x2796-d.png 1290x2796-l.png 1320x2868-d.png 1320x2868-l.png 750x1334-d.png 750x1334-l.png 828x1792-d.png 828x1792-l.png
	remove_owned etc/hotplug.d/dhcp 95-nightfall-access
	remove_owned lib/upgrade/keep.d nightfall-monitor nightfall-relay-names nightfall-login-page
	remove_owned usr/share/nightfall apps.list nightfall-monitor.conf.default observer-bundled.sha256 tar-managed write-lock.sh relay-name-lookup-core.uc relay-name-lookup.uc
	remove_owned www/luci-static/nightfall CHANGELOG.md bg.json cascade.css logo.json logo.svg logo_180.png logo_192.png logo_48.png logo_512.png manifest.json mobile.css nightfall-empty.js nightfall.js prefs.json season-core.js version.json
	remove_owned www/luci-static/resources menu-nightfall.js nightfall-devid.js nightfall-monitor-apps.js nightfall-monitor-charts.js nightfall-monitor-collector.js nightfall-monitor-devices.js nightfall-monitor-diagnostics.js nightfall-monitor-format.js nightfall-monitor-history.js nightfall-monitor-logs.js nightfall-monitor-network.js nightfall-monitor-overview.js nightfall-monitor-processes.js nightfall-monitor-security.js nightfall-monitor-self.js nightfall-monitor-services.js nightfall-monitor-settings.js nightfall-monitor-styles.js nightfall-monitor-telegram-panel.js nightfall-monitor-telegram.js nightfall-monitor-traffic.js nightfall-monitor-wifi.js nightfall-netbar.js nightfall-overview.js nightfall-qr.js
	remove_owned etc/init.d nightfall-collector nightfall-watch
	remove_owned usr/libexec nightfall-watch
	remove_owned etc/sysctl.d 99-nightfall-acct.conf
	remove_owned etc/uci-defaults 30_luci-theme-nightfall 40_nightfall-collector 41_luci-i18n-nightfall-zh-cn
	remove_owned usr/libexec nightfall-apps nightfall-backup nightfall-block nightfall-bot nightfall-collector nightfall-collector-lifecycle nightfall-config nightfall-device-map nightfall-diag nightfall-dns nightfall-dns-map nightfall-fan-alert nightfall-guest nightfall-history nightfall-log nightfall-notify nightfall-sec nightfall-speed nightfall-stats nightfall-steer-dns-map nightfall-telegram-route nightfall-tg-data-dir nightfall-tg-provision nightfall-tg-store-lib nightfall-update nightfall-wds nightfall-wol nightfall-relay-names-setup
	remove_owned www/luci-static nightfall-dark nightfall-light
	remove_owned etc nightfall-release.pub
	# Exact legacy installer names and private transient runtime. Backup archives stay.
	remove_owned tmp nightfall-root.tar.gz nightfall-root.tar.gz.sha256 nightfall-root.tar.gz.sig nightfall-dns.log
	rm -rf "$ROOT/tmp/nightfall"
	if [ "$WIPE" = 1 ]; then
		remove_owned etc/config nightfall_relay_names
		remove_owned etc nightfall-monitor.conf nightfall-login-page.json nightfall-login-page.json.new nightfall-prefs.json nightfall-logo.json nightfall-bg.json nightfall-guest.list nightfall-block.list nightfall-block.log nightfall-groups.list nightfall-known.list nightfall-devices.list nightfall-device-map.list nightfall-apps.list nightfall-apps.prev nightfall-dns-keep-default-migrated-v1 nightfall-app-flow-cache-reset-v1 nightfall-journal.log
	fi

	# 5. записи в настройках LuCI
	if has uci && [ -z "$ROOT" ]; then
		uci -q delete luci.themes.Nightfall
		uci -q delete luci.themes.NightfallDark
		uci -q delete luci.themes.NightfallLight
		uci commit luci
	fi
fi

# 6. кэш LuCI и права
if [ -z "$ROOT" ]; then
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null
fi

# 7. проверка: что осталось
if [ "$THEME_ONLY" = 0 ]; then
	left=$(find "$ROOT/www" "$ROOT/usr" "$ROOT/etc" "$ROOT/tmp" \( -name '*[Nn]ightfall*' \) 2>/dev/null | grep -v '^'"$ROOT"'/etc/nightfall-' | head -n 20)
	if [ -n "$left" ]; then
		echo "Внимание: остались файлы Nightfall:"; echo "$left"
	else
		echo "Файлы Nightfall удалены."
	fi
	keep=$(ls "$ROOT"/etc/nightfall-* 2>/dev/null | head -n 30)
	if [ -n "$keep" ] && [ "$WIPE" = 0 ]; then
		echo "Остались ваши настройки и данные (для повторной установки). Удалить их: добавьте --wipe"
	fi
else
	echo "Тема отключена, файлы остались. Удалить всё: запустите без --theme-only."
fi
echo "Готово. Обновите страницу браузера (Ctrl+F5), при необходимости выйдите из LuCI и войдите снова."
exit 0
