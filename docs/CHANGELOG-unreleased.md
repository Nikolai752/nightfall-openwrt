# Не выпущено · Unreleased · 未发布

Эти изменения ещё не входят в опубликованный релиз v1.31.0. / These changes are not part of the published v1.31.0 release. / 以下更改不属于已发布的 v1.31.0 版本。

## Русский

- **Wi-Fi / Cudy RE3000 v1.0:** необязательный ручной импорт видимой таблицы клиентов штатной прошивки 2.5.33 в «Обзор» и «Монитор ресурсов → Wi-Fi». Показывает диапазон, сигнал клиента, время подключения на момент импорта и IPv4; IPv6 — только при однозначном подтверждении из актуальных данных LAN/NDP. Снимок устаревает через 5 минут и отбрасывается через час, не влияет на учёт трафика и блокировку. Без автоматического входа, фонового опроса или передачи снимка на роутер. [Инструкция и ограничения](cudy-re3000.md#русский). Проверки синтетические; реальное оборудование ещё не проверено.

## English

- **Wi-Fi / Cudy RE3000 v1.0:** optional manual import of the visible client table from stock firmware 2.5.33 into Overview and Resource Monitor → Wi-Fi. Shows band, client signal, connection duration at import and IPv4; IPv6 requires an unambiguous match from current LAN/NDP evidence. The snapshot becomes stale after 5 minutes and is discarded after an hour; traffic accounting and enforcement are unaffected. No automatic sign-in, background polling or upload to the router. [Instructions and limitations](cudy-re3000.md#english). Synthetic tests only; physical hardware is not yet verified.

## 简体中文

- **Wi-Fi / Cudy RE3000 v1.0：** 可选手动导入原厂固件 2.5.33 的可见客户端表格，显示在概览和“资源监控 → Wi-Fi”。显示频段、客户端信号、导入时的连接时长及 IPv4；仅当当前 LAN/NDP 数据能够唯一确认时才显示 IPv6。快照 5 分钟后标记为过期，1 小时后丢弃；不影响流量统计及封锁行为。不自动登录、不在后台轮询、不向路由器上传快照。[操作说明及限制](cudy-re3000.md#简体中文)。仅使用模拟数据测试，尚未完成实机验证。
