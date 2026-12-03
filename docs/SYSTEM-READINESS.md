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
| Telegram user provisioning | `useradd`, `adduser`, or BusyBox `adduser` | Required only if the isolated account is missing; an existing valid account is checked and is not recreated |
| Wake-on-LAN | `etherwake`, `ether-wake`, `wol`, `nc`, or `ucode` | At least one sender is needed; a missing preferred sender is not a global blocker |
| Speed test | `uclient-fetch`, `curl`, or `wget`; optional `timeout` | At least one downloader is needed when the user starts a test |
| Background update process | `setsid` when available | The updater has a fallback launch path; this is a compatibility warning, not a global blocker |

## Runtime service checks

The audit checks the procd service registry through `ubus call service list` and independently scans `/proc/*/cmdline` for the collector and, when configured, the Telegram bot. A registered procd instance without its process (or a process not represented by procd) is not treated as healthy. The audit never starts, stops, or restarts a service.

## Persistent storage

The configured `PERSIST_DIR` is checked against the deepest matching entry in `/proc/mounts`, including mount options and backing-device type. The policy mirrors the collector: root and ROM are rejected; overlay requires explicit `PERSIST_ANY=1`; otherwise only recognized block-device mounts are accepted. Free space is read with `df`. The audit does not create the directory or write a probe file; a not-yet-created directory is reported as a warning because the collector creates it only after validating the mount.

## Backup integrity

If a completed `nightfall-backup-*.tar.gz` exists in the configured backup location, the audit runs the backup utility's read-only `list` validation. This checks archive paths/types, gzip/tar readability, manifest presence, and SHA-256 entries. No backup is created, modified, or restored by the readiness check. No existing archive is reported as a warning, not a system-wide failure.

## Telegram service account

For an existing `nightfall-tg`, the audit compares UID/GID from `id` with the account database, checks its shell and home-path safety, and executes a harmless `id -u` through the exact `su -s /bin/sh -c 'exec "$@"' USER -- sh ...` argument form used by `nightfall-notify`. A missing home directory is acceptable for this non-interactive system account; a symlink home or invalid shell is not. No account, directory, or permission is changed.

## Update and rollback readiness

The updater requires a downloader (`curl` or `uclient-fetch`), `tar`, and `sha256sum`. `usign` is mandatory only when the router has an installed release public key. The rollback preflight separately checks `tar`, `cp`, `mv`, `rm`, and `mkdir`, which are needed to save and restore the replaced files. `setsid` remains optional because the updater has a background-launch fallback. These are capability checks only; no update or rollback is started.

## Telegram account handling and automatic repair

`nightfall-tg-provision` is the single implementation for Telegram runtime preparation:
- `check` is read-only and validates the account database, UID/GID, shell, home-path safety, required commands and the exact non-interactive `su` invocation used by `nightfall-notify`;
- `ensure` is idempotent: it installs only missing, explicitly named packages, creates `nightfall-tg` only when absent, and then repeats the checks;
- an existing account is never deleted, recreated, or silently reassigned. An unsafe existing home directory is reported, not recursively changed.

When Telegram is enabled, the provisioner ensures `curl` for Bot API requests. When VPN isolation is configured, it additionally ensures the account-creation utility and the required `su`, `chown`, `ip`, and `nft` commands. It uses `shadow-useradd`, `shadow-su`, `coreutils-chown`, and `ip-full` only when the corresponding command or required package is missing. For nftables it detects the feed's supported package variant (`nftables-json`, `nftables`, or `nftables-nojson`) rather than assuming one package name across OpenWrt releases. It supports APK on OpenWrt 25.12+ and OPKG on older releases, refreshes repository metadata only when a package is needed, verifies that every exact package name exists in the configured feeds before installation, and checks that the commands appeared afterward.

The provisioner runs in `ensure` mode during a live install/update and from the explicit LuCI repair action. The route helper also delegates account preparation to it instead of maintaining a second user-creation implementation. At service startup, the init script runs only the read-only `check` mode before registering the bot with procd; it never invokes the package manager from inside procd startup. If repository access or installation fails, the verified Nightfall update is kept, the failure is reported in diagnostics, and the service does not start the bot until provisioning succeeds. This preserves the new repair UI so the user can retry after fixing repository access. Already installed packages are not removed.

The ordinary readiness report reuses the provisioner's `check` mode for Telegram package metadata and account validation; it remains read-only. It does not invoke `ensure`, install packages, create users, edit UCI, restart services, or alter firewall/routing state. In the Diagnostics tab, the explicit **Repair Telegram** action invokes `ensure` only after user confirmation, restarts the resource-monitor service so the bot can start with the repaired prerequisites, then refreshes the readiness report. The check does not test Telegram reachability or the selected VPN egress; those are separate network-path tests.

## Installer and package policy

The LuCI package declares package-managed dependencies in `luci-app-nightfall-monitor/Makefile`. The archive installer cannot rely on those Makefile declarations, so the lifecycle provisioner handles the Telegram-specific runtime dependencies when Telegram is enabled. It never runs a broad upgrade and never installs guessed package names. If a required package is unavailable in the configured feed, provisioning stops with an actionable error rather than changing unrelated configuration; the verified Nightfall update remains installed and the bot stays stopped until repair succeeds.

## Test coverage

`tools/test-system-readiness.sh` covers:
1. existing Telegram account (no account-creation tool required), passwd metadata and `su` execution;
2. missing account with `useradd`;
3. missing account with `adduser`;
4. missing account with neither utility;
5. Telegram VPN isolation disabled (account checks are not applicable);
6. procd/ubus service state and real process discovery;
7. a mounted writable persistence path and a read-only mount;
8. successful and failed backup-integrity validation;
9. APK and OPKG package/version reporting;
10. shared Telegram provisioner check results for existing and missing accounts;
11. an explicitly reported missing provisioner, with reinstall/update guidance instead of an unusable repair action.

`tools/test-telegram-provision.sh` covers read-only check mode, APK and OPKG package discovery/installation, nftables package-variant selection, user creation, the final `su` check, and idempotent repeat execution. CI runs both tests in the repository check workflow. Controlled command shims validate the lifecycle logic; they do not replace on-device testing across OpenWrt releases and real package feeds.
