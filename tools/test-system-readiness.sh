#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
NODE=$(command -v node)
SHELL_BIN=$(command -v sh)
SCRIPT="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-system-check"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/root/etc" "$T/root/usr/libexec" "$T/bin"

cat > "$T/root/etc/openwrt_release" <<'EOF'
DISTRIB_ID='OpenWrt'
DISTRIB_RELEASE='25.12.6'
DISTRIB_TARGET='mediatek/filogic'
EOF
printf "TG=1\nTG_ROUTE_MODE=vpn\n" > "$T/root/etc/nightfall-monitor.conf"

# Use host utilities for parsing/report generation, but isolate capability probes.
for x in sh sed head awk df uname date grep rm chmod tr find sort cp mv mkdir basename ls ln cat; do
	command -v "$x" >/dev/null 2>&1 && ln -s "$(command -v "$x")" "$T/bin/$x"
done
for x in uci ip base64 tar gzip sha256sum usign curl ping nslookup traceroute iwinfo nft conntrack etherwake chown apk; do
	printf '#!/bin/sh\nexit 0\n' > "$T/bin/$x"
	chmod +x "$T/bin/$x"
done
cat > "$T/bin/ubus" <<'EOF'
#!/bin/sh
case "$*" in
	*"service list"*)
		if [ "${NF_TEST_UBUS_STOPPED:-0}" = 1 ]; then printf '{"nightfall-collector":{"instances":{"instance1":{"running":false}}}}\n'
		else printf '{"nightfall-collector":{"instances":{"instance1":{"running":true}}}}\n'; fi ;;
	*) exit 0 ;;
esac
EOF
chmod +x "$T/bin/ubus"

cat > "$T/bin/id" <<'EOF'
#!/bin/sh
[ "${NF_TEST_USER_PRESENT:-0}" = 1 ] || exit 1
case "$*" in
	nightfall-tg) echo 'uid=32768(nightfall-tg) gid=32768(nightfall-tg) groups=32768(nightfall-tg)' ;;
	-u\ nightfall-tg) echo 32768 ;;
	-g\ nightfall-tg) echo 32768 ;;
	*) exit 1 ;;
esac
EOF
cat > "$T/bin/su" <<'EOF'
#!/bin/sh
[ "${NF_TEST_SU_OK:-0}" = 1 ] || exit 1
case "$*" in
	"-s /bin/sh -c id -u nightfall-tg") printf '32768\n' ;;
	*"-s /bin/sh -c exec \"\$@\" nightfall-tg -- sh "*) printf '32768\n' ;;
	*) exit 2 ;;
esac
EOF
chmod +x "$T/bin/id" "$T/bin/su"

# Package-manager mocks expose realistic read-only version queries.
cat > "$T/bin/apk" <<'EOF'
#!/bin/sh
if [ "$1" = info ] && [ "$2" = -v ]; then
	echo "$3-1.2-r0"
elif [ "$1" = info ] && [ "$2" = -e ]; then
	exit 0
fi
EOF
cat > "$T/bin/opkg" <<'EOF'
#!/bin/sh
if [ "$1" = status ]; then
	printf 'Package: %s\nVersion: 2.3.4-1\nStatus: install user installed\n' "$2"
fi
EOF
chmod +x "$T/bin/apk" "$T/bin/opkg"

export PATH="$T/bin"
export NF_SYS_ROOT="$T/root"
cp "$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-tg-provision" "$T/root/usr/libexec/nightfall-tg-provision"
mkdir -p "$T/proc/101" "$T/root/bin"
printf '/bin/sh\000/usr/libexec/nightfall-collector\000' > "$T/proc/101/cmdline"
ln -s "$SHELL_BIN" "$T/root/bin/sh"
printf 'nightfall-tg:x:32768:32768:Nightfall Telegram:/nonexistent:/bin/sh\n' > "$T/root/etc/passwd"
: > "$T/mounts"
export NF_PROC_ROOT="$T/proc" NF_MOUNTS="$T/mounts"
export NF_SYS_OVERLAY="$T/root"
export NF_TEST_USER_PRESENT=0 NF_TEST_SU_OK=0

check_json() {
	"$NODE" -e '
		const fs=require("fs"), d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
		if (d.schema !== 1 || !Array.isArray(d.checks) || !d.platform) process.exit(1);
		if (d.checks.some(x => typeof x.required !== "boolean")) process.exit(5);
		const by=Object.fromEntries(d.checks.map(x=>[x.id,x]));
		if (by.openwrt.status !== "ok" || by.architecture.status !== "ok" || by["package-manager"].status !== "ok") process.exit(2);
		if (by["telegram-user"].status !== process.argv[2]) process.exit(3);
		if (by["user-create"].status !== process.argv[3]) process.exit(4);
		if (process.argv[4] && (!by["telegram-provisioning"] || by["telegram-provisioning"].status !== process.argv[4])) process.exit(6);
	' "$1" "$2" "$3" "${4:-}"
}

