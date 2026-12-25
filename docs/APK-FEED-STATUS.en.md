# Nightfall: separate APK channel groundwork (stages 1–3)

[Русский](APK-FEED-STATUS.md) · [简体中文](APK-FEED-STATUS.zh-CN.md)

This is work towards [#337](https://github.com/Nikolai752/nightfall-openwrt/issues/337), not a ready public APK repository. The normal signed TAR installation and updater remain the primary path. **Do not add a new feed or attempt a direct TAR-to-APK conversion yet.** PR #341 (APK-to-TAR with original-package recovery) is independent.

## Package versions and contents

Build from the complete source feed, including root install-update.sh, nightfall-apk-version.mk, tools/nightfall-apk-version.py and the theme's version.json. Both LuCI packages and both Chinese translations share a version derived from version.json: 1.31.2 → 1.31.2-r1. The packaging revision lives in the shared .mk. Existing alpha/beta/rc/test forms map to APK's valid _alpha/_beta/_rc/_pre suffixes; e.g. 1.31.3-test.1259 → 1.31.3_pre1259-r1. The alpha8 and alpha.8 spellings normalize identically; never publish different payloads at the same version/revision. Unsupported forms fail. DNS Observer retains its independent version (1.0.0-r2 at the time of writing).

Older LuCI packages may use 26.359.18817~3f16261 or 0.261225.18817. Native APK compares the former above 1.31.2-r1 and the latter below it. A local APK install may also pin an exact identity hash in world. Do not assume every legacy APK is eligible for automatic upgrading or run a system-wide apk upgrade. A tested targeted transition must preserve the original world, dependencies and recovery path, especially for third-party builds.

## Tests and safety limitation

- tools/test-sdk-apk.sh --plan / --check-source show the plan and validate the full source feed without installation. CI pins official 25.12.6/25.12.7 mediatek/filogic AArch64 SDKs and builds three primary APKs plus both separate i18n packages.
- tools/test-apk-native.py uses native apk v3, a temporary key/index, inspects all five SDK artifacts, exercises targeted transitions from synthetic legacy packages, checks private-file preservation, unrelated world entries, ownership, signatures and architecture. Actual SDK payload transactions run with scripts disabled in a disposable root; this does not prove service behavior on a device.
- tools/test-apk-hooks.py uses real SDK pre/post-upgrade wrappers, stock OpenWrt functions.sh and UCI defaults in a copied x86 rootfs, with simulated service states. It does not test real procd, wireless, OverlayFS or power interruption.
- tools/nightfall-apk-preflight.sh is a read-only diagnostic rejecting TAR markers, unowned core files, partial/broken installations or an interrupted service upgrade. A positive result is **not permission to install**: it checks key paths, not all candidate payload files, ABI, dependencies or a complete recovery kit.

Important apk v3 limitation: a failing pre-install/pre-upgrade may return an error after replacing files and registering a broken package. This is demonstrated by a native negative control. The existing TAR-marker package hook is diagnostic, not a hard write barrier. Before publishing, a safe separate APK entry point must reject mixed ownership before invoking apk, validate all paths/compatibility, prevent concurrent installation and make recovery possible. Do not work around the problem by disabling signature verification, using apk del, or force-overwrite.

## Before Beta / Stable

Before Beta, validate real AArch64 OpenWrt with separately tested post-flash APK and squashfs configurations, original package recovery, failures/reboot, service, Telegram, Relay and history preservation, and resource limits. Before Stable, verify signed indexes/artifacts with trust separate from the TAR key, release versioning and channel promotion, compatibility and rollback. This stage publishes no packages, imports or creates no production key, and changes no TAR signing mechanism.

## Stage 2: offline preparation, no installation

tools/nightfall-apk-prepare.sh is a separate **plan-only** tool. It never performs a live package upgrade, stops a service or writes device configuration, world or the installed APK database. It creates a new local kit in an existing private parent directory (owned by the caller, mode 0700; on a router use persistent storage, not /tmp). Provide two local repositories with signed packages.adb, independently trusted public PEM keys, the exact target APK version and a new kit path. This is not a supported installer.

- A signed index entry, nightfall-apk-feed-info, binds build metadata to the target version. This metadata-only package is never installed. Description format: NF-APK-V1 25.12.6 mediatek/filogic aarch64_cortex-a53 1.0.0-r2 (last field: independent Observer version; 25.12.7 has a separate index). Release/target/arch must match; actual ABI/runtime still needs target-device tests.
- Scope is a complete existing APK installation on 25.12.6/7 mediatek/filogic AArch64, with explicit plain, exact-version or original identity-pin world entries for selected packages. Target only three core packages and already-installed translations. Refuse TAR markers, conflicting ownership, broken/partial installations, ROM/squashfs-embedded packages, tagged/range/dependency-only world entries, incompatible ABI and insufficient space.
- Check every candidate payload path: individual signature, narrow product namespace, exact current owner of existing paths, no overlapping ownership or unexpected symlink. Native apk add --simulate permits only replacements of selected packages; no global upgrade, new dependencies or removal.
- Read original versions/identity without editing the installed database. Stage both signed indexes and required original dependency closure; verify them again offline. A clean disposable native solver proves exact original identities, not merely versions.
- apk v3 distinction: the native identity pin for a locally installed file may differ from the digest of that same APK in packages.adb. Two modes: index-identity (a trusted original index is sufficient, including individually unsigned packages); local-signed-identity (requires individually trusted original APKs whose exact local-file IDs satisfy the empty native solver). Refuse if original identity cannot be proved.
- The kit contains package/world/ownership metadata, original and candidate APKs, indexes, public keys and checksums only. Keep it private. A future quiesced commit must also preserve local Nightfall/Telegram/Relay settings, history and service state, revalidate the database/manifest, exclude concurrent package operations and persist a recovery journal. There is no live apply or power-loss recovery guarantee at this stage.

Native disposable-DB tests cover older, date-based and same-version custom APKs, local identity pins, exact-version and plain repository world entries (including original APKs authenticated by signed index only). The original repository source is moved away; native apk then restores the exact original identities and world while synthetic settings/Telegram/Relay/firewall/history remain unchanged. Production package scripts are disabled in these payload transactions; separate tests exercise actual SDK wrappers on a stock OpenWrt fixture with simulated procd. This proves native mechanism behavior in a fixture, not real-router recovery readiness.

Remaining gates: real target AArch64 packages/procd, overlay and interrupted/power-loss recovery plus a locked durable live commit/rollback. Future x86/MIPS/ARMv7 APK support needs an independently tested native Observer launch path; foreign-architecture TAR Observer execution remains disallowed. TAR remains the independent primary channel.

## Stage 3: atomic transaction in an isolated test root

tools/nightfall-apk-transaction.py is a **Linux host qualification tool, not a router installer**. It works only with a disposable, existing synthetic rootfs and a stage 2 preparation kit.

```sh
python3 tools/nightfall-apk-transaction.py apply --root ABSOLUTE_PRIVATE_FIXTURE --kit SIBLING_KIT --candidate-key EXT_PUBLIC_PEM --original-keys EXT_TRUSTED_DIR
python3 tools/nightfall-apk-transaction.py status --root ABSOLUTE_PRIVATE_FIXTURE --kit SIBLING_KIT
python3 tools/nightfall-apk-transaction.py rollback --root ABSOLUTE_PRIVATE_FIXTURE --kit SIBLING_KIT
```

- The root and kit must be siblings in a private, caller-owned POSIX directory with mode 0700, unmounted and exclusively controlled by the test operator. Use only a temporary Linux scratch area. The fixture root must contain a regular file named `.nightfall-offline-fixture` with the exact line `NIGHTFALL_DISPOSABLE_ROOT_V1` and a trailing newline. **Never create this marker on a live router**; its presence does not establish operational safety. The actual system root and mounted trees are refused.
- Apply requires independently trusted external public keys, not trust established by the kit itself. It rechecks the manifest, signed artifacts and indexes, ABI, ownership and the complete stage 2 plan. The input database is locked. APK writes only to a private shadow, with package scripts disabled; it checks exact signed payload bytes, identities, world and unchanged data outside allowed paths.
- The journal records `building → prepared → applied` or `restoring → rolled_back` with fsync. Publishing the verified shadow and restoring the original tree use atomic Linux RENAME_EXCHANGE; status identifies the visible tree even after process interruption between exchange and the journal update. Checkpoint rollback restores the exact original content, identities and world, but refuses if data changed after that checkpoint. It must not overwrite newer data. Recovery files stay private and are neither transferred nor published.

To reproduce builds of genuine SDK packages, run `NF_SDK_VERSION=25.12.6 sh tools/test-sdk-apk.sh` and `NF_SDK_VERSION=25.12.7 sh tools/test-sdk-apk.sh`. Set up the stock rootfs and NF_APK_HOOK_ROOTFS as in .github/workflows/check.yml; the SDK and dependencies may need network access. A test in /tmp (tmpfs) or atomic exchange on a Linux host filesystem does not simulate power loss on actual flash.

This qualifies a fixture mechanism, not a live updater. Separate native package-hook tests on stock OpenWrt with simulated service states do not prove real procd, wireless, OverlayFS or physical flash behavior under power loss. The next gate is a real AArch64 target: safe service quiescing and startup, separate persistent private-data backups, exclusion of concurrent writes, physical failure/reboot recovery and rollback, resource usage and squashfs installations. Until then there is no Beta/Stable release, public feed or live-router upgrade. TAR and the independent PR #341 remain unchanged.
