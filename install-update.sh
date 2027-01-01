#!/bin/sh
# Nightfall installer v1
# Установка и обновление Nightfall на роутере (OpenWrt, busybox sh).
#
#   wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh
#   (или curl -fsSL ... | sh)
#
# Параметры (после «| sh -s --»):
#   --lang [auto|ru|en|zh-cn]  язык SSH (по умолчанию из LuCI или окружения)
#   --migrate          перейти с APK на TAR (подробности в docs/PACKAGED-INSTALLS.md)
#   --check            только показать установленную и последнюю версию
#   --force            переустановить, даже если версия уже последняя
#   --list             показать последние версии (потом: --version vX.Y.Z)
#   --version vX.Y.Z   поставить конкретную версию
#   --activate         сразу выбрать Nightfall темой по умолчанию
#   --file ПУТЬ        поставить из локального архива nightfall-root.tar.gz (без интернета)
#   -h, --help         эта справка
#
# Вручную без интернета: положите nightfall-root.tar.gz, его .sig и этот скрипт в одну папку на роутере и запустите
#   sh install-update.sh
#
# Что делает: узнаёт последнюю версию -> скачивает именно её архив -> сверяет sha256 и подпись (usign) ->
# проверяет, что версия внутри архива совпадает с ожидаемой -> сохраняет копию заменяемых файлов ->
# распаковывает (при ошибке возвращает прежние файлы) -> сверяет версию после установки.
# Старые архивы, оставшиеся в /tmp от прошлых установок, НЕ используются.
#
# Для тестов: NF_ROOT (корень вместо /), NF_TMP, NF_API, NF_RAW, NF_DL.

