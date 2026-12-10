#!/bin/sh
# Static contract checks for the optional Forkop Telegram route backend.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
BACKEND="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-telegram-forkop"
ROUTE="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-telegram-route"
MONITOR="$ROOT/luci-app-nightfall-monitor/htdocs/luci-static/resources/view/nightfall/monitor.js"
NOTIFY="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-notify"

[ -x "$BACKEND" ] || { echo "Forkop route helper must be executable" >&2; exit 1; }
sh -n "$BACKEND"
sh -n "$ROUTE"
grep -Fq 'protocol=json_inbound' "$BACKEND"
grep -Fq 'routing_mode=section' "$BACKEND"
grep -Fq 'routing_section=$_section' "$BACKEND"
grep -Fq 'meta skuid $UID_TG' "$BACKEND"
grep -Fq 'tproxy ip to :$PORT4' "$BACKEND"
grep -Fq 'tproxy ip6 to [::1]:$PORT6' "$BACKEND"
grep -Fq 'oifname != "lo" counter drop' "$BACKEND"
grep -Fq 'nightfall_managed=1' "$BACKEND"
grep -Fq '"$$" > "$LOCK/pid"' "$BACKEND"
grep -Fq 'forkop:*)' "$ROUTE"
grep -Fq 'info.forkop && info.forkop.outputs' "$MONITOR"
grep -Fq 'forkop:*) o_out=' "$NOTIFY"

echo "Forkop Telegram route contract: OK"
