#!/bin/sh
# Regression tests for update-flow backend message translation (trUpd):
# exact-map hits, template substitution, recursive composite translation
# and unknown-text passthrough, exercised against the real bundle.
set -eu
cd "$(dirname "$0")/.."
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
PASS=0; FAIL=0
ok() { PASS=$((PASS + 1)); echo "ok: $1"; }
bad() { FAIL=$((FAIL + 1)); echo "FAIL: $1"; }

BUNDLE="luci-theme-nightfall/htdocs/luci-static/nightfall/nightfall.js"
[ -f "$BUNDLE" ] || { echo "FAIL: bundle missing"; exit 1; }

awk '/function trUpd\(tx\) \{/{f=1} f{print; n=gsub(/\{/,"{"); m=gsub(/\}/,"}"); d+=n-m; if(f&&d==0){exit}}' "$BUNDLE" > "$T/trupd.js"
[ -s "$T/trupd.js" ] || { bad "extract trUpd"; echo "passed: $PASS, failed: $FAIL"; exit 1; }

cat > "$T/run.js" <<'JS'
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const dict = {
	'Скачиваю и проверяю подписанный архив': 'ZH progress',
	'не удалось скачать и проверить релиз %s': 'ZH failed-to-fetch %s',
	'подпись релиза отсутствует или неверна': 'ZH bad-signature',
	'контрольная сумма не совпала': 'ZH bad-checksum',
	'понижение версии запрещено (%s -> %s)': 'ZH no-downgrade (%s -> %s)',
	'слишком старый релиз, нужна версия от %s': 'ZH too-old need %s',
	'в релизе %s лежит архив версии %s': 'ZH release %s has %s',
	'Пакет %s установлен пакетным менеджером, TAR-обновление отклонено. Обновляйте пересборкой прошивки или смените способ установки: docs/PACKAGED-INSTALLS.md': 'ZH packaged %s'
};
global.tr = s => dict[s] || s;
String.prototype.format = function(...a) {
	let i = 0;
	return this.replace(/%s/g, () => String(a[i++]));
};
eval(src);
const results = [];
function eq(label, got, want) { results.push([label, got === want, got]); }

// 1. exact progress string
eq('exact', trUpd('Скачиваю и проверяю подписанный архив'), 'ZH progress');
// 2. recursive composite: outer template + fixed reason
eq('recursive-sig',
	trUpd('не удалось скачать и проверить релиз v1.31.2. подпись релиза отсутствует или неверна'),
	'ZH failed-to-fetch v1.31.2. ZH bad-signature');
eq('recursive-checksum',
	trUpd('не удалось скачать и проверить релиз latest. контрольная сумма не совпала'),
	'ZH failed-to-fetch latest. ZH bad-checksum');
// 3. recursive composite with variable-bearing reason (downgrade protection)
eq('recursive-downgrade',
	trUpd('не удалось скачать и проверить релиз latest. понижение версии запрещено (1.31.2 -> 1.30.0)'),
	'ZH failed-to-fetch latest. ZH no-downgrade (1.31.2 -> 1.30.0)');
eq('recursive-too-old',
	trUpd('не удалось скачать и проверить релиз latest. слишком старый релиз, нужна версия от 1.30.0'),
	'ZH failed-to-fetch latest. ZH too-old need 1.30.0');
eq('recursive-version-mismatch',
	trUpd('не удалось скачать и проверить релиз v1.31.2. в релизе v1.31.2 лежит архив версии 1.31.1'),
	'ZH failed-to-fetch v1.31.2. ZH release v1.31.2 has 1.31.1');
// 4. packaged guard template
eq('packaged',
	trUpd('Пакет luci-theme-nightfall установлен пакетным менеджером, TAR-обновление отклонено. Обновляйте пересборкой прошивки или смените способ установки: docs/PACKAGED-INSTALLS.md'),
	'ZH packaged luci-theme-nightfall');
// 5. unknown text passes through, non-strings safe
eq('unknown', trUpd('что-то неизвестное'), 'что-то неизвестное');
eq('undefined', trUpd(undefined), undefined);

let fails = 0;
for (const [label, pass, got] of results) {
	console.log((pass ? 'ok' : 'FAIL') + ': trUpd ' + label + (pass ? '' : ' -> ' + JSON.stringify(got)));
	if (!pass) fails++;
}
process.exit(fails ? 1 : 0);
JS

if node "$T/run.js" "$T/trupd.js"; then
	ok "trUpd exact/template/recursive/passthrough behavior"
else
	bad "trUpd exact/template/recursive/passthrough behavior"
fi

# Structural: no control chars or tab accidents in the template lines
if grep -q "trUpd(m\[2\])" "$BUNDLE"; then
	ok "recursive composition present in bundle"
else
	bad "recursive composition missing in bundle"
fi

echo "passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ]
