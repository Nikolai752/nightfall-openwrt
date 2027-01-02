# Complete feature reference · Nightfall

[README.en.md](../README.en.md) · [Nightfall showcase](SHOWCASE.en.md) · [Русский](FEATURES.md) · [English](FEATURES.en.md) · [简体中文](FEATURES.zh-CN.md)

**Simplified Chinese in LuCI.** [Version 1.32.2](../CHANGELOG.md) fixes Russian labels in the self-monitoring widget, measurement units and diagnostics. After updating, sign in to LuCI again and press `Ctrl+F5`.

**Official project channels:** Project Telegram next to Personalization opens release news and the community. These public links are separate from router bot settings.

Single-choice Nightfall settings such as Tab style open a menu in the current theme. The check mark identifies the saved choice; the outline follows the active row. Enter applies the choice and Escape keeps the original. Other LuCI pages retain their own controls, and the custom-color dialog remains the system picker.

## Features

**Theme**
- Windows 11 (Mica, cards), Liquid Glass (translucent blurred materials), macOS (frosted surfaces), Android · Material and Android 17 Glass. Shared palettes, fonts and radii apply to cards, forms, tables and dialogs in LuCI, Resource Monitor and Devices.
- **Icons:** the existing 30 presets retain their base-style icons (thin strokes for Windows 11, coloured outlines for Liquid Glass, coloured tiles for macOS). The two Android presets have their own Material icon treatment and preserve the user-selected icon mode when switching: outline, gradient or large.
- **Android 17 (v1.34.0):** Personalization → Theme offers two independent presets inspired by Material 3 Expressive. Tonal surfaces, active pill controls, expressive typography, dynamic shades from a local accent colour and four colour-intensity levels: natural, soft, bright and bold. This is a local Nightfall palette, not Android system wallpaper colour extraction. Android · Material is solid; Android 17 Glass uses real blur (26 px by default), adjustable density and automatic, light or dark tone. Switching glass off makes surfaces opaque. Stock LuCI dialogs retain their actions, responsive layout, cancellation and keyboard focus return. [Screenshots](SHOWCASE.en.md#android-17).
- **Android tiles.** All 12 Now metrics share the same base surface; Internet and WAN traffic do not get a permanent tint. Set the accent in Personalization → Theme using an accent swatch or a custom color. It affects accents and the selected tab without replacing status colors. In Android 17 Glass, both the panels and the nested WAN box let the blurred backdrop show through. The WAN box does not apply a second blur. Soft tonal arcs appear only on the built-in Material background, not over wallpapers or seasons. Android · Material stays opaque.
- **Liquid Glass (v1.33.6):** independent Monitor buttons and floating menus use one blur layer; controls nested in Overview, Seasons and Snow Workshop use accent tint without a second filter. Menus and search follow the glass tone and density; from 0 to 8 px of blur floating panels are opaque, and the contrast floor fades continuously up to 20 px. What’s new keeps a solid surface at every blur setting; Glass-off buttons and panels are opaque.
- **Chart controls:** 1 / 1.6 / 2.6 px are the three line thicknesses. Saved grid, moving highlight, Overview tile rings and load-colour switches now display the correct state. 100% glass opacity means the default material density, not complete opacity. Automatic animation suppression can activate on a device reporting 2 GB of memory or less or two logical cores or fewer; system reduced-motion takes precedence.
- Light and dark modes, switching automatically by system setting or by schedule.
- 12 accent colors plus a custom color.
- **33 one-tap presets**, for example: Android · Material, Android 17 Glass, Nord, Dracula, Tokyo Night, Gruvbox, Catppuccin, Rosé Pine, OLED, Terminal, Paper, plus Night, Aurora, Graphite and Sakura.
- **33 background options** (including Auto and four seasons), for example Material, Mica, dots, grid, stars, aurora, waves, Mesh, Particles, Neon, Sunset, Ocean, Snow, Rain, Time of day and Weather (the background follows the weather where you are; data comes from Open-Meteo or wttr.in straight from your browser, no key needed; a VPN on the device may be required in some countries). Animated "constellations".
- **Vice Coast:** a separate Liquid Glass preset with original static tropical-coast artwork, coral-pink download and turquoise upload colours in the default chart palette. Light/dark mode, forced tone, Glass off and seasonal backgrounds remain available. The scene can also be chosen independently under Appearance → Backgrounds → Worlds and fantasy or under Login; no external network requests are needed. With automatic tint in light mode, the cards pick up rosy lilac tones from the sunset. The dark palette is unchanged.
- **Four seasons:** a shared lake, time of day, weather, wildlife and interactivity; Snow Workshop with gallery and constructor. [Guide, screenshots and controls](SEASONS.en.md).
- **Charts:** area, line, bars, steps; 10 palettes, line width, grid, load-based line colour (green, yellow, red), a running glint, smooth number counters. Memory and storage bars are coloured by level.
- Animations: smooth page changes, a pulsing "Online" dot, a ripple on buttons (all can be turned off in Personalisation).
- The Personalization menu has five tabs: Theme, Appearance, Login, Overview, More. Main preferences sync to the router after login and follow you across browsers; background favourites and Snow Workshop favourites/custom designs stay local.
- **Navigation (v1.33.5):** collapsible menu and quick theme toggle. Wide screens with the sidebar expanded retain the familiar search field; in the collapsed sidebar select the magnifier, and on phones open the top menu and tap its search field. `Ctrl+K` / `Cmd+K` or `/` when not typing in a field open search (or focus the regular field). Arrow keys select a result, Enter or a tap opens the page, and Escape closes search or clears the regular field. Results show their sections; search runs locally and covers only the available pages in the current LuCI menu, without contacting external services. Action menus and dialogs follow the selected style and tone, including Glass-off mode.
- Stock Overview Wi-Fi radio cards adapt to the available space: two columns when they fit and one on narrow screens, with long names wrapping.
- The v1.33.6 What’s new dialog separates versions, adapts headings and lists to the phone screen, and renders allowed HTTPS links to github.com and t.me; other links are displayed as text, while the existing bold and inline-code formatting is retained.
- Mobile layout: bottom section bar, settings shown as cards, a compact one-row "Apply / Save / Reset" bar that adapts to the phone screen. Dropdowns fit the available space and empty tables are centered.
- **Liquid Glass forms (v1.33.2):** an open dropdown in a standard LuCI form stays above the save bar, including DNS settings. The normal stacking order returns on close. [Troubleshooting](../FAQ.en.md).
- Lock-screen style login page with a router summary (shown to local-network clients only).
- Can be added to a phone home screen as an app. Main appearance preferences saved to the router after login survive switching browsers.
- A "System → Nightfall: all elements" page with every button, form, table and notification, to check the look quickly on phone and desktop.

**Overview**
- "Now" strip: internet, WAN traffic, CPU, temperature, memory. Tiles expand into charts or details for an hour, a day, a week, a month or three months, depending on the metric.
- Cards: router health, Wi-Fi clients and signal level, event feed, top devices by traffic, **traffic by application**, quick actions. Cards can be dragged, pinned and hidden; on wide screens they use two columns.
- **Wi-Fi now:** select a repeater name for its clients, or a device’s avatar for its history. Pick a signal sample from the past hour or a traffic bar from the past 24 hours to read the time and values; download and upload are separate. A confirmed WDS peer may show the backhaul signal; the downstream client’s own RSSI is unknown without its repeater measurements. [WDS measurement boundary](native-wds.md). Charts refresh only while the panel is open.
- Expand a row in LuCI’s Associated Stations list for details. On phones, active DHCP and DHCPv6 leases show addresses and expiry without rows of empty fields. The Network → Wireless and DHCP configuration pages are unchanged.

**Resource Monitor** (Status → Resource Monitor)
- 13 tabs: Overview, Network, Wi‑Fi, Devices, Traffic, Programs, Services, Diagnostics, Security, Log, History, TG Bot, Settings.
- **Wi‑Fi:** clients, link quality, channel congestion and a channel recommendation. On phones, select a compact client row to see its signal chart in dBm. Select a point to read the time; gaps mean no data and points older than one hour are five-minute averages. Restart Wi-Fi is still in Actions and requires confirmation. Channel recommendations are withheld for an interface when scanning fails or returns incomplete data.
- **Devices:** "Internet access" (block, limits, per-day schedule, groups) and per-device traffic.
- **Calmer Overview**: a verdict line on top, details on demand, card dragging only in "View → Edit layout".
- **Memory by program over time** with possible-leak flags (Programs tab) and pinned entries in the Log.
- **Who is home** and **unusual activity** in Devices; per-hop loss, a bufferbloat test and a check history in Diagnostics; WAN address with CGNAT detection in Network.
- **Wi‑Fi extras:** 2.4/5 GHz comparison, recommendations for weak signal and frequent disconnects, a client join/leave journal.
- **Settings checks** in Security (root password, Wi‑Fi encryption, SSH password login, HTTPS for LuCI), a period picker and CSV export in Log, and a per-service log button in Services.
- **Blocking offenders:** in Security a "Close for 24 h" button next to noisy addresses (nft table `nightfall_ban`, cleared on router reboot), a list of closed addresses with an "Open" button; the bot reports bursts of failed logins in Telegram (`TG_SEC`).
- **Router log:** search and filter `logread` entries in the Log tab. Select an entry to show details on the right in a wide view or below the row in a narrow one. Use the close button, or press Esc while focus is inside the entry. Grouping repeats does not merge the individual filtered entries in copied text or CSV.
- **DNS Observer in the system log:** startup, the map path and final counters are logged at `info`; a missing LAN interface is a `warn`, and observer startup errors remain `err`.
- **DNS statistics** in Network (needs `dhcp.@dnsmasq[0].logqueries=1`) and a **device card** opened by clicking a row in Devices.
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

**Look.** Windows 11, Liquid Glass, macOS and two Android variants, one-tap presets (Night, Aurora, Graphite, Sakura), a **custom theme editor** (colours, corner radius, font, shadows; share a theme as a text code NF1:…), chart styles (area, line, bars, steps, 10 palettes), line icons for devices and apps. Overview cards can be dragged and **resized by their corner**. The login screen offers time-of-day, rain, sunset, animations and **your own photo** (kept on the router in `/etc/nightfall-bg.json`).

**Devices and groups** (standalone Status → Devices page)
- Start with the list: search by name, IP or MAC and filter by group. Switch to Map for a schematic view instead of the list; it also includes devices with an active block. Both views open the same device panel without pushing the list down.
- Connection, IP and MAC have separate cards at the top, followed by current download/upload rates and today’s totals. Speed and seven-day traffic charts are side by side in wide windows and stacked in narrow windows. The usage bar appears only when a quota is configured. The top chart shows the accounted Internet rates of LAN/VLAN clients (IPv4 and IPv6) over the last three minutes. Collector keeps only timestamps, intervals and aggregate RX/TX in router RAM even when LuCI is closed; no addresses or names are retained. The total may exceed the old summary of current IPv4 rows in the device list. Gaps stay unfilled; stopping Collector leaves no fresh data and restarting it begins a new window. Flow offloading can make accounting incomplete. It is not WAN port speed; each device’s live chart accumulates while the page is open. The new aggregate (up to 64 samples) is not stored in the browser, USB or flash. [What the chart measures](traffic-accounting.en.md#three-minutes-of-client-speed). Expand Name and group to edit the name, icon or group, or Access and schedule for blocking, schedules and quotas. Wi-Fi and observed LAN ports are shown only when supported by data. An unknown connection does not mean a wired client.
- Groups ("Kids", "Guests", "Smart home"): rules apply to every device of a group at once: block, "from … to …" schedule, a daily quota for each. Groups can also be controlled from the bot.

**Internet access**
- A card on the Overview page and bot buttons: cut a device off the internet manually, on a schedule (for example a child's tablet from 23:00 to 07:00) or by a daily traffic quota. A block log is kept.
- Overview and Resource Monitor → Devices show LAN presence and internet access separately. An online device may still be blocked. Allowed means Nightfall permits access, without testing connectivity. Blocked shows active restrictions. With rules also includes scheduled windows and quotas inherited from groups. Expand a row for details and actions. Wide Monitor cards also show quick actions. Schedules use router time.

**Login screen**
- The three summary cards (internet, current speed, speed test, uptime, firmware, temperature, load, memory, device count) are chosen in Personalization → Login → Cards on login. You can also upload your own picture instead of the logo. The summary is shown on the local network only.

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

With application accounting enabled in full mode, Nightfall automatically checks for a local DNS map from **Steer 2.7.0 or later**. Services can share one VPN channel. [Check imports and interpret the counters](steer-dns-map.en.md).

### Traffic by application

**Custom rules.** In Unrecognized, select ＋ Rule next to a domain. Choose an application or enter a name and icon. Use My rules to add addresses, disable or delete a rule. [Examples and limitations](traffic-accounting.en.md).

The "Traffic by application" card on the Overview page shows how much YouTube, Telegram, Netflix and other services downloaded (today, 7 and 30 days, in total or per device). Under "Other" you see the heaviest unrecognised domains.

It is switched on with the button in the card: the theme enables the dnsmasq DNS log (`/tmp/nightfall-dns.log`, in RAM, up to 1 MB) and conntrack counters, and the router matches connection addresses to names from DNS queries. Switching it off restores the previous dnsmasq settings. Built-in rules live in `/usr/share/nightfall/apps.list`; add your own to `/etc/nightfall-apps.list` as `Name|domains separated by spaces|IP prefixes` (checked first).

For exact TCP and UDP destinations, add an optional fourth field to `/etc/nightfall-apps.list`, for example `Remote|||192.0.2.5/tcp/8443 2001:db8::5/udp/8443`.

**How apps are identified.** In full mode (`APPS=1`, `LITE=0`), DNS Observer on AArch64 also sees ordinary LAN DNS replies. Nightfall can associate DNS over IPv6 with IPv4 downloads from the same device. Behind a repeater, DHCPv6 or DAD and MLDv2 messages can identify a new temporary IPv6 address. A shared repeater MAC alone is insufficient.

**Reading the card.** The top row shows Collector, DNS Observer and today’s VPN / Direct accounting status. The route and app are identified separately. Router VPN traffic can be classified when DNS and destinations are visible. A VPN on the client can hide both. Passive observation cannot read names inside DoH, DoT or DoQ. Flow Offloading may lower counters.

[Check traffic and IPv6 rotation](traffic-accounting.en.md) · [DNS Observer map formats](dns-observer.md) · [FAQ](../FAQ.en.md)

### Additional monitoring features

The ⚡ Actions button next to Pause is available on every Resource Monitor tab. On phones the panel opens at the bottom. Refresh data runs one poll even while paused. Check internet opens diagnostics for the gateway, internet connection and DNS.

Restart Wi-Fi or networking on the corresponding tab, wake a device under Devices, copy or download a report under Diagnostics, or reboot the router under Settings. Restarts and reboots require confirmation.

**Fan sensors.** Status → Overview shows PWM and RPM when the driver exports them. The monitor graphs five minutes of PWM history. Select the sensor source in settings. [Fan settings and alerts](fan-monitoring.en.md).

**TG Bot.** Open TG Bot in Resource Monitor to see API latency and bot availability over the past day. Select a metric for details. Open Connection details or Notifications to edit settings.

**Telegram over VPN.** Check Telegram API access through the intended exit, including Steer. A successful API request cannot confirm delivery to a chat. [Exit checks](TELEGRAM-VPN-COMPATIBILITY.en.md). VPN mode requires full `ip-full`; if missing, open TG Bot → System components for Telegram and select Fix components. Compatibility has been verified with Steer 2.5.0 and 2.7.0.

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

**Confirming changes.** If the router cannot confirm a rule change, check the device on the Internet access card. [How to retry](../FAQ.en.md#access-and-retries).

**Quotas and log.** In the "Internet access" card (the ⏰ button on a device) you can set a daily traffic quota: when the device downloads more, its internet is cut until the end of the day and Telegram sends a "Restore for today" button. "Restore" also works for schedules: the rule is skipped until the end of the day. The log shows who was blocked, when and why (`/etc/nightfall-block.log`).

**New device** messages arrive in Telegram with "It's mine" and "Block" buttons.

**Groups in the bot.** The "Block" section has a "👥 Groups" button: tapping a group cuts the internet for all its devices or restores it (🟢 working, 🔴 blocked, ⏰ schedule, 📉 quota). Groups are created on the Devices page. A single device can still be restored from its card, but if the group was blocked by hand, restore the group first. Files: `/etc/nightfall-devices.list` (names, icons, groups) and `/etc/nightfall-groups.list` (group rules); both are part of the backup.

**Backup and restore.** The "Backup" button creates a verified archive, keeps a local copy on the router, and sends the archive as a separate Telegram file. Tap **"Check and restore"** below that file: the bot validates the archive and displays its contents. Only then does it show a separate **"Restore settings"** confirmation (valid for 5 minutes) and a Cancel button. On success, the bot reports the result and restarts the collector and itself. OpenWrt network settings are not included. `TG_TOKEN` and `TG_PROXY` are not stored in the archive; the current values are preserved from the router's existing configuration. Do not extract the archive manually over `/` or `/etc`. See the [backup and restore guide](backup-restore.en.md).

**Reboot** from the bot asks for confirmation with a button.

**Daily report.** Set "Daily report, time" in the settings (for example `21:00`): at that time you get the day's traffic, top devices and applications, warnings and peak temperature. Empty = off.

Requires **curl** (`apk add curl`). If `api.telegram.org` is blocked, set a "Telegram proxy" (for example `socks5h://127.0.0.1:1080`) or a "VPN interface" (for example `wg0`) and Telegram requests will go through it. Known devices are kept in `/etc/nightfall-known.list`; phones using a random Wi-Fi address may look new. The bot token is stored in `/etc/nightfall-monitor.conf` (mode 600) and is never shown in the interface.

### Advanced personalization (v1.34.0)

12 Current tile shapes, three presentations (trends, instruments, list), and an independent phone appearance. New shapes include circles, ovals, capsules and organic outlines; winter snow caps follow their outlines. Metric groups (network, resources, system), each displayed client’s share of their combined daily traffic, a “Needs attention” filter and the time since the last reading, compact header indicators (phone separately), customization of Overview actions (four standard plus QR/board) and the separate vertical Monitor menu (eight standard actions), safe report preview without names, addresses or raw JSON. All optional; original display and dangerous-action confirmations are preserved.

- **Theme → Scheduled styles.** Assign separate day and night presets when the schedule is enabled. Current theme retains the original light/dark switch; scheduling never overwrites the manual profile. The optional background accent uses a built-in palette, not image analysis or network requests.
- **Appearance → Menus and cards.** Menu and card opacity are independent: theme default, 70%, 85% or 100%. Here 100% hides the backdrop completely; select the theme default to restore ordinary glass. This is separate from Glass density, where 100% means the preset’s normal density. Surfaces stay opaque when glass is off. Expanded desktop menu width: theme default, 240 or 344 px. Native LuCI and monitor tabs can use the theme style, an underline or segments. Underline draws a single accent line under the current tab. Segments use the theme accent and follow its material: translucent for glass, opaque otherwise. Status shapes and labels distinguish states without relying on color.
- **Appearance → My shortcuts.** Pick up to five pages from the current authorized LuCI menu; shortcuts also appear in the phone menu. Collapsed shortcuts use page icons instead of numbers; the page name is available on hover or keyboard focus. Favorites stay in the browser, not in the router’s public preferences. Importing an exported JSON profile discards inaccessible routes.
- **More → Pause decorative effects.** Stops the background renderer until resumed or the page reloads, without stopping charts or monitoring. Spring petals and autumn leaves have independent density and wind controls (0–100%); 100% keeps the original effect. Weather and snow physics are unchanged.
- **Settings on the sign-in page.** Open the gear to select the theme default, Windows 11 Fluent, macOS, Android Material or GNOME, with the original, wide or compact layout. In the wide layout, position the summary left, right or above the form; phones use the top position automatically. Choices apply immediately and stay in the current browser. The original screen and clock size remain the defaults.
- **Clocks and cards.** Ten clock faces (default, analog, flip, Expressive, minimal, stacked, segmented, seconds arc, dual time zones and outline), browser/12/24-hour formatting, size and accent, plus a calendar tile. Ten card appearances; each of the three slots can show one of nine existing metrics (internet, current speed, speed test, uptime, firmware, temperature, CPU, memory, device count) or be empty. New styles expose no additional pre-sign-in data. With the calendar on, the date appears once, on its own tile, in the chosen time zone. Switching it off returns the date to the clock. The sign-in card keeps its width and height during submission, including the wide two-column layout. All six season buttons have the same size, with three columns on wide screens and two on narrow screens. In the sign-in gear, optional seconds can follow the clock face, use digits, or use an arc. They are off by default. The existing seconds-arc face retains its own arc and never draws a second one. This choice is saved only in the current browser.
- In the gear, the selected option has an inner outline separate from the outer keyboard focus ring. On short screens you can scroll past a large clock to the submit button. The glass form keeps a minimum density for legible field labels on dark wallpaper.
- **Background and effects.** Independent background, season and animation, particle intensity, dimming and blurring for the previously saved photo, soft appearance and No effects. Animations stop when the system requests reduced motion. Photo and logo uploads or removals still require sign-in. Optional title and greeting are plain text, not HTML.
- **Privacy and shared settings.** After signing in with the required permission, open Personalization → Login → Shared sign-in settings: Local network only or Summary disabled, plus separate shared appearance defaults. Until the first explicit save, legacy behavior is preserved (metrics are LAN-only; the system hostname and model could be shown outside LAN). After explicitly saving LAN-only, the system hostname, model and metrics are limited to local clients; disabling the summary omits them for everyone. A damaged policy fails closed. Administrator-entered shared titles and greetings are public text: do not include personal data.
- Shared settings are written only after explicit saving in the authenticated editor and never automatically import local choices. They are stored separately from theme preferences on the router, retained by normal uninstall and in sysupgrade backups. Ordinary Monitor backup excludes this file, and restoring a Monitor backup cannot change the policy. Local appearance choices override shared visual defaults but cannot override the server-side privacy policy. Restore administrator defaults resets this browser only.
- **Downgrade:** the new signed installer does not install an archive without policy support when Summary disabled is saved or the policy is damaged. For an intentional downgrade, sign in and explicitly save Local network only; if the policy file is damaged, restore it from a sysupgrade backup. An older interface may expose hostname and model outside LAN again. Do not delete the policy file to bypass the safeguard.

### Charts and analysis

**Personalization → Appearance → Charts** selects the main chart: area, line, bars, steps, points or line with points. Six additional switches are off by default and do not replace this selection.

An enabled view appears only in compatible Overview details: **min–max range** for CPU, memory, temperature, connections and loss; **heat strip** and **distribution** for CPU and memory; **load zones** for CPU, memory and temperature; **two WAN directions** for WAN; **speed versus latency** for WAN and ping. You can return to the main chart within the details dialog. The views reuse the recorded history and never turn missing readings into zeros. If a previous profile selected a specialty as its main style, it becomes an enabled switch on upgrade and the main style returns to area. Additional palettes are Contrast, Forest and stone, Jewel tones, Solarized, Ink and copper, Terminal and CMYK. They change series colors without changing the meaning of status indicators.

In the mini status bar and on Now tiles, “Last reading” tells you how old the measurement is, not when the page refreshed. If no fresh data is available, the mini bar says so instead of displaying an old number.

Under **Personalization → Overview**, users may enable WAN/ping comparison, time interval selection, comparison with the immediately preceding interval of equal duration, and log event markers independently. The additional tools are disabled by default; interval comparison requires interval selection. History availability depends on the records actually retained and the collector's sampling interval; aggregated records are not raw peaks. No additional daemon or background polling is required.

Details open in the centered dialog by default. On wide screens (1250 px and above), the optional right-side details panel may be enabled; phones retain the standard centered dialog.

Behind a reverse proxy, Local network only evaluates the source address visible to LuCI, not the client’s physical location. Select Summary disabled to prevent any pre-sign-in telemetry regardless of address.

Shared sign-in settings have four groups: Appearance, Clocks, Cards, Background and effects; privacy is separate. Each field’s Inherit / Set toggle distinguishes inheritance from an explicit value. Cancel makes no write; Save sends only changed values with the current revision.

Consistent outline SVG icons indicate status and disclosure in Overview, Devices, Resource Monitor and Personalization. Status remains distinguishable by glyph and text, not color alone; keyboard operation and high-contrast mode are retained.

**Overview → Tile readings.** “Time since the last reading” adds a label such as “Last reading: 24 s ago” under the value. It refers to the measurement, not the last page refresh. Old readings are marked “out of date”; missing readings show “No reliable data”. Stock tiles reserve the space needed for the label so changes in reading time do not shift cards. Turning it off restores the original layout. Enabling the filter adds a “Needs attention” button. Tiles stay visible until you select it.

In List view, each reading gets a row with a theme icon. Only readings with existing history show a mini chart. Click a row, or press Enter or Space, to open the same details as the ordinary tile.

Filtering keeps the remaining tiles at their normal width. The comparison chart gives speed and ping separate scales; a missing ping is not plotted as zero. The client list preserves exact shares even when the percentage cannot fit in a colored segment.
