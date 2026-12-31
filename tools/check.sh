#!/bin/sh
# Проверка перед релизом: ./tools/check.sh [предыдущий_тег]
# Ловит усечённый CSS/JS, битые скобки, синтаксис JS и sh.
cd "$(dirname "$0")/.." || exit 1
sh luci-theme-nightfall/modules/build.sh || exit 1
sh luci-app-nightfall-monitor/modules/build.sh || exit 1
sh tools/test-module-build.sh || exit 1
python3 tools/test-i18n-whitespace.py || exit 1
sh tools/test-luci-language.sh || exit 1
# CI supplies the pinned LuCI build (tools/prepare-po2lmo.sh). Offline source
# checks still work without it; invoke this test directly to prepare it locally.
if [ -n "${PO2LMO:-}" ]; then
  node tools/test-lmo-i18n.js || exit 1
else
  echo "Compiled LuCI catalog test: skipped (set PO2LMO to the pinned LuCI build)"
fi
sh tools/test-journal-i18n.sh || exit 1
sh tools/test-audit-collector.sh || exit 1
sh tools/test-client-speed-history.sh || exit 1
sh tools/test-audit-storage.sh || exit 1
node tools/test-audit-ui.js || exit 1
sh tools/test-airscan.sh || exit 1
node tools/test-monitor-diagnostics.js || exit 1
node tools/test-wds.js || exit 1
sh tools/test-block-commit.sh || exit 1
sh tools/test-block-relay.sh || exit 1
sh tools/test-telegram-regressions.sh || exit 1
node tools/test-theme-regressions.js || exit 1
node tools/test-android-material-palette.js || exit 1
fail=0
err() { echo "ОШИБКА: $*"; fail=1; }
T=luci-theme-nightfall/htdocs/luci-static
M=luci-app-nightfall-monitor/htdocs/luci-static
FILES="$T/nightfall/mobile.css $T/nightfall/nightfall.js $T/nightfall/season-core.js $T/nightfall/seasons/loader.js $T/nightfall/seasons/landscape.js $T/nightfall/seasons/winter.js $T/nightfall/seasons/spring.js $T/nightfall/seasons/summer.js $T/nightfall/seasons/autumn.js $T/nightfall/seasons/aurora.js $T/nightfall/seasons/fogmount.js $T/nightfall/seasons/rain.js $T/nightfall/seasons/underwater.js $T/nightfall/seasons/stars.js $T/nightfall/seasons/sunset-ocean.js $T/nightfall/seasons/worlds.js $T/nightfall/nightfall-empty.js $T/resources/nightfall-overview.js"

prev=${1:-$(git tag --sort=-v:refname 2>/dev/null | head -1)}
# v1.33.3 deliberately removes the old village/game runtime and shares scenery.
# Only its exact published v1.33.2 predecessor needs a revised size baseline;
# after the next tag the ordinary 10% truncation guard applies again.
season_refactor=0
if [ "$prev" = v1.33.2 ] && [ "$(git rev-parse --verify "$prev^{commit}" 2>/dev/null)" = 28475734bb729edd875fb301ae36b466f16e6ddf ]; then season_refactor=1; fi
echo "== Размеры (сравнение с ${prev:-—}) =="
for f in $FILES; do
  [ -f "$f" ] || { err "нет файла $f"; continue; }
  now=$(wc -c < "$f")
  old=0
  [ -n "$prev" ] && old=$(git show "$prev:$f" 2>/dev/null | wc -c)
  echo "$f: $now (было $old)"
  # усадка более чем на 10% — подозрение на усечение
  if [ "$old" -gt 0 ] && [ $((now * 100 / old)) -lt 90 ]; then
    retained=0
    if [ "$season_refactor" = 1 ]; then
      case "$f" in
        "$T/nightfall/seasons/winter.js") retained=104006 ;;
        "$T/nightfall/seasons/summer.js") retained=6531 ;;
      esac
    fi
    if [ "$retained" -gt 0 ] && [ $((now * 100 / retained)) -ge 90 ] &&
       [ "$(wc -c < "$T/nightfall/seasons/landscape.js")" -ge 55065 ]; then
      echo "OK: намеренная сезонная переработка v1.33.3; проверенный остаток и общий модуль на месте"
    else
      err "$f уменьшился более чем на 10%"
    fi
  fi
done

# Check the view and its modules together across releases.
monitor="$M/resources/view/nightfall/monitor.js"
monitor_now=0
for f in "$monitor" "$M"/resources/nightfall-monitor-*.js; do
  [ -s "$f" ] || { err "нет файла $f"; continue; }
  monitor_now=$((monitor_now + $(wc -c < "$f")))
done
for name in $(sed -n "s/^'require \(nightfall-monitor-[a-z-]*\) as .*/\1/p" "$monitor"); do
  [ -s "$M/resources/$name.js" ] || err "нет модуля $name"
