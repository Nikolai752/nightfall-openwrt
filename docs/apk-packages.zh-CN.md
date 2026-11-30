# Nightfall APK 软件包：OpenWrt 25.12+

> **状态：** 实验性构建和本地文件手动安装。目前尚无公开 APK 仓库、签名的 `packages.adb` 索引或自动 APK 更新器。普通安装和更新请使用带签名的 TAR.GZ。

## 构建的软件包

工作流 `.github/workflows/apk-build.yml` 使用 OpenWrt 25.12.6 官方 SDK，目标为 `mediatek/filogic`，与参考设备 Cudy WR3000U v1 的平台一致。

预期的软件包：

1. `luci-theme-nightfall` — Nightfall 主题。
2. `luci-app-nightfall-monitor` — 资源监视器及后台程序。
3. `luci-i18n-nightfall-zh-cn` — 主题简体中文翻译。
4. `luci-i18n-nightfall-monitor-zh-cn` — 监视器简体中文翻译。

语言包名称遵循 LuCI 对 `po/zh_Hans` 目录生成软件包的命名规则。构建流程还会检查软件包是否存在、APK v3 元数据能否读取，以及文件 SHA256 校验和。

Nightfall 软件包由 CSS、JavaScript、ucode、LuCI 模板和 shell 脚本组成。监视器 Makefile 明确设置 `LUCI_PKGARCH:=all`。使用单个 SDK 构建是对 OpenWrt 25.12.6 的参考检查，不能代替在实体设备上的安装测试。

## 获取测试 APK

1. 打开 [GitHub Actions → OpenWrt APK package build](https://github.com/Nikolai752/nightfall-openwrt/actions/workflows/apk-build.yml)。
2. 选择运行状态为 **Success** 的任务。只有成功运行才可以下载。
3. 在 **Artifacts** 区域下载 `nightfall-apk-openwrt-25.12.6-mediatek-filogic`。
4. 在电脑上解压 ZIP。里面应有四个 APK 文件、`SHA256SUMS` 和 `apk-metadata.txt`。

如果工作流失败或没有生成 artifact，则 APK 尚未准备好安装。不要使用以前失败运行留下的 artifact。

## 全新系统安装 APK

**要求：** 一台全新安装的 OpenWrt 25.12 或更新版本测试设备，使用 APK v3。请勿将这些 APK 安装到此前通过 TAR.GZ 的 `install-update.sh` 安装的 Nightfall 上。

首先在电脑上检查校验和：

~~~sh
sha256sum -c SHA256SUMS
~~~

在路由器上创建目录并复制文件：

~~~sh
ssh root@192.168.1.1 'mkdir -p /tmp/nightfall-apk'
scp ./*.apk SHA256SUMS root@192.168.1.1:/tmp/nightfall-apk/
~~~

连接路由器并安装：

~~~sh
ssh root@192.168.1.1
cd /tmp/nightfall-apk
sha256sum -c SHA256SUMS
apk --print-arch
apk update
apk add --allow-untrusted \
  ./luci-theme-nightfall-*.apk \
  ./luci-app-nightfall-monitor-*.apk \
  ./luci-i18n-nightfall-zh-cn-*.apk \
  ./luci-i18n-nightfall-monitor-zh-cn-*.apk
~~~

最后两个语言包是可选项。如果不需要简体中文，可以不指定它们。

安装后检查：

~~~sh
apk list -I | grep -E 'luci-(theme-nightfall|app-nightfall-monitor|i18n-nightfall)'
/etc/init.d/nightfall-collector status
~~~

然后退出 LuCI 并重新登录。在 **System → System → Language and Style** 中选择 **Nightfall**。需要简体中文时，选择 **简体中文 (Simplified Chinese)**。如果菜单没有刷新，请执行：

~~~sh
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
/etc/init.d/rpcd reload
~~~

然后重新登录 LuCI。

由于本地测试 APK 尚未发布到可信任的签名仓库，此处需要使用 `--allow-untrusted`。必须检查 `SHA256SUMS`，但它不能代替未来对已签名 APK 仓库索引的验证。

## 更新测试 APK 安装

1. 从新一次成功的工作流运行中下载 artifact。
2. 在电脑上解压到单独目录。
3. 检查 `SHA256SUMS`。
4. 按上文方法将 APK 复制到路由器。
5. 在路由器上检查校验和，只更新 Nightfall 软件包：

~~~sh
cd /tmp/nightfall-apk
sha256sum -c SHA256SUMS
apk add --allow-untrusted --upgrade \
  ./luci-theme-nightfall-*.apk \
  ./luci-app-nightfall-monitor-*.apk \
  ./luci-i18n-nightfall-zh-cn-*.apk \
  ./luci-i18n-nightfall-monitor-zh-cn-*.apk
~~~

不要为了更新 Nightfall 而运行全系统的 `apk upgrade`，因为它可能更新 OpenWrt 系统软件包。此测试命令只更新明确列出的 Nightfall 软件包。

## 卸载测试 APK 安装

卸载前，请先通过 LuCI、Telegram 或命令 `/usr/libexec/nightfall-backup create` 创建 Nightfall 备份。删除 Nightfall 前，将 LuCI 切换到系统中已安装的标准主题（通常是 Bootstrap）。

~~~sh
/etc/init.d/nightfall-collector stop 2>/dev/null || true
/etc/init.d/nightfall-collector disable 2>/dev/null || true
uci set luci.main.mediaurlbase='/luci-static/bootstrap'
uci commit luci
apk del \
  luci-i18n-nightfall-zh-cn \
  luci-i18n-nightfall-monitor-zh-cn \
  luci-app-nightfall-monitor \
  luci-theme-nightfall
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
/etc/init.d/rpcd reload
~~~

卸载后检查 `/etc/nightfall-*` 中的用户设置和长期历史目录。删除 APK 软件包并不等于彻底清除数据。确认备份可用之前，不要手动删除这些文件。

APK 安装不要使用 `uninstall.sh`：该脚本用于旧的 TAR.GZ 文件，不会从 APK 数据库中删除软件包记录。对于 TAR.GZ 安装，请使用 [README 中的正常卸载步骤](README.zh-CN.md#卸载)。

## 当前尚不支持

- 在旧 TAR.GZ 安装上直接安装 APK。
- 自动从 TAR.GZ 迁移到 APK。
- 通过 LuCI 或 Telegram 机器人按钮更新 APK。
- 公开 APK feed 和 `packages.adb`。
- 签名并在路由器上自动验证可信任的 APK 索引。

现有的 `install-update.sh`、LuCI 更新器和 Telegram 机器人更新器仍使用带签名的 `nightfall-root.tar.gz`。用户设置、历史记录、USB 存储、Telegram 及已测试的 `steer:zm_vpn2` 路由不会自动迁移到 APK。

## 后续阶段

1. 让四个软件包的 CI 构建稳定且可重复。
2. 检查实际元数据、版本、架构、依赖和软件包内容。
3. 在 Cudy WR3000U v1 上测试全新安装、定向更新和卸载。
4. 准备独立的签名密钥和签名 APK 索引。
5. 发布测试 feed。
6. 单独设计旧 TAR.GZ 安装迁移方案，包括文件归属检查、备份和回滚。

在上述阶段完成之前，TAR.GZ 仍是主要支持的安装和更新方式。

另请参阅[迁移计划](apk-migration.zh-CN.md)和 [OpenWrt 官方 APK 文档](https://openwrt.org/docs/guide-user/additional-software/apk)。
