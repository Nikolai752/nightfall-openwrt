#!/bin/sh
# Native build in a caller-supplied scratch directory; never install on a router or publish packages.
set -eu
src=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
name=openwrt-sdk-25.12.6-mediatek-filogic_gcc-14.3.0_musl.Linux-x86_64.tar.zst
sha=1c04ac47bdfc361d6aab299eb520d570e368013dedcb8d29cf39dc7168ae642e
base=https://downloads.openwrt.org/releases/25.12.6/targets/mediatek/filogic
# Source: the SDK and pinned feeds in the release's official sha256sums / feeds.buildinfo.
release_commit=64900e756efa667774214f9c6b17c113222e01f7 # peeled official v25.12.6 tag
packages=093d551675b1119a06ef224d419905e8d6b2af1a
luci=75a306df84a020c57a631ef5b4c02ace56d93387
pkgs='nightfall-dns-observer luci-app-nightfall-monitor luci-theme-nightfall'
if [ "${1:-}" = --plan ]; then
	printf '%s\n' "SDK: $base/$name" "SHA256: $sha" "Packages: $pkgs" "Build only: no installation, signing for release, upload or publication."
	exit 0
fi
# Curl's built-in retries can restart a partially downloaded large archive.
# Retry explicitly from the saved byte offset instead. A bad digest or an
# unsupported Range gets at most one clean restart, within six total tries.
sdk_download() (
	url=$1; dest=$2; pin=$3; part=$dest.part; restart=0; attempt=0
	deadline=$(($(date +%s) + 2100)) # leave time for compilation in the 75m job
	while [ "$attempt" -lt 6 ]; do
		remaining=$((deadline - $(date +%s)))
		[ "$remaining" -gt 0 ] || break
		max_time=1200; [ "$remaining" -ge "$max_time" ] || max_time=$remaining
		attempt=$((attempt + 1))
		rc=0
		http=$(curl --http1.1 --proto '=https' --proto-redir '=https' -fsSL \
			--continue-at - --connect-timeout 20 --max-time "$max_time" \
			--write-out '%{http_code}' "$url" -o "$part") || rc=$?
		if [ "$rc" = 0 ] || [ "$http" = 416 ]; then
			if [ -f "$part" ] && printf '%s  %s\n' "$pin" "$part" | sha256sum -c - >/dev/null 2>&1; then
				mv "$part" "$dest" || exit 1; exit 0
			fi
		fi
		if [ "$rc" = 0 ] || [ "$rc" = 33 ] || [ "$http" = 416 ]; then
			[ "$restart" = 0 ] || { echo 'SDK download: repeated checksum/Range failure' >&2; exit 1; }
			restart=1; rm -f "$part"
			echo 'SDK download: one clean restart after checksum/Range failure' >&2
		else
			printf 'SDK download: attempt %s interrupted (curl %s, HTTP %s); retaining partial bytes\n' "$attempt" "$rc" "$http" >&2
			if [ "$attempt" -lt 6 ]; then
				delay=$((attempt * 2))
				remaining=$((deadline - $(date +%s)))
				[ "$remaining" -gt "$delay" ] || break
				sleep "$delay"
			fi
		fi
	done
	echo 'SDK download: retry/time budget exhausted (no verified archive)' >&2
	exit 1
)

