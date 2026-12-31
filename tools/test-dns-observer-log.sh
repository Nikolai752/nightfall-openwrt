#!/bin/sh
# Run only in a fresh, isolated ARM64 OpenWrt VM with a LAN bridge,
# APPS=1, LITE=0, TG=0 and the collector installed but stopped.
set -eu
[ "$#" = 1 ] && [ "$1" = --disposable-vm ] || exit 2
service=/etc/init.d/nightfall-collector
if "$service" running; then echo "Collector already running" >&2; exit 1; fi
mark="observer-test-$$"
logger -t "$mark" begin
logs() { logread | sed -n "/$mark.*begin/,\$p"; }
expect() {
	for i in 1 2 3 4 5; do
		logs | grep -E "$1" && return 0
		sleep 1
	done
	logs >&2
	exit 1
}

trap '"$service" stop' EXIT
"$service" start
info='daemon\.info nightfall-dns-observer\[[0-9]+\]: '
expect "${info}Nightfall DNS Observer: passive capture on "
expect "${info}Map format: "
"$service" stop
trap - EXIT
expect "${info}Observer stopped: packets=[0-9]+ dns_responses="
if logs | grep -E 'daemon\.err nightfall-dns-observer'; then exit 1; fi

# Force a real interface lookup failure under procd without respawning.
cleanup() { ubus call service delete '{"name":"nf-failure"}'; }
trap cleanup EXIT
ubus call service set '{"name":"nf-failure","instances":{"bad":{"command":["/usr/sbin/nightfall-dns-observer","nf-no-such-if"],"stderr":true,"stdout":true}}}'
expect 'daemon\.err nightfall-dns-observer\[[0-9]+\]: Unknown interface: nf-no-such-if'
