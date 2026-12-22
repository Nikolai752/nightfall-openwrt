# Shared by the settings and guest writers, not by read-only RPC calls.
# On minimal builds a PID symlink is the fallback; normal BusyBox flock needs only -n.
nf_guard_release() {
	if [ -n "${nf_owned:-}" ]; then
		[ "$(readlink "$nf_owned" 2>/dev/null)" != "$$" ] || rm -f "$nf_owned"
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
		# Publish owner and lock together. A killed writer cannot leave an
		# empty directory between mkdir and writing the PID.
		marker="$base/writer.pid"
		while ! ln -s "$$" "$marker" 2>/dev/null; do
			owner=$(readlink "$marker" 2>/dev/null || :)
			case "$owner" in ''|*[!0-9]*) ;; *)
				if ! kill -0 "$owner" 2>/dev/null && mkdir "$base/reap.$owner" 2>/dev/null; then
					[ "$(readlink "$marker" 2>/dev/null)" != "$owner" ] || rm -f "$marker"
					rmdir "$base/reap.$owner" 2>/dev/null || :
				fi ;;
			esac
			[ "$tries" -lt 15 ] || return 1
			sleep 1; tries=$((tries+1))
		done
		nf_owned=$marker
	fi
}
