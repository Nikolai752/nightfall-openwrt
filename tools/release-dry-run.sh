#!/bin/sh
# Build the selected committed tree in a scratch directory; never use the live installer or a signing key.
set -eu
src=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
rev=${1:-HEAD}
commit=$(git -C "$src" rev-parse --verify --end-of-options "$rev^{commit}")
stage=$(mktemp -d); trap 'rm -rf "$stage"' EXIT
git -C "$src" archive --output="$stage/source.tar" "$commit"
mkdir "$stage/source"; tar -xf "$stage/source.tar" -C "$stage/source"; cd "$stage/source"
: "${PO2LMO:=po2lmo}"; export PO2LMO
command -v "$PO2LMO" >/dev/null || { echo 'Set PO2LMO first: PO2LMO=$(sh tools/prepare-po2lmo.sh)' >&2; exit 1; }
version=$(node -p "require('./luci-theme-nightfall/htdocs/luci-static/nightfall/version.json').version")
sh tools/check-release.sh "v$version" --allow-unreleased
VERSION="v$version" sh build-release.sh
(cd dist; sha256sum -c nightfall-root.tar.gz.sha256)
tar -tf dist/nightfall-root.tar.gz > "$stage/manifest"
for f in ./www/luci-static/nightfall/nightfall.js ./usr/libexec/nightfall-collector ./usr/lib/lua/luci/i18n/nightfall.zh-cn.lmo \
	./usr/lib/lua/luci/i18n/nightfall-monitor.zh-cn.lmo ./usr/lib/lua/luci/i18n/nightfall.en.lmo \
	./usr/lib/lua/luci/i18n/nightfall-monitor.en.lmo; do
	grep -Fxq "$f" "$stage/manifest" || { echo "Missing payload: $f" >&2; exit 1; }
done
printf 'Dry run OK: %.12s; unsigned archive validated in scratch. No tag, release, upload or installation.\n' "$commit"
