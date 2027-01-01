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

bundle htdocs/luci-static/resources/nightfall-overview.js 644 \
    overview/charts-details.js.part \
    overview/chart-personalization.js.part \
    overview/polling.js.part \
    overview/live-personalization.js.part \
    overview/live-tiles.js.part \
    overview/sampling.js.part \
    overview/order-drag.js.part \
    overview/card-layout.js.part \
    overview/leases.js.part \
    overview/discovery.js.part \
    overview/clients.js.part \
    overview/applications.js.part \
    overview/access.js.part \
    overview/folding.js.part \
    overview/temperature.js.part \
    overview/health.js.part \
    overview/wifi-history.js.part \
    overview/wifi.js.part \
    overview/events.js.part \
    overview/quick-actions.js.part \
    overview/init.js.part

bundle htdocs/luci-static/nightfall/nightfall.js 644 \
    theme/preferences-sync.js.part \
    theme/colors.js.part \
    theme/login.js.part \
    theme/login-studio.js.part \
    theme/mobile.js.part \
    theme/dropdowns.js.part \
    theme/hints-navigation.js.part \
    theme/backgrounds-animation.js.part \
    theme/overview-personalization.js.part \
    theme/system-personalization.js.part \
    theme/appearance-weather.js.part \
    theme/settings-panel.js.part \
    theme/theme-editor.js.part \
    theme/backup.js.part \
    theme/updates.js.part \
    theme/community.js.part \
    theme/choice-popovers.js.part \
    theme/refresh-startup.js.part

bundle htdocs/luci-static/nightfall/cascade.css 644 \
    cascade/base.css.part \
    cascade/patterns.css.part \
    cascade/luci.css.part \
    cascade/fluent.css.part \
    cascade/personalization-login.css.part \
    cascade/overview-glass.css.part \
    cascade/mobile.css.part \
    cascade/apps-controls.css.part \
    cascade/seasons-dashboard.css.part \
    cascade/overview-layout.css.part \
    cascade/interaction-fixes.css.part \
    cascade/overview-stations.css.part \
    cascade/overview-leases.css.part \
    cascade/dropdowns.css.part \
    cascade/unified.css.part \
    cascade/community.css.part \
    cascade/menu-search.css.part \
    cascade/glass-icons.css.part \
    cascade/fluent-mac-icons.css.part \
    cascade/overview-personalization.css.part \
    cascade/system-personalization.css.part \
    cascade/login-studio.css.part \
    cascade/login-legibility.css.part \
    cascade/login-submit-center.css.part \
    cascade/chart-personalization.css.part \
    cascade/material-android.css.part \
    cascade/vicecoast.css.part \
    cascade/choice-popovers.css.part