REPO="Nikolai752/nightfall-openwrt"
ROOT=${NF_ROOT:-}
TMP=${NF_TMP:-/tmp}
API=${NF_API:-https://api.github.com/repos/$REPO/releases/latest}
APILIST=${NF_APILIST:-https://api.github.com/repos/$REPO/releases?per_page=15}
RAW=${NF_RAW:-https://raw.githubusercontent.com/$REPO/main}
DL=${NF_DL:-https://github.com/$REPO/releases}
VERF="$ROOT/www/luci-static/nightfall/version.json"
# modules/build.sh also installs this file as nightfall-update. Restrict its
# rpcd entry point to the existing commands. CLI options are never forwarded.
ST="$TMP/nightfall-update.status"
LOCK="$TMP/nightfall-update.lock"
UI=0
LOCKED=0
state() {
	[ "$UI" = 1 ] && [ "${CHECK:-0}" = 0 ] || return 0
	# busybox tr in OpenWrt is built without FEATURE_TR_CLASSES, so [:cntrl:] would
	# match literal letters c/n/t/r/l instead of control chars. Octal ranges work everywhere.
	msg=$(printf '%s' "$3" | sed 's/["\\]/ /g' | tr -d '\000-\037\177')
	st_tmp=$(mktemp "$ST.XXXXXX") || return 1
	printf '{"state":"%s","pct":%s,"msg":"%s"}\n' "$1" "$2" "$msg" > "$st_tmp" && mv "$st_tmp" "$ST"
}
# The SSH installer is a single signed file. Edit tools/installer-i18n/*.json,
# then run node tools/installer-i18n/sync.js to refresh the embedded messages.
# BEGIN GENERATED msg
msg() {
	case "$LANGUAGE_UI:$1" in
		ru:error) printf '%s' 'ОШИБКА: ' "$2" ;;
		zh-cn:error) printf '%s' '错误：' "$2" ;;
		*:error) printf '%s' 'ERROR: ' "$2" ;;
		ru:bad_lang) printf '%s' 'Допустимые значения --lang: auto, ru, en, zh-cn' ;;
		zh-cn:bad_lang) printf '%s' '请使用 --lang auto、ru、en 或 zh-cn' ;;
		*:bad_lang) printf '%s' 'Use --lang auto, ru, en or zh-cn' ;;
		ru:usage_rpc) printf '%s' 'Использование: ' "$2" ' start|status|check|run' ;;
		zh-cn:usage_rpc) printf '%s' '用法：' "$2" ' start|status|check|run' ;;
		*:usage_rpc) printf '%s' 'Usage: ' "$2" ' start|status|check|run' ;;
		ru:missing_version) printf '%s' 'после --version нужен номер, например v1.16.2' ;;
		zh-cn:missing_version) printf '%s' '请在 --version 后指定版本，例如 v1.16.2' ;;
		*:missing_version) printf '%s' 'Specify a version after --version, for example v1.16.2' ;;
		ru:missing_file) printf '%s' 'файл не найден: ' "$2" ;;
		zh-cn:missing_file) printf '%s' '文件不存在：' "$2" ;;
		*:missing_file) printf '%s' 'File not found: ' "$2" ;;
		ru:missing_dir) printf '%s' 'каталог не найден: ' "$2" ;;
		zh-cn:missing_dir) printf '%s' '目录不存在：' "$2" ;;
		*:missing_dir) printf '%s' 'Directory not found: ' "$2" ;;
		ru:unknown_option) printf '%s' 'неизвестный параметр: ' "$2" ' (справка: --help)' ;;
		zh-cn:unknown_option) printf '%s' '未知选项：' "$2" '（参见 --help）' ;;
		*:unknown_option) printf '%s' 'Unknown option: ' "$2" ' (see --help)' ;;
		ru:resume_alone) printf '%s' '--resume используется отдельно' ;;
		zh-cn:resume_alone) printf '%s' '--resume 需单独使用' ;;
		*:resume_alone) printf '%s' 'Use --resume on its own' ;;
		ru:migrate_required) printf '%s' 'нужен --migrate' ;;
		zh-cn:migrate_required) printf '%s' '此选项需要配合 --migrate' ;;
		*:migrate_required) printf '%s' 'This option requires --migrate' ;;
		ru:migrate_root) printf '%s' 'миграция недоступна с NF_ROOT' ;;
		zh-cn:migrate_root) printf '%s' '使用 NF_ROOT 时无法迁移' ;;
		*:migrate_root) printf '%s' 'Migration is unavailable with NF_ROOT' ;;
		ru:migrate_options) printf '%s' 'несовместимые параметры миграции' ;;
		zh-cn:migrate_options) printf '%s' '迁移选项互不兼容' ;;
		*:migrate_options) printf '%s' 'Incompatible migration options' ;;
		ru:rollback_options) printf '%s' '--no-rollback несовместим с --apk-dir' ;;
		zh-cn:rollback_options) printf '%s' '--no-rollback 不能与 --apk-dir 同时使用' ;;
		*:rollback_options) printf '%s' 'Cannot combine --no-rollback with --apk-dir' ;;
		ru:tty_required) printf '%s' 'Для --no-rollback нужен терминал SSH' ;;
		zh-cn:tty_required) printf '%s' '--no-rollback 需要交互式 SSH 终端' ;;
		*:tty_required) printf '%s' '--no-rollback requires an interactive SSH terminal' ;;
		ru:cancelled) printf '%s' 'Отменено' ;;
		zh-cn:cancelled) printf '%s' '已取消' ;;
		*:cancelled) printf '%s' 'Cancelled' ;;
		ru:tmp_unavailable) printf '%s' 'недоступна временная папка' ;;
		zh-cn:tmp_unavailable) printf '%s' '临时目录不可用' ;;
		*:tmp_unavailable) printf '%s' 'Temporary directory unavailable' ;;
		ru:work_dir) printf '%s' 'не удалось создать рабочую папку' ;;
		zh-cn:work_dir) printf '%s' '无法创建工作目录' ;;
		*:work_dir) printf '%s' 'Could not create a working directory' ;;
		ru:check_collector) printf '%s' 'Проверьте nightfall-collector' ;;
		zh-cn:check_collector) printf '%s' '请检查 nightfall-collector' ;;
		*:check_collector) printf '%s' 'Check nightfall-collector' ;;
		ru:resume_hint) printf '%s' 'MUTATING • Продолжить / Resume: sh install-update.sh --resume' ;;
		zh-cn:resume_hint) printf '%s' 'MUTATING • 继续迁移：sh install-update.sh --resume' ;;
		*:resume_hint) printf '%s' 'MUTATING • Resume: sh install-update.sh --resume' ;;
		ru:rollback_hint) printf '%s' 'MUTATING • Откат / Rollback: sh ' "$2" '/rollback.sh' ;;
		zh-cn:rollback_hint) printf '%s' 'MUTATING • 回滚：sh ' "$2" '/rollback.sh' ;;
		*:rollback_hint) printf '%s' 'MUTATING • Roll back: sh ' "$2" '/rollback.sh' ;;
		ru:lock_init) printf '%s' 'не удалось подготовить блокировку' ;;
		zh-cn:lock_init) printf '%s' '无法准备安装器锁' ;;
		*:lock_init) printf '%s' 'Could not prepare the installer lock' ;;
		ru:key_init) printf '%s' 'не удалось подготовить ключ' ;;
		zh-cn:key_init) printf '%s' '无法准备发行密钥' ;;
		*:key_init) printf '%s' 'Could not prepare the release key' ;;
		ru:need_usign) printf '%s' 'нужен usign (apk add usign или opkg install usign)' ;;
		zh-cn:need_usign) printf '%s' '请先安装 usign（apk add usign 或 opkg install usign）' ;;
		*:need_usign) printf '%s' 'Install usign first (apk add usign or opkg install usign)' ;;
		ru:need_base64) printf '%s' 'Не найдена утилита base64. Устанавливаю coreutils-base64…' ;;
		zh-cn:need_base64) printf '%s' '未找到 base64，正在安装 coreutils-base64…' ;;
		*:need_base64) printf '%s' 'base64 not found. Installing coreutils-base64…' ;;
		ru:base64_apk) printf '%s' 'не удалось установить coreutils-base64 через apk. Выполните: apk update && apk add coreutils-base64' ;;
		zh-cn:base64_apk) printf '%s' '无法通过 apk 安装 coreutils-base64。请执行：apk update && apk add coreutils-base64' ;;
		*:base64_apk) printf '%s' 'Could not install coreutils-base64 via apk. Run: apk update && apk add coreutils-base64' ;;
		ru:base64_opkg) printf '%s' 'не удалось установить coreutils-base64 через opkg. Выполните: opkg update && opkg install coreutils-base64' ;;
		zh-cn:base64_opkg) printf '%s' '无法通过 opkg 安装 coreutils-base64。请执行：opkg update && opkg install coreutils-base64' ;;
		*:base64_opkg) printf '%s' 'Could not install coreutils-base64 via opkg. Run: opkg update && opkg install coreutils-base64' ;;
		ru:base64_manual) printf '%s' 'не найдена base64 и не обнаружен apk/opkg. Установите coreutils-base64 вручную' ;;
		zh-cn:base64_manual) printf '%s' 'base64 与 apk/opkg 均不存在。请手动安装 coreutils-base64' ;;
		*:base64_manual) printf '%s' 'Neither base64 nor apk/opkg found. Install coreutils-base64 manually' ;;
		ru:base64_unavailable) printf '%s' 'coreutils-base64 установлен, но команда base64 недоступна' ;;
		zh-cn:base64_unavailable) printf '%s' 'coreutils-base64 已安装但 base64 命令不可用' ;;
		*:base64_unavailable) printf '%s' 'coreutils-base64 is installed but the base64 command is unavailable' ;;
		ru:invalid_archive_version) printf '%s' 'некорректная версия архива' ;;
		zh-cn:invalid_archive_version) printf '%s' '归档版本无效' ;;
		*:invalid_archive_version) printf '%s' 'Invalid archive version' ;;
		ru:unexpected_version) printf '%s' 'в релизе ' "$2" ' лежит архив версии ' "$3" ;;
		zh-cn:unexpected_version) printf '%s' '发行版 ' "$2" ' 包含的是版本 ' "$3" ' 的归档' ;;
		*:unexpected_version) printf '%s' 'Release ' "$2" ' contains an archive for version ' "$3" ;;
		ru:expected_stable) printf '%s' 'ожидался стабильный релиз' ;;
		zh-cn:expected_stable) printf '%s' '应为稳定发行版' ;;
		*:expected_stable) printf '%s' 'Expected a stable release' ;;
		ru:too_old) printf '%s' 'слишком старый релиз, нужна версия от ' "$2" ;;
		zh-cn:too_old) printf '%s' '发行版过旧，需要 ' "$2" ' 或更高版本' ;;
		*:too_old) printf '%s' 'Release too old. Version ' "$2" ' or later is required' ;;
		ru:downgrade) printf '%s' 'понижение версии запрещено (' "$2" ' -> ' "$3" ')' ;;
		zh-cn:downgrade) printf '%s' '降级已被阻止（' "$2" ' -> ' "$3" '）' ;;
		*:downgrade) printf '%s' 'Downgrade blocked (' "$2" ' -> ' "$3" ')' ;;
		ru:checksum) printf '%s' 'контрольная сумма не совпала' ;;
		zh-cn:checksum) printf '%s' 'SHA-256 校验和不匹配' ;;
		*:checksum) printf '%s' 'SHA-256 checksum mismatch' ;;
		ru:signature) printf '%s' 'подпись релиза отсутствует или неверна' ;;
		zh-cn:signature) printf '%s' '发行签名缺失或无效' ;;
		*:signature) printf '%s' 'Release signature missing or invalid' ;;
		ru:list_fetch) printf '%s' 'не удалось получить список версий' ;;
		zh-cn:list_fetch) printf '%s' '无法获取发行列表' ;;
		*:list_fetch) printf '%s' 'Could not fetch the release list' ;;
		ru:list_empty) printf '%s' 'список версий пуст' ;;
		zh-cn:list_empty) printf '%s' '发行列表为空' ;;
		*:list_empty) printf '%s' 'The release list is empty' ;;
		ru:read_state) printf '%s' 'не удалось прочитать состояние миграции' ;;
		zh-cn:read_state) printf '%s' '无法读取迁移状态' ;;
		*:read_state) printf '%s' 'Could not read the migration state' ;;
		ru:unknown_state) printf '%s' 'неизвестное состояние миграции' ;;
		zh-cn:unknown_state) printf '%s' '未知的迁移状态' ;;
		*:unknown_state) printf '%s' 'Unknown migration state' ;;
		ru:no_resume) printf '%s' 'нет прерванной миграции без отката' ;;
		zh-cn:no_resume) printf '%s' '没有可继续的、无回滚模式的中断迁移' ;;
		*:no_resume) printf '%s' 'No interrupted migration in no-rollback mode to resume' ;;
		ru:corrupt_resume) printf '%s' 'повреждён комплект продолжения миграции' ;;
		zh-cn:corrupt_resume) printf '%s' '迁移恢复文件已损坏' ;;
		*:corrupt_resume) printf '%s' 'The migration recovery files are damaged' ;;
		ru:old_unknown) printf '%s' 'неизвестна исходная версия' ;;
		zh-cn:old_unknown) printf '%s' '原版本未知' ;;
		*:old_unknown) printf '%s' 'Original version unknown' ;;
		ru:previous_forward) printf '%s' 'прежняя миграция была прервана после начала изменений. Продолжите: sh install-update.sh --resume' ;;
		zh-cn:previous_forward) printf '%s' '之前的迁移在开始变更后被中断。请继续：sh install-update.sh --resume' ;;
		*:previous_forward) printf '%s' 'A previous migration was interrupted after changes began. Resume with: sh install-update.sh --resume' ;;
		ru:previous_rollback) printf '%s' 'прежняя миграция была прервана после начала изменений. Запустите sh /etc/nightfall-migrate/rollback.sh' ;;
		zh-cn:previous_rollback) printf '%s' '之前的迁移在开始变更后被中断。请执行：sh /etc/nightfall-migrate/rollback.sh' ;;
		*:previous_rollback) printf '%s' 'A previous migration was interrupted after changes began. Run: sh /etc/nightfall-migrate/rollback.sh' ;;
		ru:installed_unknown) printf '%s' 'не удалось определить установленную версию' ;;
		zh-cn:installed_unknown) printf '%s' '无法确定已安装版本' ;;
		*:installed_unknown) printf '%s' 'Could not determine the installed version' ;;
		ru:downgrade_target) printf '%s' 'для --allow-downgrade укажите --version или --file' ;;
		zh-cn:downgrade_target) printf '%s' '请配合 --allow-downgrade 指定 --version 或 --file' ;;
		*:downgrade_target) printf '%s' 'Specify --version or --file with --allow-downgrade' ;;
		ru:bad_version) printf '%s' 'неверный номер версии' ;;
		zh-cn:bad_version) printf '%s' '版本号无效' ;;
		*:bad_version) printf '%s' 'Invalid version number' ;;
		ru:check_file) printf '%s' '--check несовместим с --file' ;;
		zh-cn:check_file) printf '%s' '--check 不能与 --file 同时使用' ;;
		*:check_file) printf '%s' 'Cannot combine --check with --file' ;;
		ru:invalid_file_signature) printf '%s' 'нет действительной подписи ' "$2" '.sig' ;;
		zh-cn:invalid_file_signature) printf '%s' '签名缺失或无效：' "$2" '.sig' ;;
		*:invalid_file_signature) printf '%s' 'Missing or invalid signature: ' "$2" '.sig' ;;
		ru:latest_unknown) printf '%s' 'не удалось узнать последнюю версию' ;;
		zh-cn:latest_unknown) printf '%s' '无法确定最新版本' ;;
		*:latest_unknown) printf '%s' 'Could not determine the latest version' ;;
		ru:already_installed) printf '%s' 'Уже установлена эта версия (' "$2" '). Для переустановки добавьте --force.' ;;
		zh-cn:already_installed) printf '%s' '版本 ' "$2" ' 已安装。如需重装请使用 --force。' ;;
		*:already_installed) printf '%s' 'Version ' "$2" ' is already installed. Use --force to reinstall.' ;;
		ru:release_failed) printf '%s' 'не удалось скачать и проверить релиз ' "$2" '. ' "$3" ;;
		zh-cn:release_failed) printf '%s' '无法下载并验证发行版 ' "$2" '。' "$3" ;;
		*:release_failed) printf '%s' 'Could not download and verify release ' "$2" '. ' "$3" ;;
		ru:corrupt_archive) printf '%s' 'архив повреждён' ;;
		zh-cn:corrupt_archive) printf '%s' '归档已损坏' ;;
		*:corrupt_archive) printf '%s' 'The archive is damaged' ;;
		ru:missing_theme) printf '%s' 'в архиве нет файлов темы Nightfall' ;;
		zh-cn:missing_theme) printf '%s' '归档中没有 Nightfall 主题文件' ;;
		*:missing_theme) printf '%s' 'The archive contains no Nightfall theme files' ;;
		ru:login_policy_downgrade) printf '%s' 'Архив не поддерживает политику приватности экрана входа. Для намеренного отката сначала войдите в LuCI и сохраните правило «Только локальная сеть». Если файл повреждён, сначала восстановите его из копии sysupgrade.' ;;
		zh-cn:login_policy_downgrade) printf '%s' '此软件包不支持登录前的隐私设置。如需降级，请先登录 LuCI，并将摘要规则保存为“仅限局域网”。如文件损坏，请先通过 sysupgrade 备份恢复。' ;;
		*:login_policy_downgrade) printf '%s' 'The target archive cannot enforce login privacy. To downgrade intentionally, sign in to LuCI and save the LAN-only summary policy first. If the file is damaged, restore it from a sysupgrade backup.' ;;
		ru:disable_lookup) printf '%s' 'Сначала отключите поиск имён: /usr/libexec/nightfall-relay-names-setup disable' ;;
		zh-cn:disable_lookup) printf '%s' '请先禁用名称查询：/usr/libexec/nightfall-relay-names-setup disable' ;;
		*:disable_lookup) printf '%s' 'Disable name lookup first: /usr/libexec/nightfall-relay-names-setup disable' ;;
		ru:unsafe_paths) printf '%s' 'в архиве недопустимые пути' ;;
		zh-cn:unsafe_paths) printf '%s' '归档包含不安全路径' ;;
		*:unsafe_paths) printf '%s' 'The archive contains unsafe paths' ;;
		ru:archive_types) printf '%s' 'не удалось проверить типы записей архива' ;;
		zh-cn:archive_types) printf '%s' '无法检查归档条目类型' ;;
		*:archive_types) printf '%s' 'Could not inspect archive entry types' ;;
		ru:unsafe_modes) printf '%s' 'небезопасные права каталогов в архиве, установка отменена' ;;
		zh-cn:unsafe_modes) printf '%s' '归档中的目录权限不安全，已取消安装' ;;
		*:unsafe_modes) printf '%s' 'Unsafe directory permissions in archive, installation cancelled' ;;
		ru:unsafe_entries) printf '%s' 'в архиве обнаружены недопустимые ссылки или специальные файлы' ;;
		zh-cn:unsafe_entries) printf '%s' '归档包含不支持的链接或特殊文件' ;;
		*:unsafe_entries) printf '%s' 'The archive contains unsupported links or special files' ;;
		ru:packaged) printf '%s' 'Пакет ' "$2" ' установлен пакетным менеджером, TAR-обновление отклонено. Обновляйте пересборкой прошивки или смените способ установки: docs/PACKAGED-INSTALLS.md' ;;
		zh-cn:packaged) printf '%s' '软件包 ' "$2" ' 由包管理器管理，已拒绝 TAR 更新。请重新构建固件或更换安装方式，参见 docs/PACKAGED-INSTALLS.zh-CN.md' ;;
		*:packaged) printf '%s' 'Package ' "$2" ' is managed by the package manager. TAR update refused. Rebuild the firmware or switch installation methods. See docs/PACKAGED-INSTALLS.en.md' ;;
		ru:write_state) printf '%s' 'не удалось записать состояние ' "$2" ;;
		zh-cn:write_state) printf '%s' '无法保存状态 ' "$2" ;;
		*:write_state) printf '%s' 'Could not save state ' "$2" ;;
		ru:save_file) printf '%s' 'не удалось сохранить ' "$2" ;;
		zh-cn:save_file) printf '%s' '无法保存 ' "$2" ;;
		*:save_file) printf '%s' 'Could not save ' "$2" ;;
		ru:copy_apk_db) printf '%s' 'не удалось подготовить копию базы APK' ;;
		zh-cn:copy_apk_db) printf '%s' '无法准备 APK 数据库副本' ;;
		*:copy_apk_db) printf '%s' 'Could not prepare a copy of the APK database' ;;
		ru:copy_arch) printf '%s' 'не удалось скопировать список архитектур /etc/apk/arch' ;;
		zh-cn:copy_arch) printf '%s' '无法从 /etc/apk/arch 复制架构列表' ;;
		*:copy_arch) printf '%s' 'Could not copy the architecture list from /etc/apk/arch' ;;
		ru:unsupported_db) printf '%s' 'неподдерживаемая база APK' ;;
		zh-cn:unsupported_db) printf '%s' '不支持的 APK 数据库' ;;
		*:unsupported_db) printf '%s' 'Unsupported APK database' ;;
		ru:rehearse_remove) printf '%s' 'не удалось проверить удаление APK без сети' ;;
		zh-cn:rehearse_remove) printf '%s' 'APK 离线删除预演失败' ;;
		*:rehearse_remove) printf '%s' 'Offline APK removal rehearsal failed' ;;
		ru:read_db) printf '%s' 'ошибка чтения базы APK' ;;
		zh-cn:read_db) printf '%s' '无法读取 APK 数据库' ;;
		*:read_db) printf '%s' 'Could not read the APK database' ;;
		ru:still_installed) printf '%s' 'APK останется установленным: ' "$2" ;;
		zh-cn:still_installed) printf '%s' 'APK 仍将保持安装：' "$2" ;;
		*:still_installed) printf '%s' 'APK would remain installed: ' "$2" ;;
		ru:remove_dependency) printf '%s' 'миграция удалила бы зависимость ' "$2" '. Закрепите её в apk world' ;;
		zh-cn:remove_dependency) printf '%s' '迁移将移除依赖 ' "$2" '。请先在 apk world 中固定它' ;;
		*:remove_dependency) printf '%s' 'Migration would remove dependency ' "$2" '. Pin it in apk world first' ;;
		ru:no_apks) printf '%s' 'не найдены установленные APK Nightfall' ;;
		zh-cn:no_apks) printf '%s' '未找到已安装的 Nightfall APK' ;;
		*:no_apks) printf '%s' 'No installed Nightfall APKs found' ;;
		ru:apk_only) printf '%s' 'миграция поддерживает только APK: ' "$2" ;;
		zh-cn:apk_only) printf '%s' '迁移仅支持 APK 软件包：' "$2" ;;
		*:apk_only) printf '%s' 'Migration supports APK packages only: ' "$2" ;;
		ru:changed_apks) printf '%s' 'состав APK изменился: ' "$2" ;;
		zh-cn:changed_apks) printf '%s' 'APK 集合已变化：' "$2" ;;
		*:changed_apks) printf '%s' 'The set of APKs has changed: ' "$2" ;;
		ru:kit_permissions) printf '%s' 'не удалось защитить ' "$2" ;;
		zh-cn:kit_permissions) printf '%s' '无法保护 ' "$2" ;;
		*:kit_permissions) printf '%s' 'Could not secure ' "$2" ;;
		ru:journal_start) printf '%s' 'начало миграции: пакеты' "$2" ', версия ' "$3" ' -> ' "$4" ;;
		zh-cn:journal_start) printf '%s' '开始迁移：软件包' "$2" '，版本 ' "$3" ' -> ' "$4" ;;
		*:journal_start) printf '%s' 'Starting migration: packages' "$2" ', version ' "$3" ' -> ' "$4" ;;
		ru:kit_space) printf '%s' 'недостаточно места в ' "$2" ;;
		zh-cn:kit_space) printf '%s' "$2" ' 中空间不足' ;;
		*:kit_space) printf '%s' 'Not enough space in ' "$2" ;;
		ru:refresh_snapshots) printf '%s' 'не удалось обновить снимки' ;;
		zh-cn:refresh_snapshots) printf '%s' '无法刷新快照' ;;
		*:refresh_snapshots) printf '%s' 'Could not refresh snapshots' ;;
		ru:save_packages) printf '%s' 'не удалось сохранить список APK' ;;
		zh-cn:save_packages) printf '%s' '无法保存 APK 列表' ;;
		*:save_packages) printf '%s' 'Could not save the APK list' ;;
		ru:save_target) printf '%s' 'не удалось сохранить версию TAR' ;;
		zh-cn:save_target) printf '%s' '无法保存 TAR 版本' ;;
		*:save_target) printf '%s' 'Could not save the TAR version' ;;
		ru:save_pairing) printf '%s' 'не удалось сохранить пару Relay (rpcd)' ;;
		zh-cn:save_pairing) printf '%s' '无法保存 Relay 配对（rpcd）' ;;
		*:save_pairing) printf '%s' 'Could not save Relay pairing (rpcd)' ;;
		ru:write_mode) printf '%s' 'ошибка записи режима' ;;
		zh-cn:write_mode) printf '%s' '无法保存迁移模式' ;;
		*:write_mode) printf '%s' 'Could not save migration mode' ;;
		ru:save_checksums) printf '%s' 'не удалось сохранить контрольные суммы' ;;
		zh-cn:save_checksums) printf '%s' '无法保存校验和' ;;
		*:save_checksums) printf '%s' 'Could not save checksums' ;;
		ru:apk_dir) printf '%s' 'не удалось подготовить каталог APK' ;;
		zh-cn:apk_dir) printf '%s' '无法准备 APK 目录' ;;
		*:apk_dir) printf '%s' 'Could not prepare the APK directory' ;;
		ru:corrupt_apks) printf '%s' 'повреждён комплект APK' ;;
		zh-cn:corrupt_apks) printf '%s' 'APK 恢复套件已损坏' ;;
		*:corrupt_apks) printf '%s' 'The APK recovery kit is damaged' ;;
		ru:read_apks) printf '%s' 'не удалось прочитать комплект APK' ;;
		zh-cn:read_apks) printf '%s' '无法读取 APK 恢复套件' ;;
		*:read_apks) printf '%s' 'Could not read the APK recovery kit' ;;
		ru:journal_reuse) printf '%s' 'оригиналы используются повторно после сверки' ;;
		zh-cn:journal_reuse) printf '%s' '复用已验证的原始 APK' ;;
		*:journal_reuse) printf '%s' 'Reusing verified original APKs' ;;
		ru:refresh_apks) printf '%s' 'не удалось обновить комплект APK' ;;
		zh-cn:refresh_apks) printf '%s' '无法刷新 APK 恢复套件' ;;
		*:refresh_apks) printf '%s' 'Could not refresh the APK recovery kit' ;;
		ru:manifest_init) printf '%s' 'не удалось подготовить манифест' ;;
		zh-cn:manifest_init) printf '%s' '无法准备清单' ;;
		*:manifest_init) printf '%s' 'Could not prepare the manifest' ;;
		ru:pkg_version) printf '%s' 'неизвестная версия ' "$2" ;;
		zh-cn:pkg_version) printf '%s' "$2" ' 的版本未知' ;;
		*:pkg_version) printf '%s' 'Unknown version for ' "$2" ;;
		ru:pkg_arch) printf '%s' 'неизвестная архитектура ' "$2" ;;
		zh-cn:pkg_arch) printf '%s' "$2" ' 的架构未知' ;;
		*:pkg_arch) printf '%s' 'Unknown architecture for ' "$2" ;;
		ru:pkg_id) printf '%s' 'неизвестный идентификатор ' "$2" ;;
		zh-cn:pkg_id) printf '%s' "$2" ' 的标识未知' ;;
		*:pkg_id) printf '%s' 'Unknown identifier for ' "$2" ;;
		ru:journal_cached) printf '%s' "$2" ': оригинал уже в проверенном recovery kit' ;;
		zh-cn:journal_cached) printf '%s' "$2" '：原始 APK 已在验证过的恢复套件中' ;;
		*:journal_cached) printf '%s' "$2" ': original APK already in the verified recovery kit' ;;
		ru:apk_temp) printf '%s' 'ошибка каталога APK' ;;
		zh-cn:apk_temp) printf '%s' '无法创建临时 APK 目录' ;;
		*:apk_temp) printf '%s' 'Could not create a temporary APK directory' ;;
		ru:journal_mismatch) printf '%s' 'ОШИБКА: кандидат ' "$2" ' не совпал с оригиналом (' "$3" '/' "$4" '/' "$5" ' против ' "$6" '/' "$7" '/' "$8" ')' ;;
		zh-cn:journal_mismatch) printf '%s' '错误：候选包 ' "$2" ' 与原件不匹配（' "$3" '/' "$4" '/' "$5" ' 对比 ' "$6" '/' "$7" '/' "$8" '）' ;;
		*:journal_mismatch) printf '%s' 'ERROR: candidate ' "$2" ' does not match the original (' "$3" '/' "$4" '/' "$5" ' vs ' "$6" '/' "$7" '/' "$8" ')' ;;
		ru:pkg_signature) printf '%s' 'не подтверждена подпись ' "$2" ;;
		zh-cn:pkg_signature) printf '%s' '无法验证 ' "$2" ' 的签名' ;;
		*:pkg_signature) printf '%s' 'Could not verify the signature of ' "$2" ;;
		ru:write_manifest) printf '%s' 'ошибка записи манифеста' ;;
		zh-cn:write_manifest) printf '%s' '无法写入清单' ;;
		*:write_manifest) printf '%s' 'Could not write the manifest' ;;
		ru:journal_missing) printf '%s' 'ОТКАЗ: нет верифицированных оригиналов:' "$2" ;;
		zh-cn:journal_missing) printf '%s' '已拒绝：缺少验证过的原件：' "$2" ;;
		*:journal_missing) printf '%s' 'REFUSED: verified originals missing:' "$2" ;;
		ru:missing_originals) printf '%s' 'миграция отклонена: нет верифицированных исходных пакетов для отката:' "$2" '. Положите оригинальные .apk в каталог и повторите с --apk-dir, либо настройте фид с ними.' ;;
		zh-cn:missing_originals) printf '%s' '迁移已拒绝。缺少用于回滚的验证过的原始软件包：' "$2" '。请将原始 .apk 文件放入目录并用 --apk-dir 重试，或配置提供这些文件的软件源。' ;;
		*:missing_originals) printf '%s' 'Migration refused. Verified original packages are missing for rollback:' "$2" '. Put the original .apk files in a directory and retry with --apk-dir, or configure a feed that provides them.' ;;
		ru:rollback_impossible) printf '%s' 'миграция отклонена: офлайн-откат невозможен' ;;
		zh-cn:rollback_impossible) printf '%s' '迁移已拒绝。无法离线回滚' ;;
		*:rollback_impossible) printf '%s' 'Migration refused. Offline rollback is not possible' ;;
		ru:identity_mismatch) printf '%s' 'оригинал ' "$2" ' не совпадает с установленным APK' ;;
		zh-cn:identity_mismatch) printf '%s' '原件 ' "$2" ' 与已安装的 APK 不匹配' ;;
		*:identity_mismatch) printf '%s' 'Original ' "$2" ' does not match the installed APK' ;;
		ru:save_lock) printf '%s' 'не удалось сохранить блокировку для отката' ;;
		zh-cn:save_lock) printf '%s' '无法保存回滚锁辅助文件' ;;
		*:save_lock) printf '%s' 'Could not save the rollback lock helper' ;;
		ru:rollback_script) printf '%s' 'не удалось создать rollback.sh' ;;
		zh-cn:rollback_script) printf '%s' '无法创建 rollback.sh' ;;
		*:rollback_script) printf '%s' 'Could not create rollback.sh' ;;
		ru:stop_collector) printf '%s' 'не удалось остановить Collector' ;;
		zh-cn:stop_collector) printf '%s' '无法停止 Collector' ;;
		*:stop_collector) printf '%s' 'Could not stop Collector' ;;
		ru:services_busy) printf '%s' 'Службы Nightfall ещё работают. Установка прервана до замены файлов.' ;;
		zh-cn:services_busy) printf '%s' 'Nightfall 服务仍在运行。已在替换任何文件之前停止安装。' ;;
		*:services_busy) printf '%s' 'Nightfall services are still running. Installation stopped before replacing any files.' ;;
		ru:tar_list) printf '%s' 'ошибка списка TAR' ;;
		zh-cn:tar_list) printf '%s' '无法列出 TAR 文件' ;;
		*:tar_list) printf '%s' 'Could not list TAR files' ;;
		ru:backup_list) printf '%s' 'не удалось записать список резервной копии' ;;
		zh-cn:backup_list) printf '%s' '无法写入备份文件列表' ;;
		*:backup_list) printf '%s' 'Could not write the backup file list' ;;
		ru:new_list) printf '%s' 'не удалось записать список новых файлов' ;;
		zh-cn:new_list) printf '%s' '无法写入新文件列表' ;;
		*:new_list) printf '%s' 'Could not write the new file list' ;;
		ru:backup_failed) printf '%s' 'не удалось сохранить прежние файлы; обновление отменено, установленная версия не изменена' ;;
		zh-cn:backup_failed) printf '%s' '无法备份现有文件。更新已取消，已安装版本未变化' ;;
		*:backup_failed) printf '%s' 'Could not back up existing files. Update cancelled. The installed version is unchanged' ;;
		ru:space_after_backup) printf '%s' 'после резервирования недостаточно места для TAR' ;;
		zh-cn:space_after_backup) printf '%s' '创建备份后空间不足，无法容纳 TAR' ;;
		*:space_after_backup) printf '%s' 'Not enough space for the TAR after creating the backup' ;;
		ru:manifest_failed) printf '%s' 'ошибка манифеста' ;;
		zh-cn:manifest_failed) printf '%s' '无法创建备份清单' ;;
		*:manifest_failed) printf '%s' 'Could not create the backup manifest' ;;
		ru:persist_kit) printf '%s' 'не удалось сохранить комплект восстановления' ;;
		zh-cn:persist_kit) printf '%s' '无法将恢复套件保存到持久存储' ;;
		*:persist_kit) printf '%s' 'Could not save the recovery kit to persistent storage' ;;
		ru:persist_state) printf '%s' 'не удалось сохранить состояние миграции' ;;
		zh-cn:persist_state) printf '%s' '无法将迁移状态保存到持久存储' ;;
		*:persist_state) printf '%s' 'Could not save the migration state to persistent storage' ;;
		ru:journal_mutating) printf '%s' 'MUTATING: удаление APK' "$2" ;;
		zh-cn:journal_mutating) printf '%s' 'MUTATING：正在移除 APK' "$2" ;;
		*:journal_mutating) printf '%s' 'MUTATING: removing APKs' "$2" ;;
		ru:journal_removed) printf '%s' 'сняты' "$2" ', зарегистрированы' "$3" ;;
		zh-cn:journal_removed) printf '%s' '已移除' "$2" '，仍注册' "$3" ;;
		*:journal_removed) printf '%s' 'Removed' "$2" ', still registered' "$3" ;;
		ru:remove_failed) printf '%s' 'не удалось удалить пакеты. Снятые пакеты:' "$2" ', ещё зарегистрированные:' "$3" ;;
		zh-cn:remove_failed) printf '%s' '无法移除软件包。已移除：' "$2" '，仍注册：' "$3" ;;
		*:remove_failed) printf '%s' 'Could not remove packages. Removed:' "$2" ', still registered:' "$3" ;;
		ru:write_tar_stage) printf '%s' 'ошибка записи этапа TAR' ;;
		zh-cn:write_tar_stage) printf '%s' '无法记录 TAR 解压阶段' ;;
		*:write_tar_stage) printf '%s' 'Could not record the TAR extraction stage' ;;
		ru:persist_stage) printf '%s' 'не удалось сохранить этап установки' ;;
		zh-cn:persist_stage) printf '%s' '无法将安装阶段保存到持久存储' ;;
		*:persist_stage) printf '%s' 'Could not save the installation stage to persistent storage' ;;
		ru:extract_failed) printf '%s' 'распаковка TAR прервана, требуется восстановление' ;;
		zh-cn:extract_failed) printf '%s' 'TAR 解压中断，需要恢复' ;;
		*:extract_failed) printf '%s' 'TAR extraction interrupted. Recovery required' ;;
		ru:restored) printf '%s' 'Ошибка установки, прежняя версия восстановлена.' ;;
		zh-cn:restored) printf '%s' '安装失败，已恢复之前的版本。' ;;
		*:restored) printf '%s' 'Installation failed. The previous version was restored.' ;;
		ru:rollback_failed) printf '%s' 'КРИТИЧЕСКАЯ ОШИБКА: откат не выполнен полностью. Требуется ручное восстановление.' ;;
		zh-cn:rollback_failed) printf '%s' '严重错误：回滚不完整，需要手动恢复。' ;;
		*:rollback_failed) printf '%s' 'CRITICAL ERROR: rollback incomplete. Manual recovery required.' ;;
		ru:restore_observer) printf '%s' 'не удалось вернуть DNS Observer' ;;
		zh-cn:restore_observer) printf '%s' '无法恢复 DNS Observer' ;;
		*:restore_observer) printf '%s' 'Could not restore DNS Observer' ;;
		ru:telegram_setup) printf '%s' 'Предупреждение: не удалось автоматически подготовить системные компоненты Telegram. Сборка Nightfall установлена; бот не будет запущен до исправления причины (см. logread).' ;;
		zh-cn:telegram_setup) printf '%s' '警告：Telegram 系统组件无法自动配置。Nightfall 已安装，但在你解决问题（参见 logread）之前 bot 将保持停止。' ;;
		*:telegram_setup) printf '%s' 'Warning: Telegram system components could not be configured automatically. Nightfall is installed. The bot will stay stopped until you resolve the issue (see logread).' ;;
		ru:defaults_failed) printf '%s' 'Предупреждение: не выполнен сценарий начальной настройки ' "$2" '; файл оставлен для повторной попытки.' ;;
		zh-cn:defaults_failed) printf '%s' '警告：初始化脚本 ' "$2" ' 失败。该文件已保留以便重试。' ;;
		*:defaults_failed) printf '%s' 'Warning: initial setup script ' "$2" ' failed. The file was kept for another attempt.' ;;
		ru:start_collector) printf '%s' 'Не удалось запустить Collector' ;;
		zh-cn:start_collector) printf '%s' '无法启动 Collector' ;;
		*:start_collector) printf '%s' 'Could not start Collector' ;;
		ru:setup_collector) printf '%s' 'Не удалось настроить Collector: исправьте причину ошибки и выполните sh /etc/uci-defaults/40_nightfall-collector. После успешной настройки служба запустится.' ;;
		zh-cn:setup_collector) printf '%s' '无法配置 Collector。请修复问题后运行 sh /etc/uci-defaults/40_nightfall-collector，服务将在配置成功后启动。' ;;
		*:setup_collector) printf '%s' 'Could not configure Collector. Fix the issue and run sh /etc/uci-defaults/40_nightfall-collector. The service will start after successful setup.' ;;
		ru:journal_pairing) printf '%s' 'пара Relay восстановлена и проверена' ;;
		zh-cn:journal_pairing) printf '%s' 'Relay 配对已恢复并验证' ;;
		*:journal_pairing) printf '%s' 'Relay pairing restored and verified' ;;
		ru:journal_pairing_failed) printf '%s' 'ОШИБКА восстановления пары: ' "$2" ;;
		zh-cn:journal_pairing_failed) printf '%s' '恢复 Relay 配对出错：' "$2" ;;
		*:journal_pairing_failed) printf '%s' 'ERROR restoring Relay pairing: ' "$2" ;;
		ru:pairing_failed) printf '%s' 'установка выполнена, но восстановление пары Relay не удалось: ' "$2" ;;
		zh-cn:pairing_failed) printf '%s' '安装已完成，但无法恢复 Relay 配对：' "$2" ;;
		*:pairing_failed) printf '%s' 'Installation completed but Relay pairing could not be restored: ' "$2" ;;
		ru:journal_services) printf '%s' 'ОШИБКА: службы не запущены после миграции:' "$2" ;;
		zh-cn:journal_services) printf '%s' '错误：迁移后服务未启动：' "$2" ;;
		*:journal_services) printf '%s' 'ERROR: services did not start after migration:' "$2" ;;
		ru:services_failed) printf '%s' 'установка выполнена, но службы не запущены:' "$2" '. Проверьте logread и перезапустите вручную.' ;;
		zh-cn:services_failed) printf '%s' '安装已完成，但以下服务未启动：' "$2" '。请检查 logread 并手动启动。' ;;
		*:services_failed) printf '%s' 'Installation completed but these services did not start:' "$2" '. Check logread and start them manually.' ;;
		ru:start_rpcd) printf '%s' 'не удалось запустить rpcd' ;;
		zh-cn:start_rpcd) printf '%s' '无法启动 rpcd' ;;
		*:start_rpcd) printf '%s' 'Could not start rpcd' ;;
		ru:journal_done) printf '%s' 'миграция завершена успешно: версия ' "$2" ;;
		zh-cn:journal_done) printf '%s' '迁移成功完成：版本 ' "$2" ;;
		*:journal_done) printf '%s' 'Migration completed successfully: version ' "$2" ;;
		ru:choose_theme) printf '%s' 'Тема выбирается в «Система → Система → Язык и стиль» (или запустите с --activate).' ;;
		zh-cn:choose_theme) printf '%s' '请在 系统 → 系统 → 语言和界面 中选择主题（或使用 --activate 运行）。' ;;
		*:choose_theme) printf '%s' 'Select the theme under System → System → Language and Style (or run with --activate).' ;;
		ru:file_required) printf '%s' 'Укажите путь после --file' ;;
		zh-cn:file_required) printf '%s' '请在 --file 后指定路径' ;;
		*:file_required) printf '%s' 'Specify a path after --file' ;;
		ru:dir_required) printf '%s' 'Укажите каталог после --apk-dir' ;;
		zh-cn:dir_required) printf '%s' '请在 --apk-dir 后指定目录' ;;
		*:dir_required) printf '%s' 'Specify a directory after --apk-dir' ;;
		ru:confirm_title) printf '%s' 'ВНИМАНИЕ • Переход на TAR без отката к APK' ;;
		zh-cn:confirm_title) printf '%s' '警告 • 迁移到 TAR 后无法回滚到 APK' ;;
		*:confirm_title) printf '%s' 'WARNING • TAR migration without APK rollback' ;;
		ru:confirm_warning) printf '%s' 'Эти пакеты будут удалены. При сбое может потребоваться ручное восстановление или перепрошивка.' ;;
		zh-cn:confirm_warning) printf '%s' '这些软件包将被删除。出现故障时可能需要手动修复或重新刷机。' ;;
		*:confirm_warning) printf '%s' 'These packages will be removed. Recovery may require manual repair or reflashing.' ;;
		ru:confirm_prompt) printf '%s' 'Введите MIGRATE для продолжения: ' ;;
		zh-cn:confirm_prompt) printf '%s' '输入 MIGRATE 继续： ' ;;
		*:confirm_prompt) printf '%s' 'Type MIGRATE to continue: ' ;;
		ru:step_archive) printf '%s' 'Архив и цифровая подпись' ;;
		zh-cn:step_archive) printf '%s' '归档与数字签名' ;;
		*:step_archive) printf '%s' 'Archive and signature' ;;
		ru:step_version) printf '%s' 'Версия и совместимость' ;;
		zh-cn:step_version) printf '%s' '版本与兼容性' ;;
		*:step_version) printf '%s' 'Version and compatibility' ;;
		ru:step_resume) printf '%s' 'Проверка комплекта продолжения' ;;
		zh-cn:step_resume) printf '%s' '恢复文件已验证' ;;
		*:step_resume) printf '%s' 'Resume files verified' ;;
		ru:step_saved) printf '%s' 'Подписанный TAR сохранён • без отката' ;;
		zh-cn:step_saved) printf '%s' '已保存签名 TAR • 无 APK 回滚' ;;
		*:step_saved) printf '%s' 'Signed TAR saved • no APK rollback' ;;
		ru:step_originals) printf '%s' 'Оригиналы и офлайн-откат' ;;
		zh-cn:step_originals) printf '%s' '原始 APK 与离线回滚' ;;
		*:step_originals) printf '%s' 'Original APKs and offline rollback' ;;
		ru:step_ready) printf '%s' 'Комплект восстановления' ;;
		zh-cn:step_ready) printf '%s' '恢复文件就绪' ;;
		*:step_ready) printf '%s' 'Recovery files ready' ;;
		ru:step_removed) printf '%s' 'Снятие APK' ;;
		zh-cn:step_removed) printf '%s' 'APK 所有权已移除' ;;
		*:step_removed) printf '%s' 'APK ownership removed' ;;
		ru:step_backup) printf '%s' 'Резервная копия' ;;
		zh-cn:step_backup) printf '%s' '文件备份' ;;
		*:step_backup) printf '%s' 'File backup' ;;
		ru:step_tar) printf '%s' 'Установка TAR' ;;
		zh-cn:step_tar) printf '%s' 'TAR 已安装' ;;
		*:step_tar) printf '%s' 'TAR installed' ;;
		ru:step_services) printf '%s' 'Запуск служб' ;;
		zh-cn:step_services) printf '%s' '服务配置' ;;
		*:step_services) printf '%s' 'Service setup' ;;
		ru:step_final) printf '%s' 'Итоговая проверка' ;;
		zh-cn:step_final) printf '%s' '最终验证' ;;
		*:step_final) printf '%s' 'Final verification' ;;
		ru:installed_version) printf '%s' 'Установленная версия' ;;
		zh-cn:installed_version) printf '%s' '已安装版本' ;;
		*:installed_version) printf '%s' 'Installed version' ;;
		ru:download) printf '%s' 'Загрузка' ;;
		zh-cn:download) printf '%s' '正在下载' ;;
		*:download) printf '%s' 'Downloading' ;;
		ru:free) printf '%s' 'Свободно' ;;
		zh-cn:free) printf '%s' '可用空间' ;;
		*:free) printf '%s' 'Free' ;;
		ru:minimum) printf '%s' 'Минимум' ;;
		zh-cn:minimum) printf '%s' '最低需求' ;;
		*:minimum) printf '%s' 'Minimum' ;;
		ru:installing) printf '%s' 'Устанавливаю версию' ;;
		zh-cn:installing) printf '%s' '正在安装' ;;
		*:installing) printf '%s' 'Installing' ;;
		ru:journal) printf '%s' 'Журнал' ;;
		zh-cn:journal) printf '%s' '日志' ;;
		*:journal) printf '%s' 'Log' ;;
		ru:installed) printf '%s' 'Готово. Установлена версия' ;;
		zh-cn:installed) printf '%s' '已安装' ;;
		*:installed) printf '%s' 'Installed' ;;
		ru:previously) printf '%s' 'была' ;;
		zh-cn:previously) printf '%s' '之前' ;;
		*:previously) printf '%s' 'previously' ;;
		ru:desktop) printf '%s' 'ПК • Войдите в LuCI заново, затем нажмите Ctrl+F5.' ;;
		zh-cn:desktop) printf '%s' '电脑 • 重新登录 LuCI，然后按 Ctrl+F5。' ;;
		*:desktop) printf '%s' 'Desktop • Sign in to LuCI again, then press Ctrl+F5.' ;;
		ru:mobile) printf '%s' 'Телефон • Закройте и заново откройте страницу или веб-приложение.' ;;
		zh-cn:mobile) printf '%s' '手机 • 关闭并重新打开页面或网页应用。' ;;
		*:mobile) printf '%s' 'Mobile • Reopen the page or web app.' ;;
		ru:available) printf '%s' 'Доступно обновление: ' "$2" ' -> ' "$3" ;;
		zh-cn:available) printf '%s' '有可用更新：' "$2" ' -> ' "$3" ;;
		*:available) printf '%s' 'Update available: ' "$2" ' -> ' "$3" ;;
		ru:up_to_date) printf '%s' 'Обновление не требуется.' ;;
		zh-cn:up_to_date) printf '%s' '无需更新。' ;;
		*:up_to_date) printf '%s' 'No update required.' ;;
		ru:original_missing) printf '%s' 'нет-оригинала-' "$2" ;;
		zh-cn:original_missing) printf '%s' '缺少原件-' "$2" ;;
		*:original_missing) printf '%s' 'missing-original-' "$2" ;;
		ru:version_mismatch) printf '%s' 'версия-не-совпала' ;;
		zh-cn:version_mismatch) printf '%s' '版本不匹配' ;;
		*:version_mismatch) printf '%s' 'version-mismatch' ;;
		ru:unknown) printf '%s' 'не определена' ;;
		zh-cn:unknown) printf '%s' '未知' ;;
		*:unknown) printf '%s' 'unknown' ;;
		ru:verify_version) printf '%s' 'после установки версия ' "$2" ', ожидалась ' "$3" '. Что-то пошло не так: проверьте свободное место (df -h) и повторите с --force.' ;;
		zh-cn:verify_version) printf '%s' '已安装版本为 ' "$2" '，预期为 ' "$3" '。请检查可用空间（df -h）并用 --force 重试。' ;;
		*:verify_version) printf '%s' 'Installed version is ' "$2" ', expected ' "$3" '. Check free space (df -h) and retry with --force.' ;;
		ru:banner_migration) printf '%s' 'NIGHTFALL / MIGRATION' ;;
		zh-cn:banner_migration) printf '%s' 'NIGHTFALL / 迁移' ;;
		*:banner_migration) printf '%s' 'NIGHTFALL / MIGRATION' ;;
		ru:banner_install) printf '%s' 'NIGHTFALL / INSTALLER' ;;
		zh-cn:banner_install) printf '%s' 'NIGHTFALL / 安装器' ;;
		*:banner_install) printf '%s' 'NIGHTFALL / INSTALLER' ;;
		ru:help_intro) printf '%s' 'Установка и обновление Nightfall: wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh' ;;
		zh-cn:help_intro) printf '%s' '安装或更新 Nightfall：wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh' ;;
		*:help_intro) printf '%s' 'Install or update Nightfall: wget -qO- https://raw.githubusercontent.com/Nikolai752/nightfall-openwrt/main/install-update.sh | sh' ;;
		ru:help_options) printf '%s' 'Параметры (после «| sh -s --»):' ;;
		zh-cn:help_options) printf '%s' '选项（在 | sh -s -- 之后）：' ;;
		*:help_options) printf '%s' 'Options (after | sh -s --):' ;;
		ru:help_check) printf '%s' 'показать установленную и последнюю версию' ;;
		zh-cn:help_check) printf '%s' '显示已安装版本与最新版本' ;;
		*:help_check) printf '%s' 'Show the installed and latest versions' ;;
		ru:help_force) printf '%s' 'переустановить, даже если версия уже последняя' ;;
		zh-cn:help_force) printf '%s' '即使已安装相同版本也重新安装' ;;
		*:help_force) printf '%s' 'Reinstall even if the same version is installed' ;;
		ru:help_list) printf '%s' 'показать последние версии (потом: --version vX.Y.Z)' ;;
		zh-cn:help_list) printf '%s' '列出最近的发行版（然后使用 --version vX.Y.Z）' ;;
		*:help_list) printf '%s' 'List recent releases (then use --version vX.Y.Z)' ;;
		ru:help_version) printf '%s' 'поставить конкретную версию' ;;
		zh-cn:help_version) printf '%s' '安装指定发行版' ;;
		*:help_version) printf '%s' 'Install a specific release' ;;
		ru:help_activate) printf '%s' 'сразу выбрать Nightfall темой по умолчанию' ;;
		zh-cn:help_activate) printf '%s' '将 Nightfall 设为默认主题' ;;
		*:help_activate) printf '%s' 'Set Nightfall as the default theme' ;;
		ru:help_downgrade) printf '%s' 'разрешить понижение с --version или --file' ;;
		zh-cn:help_downgrade) printf '%s' '配合 --version 或 --file 允许降级' ;;
		*:help_downgrade) printf '%s' 'Allow a downgrade with --version or --file' ;;
		ru:help_file) printf '%s' 'установить локальный архив с соседней подписью .sig' ;;
		zh-cn:help_file) printf '%s' '安装本地归档及其旁边的 .sig 签名文件' ;;
		*:help_file) printf '%s' 'Install a local archive with its adjacent .sig file' ;;
		ru:help_migrate) printf '%s' 'односторонний переход с пакетной установки на подписанный TAR' ;;
		zh-cn:help_migrate) printf '%s' '从 APK 软件包切换到签名 TAR' ;;
		*:help_migrate) printf '%s' 'Switch from APK packages to a signed TAR' ;;
		ru:help_apk_dir) printf '%s' 'каталог с исходными .apk для отката (с --migrate)' ;;
		zh-cn:help_apk_dir) printf '%s' '存放用于回滚的原始 .apk 文件的目录（配合 --migrate）' ;;
		*:help_apk_dir) printf '%s' 'Directory with original .apk files for rollback (with --migrate)' ;;
		ru:help_no_rollback) printf '%s' 'с --migrate, без исходных APK, подтверждение в терминале' ;;
		zh-cn:help_no_rollback) printf '%s' '配合 --migrate，在终端确认后不提供原始 APK 直接迁移' ;;
		*:help_no_rollback) printf '%s' 'With --migrate, proceed without original APKs after terminal confirmation' ;;
		ru:help_resume) printf '%s' 'продолжить прерванный переход без отката из локальной копии' ;;
		zh-cn:help_resume) printf '%s' '从本地副本继续被中断的无回滚迁移' ;;
		*:help_resume) printf '%s' 'Resume an interrupted no-rollback migration from the local copy' ;;
		ru:help_lang) printf '%s' 'язык SSH (по умолчанию из LuCI, затем окружения, иначе русский)' ;;
		zh-cn:help_lang) printf '%s' 'SSH 语言（默认：先 LuCI，再环境变量，最后俄语）' ;;
		*:help_lang) printf '%s' 'SSH language (default: LuCI, then environment, then Russian)' ;;
		ru:help_help) printf '%s' 'эта справка' ;;
		zh-cn:help_help) printf '%s' '显示此帮助' ;;
		*:help_help) printf '%s' 'Show this help' ;;
		*) printf '%s' "$1" ;;
	esac
}
# END GENERATED msg

