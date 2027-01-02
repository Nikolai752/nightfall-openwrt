#!/bin/sh
# Изолированные тесты миграции пакетной установки на TAR (--migrate):
# позитивный сценарий и негативные — сбой снапшота, сбой удаления пакетов,
# сбой восстановления пары, миграция при совпадающей версии.
set -eu
export LC_ALL=C
cd "$(dirname "$0")/.." || exit 1
REPO=$(pwd)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT HUP INT TERM
. ./tools/test-signing.sh
umask 022  # legacy signed fixtures include 0755 directories
PASS=0; FAIL=0
ok() { PASS=$((PASS + 1)); echo "ok: $1"; }
bad() { FAIL=$((FAIL + 1)); echo "FAIL: $1"; }

# --- fixture-архив БЕЗ observer (модель не-AArch64 релиза), версия 2.0.0 ---
mkdir -p "$T/bin" "$T/fixtures" "$T/stage/www/luci-static/nightfall"
printf '{ "version": "2.0.0" }\n' > "$T/stage/www/luci-static/nightfall/version.json"
printf 'new css\n' > "$T/stage/www/luci-static/nightfall/cascade.css"
mkdir -p "$T/stage/usr/share/ucode/luci/template/themes" "$T/stage/www/luci-static"
ln -s nightfall "$T/stage/usr/share/ucode/luci/template/themes/nightfall-dark"
ln -s nightfall "$T/stage/www/luci-static/nightfall-dark"
ln -s /etc/nightfall-bg.json "$T/stage/www/luci-static/nightfall/bg.json"
ln -s /etc/nightfall-prefs.json "$T/stage/www/luci-static/nightfall/prefs.json"
ln -s /etc/nightfall-logo.json "$T/stage/www/luci-static/nightfall/logo.json"
tar -czf "$T/fixtures/nightfall-root.tar.gz" -C "$T/stage" .
(cd "$T/fixtures" && sha256sum nightfall-root.tar.gz > nightfall-root.tar.gz.sha256)
sign "$T/fixtures/nightfall-root.tar.gz"

cat > "$T/bin/curl" <<'EOF'
#!/bin/sh
out=
url=
while [ "$#" -gt 0 ]; do
  case "$1" in
    -o) out=$2; shift 2 ;;
    -*) shift ;;
    *) url=$1; shift ;;
  esac
done
case "$url" in
  */nightfall-root.tar.gz.sig) cp "$NF_TEST_FIXTURES/nightfall-root.tar.gz.sig" "$out" ;;
  */nightfall-root.tar.gz.sha256) cp "$NF_TEST_FIXTURES/nightfall-root.tar.gz.sha256" "$out" ;;
  */nightfall-root.tar.gz) cp "$NF_TEST_FIXTURES/nightfall-root.tar.gz" "$out" ;;
  *) exit 22 ;;
esac
EOF
chmod +x "$T/bin/curl"

# --- заглушки apk/opkg/uci ---
# apk: info -e проверяет запись в фейковой базе $NF_ROOT/usr/lib/apk/db/installed;
# del логирует вызов, удаляет запись и файлы пакета не трогает (упрощение:
# установщик сам перезапишет файлы архивом). Режим отказа: NF_TEST_APKDEL_FAIL.
cat > "$T/bin/apk" <<'EOF'
#!/bin/sh
db="$NF_ROOT/usr/lib/apk/db/installed"
echo "apk $*" >> "$NF_TEST_TMP/apk.log"
case "$1" in
info)
  [ "$2" = "-e" ] || exit 1
  grep -Fxq "P:$3" "$db" 2>/dev/null ;;
adbdump)
  if [ -f "$2.meta" ]; then cat "$2.meta"
  else
    base=$(basename "$2" .apk)
    printf '  name: %s\n  version: %s\n  arch: noarch\n' "${base%-*}" "${base##*-}"
  fi ;;
