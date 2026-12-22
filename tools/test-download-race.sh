#!/bin/sh
# Exercise the real race without a network or release key. --list only fetches JSON.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export T NF_ROOT="$T/root" NF_TMP="$T/tmp" NF_MIRRORS=https://mirror.invalid/
mkdir "$T/bin"
if [ "${1:-}" = ash ]; then
	ln -s "$(command -v busybox)" "$T/bin/ash"
	TEST_SH="$T/bin/ash"
else
	TEST_SH=sh
fi
cat > "$T/bin/curl" <<'SH'
#!/bin/sh
while [ "$#" -gt 1 ]; do
	case "$1" in -o|-O) out=$2; shift ;; esac
	shift
done
case "$1" in https://mirror.invalid/*) side=mirror ;; *) side=direct ;; esac
if [ "$side" != "$winner" ]; then
	echo "$$" > "$T/$side.pid"
	exec sleep 15
fi
# Ensure the other download has actually started before returning.
while [ ! -s "$T/$loser.pid" ]; do sleep 0.1; done
echo '[{"tag_name":"v2.0.0"}]' > "$out"
SH
chmod +x "$T/bin/curl"
export PATH="$T/bin:$PATH"
assert_stopped() {
	pid=$(cat "$T/$1.pid")
	if kill -0 "$pid" 2>/dev/null; then
		echo "FAIL: $1 downloader $pid survived $2" >&2
		kill "$pid" 2>/dev/null || :
		exit 1
	fi
}
for winner in direct mirror; do
	if [ "$winner" = direct ]; then loser=mirror; else loser=direct; fi
	export winner loser
	timeout 8 "$TEST_SH" install-update.sh --list > "$T/result"
	grep -qx 'v2.0.0' "$T/result"
	assert_stopped "$loser" "$winner winning"
	echo "ok: $winner won, $loser downloader was reaped"
done

# Terminate only the installer, not its process group. Both transfers must
# disappear before the installer exits and removes the working directory.
rm -f "$T/direct.pid" "$T/mirror.pid"
winner=none
"$TEST_SH" install-update.sh --list > "$T/result" &
installer=$!
for side in direct mirror; do
	n=0
	while [ ! -s "$T/$side.pid" ]; do
		n=$((n + 1))
		[ "$n" -lt 50 ] || { echo "FAIL: $side never started" >&2; exit 1; }
		sleep 0.1
	done
done
kill -TERM "$installer"
if wait "$installer"; then echo "FAIL: interrupted installer reported success" >&2; exit 1; fi
assert_stopped direct interruption
assert_stopped mirror interruption
test -z "$(ls -A "$NF_TMP")"
echo "ok: installer interruption reaped both downloaders"
