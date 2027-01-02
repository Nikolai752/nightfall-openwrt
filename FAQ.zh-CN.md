# 常见问题：问题与解决方法

[Русский](FAQ.md) | [English](FAQ.en.md) | **简体中文** | [返回 README](README.zh-CN.md)

本页面汇总了用户在 [Issues](https://github.com/Nikolai752/nightfall-openwrt/issues) 中反馈的问题及其解决方法。如果列表中没有你的问题，请参阅[如何报告问题](#如何报告问题)。

> 项目的主要硬件测试配置为 **Cudy WR3000U-256MB 1.0（WR3000U v1），运行 OpenWrt 25.12.6**。此前的测试版本曾在该设备上检查数据采集器、Telegram 机器人和通知、设备及应用流量统计、USB 历史记录持久化，以及备份创建和恢复。这并不代表 v1.30.0 的所有组件都已通过完整的硬件认证。Nightfall 并不局限于 Cudy 设备，但目前尚未确认其他型号的硬件兼容性。

关于 IP 地址重新分配后的流量统计、Telegram 每日报告的确认机制及只读用户可用的操作，请参阅 [v1.31.0 说明](docs/audit-v1.31.0.md#简体中文)。

通过透明 WDS 连接中继器？[原生 WDS 指南](docs/native-wds.md) 解释为何 Nightfall 显示网桥后的设备，而原生无线列表仅标注直接连接的 WDS 对端。终端信号需在中继器上查看。

## 无法连接到 ubus 时，如何恢复 LuCI 登录？

如果 LuCI 无法连接系统总线，Nightfall v1.34.0 打开登录页时会返回 HTTP 503。早期版本可能在 `runtime.uc` 中显示 `left-hand side expression is null`。此错误也可能有其他原因。请保持当前 SSH 连接并运行 `ubus -t 3 list system` 和 `ubus -t 3 list session`。正常情况下应分别输出 `system` 和 `session`。

如果两条命令都返回 `Failed to connect to ubus`，请暂缓安装或降级。切换主题无法恢复连接。请勿删除套接字。如果可以现场操作且没有正在进行的更新，请先保存 `/tmp` 中所需的文件，再正常重启路由器。启动后重新检查并打开 LuCI。

## 如何在 v1.34.0 中测试新主题并隐藏登录前的概览？

选择南部海岸，检查离线时能否显示全景图。切换到 Android 17 Glass 并关闭玻璃效果，卡片应变为不透明。如果主题自动切换，请检查日夜计划。

登录页面的齿轮设置仅影响当前浏览器。要为所有人隐藏数据，请以管理员身份登录，在“个性化 → 登录”中打开所有设备的设置，禁用概览并保存。在局域网内使用隐私窗口打开登录页，确认登录前看不到路由器名称和指标。降级前请备份并检查概览策略，不要绕过安装程序的保护。

## 如何找到官方 Telegram 频道？

从 v1.33.5 起，打开个性化旁的“项目 Telegram”。折叠侧栏只显示纸飞机图标；手机先打开顶部菜单。选择[公告与版本发布](https://t.me/nightfall_openwrt)或[社区与支持](https://t.me/nightfall_openwrt_community)。公开链接无需设置机器人或提供令牌。

## 如何打开季节菜单并恢复降雪？

打开 **个性化 → 外观 → 季节 → 冬 → 交互式积雪**。降雪强度需大于零；堆雪人及互动需要开启互动设置。若卡片为深色但风景仍是白天，将时段设为跟随主题。底部雪堆高度可设为 200%，不会额外加厚卡片顶部积雪；底部雪堆连续绘制在卡片前方。若积雪遮住文字，移动鼠标即可扫开；原生按钮和链接仍正常操作。手机用户可按需降低积雪高度。图库及自定义构建器位于雪人工坊内。系统减少动态效果或关闭动画时显示静态画面。更新后重新登录并按 Ctrl+F5（手机重新打开网页或 Web 应用）。[雪人工坊](docs/WINTER-BLUE.zh-CN.md) · [四季](docs/SEASONS.zh-CN.md)

## 目录

- [安装与更新](#安装与更新)
- [Telegram](#telegram)
- [主题外观与设置](#主题外观与设置)
- [设备与互联网访问](#设备与互联网访问)
- [流量与图表](#流量与图表)
- [性能](#性能)
- [如何报告问题](#如何报告问题)

---

## 安装与更新

### 当前 Nightfall 版本是什么？哪些内容经过了测试？
当前版本请参阅[最新稳定版](https://github.com/Nikolai752/nightfall-openwrt/releases/latest)。[发布流程](docs/release-process.zh-CN.md)包括完整 CI、构建安装归档以及验证签名。这些检查覆盖构建和自动化测试，但不能替代在实体路由器上逐项测试所有功能。项目主要硬件测试参考为 **Cudy WR3000U-256MB 1.0（WR3000U v1），运行 OpenWrt 25.12.6**；此前测试版本曾在该设备上检查采集器、Telegram 机器人和通知、设备及应用统计、USB 历史持久化以及备份功能。其他路由器型号的兼容性尚未单独确认。

### 如何安装或更新主题？
最简单的方法是在主题中点击**“有新版本可用”**按钮（安装前会检查归档文件的 SHA-256 校验和及签名；发生错误时会恢复之前的文件）。也可以通过 SSH 在路由器命令行中执行：

~~~sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
~~~

脚本会自动检测最新版本，结束时显示类似**“已安装版本 X（原版本 Y）”**的信息。只检查版本、不安装：**... | sh -s -- --check**。安装指定的已发布版本：**... | sh -s -- --version vX.Y.Z**（请替换为实际存在的发布标签）。安装后，在**系统 → 系统 → 语言和界面**中选择 Nightfall（也可以在命令后添加 **--activate**，让安装程序自动启用主题）。

### 如何预览中文提示而不执行安装或更改 LuCI 设置？
下载并验证 [已发布版本的安装程序](docs/PACKAGED-INSTALLS.zh-CN.md)，运行 `sh install-update.sh --help --lang zh-cn` 即可查看简体中文帮助。此选项仅对本次运行生效。若 LuCI 和 SSH 环境均未指定支持的语言，安装程序默认使用俄语。

### 为什么软件包安装拒绝 TAR 更新？
常规更新器会检查已安装的软件包名称，遇到冲突时停止，避免覆盖软件包文件。请勿手动卸载。从 1.32.0 起，APK 用户可[通过 SSH 迁移到 TAR](docs/PACKAGED-INSTALLS.zh-CN.md)。opkg 用户请使用固件作者提供的软件源或新版固件。

### 迁移时 SSH 断开，如何恢复？
检查 `/etc/nightfall-migrate/state` 和 `/etc/nightfall-migrate/mode`。如果安装进程已退出且状态为 `MUTATING`，`forward` 模式运行 `sh install-update.sh --resume`，`rollback` 模式运行 `sh /etc/nightfall-migrate/rollback.sh`。`DONE` 表示迁移已完成。请勿手动删除锁。

### 为什么选择简体中文后仍有部分标签显示俄文？
在 v1.32.2 之前，翻译键中的多余空格导致 LuCI 找不到部分译文。例如，“活动组件”会显示为“Активные компоненты”。请将 Nightfall 更新到 v1.32.2 或更高版本，重新登录 LuCI 并按 `Ctrl+F5` 强制刷新。手机用户请关闭页面后重新打开。`--lang zh-cn` 仅设置 SSH 安装程序的语言。

### 如何启用简体中文界面？
Nightfall v1.30.1 将主题和资源监控的 **zh_Hans** 简体中文翻译扩展到界面中显示的后端消息，包括更新进度、备份与恢复输出、网络诊断、配置错误、Telegram 消息、访问屏蔽原因和 Wake-on-LAN 错误。安装或更新后，打开**系统 → 系统 → 语言和界面**，选择**简体中文（Simplified Chinese）**。安装程序会将 **zh_cn** 注册为可用语言，但不会自动切换界面语言。LuCI 标准页面的翻译取决于路由器上安装的 LuCI 语言包。

自 v1.31.2 起，在设备、概览和资源监控页面操作时，已知的封禁提示也会本地化；此变更不会翻译 SSH 或 Telegram 的输出。

v1.31.3 修复原版 BusyBox 上的安装提示，并扩充 LuCI 签名更新错误的简体中文译文。

### 安装程序安装了旧版本（例如 1.0.9）
在 v1.16.3 之前，**install-update.sh** 有一个问题：如果 **/tmp** 中留有上次手动安装时的旧 **nightfall-root.tar.gz**，脚本可能会使用旧文件，而不是重新下载归档。当前版本通过 **... | sh** 运行时会忽略 **/tmp** 中的旧文件，并在安装前后检查版本。如果你使用的是旧版安装程序，请先删除旧归档，然后重新执行安装命令：

~~~sh
rm -f /tmp/nightfall-root.tar.gz /tmp/nightfall-root_tar.gz
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
~~~

如果安装后的版本仍然不正确，请在 Issue 中附上安装程序的完整输出。

### 路由器无法访问 GitHub 时如何更新？

将同一[稳定版](https://github.com/Nikolai752/nightfall-openwrt/releases/latest)的五个附件（包括安装程序及其签名）复制到 `/tmp`。也可使用可信 [README](README.zh-CN.md) 中的镜像一键安装命令。
```sh
cd /tmp &&
usign -V -m install-update.sh -p /etc/nightfall-release.pub -x install-update.sh.sig &&
sha256sum -c nightfall-root.tar.gz.sha256 &&
usign -V -m nightfall-root.tar.gz -p /etc/nightfall-release.pub -x /tmp/nightfall-root.tar.gz.sig &&
sh /tmp/install-update.sh --file /tmp/nightfall-root.tar.gz
```
运行安装程序前必须完成校验和及签名验证。如果没有 `usign`、找不到公钥或验证失败，请停止操作。不要手动将归档解压到文件系统根目录。

### 安装时提示“无法下载归档文件”
检查路由器是否能访问互联网（**ping -c1 github.com**）以及是否支持 HTTPS：执行 **apk add curl ca-bundle**，然后重试。如果路由器无法联网，请在电脑上下载 **nightfall-root.tar.gz**，再手动安装（参见 [README 中的安装说明](README.zh-CN.md#安装)）。

### 安装后没有“资源监控”菜单项
退出 LuCI 并重新登录：权限和菜单项只会在登录时读取。如果仍然没有该菜单项，请在路由器上执行：

~~~sh
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
/etc/init.d/rpcd reload
~~~

然后重新登录 LuCI。

### 如何恢复默认主题或卸载 Nightfall？
通过 SSH 在路由器上执行：

~~~sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/uninstall.sh | sh
~~~

脚本会恢复默认主题，并删除 Nightfall 的所有组件：主题、监视器、机器人、菜单项（包括**Nightfall：所有元素**）、权限和缓存。**/etc/nightfall-*** 中的设置会保留。只恢复默认主题、不删除文件：**... | sh -s -- --theme-only**。同时删除设置：**... | sh -s -- --wipe**。卸载后请在浏览器中强制刷新页面（**Ctrl+F5**），然后重新登录 LuCI。

若卸载在恢复 dnsmasq 时停止，请勿删除 `/etc/nightfall-apps.prev`，也不要试图用 `--wipe` 绕过错误。请检查尚未应用的 DHCP 更改，再按[流量统计指南](docs/traffic-accounting.zh-CN.md)重试。

### 更新后没有显示“更新内容”窗口
如果此前已安装并确认过另一个版本，“更新内容”窗口会在同一个浏览器配置文件中重新登录 LuCI 后显示。全新安装时不会显示该窗口。确认状态分别保存在每个浏览器和每台设备中。如果从 **1.27.7-alpha…** 之类的测试版本升级到稳定版 **1.27.7**，旧版主题可能会把它们视为相同版本，从而跳过窗口；此问题已在 **v1.27.8** 中通过正确比较预发布版和稳定版得到修复。请更新到该版本或更高版本，退出 LuCI 后重新登录。如果仍未显示，请检查浏览器能否访问 **/www/luci-static/nightfall/CHANGELOG.md**，然后再次登录。

### 更新后页面显示异常或样式错乱
浏览器可能仍在使用旧版 CSS。请强制刷新页面（**Ctrl+F5**；手机上请关闭并重新打开浏览器标签页或应用）。

---

## Telegram

### 连接恢复后，机器人会执行断线期间的命令吗？

如果机器人一直在运行且在 60 秒内恢复连接，它会处理队列。断线超过 60 秒后，机器人会跳过队列并发送连接恢复通知。请重新发送仍需要的命令。机器人每次启动时都会跳过积压的命令。

### 机器人报告已回滚，或没有发来更新结果，是否要重新安装？

先不要重新安装。在路由器上运行 `/usr/libexec/nightfall-update status`。`done` 表示安装完成，`rolledback` 表示已恢复旧版，`rollback_failed` 表示自动恢复未完成。若回滚失败，请保留错误信息，不要盲目重复安装。进行中的更新还没有最终结果；Telegram 暂时不可用时，机器人会重试发送结果。

### 丢失率、轮询和可用性历史有什么区别？

丢失率表示未收到响应的 Telegram API 检查所占的比例。可选择 1 小时、24 小时或 7 天。延迟分解显示 DNS、连接、TLS 和等待 Telegram 响应各阶段的耗时。

轮询统计将过去 24 小时的机器人检查结果按半小时分组。百分比栏中的横线表示没有测量数据。可用性历史列出故障、持续时长和恢复时间。在诊断中打开路由状态可查看当前出口。切换出口时，请在 Telegram 路由中应用所选出口。

### 提示“未发送：没有权限运行……或找不到 /usr/libexec/nightfall-notify” ([#17](https://github.com/Nikolai752/nightfall-openwrt/issues/17), [#85](https://github.com/Nikolai752/nightfall-openwrt/issues/85))
这是权限错误。请按以下步骤操作：

1. 将主题更新到最新版本（参见上文）。
2. **务必退出 LuCI 并重新登录。** 权限只在登录时读取；不重新登录，修改不会生效。
3. 确认已安装 **curl**：执行 **apk add curl**。
4. 如果当前网络无法访问 Telegram，请在设置中指定**Telegram 代理**（例如 **socks5h://127.0.0.1:1080**）或 **VPN 接口**（例如 **wg0**）。

如果问题仍然存在，请在 Issue 中附上以下命令的输出：

~~~sh
ls -l /usr/libexec/nightfall-notify
grep -c nightfall-notify /usr/share/rpcd/acl.d/luci-app-nightfall-monitor.json
cat /etc/openwrt_release | head -3
~~~

相关文件必须存在并具有可执行权限（权限字符串应为 **-rwxr-xr-x**），第二条命令的结果必须是大于零的数字。

### Telegram 机器人无法启动：缺少系统组件

请先打开**资源监控 → TG Bot → Telegram 系统组件**，点击**检查**。如果发现缺少组件，请点击**修复组件**。Nightfall 会安装缺少的软件包；如果系统中还没有 `nightfall-tg` 用户，也会创建该用户。

VPN 模式需要完整的 `ip-full` 来执行带标记和 UID 的路由查询。OpenWrt 中它可能位于 `/usr/libexec/ip-full` 而不在 PATH 中，这是正常情况。

如果自动修复不可用或执行失败，可以通过 SSH 手动安装组件。以下步骤适用于 **Telegram VPN 模式**，不会更改 VPN、Steer、路由或防火墙规则。

选择软件包管理器并更新索引：

~~~sh
if command -v apk >/dev/null 2>&1; then
    apk update || exit 1
    PKG=apk
elif command -v opkg >/dev/null 2>&1; then
    opkg update || exit 1
    PKG=opkg
else
    echo "未找到 apk 或 opkg"
    exit 1
fi

install_pkg() {
    if [ "$PKG" = apk ]; then
        apk add "$1"
    else
        opkg install "$1"
    fi
}
~~~

仅安装缺少命令对应的软件包：

~~~sh
command -v curl >/dev/null 2>&1 || install_pkg curl || exit 1
[ -x /usr/libexec/ip-full ] || command -v ip-full >/dev/null 2>&1 || install_pkg ip-full || exit 1
command -v su >/dev/null 2>&1 || install_pkg shadow-su || exit 1
command -v chown >/dev/null 2>&1 || install_pkg coreutils-chown || exit 1

if ! id nightfall-tg >/dev/null 2>&1; then
    command -v useradd >/dev/null 2>&1 || install_pkg shadow-useradd || exit 1
fi
~~~

**仅当用户不存在时**才创建系统用户：

~~~sh
if id nightfall-tg >/dev/null 2>&1; then
    echo "nightfall-tg 用户已存在，保留现有账户，不作修改"
else
    useradd -r -M -d /nonexistent -s /bin/sh -U nightfall-tg || exit 1
fi
~~~

检查用户和所需命令：

~~~sh
id nightfall-tg || exit 1
UID_TG="$(id -u nightfall-tg)" || exit 1
case "$UID_TG" in
    ''|*[!0-9]*) echo "错误：UID 不是数字"; exit 1 ;;
esac
[ "$UID_TG" -gt 0 ] && [ "$UID_TG" -lt 65534 ] || {
    echo "错误：UID 无效：$UID_TG"
    exit 1
}

for cmd in curl su chown; do
    command -v "$cmd" || exit 1
done
[ -x /usr/libexec/ip-full ] || command -v ip-full >/dev/null 2>&1 || exit 1

su -s /bin/sh -c 'id' nightfall-tg || exit 1
/etc/init.d/nightfall-collector restart
~~~

例如，`id nightfall-tg` 的输出可能如下（此处 UID 仅为示例）：

~~~text
uid=41237(nightfall-tg) gid=41237(nightfall-tg) groups=41237(nightfall-tg)
~~~

在其他路由器上，UID 由系统自动分配，数字可能不同。UID 必须在 **1–65533** 范围内。不要手动指定 UID，也不要替换已经存在的账户。如果现有用户的 UID 为 0、65534、65535 或不是数字，请停止操作，并在 [Issues](https://github.com/Nikolai752/nightfall-openwrt/issues) 中附上 `id nightfall-tg` 的输出。不要删除用户，也不要手动编辑系统账户文件。

重启后检查服务状态：

~~~sh
/etc/init.d/nightfall-collector status
logread | grep -Ei 'nightfall|telegram|nightfall-tg' | tail -n 60
~~~

如果软件包安装失败，请检查 OpenWrt 软件源是否可用，以及软件包是否适用于当前 OpenWrt 版本和设备架构。不要从第三方网站下载来源不明的二进制文件。

### 如何配置机器人？
打开**资源监控 → TG Bot → 连接数据与通知**：

1. 在 Telegram 中通过 @BotFather 创建机器人（发送 **/newbot**），然后将机器人 Token 粘贴到设置中。
2. 在 Telegram 中打开自己的机器人并点击 **Start**。
3. 点击**获取 Chat ID**，然后点击**发送测试**。
4. 开启**发送通知**并保存设置。

要显示机器人按钮，请向机器人发送 **/menu**。机器人只响应所有者，即配置的 chat id。

### 点击“获取 Chat ID”后没有找到任何内容
先在 Telegram 中打开自己的机器人并点击 **Start**（或向它发送任意消息），然后再次点击**获取 Chat ID**。如果无法访问 **api.telegram.org**，请按上文说明配置代理或 VPN 接口。

### 机器人不再发送动态“状态”，而是发送普通文本
向机器人发送 `/widget`，查看开关状态、聊天类型、模板文件和最近一次发送错误。在**监视器 → TG Bot → 动态小组件**中确认已启用，然后在与机器人的私聊中发送 `/status`。群聊、转发和内联模式下的小组件目前仅在 Telegram 测试服务器上可用。[Telegram 小组件可用范围](https://core.telegram.org/bots/widgets#availability)

`INPUT_MEDIA_WIDGET_NOT_ALLOWED` 表示 Telegram 拒绝发送小组件。仅凭此错误码无法判断具体原因或恢复时间。启用小组件后，在私聊中遇到该错误时，Nightfall 会每 15 秒更新同一条文字消息，持续 2 分钟。按停止按钮或打开菜单即可提前结束。如果 Telegram 已接受小组件，但客户端只显示说明文字，请发送 `/live` 启动相同的文字模式。每次发送 `/status` 都会重新尝试 HTML 小组件。

卡片可见时每 6 秒请求一次数据。关闭小组件后，机器人会停止向旧卡片提供新数据，已显示的读数仍保留在消息中。重新启用后，点击卡片或发送 `/status` 获取新卡片。

### 备份文件中没有 Telegram Token 或代理设置
这是有意设计的：**TG_TOKEN** 和 **TG_PROXY** 不会写入备份归档。恢复时，如果路由器当前配置中已设置这两个值，就会保留当前值。将备份迁移到新路由器时，需要手动填写 Token 和代理。不要将归档直接解压覆盖到 **/etc** 或根目录 **/**。请通过 Telegram 中的检查与安全恢复流程，或使用 **/usr/libexec/nightfall-backup list** 和 **/usr/libexec/nightfall-backup restore** 命令。详细信息请参阅[备份与恢复指南（俄文）](docs/backup-restore.zh-CN.md)。

### 如何通过 Telegram 恢复备份？
1. 在机器人菜单中点击**备份**。归档会作为单独文件消息发送，同时保留在路由器本地存储中。
2. 在文件下方点击**检查并恢复**。机器人会检查归档并显示其中的内容；如果检查失败，则不会提供恢复操作。
3. 确认归档内容后，点击**恢复设置**。确认操作有效期为 5 分钟。点击**取消**不会更改当前设置。
4. 恢复成功后，机器人会报告结果，并自动重启数据采集器和 Telegram 机器人。

归档不包含 OpenWrt 网络设置。只会恢复 Nightfall 设置；当前的 **TG_TOKEN** 和 **TG_PROXY** 会保留。如果归档过旧，或者本地文件已被删除，请重新创建备份。

---

## 主题外观与设置

### 为什么玻璃有时不透明，曲线流光效果为何不动？

在**个性化 → 外观**中选择 Liquid Glass，确认已开启玻璃效果，设置玻璃色调及模糊程度。v1.33.6 在 0–8 px 模糊设置下有意将浮动面板设为不透明，避免背景文字影响阅读；保护底色随后逐渐减弱至 20 px，“更新内容”窗口保持不透明。100% 玻璃浓度表示标准浓度，而非完全不透明。嵌套按钮只使用强调色调，不重复模糊。

同一选项卡中检查“曲线流光效果”“动画”和“在性能较弱的手机上关闭动画”。自动保护也可能在低性能电脑上生效；系统减少动态效果设置会单独停止流光。自 v1.33.6 起，重新打开面板时，流光、网格、概览卡片色环及负载线条颜色开关会显示已保存的状态。安装正式更新后，请重新登录并按 Ctrl+F5；手机请关闭后重新打开网页或网页应用。[示例](docs/SHOWCASE.zh-CN.md#v1336)。

### 侧边栏折叠后，怎样查找页面？

点击侧边栏的放大镜，或按 **Ctrl+K**（Mac 上为 **Cmd+K**）。在手机上，先打开顶部菜单，再点搜索框。输入页面或栏目名称，然后点选结果；也可以用方向键选择并按 **Enter** 打开。按 **Esc** 关闭搜索。搜索结果只包含当前 LuCI 菜单中可访问的页面。这里搜索的是菜单，不会扫描 Wi-Fi。[进一步了解导航](docs/FEATURES.zh-CN.md)。

### Liquid Glass 中已打开的下拉列表被保存栏遮挡（[#238](https://github.com/Nikolai752/nightfall-openwrt/issues/238)）

例如“网络 → DNS → 日志 → 日志设施”或“缓存 → 缓存任意资源记录”。这是 Glass 卡片的层级问题，并非 DNS 服务故障。v1.33.2 修复了下拉列表打开时的层级。**正式发布后**，请更新至带签名的稳定版 v1.33.2 或更新版本，重新登录 LuCI 并按 Ctrl+F5；手机端请关闭并重新打开网页或 Web 应用。更新可用前，可在个性化设置中临时选择 Windows 11（Mica/Fluent）。若问题仍存在，请注明 Nightfall 版本、浏览器、主题样式、窗口尺寸及具体表单字段，并隐藏截图中的 IP、MAC 地址和个人信息。


### 概览底部的按钮移到哪里了？

打开顶部的“⚡ 操作”，点击 × 或按 Esc 可关闭面板。更新后如果仍看到旧按钮，请按 Ctrl+F5 强制刷新。“下载报告”将与复制诊断相同的文本保存为 `nightfall-diagnostics.txt`。分享前请检查文件内容。

### 主题设置无法同步到另一个浏览器 ([#34](https://github.com/Nikolai752/nightfall-openwrt/issues/34))
设置保存在路由器上，其他浏览器登录后会从路由器读取设置。此前，设置文件权限错误可能导致同步失败（Web 服务器返回 **Forbidden**）。该问题已在 v1.2.12 修复。请按以下步骤操作：

1. 更新到最新版本，然后重新登录 LuCI。
2. 在**个性化 → 更多**中检查设置是否已写入路由器。
3. 如果仍未解决，请在同一路由器上打开 `/luci-static/nightfall/prefs.json`，只报告响应状态及已脱敏的相关字段。不要公开整个文件、坐标、设备名称或私人偏好。

### 电脑上的“搜索”和“编辑”窗口太窄，需要移动页面 ([#83](https://github.com/Nikolai752/nightfall-openwrt/issues/83))
LuCI 对话框会根据内容调整尺寸。v1.15.2 扩大了设置表单的宽度；v1.15.3 将**找到的 Wi-Fi 接入点**窗口调整为全宽。请更新 Nightfall，并强制刷新页面。

### “这里暂时为空”没有显示在表格中央
该问题已在 v1.16.3 中彻底修复（v1.15.3 中部分用户仍会看到提示出现在第一列）。请更新并强制刷新页面。

### 登录窗口变宽，输入框靠左对齐
该问题已在 v1.16.3 中修复：登录卡片宽度恢复为 **380 px**。请更新并强制刷新页面。

### 登录页面没有显示路由器摘要卡片 ([#27](https://github.com/Nikolai752/nightfall-openwrt/issues/27))
路由器摘要**只会显示给局域网中的客户端**。如果通过外部地址或 Tailscale 访问路由器，摘要卡片不会显示。这是为了防止外部人员查看路由器信息。请使用路由器的局域网地址打开管理页面。

### iPhone 主屏幕上的图标消失
如果通过自签名 HTTPS 打开管理页面，iOS 可能会丢失图标。图标直接嵌入页面中，因此请更新到最新版本。如果仍显示旧图标，请从主屏幕删除它，然后重新添加。

---

## 设备与互联网访问

### 为什么 WDS 后面的客户端没有名称？

Nightfall Relay 的名称查询默认关闭。配对后，请确认客户端当前位于指定的 WDS 对端后方，并且主路由器有该 MAC 的手动名称，或有匹配且带主机名的有效 DHCP 租约。随机 MAC 改变后，即便 IP 相同也不会继承旧名称。[配对说明与查询条件](docs/relay-client-names.zh-CN.md)。

### “未确定”“LAN”和“在线”有什么区别？

在独立的“状态 → 设备”页面，Wi-Fi 表示已确认无线连接。LAN 表示路由器在哪个端口发现该地址，端口后还可能连接交换机或接入点。对于已在线但无法识别连接类型的设备，显示“未确定”。在“概览 → 互联网访问”中，“在线”仅表示设备在局域网中可见。访问规则单独显示，两者均不能替代在设备上测试能否上网。

### 访问控制与重试

**设置已保存，但路由器无法确认规则已生效，该怎么办？**

上一次确认的规则可能仍然有效。采集器运行时会自动重试。约一分钟后刷新卡片，并在设备上检查实际联网情况。如果仍然报错，请检查采集器是否运行，以及 `nft` 命令是否可用。如果提示设置正忙，请等待上一次写入完成后重新提交更改。

概览、设备页和 Telegram 会标明仅限 IPv4 的规则。“未确认”（⚠️）表示无法在 nftables 中确认当前连接对应的限制。请检查租约、连接状态及 `/usr/libexec/nightfall-block diagnose` 的输出。多个 IPv4 地址共用同一个 MAC 地址时，即使中继器有自己的租约，Nightfall 也会保护这个共享地址，避免整体封锁。永久租约或缺少 Wi-Fi 站点信息时，无法确认中继器后的单设备规则。仍可撤销已保存的规则。替换 MAC 地址的中继器后，IPv6 不受限制。

### 已连接的设备显示为“离线” ([#73](https://github.com/Nikolai752/nightfall-openwrt/issues/73))
- 更新到最新版本（v1.14.1 和 v1.15.1 中加入了相关修复），然后点击**立即检查**。
- Wi-Fi 客户端根据其与无线接入点的关联状态识别；其他客户端通过 ARP 请求检查。同时也会读取 DHCP 租约。
- 非标准网络结构（WAN 和 LAN 共用一个接口、独立网段，或当前路由器位于另一台路由器之后）并未在所有组合下验证。如果你使用此类结构并且状态显示错误，请在 Issue 中描述网络连接方式，并附上 **ip neigh** 命令输出。

### 手机显示为“Private MAC”，无法识别厂商
启用了**私有 Wi-Fi 地址**的手机会使用随机 MAC 地址，因此无法通过该地址识别设备厂商。若要让设备更容易识别，请在手机的 Wi-Fi 设置中关闭当前网络的私有地址，或者在设备详情卡片中为其设置名称。

---

## 流量与图表

### 为什么部分 Kinopoisk 或 Yandex 音乐流量显示为“Yandex · 流媒体”？

视频与音乐可能使用同一批服务器。已确认的 `kinopoisk.ru` 和 `music.yandex.ru` 域名单独统计，而 `strm.yandex.net` 和 `strm.yandex.ru` 归入共用分类。Nightfall 不会仅凭 IP 地址或设备类型猜测服务。历史数据保持不变；已有连接可能在重新连接前保留旧分类。[流量统计说明](docs/traffic-accounting.zh-CN.md)。

### 为什么新的客户端速率图表没有数据或存在断点？
“状态 → 设备”的总速率图显示最近三分钟 **LAN/VLAN 客户端的已计量互联网速率**（含 IPv4 和 IPv6），而非 WAN 端口速率。即使关闭 LuCI，Collector 仍在 RAM 中保存收发总速率。启动后需数次成功采样；采集停止、计量不可用或采样失败时显示横线或断点，重启后重新积累。软件或硬件流量卸载可能导致计量不完整。每台设备的实时图表仍在页面打开时积累；原有长周期流量历史及 USB 存储是独立的。[详细说明及排查](docs/traffic-accounting.zh-CN.md#三分钟客户端速率)。

### 为什么“当前 Wi-Fi”只显示部分客户端，信号图中也有空白？

如果某个无线接口没有响应，概览会显示提示，并保留其他接口上可读取的客户端。成功读取空列表与读取失败是不同情况。中继器后的客户端列表取决于 DHCP 和邻居表；此处显示的是路由器至中继器的信号。在“资源监控 → Wi-Fi”中，空白表示无采样，而非 0 dBm。点击采样点可查看时间；超过一小时的点为五分钟平均值。

### 为什么没有 Wi-Fi 信道建议，或者最近测速显示为横线？

每个无线模块都有独立的扫描结果。驱动失败、超时或数据不完整不代表信道空闲；其他模块的结果仍会显示。测速使用已保存的来源与计划，最后一次失败时不会显示之前的成功结果。暂停监控时仅继续查询正在运行的测速。如果问题重现，请反馈设备型号、OpenWrt 版本和复现步骤，并隐藏地址及设备名称。

### 如何给应用添加第二个网站或删除单个地址？

前往概览 → 按应用统计流量 → 我的规则。点击添加地址，选择域名、TCP 或 UDP 后保存。点击 × 移除单个地址并保存。若只剩最后一个地址，请停用或删除整个规则。在未识别列表选择已有规则可追加目标。

### 为什么 IP 规则没有改变昨天的统计？

历史记录中没有完整的端口信息。IP 规则适用于新连接。可以选择按完全匹配的域名重新归类历史记录。停用规则后该归类会撤销，原本就以应用名称记录的流量会保留。

### 月度流量和“每日摘要”显示的数值不同
该问题已在 v1.15.1 修复。启用数据包硬件加速（Flow Offloading）后，WAN 接口只能看到少量流量。因此，如果 WAN 统计明显偏低，每日总流量会改用设备统计数据计算。日历会标记这些日期。

### 为什么看不到风扇读数？

自动模式下请检查 `/sys/class/hwmon/hwmon*/` 中的 `pwmN`。显示转速需要驱动提供 `fanN_input`。手动模式下请核对路径。没有风扇传感器时其他图表仍可正常工作。

### Telegram 的 VPN 检查成功代表什么？

`getMe` 请求检查路由器是否能通过选定出口访问 Telegram API。要验证消息是否送达指定聊天，请另外发送一条测试通知。参阅[路由检查](docs/TELEGRAM-VPN-COMPATIBILITY.zh-CN.md)。

### 为什么 Steer 显示映射已加载，识别占比却为 0%？

IP 匹配流量包括采样时目标 IP 在 Steer 有效映射中的流量，也包括共享 IP 和 Observer 已识别的应用。额外识别流量只统计依靠 Steer 确定应用的字节。即使有 11 个匹配地址，额外识别量也可能为零。仅查询 DNS 不会增加应用流量。

选择设备和时段，建立新连接并等待两个采集周期。在**资源监控 → 概览 → Nightfall 资源**中查看状态。[检查 DNS 映射和导入限制](docs/steer-dns-map.zh-CN.md)。

### 应用流量统计偏低，或者无法识别某项服务
即使流量经过 VPN，也有可能识别应用。请启用应用统计并关闭精简模式。加密 DNS 或手机上的 VPN 可能隐藏服务名称。多个应用也可能共享同一个 CDN 地址。流量分载可能导致统计偏低。

### 更新后为何看不到中继器后设备的临时 IPv6 地址？
Observer 每次启动都会重新收集 DAD/MLD 配对。请将一台设备重新连接到 Wi-Fi，等待两个 Collector 周期，再将手机上的新地址与设备映射表进行比较。若缺少必要报文或设备信息冲突，可能无法自动关联。[分步检查](docs/traffic-accounting.zh-CN.md)。

### 为什么目标 IP 明细之和小于总流量？
明细只保留收发总量最高的 5000 条记录，小流量条目可能被省略。对于暂时未出现在部分连接快照中的连接，Collector 最多保留 2048 条计数基准，保留时间为 120 秒。已经多计的历史数据不会自动重算。

### 没有设备流量统计
检查 conntrack 流量统计是否已启用：

~~~sh
sysctl net.netfilter.nf_conntrack_acct
~~~

返回值必须为 **1**。

### 图表出现“环形”线条和节点 ([#78](https://github.com/Nikolai752/nightfall-openwrt/issues/78))
该问题已在 v1.15.0 修复。请更新 Nightfall。

### 路由器重启后历史记录消失
默认情况下，当前历史数据保存在 RAM（**/tmp**）中，路由器重启后会清空。要保留历史记录，请在监视器设置中将 **PERSIST_DIR** 指向已挂载的 USB/SD 存储路径。如果存储设备断开，采集器会继续在 RAM 中运行，并在设备重新挂载后恢复保存；它不应将数据写入底层 **/overlay**。详细信息请参阅 [README](README.zh-CN.md) 和[备份与恢复指南（俄文）](docs/backup-restore.zh-CN.md)。

---

## 性能

### 路由器性能较弱，可以关闭一些功能吗？ ([#72](https://github.com/Nikolai752/nightfall-openwrt/issues/72))
在监视器设置中启用 **LITE=1**。采集器将改为每 60 秒轮询一次路由器，并关闭应用流量统计和 Wi-Fi 历史记录，从而降低 CPU 和 RAM 占用。设置 **LITE=0** 可恢复完整模式。此外还可以：

- 在**个性化**中关闭动画和动态背景。
- 在**概览**页面隐藏不需要的磁贴和卡片（在**个性化**的**概览**选项卡中设置）。
- 如果不需要监视器，可以停止历史记录采集器：

~~~sh
/etc/init.d/nightfall-collector stop
/etc/init.d/nightfall-collector disable
~~~

重新启用：**/etc/init.d/nightfall-collector enable && /etc/init.d/nightfall-collector start**。

---

## 为什么互联网正常但网关无法 ping 通？

部分网关不响应 ICMP。从 v1.30.28 起，诊断根据实际 WAN 路由进行检查，无响应时检查邻居状态。如果互联网可达，网关无响应显示为警告而非错误。`REACHABLE` 表示链路层可达，并不保证所有客户端路由均正常。

---

## 如何报告问题

创建一个 [Issue](https://github.com/Nikolai752/nightfall-openwrt/issues/new)，并提供以下信息：

1. **主题版本：** 在**个性化**菜单的**关于主题**区域查看，或提供路由器上的 **/www/luci-static/nightfall/version.json** 文件内容。
2. **路由器型号和 OpenWrt 版本：** 提供 **cat /etc/openwrt_release | head -3** 命令输出。
3. **问题截图：** 最好能同时看到浏览器地址栏和窗口尺寸。
4. **浏览器**及设备类型（电脑、iPhone、Android）。
5. **已经尝试过的操作：** 更新、重新登录 LuCI、清理浏览器缓存等。

如果是机器人问题，请附上 [Telegram](#telegram) 部分要求的命令输出。如果是网络或设备问题，请描述你的网络连接结构。**请勿在 Issue 中公开机器人 Token 或密码。**
