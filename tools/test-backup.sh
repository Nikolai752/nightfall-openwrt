#!/bin/sh
set -eu
ROOT=$(mktemp -d)
TMP=$(mktemp -d)
trap 'rm -rf "$ROOT" "$TMP"' EXIT HUP INT TERM
mkdir -p "$ROOT/etc" "$ROOT/proc/sys/kernel" "$ROOT/www/luci-static/nightfall"
printf '{ "version": "1.28.6-rc1", "build": "test" }\n' > "$ROOT/www/luci-static/nightfall/version.json"
echo test-router > "$ROOT/proc/sys/kernel/hostname"
cat > "$ROOT/etc/nightfall-monitor.conf" <<'EOF'
TG=1
TG_RECOVERY_NOTICE=0
TG_TOKEN=old-secret-token
TG_PROXY=socks5://user:password@127.0.0.1:1080
TEMP_WARN=80
EOF
echo '{"theme":"night"}' > "$ROOT/etc/nightfall-prefs.json"
dd if=/dev/urandom of="$ROOT/etc/nightfall-journal.log" bs=4096 count=10 2>/dev/null
printf '%s\n' '{"schema":1,"rev":7,"summary":"off","visual":{"style":"stock"}}' > "$ROOT/etc/nightfall-login-page.json"
chmod 600 "$ROOT/etc/nightfall-login-page.json"
cp -p "$ROOT/etc/nightfall-login-page.json" "$TMP/login-policy-before"
echo '{"logo":"custom"}' > "$ROOT/etc/nightfall-logo.json"
# Pairing metadata, account configuration and live TLS assets are deliberately
# outside the ordinary Nightfall backup even if present on this installation.
relay_private="etc/config/nightfall_relay_names etc/config/rpcd etc/config/uhttpd etc/uhttpd-relay.crt etc/uhttpd-relay.key etc/uhttpd-relay.pem"
mkdir -p "$ROOT/etc/config"
for f in $relay_private; do printf 'synthetic-relay-private-fixture %s\n' "$f" > "$ROOT/$f"; done
(cd "$ROOT" && sha256sum $relay_private) > "$TMP/relay-before.sha256"
TOOL="$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)/luci-app-nightfall-monitor/root/usr/libexec/nightfall-backup"
export NF_ROOT="$ROOT" NF_TMP="$TMP" NF_BACKUP_DIR="$TMP/backups"

echo "== create, archive validation and metadata =="
"$TOOL" create
ARCHIVE=$(find "$TMP/backups" -name '*.tar.gz' -type f | head -n 1)
[ -n "$ARCHIVE" ]
[ "$(wc -c < "$ARCHIVE" | tr -d ' ')" -gt 0 ]
gzip -t "$ARCHIVE"
"$TOOL" list "$ARCHIVE" > "$TMP/list"
grep -q 'files=4' "$TMP/list"
tar -tzf "$ARCHIVE" > "$TMP/relay-archive.names"
for f in $relay_private etc/nightfall-login-page.json; do
  if grep -Fxq "$f" "$TMP/relay-archive.names" || grep -Fxq "./$f" "$TMP/relay-archive.names"; then
    echo "Separate policy or private file present in app archive" >&2; exit 1
  fi
done
if tar -xOzf "$ARCHIVE" | grep -aq 'synthetic-relay-private-fixture'; then
  echo "Relay private fixture contents present in app archive" >&2; exit 1
fi

grep -q 'tool_version=1.28.6-rc1' "$TMP/list"
NAME=$(basename "$ARCHIVE")
"$TOOL" download-info "$NAME" > "$TMP/info"
SIZE=$(sed -n 's/.*size=\([0-9][0-9]*\).*/\1/p' "$TMP/info")
HASH=$(sed -n 's/.*sha256=\([a-f0-9][a-f0-9]*\).*/\1/p' "$TMP/info")
[ "$SIZE" -eq "$(wc -c < "$ARCHIVE" | tr -d ' ')" ]
[ "$HASH" = "$(sha256sum "$ARCHIVE" | awk '{ print $1 }')" ]

