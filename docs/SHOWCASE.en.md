# Nightfall showcase · v1.34.0

[Русский](SHOWCASE.md) · [English](SHOWCASE.en.md) · [简体中文](SHOWCASE.zh-CN.md) · [README.en.md](../README.en.md) · [Complete feature reference](FEATURES.en.md)

> The main v1.33.3 screenshots and later comparisons were captured in an isolated browser using real Nightfall theme, Devices, Resource Monitor and stock LuCI components. All names, addresses, metrics and events are demo data; no real-router screenshots are used. The images illustrate the interface, not hardware-test results.

## Android 17

Development screenshots of the two new Android presets. They preserve Nightfall’s features and structure; images were captured in isolated browsers using demonstration data, not on a physical router. Both variants share a local accent palette and light/dark modes but use different materials. Glass genuinely transmits and blurs the wallpaper; switching it off restores opaque surfaces.

| Screenshot | JPG |
| --- | --- |
| Android · Material — light Overview | [JPG](media/android17-preview/material-overview-light.jpg) |
| Android 17 Glass — light Overview | [JPG](media/android17-preview/glass-overview-light.jpg) |
| Android 17 Glass — dark application dialog | [JPG](media/android17-preview/glass-apps-dark.jpg) |
| Stock LuCI interface editor — mobile, both materials and tones | [JPG](media/android17-preview/native-dialog-mobile.jpg) |

[Sources · Источники · 来源](media/android17-preview/README.md)

## v1.33.6

Isolated test-build comparisons from PR #368 with synthetic data. Network and port previews use real LuCI templates; visual checks ran in Chromium 151. Image labels are in Russian. [Capture provenance](media/showcase-v1.33.6-preview/README.md) · [Changelog](../CHANGELOG.md).

| Change | Comparison |
| --- | --- |
| Monitor quick actions | [JPG](media/showcase-v1.33.6-preview/monitor-actions.jpg) |
| Collapsed sidebar menu | [JPG](media/showcase-v1.33.6-preview/sidebar-menu.jpg) |
| Stock Network and Ethernet-port panels | [JPG](media/showcase-v1.33.6-preview/stock-network-ports.jpg) |
| Four chart switches | [JPG](media/showcase-v1.33.6-preview/chart-switches.jpg) |

## v1.33.4 preview

These example screens use synthetic data from the development build of PR #362. In v1.33.4, Startup actions wrap to the available card width. [Changelog](../CHANGELOG.md).

| Fix | Screenshots |
| --- | --- |
| Journal on narrow screens | [1](media/showcase-v1.33.4-preview/journal-mobile.jpg) |
| Telegram contrast in Aurora | [2](media/showcase-v1.33.4-preview/telegram-aurora.jpg) |
| Forced Liquid Glass tone | [3](media/showcase-v1.33.4-preview/glass-forced-tone.jpg) |
| Startup at 320 px | [4](media/showcase-v1.33.4-preview/startup-320.jpg) |
| Glass TG Bot, light / dark winter | [5a](media/showcase-v1.33.4-preview/telegram-glass-light.jpg) · [5b](media/showcase-v1.33.4-preview/telegram-glass-dark.jpg) |
| Save bar, light / dark winter | [6a](media/showcase-v1.33.4-preview/save-glass-light.jpg) · [6b](media/showcase-v1.33.4-preview/save-glass-dark.jpg) |


