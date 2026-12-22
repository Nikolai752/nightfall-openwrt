# Nightfall v1.31.0

[CHANGELOG](../CHANGELOG.md) · [38 проверок / regression matrix / 回归检查](audit-checklist.md)

## Офлайн-сравнение / Offline replay / 离线复测

```sh
python3 tools/verify-traffic-upgrade-1.31.py v1.30.34 HEAD
```

[Тест / test / 测试](../tools/verify-traffic-upgrade-1.31.py) · Linux, Git, Python 3, C compiler, awk, POSIX shell. Both trusted Git commits must already be present locally. Baseline: `a8ccc68b1d062dc53fcf209739115dfa40e302a3` (v1.30.34); the original main `34e856b` differs from the tag only in published update metadata. The test extracts production sources into a temporary directory, prints both exact SHAs, and neither changes the checkout nor contacts a router or the network.

## Русский

- **Трафик WAN и USB.** Позднее подключение диска сохраняет уже накопленный суточный итог. После переключения WAN отсчёт начинается от нового интерфейса без ложного скачка.
- **Трафик устройств.** Считаются глобальные IPv6-адреса из подтверждённых префиксов LAN; свои адреса роутера исключены, правила IPv4 и IPv6 разбираются отдельно. После смены владельца DHCP-адреса старые байты не переходят новому устройству. Неоднозначные приращения остаются в общем итоге; исправление не пересчитывает старые архивы и не расширяет блокировку IPv6 за репитером.
- **Обзор и история.** Значения «Сегодня» и «Вчера» не подменяют друг друга; просроченная скорость не выглядит текущей. При недоступном лимите conntrack сбор продолжается, отключённый ping не рисует 100% потерь. При холодном запуске история температур остаётся корректной, исчезнувший датчик помечается как недоступный. Сводка учитывает все действующие предупреждения.
- **Wi‑Fi.** Первое подключение после пустого списка попадает в события. Сбой одного радиомодуля не скрывает результаты остальных. Совет по каналу даётся только для ширины 20 МГц и при подтверждённых разрешённых частотах. Свёрнутая карточка доступа не запускает активные опросы.
- **Настройки, гостевая сеть и копии.** Одновременные изменения настроек применяются последовательно. Неудачная попытка автоотключения гостевой сети не стирает таймер. Списки настроек сохраняются при штатном sysupgrade; чтение передаваемых частей архива ограничено. При удалении Nightfall не затрагиваются отдельные установки Doctor и Observer.
- **DNS и диагностика.** Учитывается выбранный источник DNS-журнала. Observer ограничивает частоту обслуживания кэша; ревизия его нативного пакета повышена до `1.0.0-r2`. Экспорт диагностики скрывает идентификаторы; журнал и имена Wi‑Fi отображаются как текст.
- **Telegram.** Кнопка группы сохраняет связь с её идентификатором и выбранным действием после перестановки групп. На доставку суточного отчёта отведено 15 минут, попытки не чаще раза в минуту; результат отмечается после подтверждения Telegram. При потере самого ответа повтор всё ещё возможен. Если проверка маршрута не стартовала, её блокировка освобождается.
- **Доступ и обновления.** Для роли просмотра доступны статус, история и ограниченный набор настроек; изменение конфигурации, правил, обновления и операции с копиями требуют прав записи. Неопределённая политика WAN больше не называется безопасной. Ошибки снятия запрета nft, действий баннера устройства и установки обновления видны пользователю. Исправлен порядок последовательных тестовых сборок.
- **Персонализация.** Импорт/экспорт сохраняет порядок плиток, пороги, координаты и поля экрана входа. Скрытую плитку можно включить; исправлены ярлык Wi‑Fi в PWA, распознавание Android TV и контраст журнала. Упрощены общие стили быстрых действий без смены палитр. Фон загружает эффекты только выбранной сцены.
- **Сборка и проверки.** В примерах используются синтетические устройства. Добавлены проверки WebKit на мобильном размере и сборки трёх APK официальным OpenWrt SDK. Основным остаётся подписанный архив; нативные пакеты проверяются отдельно, без изменения способа установки.