# LuCI translates the original Russian rpcd status strings on the client.
LANGUAGE_UI=ru
locale_id() {
	case "$(printf '%s' "$1" | tr 'A-Z_' 'a-z-')" in
		ru|ru-*|ru.*) LANGUAGE_UI=ru ;;
		en|en-*|en.*) LANGUAGE_UI=en ;;
		zh|zh-cn|zh-cn.*|zh-hans|zh-hans-*|zh-hans.*) LANGUAGE_UI=zh-cn ;;
		*) return 1 ;;
	esac
}
select_language() {
	# Resolve even a trailing --lang before showing help or reporting option errors.
	requested=auto
	while [ "$#" -gt 0 ]; do
		case "$1" in
			--lang)
				case "${2:-}" in
					""|-*) requested=auto ;;
					*) shift; requested=$1 ;;
				esac ;;
			--version|--file|--apk-dir) [ "$#" -le 1 ] || shift ;;
		esac
		shift
	done
	case "$requested" in
		ru|en|zh-cn|zh_cn|zh_Hans|zh-CN) locale_id "$requested"; return ;;
	esac
	if ! command -v uci >/dev/null 2>&1 || ! locale_id "$(uci -q get luci.main.lang 2>/dev/null)"; then
		locale_id "${LC_ALL:-${LC_MESSAGES:-${LANG:-}}}" || LANGUAGE_UI=ru
	fi
	[ "$requested" = auto ] || die "$(msg bad_lang)"
}
say() { [ "$UI" = 1 ] || printf '%s\n' "$*"; }
die() { state "${2:-error}" 100 "$1"; printf '%s\n' "$(msg error "$1")" >&2; exit 1; }

