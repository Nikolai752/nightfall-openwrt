# Nightfall TAR.GZ-to-APK migration plan

## 1. Current status

The signed \`nightfall-root.tar.gz\` archive remains Nightfall's primary supported installation and update method.

The existing \`nightfall-update\`:
- verifies SHA256 and the usign signature;
- backs up files that will be replaced;
- installs files from the archive;
- checks the installed version;
- rolls back on failure;
- restarts Nightfall services.

APK packages were built with the SDK in PR #199 and tested on a Cudy WR3000U v1 running OpenWrt 25.12.6. A public signed APK feed and automated TAR.GZ-to-APK migration have not yet been implemented.

## 2. Why apk add must not simply run over a legacy install

The TAR.GZ installer writes files directly to the filesystem. It does not register them as installed APK packages. Therefore, the APK database does not consider those existing files to be owned by the Nightfall packages.

Installing APKs over the same paths may cause file conflicts, unexpected symlink replacement or incorrect removal during rollback. This cannot be considered safe until it has been reproduced and tested against the actual OpenWrt APK v3 implementation.

A successful APK build is not proof that migration is safe.

## 3. Phased plan

### Stage A — automated build

- Build the theme, monitor and both zh_Hans localization packages with the official SDK.
- Verify versions, dependencies, metadata, files and symlinks.
- Retain APKs as GitHub Actions artifacts.
- Do not publish a feed or change the updater.

### Stage B — signed repository

- Create a separate key pair for the APK index.
- Keep the private key only in GitHub Secrets.
- Generate \`packages.adb\` with the SDK host apk tool.
- Verify the index with its public key on a clean test system.
- Host packages and indexes at URLs that unambiguously identify the supported OpenWrt branch and architecture.
- Do not assume the TAR.GZ usign key is compatible with an APK index; verify the format and trust mechanism separately.

### Stage C — migration rehearsal

Prepare an OpenWrt 25.12 test system with the same Nightfall version installed using the legacy TAR.GZ method.

Test:

1. A complete list of Nightfall paths, file types, permissions and symlinks before migration.
2. A backup of files and configuration.
3. APK installation over the existing state in an isolated test environment.
4. Expected file ownership using \`apk info -W\`.
5. An update to the next test version.
6. Package removal and the exact list of files removed.
7. Rollback to previous files and restored services.
8. Router reboot and a second verification afterwards.

Check configuration under \`/etc\`, executable scripts, the init script, LuCI templates, zh_Hans, Nightfall Light/Dark variants and links to user settings.

### Stage D — one shared updater

Only after Stage C passes, update the existing \`nightfall-update\`. Do not create a second updater.

The updater must detect the installation method:

- **Legacy TAR.GZ** — keep the current verified path.
- **APK** — verify the signed feed and update only the selected Nightfall packages and required localization packages.

LuCI and Telegram Bot keep one **Update Nightfall** button. Users do not choose a format manually.

### Stage E — gradual enablement

- First, build and install a test package on the Cudy WR3000U v1.
- Then publish a limited test APK feed.
- Publish stable packages only after physical-device validation.
- Keep TAR.GZ as a fallback and legacy path during the transition.

## 4. Mandatory safety constraints

- Do not run a mass \`apk upgrade\`; update only selected Nightfall packages.
- Do not delete legacy files before confirming that APK owns the expected paths.
- Do not use \`--force-overwrite\` to bypass an unknown conflict.
- Do not change OpenWrt network settings, firewall, VPN interfaces or policy routing.
- Do not rewrite the tested Telegram route through \`steer:zm_vpn2\`.
- Preserve \`TG_TOKEN\`, \`TG_CHAT\`, \`TG_PROXY\`, \`TG_ROUTE_MODE\` and \`TG_ROUTE_OUTPUT\`.
- Preserve user configuration, history, USB persistence and backups.
- Do not release migration unless automated rollback has passed its own test.

## 5. Migration release gates

Migration is ready only when:
- APK build CI passes;
- the index and packages are signed and the router verifies the signature;
- clean installation works;
- TAR.GZ migration preserves settings and files;
- APK update correctly updates both main components;
- rollback restores the old state;
- the Cudy WR3000U v1 passes physical testing;
- Telegram Bot, Collector, monitor, backup/restore and the \`steer:zm_vpn2\` route work after migration.

Until all gates pass, TAR.GZ remains the primary update method.
