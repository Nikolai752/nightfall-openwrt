#!/bin/sh
# Runtime regression tests for Collector SIGTERM, child sleep cleanup and persistence flush.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
HELPER="$ROOT/luci-app-nightfall-monitor/root/usr/libexec/nightfall-collector-lifecycle"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
mkdir -p "$T/data"

cat > "$T/runner.sh" <<'RUNNER'
#!/bin/sh
set -eu
. "$HELPER"
DIR=$TEST_DIR
persist() { echo flush >> "$TEST_LOG"; }
printf '%s\n' "$$" > "$DIR/pid"
collector_install_traps
collector_wait 60
RUNNER
chmod +x "$T/runner.sh"

export HELPER TEST_DIR="$T/data" TEST_LOG="$T/persist.log"
"$T/runner.sh" &
first=$!
child=""
n=0
while [ "$n" -lt 50 ]; do
	child=$(ps -o pid= --ppid "$first" 2>/dev/null | awk 'NR == 1 { gsub(/[[:space:]]/, ""); print; exit }')
	[ -n "$child" ] && break
	sleep 0.05
	n=$((n + 1))
done
[ -n "$child" ] || { echo "FAIL: collector sleep child was not started" >&2; exit 1; }
kill -TERM "$first"
wait "$first"
if kill -0 "$child" 2>/dev/null; then
	echo "FAIL: sleep child survived collector SIGTERM" >&2
	exit 1
fi
[ "$(wc -l < "$TEST_LOG")" -eq 1 ] || { echo "FAIL: persistence must flush exactly once" >&2; exit 1; }
[ ! -e "$TEST_DIR/pid" ] || { echo "FAIL: stale PID file remained after graceful stop" >&2; exit 1; }

# Start a replacement only after the previous instance has fully exited.
"$T/runner.sh" &
second=$!
child=""
n=0
while [ "$n" -lt 50 ]; do
	child=$(ps -o pid= --ppid "$second" 2>/dev/null | awk 'NR == 1 { gsub(/[[:space:]]/, ""); print; exit }')
	[ -n "$child" ] && break
	sleep 0.05
	n=$((n + 1))
done
[ -n "$child" ] || { echo "FAIL: replacement collector did not start" >&2; exit 1; }
kill -TERM "$second"
wait "$second"
[ "$(wc -l < "$TEST_LOG")" -eq 2 ] || { echo "FAIL: each instance must flush once" >&2; exit 1; }
[ ! -e "$TEST_DIR/pid" ] || { echo "FAIL: replacement PID file remained" >&2; exit 1; }

echo "Collector graceful-shutdown checks passed"
