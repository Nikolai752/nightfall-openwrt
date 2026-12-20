#!/bin/sh
# Real helper, isolated UCI/config/service fixtures. Never touch the host's DNS.
set -eu
cd "$(dirname "$0")/.."
L="$PWD/luci-app-nightfall-monitor/root/usr/libexec"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export T NF_DIR="$T" NF_PREV="$T/previous" NF_CONF="$T/config" NF_DNSLOG="$T/dns.log"
export NF_UCI="$T/uci" NF_CONFIG_TOOL="$T/settings" NF_NORESTART=1 NF_SYSCTL="$T/sysctl" NF_CONNTRACK_ACCT="$T/conntrack"
cat > "$NF_UCI" <<'UCI'
#!/bin/sh
stage=
while [ "${1#-}" != "$1" ]; do
	case "$1" in
		-q) shift ;;
		-t) stage="$2"; shift 2 ;;
		*) exit 42 ;;
	esac
done
cmd=$1; name=$2
case "$cmd" in
	changes) [ ! -e "$T/pending" ] || echo 'uncommitted edit'; exit 0 ;;
	get)
		case "$name" in
			'dhcp.@dnsmasq[0]') echo dnsmasq ;;
			*) cat "$T/${name##*.}" 2>/dev/null ;;
		esac; exit $? ;;
esac
[ -n "$stage" ] || exit 43
case "$cmd" in
	set|delete)
		key=${name%%=*}; key=${key##*.}
		case "$cmd" in set) name="$key=${name#*=}" ;; delete) name="$key" ;; esac
		printf '%s\t%s\n' "$cmd" "$name" >> "$stage/dhcp" ;;
	commit)
		[ ! -e "$T/fail-commit" ] || exit 1
		while IFS="$(printf '\t')" read -r op opt; do
			case "$op" in
				set) printf '%s\n' "${opt#*=}" > "$T/${opt%%=*}" ;;
				delete) rm -f "$T/$opt" ;;
			esac
		done < "$stage/dhcp"
		rm -f "$stage/dhcp" ;;
esac
UCI
cat > "$NF_CONFIG_TOOL" <<'CFG'
#!/bin/sh
if [ -e "$T/fail-config" ]; then
	echo '{"ok":false,"error":"mock write failure"}'
	exit 0
fi
printf '%s\n' "$2" > "$NF_CONF"
echo '{"ok":true}'
CFG
chmod +x "$NF_UCI" "$NF_CONFIG_TOOL"
apps() { sh "$L/nightfall-apps" "$1"; }
assert_ok() { [ "$1" = '{"ok":true}' ] || { echo "expected success, got: $1" >&2; exit 1; }; }
assert_failed() { case "$1" in *'"ok":false'*) ;; *) echo "expected failure, got: $1" >&2; exit 1;; esac; }
snapshot() { printf 'logqueries=0\nlogfacility=/var/log/previous-dns\n' > "$NF_PREV"; }
active() { echo 1 > "$T/logqueries"; echo "$NF_DNSLOG" > "$T/logfacility"; echo APPS=1 > "$NF_CONF"; }
echo 0 > "$NF_CONNTRACK_ACCT"
active
assert_failed "$(apps disable)"
assert_failed "$(apps enable)"
grep -qx APPS=1 "$NF_CONF"
grep -Fxq "$NF_DNSLOG" "$T/logfacility"
[ ! -e "$NF_PREV" ]
echo "ok: a lost snapshot cannot leave an unmanaged Nightfall DNS log"
snapshot
touch "$T/fail-commit" "$NF_DNSLOG" "$T/dns.map"
assert_failed "$(apps disable)"
[ -f "$NF_PREV" ] && [ -f "$NF_DNSLOG" ] && [ -f "$T/dns.map" ] && grep -qx 'APPS=1' "$NF_CONF"
rm "$T/fail-commit"; touch "$T/fail-config"
assert_failed "$(apps disable)"
[ -f "$NF_PREV" ] && grep -qx '/var/log/previous-dns' "$T/logfacility" && grep -qx APPS=1 "$NF_CONF"
rm "$T/fail-config"
assert_ok "$(apps disable)"
[ ! -e "$NF_PREV" ] && [ ! -e "$NF_DNSLOG" ] && grep -qx APPS=0 "$NF_CONF"
echo "ok: snapshots survive UCI/JSON failures, disable is retryable"
echo 1 > "$T/logqueries"; echo /var/log/custom > "$T/logfacility"
assert_ok "$(apps disable)"
grep -qx /var/log/custom "$T/logfacility"; grep -qx 1 "$T/logqueries"
snapshot
assert_ok "$(apps disable)"
grep -qx /var/log/custom "$T/logfacility"; grep -qx 1 "$T/logqueries"
echo "ok: keeps manually owned DNS with and without a Nightfall snapshot"
touch "$T/pending"
assert_failed "$(apps enable)"
[ ! -e "$NF_PREV" ]; rm "$T/pending"
echo 0 > "$T/logqueries"; echo /var/log/previous-dns > "$T/logfacility"
assert_failed "$(NF_CONNTRACK_ACCT="$T/missing" apps enable)"
assert_failed "$(NF_SYSCTL="$T/config/bad" apps enable)"
grep -qx APPS=0 "$NF_CONF"
grep -qx 0 "$T/logqueries"
grep -qx 0 "$NF_CONNTRACK_ACCT"
# A successful write is insufficient if the kernel still reports zero.
mkdir "$T/bin"
cat > "$T/bin/cat" <<'CAT'
#!/bin/sh
if [ "$1" = "$NF_CONNTRACK_ACCT" ] && grep -qx 1 "$1"; then
	touch "$T/readback"
	echo 0
