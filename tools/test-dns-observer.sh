#!/bin/sh
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT HUP INT TERM
\${CC:-cc} -std=c99 -Wall -Wextra -Werror -O2 -DDNS_OBSERVER_TEST "$ROOT/tools/nightfall-dns-observer.c" -o "$TMP/test-observer"
"$TMP/test-observer"
\${CC:-cc} -std=c99 -Wall -Wextra -Werror -O2 "$ROOT/tools/nightfall-dns-observer.c" -o "$TMP/nightfall-dns-observer"
echo "DNS Observer build tests: all passed."