# Use the same lock in this standalone installer and in generated rollback.sh.
# Never unlink the inode used by flock. The symlink keeps older mkdir-based
# updaters out, but is not evidence that a writer is still running.
write_lock_helper() {
	cat <<'LOCK_HELPER'
# BEGIN GENERATED recovery_msg
recovery_msg() {
	case "$LANGUAGE_UI:$1" in
		ru:recovery_flock) printf '%s' 'Для миграции требуется flock' ;;
		zh-cn:recovery_flock) printf '%s' '迁移需要 flock' ;;
		*:recovery_flock) printf '%s' 'Migration requires flock' ;;
		ru:recovery_busy) printf '%s' 'Установка уже выполняется или блокировка недоступна' ;;
		zh-cn:recovery_busy) printf '%s' '另一个安装正在进行或锁不可用' ;;
		*:recovery_busy) printf '%s' 'Another installation is running or the lock is unavailable' ;;
		ru:recovery_stale) printf '%s' 'Версия TAR изменилась. Откат отменён.' ;;
		zh-cn:recovery_stale) printf '%s' 'TAR 版本已变化，回滚已取消。' ;;
		*:recovery_stale) printf '%s' 'TAR version has changed. Rollback cancelled.' ;;
		ru:recovery_check) printf '%s' '1/5  Проверка комплекта' ;;
		zh-cn:recovery_check) printf '%s' '1/5  检查恢复文件' ;;
		*:recovery_check) printf '%s' '1/5  Checking recovery files' ;;
		ru:recovery_remove) printf '%s' '2/5  Снятие файлов TAR' ;;
		zh-cn:recovery_remove) printf '%s' '2/5  删除 TAR 文件' ;;
		*:recovery_remove) printf '%s' '2/5  Removing TAR files' ;;
		ru:recovery_apks) printf '%s' '3/5  Восстановление APK без сети' ;;
		zh-cn:recovery_apks) printf '%s' '3/5  离线恢复 APK' ;;
		*:recovery_apks) printf '%s' '3/5  Restoring APKs offline' ;;
		ru:recovery_services) printf '%s' '4/5  Восстановление world, Relay и служб' ;;
		zh-cn:recovery_services) printf '%s' '4/5  恢复 apk world、Relay 与服务' ;;
		*:recovery_services) printf '%s' '4/5  Restoring apk world, Relay and services' ;;
		ru:recovery_done) printf '%s' '5/5  Откат завершён' ;;
		zh-cn:recovery_done) printf '%s' '5/5  回滚完成' ;;
		*:recovery_done) printf '%s' '5/5  Rollback complete' ;;
		*) printf '%s' "$1" ;;
	esac
}
# END GENERATED recovery_msg
update_lock() {
	if ! command -v flock >/dev/null 2>&1; then
		# Minimal images retain the old protocol for ordinary TAR updates.
		[ "$MIGRATE" = 0 ] || { printf '%s\n' "$(recovery_msg recovery_flock)" >&2; return 1; }
		mkdir "$LOCK" 2>/dev/null || return 1
		LOCKED=mkdir
		return 0
	fi
	mkdir -p "$LOCK.guard" || return 1
	exec 9<"$LOCK.guard"
	flock -n 9 || return 1
	if [ -L "$LOCK" ]; then
		[ "$(readlink "$LOCK")" = "$LOCK.guard" ] || return 1
	else
		# An old installer may still own a real directory. Never steal it.
		[ ! -e "$LOCK" ] && ln -s "$LOCK.guard" "$LOCK" && [ -L "$LOCK" ] || return 1
	fi
	LOCKED=flock
}
update_unlock() {
	case "$LOCKED" in
		flock) rm -f "$LOCK" ;;
		mkdir) rmdir "$LOCK" ;;
	esac
}
LOCK_HELPER
}

