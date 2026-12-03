# Nightfall system readiness audit

This document describes the runtime dependency audit exposed in **Status → Resource Monitor → Diagnostics → System readiness**.

The audit is read-only. It does not install packages, create accounts, edit UCI, restart services, or alter firewall/routing state. Missing optional dependencies affect only the corresponding feature; they must not block installation of the complete theme.

## Core monitor

| Area | Runtime capabilities | Readiness policy |
|---|---|---|
| LuCI/RPC and configuration | `ubus`, `uci`, `sh`, `awk`, `sed`, `grep`, `date`, `logread` | Required for the monitor and its collector |
| Network and routing | `ip`, `ifstatus` | `ip` required; `ifstatus` is reported separately |
| Resource and storage | `df`, `find`, `tar`, `gzip`, `sha256sum` | Required for resource display, archive operations and integrity checks |
| Release/update verification | `usign`, plus `curl` or `uclient-fetch` | Required for the in-interface updater |
| Backup encoding | `base64` or BusyBox base64; backup code also has a bounded `od` + `awk` fallback | Fallback is supported; `od` is reported separately |
| Persistent history | Writable external mount and enough free space | Depends on the user's configured persistence path; never writes to flash as a diagnostic |

Most text-processing commands are normally supplied by BusyBox on OpenWrt. The audit checks the command actually available in PATH rather than assuming a package name.

## Feature-specific capabilities

| Feature | Dependencies checked | When it matters |
|---|---|---|
| Network diagnostics | `ping`, `nslookup`, `traceroute`, `curl` | Ping/check, DNS, route trace, and bufferbloat are separate capabilities |
| Wi-Fi clients and radio details | `ubus` / `iwinfo`, `iw`, UCI wireless data | Client list and signal history depend on the wireless RPC service; scanning needs `iw` |
| Traffic by device/app | `ip`, conntrack accounting, dnsmasq query logging, `uci`; `conntrack` CLI is an additional diagnostic | App accounting is enabled by the user and changes dnsmasq logging |
| Firewall/security | `nft`, UCI firewall data, system log | Blocking and temporary ban functions require nftables |
| Telegram notifications | `curl` and valid bot settings | Required only when Telegram is enabled |
| Telegram VPN isolation | `nightfall-tg`, valid non-root UID/GID, working `su`, `chown`, `nft`, `ip`; `steer` for a `steer:` output | Required only when Telegram VPN routing is configured |
| Telegram user provisioning | `useradd` or `adduser` | Required only if the isolated account is missing; an existing valid account is checked and is not recreated |
| Wake-on-LAN | `etherwake`, `ether-wake`, `wol`, `nc`, or `ucode` | At least one sender is needed; a missing preferred sender is not a global blocker |
| Speed test | `uclient-fetch`, `curl`, or `wget`; optional `timeout` | At least one downloader is needed when the user starts a test |
| Background update process | `setsid` when available | The updater has a fallback launch path; this is a compatibility warning, not a global blocker |

## Telegram account handling

The route helper first checks whether `nightfall-tg` already exists. It does not replace or recreate an existing account. If it is missing, the helper tries `useradd` and then OpenWrt-style `adduser`. The package dependency `shadow-useradd` provides `useradd` on supported feeds; `shadow-su` provides the `su` implementation required for UID-isolated VPN routing.

The readiness report distinguishes:
- existing account with a valid UID/GID and successful `su` execution;
- missing account but an available creation command;
- missing account and no supported creation command;
- account present but UID/GID or `su` validation failed;
- not applicable when Telegram VPN isolation is disabled.

The check does not test Telegram reachability or the selected VPN egress. Those are network-path tests and remain separate from dependency readiness.

## Installer and package policy

The LuCI package declares its base dependencies in `luci-app-nightfall-monitor/Makefile`. Optional tools are not all installed automatically: they are feature-specific and should be offered as explicit, explained repairs rather than silently adding packages. Package installation must detect `apk` (OpenWrt 25.12+) or `opkg` (older releases), verify repository availability and free space, and report failures without changing unrelated configuration.

## Test coverage

`tools/test-system-readiness.sh` covers:
1. existing Telegram account (no account-creation tool required);
2. missing account with `useradd`;
3. missing account with `adduser`;
4. missing account with neither utility;
5. Telegram VPN isolation disabled (account checks are not applicable).

CI runs this test in the repository check workflow. These tests validate the audit logic with controlled command shims; they do not replace on-device testing across OpenWrt releases and package feeds.
