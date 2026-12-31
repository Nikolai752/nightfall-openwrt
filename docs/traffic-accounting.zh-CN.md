# 应用流量、VPN 和 IPv6

[Русский](traffic-accounting.md) · [English](traffic-accounting.en.md) · [简体中文](traffic-accounting.zh-CN.md)

## 三分钟客户端速率

在 **状态 → 设备** 中，顶部收发速率图汇总已经发布的 LAN/VLAN 客户端（IPv4 和 IPv6）互联网连接计量速率。该图不测量 WAN 端口、局域网内部流量或路由器自身的连接。因此数值可能不同于 WAN 速率及旧版设备列表中当前 IPv4 行的速率总和。

Collector 在成功采集周期后于 `/tmp/nightfall/client.speed.ram` 保留最近 180 秒内最多 64 条记录，包括时间、采样间隔、收发总速率及不完整计量标记。新增汇总不含 IP/MAC 地址、名称或单台设备历史，不写入浏览器、备份或 USB/闪存持久历史。每台设备的速率图仍在页面打开时积累；每日及多日累计计数沿用原有存储规则。新增汇总不再次遍历 conntrack；写入失败不会取消主要计量。

“无数据”、历史积累、采样缺失及流量卸载提示反映数据可信度，并非流量为零。Collector 必须运行且启用 conntrack 计量，需要连续数次成功采样；过期或失败的采样不会被插值填补。系统时间异常跳变或 Collector 重启时重新积累。启用流量卸载时，不应将该图当作完整吞吐量测量结果。

## 我的规则

1. 打开概览 → 按应用统计流量 → 未识别。点击域名旁的“＋ 规则”，选择目录中的应用、已有规则，或输入新名称并选择图标。
2. 没有 DNS 名称时，选择今天 → 识别诊断。可为无 DNS 的 TCP 或 UDP 记录添加精确目标。先确认服务归属。多个应用可能共用 CDN 地址，已确认的 DNS 名称可能优先。
3. 在“我的规则”中可追加地址、点击 × 移除单个地址后保存、临时停用规则或确认删除整条规则。规则适用于所有设备和路由。

例如，电视应用可包含 `video.example.org`、`stream.example.net` 和 `192.0.2.5/tcp/8443`。域名包含子域名。IPv4 或 IPv6 地址需指定协议和端口。每条规则支持 1 至 64 个地址，请求内容上限为 4096 字节。完全重复的地址会被拒绝。如果其他标签页已更改列表，请重新打开。

默认情况下，LuCI 和 Telegram 在读取时将“其他”中完全匹配的域名归入应用。关闭历史选项即可撤销该显示方式。原始计数和已分类流量不变。没有 DNS 或存在 CDN 冲突的历史流量仍归入“其他”。活动连接在重新连接前可能保留旧名称。

Nightfall 备份包含 `/etc/nightfall-apps.list`。编辑器只修改带有 `nf-ui` 标记的行。停用的规则以 `#nf-off:` 开头。手动记录会保留。TVIP 已包含 `tvip-media.net`，不会匹配所有 80 端口流量。

## 开关应用统计时如何保留 DNS 设置

启用时，Nightfall 将原有 dnsmasq 日志选项（`logqueries` 和 `logfacility`）保存到 `/etc/nightfall-apps.prev`。如果 LuCI 中有尚未应用的 DHCP 更改，请先应用或撤销**你自己的**更改，再重试。没有快照时，停用统计不会重置 dnsmasq；如果启用后又手动改用了其他日志设置，Nightfall 不会用旧快照覆盖它们。

如果快照丢失且 dnsmasq 仍写入 `/tmp/nightfall-dns.log`，Nightfall 会阻止关闭统计和卸载。请手动恢复原来的日志设置或更改 `logfacility`，应用设置并重启 dnsmasq，然后重试，以免日志无限增长耗尽内存。

