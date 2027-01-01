# Галерея Nightfall · предварительно Android 17

[Русский](SHOWCASE.md) · [English](SHOWCASE.en.md) · [简体中文](SHOWCASE.zh-CN.md) · [README.md](../README.md) · [Подробный справочник функций](FEATURES.md)

> Основные снимки v1.33.3 и сравнения более новых версий сделаны в изолированном браузере с настоящими компонентами темы, «Устройств», «Монитора ресурсов» и штатного LuCI. Все имена, адреса, показатели и события — демонстрационные; ни один снимок реального роутера не используется. Изображения показывают интерфейс, а не аппаратные результаты тестов.

## Android 17

Предварительные снимки двух новых пресетов Android. Они сохраняют функции и структуру Nightfall; изображения получены в изолированных браузерах с демонстрационными данными, а не на физическом роутере. Оба варианта имеют общую локальную акцентную палитру и светлый/тёмный режим, но разные материалы. Стекло действительно пропускает и размывает фон; при отключении используется непрозрачная поверхность.

| Изображение | JPG |
| --- | --- |
| Android · Material — светлый Обзор | [JPG](media/android17-preview/material-overview-light.jpg) |
| Android 17 Glass — светлый Обзор | [JPG](media/android17-preview/glass-overview-light.jpg) |
| Android 17 Glass — тёмное окно приложений | [JPG](media/android17-preview/glass-apps-dark.jpg) |
| Штатное окно настройки интерфейсов LuCI — смартфон, оба материала и тона | [JPG](media/android17-preview/native-dialog-mobile.jpg) |

[Sources · Источники · 来源](media/android17-preview/README.md)

## v1.33.6

Сравнения изолированной тестовой сборки PR #368 на синтетических данных. Для статуса сети и портов используются настоящие шаблоны LuCI, визуальные проверки выполнены в Chromium 151. Подписи снимков на русском. [Источники снимков](media/showcase-v1.33.6-preview/README.md) · [Журнал изменений](../CHANGELOG.md).

| Изменение | Сравнение |
| --- | --- |
| Быстрые действия Монитора | [JPG](media/showcase-v1.33.6-preview/monitor-actions.jpg) |
| Меню свёрнутой боковой панели | [JPG](media/showcase-v1.33.6-preview/sidebar-menu.jpg) |
| Штатные блоки сети и Ethernet-портов | [JPG](media/showcase-v1.33.6-preview/stock-network-ports.jpg) |
| Четыре переключателя графиков | [JPG](media/showcase-v1.33.6-preview/chart-switches.jpg) |

## Предварительно v1.33.4

Снимки сделаны на этапе подготовки v1.33.4 в PR #362 с демонстрационными данными. В итоговой версии кнопки «Автозагрузки» переносятся по ширине карточки. [Журнал изменений](../CHANGELOG.md).

| Исправление | Снимки |
| --- | --- |
| Журнал на узком экране | [1](media/showcase-v1.33.4-preview/journal-mobile.jpg) |
| Контраст Telegram в «Авроре» | [2](media/showcase-v1.33.4-preview/telegram-aurora.jpg) |
| Принудительный оттенок Liquid Glass | [3](media/showcase-v1.33.4-preview/glass-forced-tone.jpg) |
| Автозагрузка на 320 px | [4](media/showcase-v1.33.4-preview/startup-320.jpg) |
| Стеклянный TG Bot, светлая / тёмная зима | [5a](media/showcase-v1.33.4-preview/telegram-glass-light.jpg) · [5b](media/showcase-v1.33.4-preview/telegram-glass-dark.jpg) |
| Панель сохранения, светлая / тёмная зима | [6a](media/showcase-v1.33.4-preview/save-glass-light.jpg) · [6b](media/showcase-v1.33.4-preview/save-glass-dark.jpg) |


