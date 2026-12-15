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
    overview/live-tiles.js.part \
    overview/sampling.js.part \
    overview/order-drag.js.part \
    overview/card-layout.js.part \
    overview/discovery.js.part \
    overview/clients.js.part \
    overview/applications.js.part \
    overview/access.js.part \
    overview/folding.js.part \
    overview/temperature.js.part \
    overview/health.js.part \
    overview/wifi.js.part \
    overview/events.js.part \
    overview/quick-actions.js.part \
    overview/init.js.part