恢复失败时请保留快照，检查报错、dnsmasq 状态及尚未应用的 DHCP 更改，再次尝试关闭统计。此步骤失败时，完整卸载会在删除 Nightfall 文件前停止。**保留设置**升级 OpenWrt 前，请用 `sysupgrade -l` 检查保留列表。存在时，自定义规则 `/etc/nightfall-apps.list` 和日志设置快照 `/etc/nightfall-apps.prev` 均在保留范围内。这不能替代流量历史备份。

### 每日限额

升级后，每日限额从新采样开始按 MAC 地址单独计量。原有的 IP 流量统计会保留，不会占用新设备的限额。只有连续两次采样确认地址属于同一设备时，采集器才将流量增量写入 `quota.day`。地址易主或租约冲突期间的流量不计入限额，因此数值可能与 `dev.day` 不同。启用历史记录持久化时，每日限额计数也会一并保存。

若 dnsmasq 日志没有查询标识符，相邻的响应可能来自不同的请求。Nightfall 依据返回 IP 地址的响应中的名称进行归类，不沿用之前的 CNAME 名称。这可能会使部分流量保留在“其他”，而不是被错误地归入其他应用。

## 如何理解识别占比

进度条显示所选设备和时段内除“其他”外的上传与下载流量占比，包括未进入排行榜的应用和路由未知但应用已识别的流量。未安装 Steer 也可使用。没有流量时隐藏进度条。

如果 DNS Observer 后续收到同一设备的明确结果，可识别之前存在歧义的连接的后续流量。历史记录保持不变。应用目录增加了包括 geobasket.ru 在内的 Wildberries 媒体域名和 Apple 专用主机 apple-relay.fastly-edge.com。其他 Fastly 主机仍单独判断。

具有明确 `kinopoisk.ru` 或 `music.yandex.ru` 域名的新连接分别归类为 Kinopoisk 和 Yandex 音乐。共享的 `strm.yandex.net` 和 `strm.yandex.ru` 归类为 Yandex · 流媒体：DNS 无法可靠区分共享 CDN 上的音乐和视频。匹配 Yandex 通用规则的其他域名仍归类为 Yandex。如果同一设备的同一目标地址匹配多个服务，流量仍归入“其他 · 共享 IP（CDN）”。历史流量不重新分配，已有连接可能保留原分类。

## 1. 启用统计

在完整模式下打开**概览 → 应用流量**并开启统计。打开新网站或视频，等待两个采集周期。若卡片仍为空，请通过 SSH 检查以下信息。

```sh
cat /www/luci-static/nightfall/version.json
grep -E '^(APPS|LITE|DNS_KEEP_HOURS)=' /etc/nightfall-monitor.conf
sysctl net.netfilter.nf_conntrack_acct
ubus call service list '{"name":"nightfall-collector"}' | grep -E '"running"|/usr/(libexec/nightfall-collector|sbin/nightfall-dns-observer)'
cat /tmp/nightfall/collector.timing
```

确认 `APPS=1`、精简模式已关闭、`nf_conntrack_acct = 1`，上个完成的周期显示 `rc=0`。使用默认值的设置可能不在配置文件中。两个周期后再次检查 `start`，若未变化，请检查 Collector。`dev_done` 与 `start` 的差值是处理时间，不含周期间的等待时间。

![应用流量卡片（模拟数据，俄语界面）](demo/traffic-card.png)

_应用流量卡片（模拟数据，俄语界面）._

| 指示器 | 检查内容 |
| --- | --- |
| Collector | 服务停止后计数不会刷新。查看 `logread \| grep -i nightfall`。 |
| DNS Observer | 预编译版本要求 AArch64、完整模式和可识别的 LAN 接口。没有 Observer 时仍可使用 dnsmasq 数据。 |
| VPN / Direct | 等待流量表示当天尚无符合条件的记录。路由未确定表示目前只有 Unknown。此指示器不检测 VPN 服务器的连通性。 |

## 2. 检查中继器后的设备

手机可能通过 IPv6 查询 DNS，再通过 IPv4 下载。Nightfall 检查有效 DHCP 租约、LuCI 主机提示和邻居表，还可使用 DHCPv6 以太网 DUID-LL/LLT，以及 Observer 在地址出现时收到的 DAD 和 MLDv2 报文配对。中继器的共享 MAC 无法区分各客户端。

