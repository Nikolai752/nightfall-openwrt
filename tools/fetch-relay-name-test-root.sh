#!/bin/sh
# Pinned official x86-64 OpenWrt fixture for native ash, ucode, usign and LuCI.
set -eu
[ "$#" -ge 1 ] && [ "$#" -le 2 ] || exit 2
out=$1; version=${2:-25.12.7}
case "$version" in
  25.12.6) sha=55e52bb34de582a1ebe56bd50f94ff54ac7c77f5bca9cae807656d1930456da4 ;;
  25.12.7) sha=abfb7f4c6d9bd0be7da610ae4eff3918a64c8c4373e9128d653adc27535e8651 ;;
  *) exit 2 ;;
esac
mkdir -p "$out"; cd "$out"
name=openwrt-$version-x86-64-rootfs.tar.gz
if [ ! -f "$name" ];then
 curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' --tlsv1.2 --max-time 120 --max-filesize 10485760 \
  "https://downloads.openwrt.org/releases/$version/targets/x86/64/$name" -o "$name"
fi
printf '%s  %s\n' "$sha" "$name" | sha256sum -c -
[ ! -e rootfs ] || { [ -f rootfs/lib/libc.so ] && grep -Fxq "DISTRIB_RELEASE='$version'" rootfs/etc/openwrt_release && exit 0; exit 1; }
mkdir rootfs;tar --no-same-owner --no-same-permissions -xzf "$name" -C rootfs
