#!/bin/sh
# No network, package manager or device access. Exercise the signed script's CLI.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
export PATH="$T:$PATH" NF_ROOT="$T/root" NF_TMP="$T/tmp" LC_ALL=C
cat > "$T/uci" <<'STUB'
#!/bin/sh
[ "$*" = '-q get luci.main.lang' ] || exit 1
printf '%s\n' "$TEST_UCI"
STUB
chmod +x "$T/uci"
runner=${1:-sh}
run() {
	if [ "$runner" = busybox ]; then busybox sh "$@"; else sh "$@"; fi
}
cli() { run install-update.sh "$@"; }
reject() {
	if cli "$@" > "$T/log" 2>&1; then echo "Unexpected success: $*" >&2; exit 1; fi
}
export TEST_UCI=en
cli --help > "$T/log"
grep -q 'Install or update' "$T/log"
cli --help --lang ru > "$T/log"
grep -q 'Установка и обновление' "$T/log"
reject --file 'bad %s $(false)' --lang en
grep -Fq 'ERROR: File not found: bad %s $(false)' "$T/log"
reject --migrate --resume
grep -q 'Use --resume on its own' "$T/log"
reject --migrate
grep -q 'Migration is unavailable with NF_ROOT' "$T/log"
reject --lang unsupported --help
grep -q 'ERROR: Use --lang' "$T/log"
TEST_UCI=ru
reject --file --lang en
grep -q 'файл не найден' "$T/log"
reject --apk-dir "$T/missing" --lang en
grep -q 'Directory not found' "$T/log"
TEST_UCI=auto
cli --lang --help > "$T/log"
grep -q 'Установка и обновление' "$T/log"
unset LC_ALL LC_MESSAGES
LANG=en_US.UTF-8 cli --help > "$T/log"
grep -q 'Install or update' "$T/log"
TEST_UCI=zh_Hans
cli --help > "$T/log"
cli --lang zh-cn --help > "$T/zh"
cmp "$T/log" "$T/zh"
TEST_UCI=zh_cn
cli --help > "$T/log"
cmp "$T/log" "$T/zh"
expected=$(node -p "require('./tools/installer-i18n/zh-cn.json').help_intro || require('./tools/installer-i18n/en.json').help_intro")
grep -Fxq "$expected" "$T/log"
cp install-update.sh "$T/nightfall-update"
[ "$(run "$T/nightfall-update" status)" = '{"state":"idle","pct":0,"msg":""}' ]
if run "$T/nightfall-update" --lang en --migrate 2>/dev/null; then exit 1; fi

# Exercise every generated branch including the offline rollback vocabulary.
sed -n '/^msg() {/,/^}/p; /^recovery_msg() {/,/^}/p' install-update.sh > "$T/messages"
node <<'JS' > "$T/cases"
const en = require('./tools/installer-i18n/en.json');
for (const locale of ['ru', 'en', 'zh-cn']) {
  console.log('LANGUAGE_UI=' + locale);
  for (const key of Object.keys(en)) {
    const fn = key.startsWith('recovery_') ? 'recovery_msg' : 'msg';
    console.log(fn + ' ' + key + ' a b c d e f g h; printf "\\n"');
  }
}
JS
cat "$T/cases" >> "$T/messages"
run "$T/messages" > "$T/output"
node - "$T/output" <<'JS'
const en = require('./tools/installer-i18n/en.json');
const actual = require('fs').readFileSync(process.argv[2], 'utf8').split('\n');
for (const strings of [require('./tools/installer-i18n/ru.json'), en, require('./tools/installer-i18n/zh-cn.json')]) {
  for (const key of Object.keys(en)) {
    const expected = (strings[key] || en[key]).replace(/\{(\d)\}/g, (_, n) => 'abcdefgh'[n - 1]);
    require('assert').equal(actual.shift(), expected, key);
  }
}
require('assert').deepEqual(actual, ['']);
JS
echo "PASS $runner: SSH languages, help, errors, RPC boundary and all catalogue entries"
