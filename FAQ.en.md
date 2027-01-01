# FAQ: common issues and solutions

[Русский](FAQ.md) | **English** | [简体中文](FAQ.zh-CN.md) | [Back to README](README.en.md)

This page collects questions reported in [Issues](https://github.com/Nikolai752/nightfall-openwrt/issues) and their solutions. If your problem is not listed, see [How to report an issue](#how-to-report-an-issue).

> The project's main hardware test configuration is **Cudy WR3000U-256MB 1.0 (WR3000U v1) running OpenWrt 25.12.6**. Previous test builds were used on this device to check the collector, Telegram bot and notifications, device and application statistics, USB history persistence, and backup creation and restoration. This does not constitute full hardware certification of every v1.30.0 component. Nightfall is not limited to Cudy devices, but hardware compatibility with other models has not yet been confirmed.

The [v1.31.0 notes](docs/audit-v1.31.0.md#english) explain how IP reassignment affects traffic totals, how Telegram acknowledges daily reports, and which actions are available to read-only users.

Connected an extender through transparent WDS? The [native WDS guide](docs/native-wds.md) explains why Nightfall shows downstream devices while the stock wireless association list labels only the connected radio peer. Client signal measurements remain on the extender.

## How do I restore LuCI access if ubus is unavailable?

When LuCI cannot connect to the system bus, Nightfall v1.34.0 returns HTTP 503 on opening the sign-in page. Earlier builds may show `left-hand side expression is null` in `runtime.uc`. That error can have other causes. Keep the current SSH session open and run `ubus -t 3 list system` and `ubus -t 3 list session`. Expect `system` and `session`.

If both commands return `Failed to connect to ubus`, postpone installation or rollback. Switching themes cannot restore the connection. Leave the socket intact. If you have physical access and no update is running, save any files you need from `/tmp` and reboot normally. Then repeat the checks and open LuCI again.

## How do I test the new themes and hide the pre-login summary in v1.34.0?

Select Vice Coast and check the panorama offline. Switch to Android 17 Glass and turn glass off. Cards should become opaque. If the preset changes on its own, check the day and night schedule.

The sign-in gear only changes this browser. To hide data for everyone, sign in as an administrator, open the editor for all devices under Personalization → Login, disable the summary and save. Open a private window on the LAN and check that the router name and metrics are absent before sign-in. Back up and check the summary policy before downgrading. Keep the installer safeguards in place.

## Where are the official Telegram channels?

Starting with v1.33.5, open Project Telegram next to Personalization. In the collapsed sidebar it is the paper-plane icon; on phones, open the top menu first. Select [News and releases](https://t.me/nightfall_openwrt) or [Community and support](https://t.me/nightfall_openwrt_community). The public links require no bot setup or token.

## How do I open Seasons and restore snowfall?

Open **Personalization → Appearance → Seasons → Winter → Interactive snow**. Set snowfall intensity above zero and enable Interactivity for snowman building and reactions. If cards are dark but the landscape is daytime, set Time of day to Follow theme. Use 200% for a deep bottom snowbank; card-top snow does not get the extra depth, and the bottom bank remains a continuous foreground layer. If snow hides a label, sweep it away with the pointer; native buttons and links still work. On phones, lower the snow depth if needed. The gallery and constructor are in Snow Workshop. Reduced motion or disabled animation leaves a static frame. After upgrading, sign in again and press Ctrl+F5 (reopen the page or web app on phones). [Snow Workshop](docs/WINTER-BLUE.en.md) · [Four seasons](docs/SEASONS.en.md)

## Contents

- [Installation and updates](#installation-and-updates)
- [Telegram](#telegram)
- [Theme appearance and settings](#theme-appearance-and-settings)
- [Devices and Internet access](#devices-and-internet-access)
- [Traffic and charts](#traffic-and-charts)
- [Performance](#performance)
- [How to report an issue](#how-to-report-an-issue)

---

## Installation and updates

### What is the current Nightfall version, and what has been tested?
See the [latest stable release](https://github.com/Nikolai752/nightfall-openwrt/releases/latest) for the current version. Full CI, building the archive and verifying its signature are part of the [release process](docs/release-process.en.md). These checks cover the build and automated tests; they do not replace testing every feature on physical hardware. The project's primary hardware-test reference is **Cudy WR3000U-256MB 1.0 (WR3000U v1) running OpenWrt 25.12.6**; earlier test builds on it covered the collector, Telegram bot and notifications, device and application statistics, USB history persistence, and backups. Compatibility with other router models has not been separately confirmed.

### How do I install or update the theme?
The easiest way is to use the **Update available** button in the theme (the archive's SHA-256 checksum and signature are verified; the previous files are restored if an error occurs). From the router's command line:

~~~sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
~~~

The script detects the latest version and finishes with a message such as **Installed version X (was Y)**. To check versions without installing: **... | sh -s -- --check**. To install a specific published version: **... | sh -s -- --version vX.Y.Z** (replace this with an existing release tag). After installation, select the theme under **System → System → Language and Style** (or add **--activate** to the command).

### How can I preview a translation without installing or changing LuCI settings?
Download and verify the [installer of the selected published release](docs/PACKAGED-INSTALLS.en.md). Run `sh install-update.sh --help --lang en` for English or `sh install-update.sh --help --lang zh-cn` for Simplified Chinese. The option applies to this run only. If neither LuCI nor the SSH environment specifies a supported language, the installer uses Russian.

### Why is the TAR update refused on a packaged installation?
The regular updater checks installed package names and stops on a conflict to avoid overwriting packaged files. Do not remove packages by hand. Since 1.32.0, APK users can [migrate to TAR over SSH](docs/PACKAGED-INSTALLS.en.md). For opkg, use the builder’s feed or a new firmware image.

### How do I recover after losing SSH during migration?
Check `/etc/nightfall-migrate/state` and `/etc/nightfall-migrate/mode`. If the installer has stopped in `MUTATING`, run `sh install-update.sh --resume` for `forward` or `sh /etc/nightfall-migrate/rollback.sh` for `rollback`. `DONE` means migration finished. Never delete the lock manually.

### Why do some labels stay in Russian when I select Simplified Chinese?
Before v1.32.2, extra spaces in translation keys prevented LuCI from finding some messages. For example, “Активные компоненты” appeared instead of “活动组件”. Update Nightfall to v1.32.2 or later, sign in to LuCI again and press `Ctrl+F5`. On a phone, close and reopen the page. The `--lang zh-cn` option only affects the SSH installer.

### How do I enable the Simplified Chinese interface?
Nightfall v1.30.1 extends **zh_Hans** translations for the theme and Resource Monitor to backend-generated UI messages, including updater progress, backup and restore output, network diagnostics, configuration errors, Telegram messages, access-block reasons, and Wake-on-LAN errors. After installing or updating, open **System → System → Language and Style** and select **简体中文 (Simplified Chinese)**. The installer registers **zh_cn** as an available language, but does not switch the interface automatically. Translations for standard LuCI pages depend on the LuCI language packages installed on the router.

Starting with v1.31.2, known blocking replies are localized when actions are taken in Devices, Overview and Resource Monitor. This change does not translate SSH or Telegram output.

v1.31.3 fixes installer messages on stock BusyBox and expands Simplified Chinese translations for signed-update errors in LuCI.

### The installer installed an old version (for example, 1.0.9)
This was the behavior of **install-update.sh** before v1.16.3: if an old **nightfall-root.tar.gz** from a previous manual installation was left in **/tmp**, the script could use it instead of downloading a fresh archive. The current script ignores old files in **/tmp** when run through **... | sh** and checks the version before and after installation. If you are using an old installer, remove the old archive first and run the command again:

~~~sh
rm -f /tmp/nightfall-root.tar.gz /tmp/nightfall-root_tar.gz
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
~~~

If the installed version is still incorrect, attach the installer's output to an Issue.

### How can I update when the router cannot reach GitHub?

Copy all five assets from the same [stable release](https://github.com/Nikolai752/nightfall-openwrt/releases/latest) to `/tmp`, including the installer and its signature. For mirror installation use the command in a trusted copy of the [README](README.en.md).
```sh
cd /tmp &&
usign -V -m install-update.sh -p /etc/nightfall-release.pub -x install-update.sh.sig &&
sha256sum -c nightfall-root.tar.gz.sha256 &&
usign -V -m nightfall-root.tar.gz -p /etc/nightfall-release.pub -x /tmp/nightfall-root.tar.gz.sig &&
sh /tmp/install-update.sh --file /tmp/nightfall-root.tar.gz
```
Verify both checksum and signature before running the installer. If `usign` is missing, the public key is unavailable, or verification fails, stop. Do not manually extract the archive into the filesystem root.

### "Failed to download the archive" during installation
Check the router's Internet connection (**ping -c1 github.com**) and HTTPS support: run **apk add curl ca-bundle**, then try again. If the router has no Internet access, download **nightfall-root.tar.gz** to your computer and install it manually (see [Installation in the README](README.en.md#installation)).

### The "Resource Monitor" menu item is missing after installation
Log out of LuCI and log back in: permissions and menu entries are read when you sign in. If the item is still missing, run these commands on the router:

~~~sh
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
/etc/init.d/rpcd reload
~~~

Then sign in to LuCI again.

### How do I restore the default theme or uninstall Nightfall?
Run this over SSH on the router:

~~~sh
wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/uninstall.sh | sh
~~~

The script restores the default theme and removes everything belonging to Nightfall: the theme, monitor, bot, menu entries (including **Nightfall: all elements**), permissions, and cache. Your settings in **/etc/nightfall-*** are preserved. To restore only the default theme without deleting files: **... | sh -s -- --theme-only**. To remove the settings as well: **... | sh -s -- --wipe**. After uninstalling, refresh the browser (**Ctrl+F5**) and sign in to LuCI again.

If uninstall stops while restoring dnsmasq, do not delete `/etc/nightfall-apps.prev` or try to bypass the error with `--wipe`. Look for pending DHCP changes and retry as described in the [traffic accounting guide](docs/traffic-accounting.en.md).

### The "What's New" window did not appear after an update
The window appears after you sign in to LuCI again in the same browser profile, provided a different version had previously been installed and acknowledged. It does not appear after a clean installation. Acknowledgement is stored separately in each browser and on each device. When upgrading from a test build such as **1.27.7-alpha…** to the stable **1.27.7**, older theme versions could treat them as the same version and skip the window; correct prerelease/stable comparison was fixed in **v1.27.8**. Update to that version or newer, sign out of LuCI, and sign in again. If the window still does not appear, check that **/www/luci-static/nightfall/CHANGELOG.md** is accessible in the browser and sign in again.

### The page looks broken after an update
The browser may still be using an old CSS file. Hard-refresh the page (**Ctrl+F5**; on a phone, close and reopen the tab or app).

---

## Telegram

### Will the bot run commands queued during an outage?

If the bot stays running and reconnects within 60 seconds, it processes the queue. After a longer outage it skips the queue and announces that it has reconnected. Send any commands you still need again. The bot always skips the queue on startup.

### The bot reported a rollback or has not delivered an update result. Should I install again?

Not yet. First check `/usr/libexec/nightfall-update status` on the router. `done` means installation finished; `rolledback` means the previous version was restored; `rollback_failed` means automatic recovery did not finish. In the last case, keep the error and do not start another installation blindly. An update in progress has no final result yet. If Telegram is unavailable, the bot retries delivery of the result.

### How do loss, polls and availability history differ?

Loss is the share of Telegram API checks that received no response. Choose one hour, 24 hours or seven days. The latency breakdown shows DNS, connection, TLS and Telegram response times.

Polls groups bot results into 30-minute intervals over 24 hours. A dash in the percentage column means no measurements. Availability history lists outages, their duration and recovery times. To inspect the active exit, open Diagnostics → Route status. To switch exits, open Telegram route and apply the selected exit.

### "Not sent: no permission to run … or /usr/libexec/nightfall-notify was not found" ([#17](https://github.com/Nikolai752/nightfall-openwrt/issues/17), [#85](https://github.com/Nikolai752/nightfall-openwrt/issues/85))
This is a permissions error. Try the following:

1. Update the theme to the latest version (see above).
2. **Log out of LuCI and sign in again.** Permissions are read only at login; without signing in again, the change will not take effect.
3. Make sure **curl** is installed: **apk add curl**.
4. If Telegram is blocked or unreachable on your network, set **Telegram proxy** (for example, **socks5h://127.0.0.1:1080**) or **VPN interface** (for example, **wg0**) in the settings.

If the error persists, attach the output of these commands to the Issue:

~~~sh
ls -l /usr/libexec/nightfall-notify
grep -c nightfall-notify /usr/share/rpcd/acl.d/luci-app-nightfall-monitor.json
cat /etc/openwrt_release | head -3
~~~

The file must exist and be executable (**-rwxr-xr-x**), and the second command must return a number greater than zero.

### The Telegram bot does not start: system components are missing

First open **Resource Monitor → TG Bot → System components for Telegram** and click **Check**. If components are missing, click **Fix components**. Nightfall will install missing packages and create the `nightfall-tg` user if it does not already exist.

VPN mode requires full `ip-full` for route lookups with a mark and UID. On OpenWrt it may be installed at `/usr/libexec/ip-full` without being on PATH; this is normal.

If automatic repair is unavailable or fails, you can install the components manually over SSH. The instructions below are for **Telegram VPN mode**. They do not change VPN, Steer, routing, or firewall rules.

Select the package manager and update its package indexes:

~~~sh
if command -v apk >/dev/null 2>&1; then
    apk update || exit 1
    PKG=apk
elif command -v opkg >/dev/null 2>&1; then
    opkg update || exit 1
    PKG=opkg
else
    echo "Neither apk nor opkg was found"
    exit 1
fi

install_pkg() {
    if [ "$PKG" = apk ]; then
        apk add "$1"
    else
        opkg install "$1"
    fi
}
~~~

Install only packages for commands that are missing:

~~~sh
command -v curl >/dev/null 2>&1 || install_pkg curl || exit 1
[ -x /usr/libexec/ip-full ] || command -v ip-full >/dev/null 2>&1 || install_pkg ip-full || exit 1
command -v su >/dev/null 2>&1 || install_pkg shadow-su || exit 1
command -v chown >/dev/null 2>&1 || install_pkg coreutils-chown || exit 1

if ! id nightfall-tg >/dev/null 2>&1; then
    command -v useradd >/dev/null 2>&1 || install_pkg shadow-useradd || exit 1
fi
~~~

Create the system user **only if it does not already exist**:

~~~sh
if id nightfall-tg >/dev/null 2>&1; then
    echo "nightfall-tg already exists; keeping the existing account unchanged"
else
    useradd -r -M -d /nonexistent -s /bin/sh -U nightfall-tg || exit 1
fi
~~~

Verify the account and required commands:

~~~sh
id nightfall-tg || exit 1
UID_TG="$(id -u nightfall-tg)" || exit 1
case "$UID_TG" in
    ''|*[!0-9]*) echo "Error: UID is not numeric"; exit 1 ;;
esac
[ "$UID_TG" -gt 0 ] && [ "$UID_TG" -lt 65534 ] || {
    echo "Error: invalid UID: $UID_TG"
    exit 1
}

for cmd in curl su chown; do
    command -v "$cmd" || exit 1
done
[ -x /usr/libexec/ip-full ] || command -v ip-full >/dev/null 2>&1 || exit 1

su -s /bin/sh -c 'id' nightfall-tg || exit 1
/etc/init.d/nightfall-collector restart
~~~

For example, `id nightfall-tg` may display the following (the UID is illustrative only):

~~~text
uid=41237(nightfall-tg) gid=41237(nightfall-tg) groups=41237(nightfall-tg)
~~~

On another router, the system assigns the UID automatically and the number may differ. The UID must be in the range **1–65533**. Do not assign it manually or replace an existing account. If the existing user's UID is 0, 65534, 65535, or is not numeric, stop and open an [Issue](https://github.com/Nikolai752/nightfall-openwrt), attaching the output of `id nightfall-tg`. Do not delete the user or manually edit system account files.

After restarting, check the service:

~~~sh
/etc/init.d/nightfall-collector status
logread | grep -Ei 'nightfall|telegram|nightfall-tg' | tail -n 60
~~~

If package installation fails, check OpenWrt repository availability and that the packages match your OpenWrt version and architecture. Do not download random binaries from third-party sites.

### How do I configure the bot?
Open **Resource Monitor → TG Bot → Connection details and Notifications**:

1. In Telegram, create a bot with @BotFather (**/newbot**) and paste its token into the settings.
2. Open your bot in Telegram and press **Start**.
3. Click **Detect chat ID**, then **Send test**.
4. Enable **Send notifications** and save the settings.

To display the bot's buttons, send **/menu** to it. The bot responds only to its owner, identified by your chat ID.

### The "Detect chat ID" button does not find anything
First open your bot in Telegram and press **Start** (or send it any message), then click **Detect chat ID** again. If requests to **api.telegram.org** cannot get through, configure a proxy or VPN interface as described above.

### The live "Status" message is replaced with plain text
Send `/widget` to check the setting, chat type, template and last delivery error. Check **Monitor → TG Bot → Live widgets** and try `/status` in a private chat with the bot. Group, forwarded and inline widgets currently work only on Telegram’s test server. [Telegram widget availability](https://core.telegram.org/bots/widgets#availability)

`INPUT_MEDIA_WIDGET_NOT_ALLOWED` means Telegram declined to send the widget. The code alone does not establish a cause or a date when this may change. In a private chat with widgets enabled, Nightfall then updates one text message every 15 seconds for 2 minutes. Press Stop or open the menu to end updates early. If Telegram accepted the widget but the app shows only the caption, use `/live` to start the same text mode. Each `/status` retries HTML.

A visible card requests data every 6 seconds. Disabling widgets stops the bot from returning fresh readings to earlier cards. The last displayed readings remain in the message. Once you enable widgets again, tap the card or send `/status` for a new one.

### The backup does not contain the Telegram token or proxy
This is intentional: **TG_TOKEN** and **TG_PROXY** are not written to the archive. During restoration, the current values are preserved from the router configuration if they are set. When moving a backup to a new router, enter the token and proxy manually. Do not extract the archive manually over **/etc** or **/**: use the validation and safe restoration procedure in Telegram, or run **/usr/libexec/nightfall-backup list** and **/usr/libexec/nightfall-backup restore**. See the [backup and restore guide (in Russian)](docs/backup-restore.en.md) for details.

### How do I restore a backup from Telegram?
1. Press **Backup** in the bot menu. The archive is sent as a separate message and is also kept in the router's local storage.
2. Under the file, press **Verify and restore**. The bot checks the archive and displays its contents. If validation fails, restoration is not offered.
3. Review the contents and press **Restore settings**. Confirmation is valid for 5 minutes. **Cancel** leaves the current settings unchanged.
4. After a successful restore, the bot reports the result and automatically restarts the collector and Telegram bot.

The archive does not contain OpenWrt network settings. Only Nightfall settings are restored; the current **TG_TOKEN** and **TG_PROXY** values are preserved. If the archive is old or its local file has already been deleted, create a new backup.

---

## Theme appearance and settings

### Why does glass sometimes look opaque, and why is the moving highlight not moving?

In **Personalization → Appearance**, select Liquid Glass, check whether glass is enabled, and set Glass tone and Glass blur. In v1.33.6, floating panels intentionally become solid at 0–8 px so background text cannot interfere with reading. The protective surface fades continuously up to 20 px; the What’s new dialog remains solid. A 100% Glass opacity setting is the standard density, not full opacity. Nested buttons are accent-tinted instead of applying another blur filter.

In the same tab, check Moving highlight along the line, Animations and Disable animations on slower phones. Automatic suppression can also activate on a low-powered computer; the system reduced-motion setting disables highlights independently. Starting with v1.33.6, moving highlight, grid, Overview tile rings and load-colour switches show the saved state after reopening the panel. After installing the published update, sign in again and press Ctrl+F5; reopen the page or web app on phones. [Examples](docs/SHOWCASE.en.md#v1336).

### How do I find a page when the sidebar is collapsed?

Select the magnifier in the sidebar or press **Ctrl+K** (**Cmd+K** on Mac). On a phone, open the top menu and tap its search field. Type a page or section name, then select a result or use the arrow keys and **Enter**. **Esc** closes search. It only finds pages already available in your LuCI menu. This is menu search, not a Wi‑Fi scan. [More about navigation](docs/FEATURES.en.md).

### The save bar covers an open dropdown in Liquid Glass ([#238](https://github.com/Nikolai752/nightfall-openwrt/issues/238))

For example Network → DNS → Logging → Log facility, or Cache → Cache arbitrary resource records. This is a Glass stacking issue, not a DNS service malfunction. Version 1.33.2 corrects the stacking order while the list is open. Update to the signed stable v1.33.2 or newer **once it is published**, sign in to LuCI again and press Ctrl+F5; on a phone, close and reopen the page or web app. Until the update is available, temporarily choose Windows 11 (Mica/Fluent) in Personalization. If the problem persists, include the Nightfall version, browser, theme style, viewport size and specific form field; redact IP/MAC addresses and private details from screenshots.


### Where did the buttons below Overview go?

Open ⚡ Actions in the header. Close the panel with × or Esc. If the old controls remain after updating, reload without cache (Ctrl+F5). Download report saves the same text as Copy diagnostics to `nightfall-diagnostics.txt`. Review it before sharing.

### Theme settings are not synchronized to another browser ([#34](https://github.com/Nikolai752/nightfall-openwrt/issues/34))
Settings are stored on the router and loaded in other browsers after sign-in. Previously, incorrect permissions on the settings file could prevent this (the web server returned **Forbidden**). Fixed in v1.2.12. What to do:

1. Update to the latest version and sign in to LuCI again.
2. Under **Personalization → More**, check whether the settings were saved to the router.
3. If the issue remains, open `/luci-static/nightfall/prefs.json` on the same router and report the response status and only the relevant redacted fields. Do not publish the entire file, coordinates, device names or private preferences.

### The "Search" and "Edit" dialogs are too narrow on desktop ([#83](https://github.com/Nikolai752/nightfall-openwrt/issues/83))
LuCI dialogs adapt to their content. In v1.15.2, settings forms were made wider; in v1.15.3, the **Found Wi-Fi access points** dialog was made full width. Update Nightfall and hard-refresh the page.

### "There is nothing here yet" is aligned to the left side of the table
Permanently fixed in v1.16.3 (in v1.15.3, some users still saw the message in the first column). Update and hard-refresh the page.

### The login window became wider and its fields are pushed to the left
Fixed in v1.16.3: the login card width was restored to **380 px**. Update and hard-refresh the page.

### Summary cards are missing from the login page ([#27](https://github.com/Nikolai752/nightfall-openwrt/issues/27))
The router summary is shown **only to clients on the local network**. The cards are hidden when you access the router through an external address or Tailscale. This prevents outsiders from seeing information about your router. Open the panel using the router's local address.

### The icon disappeared from the iPhone Home Screen
When the panel is opened over self-signed HTTPS, iOS may lose the icon. The icon is embedded directly in the page, so update to the latest version. If the old icon remains, remove it from the Home Screen and add it again.

---

## Devices and Internet access

### Why is a client behind WDS unnamed?

Name lookup for Nightfall Relay is off by default. Once paired, check that the client is currently behind the selected WDS peer and that the main router has a label for its MAC or an eligible active DHCP lease with a hostname. If its private MAC changes, reusing an IP does not transfer the previous name. [Pairing and lookup requirements](docs/relay-client-names.en.md).

### How do Unknown, LAN and Online differ?

On the standalone Status → Devices page, Wi-Fi means a confirmed wireless connection. A LAN label identifies the port on which the router observed the address; another switch or access point may be downstream. An online device without a known connection shows Unknown. In Overview → Internet access, Online means present on the local network. The access rule is shown separately; neither value replaces a connectivity check from the device.

### Access and retries

**What if the settings were saved but the router could not confirm the rule change?**

The previous confirmed state may still be in effect. The collector retries while running. After about a minute, refresh the card and check connectivity on the device itself. If the error persists, check that the collector is running and that `nft` is available. If settings are busy, wait for the previous write to finish and submit the change again.

Overview, Devices and Telegram identify IPv4-only restrictions. “Unconfirmed” (⚠️) means that Nightfall could not verify an nftables entry for the current connection. Check the lease, the connection and `/usr/libexec/nightfall-block diagnose`. When several IPv4 addresses share a MAC, Nightfall protects that MAC from a blanket block even if the repeater has its own lease. A permanent lease or missing Wi-Fi station data prevents confirmation of the targeted rule. You can still remove the saved rule. Behind a MAC-translating repeater, IPv6 remains unrestricted.

### Connected devices are shown as "offline" ([#73](https://github.com/Nikolai752/nightfall-openwrt/issues/73))
- Update to the latest version (fixes were added in v1.14.1 and v1.15.1), then press **Check now**.
- Wi-Fi clients are detected from their association with the access point; other clients are checked using ARP. DHCP leases are also used.
- Non-standard network layouts (WAN and LAN on one interface, a separate network segment, or the router behind another router) have not been tested in every configuration. If you use such a layout and the status is incorrect, describe it in an Issue and include the network diagram or description and the output of **ip neigh**.

### A phone is shown as "Private MAC" with no manufacturer
Phones using a **Private Wi-Fi Address** use a randomized MAC address, so the manufacturer cannot be identified from it. To make the device recognizable, disable the private address for your network in the phone's Wi-Fi settings or assign the device a name in its device card.

---

## Traffic and charts

### Why is some Kinopoisk or Yandex Music traffic labelled Yandex · streaming?

Video and music can use the same servers. Confirmed `kinopoisk.ru` and `music.yandex.ru` domains are classified separately; `strm.yandex.net` and `strm.yandex.ru` stay in a shared category. Nightfall does not guess the service from the IP address alone or from the type of device. History is unchanged; an existing connection can keep its old label until it reconnects. [Traffic accounting](docs/traffic-accounting.en.md).

### Why is the new client speed chart empty or broken into segments?
In Status → Devices, the aggregate chart covers the last three minutes of **accounted LAN/VLAN-client Internet rates**, including IPv4 and IPv6, not WAN port speed. Collector accumulates aggregate RX/TX in RAM even with LuCI closed. Several successful samples are needed after startup; stopped collection, unavailable accounting or failed samples produce dashes or gaps, and a restart starts a new window. Software or hardware flow offloading may make accounting incomplete. Each device's live chart is still collected on the open page; ordinary long-term traffic history and USB storage are separate. [Details and diagnosis](docs/traffic-accounting.en.md#three-minutes-of-client-speed).

### Why are some clients missing in Wi-Fi now, and why are there gaps in the signal chart?

If a Wi-Fi interface does not respond, Overview warns you and keeps clients from the interfaces it could read. A successful empty list is different from a read failure. Clients behind a repeater depend on DHCP and neighbor information, and the signal shown for them is the router-to-repeater link. In Resource Monitor → Wi-Fi, a gap is a missing sample, not 0 dBm. Select a point to check its time. Points older than one hour are five-minute averages.

### Why is there no Wi-Fi channel recommendation or the last speed reading shows a dash?

Each radio has its own scan result. A driver failure, timeout or incomplete result does not mean a channel is free; results from other radios remain visible. The speed test uses its saved source and schedule, and a failed last test is not replaced by an older successful reading. Only an active speed test is polled while monitoring is paused. If the problem recurs, report your model, OpenWrt version and reproduction steps without sharing addresses or device names.

### Can I add another domain or remove one address?

Open Overview → Traffic by application → My rules. Select Add address, choose Domain, TCP or UDP, then save. Use × to remove an address and save. Delete or disable the entire rule for its last address. Selecting an existing rule in Unrecognized appends the new destination.

### Why did an IP rule leave yesterday’s totals unchanged?

Historical Other records lack full endpoint information. IP rules apply to new connections. Optional regrouping uses exact historical domain matches only. Disabling the rule reverses this view. Bytes originally recorded under the app name are retained.

### Monthly traffic and the "Daily summary" show different numbers
Fixed in v1.15.1. With packet hardware acceleration (Flow Offloading), the WAN interface sees only a small part of the traffic. Therefore, if WAN traffic is significantly undercounted, the daily total is calculated from device statistics. Such days are marked in the calendar.

### Why are fan readings missing?

In Auto mode, look for `pwmN` under `/sys/class/hwmon/hwmon*/`. RPM needs a driver that exports `fanN_input`. In manual mode, verify the paths. Other graphs still work without a fan sensor.

### What does a successful Telegram VPN check mean?

The `getMe` request checks Telegram API access from the router through the selected exit. Send a separate test notification to verify delivery to the intended chat. See [route checks](docs/TELEGRAM-VPN-COMPATIBILITY.en.md).

### Why does Steer show 0% even though the map loaded?

IP matches count traffic to addresses in the live Steer map at sampling time, including shared IPs and apps already identified by Observer. Additional identification counts bytes only when Steer supplied the app label. Eleven matching addresses can therefore contribute zero additional bytes. DNS lookups alone add no traffic.

Select the device and period, open a new connection and wait two collection cycles. Check **Resource Monitor → Overview → Nightfall resources**. [DNS map checks and limits](docs/steer-dns-map.en.md).

### Application traffic is too low or a service is not detected
A VPN route does not prevent app identification. Enable application accounting and turn off Lite mode. Encrypted DNS or a tunnel on the phone can hide service names. Multiple apps may share a CDN address. Flow Offloading can reduce recorded totals.

### Why is a temporary IPv6 address missing behind a repeater after an update?
Observer rebuilds DAD/MLD pairs on startup. Reconnect one device to Wi-Fi, wait two Collector cycles and compare the new address on the phone with the device map. Missing messages or conflicting clients can prevent an automatic match. [Step-by-step checks](docs/traffic-accounting.en.md).

### Why do destination IP details add up to less than the total?
The table keeps up to 5,000 rows ranked by combined download and upload volume. Small entries may be omitted. For a flow missing from a partial snapshot, Collector holds up to 2,048 recent baselines for 120 seconds. Previous overcounts are not recalculated.

### Device traffic accounting is missing
Check that conntrack accounting is enabled:

~~~sh
sysctl net.netfilter.nf_conntrack_acct
~~~

The value must be **1**.

### Charts have "loops" and nodes ([#78](https://github.com/Nikolai752/nightfall-openwrt/issues/78))
Fixed in v1.15.0. Update Nightfall.

### History disappeared after reboot
By default, current history is stored in RAM (**/tmp**) and is cleared on reboot. To keep it, set **PERSIST_DIR** to a mounted USB/SD storage path in the monitor settings. If the drive is disconnected, the collector continues in RAM and resumes saving after the drive is mounted; it should not write data to the underlying **/overlay**. See the [README](README.en.md) and the [backup and restore guide (in Russian)](docs/backup-restore.en.md) for details.

---

## Performance

### My router is underpowered. Can I disable some features? ([#72](https://github.com/Nikolai752/nightfall-openwrt/issues/72))
Enable **LITE=1** in the monitor settings. The collector will poll the router every 60 seconds and disable application traffic accounting and Wi-Fi history, reducing CPU and RAM usage. Set **LITE=0** to return to full mode. You can also:

- Disable animations and live backgrounds under **Personalization**.
- Remove unnecessary tiles and cards on the **Overview** page (the **Overview** tab in **Personalization**).
- If you do not need the monitor, stop the history collector:

~~~sh
/etc/init.d/nightfall-collector stop
/etc/init.d/nightfall-collector disable
~~~

To enable it again: **/etc/init.d/nightfall-collector enable && /etc/init.d/nightfall-collector start**.

---

## Why does the gateway not respond to ping when the internet works?

Some gateways do not reply to ICMP. Starting with v1.30.28, the check determines the actual WAN route and checks the neighbor state if there is no reply. When the internet is reachable, a missing gateway response is a warning rather than an error. `REACHABLE` confirms link-layer reachability, not that every client route works.

---

## How to report an issue

Create an [Issue](https://github.com/Nikolai752/nightfall-openwrt/issues/new) and include:

1. **Theme version:** the **About theme** block in the **Personalization** menu, or **/www/luci-static/nightfall/version.json** on the router.
2. **Router model and OpenWrt version:** output of **cat /etc/openwrt_release | head -3**.
3. **Screenshot** of the problem, preferably with the browser address bar and window size visible.
4. **Browser** and device (computer, iPhone, Android).
5. **What you have already tried:** updating, signing in to LuCI again, and clearing the browser cache.

For bot issues, include the command output requested in the [Telegram](#telegram) section. For network and device issues, describe your network layout. **Do not post your bot token or passwords in an Issue.**