echo "== backup metadata from previous releases remains readable =="
mkdir -p "$TMP/legacy"
tar -xzf "$ARCHIVE" -C "$TMP/legacy"
sed -i 's/^tool_version=.*/tool_version=1.27.7/' "$TMP/legacy/MANIFEST.txt"
(cd "$TMP/legacy" && {
  sha256sum etc/nightfall-* > MANIFEST.sha256
  printf '%s\n' etc/nightfall-* MANIFEST.txt MANIFEST.sha256 > archive.list
  tar -czf "$TMP/legacy-backup.tar.gz" -T archive.list
})
"$TOOL" list "$TMP/legacy-backup.tar.gz" > "$TMP/legacy-list"
grep -q 'tool_version=1.27.7' "$TMP/legacy-list"

echo "== portable Base64 fallback when the installed encoder is missing or broken =="
check_download_fallback() {
  helper="$1"
  label="$2"
  out="$TMP/$label.b64"
  NF_BASE64="$helper" "$TOOL" download "$NAME" 0 100 > "$out"
  base64 -d "$out" > "$TMP/fallback.bin"
  dd if="$ARCHIVE" of="$TMP/fallback.expected" bs=1 count=100 2>/dev/null
  cmp "$TMP/fallback.expected" "$TMP/fallback.bin"
}
check_download_fallback "$TMP/no-such-base64" no-base64
printf '#!/bin/sh\nexit 7\n' > "$TMP/fail-base64"
chmod +x "$TMP/fail-base64"
check_download_fallback "$TMP/fail-base64" failed-base64
printf '#!/bin/sh\nprintf x\n' > "$TMP/short-base64"
chmod +x "$TMP/short-base64"
check_download_fallback "$TMP/short-base64" short-base64

echo "== sysupgrade keeps the portable settings, not transient data =="
keep=luci-app-nightfall-monitor/root/lib/upgrade/keep.d/nightfall-monitor
for f in $(sed -n '/^FILES="/,/^"/p' "$TOOL" | sed '1d;$d'); do grep -Fxq "/etc/$f" "$keep"; done
! grep -q '^/tmp/' "$keep"
relay_keep=luci-app-nightfall-monitor/root/lib/upgrade/keep.d/nightfall-relay-names
for f in $relay_private; do grep -Fxq "/$f" "$relay_keep"; done
if grep -q '^/tmp/' "$relay_keep"; then echo 'Transient Relay state in keep list' >&2; exit 1; fi

grep -Fxq /etc/nightfall-login-page.json luci-theme-nightfall/root/lib/upgrade/keep.d/nightfall-login-page
# Reject an ordinary backup containing a separate administrator-only policy,
# even if its own contents and checksum agree; do not touch the live file.
mkdir -p "$TMP/policy-archive/etc"
cp "$TMP/legacy/MANIFEST.txt" "$TMP/policy-archive/"
cp "$TMP/login-policy-before" "$TMP/policy-archive/etc/nightfall-login-page.json"
(cd "$TMP/policy-archive" && sha256sum etc/nightfall-login-page.json > MANIFEST.sha256 && tar -czf "$TMP/separate-policy.tar.gz" etc/nightfall-login-page.json MANIFEST.txt MANIFEST.sha256)
if "$TOOL" restore "$TMP/separate-policy.tar.gz" apply > "$TMP/policy-refusal.log" 2>&1; then
  echo "Monitor backup must not restore a login-admin policy" >&2; exit 1
fi
cmp "$TMP/login-policy-before" "$ROOT/etc/nightfall-login-page.json"
echo "== small non-aligned reads never copy the archive tail =="
big=nightfall-backup-fixture-large.tar.gz
dd if=/dev/zero of="$TMP/backups/$big" bs=1024 count=1024 2>/dev/null
(ulimit -f 64; "$TOOL" download "$big" 4095 100) | base64 -d > "$TMP/edge.bin"
[ "$(wc -c < "$TMP/edge.bin")" -eq 100 ]
rm "$TMP/backups/$big"
echo "== multi-chunk browser download =="
: > "$TMP/downloaded.tar.gz"
offset=0
while [ "$offset" -lt "$SIZE" ]; do
  "$TOOL" download "$NAME" "$offset" 24576 > "$TMP/chunk.b64"
  [ -s "$TMP/chunk.b64" ]
  base64 -d "$TMP/chunk.b64" > "$TMP/part"
  got=$(wc -c < "$TMP/part" | tr -d ' ')
  expected=$((SIZE - offset)); [ "$expected" -gt 24576 ] && expected=24576
  [ "$got" -eq "$expected" ]
  cat "$TMP/part" >> "$TMP/downloaded.tar.gz"
  offset=$((offset + got))