case "${0##*/}" in
nightfall-update)
	case "$1" in
	status) if [ -f "$ST" ]; then cat "$ST"; else echo '{"state":"idle","pct":0,"msg":""}'; fi; exit 0 ;;
	start)
		UI=1
		if [ ! -e "$LOCK" ] || { [ -L "$LOCK" ] && (flock -n 9) 9<"$LOCK.guard"; }; then
			state starting 1 "Запуск"
			if command -v setsid >/dev/null 2>&1; then
				setsid sh "$0" run </dev/null >/dev/null 2>&1 &
			else
				sh "$0" run </dev/null >/dev/null 2>&1 &
			fi
		fi
		cat "$ST"; exit 0 ;;
	run) UI=1; set -- ;;
	check) UI=1; set -- --check ;;
	*) printf '%s\n' "$(msg usage_rpc "$0")" >&2; exit 1 ;;
	esac ;;
esac
[ "$UI" = 1 ] || select_language "$@"
usage() {
	printf '%s\n' "$(msg help_intro)"
	printf '%s\n' "$(msg help_options)"
	printf '  %-26s %s\n' '--check' "$(msg help_check)"
	printf '  %-26s %s\n' '--force' "$(msg help_force)"
	printf '  %-26s %s\n' '--list' "$(msg help_list)"
	printf '  %-26s %s\n' '--version vX.Y.Z' "$(msg help_version)"
	printf '  %-26s %s\n' '--activate' "$(msg help_activate)"
	printf '  %-26s %s\n' '--allow-downgrade' "$(msg help_downgrade)"
	printf '  %-26s %s\n' '--file PATH' "$(msg help_file)"
	printf '  %-26s %s\n' '--migrate' "$(msg help_migrate)"
	printf '  %-26s %s\n' '--apk-dir PATH' "$(msg help_apk_dir)"
	printf '  %-26s %s\n' '--no-rollback' "$(msg help_no_rollback)"
	printf '  %-26s %s\n' '--resume' "$(msg help_resume)"
	printf '  %-26s %s\n' '--lang [auto|ru|en|zh-cn]' "$(msg help_lang)"
	printf '  %-26s %s\n' '-h, --help' "$(msg help_help)"
}

DOWNGRADE=0; FORCE=0; ACTIVATE=0; CHECK=0; LIST=0; MIGRATE=0; WANT=; FILE=; APKDIR=
ONEWAY=0; RESUME=0; STAGE=0; STOPPED=0; MUTATING=0
KIT="$ROOT/etc/nightfall-migrate"
while [ $# -gt 0 ]; do
	case "$1" in
	--allow-downgrade) DOWNGRADE=1 ;;
	--force|-f) FORCE=1 ;;
	--activate) ACTIVATE=1 ;;
	--check) CHECK=1 ;;
	--list) LIST=1 ;;
	--version) [ "$#" -gt 1 ] || die "$(msg missing_version)"; shift; WANT=$1; [ -n "$WANT" ] || die "$(msg missing_version)" ;;
	--file) [ "$#" -gt 1 ] || die "$(msg file_required)"; shift; FILE=$1; [ -f "$FILE" ] || die "$(msg missing_file "$FILE")" ;;
	--migrate) MIGRATE=1 ;;
	--no-rollback) ONEWAY=1 ;;
	--resume) RESUME=1 ;;
	--lang) case "${2:-}" in ""|-*) ;; *) shift ;; esac ;;
	--apk-dir) [ "$#" -gt 1 ] || die "$(msg dir_required)"; shift; APKDIR=$1; [ -d "$APKDIR" ] || die "$(msg missing_dir "$APKDIR")" ;;
	-h|--help) usage; exit 0 ;;
	*) die "$(msg unknown_option "$1")" ;;
	esac
	shift
done

if [ "$RESUME" = 1 ]; then
	[ "$MIGRATE$ONEWAY$CHECK$LIST$DOWNGRADE$ACTIVATE$FORCE$FILE$WANT$APKDIR" = 0000000 ] || die "$(msg resume_alone)"
	MIGRATE=1; ONEWAY=1
fi
[ "$MIGRATE" = 1 ] || [ "$ONEWAY$APKDIR" = 0 ] || die "$(msg migrate_required)"
if [ "$MIGRATE" = 1 ]; then
	[ -z "$ROOT" ] || die "$(msg migrate_root)"
	[ "$CHECK$LIST$DOWNGRADE" = 000 ] || die "$(msg migrate_options)"
	[ "$ONEWAY" = 0 ] || [ -z "$APKDIR" ] || die "$(msg rollback_options)"
	FORCE=1
fi

# SSH progress only. Keep rpcd JSON and redirected logs free of terminal escapes.
progress() {
	[ "$UI" = 0 ] || return 0
	STAGE=$((STAGE + 1))
	pct=$((100 * STAGE / TOTAL))
	if [ -t 1 ] && [ "${TERM:-}" != dumb ] && [ -z "${NO_COLOR:-}" ]; then
		bar=; n=0
		while [ "$n" -lt 16 ]; do
			if [ "$n" -lt $((16 * STAGE / TOTAL)) ]; then bar="${bar}█"; else bar="${bar}░"; fi
			n=$((n + 1))
		done
		printf '\033[36m%s\033[0m %3d%%  %s/%s  \033[32m✓\033[0m %s\n' "$bar" "$pct" "$STAGE" "$TOTAL" "$(msg "$1")"
	else
		printf '[%d/%d] %s  %d%%\n' "$STAGE" "$TOTAL" "$(msg "$1")" "$pct"
	fi
}
confirm_migration() {
	[ -t 0 ] && [ -t 1 ] || die "$(msg tty_required)"
	msg confirm_title
	printf '\n%s\n' "$packaged_list"
	msg confirm_warning
	printf '\n'
	msg confirm_prompt
	IFS= read -r answer && [ "$answer" = MIGRATE ] || die "$(msg cancelled)"
}
mkdir -p "$TMP" || die "$(msg tmp_unavailable)"
WORK=$(mktemp -d "$TMP/nightfall-install.XXXXXX") || die "$(msg work_dir)"
direct_pid= mirror_pid=
cancel_unfinished() {
	[ -n "$1" ] && [ ! -f "$2/ok" ] && [ ! -f "$2/failed" ] || return 0
	kill "$1" 2>/dev/null
}
finish_attempts() {
	# Only signal our own workers. Reap both before removing their files.
	cancel_unfinished "$direct_pid" "$direct_dir"
	cancel_unfinished "$mirror_pid" "$d/mirror"
	if [ -n "$direct_pid" ]; then wait "$direct_pid" 2>/dev/null; direct_pid=; fi
	if [ -n "$mirror_pid" ]; then wait "$mirror_pid" 2>/dev/null; mirror_pid=; fi
}
cleanup() {
	trap '' HUP INT TERM
	if [ "$STOPPED" = 1 ] && [ "$MUTATING" = 0 ]; then
		/etc/init.d/nightfall-collector restart || printf '%s\n' "$(msg check_collector)" >&2
	fi
	if [ "$MUTATING" = 1 ]; then
		if [ "$ONEWAY" = 1 ]; then
			printf '%s\n' "$(msg resume_hint)" >&2
		else
			printf '%s\n' "$(msg rollback_hint "$KIT")" >&2
		fi
	fi
	finish_attempts
	rm -rf "$WORK"
	if [ "$LOCKED" != 0 ]; then update_unlock; fi
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM
if [ "$LIST" = 0 ] && [ "$CHECK" = 0 ]; then
	write_lock_helper > "$WORK/lock.sh" || die "$(msg lock_init)"
	. "$WORK/lock.sh"
	update_lock || { printf '%s\n' "$(recovery_msg recovery_busy)" >&2; exit 1; }
fi

# The shell saves fd 9 while the block runs. Do not pass the lock to
# subprocesses (a surviving sleep or daemon must not block recovery).
{
PUB="$WORK/release.pub"
cat > "$PUB" <<'KEY' || die "$(msg key_init)"
untrusted comment: Nightfall release key
RWRjPPmozW9U+pdpKtqOwjdoNVx5jLQ1sLpJOKWfdA7g+blLlVC6dY1v
KEY
command -v usign >/dev/null 2>&1 || die "$(msg need_usign)"

ensure_base64() {
 command -v base64 >/dev/null 2>&1 && return 0
 if command -v busybox >/dev/null 2>&1 && busybox base64 </dev/null >/dev/null 2>&1; then return 0; fi
 say "$(msg need_base64)"
 if command -v apk >/dev/null 2>&1; then
  apk update >/dev/null 2>&1 && apk add coreutils-base64 >/dev/null 2>&1 || die "$(msg base64_apk)"
 elif command -v opkg >/dev/null 2>&1; then
  opkg update >/dev/null 2>&1 && opkg install coreutils-base64 >/dev/null 2>&1 || die "$(msg base64_opkg)"
 else
  die "$(msg base64_manual)"
 fi
 command -v base64 >/dev/null 2>&1 || { command -v busybox >/dev/null 2>&1 && busybox base64 </dev/null >/dev/null 2>&1; } || die "$(msg base64_unavailable)"
}
MIRRORS=${NF_MIRRORS-"https://gh-proxy.com/ https://ghproxy.net/"}
MIRCACHE="$TMP/nightfall-update.mirror"
TMO=${NF_DL_TIMEOUT:-15}
stop_transfer() {
	trap '' HUP INT TERM
	# Only the disposable download into this worker's private directory.
	kill -KILL "$transfer" 2>/dev/null
	wait "$transfer" 2>/dev/null
	exit 1
}
fetch_direct() {
	[ "$cancelled" = 0 ] || return 1
	if command -v curl >/dev/null 2>&1; then
		set -- curl -fsSL --connect-timeout "$TMO" --max-time 300 --speed-limit 2048 --speed-time "$TMO" -o "$2" "$1"
	elif command -v uclient-fetch >/dev/null 2>&1; then
		set -- uclient-fetch -q -T "$TMO" -O "$2" "$1"
	else
		set -- wget -q -T "$TMO" -O "$2" "$1"
	fi
	# A foreground command defers shell traps. Wait explicitly instead, and
	# cover cancellation between starting the client and capturing its PID.
	"$@" & transfer=$!
	trap 'stop_transfer' HUP INT TERM
	[ "$cancelled" = 0 ] || stop_transfer
	wait "$transfer"; rc=$?
	trap 'cancelled=1' HUP INT TERM
	return "$rc"
}

verify() { usign -V -m "$1" -p "$PUB" -x "$1.sig" >/dev/null 2>&1; }
valid_version() { printf '%s\n' "$1" | grep -Eq '^[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9.-]+)?$'; }
newer() {
	awk -v a="$1" -v b="$2" 'BEGIN {
		split(a,p,/[.-]/); split(b,q,/[.-]/)
		for (i=1; i<=3; i++) if (p[i]+0 != q[i]+0) exit !(p[i]+0 > q[i]+0)
		if (a ~ /^[0-9]+\.[0-9]+\.[0-9]+-test\.[0-9]+$/ && b ~ /^[0-9]+\.[0-9]+\.[0-9]+-test\.[0-9]+$/ && split(a,x,/-test\./)==2 && split(b,y,/-test\./)==2 && x[1]==y[1]) {
			sub(/^0+/, "", x[2]); sub(/^0+/, "", y[2]);
			if (length(x[2]) != length(y[2])) exit !(length(x[2]) > length(y[2]));
			exit !(("v" x[2]) > ("v" y[2]));
		}
		exit !(a !~ /-/ && b ~ /-/)
	}'
}
# Only automatic stable upgrades are allowed. The CLI can request an exact,
# signed version or a local archive with --allow-downgrade.
version_policy() {
	valid_version "$1" || { printf '%s\n' "$(msg invalid_archive_version)"; return 1; }
	if [ -n "$TAG" ] && [ "$1" != "${TAG#v}" ]; then
		printf '%s\n' "$(msg unexpected_version "$TAG" "$1")"; return 1
	fi
	[ "$DOWNGRADE" = 0 ] || return 0
	if [ -z "$WANT$FILE" ]; then
		case "$1" in *-*) printf '%s\n' "$(msg expected_stable)"; return 1 ;; esac
		if newer "$MIN_VERSION" "$1"; then
			printf '%s\n' "$(msg too_old "$MIN_VERSION")"; return 1
		fi
	fi
	[ -z "$OLD" ] || [ "$OLD" = "$1" ] || newer "$1" "$OLD" ||
		{ printf '%s\n' "$(msg downgrade "$OLD" "$1")"; return 1; }
}