**Проверка распознавания.** На одинаковых синтетических DNS A/AAAA и двух снимках conntrack в обеих версиях совпали приложения, маршруты и все байты шести ранее учтённых потоков: 218 331 принято / 24 996 отправлено. Это YouTube, Google, Telegram, GitHub и Netflix у прямых и подключённых через ретранслятор клиентов. Без более точного DNS-свидетельства работает кэш Steer. Новое: появилось 27 777/7 222 байт подтверждённого глобального IPv6 из LAN; без IPv6-политики маршрут не выдаётся за VPN. При смене владельца адреса ни один байт не потерян. Двойное восстановление 503 синтетических строк сохранило 10 файлов побайтово; семь ответов интерфейса истории совпали. Это не замер производительности и не запись настоящего трафика.

**Что проверить на роутере перед выпуском:** на тестовом архиве из этого PR отключить и снова подключить USB с историей, проверить переключение WAN без скачка, сравнить трафик прямого и одного клиента за репитером, проверить доставку отчёта Telegram и резервное копирование настроек. Сначала сохранить отдельную резервную копию. Автоматические тесты не проверяют реальный offload или sysupgrade.

## English

- **WAN and USB traffic.** Mounting history storage late preserves the day's running total. Switching WAN establishes a fresh counter baseline instead of adding a spurious spike.
- **Per-device accounting.** Global IPv6 addresses count only within observed LAN prefixes; router addresses are excluded and IPv4/IPv6 policy tables are interpreted separately. Reassigning a DHCP address no longer attributes old bytes to its next owner. Ambiguous increments stay in the aggregate; old archives are not reconstructed, and IPv6 enforcement behind a repeater is unchanged.
- **Overview and history.** Today and yesterday use independent values; expired rates are not shown as current. A missing conntrack limit does not stop the collector, and disabled ping is not reported as 100% loss. Cold-start temperature history stays valid, a missing sensor is marked unavailable, and the summary counts all active alerts.
- **Wi‑Fi.** The first join after an empty station list is recorded. One failed radio cannot erase the others' results. Channel advice requires a 20 MHz channel and a confirmed regulatory frequency list. A collapsed access panel no longer sends active probes.
- **Settings, guests and backups.** Concurrent configuration changes are serialized; a failed guest auto-shutdown keeps its timer. Configuration lists survive standard sysupgrade; reading backup chunks is bounded. Removing Nightfall preserves separately installed Doctor and Observer packages.
- **DNS and diagnostics.** The selected DNS log source is used. Observer bounds the frequency of cache maintenance, and its native package revision is now `1.0.0-r2`. Diagnostic exports mask identifiers; log entries and Wi‑Fi names are rendered as text.
- **Telegram.** Group buttons keep their stable group ID and intended action when groups are reordered. Daily reports retry for 15 minutes, at most once per minute, and are marked sent only after acknowledgment. A lost acknowledgment can still cause a duplicate. A failed route-check start clears its lock.
- **Permissions and updates.** Viewers get status, history and limited settings; configuration writes, rule changes, backups and updates require write access. Unknown WAN policy is not labelled safe. Failed nft unban, device-banner and update actions report errors. Consecutive test builds are ordered correctly.
- **Personalisation.** Import/export retains tile order, thresholds, coordinates and login fields. Hidden tiles can be re-enabled; the Wi‑Fi PWA shortcut, Android TV classification and log contrast are corrected. Quick-action styles share unchanged palettes; only the selected scene's effects load.
- **Build and verification.** Public examples now use synthetic devices. CI includes mobile-size WebKit checks and builds three APKs with the official OpenWrt SDK. The signed archive remains the default; native packages are checked independently without changing the installation method.

**Traffic recognition replay.** For six previously recognized flows, the real C Observer and Collector produced the same names, routes and bytes in both versions: 218,331 received / 24,996 sent. Client-specific evidence still wins on a shared CDN, and Steer remains a fallback. Only confirmed global LAN IPv6 added 27,777/7,222 bytes; an unverified IPv6 route is no longer labelled VPN. DHCP reassignment preserved every byte. Double restore preserved 10 synthetic archive files byte-for-byte; seven history responses matched across 503 service rows. This is not a hardware performance or live-traffic measurement.

