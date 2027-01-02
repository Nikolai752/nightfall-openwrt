# Nightfall 功能展示 · v1.34.0

[Русский](SHOWCASE.md) · [English](SHOWCASE.en.md) · [简体中文](SHOWCASE.zh-CN.md) · [README.zh-CN.md](../README.zh-CN.md) · [完整功能参考](FEATURES.zh-CN.md)

> 主要的 v1.33.3 截图和更新版本的对比图均在隔离浏览器中使用真实主题、设备、资源监控及原生 LuCI 组件生成。所有名称、地址、读数、事件均为模拟数据；不使用真实路由器截图。这些图片演示界面，不代表硬件测试结果。

## Android 17

两个 Android 新预设的开发版截图。完整保留 Nightfall 的功能和结构，图片均在隔离浏览器中使用模拟数据生成，而非真实路由器。两种预设采用相同的本地强调色及浅色/深色模式，但材质不同。玻璃材质真正透出并模糊背景；关闭后恢复不透明表面。

| 截图 | JPG |
| --- | --- |
| Android · Material — 浅色概览 | [JPG](media/android17-preview/material-overview-light.jpg) |
| Android 17 Glass — 浅色概览 | [JPG](media/android17-preview/glass-overview-light.jpg) |
| Android 17 Glass — 深色应用对话框 | [JPG](media/android17-preview/glass-apps-dark.jpg) |
| 原生 LuCI 接口编辑 — 移动端、两种材质和两种色调 | [JPG](media/android17-preview/native-dialog-mobile.jpg) |

[Sources · Источники · 来源](media/android17-preview/README.md)

## v1.33.6

对比图来自 PR #368 的隔离测试版本，使用模拟数据。网络和端口预览使用原生 LuCI 模板；在 Chromium 151 中进行视觉验证。图片内文字为俄语。[截图来源](media/showcase-v1.33.6-preview/README.md) · [更新日志](../CHANGELOG.md)。

| 改动 | 对比图 |
| --- | --- |
| 资源监控快捷操作 | [JPG](media/showcase-v1.33.6-preview/monitor-actions.jpg) |
| 折叠侧栏菜单 | [JPG](media/showcase-v1.33.6-preview/sidebar-menu.jpg) |
| 原生网络和以太网端口卡片 | [JPG](media/showcase-v1.33.6-preview/stock-network-ports.jpg) |
| 四个图表开关 | [JPG](media/showcase-v1.33.6-preview/chart-switches.jpg) |

## v1.33.4 预览

这些截图来自 PR #362 的开发版本，使用模拟数据。v1.33.4 中的自启动操作按钮会根据卡片宽度自动换行。[更新日志](../CHANGELOG.md)。

| 修复 | 截图 |
| --- | --- |
| 窄屏日志 | [1](media/showcase-v1.33.4-preview/journal-mobile.jpg) |
| 极光预设中的 Telegram 对比度 | [2](media/showcase-v1.33.4-preview/telegram-aurora.jpg) |
| Liquid Glass 强制色调 | [3](media/showcase-v1.33.4-preview/glass-forced-tone.jpg) |
| 320 px 自启动页面 | [4](media/showcase-v1.33.4-preview/startup-320.jpg) |
| 玻璃 TG Bot（浅色 / 深色冬季） | [5a](media/showcase-v1.33.4-preview/telegram-glass-light.jpg) · [5b](media/showcase-v1.33.4-preview/telegram-glass-dark.jpg) |
| 保存栏（浅色 / 深色冬季） | [6a](media/showcase-v1.33.4-preview/save-glass-light.jpg) · [6b](media/showcase-v1.33.4-preview/save-glass-dark.jpg) |


