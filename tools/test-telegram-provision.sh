#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
NODE=$(command -v node)
PROVISION="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-tg-provision"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/etc"
for tool in sh sed awk grep head ls basename rm cp cmp cat chmod; do
	ln -s "$(command -v "$tool")" "$T/bin/$tool"
done
export PATH="$T/bin"
export NF_CONF="$T/etc/nightfall-monitor.conf"
export NF_PASSWD_FILE="$T/etc/passwd"
export NF_ID_BIN="$T/bin/id"
export NF_TEST_BIN="$T/bin"
export NF_TEST_USER="$T/user-present"
export NF_TEST_PACKAGES="$T/packages.log"
: > "$NF_TEST_PACKAGES"
printf 'TG=1\nTG_ROUTE_MODE=vpn\n' > "$NF_CONF"
: > "$NF_PASSWD_FILE"

cat > "$T/bin/id" <<'SH'
#!/bin/sh
case "$*" in
	-u) echo 0 ;;
	nightfall-tg) [ -f "$NF_TEST_USER" ] ;;
	"-u nightfall-tg") [ -f "$NF_TEST_USER" ] && echo 1234 ;;
	"-g nightfall-tg") [ -f "$NF_TEST_USER" ] && echo 1234 ;;
	*) exit 1 ;;
esac
SH
chmod +x "$T/bin/id"

make_runtime_tools() {
	for tool in curl chown ip nft su; do
		cat > "$T/bin/$tool" <<'SH'
#!/bin/sh
[ -f "$NF_TEST_USER" ] || exit 1
[ "$0" != "$T/bin/su" ] || :
[ "$(basename "$0")" = su ] && echo 1234
exit 0
SH
		chmod +x "$T/bin/$tool"
	done
	cat > "$T/bin/useradd" <<'SH'
#!/bin/sh
printf 'nightfall-tg:x:1234:1234:Nightfall Telegram:/nonexistent:/bin/sh\n' >> "$NF_PASSWD_FILE"
: > "$NF_TEST_USER"
SH
	chmod +x "$T/bin/useradd"
}

cat > "$T/bin/apk" <<'SH'
#!/bin/sh
case "$1" in
	update) [ "${NF_TEST_APK_UPDATE_FAIL:-0}" = 0 ] || exit 1; echo apk-update >> "$NF_TEST_PACKAGES" ;;
	info) grep -q "apk-add:.*$3" "$NF_TEST_PACKAGES" ;;
	search) printf '%s-1.0-r0\n' "$3" ;;
	add)
		shift
		printf 'apk-add:%s\n' "$*" >> "$NF_TEST_PACKAGES"
		for pkg in "$@"; do
			case "$pkg" in
				curl) tool=curl ;;
				coreutils-chown) tool=chown ;;
				ip-full) tool=ip ;;
				nftables*) tool=nft ;;
				shadow-su) tool=su ;;
				*) tool= ;;
			esac
			if [ -n "$tool" ]; then
				cat > "$NF_TEST_BIN/$tool" <<'TOOL'
#!/bin/sh
[ -f "$NF_TEST_USER" ] || exit 1
[ "$(basename "$0")" = su ] && echo 1234
exit 0
TOOL
				chmod +x "$NF_TEST_BIN/$tool"
			fi
			if [ "$pkg" = shadow-useradd ]; then
				cat > "$NF_TEST_BIN/useradd" <<'USERADD'
#!/bin/sh
printf 'nightfall-tg:x:1234:1234:Nightfall Telegram:/nonexistent:/bin/sh\n' >> "$NF_PASSWD_FILE"
: > "$NF_TEST_USER"
USERADD
				chmod +x "$NF_TEST_BIN/useradd"
			fi
		done ;;
	*) exit 2 ;;
esac
SH
chmod +x "$T/bin/apk"

# check is strictly read-only: it must not refresh feeds or install packages.
if sh "$PROVISION" check > "$T/check.json"; then
	echo "check unexpectedly succeeded without account/tools" >&2
	exit 1
fi
if grep -Eq 'apk-update|apk-add' "$NF_TEST_PACKAGES"; then
	echo "check modified package state" >&2
	exit 1
fi

# ensure installs only exact missing Telegram prerequisites and creates the account.
sh "$PROVISION" ensure > "$T/ensure-apk.json"
"$NODE" -e '
	const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));
	if(!d.ok || d.mode!=="ensure" || d.user!=="nightfall-tg" || d.uid!==1234) process.exit(1);
	for(const p of ["shadow-useradd","shadow-su","curl","coreutils-chown","ip-full","nftables-json"])
		if(!d.packages.includes(p)) process.exit(2);
' "$T/ensure-apk.json"
grep -q '^apk-add:.*shadow-useradd' "$NF_TEST_PACKAGES"
grep -q '^apk-add:.*shadow-su' "$NF_TEST_PACKAGES"
# A second ensure is idempotent and does not reinstall anything.
cp "$NF_TEST_PACKAGES" "$T/packages.before"
sh "$PROVISION" ensure > "$T/ensure-again.json"
cmp -s "$NF_TEST_PACKAGES" "$T/packages.before"

# Existing account with a working runtime must pass read-only check.
sh "$PROVISION" check > "$T/check-ok.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); if(!d.ok || d.uid!==1234) process.exit(1)' "$T/check-ok.json"

# 3) Unavailable feeds must fail clearly without attempting package installation.
rm -f "$T/bin/su"
printf 'TG=1\nTG_ROUTE_MODE=vpn\n' > "$NF_CONF"
before=$(grep -c '^apk-add:' "$NF_TEST_PACKAGES" || :)
export NF_TEST_APK_UPDATE_FAIL=1
if sh "$PROVISION" ensure > "$T/feed-failure.json"; then
	echo "ensure unexpectedly succeeded with unavailable APK feeds" >&2; exit 1