--no-network)
  # Model apk3 with no index entry for the original local files.
  shift
  if [ "$1" = del ]; then
    shift
    for p in "$@"; do
      echo "apk del $p" >> "$NF_TEST_TMP/apk.log"
      [ "$NF_TEST_APKDEL_FAIL" != 1 ] && [ "$NF_TEST_APKDEL_FAIL" != "$p" ] || exit 1
      [ "$NF_TEST_APKDEL_FAIL" != keep ] || continue
      sed -i "/^P:$p\$/,/^\$/d" "$db" || exit 1
    done
    exit 0
  fi
  [ "$1" = "add" ] || exit 1
  case " $* " in *" --force-non-repository "*) ;; *) exit 1 ;; esac
  case " $* " in *" --allow-untrusted "*) exit 1 ;; esac
  for a in "$@"; do
    case "$a" in -*) continue ;; esac
    base=$(basename "$a" .apk)
    nv=$(echo "$base" | sed 's/^\(.*\)-\([0-9][^-]*\)$/\1 \2/')
    set -- $nv
    [ -n "$2" ] && printf 'P:%s\nV:%s\nA:noarch\n\n' "$1" "$2" >> "$db"
  done
  exit 0 ;;
*) exit 1 ;;
esac
EOF
chmod +x "$T/bin/apk"
# uci: pairing-детект по rpcd всегда отрицательный — триггер через файл настроек
cat > "$T/bin/uci" <<'EOF'
#!/bin/sh
exit 1
EOF
chmod +x "$T/bin/uci"

UPDATER="$T/nightfall-update"
fixture_installer "$REPO/install-update.sh" "$UPDATER"
CLI="$T/install-update.sh"
# Never allow a deployment script to redirect only some writes via NF_ROOT.
# This private fixture runs only with our fake apk first on PATH.
sed '/msg migrate_root)/d;s/^[[:space:]]*sync || die .*/ :/' "$UPDATER" > "$CLI"
# Capture state() in the original regression cases without exposing migration to rpcd.
sed 's/^UI=0$/UI=1/' "$CLI" > "$T/capture.sh"

# сборка песочницы: версия OLD, два пакета в базе, pairing-файлы, observer
make_root() {
	R=$1; OLD=$2
	mkdir -p "$R/www/luci-static/nightfall" "$R/usr/lib/apk/db" "$R/etc/config" "$R/usr/sbin"
	printf '{ "version": "%s" }\n' "$OLD" > "$R/www/luci-static/nightfall/version.json"
	printf 'old css\n' > "$R/www/luci-static/nightfall/cascade.css"
	for p in luci-theme-nightfall luci-app-nightfall-monitor; do
		printf 'P:%s\nV:%s\nA:noarch\n\n' "$p" "$OLD" >> "$R/usr/lib/apk/db/installed"
	done
	printf 'relocated%s\n' "$OLD" > "$R/etc/config/nightfall_relay_names"
	printf 'config login\n\toption username nightfall-relay-names\n\toption password $6$hash\n' > "$R/etc/config/rpcd"
	printf 'observer-binary\n' > "$R/usr/sbin/nightfall-dns-observer"
}

# --apk-dir с оригиналами: .apk + .apk.meta (name/version/arch для adbdump-стаба)
make_apkdir() {
	AD=$1; OLD=$2
	mkdir -p "$AD"
	for p in luci-theme-nightfall luci-app-nightfall-monitor; do
		printf 'fake-apk-%s\n' "$p" > "$AD/$p-$OLD.apk"
		printf '  name: %s\n  version: %s\n  arch: noarch\n' "$p" "$OLD" > "$AD/$p-$OLD.apk.meta"
	done
}

run_migrate() {
	R=$1; D=$2
	mkdir -p "$D"
	set +e
	if [ -n "${4:-}" ]; then
		PATH="$T/bin:$PATH" \
		  NF_ROOT="$R" NF_TMP="$D" NF_BASE="https://fixture" NF_NORELOAD=1 \
		  NF_TEST_FIXTURES="$T/fixtures" NF_TEST_TMP="$D" NF_TEST_APKDEL_FAIL="${3:-0}" \
		  sh "$T/capture.sh" --migrate --apk-dir "${4:-}" >"$D/out.log" 2>&1
	else
		PATH="$T/bin:$PATH" \
		  NF_ROOT="$R" NF_TMP="$D" NF_BASE="https://fixture" NF_NORELOAD=1 \
		  NF_TEST_FIXTURES="$T/fixtures" NF_TEST_TMP="$D" NF_TEST_APKDEL_FAIL="${3:-0}" \
		  sh "$T/capture.sh" --migrate >"$D/out.log" 2>&1
	fi
	rc=$?
	set -e
	return 0
}