[概览](#概览) · [设备与访问控制](#设备与访问控制) · [资源监控](#资源监控) · [Telegram](#telegram) · [四季与个性化](#四季与个性化) · [移动端](#移动端) · [原生 LuCI 页面](#原生-luci-页面) · [安装与维护](#安装与维护)

## 概览

实时状态及 WAN 卡片、展开详情、历史和事件、流量排名、Wi-Fi 以及已确认的 WDS 分组。

![概览](media/showcase-v1.33.3/overview-desktop.jpg)

<details>
<summary>更多示例</summary>

![概览](media/showcase-v1.33.3/overview-light.jpg)

![设备与访问控制](media/showcase-v1.33.3/overview-access-desktop.jpg)

</details>

## 设备与访问控制

列表、拓扑图和统一设备详情：连接方式、地址、当前速率、当日流量、图表、名称、分组、限额及计划。LAN/VLAN 客户端最近三分钟的互联网速率汇总在路由器 RAM 中积累，即使 LuCI 关闭；它并非 WAN 端口速率。单设备实时图在页面打开期间积累。

![设备与访问控制](media/showcase-v1.33.3/devices-list-desktop.jpg)

![设备与访问控制](media/showcase-v1.33.3/devices-detail-desktop.jpg)

<details>
<summary>更多示例</summary>

![设备与访问控制](media/showcase-v1.33.3/devices-map-desktop.jpg)

</details>

## 资源监控

13 个选项卡，涵盖实时指标、网络诊断、历史、访问控制、服务和设置。

![资源监控](media/showcase-v1.33.3/monitor-overview-desktop.jpg)

| 选项卡 | 功能 | 截图 |
| --- | --- | --- |
| 概览 | CPU、RAM、温度、互联网、实时图表及 Nightfall 资源。 | [打开截图](media/showcase-v1.33.3/monitor-overview-desktop.jpg) |
| 网络 | 接口速率、连接、DNS、WAN 地址/CGNAT 与流量。 | [打开截图](media/showcase-v1.33.3/monitor-net-desktop.jpg) |
| Wi-Fi | 关联客户端、信号、已确认的 WDS 客户端、热图及信道诊断。 | [打开截图](media/showcase-v1.33.3/monitor-wifi-desktop.jpg) |
| 设备 | 访问控制、分组、计划与设备流量；同一访问控制卡片也在概览中。 | [打开截图](media/showcase-v1.33.3/overview-access-desktop.jpg) |
| 流量 | 应用、类别、VPN/直连/未知路由、自定义规则。 | [打开截图](media/showcase-v1.33.3/monitor-apps-desktop.jpg) |
| 程序 | 进程及程序内存历史。 | [打开截图](media/showcase-v1.33.3/monitor-procs-desktop.jpg) |
| 服务 | 服务状态和管理，保护关键服务。 | [打开截图](media/showcase-v1.33.3/monitor-svcs-desktop.jpg) |
| 诊断 | Ping、DNS、路由、丢包、测速及检查历史。 | [打开截图](media/showcase-v1.33.3/monitor-diag-desktop.jpg) |
| 安全 | 登录、端口、规则、告警及配置检查。 | [打开截图](media/showcase-v1.33.3/monitor-sec-desktop.jpg) |
| 日志 | 事件流、路由器日志、搜索与 CSV。 | [打开截图](media/showcase-v1.33.3/monitor-log-desktop.jpg) |
| 历史记录 | 时序图表、日历及周期对比。 | [打开截图](media/showcase-v1.33.3/monitor-hist-desktop.jpg) |
| TG Bot | Telegram 状态、API 可用性、路由和通知。 | [打开截图](media/showcase-v1.33.3/monitor-tg-desktop.jpg) |
| 设置 | 完整/Lite 模式、阈值、历史存储及备份。 | [打开截图](media/showcase-v1.33.3/monitor-settings-desktop.jpg) |

<details>
<summary>Wi-Fi · 流量</summary>

![Wi-Fi](media/showcase-v1.33.3/monitor-wifi-desktop.jpg)

![流量](media/showcase-v1.33.3/monitor-apps-desktop.jpg)

</details>

<details>
<summary>网络 · 诊断</summary>

![网络](media/showcase-v1.33.3/monitor-net-desktop.jpg)

![诊断](media/showcase-v1.33.3/monitor-diag-desktop.jpg)

</details>

<details>
<summary>程序 · 服务</summary>

![程序](media/showcase-v1.33.3/monitor-procs-desktop.jpg)

![服务](media/showcase-v1.33.3/monitor-svcs-desktop.jpg)

</details>

<details>
<summary>安全 · 日志 · 历史记录 · 设置</summary>

![安全](media/showcase-v1.33.3/monitor-sec-desktop.jpg)

![日志](media/showcase-v1.33.3/monitor-log-desktop.jpg)

![历史记录](media/showcase-v1.33.3/monitor-hist-desktop.jpg)

![设置](media/showcase-v1.33.3/monitor-settings-desktop.jpg)

</details>

## Telegram

机器人状态、Telegram API 检查、可用性和错误历史、告警、路由及 VPN 出口验证。完整指南说明机器人命令及通知。

![Telegram](media/showcase-v1.33.3/monitor-tg-desktop.jpg)

[完整功能参考](FEATURES.zh-CN.md) · [Telegram / Steer](TELEGRAM-VPN-COMPATIBILITY.zh-CN.md)

## 四季与个性化

Windows 11（Mica）、Liquid Glass、macOS 和两种 Android 方案、33 种预设、浅色与深色模式、编辑器、图表及五个个性化选项卡。四季风景、雪人工坊图库、构建器和第四个雪球的八种效果。

从 v1.33.6 起，在 Liquid Glass 模式下，资源监控中的折叠、重启、唤醒和诊断按钮会模糊按钮正下方的背景。卡片内的控件仅着色，不叠加第二层模糊效果。关闭玻璃效果后，按钮恢复为不透明。低模糊设置 (0–8 px) 下，浮动面板使用不透明底色，便于阅读。

![四季与个性化](media/showcase-v1.33.3/season-picker-desktop.jpg)

![Four seasonal scenes · v1.33.3](media/seasons-v1.33.3.jpg)

<details>
<summary>更多示例</summary>

![雪人工坊 — 图库](media/showcase-v1.33.3/snow-workshop-desktop.jpg)

![雪人工坊 — 构建器](media/showcase-v1.33.3/snow-constructor-desktop.jpg)

</details>

[四季](SEASONS.zh-CN.md) · [雪人工坊](WINTER-BLUE.zh-CN.md)

## 移动端

自适应卡片、底部导航、可滚动的选项卡和紧凑或全屏对话框。可将 LuCI 添加至手机主屏幕。

![移动端](media/showcase-v1.33.3/mobile-triptych.jpg)

<details>
<summary>更多示例</summary>

<p align="center">
  <img src="media/showcase-v1.33.3/devices-list-mobile.jpg" width="30%" alt="移动端">
  <img src="media/showcase-v1.33.3/monitor-overview-mobile.jpg" width="30%" alt="移动端">
  <img src="media/showcase-v1.33.3/monitor-tg-mobile.jpg" width="30%" alt="移动端">
</p>

</details>

## 原生 LuCI 页面

标准页面使用 Nightfall 样式并保留 LuCI 原有逻辑。示例为系统、DNS 和无线，标准表单文字取决于已安装的 LuCI 翻译。

![LuCI System · macOS](media/showcase-v1.33.3/luci-system-system.jpg)

<details>
<summary>更多示例</summary>

![LuCI DNS · Liquid Glass](media/showcase-v1.33.3/luci-network-dns.jpg)

![LuCI Wireless · Liquid Glass](media/showcase-v1.33.3/luci-network-wireless.jpg)

</details>

## 安装与维护

签名 TAR 安装与更新、兼容性检查和回滚、备份、Lite 模式及外置历史存储。APK→TAR 为单独迁移路径，并非更新全部 OpenWrt 软件包。

[README.zh-CN.md](../README.zh-CN.md) · [完整功能参考](FEATURES.zh-CN.md) · [APK → TAR](PACKAGED-INSTALLS.zh-CN.md) · [Backup](backup-restore.zh-CN.md) · [Traffic / IPv6 / RAM](traffic-accounting.zh-CN.md) · [WDS](native-wds.md) · [FAQ](../FAQ.zh-CN.md)

### 南部海岸 · 新预设

隔离测试环境中的实际 Nightfall 前端，图景为原创，遥测数据均为模拟数据。

[深色](media/vice-coast/overview-dark.jpg) · [浅色](media/vice-coast/overview-light.jpg) · [手机](media/vice-coast/mobile-dark.jpg)

## 高级个性化（v1.34.0）

12 种当前状态卡片形状、三种显示方式（趋势、仪表、列表）及独立手机外观。新增圆形、椭圆、胶囊和有机轮廓；冬季积雪沿卡片轮廓分布。网络、资源、系统指标分组，仅显示列出的客户端当日流量份额，“需要关注”筛选项和距上次测量的时间，紧凑标题指标（手机单独设置），概览快捷动作（四个原有动作及二维码/仪表板）和资源监控垂直菜单（八个原有动作）可分别定制，安全报告预览不包含名称、地址或原始 JSON。所有新功能均为可选，原有外观和危险操作确认保持不变。

在同一页面将下划线标签切换为分段样式，然后恢复为“跟随主题”。要对比季节背景和静止画面，可在“更多”中暂停装饰效果。图表仍会更新，恢复时即可重新显示背景。

**新的登录个性化。** 登录页齿轮按钮可打开当前浏览器的外观设置：五种样式、三种布局、十种时钟和卡片外观、日历、背景及特效。手机上宽屏概览显示在表单上方。原有布局仍为默认值。共享设置需管理员登录后才能修改，外观选项无法绕过服务器的仅本地网络/禁用概览策略。参见[功能参考](FEATURES.zh-CN.md)。

概览、设备、资源监控和个性化使用统一的线框 SVG 状态及展开图标。状态可通过图形和文字区分，不仅依赖颜色；保留键盘操作和高对比度模式。