# Each candidate is verified independently. Never mix a checksum, signature
# or archive from different attempts. Never read unverified tar data.
candidate() {
	prefix=$1; dir=$2
	case "$kind" in
	list) fetch_direct "$prefix$APILIST" "$dir/list.json" ;;
	metadata)
		if [ -z "$prefix" ] && fetch_direct "$API" "$dir/api"; then
			v=$(sed -n 's/.*"tag_name"[^"]*"v\([0-9.]*\)".*/\1/p' "$dir/api" | head -n1)
			if valid_version "$v"; then echo "$v" > "$dir/version"; return $?; fi
		fi
		fetch_direct "$prefix$RAW/latest.json" "$dir/latest.json" &&
		fetch_direct "$prefix$RAW/latest.json.sig" "$dir/latest.json.sig" &&
		verify "$dir/latest.json" || return 1
		v=$(json_ver < "$dir/latest.json")
		valid_version "$v" && echo "$v" > "$dir/version" ;;
	archive)
		a="$dir/nightfall-root.tar.gz"
		url="$prefix$BASE/nightfall-root.tar.gz"
		fetch_direct "$url" "$a" && fetch_direct "$url.sha256" "$a.sha256" || return 1
		want=$(sed -n '1s/[[:space:]].*//p' "$a.sha256" | tr 'A-F' 'a-f')
		got=$(sha256sum "$a" | sed 's/[[:space:]].*//')
		if [ -z "$want" ] || [ "$want" != "$got" ]; then
			printf '%s\n' "$(msg checksum)"; return 1
		fi
		fetch_direct "$url.sig" "$a.sig" && verify "$a" ||
			{ printf '%s\n' "$(msg signature)"; return 1; }
		version_policy "$(archive_ver "$a")" ;;
	esac
}

# Each attempt is already a background shell. Keep candidate in that same
# shell so the process receiving TERM owns the downloader it must reap.
attempt() {
	cancelled=0
	trap 'cancelled=1' HUP INT TERM
	if candidate "$1" "$2" > "$2/error" 2>/dev/null; then
		: > "$2/ok"
	else
		: > "$2/failed"
	fi
}

single_attempt() {
	direct_dir=$2
	attempt "$1" "$2" </dev/null >/dev/null 2>&1 & direct_pid=$!
	wait "$direct_pid"; direct_pid=
	[ -f "$2/ok" ]
}

# Race GitHub with the last verified mirror, then try the rest in order.
fetch() {
	kind=$1
	first=
	case "$2" in
	https://github.com/*|https://raw.githubusercontent.com/*|https://api.github.com/*)
		first=${MIRRORS%% *}
		cached=$(cat "$MIRCACHE" 2>/dev/null)
		for m in $MIRRORS; do [ "$m" != "$cached" ] || first=$m; done ;;
	esac
	d="$WORK/$kind"
	mkdir -p "$d/direct" "$d/mirror" || return 1
	if [ -z "$first" ]; then
		selected="$d/direct"; source_url=
		single_attempt "" "$selected"; return
	fi
	direct_dir="$d/direct"
	attempt "" "$direct_dir" </dev/null >/dev/null 2>&1 & direct_pid=$!
	attempt "$first" "$d/mirror" </dev/null >/dev/null 2>&1 & mirror_pid=$!
	while :; do
		if [ -f "$d/direct/ok" ]; then
			selected="$d/direct"; source_url=
			finish_attempts; return 0
		fi
		if [ -f "$d/mirror/ok" ]; then
			selected="$d/mirror"; source_url=$first
			finish_attempts; return 0
		fi
		[ -f "$d/direct/failed" ] && [ -f "$d/mirror/failed" ] && break
		sleep 1
	done
	finish_attempts
	for m in $MIRRORS; do
		[ "$m" != "$first" ] || continue
		selected=$(mktemp -d "$d/other.XXXXXX") || return 1
		if single_attempt "$m" "$selected"; then source_url=$m; return 0; fi
	done
	return 1
}

json_ver() { sed -n 's/.*"version"[^"]*"\([^"]*\)".*/\1/p' | head -n1; }
installed() { [ -f "$VERF" ] && json_ver < "$VERF"; }

# версия из архива: файл version.json лежит внутри, путь с «./» или без
archive_ver() {
	{ tar -xzOf "$1" ./www/luci-static/nightfall/version.json 2>/dev/null || tar -xzOf "$1" www/luci-static/nightfall/version.json 2>/dev/null; } | json_ver
}

if [ "$LIST" = 1 ]; then
	fetch list "$APILIST" || die "$(msg list_fetch)"
	grep -o '"tag_name"[^,}]*' "$selected/list.json" | sed 's/.*:[ ]*"\([^"]*\)".*/\1/' | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+(-[A-Za-z0-9.-]+)?$' || die "$(msg list_empty)"
	exit 0
fi
OLD=$(installed)
# Прерванная после начала изменений миграция блокирует любую установку — в том
# числе обычное обновление и повторную миграцию. Проверка безусловная: если все
# пакеты уже удалены, packaged_list пуст и проверка внутри миграции не сработает.
mg_state=
if [ -e "$KIT/state" ]; then
	mg_state=$(cat "$KIT/state") || die "$(msg read_state)"
	case "$mg_state" in PREPARING|PREPARED|MUTATING|DONE|ROLLEDBACK) ;; *) die "$(msg unknown_state)" ;; esac
fi
if [ "$RESUME" = 1 ]; then
	[ "$mg_state" = MUTATING ] && [ "$(cat "$KIT/mode")" = forward ] || die "$(msg no_resume)"
	(cd "$KIT" && sha256sum -c forward.sha256 >/dev/null) || die "$(msg corrupt_resume)"
	FILE="$KIT/release.tar.gz"
	OLD=$(cat "$KIT/old-version") || die "$(msg old_unknown)"
	MUTATING=1
elif [ "$mg_state" = MUTATING ]; then
	if [ "$(cat "$KIT/mode" 2>/dev/null)" = forward ]; then
		die "$(msg previous_forward)"
	fi
	die "$(msg previous_rollback)"
elif [ -f "$VERF" ] && ! valid_version "$OLD"; then
	die "$(msg installed_unknown)"
fi
say "$(msg installed_version)  ${OLD:-—}"
MIN_VERSION=1.30.34
TAG=
if [ "$DOWNGRADE" = 1 ] && [ -z "$WANT$FILE" ]; then
	die "$(msg downgrade_target)"
fi
if [ -n "$WANT" ]; then
	valid_version "${WANT#v}" || die "$(msg bad_version)"
	TAG="v${WANT#v}"
fi
if [ "$UI" = 0 ] && [ -z "$FILE$WANT" ] && [ "$CHECK" = 0 ]; then
	case "$0" in */*) [ -f "$0" ] && d=$(dirname "$0") && for n in nightfall-root.tar.gz nightfall-root_tar.gz; do
		[ -f "$d/$n" ] && { FILE="$d/$n"; break; }
	done ;; esac
fi

if [ -n "$FILE" ]; then
	[ "$CHECK" = 0 ] || die "$(msg check_file)"
	# Verify a private snapshot, including archives discovered beside the script.
	ARCH="$WORK/nightfall-root.tar.gz"
	cp "$FILE" "$ARCH" && cp "$FILE.sig" "$ARCH.sig" && verify "$ARCH" ||
		die "$(msg invalid_file_signature "$FILE")"
else
	state downloading 5 "Проверяю версию"
	if [ -z "$TAG" ] && [ -z "$NF_BASE" ] && fetch metadata "$API"; then
		TAG="v$(cat "$selected/version")"
	fi
	if [ "$CHECK" = 1 ]; then
		latest=${TAG#v}; available=0
		if [ -n "$latest" ] && { [ -z "$OLD" ] || newer "$latest" "$OLD"; }; then available=1; fi
		if [ "$UI" = 1 ]; then
			printf '{"installed":"%s","latest":"%s","new":%s}\n' "$OLD" "$latest" "$available"
			[ -n "$latest" ]; exit $?
		fi
		[ -n "$TAG" ] || die "$(msg latest_unknown)"
		if [ "$available" = 1 ]; then say "$(msg available "${OLD:-—}" "$latest")"; else say "$(msg up_to_date)"; fi
		exit 0
	fi
	if [ -n "$TAG" ] && [ "$OLD" = "${TAG#v}" ] && [ "$FORCE" = 0 ]; then
		state done 100 "Обновление не требуется."
		say "$(msg already_installed "$OLD")"
		exit 0
	fi
	if [ -n "$TAG" ]; then BASE="$DL/download/$TAG"; else BASE="$DL/latest/download"; fi
	BASE=${NF_BASE:-$BASE}
	state downloading 10 "Скачиваю и проверяю подписанный архив"
	say "$(msg download) ${TAG:-latest}…"
	if ! fetch archive "$BASE"; then
		reason=$(cat "$WORK/archive"/*/error 2>/dev/null | head -n1)
		die "$(msg release_failed "${TAG:-latest}" "$reason")"
	fi
	ARCH="$selected/nightfall-root.tar.gz"
fi
state verifying 55 "Проверяю содержимое архива"

# --- проверка архива ---
tar -tzf "$ARCH" > "$WORK/all.list" 2>/dev/null || die "$(msg corrupt_archive)"
grep -q 'luci-static/nightfall/' "$WORK/all.list" || die "$(msg missing_theme)"
# Older TARs do not prune new files. Do not silently leave an enabled
# authenticated Relay-name component running after a downgrade without it.
if [ -z "$ROOT" ] && [ -f /etc/config/nightfall_relay_names ] &&
   [ "$(uci -q get nightfall_relay_names.lookup.enabled 2>/dev/null)" = 1 ] &&
   ! grep -Eq '^(\./)?usr/libexec/rpcd/nightfall\.relay\.names$' "$WORK/all.list"; then
	die "$(msg disable_lookup)"
fi
# Проверяем каждый компонент пути, включая завершающий компонент "..".
awk '
{
  p=$0
  if (substr(p,1,1) == "/") bad=1
  if (substr(p,1,2) == "./") p=substr(p,3)
  n=split(p, part, "/")
  for (i=1; i<=n; i++) if (part[i] == "..") bad=1
}
END { exit bad }
' "$WORK/all.list" || die "$(msg unsafe_paths)"
# Проверяем типы записей: разрешены только 7 штатных symlink Nightfall.
tar -tvzf "$ARCH" > "$WORK/verbose.list" 2>/dev/null || die "$(msg archive_types)"
# Разрешаем только штатные symlink Nightfall; любые другие ссылки и спецфайлы запрещены.
validate_archive_types() {
  awk '
  function allowed(p, t) {
    return (p == "./usr/share/ucode/luci/template/themes/nightfall-dark" && t == "nightfall") ||
           (p == "./usr/share/ucode/luci/template/themes/nightfall-light" && t == "nightfall") ||
           (p == "./www/luci-static/nightfall-dark" && t == "nightfall") ||
           (p == "./www/luci-static/nightfall-light" && t == "nightfall") ||
           (p == "./www/luci-static/nightfall/bg.json" && t == "/etc/nightfall-bg.json") ||
           (p == "./www/luci-static/nightfall/prefs.json" && t == "/etc/nightfall-prefs.json") ||
           (p == "./www/luci-static/nightfall/logo.json" && t == "/etc/nightfall-logo.json")
  }
  {
    type=substr($0,1,1)
    if (type == "-" || type == "d") next
    if (type != "l") { bad=1; next }
    n=split($0, pair, " -> ")
    if (n != 2) { bad=1; next }
    path=pair[1]; sub(/^.* /, "", path)
    target=pair[2]
    if (!allowed(path,target) || seen[path]++) bad=1
  }
  END { exit bad }
  ' "$1"
}
validate_archive_types "$WORK/verbose.list" || die "$(msg unsafe_entries)"
# Older signed archives can carry shared directory entries. BusyBox tar can
# apply their permissions to the root filesystem before restarting services.
awk '/^d/ && $1 != "drwxr-xr-x" {exit 1}' "$WORK/verbose.list" || die "$(msg unsafe_modes)"
# Older sysauth templates cannot enforce a saved OFF policy. Abort before
# stopping services, migration or writes. A current signed archive carries
# the policy module. An absent policy keeps the historical install flow.
if { [ -e "$ROOT/etc/nightfall-login-page.json" ] || [ -L "$ROOT/etc/nightfall-login-page.json" ]; } &&
   ! grep -Eq '^(\./)?usr/share/ucode/luci/nightfall-login-policy\.uc$' "$WORK/all.list"; then
	# Reuse the installed policy validator. Malformed files fail closed in
	# sysauth, and must fail closed here as well. This call cannot write.
	ucode -L "$ROOT/usr/share/ucode/*.uc" -e '
		import { readPolicy } from "luci.nightfall-login-policy";
		let p = readPolicy(ARGV[0]);
		exit(p.ok && p.rev > 0 && p.summary == "lan" ? 0 : 1);
	' "$ROOT/etc/nightfall-login-page.json" >/dev/null 2>&1 || die "$(msg login_policy_downgrade)"
fi

NEW=$(archive_ver "$ARCH")
issue=$(version_policy "$NEW") || die "$issue"
if [ -z "$FILE" ]; then
	printf '%s\n' "$source_url" > "$WORK/mirror" && mv -f "$WORK/mirror" "$MIRCACHE"
fi
if [ "$OLD" = "$NEW" ] && [ "$FORCE" = 0 ]; then
	state done 100 "Обновление не требуется."
	say "$(msg already_installed "$NEW")"
	exit 0
fi
# Refuse mixed TAR/package-manager ownership before touching services or files.
nf_packaged() {
	if [ -n "$ROOT" ]; then
		for db in "$ROOT/lib/apk/db/installed" "$ROOT/usr/lib/apk/db/installed"; do
			[ ! -f "$db" ] || ! grep -Fxq "P:$1" "$db" || return 0
		done
		[ -f "$ROOT/usr/lib/opkg/status" ] && awk -v p="$1" '$1=="Package:" { hit=($2==p) } hit && $1=="Status:" && $NF=="installed" { found=1 } END{exit !found}' "$ROOT/usr/lib/opkg/status"
		return $?
	fi
	if command -v apk >/dev/null 2>&1 && apk info -e "$1" >/dev/null 2>&1; then return 0; fi
	command -v opkg >/dev/null 2>&1 && opkg status "$1" 2>/dev/null | grep -q '^Status: .* installed$'
}
packaged_list=
known_packages='luci-theme-nightfall luci-app-nightfall-monitor nightfall-dns-observer luci-i18n-nightfall-zh-cn luci-i18n-nightfall-monitor-zh-cn'
for pkg in $known_packages; do
	if [ "$pkg" = nightfall-dns-observer ] && [ "$MIGRATE" = 0 ]; then
		grep -Eq '^(\./)?usr/sbin/nightfall-dns-observer$' "$WORK/all.list" || continue
	fi
	if nf_packaged "$pkg"; then
		[ "$MIGRATE" = 1 ] || die "$(msg packaged "$pkg")"
		packaged_list="$packaged_list $pkg"
	fi
