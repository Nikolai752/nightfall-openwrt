# Пассивный DNS Observer и карта устройств

[Русский](dns-observer.ru.md) · [English](dns-observer.md) · [简体中文](dns-observer.zh-CN.md)

[Проверка на роутере](traffic-accounting.md) · [Исходный код](../nightfall-dns-observer/src/nightfall-dns-observer.c)

## Запуск и область видимости

Observer дополняет классификатор приложений. При `APPS=1` и выключенном Lite служба выбирает LAN через `network.interface.lan` в ubus, затем проверяет `network.lan.device` и одиночное `network.lan.ifname` в UCI. Если устройство не найдено или выбор неоднозначен, запуск пропускается с записью в журнал. Готовый архив содержит статический файл `/usr/sbin/nightfall-dns-observer` для AArch64. Пакет OpenWrt из каталога `nightfall-dns-observer/` собирается целевым компилятором.

Учитываются видимые на выбранном интерфейсе ответы UDP DNS с исходным портом 53 или 5300 для проводных и беспроводных клиентов. Observer не меняет DNS, firewall, Steer или маршрутизацию. Фрагментированные пакеты, DNS по TCP, DoH, DoT и DoQ не декодируются.

## Файлы в /tmp/nightfall

```text
dns-observer.map       IP|hostname|expires_epoch|client_ip|client_mac
dns-observer.apps.map  IP|application|expires_epoch|hostname|client_ip
dns-observer.map.v6    target_ipv6|reporter_link_local|observed_path_mac|expires_epoch
device.ipmac.map       normalized_ip|endpoint_mac
```

Основная карта с правами 0600 заменяется атомарно каждые пять секунд и при штатном завершении. На старте загружаются действующие записи. Для A/AAAA и цепочек CNAME берётся минимальный TTL цепочки. Повторный ответ продлевает запись. При лимите 16 384 связей удаляются истёкшие записи, затем запись с ближайшим истечением. Время истечения указано в секундах Unix. `DNS_KEEP_HOURS` относится только к карте dnsmasq.

Импорт использует `/usr/share/nightfall/apps.list` и пользовательский `/etc/nightfall-apps.list`. Ключ поиска состоит из устройства и IP назначения. Для подтверждённого устройства используется MAC, иначе нормализованный IP. У разных клиентов один CDN-адрес может относиться к разным сервисам. Если один клиент связан с несколькими приложениями на этом адресе, сохраняется неоднозначность. При отсутствии клиентской записи используется общая карта dnsmasq. Файл смещения dnsmasq сохраняется отдельно.

## Временный IPv6 за репитером

- Реальный MAC сверяется с активной арендой IPv4, Host Hints LuCI и таблицей соседей. Для link-local и ULA можно восстановить MAC из модифицированного EUI-64. Общий MAC репитера не подтверждает личность клиента.
- Из `ubus call dhcp ipv6leases` используются разделы `device` или `interface`, действующие индивидуальные адреса и Ethernet DUID-LL/LLT. Делегированные префиксы и имена устройств не устанавливают связь.
- Observer сопоставляет проверку уникальности адреса (DAD) с сообщением о вступлении в группу MLDv2 от link-local адреса на том же канальном пути с интервалом до 10 секунд. Группа содержит только младшие 24 бита адреса. Проверяются полный IPv6, текущий сосед и подтверждённый DHCP-идентификатор отправителя. При обнаруженном совпадении суффиксов или конфликте клиентов автоматическое сопоставление отклоняется.
- В памяти отслеживаются до 256 групп. Файл `dns-observer.map.v6` обновляется при изменении событий. Пары действуют до шести часов и собираются заново при запуске. Пропущенный пакет, фильтрация multicast или отсутствие link-local источника могут помешать распознаванию. Эти данные предназначены для статистики, а не для авторизации доступа.

Если автоматическое сопоставление недоступно, убедитесь в принадлежности адреса устройству и подставьте его MAC и временный ULA в пример.

```sh
/usr/libexec/nightfall-device-map --confirm-ipv6 02:11:22:33:44:55 fd12:3456::1234
```

Команда проверяет аренду, соседа и конфликты. Подтверждение в `/tmp/nightfall/confirmed6/` действует до суток или перезагрузки. Новое подтверждение заменяет предыдущее для данного MAC. Для стабильных адресов доступен файл `/etc/nightfall-device-map.list` с правами 0600 и одной парой `MAC|IP` в строке. Нужна активная аренда. Сохраняйте файл отдельно и удаляйте устаревшие привязки.

## Диагностика

```sh
ubus call network.interface.lan status | jsonfilter -e '@.l3_device'
cat /tmp/nightfall/collector.timing
awk -F'|' -v now="$(date +%s)" '$4+0>now {n++} END {print n+0}' /tmp/nightfall/dns-observer.map.v6
```

Последняя команда считает действующие пары по всей сети. Сразу после запуска их может быть ноль. Не запускайте второй экземпляр с теми же файлами. Не публикуйте полные карты.

## Проверки в исходном дереве

```sh
sh tools/test-dns-observer.sh
sh tools/test-dns-map.sh
sh tools/test-dns-observer-accounting.sh
sh tools/test-device-map.sh
sh tools/test-device-accounting.sh
sh tools/test-collector-lifecycle.sh
sh tools/test-persist.sh
node tools/test-monitor-device-identity.js
```

Сборки GitHub используют [закреплённый компилятор OpenWrt](../tools/build-dns-observer-target.sh) для MediaTek Filogic. Проверки охватывают CNAME, TTL, истечение записей, общие CDN, конфликты адресов, смену IPv6, запуск и хранение истории.
