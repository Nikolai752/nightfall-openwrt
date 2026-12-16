# Steer DNS 映射

[Русский](steer-dns-map.md) · [English](steer-dns-map.en.md) · [简体中文](steer-dns-map.zh-CN.md)

感谢 **Steer** 团队和 **@xyzmean** 根据 Nightfall 的需求[实现本地只读接口](https://github.com/splify2/steer/issues/45#issuecomment-7749112540)。在完整模式下启用应用统计，等待两个采集周期。Nightfall 会自动尝试读取 Steer 2.7.0 及以上版本提供的 `steer dns-map`（schema 1）。无需安装 Steer 或修改路由。未安装、版本过旧或关闭导出时，原有统计方式仍然可用。

## 查看统计

在**资源监控 → 概览 → Nightfall 资源**中查看最近一次导入。记录数按域名和地址的组合去重，例如六条记录可能只对应四个不同的 IP。导入失败时不显示这两个数字。未安装 Steer、关闭应用统计或使用 Lite 模式时，面板隐藏。

IP 匹配流量包括采样时目标 IP 在 Steer 有效映射中的流量，也包括共享 IP 和 Observer 已识别的应用。额外识别流量只统计依靠 Steer 确定应用的字节。即使有 11 个匹配地址，额外识别量也可能为零。仅查询 DNS 不会增加应用流量。

两项占比均以所选设备和时段内的上传及下载总量为基数，不能相加。映射过期后，已有连接仍可保留应用归属。若无设备级记录、冲突或匹配的 IP 前缀，Steer 可为 dnsmasq 中单一的未知域名补充明确的应用归属。

实际路由仍按连接跟踪数据判断。`apps.day` 的第 6、7 列分别存储额外识别和 IP 匹配字节数，`apps.hist` 中对应第 7、8 列。缺失值按零计算，历史数据不重新计算。

## 排查问题

```sh
cat /tmp/nightfall/steer-dns.status
cat /tmp/nightfall/collector.timing
```

- `ready` 表示已导入记录，设备可能尚未建立连接。
- `empty` 表示查询成功，但没有可用记录。
- `unavailable` 表示缺少 Steer、timeout 或导入脚本。
- `failed` 表示导入失败。请检查 jshn，并以 root 身份在本地运行 `steer dns-map --limit 32`。分享结果前请隐藏域名和地址。

导入间隔至少 30 秒，失败后等待 5 分钟。单次命令限时 3 秒，整个导入限时 4 秒，最多 32 页，每页 64 条。未完成的快照会被丢弃。真实 IP 的 TTL 最长保留 60 秒，虚拟 IP 仅使用返回给客户端的地址并保留 30 秒。管理员可以设置 `dns.export_map: false` 关闭导出。

`elapsed_ms` 是导入耗时，精度约为 10 毫秒。`helper_peak_kib` 是处理最后一页时导入脚本进程的峰值 RSS，不含子进程和 tmpfs 文件。在源码根目录执行 `sh tools/test-steer-capacity.sh` 可使用 2048 条模拟记录进行测试。只有 jshn 模式会使用设备上的实际解析器。

## 识别诊断

点击应用流量卡片中的“未识别”或“识别诊断”，即可打开可搜索、独立滚动的窗口。前者使用所选时间范围和设备，诊断仅显示今天的数据。

Nightfall 按 dnsmasq 日志中的查询编号区分并发 CNAME 链。今天的诊断显示首个 dnsmasq 实例中 127.0.0.1#端口 的 IPv4 UDP 绑定状态。只检查本地套接字，不测试解析或修改设置。新增 Plati.Market 和 digiseller2.mycdn.ink。

在完整模式下启用应用统计，选择今天和设备。按客户端统计各来源、来源未知的旧连接和其他流量。如果不同来源明确指向不同应用，最后一列会单独记录这部分流量，已包含在总量中。内存最多保留 128 个客户端地址和全网流量最大的 512 条其他记录。被淘汰的记录可能从零开始。安装后开始收集，跨日、重启、清空或禁用时重置。

~~~text
/tmp/nightfall/apps.sources
client|observer|dnsmasq|steer|ip_rules|legacy|other|disagreement_bytes
/tmp/nightfall/apps.other
client|destination|protocol|port|route|nodns/cdn/multi/domain|bytes
~~~

## 远程访问和延迟 DNS 响应

可在 `/etc/nightfall-apps.list` 中添加第四个字段，例如 `Remote|||192.0.2.5/tcp/8443 2001:db8::5/udp/8443`。

第四个字段使用空格分隔 IPv4 或 IPv6 目标、tcp 或 udp 和端口 1–65535。兼容旧的三字段规则。相同的精确规则优先使用用户配置，精确匹配优先于前缀。设备响应和已知 dnsmasq 标签仍有优先权。地址归属可能变化，规则仅影响统计。

如果上一次采样没有 DNS 名称，45 秒内的下一次采样可以根据 Observer、dnsmasq 或 Steer 的明确结果调整同一天、同一路由和同一活动连接的流量。连接中断、计数器重置、标识变化或冲突时不调整。总流量和历史日期不变。