done
monitor_old=0
if [ -n "$prev" ]; then
  for f in $(git ls-tree -r --name-only "$prev" -- "$M/resources/" | grep -E "/(view/nightfall/monitor|nightfall-monitor-[^/]+)\.js$"); do
    monitor_old=$((monitor_old + $(git cat-file -s "$prev:$f")))
  done
fi
echo "Monitor JS: $monitor_now (previous: $monitor_old)"
if [ "$monitor_old" -gt 0 ] && [ $((monitor_now * 100 / monitor_old)) -lt 90 ]; then
  err "суммарный JS монитора уменьшился более чем на 10%"
fi

# Background CSS is split across cascade.css and backgrounds/*.css.
# Compare the combined size with the previous monolithic cascade.css to
# detect truncation without treating intentional modularization as data loss.
css_now=$(wc -c < "$T/nightfall/cascade.css")
for f in "$T"/nightfall/backgrounds/*.css; do
  [ -f "$f" ] && css_now=$((css_now + $(wc -c < "$f")))
done
css_old=0
[ -n "$prev" ] && css_old=$(git show "$prev:$T/nightfall/cascade.css" 2>/dev/null | wc -c)
echo "Background CSS total: $css_now (предыдущий cascade.css: $css_old)"
if [ "$css_old" -gt 0 ] && [ $((css_now * 100 / css_old)) -lt 90 ]; then
  err "суммарный CSS фонов уменьшился более чем на 10%"
fi

echo "== Баланс скобок CSS =="
for f in $(find "$T/nightfall" -type f -name "*.css"); do
  o=$(tr -cd '{' < "$f" | wc -c); c=$(tr -cd '}' < "$f" | wc -c)
  [ "$o" = "$c" ] && echo "$f: ok ($o)" || err "$f: { = $o, } = $c"
done

echo "== node --check =="
if command -v node >/dev/null; then
  for f in $(find luci-theme-nightfall luci-app-nightfall-monitor -name '*.js'); do
    node --check "$f" 2>/dev/null || {
      # LuCI-модули используют 'require ...' строки — это валидный JS; ошибка настоящая
      err "синтаксис JS: $f"; }
  done
fi

echo "== sh -n =="
for f in luci-app-nightfall-monitor/root/usr/libexec/* *.sh; do
  head -1 "$f" | grep -q 'sh' || continue
  sh -n "$f" 2>/dev/null || err "sh: $f"
done

sh -n luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector || err "sh: init nightfall-collector"
sh -n tools/build-dns-observer-target.sh || err "sh: target Observer builder"
grep -q '+nightfall-dns-observer' luci-app-nightfall-monitor/Makefile || err "монитор не зависит от пакета DNS Observer"
grep -q 'TARGET_CC' nightfall-dns-observer/Makefile || err "пакет DNS Observer не использует target compiler"

echo "== Параметры монитора: у каждого есть значение по умолчанию =="
DEFC=luci-app-nightfall-monitor/root/usr/share/nightfall/nightfall-monitor.conf.default
for k in $(sed -n 's/^KEYS="\(.*\)"/\1/p' luci-app-nightfall-monitor/root/usr/libexec/nightfall-config); do
  grep -q "^$k=" "$DEFC" || err "в $DEFC нет строки $k (страница покажет пустое поле и не сохранится)"
done

echo "== VPN accounting ==\n"
sh tools/test-vpn-accounting.sh || err "проверка VPN accounting"

sh tools/test-diag-gateway.sh || err "проверка диагностики шлюза"

echo "== Application catalog ==\n"
sh tools/test-app-rules.sh || err "проверка пользовательских правил приложений"
sh tools/test-apps-dns-settings.sh || err "проверка сохранности настроек DNS и правил приложений"
sh tools/test-app-catalog.sh || err "проверка каталога приложений"
if command -v node >/dev/null; then node tools/test-background-scope.js || err "проверка изоляции фонов темы и экрана входа"; fi
echo "== DNS app map ==\n"
sh tools/test-dns-map.sh || err "проверка DNS-карты приложений"
sh tools/test-steer-dns-map.sh || err "проверка импорта DNS-карты Steer"
sh tools/test-steer-capacity.sh || err "проверка 2048 записей Steer"
sh tools/test-dns-retention-migration.sh || err "проверка миграции срока хранения DNS"
sh tools/test-dns-keep-hours.sh || err "проверка десятичной нормализации срока хранения DNS"
sh tools/test-app-ip-accounting.sh || err "проверка детализации трафика по IP назначения"
sh tools/test-dns-observer-accounting.sh || err "проверка сопоставления DNS Observer по идентичности устройства"
sh tools/test-device-map.sh || err "проверка автоматического резолвера IPv4/IPv6 устройств"
sh tools/test-lan-interface-resolver.sh || err "проверка выбора LAN-интерфейса DNS Observer"
echo "== Passive DNS Observer ==\\n"
sh tools/test-dns-observer.sh || err "проверка пассивного DNS Observer"
echo "== Fan overheat Telegram alert ==\n"
sh tools/test-fan-alert.sh || err "проверка предупреждений о перегреве вентилятора"
echo "== Fan source selection ==\n"
sh tools/test-fan-source.sh || err "проверка выбора источника вентилятора"
if command -v node >/dev/null; then node tools/test-app-traffic-ui.js || err "проверка интерфейса статистики приложений"; fi
if command -v node >/dev/null; then node tools/test-app-traffic-monitor.js || err "проверка вкладки трафика монитора"; fi
if command -v node >/dev/null; then node tools/test-device-app-locales.js || err "переводы приложений в карточке устройства"; fi
if command -v node >/dev/null; then node tools/test-app-traffic-json.js || err "проверка сериализации трафика приложений"; fi
if command -v node >/dev/null; then node tools/test-monitor-device-identity.js || err "проверка идентификации устройств и ретрансляторов"; fi
if command -v node >/dev/null; then node tools/sync-shared-ui.js || err "shared UI functions"; fi
if command -v node >/dev/null; then node tools/test-overview-polling.js || err 'overview polling'; fi
if command -v node >/dev/null; then node tools/test-monitor-collector.js || err "проверка опроса и обновления монитора"; fi

echo "== Сезонные фоны =="
for season in snow leaves spring summer aurora fogmount rain underwater stars sunset ocean mountains waves forest space; do
  grep -R -q "html\\[data-nf-bg=\"$season\"\\] body:not(.nf-blank) > #nf-snow-canvas" "$T/nightfall" --include='*.css' || err "canvas не изолирован для сезона $season"
done
for f in season-core.js seasons/loader.js seasons/landscape.js seasons/winter.js seasons/spring.js seasons/summer.js seasons/autumn.js seasons/aurora.js seasons/fogmount.js seasons/rain.js seasons/underwater.js seasons/stars.js seasons/sunset-ocean.js seasons/worlds.js; do [ -s "$T/nightfall/$f" ] || err "нет сезонного модуля $f"; done
grep -q "modules.summer" "$T/nightfall/seasons/summer.js" || err "летняя сцена не зарегистрирована"
grep -q "modules.spring" "$T/nightfall/seasons/spring.js" || err "весенняя сцена не зарегистрирована"
grep -q "modules.autumn" "$T/nightfall/seasons/autumn.js" || err "осенняя сцена не зарегистрирована"
grep -q "register.winter" "$T/nightfall/seasons/winter.js" || err "зимняя сцена не зарегистрирована"
grep -q "register.aurora" "$T/nightfall/seasons/aurora.js" || err "Canvas-сцена Aurora не зарегистрирована"
grep -q "register.fogmount" "$T/nightfall/seasons/fogmount.js" || err "Canvas-сцена FogMount не зарегистрирована"
grep -q "modules.rain" "$T/nightfall/seasons/rain.js" || err "Canvas-сцена Rain не зарегистрирована"
grep -q "modules.underwater" "$T/nightfall/seasons/underwater.js" || err "Canvas-сцена Underwater не зарегистрирована"
grep -q "modules.stars" "$T/nightfall/seasons/stars.js" || err "Canvas-сцена Stars не зарегистрирована"
grep -q "modules.sunset" "$T/nightfall/seasons/sunset-ocean.js" || err "Canvas-сцена Sunset не зарегистрирована"
grep -q "modules.ocean" "$T/nightfall/seasons/sunset-ocean.js" || err "Canvas-сцена Ocean не зарегистрирована"
for scene in mountains waves forest space; do
  grep -q "modules.$scene" "$T/nightfall/seasons/worlds.js" || err "Canvas-сцена $scene не зарегистрирована"
done
if grep -q "Светлячки" "$T/nightfall/nightfall.js" || grep -q "frameFire" "$T/nightfall/nightfall.js"; then
  err "анимация светлячков осталась в меню экрана входа"
fi

echo "== Версия кэша =="
b=$(grep -o '[0-9]\{8\}[a-z]' luci-theme-nightfall/ucode/template/themes/nightfall/header.ut | sort -u)
echo "$b"
[ "$(echo "$b" | wc -l)" = 1 ] || err "в header.ut разные версии кэша"

echo "== Версия темы =="
cv=$(sed -n 's/^## v\([^ ·]*\) ·.*/\1/p' CHANGELOG.md | head -n 1)
vv=$(sed -n 's/.*"version"[^"]*"\([^"]*\)".*/\1/p' luci-theme-nightfall/htdocs/luci-static/nightfall/version.json)
echo "CHANGELOG: $cv, version.json: $vv"
[ -n "$cv" ] && [ "$cv" = "$vv" ] || err "version.json ($vv) не совпадает с верхней записью CHANGELOG.md ($cv)"

[ $fail = 0 ] && echo "ВСЁ В ПОРЯДКЕ" || { echo "ЕСТЬ ОШИБКИ"; exit 1; }
