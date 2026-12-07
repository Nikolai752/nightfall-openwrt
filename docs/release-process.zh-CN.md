# Nightfall 发布流程

本文档根据 `.github/workflows/release.yml`、`.github/workflows/check.yml`、`.github/workflows/test-build.yml`、`build-release.sh` 和 `tools/check-release.sh` 的实际实现编写。

## 1. 准备变更
1. 在独立功能分支或发布分支开发，不要将未完成的改动直接推送到 `main`。
2. 创建目标为 `main` 的 PR。PR 会运行 `check.yml` 中的完整检查，并通过 `test-build.yml` 构建测试归档。
3. 测试产物包含 TAR.GZ 和 SHA-256 校验文件，但**没有数字签名**。它用于 CI 和归档检查，不可安装到启用了签名验证的路由器。
4. 检查测试归档并在路由器上测试。CI 失败或网络改动尚未验证时不要合并。

## 2. 版本和文档
合并前：
- 更新 `luci-theme-nightfall/htdocs/luci-static/nightfall/version.json`。
- 在根目录 `CHANGELOG.md` 顶部添加 `## vX.Y.Z · 简短说明`，并至少添加一条 `- ...` 变更。
- 按现有格式添加英文 CHANGELOG。
- 功能、安装或要求变化时，同步更新俄语、英语和中文 README/FAQ。
- 根目录 `CHANGELOG.md` 与 `luci-theme-nightfall/htdocs/luci-static/nightfall/CHANGELOG.md` 必须逐字节保持一致。后者会由 LuCI/APK 打包；CI 会验证两份文件。 `build-release.sh` 也会将根目录 CHANGELOG 复制到 TAR.GZ。

`tools/check-release.sh` 会检查标签格式、CHANGELOG 第一行版本和变更条目。

## 3. 合并和标签
1. 确认 PR CI 通过并检查测试构建。
2. 将 PR 合并到 `main`。发布工作流会确认标签提交已包含在 `origin/main`；未合并分支上的标签会失败。
3. 稳定版使用 `vMAJOR.MINOR.PATCH`；预发布版使用后缀，例如 `v1.30.7-rc.1`。
4. 通过 Releases → Draft a new release → Publish release 发布带有 `v*` 标签的 GitHub Release。即使标签已经存在，发布事件也会启动 Release 工作流。直接推送标签同样受支持。同一标签的重复事件会合并；GitHub Actions 自身对 Release 的修改不会递归触发构建。\n5. 如果 `version.json` 中的版本已有已发布 Release，但缺少归档、SHA-256、签名、发布说明或 `latest.json` 尚未更新，则下一次推送到 `main` 会自动恢复发布。草稿、预发布版和已完整发布的版本会被跳过。

## 4. 自动发布
Release 工作流会：
1. 发布 Release 或推送标签时运行 `check.yml` 中的完整 reusable CI；推送到 `main` 时先检查是否需要恢复尚未完整发布的现有 Release。
2. 使用 `tools/check-release.sh` 验证 CHANGELOG。
3. 确认标签提交已在 `main` 中。
4. 从 CHANGELOG 顶部生成发布说明。
5. 运行 `build-release.sh`，生成 TAR.GZ、SHA-256，并将归档版本设为标签版本。
6. 验证 `version.json`、已编译的 LuCI 中文语言目录，以及归档版本与标签一致。
7. 使用 GitHub Actions secret `NIGHTFALL_SIGN_KEY` 通过 OpenWrt `usign` 签名，再用 `luci-theme-nightfall/root/etc/nightfall-release.pub` 中的公钥验证。
8. 发布三个文件：`nightfall-root.tar.gz`、`nightfall-root.tar.gz.sha256` 和 `nightfall-root.tar.gz.sig`。

缺少签名 secret 或签名验证失败时会停止发布。**不要提交或分享私钥；路由器只安装公钥。**

## 5. 稳定版和预发布版
- 不带连字符的标签（如 `v1.30.7`）会发布为稳定版，并更新 `main` 中的 `latest.json`。
- 带连字符的标签（如 `v1.30.7-rc.1`）会发布为 Pre-release，**不会**更新 `latest.json`。
- `version.json`、标签和 TAR.GZ 内的版本必须一致。

## 6. 发布后验证
检查三个附件、`sha256sum -c`、使用公钥执行 `usign -V`、安装程序报告的版本，以及只有稳定版更新了 `latest.json`。随后使用正式安装程序在路由器上验证更新。离线更新前先验证 SHA-256 和 SIG；不要直接将归档解压到 `/`。

## 7. 测试归档与正式 Release
| 产物 | 内容 | 签名 | 用途 |
| --- | --- | --- | --- |
| PR / Actions 测试构建 | TAR.GZ + SHA-256 | 无 | CI 和初步检查 |
| 正式 GitHub Release | TAR.GZ + SHA-256 + SIG | 有 | 安装和自动更新 |

使用更新器安装测试构建时缺少 `nightfall-root.tar.gz.sig` 是预期行为：测试工作流不会为归档签名。已安装公钥的路由器必须使用正式 Release 产物。