# A missing shared provisioner must be an explicit required diagnostic, not a silent omission.
mv "$T/root/usr/libexec/nightfall-tg-provision" "$T/root/usr/libexec/nightfall-tg-provision.off"
"$SHELL_BIN" "$SCRIPT" report > "$T/provisioner-missing.json"
"$NODE" -e '
	const fs=require("fs"), d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
	const x=d.checks.find(x=>x.id==="telegram-provisioner");
	if (!x || x.status!=="missing" || !x.required || !/переустановите или обновите Nightfall/i.test(x.detail)) process.exit(1);
	if (d.checks.some(x=>x.id==="telegram-provisioning")) process.exit(2);
' "$T/provisioner-missing.json"
mv "$T/root/usr/libexec/nightfall-tg-provision.off" "$T/root/usr/libexec/nightfall-tg-provision"

# Existing user: identity and su execution are validated without recreating it.
export NF_TEST_USER_PRESENT=1 NF_TEST_SU_OK=1
printf '#!/bin/sh\nexit 0\n' > "$T/bin/useradd"; chmod +x "$T/bin/useradd"
"$SHELL_BIN" "$SCRIPT" report > "$T/existing.json"
check_json "$T/existing.json" ok not_applicable ok
"$NODE" -e '
	const fs=require("fs"), d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
	const by=Object.fromEntries(d.checks.map(x=>[x.id,x]));
	for (const id of ["collector-ubus","collector-process","telegram-account"]) if (!by[id] || by[id].status !== "ok") process.exit(1);
' "$T/existing.json"
mkdir -p "$T/root/nonexistent"
chmod 755 "$T/root/nonexistent"
"$SHELL_BIN" "$SCRIPT" report > "$T/home-perms.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const x=d.checks.find(x=>x.id==="telegram-account"); if (!x || x.status!=="fail") process.exit(1);' "$T/home-perms.json"
rm -rf "$T/root/nonexistent"
export NF_TEST_SU_OK=0
"$SHELL_BIN" "$SCRIPT" report > "$T/su-fail.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const by=Object.fromEntries(d.checks.map(x=>[x.id,x])); if (by["telegram-account"].status!=="fail" || by["telegram-user"].status!=="ok") process.exit(1);' "$T/su-fail.json"
export NF_TEST_SU_OK=1
mv "$T/proc/101/cmdline" "$T/proc/101/cmdline.off"
export NF_TEST_UBUS_STOPPED=1
"$SHELL_BIN" "$SCRIPT" report > "$T/service-fail.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const by=Object.fromEntries(d.checks.map(x=>[x.id,x])); if (by["collector-ubus"].status!=="fail" || by["collector-process"].status!=="fail") process.exit(1);' "$T/service-fail.json"
mv "$T/proc/101/cmdline.off" "$T/proc/101/cmdline"
unset NF_TEST_UBUS_STOPPED

# The configured persistence path must be covered by a real rw external mount.
mkdir -p "$T/mnt/nightfall"
printf '/dev/sda1 %s ext4 rw,relatime 0 0\n' "$T/mnt" > "$T/mounts"
printf 'TG=1\nTG_ROUTE_MODE=vpn\nPERSIST_DIR=%s\nPERSIST_ANY=0\n' "$T/mnt/nightfall" > "$T/root/etc/nightfall-monitor.conf"
"$SHELL_BIN" "$SCRIPT" report > "$T/persist-ok.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const x=d.checks.find(x=>x.id==="persistence"); if (!x || x.status!=="ok") process.exit(1);' "$T/persist-ok.json"
printf '/dev/sda1 %s ext4 ro,relatime 0 0\n' "$T/mnt" > "$T/mounts"
"$SHELL_BIN" "$SCRIPT" report > "$T/persist-ro.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const x=d.checks.find(x=>x.id==="persistence"); if (!x || x.status!=="warn") process.exit(1);' "$T/persist-ro.json"

