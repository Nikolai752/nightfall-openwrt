#!/bin/sh
set -eu

ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
NODE=$(command -v node)
SHELL_BIN=$(command -v sh)
SCRIPT="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-system-check"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/root/etc" "$T/bin"

cat > "$T/root/etc/openwrt_release" <<'EOF'
DISTRIB_ID='OpenWrt'
DISTRIB_RELEASE='25.12.6'
DISTRIB_TARGET='mediatek/filogic'
EOF
printf "TG=1\nTG_ROUTE_MODE=vpn\n" > "$T/root/etc/nightfall-monitor.conf"

# Use host utilities for parsing/report generation, but isolate capability probes.
for x in sh sed head awk df uname date grep rm chmod; do
	command -v "$x" >/dev/null 2>&1 && ln -s "$(command -v "$x")" "$T/bin/$x"
done
for x in ubus uci ip base64 tar gzip sha256sum usign curl ping nslookup traceroute iwinfo nft conntrack etherwake chown apk; do
	printf '#!/bin/sh\nexit 0\n' > "$T/bin/$x"
	chmod +x "$T/bin/$x"
done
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
[ "${NF_TEST_SU_OK:-0}" = 1 ]
EOF
chmod +x "$T/bin/id" "$T/bin/su"

export PATH="$T/bin"
export NF_SYS_ROOT="$T/root"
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
	' "$1" "$2" "$3"
}

# Existing user: identity and su execution are validated without recreating it.
export NF_TEST_USER_PRESENT=1 NF_TEST_SU_OK=1
printf '#!/bin/sh\nexit 0\n' > "$T/bin/useradd"; chmod +x "$T/bin/useradd"
/bin/"$SHELL_BIN" "$SCRIPT" report > "$T/existing.json"
check_json "$T/existing.json" ok not_applicable

# Missing user with useradd available.
rm -f "$T/bin/adduser"
export NF_TEST_USER_PRESENT=0
/bin/sh "$SCRIPT" report > "$T/useradd.json"
check_json "$T/useradd.json" missing ok

# Missing user with only adduser available.
rm -f "$T/bin/useradd"
printf '#!/bin/sh\nexit 0\n' > "$T/bin/adduser"; chmod +x "$T/bin/adduser"
"$SHELL_BIN" "$SCRIPT" report > "$T/adduser.json"
check_json "$T/adduser.json" missing ok

# Missing user and no creation utility.
rm -f "$T/bin/adduser"
"$SHELL_BIN" "$SCRIPT" report > "$T/neither.json"
check_json "$T/neither.json" missing missing

# When Telegram VPN routing is disabled, its dedicated account is not a system blocker.
printf "TG=0\nTG_ROUTE_MODE=\n" > "$T/root/etc/nightfall-monitor.conf"
/bin/sh "$SCRIPT" report > "$T/disabled.json"
"$NODE" -e '
	const fs=require("fs"), d=JSON.parse(fs.readFileSync(process.argv[1],"utf8"));
	const by=Object.fromEntries(d.checks.map(x=>[x.id,x]));
	if (by["telegram-user"].status !== "not_applicable" || by["user-create"].status !== "not_applicable") process.exit(1);
' "$T/disabled.json"

echo "System readiness audit tests passed"
