#!/bin/sh
# Isolated tests: PATH contains only controlled command stubs, never host curl/su/chown.
set -eu
SCRIPT=${1:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-tg-provision}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
BIN="$TMP/bin"
DB="$TMP/users"
mkdir -p "$BIN"
: > "$DB"

# Minimal host utilities required by the helper, explicitly linked into the isolated PATH.
for tool in sed head awk grep wc tr cat chmod sh rm; do ln -s "$(command -v "$tool")" "$BIN/$tool"; done
cat > "$BIN/logger" <<'MOCK'
#!/bin/sh
exit 0
MOCK
cat > "$BIN/id" <<'MOCK'
#!/bin/sh
db=${NF_TEST_USERS:?}
if [ "$1" = -u ]; then
	awk -F: -v u="$2" '$1 == u { print $2; found=1 } END { exit !found }' "$db"
else
	awk -F: -v u="$1" '$1 == u { found=1 } END { exit !found }' "$db"
fi
MOCK
cat > "$BIN/apk" <<'MOCK'
#!/bin/sh
case "$1" in update) exit 0 ;; add) ;; *) exit 2 ;; esac
pkg=$2
echo "$pkg" >> "${NF_TEST_PACKAGES:?}"
case "$pkg" in
	curl) cmd=curl ;;
	shadow-su) cmd=su ;;
	coreutils-chown) cmd=chown ;;
	shadow-useradd) cmd=useradd ;;
	ip-full) cmd=ip-full ;;
	*) exit 3 ;;
esac
cat > "${NF_TEST_BIN:?}/$cmd" <<'CMD'
#!/bin/sh
if [ "$0" = "${NF_TEST_BIN}/useradd" ]; then
	for name do :; done
	[ -n "$name" ] || exit 2
	if grep -q "^$name:" "${NF_TEST_USERS}" ; then exit 9; fi
	printf '%s:1201\n' "$name" >> "${NF_TEST_USERS}"
fi
exit 0
CMD
chmod 755 "${NF_TEST_BIN:?}/$cmd"
MOCK
chmod 755 "$BIN/logger" "$BIN/id" "$BIN/apk"

export NF_TEST_USERS="$DB" NF_TEST_BIN="$BIN" NF_TEST_PACKAGES="$TMP/packages"
export PATH="$BIN"
export NF_CONF="$TMP/config"
export NF_PKG_MANAGER=apk NF_IP_FULL_PATH="$TMP/not-installed-ip-full"

# system mode: missing curl is installed; no VPN-only account/tools are provisioned.
printf 'TG="1"\nTG_ROUTE_MODE="system"\n' > "$NF_CONF"
if sh "$SCRIPT" check; then echo "FAIL: read-only check accepted missing curl"; exit 1; fi
[ ! -s "$NF_TEST_PACKAGES" ] || { echo "FAIL: check mode installed packages"; exit 1; }
sh "$SCRIPT" ensure
grep -q '^curl$' "$NF_TEST_PACKAGES"
[ ! -s "$DB" ] || { echo "FAIL: system mode created a user"; exit 1; }
sh "$SCRIPT" report | grep -q '^curl|found$'

# VPN mode: all missing commands plus useradd are installed; account creation is idempotent.
printf 'TG="1"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
sh "$SCRIPT" ensure
sh "$SCRIPT" ensure
for pkg in curl shadow-su coreutils-chown shadow-useradd ip-full; do
	grep -q "^$pkg$" "$NF_TEST_PACKAGES" || { echo "FAIL: package $pkg not installed"; exit 1; }
done
[ "$(wc -l < "$DB" | tr -d ' ')" = 1 ] || { echo "FAIL: user creation was not idempotent"; exit 1; }
[ "$(cat "$DB")" = "nightfall-tg:1201" ] || { echo "FAIL: unexpected user record"; exit 1; }
sh "$SCRIPT" report | grep -q '^user|found$'
sh "$SCRIPT" report | grep -q '^uid|1201

# Implicit VPN selection must honor TG_ROUTE_OUTPUT even without TG_IFACE.
printf 'TG="1"\nTG_ROUTE_OUTPUT="iface:zmwarp"\n' > "$NF_CONF"
sh "$SCRIPT" report | grep -q '^mode|vpn$'