# A local interposed curl deterministically models a dropped transfer, Range
# refusal, full-file HTTP 416, corrupt bytes and exhausted retries. Verify
# byte offsets, the complete digest and that no failed archive is published.
sdk_download_selftest() (
	testdir=$work/sdk-download-selftest; mkdir "$testdir"
	payload=$testdir/payload; printf 'nightfall-sdk-synthetic-bytes\n' > "$payload"
	pin=$(sha256sum "$payload" | cut -d ' ' -f 1)
	size=$(wc -c < "$payload" | tr -d ' ')
	# Record backoff without making the deterministic regression sleep.
	sleep() { printf '%s\n' "$1" >> "$testdir/delays"; }
	date() {
		if [ "$scenario" != budget ]; then command date "$@"; return; fi
		# The simulated 35-minute budget expires before the first retry.
		n=$(wc -l < "$testdir/clock" | tr -d ' '); printf 'now\n' >> "$testdir/clock"
		if [ "$n" -lt 2 ]; then printf '1000\n'; else printf '3099\n'; fi
	}
	curl() {
		# Assert the same pinned request protocol and bounded options are used.
		[ "$1 $2 $3 $4 $5 $6 $7 $8 $9" = "--http1.1 --proto =https --proto-redir =https -fsSL --continue-at - --connect-timeout" ] || return 99
		shift 9
		[ "$1 $2 $3 $4 $5 $6 $7" = "20 --max-time 1200 --write-out %{http_code} https://sdk.invalid/archive -o" ] || return 99
		part=$8; offset=0; [ ! -f "$part" ] || offset=$(wc -c < "$part" | tr -d ' ')
		printf '%s\n' "$offset" >> "$testdir/offsets"
		n=$(wc -l < "$testdir/offsets" | tr -d ' ')
		case "$scenario:$n" in
			resume:1|no-range:1|range416:1|bad-prefix:1|repeat-range:1|repeat-range:3)
				if [ "$scenario" = bad-prefix ]; then printf 'BAD' > "$part"; else head -c 3 "$payload" > "$part"; fi
				printf 200; return 18 ;;
			resume:2)
				dd if="$payload" bs=1 skip="$offset" count=4 status=none >> "$part"; printf 206; return 18 ;;
			no-range:2|repeat-range:2|repeat-range:4) printf 200; return 33 ;;
			range416:2|full416:2) printf 416; return 22 ;;
			full416:1) cp "$payload" "$part"; printf 200; return 18 ;;
			bad-hash:*) printf 'bad archive' > "$part"; printf 200; return 0 ;;
			exhausted:*|budget:*) printf 503; return 56 ;;
		esac
		tail -c +$((offset + 1)) "$payload" >> "$part"
		if [ "$offset" = 0 ]; then printf 200; else printf 206; fi
	}
	for spec in 'resume|0,3,7|2,4|pass' 'no-range|0,3,0|2|pass' 'range416|0,3,0|2|pass' \
		'full416|0,'"$size"'|2|pass' 'bad-prefix|0,3,0|2|pass' \
		'bad-hash|0,0||fail' 'repeat-range|0,3,0,3|2,6|fail' \
		'exhausted|0,0,0,0,0,0|2,4,6,8,10|fail' 'budget|0||fail'; do
		scenario=${spec%%|*}; rest=${spec#*|}; offsets=${rest%%|*}; rest=${rest#*|}; delays=${rest%|*}; result=${rest##*|}
		: > "$testdir/offsets"; : > "$testdir/delays"; : > "$testdir/clock"
		dest=$testdir/$scenario.archive
		if sdk_download https://sdk.invalid/archive "$dest" "$pin" > "$testdir/log" 2>&1; then
			[ "$result" = pass ] || { echo "unexpected SDK download success: $scenario" >&2; exit 1; }
			cmp "$payload" "$dest"; [ ! -e "$dest.part" ]
		else
			[ "$result" = fail ] || { cat "$testdir/log" >&2; exit 1; }
			[ ! -e "$dest" ]
		fi
		[ "$(paste -sd , "$testdir/offsets")" = "$offsets" ] || { cat "$testdir/offsets" >&2; exit 1; }
		[ "$(paste -sd , "$testdir/delays")" = "$delays" ] || { cat "$testdir/delays" >&2; exit 1; }
		printf 'SDK download regression: %s (%s; backoff %s)\n' "$scenario" "$offsets" "$delays"
	done
)

