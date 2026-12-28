# Nightfall 设置备份与恢复

[Русский](backup-restore.md) · [English](backup-restore.en.md) · [简体中文](backup-restore.zh-CN.md)

Nightfall 备份保存应用设置和个性化内容。请另行备份 OpenWrt 的 LAN、WAN、Wi-Fi、防火墙和 DHCP 配置。此前版本在运行 OpenWrt 25.12.6 的 Cudy WR3000U v1 上测试过。请在自己的设备上验证恢复流程。

## 存储位置

若 `PERSIST_DIR=/mnt/sda1/nightfall` 且 USB/SD 分区已挂载，归档保存在 `/mnt/sda1/nightfall-backups/`。外部存储不可用时，工具会提示临时目录 `/tmp/nightfall-backups/`。请在重启前将归档复制到其他设备。重新挂载后，新备份会再次写入外部存储。

`BACKUP_KEEP` 控制本机外部存储中已完成且自动命名的备份数量（1 至 20，默认 5）。即使校正时钟也保留刚验证的归档；不删除主机名前缀相同的其他路由器归档及自定义名称的归档。此轮换策略不清理内存中的临时备份。

```sh
grep -E '^(PERSIST_DIR|BACKUP_KEEP)=' /etc/nightfall-monitor.conf
find /mnt -type f -path '*/nightfall-backups/nightfall-backup-*.tar.gz' -print 2>/dev/null
ls -lh /tmp/nightfall-backups/ 2>/dev/null
```

## 创建和检查

在资源监视器设置中选择“立即创建备份”，或通过 SSH 执行以下命令。

```sh
/usr/libexec/nightfall-backup create
```

输出包含归档路径、文件数量及存储位置。请在电脑上另存一份。将示例路径替换为实际路径。以下两条命令只检查和预览，不应用设置。它们会检查格式、清单、允许的文件及校验和。请核对文件列表，仅使用可信来源的备份。

```sh
ARCHIVE=/path/to/nightfall-backup-example.tar.gz
/usr/libexec/nightfall-backup list "$ARCHIVE" &&
/usr/libexec/nightfall-backup restore "$ARCHIVE"
```

## 恢复

**Telegram。** 备份按钮会创建并检查本地归档，同时将文件发送到聊天。点击文件下方的验证与恢复按钮预览本地归档。请在五分钟内确认替换或取消。超时后需重新验证。恢复成功后，机器人会自动重启自身和 Collector。

**SSH。** 核对预览内容后，确认要替换当前设置时，在同一终端中执行以下命令。

```sh
/usr/libexec/nightfall-backup restore "$ARCHIVE" apply &&
/etc/init.d/nightfall-collector restart
```

Nightfall 会先准备新文件和回滚副本。恢复失败时会尝试还原原有文件。若回滚也失败，请先检查 `/etc`。请勿直接将归档解压到根目录 `/`。

## 范围和隐私

- 实际清单可能包含监控配置、偏好、标志、背景、设备与分组、已知及已阻止设备、应用规则、日志和发布公钥。仅收录实际存在的文件。请妥善保管备份。
- 备份不包含 `TG_TOKEN` 和 `TG_PROXY`，恢复时保留目标路由器上已有的值。新设备需要单独配置。
- 请单独备份 `/etc/nightfall-device-map.list`，迁移前核对地址归属。临时确认和 DAD/MLD 配对会过期或重新生成。
- [流量历史](traffic-accounting.zh-CN.md) 单独保存到 `PERSIST_DIR`。设置备份不包含内存计数，也不能替代历史目录的副本。
- OpenWrt 升级时“保留设置”与 Nightfall 设置备份是不同机制。保留列表包含已有的 `/etc/nightfall-apps.list`（自定义规则）和 `/etc/nightfall-apps.prev`（原有 dnsmasq 日志设置）。刷机前请用 `sysupgrade -l` 检查。

## Nightfall Relay 配对

Nightfall 应用备份不包含配对、rpcd/uhttpd 配置或 TLS 私钥。主题更新不需要恢复系统备份或重新配对。保留设置升级 **OpenWrt 固件**前，请在本地检查 `sysupgrade -l`。组件保留清单涵盖已有的 `/etc/config/nightfall_relay_names`、`/etc/config/rpcd`、`/etc/config/uhttpd` 和 `/etc/uhttpd-relay.{crt,key,pem}`；其他自定义证书路径需另行确认。系统备份可能含 TLS 私钥与密码哈希，请加密保存，不要上传到问题报告。[更新后检查和安全停用](relay-client-names.zh-CN.md)。
