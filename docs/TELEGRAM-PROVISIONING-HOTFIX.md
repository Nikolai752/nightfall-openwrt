# Telegram provisioning hotfix

This patch repairs Telegram runtime prerequisites during a normal Nightfall install/update.

When Telegram is enabled, the updater runs:

`/usr/libexec/nightfall-tg-provision ensure`

The provisioner is idempotent. It installs only explicitly named missing packages from the configured APK/OPKG feeds, creates `nightfall-tg` only when VPN isolation is configured and the account is absent, and validates the account and the exact non-interactive `su` invocation used by Nightfall. It does not modify UCI, Steer outputs, policy routes, nftables rules, or firewall policy.

At service startup, the init script performs only the read-only `check`. If prerequisites are still invalid, the Telegram bot is not started; the collector remains available. After correcting package-feed/network access, an administrator can retry safely over SSH:

```sh
sh /usr/libexec/nightfall-tg-provision ensure
/etc/init.d/nightfall-collector restart
```

The ordinary install/update keeps a successfully verified Nightfall update even if Telegram provisioning fails. The warning is explicit; it does not silently claim the bot is ready.

## Scope

This is a Telegram-only hotfix. The broader System Readiness diagnostics UI and component audit remain in the separate draft PR #249. This patch does not merge that work or change the existing VPN/Steer routing design.

## Validation

CI runs the account-provisioning tests for APK and OPKG package managers and the Telegram route regression suite. A real router test is still required before release, including a clean OpenWrt image without `nightfall-tg`.