done

# Record transitions atomically. Never truncate the previous recovery marker.
mg_set() {
	printf '%s\n' "$1" > "$KIT/state.new" && mv -f "$KIT/state.new" "$KIT/state" &&
		[ "$(cat "$KIT/state")" = "$1" ] || die "$(msg write_state "$1")"
}
mg_save() {
	cp "$1" "$KIT/$2" && cmp -s "$1" "$KIT/$2" || die "$(msg save_file "$2")"
}
# Read one field within the package record, independent of APK field order.
mg_field() {
	awk -v p="P:$2" -v key="$3:" '
		$0 == p {hit=1}
		index($0,key)==1 {v=substr($0,3)}
		!NF {if(hit) exit; v=""}
		END {if(hit && v!="") print v; else exit 1}' "$1"
}
mg_iso_init() {
	mg_iso=$(mktemp -d "$WORK/apk.XXXXXX") && [ -n "$mg_iso" ] &&
		mkdir -p "$mg_iso/lib" "$mg_iso/etc/apk" &&
		cp -r /lib/apk "$mg_iso/lib/apk" &&
		cp /etc/apk/world "$mg_iso/etc/apk/world" &&
		cp -r /etc/apk/keys "$mg_iso/etc/apk/keys" &&
		: > "$mg_iso/etc/apk/repositories" || die "$(msg copy_apk_db)"
	# apk --root reads its architecture list inside that root. OpenWrt's
	# package ABI (e.g. aarch64_cortex-a53) can differ from apk's default
	# (aarch64). Preserve the whole list for both del and offline add.
	if [ -e /etc/apk/arch ] || [ -L /etc/apk/arch ]; then
		cp /etc/apk/arch "$mg_iso/etc/apk/arch" &&
			cmp -s /etc/apk/arch "$mg_iso/etc/apk/arch" ||
			die "$(msg copy_arch)"
	fi
}
# Rehearse deletion without running scripts. Dependencies required by TAR
# must remain installed even when there will be no APK rollback.
mg_rehearse() {
	mg_iso_init
	iso_db="$mg_iso/lib/apk/db/installed"
	[ -s "$iso_db" ] || die "$(msg unsupported_db)"
	if ! apk --root "$mg_iso" --no-network --no-scripts del $packaged_list > "$WORK/plan" 2>&1; then
		sed -n '1,16p' "$WORK/plan" >&2
		die "$(msg rehearse_remove)"
	fi
	awk '/^P:/{print substr($0,3)}' "$iso_db" > "$WORK/remaining" || die "$(msg read_db)"
	awk '/^P:/{print substr($0,3)}' /lib/apk/db/installed > "$WORK/before" || die "$(msg read_db)"
	while read -r name; do
		case " $packaged_list " in
			*" $name "*) ! grep -Fxq "$name" "$WORK/remaining" || die "$(msg still_installed "$name")" ;;
			*) grep -Fxq "$name" "$WORK/remaining" || die "$(msg remove_dependency "$name")" ;;
		esac
	done < "$WORK/before"
}
pairing_snap=0
MG_DIR=
mg_journal() { [ -z "$MG_DIR" ] || printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S' 2>/dev/null)" "$*" >> "$MG_DIR/journal.log" 2>/dev/null; }
if [ "$MIGRATE" = 1 ]; then
	[ -n "$packaged_list" ] || [ "$RESUME" = 1 ] || die "$(msg no_apks)"
	for pkg in $packaged_list; do
		apk_db="$ROOT/lib/apk/db/installed"
		[ -f "$apk_db" ] || apk_db="$ROOT/usr/lib/apk/db/installed"
		grep -Fxq "P:$pkg" "$apk_db" || die "$(msg apk_only "$pkg")"
	done
	MG_DIR=$KIT
	TOTAL=7
	say "$(msg banner_migration)     APK → TAR   •   ${OLD:-—} → $NEW"
	os=$(sed -n "s/^DISTRIB_RELEASE='\([^']*\)'/\1/p" "$ROOT/etc/openwrt_release" 2>/dev/null)
	say "OpenWrt ${os:-—}  •  $(uname -m)  •  $KIT"
	[ -z "$APKDIR" ] || say "APK  $APKDIR"
else
	TOTAL=6
	say "$(msg banner_install)     ${OLD:-—} → $NEW"
fi
say "────────────────────────────────────────────────────────"
progress step_archive
progress step_version

# Keep a native Observer across the migration and subsequent TAR updates.
observer=usr/sbin/nightfall-dns-observer
keep_observer=0
case "$(uname -m)" in
	aarch64|arm64) ;;
	*) [ ! -f "$KIT/native-observer" ] || keep_observer=1 ;;
esac
if [ "$RESUME" = 1 ]; then
	for pkg in $packaged_list; do
		grep -Fxq "$pkg" "$KIT/packages" || die "$(msg changed_apks "$pkg")"
	done
	[ ! -f "$KIT/rpcd.pairing" ] || pairing_snap=1
	[ ! -f "$KIT/native-observer" ] || keep_observer=1
	progress step_resume
elif [ -n "$MG_DIR" ]; then
	[ "$ONEWAY" = 0 ] || confirm_migration
	mkdir -p "$KIT" && chmod 700 "$KIT" || die "$(msg kit_permissions "$KIT")"
	mg_journal "$(msg journal_start "$packaged_list" "$OLD" "$NEW")"
	mg_set PREPARING
	free_kb=$(df -k "$KIT" | awk 'END{print $4}')
	arch_kb=$(du -k "$ARCH" | awk '{print $1}')
	need_kb=$((arch_kb * 2 + 512))
	[ -n "$arch_kb" ] && [ "$free_kb" -ge "$need_kb" ] || die "$(msg kit_space "$KIT")"
	say "$(msg free) ${free_kb} KiB  |  $(msg minimum) ${need_kb} KiB"
	rm -f "$KIT"/*.pairing "$KIT/native-observer" "$KIT/rollback.sh" "$KIT/apk-world.snapshot" \
		"$KIT/forward.sha256" "$KIT/release.tar.gz" "$KIT/release.tar.gz.sig" "$KIT/extracting" || die "$(msg refresh_snapshots)"
	keep_observer=0
	mg_save "$apk_db" apk-installed.snapshot
	if [ -f "$ROOT/etc/apk/world" ]; then mg_save "$ROOT/etc/apk/world" apk-world.snapshot; fi
	printf '%s\n' $packaged_list > "$KIT/packages" || die "$(msg save_packages)"
	printf '%s\n' "$NEW" > "$KIT/target-version" || die "$(msg save_target)"
	if uci -q get rpcd.nightfall_relay_names >/dev/null 2>&1 || [ -e "$ROOT/etc/config/nightfall_relay_names" ]; then
		[ -f "$ROOT/etc/config/rpcd" ] || die "$(msg save_pairing)"
		mg_save "$ROOT/etc/config/rpcd" rpcd.pairing
		pairing_snap=1
		if [ -f "$ROOT/etc/config/nightfall_relay_names" ]; then
			mg_save "$ROOT/etc/config/nightfall_relay_names" relay_names.pairing
		fi
	fi
	case " $packaged_list " in
		*" nightfall-dns-observer "*)
			case "$(uname -m)" in
				aarch64|arm64) grep -Eq '^(\./)?usr/sbin/nightfall-dns-observer$' "$WORK/all.list" || keep_observer=1 ;;
				*) keep_observer=1 ;;
			esac
			[ "$keep_observer" = 0 ] || mg_save "$ROOT/$observer" native-observer ;;
	esac
	if [ "$ONEWAY" = 1 ]; then
		echo forward > "$KIT/mode" && echo "$OLD" > "$KIT/old-version" || die "$(msg write_mode)"
		mg_save "$ARCH" release.tar.gz
		mg_save "$ARCH.sig" release.tar.gz.sig
		(cd "$KIT" && sha256sum mode old-version packages release.tar.gz release.tar.gz.sig > forward.sha256 &&
			for f in rpcd.pairing relay_names.pairing native-observer; do
				[ ! -f "$f" ] || sha256sum "$f" >> forward.sha256 || exit 1
			done) || die "$(msg save_checksums)"
		progress step_saved
	else
		echo rollback > "$KIT/mode" || die "$(msg write_mode)"
	fi
fi
if [ -n "$packaged_list" ] && [ -z "$ROOT" ]; then mg_rehearse; fi

if [ -n "$MG_DIR" ] && [ "$ONEWAY" = 0 ]; then
	# Revalidate cached packages against today's installed database.
	mkdir -p "$KIT/apks" || die "$(msg apk_dir)"
	cache=
	if [ "$mg_state" = PREPARED ] && [ -s "$KIT/apks/manifest" ]; then
		sha256sum -c "$KIT/apks/manifest" >/dev/null || die "$(msg corrupt_apks)"
		cache="$WORK/cache"
		mkdir "$cache" && cp "$KIT/apks/"*.apk "$cache/" || die "$(msg read_apks)"
		mg_journal "$(msg journal_reuse)"
	fi
	rm -f "$KIT/apks/"*.apk || die "$(msg refresh_apks)"
	: > "$KIT/apks/manifest" || die "$(msg manifest_init)"
	mg_missing=
	for pkg in $packaged_list; do
		inst_ver=$(mg_field "$apk_db" "$pkg" V) || die "$(msg pkg_version "$pkg")"
		inst_arch=$(mg_field "$apk_db" "$pkg" A) || die "$(msg pkg_arch "$pkg")"
		inst_c=$(mg_field "$apk_db" "$pkg" C)
		[ -n "$ROOT$inst_c" ] || die "$(msg pkg_id "$pkg")"
		cand=
		if [ -n "$cache" ] && [ -s "$cache/$pkg-$inst_ver.apk" ]; then
			cand="$cache/$pkg-$inst_ver.apk"
			mg_journal "$(msg journal_cached "$pkg")"
		fi
		if [ -z "$cand" ] && [ -n "$APKDIR" ]; then
			for a in "$APKDIR"/*.apk; do
				[ -f "$a" ] || continue
				av=$(apk adbdump "$a" 2>/dev/null | sed -n 's/^  version: //p' | head -1)
				an=$(apk adbdump "$a" 2>/dev/null | sed -n 's/^  name: //p' | head -1)
				[ "$an" = "$pkg" ] && [ "$av" = "$inst_ver" ] && { cand=$a; break; }
			done
		fi
		if [ -z "$cand" ] && [ -z "$ROOT" ]; then
			fetch_dir=$(mktemp -d "$WORK/fetch.XXXXXX") || die "$(msg apk_temp)"
			if apk fetch --from repositories -o "$fetch_dir" "$pkg><$inst_c" >/dev/null 2>&1; then
				for a in "$fetch_dir/"*.apk; do [ ! -s "$a" ] || cand=$a; done
			fi
		fi
		if [ -z "$cand" ]; then
			mg_missing="$mg_missing $pkg($(msg original_missing "$inst_ver"))"
			continue
		fi
		# тройная сверка: имя, версия, архитектура
		mv=$(apk adbdump "$cand" 2>/dev/null | sed -n 's/^  version: //p' | head -1)
		mn=$(apk adbdump "$cand" 2>/dev/null | sed -n 's/^  name: //p' | head -1)
		ma=$(apk adbdump "$cand" 2>/dev/null | sed -n 's/^  arch: //p' | head -1)
		if [ "$mn" != "$pkg" ] || [ "$mv" != "$inst_ver" ] || { [ -n "$inst_arch" ] && [ -n "$ma" ] && [ "$ma" != "$inst_arch" ] && [ "$ma" != noarch ]; }; then
			mg_journal "$(msg journal_mismatch "$cand" "$mn" "$mv" "$ma" "$pkg" "$inst_ver" "$inst_arch")"
			mg_missing="$mg_missing $pkg($(msg version_mismatch))"
			continue
		fi
		f="$KIT/apks/$pkg-$inst_ver.apk"
		mg_save "$cand" "apks/$pkg-$inst_ver.apk"
		if [ -z "$ROOT" ]; then
			apk verify "$f" >/dev/null 2>&1 || die "$(msg pkg_signature "$pkg")"
		fi
		sha256sum "$f" >> "$KIT/apks/manifest" || die "$(msg write_manifest)"
		say "  $pkg   $inst_ver   $inst_arch"
	done
	if [ -n "$mg_missing" ]; then
		mg_journal "$(msg journal_missing "$mg_missing")"
		die "$(msg missing_originals "$mg_missing")"
	fi
	# Replay installation on the post-removal database. A stale record
	# cannot validate a failed add, even for an identical name and version.
	if [ -z "$ROOT" ]; then
		# The isolated root has no feed index. Permit local APKs while still
		# requiring trusted signatures and the original installed C: values.
		apk --root "$mg_iso" --no-network --no-scripts add --force-non-repository --force-overwrite "$KIT/apks/"*.apk \
			> "$WORK/reinstall" 2>&1 || die "$(msg rollback_impossible)"
		for pkg in $packaged_list; do
			want_c=$(mg_field "$apk_db" "$pkg" C) && got_c=$(mg_field "$iso_db" "$pkg" C) &&
				[ "$want_c" = "$got_c" ] || die "$(msg identity_mismatch "$pkg")"
		done
	fi
	progress step_originals
	{
		echo '#!/bin/sh'
		echo "MG_DIR='$KIT'"
		echo "ROOTP='$ROOT'"
		printf "LANGUAGE_UI='%s'\n" "$LANGUAGE_UI" || die "$(msg save_lock)"
		write_lock_helper || die "$(msg save_lock)"
		cat <<'ROLLBACK'
set -eu
cd "$MG_DIR/apks"
LOCK=${NF_TMP:-/tmp}/nightfall-update.lock
MIGRATE=1
update_lock || { printf '%s\n' "$(recovery_msg recovery_busy)" >&2; exit 1; }
trap update_unlock EXIT
{
[ "$(cat ../mode)" = rollback ] || exit 1
case "$(cat ../state)" in
	MUTATING) ;;
	DONE)
		current=$(sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOTP/www/luci-static/nightfall/version.json")
		[ "$current" = "$(cat ../target-version)" ] || { printf '%s\n' "$(recovery_msg recovery_stale)" >&2; exit 1; } ;;
	*) exit 1 ;;
esac
printf '%s\n' "$(recovery_msg recovery_check)"
sha256sum -c manifest
sha256sum -c ../backup.sha256
# Pass exactly the covered APKs, never extra files from this directory.
set --
while read -r hash file; do set -- "$@" "$file"; done < manifest
[ "$#" -gt 0 ]
echo MUTATING > ../state.new && mv ../state.new ../state || exit 1
sync
printf '%s\n' "$(recovery_msg recovery_remove)"
if [ -f ../extracting ]; then
	while IFS= read -r f; do
		case "$f" in etc/config/*) continue ;; /*|../*|*/../*|*/..|'') exit 1 ;; esac
		rm -f "$ROOTP/$f"
	done < ../tar-files.list
	rm ../extracting
