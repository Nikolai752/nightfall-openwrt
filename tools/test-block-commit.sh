#!/bin/sh
# Exercise real writers against temporary files and a simulated nft command.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
B=luci-app-nightfall-monitor/root/usr/libexec/nightfall-block
export NF_BLOCK=$T/list NF_GROUPS=$T/groups NF_DEVICES=$T/devs NF_BLOCKLOG=$T/log NF_DIR=$T/state NF_NFT=$T/nft NF_NOTIFY=true NF_PROC=$T/proc NF_LEASES=$T/leases
mkdir "$T/proc" "$NF_DIR"
: > "$NF_DIR/block.state"
cat > "$NF_NFT" <<'EOF'
#!/bin/sh
case "$1" in
  list) [ "$RESULT" = absent ] && exit 0; echo 'table inet nightfall'; exit 0 ;;
  -f) cat >/dev/null ;;
esac
[ "$RESULT" = ok ]
EOF
chmod +x "$NF_NFT"
export RESULT=error
mac=02:00:00:00:00:01
expect() {
    expected=$1; shift
    reply=$(sh "$B" "$@")
    case "$reply" in *\"ok\":$expected*) ;; *) echo "Unexpected reply for $*: $reply"; exit 1 ;; esac
}
expect false block "$mac" Demo
test ! -s "$NF_DIR/block.state"
test ! -s "$NF_BLOCKLOG"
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
RESULT=absent
sh "$B" apply
test ! -s "$NF_DIR/block.state"
test "$(wc -l < "$NF_BLOCKLOG")" -eq 2
echo 'Network failure, retry and already absent table passed'
RESULT=ok
for id in 10 11 12 13 14 15 16 17; do
    sh "$B" meta "02:00:00:00:00:$id" "Demo$id" phone "" > "$T/out$id" &
done
wait
for id in 10 11 12 13 14 15 16 17; do
    grep -q '"ok":true' "$T/out$id"
    grep -q "^02:00:00:00:00:$id|Demo$id|phone|" "$NF_DEVICES"
done
test "$(wc -l < "$NF_DEVICES")" -eq 8
echo 'Eight concurrent updates retained'
