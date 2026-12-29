# 固件构建者的安装与更新路径指南

[Русский](PACKAGED-INSTALLS.md) · [English](PACKAGED-INSTALLS.en.md) · [简体中文](PACKAGED-INSTALLS.zh-CN.md)

Nightfall 可以通过三种方式进入路由器。每种形式的更新路径不同，且混合使用会被明确阻止。本指南说明哪种形式适合固件构建，以及如何保持设备可更新。

## 三种安装形式

### 1、签名 tar 安装器（默认，可自更新）

一键安装命令和就地更新器（`/usr/libexec/nightfall-update`）以普通文件形式安装到路由器。每个压缩包在安装前都会验证发布签名。以此方式安装的设备可以自我更新：LuCI、SSH 和 Telegram 机器人共用同一条签名更新链。

**这是唯一能就地更新的形式。** 只要条件允许请选择它。

### 2、通过仓库附带的 Makefile 编译的 OpenWrt 软件包

仓库附带 `luci-theme-nightfall/Makefile`、`luci-app-nightfall-monitor/Makefile` 和 `nightfall-dns-observer/Makefile`，固件构建者可以把 Nightfall 编译为标准 apk/opkg 软件包打进固件。以此方式安装的文件**归包管理器所有**。

Nightfall 没有官方公共 APK 软件源。包管理更新需要固件作者提供软件源或新固件。现有 APK 用户也可以通过 SSH 一次性切换到签名 TAR 更新。

建议固件作者保存每个版本的原始签名 APK 和受信任的公钥。

### 3、以裸文件形式预装进固件（构建者推荐）

OpenWrt buildroot 会把 `files/` overlay 目录下的内容原样复制进固件，**不登记任何包所有权**。把 release 压缩包解压到该 overlay 即可两全：

- 刷机后开箱即用
- 文件布局与签名安装器的产物完全一致
- 如果未安装已知冲突软件包，tar 更新器不会检测到它们的注册记录，因此设备仍可通过正常签名渠道更新

编译前刷新内置版本的方法——下载最新的 `nightfall-root.tar.gz` release 资产并解压到 buildroot 的 `files/` 树中：

```sh
cd /path/to/buildroot || exit 1
TAG=v1.33.1   # 已发布标签示例；替换为您选定的已发布标签（不要使用 latest）
WORKDIR=$(mktemp -d) || exit 1
trap 'rm -rf "$WORKDIR"' EXIT
curl -fsSL -o "$WORKDIR/nightfall-root.tar.gz" \
  https://github.com/Nikolai752/nightfall-openwrt/releases/download/$TAG/nightfall-root.tar.gz || exit 1
curl -fsSL -o "$WORKDIR/nightfall-root.tar.gz.sig" \
  https://github.com/Nikolai752/nightfall-openwrt/releases/download/$TAG/nightfall-root.tar.gz.sig || exit 1
cat > "$WORKDIR/nightfall-release.pub" <<'KEY'
untrusted comment: Nightfall release key
RWRjPPmozW9U+pdpKtqOwjdoNVx5jLQ1sLpJOKWfdA7g+blLlVC6dY1v
KEY
# 解压前验证签名；压缩包内版本与标签核对
usign -V -p "$WORKDIR/nightfall-release.pub" -x "$WORKDIR/nightfall-root.tar.gz.sig" -m "$WORKDIR/nightfall-root.tar.gz" || exit 1
ARCHVER=$(tar -xzOf "$WORKDIR/nightfall-root.tar.gz" ./www/luci-static/nightfall/version.json 2>/dev/null | sed -n 's/.*"version":[[:space:]]*"\([^"]*\)".*/\1/p')
[ "$ARCHVER" = "${TAG#v}" ] || { echo "version mismatch: archive $ARCHVER, tag $TAG" >&2; exit 1; }
mkdir -p files
tar -xzf "$WORKDIR/nightfall-root.tar.gz" -C files
```

（请按你的网络条件调整；任何能服务 release 资产的镜像前缀都可以——`.sig` 用同一前缀下载。公钥与 `install-update.sh` 内嵌的一致。每个下载步骤失败即终止脚本，因此不可能误用共享临时目录中残留的其他版本压缩包：工作目录每次新建，且压缩包内版本在解压前与标签核对。）

**不要**在同一固件中同时启用 Nightfall 的 apk 软件包——那会重新制造守卫机制旨在防止的混合所有权。

## 为什么 tar 更新器拒绝包管理安装

自 v1.31 起，安装器在修改服务或已安装文件之前检查 apk/opkg 中已知软件包 `luci-theme-nightfall` 和 `luci-app-nightfall-monitor` 的注册记录；如果归档中包含将替换的 `usr/sbin/nightfall-dns-observer` 二进制文件，还检查 `nightfall-dns-observer`。这是按软件包名称进行的检查，并非逐文件归属审计。改名的软件包、自定义构建或已经混合安装的情况可能无法检测到。覆盖包管理文件会导致软件包数据库失去同步，因此即使没有警告也不要混用安装方式。检测到冲突时，安装器拒绝继续并报告：

