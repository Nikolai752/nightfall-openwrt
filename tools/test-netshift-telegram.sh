#!/bin/sh
# Isolated fixture: no real UCI, network or sing-box daemon.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
H="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-netshift-proxy"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export NF_NETSHIFT_UCI="$T/uci" NF_NETSHIFT_IP="$T/ip" NF_NETSHIFT_NETSTAT="$T/netstat"
export NF_NETSHIFT_FIXTURE="$T/config.json"
cat > "$T/uci" <<'SH'
#!/bin/sh
case "$2:$3" in
	show:netshift) printf 'netshift.main=section\nnetshift.off=section\nnetshift.dns=section\n' ;;
	get:netshift.settings) echo settings ;;
	get:netshift.settings.config_path) echo "$NF_NETSHIFT_FIXTURE" ;;
	get:netshift.main|get:netshift.off|get:netshift.dns) echo section ;;
	get:netshift.off.disabled) echo 1 ;;
	get:netshift.main.connection_type|get:netshift.off.connection_type) echo proxy ;;
	get:netshift.dns.connection_type) echo dns ;;
	get:netshift.main.mixed_proxy_enabled|get:netshift.off.mixed_proxy_enabled|get:netshift.dns.mixed_proxy_enabled) echo 1 ;;
	get:netshift.main.mixed_proxy_port) echo 2080 ;;
	get:netshift.main.mixed_proxy_auth) echo 1 ;;
	get:netshift.main.failover_direct) echo "${NF_NETSHIFT_TEST_FAILOVER:-0}" ;;
	*) exit 1 ;;
esac
SH
cat > "$T/ip" <<'SH'
#!/bin/sh
echo '    inet 192.168.1.1/24 scope global br-lan'
SH
cat > "$T/netstat" <<'SH'
#!/bin/sh
echo "tcp 0 0 192.168.1.1:2080 0.0.0.0:* LISTEN 123/${NF_NETSHIFT_TEST_PROCESS:-sing-box}"
SH
mkdir -p "$T/bin"
cat > "$T/bin/id" <<'SH'
#!/bin/sh
echo 0
SH
chmod +x "$T/uci" "$T/ip" "$T/netstat" "$T/bin/id"
export PATH="$T/bin:$PATH"
cat > "$NF_NETSHIFT_FIXTURE" <<'JSON'
{"inbounds":[{"tag":"main-mixed-in","type":"mixed","listen":"192.168.1.1","listen_port":2080,"users":[{"username":"tester","password":"p@ss:word"}]}],"route":{"rules":[{"inbound":"main-mixed-in","action":"route","outbound":"main-out"}]},"outbounds":[{"tag":"main-out","type":"selector","outbounds":["node-out"]},{"tag":"node-out","type":"vless"}]}
JSON
out=$(sh "$H" list)
printf '%s' "$out" | jq -e '.found and (.outputs|length)==1 and .outputs[0].id=="netshift://netshift/main"' >/dev/null
case "$out" in *tester*|*p%40ss*|*word*) echo "leaked proxy credentials"; exit 1;; esac
[ "$(sh "$H" resolve netshift://netshift/main)" = 'socks5h://tester:p%40ss%3Aword@192.168.1.1:2080' ]
if sh "$H" resolve netshift://netshift/off; then exit 1; fi
if sh "$H" resolve netshift://netshift/dns; then exit 1; fi
if NF_NETSHIFT_TEST_FAILOVER=1 sh "$H" resolve netshift://netshift/main; then exit 1; fi
if NF_NETSHIFT_TEST_PROCESS=other sh "$H" resolve netshift://netshift/main; then exit 1; fi
cp "$NF_NETSHIFT_FIXTURE" "$T/valid"
for filter in '.route.rules[0].outbound="direct-out"' '.outbounds[1].type="direct"' '.inbounds[0].listen_port=9999' '.inbounds[0].users=[]' '.inbounds[0].listen="203.0.113.1"'; do
	jq "$filter" "$T/valid" > "$NF_NETSHIFT_FIXTURE"
	if sh "$H" resolve netshift://netshift/main; then echo "unsafe proxy accepted: $filter"; exit 1; fi
done
echo "NetShift Telegram section proxy tests: PASS"
