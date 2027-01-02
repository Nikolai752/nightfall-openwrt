#!/bin/sh
# Build/CI helper; source only. SHA-256 is the sole archive acceptance gate.
# Curl's built-in retries can restart a partially downloaded large archive.
# Retry explicitly from the saved byte offset instead. A bad digest or an
# unsupported Range gets at most one clean restart. The CI toolchain may
# explicitly use ten tries in the same bounded time window; other callers use six.
pinned_https_download() (
	url=$1; dest=$2; pin=$3; part=$dest.part; restart=0; attempt=0
	budget=${4:-2100}; per_attempt=${5:-1200}; limit=${6:-6}
	case "$limit" in 6|10) ;; *) echo 'Pinned download: invalid attempt limit' >&2; exit 1 ;; esac
	deadline=$(($(date +%s) + budget))
	while [ "$attempt" -lt "$limit" ]; do
		remaining=$((deadline - $(date +%s)))
		[ "$remaining" -gt 0 ] || break
		max_time=$per_attempt; [ "$remaining" -ge "$max_time" ] || max_time=$remaining
		attempt=$((attempt + 1))
		rc=0
		http=$(curl --disable --http1.1 --proto '=https' --proto-redir '=https' -fsSL \
			--continue-at - --connect-timeout 20 --max-time "$max_time" \
			--write-out '%{http_code}' "$url" -o "$part") || rc=$?
		case "$rc" in
			1|3|60) echo 'Pinned download: protocol/URL/TLS verification rejected' >&2; exit 1 ;;
		esac
		case "$http" in 401|403) echo 'Pinned download: HTTP authorization denied' >&2; exit 1 ;; esac
		if [ "$rc" = 0 ] || [ "$http" = 416 ]; then
			if [ -f "$part" ] && printf '%s  %s\n' "$pin" "$part" | sha256sum -c - >/dev/null 2>&1; then
				mv "$part" "$dest" || exit 1; exit 0
			fi
		fi
		if [ "$rc" = 0 ] || [ "$rc" = 33 ] || [ "$http" = 416 ]; then
			[ "$restart" = 0 ] || { echo 'Pinned download: repeated checksum/Range failure' >&2; exit 1; }
			restart=1; rm -f "$part"
			echo 'Pinned download: one clean restart after checksum/Range failure' >&2
		else
			printf 'Pinned download: attempt %s interrupted (curl %s, HTTP %s); retaining partial bytes\n' "$attempt" "$rc" "$http" >&2
			if [ "$attempt" -lt "$limit" ]; then
				delay=$((attempt * 2))
				remaining=$((deadline - $(date +%s)))
				[ "$remaining" -gt "$delay" ] || break
				sleep "$delay"
			fi
		fi
	done
	echo 'Pinned download: retry/time budget exhausted (no verified archive)' >&2
	exit 1
)
