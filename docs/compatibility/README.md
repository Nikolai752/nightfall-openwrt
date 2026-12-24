# Nightfall compatibility · Совместимость · 兼容性

[Русский README](../../README.md) · [English README](../../README.en.md) · [简体中文](../../README.zh-CN.md)

Target platform / Целевая платформа / 目标平台: **OpenWrt 25.12 with LuCI**.

| Router · Роутер · 路由器 | RAM | OpenWrt | Evidence · Статус · 状态 |
| --- | --- | --- | --- |
| Cudy WR3000U-256MB v1 | 256 MB | 25.12.6 | Maintainer's reference hardware / основное тестовое устройство / 维护者测试设备 |

Previous hardware tests on the reference device covered Collector and Telegram startup, alerts, device/application statistics, USB history persistence and backup/restore. This is not a certification of every release, feature or third-party package. Other models are not yet confirmed in this list; absence from the table does not mean incompatibility.

На основном устройстве в предыдущих сборках проверялись запуск Collector и Telegram, уведомления, статистика устройств и приложений, история на USB, резервное копирование и восстановление. Это не подтверждение всех функций, версий или сторонних пакетов. Отсутствие модели в таблице не означает несовместимость.

此前的实机测试涵盖 Collector 和 Telegram 启动、通知、设备及应用流量统计、USB 历史记录以及备份与恢复。这不代表所有版本、功能或第三方软件包均已通过测试。未列出的型号并不意味着不兼容。

## Проверки поиска имён · Name lookup checks · 名称查询验证

Нативные тесты на OpenWrt 25.12.6 и 25.12.7 используют изолированное окружение, не домашний роутер. Native .6/.7 coverage validates the lookup, pairing and keep-list logic; it does not certify every device, configuration or firmware upgrade. 在隔离环境中测试不能代替具体固件与设备的实机验证。 [RU](../relay-client-names.md) · [EN](../relay-client-names.en.md) · [中文](../relay-client-names.zh-CN.md).

## Share your results · Поделитесь результатами · 分享测试结果

[Open an issue / Создать Issue / 提交反馈](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose) with your router model, architecture, RAM, OpenWrt and Nightfall versions, installation method, Full/Lite mode, tested features and reproducible issues. Do not include IP/MAC addresses, tokens, private logs, DNS maps or backups.

Укажите модель, архитектуру, объём RAM, версии OpenWrt и Nightfall, способ установки, режим Full/Lite, проверенные функции и найденные ошибки. Не публикуйте IP/MAC, токены, личные журналы, DNS-карты и резервные копии.

请提供型号、架构、内存、OpenWrt 与 Nightfall 版本、安装方式、Full/Lite 模式、已测试功能及复现步骤。请勿公开 IP/MAC、令牌、私人日志、DNS 映射或备份。
