#!/bin/sh
# Блокирует выпуск тега без соответствующего верхнего раздела CHANGELOG.
set -eu
TAG=${1:-${GITHUB_REF_NAME:-}}
[ -n "$TAG" ] || { echo "ОШИБКА: не передан тег релиза" >&2; exit 1; }
VERSION=${TAG#v}
printf '%s\n' "$VERSION" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$' || {
  echo "ОШИБКА: ожидается тег vMAJOR.MINOR.PATCH[-prerelease], получено: $TAG" >&2
  exit 1
}
FIRST=$(sed -n '1p' CHANGELOG.md)
# PR/branch checks and explicit dry runs may validate the last published
# version beneath an Unreleased draft. A real release tag must never do so.
REF=${GITHUB_REF:-}
ALLOW_UNRELEASED=0
case "${GITHUB_REF_TYPE:-}:$REF" in
  tag:*|*:refs/tags/*) ;;
  *)
    if [ "${2:-}" = --allow-unreleased ] || [ "${GITHUB_REF_TYPE:-}" = branch ] || [ "${GITHUB_EVENT_NAME:-}" = pull_request ]; then
      ALLOW_UNRELEASED=1
    fi ;;
esac
case "$FIRST" in
  '## Unreleased'|'## Unreleased · '*)
    [ "$ALLOW_UNRELEASED" = 1 ] || {
      echo 'ОШИБКА: перед выпуском тега перенесите Unreleased в новый версионный раздел CHANGELOG.' >&2; exit 1;
    }
    awk '
      BEGIN { lang="ru" }
      NR == 1 { next }
      /^## v[0-9]/ { exit }
      /^## / { bad=1; exit }
      /^### English$/ { if (lang != "ru") bad=1; lang="en"; next }
      /^### 中文$/ { if (lang != "en") bad=1; lang="zh"; next }
      /^- / { count[lang]++ }
      END { if (bad || !count["ru"] || !count["en"] || !count["zh"]) exit 1 }
    ' CHANGELOG.md || {
      echo 'ОШИБКА: для Unreleased нужны непустые блоки на русском, английском и китайском.' >&2; exit 1;
    }
    FIRST=$(sed -n '/^## v[0-9]/{p;q;}' CHANGELOG.md) ;;
esac
case "$FIRST" in
  "## v$VERSION · "*) ;;
  *) echo "ОШИБКА: верхний раздел CHANGELOG.md должен начинаться с ## v$VERSION" >&2; exit 1 ;;
esac
COUNT=$(awk 'BEGIN{n=0;active=0} /^## /{if(active)exit; if($0 ~ /^## v[0-9.]+(-[0-9A-Za-z.-]+)? · /)active=1; next} active && /^- /{n++} END{print n}' CHANGELOG.md)
[ "$COUNT" -ge 1 ] || { echo "ОШИБКА: раздел v$VERSION не содержит пунктов изменений" >&2; exit 1; }
# Каждый язык должен иметь собственный блок с пунктами изменений.
awk -v version="$VERSION" '
  BEGIN { lang="ru"; found=0 }
  /^## v[0-9]/ {
    line=$0
    sub(/^## v/, "", line)
    split(line, parts, " ")
    current=parts[1]
    if (current == version) { found=1; next }
    if (found) exit
  }
  found && /^### English$/ { lang="en"; next }
  found && /^### 中文$/ { lang="zh"; next }
  found && /^- / { count[lang]++ }
  END {
    if (!found || count["ru"] < 1 || count["en"] < 1 || count["zh"] < 1) {
      print "ОШИБКА: для " version " нужны непустые блоки CHANGELOG на русском, английском и китайском." > "/dev/stderr"
      exit 1
    }
  }
' CHANGELOG.md
echo "CHANGELOG для $TAG проверен: $COUNT пункт(ов)."
