# Nightfall: separate APK channel groundwork (stage 1)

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
