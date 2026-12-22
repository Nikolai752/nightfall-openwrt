#!/bin/sh
# Build exactly the same OpenWrt verifier in CI and for releases.
set -eu
rev=c4c72b1b07945ee192361dc751291a7c98d6adcd
dir=$(mktemp -d "${RUNNER_TEMP:-/tmp}/nightfall-usign.XXXXXX")
git init -q "$dir"
git -C "$dir" fetch -q --depth=1 https://github.com/openwrt/usign.git "$rev"
git -C "$dir" checkout -q --detach "$rev"
cmake -S "$dir" -B "$dir/build" >&2
cmake --build "$dir/build" >&2
printf '%s\n' "$dir/build"
