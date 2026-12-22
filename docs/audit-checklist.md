# Реестр исправлений Nightfall

Точки входа и регрессионные проверки для отдельного PR. Номер означает пункт исходного аудита, не идентификатор CVE. Ссылки относятся к ветке документа. Полный состав CI привязан к текущему SHA в GitHub; тесты используют временный корень и синтетические данные. Аппаратное ускорение, реальный DHCP/USB и доставку в Telegram проверяют отдельно на устройстве. Статические ссылки на строки могут сдвинуться после дальнейших изменений.

| № | Исправление | Исходник | Проверка |
|---|---|---|---|
| 1 | Collector: отсутствующий/нулевой лимит conntrack | [main-loop.sh.part:137](../luci-app-nightfall-monitor/modules/collector/main-loop.sh.part#L137) | [test-audit-collector.sh](../tools/test-audit-collector.sh) |
| 2 | WAN: позднее подключение USB и восстановленный суточный итог | [persistence.sh.part:296](../luci-app-nightfall-monitor/modules/collector/persistence.sh.part#L296) | [test-persist.sh](../tools/test-persist.sh) |
| 3 | Надёжный таймер гостевой сети | [nightfall-guest:16](../luci-app-nightfall-monitor/root/usr/libexec/nightfall-guest#L16) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 4 | Удаление только файлов своего пакета; учёт опционального Observer | [uninstall.sh:110](../uninstall.sh#L110) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 5 | Обезличенный экспорт диагностики | [nightfall-monitor-settings.js:393](../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-settings.js#L393) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 6 | Журнал и названия Wi-Fi: текстовые узлы | [nightfall-monitor-logs.js:327](../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-logs.js#L327) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 7 | Списки настроек для штатного sysupgrade | [nightfall-monitor:1](../luci-app-nightfall-monitor/root/lib/upgrade/keep.d/nightfall-monitor#L1) | [test-backup.sh](../tools/test-backup.sh) |
| 8 | Сброс базы счётчиков при смене WAN | [main-loop.sh.part:78](../luci-app-nightfall-monitor/modules/collector/main-loop.sh.part#L78) | [test-audit-collector.sh](../tools/test-audit-collector.sh) |
| 9 | Учёт глобальных IPv6-адресов LAN | [traffic-accounting.sh.part:231](../luci-app-nightfall-monitor/modules/collector/traffic-accounting.sh.part#L231) | [test-device-accounting.sh](../tools/test-device-accounting.sh) |
| 10 | Раздельные таблицы политики IPv4/IPv6 | [traffic-accounting.sh.part:171](../luci-app-nightfall-monitor/modules/collector/traffic-accounting.sh.part#L171) | [test-device-accounting.sh](../tools/test-device-accounting.sh) |
| 11 | Архив с владельцем IP на момент расчёта | [traffic-accounting.sh.part:27](../luci-app-nightfall-monitor/modules/collector/traffic-accounting.sh.part#L27) | [test-device-accounting.sh](../tools/test-device-accounting.sh) |
| 12 | Независимые значения сегодня/вчера в карточке | [nightfall-monitor-devices.js:112](../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-devices.js#L112) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 13 | Свежесть текущей скорости | [devices.js:675](../luci-app-nightfall-monitor/htdocs/luci-static/resources/view/nightfall/devices.js#L675) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 14 | Ограничение частоты обслуживания DNS Observer | [nightfall-dns-observer.c:141](../nightfall-dns-observer/src/nightfall-dns-observer.c#L141) | [test-dns-observer.sh](../tools/test-dns-observer.sh) |
| 15 | Пауза активного опроса свёрнутого доступа | [access.js.part:7](../luci-theme-nightfall/modules/overview/access.js.part#L7) | [smoke-overview.js](../tools/smoke-overview.js) |
| 16 | Ограниченное чтение кусков резервного архива | [nightfall-backup:374](../luci-app-nightfall-monitor/root/usr/libexec/nightfall-backup#L374) | [test-backup.sh](../tools/test-backup.sh) |
| 17 | Фактический источник журнала DNS | [nightfall-dns:11](../luci-app-nightfall-monitor/root/usr/libexec/nightfall-dns#L11) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 18 | Отключённый ping не равняется потере 100% | [main-loop.sh.part:105](../luci-app-nightfall-monitor/modules/collector/main-loop.sh.part#L105) | [test-audit-collector.sh](../tools/test-audit-collector.sh) |
| 19 | Корректный JSON температур при холодном запуске | [nightfall-history:164](../luci-app-nightfall-monitor/root/usr/libexec/nightfall-history#L164) | [test-audit-collector.sh](../tools/test-audit-collector.sh) |
| 20 | Первое подключение после пустого Wi-Fi-снимка | [journal-wifi-reports.sh.part:23](../luci-app-nightfall-monitor/modules/collector/journal-wifi-reports.sh.part#L23) | [test-audit-collector.sh](../tools/test-audit-collector.sh) |
| 21 | Сериализация параллельных изменений настроек | [write-lock.sh:12](../luci-app-nightfall-monitor/root/usr/share/nightfall/write-lock.sh#L12) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 22 | Устойчивые кнопки групп Telegram | [device-access.sh.part:39](../luci-app-nightfall-monitor/modules/bot/device-access.sh.part#L39) | [test-bot.sh](../tools/test-bot.sh) |
| 23 | Доставка и повтор суточного отчёта | [journal-wifi-reports.sh.part:68](../luci-app-nightfall-monitor/modules/collector/journal-wifi-reports.sh.part#L68) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 24 | Освобождение блокировки диагностики Telegram | [matrix.sh.part:54](../luci-app-nightfall-monitor/modules/telegram-route/matrix.sh.part#L54) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 25 | Проверка фактического результата обновления | [updates.js.part:314](../luci-theme-nightfall/modules/theme/updates.js.part#L314) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 26 | Сравнение последовательных тестовых сборок | [install-update.sh:193](../install-update.sh#L193) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 27 | Ошибка действия в баннере нового устройства | [discovery.js.part:2](../luci-theme-nightfall/modules/overview/discovery.js.part#L2) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 28 | Неизвестная политика WAN не называется безопасной | [nightfall-sec:90](../luci-app-nightfall-monitor/root/usr/libexec/nightfall-sec#L90) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 29 | Честная ошибка снятия запрета nft | [nightfall-sec:192](../luci-app-nightfall-monitor/root/usr/libexec/nightfall-sec#L192) | [test-audit-storage.sh](../tools/test-audit-storage.sh) |
| 30 | Частичные результаты по радиомодулям | [nightfall-monitor-wifi.js:245](../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-wifi.js#L245) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 31 | Сводка с учётом активных, а не только видимых тревог | [nightfall-monitor-overview.js:68](../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-overview.js#L68) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 32 | Пропавший температурный датчик | [temperature.js.part:54](../luci-theme-nightfall/modules/overview/temperature.js.part#L54) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 33 | Обратимый экспорт/импорт персонализации | [backup.js.part:223](../luci-theme-nightfall/modules/theme/backup.js.part#L223) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 34 | Включение скрытой плитки | [settings-panel.js.part:1](../luci-theme-nightfall/modules/theme/settings-panel.js.part#L1) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 35 | Правильный ярлык PWA Wi-Fi | [manifest.json:52](../luci-theme-nightfall/htdocs/luci-static/nightfall/manifest.json#L52) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 36 | Контраст текста журнала | [alerts-logs-diagnostics.js.part:30](../luci-app-nightfall-monitor/modules/monitor-styles/alerts-logs-diagnostics.js.part#L30) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 37 | Рекомендации на основе разрешённых каналов | [nightfall-monitor-wifi.js:165](../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-wifi.js#L165) | [test-audit-ui.js](../tools/test-audit-ui.js) |
| 38 | Классификация Android TV | [nightfall-devid.js:46](../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-devid.js#L46) | [test-audit-ui.js](../tools/test-audit-ui.js) |

Дополнительно: [права LuCI](../tools/test-service.sh), [изоляция фонов](../tools/test-background-scope.js), [два браузерных движка и SDK](../.github/workflows/check.yml), [сборка без публикации](../tools/release-dry-run.sh).
