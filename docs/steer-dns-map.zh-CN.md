# Steer DNS 映射

[Русский](steer-dns-map.md) · [English](steer-dns-map.en.md) · [简体中文](steer-dns-map.zh-CN.md)

感谢 **Steer** 团队和 **@xyzmean** 根据 Nightfall 的需求[实现本地只读接口](https://github.com/splify2/steer/issues/45#issuecomment-7749112540)。在完整模式下启用应用统计，等待两个采集周期。Nightfall 会自动尝试读取 Steer 2.7.0 及以上版本提供的 `steer dns-map`（schema 1）。无需安装 Steer 或修改路由。未安装、版本过旧或关闭导出时，原有统计方式仍然可用。

## 查看统计

在**资源监控 → 概览 → Nightfall 资源**中查看最近一次导入。记录数按域名和地址的组合去重，例如六条记录可能只对应四个不同的 IP。导入失败时不显示这两个数字。未安装 Steer、关闭应用统计或使用 Lite 模式时，面板隐藏。

在**概览 → 按应用统计流量**中，占比等于所选设备和时段内通过 Steer 识别的字节数除以上传与下载总量。识别结果已计入总量。“其他”和存在冲突的地址不计入分子。旧记录缺少来源信息，因此跨版本的统计占比可能偏低。

DNS Observer、dnsmasq 和 IP 前缀规则优先。Steer 提供全局映射，无法单独确认客户端身份。收到更可靠的设备级 DNS 响应后，采集器只调整后续流量的归属。实际路由仍按连接跟踪数据判断。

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
