# Shared by the settings and guest writers, not by read-only RPC calls.
# On minimal builds mkdir is the fallback; normal BusyBox flock needs only -n.
nf_guard_release() {
	if [ -n "${nf_owned:-}" ]; then
		rm -f "$nf_owned/$$"
		rmdir "$nf_owned" 2>/dev/null || :
		nf_owned=
	fi
	if [ "${nf_fd:-0}" = 1 ]; then exec 9>&-; nf_fd=0; fi
}
nf_guard_cleanup() { nf_mutation_cleanup; nf_guard_release; }
nf_guard_acquire() {
	local base tries marker owner
	base=$1
	umask 077; mkdir -p "$base" || return 1
	nf_owned=; nf_fd=0; tries=0
	trap nf_guard_cleanup EXIT; trap 'exit 1' HUP INT TERM
	if command -v flock >/dev/null 2>&1; then
		exec 9>"$base/writer"; nf_fd=1
		while ! flock -n 9; do
			[ "$tries" -lt 15 ] || return 1
			sleep 1; tries=$((tries+1))
		done
	else
		while ! mkdir "$base/active" 2>/dev/null; do
			for marker in "$base/active"/[0-9]*; do
				[ -f "$marker" ] || continue; owner=${marker##*/}
				case "$owner" in ''|*[!0-9]*) continue;; esac
				kill -0 "$owner" 2>/dev/null && continue
				rm "$marker" 2>/dev/null && rmdir "$base/active" 2>/dev/null || :
			done
			[ "$tries" -lt 15 ] || return 1
			sleep 1; tries=$((tries+1))
		done
		nf_owned="$base/active"; : >"$nf_owned/$$" || return 1
	fi
}
