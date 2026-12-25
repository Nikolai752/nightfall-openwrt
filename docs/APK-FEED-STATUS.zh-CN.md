# Nightfall：独立 APK 更新渠道的基础工作（第一阶段）

[Русский](APK-FEED-STATUS.md) · [English](APK-FEED-STATUS.en.md)

这是为 [#337](https://github.com/Nikolai752/nightfall-openwrt/issues/337) 进行的基础工作，不是已经可用的公开 APK 软件源。Nightfall 现有的签名 TAR 安装与更新仍为主要方式。**请暂时不要添加新的软件源，也不要直接从 TAR 转换为 APK。** PR #341（APK 转为 TAR，并恢复原始软件包）是独立工作。

## 软件包版本与组成

构建时保留完整源代码 feed，包括根目录的 install-update.sh、nightfall-apk-version.mk、tools/nightfall-apk-version.py，以及主题中的 version.json。两个 LuCI 软件包和两个中文翻译包均从 version.json 获取统一版本，如 1.31.2 → 1.31.2-r1。公共 .mk 管理软件包修订号。alpha/beta/rc/test 转换为 apk 支持的 _alpha/_beta/_rc/_pre 后缀，例如 1.31.3-test.1259 → 1.31.3_pre1259-r1。alpha8 与 alpha.8 归一化为同一版本，不能发布版本和修订号相同但内容不同的软件包。不支持的版本格式会被拒绝。DNS Observer 保留独立版本（撰写时为 1.0.0-r2）。

旧 LuCI 软件包可能使用 26.359.18817~3f16261 或 0.261225.18817。原生 apk 将前者视为高于 1.31.2-r1，后者低于该版本。本地 APK 安装也可能在 world 中锁定精确的软件包标识哈希。因此不能直接假设所有旧 APK 可自动更新，也不能全局执行 apk upgrade。尤其是对于第三方构建，必须验证针对指定软件包的迁移，并保留原始 world、依赖与恢复路径。

## 测试与安全限制

- tools/test-sdk-apk.sh --plan / --check-source：查看计划和验证完整源代码 feed，不执行安装。CI 固定官方 25.12.6/25.12.7 mediatek/filogic AArch64 SDK，构建三个主要 APK 与两个独立 i18n 软件包。
- tools/test-apk-native.py：使用原生 apk v3 和临时密钥/索引，验证五个 SDK 软件包的元数据、模拟旧软件包的指定版本替换、用户文件、其他 world 条目、文件所有权、签名与架构。实际 SDK 软件包事务在隔离根目录中禁止运行安装脚本，不能证明实体设备上的服务行为。
- tools/test-apk-hooks.py：在复制的 x86 OpenWrt rootfs 中使用真正的 SDK pre/post-upgrade 脚本、原版 functions.sh 与 UCI defaults，模拟服务状态。不测试真正的 procd、无线、OverlayFS 或断电。
- tools/nightfall-apk-preflight.sh 是只读诊断，会拒绝 TAR 标记、无软件包所有权的主要文件、不完整或损坏的软件包安装，以及未完成的服务更新。通过并**不代表可以执行安装**：此阶段仅检查关键路径，未检查所有候选文件、ABI、依赖及完整恢复材料。

apk v3 的重要限制：pre-install/pre-upgrade 返回错误后，仍可能覆盖文件并注册损坏的软件包。独立原生负向测试重现了这一行为。TAR 标记的包内脚本只是诊断，不是可靠的写入屏障。发布前必须提供独立安全的 APK 安装入口，在执行 apk 事务之前阻止混合所有权，验证所有路径与兼容性，防止同时安装，并支持恢复。不要通过禁用签名验证、apk del 或 force-overwrite 绕过问题。

## Beta / Stable 发布前

Beta 前：在真实 AArch64 OpenWrt 上分别验证刷机后安装的 APK 与 squashfs 内置 APK，测试原始包恢复、故障及重启、服务、Telegram、Relay、历史以及资源限制。Stable 前：验证签名的软件源索引和制品、独立于 TAR 的信任密钥、版本与发布渠道提升、兼容性和回滚。本阶段不发布包，不导入或生成生产密钥，不修改 TAR 签名机制。

## 第二阶段：离线准备，不执行安装

tools/nightfall-apk-prepare.sh 是独立的**仅准备计划**工具。不会执行真实软件包更新、停止服务或写入配置、world 与已安装 APK 数据库。它在私有父目录中创建新的本地材料包（属主为调用者，权限 0700；路由器上使用持久存储，不是 /tmp）。需要两个带签名 packages.adb 的本地软件源、预先独立信任的 PEM 公钥、精确目标版本与新目录。这不是已经可用的安装程序。

- 签名索引中的 nightfall-apk-feed-info 条目绑定目标版本与构建信息。此条目只是元数据，不会安装。描述格式：NF-APK-V1 25.12.6 mediatek/filogic aarch64_cortex-a53 1.0.0-r2（最后是独立的 Observer 版本；25.12.7 使用独立索引）。检查 release/target/arch；真实 ABI 与运行情况仍需实体设备验证。
- 当前范围仅为 25.12.6/7 mediatek/filogic AArch64 上完整的既有 APK 安装，且每个选定软件包具有明确普通名称、精确版本或原始 identity pin 的 world 条目。只处理三个主要包与已经安装的翻译包。拒绝 TAR 标记、混合所有权、损坏或不完整安装、ROM/squashfs 内置包、tag/range/仅作为依赖的 world 条目、不兼容 ABI 及空间不足。
- 检查签名目标 APK 的每条内容路径：独立签名、限定 Nightfall 路径范围、现有文件的精确包所有权、无重叠所有权或异常符号链接。原生 apk add --simulate 只允许明确选定的软件包替换，不允许全局升级、增加依赖或删除软件包。
- 只读已安装数据库的原始版本与 identity。离线材料包包含两个签名索引与原始依赖闭包，并重新进行离线验证。使用干净的临时原生 solver 验证原始 identity，而不是只比较版本。
- apk v3 的重要区别：本地文件安装的 identity pin 可能与同一个 APK 在 packages.adb 中的摘要不同。两种方式：index-identity（可信原始索引足够，包括没有独立签名的 APK）；local-signed-identity（要求原始 APK 具有独立可信签名，并在空原生 solver 中满足精确本地 identity）。不能证明原始 identity 时拒绝准备。
- 材料包仅包含软件包/world/所有权元数据、原始及目标 APK、索引、公钥与校验值。不得公开。实际提交之前仍需在停止相关服务后保存 Nightfall/Telegram/Relay 私有配置、历史与服务状态，再验证数据库及清单，排除并发操作并持久化恢复日志。当前没有实际应用命令或断电恢复保证。

使用隔离原生 APK 数据库的测试覆盖普通旧包、日期版本、同版本第三方包、本地 identity pin、精确版本和普通的软件源 world 条目（包括仅通过签名索引认证的原始 APK）。测试将原始软件源移出原位置，原生 apk 从离线包恢复精确原始 identity 与 world；模拟的设置、Telegram、Relay、防火墙与历史保持不变。这些软件包内容事务特意禁用生产脚本，独立测试在原版 OpenWrt fixture 中通过模拟 procd 验证真实 SDK wrappers。这只证明 fixture 中的原生机制，不证明实体路由器恢复已经可用。

后续发布门槛：真实 AArch64 软件包与 procd、overlay/断电恢复、持久且具锁的实际提交/回滚。将来 x86/MIPS/ARMv7 APK 需要独立验证原生 Observer 的启动路径；不得在其他架构执行 AArch64 TAR Observer。TAR 仍为独立的主要渠道。
