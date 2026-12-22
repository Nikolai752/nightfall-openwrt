#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
L="$PWD/luci-app-nightfall-monitor/root/usr/libexec"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
cat >"$T/uci" <<'EOT'
#!/bin/sh
case "$3" in *.logfacility) echo "$SRC";; *.logqueries) echo 1;; esac
EOT
printf '#!/bin/sh\necho "dnsmasq[2]: query[A] system.example from 192.0.2.2"\n' >"$T/log"
chmod +x "$T/log" "$T/uci"
printf 'dnsmasq[2]: query[A] file.example from 192.0.2.3\n' >"$T/query"
SRC="$T/query" NF_DNSLOG="$T/query" NF_UCI="$T/uci" NF_LOGREAD="$T/log" sh "$L/nightfall-dns" top | grep -q 'file.example'
SRC= NF_DNSLOG="$T/query" NF_UCI="$T/uci" NF_LOGREAD="$T/log" sh "$L/nightfall-dns" top | grep -q 'system.example'
echo 'PASS: DNS file and syslog'
