#!/bin/sh
# Test Telegram history storage selection and recovery from /tmp fallback.
set -eu
STORE=${STORE:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-tg-data-dir}
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/fallback" "$T/usb"
printf '%s 1 100 10 20 30 40\n' 100 > "$T/fallback/tg.health"
printf '%s\n' "device $T/usb ext4 rw,relatime 0 0" > "$T/mounts"
D=$(env -u NF_DIR NF_TG_FALLBACK_DIR="$T/fallback" NF_TG_MOUNTS="$T/mounts" NF_TG_TEST_MOUNT_ROOT="$T" "$STORE")
[ "$D" = "$T/usb/nightfall/telegram" ] || { echo "USB path not selected: $D"; exit 1; }
grep -q '^100 1 100 ' "$D/tg.health" || { echo "fallback history was not migrated"; exit 1; }
printf '%s\n' "device $T/usb ext4 ro,relatime 0 0" > "$T/mounts"
D=$(env -u NF_DIR NF_TG_FALLBACK_DIR="$T/fallback" NF_TG_MOUNTS="$T/mounts" NF_TG_TEST_MOUNT_ROOT="$T" "$STORE")
[ "$D" = "$T/fallback" ] || { echo "tmp fallback not selected: $D"; exit 1; }
echo "Telegram storage selection: USB and /tmp fallback OK"
