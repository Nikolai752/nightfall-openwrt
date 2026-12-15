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
    telegram/health-view.js.part \
    telegram/config-health-data.js.part \
    telegram/details.js.part \
    telegram/route-matrix.js.part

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
