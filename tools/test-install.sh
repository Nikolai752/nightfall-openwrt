#!/bin/sh
# Тесты install-update.sh, install.sh и uninstall.sh без роутера: корень «роутера» — временная папка (NF_ROOT),
# «GitHub» — локальный http-сервер. Запуск из корня репозитория: sh tools/test-install.sh
cd "$(dirname "$0")/.." || exit 1
export LC_ALL=C
REPO=$(pwd)
T=$(mktemp -d); PIDF=$T/srv.pid
trap 'kill $(cat "$PIDF" 2>/dev/null) 2>/dev/null; rm -rf "$T"' EXIT
. ./tools/test-signing.sh
umask 022  # legacy signed fixtures include 0755 directories
fixture_installer install-update.sh "$T/install-update.sh"
fixture_installer install.sh "$T/install.sh"
sign "$T/install-update.sh"
ok=0; bad=0
pass() { ok=$((ok + 1)); echo "ok   $*"; }
fail() { bad=$((bad + 1)); echo "FAIL $*"; }
check() { # описание, команда...
	d=$1; shift
	if "$@" >/dev/null 2>&1; then pass "$d"; else fail "$d"; fi
}
has() { grep -q -- "$2" "$1" 2>/dev/null; }

# --- «релизы»: версия N -> архив с version.json и парой файлов ---
mkrel() { # версия [версия_внутри_архива]
	v=$1; inner=${2:-$1}
	s=$T/stage.$v; rm -rf "$s"
	mkdir -p "$s/www/luci-static/nightfall" "$s/usr/libexec" "$s/etc/init.d" "$s/usr/share/luci/menu.d"
	printf '{ "version": "%s" }\n' "$inner" > "$s/www/luci-static/nightfall/version.json"
	echo "css $v" > "$s/www/luci-static/nightfall/cascade.css"
	printf '#!/bin/sh\necho %s\n' "$v" > "$s/usr/libexec/nightfall-config"
	mkdir -p "$s/usr/sbin"
	printf 'observer %s\n' "$v" > "$s/usr/sbin/nightfall-dns-observer"
	chmod 755 "$s/usr/sbin/nightfall-dns-observer"
	printf '#!/bin/sh\n' > "$s/etc/init.d/nightfall-collector"
	printf '#!/bin/sh\necho collector %s\n' "$v" > "$s/usr/libexec/nightfall-collector"
	echo '{}' > "$s/usr/share/luci/menu.d/luci-theme-nightfall.json"
	mkdir -p "$s/usr/share/ucode/luci/template/themes" "$s/www/luci-static"
	mkdir -p "$s/usr/lib/lua/luci/i18n" "$s/etc/uci-defaults"
	printf "theme zh-cn catalog\\n" > "$s/usr/lib/lua/luci/i18n/nightfall.zh-cn.lmo"
	printf "theme en catalog\\n" > "$s/usr/lib/lua/luci/i18n/nightfall.en.lmo"
	printf "monitor zh-cn catalog\\n" > "$s/usr/lib/lua/luci/i18n/nightfall-monitor.zh-cn.lmo"
	printf "monitor en catalog\\n" > "$s/usr/lib/lua/luci/i18n/nightfall-monitor.en.lmo"
	cat > "$s/etc/uci-defaults/41_luci-i18n-nightfall-zh-cn" <<'EOF'
#!/bin/sh
uci -q set luci.languages.zh_cn='简体中文 (Simplified Chinese)'
uci -q commit luci
EOF
	chmod 755 "$s/etc/uci-defaults/41_luci-i18n-nightfall-zh-cn"
	ln -s nightfall "$s/usr/share/ucode/luci/template/themes/nightfall-dark"
	ln -s nightfall "$s/usr/share/ucode/luci/template/themes/nightfall-light"
	ln -s nightfall "$s/www/luci-static/nightfall-dark"
	ln -s nightfall "$s/www/luci-static/nightfall-light"
	ln -s /etc/nightfall-bg.json "$s/www/luci-static/nightfall/bg.json"
	ln -s /etc/nightfall-prefs.json "$s/www/luci-static/nightfall/prefs.json"
	ln -s /etc/nightfall-logo.json "$s/www/luci-static/nightfall/logo.json"
	d=$T/www/dl/download/v$v; mkdir -p "$d"
	tar -czf "$d/nightfall-root.tar.gz" -C "$s" .
	sign "$d/nightfall-root.tar.gz"
	( cd "$d" && sha256sum nightfall-root.tar.gz > nightfall-root.tar.gz.sha256 )
}
mkrel 1.0.0; mkrel 2.0.0; mkrel 3.0.0 2.0.0   # у релиза v3.0.0 внутри лежит архив версии 2.0.0 (ошибка публикации)
mkdir -p "$T/www/dl/latest"; cp -r "$T/www/dl/download/v2.0.0" "$T/www/dl/latest/download"
printf '{ "tag_name": "v2.0.0", "name": "v2.0.0" }\n' > "$T/www/api.json"
printf '{ "version": "2.0.0" }\n' > "$T/www/latest.json"

