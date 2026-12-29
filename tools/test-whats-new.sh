#!/bin/sh
set -eu
SRC="luci-theme-nightfall/htdocs/luci-static/nightfall/nightfall.js"
grep -q "ACKKEY = 'nightfall-whatsnew-ack-v1'" "$SRC"
grep -q "function versionParts(s)" "$SRC"
grep -q "if (x.pre && !y.pre) return true" "$SRC"
grep -q "var legacy = !ack && !!seen;" "$SRC"
grep -q "lsSet(ACKKEY, cur); lsSet(SEENKEY, cur); closeUpd();" "$SRC"
grep -q "catch(function () { /\* не отмечаем просмотренным: повторим после следующего входа \*/ });" "$SRC"
node tools/test-whats-new.js
echo "Проверка восстановления окна «Что нового» пройдена."
grep -q "function showWhatsNew()" "$SRC"
grep -q "text: tr('Что нового'), onclick: showWhatsNew" "$SRC"
grep -q "Не подтверждаем просмотр: возможно, CHANGELOG ещё не опубликован" "$SRC"
VERSION=$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' luci-theme-nightfall/htdocs/luci-static/nightfall/version.json)
[ -n "$VERSION" ]
sh tools/check-release.sh "v$VERSION" --allow-unreleased
if sh tools/check-release.sh v9.9.9 --allow-unreleased >/dev/null 2>&1; then
  echo "Ошибка: проверка пропустила релиз без раздела CHANGELOG" >&2
  exit 1
fi

# Exercise a real tag separately from a branch or dry run. The guard must not
# accept a draft on a tag, even with an explicit request to allow Unreleased.
D=$(mktemp -d)
trap 'rm -rf "$D"' EXIT
CHECK="$PWD/tools/check-release.sh"
sed -n '/^## v[0-9]/,$p' CHANGELOG.md > "$D/published"
cp "$D/published" "$D/CHANGELOG.md"
(cd "$D"; GITHUB_REF_TYPE=tag GITHUB_REF="refs/tags/v$VERSION" sh "$CHECK" "v$VERSION")
cat > "$D/CHANGELOG.md" <<'DRAFT'
## Unreleased · Pending

- RU pending.
### English
- EN pending.
### 中文
- ZH pending.

DRAFT
cat "$D/published" >> "$D/CHANGELOG.md"
(cd "$D"; GITHUB_REF_TYPE=branch GITHUB_REF=refs/heads/main sh "$CHECK" "v$VERSION")
if (cd "$D"; GITHUB_REF_TYPE=tag GITHUB_REF="refs/tags/v$VERSION" sh "$CHECK" "v$VERSION" --allow-unreleased) >/dev/null 2>&1; then
  echo 'Ошибка: релизный тег принят с разделом Unreleased' >&2; exit 1
fi
sed '/^-[[:space:]]ZH pending\.$/d' "$D/CHANGELOG.md" > "$D/bad"
cp "$D/bad" "$D/CHANGELOG.md"
if (cd "$D"; GITHUB_REF_TYPE=branch GITHUB_REF=refs/heads/main sh "$CHECK" "v$VERSION") >/dev/null 2>&1; then
  echo 'Ошибка: пропущен неполный перевод Unreleased' >&2; exit 1
fi
