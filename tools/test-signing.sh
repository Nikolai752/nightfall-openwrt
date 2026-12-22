#!/bin/sh
# Source only in an isolated test directory. Never override keys at runtime.
usign -G -s "$T/test.sec" -p "$T/test.pub" || exit 1
fixture_installer() {
	release_key=$(tail -n1 luci-theme-nightfall/root/etc/nightfall-release.pub)
	grep -Fxq "$release_key" "$1" || exit 1
	sed "s|^$release_key$|$(tail -n1 "$T/test.pub")|" "$1" > "$2" || exit 1
}
sign() { usign -S -s "$T/test.sec" -m "$1" -x "$1.sig" || exit 1; }
