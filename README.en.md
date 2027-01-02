# Nightfall for OpenWrt

[Русский](README.md) | **English** | [简体中文](README.zh-CN.md) | [FAQ](FAQ.en.md) | [Documentation](docs/README.md)

<p align="center">
  <img src="docs/media/nightfall-banner-light.svg" alt="Nightfall for OpenWrt — Your router. Reimagined." width="100%">
</p>

<p align="center"><strong>A modern LuCI theme and a monitoring hub for your home router</strong></p>

[**Download stable release**](https://github.com/Nikolai752/nightfall-openwrt/releases/latest) · [**Installation**](#installation) · [**Documentation**](docs/README.md) · [**Changelog**](CHANGELOG.md) · [**Report an issue**](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose)

<p align="center">
  <a href="https://github.com/Nikolai752/nightfall-openwrt/releases/latest"><img alt="Download Nightfall" src="https://img.shields.io/badge/Download%20Nightfall-2563eb?style=for-the-badge&logo=github&logoColor=white"></a>
  <a href="docs/SHOWCASE.en.md"><img alt="Screenshots" src="https://img.shields.io/badge/Screenshots-475569?style=for-the-badge&logo=openwrt&logoColor=white"></a>
  <a href="https://pay.cloudtips.ru/p/7e7fa6da"><img alt="Support the author — CloudTips" src="https://img.shields.io/badge/Support%20the%20author-b45309?style=for-the-badge"></a>
</p>

<p align="center">
  <a href="https://t.me/nightfall_openwrt"><img alt="Telegram · News" src="https://img.shields.io/badge/Telegram%20%C2%B7%20News-229ED9?style=for-the-badge&logo=telegram&logoColor=white"></a>
  <a href="https://t.me/nightfall_openwrt_community"><img alt="Community · Forum" src="https://img.shields.io/badge/Community%20%C2%B7%20Forum-6366f1?style=for-the-badge&logo=telegram&logoColor=white"></a>
  <br><sub>Official news, release announcements and topic-based discussions with Nightfall users.</sub>
</p>

<p align="center">Nightfall is free and open source. If you find it useful, you can support my work through CloudTips or leave a star on GitHub.<br><a href="#support-the-project">Support the project</a> · <a href="https://github.com/Nikolai752/nightfall-openwrt/stargazers">Star on GitHub</a></p>

[![Latest Release](https://img.shields.io/github/v/release/Nikolai752/nightfall-openwrt?style=flat-square&color=0078d4&label=release)](https://github.com/Nikolai752/nightfall-openwrt/releases)
[![Downloads](https://img.shields.io/github/downloads/Nikolai752/nightfall-openwrt/total?style=flat-square&label=downloads)](https://github.com/Nikolai752/nightfall-openwrt/releases)
[![Views](https://gitviews.com/repo/Nikolai752/nightfall-openwrt.svg?style=flat-square&label=views&label-color=%23555&color=%2310B981)](https://github.com/Nikolai752/nightfall-openwrt)
[![Stars](https://img.shields.io/github/stars/Nikolai752/nightfall-openwrt?style=flat-square&label=stars)](https://github.com/Nikolai752/nightfall-openwrt/stargazers)

[![OpenWrt 25.12](https://img.shields.io/badge/OpenWrt-25.12-00a3b5?style=flat-square&logo=openwrt)](https://openwrt.org)
[![Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-green?style=flat-square)](LICENSE)

A LuCI theme with Windows 11, Liquid Glass and macOS styles and two Android variants, plus a **Resource Monitor** page with history, charts, traffic accounting by device and by application, Telegram notifications and one-click updates. For **OpenWrt 25.12**. The installer checks for `base64` and installs `coreutils-base64` if the BusyBox applet is missing; `curl` is required for Telegram and latency-under-load diagnostics; the updater can also use `uclient-fetch` or `wget`.

> **Interface languages.** The theme, Overview and Resource Monitor support English, Russian and Simplified Chinese. Select a language under System → System → Language and Style. Installation preserves the language setting; on Auto, LuCI follows the browser language. Russian is available for Nightfall even without the system translation package. Install the corresponding LuCI language package for standard OpenWrt pages. Device names, free-form service messages, external logs and Telegram notification texts may remain in their original language.

**New in v1.34.0.** Choose Vice Coast, Android · Material or Android 17 Glass under Personalization → Theme. Customize phone tiles independently and compare WAN and ping in charts. Telegram → Notifications lets you mute just the bot connection recovery notice.

**Android 17.** Two independent presets: Android · Material with solid tonal surfaces, and Android 17 Glass with transparency and adjustable blur. All 30 existing presets are retained. [Compare real LuCI components](docs/SHOWCASE.en.md#android-17) · [What changed](CHANGELOG.md).

**New in v1.33.7.** Select a router log entry to inspect its details; routine DNS Observer messages are now informational. Icons inherit the selected Windows 11, Liquid Glass or macOS style. The Monitor separates Kinopoisk, Yandex Music and shared Yandex streaming without rewriting history. [Traffic accounting](docs/traffic-accounting.en.md) · [Changelog](CHANGELOG.md).

**Interface updates in v1.33.6.** Glass quick-action buttons and collapsed-sidebar menus follow the selected palette. Seasons, Snow Workshop and nested network/Wi-Fi tiles use accent tint without a second blur layer. Search and journal contrast, Wi-Fi card responsiveness and the What’s new dialog have been improved; chart switches reflect saved settings. Release notes intentionally use a solid backdrop for readability. [Before/after examples](docs/SHOWCASE.en.md#v1336) · [Changelog](CHANGELOG.md). Check [releases](https://github.com/Nikolai752/nightfall-openwrt/releases/latest) for stable-release availability.

**Interface updates in v1.33.5.** English localization alongside Russian and Simplified Chinese. **Project Telegram** next to Personalization opens [news and releases](https://t.me/nightfall_openwrt) or [community and support](https://t.me/nightfall_openwrt_community). The collapsed sidebar shows a paper-plane icon; use the top menu on phones. These links are independent of the router’s Telegram bot settings. **LuCI page search** uses the familiar field, a magnifier in the collapsed sidebar or the phone’s top menu; `Ctrl+K` / `Cmd+K` or `/` when not typing in a field. Menus and dialogs follow the selected style, including Glass-off mode. [Changelog](CHANGELOG.md).

**[Living Seasons](docs/SEASONS.en.md)** · Personalization → Appearance → Seasons. Four seasonal landscapes around the same lake, with wildlife and interactive effects. In winter, clear deep snowdrifts and build snowmen in the Snow Workshop: 85 characters, a constructor and eight fourth-snowball options including random selection.

**Interface updates in v1.33.3.** Unified styling across LuCI, Devices and Monitor, separate client detail cards, three minutes of aggregate LAN/VLAN client Internet traffic speed in router RAM (accumulated with LuCI closed as well; not WAN speed or per-device history), and expanded seasonal scenes. [View the showcase](docs/SHOWCASE.en.md). After updating, sign in again and press `Ctrl+F5`; on a phone, close and reopen the page or web app.

**Interface updates in v1.33.4.** Wide tables scroll inside their cards. Startup actions and journal filters wrap when space is limited. Telegram buttons have better contrast and Liquid Glass panels use consistent styling. [Examples](docs/SHOWCASE.en.md#v1334-preview) · [Changelog](CHANGELOG.md)


**Advanced personalization (v1.34.0).** 12 Current tile shapes, three presentations (trends, instruments, list), and an independent phone appearance. New shapes include circles, ovals, capsules and organic outlines; winter snow caps follow their outlines. Metric groups (network, resources, system), shares among displayed clients only for the day, a “Needs attention” filter and the time since the last reading, compact header indicators (phone separately), customization of Overview actions (four standard plus QR/board) and the separate vertical Monitor menu (eight standard actions), safe report preview without names, addresses or raw JSON. All optional; original display and dangerous-action confirmations are preserved. Cards do not turn a missing measurement into zero or a healthy status. A measured zero is preserved, and historical chart samples show their observation time. Damaged local preferences no longer prevent the clock or native sign-in form from loading.

Personalization can use separate day and night styles, derive the accent from the background’s built-in palette, and style tabs and surfaces independently. My shortcuts keeps up to five authorized LuCI pages within reach. All existing themes keep their usual appearance by default.

**Nightfall sign-in screen.** The sign-in page gear lets you change its style, layout, clocks, cards and effects in the current browser. In Personalization → Login → Shared sign-in settings, an administrator can separately choose appearance and privacy defaults for all browsers. The original screen and clock sizes remain the defaults. [Learn more](docs/FEATURES.en.md).

## Nightfall at a glance

| Feature | What Nightfall offers |
| --- | --- |
| **🎨 Design** | Light and dark modes, live backgrounds, LuCI personalization, [Vice Coast](docs/SHOWCASE.en.md#vice-coast--new-preset). |
| **📊 Resource Monitor** | CPU, RAM, temperature, history and network health. |
| **🌐 Application traffic** | Per-device statistics, VPN / Direct, DNS Observer. Classification has limitations. |
| **🤖 Telegram** | Alerts, reports, router status and device management. |
| **📱 Mobile experience** | Responsive pages, quick actions and settings. |
| **🛠 Diagnostics** | Network checks, event log and internet access controls. |

Target platform: OpenWrt 25.12 with LuCI. Lite mode and external history storage are available. The UI supports English, Russian and Simplified Chinese.

[Device compatibility and test reports](docs/compatibility/README.md) · [Showcase](docs/SHOWCASE.en.md) · [Media kit](docs/media/README.md) · [Contributing](CONTRIBUTING.md)

**Quick navigation:** [Features](#features) · [Installation](#installation) · [Updating](#updating) · [Configuration](#configuration) · [Compatibility](#requirements-and-compatibility) · [FAQ](FAQ.en.md)

## Screenshots

> The main screenshots below show v1.33.3 with synthetic data. [Interface changes in v1.33.6](docs/SHOWCASE.en.md#v1336) are illustrated separately.

[![Nightfall v1.33.3 · Overview](docs/media/showcase-v1.33.3/overview-desktop.jpg)](docs/SHOWCASE.en.md)

<p align="center">
  <a href="docs/SHOWCASE.en.md"><img src="docs/media/showcase-v1.33.3/devices-list-desktop.jpg" width="49%" alt="Devices and access"></a>
  <a href="docs/SHOWCASE.en.md"><img src="docs/media/showcase-v1.33.3/monitor-overview-desktop.jpg" width="49%" alt="Resource Monitor"></a>
</p>

<p align="center"><a href="docs/SHOWCASE.en.md"><img src="docs/media/showcase-v1.33.3/mobile-triptych.jpg" width="52%" alt="Mobile experience"></a></p>

**[Open the complete showcase: every tab, devices, Wi-Fi/WDS, traffic, Telegram, seasons and mobile](docs/SHOWCASE.en.md)**

## Features

- Windows 11, Liquid Glass, macOS and two Android variants; 33 presets, custom colours, living backgrounds and four interactive seasons.
- Status → Overview: Internet, WAN, CPU/RAM, temperature, Wi-Fi/WDS, events and top clients.
- Status → Devices: list/map, device details, traffic, speed history, groups and access rules.
- Status → Resource Monitor: 13 tabs for diagnostics, programs, services, history, traffic and Telegram.
- Application accounting, DNS Observer, VPN/Direct, persistent history and Lite mode; classification limits documented separately.
- Telegram: alerts, reports, bot, widgets, management and confirmations for sensitive actions. Under Telegram → Notifications, command-reception recovery notices can be muted independently of reboot alerts.
- Signed updates, backup and recovery, adaptive mobile interface.

**[Complete feature reference](docs/FEATURES.en.md)** · **[Nightfall showcase](docs/SHOWCASE.en.md)**

### Lite mode for weak routers

[Complete feature reference](docs/FEATURES.en.md#lite-mode-for-weak-routers)

### How much CPU and memory does Nightfall use?

[Complete feature reference](docs/FEATURES.en.md#how-much-cpu-and-memory-does-nightfall-use)

### Traffic by application

[Complete feature reference](docs/FEATURES.en.md#traffic-by-application)

### Additional monitoring features

[Complete feature reference](docs/FEATURES.en.md#additional-monitoring-features)

### Telegram notifications and bot

[Complete feature reference](docs/FEATURES.en.md#telegram-notifications-and-bot)

## Support the project

If Nightfall is useful to you, consider leaving a ⭐ on GitHub to help other OpenWrt users discover it.

If you find the theme useful, you can buy the author a cup of tea. It is voluntary and changes nothing.

[![Support via CloudTips](docs/donate.png)](https://pay.cloudtips.ru/p/7e7fa6da)

**[Support the author · CloudTips](https://pay.cloudtips.ru/p/7e7fa6da)** · [Star on GitHub](https://github.com/Nikolai752/nightfall-openwrt/stargazers)

Support is entirely optional: all Nightfall features remain free.

You can also help without donating: [report an issue](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose), [share hardware test results](docs/compatibility/README.md) or [contribute code and translations](CONTRIBUTING.md).

## Installation

SSH access to the router is required.

**Install or update with one command** (the router must be able to reach GitHub):
```sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
```
`usign` is required from the first installation. The installer uses its embedded key to verify the archive signature, checks the version and the SHA-256 of network downloads, and restores previous files if extraction fails.

**One command via mirrors, including China.** Copy this command from a trusted README. It pins the SHA-256 of `install.sh`, which verifies the signature of `install-update.sh` before running it. Requires a stable release from v1.30.34 onward.
```sh
( d=$(mktemp -d) || exit 1; f="$d/install.sh"; trap 'rm -f "$f"; rmdir "$d"' EXIT; for m in gh-proxy.com ghproxy.net; do wget -q -T 15 -O "$f" "https://$m/https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install.sh" && [ "$(sha256sum "$f" | cut -d' ' -f1)" = 8f3ca1bca6f26c36d49f6986e46f0ef6bb16976b781d81d9e3c291901f8f19c6 ] && { sh "$f"; exit $?; }; done; echo 'Nightfall bootstrap verification failed' >&2; exit 1 )
```

If `wget` cannot handle HTTPS:
```sh
curl -fsSL https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
```
Install certificates if needed: `apk add curl ca-bundle`.

Options go after `sh -s --`, for example `... | sh -s -- --activate`.

| Option | Description |
| --- | --- |
| `--activate` | make Nightfall the default theme immediately |
| `--check` | show installed and latest stable versions without installing |
| `--force` | reinstall the installed version |
| `--list` | list recently published versions |
| `--version vX.Y.Z` | install a specific published tag |
| `--file PATH` | install a local archive |
| `--allow-downgrade` | allow rollback with `--version` or `--file`. `--force` alone cannot downgrade |

**Offline update.** Copy all five assets from the same [stable release](https://github.com/Nikolai752/nightfall-openwrt/releases/latest) to the router.
```sh
scp -O nightfall-root.tar.gz nightfall-root.tar.gz.sha256 nightfall-root.tar.gz.sig install-update.sh install-update.sh.sig root@192.168.1.1:/tmp/
```
Verify **before installing**:
```sh
cd /tmp &&
usign -V -m install-update.sh -p /etc/nightfall-release.pub -x install-update.sh.sig &&
sha256sum -c nightfall-root.tar.gz.sha256 &&
usign -V -m nightfall-root.tar.gz -p /etc/nightfall-release.pub -x /tmp/nightfall-root.tar.gz.sig &&
sh /tmp/install-update.sh --file /tmp/nightfall-root.tar.gz --activate
```
Stop on any error. Both `--file` and automatic archive discovery require the adjacent `.sig` file.

PR builds use a disposable key. Only use their matching installer from the same trusted Actions run. After installation, log out of LuCI and log in again, then press `Ctrl+F5`. Without `--activate`, select Nightfall under **System → System → Language and Style**.

See the [release process](docs/release-process.en.md).

## Updating

Use the same command as for installation. Your settings are kept. If the version is already the latest, the script says so (`--force` reinstalls).

### Updating from the interface

LuCI and Telegram verify the archive with the same embedded key and attempt rollback if extraction fails. Afterwards the session restarts. Sign in again in the same browser to see the “What’s new” dialog with entries from `CHANGELOG.md`; it is acknowledged only when you press “Got it”. A clean install does not show this dialog. If the changelog cannot be loaded, the theme retries on the next sign-in.

By default, the installer downloads the archive from GitHub and `gh-proxy.com` in parallel. If neither source provides a valid archive, it tries `ghproxy.net`. After verification, the installer caches the working mirror in `/tmp` and prefers it on the next download. Set `NF_MIRRORS` to override the list. Version checks use the direct GitHub API and signed `latest.json`. Mirrors may delay discovery of a new release.

The available downloader depends on the installation method and environment (`curl`, `uclient-fetch`, or `wget`); `usign` is required for signature verification and is already present in OpenWrt 25.12. See the [changelog](CHANGELOG.md) for version history.

**SSH installer language.** Since v1.32.1, help, progress, errors and recovery instructions are available in Russian, English and Simplified Chinese. The installer checks LuCI first, then the SSH session locale. To override the language, add `--lang ru`, `--lang en` or `--lang zh-cn`.

> **Nightfall preinstalled as APKs?** Starting with 1.32.0, you can switch once to signed TAR updates over SSH. Future updates are available through LuCI, SSH or Telegram. Existing TAR installations can update as usual.

For offline rollback you need the original signed APKs. Without them, a separate mode requires terminal confirmation and cannot restore APKs. Back up settings and history off-device first. Migration from opkg is unsupported. [Migration and recovery guide](docs/PACKAGED-INSTALLS.en.md) · [Changelog](CHANGELOG.md).

## Uninstalling

Directly on the router (over SSH), one command:
```sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/uninstall.sh | sh
```
The script switches back to the default theme and removes Nightfall theme, Resource Monitor, bot, history collector, menu entries (including "Nightfall: all elements"), rpcd permissions, LuCI settings entries and caches. Volatile history in `/tmp/nightfall` is cleared; settings (`/etc/nightfall-*`) are retained by default for reinstallation. External `PERSIST_DIR` history, backups on external storage and browser data are not removed, even with `--wipe`. Options (after `sh -s --`):

- `--wipe` additionally removes known Nightfall settings, device lists, the journal, bot token and Relay name-sync configuration;
- `--theme-only` only switch back to the default theme and leave the files.

If a snapshot of the original dnsmasq settings exists, a full uninstall first checks that they can be restored. On failure it leaves the snapshot and Nightfall files in place. Do not delete the snapshot by hand; see [how to retry](docs/traffic-accounting.en.md).

If LuCI will not open at all: `uci set luci.main.mediaurlbase=/luci-static/bootstrap; uci commit luci`.

## Configuration

- Appearance: use the "Personalization" button at the bottom left to change colours and sizes. For development, variables (`--nf-accent`, `--nf-bg`, `--nf-radius`) are in `luci-theme-nightfall/modules/cascade/base.css.part`; `cascade.css` is generated during the build, so manual edits can be lost when updating.
- Set alert thresholds, internet check addresses and the history folder in Resource Monitor → Settings or in `/etc/nightfall-monitor.conf`.
- Collector service: `/etc/init.d/nightfall-collector start|stop|restart|enable|disable`. Without it the history, traffic accounting and the Telegram bot do not work (the bot is started by the same service).
- Per-device traffic accounting requires `net.netfilter.nf_conntrack_acct=1`:
  `echo "net.netfilter.nf_conntrack_acct=1" >> /etc/sysctl.conf && sysctl -p`.
  With flow offloading enabled some traffic is not visible, so numbers may be underestimated.
- "Wake device" requires the `etherwake` package. If temperature is not shown, send the output of `ls /sys/class/thermal/*/type /sys/class/hwmon/*/name`.

[Native OpenWrt WDS: downstream devices, association-list peer marker and separate network equipment](docs/native-wds.md). Supported since v1.31.1; no passwords, Python or repeater installation required.

v1.31.2 adds [optional client name lookup for Nightfall Relay](docs/relay-client-names.en.md): a dedicated account, verified HTTPS and one paired WDS peer. Nothing changes until you configure it.

## Requirements and compatibility

- **Target platform — OpenWrt 25.12 with LuCI.** Compatibility with 23.05 and 24.10 is unconfirmed because LuCI templates and menus may differ. Versions 21.02 and earlier are unsupported.
- **Architecture:** the LuCI interface is architecture-independent. The universal TAR ships an optional static AArch64 DNS Observer. The Collector service starts Observer automatically only when `uname -m` is `aarch64` or `arm64`, `APPS=1`, Lite is off, the executable is present, and the LAN interface is successfully resolved. Even a separately compiled native Observer on another architecture is not started automatically; that integration needs separate changes and testing.
- **Storage:** before installation, check `df -h /overlay /tmp` for room for the unpacked release and temporary installation files. Flash capacity alone does not determine free space.
- **RAM:** history is kept in `/tmp`. On routers with 64 MB or less it takes a noticeable share of memory.
- **Temperature** is read from `/sys/class/thermal` and `/sys/class/hwmon`. If a model has no such sensors, temperature will not be shown; everything else works.
- **Per-device traffic accounting** requires `nf_conntrack` (see "Configuration").
- **Dependencies:** TAR updates use an available downloader (`curl`, `uclient-fetch` or `wget`); signature verification requires `usign`. Telegram and latency-under-load diagnostics require `curl`. For APK installations, the package manager handles dependencies.
- **Name synchronization only:** a verified native WDS peer, certificate-validated HTTPS and patched rpcd are required; `openssl` is needed for source setup. Native checks cover OpenWrt 25.12.6 and 25.12.7. Basic WDS display has no such requirements.

## Status

**Primary hardware-test reference:** Cudy WR3000U-256MB 1.0 (WR3000U v1) running OpenWrt 25.12.6. During earlier test builds, the collector and Telegram bot, notifications, device and application statistics, USB history persistence, and backup creation and restore were exercised on this device. This does not mean every Nightfall feature, third-party LuCI page, or add-on package (such as adblock or sqm) received a separate on-router test. Nightfall is not limited to Cudy devices, but hardware results for other router models are not yet confirmed.

If you installed the theme on another router, please tell us in [Issues](https://github.com/Nikolai752/nightfall-openwrt/issues) how it went: model, OpenWrt version, what works and what does not. That helps build a list of tested devices. Found a bug or want an improvement? Same place.

## Repository layout

- `luci-theme-nightfall/`: the theme (CSS, JS, templates).
- `luci-app-nightfall-monitor/`: the monitor, history collector, per-application accounting, Telegram bot, updater, menu and access rights.
- `CHANGELOG.md` — release notes (shown after an update).
- `install-update.sh` (install and update), `install.sh` (wrapper), `uninstall.sh`: install, update, uninstall.
- `build-release.sh`: builds `dist/nightfall-root.tar.gz`.

## Making a release

Releases are signed with a [usign](https://git.openwrt.org/project/usign.git) key. Create the key once on any router: `usign -G -c "Nightfall release key" -s nf.sec -p nf.pub`, put the contents of `nf.pub` into `luci-theme-nightfall/root/etc/nightfall-release.pub` and the contents of `nf.sec` into the repository secret `NIGHTFALL_SIGN_KEY` (Settings → Secrets and variables → Actions).

The theme version lives in `luci-theme-nightfall/htdocs/luci-static/nightfall/version.json` (shown on the About page); keep it equal to the top entry of `CHANGELOG.md` before a release, `tools/check.sh` verifies this. The asset cache version (`?v=…` in `header.ut`) no longer needs a manual bump: `build-release.sh` stamps the release number into it.

After merging the changes into `main`, create and push a `vX.Y.Z` tag. This triggers the Release workflow, which runs the full CI, validates the changelog, builds and signs `nightfall-root.tar.gz`, attaches the `.sha256` and `.sig` files, and updates `latest.json` for a stable release. Do not create a GitHub Release manually outside this workflow; see the [release process](docs/release-process.en.md) for details.

The source tree already contains the expected symbolic links for theme variants and configuration files. `build-release.sh` preserves them when staging files, validates their targets, creates only missing links, and stops rather than overwriting a conflicting path. The signed TAR.GZ is the primary supported release and update format; APK packages are an additional manual-installation option and are not used by the standard installer or updater.

## License and contributions

The theme, monitor and DNS Observer use the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution and [musl-COPYRIGHT](LICENSES/musl-COPYRIGHT) for the static runtime.

[Contributing](CONTRIBUTING.md) · [Report a vulnerability](SECURITY.md)
