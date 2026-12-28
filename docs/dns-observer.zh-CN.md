# 被动 DNS Observer 和设备映射

[Русский](dns-observer.ru.md) · [English](dns-observer.md) · [简体中文](dns-observer.zh-CN.md)

[路由器检查步骤](traffic-accounting.zh-CN.md) · [源代码](../nightfall-dns-observer/src/nightfall-dns-observer.c)

## 启动和范围

Observer 为应用分类器提供补充信息。启用 `APPS=1` 并关闭精简模式时，服务先通过 ubus 的 `network.interface.lan` 查找 LAN 设备，再检查 UCI 的 `network.lan.device` 和单个 `network.lan.ifname`。设备不存在或无法唯一确定时，跳过启动并记录原因。预编译归档提供 AArch64 静态程序 `/usr/sbin/nightfall-dns-observer`。OpenWrt 的 `nightfall-dns-observer/` 软件包使用目标工具链构建。

程序观察经过选定接口的有线和无线客户端 UDP DNS 响应，源端口为 53 或 5300。Observer 不修改 DNS、防火墙、Steer 或路由。不解析分片数据包、TCP DNS、DoH、DoT 和 DoQ。

## /tmp/nightfall 中的文件

```text
dns-observer.map       IP|hostname|expires_epoch|client_ip|client_mac
dns-observer.apps.map  IP|application|expires_epoch|hostname|client_ip
dns-observer.map.v6    target_ipv6|reporter_link_local|observed_path_mac|expires_epoch
device.ipmac.map       normalized_ip|endpoint_mac
```

主映射表权限为 0600，每五秒及正常退出时检查；只有记录发生变化或文件缺失时才原子替换。启动时加载有效记录，旧四列记录统一为当前格式，缺失 MAC 字段填 `-`。LuCI 记录数只统计未过期的数据行，不包含表头。A/AAAA 和 CNAME 链采用链中最小 TTL。重复响应刷新记录。上限为 16,384 条关联，优先删除过期记录，然后淘汰最早到期的记录。到期时间使用 Unix 秒。`DNS_KEEP_HOURS` 仅影响 dnsmasq 映射。

导入使用 `/usr/share/nightfall/apps.list` 和自定义 `/etc/nightfall-apps.list`。查询键由设备和目标 IP 组成。设备身份明确时使用 MAC，否则使用标准化 IP。同一 CDN 地址可对应不同客户端的不同应用。同一客户端和目标存在冲突时保留歧义。缺少客户端记录时才回退到全局 dnsmasq 映射。dnsmasq 的读取偏移量单独保存。

## 中继器后的临时 IPv6

- 通过有效 IPv4 租约、LuCI 主机提示和邻居表核对设备。链路本地地址和 ULA 可通过修改后的 EUI-64 还原 MAC。中继器共享的 MAC 不足以确定客户端身份。
- 从 `ubus call dhcp ipv6leases` 的 `device` 或 `interface` 部分读取有效的独立地址和以太网 DUID-LL/LLT。不凭委派前缀或主机名合并设备。
- Observer 将同一二层路径上间隔不超过十秒的重复地址检测（DAD）报文与来自链路本地地址的 MLDv2 加入报文配对。组地址只包含目标地址的低 24 位。还需核对完整 IPv6、当前邻居及报告者的 DHCP 身份。发现后缀冲突或归属冲突时拒绝自动关联。
- 内存中最多跟踪 256 个组。事件变化时更新 `dns-observer.map.v6`，配对最长保留六小时，重启后重新收集。丢包、组播过滤或缺少链路本地源地址都可能导致识别失败。这些数据仅用于统计，不应用于访问授权。

自动识别不可用时，先确认地址归属，再将以下示例替换为实际设备 MAC 和临时 ULA。

```sh
/usr/libexec/nightfall-device-map --confirm-ipv6 02:11:22:33:44:55 fd12:3456::1234
```

命令检查有效租约、邻居和冲突。`/tmp/nightfall/confirmed6/` 中的确认记录最长保留 24 小时，重启后失效。同一 MAC 的新确认替换旧记录。稳定地址可写入权限为 0600 的 `/etc/nightfall-device-map.list`，每行一条 `MAC|IP`，需要有效租约。请单独备份并移除过期绑定。

## 诊断

```sh
ubus call network.interface.lan status | jsonfilter -e '@.l3_device'
cat /tmp/nightfall/collector.timing
awk -F'|' -v now="$(date +%s)" '$4+0>now {n++} END {print n+0}' /tmp/nightfall/dns-observer.map.v6
```

最后一条命令统计全网有效配对。刚启动时可能为零。请勿让第二个实例写入同一映射表，也不要公开完整映射表。

## 源码测试

```sh
sh tools/test-dns-observer.sh
sh tools/test-dns-map.sh
sh tools/test-dns-observer-accounting.sh
sh tools/test-device-map.sh
sh tools/test-device-accounting.sh
sh tools/test-collector-lifecycle.sh
sh tools/test-persist.sh
node tools/test-monitor-device-identity.js
```

GitHub 构建使用针对 MediaTek Filogic 的[固定版本 OpenWrt 工具链](../tools/build-dns-observer-target.sh)。测试涵盖 CNAME、TTL、记录过期、共享 CDN、地址冲突、IPv6 轮换、服务启动和历史持久化。
