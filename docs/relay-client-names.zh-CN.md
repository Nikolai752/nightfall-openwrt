# 向 Nightfall Relay 提供已确认的 WDS 客户端名称

[Русский](relay-client-names.md) · [English](relay-client-names.en.md) · [简体中文](relay-client-names.zh-CN.md)

此功能默认关闭。主路由器只向 Nightfall Relay 提供已确认的**显示名称**，不会改变流量统计、DNS Observer、Collector、无线设置或封禁规则。[原生 WDS 设备展示](native-wds.md)不需要配对或密码。

## 两台设备分别配对

1. **主路由器：**使用已包含 rpcd 安全修复的受支持 OpenWrt，并启用 LuCI HTTPS。原生测试覆盖 25.12.6 和 25.12.7。首次配置需要 `openssl`，如缺少，可从对应版本的官方软件源安装 `openssl-util`。不要对 WAN 开放 `/ubus`，不要改用 HTTP 或关闭证书验证。
2. 在主路由器本地运行 `/usr/libexec/nightfall-history wifi-wds`。`ports` 的第三项是驱动确认的 **WDS 对端无线 MAC**，不是普通客户端 MAC、中继器管理 MAC 或主接入点 BSSID。若无法唯一确认，请先不要配对。输出包含本地设备地址，不要公开。
3. 在主路由器的交互式 SSH 会话中，将下列虚构地址替换为实际对端 MAC；可在后面附加最多 16 个需要排除的基础设施 MAC。在隐藏提示中两次输入新的专用密码（24–128 个无空格的可打印 ASCII 字符），不要使用管理员密码。配置会重启 rpcd，当前 LuCI 会话可能结束。

~~~sh
/usr/libexec/nightfall-relay-names-setup enable 02:00:00:00:00:11
~~~

4. **中继器：**安装兼容的 [Nightfall Relay](https://github.com/Nikolai752/nightfall-relay)。通过可信渠道取得主路由器的**公开证书或 CA**，不要复制私钥。将示例中的内网 IPv4、证书 SAN 中的 DNS 名和证书路径替换为实际值。在隐藏提示中输入相同的专用密码，固定账号为 `nightfall-relay-names`。

~~~sh
/usr/libexec/nightfall-relay-names-sync configure 192.168.50.1 router.home.arpa /path/to/verified-ca.pem
/usr/libexec/nightfall-relay-names-sync once &&
  /etc/init.d/nightfall-relay-names-sync enable &&
  /etc/init.d/nightfall-relay-names-sync start
~~~

在中继器运行 `/etc/init.d/nightfall-relay-names-sync running; echo $?`，返回 `0` 表示服务正在运行。没有名称不等于配对失败：必须有当前已关联且可验证名称的客户端。

## 为什么有的设备没有名称

中继器只查询本机当前关联的无线 MAC（每次 1–32 个）。主路由器核对已配对的 WDS 端口、网桥转发表和 LAN 邻居。优先使用主路由器“状态 → 设备”中按 MAC 保存的名称，否则需要与当前 MAC/IPv4 唯一匹配且有效的 DHCP 租约。`STALE` 在网桥记录仍可唯一确认时可用，但不等于设备在线。未知或有冲突时不返回名称；更换私有 MAC 后，即便 IP 相同也不会继承旧名。仅保存在“概览”浏览器本地的别名不会上传或同步。

专用账号通过只读 ACL 调用 `nightfall.relay.names.lookup`，没有 shell、UCI、网络设置或完整客户端表的权限。可选 TTL 为 1–300 秒；动态名称的有效期不会超过有限租约的剩余时间。旧客户端仍使用原响应格式。不会共享远端信号、流量、分组或封禁策略。

## 更新、停用与回退

已签名的**主题更新**不覆盖已配置的配对或 TLS 文件。**升级 OpenWrt 固件**是另一回事：保留设置升级前在本地检查 `sysupgrade -l`；如自定义证书路径不在保留清单中，请单独加入。升级后可能需要重装软件包，然后确认 HTTPS、对端和服务。包含 TLS 私钥或 rpcd 密码哈希的系统备份应加密并私下保存；[Nightfall 应用备份](backup-restore.zh-CN.md)不包含配对凭据。清除设置的固件安装不等于迁移。

停用功能或回退至不支持它的旧版本时，先在中继器停止同步并关闭自启动，再到主路由器停用专用查询：

~~~sh
# 中继器
/etc/init.d/nightfall-relay-names-sync stop
/etc/init.d/nightfall-relay-names-sync disable
# 主路由器（另一个 SSH 会话）
/usr/libexec/nightfall-relay-names-setup disable
~~~

仅停止服务不会清除已保存的凭据；清除方法见[中继器手册](https://github.com/Nikolai752/nightfall-relay)。不要删除正在使用的 HTTPS 私钥或修改其他 rpcd 账号。不要发布原始诊断、设备地址和名称、凭据或备份。
