# Telegram Control Center

The Telegram page in the Nightfall resource monitor combines the existing route selector with API health, process state, and message-delivery telemetry.

## Background API monitoring

When Telegram notifications are enabled (TG=1) and a bot token is configured, nightfall-collector starts the nightfall-telegram-health procd instance. It performs one check per minute.

The health check uses Telegram Bot API getMe. It does not send a test message to the configured chat.

- **API check:** records whether Telegram API returned a successful response and the request duration.
- **Bot process:** records whether nightfall-bot is visible in the process list.
- **VPN route:** in VPN mode, verifies that the kernel reports an active route and that its output matches TG_ROUTE_OUTPUT. If the route is not confirmed, the API probe is blocked.
- **System/proxy/legacy modes:** the probe uses the configured connection mode without changing the route configuration.

The health probe is read-only with respect to routing: it calls the route manager's status action and does not run apply, switch outputs, or rewrite nftables/policy-routing rules.

## Delivery statistics

nightfall-notify records each sendMessage attempt made through its common post function as a timestamp and a success bit. It does not store message text, chat contents, or the bot token.

The page reports the number of recorded successful and failed sends during the last 24 hours and the success percentage among those recorded attempts. Message edits and API operations that do not use post are not included in this counter.

## History and storage

- API health history is capped at 1,440 samples (one day at one-minute intervals).
- Delivery history is capped at 1,440 attempts.
- If PERSIST_DIR points to an existing writable Nightfall history directory, both logs are stored there and survive a reboot.
- Otherwise, logs are stored in /tmp/nightfall and are cleared on reboot.
- Both log files are restricted to mode 0600.

The API success percentage is calculated from the samples actually collected in the rolling 24-hour window. It is not a guarantee of uninterrupted end-to-end bot delivery. A fresh installation or a recently enabled monitor will have fewer than 1,440 samples until the window fills.

## Updating

This feature adds a new executable helper and a procd service instance, and updates nightfall-notify, the init script, and the LuCI page. Install/update the complete luci-app-nightfall-monitor package from the matching test build; replacing monitor.js alone is not sufficient.