[Overview](#overview) · [Devices and access](#devices-and-access) · [Resource Monitor](#resource-monitor) · [Telegram](#telegram) · [Seasons and personalization](#seasons-and-personalization) · [Mobile experience](#mobile-experience) · [Stock LuCI pages](#stock-luci-pages) · [Installation and maintenance](#installation-and-maintenance)

## Overview

Live status and WAN tiles, expandable cards, history and events, top clients, Wi-Fi and verified WDS groups.

![Overview](media/showcase-v1.33.3/overview-desktop.jpg)

<details>
<summary>More examples</summary>

![Overview](media/showcase-v1.33.3/overview-light.jpg)

![Devices and access](media/showcase-v1.33.3/overview-access-desktop.jpg)

</details>

## Devices and access

List, map and one device dialog: connection, addresses, live rates, today’s traffic, charts, aliases, groups, quotas and schedules. The aggregate LAN/VLAN client Internet-speed history for three minutes accumulates in router RAM even with LuCI closed; it is not WAN speed. Per-device live charts accumulate while the page is open.

![Devices and access](media/showcase-v1.33.3/devices-list-desktop.jpg)

![Devices and access](media/showcase-v1.33.3/devices-detail-desktop.jpg)

<details>
<summary>More examples</summary>

![Devices and access](media/showcase-v1.33.3/devices-map-desktop.jpg)

</details>

## Resource Monitor

Thirteen tabs for readings, diagnostics, history, access, services and settings.

![Resource Monitor](media/showcase-v1.33.3/monitor-overview-desktop.jpg)

| Tab | What it shows | Screenshots |
| --- | --- | --- |
| Overview | CPU, RAM, temperature, internet, live charts and Nightfall resources. | [Open screenshot](media/showcase-v1.33.3/monitor-overview-desktop.jpg) |
| Network | Interface rates, connections, DNS, WAN address/CGNAT and traffic. | [Open screenshot](media/showcase-v1.33.3/monitor-net-desktop.jpg) |
| Wi-Fi | Associations, signal, verified WDS clients, heatmap and channel diagnostics. | [Open screenshot](media/showcase-v1.33.3/monitor-wifi-desktop.jpg) |
| Devices | Access, groups, schedules and per-device traffic; the shared access card is also in Overview. | [Open screenshot](media/showcase-v1.33.3/overview-access-desktop.jpg) |
| Traffic | Apps, categories, VPN/Direct/unknown route and custom rules. | [Open screenshot](media/showcase-v1.33.3/monitor-apps-desktop.jpg) |
| Programs | Processes and memory history by program. | [Open screenshot](media/showcase-v1.33.3/monitor-procs-desktop.jpg) |
| Services | Service state and controls, with protection for critical services. | [Open screenshot](media/showcase-v1.33.3/monitor-svcs-desktop.jpg) |
| Diagnostics | Ping, DNS, route, packet loss, speed test and check history. | [Open screenshot](media/showcase-v1.33.3/monitor-diag-desktop.jpg) |
| Security | Sign-ins, ports, rules, warnings and configuration checks. | [Open screenshot](media/showcase-v1.33.3/monitor-sec-desktop.jpg) |
| Log | Event feed and router log, search and CSV. | [Open screenshot](media/showcase-v1.33.3/monitor-log-desktop.jpg) |
| History | Time series, calendar and period comparison. | [Open screenshot](media/showcase-v1.33.3/monitor-hist-desktop.jpg) |
| TG Bot | Telegram status, API availability, routes and notifications. | [Open screenshot](media/showcase-v1.33.3/monitor-tg-desktop.jpg) |
| Settings | Full/Lite, thresholds, history storage and backup. | [Open screenshot](media/showcase-v1.33.3/monitor-settings-desktop.jpg) |

<details>
<summary>Wi-Fi · Traffic</summary>

![Wi-Fi](media/showcase-v1.33.3/monitor-wifi-desktop.jpg)

![Traffic](media/showcase-v1.33.3/monitor-apps-desktop.jpg)

</details>

<details>
<summary>Network · Diagnostics</summary>

![Network](media/showcase-v1.33.3/monitor-net-desktop.jpg)

![Diagnostics](media/showcase-v1.33.3/monitor-diag-desktop.jpg)

</details>

<details>
<summary>Programs · Services</summary>

![Programs](media/showcase-v1.33.3/monitor-procs-desktop.jpg)

![Services](media/showcase-v1.33.3/monitor-svcs-desktop.jpg)

</details>

<details>
<summary>Security · Log · History · Settings</summary>

![Security](media/showcase-v1.33.3/monitor-sec-desktop.jpg)

![Log](media/showcase-v1.33.3/monitor-log-desktop.jpg)

![History](media/showcase-v1.33.3/monitor-hist-desktop.jpg)

![Settings](media/showcase-v1.33.3/monitor-settings-desktop.jpg)

</details>

## Telegram

Bot status, Telegram API checks, availability and error history, alerts, routing and VPN-output tests. Bot commands and notifications are documented in the reference.

![Telegram](media/showcase-v1.33.3/monitor-tg-desktop.jpg)

[Complete feature reference](FEATURES.en.md) · [Telegram / Steer](TELEGRAM-VPN-COMPATIBILITY.en.md)

## Seasons and personalization

Windows 11 (Mica), Liquid Glass, macOS and two Android variants, 33 presets, light/dark mode, editor, charts and five personalization tabs. Four seasonal scenes and Snow Workshop with gallery, constructor and eight fourth-snowball effects.

In v1.33.6 Liquid Glass, the Monitor’s collapse, restart, wake and diagnostics buttons blur the background directly behind them. Controls inside cards are tinted without a second blur layer. Turning glass off restores solid buttons. At low blur settings (0–8 px), floating panels use a solid surface for readability.

![Seasons and personalization](media/showcase-v1.33.3/season-picker-desktop.jpg)

![Four seasonal scenes · v1.33.3](media/seasons-v1.33.3.jpg)

<details>
<summary>More examples</summary>

![Snow Workshop — gallery](media/showcase-v1.33.3/snow-workshop-desktop.jpg)

![Snow Workshop — constructor](media/showcase-v1.33.3/snow-constructor-desktop.jpg)

</details>

[Seasons](SEASONS.en.md) · [Snow Workshop](WINTER-BLUE.en.md)

## Mobile experience

Responsive cards, bottom navigation, scrollable tabs and compact or full-screen dialogs. LuCI can be added to the phone home screen.

![Mobile experience](media/showcase-v1.33.3/mobile-triptych.jpg)

<details>
<summary>More examples</summary>

<p align="center">
  <img src="media/showcase-v1.33.3/devices-list-mobile.jpg" width="30%" alt="Mobile experience">
  <img src="media/showcase-v1.33.3/monitor-overview-mobile.jpg" width="30%" alt="Mobile experience">
  <img src="media/showcase-v1.33.3/monitor-tg-mobile.jpg" width="30%" alt="Mobile experience">
</p>

</details>

## Stock LuCI pages

Standard pages use Nightfall styling and retain LuCI’s original logic. Examples: System, DNS and Wireless; the labels follow the installed LuCI translations.

![LuCI System · macOS](media/showcase-v1.33.3/luci-system-system.jpg)

<details>
<summary>More examples</summary>

![LuCI DNS · Liquid Glass](media/showcase-v1.33.3/luci-network-dns.jpg)

![LuCI Wireless · Liquid Glass](media/showcase-v1.33.3/luci-network-wireless.jpg)

</details>

## Installation and maintenance

Signed TAR installation and updates, compatibility checks and rollback, backup, Lite mode and external history storage. APK-to-TAR is a separate migration path, not an upgrade of all OpenWrt packages.

[README.en.md](../README.en.md) · [Complete feature reference](FEATURES.en.md) · [APK → TAR](PACKAGED-INSTALLS.en.md) · [Backup](backup-restore.en.md) · [Traffic / IPv6 / RAM](traffic-accounting.en.md) · [WDS](native-wds.md) · [FAQ](../FAQ.en.md)

### Vice Coast · new preset

Actual Nightfall frontend on an isolated fixture with synthetic telemetry and original scenery.

[Dark](media/vice-coast/overview-dark.jpg) · [Light](media/vice-coast/overview-light.jpg) · [Mobile](media/vice-coast/mobile-dark.jpg)

## Advanced personalization (v1.34.0)

12 Current tile shapes, three presentations (trends, instruments, list), and an independent phone appearance. New shapes include circles, ovals, capsules and organic outlines; winter snow caps follow their outlines. Metric groups (network, resources, system), shares among displayed clients only for the day, a “Needs attention” filter and the time since the last reading, compact header indicators (phone separately), customization of Overview actions (four standard plus QR/board) and the separate vertical Monitor menu (eight standard actions), safe report preview without names, addresses or raw JSON. All optional; original display and dangerous-action confirmations are preserved.

On the same page, switch tabs from an underline to segments, then restore the theme setting. To compare a seasonal background with a quiet view, pause it under More: charts keep updating, and resuming immediately restores the background.

**New sign-in customization.** The gear on the sign-in screen opens local appearance controls: five style choices, three layouts, ten clock and card appearances, calendar, backgrounds and effects. On phones, the wide summary appears above the form. The original layout remains the default. Shared settings require administrator sign-in; appearance options cannot bypass the server-side LAN-only/disabled summary policy. See [the feature reference](FEATURES.en.md).

Consistent outline SVG icons indicate status and disclosure in Overview, Devices, Resource Monitor and Personalization. Status remains distinguishable by glyph and text, not color alone; keyboard operation and high-contrast mode are retained.
