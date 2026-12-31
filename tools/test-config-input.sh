#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
L=luci-app-nightfall-monitor/root/usr/libexec
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export NF_CONF="$T/conf" NF_NORESTART=1 NF_DIR="$T" NF_DEF="$L/../share/nightfall/nightfall-monitor.conf.default"
export NF_LOGO="$T/logo" NF_BGPHOTO="$T/bg"
reject() {
	cp "$NF_CONF" "$T/before"
	sh "$L/nightfall-config" "$@" | grep -q '"ok":false'
	cmp "$NF_CONF" "$T/before"
}
: > "$NF_CONF"
reject set 'TEMP_WARN TEMP_CRIT=10'
reject set 'TG_CHAT'
for sep in "$(printf '\r')" '
'; do
	reject set "TG_CHAT=123456${sep}ignored"
	reject set "TG_TOKEN=123456:AAAAAAAAAAAAAAAAAAAA${sep}ignored"
	reject logo-set "data:image/png;base64,QQ==${sep}ignored"
	reject bg-set "data:image/jpeg;base64,QQ==${sep}ignored"
done
test ! -e "$NF_LOGO" && test ! -e "$NF_BGPHOTO"
printf 'TG_CHAT=123456\n' > "$NF_CONF"
reject set TG_CHAT=654321 'TG_CHAT=123456
ignored'
mkdir "$T/bin"
printf '#!/bin/sh\nexit 1\n' > "$T/bin/awk"
chmod +x "$T/bin/awk"
PATH="$T/bin:$PATH" reject set TG_CHAT=654321
printf 'echo ran > "%s/ran"\nFAN_ALERTS=0\n' "$T" > "$NF_CONF"
sh "$L/nightfall-fan-alert" 0 0
sh "$L/nightfall-speed" invalid >/dev/null 2>&1 || :
NF_LIFECYCLE="$T/missing" sh "$L/nightfall-collector" >/dev/null 2>&1 || :
test ! -e "$T/ran"
# Upgrade/old-backup omission defaults to on, independent from TG_ALERTS.
printf 'TG_ALERTS=0\n' > "$NF_CONF"
for cmd in get get-view; do
  sh "$L/nightfall-config" "$cmd" | grep -q '"TG_RECOVERY_NOTICE":"1"'
done
sh "$L/nightfall-config" set TG_ALERTS=1 TG_RECOVERY_NOTICE=0 | grep -q '"ok":true'
grep -qx 'TG_ALERTS=1' "$NF_CONF"
grep -qx 'TG_RECOVERY_NOTICE=0' "$NF_CONF"
sh "$L/nightfall-config" get | grep -q '"TG_RECOVERY_NOTICE":"0"'
sh "$L/nightfall-config" set TG_ALERTS=0 | grep -q '"ok":true'
grep -qx 'TG_RECOVERY_NOTICE=0' "$NF_CONF"
reject set TG_RECOVERY_NOTICE=9
reject set TG_RECOVERY_NOTICE=0 TG_ALERTS=9
sh "$L/nightfall-config" set TG_RECOVERY_NOTICE= | grep -q '"ok":true'
grep -qx 'TG_RECOVERY_NOTICE=1' "$NF_CONF"
echo "ok: independent recovery notice defaults, persistence and validation"
echo "ok: config is data, invalid input and write errors preserve the original"