fi
unset NF_TEST_APK_UPDATE_FAIL
after=$(grep -c '^apk-add:' "$NF_TEST_PACKAGES" || :)
[ "$before" = "$after" ] || { echo "package installation ran after feed update failure" >&2; exit 1; }
grep -Fq 'Не удалось обновить индекс APK' "$T/feed-failure.json" || {
	echo "feed failure did not return an actionable error" >&2; exit 1;
}
sh "$PROVISION" ensure > "$T/recovered-after-feed.json"

# 5) System/proxy mode needs curl only; it must not create the isolated VPN user
# or install VPN-only tools.
rm -f "$T/bin/curl" "$T/bin/useradd" "$NF_TEST_USER"
: > "$NF_PASSWD_FILE"
printf 'TG=1\nTG_ROUTE_MODE=system\n' > "$NF_CONF"
sh "$PROVISION" ensure > "$T/non-vpn.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); if(!d.ok || d.uid!==null) process.exit(1)' "$T/non-vpn.json"
grep -q '^apk-add:curl missing commands are resolved using the same verified package names.
rm -f "$T/bin/apk" "$T/bin/useradd" "$T/bin/su" "$T/bin/curl" "$T/bin/chown" "$T/bin/ip" "$T/bin/nft" "$NF_TEST_USER"
: > "$NF_PASSWD_FILE"
cat > "$T/bin/opkg" <<'SH'
#!/bin/sh
case "$1" in
	update) echo opkg-update >> "$NF_TEST_PACKAGES" ;;
	status) grep -q "opkg-install:.*$2" "$NF_TEST_PACKAGES" && printf 'Status: install user installed\\n' ;;
	list) for pkg in shadow-useradd shadow-su curl coreutils-chown ip-full nftables-json nftables-nojson nftables; do printf '%s - 1.0\n' "$pkg"; done ;;
	install)
		shift
		printf 'opkg-install:%s\n' "$*" >> "$NF_TEST_PACKAGES"
		for tool in curl chown ip nft su; do
			cat > "$NF_TEST_BIN/$tool" <<'TOOL'
#!/bin/sh
[ -f "$NF_TEST_USER" ] || exit 1
[ "$(basename "$0")" = su ] && echo 1234
exit 0
TOOL
			chmod +x "$NF_TEST_BIN/$tool"
		done
		cat > "$NF_TEST_BIN/useradd" <<'USERADD'
#!/bin/sh
printf 'nightfall-tg:x:1234:1234:Nightfall Telegram:/nonexistent:/bin/sh\n' >> "$NF_PASSWD_FILE"
: > "$NF_TEST_USER"
USERADD
		chmod +x "$NF_TEST_BIN/useradd" ;;
	*) exit 2 ;;
esac
SH
chmod +x "$T/bin/opkg"
sh "$PROVISION" ensure > "$T/ensure-opkg.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); if(!d.ok || d.package_manager!=="opkg") process.exit(1)' "$T/ensure-opkg.json"
grep -q '^opkg-install:.*shadow-useradd' "$NF_TEST_PACKAGES"
grep -q '^opkg-install:.*shadow-su' "$NF_TEST_PACKAGES"

echo "Telegram account provisioning tests passed"
 "$NF_TEST_PACKAGES"
[ ! -s "$NF_PASSWD_FILE" ] || { echo "non-VPN mode created a Telegram system account" >&2; exit 1; }
[ ! -e "$T/bin/useradd" ] || { echo "non-VPN mode installed a user-creation tool" >&2; exit 1; }

# OPKG fallback: missing commands are resolved using the same verified package names.
rm -f "$T/bin/apk" "$T/bin/useradd" "$T/bin/su" "$T/bin/curl" "$T/bin/chown" "$T/bin/ip" "$T/bin/nft" "$NF_TEST_USER"
: > "$NF_PASSWD_FILE"
cat > "$T/bin/opkg" <<'SH'
#!/bin/sh
case "$1" in
	update) echo opkg-update >> "$NF_TEST_PACKAGES" ;;
	status) grep -q "opkg-install:.*$2" "$NF_TEST_PACKAGES" && printf 'Status: install user installed\\n' ;;
	list) for pkg in shadow-useradd shadow-su curl coreutils-chown ip-full nftables-json nftables-nojson nftables; do printf '%s - 1.0\n' "$pkg"; done ;;
	install)
		shift
		printf 'opkg-install:%s\n' "$*" >> "$NF_TEST_PACKAGES"
		for tool in curl chown ip nft su; do
			cat > "$NF_TEST_BIN/$tool" <<'TOOL'
#!/bin/sh
[ -f "$NF_TEST_USER" ] || exit 1
[ "$(basename "$0")" = su ] && echo 1234
exit 0
TOOL
			chmod +x "$NF_TEST_BIN/$tool"
		done
		cat > "$NF_TEST_BIN/useradd" <<'USERADD'
#!/bin/sh
printf 'nightfall-tg:x:1234:1234:Nightfall Telegram:/nonexistent:/bin/sh\n' >> "$NF_PASSWD_FILE"
: > "$NF_TEST_USER"
USERADD
		chmod +x "$NF_TEST_BIN/useradd" ;;
	*) exit 2 ;;
esac
SH
chmod +x "$T/bin/opkg"
sh "$PROVISION" ensure > "$T/ensure-opkg.json"
"$NODE" -e 'const d=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); if(!d.ok || d.package_manager!=="opkg") process.exit(1)' "$T/ensure-opkg.json"
grep -q '^opkg-install:.*shadow-useradd' "$NF_TEST_PACKAGES"
grep -q '^opkg-install:.*shadow-su' "$NF_TEST_PACKAGES"

echo "Telegram account provisioning tests passed"
