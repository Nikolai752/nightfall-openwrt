# 固件构建者的安装与更新路径指南

[Русский](PACKAGED-INSTALLS.md) · [English](PACKAGED-INSTALLS.en.md) · [简体中文](PACKAGED-INSTALLS.zh-CN.md)

Nightfall 可以通过三种方式进入路由器。每种形式的更新路径不同，且混合使用会被明确阻止。本指南说明哪种形式适合固件构建，以及如何保持设备可更新。

## 三种安装形式

### 1、签名 tar 安装器（默认，可自更新）

一键安装命令和就地更新器（`/usr/libexec/nightfall-update`）以普通文件形式安装到路由器。每个压缩包在安装前都会验证发布签名。以此方式安装的设备可以自我更新：LuCI、SSH 和 Telegram 机器人共用同一条签名更新链。

**这是唯一能就地更新的形式。** 只要条件允许请选择它。

### 2、通过仓库附带的 Makefile 编译的 OpenWrt 软件包

仓库附带 `luci-theme-nightfall/Makefile`、`luci-app-nightfall-monitor/Makefile` 和 `nightfall-dns-observer/Makefile`，固件构建者可以把 Nightfall 编译为标准 apk/opkg 软件包打进固件。以此方式安装的文件**归包管理器所有**。

重要后果：Nightfall 没有官方的公开 apk 软件源。除非你自建软件源，包管理安装**无处获取更新**——重新编译并刷写固件是包管理路径前进的唯一方式。（自建签名 apk 软件源时，包管理更新在技术上可行——这里仅指官方软件源缺位。）而 tar 更新器又会拒绝触碰包管理文件（见下方守卫说明），所以这些设备被冻结在固件编译时的版本。

只有当你有意发布版本锁定的固件、并接受终端用户在两次固件发布之间无法更新 Nightfall 时，才使用这种形式。

### 3、以裸文件形式预装进固件（构建者推荐）

OpenWrt buildroot 会把 `files/` overlay 目录下的内容原样复制进固件，**不登记任何包所有权**。把 release 压缩包解压到该 overlay 即可两全：

- 刷机后开箱即用
- 文件布局与签名安装器的产物完全一致
- 如果未安装已知冲突软件包，tar 更新器不会检测到它们的注册记录，因此设备仍可通过正常签名渠道更新

编译前刷新内置版本的方法——下载最新的 `nightfall-root.tar.gz` release 资产并解压到 buildroot 的 `files/` 树中：

```sh
cd /path/to/buildroot || exit 1
TAG=v1.31.3   # 固定版本：构建中不要使用 latest——固件必须可复现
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

如果看到这条消息，说明设备是包管理安装，tar 更新器无能为力。现实的选择：

1. **保持包管理形式**，通过固件重编译/重刷，或使用构建者提供的兼容签名软件源（如有）进行更新。
2. **对未来的固件构建**，改用上面的 `files/` overlay 形式，问题就不会再出现。

已部署的包管理设备如何迁移到 tar 管理，此处有意不作说明：移除监控软件包可能吊销 Relay 名称配对，且 tar 回滚无法恢复包数据库。经过验证的、保留配置并可回滚的迁移路径将在测试完成后另行发布。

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
