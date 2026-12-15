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
collector_lock || exit 1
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
	child=$(ps -o pid=,comm= --ppid "$first" 2>/dev/null | awk '$2 == "sleep" { print $1; exit }')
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
	child=$(ps -o pid=,comm= --ppid "$second" 2>/dev/null | awk '$2 == "sleep" { print $1; exit }')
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
# Run real competing shells with only the required applets on PATH.
mkdir "$T/bin"
for app in mkdir rmdir rm cat sleep; do ln -s "$(command -v "$app")" "$T/bin/$app"; done
python3 - "$T" <<'PY'
import os, pathlib, signal, subprocess, sys, time
root = pathlib.Path(sys.argv[1])
data = root / 'data'
env = dict(os.environ, PATH=str(root / 'bin'))
def run():
    return subprocess.Popen([str(root / 'runner.sh')], env=env, start_new_session=True)
def ready(processes):
    for _ in range(500):
        for p in processes:
            if p.poll() is not None:
                continue
            children = pathlib.Path(f'/proc/{p.pid}/task/{p.pid}/children')
            try:
                for child in children.read_text().split():
                    if pathlib.Path('/proc', child, 'comm').read_text().strip() == 'sleep' and (data/'pid').read_text().strip() == str(p.pid):
                        return p, int(child)
            except (FileNotFoundError, ProcessLookupError):
                # A losing process can exit between open and read of /proc.
                pass
        time.sleep(.01)
    raise AssertionError('no winner')
# PID belongs to a live process, but the start time does not match.
(data / f'.collector.{os.getpid()}.0' / 'held').mkdir(parents=True)
for sig in (signal.SIGINT, signal.SIGKILL, signal.SIGTERM):
    group = [run() for _ in range(12)]
    try:
        winner, child = ready(group)
        for p in group:
            if p != winner:
                assert p.wait(timeout=6) == 1
        assert run().wait(timeout=5) == 1
        winner.send_signal(sig)
        assert winner.wait(timeout=5) == (-sig if sig == signal.SIGKILL else 0)
        if sig == signal.SIGKILL:
            os.kill(child, 0)
            replacement = run()
            group.append(replacement)
            ready([replacement])
            os.kill(child, 0)
            replacement.terminate()
            assert replacement.wait(timeout=5) == 0
    finally:
        for p in group:
            try:
                os.killpg(p.pid, signal.SIGKILL)
            except ProcessLookupError:
                pass
            p.wait()
assert (root/'persist.log').read_text().splitlines() == ['flush'] * 5
print('Collector contention, PID reuse, INT, KILL, TERM and live orphan checks passed')
PY
