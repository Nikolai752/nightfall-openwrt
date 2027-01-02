#!/bin/sh
# Shared transport regression, CI/build only; no external network.
set -eu
root=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
. "$root/download-pinned-https.sh"
parent=${1:-${RUNNER_TEMP:-${TMPDIR:-/tmp}}}
work=$(mktemp -d "$parent/nightfall-download.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
# A local interposed curl deterministically models a dropped transfer, Range
# refusal, full-file HTTP 416, corrupt bytes and exhausted retries. Verify
# byte offsets, the complete digest and that no failed archive is published.
pinned_download_selftest() (
	testdir=$work/pinned-download-selftest; mkdir "$testdir"
	payload=$testdir/payload; printf 'nightfall-sdk-synthetic-bytes\n' > "$payload"
	pin=$(sha256sum "$payload" | cut -d ' ' -f 1)
	size=$(wc -c < "$payload" | tr -d ' ')
	# Record backoff without making the deterministic regression sleep.
	sleep() { printf '%s\n' "$1" >> "$testdir/delays"; }
	date() {
		case "$scenario" in budget|budget-toolchain) ;; *) command date "$@"; return ;; esac
		# The simulated 35-minute budget expires before the first retry.
		n=$(wc -l < "$testdir/clock" | tr -d ' '); printf 'now\n' >> "$testdir/clock"
		if [ "$n" -lt 2 ]; then printf '1000\n'; else printf '3099\n'; fi
	}
	curl() {
		# Assert the same pinned request protocol and bounded options are used.
		[ "$1 $2 $3 $4 $5 $6 $7 $8 $9" = "--disable --http1.1 --proto =https --proto-redir =https -fsSL --continue-at -" ] || return 99
		shift 9
		max=1200; case "$scenario" in *toolchain*|resume-seven) max=600 ;; esac
		[ "$1 $2 $3 $4 $5 $6 $7 $8" = "--connect-timeout 20 --max-time $max --write-out %{http_code} https://sdk.invalid/archive -o" ] || return 99
		part=$9; offset=0; [ ! -f "$part" ] || offset=$(wc -c < "$part" | tr -d ' ')
		printf '%s\n' "$offset" >> "$testdir/offsets"
		n=$(wc -l < "$testdir/offsets" | tr -d ' ')
		case "$scenario:$n" in
			resume:1|no-range:1|range416:1|bad-prefix:1|repeat-range:1|repeat-range:3)
				if [ "$scenario" = bad-prefix ]; then printf 'BAD' > "$part"; else head -c 3 "$payload" > "$part"; fi
				printf 200; return 18 ;;
			resume-seven:[1-6])
				dd if="$payload" bs=1 skip="$offset" count=3 status=none >> "$part"
				if [ "$offset" = 0 ]; then printf 200; else printf 206; fi; return 18 ;;
			resume:2)
				dd if="$payload" bs=1 skip="$offset" count=4 status=none >> "$part"; printf 206; return 18 ;;
			no-range:2|repeat-range:2|repeat-range:4) printf 200; return 33 ;;
			range416:2|full416:2) printf 416; return 22 ;;
			full416:1) cp "$payload" "$part"; printf 200; return 18 ;;
			bad-hash:*|bad-hash-toolchain:*) printf 'bad archive' > "$part"; printf 200; return 0 ;;
			exhausted:*|budget:*|exhausted-toolchain:*|budget-toolchain:*) printf 503; return 56 ;;
			protocol:*|protocol-toolchain:*) printf 302; return 1 ;;
			tls:*|tls-toolchain:*) printf 000; return 60 ;;
			auth-toolchain:*) printf 401; return 22 ;;
			forbidden-toolchain:*) printf 403; return 22 ;;
		esac
		tail -c +$((offset + 1)) "$payload" >> "$part"
		if [ "$offset" = 0 ]; then printf 200; else printf 206; fi
	}
	for spec in 'resume|0,3,7|2,4|pass' 'no-range|0,3,0|2|pass' 'range416|0,3,0|2|pass' \
		'full416|0,'"$size"'|2|pass' 'bad-prefix|0,3,0|2|pass' \
		'bad-hash|0,0||fail' 'repeat-range|0,3,0,3|2,6|fail' \
		'exhausted|0,0,0,0,0,0|2,4,6,8,10|fail' 'budget|0||fail' \
		'toolchain-cap|0||pass' 'protocol|0||fail' 'tls|0||fail' \
		'resume-seven|0,3,6,9,12,15,18|2,4,6,8,10,12|pass' \
		'exhausted-toolchain|0,0,0,0,0,0,0,0,0,0|2,4,6,8,10,12,14,16,18|fail' \
		'budget-toolchain|0||fail' 'bad-hash-toolchain|0,0||fail' \
		'protocol-toolchain|0||fail' 'tls-toolchain|0||fail' \
		'auth-toolchain|0||fail' 'forbidden-toolchain|0||fail'; do
		scenario=${spec%%|*}; rest=${spec#*|}; offsets=${rest%%|*}; rest=${rest#*|}; delays=${rest%|*}; result=${rest##*|}
		: > "$testdir/offsets"; : > "$testdir/delays"; : > "$testdir/clock"
		dest=$testdir/$scenario.archive
		max=1200; case "$scenario" in *toolchain*|resume-seven) max=600 ;; esac
		set --; case "$scenario" in *toolchain*|resume-seven) set -- 10 ;; esac
		if pinned_https_download https://sdk.invalid/archive "$dest" "$pin" 2100 "$max" "$@" > "$testdir/log" 2>&1; then
			[ "$result" = pass ] || { echo "unexpected pinned download success: $scenario" >&2; exit 1; }
			cmp "$payload" "$dest"; [ ! -e "$dest.part" ]
		else
			[ "$result" = fail ] || { cat "$testdir/log" >&2; exit 1; }
			[ ! -e "$dest" ]
		fi
		[ "$(paste -sd , "$testdir/offsets")" = "$offsets" ] || { cat "$testdir/offsets" >&2; exit 1; }
		[ "$(paste -sd , "$testdir/delays")" = "$delays" ] || { cat "$testdir/delays" >&2; exit 1; }
		printf 'Pinned download regression: %s (%s; backoff %s)\n' "$scenario" "$offsets" "$delays"
	done
)

pinned_download_selftest
