# Не выпущено · Unreleased · 未发布

Эти изменения ещё не входят в опубликованный релиз v1.31.0. / These changes are not part of the published v1.31.0 release. / 以下更改不属于已发布的 v1.31.0 版本。

## Русский

- **Wi-Fi / Cudy RE3000 v1.0:** необязательный автоматический опрос штатного репитера с локальной настройкой входа и ручной запасной импорт. Снимки доступны в «Обзоре» и «Монитор ресурсов → Wi-Fi»: сигнал, диапазон, длительность, IPv4; IPv6 — только по подтверждённому индивидуальному LAN/NDP соответствию. Прямые подключения имеют приоритет. Проверяемый HTTPS; для HTTP-only отдельное согласие, проверка ключа и предупреждение о незашифрованной сессии. Секреты исключены из резервных копий Nightfall. Учёт трафика и блокировки не меняются. [Инструкция и ограничения](cudy-re3000.md#русский). Реальные таблица и получение публичного ключа подтверждены; сквозной автоматический сбор на устройстве ещё не подтверждён. Исправлено отклонение заполненной страницы штатной прошивки 2.5.33 при разборе девятистолбцовой таблицы с дублирующей разметкой, служебной строкой и полем пароля в том же ответе; проверка на синтетическом образце, повторный аппаратный тест ещё нужен. Ошибки ответа/таблицы обозначаются безопасными фиксированными кодами без содержимого ответа или секретов.

## English

- **Wi-Fi / Cudy RE3000 v1.0:** optional authenticated polling of the stock repeater, locally configured, with manual snapshot fallback. Overview and Resource Monitor → Wi-Fi display band, RSSI, duration and IPv4; IPv6 requires current individual LAN/NDP confirmation. Direct associations take priority. Verified HTTPS, or explicit HTTP-only opt-in with a verified login key and clear session exposure warning. Nightfall backups exclude credentials. Traffic accounting and enforcement are unchanged. [Instructions and limitations](cudy-re3000.md#english). The real table and retrieval of the public login key have been observed; end-to-end automatic collection on the device is not yet verified. Fixed rejection of the populated stock firmware 2.5.33 page with a nine-column table, duplicate markup, a housekeeping row and a password control in the same response; tested with a synthetic reproduction, further device verification pending. Response/table failures expose fixed diagnostic codes only, not response contents or secrets.

## 简体中文

- **Wi-Fi / Cudy RE3000 v1.0：** 可选、本地配置的原厂中继器身份验证轮询及手动快照备用方式。概览和“资源监控 → Wi-Fi”显示频段、信号、时长及 IPv4；仅当当前 LAN/NDP 唯一确认时才显示客户端 IPv6。直连优先。验证 HTTPS；仅支持 HTTP 时明确选择并核验登录公钥，显示会话未加密警告。Nightfall 备份不包含凭据，不改变流量统计或封锁。[操作说明及限制](cudy-re3000.md#简体中文)。已观察到实机表格及登录公钥读取；尚未确认实机完整自动采集。修复原厂固件 2.5.33 已填充页面因九列表格、重复标记、辅助空行及同一响应中的密码输入框而被错误拒绝的问题。已通过模拟复现，仍需实机验证。响应及表格错误仅显示固定诊断代码，不披露响应内容或秘密。