[Обзор](#обзор) · [Устройства и доступ](#устройства-и-доступ) · [Монитор ресурсов](#монитор-ресурсов) · [Telegram](#telegram) · [Сезоны и персонализация](#сезоны-и-персонализация) · [Мобильный интерфейс](#мобильный-интерфейс) · [Штатные страницы LuCI](#штатные-страницы-luci) · [Установка и сопровождение](#установка-и-сопровождение)

## Обзор

Плитки текущего состояния и WAN, раскрываемые карточки, история и события, топ клиентов, Wi-Fi и подтверждённые WDS-группы.

![Обзор](media/showcase-v1.33.3/overview-desktop.jpg)

<details>
<summary>Другие примеры</summary>

![Обзор](media/showcase-v1.33.3/overview-light.jpg)

![Устройства и доступ](media/showcase-v1.33.3/overview-access-desktop.jpg)

</details>

## Устройства и доступ

Список, схема и единая карточка: IP/MAC/подключение, текущая скорость, дневной трафик, графики, имена, группы, лимиты, правила и расписания. Общая скорость LAN/VLAN-клиентов за последние 3 минуты накапливается в RAM роутера без открытого LuCI; это не WAN. Индивидуальный график набирается при открытой странице.

![Устройства и доступ](media/showcase-v1.33.3/devices-list-desktop.jpg)

![Устройства и доступ](media/showcase-v1.33.3/devices-detail-desktop.jpg)

<details>
<summary>Другие примеры</summary>

![Устройства и доступ](media/showcase-v1.33.3/devices-map-desktop.jpg)

</details>

## Монитор ресурсов

13 вкладок с текущими показателями, сетевой диагностикой, историями, доступом, службами и настройками.

![Монитор ресурсов](media/showcase-v1.33.3/monitor-overview-desktop.jpg)

| Вкладка | Что показывает | Скриншоты |
| --- | --- | --- |
| Обзор | CPU, RAM, температура, интернет, текущие графики и ресурсы Nightfall. | [Открыть снимок](media/showcase-v1.33.3/monitor-overview-desktop.jpg) |
| Сеть | Скорости интерфейсов, соединения, DNS, адрес WAN/CGNAT и трафик. | [Открыть снимок](media/showcase-v1.33.3/monitor-net-desktop.jpg) |
| Wi-Fi | Ассоциации, сигналы, подтверждённые WDS-клиенты, тепловая карта и диагностика каналов. | [Открыть снимок](media/showcase-v1.33.3/monitor-wifi-desktop.jpg) |
| Устройства | Доступ, группы, расписания и трафик по устройствам; общая карточка доступа также в Обзоре. | [Открыть снимок](media/showcase-v1.33.3/overview-access-desktop.jpg) |
| Трафик | Приложения, категории, VPN/Direct/неизвестный маршрут, собственные правила. | [Открыть снимок](media/showcase-v1.33.3/monitor-apps-desktop.jpg) |
| Программы | Процессы и история памяти по программам. | [Открыть снимок](media/showcase-v1.33.3/monitor-procs-desktop.jpg) |
| Службы | Состояние и управление службами; критические службы защищены от остановки. | [Открыть снимок](media/showcase-v1.33.3/monitor-svcs-desktop.jpg) |
| Диагностика | Ping, DNS, маршрут, потери, speedtest и история проверок. | [Открыть снимок](media/showcase-v1.33.3/monitor-diag-desktop.jpg) |
| Безопасность | События входа, порты, правила, предупреждения и проверка настроек. | [Открыть снимок](media/showcase-v1.33.3/monitor-sec-desktop.jpg) |
| Журнал | Лента событий и журнал роутера, поиск и CSV. | [Открыть снимок](media/showcase-v1.33.3/monitor-log-desktop.jpg) |
| История | Динамика показателей, календарь и сравнение периодов. | [Открыть снимок](media/showcase-v1.33.3/monitor-hist-desktop.jpg) |
| TG Bot | Состояние Telegram, доступность API, маршруты, уведомления. | [Открыть снимок](media/showcase-v1.33.3/monitor-tg-desktop.jpg) |
| Настройки | Полный/Lite режим, пороги, хранение истории и резервные копии. | [Открыть снимок](media/showcase-v1.33.3/monitor-settings-desktop.jpg) |

<details>
<summary>Wi-Fi · Трафик</summary>

![Wi-Fi](media/showcase-v1.33.3/monitor-wifi-desktop.jpg)

![Трафик](media/showcase-v1.33.3/monitor-apps-desktop.jpg)

</details>

<details>
<summary>Сеть · Диагностика</summary>

![Сеть](media/showcase-v1.33.3/monitor-net-desktop.jpg)

![Диагностика](media/showcase-v1.33.3/monitor-diag-desktop.jpg)

</details>

<details>
<summary>Программы · Службы</summary>

![Программы](media/showcase-v1.33.3/monitor-procs-desktop.jpg)

![Службы](media/showcase-v1.33.3/monitor-svcs-desktop.jpg)

</details>

<details>
<summary>Безопасность · Журнал · История · Настройки</summary>

![Безопасность](media/showcase-v1.33.3/monitor-sec-desktop.jpg)

![Журнал](media/showcase-v1.33.3/monitor-log-desktop.jpg)

![История](media/showcase-v1.33.3/monitor-hist-desktop.jpg)

![Настройки](media/showcase-v1.33.3/monitor-settings-desktop.jpg)

</details>

## Telegram

Статус бота, проверка Telegram API, доступность, история ошибок, настройка уведомлений, маршрутизация и проверка VPN-выходов; кнопки бота и уведомления описаны в справочнике.

![Telegram](media/showcase-v1.33.3/monitor-tg-desktop.jpg)

[Подробный справочник функций](FEATURES.md) · [Telegram / Steer](TELEGRAM-VPN-COMPATIBILITY.md)

## Сезоны и персонализация

Windows 11 (Mica), Liquid Glass, macOS и два варианта Android, 32 готовых пресета, светлый/тёмный режим, редактор, графики, пять вкладок персонализации. Четыре сезонных пейзажа, Снежная мастерская с галереей, конструктором и 8 эффектами четвёртого комка.

В v1.33.6 кнопки «Свернуть», перезапуска, пробуждения и диагностики в Мониторе в Liquid Glass размывают фон непосредственно под собой. Внутри карточек используется только тонировка, без второго слоя размытия. При отключении стекла кнопки остаются непрозрачными. При малом размытии (0–8 px) всплывающие панели получают сплошную подложку для читаемости.

![Сезоны и персонализация](media/showcase-v1.33.3/season-picker-desktop.jpg)

![Four seasonal scenes · v1.33.3](media/seasons-v1.33.3.jpg)

<details>
<summary>Другие примеры</summary>

![Снежная мастерская — галерея](media/showcase-v1.33.3/snow-workshop-desktop.jpg)

![Снежная мастерская — конструктор](media/showcase-v1.33.3/snow-constructor-desktop.jpg)

</details>

[Четыре сезона](SEASONS.md) · [Снежная мастерская](WINTER-BLUE.md)

## Мобильный интерфейс

Адаптивные карточки, нижняя навигация, прокрутка вкладок, полноэкранные или компактные диалоги. Можно добавить LuCI на домашний экран телефона.

![Мобильный интерфейс](media/showcase-v1.33.3/mobile-triptych.jpg)

<details>
<summary>Другие примеры</summary>

<p align="center">
  <img src="media/showcase-v1.33.3/devices-list-mobile.jpg" width="30%" alt="Мобильный интерфейс">
  <img src="media/showcase-v1.33.3/monitor-overview-mobile.jpg" width="30%" alt="Мобильный интерфейс">
  <img src="media/showcase-v1.33.3/monitor-tg-mobile.jpg" width="30%" alt="Мобильный интерфейс">
</p>

</details>

## Штатные страницы LuCI

Стандартные страницы используют оформление Nightfall и сохраняют исходную логику LuCI. Здесь примеры System, DNS и Wireless; подписи штатных форм берутся из установленного перевода LuCI.

![LuCI System · macOS](media/showcase-v1.33.3/luci-system-system.jpg)

<details>
<summary>Другие примеры</summary>

![LuCI DNS · Liquid Glass](media/showcase-v1.33.3/luci-network-dns.jpg)

![LuCI Wireless · Liquid Glass](media/showcase-v1.33.3/luci-network-wireless.jpg)

</details>

## Установка и сопровождение

Подписанная TAR-установка и обновление, проверка совместимости и откат, резервная копия, режим Lite, внешнее хранение статистики. APK→TAR — отдельный сценарий миграции, а не обновление всех пакетов OpenWrt.

[README.md](../README.md) · [Подробный справочник функций](FEATURES.md) · [APK → TAR](PACKAGED-INSTALLS.md) · [Backup](backup-restore.md) · [Traffic / IPv6 / RAM](traffic-accounting.md) · [WDS](native-wds.md) · [FAQ](../FAQ.md)

### Южный берег · новый пресет

Реальный интерфейс Nightfall на изолированном стенде с демонстрационными показателями и оригинальной панорамой; значения вымышлены.

[Тёмная тема](media/vice-coast/overview-dark.jpg) · [Светлая тема](media/vice-coast/overview-light.jpg) · [Телефон](media/vice-coast/mobile-dark.jpg)

## Расширенная персонализация (в разработке)

12 форм плиток «Сейчас», три представления (тренды, приборы, список) и независимый вид телефона. Новые формы включают круг, овал, капсулу и органические контуры; зимняя шапка следует форме. Группы показателей (сеть, ресурсы, система), карта долей только показанных клиентов за сутки, фильтр проблем и возраст образца, компактные индикаторы в заголовке (телефон отдельно), состав быстрых действий Обзора (4 штатных + QR/табло) и вертикального меню Монитора (8 штатных), безопасный отчёт с предпросмотром без имён, адресов и исходного JSON. Всё опционально; исходное отображение и подтверждения опасных команд сохранены.

На одной и той же странице переключите вкладки с линии на сегменты, затем верните «Как у темы». Для сравнения сезонного фона временно остановите его в разделе «Ещё»: графики останутся живыми, а исходный фон можно сразу вернуть.

**Новая персонализация входа.** Шестерёнка прямо на экране входа открывает настройки для текущего браузера: пять вариантов стиля, три компоновки, десять видов часов и карточек, календарь и управление фоном и эффектами. На телефоне широкая сводка располагается над формой. Штатный вид остаётся по умолчанию. Общие настройки доступны только администратору после входа; серверная политика LAN-only / выключено не обходится визуальными настройками. См. [справочник функций](FEATURES.md).

Единые контурные SVG-значки обозначают состояния и раскрытия в «Обзоре», «Устройствах», Мониторе и персонализации. Состояние различается по символу и тексту, а не только по цвету; сохраняются клавиатурное управление и режим высокого контраста.