sign "$T/www/latest.json"
PORT=$((20000 + $$ % 20000))
( cd "$T/www" && exec python3 -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 ) &
echo $! > "$PIDF"
i=0; while [ $i -lt 30 ]; do curl -fs "http://127.0.0.1:$PORT/api.json" >/dev/null 2>&1 && break; sleep 0.2; i=$((i + 1)); done
B="http://127.0.0.1:$PORT"

# запуск как «wget -qO- URL | sh -s -- ...»: скрипт приходит со stdin, $0 = sh
run() { # корень, параметры...
	r=$1; shift
	mkdir -p "$r" "$T/tmp"
	cat "$T/install-update.sh" | NF_ROOT="$r" NF_TMP="$T/tmp" NF_API="${API:-$B/api.json}" NF_RAW="${NF_RAW:-$B}" NF_DL="$B/dl" sh -s -- "$@" 2>&1
}
ver() { sed -n 's/.*"version"[^"]*"\([^"]*\)".*/\1/p' "$1/www/luci-static/nightfall/version.json" 2>/dev/null; }

printf '[ { "tag_name": "v2.0.0" }, { "tag_name": "v1.9.0" } ]\n' > "$T/www/list.json"
echo "== список версий =="
out=$(NF_ROOT="$T/rl" NF_TMP="$T/tmp" NF_APILIST="$B/list.json" sh "$T/install-update.sh" --list 2>&1)
case "$out" in *v2.0.0*v1.9.0*) pass "--list показывает версии" ;; *) fail "--list: $out" ;; esac

echo "== установка с нуля =="
R=$T/r1
mkdir -p "$R/usr/libexec" "$R/lib/apk/db"
echo doctor > "$R/usr/libexec/nightfall-doctor"
chmod 700 "$R/usr/libexec/nightfall-doctor"
for pkg in nightfall-dns-observer luci-app-nightfall-monitor luci-theme-nightfall; do
	echo "P:$pkg" > "$R/lib/apk/db/installed"
	if run "$R" >/dev/null || [ -f "$R/usr/libexec/nightfall-collector" ]; then fail "TAR wrote over $pkg"; else pass "refused TAR over $pkg"; fi
done
: > "$R/lib/apk/db/installed"
out=$(run "$R"); echo "$out" | sed 's/^/   | /'
[ "$(ver "$R")" = 2.0.0 ] && pass "ставится последняя версия 2.0.0" || fail "версия после установки: $(ver "$R")"
echo "$out" | grep -q "Установлена версия 2.0.0" && pass "в конце сказано, какая версия установлена" || fail "нет строки об установленной версии"
[ "$(stat -c %a "$R/usr/libexec/nightfall-doctor")" = 700 ] && pass "Doctor mode preserved" || fail "Doctor mode"
[ -x "$R/usr/libexec/nightfall-config" ] && pass "скрипты исполняемые" || fail "нет прав на исполнение"
[ -s "$R/usr/lib/lua/luci/i18n/nightfall.zh-cn.lmo" ] && pass "перевод темы zh_Hans установлен" || fail "нет LMO каталога темы"
[ -s "$R/usr/lib/lua/luci/i18n/nightfall.en.lmo" ] && pass "перевод темы en установлен" || fail "нет LMO каталога темы"
[ -s "$R/usr/lib/lua/luci/i18n/nightfall-monitor.zh-cn.lmo" ] && pass "перевод монитора zh_Hans установлен" || fail "нет LMO каталога монитора"
[ -s "$R/usr/lib/lua/luci/i18n/nightfall-monitor.en.lmo" ] && pass "перевод монитора en установлен" || fail "нет LMO каталога монитора"
[ -s "$R/etc/uci-defaults/41_luci-i18n-nightfall-zh-cn" ] && pass "язык zh_cn зарегистрирован для LuCI" || fail "нет uci-defaults регистрации zh_cn"

