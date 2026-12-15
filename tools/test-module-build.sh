#!/bin/sh
# Check the same package-local builders used by LuCI, without a router or SDK.
set -eu
cd "$(dirname "$0")/.."
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
for pkg in luci-theme-nightfall luci-app-nightfall-monitor; do
    (
        cd "$pkg/modules"
        find . -name '*.part' | sed 's|^./||' | LC_ALL=C sort > "$stage/parts"
        awk '$1 ~ /[.]part$/ {print $1}' build.sh | LC_ALL=C sort > "$stage/manifest"
        diff -u "$stage/parts" "$stage/manifest"
    )
    sh "$pkg/modules/build.sh" "$stage/$pkg"
    awk '$1 == "bundle" {print $2, $3}' "$pkg/modules/build.sh" |
    while read -r file mode; do
        cmp "$pkg/$file" "$stage/$pkg/$file"
        if [ "$mode" = 755 ]; then
            test -x "$stage/$pkg/$file"
            sh -n "$stage/$pkg/$file"
        fi
    done
done
echo "Module manifests and package outputs verified"
