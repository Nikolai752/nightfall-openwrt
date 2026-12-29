# Nightfall for OpenWrt

[Русский](README.md) | [English](README.en.md) | **简体中文** | [常见问题](FAQ.zh-CN.md) | [文档](docs/README.md)

<p align="center">
  <img src="docs/media/nightfall-banner-light.svg" alt="Nightfall for OpenWrt — Your router. Reimagined." width="100%">
</p>

<p align="center"><strong>现代 LuCI 主题与家庭路由器监控中心</strong></p>

[**下载稳定版**](https://github.com/Nikolai752/nightfall-openwrt/releases/latest) · [**安装**](#安装) · [**文档**](docs/README.md) · [**更新日志**](CHANGELOG.md) · [**反馈问题**](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose)

<p align="center">
  <a href="https://github.com/Nikolai752/nightfall-openwrt/releases/latest"><img alt="下载 Nightfall" src="https://img.shields.io/badge/%E4%B8%8B%E8%BD%BD%20Nightfall-2563eb?style=for-the-badge&logo=github&logoColor=white"></a>
  <a href="#截图"><img alt="截图" src="https://img.shields.io/badge/%E6%88%AA%E5%9B%BE-475569?style=for-the-badge&logo=openwrt&logoColor=white"></a>
  <a href="https://pay.cloudtips.ru/p/7e7fa6da"><img alt="支持作者 — CloudTips" src="https://img.shields.io/badge/%E6%94%AF%E6%8C%81%E4%BD%9C%E8%80%85-b45309?style=for-the-badge"></a>
</p>

<p align="center">Nightfall 是免费开源项目。如果它对您有帮助，欢迎通过 CloudTips 支持我的工作，或在 GitHub 上为项目点星。<br><a href="#支持项目">支持项目</a> · <a href="https://github.com/Nikolai752/nightfall-openwrt/stargazers">GitHub 点星</a></p>

[![最新版本](https://img.shields.io/github/v/release/Nikolai752/nightfall-openwrt?style=flat-square&color=0078d4&label=release)](https://github.com/Nikolai752/nightfall-openwrt/releases)
[![Downloads](https://img.shields.io/github/downloads/Nikolai752/nightfall-openwrt/total?style=flat-square&label=downloads)](https://github.com/Nikolai752/nightfall-openwrt/releases)
[![Views](https://gitviews.com/repo/Nikolai752/nightfall-openwrt.svg?style=flat-square&label=views&label-color=%23555&color=%2310B981)](https://github.com/Nikolai752/nightfall-openwrt)
[![Stars](https://img.shields.io/github/stars/Nikolai752/nightfall-openwrt?style=flat-square&label=stars)](https://github.com/Nikolai752/nightfall-openwrt/stargazers)

[![OpenWrt 25.12](https://img.shields.io/badge/OpenWrt-25.12-00a3b5?style=flat-square&logo=openwrt)](https://openwrt.org)
[![Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-green?style=flat-square)](LICENSE)

Nightfall 是一款适用于 LuCI 的主题，提供 Windows 11、Liquid Glass 和 macOS 风格，并附带**资源监控**页面，支持历史记录、图表、按设备和应用统计流量、Telegram 通知以及一键更新。目标平台为 **OpenWrt 25.12**。安装程序会检查 `base64`；如果系统缺少 BusyBox 对应功能，会安装用于备份的 `coreutils-base64`。更新和 Telegram 功能需要 `curl`。

> **语言说明：** Nightfall 主题和资源监控提供俄语与简体中文（`zh_Hans`）翻译。Network、Firewall 等标准 LuCI 页面使用 LuCI 自身安装的语言包。安装后，可前往“System → System → Language and Style”选择“简体中文（Simplified Chinese）”。安装程序只注册该语言，不会自动切换当前语言。

**[雪人工坊 · Winter Blue v11](docs/WINTER-BLUE.zh-CN.md)** · 个性化 → 外观 → 季节 → 冬季 → 互动雪景。统一四季风景、动态动物、深雪堆、85 个角色、自定义构建器、八种第四雪球效果。 · [四季](docs/SEASONS.zh-CN.md)

**LuCI 简体中文界面。** [v1.32.2](CHANGELOG.md) 修复了自监控卡片、计量单位和诊断消息中残留的俄文。更新后请重新登录 LuCI 并按 `Ctrl+F5` 强制刷新。

[v1.31.0 监控与权限变更](docs/audit-v1.31.0.md#简体中文)

## 快速了解 Nightfall

| 功能 | Nightfall 提供的能力 |
| --- | --- |
| **🎨 界面设计** | 浅色与深色模式、动态背景、LuCI 个性化。 |
| **📊 资源监控** | CPU、内存、温度、历史记录及网络状态。 |
| **🌐 应用流量** | 按设备统计、VPN / Direct、DNS Observer。流量识别存在一定限制。 |
| **🤖 Telegram** | 通知、报告、路由器状态与设备管理。 |
| **📱 移动端** | 自适应页面、快捷操作及设置。 |
| **🛠 诊断** | 网络检测、事件日志和互联网访问控制。 |

目标平台为 OpenWrt 25.12 与 LuCI。支持 Lite 模式及外部存储历史记录。界面提供俄语和简体中文，英语界面翻译尚未完成。

[设备兼容性与实机测试反馈](docs/compatibility/README.md) · [媒体资源和截图](docs/media/README.md) · [参与贡献](CONTRIBUTING.md)

**快速导航:** [功能](#功能) · [安装](#安装) · [更新](#更新) · [配置](#配置) · [兼容性](#系统要求与兼容性) · [常见问题](FAQ.zh-CN.md)

## 截图

> **演示截图说明：** 顶部三张大图和底部左侧手机截图来自演示页面，设备、流量和数字均为虚构数据，仅用于展示主题外观。“资源监控”“概览”以及底部右侧两张手机截图来自真实路由器。

### 主题与个性化

![深色主题，“极光”背景（演示截图）](docs/demo/desktop-dark.png)

![浅色主题，“流光”背景（演示截图）](docs/demo/desktop-light.png)

![Nord 预设主题和个性化菜单（演示截图）](docs/demo/desktop-nord.png)

### 资源监控与概览

![资源监控](docs/monitor.png)

![概览](docs/overview.png)

### 移动端

<p align="center">
  <img src="docs/demo/mobile-dark.png" width="30%" alt="手机、深色主题、霓虹背景（演示截图）">
  <img src="docs/mobile.png" width="30%" alt="移动端：资源监控">
  <img src="docs/mobile1.png" width="30%" alt="移动端：概览">
</p>

<p align="center"><sub>左侧为演示截图，右侧两张来自真实路由器。</sub></p>

## 功能

### 主题
- 三种风格：Windows 11（Mica、卡片）、Liquid Glass（半透明模糊材质）和 macOS（磨砂材质）。原生 LuCI、资源监控和设备页面的卡片、表单、表格及对话框使用统一的配色、字体与圆角。
- 浅色和深色模式，可跟随系统或按计划自动切换。
- 12 种强调色，也可自定义颜色。
- **一键预设主题：** Nord、Dracula、Tokyo Night、Gruvbox、Catppuccin、Rosé Pine、OLED、Terminal、Paper，以及 Night、Aurora、Graphite、Sakura。
- **动态背景：** Mica、点阵、网格、星空、极光、波浪、流光、粒子、霓虹、日落、海洋、雪、雨、一天中的时间和天气。天气背景使用 Open-Meteo 或 wttr.in，直接在浏览器中获取数据，无需 API 密钥；在某些国家/地区可能需要让设备通过 VPN 访问。另有动画星座效果。
- **四季：** 统一湖畔风景、时段、天气、动物及互动；雪人工坊提供图库与自定义构建器。[使用说明、截图及设置](docs/SEASONS.zh-CN.md)。
- **图表：** 面积图、折线图、柱状图、阶梯图；10 种配色、线宽和网格设置；可根据负载显示绿/黄/红色线条，并带有流动高光和数字滚动动画。内存和存储使用条会根据占用率改变颜色。
- 页面切换动画、闪烁的“在线”指示点和按钮波纹效果；所有动画均可在“个性化”中关闭。
- “个性化”菜单分为“主题、外观、登录、概览、更多”选项卡。设置保存在路由器上，可在不同浏览器之间同步。
- 可折叠导航菜单、页面搜索（`Ctrl+K` 或 `/`）以及快速切换主题按钮。
- 移动端布局：底部导航栏、卡片式设置，以及同一行显示的“应用 / 保存 / 重置”工具栏，尺寸会适配手机屏幕。 下拉列表适应可用空间，空表格居中显示。
- **Liquid Glass 表单（v1.33.2）：** 标准 LuCI 表单的下拉列表在打开时显示于保存栏之上（包括 DNS 设置），关闭后恢复原有层级。[常见问题](FAQ.zh-CN.md)。
- 类似锁屏的登录页，可显示路由器摘要；仅向本地网络客户端展示。
- 可将页面添加到手机主屏幕，作为应用使用。外观设置保存在路由器上，更换浏览器后仍然保留。
- “System → Nightfall: all elements”页面集中展示按钮、表单、表格和通知，便于在手机或电脑上检查主题样式。

### 概览
- “当前状态”区域显示互联网连接、WAN 流量、CPU、温度和内存。卡片可展开为过去一小时、一天或一周的图表。
- 卡片包括路由器状态、Wi-Fi 客户端及信号、事件流、流量排名、**应用流量**和快捷操作。卡片可拖动、固定或隐藏；宽屏下采用两列布局。
- **一键布局：**“标准”“家庭”“简洁”和“管理员”等预设，可快速切换主要状态卡片的排列。
- **当前 Wi-Fi：** 点击中继器名称可展开客户端，点击设备头像可打开历史图表。选择过去一小时的信号采样点或过去 24 小时的流量柱，可查看时间和数值，下载与上传分开显示。对于中继器后的客户端，图表显示路由器至中继器的信号，而非客户端自身的信号。仅在详情窗口打开时刷新图表。
- LuCI 原有的已连接客户端列表可展开查看详情。手机上的 IPv4 和 IPv6 DHCP 租约显示地址和剩余时间，并隐藏空字段；网络 → 无线网络和 DHCP 设置页面不变。

### 资源监控（Status → Resource Monitor）
选项卡：概览、网络、Wi-Fi、设备、程序、服务、诊断、安全、日志、历史记录。

- **Wi-Fi：** 客户端、连接质量、按小时统计的信号、无线信道占用情况和信道建议。 每个接口独立报告扫描状态；失败或数据不完整时不提供该接口的信道建议。
- **设备：** 互联网访问控制（封锁、流量限制、按星期设置计划、设备分组）以及设备流量统计。
- **概览：** 顶部显示摘要，点击后查看细节；只有进入“外观 → 编辑布局”模式时才能拖动卡片。
- **程序内存统计：** 按时间段显示程序内存使用情况，并标记可能的内存泄漏；日志条目可固定。
- **设备活动：** 显示“谁在家”和异常活动。诊断页面提供路由路径丢包、bufferbloat 测试和检查历史；网络页面会标记 WAN 地址是否属于 CGNAT。
- **增强 Wi-Fi 信息：** 对比 2.4/5 GHz 频段，提示弱信号和频繁断连，并记录客户端连接与断开事件。
- 手机上的客户端列表更紧凑。点击一行可查看以 dBm 为单位的信号图；选择采样点可查看时间。空白表示无测量数据，超过一小时的点为五分钟平均值。“重启 Wi-Fi”仍在“操作”中，执行前需要确认。
- **安全设置检查：** root 密码、Wi-Fi 加密、SSH 密码登录和 LuCI HTTPS。日志可按时间范围筛选并导出 CSV；服务页面可查看各服务日志。
- **封锁可疑地址：** 安全页面可通过“封锁 24 小时”按钮封锁频繁访问的地址（使用 nft 的 `nightfall_ban` 表，规则持续到路由器重启），也可查看封锁列表并解除封锁。失败登录激增时，机器人会发送 Telegram 通知（`TG_SEC`）。
- **路由器系统日志：** 在日志选项卡中查看基于 `logread` 的日志，支持搜索和筛选。网络页面提供 **DNS 统计**（需要设置 `dhcp.@dnsmasq[0].logqueries=1`）；在设备页面点击设备行可打开详情卡片。
- **诊断：** Ping、后台路由跟踪与逐跳丢包检查、DNS、路由器测速，以及“全部检查”按钮（网关、互联网和 DNS）。长时间路由检查不再依赖单个耗时的 RPC 请求。 网关 ICMP 无响应时检查邻居状态；互联网正常时显示警告而非错误。 测速使用已保存的来源和计划；失败时不再显示上次成功的结果。
- **安全：** SSH 和 LuCI 登录成功/失败记录、频繁访问地址、路由器开放端口、端口转发、新设备和版本信息。该页面只读取路由器已有日志与设置，不会自行修改配置。
- **网络：** 接口速率、连接数及设备今天和昨天的流量。
- 在“历史记录”中可以查看 1 小时、24 小时、7 天、30 天和 90 天的图表、连接质量以及断网与重启日志。
- 在“设置”中选择监控模式、设置告警阈值，并在“历史存储与备份”中创建备份。重启路由器的选项位于“操作”菜单中。
- **服务：** 查看路由器服务状态并启动、停止或重启服务。已启用自启动但当前未运行的服务会标红。为避免失去访问权限，不能从此页面停止网络、Web 服务器、SSH 和防火墙等关键服务。
- 路由器可使用多线程测试互联网速度，支持 Cloudflare、Yandex Mirror、Hetzner、OVH 或自定义地址，可手动或按计划运行。
- 即使页面关闭，也可收到过热、内存不足、闪存空间不足、负载过高、互联网中断和新设备接入等提醒。

### Nightfall 占用多少 CPU 和内存？

打开**资源监控 → 概览 → Nightfall 资源**，查看最近五分钟的曲线以及 Collector、DNS Observer、Telegram Bot 和 Notify 的资源占用。CPU 百分比以所有核心的总算力为基准。多个进程的 RSS 可能重复计算共享内存，短时任务也可能在两次采样之间结束。

在完整模式下启用应用统计后，Nightfall 会自动检查 **Steer 2.7.0 及以上版本**的本地 DNS 映射。多个服务可以共用一个 VPN 通道。[查看导入状态及指标说明](docs/steer-dns-map.zh-CN.md)。

### 按应用统计流量

**自定义规则。** 在“未识别”中点击域名旁的“＋ 规则”，选择已有应用或输入名称并选择图标。在“我的规则”中可添加地址、停用或删除规则。[示例和限制](docs/traffic-accounting.zh-CN.md)

- 查看 YouTube、Telegram、Netflix、Google、Yandex 等服务今天、最近 7 天、最近 30 天或累计的流量，也可按设备查看。
- 可对比不同时间段，并将流量、应用、图表和日志导出为 CSV。

### Telegram 通知和机器人
- 如果与 Telegram 失去连接超过 60 秒，机器人会跳过积压的命令和按钮操作。收到连接恢复通知后，请重新执行仍需要的操作。
- 可通知互联网断开/恢复、过热、内存不足、路由器重启和新设备接入。机器人提供状态、客户端、流量、设备封锁、重启等按钮，并支持每日报告。
- **独立的“状态 → 设备”页面：** 默认列表可按名称、IP 或 MAC 地址搜索，并按组筛选。切换到地图即可用示意图代替列表，当前被阻止的设备也会显示。两种视图均打开同一设备面板，且不会将列表下移。面板顶部以独立卡片显示连接、IP 和 MAC，随后显示当前下载/上传速率和今日流量。宽窗口并排显示速率及七日流量图表，窄窗口改为上下排列。仅在设置流量限额后显示用量进度条。 顶部速率图显示最近三分钟 LAN/VLAN 客户端（IPv4 和 IPv6）的已计量互联网总速率。即使关闭 LuCI，Collector 也仅在路由器 RAM 中保留时间戳、间隔和接收/发送总速率，不保存地址或名称。总量可能大于旧版设备列表中当前 IPv4 设备的总量。采样缺失不会被填补；Collector 停止时没有新数据，重启后重新积累历史。流量卸载可能导致计量不完整。该数据并非 WAN 端口速率；每台设备的实时图表仍在页面打开时积累。新增汇总（最多 64 条采样）不写入浏览器、USB 或闪存。[图表说明](docs/traffic-accounting.zh-CN.md#三分钟客户端速率)。展开“名称和分组”编辑名称、图标与分组，展开“访问和计划”设置封锁、计划和限额。仅在有数据时才标注 Wi-Fi 或观测到的 LAN 端口；“未确定”不等于有线。
- **分组管理：** 可创建“儿童”“访客”“智能家居”等分组。分组规则会同时应用于所有成员，包括断网、时间计划和每日流量限额。也可通过 Telegram 机器人管理分组。
- **互联网访问控制：** 可在概览卡片或机器人中手动断开某个设备的互联网，也可按星期和多个时间段设置计划，或按每日流量限额自动断网。直连客户端按 MAC 地址限制互联网访问（独立的 nft `inet nightfall` 表），仍可访问路由器本身。对于会替换 MAC 地址的 Wi-Fi 中继器，仅限制经有效、唯一且有到期时间的 DHCPv4 租约确认的客户端 IPv4 转发，同时匹配 LAN 接口与中继器 MAC 地址。不会单独封锁已识别的共享 MAC 地址，也不涵盖此类中继器后的 IPv6。使用随机 Wi-Fi 地址的手机，最好在手机自身设置中管理。
- 概览、设备页和 Telegram 会标明仅限 IPv4 的规则。“未确认”（⚠️）表示无法在 nftables 中确认当前连接对应的限制。请检查租约、连接状态及 `/usr/libexec/nightfall-block diagnose` 的输出。多个 IPv4 地址共用同一个 MAC 地址时，即使中继器有自己的租约，Nightfall 也会保护这个共享地址，避免整体封锁。升级后，每日限额从新采样开始按 MAC 地址单独计量。原有的 IP 流量统计会保留，不会占用新设备的限额。
- 概览和资源监视器的设备页分别显示局域网连接和互联网访问权限。在线设备仍可能被禁止上网。“允许”表示 Nightfall 未阻止访问，并不表示已测试互联网连接。“已阻止”显示当前生效的限制，“有规则”还包括设备及所在分组的计划和限额。展开设备行可查看详情和操作，宽屏监视器还提供快捷按钮。计划使用路由器本地时间。
- **确认更改。** 如果路由器无法确认规则已生效，请在互联网访问卡片中检查设备状态。[如何重试](FAQ.zh-CN.md#访问控制与重试)。
- **登录页面：** 可在“个性化 → 登录页面”选择信息卡片，显示互联网状态、当前速度、测速、运行时间、固件、温度、负载、内存和设备数量。也可上传自定义图片替代 Logo。摘要只在局域网内显示。
- **备份：** 机器人可创建经过验证的本地归档并发送到 Telegram；归档也保留在路由器存储中。LuCI 页面可创建备份；可通过 Telegram 机器人或 SSH 获取文件并安全恢复。备份不包含 Telegram 密钥和 OpenWrt 网络设置。
- **界面更新：** 提示有新版本时，可一键安装；安装前检查 SHA-256 和签名，失败时回滚，重新登录后显示更新日志。
- Telegram 机器人区分更新成功、已恢复旧版、回滚失败和无法确认结果。如果 Telegram 未接收通知，只会重试发送更新结果，不会重新安装。取消重启后，原确认按钮会失效。

当前采集数据存放在 RAM（`/tmp`）。若要在重启后保留历史记录，请将 `PERSIST_DIR` 设置为 USB/SD 存储路径。Nightfall 会保存详细数据、最长 90 天的长期历史、每小时 Wi-Fi 信号和按小时流量。备份会自动放在同一外置存储分区中的独立 `nightfall-backups` 目录。如果存储设备未挂载，历史记录写入会暂停，不会退回到底层 `/overlay`；备份则临时写入 `/tmp`。

### 低性能路由器的 Lite 模式
在“资源监控 → 设置”中调整 `LITE`。默认 `LITE=0` 为完整模式：采集器每 15 秒轮询一次，并启用应用流量统计和 Wi-Fi 历史。设置 `LITE=1` 后，采集间隔变为 60 秒，并关闭应用流量统计和 Wi-Fi 历史，从而降低 CPU 和 RAM 占用。监视器标题栏和“路由器状态”卡片会显示实际运行模式，而不只是配置文件中保存的值。

### 应用流量统计的工作方式
概览页面的“应用流量”卡片显示 YouTube、Telegram、Netflix 等服务的流量，可按今天、7 天、30 天、累计或设备查看。“其他”项目下方还会列出流量较大的未识别域名。

点击卡片中的按钮即可启用。Nightfall 会打开 dnsmasq DNS 日志（保存在 RAM 中的 `/tmp/nightfall-dns.log`，最大 1 MB）和 conntrack 计数器，并将连接地址与 DNS 请求中的域名匹配。关闭功能后会恢复 dnsmasq 之前的设置。内置规则位于 `/usr/share/nightfall/apps.list`；自定义规则可写入 `/etc/nightfall-apps.list`，格式为 `名称|空格分隔的域名|IP 前缀`，自定义规则优先检查。

可在 `/etc/nightfall-apps.list` 中添加第四个字段，例如 `Remote|||192.0.2.5/tcp/8443 2001:db8::5/udp/8443`。

**应用识别。** 在完整模式（`APPS=1`、`LITE=0`）下，AArch64 设备上的 DNS Observer 还可观察局域网中的普通 DNS 响应。Nightfall 可将同一设备通过 IPv6 发出的 DNS 查询与 IPv4 下载关联起来。在中继器后，可根据 DHCPv6 或 DAD 和 MLDv2 报文识别新的临时 IPv6 地址。仅凭中继器共享的 MAC 地址无法确认设备。

**查看卡片。** 顶部显示 Collector、DNS Observer 和当天 VPN / Direct 的统计状态。应用与路由分别识别。路由器上使用 VPN 时，如果仍能看到 DNS 和目标地址，就可以识别应用。客户端 VPN 可能同时隐藏两者。被动监听无法读取 DoH、DoT 或 DoQ 中的域名。流量分载可能导致计数偏低。

[检查流量统计与 IPv6 轮换](docs/traffic-accounting.zh-CN.md) · [DNS Observer 映射表格式](docs/dns-observer.zh-CN.md) · [常见问题](FAQ.zh-CN.md)

### 其他监控功能

资源监控各标签页的“暂停”旁均有“⚡ 操作”按钮。手机上面板从底部打开。“刷新数据”可在暂停期间单次采样。“检查互联网连接”会打开诊断页面，检查网关、互联网和 DNS。

在 Wi-Fi 和网络标签页可分别重启无线网络和网络服务，在设备页可通过局域网唤醒设备，在诊断页可复制或下载报告，在设置页可重启路由器。重启前需要确认。

**风扇传感器。** 驱动支持时，“状态 → 概览”显示 PWM 和转速，资源监控显示最近五分钟的 PWM 曲线。可在设置中选择数据源。[风扇设置与告警](docs/fan-monitoring.zh-CN.md)。

**TG Bot。** 在资源监控中打开 TG Bot，查看过去一天的 API 延迟和机器人可用性。点击指标卡片可查看详情。通过连接数据和通知窗口修改设置。

**通过 VPN 访问 Telegram。** 可检查指定出口（包括 Steer）是否能访问 Telegram API。API 请求成功不能保证消息送达聊天。[出口检查](docs/TELEGRAM-VPN-COMPATIBILITY.zh-CN.md)。VPN 模式需要完整的 `ip-full`；如缺少，请打开 TG Bot → Telegram 系统组件并选择修复组件。已在 Steer 2.5.0 和 2.7.0 上验证兼容性。

### Telegram 通知与机器人设置
监视器可通过 Telegram 通知互联网断开或恢复、过热、内存不足、路由器重启，以及未知设备接入。每小时最多发送 30 条通知。

**设置步骤：** 打开资源监控 → TG Bot → 连接数据与通知。
1. 在 Telegram 中通过 @BotFather 创建机器人（`/newbot`），并复制 Token。
2. 打开自己的机器人并点击 Start。
3. 点击“获取 Chat ID”，然后点击“发送测试”。
4. 开启“发送通知”并保存。

**按钮机器人：** 在私人聊天中，机器人响应配置的所有者（`TG_CHAT`）；管理操作仅管理员可用。发送 `/menu` 打开菜单：状态、客户端、流量、应用、测速、封锁、访客 Wi-Fi、唤醒设备（Wake-on-LAN）、备份、服务、重启、清理聊天和更新。封锁菜单还提供设备分组和封锁日志。重启服务和路由器需要单独确认。常用命令：`/menu`、`/help`、`/status`、`/clients`、`/traffic`、`/apps`、`/speed`、`/block`、`/wake`、`/guest`、`/svc`、`/restart`、`/report`、`/update`、`/widget`、`/live`。设置 `TG_BOT=0` 可关闭机器人。

**动态状态。** 在监视器 → TG Bot 中启用动态小组件，然后在私聊中发送 `/status`。如果 Telegram 返回 `INPUT_MEDIA_WIDGET_NOT_ALLOWED`，机器人会每 15 秒更新同一条文字消息，持续 2 分钟。发送 `/live` 可直接启动文字模式，发送 `/widget` 可查看最近一次小组件发送结果。按停止按钮或打开菜单即可提前结束。

**备份与恢复：** 点击“备份”后，机器人会创建经过验证的归档，在路由器上保留本地副本，并将归档作为单独文件发送到 Telegram。点击文件下方的“检查并恢复”，机器人会验证归档并显示内容；随后才会显示“恢复设置”确认按钮（有效期 5 分钟）和“取消”按钮。恢复成功后，机器人会报告结果并重启采集器和自身。归档不包含 OpenWrt 网络设置；`TG_TOKEN` 和 `TG_PROXY` 不会写入归档，恢复时会保留路由器当前配置中的值。不要将归档手动解压到 `/` 或 `/etc`。详见[备份与恢复指南（俄文）](docs/backup-restore.zh-CN.md)。

**每日报告：** 在设置中指定“每日报告时间”（例如 `21:00`），机器人会发送当天流量、设备和应用排名、告警及最高温度。留空表示关闭。

需要 **curl**（`apk add curl`）。如果 `api.telegram.org` 无法访问，可设置 Telegram 代理（例如 `socks5h://127.0.0.1:1080`）或 VPN 接口（例如 `wg0`），Telegram 请求将通过它们发送。已知设备保存在 `/etc/nightfall-known.list`；使用随机 Wi-Fi 地址的手机可能被识别为新设备。机器人 Token 保存在 `/etc/nightfall-monitor.conf`（权限 600），不会显示在界面中。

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

LuCI 和 Telegram 使用同一内置公钥验证签名，解压失败时会尝试回滚。更新后会重新启动会话；再次登录后，可查看来自 `CHANGELOG.md` 的“更新内容”提示。

默认情况下，安装程序会同时从 GitHub 和 `gh-proxy.com` 下载归档。如果两个来源都无法提供通过验证的归档，则尝试备用镜像 `ghproxy.net`。验证通过后，安装程序会将可用镜像缓存在 `/tmp` 中，下次下载时优先使用。可通过 `NF_MIRRORS` 自定义镜像列表。版本检查使用 GitHub 官方 API 和签名的 `latest.json`。镜像可能延迟显示新版本。

根据安装方式和运行环境，需要可用的下载工具（`curl`、`uclient-fetch` 或 `wget`）；签名验证需要 **usign**，OpenWrt 25.12 已包含。

**SSH 安装程序语言。** 从 v1.32.1 起，帮助、安装进度、错误和恢复提示均支持俄语、英语和简体中文。安装程序优先使用 LuCI 语言，其次读取 SSH 会话的语言设置。也可添加 `--lang zh-cn`、`--lang en` 或 `--lang ru` 手动选择。

> **固件预装了 Nightfall APK？** 从 1.32.0 起，可通过 SSH 一次性切换到签名 TAR 更新。之后可使用 LuCI、SSH 或 Telegram 更新。已有 TAR 安装照常更新即可。

离线回滚需要原始签名 APK。如果没有原始包，可在终端明确确认后使用无法回滚到 APK 的模式。请先在路由器外备份配置和历史记录。不支持从 opkg 迁移。[迁移与恢复指南](docs/PACKAGED-INSTALLS.zh-CN.md) · [更新日志](CHANGELOG.md)。

## 卸载

通过 SSH 在路由器上执行：

```sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/uninstall.sh | sh
```

脚本会切换回默认主题，并移除 Nightfall 主题、资源监控、机器人、历史采集器、菜单项、rpcd 权限、LuCI 设置和缓存。默认保留 `/etc/nightfall-*` 中的设置，以便以后重新安装时恢复。参数（放在 `sh -s --` 后）：

- `--wipe`：删除所有内容，包括设置、设备列表、日志和机器人 Token。
- `--theme-only`：仅切换回默认主题，不删除文件。

若存在原有 dnsmasq 设置的快照，完整卸载会先检查能否恢复这些设置。失败时保留快照及 Nightfall 文件。请勿手动删除快照；可参阅[如何重试](docs/traffic-accounting.zh-CN.md)。

如果 LuCI 完全无法打开，可执行：

```sh
uci set luci.main.mediaurlbase=/luci-static/bootstrap
uci commit luci
```

## 配置

- **主题外观：** 点击左下角的“个性化”按钮。颜色和尺寸变量位于 `cascade.css` 文件开头（`--nf-accent`、`--nf-bg`、`--nf-radius`）。
- 在“资源监控 → 设置”中配置告警阈值、互联网检查地址和历史目录，或编辑 `/etc/nightfall-monitor.conf`。
- **采集器服务：** `/etc/init.d/nightfall-collector start|stop|restart|enable|disable`。停止该服务后，历史记录、流量统计和 Telegram 机器人都无法正常工作（机器人由同一服务启动）。
- **设备流量统计：** 需要 `net.netfilter.nf_conntrack_acct=1`。可执行 `echo "net.netfilter.nf_conntrack_acct=1" >> /etc/sysctl.conf && sysctl -p`。启用 Flow Offloading 后，部分流量可能无法统计，数值可能偏低。
- **唤醒设备：** 需要安装 `etherwake`。如果不显示温度，请提供命令 `ls /sys/class/thermal/*/type /sys/class/hwmon/*/name` 的输出。

[原生 OpenWrt WDS：网桥后设备、关联列表对端标记及网络设备分组](docs/native-wds.md)。自 v1.31.1 起支持，无需密码、Python 或在中继器安装组件。

v1.31.2 新增 [Nightfall Relay 可选客户端名称查询](docs/relay-client-names.zh-CN.md)，使用专用账户、经过验证的 HTTPS 和单个已配对的 WDS 对端。不配置则不改变原有行为。

## 系统要求与兼容性

- **目标平台为 OpenWrt 25.12 和 LuCI。** 23.05 和 24.10 的 LuCI 模板及菜单可能不同，尚未确认兼容性。21.02 及更早版本不受支持。
- **架构：**LuCI 界面不依赖 CPU 架构；通用 TAR 还包含可选的静态 AArch64 DNS Observer。当前 Collector 仅在 `uname -m` 为 `aarch64` 或 `arm64` 且启用完整应用统计时自动启动 Observer。在其他架构上，即使单独编译了原生 Observer，也不会自动启动；此集成需要另行修改和测试。
- **存储：**安装前请用 `df -h /overlay /tmp` 确认解包和安装临时文件都有足够的可用空间。仅凭闪存的总容量无法判断剩余空间。
- **RAM：** 历史数据保存在 `/tmp`。对于 RAM 不超过 64 MB 的路由器，占用可能比较明显。
- **温度：** 从 `/sys/class/thermal` 和 `/sys/class/hwmon` 读取。如果设备没有相应传感器，则不会显示温度，其他功能不受影响。
- **设备流量统计：** 需要 `nf_conntrack`（见“配置”）。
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

发布包使用 [usign](https://git.openwrt.org/project/usign.git) 密钥签名。只需创建一次密钥，可在任意路由器上执行：

```sh
usign -G -c "Nightfall release key" -s nf.sec -p nf.pub
```

将 `nf.pub` 的内容放入 `luci-theme-nightfall/root/etc/nightfall-release.pub`，将 `nf.sec` 的内容保存为仓库 Secret：`NIGHTFALL_SIGN_KEY`（Settings → Secrets and variables → Actions）。

主题版本保存在 `luci-theme-nightfall/htdocs/luci-static/nightfall/version.json`（“关于”页面也会显示该版本）。发布前应使其与 `CHANGELOG.md` 顶部版本号一致；`tools/check.sh` 会检查这一点。资源缓存版本（`header.ut` 中的 `?v=…`）无需手动修改，`build-release.sh` 会自动写入发布版本号。

将变更合并到 `main` 后，创建并推送 `vX.Y.Z` 标签。这会自动触发 Release 工作流：运行完整 CI、验证 CHANGELOG、构建并签名 `nightfall-root.tar.gz`、附加 `.sha256` 和 `.sig` 文件，并在稳定版发布后更新 `latest.json`。请勿绕过工作流手动创建 GitHub Release。详细步骤请参阅[发布流程](docs/release-process.zh-CN.md)。

源码树中已经包含主题变体和配置文件所需的标准符号链接。打包程序会在暂存时保留这些链接、验证其目标，只创建缺失的链接；若路径存在冲突则停止，不会覆盖现有内容。**签名 TAR.GZ 是官方支持的主要发布和更新格式；APK 仅供手动安装，不会由标准安装程序或更新程序使用。**

## 许可证与贡献

主题、监视器和 DNS Observer 采用 [Apache License 2.0](LICENSE)。作者声明见 [NOTICE](NOTICE)，静态运行库的许可信息见 [musl-COPYRIGHT](LICENSES/musl-COPYRIGHT)。

[参与贡献](CONTRIBUTING.md) · [报告安全问题](SECURITY.md)
