# Nightfall APK packages for OpenWrt 25.12

This document describes the automated test build of Nightfall APK packages. It does not migrate the existing installer or updater from TAR.GZ to APK.

## Current status

- Nightfall has two main LuCI packages: the theme and the Resource Monitor.
- Nightfall's own payload is CSS, JavaScript, ucode, templates and shell scripts; the project has no CPU-specific compiled binaries.
- The monitor Makefile explicitly sets `LUCI_PKGARCH:=all`. The theme is also made of CPU-independent resources and LuCI templates.
- In [PR #199](https://github.com/Nikolai752/nightfall-openwrt/pull/199), the packages were built with the OpenWrt SDK. The user tested them on a Cudy WR3000U v1 running OpenWrt 25.12.6. That work also fixed executable script bits, theme variant symlinks and CSS/JS minification.
- APK is an additional installation path for OpenWrt 25.12+. The signed `nightfall-root.tar.gz` remains the primary installation and update method.

## What the workflow builds

`.github/workflows/apk-build.yml` uses the official OpenWrt 25.12.6 SDK for `mediatek/filogic`, the target platform used by the reference Cudy WR3000U v1.

It builds four packages:The SDK download is SHA256-verified. For the `packages` and `luci` feeds, the workflow uses the official `feeds.buildinfo` from the same OpenWrt 25.12.6 build and verifies its SHA256. This pins feed revisions and avoids mixing the SDK with incompatible moving feed heads.



1. `luci-theme-nightfall`
2. `luci-app-nightfall-monitor`
3. `luci-i18n-nightfall-zh-cn`
4. `luci-i18n-nightfall-monitor-zh-cn`

Because the main packages contain no CPU-specific executable binaries, separate compilation for every router CPU should not be necessary. This must be confirmed from the actual APK metadata in the build artifact. The first workflow uses one reference SDK and does not claim support for every router model or OpenWrt version.

## What the workflow does NOT do yet

- It does not publish a public APK feed or a `packages.adb` index.
- It does not create or publish APK repository signing keys.
- It does not add a third-party feed to a router.
- It does not modify `install-update.sh` or `nightfall-update`.
- It does not migrate an existing TAR.GZ installation into APK package ownership.
- It does not run `apk upgrade` or update OpenWrt.

The workflow uploads APKs as a test GitHub Actions artifact retained for 14 days.

## Run manually

1. Open GitHub Actions → **OpenWrt APK package build**.
2. Select **Run workflow**.
3. After a successful run, download `nightfall-apk-openwrt-25.12.6-mediatek-filogic`.
4. Verify `SHA256SUMS` and keep the APKs together with `apk-metadata.txt`.

The workflow verifies the downloaded SDK checksum, the presence of four packages, APK v3 metadata readability through the host tool, and output checksums.

## Manual installation — clean test system only

Requirements: OpenWrt 25.12 or later, the APK package manager and access to official dependency repositories.

**Do not install these APKs over a Nightfall installation previously deployed from the TAR.GZ archive.** Until a migration tool is implemented and tested, APK must not take ownership of files that the legacy installer wrote directly to the filesystem. Existing users should continue using the signed TAR.GZ Nightfall updater.

On a clean test system, after extracting the artifact:

~~~sh
apk --print-arch
apk update
sha256sum -c SHA256SUMS
apk add --allow-untrusted ./luci-theme-nightfall-*.apk ./luci-app-nightfall-monitor-*.apk ./luci-i18n-nightfall-zh-cn-*.apk ./luci-i18n-nightfall-monitor-zh-cn-*.apk
~~~

The `--allow-untrusted` option is for local test packages only, while no trusted signed APK index is published. It does not replace SHA256 verification and must not become the permanent instruction for a public repository.

After installation, check:

~~~sh
apk list -I | grep -i nightfall
/etc/init.d/nightfall-collector status
~~~

Then test LuCI, the theme, monitor, traffic statistics, Chinese localization, Telegram Bot, backups and services. An independent recovery path must be available before installing on the primary router.

## Versions and dependencies

Before publishing an APK release, verify:

- all four package versions match the Nightfall release;
- dependencies match OpenWrt 25.12;
- packages contain required files and executable permissions;
- `zh_Hans` is compiled into both localization packages;
- Nightfall Light/Dark variant links and user-settings links are preserved;
- install and upgrade are tested on a clean system and on the Cudy WR3000U v1.

## Next stages

1. Stabilize the CI build and retain APKs as artifacts.
2. Inspect actual metadata: architecture, versions, dependencies and file ownership.
3. Prepare a separate signing key and a signed `packages.adb` index.
4. Publish a test feed without changing the current TAR.GZ updater.
5. Validate clean APK installation before designing migration from existing TAR.GZ installations.

See the [migration plan](apk-migration.en.md).
