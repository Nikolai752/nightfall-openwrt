#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
${CC:-cc} -std=c99 -Wall -Wextra -Werror -O2 -DDNS_OBSERVER_TEST "$ROOT/nightfall-dns-observer/src/nightfall-dns-observer.c" -o "$TMP/test-observer"
"$TMP/test-observer"
${CC:-cc} -std=c99 -Wall -Wextra -Werror -O2 "$ROOT/nightfall-dns-observer/src/nightfall-dns-observer.c" -o "$TMP/nightfall-dns-observer"
# Exercise the package recipe itself, including an SDK with level 1 (25.12)
# and mixed 2/3 input flags; preserve warnings-as-errors and a single definition.
mkdir -p "$TMP/include" "$TMP/build/nightfall-dns-observer"
: > "$TMP/rules.mk"; : > "$TMP/include/package.mk"
cp "$ROOT/nightfall-dns-observer/src/nightfall-dns-observer.c" "$TMP/build/nightfall-dns-observer/"
printf 'include %s/nightfall-dns-observer/Makefile\ncheck:\n\t$(Build/Compile)\n' "$ROOT" > "$TMP/Makefile"
for step in '1 1 2' '2 3 3' '3 1 3'; do
	set -- $step
	line=$(make -sf "$TMP/Makefile" -n check TOPDIR="$TMP" INCLUDE_DIR="$TMP/include" BUILD_DIR="$TMP/build" TARGET_CC="${CC:-cc}" TARGET_CPPFLAGS="-D_FORTIFY_SOURCE=$1" TARGET_CFLAGS="-O2 -D_FORTIFY_SOURCE=$2")
	test "$(printf '%s\n' "$line" | grep -o -- '-D_FORTIFY_SOURCE=[0-9]' | wc -l)" -eq 1
	printf '%s\n' "$line" | grep -Fq -- "-D_FORTIFY_SOURCE=$3"
	make -sf "$TMP/Makefile" check TOPDIR="$TMP" INCLUDE_DIR="$TMP/include" BUILD_DIR="$TMP/build" TARGET_CC="${CC:-cc}" TARGET_CPPFLAGS="-D_FORTIFY_SOURCE=$1" TARGET_CFLAGS="-O2 -D_FORTIFY_SOURCE=$2"
done
echo "DNS Observer build tests: all passed."