1. Observer 启动后，让一台设备重新连接 Wi-Fi，打开新视频，等待两个采集周期。
2. 将 `192.0.2.21` 换成设备当前的 IPv4 地址。下面的命令会单独生成一份忽略手动绑定的映射表，保留原设置。
3. 与设备 Wi-Fi 详情中的地址逐一核对。顺序及前导零可以不同。

```sh
IP=192.0.2.21
(
  set -e
  umask 077
  T=$(mktemp -d /tmp/nf-check.XXXXXX)
  trap 'rm -f "$T/map"; rmdir "$T"' EXIT
  NF_STATIC_MAP=/dev/null NF_CONFIRMED_DIR="$T" /usr/libexec/nightfall-device-map > "$T/map"
  awk -F'|' -v ip="$IP" '
    { mac[$1]=$2 }
    END {
      if (!(ip in mac)) { print "IPv4 not found"; exit 1 }
      for (a in mac) if (mac[a]==mac[ip]) print a
    }' "$T/map"
)
```

若仅显示 `fe80::` 或稳定地址，尚无法确认临时地址的关联。请检查 Wi-Fi 网络和中继器的组播转发。Observer 重启后会重新收集配对。配对最长保留 6 小时，还需要当前的邻居记录。出现冲突时地址可能无法归属。参阅 [Device Map 和可选手动绑定](dns-observer.zh-CN.md)。

## 3. 对比应用和路由

在同一天播放视频前后各运行一次，对比字节增量。第二条命令显示设备的前十条目标地址记录。

```sh
IP=192.0.2.21
awk -F'|' -v ip="$IP" '$1==ip {print $2,$3,$4,$5}' /tmp/nightfall/apps.day
awk -F'|' -v ip="$IP" '$1==ip {print $2,$3,$4,$5}' /tmp/nightfall/apps.ip.day | head
```

第一张表依次为应用、路由、接收和发送字节数。第二张表将应用换为目标 IP。多个应用可共用一个 CDN 地址。每日目标地址明细按收发总量排序，全网最多保留 5000 条。

- **VPN / Direct / Unknown** 表示路由。即使应用已识别，路由也可能未知，反之亦然。客户端 VPN 或加密 DNS 会限制可见信息。
- **无 DNS 名称** 可能是直接访问 IP、使用客户端缓存或记录已过期。同一客户端与同一地址存在多个服务时，可能显示为共享 CDN。
- **保留时间** 由 `/etc/nightfall-monitor.conf` 中的 `DNS_KEEP_HOURS` 控制，仅适用于 dnsmasq（6–168 小时，默认 6）。Observer 使用 DNS TTL。更改仅对新采样生效。
- **空闲后**，暂时消失的连接会从活动列表移除。Collector 在 `ct.recent` 中最多保留 2048 条计数基准，最长 120 秒。同一连接恢复时只计入增量。连接表完全为空时结束连接，读取失败时保留上一次基准。

## 4. 检查历史记录存储

```sh
grep -E '^(mode|persist|persist_dir|persist_last|persist_error|persist_blocked)=' /tmp/nightfall/info
df -h
```

启用持久化后，请检查 `persist_dir` 所在分区已挂载、`persist=1`、`persist_error=0`、`persist_blocked=0`，并确认下次保存后 `persist_last` 已更新。重启可能丢失内存中尚未保存的时段。 `traffic.daily` 中的 WAN 每日总量使用精确的接口计数增量。Collector 正常停止时会尝试保存当天及其他日期的待写增量。若本地 WAN 写入失败，其他历史文件仍会保存到可用存储，且持久化状态报告错误。待写增量在成功写入前保留于 RAM；从 USB 恢复时保留 `apps.hist` 的两个额外 Steer 字段。若恢复失败，请保留归档并检查挂载、剩余空间和日志。[设置备份](backup-restore.zh-CN.md) 和历史记录持久化相互独立。

分享诊断结果前请隐藏地址、设备名称和域名。
