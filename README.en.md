# Nightfall for OpenWrt

[Русский](README.md) | **English** | [简体中文](README.zh-CN.md) | [FAQ](FAQ.en.md) | [Documentation](docs/README.md)

<p align="center">
  <img src="docs/media/nightfall-banner-light.svg" alt="Nightfall for OpenWrt — Your router. Reimagined." width="100%">
</p>

<p align="center"><strong>A modern LuCI theme and a monitoring hub for your home router</strong></p>

[**Download stable release**](https://github.com/Nikolai752/nightfall-openwrt/releases/latest) · [**Installation**](#installation) · [**Documentation**](docs/README.md) · [**Changelog**](CHANGELOG.md) · [**Report an issue**](https://github.com/Nikolai752/nightfall-openwrt/issues/new/choose)

<p align="center">
  <a href="https://github.com/Nikolai752/nightfall-openwrt/releases/latest"><img alt="Download Nightfall" src="https://img.shields.io/badge/Download%20Nightfall-2563eb?style=for-the-badge&logo=github&logoColor=white"></a>
  <a href="#screenshots"><img alt="Screenshots" src="https://img.shields.io/badge/Screenshots-475569?style=for-the-badge&logo=openwrt&logoColor=white"></a>
  <a href="https://pay.cloudtips.ru/p/7e7fa6da"><img alt="Support the author — CloudTips" src="https://img.shields.io/badge/Support%20the%20author-b45309?style=for-the-badge"></a>
</p>

<p align="center">Nightfall is free and open source. If you find it useful, you can support my work through CloudTips or leave a star on GitHub.<br><a href="#support-the-project">Support the project</a> · <a href="https://github.com/Nikolai752/nightfall-openwrt/stargazers">Star on GitHub</a></p>

[![Latest Release](https://img.shields.io/github/v/release/Nikolai752/nightfall-openwrt?style=flat-square&color=0078d4&label=release)](https://github.com/Nikolai752/nightfall-openwrt/releases)
[![Downloads](https://img.shields.io/github/downloads/Nikolai752/nightfall-openwrt/total?style=flat-square&label=downloads)](https://github.com/Nikolai752/nightfall-openwrt/releases)
[![Views](https://gitviews.com/repo/Nikolai752/nightfall-openwrt.svg?style=flat-square&label=views&label-color=%23555&color=%2310B981)](https://github.com/Nikolai752/nightfall-openwrt)
[![Stars](https://img.shields.io/github/stars/Nikolai752/nightfall-openwrt?style=flat-square&label=stars)](https://github.com/Nikolai752/nightfall-openwrt/stargazers)

[![OpenWrt 25.12](https://img.shields.io/badge/OpenWrt-25.12-00a3b5?style=flat-square&logo=openwrt)](https://openwrt.org)
[![Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-green?style=flat-square)](LICENSE)

A LuCI theme with Windows 11, Liquid Glass and macOS styles, plus a **Resource Monitor** page with history, charts, traffic accounting by device and by application, Telegram notifications and one-click updates. For **OpenWrt 25.12**. The installer checks for `base64` and installs `coreutils-base64` if the BusyBox applet is missing; `curl` is needed only for updates and Telegram.

> **Language note.** The theme and Resource Monitor currently include Russian and Simplified Chinese (`zh_Hans`) translations, but the Overview dashboard and Resource Monitor interface are not yet translated into English. We are looking for volunteers to help with the English UI translation; contributions are welcome via [Issues](https://github.com/Nikolai752/nightfall-openwrt/issues). Standard LuCI pages (Network, Firewall, etc.) continue to use the translations supplied by LuCI. To switch to Simplified Chinese, use System → System → Language and Style after installation; installation registers `zh_cn` but does not change the selected language automatically.

**[Snow Workshop · Winter Blue v11](docs/WINTER-BLUE.en.md)** · Personalization → Appearance → Seasons → Winter → Interactive snow. Four seasonal scenes, wildlife, deep snowdrifts, 85 characters, constructor and eight fourth-snowball effects. · [Four seasons](docs/SEASONS.en.md)

**Simplified Chinese in LuCI.** [Version 1.32.2](CHANGELOG.md) fixes Russian labels in the self-monitoring widget, measurement units and diagnostics. After updating, sign in to LuCI again and press `Ctrl+F5`.

[Monitoring and access changes in v1.31.0](docs/audit-v1.31.0.md#english)

## Nightfall at a glance

| Feature | What Nightfall offers |
| --- | --- |
| **🎨 Design** | Light and dark modes, live backgrounds, LuCI personalization. |
| **📊 Resource Monitor** | CPU, RAM, temperature, history and network health. |
| **🌐 Application traffic** | Per-device statistics, VPN / Direct, DNS Observer. Classification has limitations. |
| **🤖 Telegram** | Alerts, reports, router status and device management. |
| **📱 Mobile experience** | Responsive pages, quick actions and settings. |
| **🛠 Diagnostics** | Network checks, event log and internet access controls. |

Target platform: OpenWrt 25.12 with LuCI. Lite mode and external history storage are available. The UI supports Russian and Simplified Chinese; English UI localization is not yet complete.

[Device compatibility and test reports](docs/compatibility/README.md) · [Media kit and screenshots](docs/media/README.md) · [Contributing](CONTRIBUTING.md)

**Quick navigation:** [Features](#features) · [Installation](#installation) · [Updating](#updating) · [Configuration](#configuration) · [Compatibility](#requirements-and-compatibility) · [FAQ](FAQ.en.md)

## Screenshots

> **Demo screenshots.** The three large images at the top and the phone on the left of the bottom row were taken on a demo page with made-up data (devices, traffic and numbers are not real) to show how the theme looks. "Resource Monitor", "Overview" and the two phones on the right are from a real router.

### Themes and personalization

![Dark theme, "Aurora" background (demo screenshot)](docs/demo/desktop-dark.png)

![Light theme, "Mesh" background (demo screenshot)](docs/demo/desktop-light.png)

![Built-in Nord theme and the personalisation menu (demo screenshot)](docs/demo/desktop-nord.png)


### Resource Monitor and Overview

![Resource Monitor](docs/monitor.png)

![Overview](docs/overview.png)

### On mobile

<p align="center">
  <img src="docs/demo/mobile-dark.png" width="30%" alt="Phone, dark theme, Neon background (demo screenshot)">
  <img src="docs/mobile.png" width="30%" alt="Mobile: Resource Monitor">
  <img src="docs/mobile1.png" width="30%" alt="Mobile: Overview">
</p>

<p align="center"><sub>Left: demo screenshot; the two on the right are from a real router.</sub></p>

## Features

**Theme**
- Three styles: Windows 11 (Mica, cards), Liquid Glass (translucent blurred materials) and macOS (frosted surfaces). Shared palettes, fonts and radii apply to cards, forms, tables and dialogs in LuCI, Resource Monitor and Devices.
- Light and dark modes, switching automatically by system setting or by schedule.
- 12 accent colors plus a custom color.
- **Ready-made themes** in one tap: Nord, Dracula, Tokyo Night, Gruvbox, Catppuccin, Rosé Pine, OLED, Terminal, Paper, plus Night, Aurora, Graphite and Sakura.
- **Live backgrounds:** Mica, dots, grid, stars, aurora, waves, Mesh, Particles, Neon, Sunset, Ocean, Snow, Rain, Time of day and Weather (the background follows the weather where you are; data comes from Open-Meteo or wttr.in straight from your browser, no key needed; a VPN on the device may be required in some countries). Animated "constellations".
- **Four seasons:** a shared lake, time of day, weather, wildlife and interactivity; Snow Workshop with gallery and constructor. [Guide, screenshots and controls](docs/SEASONS.en.md).
- **Charts:** area, line, bars, steps; 10 palettes, line width, grid, load-based line colour (green, yellow, red), a running glint, smooth number counters. Memory and storage bars are coloured by level.
- Animations: smooth page changes, a pulsing "Online" dot, a ripple on buttons (all can be turned off in Personalisation).
- The Personalisation menu is split into tabs: Theme, Look, Login, Overview, More. Settings are stored on the router and follow you across browsers.
- Collapsible menu, page search (`Ctrl+K` or `/`), quick theme toggle button.
- Mobile layout: bottom section bar, settings shown as cards, a compact one-row "Apply / Save / Reset" bar that adapts to the phone screen. Dropdowns fit the available space and empty tables are centered.
- **Liquid Glass forms (v1.33.2):** an open dropdown in a standard LuCI form stays above the save bar, including DNS settings. The normal stacking order returns on close. [Troubleshooting](FAQ.en.md).
- Lock-screen style login page with a router summary (shown to local-network clients only).
- Can be added to a phone home screen as an app. Appearance settings are stored on the router and survive switching browsers.
- A "System → Nightfall: all elements" page with every button, form, table and notification, to check the look quickly on phone and desktop.

**Overview**
- "Now" strip: internet, WAN traffic, CPU, temperature, memory. Tiles expand into charts for an hour, a day or a week.
- Cards: router health, Wi-Fi clients and signal level, event feed, top devices by traffic, **traffic by application**, quick actions. Cards can be dragged, pinned and hidden; on wide screens they use two columns.
- **Wi-Fi now:** select a repeater name for its clients, or a device’s avatar for its history. Pick a signal sample from the past hour or a traffic bar from the past 24 hours to read the time and values; download and upload are separate. A client behind a repeater shows the router-to-repeater signal, not the client’s signal. Charts refresh only while the panel is open.
- Expand a row in LuCI’s Associated Stations list for details. On phones, active DHCP and DHCPv6 leases show addresses and expiry without rows of empty fields. The Network → Wireless and DHCP configuration pages are unchanged.

**Resource Monitor** (Status → Resource Monitor)
- Tabs: Overview, Network, Wi‑Fi, Devices, Programs, Services, Diagnostics, Security, Log, History.
- **Wi‑Fi:** clients, link quality, channel congestion and a channel recommendation. On phones, select a compact client row to see its signal chart in dBm. Select a point to read the time; gaps mean no data and points older than one hour are five-minute averages. Restart Wi-Fi is still in Actions and requires confirmation. Channel recommendations are withheld for an interface when scanning fails or returns incomplete data.
- **Devices:** "Internet access" (block, limits, per-day schedule, groups) and per-device traffic.
- **Calmer Overview**: a verdict line on top, details on demand, card dragging only in "View → Edit layout".
- **Memory by program over time** with possible-leak flags (Programs tab) and pinned entries in the Log.
- **Who is home** and **unusual activity** in Devices; per-hop loss, a bufferbloat test and a check history in Diagnostics; WAN address with CGNAT detection in Network.
- **Wi‑Fi extras:** 2.4/5 GHz comparison, recommendations for weak signal and frequent disconnects, a client join/leave journal.
- **Settings checks** in Security (root password, Wi‑Fi encryption, SSH password login, HTTPS for LuCI), a period picker and CSV export in Log, and a per-service log button in Services.
- **Blocking offenders:** in Security a "Close for 24 h" button next to noisy addresses (nft table `nightfall_ban`, cleared on router reboot), a list of closed addresses with an "Open" button; the bot reports bursts of failed logins in Telegram (`TG_SEC`).
- **Router log** (logread) with search and filters in the Log tab, **DNS statistics** in Network (needs `dhcp.@dnsmasq[0].logqueries=1`) and a **device card** opened by clicking a row in Devices.
- **Diagnostics:** ping, background traceroute and per-hop loss checks, DNS, router speed tests and a "Check everything" button (gateway, internet, DNS). Long-running route checks no longer depend on a single long RPC request. If the gateway does not respond to ICMP, its neighbor state is checked; when the internet works this is a warning, not an error.
- **Security:** failed and successful SSH and LuCI logins, most frequent offenders, open router ports, port forwards, new devices, versions. Read-only: it only shows what the router already logs.
- **Log:** events, outages, reboots and blocks in one feed with search and filter.
- CPU, temperature, memory, flash storage, per-core load, memory by process.
- Network tab: interface speeds, connections and per-device traffic for today and yesterday.
- The History tab shows charts for 1 hour, 24 hours, 7, 30 and 90 days, connection quality and a log of outages and reboots.
- In Settings, choose the monitoring mode, set alert thresholds and create a backup under History storage and backups. Router reboot is available in the Actions menu.
- "Services" tab: router service status with start, stop and restart. Services enabled at boot but not running are marked red. Key services (network, web server, SSH, firewall) cannot be stopped from here, so you do not lose access.
- Internet speed test run by the router itself with several streams (enough for fast links): Cloudflare, Yandex Mirror, Hetzner, OVH or a custom URL, manual and scheduled. The saved source and schedule are used, and a failed run does not display the previous successful reading.
- Alerts even when the page is closed: overheating, low memory, full flash, sustained high load, lost internet, new devices on the network.

**Traffic by application**
- How much YouTube, Telegram, Netflix, Google, Yandex and other services downloaded: today, 7 and 30 days, in total or per device. Details below.

**Telegram notifications and bot**
- After more than 60 seconds offline, the bot skips queued commands and button presses. Repeat any action you still need after the bot announces it has reconnected.
- Messages about lost and restored internet, overheating, low memory, reboots and new devices; a button-driven bot (status, clients, traffic, device blocking, reboot) and a daily report. Details below.

**Look.** Windows 11, Liquid Glass and macOS styles, one-tap presets (Night, Aurora, Graphite, Sakura), a **custom theme editor** (colours, corner radius, font, shadows; share a theme as a text code NF1:…), chart styles (area, line, bars, steps, 10 palettes), line icons for devices and apps. Overview cards can be dragged and **resized by their corner**. The login screen offers time-of-day, rain, sunset, animations and **your own photo** (kept on the router in `/etc/nightfall-bg.json`).

**Devices and groups** (standalone Status → Devices page)
- Start with the list: search by name, IP or MAC and filter by group. Switch to Map for a schematic view instead of the list; it also includes devices with an active block. Both views open the same device panel without pushing the list down.
- Connection, IP and MAC have separate cards at the top, followed by current download/upload rates and today’s totals. Speed and seven-day traffic charts are side by side in wide windows and stacked in narrow windows. The usage bar appears only when a quota is configured. The top chart shows the accounted Internet rates of LAN/VLAN clients (IPv4 and IPv6) over the last three minutes. Collector keeps only timestamps, intervals and aggregate RX/TX in router RAM even when LuCI is closed; no addresses or names are retained. The total may exceed the old summary of current IPv4 rows in the device list. Gaps stay unfilled; stopping Collector leaves no fresh data and restarting it begins a new window. Flow offloading can make accounting incomplete. It is not WAN port speed; each device’s live chart accumulates while the page is open. The new aggregate (up to 64 samples) is not stored in the browser, USB or flash. [What the chart measures](docs/traffic-accounting.en.md#three-minutes-of-client-speed). Expand Name and group to edit the name, icon or group, or Access and schedule for blocking, schedules and quotas. Wi-Fi and observed LAN ports are shown only when supported by data. An unknown connection does not mean a wired client.
- Groups ("Kids", "Guests", "Smart home"): rules apply to every device of a group at once: block, "from … to …" schedule, a daily quota for each. Groups can also be controlled from the bot.

**Internet access**
- A card on the Overview page and bot buttons: cut a device off the internet manually, on a schedule (for example a child's tablet from 23:00 to 07:00) or by a daily traffic quota. A block log is kept.
- Overview and Resource Monitor → Devices show LAN presence and internet access separately. An online device may still be blocked. Allowed means Nightfall permits access, without testing connectivity. Blocked shows active restrictions. With rules also includes scheduled windows and quotas inherited from groups. Expand a row for details and actions. Wide Monitor cards also show quick actions. Schedules use router time.

**Login screen**
- The three summary cards (internet, current speed, speed test, uptime, firmware, temperature, load, memory, device count) are chosen in Personalize → Login screen. You can also upload your own picture instead of the logo. The summary is shown on the local network only.

**Backup**
- The bot's Backup button creates a verified local archive and sends it to Telegram; the local copy remains on the router. Telegram secrets and OpenWrt network settings are excluded. LuCI can create an archive; you can receive it as a file and safely restore it through the Telegram bot or over SSH.
- Every 6 hours the bot checks for a new theme version and sends a notice with "Install", "Later" and "Skip this version" buttons (also the "Updates" menu button and `/update`). The install verifies sha256 and the signature and rolls back on error; admins only. Turn it off with `TG_UPDATES=0`.
- The bot distinguishes a successful update from rollback, a failed rollback or an unconfirmed outcome. If Telegram does not accept the notification, it retries delivery, not installation. Cancelling a restart invalidates its previous confirmation.

**Updating from the interface**
- A "New version available" dialog, one-click install with sha256 and signature checks, rollback on error, release notes after sign-in. See "Updating".

Live data is collected in RAM (`/tmp`). To keep history across reboots, set `PERSIST_DIR` to a folder on a USB/SD drive. Nightfall then keeps detailed samples, long-term history (up to 90 days), hourly Wi-Fi signal and hourly traffic. Backups are stored in a separate `nightfall-backups` directory on the same external drive. If the drive is not mounted, history persistence pauses without writing through to the underlying `/overlay`, while backups temporarily fall back to `/tmp`.

### Lite mode for weak routers
Set `LITE` in Resource Monitor → settings. `LITE=0` (default) is the full mode: the collector samples every 15 s, per-app accounting and Wi‑Fi history are available. `LITE=1` is Lite: sampling every 60 s, no per-app accounting and no Wi‑Fi history, much lighter on CPU and RAM. The mode that is actually running is shown in the monitor header and in the "Router health" card ("Mode: Full" or "Mode: Lite"); it reflects the running collector, not just the settings file.

### How much CPU and memory does Nightfall use?

Open **Resource Monitor → Overview → Nightfall resources** for a five-minute graph and a breakdown by Collector, DNS Observer, Telegram Bot and Notify. CPU is a share of all cores combined. Shared memory can appear in more than one process’s RSS. Short tasks may finish between samples.

With application accounting enabled in full mode, Nightfall automatically checks for a local DNS map from **Steer 2.7.0 or later**. Services can share one VPN channel. [Check imports and interpret the counters](docs/steer-dns-map.en.md).

### Traffic by application

**Custom rules.** In Unrecognized, select ＋ Rule next to a domain. Choose an application or enter a name and icon. Use My rules to add addresses, disable or delete a rule. [Examples and limitations](docs/traffic-accounting.en.md).

The "Traffic by application" card on the Overview page shows how much YouTube, Telegram, Netflix and other services downloaded (today, 7 and 30 days, in total or per device). Under "Other" you see the heaviest unrecognised domains.

It is switched on with the button in the card: the theme enables the dnsmasq DNS log (`/tmp/nightfall-dns.log`, in RAM, up to 1 MB) and conntrack counters, and the router matches connection addresses to names from DNS queries. Switching it off restores the previous dnsmasq settings. Built-in rules live in `/usr/share/nightfall/apps.list`; add your own to `/etc/nightfall-apps.list` as `Name|domains separated by spaces|IP prefixes` (checked first).

For exact TCP and UDP destinations, add an optional fourth field to `/etc/nightfall-apps.list`, for example `Remote|||192.0.2.5/tcp/8443 2001:db8::5/udp/8443`.

**How apps are identified.** In full mode (`APPS=1`, `LITE=0`), DNS Observer on AArch64 also sees ordinary LAN DNS replies. Nightfall can associate DNS over IPv6 with IPv4 downloads from the same device. Behind a repeater, DHCPv6 or DAD and MLDv2 messages can identify a new temporary IPv6 address. A shared repeater MAC alone is insufficient.

**Reading the card.** The top row shows Collector, DNS Observer and today’s VPN / Direct accounting status. The route and app are identified separately. Router VPN traffic can be classified when DNS and destinations are visible. A VPN on the client can hide both. Passive observation cannot read names inside DoH, DoT or DoQ. Flow Offloading may lower counters.

[Check traffic and IPv6 rotation](docs/traffic-accounting.en.md) · [DNS Observer map formats](docs/dns-observer.md) · [FAQ](FAQ.en.md)

### Additional monitoring features

The ⚡ Actions button next to Pause is available on every Resource Monitor tab. On phones the panel opens at the bottom. Refresh data runs one poll even while paused. Check internet opens diagnostics for the gateway, internet connection and DNS.

Restart Wi-Fi or networking on the corresponding tab, wake a device under Devices, copy or download a report under Diagnostics, or reboot the router under Settings. Restarts and reboots require confirmation.

**Fan sensors.** Status → Overview shows PWM and RPM when the driver exports them. The monitor graphs five minutes of PWM history. Select the sensor source in settings. [Fan settings and alerts](docs/fan-monitoring.en.md).

**TG Bot.** Open TG Bot in Resource Monitor to see API latency and bot availability over the past day. Select a metric for details. Open Connection details or Notifications to edit settings.

**Telegram over VPN.** Check Telegram API access through the intended exit, including Steer. A successful API request cannot confirm delivery to a chat. [Exit checks](docs/TELEGRAM-VPN-COMPATIBILITY.en.md). VPN mode requires full `ip-full`; if missing, open TG Bot → System components for Telegram and select Fix components. Compatibility has been verified with Steer 2.5.0 and 2.7.0.

### Telegram notifications and bot

The monitor can message you in Telegram when the internet goes down or comes back, on overheating, low memory, a reboot, and when an unknown device appears on the network (it also lands in the event feed without Telegram). At most 30 messages per hour.

**Setup:** Resource Monitor → TG Bot → Connection details and Notifications.
1. Create a bot with @BotFather (`/newbot`) and paste the token.
2. Open your bot and press Start.
3. Press "Detect chat id", then "Send test".
4. Turn on "Send notifications" and save.

**Button bot** (in a private chat it responds to the configured owner, `TG_CHAT`; management actions are admin-only). Send `/menu` to show the main menu: **Status**, **Clients**, **Traffic**, **Apps**, **Speed**, **Block**, **Guest Wi-Fi**, **Wake device** (Wake-on-LAN), **Backup**, **Services**, **Reboot**, **Clear chat**, and **Updates**. The Block section also provides device groups and the block log. Service restarts and router reboot require a separate confirmation. Commands include `/menu`, `/help`, `/status`, `/clients`, `/traffic`, `/apps`, `/speed`, `/block`, `/bl` (block log), `/wake`, `/guest`, `/svc`, `/restart`, `/report`, `/update`, and `/widget`, `/live`. Disable the bot with `TG_BOT=0`.

**Live status.** Enable live widgets in Monitor → TG Bot and send `/status` privately. If Telegram rejects the HTML widget with `INPUT_MEDIA_WIDGET_NOT_ALLOWED`, the bot refreshes one text message every 15 seconds for 2 minutes. Use `/live` to start text mode directly, or `/widget` to check the last widget delivery. Press Stop or open the menu to end updates.

**Device blocking.** The "Block" button lists devices (🟢 online, 🔴 rule applied, ⚠️ unconfirmed, ⏰ has a schedule); tapping one cuts it off the internet or restores it. The "Internet access" card on the Overview page does the same and also sets a daily "from … to …" schedule (may cross midnight). Direct clients are blocked by MAC address (a separate nft table `inet nightfall`); access to the router itself is preserved. For a MAC-translating Wi-Fi repeater, IPv4 forwarding is matched against the LAN interface, the repeater MAC and an unambiguous active DHCPv4 lease with a finite expiry; the repeater MAC is never blocked by itself when identified as shared. IPv6 behind such a repeater is not covered. Phones with a random Wi-Fi address are better blocked in the phone's own settings. The list lives in `/etc/nightfall-block.list`.

Overview, Devices and Telegram identify IPv4-only restrictions. “Unconfirmed” (⚠️) means that Nightfall could not verify an nftables entry for the current connection. Check the lease, the connection and `/usr/libexec/nightfall-block diagnose`. When several IPv4 addresses share a MAC, Nightfall protects that MAC from a blanket block even if the repeater has its own lease. Daily quota usage is tracked per MAC from new samples after the upgrade. Existing IP totals are preserved and do not count against a new owner’s quota.

**Confirming changes.** If the router cannot confirm a rule change, check the device on the Internet access card. [How to retry](FAQ.en.md#access-and-retries).

**Quotas and log.** In the "Internet access" card (the ⏰ button on a device) you can set a daily traffic quota: when the device downloads more, its internet is cut until the end of the day and Telegram sends a "Restore for today" button. "Restore" also works for schedules: the rule is skipped until the end of the day. The log shows who was blocked, when and why (`/etc/nightfall-block.log`).

**New device** messages arrive in Telegram with "It's mine" and "Block" buttons.

**Groups in the bot.** The "Block" section has a "👥 Groups" button: tapping a group cuts the internet for all its devices or restores it (🟢 working, 🔴 blocked, ⏰ schedule, 📉 quota). Groups are created on the Devices page. A single device can still be restored from its card, but if the group was blocked by hand, restore the group first. Files: `/etc/nightfall-devices.list` (names, icons, groups) and `/etc/nightfall-groups.list` (group rules); both are part of the backup.

**Backup and restore.** The "Backup" button creates a verified archive, keeps a local copy on the router, and sends the archive as a separate Telegram file. Tap **"Check and restore"** below that file: the bot validates the archive and displays its contents. Only then does it show a separate **"Restore settings"** confirmation (valid for 5 minutes) and a Cancel button. On success, the bot reports the result and restarts the collector and itself. OpenWrt network settings are not included. `TG_TOKEN` and `TG_PROXY` are not stored in the archive; the current values are preserved from the router's existing configuration. Do not extract the archive manually over `/` or `/etc`. See the [backup and restore guide](docs/backup-restore.en.md).

**Reboot** from the bot asks for confirmation with a button.

**Daily report.** Set "Daily report, time" in the settings (for example `21:00`): at that time you get the day's traffic, top devices and applications, warnings and peak temperature. Empty = off.

Requires **curl** (`apk add curl`). If `api.telegram.org` is blocked, set a "Telegram proxy" (for example `socks5h://127.0.0.1:1080`) or a "VPN interface" (for example `wg0`) and Telegram requests will go through it. Known devices are kept in `/etc/nightfall-known.list`; phones using a random Wi-Fi address may look new. The bot token is stored in `/etc/nightfall-monitor.conf` (mode 600) and is never shown in the interface.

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

The available downloader depends on the installation method and environment (`curl`, `uclient-fetch`, or `wget`); `usign` is required for signature verification and is already present in OpenWrt 25.12.

**SSH installer language.** Since v1.32.1, help, progress, errors and recovery instructions are available in Russian, English and Simplified Chinese. The installer checks LuCI first, then the SSH session locale. To override the language, add `--lang ru`, `--lang en` or `--lang zh-cn`.

> **Nightfall preinstalled as APKs?** Starting with 1.32.0, you can switch once to signed TAR updates over SSH. Future updates are available through LuCI, SSH or Telegram. Existing TAR installations can update as usual.

For offline rollback you need the original signed APKs. Without them, a separate mode requires terminal confirmation and cannot restore APKs. Back up settings and history off-device first. Migration from opkg is unsupported. [Migration and recovery guide](docs/PACKAGED-INSTALLS.en.md) · [Changelog](CHANGELOG.md).

## Uninstalling

Directly on the router (over SSH), one command:
```sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/uninstall.sh | sh
```
The script switches back to the default theme and removes everything: the theme, the resource monitor, the bot, the history collector, menu entries (including "Nightfall: all elements"), rpcd permissions, LuCI settings entries and caches. Your settings (`/etc/nightfall-*`) are kept so a reinstall restores everything. Options (after `sh -s --`):

- `--wipe` delete everything, including settings, device lists, the journal and the bot token;
- `--theme-only` only switch back to the default theme and leave the files.

If a snapshot of the original dnsmasq settings exists, a full uninstall first checks that they can be restored. On failure it leaves the snapshot and Nightfall files in place. Do not delete the snapshot by hand; see [how to retry](docs/traffic-accounting.en.md).

If LuCI will not open at all: `uci set luci.main.mediaurlbase=/luci-static/bootstrap; uci commit luci`.

## Configuration

- Appearance: the "Personalization" button at the bottom left. Colors and sizes are defined at the top of `cascade.css` (`--nf-accent`, `--nf-bg`, `--nf-radius`).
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
- **Architecture:** the LuCI interface is architecture-independent. The universal TAR ships an optional static AArch64 DNS Observer. The current Collector starts Observer automatically only when `uname -m` is `aarch64` or `arm64` and full application accounting is enabled. Even a separately compiled native Observer on another architecture is not started automatically; that integration needs separate changes and testing.
- **Storage:** before installation, check `df -h /overlay /tmp` for room for the unpacked release and temporary installation files. Flash capacity alone does not determine free space.
- **RAM:** history is kept in `/tmp`. On routers with 64 MB or less it takes a noticeable share of memory.
- **Temperature** is read from `/sys/class/thermal` and `/sys/class/hwmon`. If a model has no such sensors, temperature will not be shown; everything else works.
- **Per-device traffic accounting** requires `nf_conntrack` (see "Configuration").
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
