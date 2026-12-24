# Прозрачный WDS / Native WDS / 原生 WDS

**Русский.** На главном OpenWrt с четырёхадресным WDS карточка **Статус → Обзор → Wi‑Fi сейчас** и вкладка **Монитор ресурсов → Wi‑Fi-клиенты** показывают устройства за каждым подтверждённым портом WDS. Например, если таблица моста относит MAC телефона к порту WDS, а таблица соседей LAN подтверждает его IPv4 или IPv6, телефон виден даже без записи DHCP. В Мониторе список запрашивается сразу при открытии вкладки, без ожидания общего опроса. Кружок открывает подробности; строка моста в Обзоре управляет раскрытием. Пароль, Python, прошивка определённого производителя, Интернет и установка на репитер не нужны.

**English.** The Overview Wi-Fi card and Resource Monitor Wi-Fi client list group verified addresses by native four-address WDS port. Bridge forwarding entries identify the path; ARP/NDP on the same LAN verifies the client address. Multiple addresses belonging to one MAC share one row, even without DHCP. A client on a physical LAN port is not a WDS client. If the driver does not identify a unique peer MAC, a named bridge-port group is used instead of inventing a device. STALE means recently seen, not necessarily online. Unsupported or incomplete observations are omitted; existing direct stations and legacy relay detection remain available.

**中文。** 在主 OpenWrt 上，概览和资源监控的无线客户端列表按已确认的四地址 WDS 网桥端口分组显示设备。LAN 的 ARP/NDP 邻居记录与转发表必须匹配；无需 DHCP 租约。IPv4 和 IPv6 地址可以合并到同一设备。无需安装 Python、输入密码或更改中继器设置。只显示已确认的信息，不把无线桥接链路的信号误认为终端信号。

**Доступ в интернет / Internet access / 互联网访问.** В Обзоре подтверждённые радиопиры WDS и уже известные общие MAC ретрансляторов выделяются в раздел «Сетевое оборудование». Обычные устройства, в том числе не распознанный автоматически интерфейс управления, остаются в общем списке. Каждый MAC сохраняет свои правила и действия. Confirmed WDS peers and already-identified shared relay MACs are grouped visually, with no change to identity or enforcement. 已确认的 WDS 对端及共享中继 MAC 单独显示；不合并地址、不改变访问规则。

**Граница измерения / Measurement boundary.** Порт подтверждает путь через мост, но не способ подключения к самому репитеру: за ним могут быть как Wi-Fi-, так и проводные устройства, включая его интерфейс управления. Само имя не доказывает, что устройство является репитером. Сигнал и скорость радиолинка клиента на другом AP неизвестны. Диапазон группы относится к связи между роутерами; он не присваивается клиентам. Учёт трафика, история, классификация и блокировки от этого режима не меняются.

Диагностика только для чтения на главном роутере:

```sh
/usr/libexec/nightfall-history wifi-wds
```

`ports`: [WDS-интерфейс, родительский AP, MAC радиопира либо пусто, частота в МГц либо 0]; `members`: [WDS-интерфейс, MAC, IP, состояние соседа]. Если ни один подходящий порт не найден, дополнительных запросов к сетевым службам не требуется. Нужен мост непосредственно на интерфейсе LAN; нет попыток угадать VLAN или маршрутизируемые/NAT-адреса.

## Штатный список Wi-Fi / Stock wireless list / 原生无线列表

**Русский.** В «Подключённых клиентах» Обзора (компактный список Nightfall) и «Сеть → Беспроводная сеть» (штатный список LuCI) метка WDS добавляется только к подтверждённому MAC радиопира на том же AP/VLAN или родительском AP. Этот список по-прежнему показывает реальные ассоциации основной точки доступа; конечные устройства за мостом в него не добавляются. При отсутствии данных метка скрывается, управление Wi-Fi остаётся штатным. Если нужны собственные сигналы клиентов репитера, откройте его страницу беспроводной сети самостоятельно; удалённый сбор Nightfall не выполняет.

**English.** The compact Overview list and stock Network → Wireless list mark a confirmed peer only when its MAC and AP interface match the local WDS evidence. It does not insert downstream endpoints or modify the stock controls. When evidence is unavailable, the marker disappears. The repeater's own wireless page remains the source of its client signal measurements; Nightfall performs no remote polling.

**中文。** 概览紧凑列表和原生「网络 → 无线」列表仅在无线对端 MAC 和 AP 接口与本地 WDS 证据相符时添加 WDS 标记。不添加网桥后的终端，也不修改原有控制。证据不可用时隐藏标记。中继器自身客户端的信号仍需在中继器的无线页面查看，Nightfall 不进行远程轮询。

Вошло в **v1.31.1** / Included in **v1.31.1** / 已包含于 **v1.31.1**。

**Синхронизация имён / Name lookup / 名称查询 (v1.31.2).** Сам показ WDS на основной точке не требует пароля. Отдельная, необязательная служба позволяет сопряжённому Relay запросить подтверждённые имена по MAC. This is separate from the local WDS display: no remote client RSSI or traffic classification is added. 该可选功能与本地 WDS 显示独立，不提供远端信号或流量分类。 [Русский](relay-client-names.md) · [English](relay-client-names.en.md) · [简体中文](relay-client-names.zh-CN.md).
