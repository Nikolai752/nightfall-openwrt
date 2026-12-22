#!/bin/sh
# Trusted bootstrap. Never execute an adjacent file or a mirror response unsigned.
set -eu
URL=${NF_INSTALL_URL:-https://github.com/Nikolai752/nightfall-openwrt/releases/latest/download/install-update.sh}
MIRRORS=${NF_MIRRORS-"https://ghfast.top/ https://gh-proxy.com/ https://mirror.ghproxy.com/"}
TMO=${NF_DL_TIMEOUT:-15}
command -v usign >/dev/null 2>&1 || { echo "Установите usign (apk add usign или opkg install usign)." >&2; exit 1; }
D=$(mktemp -d "${TMPDIR:-/tmp}/nightfall-bootstrap.XXXXXX")
trap 'rm -rf "$D"' EXIT
cat > "$D/key" <<'KEY'
untrusted comment: Nightfall release key
RWRjPPmozW9U+pdpKtqOwjdoNVx5jLQ1sLpJOKWfdA7g+blLlVC6dY1v
KEY
download() {
	wget -q -T "$TMO" -O "$2" "$1" 2>/dev/null ||
	curl -fsSL --connect-timeout "$TMO" --max-time "$((TMO * 3))" -o "$2" "$1" 2>/dev/null
}
verify() {
	usign -V -m "$D/installer" -p "$D/key" -x "$D/sig" >/dev/null 2>&1 &&
	[ "$(sed -n '2p' "$D/installer")" = '# Nightfall installer v1' ]
}

# In offline mode the script and its signature must both be present.
case "$0" in
*/*)
	dir=$(dirname "$0")
	if [ -f "$dir/install-update.sh" ] && [ -f "$dir/install-update.sh.sig" ]; then
		cp "$dir/install-update.sh" "$D/installer"
		cp "$dir/install-update.sh.sig" "$D/sig"
		verify || { echo "Неверная подпись install-update.sh" >&2; exit 1; }
		if [ "$#" = 0 ] && [ -f "$dir/nightfall-root.tar.gz" ]; then
			set -- --file "$dir/nightfall-root.tar.gz"
		fi
		sh "$D/installer" "$@"
		exit 0
	fi ;;
esac
for prefix in "" $MIRRORS; do
	if download "$prefix$URL" "$D/installer" &&
	   download "$prefix$URL.sig" "$D/sig" && verify; then
		sh "$D/installer" "$@"
		exit 0
	fi
done
echo "Не удалось скачать и проверить подпись install-update.sh" >&2
exit 1
