#!/bin/sh
# Real usign keys, fake HTTP transport. Neither GitHub nor a router is needed.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export T NF_ROOT="$T/root" NF_TMP="$T/tmp"
unset NF_MIRRORS NF_DL_TIMEOUT
mkdir -p "$T/bin" "$T/good" "$T/stage/www/luci-static/nightfall"
. ./tools/test-signing.sh
fixture_installer install.sh "$T/good/install.sh"
fixture_installer install-update.sh "$T/good/install-update.sh"
fixture_installer luci-app-nightfall-monitor/root/usr/libexec/nightfall-update "$T/nightfall-update"
sign "$T/good/install-update.sh"
echo '{"version":"2.0.0"}' > "$T/good/latest.json"
sign "$T/good/latest.json"
cp "$T/good/latest.json" "$T/stage/www/luci-static/nightfall/version.json"
a=nightfall-root.tar.gz
tar -czf "$T/good/$a" -C "$T/stage" .
(cd "$T/good" && sha256sum "$a" > "$a.sha256")
sign "$T/good/$a"
cp -R "$T/good" "$T/bad"
echo changed >> "$T/bad/install.sh"
echo changed >> "$T/bad/install-update.sh"
echo '{"version":"99.0.0"}' > "$T/bad/latest.json"
echo changed >> "$T/bad/$a"
(cd "$T/bad" && sha256sum "$a" > "$a.sha256")
cat > "$T/bin/curl" <<'SH'
#!/bin/sh
while [ "$#" -gt 1 ]; do
	case "$1" in -o|-O) out=$2; shift ;; esac
	shift
done
case "$1" in
	https://gh-proxy.com/*) dir=$PRIMARY ;;
	https://ghproxy.net/*) dir=good ;;
	https://retired.invalid/*) echo "$1" >> "$T/requests"; exit 22 ;;
	*) exit 22 ;;
esac
printf '%s\n' "$1" >> "$T/requests"
cp "$T/$dir/${1##*/}" "$out"
SH
chmod +x "$T/bin/curl"
cp "$T/bin/curl" "$T/bin/wget"
export PATH="$T/bin:$PATH"
export PRIMARY=bad
# With only the corrupt mirror a matching SHA-256 must not suffice.
if NF_MIRRORS=https://gh-proxy.com/ sh "$T/good/install-update.sh" --version 2.0.0; then exit 1; fi
test ! -e "$NF_ROOT/www"
test ! -e "$NF_TMP/nightfall-update.mirror"
# Run the documented command, substituting only the test bootstrap's hash.
hash=$(sha256sum install.sh | cut -d' ' -f1)
testhash=$(sha256sum "$T/good/install.sh" | cut -d' ' -f1)
for doc in README.md README.en.md README.zh-CN.md; do
	grep -F "$hash" "$doc" > "$T/line"
	grep -Fq 'for m in gh-proxy.com ghproxy.net;' "$T/line"
	if [ -f "$T/command" ]; then cmp "$T/line" "$T/command"; else cp "$T/line" "$T/command"; fi
done
: > "$T/requests"
sed "s/$hash/$testhash/" "$T/command" | sh
ver="$NF_ROOT/www/luci-static/nightfall/version.json"
cmp "$ver" "$T/good/latest.json"
test "$(cat "$NF_TMP/nightfall-update.mirror")" = https://ghproxy.net/
# The default order must hold at each stage, including the signed installer.
for name in install.sh install-update.sh latest.json nightfall-root.tar.gz; do
	order=$(awk -F/ -v file="$name" '$NF == file { print $3 }' "$T/requests")
	test "$order" = "$(printf 'gh-proxy.com\nghproxy.net')"
done
# A stale cache entry must not displace a working primary or contact the fallback.
echo 'https://retired.invalid/' > "$NF_TMP/nightfall-update.mirror"
export PRIMARY=good
: > "$T/requests"
sed "s/$hash/$testhash/" "$T/command" | NF_ROOT="$T/primary-root" sh
cmp "$T/primary-root/www/luci-static/nightfall/version.json" "$T/good/latest.json"
if grep -qv '^https://gh-proxy\.com/' "$T/requests"; then exit 1; fi
test "$(cat "$NF_TMP/nightfall-update.mirror")" = https://gh-proxy.com/
echo '{"version":"1.9.9"}' > "$ver"
echo '{"state":"idle"}' > "$NF_TMP/nightfall-update.status"
sh "$T/nightfall-update" check | grep -q '"latest":"2.0.0","new":1'
grep -q '"state":"idle"' "$NF_TMP/nightfall-update.status"
sh "$T/nightfall-update" run
cmp "$ver" "$T/good/latest.json"
echo '{"version":"2.0.1"}' > "$ver"
if sh "$T/nightfall-update" run --allow-downgrade; then exit 1; fi
grep -q '2.0.1' "$ver"
echo "ok: mirror-only bootstrap, signed metadata and archive, retry, LuCI upgrade and rollback protection"