fi
printf '%s\n' "$(recovery_msg recovery_apks)"
apk --no-network add --force-non-repository --force-overwrite "$@"
while read -r pkg; do apk info -e "$pkg" >/dev/null; done < ../packages
printf '%s\n' "$(recovery_msg recovery_services)"
world="$ROOTP/etc/apk/world"
if [ -f ../apk-world.snapshot ]; then
	awk 'FILENAME==ARGV[1] {pkg[$0]=1;next}
	     {name=$0; sub(/[@<>=~].*/, "", name)}
	     FILENAME==ARGV[2] {if (!(name in pkg)) print;next}
	     name in pkg' ../packages "$world" ../apk-world.snapshot > "$world.nightfall"
	mv "$world.nightfall" "$world"
fi
[ ! -f ../rpcd.pairing ] || cp ../rpcd.pairing "$ROOTP/etc/config/rpcd"
[ ! -f ../relay_names.pairing ] || cp ../relay_names.pairing "$ROOTP/etc/config/nightfall_relay_names"
if [ -z "$ROOTP" ]; then
	for svc in rpcd nightfall-collector nightfall-bot; do
		[ -x "/etc/init.d/$svc" ] || continue
		/etc/init.d/"$svc" restart
		/etc/init.d/"$svc" running
	done
fi
echo ROLLEDBACK > ../state.new
mv ../state.new ../state
printf '%s\n' "$(recovery_msg recovery_done)"
} 9>&-
ROLLBACK
	} > "$KIT/rollback.sh" && chmod 700 "$KIT/rollback.sh" || die "$(msg rollback_script)"
fi
state installing 65 "Сохраняю копию текущих файлов"

# --- runtime dependencies ---
if [ -z "$ROOT" ]; then ensure_base64; fi

# --- остановить сборщик и бота перед заменой файлов ---
if [ -z "$ROOT" ]; then
	if [ -x /etc/init.d/nightfall-collector ] && /etc/init.d/nightfall-collector stop; then
		STOPPED=1
	elif [ -x /etc/init.d/nightfall-collector ]; then
		die "$(msg stop_collector)"
	fi
	# procd stops asynchronously. Never signal unrelated or manually started processes.
	waited=0
	while :; do
		running=0
		for p in /proc/[0-9]*; do
			cmd=$( { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null )
			case "$cmd" in "/bin/sh /usr/libexec/nightfall-collector "*|"sh /usr/libexec/nightfall-collector "*|"/bin/sh /usr/libexec/nightfall-bot "*|"sh /usr/libexec/nightfall-bot "*|"/usr/sbin/nightfall-dns-observer "*) running=1; break ;; esac
		done
		[ "$running" = 1 ] || break
		[ "$waited" -lt 20 ] || die "$(msg services_busy)"
		sleep 1
		waited=$((waited + 1))
	done
fi

# --- копия заменяемых файлов, чтобы вернуть всё при сбое ---
sed 's|^\./||; /\/$/d; /^$/d' "$WORK/all.list" > "$WORK/files.list" || die "$(msg tar_list)"
: > "$WORK/exist.list"; : > "$WORK/added.list"
while IFS= read -r f; do
	if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then
		echo "$f" >> "$WORK/exist.list" || die "$(msg backup_list)"
	else
		echo "$f" >> "$WORK/added.list" || die "$(msg new_list)"
	fi
done < "$WORK/files.list"
if [ -s "$WORK/exist.list" ]; then
	tar -czf "$WORK/backup.tar.gz" -C "${ROOT:-/}" -T "$WORK/exist.list" 2>/dev/null ||
		die "$(msg backup_failed)"
fi

if [ -n "$MG_DIR" ]; then
	if [ "$RESUME" = 0 ]; then
		mg_save "$WORK/files.list" tar-files.list
		if [ -s "$WORK/backup.tar.gz" ]; then mg_save "$WORK/backup.tar.gz" previous.tar.gz; fi
		# Check overlay space again after staging the persistent copies.
		free_kb=$(df -k "$KIT" | awk 'END{print $4}')
		[ "$free_kb" -ge "$need_kb" ] || die "$(msg space_after_backup)"
		if [ "$ONEWAY" = 0 ]; then
			sha256sum "$KIT/tar-files.list" "$KIT/target-version" "$KIT/packages" "$KIT/apks/manifest" > "$KIT/backup.sha256" || die "$(msg manifest_failed)"
			for f in rpcd.pairing relay_names.pairing apk-world.snapshot; do
				[ ! -f "$KIT/$f" ] || sha256sum "$KIT/$f" >> "$KIT/backup.sha256" || die "$(msg manifest_failed)"
			done
		fi
		mg_set PREPARED
		sync || die "$(msg persist_kit)"
		mg_set MUTATING
		MUTATING=1
		sync || die "$(msg persist_state)"
	fi
	progress step_ready
	mg_journal "$(msg journal_mutating "$packaged_list")"
	if [ -n "$packaged_list" ]; then
		# Use the same transaction that was rehearsed. Verify registration
		# independently: apk del can succeed while a dependency remains.
		pkg_remove_failed=
		apk --no-network del $packaged_list > "$WORK/remove.log" 2>&1 || pkg_remove_failed=1
		still_reg= gone=
		for pkg in $packaged_list; do
			if nf_packaged "$pkg" || grep -Fxq "P:$pkg" "$apk_db"; then
				still_reg="$still_reg $pkg"
			else
				gone="$gone $pkg"
			fi
		done
		if [ -n "$pkg_remove_failed$still_reg" ] || [ ! -r "$apk_db" ]; then
			mg_journal "$(msg journal_removed "$gone" "$still_reg")"
			die "$(msg remove_failed "$gone" "$still_reg")"
		fi
	fi
	progress step_removed
	: > "$KIT/extracting" || die "$(msg write_tar_stage)"
	sync || die "$(msg persist_stage)"
else
	progress step_backup
fi

[ -n "$ROOT" ] && mkdir -p "$ROOT"
say "$(msg installing) $NEW…"
rollback() {
	# Удаляем все файлы, которых не было до обновления. Ошибка удаления
	# не должна скрываться: иначе новая версия может остаться частично.
	ROLLBACK_ERROR=0
	if [ -f "$WORK/added.list" ]; then
		while IFS= read -r f; do
			[ -n "$f" ] || continue
			case "$f" in /*|../*|*/../*|*/..) ROLLBACK_ERROR=1; continue ;; esac
			rm -f "$ROOT/$f" 2>/dev/null || ROLLBACK_ERROR=1
			if [ -e "$ROOT/$f" ] || [ -L "$ROOT/$f" ]; then ROLLBACK_ERROR=1; fi
		done < "$WORK/added.list"
	fi

	# Если старые файлы существовали, резервная копия обязательна.
	if [ -f "$WORK/backup.tar.gz" ]; then
		tar -xzf "$WORK/backup.tar.gz" -C "${ROOT:-/}" 2>/dev/null || ROLLBACK_ERROR=1
	elif [ -s "$WORK/exist.list" ]; then
		ROLLBACK_ERROR=1
	fi

	# Проверяем результат восстановления, а не только код возврата tar.
	if [ -f "$WORK/exist.list" ]; then
		while IFS= read -r f; do
			[ -n "$f" ] || continue
			if [ ! -e "$ROOT/$f" ] && [ ! -L "$ROOT/$f" ]; then ROLLBACK_ERROR=1; fi
		done < "$WORK/exist.list"
	fi
	[ "$ROLLBACK_ERROR" -eq 0 ]
}

{ # Parse the rest before extraction replaces the running nightfall-update.
state installing 75 "Устанавливаю версию $NEW"
if ! (umask 022; tar -xzf "$ARCH" -C "${ROOT:-/}") || [ "$(installed)" != "$NEW" ]; then
	[ -z "$MG_DIR" ] || die "$(msg extract_failed)"
	if rollback && [ "$(installed)" = "$OLD" ]; then
		[ -z "$ROOT" ] && /etc/init.d/nightfall-collector restart 2>/dev/null
		die "$(msg restored)" rolledback
	fi
	die "$(msg rollback_failed)" rollback_failed
fi
if [ "$keep_observer" = 1 ]; then
	cp -p "$KIT/native-observer" "$ROOT/$observer" && chmod 755 "$ROOT/$observer" ||
		die "$(msg restore_observer)"
fi
progress step_tar

# --- права и регистрация ---
while IFS= read -r f; do
	case "$f" in
		usr/libexec/nightfall-*|usr/libexec/rpcd/nightfall.relay.names|etc/init.d/nightfall-collector)
			[ -L "$ROOT/$f" ] || chmod 755 "$ROOT/$f" 2>/dev/null ;;
	esac
done < "$WORK/files.list"
# Repair local Telegram prerequisites after both fresh installs and updates.
# The helper is a no-op when Telegram notifications are disabled.
if [ -z "$ROOT" ] && [ -x /usr/libexec/nightfall-tg-provision ]; then
	if ! /usr/libexec/nightfall-tg-provision ensure; then
		say "$(msg telegram_setup)"
	fi
fi
chmod 644 "$ROOT"/etc/nightfall-prefs.json "$ROOT"/etc/nightfall-logo.json "$ROOT"/etc/nightfall-bg.json 2>/dev/null
rm -f "$ROOT/www/luci-static/resources/view/nightfall/sysauth.js"
if [ -z "$ROOT" ]; then
	COLLECTOR_DEFAULTS_OK=1
	COLLECTOR_DEFAULTS_STARTED=0
	for f in /etc/uci-defaults/30_luci-theme-nightfall /etc/uci-defaults/40_nightfall-collector /etc/uci-defaults/41_luci-i18n-nightfall-zh-cn; do
		[ -f "$f" ] || continue
		if sh "$f"; then
			[ "$f" != /etc/uci-defaults/40_nightfall-collector ] || COLLECTOR_DEFAULTS_STARTED=1
			rm -f "$f"
		else
			say "$(msg defaults_failed "$f")"
			[ "$f" != /etc/uci-defaults/40_nightfall-collector ] || COLLECTOR_DEFAULTS_OK=0
		fi
	done
	if [ "$ACTIVATE" = 1 ]; then
		uci set luci.main.mediaurlbase=/luci-static/nightfall
		uci commit luci
	fi
	rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache 2>/dev/null
	if [ "$COLLECTOR_DEFAULTS_OK" = 1 ]; then
		if [ "$COLLECTOR_DEFAULTS_STARTED" = 0 ]; then
			/etc/init.d/nightfall-collector restart 2>/dev/null || die "$(msg start_collector)"
		fi
	else
		die "$(msg setup_collector)"
	fi
fi

# --- итог: версия после установки ---
[ -n "$MG_DIR" ] || progress step_services
NOW=$(installed)
if [ "$NOW" != "$NEW" ]; then
	die "$(msg verify_version "${NOW:-$(msg unknown)}" "$NEW")"
fi
# --- миграция: восстановление пары Relay. Сбой здесь — ошибка, а не успех. ---
if [ "$pairing_snap" = 1 ]; then
	pairing_err=
	cp "$KIT/rpcd.pairing" "$ROOT/etc/config/rpcd" 2>/dev/null && chmod 600 "$ROOT/etc/config/rpcd" 2>/dev/null || pairing_err=rpcd
	if [ -f "$KIT/relay_names.pairing" ]; then
		cp "$KIT/relay_names.pairing" "$ROOT/etc/config/nightfall_relay_names" 2>/dev/null || pairing_err="$pairing_err relay_names"
	else
		rm -f "$ROOT/etc/config/nightfall_relay_names"
	fi
	if [ -z "$pairing_err" ] && [ -z "$ROOT" ]; then
		# restart, не reload: отозванные prerm сессии не должны пережить восстановление
		/etc/init.d/rpcd restart >/dev/null 2>&1 || pairing_err=rpc_restart
	fi
	# Верификация перед успехом: побайтовое совпадение со снапшотом, а не код возврата cp.
	if [ -z "$pairing_err" ]; then
		cmp -s "$KIT/rpcd.pairing" "$ROOT/etc/config/rpcd" 2>/dev/null || pairing_err=rpcd_mismatch
		if [ -f "$KIT/relay_names.pairing" ]; then
			cmp -s "$KIT/relay_names.pairing" "$ROOT/etc/config/nightfall_relay_names" 2>/dev/null || pairing_err="$pairing_err relay_mismatch"
		fi
	fi
	if [ -z "$pairing_err" ]; then
		mg_journal "$(msg journal_pairing)"
		state installing 98 "Миграция завершена, пара Relay восстановлена"
	else
		mg_journal "$(msg journal_pairing_failed "$pairing_err")"
		die "$(msg pairing_failed "$pairing_err")"
	fi
fi
# --- миграция: верификация служб перед рапортом об успехе ---
if [ -n "$MG_DIR" ] && [ -z "$ROOT" ]; then
	svc_missing=
	for svc in nightfall-collector nightfall-bot; do
		[ ! -x "/etc/init.d/$svc" ] || /etc/init.d/$svc running >/dev/null 2>&1 || svc_missing="$svc_missing $svc"
	done
	if [ -n "$svc_missing" ]; then
		mg_journal "$(msg journal_services "$svc_missing")"
		die "$(msg services_failed "$svc_missing")"
	fi
fi
STOPPED=0
if [ -z "$ROOT" ] && [ -z "$NF_NORELOAD" ] && [ "$pairing_snap" = 0 ]; then
	/etc/init.d/rpcd reload 2>/dev/null || /etc/init.d/rpcd restart 2>/dev/null || die "$(msg start_rpcd)"
fi
if [ -n "$MG_DIR" ]; then
	mg_set DONE
	MUTATING=0
	mg_journal "$(msg journal_done "$NOW")"
	say "$(msg journal)  $KIT/journal.log"
fi
progress step_final
say "────────────────────────────────────────────────────────"
state done 100 "Установлено: ${OLD:-—} -> $NOW"
say "✓ $(msg installed) $NOW${OLD:+ ($(msg previously) $OLD)}"
say "$(msg desktop)"
say "$(msg mobile)"
[ -z "$OLD" ] && say "$(msg choose_theme)"
exit 0
}
} 9>&-