echo "== 1. позитив: полная миграция с парой и observer =="
R="$T/r1"; D="$T/d1"; make_root "$R" 1.0.0
make_apkdir "$T/ad1" 1.0.0
run_migrate "$R" "$D" 0 "$T/ad1"
if grep -q '"state":"done"' "$D/nightfall-update.status" &&
   grep -q '"version": "2.0.0"' "$R/www/luci-static/nightfall/version.json" &&
   ! grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed" &&
   ! grep -q 'P:luci-app-nightfall-monitor' "$R/usr/lib/apk/db/installed" &&
   printf 'config login\n\toption username nightfall-relay-names\n\toption password $6$hash\n' > "$D/rpcd.expect" &&
   cmp -s "$R/etc/config/rpcd" "$D/rpcd.expect" &&
   grep -q 'relay-names' "$R/etc/config/rpcd" &&
   [ "$(cat "$R/usr/sbin/nightfall-dns-observer")" = "observer-binary" ] &&
   grep -q 'apk del luci-theme-nightfall' "$D/apk.log" &&
   grep -q 'apk del luci-app-nightfall-monitor' "$D/apk.log"; then
	ok "полная миграция: пакеты сняты, версия обновлена, пара и observer сохранены"
else
	bad "полная миграция: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 2. негатив: сбой снапшота пары — отмена до изменений =="
R="$T/r2"; D="$T/d2"; make_root "$R" 1.0.0
rm -f "$R/etc/config/rpcd"; mkdir "$R/etc/config/rpcd"   # cp каталога падает
run_migrate "$R" "$D"
if grep -q '"state":"error"' "$D/nightfall-update.status" &&
   grep -q 'пару Relay' "$D/nightfall-update.status" &&
   [ ! -e "$D/apk.log" ] &&
   grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed" &&
   grep -q '"version": "1.0.0"' "$R/www/luci-static/nightfall/version.json"; then
	ok "сбой снапшота: apk del не вызывался, база и версия нетронуты"
else
	bad "сбой снапшота: $(cat "$D/nightfall-update.status" 2>/dev/null) apklog=$(ls "$D/apk.log" 2>/dev/null)"
fi

echo "== 3. негатив: сбой apk del — немедленная остановка до распаковки =="
R="$T/r3"; D="$T/d3"; make_root "$R" 1.0.0
make_apkdir "$T/ad3" 1.0.0
run_migrate "$R" "$D" 1 "$T/ad3"
if grep -q '"state":"error"' "$D/nightfall-update.status" &&
   grep -q 'не удалось удалить пакеты' "$D/nightfall-update.status" &&
   grep -q 'ещё зарегистрированные' "$D/nightfall-update.status" &&
   grep -q '"version": "1.0.0"' "$R/www/luci-static/nightfall/version.json"; then
	ok "сбой apk del: остановка до распаковки, файлы нетронуты, состояние базы отрапортовано"
else
	bad "сбой apk del: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 3b. частичное удаление: один пакет снят, второй нет — состояние различимо =="
R="$T/r3b"; D="$T/d3b"; make_root "$R" 1.0.0
make_apkdir "$T/ad3b" 1.0.0
run_migrate "$R" "$D" luci-app-nightfall-monitor "$T/ad3b"
if grep -q '"state":"error"' "$D/nightfall-update.status" &&
   ! grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed" &&
   grep -q 'P:luci-app-nightfall-monitor' "$R/usr/lib/apk/db/installed" &&
   grep -q '"version": "1.0.0"' "$R/www/luci-static/nightfall/version.json"; then
	ok "частичное удаление: отчёт различает снятые и оставшиеся пакеты"
else
	bad "частичное удаление: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 7. recovery kit персистентен: журнал и снапшоты в /etc =="