echo "== старый архив в /tmp не используется (v1.0.9 из отчёта) =="
R=$T/r2
mkdir -p "$T/tmp"; cp "$T/www/dl/download/v1.0.0/nightfall-root.tar.gz" "$T/tmp/nightfall-root.tar.gz"; cp "$T/www/dl/download/v1.0.0/nightfall-root.tar.gz" "$T/tmp/nightfall-root_tar.gz"
run "$R" >/dev/null
[ "$(ver "$R")" = 2.0.0 ] && pass "несмотря на старый архив в /tmp, поставлена 2.0.0" || fail "поставлена $(ver "$R") (использован старый архив?)"

echo "== повторный запуск и обновление =="
out=$(run "$R"); echo "$out" | grep -q "Уже установлена" && pass "повтор: «уже установлена»" || fail "повтор не распознан: $out"
R=$T/r3; run "$R" --version v1.0.0 >/dev/null
[ "$(ver "$R")" = 1.0.0 ] && pass "--version v1.0.0 ставит старую версию" || fail "--version: $(ver "$R")"
out=$(run "$R"); echo "$out" | grep -q "(была 1.0.0)" && [ "$(ver "$R")" = 2.0.0 ] && pass "обновление 1.0.0 -> 2.0.0 показывает «была 1.0.0»" || fail "обновление: $out"
[ "$(cat "$R/usr/sbin/nightfall-dns-observer" 2>/dev/null)" = "observer 2.0.0" ] && pass "Observer физически заменён бинарником новой версии" || fail "старый Observer остался или новый не установлен"
out=$(run "$R" --force); echo "$out" | grep -q "Установлена версия 2.0.0" && pass "--force переустанавливает" || fail "--force: $out"
out=$(run "$R" --check); echo "$out" | grep -q "Обновление не требуется" && pass "--check при актуальной версии" || fail "--check: $out"
out=$(run "$T/r3b" --check); echo "$out" | grep -q "Доступно обновление" && pass "--check при чистой системе" || fail "--check (чисто): $out"

# Execute the actual post-install block against an isolated init script.
sandbox="$T/defaults"
mkdir -p "$sandbox/etc/uci-defaults" "$sandbox/etc/init.d"
printf '#!/bin/sh\necho "$1" >> "$LOG"\n[ "$FAIL" != 1 ]\n' > "$sandbox/etc/init.d/nightfall-collector"
chmod +x "$sandbox/etc/init.d/nightfall-collector"
{
  echo 'say() { :; }; die() { exit 1; }; ACTIVATE=0'
  sed -n '/^[[:space:]]*COLLECTOR_DEFAULTS_OK=1$/,/^fi$/p' "$T/install-update.sh" |
    sed -e '$d' -e "s|/etc/|$sandbox/etc/|g" -e '/luci-indexcache/d' -e '/init.d\/rpcd/d'
} > "$sandbox/run"
for failure in 0 1; do
  for extra in 30_luci-theme-nightfall 41_luci-i18n-nightfall-zh-cn; do
    printf '#!/bin/sh\necho ran > "$0.ran"\nexit %s\n' "$failure" > "$sandbox/etc/uci-defaults/$extra"
  done
  file="$sandbox/etc/uci-defaults/40_nightfall-collector"
  printf '#!/bin/sh\n"%s/etc/init.d/nightfall-collector" restart\n' "$sandbox" > "$file"
  : > "$sandbox/log"
  LOG="$sandbox/log" FAIL=$failure sh "$sandbox/run"
  result=$?
  for extra in 30_luci-theme-nightfall 41_luci-i18n-nightfall-zh-cn; do
    path="$sandbox/etc/uci-defaults/$extra"
    [ -s "$path.ran" ] || fail "не запущен $extra"
    rm -f "$path.ran"
    if [ "$failure" = 1 ]; then [ -f "$path" ] || fail "потерян $extra"; else [ ! -e "$path" ] || fail "остался $extra"; fi
  done
  [ "$result" = "$failure" ] && [ "$(cat "$sandbox/log")" = restart ] || fail "Collector restart count/status ($failure)"
  if [ "$failure" = 1 ]; then [ -f "$file" ] || fail "failed defaults lost"; else [ ! -e "$file" ] || fail "successful defaults retained"; fi
