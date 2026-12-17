#!/bin/sh
# Regression tests for backend-error translation in the Telegram panel:
# verifies trCfgErr's exact/template/fallback behavior and that the panel
# source has no remaining raw error concatenations.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
PASS=0; FAIL=0
ok() { PASS=$((PASS + 1)); echo "ok: $1"; }
bad() { FAIL=$((FAIL + 1)); echo "FAIL: $1"; }

BUNDLE="luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-settings.js"
[ -f "$BUNDLE" ] || BUNDLE=$(grep -l 'function trCfgErr' luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-monitor-*.js 2>/dev/null | head -1)
[ -n "$BUNDLE" ] && [ -f "$BUNDLE" ] || { echo "FAIL: cannot locate trCfgErr bundle"; exit 1; }

# Extract the real trCfgErr from the assembled bundle and exercise it in node
# with a stub translation function.
awk '/function trCfgErr\(tx\) \{/{f=1} f{print; n=gsub(/\{/,"{"); m=gsub(/\}/,"}"); d+=n-m; if(f&&d==0){exit}}' "$BUNDLE" > "$T/trcfg.js"
[ -s "$T/trcfg.js" ] || { bad "extract trCfgErr"; echo "passed: $PASS, failed: $FAIL"; exit 1; }

cat > "$T/run.js" <<'JS'
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
// stub _(): translates two known entries, passes everything else through.
const dict = {
	'не указан токен бота': 'MOCK_ZH token missing',
	'%s: нужно число': 'MOCK_ZH %s needs number'
};
global._ = s => dict[s] || s;
String.prototype.format = function(...a) {
	let i = 0;
	return this.replace(/%[sd]/g, () => String(a[i++]));
};
eval(src);
const results = [];
function eq(label, got, want) { results.push([label, got === want, got]); }

// 1. known exact backend error -> translated
eq('exact', trCfgErr('не указан токен бота'), 'MOCK_ZH token missing');
// 2. template error -> translated through template msgid
eq('template', trCfgErr('TG_PWM: нужно число'), 'MOCK_ZH TG_PWM needs number');
// 3. unknown error -> passthrough unchanged
eq('unknown', trCfgErr('some unheard backend failure'), 'some unheard backend failure');
// 4. empty/undefined -> empty, never the input for _()
eq('empty-string', trCfgErr(''), '');
eq('undefined', trCfgErr(undefined), undefined);
eq('null', trCfgErr(null), null);

let fails = 0;
for (const [label, pass, got] of results) {
	console.log((pass ? 'ok' : 'FAIL') + ': trCfgErr ' + label + (pass ? '' : ' -> ' + JSON.stringify(got)));
	if (!pass) fails++;
}
process.exit(fails ? 1 : 0);
JS

if node "$T/run.js" "$T/trcfg.js"; then
	ok "trCfgErr exact/template/passthrough/empty behavior"
else
	bad "trCfgErr exact/template/passthrough/empty behavior"
fi

# Structural regression: no raw backend-error concatenations in telegram module.
leftover=$(grep -rnE "\+ *(r|result|status|matrix|d|S\.tgInfo)\.error\b" luci-app-nightfall-monitor/modules/telegram/ 2>/dev/null \
	| grep -v 'trCfgErr' | grep -v '^\s*//' || true)
if [ -z "$leftover" ]; then
	ok "no raw .error concatenations left in telegram module"
else
	bad "raw .error concatenations left: $leftover"
fi

# Wrap sites must use the empty-safe ternary or helper-with-fallback form.
rawassign=$(grep -rnE "textContent *= *[a-z.]*\.error *;" luci-app-nightfall-monitor/modules/telegram/ 2>/dev/null || true)
if [ -z "$rawassign" ]; then
	ok "no bare r.error assignments"
else
	bad "bare r.error assignment: $rawassign"
fi

echo "passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ]
