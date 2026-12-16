#!/bin/sh
# Deterministic gateway diagnostics; no network or root privileges required.
set -eu
cd "$(dirname "$0")/.."
diag="$PWD/luci-app-nightfall-monitor/root/usr/libexec/nightfall-diag"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir "$tmp/bin"
cat > "$tmp/bin/ip" <<'EOF'
#!/bin/sh
case "$*" in
'-4 route get 1.1.1.1')
	case "$CASE" in
		no-route|no-route-online) exit 2 ;;
		ppp) echo '1.1.1.1 dev pppoe-wan src 192.0.2.2';;
		*) echo '1.1.1.1 via 10.109.0.1 dev wan src 10.109.75.205 uid 0'; echo '    cache';;
	esac ;;
'-4 neigh show to 10.109.0.1 dev wan')
	case "$CASE" in
		reachable|reachable-offline) echo '10.109.0.1 dev wan lladdr c0:19:44:13:de:16 REACHABLE';;
		stale) echo '10.109.0.1 dev wan lladdr c0:19:44:13:de:16 STALE';;
		failed|failed-online) echo '10.109.0.1 dev wan FAILED';;
		incomplete) echo '10.109.0.1 dev wan INCOMPLETE';;
		wrong-interface) echo '10.109.0.1 dev lan lladdr c0:19:44:13:de:16 REACHABLE';;
		wrong-ip) echo '10.109.0.2 dev wan lladdr c0:19:44:13:de:16 REACHABLE';;
	esac ;;
*) echo "Unexpected ip: $*" >&2; exit 2 ;;
esac
EOF
cat > "$tmp/bin/ping" <<'EOF'
#!/bin/sh
case "$*" in
'-c 3 -W 2 -I wan 10.109.0.1') [ "$CASE" = ping ] || exit 1 ;;
'-c 3 -W 2 1.1.1.1'|'-c 3 -W 2 8.8.8.8')
	case "$CASE" in reachable-offline|failed|incomplete|stale|wrong-interface|wrong-ip|no-route|absent-offline) exit 1;; esac ;;
*) echo "Unexpected ping: $*" >&2; exit 2 ;;
esac
echo 'round-trip min/avg/max = 29.0/30.0/31.0 ms'
EOF
cat > "$tmp/bin/nslookup" <<'EOF'
#!/bin/sh
exit 0
EOF
chmod +x "$tmp/bin/"*
run() { output=$(CASE="$1" PATH="$tmp/bin:$PATH" sh "$diag" check); }
has() { printf '%s\n' "$output" | grep -Fq "$1" || { printf 'Missing %s in:\n%s\n' "$1" "$output"; exit 1; }; }
lacks() { if printf '%s\n' "$output" | grep -Fq "$1"; then printf 'Unexpected %s in:\n%s\n' "$1" "$output"; exit 1; fi; }
run ping; has '✅ Шлюз 10.109.0.1: 30 мс'; lacks '⚠️ Шлюз'
run reachable; has '✅ Шлюз 10.109.0.1 доступен на канальном уровне (ARP)'; has '⚠️ Шлюз 10.109.0.1 не отвечает на ICMP'; has '✅ Интернет: 1.1.1.1 — 30 мс'; lacks '❌'
run reachable-offline; has '✅ Шлюз 10.109.0.1 доступен на канальном уровне (ARP)'; has '❌ Интернет: 1.1.1.1'
for c in absent-online failed-online; do
	run "$c"; has '⚠️ Шлюз 10.109.0.1 не отвечает на ICMP; интернет доступен'; lacks '❌ Шлюз'
done
for c in failed incomplete; do
	run "$c"; has '❌ Шлюз 10.109.0.1: не удалось разрешить MAC-адрес (ARP)'
done
for c in stale wrong-interface wrong-ip absent-offline; do
	run "$c"; has '⚠️ Шлюз 10.109.0.1 не отвечает на ICMP; доступность не подтверждена'; lacks 'доступен на канальном уровне'
done
run ppp; has '⚠️ Шлюз IPv4 не указан в маршруте до 1.1.1.1 (интерфейс pppoe-wan)'; has '✅ Интернет'
run no-route; has '❌ Не удалось определить маршрут до 1.1.1.1'
run no-route-online; has '⚠️ Не удалось определить маршрут до 1.1.1.1'; lacks '❌'
has '✅ DNS: ya.ru'
echo 'Gateway diagnostics regression tests passed'
