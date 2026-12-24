# Безопасность · Security · 安全

## Русский

Если ошибка может раскрыть данные, предоставить посторонний доступ или нарушить работу роутера, сообщите о ней конфиденциально.

1. Откройте [Security → Advisories](https://github.com/Nikolai752/nightfall-openwrt/security/advisories). Если есть кнопка **Report a vulnerability**, используйте её.
2. Если кнопки нет, [создайте запрос на приватный канал](https://github.com/Nikolai752/nightfall-openwrt/issues/new?title=Private%20contact%20request&body=Please%20provide%20a%20private%20contact%20channel.). В публичном запросе достаточно просьбы связаться. Не описывайте уязвимость и не указывайте личные контакты.
3. В приватном сообщении укажите версии Nightfall и OpenWrt, модель, затронутую функцию, условия, ожидаемое и фактическое поведение. Используйте обезличенный пример.

Не публикуйте токены Telegram, пароли, закрытые ключи, настройки прокси, резервные копии, DNS-карты и полные журналы. Если секрет уже опубликован, замените его. Для обычных ошибок используйте [форму Issue](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose).

Для диагностики WDS не публикуйте вывод `wifi-wds`, таблицу имён, файлы `/etc/config/rpcd`, закрытый ключ TLS или архив sysupgrade. В общедоступном отчёте достаточно версии, состояния службы и количества строк на вымышленных примерах; пароль для проверки не нужен.

## English

Report possible data exposure, unauthorized access or router disruption privately. Open [Security → Advisories](https://github.com/Nikolai752/nightfall-openwrt/security/advisories) and choose **Report a vulnerability** if available. Otherwise, [request a private channel](https://github.com/Nikolai752/nightfall-openwrt/issues/new?title=Private%20contact%20request&body=Please%20provide%20a%20private%20contact%20channel.) without posting technical details or personal contacts.

Privately include the Nightfall and OpenWrt versions, router model, affected feature, conditions, expected result and actual behavior. Use sanitized examples. Keep tokens, passwords, private keys, proxy settings, backups, DNS maps and raw logs private. Rotate any exposed secret. Use [Issues](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose) for ordinary bugs.

For WDS reports, do not publish raw `wifi-wds` output, the name table, `/etc/config/rpcd`, TLS private keys or sysupgrade archives. Use versions, service state, counts and fictional examples; troubleshooting does not require your password.

## 简体中文

如发现可能导致数据泄露、未授权访问或路由器异常的问题，请私下报告。打开 [Security → Advisories](https://github.com/Nikolai752/nightfall-openwrt/security/advisories)，如有 **Report a vulnerability** 按钮，请点击提交。若没有，请[请求私下联系渠道](https://github.com/Nikolai752/nightfall-openwrt/issues/new?title=Private%20contact%20request&body=Please%20provide%20a%20private%20contact%20channel.)，不要公开技术细节或个人联系方式。

请在私下报告中提供 Nightfall 与 OpenWrt 版本、设备型号、相关功能、触发条件、预期及实际结果，使用脱敏示例。请勿公开令牌、密码、私钥、代理设置、备份、DNS 映射表或原始日志。如有密钥泄露，请立即更换。普通问题请使用 [Issues](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose)。

反馈 WDS 问题时不要发布 `wifi-wds` 原始输出、名称表、`/etc/config/rpcd`、TLS 私钥或 sysupgrade 备份。请提供版本、服务状态、数量及虚构示例；排查不需要提供密码。
