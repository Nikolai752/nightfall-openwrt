#!/bin/sh
# Exercise real writers against temporary files and a simulated nft command.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
B=luci-app-nightfall-monitor/root/usr/libexec/nightfall-block
export NF_BLOCK=$T/list NF_GROUPS=$T/groups NF_DEVICES=$T/devs NF_BLOCKLOG=$T/log NF_DIR=$T/state NF_NFT=$T/nft NF_NOTIFY=true NF_PROC=$T/proc NF_LEASES=$T/leases
export NF_IP="$T/no-ip" NF_WIFI=/dev/null
mkdir "$T/proc" "$NF_DIR"
: > "$NF_DIR/block.state"
cat > "$NF_NFT" <<'EOF'
#!/bin/sh
case "$1" in
  list) [ "$RESULT" = unavailable ] && exit 1; [ "$RESULT" = absent ] && exit 0; echo 'table inet nightfall'; exit 0 ;;
  -f) cat >/dev/null ;;
  get) [ "$*" = "get element inet nightfall blocked { 02:00:00:00:00:01 }" ]; exit $? ;;
esac
[ "$RESULT" = ok ]
EOF
chmod +x "$NF_NFT"
export RESULT=error
mac=02:00:00:00:00:01
export NF_WIFI=$T/stations
echo "$mac" > "$NF_WIFI"
expect() {
    expected=$1; shift
    reply=$(sh "$B" "$@")
    case "$reply" in *\"ok\":$expected*) ;; *) echo "Unexpected reply for $*: $reply"; exit 1 ;; esac
}
expect false block "$mac" Demo
test ! -s "$NF_DIR/block.state"
test ! -s "$NF_BLOCKLOG"
test -f "$NF_DIR/block.pending"
sh "$B" list | grep -q '"active":false'
sh "$B" list | grep -q '"enforcement":"pending"'
test -s "$NF_BLOCK"
if sh "$B" apply; then echo "apply ignored failure"; exit 1; fi
RESULT=ok
sh "$B" apply
sh "$B" apply
grep -q "$mac|manual" "$NF_DIR/block.state"
test "$(wc -l < "$NF_BLOCKLOG")" -eq 1
RESULT=error
expect false unblock "$mac"
grep -q "$mac|manual" "$NF_DIR/block.state"
test "$(wc -l < "$NF_BLOCKLOG")" -eq 1
sh "$B" list | grep -q '"active":true'
RESULT=unavailable
if sh "$B" apply; then echo 'failed table query treated as absence'; exit 1; fi
RESULT=absent
sh "$B" apply
test ! -s "$NF_DIR/block.state"
test "$(wc -l < "$NF_BLOCKLOG")" -eq 2
test ! -f "$NF_DIR/block.pending"
echo 'Network failure, retry and already absent table passed'
RESULT=ok
check_writers() {
    for pid in $writers; do
        wait "$pid" || { echo "Writer $pid failed"; exit 1; }
    done
    writers=
}
check_row() {
    if ! grep -Fq '"ok":true' "$1" || ! grep -Fq "$2" "$3"; then
        echo "Missing expected row $2 in $3"
        cat "$1" "$3" >&2
        exit 1
    fi
}
writers=
for id in 10 11 12 13 14 15 16 17; do
    sh "$B" meta "02:00:00:00:00:$id" "Demo$id" phone "" > "$T/out$id" &
    writers="$writers $!"
done
check_writers
for id in 10 11 12 13 14 15 16 17; do
    check_row "$T/out$id" "02:00:00:00:00:$id|Demo$id|phone|" "$NF_DEVICES"
done
test "$(wc -l < "$NF_DEVICES")" -eq 8
echo 'Eight concurrent updates retained'
for name in one two three four; do
    sh "$B" gadd "$name" > "$T/group-$name" &
    writers="$writers $!"
done
check_writers
for name in one two three four; do
    check_row "$T/group-$name" "$name|" "$NF_GROUPS"
done
expect true meta "$mac" Demo phone one
expect true gdel one
grep -q "^$mac|Demo|phone|$" "$NF_DEVICES"
test ! -d "$NF_DIR/block.lock"
echo 'Group writes and membership cleanup passed'

# Regression #324: OpenWrt's BusyBox flock accepts -n, but not -w.
# Simulate a transient conflict and a persistent one without waiting 15 s.
(
    mkdir "$T/bin"
    cat > "$T/bin/flock" <<'EOF'
#!/bin/sh
[ "$*" = "-n 9" ] || exit 2
echo try >> "$NF_DIR/tries"
[ ! -e "$NF_DIR/held" ] && [ -s "$NF_DIR/waits" ]
EOF
    cat > "$T/bin/sleep" <<'EOF'
#!/bin/sh
[ ! -e "$NF_DIR/whole" ] || [ "$1" = 1 ] || exit 1
echo "$1" >> "$NF_DIR/waits"
EOF
    chmod +x "$T/bin/flock" "$T/bin/sleep"
    export PATH="$T/bin:$PATH"
    expect true block "$mac" Demo
    test "$(wc -l < "$NF_DIR/tries")" -eq 2
    grep -q "$mac|manual" "$NF_DIR/block.state"
    touch "$NF_DIR/held" "$NF_DIR/whole"
    : > "$NF_DIR/waits"
    cp "$NF_BLOCK" "$T/before"
    expect false unblock "$mac"
    echo "$reply" | grep -q 'Настройки доступа заняты'
    test "$(wc -l < "$NF_DIR/waits")" -eq 15
    cmp "$NF_BLOCK" "$T/before"
    grep -q "$mac|manual" "$NF_DIR/block.state"
    rm "$NF_DIR/held"
    expect true unblock "$mac"
    test ! -s "$NF_DIR/block.state"
)
echo 'BusyBox flock retry, timeout and unblock passed'
