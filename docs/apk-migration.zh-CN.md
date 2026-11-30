# Nightfall 从 TAR.GZ 迁移到 APK 的计划

## 1. 当前状态

带签名的 `nightfall-root.tar.gz` 仍是 Nightfall 主要且受支持的安装和更新方式。

当前 `nightfall-update`：
- 检查 SHA256 和 usign 签名；
- 备份即将被替换的文件；
- 从归档安装文件；
- 检查已安装版本；
- 出错时执行回滚；
- 重启 Nightfall 服务。

APK 软件包曾在 PR #199 中使用 SDK 构建，并在运行 OpenWrt 25.12.6 的 Cudy WR3000U v1 上测试。但公开的签名 APK feed 和自动 TAR.GZ → APK 迁移尚未实现。

## 2. 为什么不能直接在旧安装上执行 apk add

TAR.GZ 安装程序直接将文件写入文件系统，不会把这些文件登记为已安装的 APK 软件包。因此 APK 数据库并不知道这些现有文件归属于 Nightfall 软件包。

若 APK 接管相同路径，可能产生文件冲突、符号链接意外替换，或在回滚时错误删除文件。在 OpenWrt 实际 APK v3 环境中复现并验证之前，不能认为这种操作是安全的。

APK 成功构建并不代表迁移安全。

## 3. 分阶段迁移计划

### 阶段 A — 自动构建

- 使用官方 SDK 构建主题、监视器和两个 zh_Hans 语言包。
- 检查版本、依赖、元数据、文件和符号链接。
- 将 APK 保留为 GitHub Actions artifact。
- 不发布 feed，也不修改更新器。

### 阶段 B — 签名仓库

- 为 APK 仓库索引创建独立密钥对。
- 仅将私钥保存在 GitHub Secrets 中。
- 使用 SDK 的 host apk 工具生成 `packages.adb`。
- 在干净测试系统上使用公钥验证索引。
- 仓库中的软件包和索引 URL 应明确对应受支持的 OpenWrt 分支和架构。
- 不要假定 TAR.GZ 的 usign 密钥与 APK 索引格式兼容；必须单独验证格式和信任机制。

### 阶段 C — 迁移演练

准备一台 OpenWrt 25.12 测试系统，并先用旧 TAR.GZ 方法安装相同版本的 Nightfall。

检查：

1. 迁移前完整记录 Nightfall 的路径、文件类型、权限和符号链接。
2. 备份文件和配置。
3. 在隔离测试环境中尝试在现有状态上安装 APK。
4. 使用 `apk info -W` 检查文件是否归预期软件包管理。
5. 更新到下一个测试版本。
6. 删除软件包，并记录实际删除的文件清单。
7. 回滚到旧文件并恢复服务状态。
8. 重启路由器并再次检查。

另外检查 `/etc` 配置路径、可执行脚本、init 脚本、LuCI 模板、zh_Hans、Nightfall Light/Dark 变体以及用户设置链接。

### 阶段 D — 一个统一更新器

只有阶段 C 通过后，才修改现有的 `nightfall-update`。不要创建第二套更新器。

更新器需要识别安装方式：

- **Legacy TAR.GZ** — 保留当前经过验证的流程。
- **APK** — 验证签名 feed，并且只更新选定的 Nightfall 软件包及所需语言包。

LuCI 和 Telegram 机器人仍只保留一个“更新 Nightfall”按钮，用户无需手动选择格式。

### 阶段 E — 逐步启用

- 首先在 Cudy WR3000U v1 上构建并安装测试包。
- 然后发布范围有限的测试 APK feed。
- 只有经过实体设备验证后，才发布稳定包。
- 迁移过渡期内保留 TAR.GZ 作为回退和旧安装方式。

## 4. 强制安全限制

- 不要运行全系统的 `apk upgrade`；只更新指定的 Nightfall 软件包。
- 在确认 APK 已接管预期路径之前，不要删除旧文件。
- 不要使用 `--force-overwrite` 绕过未知文件冲突。
- 不要修改 OpenWrt 网络设置、防火墙规则、VPN 接口或策略路由。
- 不要重写已经测试过的 Telegram `steer:zm_vpn2` 路由。
- 保留 `TG_TOKEN`、`TG_CHAT`、`TG_PROXY`、`TG_ROUTE_MODE` 和 `TG_ROUTE_OUTPUT`。
- 保留用户配置、历史记录、USB 持久化和备份。
- 自动回滚没有通过独立测试时，不得发布迁移功能。

## 5. 迁移发布条件

只有满足以下所有条件，才可发布迁移：
- APK 构建 CI 通过；
- 索引和软件包已签名，路由器能够验证签名；
- 全新安装成功；
- TAR.GZ 迁移保留全部设置和文件；
- APK 更新能正确更新两个主要组件；
- 回滚能恢复旧状态；
- Cudy WR3000U v1 完成实体设备测试；
- 迁移后 Telegram Bot、Collector、监视器、备份/恢复和 `steer:zm_vpn2` 路由均正常工作。

在所有条件完成之前，TAR.GZ 仍是主要更新方式。
