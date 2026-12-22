#!/bin/sh
# Real usign keys, fake HTTP transport. Neither GitHub nor a router is needed.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export T NF_ROOT="$T/root" NF_TMP="$T/tmp" NF_MIRRORS="https://ghfast.top/ https://gh-proxy.com/"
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
	https://ghfast.top/*) dir=bad ;;
	https://gh-proxy.com/*) dir=good ;;
	*) exit 22 ;;
esac
cp "$T/$dir/${1##*/}" "$out"
SH
chmod +x "$T/bin/curl"
cp "$T/bin/curl" "$T/bin/wget"
export PATH="$T/bin:$PATH"
# With only the corrupt mirror a matching SHA-256 must not suffice.
if NF_MIRRORS=https://ghfast.top/ sh "$T/good/install-update.sh" --version 2.0.0; then exit 1; fi
test ! -e "$NF_ROOT/www"
test ! -e "$NF_TMP/nightfall-update.mirror"
# Run the documented command, substituting only the test bootstrap's hash.
hash=$(sha256sum install.sh | cut -d' ' -f1)
testhash=$(sha256sum "$T/good/install.sh" | cut -d' ' -f1)
for doc in README.md README.en.md README.zh-CN.md; do
	grep -F "$hash" "$doc" > "$T/command"
done
sed "s/$hash/$testhash/" "$T/command" | sh
ver="$NF_ROOT/www/luci-static/nightfall/version.json"
cmp "$ver" "$T/good/latest.json"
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
