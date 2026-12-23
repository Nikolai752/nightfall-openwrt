# Cudy RE3000 v1.0 · Ручной снимок клиентов / Manual client snapshot / 手动客户端快照

[Русский](#русский) · [English](#english) · [简体中文](#简体中文) · [Документация / Documentation / 文档](README.md)

## Русский

**Экспериментальная функция, ещё не выпущена.** Целевая модель — Cudy RE3000 v1.0 со штатной прошивкой 2.5.33. Проверки проводятся на синтетических данных; работа на реальном роутере ещё не подтверждена.

1. Откройте штатный веб-интерфейс репитера и самостоятельно войдите в него. На странице «Устройства» (Devices) выделите и скопируйте только видимую таблицу клиентов, а не всю страницу.
2. В Nightfall откройте «Статус → Обзор → Wi-Fi сейчас» или «Монитор ресурсов → Wi-Fi». В разделе импорта Cudy вставьте скопированную таблицу. Для обновления снимка повторите копирование из штатного интерфейса.
3. Группа «Cudy RE3000» показывает данные самого репитера: диапазон Wi-Fi, уровень сигнала клиента (дБм), продолжительность подключения на момент импорта и IPv4, если они присутствуют в таблице. Это снимок, а не измерения в реальном времени. Текущее прямое Wi-Fi-подключение к роутеру имеет приоритет над данными репитера.

IPv6 не берётся из текста снимка. Адрес отображается только при подтверждённом сопоставлении актуальных LAN/NDP-данных с уникальным MAC клиента, а не общим MAC репитера. Иначе адрес остаётся неизвестным. Импорт не меняет статистику приложений и трафика, DNS Observer, правила доступа или блокировку IPv6.

Не копируйте пароль, cookies, HAR, HTML-код страницы, токены или настройки репитера. Nightfall не входит в репитер автоматически, не опрашивает его в фоне и не отправляет снимок на роутер. Снимок хранится в текущей вкладке браузера: через 5 минут он считается устаревшим, через 1 час отбрасывается. Его можно удалить в любой момент. Не публикуйте таблицу со своими IP и MAC в Issues.

## English

**Experimental feature, not yet released.** Intended for Cudy RE3000 v1.0 running stock firmware 2.5.33. Tests use synthetic data; operation on physical hardware has not yet been confirmed.

1. Open the repeater's stock web interface and sign in yourself. On the Devices page, select and copy only the visible client table, not the entire page.
2. In Nightfall, open Status → Overview → Wi-Fi now or Resource Monitor → Wi-Fi. Paste the copied table into the Cudy import section. Copy it again from the stock interface to refresh the snapshot.
3. The “Cudy RE3000” group displays the repeater's own readings: client Wi-Fi band, RSSI (dBm), connection duration at import and IPv4, when present in the table. These are snapshot values, not live measurements. A current direct Wi-Fi association with the router takes priority over repeater evidence.

IPv6 is not imported from the snapshot text. An address is shown only when current trusted LAN/NDP evidence matches the client's unique MAC, never the repeater's shared MAC. Otherwise the address remains unknown. Import does not alter application or traffic accounting, DNS Observer, access rules or IPv6 enforcement.

Do not copy passwords, cookies, HAR files, page source HTML, tokens or repeater settings. Nightfall does not log in automatically, poll the repeater in the background or send the snapshot to the router. The snapshot stays in the current browser tab: it is stale after 5 minutes and discarded after 1 hour. Clear it manually at any time. Do not post a table containing your IP or MAC addresses in public issues.

## 简体中文

**实验性功能，尚未发布。** 目标设备为使用原厂固件 2.5.33 的 Cudy RE3000 v1.0。测试使用模拟数据，尚未确认实机运行效果。

1. 打开中继器的原厂网页管理界面并自行登录。在“设备”(Devices) 页面中仅选择并复制可见的客户端表格，不要复制整个网页。
2. 在 Nightfall 中打开“状态 → 概览 → 当前 Wi-Fi”或“资源监控 → Wi-Fi”。将复制的表格粘贴到 Cudy 导入区域。需要刷新快照时，请重新从原厂界面复制表格。
3. “Cudy RE3000”分组显示中继器自身提供的数据：客户端 Wi-Fi 频段、信号强度（dBm）、导入时的连接时长及 IPv4 地址（以表格中存在的数据为准）。这些是快照值，而非实时测量数据。路由器当前确认的直连 Wi-Fi 关联优先于中继器快照。

不会从快照文本导入 IPv6。仅当当前可信 LAN/NDP 数据与客户端唯一的 MAC 地址匹配时才显示 IPv6 地址，不能使用中继器的共享 MAC；否则地址保持未知。导入不会改变应用或流量统计、DNS Observer、访问控制规则及 IPv6 封锁行为。

请勿复制密码、Cookie、HAR 文件、网页 HTML 源代码、令牌或中继器设置。Nightfall 不会自动登录、在后台轮询中继器或将快照发送至路由器。快照保存在当前浏览器标签页内：5 分钟后标记为过期，1 小时后丢弃。可随时手动清除。请勿在公开 Issue 中发布包含自己的 IP 或 MAC 地址的表格。