source_only=0
if [ "${1:-}" = --check-source ]; then source_only=1; shift; fi
parent=${1:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}}
test -d "$parent"; work=$(mktemp -d "$parent/nightfall-sdk.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
# This is a multi-package source feed. Keep its root-level, canonical updater
# beside the package directories; copying just those directories loses it.
feed="$work/nightfall-source"; mkdir "$feed"
for p in $pkgs; do cp -a "$src/$p" "$feed/$p"; done
cp -p "$src/install-update.sh" "$feed/"
sh "$feed/luci-app-nightfall-monitor/modules/build.sh" "$work/preflight"
cmp "$src/install-update.sh" "$work/preflight/root/usr/libexec/nightfall-update"
printf 'Native feed assembly: canonical offline installer matches package updater.\n'
# Check the pre-install scripts against empty and TAR-populated test roots.
mkdir -p "$work/empty" "$work/tar/usr/share/nightfall"
for p in $pkgs; do
	sed -n "/^define Package\\/$p\\/preinst$/,/^endef$/p" "$feed/$p/Makefile" |
		sed '1d;$d;s/\$\$/\$/g' > "$work/preinst"
	test -s "$work/preinst"
	IPKG_INSTROOT="$work/empty" sh "$work/preinst"
	for flag in tar-managed observer-bundled.sha256; do
		touch "$work/tar/usr/share/nightfall/$flag"
		if IPKG_INSTROOT="$work/tar" sh "$work/preinst" 2>/dev/null; then
			echo "$p accepted TAR marker $flag" >&2; exit 1
		fi
		rm -f "$work/tar/usr/share/nightfall/$flag"
	done
done
echo 'TAR markers rejected by all package pre-install scripts.'
sdk_download_selftest
[ "$source_only" = 0 ] || exit 0
# Use the same HTTPS transport as the pinned Observer toolchain download.
sdk_download "$base/$name" "$work/$name" "$sha"
(cd "$work"; printf '%s  %s\n' "$sha" "$name" | sha256sum -c -; tar -I unzstd -xf "$name")
sdk="$work/${name%.tar.zst}"; cd "$sdk"
# SDK archive may include an outer directory named with a different case on some hosts.
test -x ./scripts/feeds
# OpenWrt's SDK sets --root=package for its core source feed. Omitting it
# leaves LuCI's build-only ucode/lua headers out of the SDK staging tree. Prefer
# the exact source SHA in the checksum-verified SDK; otherwise pin its release tag.
base_commit=$(awk '$1=="src-git" && $2=="--root=package" && $3=="base" { s=$4; sub(/^.*\^/,"",s); if (length(s)==40 && s !~ /[^0-9a-f]/) print s }' feeds.conf.default)
base_commit=${base_commit:-$release_commit}
printf 'Core feed base: %s\n' "$base_commit"
printf 'src-git --root=package base https://github.com/openwrt/openwrt.git^%s\nsrc-git packages https://github.com/openwrt/packages.git^%s\nsrc-git luci https://github.com/openwrt/luci.git^%s\n' "$base_commit" "$packages" "$luci" > feeds.conf
printf 'src-link nightfall %s\n' "$feed" >> feeds.conf
./scripts/feeds update base packages luci nightfall
test "$(git -C feeds/base rev-parse HEAD)" = "$base_commit"
test "$(git -C feeds/packages rev-parse HEAD)" = "$packages"
test "$(git -C feeds/luci rev-parse HEAD)" = "$luci"
./scripts/feeds install -a
for p in $pkgs; do test -f "package/feeds/nightfall/$p/Makefile"; done
# Discovered feed packages now exist; select only these three deliverables.
for p in $pkgs; do printf 'CONFIG_PACKAGE_%s=m\n' "$p" >> .config; done
make defconfig
for p in $pkgs; do
	printf 'Compiling package/feeds/nightfall/%s and its real dependencies…\n' "$p"
	log="$work/$p.compile.log"
	if ! make -j2 "package/feeds/nightfall/$p/compile" V=s > "$log" 2>&1; then
		printf 'SDK build failed: %s\n' "$p" >&2
		# Keep Actions readable even if upstream dependencies print >100 MB.
		awk '{ s=tolower($0); if (s ~ /fatal error:|(^|[ :])error:|failed to build|no such file|no rule to make|no space left|missing or empty module|permission denied|make.*\*\*\*/) lines[++n%24]=substr($0,1,420) }
		     END { for(i=(n>24?n-23:1); i<=n; i++) print lines[i%24] }' "$log" >&2
		tail -n 24 "$log" | cut -c1-420 >&2
		df -h "$work" >&2
		exit 1
	fi
	rm -f "$log"
	apk=$(find bin -type f -name "$p-[0-9]*.apk" -size +0c | head -n 1)
	test -n "$apk" || { echo "No APK artifact for $p" >&2; exit 1; }
	staging_dir/host/bin/apk adbdump "$apk" > "$work/$p.adb"
	case "$p" in
		nightfall-dns-observer) marker=nightfall-dns-observer ;;
		luci-app-nightfall-monitor) marker=nightfall-collector ;;
		luci-theme-nightfall) marker=nightfall.js ;;
	esac
	grep -Fq "$marker" "$work/$p.adb"
	case "$p" in
		luci-app-nightfall-monitor) grep -Fq nightfall-monitor.en.lmo "$work/$p.adb" ;;
		luci-theme-nightfall) grep -Fq nightfall.en.lmo "$work/$p.adb"; grep -Fq 30_luci-theme-nightfall "$work/$p.adb" ;;
	esac
	printf 'Native APK built and inspected: %s\n' "$apk"
done
