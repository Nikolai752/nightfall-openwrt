# Не выпущено · Unreleased · 未发布

Эти изменения ещё не входят в опубликованный релиз v1.31.0. / These changes are not part of the published v1.31.0 release. / 以下更改不属于已发布的 v1.31.0 版本。

## Русский

- **Wi-Fi / Cudy RE3000 v1.0:** опциональный автоматический сбор штатной таблицы и ручной запасной импорт. Снимки показывают диапазон, сигнал, длительность и IPv4; IPv6 — только по актуальному индивидуальному LAN/NDP соответствию. Разбор девятистолбцовой английской таблицы учитывает отдельную мобильную/настольную разметку и строго проверяет MAC/IP. Не угадывает неизвестные показатели. Проверяемый HTTPS либо явно выбранный HTTP с проверкой ключа и предупреждением. Трафик и правила блокировки неизменны; секреты не входят в копии Nightfall. Синтетические, браузерные и разовые A/B-проверки прошли: на одном реальном ответе новый парсер обработал 6 из 6 клиентов вместо отказа прежней версии. Повторный автономный опрос и отображение после обновления пакета ещё предстоит проверить. [Инструкция и ограничения](cudy-re3000.md#русский).

## English

- **Wi-Fi / Cudy RE3000 v1.0:** optional authenticated stock table collection with manual fallback. Snapshots show band, RSSI, duration and IPv4; IPv6 requires current individual LAN/NDP evidence. The nine-column English table parser handles separate mobile/desktop markup and strictly checks MAC/IP identity without guessing unknown measurements. Verified HTTPS, or explicit HTTP opt-in with key verification and a warning. Traffic and firewall rules are unchanged; Nightfall backups exclude secrets. Synthetic, browser and one-off A/B tests passed: on the same real response the revised parser handled 6 of 6 clients instead of the earlier rejection. Recurring autonomous polling and display after package update still require testing. [Instructions and limitations](cudy-re3000.md#english).

## 简体中文

- **Wi-Fi / Cudy RE3000 v1.0：** 可选身份验证采集原厂表格并提供手动备用方式。快照显示频段、信号、时长及 IPv4；IPv6 需当前独立 LAN/NDP 证据。九列英文表格解析器兼容移动端和桌面端独立标记，严格核验 MAC/IP，不猜测未知测量值。验证 HTTPS，或明确选择 HTTP、核验公钥并提示风险。不改变流量统计及防火墙规则；Nightfall 备份不包含秘密。修复通过模拟、浏览器及一次 A/B 测试：同一实机响应原先被拒绝，修正版成功处理 6/6 个客户端。更新软件包后的持续自动轮询和显示仍待验证。[操作说明及限制](cudy-re3000.md#简体中文)。
