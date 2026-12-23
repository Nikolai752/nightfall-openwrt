#!/bin/sh
# Local synthetic files only. The real router, its config and the network are not used.
set -eu
cd "$(dirname "$0")/.."
M="$PWD/luci-app-nightfall-monitor/root"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
R="$T/router"
mkdir -p "$R/etc/nightfall-cudy-private" "$R/tmp/nightfall-cudy" "$R/www/luci-static/nightfall" "$R/proc/sys/kernel" "$T/out"
chmod 700 "$R/etc/nightfall-cudy-private" "$R/tmp/nightfall-cudy"
umask 077
reject_match() {
  if grep "$@" >/dev/null; then
    echo "Unexpected Cudy secret/runtime reference in backup or export" >&2
    exit 1
  fi
}
printf '%s\n' '{"password":"NF_SYNTHETIC_SECRET_MARKER"}' > "$R/etc/nightfall-cudy-private/credentials.json"
printf '%s\n' '{"cookie":"NF_SYNTHETIC_SESSION_MARKER"}' > "$R/tmp/nightfall-cudy/cache.json"
printf 'TEMP_WARN=80\n' > "$R/etc/nightfall-monitor.conf"
printf '{"version":"1.31.0"}\n' > "$R/www/luci-static/nightfall/version.json"
printf 'fixture-router\n' > "$R/proc/sys/kernel/hostname"
NF_ROOT="$R" NF_TMP="$R/tmp" NF_BACKUP_DIR="$T/out" "$M/usr/libexec/nightfall-backup" create > "$T/backup.log"
A=$(find "$T/out" -type f -name '*.tar.gz' | head -n1)
[ -s "$A" ]
mkdir "$T/extract"
tar -xzf "$A" -C "$T/extract"
test -f "$T/extract/etc/nightfall-monitor.conf"
test ! -e "$T/extract/etc/nightfall-cudy-private"
reject_match -R -F 'NF_SYNTHETIC_' "$T/extract" "$T/backup.log"
for mode in get get-view; do
  NF_CONF="$R/etc/nightfall-monitor.conf" NF_DEF="$M/usr/share/nightfall/nightfall-monitor.conf.default" "$M/usr/libexec/nightfall-config" "$mode" > "$T/config.json"
  reject_match -F 'NF_SYNTHETIC_' "$T/config.json"
done
# This is the project's normal keep allowlist, NOT sysupgrade -c/-o.
reject_match -E 'nightfall-cudy|/etc/?$|/tmp/?$' "$M/lib/upgrade/keep.d/nightfall-monitor"
# Diagnostic exporter uses explicitly enumerated config/stat/time fields, not private files.
reject_match -E 'nightfall-cudy-private|credentials\.json|nightfall-cudy/cache\.json|nightfall\.cudy' luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-settings.js
# Exercise uninstall on a temporary filesystem: preserve normal config and an unrelated package.
mkdir -p "$R/usr/libexec/nightfall-cudy" "$R/usr/libexec/rpcd" "$R/usr/share/rpcd/acl.d" "$R/etc/init.d"
cp "$M/usr/libexec/nightfall-cudy/"*.py "$R/usr/libexec/nightfall-cudy/"
cp "$M/usr/libexec/nightfall-cudy-setup" "$R/usr/libexec/"
cp "$M/usr/libexec/rpcd/nightfall.cudy" "$R/usr/libexec/rpcd/"
cp "$M/usr/share/rpcd/acl.d/nightfall-cudy.json" "$R/usr/share/rpcd/acl.d/"
cp "$M/etc/init.d/nightfall-cudy" "$R/etc/init.d/"
touch "$R/usr/libexec/nightfall-doctor"
NF_ROOT="$R" sh uninstall.sh > "$T/uninstall.log"
test ! -e "$R/etc/nightfall-cudy-private"
test ! -e "$R/tmp/nightfall-cudy"
test ! -e "$R/usr/libexec/nightfall-cudy"
test ! -e "$R/usr/libexec/nightfall-cudy-setup"
test ! -e "$R/usr/libexec/rpcd/nightfall.cudy"
test ! -e "$R/usr/share/rpcd/acl.d/nightfall-cudy.json"
test ! -e "$R/etc/init.d/nightfall-cudy"
test -f "$R/etc/nightfall-monitor.conf"
test -f "$R/usr/libexec/nightfall-doctor"
reject_match -F 'NF_SYNTHETIC_' "$T/uninstall.log"
echo "Cudy: backup and config isolation, default sysupgrade allowlist, clean uninstall verified (temporary files only)"
