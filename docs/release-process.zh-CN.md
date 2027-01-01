# Nightfall 发布流程

**不发布：** `PO2LMO=$(sh tools/prepare-po2lmo.sh) sh tools/release-dry-run.sh HEAD` 在临时目录构建提交的代码并验证文件、SHA‑256 和当前的三语变更日志。不安装、不使用发布密钥、不创建标签，也不上传。 `sh tools/test-sdk-apk.sh --plan` 仅显示固定的 SDK 信息，不下载。[v1.31.0 说明](audit-v1.31.0.md#简体中文)。

**离线验证 SDK 源码：** `sh tools/test-sdk-apk.sh --check-source` 会逐字节比较内置更新程序。在自定义 feed 中，请将根目录的 `install-update.sh` 与三个软件包目录放在同一级；构建不会联网下载更新程序。

本文档根据 `.github/workflows/release.yml`、`.github/workflows/check.yml`、`.github/workflows/test-build.yml`、`build-release.sh` 和 `tools/check-release.sh` 的实际实现编写。

## 1. 准备变更
1. 在独立功能分支或发布分支开发，不要将未完成的改动直接推送到 `main`。
2. 创建目标为 `main` 的 PR。PR 会运行 `check.yml` 中的完整检查，并通过 `test-build.yml` 构建测试归档。
3. 测试 ZIP 中的归档使用一次性密钥签名，请用同一 ZIP 内的安装程序验证。日常安装请使用稳定版。
4. 检查测试归档并在路由器上测试。CI 失败或网络改动尚未验证时不要合并。

**验证 v1.34.0 候选版。** “Test build archive” 在隔离的原版 OpenWrt 25.12.6 和 25.12.7 根文件系统中，将官方 v1.33.7 升级到已签名的测试构建。它使用固定的 SHA‑256 值和发布公钥验证原版文件，确认配置、历史数据和配对信息保留，并检查损坏的归档或降级尝试不会更改目标。这不是路由器实机测试，也不会发布版本：只有稳定版发布工作流会更新 `latest.json` 及其签名。
[路由器手动检查](check-v1.34.0.md#简体中文)

## 2. 版本和文档
准备发布前：
- 更新 `luci-theme-nightfall/htdocs/luci-static/nightfall/version.json`。CSS 或 JS 变更时，更新 `luci-theme-nightfall/ucode/template/themes/nightfall/header.ut` 中统一的缓存版本参数 `?v=…`，确保所有引用的资源使用相同参数。
- 在根目录 `CHANGELOG.md` 顶部添加 `## vX.Y.Z · 简短说明`，并至少添加一条 `- ...` 变更。
- 三个语言部分使用同一版本号。先写俄语部分，然后写 `### English` 和 `### 中文`。每种语言均须包含 `## vX.Y.Z · …` 标题和变更列表。
- 功能、安装或要求变化时，同步更新俄语、英语和中文 README/FAQ。
- `build-release.sh` 会将根目录 CHANGELOG 复制到 `luci-theme-nightfall/htdocs/luci-static/nightfall/CHANGELOG.md`；两份文件应保持一致。

`tools/check-release.sh` 会检查标签格式、CHANGELOG 首个带版本号的标题和变更条目。准备发布前可在顶部 `## Unreleased` 部分收集变更，包含俄语、`### English` 和 `### 中文` 三个部分。分支 CI 和试运行允许该部分，实际发布标签则禁止。打标签前必须将其转为新的三语版本部分并更新 version.json。不要修改已经发布的变更日志。

变更名称查询时，须通过 OpenWrt 25.12.6 **和** 25.12.7 的 `relay-names-native` 检查。核对配对、回退说明和 `keep.d`，不要在发布包、源码、日志或截图中放入真实用户配置、密码、私钥或客户端标识。使用虚构配置从上一版本的官方更新器测试升级，并与实机验证区分。

## 3. 合并和标签
1. 确认 PR CI 通过并检查测试构建。
2. 将 PR 合并到 `main`。发布工作流会确认标签提交已包含在 `origin/main`；未合并分支上的标签会失败。
3. 稳定版使用 `vMAJOR.MINOR.PATCH`；预发布版使用后缀，例如 `v1.30.7-rc.1`。
4. 推送 `v*` 标签会触发 Release 工作流。不要绕过工作流手动创建正式 Release。

## 4. 自动发布
Release 工作流会：
1. 运行 `check.yml` 中完整的 reusable CI。
2. 使用 `tools/check-release.sh` 验证 CHANGELOG。
3. 确认标签提交已在 `main` 中。
4. 提取同一版本的三种语言说明，构建静态链接的 AArch64 DNS Observer 并检查架构。
5. 运行 `build-release.sh`，生成 TAR.GZ、SHA-256，并将归档版本设为标签版本。
6. 验证 `version.json`、已编译的 LuCI 中文语言目录，以及归档版本与标签一致。
7. 使用 GitHub Actions secret `NIGHTFALL_SIGN_KEY` 通过 OpenWrt `usign` 为归档、`install-update.sh` 和 `latest.json` 签名，再用 `luci-theme-nightfall/root/etc/nightfall-release.pub` 中的公钥验证。
8. 发布五个文件 — `nightfall-root.tar.gz`, `nightfall-root.tar.gz.sha256`, `nightfall-root.tar.gz.sig`, `install-update.sh`, `install-update.sh.sig`.

缺少签名 secret 或签名验证失败时会停止发布。**不要提交或分享私钥；路由器只安装公钥。**

## 5. 稳定版和预发布版
- 不带连字符的标签（如 `v1.30.7`）会发布为稳定版，并更新 `main` 中的 `latest.json` + `latest.json.sig`。
- 带连字符的标签（如 `v1.30.7-rc.1`）会发布为 Pre-release，**不会**更新 `latest.json`。
- `version.json`、标签和 TAR.GZ 内的版本必须一致。

## 6. 发布后验证

请核对 TAR.GZ 的 `/usr/share/nightfall/licenses/` 下的 LICENSE、NOTICE 和 musl-COPYRIGHT 与标签中的 [LICENSE](../LICENSE)、[NOTICE](../NOTICE) 及 [musl-COPYRIGHT](../LICENSES/musl-COPYRIGHT) 一致。

检查五个附件、`sha256sum -c`、使用公钥执行 `usign -V`、安装程序报告的版本，以及只有稳定版更新了 `latest.json`。随后使用正式安装程序在路由器上验证更新。离线更新前先验证 SHA-256 和 SIG；不要直接将归档解压到 `/`。

## 7. 测试归档与正式 Release
| 产物 | 内容 | 签名 | 用途 |
| --- | --- | --- | --- |
| PR / Actions 测试构建 | TAR.GZ + SHA-256 + SIG + install-update.sh | 一次性测试密钥 | CI 和初步检查 |
| 正式 GitHub Release | TAR.GZ + SHA-256 + SIG + install-update.sh + SIG | 有 | 安装和自动更新 |

请核对测试 ZIP 的来源及 PR 提交。一次性公钥仅用于配套测试安装程序。安装后，更新仍需正式发布密钥签名。更改 `install.sh` 时请同步更新三种语言 README 中的 SHA-256。测试前请先备份。
