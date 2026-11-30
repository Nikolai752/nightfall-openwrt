# Nightfall APK packages for OpenWrt 25.12+

> **Status:** experimental build and manual installation from local files. There is no public APK repository, signed `packages.adb` index or automatic APK updater yet. Use the signed TAR.GZ for normal installation and updates.

## What is built

The `.github/workflows/apk-build.yml` workflow uses the official OpenWrt 25.12.6 SDK for `mediatek/filogic`, the reference target used by the Cudy WR3000U v1.

Expected package set:

1. `luci-theme-nightfall` — the theme.
2. `luci-app-nightfall-monitor` — Resource Monitor and backend.
3. `luci-i18n-nightfall-zh-cn` — Simplified Chinese translation for the theme.
4. `luci-i18n-nightfall-monitor-zh-cn` — Simplified Chinese translation for the monitor.

The localization package names follow LuCI's package-generation rules for the `po/zh_Hans` catalog. The build also checks package presence, APK v3 metadata readability and file SHA256 sums.

Nightfall packages consist of CSS, JavaScript, ucode, LuCI templates and shell scripts. The monitor explicitly sets `LUCI_PKGARCH:=all`. Building with one SDK is a reference check for OpenWrt 25.12.6; it does not replace installation tests on a physical device.

## Where to get test APKs

1. Open [GitHub Actions → OpenWrt APK package build](https://github.com/Nikolai752/nightfall-openwrt/actions/workflows/apk-build.yml).
2. Select a run on the test branch. Download only a run whose status is **Success**.
3. Under **Artifacts**, download `nightfall-apk-openwrt-25.12.6-mediatek-filogic`.
4. Extract the ZIP on your computer. It should contain four APK files, `SHA256SUMS` and `apk-metadata.txt`.

If the run failed or no artifact is present, the APKs are not ready to install. Do not use artifacts from older failed runs.

## Clean APK installation

**Requirements:** a clean OpenWrt 25.12 or later test system with APK v3. Do not install these APKs over Nightfall previously deployed by the TAR.GZ `install-update.sh` installer.

First, verify checksums on your computer:

~~~sh
sha256sum -c SHA256SUMS
~~~

Create a directory on the router and copy the files:

~~~sh
ssh root@192.168.1.1 'mkdir -p /tmp/nightfall-apk'
scp ./*.apk SHA256SUMS root@192.168.1.1:/tmp/nightfall-apk/
~~~

Connect to the router and install the packages:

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

The last two files are optional language packages. Omit them if Simplified Chinese is not needed.

After installation:

~~~sh
apk list -I | grep -E 'luci-(theme-nightfall|app-nightfall-monitor|i18n-nightfall)'
/etc/init.d/nightfall-collector status
~~~

Then log out of LuCI and sign in again. Select **System → System → Language and Style → Nightfall**. For Simplified Chinese, select **简体中文 (Simplified Chinese)**. If the menu does not refresh, run:

~~~sh
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
/etc/init.d/rpcd reload
~~~

and sign in to LuCI again.

`--allow-untrusted` is required because local test APKs are not yet published in a trusted signed repository. Checking `SHA256SUMS` is mandatory, but it does not replace future verification of a signed APK repository index.

## Updating a test APK installation

1. Download the artifact from a new successful workflow run.
2. Extract it into a separate folder on your computer.
3. Verify `SHA256SUMS`.
4. Copy the APK files to the router as shown above.
5. On the router, verify the sums and update only the Nightfall packages:

~~~sh
cd /tmp/nightfall-apk
sha256sum -c SHA256SUMS
apk add --allow-untrusted --upgrade \
  ./luci-theme-nightfall-*.apk \
  ./luci-app-nightfall-monitor-*.apk \
  ./luci-i18n-nightfall-zh-cn-*.apk \
  ./luci-i18n-nightfall-monitor-zh-cn-*.apk
~~~

Do not run a general `apk upgrade` to update Nightfall; it may affect OpenWrt system packages. This test procedure updates only the explicitly listed Nightfall packages.

## Removing a test APK installation

Before removal, create a Nightfall backup through LuCI, Telegram, or `/usr/libexec/nightfall-backup create`. Switch LuCI to an installed standard theme — usually Bootstrap — before removing Nightfall.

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

After removal, check user data under `/etc/nightfall-*` and the persistent history directory. Removing APK packages is not a full data-wipe command. Do not delete those files manually until you have verified the backup.

Do not use `uninstall.sh` for an APK installation: that script is intended for legacy TAR.GZ files and does not remove entries from the APK database. For a TAR.GZ installation, use the normal uninstall procedure in the [README](../README.en.md#uninstalling).

## What is not supported yet

- Installing APKs over an existing TAR.GZ installation.
- Automatic TAR.GZ-to-APK migration.
- APK updates through the LuCI or Telegram Bot buttons.
- A public APK feed and `packages.adb`.
- Signing and on-router verification of a trusted APK index.

The existing `install-update.sh`, LuCI updater and Telegram Bot updater continue to use the signed `nightfall-root.tar.gz`. Settings, history, USB storage, Telegram and the tested `steer:zm_vpn2` route are not migrated to APK automatically.

## Next stages

1. Make the four-package build successful and repeatable.
2. Verify metadata, versions, architecture, dependencies and package contents.
3. Test clean installation, targeted update and removal on the Cudy WR3000U v1.
4. Prepare a separate signing key and signed APK index.
5. Publish a test feed.
6. Design legacy TAR.GZ migration separately, with file-ownership checks, backups and rollback.

Until these stages pass, TAR.GZ remains the primary supported installation and update method.

See the [migration plan](apk-migration.en.md) and [official OpenWrt APK documentation](https://openwrt.org/docs/guide-user/additional-software/apk).
