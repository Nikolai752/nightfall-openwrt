#!/bin/sh
# Local-only tests for nightfall-tg-provision. Run from repository root.
set -eu
SCRIPT=${1:-luci-app-nightfall-monitor/root/usr/libexec/nightfall-tg-provision}
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
BIN="$TMP/bin"
DB="$TMP/users"
mkdir -p "$BIN"
: > "$DB"

cat > "$BIN/id" <<'MOCK'
#!/bin/sh
db=${NF_TEST_USERS:?}
if [ "$1" = -u ]; then
	awk -F: -v u="$2" '$1 == u { print $2; found=1 } END { exit !found }' "$db"
else
	awk -F: -v u="$1" '$1 == u { found=1 } END { exit !found }' "$db"
fi
MOCK
cat > "$BIN/useradd" <<'MOCK'
#!/bin/sh
db=${NF_TEST_USERS:?}
name=${!#}
[ -n "$name" ] || exit 2
if grep -q "^$name:" "$db"; then exit 9; fi
printf '%s:1201\n' "$name" >> "$db"
echo created >> "${NF_TEST_CALLS:?}"
MOCK
cat > "$BIN/apk" <<'MOCK'
#!/bin/sh
[ "$1" = add ] || exit 2
pkg=$2
echo "$pkg" >> "${NF_TEST_PACKAGES:?}"
case "$pkg" in
	shadow-useradd)
		cat > "${NF_TEST_BIN:?}/useradd" <<'ADD'
#!/bin/sh
db=${NF_TEST_USERS:?}
name=${!#}
printf '%s:1201\n' "$name" >> "$db"
echo created >> "${NF_TEST_CALLS:?}"
ADD
		chmod 755 "${NF_TEST_BIN:?}/useradd" ;;
	*) : ;;
esac
MOCK
# BusyBox ash accepts ${!#}; POSIX shells do not. Use a portable last-argument parser.
sed -i 's/name=${!#}/for name do :; done/' "$BIN/useradd"
chmod 755 "$BIN/id" "$BIN/useradd" "$BIN/apk"

export NF_TEST_USERS="$DB" NF_TEST_CALLS="$TMP/calls"
export NF_TEST_PACKAGES="$TMP/packages" NF_TEST_BIN="$BIN"
export PATH="$BIN:/usr/bin:/bin"
export NF_CONF="$TMP/config"

# system mode needs curl only and must not create a dedicated account.
printf 'TG="1"\nTG_ROUTE_MODE="system"\n' > "$NF_CONF"
"$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: system mode created a user"; exit 1; }

# VPN mode creates the user once; the second run is idempotent.
printf 'TG="1"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
"$SCRIPT" ensure
"$SCRIPT" ensure
[ "$(wc -l < "$DB" | tr -d ' ')" = 1 ] || { echo "FAIL: user creation was not idempotent"; exit 1; }
grep -q '^shadow-useradd { echo "FAIL: unexpected user record"; exit 1; }

# An existing privileged/conflicting account must not be rewritten.
printf 'nightfall-tg:0\n' > "$DB"
if "$SCRIPT" ensure >/dev/null 2>&1; then
	echo "FAIL: accepted UID 0"
	exit 1
fi
[ "$(cat "$DB")" = "nightfall-tg:0" ] || { echo "FAIL: modified conflicting account"; exit 1; }

# Disabled Telegram is a no-op.
printf 'TG="0"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
: > "$DB"
"$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: created a user while Telegram is disabled"; exit 1; }

echo "Telegram provisioning tests: PASS"
 "$NF_TEST_PACKAGES" || { echo "FAIL: missing useradd package was not installed"; exit 1; }
[ "$(cat "$DB")" = "nightfall-tg:1201" ] || { echo "FAIL: unexpected user record"; exit 1; }

# An existing privileged/conflicting account must not be rewritten.
printf 'nightfall-tg:0\n' > "$DB"
if "$SCRIPT" ensure >/dev/null 2>&1; then
	echo "FAIL: accepted UID 0"
	exit 1
fi
[ "$(cat "$DB")" = "nightfall-tg:0" ] || { echo "FAIL: modified conflicting account"; exit 1; }

# Disabled Telegram is a no-op.
printf 'TG="0"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
: > "$DB"
"$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: created a user while Telegram is disabled"; exit 1; }

echo "Telegram provisioning tests: PASS"
