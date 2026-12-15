# Steer DNS map (optional)

Nightfall Collector can use the read-only local `steer dns-map` schema 1 interface introduced in Steer 2.7.0. Thanks to [xyzmean and the Steer project](https://github.com/splify2/steer/issues/45#issuecomment-7749112540) for implementing the API.

The integration is optional; no Steer package, upgrade, route change, or DNS configuration change is required. Older versions (including Zapret Manager installations with Steer 2.5), disabled export, malformed or unsupported schema, timeout and incomplete pagination fall back to existing accounting. The collector checks availability by attempting the command and backs off on failure. DNS Observer, dnsmasq and existing IP-prefix rules keep their priority. The Steer map is a global last-resort source, not a per-client DNS record; conflicting labels are ambiguous, and channel/out never replace conntrack routing evidence.

The collector refreshes at most every 30 seconds, with a five-minute retry delay after failure. Each command has a three-second timeout and a file size limit. The whole import has four seconds for up to 32 pages of 64 records. Partial snapshots are discarded. Real-IP TTL is capped locally at 60 seconds. Fake-IP uses a 30-second validity window and only the advertised address is classified. Pages are separate snapshots. Steer administrators can disable export with `dns.export_map: false`.

A Steer label stays provisional for the lifetime of the flow, including brief gaps in conntrack dumps. Later Observer, dnsmasq or prefix evidence can correct subsequent traffic. Repeated domains attributed to one app do not create a conflict. For example, `chatgpt.com` and `codex-cloud-backend.chatgpt.com` on the same address both match OpenAI.

## Проверка на OpenWrt

В «Мониторе ресурсов» откройте «Обзор» → «Ресурсы Nightfall». В блоке Steer DNS Map показаны состояние, время последнего опроса, число обработанных страниц, время импорта и пик памяти скрипта. Счётчики относятся к последнему полному снимку после удаления повторов. Например, шесть пар домен–адрес могут соответствовать четырём уникальным IP. При ошибке импорта эти два значения скрыты. Если Steer отсутствует, учёт выключен или включён Lite, блок не отображается.

В «Обзоре» карточка «Трафик по приложениям» показывает объём, распознанный через Steer, и долю от суммы загрузки и отдачи за выбранный период и устройство. Это часть общего трафика. Домены из «Прочего» и неоднозначные адреса в числитель не входят. Смена источника действует на новые байты. До обновления вклад Steer не измерялся, поэтому периоды со старой историей могут показывать заниженную долю.

В `apps.day` после счётчиков загрузки и отдачи может быть шестое поле с числом байтов Steer. В `apps.hist` это седьмое поле. Если поля нет, вклад равен нулю.

Диагностика относится к последнему опросу всего роутера. `pages` показывает число обработанных страниц, `elapsed_ms` — время импорта по /proc/uptime с шагом около 10 мс. `helper_peak_kib` — максимальный RSS процесса скрипта по VmHWM на момент последней обработанной страницы. Дочерние процессы Steer, jshn и awk и файлы в tmpfs сюда не входят. При отсутствии замера пик скрыт.

Для синтетической проверки из корня исходников запустите `sh tools/test-steer-capacity.sh`. Тест генерирует 32 страницы по 64 записи во временном каталоге, не читает пользовательскую карту и не меняет настройки. Режим `fixture` в CI проверяет лимиты с имитацией jshn. Для измерения на целевом устройстве нужен режим `jshn` с установленным libubox.

При включённом учёте приложений в полном режиме дождитесь двух циклов сборщика. По умолчанию файлы находятся в оперативной памяти.

```sh
cat /tmp/nightfall/steer-dns.status
cat /tmp/nightfall/collector.timing
```

В статусе нет доменов и адресов. Поле `checked` содержит время попытки в секундах Unix, `retry_seconds` — интервал до следующей попытки.

- `ready` — сборщик получил записи. Это ещё не означает, что для них были соединения.
- `empty` — опрос прошёл успешно, пригодных записей нет.
- `unavailable` — отсутствует Steer, timeout или скрипт импорта.
- `failed` — импорт не удался. Проверьте локально `steer dns-map --limit 32`, доступность jshn и длительность этапа DNS. Вывод команды может содержать историю DNS.

Для проверки OpenAI откройте ChatGPT на клиенте и посчитайте уникальные адреса, пока записи действуют. Число зависит от ответов DNS. В тестовом примере шесть записей соответствуют четырём адресам.

```sh
awk -F'|' -v now="$(date +%s)" '$2=="OpenAI" && $3>now && !seen[$1]++ {n++} END {print n+0}' /tmp/nightfall/steer-dns.apps.map
```

Real-router testing and performance measurements with Steer 2.7.0 are required before merging. Existing accumulated traffic is not rewritten.
