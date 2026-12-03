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

cat > "$BIN/apk" <<'MOCK'
#!/bin/sh
case "$1" in update) exit 0 ;; add) ;; *) exit 2 ;; esac
pkg=$2
echo "$pkg" >> "${NF_TEST_PACKAGES:?}"
case "$pkg" in
	shadow-useradd)
		cat > "${NF_TEST_BIN:?}/useradd" <<'ADD'
#!/bin/sh
db=${NF_TEST_USERS:?}
for name do :; done
[ -n "$name" ] || exit 2
if grep -q "^$name:" "$db"; then exit 9; fi
printf '%s:1201\n' "$name" >> "$db"
echo created >> "${NF_TEST_CALLS:?}"
ADD
		chmod 755 "${NF_TEST_BIN:?}/useradd" ;;
	*) : ;;
esac
MOCK
chmod 755 "$BIN/id" "$BIN/apk"

export NF_TEST_USERS="$DB" NF_TEST_CALLS="$TMP/calls"
export NF_TEST_PACKAGES="$TMP/packages" NF_TEST_BIN="$BIN"
export PATH="$BIN:/usr/bin:/bin"
export NF_CONF="$TMP/config"

# system mode needs curl only and must not create a dedicated account.
printf 'TG="1"\nTG_ROUTE_MODE="system"\n' > "$NF_CONF"
sh "$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: system mode created a user"; exit 1; }

# VPN mode installs missing useradd, creates the account, and is idempotent.
printf 'TG="1"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
sh "$SCRIPT" ensure
sh "$SCRIPT" ensure
[ "$(wc -l < "$DB" | tr -d ' ')" = 1 ] || { echo "FAIL: user creation was not idempotent"; exit 1; }
grep -q '^shadow-useradd$' "$NF_TEST_PACKAGES" || { echo "FAIL: missing useradd package was not installed"; exit 1; }
[ "$(cat "$DB")" = "nightfall-tg:1201" ] || { echo "FAIL: unexpected user record"; exit 1; }

# An existing privileged/conflicting account must not be rewritten.
printf 'nightfall-tg:0\n' > "$DB"
if sh "$SCRIPT" ensure >/dev/null 2>&1; then
	echo "FAIL: accepted UID 0"
	exit 1
fi
[ "$(cat "$DB")" = "nightfall-tg:0" ] || { echo "FAIL: modified conflicting account"; exit 1; }

# Disabled Telegram is a no-op.
printf 'TG="0"\nTG_ROUTE_MODE="vpn"\n' > "$NF_CONF"
: > "$DB"
sh "$SCRIPT" ensure
[ ! -s "$DB" ] || { echo "FAIL: created a user while Telegram is disabled"; exit 1; }

echo "Telegram provisioning tests: PASS"
