#!/bin/sh
# Tests for install.sh download hardening: timeouts, mirror failover and
# validation of the downloaded install-update.sh before execution.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
. ./tools/test-signing.sh
export T
PASS=0; FAIL=0
ok() { PASS=$((PASS + 1)); echo "ok: $1"; }
bad() { FAIL=$((FAIL + 1)); echo "FAIL: $1"; }

mkdir -p "$T/bin" "$T/work"
# install-update.sh payload served by the "mirrors": executing it must create
# the marker file, so the test can tell a real run apart from a partial/garbage one.
cat > "$T/payload" <<'PL'
#!/bin/sh
# Nightfall installer v1
echo ran > "$T/ran"
PL
sign "$T/payload"

# Stub download clients. They log their args and behave per scenario file:
#   direct = hang | fail | partial | ok
# Behaviour of wget and curl is identical for simplicity; curl acts as backup.
make_clients() {
	for c in wget curl; do
		cat > "$T/bin/$c" <<CL
#!/bin/sh
echo "$c \$@" >> "$T/clients.log"
out=
prev=
for a in "\$@"; do
	[ "\$prev" = "-O" -o "\$prev" = "-o" ] && out="\$a"
	prev="\$a"
done
mode=\$(cat "$T/mode" 2>/dev/null || echo fail)
mirror=ok
case "\$*" in *ghfast.top*) mirror=ok;; *) mirror=fail;; esac
if [ "\$mode" = hang ] && [ "\$mirror" = fail ]; then
	sleep 30
	exit 1
fi
case "\$mode" in
partial) echo '#!/bin/sh' > "\$out"; echo 'incomplete-night' >> "\$out"; exit 0 ;;
html)    echo '<html>502 Bad Gateway</html>' > "\$out"; exit 0 ;;
esac
if [ "\$mirror" = fail ]; then
	exit 1
fi
case "\$*" in *.sig) cp "$T/payload.sig" "\$out" && exit 0 ;; esac
cp "$T/payload" "\$out" || exit 1
if [ "\$mode" = tamper ]; then echo "# changed" >> "\$out"; fi
exit 0
exit 1
CL
		chmod +x "$T/bin/$c"
	done
}

ROOT=$(cd "$(dirname "$0")/.." && pwd)
run_install() {
	rm -f "$T/clients.log" "$T/ran" 2>/dev/null
	rm -f "$T/ran"
	mkdir -p "$T/iso"
	fixture_installer "$ROOT/install.sh" "$T/iso/install.sh"
	( cd "$T/work" && PATH="$T/bin:$PATH" NF_DL_TIMEOUT=2 NF_MIRRORS="https://ghfast.top/" \
		sh "$T/iso/install.sh" > "$T/out.log" 2>&1 )
}

# 1. Direct fails, mirror succeeds -> payload executed via mirror.
echo fail > "$T/mode"; make_clients
run_install && ls "$T/ran" >/dev/null 2>&1 && \
grep -q 'ghfast.top' "$T/clients.log" \
	&& ok "mirror fallback executes payload" || bad "mirror fallback executes payload"
rm -f "$T/ran"

# 2. All sources fail leaving a non-empty partial file -> NOT executed, error shown.
echo partial > "$T/mode"; make_clients
if run_install; then
	bad "partial download must not execute"
else
	ls "$T/ran" >/dev/null 2>&1 && \
		bad "partial download executed payload" || ok "partial download not executed"
	grep -q 'Не удалось скачать' "$T/out.log" && ok "error message on total failure" \
		|| bad "error message on total failure"
fi

# 3. Mirror serves an HTML error page with exit 0 -> rejected by content check.
echo html > "$T/mode"; make_clients
run_install && bad "HTML error page must not execute" || ok "HTML error page rejected"

echo tamper > "$T/mode"
if run_install || [ -f "$T/ran" ]; then bad "tampered script"; else ok "tampered installer rejected"; fi

# 4. Timeout flags are passed to both download clients.
echo fail > "$T/mode"; make_clients
run_install 2>/dev/null
grep -q 'wget .*-T 2' "$T/clients.log" && ok "wget receives -T timeout" || bad "wget receives -T timeout"
grep -q 'curl .*--connect-timeout 2' "$T/clients.log" && ok "curl receives --connect-timeout" \
	|| bad "curl receives --connect-timeout"

# 5. Real blackhole stall with real wget: a silent TCP listener that accepts
#    but never answers. NF_INSTALL_URL points the script at it; the mirror list
#    also points at it, so every attempt stalls and must time out. The whole
#    script must finish in bounded time instead of hanging forever.
if command -v nc >/dev/null 2>&1 && command -v wget >/dev/null 2>&1; then
	nc -l 127.0.0.1 18099 >/dev/null 2>&1 &
	NC_PID=$!
	sleep 0.3
	rm -f "$T/bin/wget"   # use the real wget; curl stays a fast-failing stub
	cat > "$T/bin/curl" <<'CL'
#!/bin/sh
exit 1
CL
	chmod +x "$T/bin/curl"
	mkdir -p "$T/iso"
	fixture_installer "$ROOT/install.sh" "$T/iso/install.sh"
	start=$(date +%s)
	( cd "$T/work" && PATH="$T/bin:$PATH" NF_DL_TIMEOUT=2 \
		NF_INSTALL_URL="http://127.0.0.1:18099/install-update.sh" \
		NF_MIRRORS="http://127.0.0.1:18099/" \
		timeout 60 sh "$T/iso/install.sh" > "$T/out.log" 2>&1 ) || true
	kill $NC_PID 2>/dev/null || true
	end=$(date +%s)
	elapsed=$((end - start))
	# 2 stalls x wget(-T 2) ~= 4-8s expected; 60s ceiling proves no infinite hang.
	[ "$elapsed" -lt 30 ] && ok "stalled connection times out in bounded time (${elapsed}s)" \
		|| bad "stalled connection times out in bounded time (${elapsed}s)"
	grep -q 'Не удалось скачать' "$T/out.log" && ok "stall ends with proper error" \
		|| bad "stall ends with proper error"
else
	echo "skip: blackhole test needs nc and wget"
fi

echo "passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ]