# Backup validation delegates to the actual backup verifier contract and is read-only.
mkdir -p "$T/backups"
printf 'fixture archive' > "$T/backups/nightfall-backup-test.tar.gz"
cat > "$T/bin/nightfall-backup" <<'EOF'
#!/bin/sh
[ "${NF_TEST_BACKUP_OK:-0}" = 1 ]
EOF
chmod +x "$T/bin/nightfall-backup"
export NF_BACKUP_DIR="$T/backups" NF_BACKUP_BIN="$T/bin/nightfall-backup" NF_TEST_BACKUP_OK=1
"$SHELL_BIN" "$SCRIPT" report > "$T/backup-ok.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const x=d.checks.find(x=>x.id==="backup-integrity"); if (!x || x.status!=="ok") process.exit(1);' "$T/backup-ok.json"
export NF_TEST_BACKUP_OK=0
"$SHELL_BIN" "$SCRIPT" report > "$T/backup-bad.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const x=d.checks.find(x=>x.id==="backup-integrity"); if (!x || x.status!=="fail") process.exit(1);' "$T/backup-bad.json"
unset NF_BACKUP_DIR NF_BACKUP_BIN NF_TEST_BACKUP_OK
printf 'TG=1\nTG_ROUTE_MODE=vpn\nTG_BOT=1\nTG_TOKEN=fixture-token\nTG_CHAT=12345\n' > "$T/root/etc/nightfall-monitor.conf"
mkdir -p "$T/proc/102"
printf '/bin/sh\000/usr/libexec/nightfall-bot\000' > "$T/proc/102/cmdline"
"$SHELL_BIN" "$SCRIPT" report > "$T/bot-ok.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const x=d.checks.find(x=>x.id==="telegram-bot-process"); if (!x || x.status!=="ok") process.exit(1);' "$T/bot-ok.json"
rm -f "$T/proc/102/cmdline"
"$SHELL_BIN" "$SCRIPT" report > "$T/bot-fail.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); const x=d.checks.find(x=>x.id==="telegram-bot-process"); if (!x || x.status!=="fail") process.exit(1);' "$T/bot-fail.json"
rm -rf "$T/proc/102"
printf 'TG=1\nTG_ROUTE_MODE=vpn\n' > "$T/root/etc/nightfall-monitor.conf"

# Missing user with useradd available.
rm -f "$T/bin/adduser"
export NF_TEST_USER_PRESENT=0
/bin/sh "$SCRIPT" report > "$T/useradd.json"
check_json "$T/useradd.json" missing ok fail

# Missing user with only adduser available.
rm -f "$T/bin/useradd"
printf '#!/bin/sh\nexit 0\n' > "$T/bin/adduser"; chmod +x "$T/bin/adduser"
"$SHELL_BIN" "$SCRIPT" report > "$T/adduser.json"
check_json "$T/adduser.json" missing ok fail

# Missing user and no creation utility.
rm -f "$T/bin/adduser"
"$SHELL_BIN" "$SCRIPT" report > "$T/neither.json"
check_json "$T/neither.json" missing missing fail

# When Telegram VPN routing is disabled, its dedicated account is not a system blocker.
printf "TG=0\nTG_ROUTE_MODE=\n" > "$T/root/etc/nightfall-monitor.conf"
/bin/sh "$SCRIPT" report > "$T/disabled.json"
"$NODE" -e '
	const fs=require("fs"), d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
	const by=Object.fromEntries(d.checks.map(x=>[x.id,x]));
	if (by["telegram-user"].status !== "not_applicable" || by["user-create"].status !== "not_applicable") process.exit(1);
' "$T/disabled.json"

# APK systems must be detected first and report package/version metadata.
printf "TG=1\nTG_ROUTE_MODE=vpn\n" > "$T/root/etc/nightfall-monitor.conf"
"$SHELL_BIN" "$SCRIPT" report > "$T/apk.json"
"$NODE" -e '
	const fs=require("fs"), d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
	const by=Object.fromEntries(d.checks.map(x=>[x.id,x]));
	if (d.platform.package_manager !== "apk") process.exit(1);
	if (by.curl.package !== "curl" || by.curl.version !== "curl-1.2-r0") process.exit(2);
' "$T/apk.json"

# OPKG-only systems must be detected and use opkg status for installed versions.
rm -f "$T/bin/apk"
"$SHELL_BIN" "$SCRIPT" report > "$T/opkg.json"
"$NODE" -e '
	const fs=require("fs"), d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
	const by=Object.fromEntries(d.checks.map(x=>[x.id,x]));
	if (d.platform.package_manager !== "opkg") process.exit(1);
	if (by.curl.package !== "curl" || by.curl.version !== "2.3.4-1") process.exit(2);
' "$T/opkg.json"

echo "System readiness audit tests passed"