R="$T/r7"; D="$T/d7"; make_root "$R" 1.0.0
make_apkdir "$T/ad7" 1.0.0
run_migrate "$R" "$D" 0 "$T/ad7"
if grep -q '"state":"done"' "$D/nightfall-update.status" &&
   [ -f "$R/etc/nightfall-migrate/journal.log" ] &&
   grep -q 'миграция завершена успешно' "$R/etc/nightfall-migrate/journal.log" &&
   [ -f "$R/etc/nightfall-migrate/rpcd.pairing" ] &&
   [ -f "$R/etc/nightfall-migrate/apk-installed.snapshot" ]; then
	ok "recovery kit: журнал, пара и снапшот базы сохранены в постоянном хранилище"
else
	bad "recovery kit: $(ls "$R/etc/nightfall-migrate/" 2>/dev/null)"
fi

echo "== 4. негатив: сбой восстановления пары — ошибка, не ложный успех =="
R="$T/r4"; D="$T/d4"; make_root "$R" 1.0.0
chmod a-w "$R/etc/config/rpcd"   # снапшот читает, восстановление писать не может
make_apkdir "$T/ad4" 1.0.0
run_migrate "$R" "$D" 0 "$T/ad4"
chmod u+w "$R/etc/config/rpcd" 2>/dev/null || :
if grep -q '"state":"error"' "$D/nightfall-update.status" &&
   grep -q 'восстановление пары Relay не удалось' "$D/nightfall-update.status"; then
	ok "сбой восстановления пары: ошибка отрапортована"
else
	bad "сбой восстановления пары: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 5. миграция при совпадающей версии (принудительная переустановка) =="
R="$T/r5"; D="$T/d5"; make_root "$R" 2.0.0
make_apkdir "$T/ad5" 2.0.0
run_migrate "$R" "$D" 0 "$T/ad5"
if grep -q '"state":"done"' "$D/nightfall-update.status" &&
   ! grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed" &&
   grep -q 'apk del luci-theme-nightfall' "$D/apk.log"; then
	ok "совпадающая версия не блокирует миграцию"
else
	bad "совпадающая версия: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 6. негатив: без --migrate страж отказывает =="
R="$T/r6"; D="$T/d6"; make_root "$R" 1.0.0
mkdir -p "$D"
set +e
PATH="$T/bin:$PATH" NF_ROOT="$R" NF_TMP="$D" NF_BASE="https://fixture" NF_NORELOAD=1 \
  NF_TEST_FIXTURES="$T/fixtures" NF_TEST_TMP="$D" \
  sh "$UPDATER" run >"$D/out.log" 2>&1
set -e
if grep -q 'пакетным менеджером, TAR-обновление отклонено' "$D/nightfall-update.status" &&
   [ ! -e "$D/apk.log" ]; then
	ok "без --migrate страж отказывает до изменений"
else
	bad "страж без --migrate: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 8. негатив: нет верифицированных оригиналов — отказ до изменений =="
R="$T/r8"; D="$T/d8"; make_root "$R" 1.0.0
run_migrate "$R" "$D"
if grep -q '"state":"error"' "$D/nightfall-update.status" &&
   grep -q 'миграция отклонена' "$D/nightfall-update.status" &&
   [ ! -e "$D/apk.log" ] &&
   grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed" &&
   grep -q '"version": "1.0.0"' "$R/www/luci-static/nightfall/version.json"; then
	ok "без оригиналов миграция отклоняется до любых изменений"
else
	bad "отказ без оригиналов: $(cat "$D/nightfall-update.status" 2>/dev/null) apklog=$(ls "$D/apk.log" 2>/dev/null)"
fi

echo "== 9. негатив: версия кандидата не совпала — отказ =="
R="$T/r9"; D="$T/d9"; make_root "$R" 1.0.0
make_apkdir "$T/ad9" 9.9.9
run_migrate "$R" "$D" 0 "$T/ad9"
if grep -q '"state":"error"' "$D/nightfall-update.status" &&
   grep -q 'миграция отклонена' "$D/nightfall-update.status" &&
   grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed"; then
	ok "несовпадение версии оригинала — отказ до изменений"
else
	bad "несовпадение версии: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 10. негатив: прерванная в MUTATING миграция — отказ в перезапуске =="