done
cmp "$ARCHIVE" "$TMP/downloaded.tar.gz"
echo "Base64 fallback recovery tests: ok"
if "$TOOL" download "$NAME" "$SIZE" 100 > "$TMP/empty-chunk.out" 2>&1; then
  echo "download unexpectedly returned an empty block at EOF" >&2; exit 1
fi
grep -q 'запрошен пустой блок' "$TMP/empty-chunk.out"


echo "== don't overwrite an existing archive =="
"$TOOL" create "$TMP/backups/repeat.tar.gz" >/dev/null
"$TOOL" create "$TMP/backups/repeat.tar.gz" >/dev/null
[ -s "$TMP/backups/repeat.tar.gz" ] && [ -s "$TMP/backups/repeat-1.tar.gz" ]

echo "== multi-chunk browser upload =="
"$TOOL" upload-start 0123abcd >/dev/null
offset=0; index=0
while [ "$offset" -lt "$SIZE" ]; do
  dd if="$ARCHIVE" bs=24576 skip="$index" count=1 2>/dev/null | base64 | tr -d '\n' > "$TMP/upload.b64"
  ENCODED=$(cat "$TMP/upload.b64")
  [ -n "$ENCODED" ] && [ "${#ENCODED}" -le 32768 ]
  "$TOOL" upload-chunk 0123abcd "$ENCODED" >/dev/null
  bytes=$((SIZE - offset)); [ "$bytes" -gt 24576 ] && bytes=24576
  offset=$((offset + bytes)); index=$((index + 1))
done
"$TOOL" upload-finish 0123abcd > "$TMP/upload-preview"
grep -q 'Архив загружен:' "$TMP/upload-preview"
UPLOADED="$TMP/backups/nightfall-backup-upload-0123abcd.tar.gz"
cmp "$ARCHIVE" "$UPLOADED"
tar -xOzf "$ARCHIVE" etc/nightfall-monitor.conf | grep -qx 'TG_RECOVERY_NOTICE=0'
tar -xOzf "$ARCHIVE" etc/nightfall-monitor.conf | grep -q '^TG_TOKEN=$'
tar -xOzf "$ARCHIVE" etc/nightfall-monitor.conf | grep -q '^TG_PROXY=$'
! tar -xOzf "$ARCHIVE" etc/nightfall-monitor.conf | grep -q 'old-secret-token'
! tar -xOzf "$ARCHIVE" etc/nightfall-monitor.conf | grep -q 'user:password'

echo "== preview and restore =="
echo '{"theme":"changed"}' > "$ROOT/etc/nightfall-prefs.json"
sed -i 's/^TG_TOKEN=.*/TG_TOKEN=current-secret-token/; s/^TG_RECOVERY_NOTICE=.*/TG_RECOVERY_NOTICE=1/' "$ROOT/etc/nightfall-monitor.conf"
"$TOOL" restore "$ARCHIVE" > "$TMP/preview"
grep -q 'Предварительный просмотр' "$TMP/preview"
grep -q 'changed' "$ROOT/etc/nightfall-prefs.json"
"$TOOL" restore "$ARCHIVE" apply > "$TMP/restore"
grep -q 'night' "$ROOT/etc/nightfall-prefs.json"
grep -q '^TG_TOKEN=current-secret-token$' "$ROOT/etc/nightfall-monitor.conf"
grep -qx 'TG_RECOVERY_NOTICE=0' "$ROOT/etc/nightfall-monitor.conf"
(cd "$ROOT" && sha256sum -c "$TMP/relay-before.sha256" >/dev/null)
echo "Relay pairing/TLS settings: sysupgrade keep list only; Nightfall backup/restore leaves them untouched"


echo "== rollback after an injected mid-restore failure =="
ROOT2="$TMP/rollback-root"
mkdir -p "$ROOT2/etc"
cp -p "$TMP/login-policy-before" "$ROOT2/etc/nightfall-login-page.json"
printf 'TG=1\nTG_TOKEN=rollback-token\n' > "$ROOT2/etc/nightfall-monitor.conf"
echo '{"theme":"keep"}' > "$ROOT2/etc/nightfall-prefs.json"
echo '{"logo":"keep"}' > "$ROOT2/etc/nightfall-logo.json"
mkdir -p "$TMP/failbin"
cat > "$TMP/failbin/mv" <<'EOF'
#!/bin/sh
if [ "$2" = "$FAIL_TARGET" ] && [ ! -f "$FAIL_MARKER" ]; then
  : > "$FAIL_MARKER"
  exit 1
