# Nightfall for OpenWrt

[Русский](README.md) | [English](README.en.md) | **简体中文** | [常见问题](FAQ.zh-CN.md) | [文档](docs/README.md)

<p align="center">
  <img src="docs/media/nightfall-banner-light.svg" alt="Nightfall for OpenWrt — Your router. Reimagined." width="100%">
</p>

<p align="center"><strong>现代 LuCI 主题与家庭路由器监控中心</strong></p>

[**下载稳定版**](https://github.com/Nikolai752/nightfall-openwrt/releases/latest) · [**安装**](#安装) · [**文档**](docs/README.md) · [**更新日志**](CHANGELOG.md) · [**反馈问题**](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose)

<p align="center">
  <a href="https://github.com/Nikolai752/nightfall-openwrt/releases/latest"><img alt="下载 Nightfall" src="https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD%20Nightfall-2563eb?style=for-the-badge&logo=github&logoColor=white"></a>
  <a href="docs/SHOWCASE.zh-CN.md"><img alt="截图" src="https://img.shields.io/badge/%E6%88%AA%E5%9B%BE-475569?style=for-the-badge&logo=openwrt&logoColor=white"></a>
  <a href="https://pay.cloudtips.ru/p/7e7fa6da"><img alt="支持作者 — CloudTips" src="https://img.shields.io/badge/%E6%94%AF%E6%8C%81%E4%BD%9C%E8%80%85-b45309?style=for-the-badge"></a>
</p>

<p align="center">
  <a href="https://t.me/nightfall_openwrt"><img alt="Telegram · 公告" src="https://img.shields.io/badge/Telegram%20%C2%B7%20%E5%85%AC%E5%91%8A-229ED9?style=for-the-badge&logo=telegram&logoColor=white"></a>
  <a href="https://t.me/nightfall_openwrt_community"><img alt="Community · 论坛" src="https://img.shields.io/badge/Community%20%C2%B7%20%E8%AE%BA%E5%9D%9B-6366f1?style=for-the-badge&logo=telegram&logoColor=white"></a>
  <br><sub>官方动态、版本发布公告以及 Nightfall 用户的分主题讨论。</sub>
</p>

<p align="center">Nightfall 是免费开源项目。如果它对您有帮助，欢迎通过 CloudTips 支持我的工作，或在 GitHub 上为项目点星。<br><a href="#支持项目">支持项目</a> · <a href="https://github.com/Nikolai752/nightfall-openwrt/stargazers">GitHub 点星</a></p>

[![最新版本](https://img.shields.io/github/v/release/Nikolai752/nightfall-openwrt?style=flat-square&color=0078d4&label=release)](https://github.com/Nikolai752/nightfall-openwrt/releases)
[![Downloads](https://img.shields.io/github/downloads/Nikolai752/nightfall-openwrt/total?style=flat-square&label=downloads)](https://github.com/Nikolai752/nightfall-openwrt/releases)
[![Views](https://gitviews.com/repo/Nikolai752/nightfall-openwrt.svg?style=flat-square&label=views&label-color=%23555&color=%2310B981)](https://github.com/Nikolai752/nightfall-openwrt)
[![Stars](https://img.shields.io/github/stars/Nikolai752/nightfall-openwrt?style=flat-square&label=stars)](https://github.com/Nikolai752/nightfall-openwrt/stargazers)

[![OpenWrt 25.12](https://img.shields.io/badge/OpenWrt-25.12-00a3b5?style=flat-square&logo=openwrt)](https://openwrt.org)
[![Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-green?style=flat-square)](LICENSE)

Nightfall 是一款适用于 LuCI 的主题，提供 Windows 11、Liquid Glass、macOS 风格及两种 Android 方案，并附带**资源监控**页面，支持历史记录、图表、按设备和应用统计流量、Telegram 通知以及一键更新。目标平台为 **OpenWrt 25.12**。安装程序会检查 `base64`；如果系统缺少 BusyBox 对应功能，会安装用于备份的 `coreutils-base64`。Telegram 和带负载延迟诊断需要 `curl`；更新程序也支持 `uclient-fetch` 或 `wget`。

> **界面语言。** 主题、概览和资源监控支持俄语、英语和简体中文。请在“系统 → 系统 → 语言和界面”中选择语言。安装时保留语言设置；选择“自动”时，LuCI 会根据浏览器语言决定界面语言。即使未安装系统俄语翻译包，Nightfall 也可以使用俄语。标准 OpenWrt 页面需要相应的 LuCI 语言包。设备名称、服务的自由文本消息、外部日志和 Telegram 通知内容可能保留原始语言。

**v1.34.0 新变化。** 在“个性化 → 主题”中选择南部海岸、Android · Material 或 Android 17 Glass。手机可单独设置卡片内容的显示方式，图表可对比 WAN 与延迟。在“Telegram → 通知”中可单独关闭机器人连接恢复通知。

**Android 17。** 两种独立预设：Android · Material 使用不透明的色调表面，Android 17 Glass 提供透明度和可调模糊。保留现有全部 30 种预设。[真实 LuCI 组件对比](docs/SHOWCASE.zh-CN.md#android-17) · [更新日志](CHANGELOG.md)。

**v1.33.7 新变化。** 选择路由器日志记录即可查看详情；DNS Observer 的正常消息现在显示为信息。图标随所选的 Windows 11、Liquid Glass 或 macOS 样式切换。资源监控可分别显示 Kinopoisk、Yandex 音乐与共用的 Yandex 流媒体，不重新计算历史数据。[流量统计](docs/traffic-accounting.zh-CN.md) · [变更日志](CHANGELOG.md)。

**v1.33.6 界面改进。** 玻璃快捷操作按钮和折叠侧栏的菜单跟随当前配色。四季、雪人工坊以及嵌套网络/Wi-Fi 卡片使用强调色调，不叠加第二层模糊。改善了搜索、日志对比度、Wi-Fi 卡片的自适应布局及“更新内容”窗口，图表开关会显示已保存的状态。更新日志窗口采用不透明底色，便于阅读。[前后对比](docs/SHOWCASE.zh-CN.md#v1336) · [更新日志](CHANGELOG.md)。稳定版本是否可用请查看[发布页面](https://github.com/Nikolai752/nightfall-openwrt/releases/latest)。

**v1.33.5 界面改进。** 在俄语和简体中文之外新增英语本地化。个性化旁的**项目 Telegram**菜单提供[公告与版本发布](https://t.me/nightfall_openwrt)及[社区与支持](https://t.me/nightfall_openwrt_community)链接。折叠侧栏仅显示纸飞机图标；手机可通过顶部菜单打开。链接与路由器 Telegram 机器人设置无关。**LuCI 页面搜索**保留原有搜索框，也可通过折叠侧栏的放大镜按钮或手机顶部菜单使用；在非输入控件中可按 `Ctrl+K` / `Cmd+K` 或 `/`。菜单与对话框跟随当前风格，包括关闭玻璃效果的模式。[更新日志](CHANGELOG.md)。

**[四季](docs/SEASONS.zh-CN.md)** · 个性化 → 外观 → 季节。同一湖畔的四季风景，包含动态动物和互动效果。冬季可清理深雪堆，并在雪人工坊堆雪人：85 个角色、自定义构建器和八种第四雪球选项（含随机选择）。

**v1.33.3 界面改进。** LuCI、设备页面与资源监控采用统一风格，新增独立设备详情卡片、路由器 RAM 中最近三分钟 LAN/VLAN 客户端互联网流量的合计速率（LuCI 关闭时仍会采集；非 WAN 速率或单设备历史）及扩展四季场景。[查看功能展示](docs/SHOWCASE.zh-CN.md)。更新后重新登录并按 `Ctrl+F5`；手机上请关闭并重新打开网页或网页应用。

**v1.33.4 界面改进。** 宽表格可在卡片内横向滚动，自启动操作按钮和日志筛选器会在空间不足时自动换行。改进了 Telegram 按钮对比度和 Liquid Glass 面板样式。[示例](docs/SHOWCASE.zh-CN.md#v1334-预览) · [更新日志](CHANGELOG.md)


**高级个性化（v1.34.0）.** 12 种当前状态卡片形状、三种显示方式（趋势、仪表、列表）及独立手机外观。新增圆形、椭圆、胶囊和有机轮廓；冬季积雪沿卡片轮廓分布。网络、资源、系统指标分组，仅显示列出的客户端当日流量份额，“需要关注”筛选项和距上次测量的时间，紧凑标题指标（手机单独设置），概览快捷动作（四个原有动作及二维码/仪表板）和资源监控垂直菜单（八个原有动作）可分别定制，安全报告预览不包含名称、地址或原始 JSON。所有新功能均为可选，原有外观和危险操作确认保持不变。 指标缺失时，卡片不会将其显示为零或正常。实际测量到的零值会保留；历史图表会标明采样时间。本地设置损坏也不会妨碍时钟和原生登录表单加载。

可在“个性化”中分别设置日间和夜间样式，从背景内置配色中选择强调色，并独立调整标签页和界面布局。“我的快捷入口”可收藏最多五个有权访问的 LuCI 页面。默认外观保持不变。

**Nightfall 登录页面。** 登录页的齿轮按钮可在当前浏览器中即时调整样式、布局、时钟、卡片和特效。管理员可在“个性化 → 登录 → 共享登录设置”中单独设置所有浏览器的默认外观与隐私策略。原有登录界面和时钟尺寸默认不变。[了解更多](docs/FEATURES.zh-CN.md)。

## 快速了解 Nightfall

| 功能 | Nightfall 提供的能力 |
| --- | --- |
| **🎨 界面设计** | 浅色与深色模式、动态背景、LuCI 个性化。 [南部海岸](docs/SHOWCASE.zh-CN.md#南部海岸--新预设)。 |
| **📊 资源监控** | CPU、内存、温度、历史记录及网络状态。 |
| **🌐 应用流量** | 按设备统计、VPN / Direct、DNS Observer。流量识别存在一定限制。 |
| **🤖 Telegram** | 通知、报告、路由器状态与设备管理。 |
| **📱 移动端** | 自适应页面、快捷操作及设置。 |
| **🛠 诊断** | 网络检测、事件日志和互联网访问控制。 |

目标平台为 OpenWrt 25.12 与 LuCI。支持 Lite 模式及外部存储历史记录。界面支持俄语、英语和简体中文。

[设备兼容性与实机测试反馈](docs/compatibility/README.md) · [功能展示](docs/SHOWCASE.zh-CN.md) · [媒体资源](docs/media/README.md) · [参与贡献](CONTRIBUTING.md)

**快速导航:** [功能](#功能) · [安装](#安装) · [更新](#更新) · [配置](#配置) · [兼容性](#系统要求与兼容性) · [常见问题](FAQ.zh-CN.md)

## 截图

> 下列主要界面截图来自 v1.33.3，使用模拟数据。[v1.33.6 界面改动](docs/SHOWCASE.zh-CN.md#v1336) 单独展示。

[![Nightfall v1.33.3 · 概览](docs/media/showcase-v1.33.3/overview-desktop.jpg)](docs/SHOWCASE.zh-CN.md)

<p align="center">
  <a href="docs/SHOWCASE.zh-CN.md"><img src="docs/media/showcase-v1.33.3/devices-list-desktop.jpg" width="49%" alt="设备与访问控制"></a>
  <a href="docs/SHOWCASE.zh-CN.md"><img src="docs/media/showcase-v1.33.3/monitor-overview-desktop.jpg" width="49%" alt="资源监控"></a>
</p>

<p align="center"><a href="docs/SHOWCASE.zh-CN.md"><img src="docs/media/showcase-v1.33.3/mobile-triptych.jpg" width="52%" alt="移动端"></a></p>

**[查看完整功能展示：所有选项卡、设备、Wi-Fi/WDS、流量、Telegram、四季与移动端](docs/SHOWCASE.zh-CN.md)**

## 功能

- Windows 11、Liquid Glass、macOS 和两种 Android 方案；33 种预设、自定义颜色、动态背景和四季互动场景。
- 状态 → 概览：互联网、WAN、CPU/RAM、温度、Wi-Fi/WDS、事件及流量排名。
- 状态 → 设备：列表/拓扑图、详情、流量、速率历史、分组及访问规则。
- 状态 → 资源监控：13 个选项卡，涵盖诊断、程序、服务、历史、流量及 Telegram。
- 应用流量统计、DNS Observer、VPN/直连、历史持久化及 Lite；分类限制另有说明。
- Telegram：告警、报告、机器人、实时组件、管理及敏感操作确认。 在“Telegram → 通知”中可单独关闭命令接收恢复通知，而不影响重启提醒。
- 签名更新、备份和恢复，自适应移动端界面。

**[完整功能参考](docs/FEATURES.zh-CN.md)** · **[Nightfall 功能展示](docs/SHOWCASE.zh-CN.md)**

### 低性能路由器的 Lite 模式

[完整功能参考](docs/FEATURES.zh-CN.md#低性能路由器的-lite-模式)

### Nightfall 占用多少 CPU 和内存？

[完整功能参考](docs/FEATURES.zh-CN.md#nightfall-占用多少-cpu-和内存)

### 按应用统计流量

[完整功能参考](docs/FEATURES.zh-CN.md#应用流量统计的工作方式)

### 其他监控功能

[完整功能参考](docs/FEATURES.zh-CN.md#其他监控功能)

### Telegram 通知和机器人

[完整功能参考](docs/FEATURES.zh-CN.md#telegram-通知与机器人设置)

## 支持项目

如果 Nightfall 对您有帮助，欢迎在 GitHub 上点亮 ⭐，让更多 OpenWrt 用户了解本项目。

如果 Nightfall 对你有帮助，可以请作者喝杯茶。完全自愿，不会影响任何功能。

[![通过 CloudTips 支持](docs/donate.png)](https://pay.cloudtips.ru/p/7e7fa6da)

**[支持作者 · CloudTips](https://pay.cloudtips.ru/p/7e7fa6da)** · [GitHub 点星](https://github.com/Nikolai752/nightfall-openwrt/stargazers)

支持完全自愿：Nightfall 的所有功能均可免费使用。

无需捐助也能帮助项目：[反馈问题](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose)、[分享实机测试结果](docs/compatibility/README.md) 或 [参与开发和翻译](CONTRIBUTING.md)。

## 安装

需要能够通过 SSH 访问路由器。

**一条命令安装或更新**（路由器必须能够访问 GitHub）：
```sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
```
首次安装就需要 `usign`。安装程序使用内置公钥验证归档签名，检查版本及下载文件的 SHA-256。解压失败时会恢复原文件。

**中国大陆镜像一键安装或更新。** 请从可信的 README 复制整条命令。命令先核对 `install.sh` 的 SHA-256，再由引导脚本验证 `install-update.sh` 的签名后运行。适用于 v1.30.34 及以上稳定版。
```sh
( d=$(mktemp -d) || exit 1; f="$d/install.sh"; trap 'rm -f "$f"; rmdir "$d"' EXIT; for m in gh-proxy.com ghproxy.net; do wget -q -T 15 -O "$f" "https://$m/https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install.sh" && [ "$(sha256sum "$f" | cut -d' ' -f1)" = 8f3ca1bca6f26c36d49f6986e46f0ef6bb16976b781d81d9e3c291901f8f19c6 ] && { sh "$f"; exit $?; }; done; echo 'Nightfall bootstrap verification failed' >&2; exit 1 )
```

如果 `wget` 无法处理 HTTPS：
```sh
curl -fsSL https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
```
必要时安装证书：`apk add curl ca-bundle`。

参数放在 `sh -s --` 后面，例如 `... | sh -s -- --activate`。

| 参数 | 说明 |
| --- | --- |
| `--activate` | 安装后立即将 Nightfall 设为默认主题 |
| `--check` | 只显示已安装版本和最新稳定版本 |
| `--force` | 重新安装当前版本 |
| `--list` | 列出最近发布的版本 |
| `--version vX.Y.Z` | 安装指定的已发布标签 |
| `--file PATH` | 从本地归档安装 |
| `--allow-downgrade` | 配合 `--version` 或 `--file` 手动降级。仅用 `--force` 无法降级 |

**离线更新。** 请将同一[稳定版](https://github.com/Nikolai752/nightfall-openwrt/releases/latest)的五个附件复制到路由器。
```sh
scp -O nightfall-root.tar.gz nightfall-root.tar.gz.sha256 nightfall-root.tar.gz.sig install-update.sh install-update.sh.sig root@192.168.1.1:/tmp/
```
在路由器上**先验证，再安装**：
```sh
cd /tmp &&
usign -V -m install-update.sh -p /etc/nightfall-release.pub -x install-update.sh.sig &&
sha256sum -c nightfall-root.tar.gz.sha256 &&
usign -V -m nightfall-root.tar.gz -p /etc/nightfall-release.pub -x /tmp/nightfall-root.tar.gz.sig &&
sh /tmp/install-update.sh --file /tmp/nightfall-root.tar.gz --activate
```
任何验证失败都应停止。`--file` 与自动发现本地归档都要求同目录中有对应的 `.sig` 文件。

PR 测试构建使用一次性密钥，仅可搭配同一次可信 Actions 运行中的安装程序使用。安装后退出 LuCI 并重新登录，然后按 `Ctrl+F5`。未使用 `--activate` 时，请在“系统 → 系统 → 语言和界面”中选择 Nightfall。

完整流程请参阅[发布流程](docs/release-process.zh-CN.md)。

## 更新

更新时使用与安装相同的命令。现有设置会保留。如果已经是最新版本，脚本会提示无需更新；使用 `--force` 可重新安装。

### 从界面更新

LuCI 和 Telegram 使用同一内置公钥验证签名，解压失败时会尝试回滚。更新后会重新启动会话。使用同一浏览器再次登录时，将显示来自 `CHANGELOG.md` 的“更新内容”提示；只有点击“知道了”才会确认该版本。全新安装不会显示此提示。如果暂时无法读取更新日志，将在下次登录时重试。

默认情况下，安装程序会同时从 GitHub 和 `gh-proxy.com` 下载归档。如果两个来源都无法提供通过验证的归档，则尝试备用镜像 `ghproxy.net`。验证通过后，安装程序会将可用镜像缓存在 `/tmp` 中，下次下载时优先使用。可通过 `NF_MIRRORS` 自定义镜像列表。版本检查使用 GitHub 官方 API 和签名的 `latest.json`。镜像可能延迟显示新版本。

根据安装方式和运行环境，需要可用的下载工具（`curl`、`uclient-fetch` 或 `wget`）；签名验证需要 **usign**，OpenWrt 25.12 已包含。版本历史请查看[更新日志](CHANGELOG.md)。

**SSH 安装程序语言。** 从 v1.32.1 起，帮助、安装进度、错误和恢复提示均支持俄语、英语和简体中文。安装程序优先使用 LuCI 语言，其次读取 SSH 会话的语言设置。也可添加 `--lang ru`、`--lang en` 或 `--lang zh-cn` 手动选择。

> **固件预装了 Nightfall APK？** 从 1.32.0 起，可通过 SSH 一次性切换到签名 TAR 更新。之后可使用 LuCI、SSH 或 Telegram 更新。已有 TAR 安装照常更新即可。

离线回滚需要原始签名 APK。如果没有原始包，可在终端明确确认后使用无法回滚到 APK 的模式。请先在路由器外备份配置和历史记录。不支持从 opkg 迁移。[迁移与恢复指南](docs/PACKAGED-INSTALLS.zh-CN.md) · [更新日志](CHANGELOG.md)。

## 卸载

通过 SSH 在路由器上执行：

```sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/uninstall.sh | sh
```

脚本会切换回默认主题，并移除 Nightfall 主题、资源监控、机器人、历史采集器、菜单项（包括“Nightfall：所有元素”）、rpcd 权限、LuCI 设置和缓存。`/tmp/nightfall` 中的临时历史会被清除；默认保留 `/etc/nightfall-*` 中的设置供重新安装使用。外部 `PERSIST_DIR` 历史、外部存储上的备份及浏览器数据不会被删除，即使使用 `--wipe`。参数（放在 `sh -s --` 后）：

- `--wipe`：额外删除已知的 Nightfall 设置、设备列表、日志、机器人 Token 和 Relay 名称同步配置。
- `--theme-only`：仅切换回默认主题，不删除文件。

若存在原有 dnsmasq 设置的快照，完整卸载会先检查能否恢复这些设置。失败时保留快照及 Nightfall 文件。请勿手动删除快照；可参阅[如何重试](docs/traffic-accounting.zh-CN.md)。

如果 LuCI 完全无法打开，可执行：`uci set luci.main.mediaurlbase=/luci-static/bootstrap; uci commit luci`。

## 配置

- **主题外观：** 点击左下角的“个性化”按钮。在此调整颜色和尺寸。开发时，变量（`--nf-accent`、`--nf-bg`、`--nf-radius`）位于 `luci-theme-nightfall/modules/cascade/base.css.part`；`cascade.css` 由构建生成，手动修改可能在更新时丢失。
- 在“资源监控 → 设置”中配置告警阈值、互联网检查地址和历史目录，或编辑 `/etc/nightfall-monitor.conf`。
- **采集器服务：** `/etc/init.d/nightfall-collector start|stop|restart|enable|disable`。停止该服务后，历史记录、流量统计和 Telegram 机器人都无法正常工作（机器人由同一服务启动）。
- **设备流量统计：** 需要 `net.netfilter.nf_conntrack_acct=1`。可执行 `echo "net.netfilter.nf_conntrack_acct=1" >> /etc/sysctl.conf && sysctl -p`。启用 Flow Offloading 后，部分流量可能无法统计，数值可能偏低。
- **唤醒设备：** 需要安装 `etherwake`。如果不显示温度，请提供命令 `ls /sys/class/thermal/*/type /sys/class/hwmon/*/name` 的输出。

[原生 OpenWrt WDS：网桥后设备、关联列表对端标记及网络设备分组](docs/native-wds.md)。自 v1.31.1 起支持，无需密码、Python 或在中继器安装组件。

v1.31.2 新增 [Nightfall Relay 可选客户端名称查询](docs/relay-client-names.zh-CN.md)，使用专用账户、经过验证的 HTTPS 和单个已配对的 WDS 对端。不配置则不改变原有行为。

## 系统要求与兼容性

- **目标平台为 OpenWrt 25.12 和 LuCI。** 23.05 和 24.10 的 LuCI 模板及菜单可能不同，尚未确认兼容性。21.02 及更早版本不受支持。
- **架构：**LuCI 界面不依赖 CPU 架构；通用 TAR 还包含可选的静态 AArch64 DNS Observer。Collector 服务仅在 `uname -m` 为 `aarch64` 或 `arm64`、`APPS=1`、Lite 已关闭、Observer 可执行文件存在且成功识别 LAN 接口时自动启动 Observer。在其他架构上，即使单独编译了原生 Observer，也不会自动启动；此集成需要另行修改和测试。
- **存储：**安装前请用 `df -h /overlay /tmp` 确认解包和安装临时文件都有足够的可用空间。仅凭闪存的总容量无法判断剩余空间。
- **RAM：** 历史数据保存在 `/tmp`。对于 RAM 不超过 64 MB 的路由器，占用可能比较明显。
- **温度：** 从 `/sys/class/thermal` 和 `/sys/class/hwmon` 读取。如果设备没有相应传感器，则不会显示温度，其他功能不受影响。
- **设备流量统计：** 需要 `nf_conntrack`（见“配置”）。
- **依赖：** TAR 更新使用可用的下载工具（`curl`、`uclient-fetch` 或 `wget`）；签名验证需要 `usign`。Telegram 和带负载延迟诊断需要 `curl`。安装 APK 时由包管理器处理依赖。
- **仅名称同步：**需要可唯一确认的原生 WDS 对端、经过证书验证的 HTTPS 和已修复的 rpcd；首次设置主路由器需 `openssl`。原生检查覆盖 OpenWrt 25.12.6、25.12.7。仅显示 WDS 不需要这些条件。

## 测试状态

**主要硬件测试参考：** Cudy WR3000U-256MB 1.0（WR3000U v1），运行 OpenWrt 25.12.6。此前测试版本曾在该设备上检查采集器、Telegram 机器人、通知、设备和应用统计、USB 历史持久化以及备份创建与恢复。这不代表 Nightfall 的每项功能、第三方 LuCI 页面或附加软件包（例如 adblock、sqm）都在该路由器上单独测试过。Nightfall 并不局限于 Cudy 设备，但其他路由器型号的硬件测试结果尚未确认。

如果你在其他路由器上安装了主题，欢迎在 [Issues](https://github.com/Nikolai752/nightfall-openwrt/issues) 中反馈型号、OpenWrt 版本以及哪些功能正常或异常。这有助于建立经过测试的设备清单。发现问题或希望改进，也请提交 Issue。

## 仓库结构

- `luci-theme-nightfall/`：主题 CSS、JavaScript 和模板。
- `luci-app-nightfall-monitor/`：资源监控、历史采集器、应用流量统计、Telegram 机器人、更新程序、菜单和访问权限。
- `CHANGELOG.md`：版本更新记录（更新后显示）。
- `install-update.sh`（安装和更新）、`install.sh`（包装脚本）、`uninstall.sh`：安装、更新和卸载。
- `build-release.sh`：生成 `dist/nightfall-root.tar.gz`。

## 发布新版本

发布包使用 [usign](https://git.openwrt.org/project/usign.git) 密钥签名。只需在任意路由器上创建一次密钥：`usign -G -c "Nightfall release key" -s nf.sec -p nf.pub`，将 `nf.pub` 的内容放入 `luci-theme-nightfall/root/etc/nightfall-release.pub`，将 `nf.sec` 的内容保存为仓库 Secret：`NIGHTFALL_SIGN_KEY`（Settings → Secrets and variables → Actions）。

主题版本保存在 `luci-theme-nightfall/htdocs/luci-static/nightfall/version.json`（“关于”页面也会显示该版本）。发布前应使其与 `CHANGELOG.md` 顶部版本号一致；`tools/check.sh` 会检查这一点。资源缓存版本（`header.ut` 中的 `?v=…`）无需手动修改，`build-release.sh` 会自动写入发布版本号。

将变更合并到 `main` 后，创建并推送 `vX.Y.Z` 标签。这会自动触发 Release 工作流：运行完整 CI、验证 CHANGELOG、构建并签名 `nightfall-root.tar.gz`、附加 `.sha256` 和 `.sig` 文件，并在稳定版发布后更新 `latest.json`。请勿绕过工作流手动创建 GitHub Release。详细步骤请参阅[发布流程](docs/release-process.zh-CN.md)。

源码树中已经包含主题变体和配置文件所需的标准符号链接。打包程序会在暂存时保留这些链接、验证其目标，只创建缺失的链接；若路径存在冲突则停止，不会覆盖现有内容。**签名 TAR.GZ 是官方支持的主要发布和更新格式；APK 仅供手动安装，不会由标准安装程序或更新程序使用。**

## 许可证与贡献

主题、监视器和 DNS Observer 采用 [Apache License 2.0](LICENSE)。作者声明见 [NOTICE](NOTICE)，静态运行库的许可信息见 [musl-COPYRIGHT](LICENSES/musl-COPYRIGHT)。

[参与贡献](CONTRIBUTING.md) · [报告安全问题](SECURITY.md)