**Before release:** with a separate backup and this PR’s test archive, verify late USB remount, WAN failover without a spike, traffic attribution for one direct client and one client behind a wireless repeater, Telegram delivery and settings backup. CI does not validate real offload or sysupgrade.

## 简体中文

- **WAN 和 USB 流量：** 延迟挂载历史存储时保留当天累计值。切换 WAN 时以新接口计数为起点，不产生虚假峰值。
- **设备流量：** 仅统计已确认 LAN 前缀内的全球 IPv6 地址，排除路由器自身地址，并分别处理 IPv4 与 IPv6 策略表。DHCP 地址换人后，旧流量不再归入新设备；无法确定归属的增量只计入总量。不会回算旧档案，也不会改变中继后的 IPv6 封锁行为。
- **概览与历史：** 今天和昨天分别取值；过期速率不再显示为实时速度。缺少 conntrack 上限不再中断采集，停用 ping 不再显示为 100% 丢包。冷启动时温度历史格式正确；消失的传感器标为不可用，概览会统计所有生效的警报。
- **Wi‑Fi：** 空站点列表后的首次加入会记录为事件。单个无线电故障不会清空其他结果。仅对监管频率列表已确认的 20 MHz 信道提供建议。折叠访问面板后不再主动探测。
- **设置、访客网络与备份：** 并发配置写入依次执行。访客网络自动关闭失败后保留计时器。标准 sysupgrade 保留配置列表，读取备份分块时限制大小。卸载 Nightfall 时保留独立安装的 Doctor 和 Observer。
- **DNS 与诊断：** 使用实际设置的 DNS 日志来源，限制 Observer 缓存维护频率，其原生软件包修订号升至 `1.0.0-r2`。诊断导出隐藏标识符；日志条目与 Wi‑Fi 名称按纯文本显示。
- **Telegram：** 群组按钮按稳定 ID 和原定操作执行，重新排列群组不会导致误操作。每日报告在 15 分钟内重试，间隔至少一分钟；收到确认后才标记成功。确认响应丢失时仍可能重复投递。路由检查无法启动时释放锁。
- **权限与更新：** 只读用户可查看状态、历史及有限设置；修改配置和规则、备份及更新需要写权限。未知的 WAN 策略不再标为安全。取消 nft 封锁、设备横幅操作及安装更新失败时显示错误。修正连续测试构建的版本排序。
- **个性化：** 导入和导出保留磁贴顺序、阈值、坐标及登录字段。修复重新启用隐藏磁贴、Wi‑Fi PWA 快捷方式、Android TV 分类与日志对比度。快捷操作共用样式但保留原配色，仅加载所选背景场景的效果。
- **构建与验证：** 公开示例使用合成设备数据。CI 新增移动尺寸 WebKit 检查，并通过官方 OpenWrt SDK 构建三个 APK。默认仍使用已签名压缩包；原生软件包独立验证，不改变安装方式。

**流量识别回放：** 使用相同的合成 DNS 与连接跟踪样本，两版对原有六条连接得到相同的应用、路由和字节数：下载 218331、上传 24996。共享 CDN 仍优先使用客户端专属证据，无此证据时可回退到 Steer。确认的 LAN 全球 IPv6 新增 27777/7222 字节；无法确认的 IPv6 路由不再标为 VPN。DHCP 地址易主不丢字节。连续恢复两次后 10 个合成归档文件逐字节一致，503 行应用记录的七种历史查询结果一致。这不是实机性能或真实流量测试。

**发布前检查：** 先另行备份，再用本 PR 的测试归档验证 USB 存储重新挂载、WAN 切换时无虚假流量峰值、直连和无线中继设备各一台的流量归属、Telegram 报告送达及设置备份。CI 无法验证真实硬件加速或 sysupgrade。
