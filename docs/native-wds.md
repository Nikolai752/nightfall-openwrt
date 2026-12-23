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

**Optional remote measurements (design only).** For occasional verification, the repeater's normal authenticated LuCI Wireless page already shows its own associated stations. No remote polling is enabled or required. If a separate telemetry feature is implemented, use an explicitly provisioned read-only account on the repeater with a purpose-limited RPC method returning only station fields, authenticated transport with the repeater identity verified, and bounded, short-lived samples (one per AP, not per client). Join only a fresh sample from the configured repeater to the same locally verified endpoint MAC. Never use a router administrator password, a generic shell/exec RPC, or plaintext HTTP. When identity, freshness or source is uncertain, leave the signal blank. This PR does not provide that optional service.

## В разработке / Unreleased / 未发布

- RU: «Wi‑Fi сейчас» и «Wi‑Fi-клиенты» показывают адреса за прозрачным WDS-мостом OpenWrt без DHCP-аренды, если их подтверждают порт моста и ARP/NDP. В «Доступе в интернет» известное сетевое оборудование выделено отдельно. Данные разных радиоклиентов не объединяются по имени; сигнал репитера не подставляется клиенту.
- EN: Both Wi-Fi views now group confirmed IPv4/IPv6 endpoints behind native OpenWrt WDS, even without a DHCP lease. The monitor loads WDS on tab entry. No inferred client RSSI or traffic-accounting changes.
- 中文：概览及资源监控可显示原生 WDS 网桥后经确认的 IPv4/IPv6 设备，无需 DHCP 租约；打开资源监控标签页时即读取 WDS 列表，不推测终端信号，不改变流量统计。

