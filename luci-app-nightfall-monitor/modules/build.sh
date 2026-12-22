#!/bin/sh
# Assemble in the package tree for tests or in LuCI's private build directory.
set -eu
dest=${1:-"$(dirname "$0")/.."}
mkdir -p "$dest"
dest=$(cd "$dest" && pwd)
cd "$(dirname "$0")"
tmp=
trap 'if [ -n "$tmp" ]; then rm -f "$tmp"; fi' EXIT
bundle() {
    output="$dest/$1"
    mode=$2
    shift 2
    mkdir -p "$(dirname "$output")"
    tmp=$(mktemp "$output.XXXXXX")
    for part do
        [ -s "$part" ] || { echo "Missing or empty module: $part" >&2; exit 1; }
    done
    cat "$@" > "$tmp"
    chmod "$mode" "$tmp"
    mv -f "$tmp" "$output"
    tmp=
}

bundle htdocs/luci-static/resources/nightfall-monitor-telegram-panel.js 644 \
    telegram/controls.js.part \
    telegram/outputs.js.part \
    telegram/access-runtime.js.part \
    telegram/dashboard.js.part \
    telegram/health-view.js.part \
    telegram/config-health-data.js.part \
    telegram/details.js.part \
    telegram/route-matrix.js.part

# CLI and LuCI/Telegram use exactly the same verified installer.
bundle root/usr/libexec/nightfall-update 755 ../../install-update.sh

bundle root/usr/libexec/nightfall-collector 755 \
    collector/startup-alerts.sh.part \
    collector/sensors.sh.part \
    collector/discovery-dns.sh.part \
    collector/traffic-accounting.sh.part \
    collector/ledger-info.sh.part \
    collector/persistence.sh.part \
    collector/journal-wifi-reports.sh.part \
    collector/main-loop.sh.part

bundle root/usr/libexec/nightfall-bot 755 \
    bot/startup-replies.sh.part \
    bot/status-widgets.sh.part \
    bot/traffic-speed.sh.part \
    bot/guest-services.sh.part \
    bot/device-access.sh.part \
    bot/backup-reboot-reports.sh.part \
    bot/permissions-updates.sh.part \
    bot/dispatch.sh.part \
    bot/polling.sh.part

bundle htdocs/luci-static/resources/nightfall-monitor-styles.js 644 \
    monitor-styles/services-details.js.part \
    monitor-styles/applications.js.part \
    monitor-styles/history-layout.js.part \
    monitor-styles/responsive-tables.js.part \
    monitor-styles/wifi-clients.js.part \
    monitor-styles/base.js.part \
    monitor-styles/calendar-charts.js.part \
    monitor-styles/cards-tables.js.part \
    monitor-styles/navigation.js.part \
    monitor-styles/settings.js.part \
    monitor-styles/devices-actions.js.part \
    monitor-styles/self-monitor.js.part \
    monitor-styles/alerts-logs-diagnostics.js.part \
    monitor-styles/telegram-layout.js.part \
    monitor-styles/telegram-health.js.part \
    monitor-styles/telegram-controls.js.part \
    monitor-styles/telegram-routing.js.part \
    monitor-styles/telegram-access.js.part \
    monitor-styles/telegram-dashboard.js.part \
    monitor-styles/exports.js.part

bundle root/usr/libexec/nightfall-telegram-route 755 \
    telegram-route/config.sh.part \
    telegram-route/matrix.sh.part \
    telegram-route/interfaces.sh.part \
    telegram-route/state-locks.sh.part \
    telegram-route/policy-tables.sh.part \
    telegram-route/rules.sh.part \
    telegram-route/discovery.sh.part \
    telegram-route/probes.sh.part \
    telegram-route/inspect.sh.part \
    telegram-route/fallback.sh.part \
    telegram-route/steer.sh.part \
    telegram-route/tunnel.sh.part \
    telegram-route/apply-status.sh.part \
    telegram-route/commands.sh.part

bundle root/usr/libexec/nightfall-block 755 \
    block/config-devices.sh.part \
    block/schedules.sh.part \
    block/quotas.sh.part \
    block/groups.sh.part \
    block/events.sh.part \
    block/relay-policy.sh.part \
    block/apply.sh.part \
    block/live-devices.sh.part \
    block/commands.sh.part