fi
exec /bin/mv "$@"
EOF
chmod +x "$TMP/failbin/mv"
if PATH="$TMP/failbin:$PATH" FAIL_TARGET="$ROOT2/etc/nightfall-prefs.json" FAIL_MARKER="$TMP/mv-failed" NF_ROOT="$ROOT2" NF_TMP="$TMP" NF_BACKUP_DIR="$TMP/backups" "$TOOL" restore "$ARCHIVE" apply > "$TMP/rollback.out" 2>&1; then
  echo "restore unexpectedly succeeded despite injected mv failure" >&2
  exit 1
fi
grep -q 'исходные настройки возвращены' "$TMP/rollback.out"
grep -q '^TG_TOKEN=rollback-token$' "$ROOT2/etc/nightfall-monitor.conf"
grep -q '"theme":"keep"' "$ROOT2/etc/nightfall-prefs.json"
grep -q '"logo":"keep"' "$ROOT2/etc/nightfall-logo.json"


cmp "$TMP/login-policy-before" "$ROOT2/etc/nightfall-login-page.json"
echo "== automatic USB destination and retention =="
mkdir -p "$TMP/usb/nightfall"
printf '\nPERSIST_DIR=%s\nBACKUP_KEEP=2\n' "$TMP/usb/nightfall" >> "$ROOT/etc/nightfall-monitor.conf"
printf '/dev/root / ext4 rw 0 0\n/dev/sda1 %s exfat rw 0 0\n' "$TMP/usb" > "$TMP/mounts"
AUTO_OUT="$TMP/usb/nightfall-backups"
if ! NF_ROOT="$ROOT" NF_TMP="$TMP" NF_BACKUP_DIR= NF_MOUNTS="$TMP/mounts" "$TOOL" create > "$TMP/auto1" 2>&1; then cat "$TMP/auto1"; exit 1; fi
cat "$TMP/auto1"
grep -q 'Хранилище: USB/SD' "$TMP/auto1"
NF_ROOT="$ROOT" NF_TMP="$TMP" NF_BACKUP_DIR= NF_MOUNTS="$TMP/mounts" "$TOOL" create > "$TMP/auto2"
NF_ROOT="$ROOT" NF_TMP="$TMP" NF_BACKUP_DIR= NF_MOUNTS="$TMP/mounts" "$TOOL" create > "$TMP/auto3"
[ "$(find "$AUTO_OUT" -maxdepth 1 -type f -name 'nightfall-backup-*.tar.gz' | wc -l | tr -d ' ')" -eq 2 ]
echo "USB backup target and keep-last-2 rotation: ok"
touch "$AUTO_OUT/nightfall-backup-test-router-lab-20010101-000000.tar.gz" "$AUTO_OUT/nightfall-backup-test-router-notes.tar.gz"
NF_ROOT="$ROOT" NF_TMP="$TMP" NF_BACKUP_DIR= NF_MOUNTS="$TMP/mounts" NF_BACKUP_KEEP=1 "$TOOL" create > "$TMP/auto4"
[ -f "$AUTO_OUT/nightfall-backup-test-router-lab-20010101-000000.tar.gz" ]
[ -f "$AUTO_OUT/nightfall-backup-test-router-notes.tar.gz" ]
[ -s "$(sed -n 's/^Резервная копия создана: //p' "$TMP/auto4")" ]
[ "$(find "$AUTO_OUT" -maxdepth 1 -type f -name 'nightfall-backup-*.tar.gz' | wc -l)" -eq 3 ]
echo "USB retention protects other routers, custom names and the newly verified archive: ok"

echo "== safe temporary fallback when USB is absent =="
printf '/dev/root / ext4 rw 0 0\n' > "$TMP/mounts"
NF_ROOT="$ROOT" NF_TMP="$TMP" NF_BACKUP_DIR= NF_MOUNTS="$TMP/mounts" "$TOOL" create > "$TMP/fallback"
grep -q 'Хранилище: временное' "$TMP/fallback"
[ -d "$TMP/nightfall-backups" ]
echo "missing USB fallback: ok"

echo 'Nightfall backup/restore tests passed'
