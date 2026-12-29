#!/bin/sh
# The theme's shared uci-defaults is used by both TAR and native APK installs.
# Test initial registration, upgrade, idempotency, and preservation of explicit
# languages and existing names. Run with a fresh simulated UCI in each case.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export NF_LANG_STATE="$T/state" NF_LANG_LOG="$T/log"
D="$PWD/luci-theme-nightfall/root/etc/uci-defaults/30_luci-theme-nightfall"
mkdir -p "$T/bin"
cat > "$T/bin/uci" <<'STUB'
#!/bin/sh
[ "$1" != -q ] || shift
case "$1" in
get) [ -f "$NF_LANG_STATE/$2" ] && cat "$NF_LANG_STATE/$2" ;;
set) key=${2%%=*}; val=${2#*=}; printf '%s\n' "$val" > "$NF_LANG_STATE/$key" ;;
commit) printf '%s\n' "$2" >> "$NF_LANG_LOG" ;;
*) exit 1 ;;
esac
STUB
chmod +x "$T/bin/uci"
export PATH="$T/bin:$PATH"
for lang in auto ru en zh_cn; do
  for registered in no yes; do
    rm -rf "$NF_LANG_STATE"; mkdir "$NF_LANG_STATE"; : > "$NF_LANG_LOG"
    printf '%s\n' "$lang" > "$NF_LANG_STATE/luci.main.lang"
    if [ "$registered" = yes ]; then printf '%s\n' 'Existing Russian label' > "$NF_LANG_STATE/luci.languages.ru"; fi
    sh "$D" >/dev/null
    [ "$(cat "$NF_LANG_STATE/luci.main.lang")" = "$lang" ]
    if [ "$registered" = yes ]; then [ "$(cat "$NF_LANG_STATE/luci.languages.ru")" = 'Existing Russian label' ]; else [ "$(cat "$NF_LANG_STATE/luci.languages.ru")" = 'Русский' ]; fi
    [ "$(cat "$NF_LANG_STATE/luci.themes.Nightfall")" = '/luci-static/nightfall' ]
    [ "$(wc -l < "$NF_LANG_LOG")" -eq 1 ]
    sh "$D" >/dev/null
    [ "$(wc -l < "$NF_LANG_LOG")" -eq 1 ]
    [ "$(cat "$NF_LANG_STATE/luci.main.lang")" = "$lang" ]
  done
done
printf '%s\n' 'LuCI language registration: 8 install/upgrade cases preserve the user setting and are idempotent.'