else
	PATH="${PATH#*:}" exec cat "$@"
fi
CAT
chmod +x "$T/bin/cat"
assert_failed "$(PATH="$T/bin:$PATH" apps enable)"
[ -e "$T/readback" ]
grep -qx APPS=0 "$NF_CONF"
grep -qx 0 "$T/logqueries"
echo 0 > "$NF_CONNTRACK_ACCT"
touch "$T/fail-config"
assert_failed "$(apps enable)"
grep -qx 0 "$NF_CONNTRACK_ACCT"
[ ! -e "$NF_SYSCTL" ]
grep -qx 0 "$T/logqueries"; grep -qx /var/log/previous-dns "$T/logfacility"; [ -f "$NF_PREV" ]
rm "$T/fail-config"
assert_ok "$(apps enable)"
grep -qx 1 "$NF_CONNTRACK_ACCT"
grep -Fxq 'net.netfilter.nf_conntrack_acct=1' "$NF_SYSCTL"
grep -qx 1 "$T/logqueries"; grep -Fxq "$NF_DNSLOG" "$T/logfacility"; grep -qx APPS=1 "$NF_CONF"
assert_ok "$(apps disable)"
echo "ok: pending LuCI edits are not committed; failed enable rolls back and retries"
# Writing UCI is not enough: a failed dnsmasq restart must prevent success.
cat > "$T/dns-init" <<'INIT'
#!/bin/sh
[ "$1" = restart ] && [ ! -e "$T/fail-restart" ]
INIT
chmod +x "$T/dns-init"
active; snapshot; touch "$T/fail-restart"
assert_failed "$(NF_NORESTART= NF_DNS_INIT="$T/dns-init" apps disable)"
[ -f "$NF_PREV" ]; grep -qx APPS=1 "$NF_CONF"
rm "$T/fail-restart"
assert_ok "$(NF_NORESTART= NF_DNS_INIT="$T/dns-init" apps disable)"
[ ! -e "$NF_PREV" ]; grep -qx APPS=0 "$NF_CONF"
echo "ok: service restart failures preserve the snapshot for retry"
# Exercise the exact uninstall guard without running any uninstall side effects.
eval "$(sed -n '/^restore_dns_before_uninstall() {$/,/^}$/p' uninstall.sh)"
cat > "$T/legacy" <<'LEGACY'
#!/bin/sh
[ "$1" != disable ] || touch "$T/legacy-called"
exit 0
LEGACY
chmod +x "$T/legacy"
active
if restore_dns_before_uninstall "$NF_PREV" "$T/legacy"; then exit 1; fi
echo /var/log/custom > "$T/logfacility"
restore_dns_before_uninstall "$NF_PREV" "$T/legacy"
active; snapshot
! restore_dns_before_uninstall "$NF_PREV" "$T/legacy"
[ ! -e "$T/legacy-called" ]; [ -f "$NF_PREV" ]
touch "$T/fail-config"
! restore_dns_before_uninstall "$NF_PREV" "$L/nightfall-apps"
[ -f "$NF_PREV" ]
rm "$T/fail-config"
restore_dns_before_uninstall "$NF_PREV" "$L/nightfall-apps"
[ ! -e "$NF_PREV" ]
for f in /etc/nightfall-apps.list /etc/nightfall-apps.prev; do
	grep -Fxq "$f" luci-app-nightfall-monitor/root/lib/upgrade/keep.d/nightfall-monitor
done
echo "ok: guarded uninstall and sysupgrade preservation"