R="$T/r10"; D="$T/d10"; make_root "$R" 1.0.0
make_apkdir "$T/ad10" 1.0.0
mkdir -p "$R/etc/nightfall-migrate"
echo MUTATING > "$R/etc/nightfall-migrate/state"
run_migrate "$R" "$D" 0 "$T/ad10"
if grep -q '"state":"error"' "$D/nightfall-update.status" &&
   grep -q 'прервана после начала изменений' "$D/nightfall-update.status" &&
   [ ! -e "$D/apk.log" ] &&
   grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed" &&
   [ "$(cat "$R/etc/nightfall-migrate/state")" = MUTATING ]; then
	ok "MUTATING-прерывание: перезапуск отклонён, состояние нетронуто"
else
	bad "MUTATING-прерывание: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 11. reuse: полный проверенный kit стадии PREPARED используется повторно =="
R="$T/r11"; D="$T/d11"; make_root "$R" 1.0.0
make_apkdir "$T/ad11" 1.0.0
# препарируем kit: стадия PREPARED + манифест с настоящими sha256
mkdir -p "$R/etc/nightfall-migrate/apks"
echo PREPARED > "$R/etc/nightfall-migrate/state"
cp "$T/ad11"/*.apk "$R/etc/nightfall-migrate/apks/"
sha256sum "$R/etc/nightfall-migrate/apks"/*.apk > "$R/etc/nightfall-migrate/apks/manifest"
run_migrate "$R" "$D" 0 "$T/ad11"
if grep -q '"state":"done"' "$D/nightfall-update.status" &&
   grep -q 'используются повторно' "$R/etc/nightfall-migrate/journal.log" &&
   [ "$(cat "$R/etc/nightfall-migrate/state")" = DONE ] &&
   ! grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed"; then
	ok "reuse: проверенный kit использован повторно, миграция завершена"
else
	bad "reuse: $(cat "$D/nightfall-update.status" 2>/dev/null) $(cat "$R/etc/nightfall-migrate/journal.log" 2>/dev/null | tail -2)"
fi

echo "== 12. частичное покрытие kit: недостающий пакет достейдживается =="
R="$T/r12"; D="$T/d12"; make_root "$R" 1.0.0
make_apkdir "$T/ad12" 1.0.0
mkdir -p "$R/etc/nightfall-migrate/apks"
echo PREPARED > "$R/etc/nightfall-migrate/state"
cp "$T/ad12/luci-theme-nightfall-1.0.0.apk" "$R/etc/nightfall-migrate/apks/"
sha256sum "$R/etc/nightfall-migrate/apks"/luci-theme-nightfall-1.0.0.apk > "$R/etc/nightfall-migrate/apks/manifest"
run_migrate "$R" "$D" 0 "$T/ad12"
if grep -q '"state":"done"' "$D/nightfall-update.status" &&
   grep -q 'luci-theme-nightfall: оригинал уже в проверенном recovery kit' "$R/etc/nightfall-migrate/journal.log" &&
   ls "$R/etc/nightfall-migrate/apks"/luci-app-nightfall-monitor-*.apk >/dev/null 2>&1 &&
   ! grep -q 'P:luci-app-nightfall-monitor' "$R/usr/lib/apk/db/installed"; then
	ok "частичное покрытие: monitor достейджен добавлением, theme использован повторно"
else
	bad "частичное покрытие: $(cat "$D/nightfall-update.status" 2>/dev/null)"
fi

echo "== 13. негатив: пакеты уже удалены, но MUTATING блокирует даже обычное обновление =="
R="$T/r13"; D="$T/d13"
mkdir -p "$R/www/luci-static/nightfall" "$R/usr/lib/apk/db" "$R/etc/config" "$R/etc/nightfall-migrate"
printf '{ "version": "1.0.0" }\n' > "$R/www/luci-static/nightfall/version.json"
: > "$R/usr/lib/apk/db/installed"
echo MUTATING > "$R/etc/nightfall-migrate/state"
mkdir -p "$D"
set +e
PATH="$T/bin:$PATH" NF_ROOT="$R" NF_TMP="$D" NF_BASE="https://fixture" NF_NORELOAD=1 \
  NF_TEST_FIXTURES="$T/fixtures" NF_TEST_TMP="$D" \
  sh "$UPDATER" run >"$D/out.log" 2>&1
set -e
if grep -q 'прервана после начала изменений' "$D/nightfall-update.status" 2>/dev/null || grep -q 'прервана после начала изменений' "$D/out.log"; then
	ok "пустой packaged_list не обходит MUTATING-блокировку"
else
	bad "MUTATING-блок без пакетов: $(cat "$D/nightfall-update.status" 2>/dev/null) $(tail -1 "$D/out.log" 2>/dev/null)"
fi

echo "== 14. прерывание после удаления пакетов: rollback восстанавливает регистрацию =="
R="$T/r14"; D="$T/d14"; make_root "$R" 1.0.0
make_apkdir "$T/ad14" 1.0.0
mkdir -p "$D"
PATH="$T/bin:$PATH" NF_ROOT="$R" NF_TMP="$D" NF_TEST_TMP="$D" NF_TEST_FIXTURES="$T/fixtures" NF_NORELOAD=1 \
  sh "$CLI" --lang en --migrate --apk-dir "$T/ad14" --file "$T/fixtures/nightfall-root.tar.gz" >"$D/out.log" 2>&1
# перематываем в точку прерывания: MUTATING, пакетов в базе нет, TAR-файлы лежат
echo MUTATING > "$R/etc/nightfall-migrate/state"
mkdir -p "$D/rbout"
set +e
PATH="$T/bin:$PATH" NF_ROOT="$R" NF_TMP="$D" NF_TEST_TMP="$D" \
  sh "$R/etc/nightfall-migrate/rollback.sh" >"$D/rbout/log" 2>&1
set -e
if grep -q 'Rollback complete' "$D/rbout/log" &&
   grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed" &&
   grep -q 'P:luci-app-nightfall-monitor' "$R/usr/lib/apk/db/installed" &&
   [ "$(cat "$R/etc/nightfall-migrate/state")" = ROLLEDBACK ] &&
   [ ! -e "$R/www/luci-static/nightfall/cascade.css" ]; then
	ok "rollback: регистрация пакетов восстановлена, TAR-файлы сняты, MUTATING снят"
else
	bad "rollback: db=$(grep -c '^P:' "$R/usr/lib/apk/db/installed" 2>/dev/null) state=$(cat "$R/etc/nightfall-migrate/state" 2>/dev/null) log=$(tail -2 "$D/rbout/log" 2>/dev/null)"
fi

echo "== 15. после rollback повторная миграция разрешена и проходит =="
run_migrate "$R" "$T/d15" 0 "$T/ad14"
if grep -q '"state":"done"' "$T/d15/nightfall-update.status" 2>/dev/null &&
   ! grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed"; then
	ok "повторная миграция после rollback прошла"
else
	bad "повторная миграция: $(cat "$T/d15/nightfall-update.status" 2>/dev/null)"
fi

echo "== 16. world-ограничения восстанавливаются при rollback =="
R="$T/r16"; D="$T/d16"; make_root "$R" 1.0.0
mkdir -p "$R/etc/apk"
printf 'luci-theme-nightfall\nluci-app-nightfall-monitor\nbase-files\n' > "$R/etc/apk/world"
make_apkdir "$T/ad16" 1.0.0
run_migrate "$R" "$D" 0 "$T/ad16"
# apk del в песочнице world не чистит — эмулируем удаление строк при снятии пакетов
sed -i '/nightfall/d' "$R/etc/apk/world"
echo MUTATING > "$R/etc/nightfall-migrate/state"
PATH="$T/bin:$PATH" NF_ROOT="$R" NF_TMP="$D" NF_TEST_TMP="$D" \
  sh "$R/etc/nightfall-migrate/rollback.sh" >"$D/rb16.log" 2>&1 || :
if grep -Fxq 'luci-theme-nightfall' "$R/etc/apk/world" &&
   grep -Fxq 'base-files' "$R/etc/apk/world"; then
	ok "world: nightfall-строки возвращены, чужие записи нетронуты"
else
	bad "world: $(cat "$R/etc/apk/world" 2>/dev/null | tr '\n' ' ')"
fi

# A stale rollback must not delete files from a later TAR update.
printf '{ "version": "2.1.0" }\n' > "$T/r1/www/luci-static/nightfall/version.json"
if ! NF_TMP="$T/d1" sh "$T/r1/etc/nightfall-migrate/rollback.sh" >"$T/d1/stale" 2>&1 &&
   grep -q 'Версия TAR изменилась' "$T/d1/stale" &&
   [ -s "$T/r1/www/luci-static/nightfall/cascade.css" ]; then
	ok "старый откат не затронул более новую TAR-установку"
else bad "защита от устаревшего отката"; fi

R="$T/blocked"; D="$T/blocked-log"; make_root "$R" 1.0.0
mkdir -p "$R/etc/nightfall-migrate/tar-files.list"
run_migrate "$R" "$D" 0 "$T/ad1"
if grep -q 'не удалось сохранить tar-files.list' "$D/nightfall-update.status" &&
   ! grep -q 'apk del' "$D/apk.log" && grep -q 'P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed"; then
	ok "ошибка сохранения списка TAR до удаления пакетов"
else bad "не удалось проверить запись tar-files.list"; fi

# Run the actual CLI with a pseudo-terminal, including both TTY checks.
R="$T/forward"; D="$T/forward-log"; make_root "$R" 1.0.0; mkdir "$D"
kit="$R/etc/nightfall-migrate"
mkdir -p "$R/mnt/usb/nightfall-history"
echo fixture-history > "$R/mnt/usb/nightfall-history/hist.fine"
echo 'PERSIST=1' > "$R/etc/nightfall-monitor.conf"
export NF_ROOT="$R" NF_TMP="$D" NF_TEST_TMP="$D" NF_TEST_FIXTURES="$T/fixtures"
export NF_BASE=https://fixture NF_NORELOAD=1 PATH="$T/bin:$PATH" CLI
export ARCHIVE="$T/fixtures/nightfall-root.tar.gz"
run_terminal() {
	printf '%s\n' "$1" | script -qec 'sh "$CLI" --migrate --no-rollback --file "$ARCHIVE" --lang en' /dev/null > "$D/tty.log" 2>&1
}
if ! printf 'MIGRATE\n' | sh "$CLI" --migrate --no-rollback --file "$ARCHIVE" >"$D/log" 2>&1 &&
   ! sh "$CLI" --no-rollback >"$D/log" 2>&1 &&
   ! sh "$UPDATER" run-migrate --no-rollback >"$D/log" 2>&1 &&
   ! run_terminal no && grep -q 'Type MIGRATE' "$D/tty.log" && grep -q 'ERROR: Cancelled' "$D/tty.log" &&
   [ ! -e "$kit/state" ] && [ ! -e "$D/apk.log" ]; then
	ok "нет согласия, TTY или --migrate: удаление невозможно"
else bad "защита от случайного запуска"; fi

export NF_TEST_APKDEL_FAIL=keep
if ! run_terminal MIGRATE && [ "$(cat "$kit/state")" = MUTATING ] &&
   grep -q 'Could not remove packages' "$D/tty.log" &&
   grep -q 'Resume: sh install-update.sh --resume' "$D/tty.log" &&
   grep -q '^P:luci-theme-nightfall' "$R/usr/lib/apk/db/installed" &&
   [ ! -f "$kit/rollback.sh" ]; then
	ok "успешный код apk del без снятия регистрации обнаружен"
else bad "apk del: $(tail -6 "$D/tty.log")"; fi
unset NF_TEST_APKDEL_FAIL
cp "$kit/release.tar.gz" "$D/good"
echo broken > "$kit/release.tar.gz"
if ! sh "$CLI" --resume --lang en >"$D/log" 2>&1 &&
   grep -q 'recovery files are damaged' "$D/log" && [ "$(cat "$kit/state")" = MUTATING ]; then
	ok "повреждённый архив не допускает продолжения"
else bad "повреждение TAR"; fi
cp "$D/good" "$kit/release.tar.gz"
# Resume the partial migration, then stop in the exact window reported in
# #345. Keep a child alive when the shell dies to catch inherited locks.
sed '/progress step_removed$/a\
	sleep 45 \& child=$!; echo "$child" > "$NF_TMP/sleeper"; wait "$child"
' "$CLI" > "$T/interrupt.sh"
sh "$T/interrupt.sh" --resume >"$D/interrupted" 2>&1 &
owner=$!
for _ in $(seq 1 100); do
	[ ! -s "$D/sleeper" ] || break
	sleep 0.05
done
if [ ! -s "$D/sleeper" ]; then cat "$D/interrupted"; exit 1; fi
sleeper=$(cat "$D/sleeper")
if [ ! -s "$R/usr/lib/apk/db/installed" ] && [ "$(cat "$kit/state")" = MUTATING ] &&
   ! sh "$CLI" --resume >"$D/busy" 2>&1 && grep -q 'Установка уже выполняется' "$D/busy" &&
   ! sh "$CLI" --force --file "$ARCHIVE" >"$D/busy" 2>&1 && grep -q 'Установка уже выполняется' "$D/busy" &&
   ! sh "$T/r1/etc/nightfall-migrate/rollback.sh" >"$D/busy" 2>&1 && grep -q 'Установка уже выполняется' "$D/busy" &&
   kill -0 "$owner"; then
	ok "активная миграция исключает одновременные resume, TAR и rollback"
else bad "не удалось защитить активную миграцию"; fi
kill -KILL "$owner"
wait "$owner" 2>/dev/null || :
[ -L "$D/nightfall-update.lock" ]
rm -f "$R/etc/config/rpcd" "$R/etc/config/nightfall_relay_names" "$R/www/luci-static/nightfall/version.json"
if sh "$CLI" --resume --lang en >"$D/resume" 2>&1 && [ "$(cat "$kit/state")" = DONE ] &&
   grep -q 'Final verification' "$D/resume" && grep -q 'Migration completed successfully' "$kit/journal.log" &&
   kill -0 "$sleeper" && [ ! -e "$D/nightfall-update.lock" ] &&
   cmp -s "$R/etc/config/rpcd" "$kit/rpcd.pairing" &&
   cmp -s "$R/etc/config/nightfall_relay_names" "$kit/relay_names.pairing" &&
   grep -q '7/7' "$D/resume" &&
   sh "$CLI" --force --file "$ARCHIVE" >"$D/regular" 2>&1 && grep -q '6/6' "$D/regular" &&
   grep -Fxq fixture-history "$R/mnt/usb/nightfall-history/hist.fine" &&
   grep -Fxq PERSIST=1 "$R/etc/nightfall-monitor.conf"; then
	ok "SIGKILL после снятия APK: --resume без удаления lock, Relay и штатное обновление работают"
else bad "resume: $(tail -5 "$D/resume")"; fi
kill "$sleeper" 2>/dev/null || :

mkdir "$D/nightfall-update.lock"
if ! sh "$CLI" --force --file "$ARCHIVE" >"$D/busy" 2>&1 &&
   [ -d "$D/nightfall-update.lock" ] && grep -q 'Установка уже выполняется' "$D/busy"; then
	ok "блокировка старого установщика не перехватывается"
else bad "старый установщик не защищён"; fi
rmdir "$D/nightfall-update.lock"

R="$T/fresh"; make_root "$R" 2.0.0; export NF_ROOT="$R"
mkdir -p "$R/etc/nightfall-migrate"
echo stale > "$R/etc/nightfall-migrate/rpcd.pairing"
rm "$R/etc/config/nightfall_relay_names"
if run_terminal MIGRATE && grep -q '7/7' "$D/tty.log" &&
   [ ! -f "$R/etc/nightfall-migrate/rpcd.pairing" ] &&
   [ "$(cat "$R/etc/nightfall-migrate/state")" = DONE ] &&
   [ ! -s "$R/usr/lib/apk/db/installed" ]; then
	ok "та же версия без APK и устаревшей пары"
else bad "forward: $(tail -6 "$D/tty.log")"; fi

echo "passed: $PASS, failed: $FAIL"
[ "$FAIL" -eq 0 ]
