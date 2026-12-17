# Telegram API 与 VPN 出口

[Русский](TELEGRAM-VPN-COMPATIBILITY.md) · [English](TELEGRAM-VPN-COMPATIBILITY.en.md) · [简体中文](TELEGRAM-VPN-COMPATIBILITY.zh-CN.md)

## 出口列表

Nightfall 从 `steer status` 读取出口 ID、设备、路由表、标记及就绪状态。没有 Steer 时也可发现已启用的 Linux 隧道和点对点接口，包括 WireGuard 和 OpenVPN/TUN。已由 Steer 列出的接口不会重复显示。出口组使用 Steer 当前选择的成员。

兼容性取决于 CLI 实际提供的字段，包括提供所需字段的 Steer 2.1.4 及更高版本。仅通过共享策略路由提供 TProxy 或 REDIRECT 的管理器可能需要专用适配器。仅凭 WAN 路由无法识别单独的 VPN 出口。

## 检查单个或全部出口

路由探测使用 Telegram 专用 UID 和标记检查内核选路。该步骤无法验证 TLS 或 Telegram API 的响应。

**检查全部出口**会保存当前 Telegram 路由和阻止状态，然后依次检查候选项。未通过路由探测的候选项将被跳过。对每个通过的候选项，Nightfall 临时应用其路由，并以 `nightfall-tg` 身份通过 HTTPS 调用 Telegram Bot API 的 `getMe`。此操作不发送聊天消息，也不更改机器人设置。检查结束后恢复原路由。

检查期间会阻止常规 Telegram 请求，以免使用错误出口。请勿断电。若恢复失败，Telegram 将保持阻止状态，避免回退至 WAN。恢复使用前请检查原出口。

| 结果 | 含义 |
| --- | --- |
| 路由探测失败 | 内核未确认目标路由。 |
| 有路由，API 不可用 | 路由存在，但 API 检查未成功。 |
| `getMe` 成功 | 检查时路由器已通过该出口访问 Bot API。 |

## 系统组件与 Steer 错误

从 v1.30.29 开始，Nightfall 在可用时直接选择 `/usr/libexec/ip-full` 或 PATH 中的 `ip-full`，避免依赖可能不支持 `mark` 和 `uid` 参数的 BusyBox 精简版 `ip`。已在 Steer 2.5.0 和 2.7.0 上验证。验证要求命令成功退出且设备名称完全匹配；不带 Zapret 位的原始标记查询仅用于诊断，不会授权路由。

如果出口探测失败或出现 `need at least destination address`，请打开**资源监视器 → TG Bot → Telegram 系统组件 → 检查 → 修复组件**。Nightfall 会安装缺少的 `ip-full`，不更改 Steer 或 VPN 设置。已安装的组件不会重复安装。

通过 SSH 诊断（不输出机器人 Token）：

```sh
/usr/libexec/nightfall-tg-provision report
/usr/libexec/nightfall-telegram-route status
/usr/libexec/nightfall-telegram-route probe steer:zm_vpn2
/usr/libexec/nightfall-notify test
```

VPN 模式应显示 `ip_full|found`。探测所选出口时，请将 `steer:zm_vpn2` 替换为实际出口 ID。探测成功（`verified:true`）表示内核确认路由；`nightfall-notify test` 检查是否通过配置的路由发送消息。请另行确认聊天中是否收到消息。报告错误时请附上命令输出，不要公开 Token 或其他机密信息。

## 验证范围

API 调用成功不能验证手机应用、接收更新、机器人命令或消息送达。请另行发送测试通知确认送达。发布前应在实机上检查各出口，核对原出口是否恢复，并在维护时段内验证断开测试隧道后是否阻止错误回退。CI 使用模拟路由，不能确认实际 VPN 服务器可用性。