# Reserved and out-of-range UIDs are rejected without rewriting existing accounts.
for uid in 0 65534 65535; do
	printf 'nightfall-tg:%s\n' "$uid" > "$DB"
	if sh "$SCRIPT" ensure >/dev/null 2>&1; then echo "FAIL: accepted UID $uid"; exit 1; fi
	[ "$(cat "$DB")" = "nightfall-tg:$uid" ] || { echo "FAIL: modified conflicting account"; exit 1; }
done

# Disabled Telegram is a no-op, including report mode.
printf 'TG="0"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
: > "$DB"
sh "$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: created a user while Telegram is disabled"; exit 1; }

echo "Telegram provisioning tests: PASS"

sh "$SCRIPT" report | grep -q '^ip_full|found

# Implicit VPN selection must honor TG_ROUTE_OUTPUT even without TG_IFACE.
printf 'TG="1"\nTG_ROUTE_OUTPUT="iface:zmwarp"\n' > "$NF_CONF"
sh "$SCRIPT" report | grep -q '^mode|vpn$'

# Reserved and out-of-range UIDs are rejected without rewriting existing accounts.
for uid in 0 65534 65535; do
	printf 'nightfall-tg:%s\n' "$uid" > "$DB"
	if sh "$SCRIPT" ensure >/dev/null 2>&1; then echo "FAIL: accepted UID $uid"; exit 1; fi
	[ "$(cat "$DB")" = "nightfall-tg:$uid" ] || { echo "FAIL: modified conflicting account"; exit 1; }
done

# Disabled Telegram is a no-op, including report mode.
printf 'TG="0"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
: > "$DB"
sh "$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: created a user while Telegram is disabled"; exit 1; }

echo "Telegram provisioning tests: PASS"

sh "$SCRIPT" check
rm -f "$BIN/ip-full"
if sh "$SCRIPT" check; then echo "FAIL: missing ip-full accepted"; exit 1; fi
sh "$SCRIPT" report | grep -q '^ip_full|missing

# Implicit VPN selection must honor TG_ROUTE_OUTPUT even without TG_IFACE.
printf 'TG="1"\nTG_ROUTE_OUTPUT="iface:zmwarp"\n' > "$NF_CONF"
sh "$SCRIPT" report | grep -q '^mode|vpn$'

# Reserved and out-of-range UIDs are rejected without rewriting existing accounts.
for uid in 0 65534 65535; do
	printf 'nightfall-tg:%s\n' "$uid" > "$DB"
	if sh "$SCRIPT" ensure >/dev/null 2>&1; then echo "FAIL: accepted UID $uid"; exit 1; fi
	[ "$(cat "$DB")" = "nightfall-tg:$uid" ] || { echo "FAIL: modified conflicting account"; exit 1; }
done

# Disabled Telegram is a no-op, including report mode.
printf 'TG="0"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
: > "$DB"
sh "$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: created a user while Telegram is disabled"; exit 1; }

echo "Telegram provisioning tests: PASS"

sh "$SCRIPT" ensure
sh "$SCRIPT" check

# Implicit VPN selection must honor TG_ROUTE_OUTPUT even without TG_IFACE.
printf 'TG="1"\nTG_ROUTE_OUTPUT="iface:zmwarp"\n' > "$NF_CONF"
sh "$SCRIPT" report | grep -q '^mode|vpn$'

# Reserved and out-of-range UIDs are rejected without rewriting existing accounts.
for uid in 0 65534 65535; do
	printf 'nightfall-tg:%s\n' "$uid" > "$DB"
	if sh "$SCRIPT" ensure >/dev/null 2>&1; then echo "FAIL: accepted UID $uid"; exit 1; fi
	[ "$(cat "$DB")" = "nightfall-tg:$uid" ] || { echo "FAIL: modified conflicting account"; exit 1; }
done

# Disabled Telegram is a no-op, including report mode.
printf 'TG="0"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
: > "$DB"
sh "$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: created a user while Telegram is disabled"; exit 1; }

echo "Telegram provisioning tests: PASS"