```
Пакет luci-theme-nightfall установлен пакетным менеджером, TAR-обновление отклонено. Обновляйте пересборкой прошивки или смените способ установки: docs/PACKAGED-INSTALLS.md
```

常规更新已在替换文件前停止。可选择以下方式。

1. **保持包管理形式**，通过固件重编译/重刷，或使用构建者提供的兼容签名软件源（如有）进行更新。
2. **对未来的固件构建**，改用上面的 `files/` overlay 形式，问题就不会再出现。
3. 按下方说明通过 SSH 从 APK 迁移到 TAR。

## 通过 SSH 从 APK 迁移到 TAR

迁移和回滚需要 `flock`。安装进程异常退出后可直接重试恢复，无需手动删除 `/tmp/nightfall-update.lock`。进程仍在运行时，第二次启动会被拒绝。旧版本的目录锁不会被自动清理。

请单独保存来自可信来源的最新版 `install-update.sh`，先在其他设备上备份配置和历史记录，并准备好固件恢复方式。此功能不支持 opkg。两种模式都会验证 TAR 签名、版本、空间和卸载计划，并保存 Relay 配对快照。

从同一个[已发布的稳定版](https://github.com/Nikolai752/nightfall-openwrt/releases)下载 `install-update.sh` 和 `install-update.sh.sig`，保存到路由器的单独目录，并记录所选标签，以便恢复时使用完全相同的安装程序。在该目录使用可信公钥验证签名。缺少公钥或验证失败时请停止。重启会清空 `/tmp`，必要时请在 `--resume` 前重新下载并验证同一版本的安装程序。

```sh
usign -V -p /etc/nightfall-release.pub -m install-update.sh -x install-update.sh.sig
```

**安装与恢复语言。** 从 v1.32.1 起，可用 `--lang zh-cn`、`--lang en` 或 `--lang ru` 指定提示、错误和日志的语言。安装程序优先读取 `luci.main.lang`，其次读取 SSH 会话的语言设置，无法识别时默认使用俄语。恢复时可再次指定语言，例如 `sh install-update.sh --resume --lang zh-cn`。回滚脚本沿用迁移时的语言。确认词始终为 `MIGRATE`。

- **可离线回滚**。运行 `sh install-update.sh --migrate --apk-dir /tmp/original-apks`。缺少的包将从已配置的软件源查找。原始 APK 的标识必须完全匹配，并具有可信的独立签名。仅有索引签名不足以回滚。
- **无法回滚到 APK**。在交互终端运行 `sh install-update.sh --migrate --no-rollback --lang zh-cn`。核对软件包后输入 `MIGRATE`。不接受管道确认。失败时可能需要重新刷机。

连接中断后，先确认原进程已退出，再查看私有目录 `/etc/nightfall-migrate` 中的 `state`、`mode` 和 `journal.log`。`PREPARING` 或 `PREPARED` 阶段可在排除故障后重试。`MUTATING` 阶段，rollback 模式运行 `sh /etc/nightfall-migrate/rollback.sh`，forward 模式运行 `sh install-update.sh --resume` 并重新验证本地 TAR 签名。切勿手动解除锁定或在后续更新后使用旧的回滚脚本。看到 `DONE` 后请检查 Relay、配置和历史记录。今后可直接使用 LuCI、SSH 或 Telegram 更新。

## 固件依赖与 AArch64 限制

`files/` overlay 形式和就地更新器需要固件中包含：

- `usign`——每个压缩包安装前的签名验证（没有它更新器拒绝工作）
- `base64`——busybox 小程序或 `coreutils-base64`（更新器可以自行安装该软件包，但离线环境下预置更稳妥）
- `wget` 或 `curl`——下载 release（busybox 自带 wget 即可）
- `luci-base`——主题和应用是 LuCI 组件

架构限制：release 压缩包内置的静态 DNS Observer **仅构建 AArch64 版本**（详见 [dns-observer](dns-observer.zh-CN.md)）。当前 Collector 仅在 `uname -m` 为 `aarch64` 或 `arm64`、启用完整应用统计（`APPS=1`、`LITE` 不为 `1`）、二进制文件可执行且能够确定 LAN 接口时自动启动 Observer。在其他架构上不会启动被动 Observer 采集；界面及其他监控不依赖此二进制文件，但缺少 Observer 时的应用识别能力有所限制。可以用目标工具链编译 `nightfall-dns-observer/` 软件包用于实验，但仅为非 AArch64 架构重新编译并不能启用自动启动，还需要另行修改集成并测试。请勿在不兼容设备上运行 AArch64 二进制文件；第 2 节所述软件包安装限制仍然适用。

## 速查表

| 安装形式 | 固件开箱即用 | 可就地更新 | 所有权 |
|---|---|---|---|
| 签名 tar 安装器 | 否（需安装一次） | 是，签名验证 | tar 更新器 |
| apk/opkg 软件包 | 是 | **无官方软件源** | 包管理器 |
| `files/` overlay 预装 | 是 | 是，签名验证 | tar 更新器 |