done

echo "== защита от ошибок UCI defaults =="
grep -Fq 'if sh "$f"; then' "$T/install-update.sh" &&
grep -Fq 'COLLECTOR_DEFAULTS_OK=0' "$T/install-update.sh" &&
grep -Fq '[ "$COLLECTOR_DEFAULTS_OK" = 1 ]' "$T/install-update.sh" &&
grep -Fq 'rm -f "$f"' "$T/install-update.sh" &&
pass "неуспешный UCI defaults сохраняется и Collector не запускается с частичной конфигурацией" || fail "установщик игнорирует ошибку UCI defaults"

echo "== защита от оставшегося процесса Observer при обновлении =="
grep -Fq '[ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop' "$T/install-update.sh" && pass "установщик останавливает procd-службу до замены бинарника" || fail "перед заменой Observer служба не останавливается"
grep -Fq 'procd_open_instance dns-observer' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
grep -Fq 'procd_set_param command /usr/sbin/nightfall-dns-observer "$lan_device" /tmp/nightfall/dns-observer.map' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
grep -Fq 'netdev_exists "$live_l3"' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
grep -Fq 'uci -q get network.lan.device' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
grep -Fq 'uci -q get network.lan.ifname' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
grep -Fq 'lan_capture_target "$candidate"' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
grep -Fq 'procd_set_param respawn 3600 5 5' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
grep -Fq 'procd_add_reload_interface_trigger "lan"' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
grep -Fq 'LAN_RESOLVE_ERROR=' "$REPO/luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector" &&
pass "Observer запускается отдельным procd instance с respawn, проверенным LAN resolver и reload trigger" || fail "не найдена ожидаемая регистрация или проверка LAN resolver Observer"

echo "== обновление без возможности создать rollback-копию =="
R=$T/r10; run "$R" --version v1.0.0 >/dev/null
mkdir -p "$T/failtar"
cat > "$T/failtar/tar" <<'EOF'
#!/bin/sh
case "$1:$2" in
  -czf:*backup.tar.gz) exit 1 ;;
esac
exec /bin/tar "$@"
EOF
chmod +x "$T/failtar/tar"
out=$(cat "$T/install-update.sh" | env PATH="$T/failtar:$PATH" NF_ROOT="$R" NF_TMP="$T/tmp" NF_API="$B/api.json" NF_RAW="$B" NF_DL="$B/dl" sh -s -- 2>&1)
echo "$out" | grep -q "обновление отменено" && [ "$(ver "$R")" = 1.0.0 ] && pass "ошибка backup останавливает обновление до замены файлов" || fail "обновление продолжилось или изменило версию: $out"

