# Telegram API and VPN exits

[Русский](TELEGRAM-VPN-COMPATIBILITY.md) · [English](TELEGRAM-VPN-COMPATIBILITY.en.md) · [简体中文](TELEGRAM-VPN-COMPATIBILITY.zh-CN.md)

## Available exits

Nightfall reads `steer status` for the exit ID, device, table, mark and readiness. It also detects active Linux tunnel and point-to-point interfaces without Steer, including WireGuard and OpenVPN/TUN. An interface already listed through Steer is not shown twice. Groups use the member selected by Steer.

Compatibility depends on the fields the CLI exposes. This includes Steer 2.1.4 and later when those fields are available. Managers that expose only TProxy or REDIRECT behind shared routing rules may need a dedicated adapter. A WAN route alone cannot identify an individual VPN exit.

## Check the selected exit or all exits

A route probe checks the kernel routing decision with the Telegram UID and mark. It cannot verify TLS or a response from the Telegram API.

**Check all exits** saves the current Telegram route and blocking state, then tests candidates in sequence. An exit that fails the route probe is skipped. For each accepted candidate, Nightfall temporarily applies its route and makes a Telegram Bot API `getMe` request over HTTPS as `nightfall-tg`. This does not send a chat message or change bot settings. Nightfall restores the original route when finished.

Ordinary Telegram requests are blocked during the checks to avoid using the wrong exit. Keep power connected. If restoration fails, Telegram stays blocked to prevent fallback through WAN. Check the original exit before resuming.

| Result | Meaning |
| --- | --- |
| Route probe failed | The kernel did not confirm the intended route. |
| Route present, API unavailable | The route exists but the API check did not succeed. |
| Successful `getMe` | The router reached the Bot API via that exit during the check. |

## System components and Steer errors

Starting with v1.30.29, Nightfall explicitly selects `/usr/libexec/ip-full` or `ip-full` from PATH when available. This avoids relying on the reduced BusyBox `ip`, which may not support `mark` and `uid` lookups. Verified with Steer 2.5.0 and 2.7.0. Verification requires a successful command exit and an exact device match; the lookup with the original mark without the Zapret bit is diagnostic only and never authorizes a route.

If an exit probe fails or reports `need at least destination address`, open **Resource Monitor → TG Bot → System components for Telegram → Check → Fix components**. Nightfall installs missing `ip-full` without changing Steer or VPN settings. An existing installation is not reinstalled.

SSH diagnostics (do not print the bot token):

```sh
/usr/libexec/nightfall-tg-provision report
/usr/libexec/nightfall-telegram-route status
/usr/libexec/nightfall-telegram-route probe steer:zm_vpn2
/usr/libexec/nightfall-notify test
```

In VPN mode, expect `ip_full|found`. For the selected exit, run `probe` with its actual identifier instead of `steer:zm_vpn2`. A successful probe (`verified:true`) confirms the kernel route; `nightfall-notify test` checks sending over the configured route. Confirm receipt in the chat separately. When reporting an error, attach the output to an Issue without tokens or other secrets.

## Verification scope

A successful API request does not verify the phone app, incoming updates, commands or delivery to a chat. Test delivery separately with a deliberate notification. Before release, check the matrix on real hardware, verify that the original exit returns and check blocking with a disconnected test tunnel in a maintenance window. CI uses simulated routes and cannot establish availability of live VPN servers.