echo "== откат при несовпадении версии после распаковки =="
R=$T/r11; run "$R" --version v1.0.0 >/dev/null
mkdir -p "$T/mismatch-tar"
cat > "$T/mismatch-tar/tar" <<'EOF'
#!/bin/sh
case "$1:$2" in
  -xzf:*nightfall-root.tar.gz)
    archive=$2; shift 2
    /bin/tar -xzf "$archive" "$@" || exit $?
    while [ $# -gt 0 ]; do
      if [ "$1" = -C ]; then root=$2; break; fi
      shift
    done
    printf '{ "version": "9.9.9" }\\n' > "$root/www/luci-static/nightfall/version.json"
    exit 0
    ;;
esac
exec /bin/tar "$@"
EOF
chmod +x "$T/mismatch-tar/tar"
out=$(cat "$T/install-update.sh" | env PATH="$T/mismatch-tar:$PATH" NF_ROOT="$R" NF_TMP="$T/tmp" NF_API="$B/api.json" NF_RAW="$B" NF_DL="$B/dl" sh -s -- 2>&1)
if [ "$(ver "$R")" = 1.0.0 ] && printf '%s\\n' "$out" | grep -q "прежняя версия восстановлена"; then
  pass "несовпадение версии возвращает прежнюю установку"
else
  fail "пост-установочная проверка не восстановила старую версию: $out"
fi

echo "== защита от битых релизов =="
R=$T/r4; run "$R" --version v1.0.0 >/dev/null
out=$(run "$R" --version v3.0.0); echo "$out" | grep -q "лежит архив версии 2.0.0" && [ "$(ver "$R")" = 1.0.0 ] && pass "архив не той версии отклонён, файлы не тронуты" || fail "не той версии: $out ($(ver "$R"))"
mkdir -p "$T/bad" && cp -r "$T/www/dl/download/v2.0.0" "$T/www/dl/download/v4.0.0" && echo "0000000000000000000000000000000000000000000000000000000000000000  nightfall-root.tar.gz" > "$T/www/dl/download/v4.0.0/nightfall-root.tar.gz.sha256"
out=$(run "$R" --version v4.0.0); echo "$out" | grep -q "контрольная сумма не совпала" && [ "$(ver "$R")" = 1.0.0 ] && pass "неверная sha256 отклонена" || fail "sha256: $out"
out=$(run "$R" --version v9.9.9); echo "$out" | grep -q "не удалось скачать" && pass "несуществующая версия: понятная ошибка" || fail "нет версии: $out"

echo "== источники версии =="
R=$T/r5; API="$B/нет.json" run "$R" >/dev/null; [ "$(ver "$R")" = 2.0.0 ] && pass "API недоступен -> версия из latest.json" || fail "запасной источник: $(ver "$R")"
R=$T/r6; API="$B/нет.json" NF_RAW="$B/нет" run "$R" >/dev/null; [ "$(ver "$R")" = 2.0.0 ] && pass "версия не определилась -> архив из latest, версия проверена по архиву" || fail "latest/download: $(ver "$R")"

echo "== локальный файл =="
R=$T/r7; mkdir -p "$T/loc"; cp "$T/www/dl/download/v1.0.0/nightfall-root.tar.gz"* "$T/loc/"; cp "$T/install-update.sh" "$T/loc/"
out=$(cd "$T/loc" && NF_ROOT="$R" NF_TMP="$T/tmp" sh ./install-update.sh 2>&1); [ "$(ver "$R")" = 1.0.0 ] && pass "архив рядом со скриптом ставится без интернета" || fail "локальная установка: $out"
R=$T/r8; out=$(NF_ROOT="$R" NF_TMP="$T/tmp" sh "$T/install-update.sh" --file "$T/www/dl/download/v2.0.0/nightfall-root.tar.gz" 2>&1); [ "$(ver "$R")" = 2.0.0 ] && pass "--file" || fail "--file: $out"

echo "== обязательная подпись локального архива и защита от отката =="
rm "$T/loc/nightfall-root.tar.gz.sig"
if NF_ROOT="$T/fresh" NF_TMP="$T/tmp" sh "$T/loc/install-update.sh" 2>/dev/null; then fail "автопоиск принял архив без подписи"; fi
if run "$R" --file "$T/loc/nightfall-root.tar.gz" >/dev/null; then fail "--file без подписи"; fi
if run "$R" --force --version v1.0.0 >/dev/null; then fail "--force разрешил откат"; fi
if run "$R" --allow-downgrade >/dev/null; then fail "откат без указания версии"; fi
[ "$(ver "$R")" = 2.0.0 ] || fail "версия изменилась"
run "$R" --version v1.0.0 --allow-downgrade >/dev/null && [ "$(ver "$R")" = 1.0.0 ] || fail "явный откат"

echo "== install.sh (обёртка) =="
R=$T/r9; out=$(NF_ROOT="$R" NF_TMP="$T/tmp" NF_API="$B/api.json" NF_RAW="$B" NF_DL="$B/dl" sh "$T/install.sh" 2>&1); [ "$(ver "$R")" = 2.0.0 ] && pass "install.sh вызывает install-update.sh" || fail "install.sh: $out"

echo "== удаление: настоящий архив релиза =="
rm -rf dist; (umask 077; VERSION=v9.9.9 sh build-release.sh) >/dev/null 2>&1
ARCH=$REPO/dist/nightfall-root.tar.gz
[ -s "$ARCH" ] || fail "не собран реальный архив"
tar -xOf "$ARCH" ./usr/share/nightfall/tar-managed | grep -qx nightfall-tar-v1 && pass "TAR ownership marker" || fail "no TAR ownership marker"
for notice in LICENSE NOTICE LICENSES/musl-COPYRIGHT; do
  tar -xOf "$ARCH" "./usr/share/nightfall/licenses/${notice##*/}" > "$T/notice" || fail "missing $notice"
  cmp "$notice" "$T/notice" || fail "archive differs from $notice"
done
tar -xOf "$ARCH" ./usr/lib/lua/luci/i18n/nightfall.zh-cn.lmo >/dev/null || fail "в реальном архиве отсутствует перевод темы zh_Hans"
tar -xOf "$ARCH" ./usr/lib/lua/luci/i18n/nightfall.en.lmo >/dev/null || fail "в реальном архиве отсутствует перевод темы en"
tar -xOf "$ARCH" ./usr/lib/lua/luci/i18n/nightfall-monitor.zh-cn.lmo >/dev/null || fail "в реальном архиве отсутствует перевод монитора zh_Hans"
tar -xOf "$ARCH" ./usr/lib/lua/luci/i18n/nightfall-monitor.en.lmo >/dev/null || fail "в реальном архиве отсутствует перевод монитора en"
tar -xOf "$ARCH" ./etc/uci-defaults/41_luci-i18n-nightfall-zh-cn >/dev/null || fail "в реальном архиве отсутствует регистрация zh_cn"
mkfs() { r=$1; rm -rf "$r"; mkdir -p "$r/tmp" "$r/etc"; tar -xzf "$ARCH" -C "$r"; for f in monitor.conf prefs.json logo.json bg.json known.list block.list; do echo x > "$r/etc/nightfall-$f"; done; echo x > "$r/tmp/nightfall-root.tar.gz"; mkdir -p "$r/tmp/nightfall"; }
# This real release-format TAR ships an explicit sysupgrade keep list, not
# per-router private TLS material or the dedicated account's password hash.
relay_private="etc/config/nightfall_relay_names etc/config/rpcd etc/config/uhttpd etc/uhttpd-relay.crt etc/uhttpd-relay.key etc/uhttpd-relay.pem"
tar -tzf "$ARCH" > "$T/real-archive.names"
tar -xOf "$ARCH" ./lib/upgrade/keep.d/nightfall-relay-names > "$T/relay.keep"
ok_relay=1
for f in $relay_private; do
  grep -Fxq "/$f" "$T/relay.keep" && ! grep -Fxq "./$f" "$T/real-archive.names" || ok_relay=0
done
[ "$ok_relay" = 1 ] && pass "Relay private state excluded from TAR, explicit sysupgrade keep list shipped" || fail "Relay keep/private archive boundary"
R=$T/relay-preserve; mkfs "$R"; mkdir -p "$R/etc/config"
for f in $relay_private; do printf 'synthetic-private %s\n' "$f" > "$R/$f"; done
(cd "$R" && sha256sum $relay_private) > "$T/relay-preserve.sha256"
sign "$ARCH"
if run "$R" --file "$ARCH" --force > "$T/relay-update.out" &&
   (cd "$R" && sha256sum -c "$T/relay-preserve.sha256" >/dev/null) &&
   [ -f "$R/lib/upgrade/keep.d/nightfall-relay-names" ]; then
  pass "real Nightfall TAR update preserves Relay pairing, rpcd role and uhttpd certificates"
else
  fail "Relay pairing/TLS update preservation"
fi

un() { r=$1; shift; NF_ROOT="$r" sh uninstall.sh "$@" 2>&1; }
left() { find "$1" -iname '*nightfall*' 2>/dev/null | grep -v '/etc/nightfall-'; }

R=$T/u1; mkfs "$R"
[ -n "$(left "$R")" ] && pass "до удаления файлы Nightfall на месте" || fail "тестовая установка пуста"
for name in nightfall nightfall-monitor; do
  mkdir -p "$R/usr/lib/lua/luci/i18n"
  touch "$R/usr/lib/lua/luci/i18n/$name.en.lmo"
done
out=$(un "$R"); echo "$out" | sed 's/^/   | /'
for name in nightfall nightfall-monitor; do
  [ ! -e "$R/usr/lib/lua/luci/i18n/$name.en.lmo" ] || fail "$name.en.lmo остался после удаления"
done
[ -z "$(left "$R")" ] && pass "по умолчанию удалены ВСЕ файлы темы, монитора, меню и ACL" || { fail "после удаления остались:"; left "$R"; }
[ -f "$R/etc/nightfall-monitor.conf" ] && pass "настройки сохранены" || fail "настройки удалены без --wipe"
[ ! -e "$R/usr/share/luci/menu.d/luci-theme-nightfall.json" ] && pass "пункт меню «Nightfall: все элементы» убран" || fail "осталось меню галереи"
[ ! -e "$R/tmp/nightfall-root.tar.gz" ] && pass "старые архивы в /tmp убраны" || fail "архив в /tmp остался"
R=$T/u2; mkfs "$R"; un "$R" --wipe >/dev/null
[ -z "$(find "$R" -iname '*nightfall*')" ] && pass "--wipe: не осталось ничего, даже настроек" || { fail "--wipe оставил:"; find "$R" -iname '*nightfall*'; }
R=$T/u3; mkfs "$R"; un "$R" --theme-only >/dev/null
[ -n "$(left "$R")" ] && pass "--theme-only файлы не трогает" || fail "--theme-only удалил файлы"
R=$T/u4; mkfs "$R"; un "$R" --purge >/dev/null; [ -z "$(left "$R")" ] && pass "--purge (старое имя) работает как полное удаление" || fail "--purge"
R=$T/u5; mkfs "$R"; un "$R" >/dev/null; un "$R" >/dev/null && pass "повторное удаление не падает" || fail "повторное удаление"
un "$T/u5" --нет >/dev/null 2>&1; [ $? -eq 2 ] && pass "неизвестный параметр -> код 2" || fail "код при неизвестном параметре"
echo "== фон «Южный берег»: упаковка и точечное удаление =="
R=$T/u6-vice; mkfs "$R"
vice_bg="$R/www/luci-static/nightfall/backgrounds"
cmp "$vice_bg/vicecoast.webp" "$REPO/luci-theme-nightfall/htdocs/luci-static/nightfall/backgrounds/vicecoast.webp" && pass "Vice Coast asset packed intact" || fail "Vice Coast asset missing or changed"
printf 'unmanaged background\n' > "$vice_bg/local-only.png"
un "$R" >/dev/null
[ ! -e "$vice_bg/vicecoast.webp" ] && pass "Vice Coast asset removed" || fail "Vice Coast asset remains"
[ "$(cat "$vice_bg/local-only.png")" = "unmanaged background" ] && pass "Custom background preserved" || fail "Unmanaged background removed"
echo "== безопасность архива: штатные ссылки разрешены, посторонние запрещены =="
R=$T/r12; run "$R" --version v1.0.0 >/dev/null
mkdir -p "$T/malicious/www/luci-static/nightfall"
cp "$T/stage.2.0.0/www/luci-static/nightfall/version.json" "$T/malicious/www/luci-static/nightfall/version.json"
ln -s ../../../../etc/passwd "$T/malicious/www/luci-static/nightfall/escape"
tar -czf "$T/malicious.tar.gz" -C "$T/malicious" .
sign "$T/malicious.tar.gz"
out=$(run "$R" --file "$T/malicious.tar.gz" 2>&1 || true)
if [ "$(ver "$R")" = 1.0.0 ] && echo "$out" | grep -q "недопустимые ссылки или специальные файлы"; then
  pass "посторонний symlink отклонён, штатные ссылки не ослабили защиту"
else
  fail "архив с symlink не был отклонён: $out (версия $(ver "$R"))"
fi

# Regression: an authenticated but badly packaged TAR must not chmod /.
chmod 700 "$T/stage.2.0.0/usr"
tar -czf "$T/locked.tar.gz" -C "$T/stage.2.0.0" .
sign "$T/locked.tar.gz"
if run "$R" --file "$T/locked.tar.gz" >/dev/null 2>&1 || [ "$(ver "$R")" != 1.0.0 ]; then
  fail "restricted parent directory accepted"
else
  pass "signed TAR with 0700 /usr rejected before extraction"
fi
tar -tvzf "$ARCH" | awk '/^d/ {bad=1} /^-/ && $1 != "-rw-r--r--" && $1 != "-rwxr-xr-x" {bad=1} END {exit (bad || !NR)}' &&
  pass "umask 077: only public files, executables and links, no directory metadata" || fail "unsafe archive modes"

rm -rf dist

echo; echo "ИТОГО: ok=$ok, ошибок=$bad"
[ "$bad" -eq 0 ]
