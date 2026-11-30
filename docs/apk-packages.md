# APK-пакеты Nightfall для OpenWrt 25.12+

> **Статус:** экспериментальная сборка и ручная установка с локальных файлов. Публичного APK-репозитория, подписанного индекса `packages.adb` и автоматического APK-обновления пока нет. Для обычной установки и обновления используйте подписанный TAR.GZ.

## Что собирается

Workflow `.github/workflows/apk-build.yml` использует официальный SDK OpenWrt 25.12.6 для `mediatek/filogic` — платформы эталонного Cudy WR3000U v1.

Ожидаемый набор:

1. `luci-theme-nightfall` — тема.
2. `luci-app-nightfall-monitor` — монитор ресурсов и backend.
3. `luci-i18n-nightfall-zh-cn` — перевод темы на упрощённый китайский.
4. `luci-i18n-nightfall-monitor-zh-cn` — перевод монитора на упрощённый китайский.

Имена языковых пакетов следуют правилам генерации пакетов LuCI из каталога `po/zh_Hans`. В сборке также проверяются наличие пакетов, читаемость APK v3 metadata и SHA256 файлов.

Пакеты Nightfall состоят из CSS, JavaScript, ucode, LuCI-шаблонов и shell-скриптов. Монитор явно задаёт `LUCI_PKGARCH:=all`; сборка через один SDK служит эталонной проверкой для OpenWrt 25.12.6, но не заменяет проверку установки на конкретном устройстве.

## Где получить тестовые APK

1. Открой [GitHub Actions → OpenWrt APK package build](https://github.com/Nikolai752/nightfall-openwrt/actions/workflows/apk-build.yml).
2. Выбери запуск на нужной тестовой ветке. Скачивать нужно только запуск со статусом **Success**.
3. В разделе **Artifacts** скачай архив `nightfall-apk-openwrt-25.12.6-mediatek-filogic`.
4. Распакуй ZIP на компьютере. Внутри должны быть четыре APK-файла, `SHA256SUMS` и `apk-metadata.txt`.

Если запуск завершился ошибкой или артефакта нет, APK ещё не готовы к установке. Не используй архивы из старых неуспешных запусков.

## Чистая установка APK

**Условия:** чистая тестовая система OpenWrt 25.12 или новее с APK v3. Не устанавливай APK поверх Nightfall, который ранее был установлен скриптом `install-update.sh` из TAR.GZ.

Сначала на компьютере проверь контрольные суммы:

~~~sh
sha256sum -c SHA256SUMS
~~~

Подготовь папку на роутере и скопируй файлы:

~~~sh
ssh root@192.168.1.1 'mkdir -p /tmp/nightfall-apk'
scp ./*.apk SHA256SUMS root@192.168.1.1:/tmp/nightfall-apk/
~~~

Подключись к роутеру и установи пакеты:

~~~sh
ssh root@192.168.1.1
cd /tmp/nightfall-apk
sha256sum -c SHA256SUMS
apk --print-arch
apk update
apk add --allow-untrusted \
  ./luci-theme-nightfall-*.apk \
  ./luci-app-nightfall-monitor-*.apk \
  ./luci-i18n-nightfall-zh-cn-*.apk \
  ./luci-i18n-nightfall-monitor-zh-cn-*.apk
~~~

Два последних файла — опциональные языковые пакеты. Если китайский перевод не нужен, их можно не указывать.

После установки:

~~~sh
apk list -I | grep -E 'luci-(theme-nightfall|app-nightfall-monitor|i18n-nightfall)'
/etc/init.d/nightfall-collector status
~~~

Затем выйди из LuCI и войди снова. Выбери **System → System → Language and Style → Nightfall**. Для упрощённого китайского выбери **简体中文 (Simplified Chinese)**. Если меню не обновилось, выполни:

~~~sh
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
/etc/init.d/rpcd reload
~~~

и снова войди в LuCI.

`--allow-untrusted` нужен потому, что локальные тестовые APK пока не опубликованы в доверенном подписанном репозитории. Проверка `SHA256SUMS` обязательна, но она не заменяет будущую проверку подписи APK-индекса.

## Обновление тестовой APK-установки

1. Скачай артефакт из нового успешного запуска workflow.
2. Распакуй его в отдельную папку на компьютере.
3. Проверь `SHA256SUMS`.
4. Скопируй APK на роутер, как в разделе выше.
5. На роутере проверь суммы и обнови только пакеты Nightfall:

~~~sh
cd /tmp/nightfall-apk
sha256sum -c SHA256SUMS
apk add --allow-untrusted --upgrade \
  ./luci-theme-nightfall-*.apk \
  ./luci-app-nightfall-monitor-*.apk \
  ./luci-i18n-nightfall-zh-cn-*.apk \
  ./luci-i18n-nightfall-monitor-zh-cn-*.apk
~~~

Не запускай общий `apk upgrade` ради обновления Nightfall: он может затронуть системные пакеты OpenWrt. Этот тестовый сценарий обновляет только явно перечисленные пакеты Nightfall.

## Удаление тестовой APK-установки

Перед удалением создай резервную копию Nightfall через LuCI, Telegram или командой `/usr/libexec/nightfall-backup create`. Переключи LuCI на установленную стандартную тему — обычно Bootstrap — до удаления Nightfall.

~~~sh
/etc/init.d/nightfall-collector stop 2>/dev/null || true
/etc/init.d/nightfall-collector disable 2>/dev/null || true
uci set luci.main.mediaurlbase='/luci-static/bootstrap'
uci commit luci
apk del \
  luci-i18n-nightfall-zh-cn \
  luci-i18n-nightfall-monitor-zh-cn \
  luci-app-nightfall-monitor \
  luci-theme-nightfall
rm -rf /tmp/luci-indexcache* /tmp/luci-modulecache
/etc/init.d/rpcd reload
~~~

После удаления проверь пользовательские данные в `/etc/nightfall-*` и папку постоянной истории. Удаление APK-пакетов не является командой полного стирания данных. Не удаляй эти файлы вручную, пока не проверил резервную копию.

Для APK-установки не используй `uninstall.sh`: этот скрипт предназначен для legacy TAR.GZ-файлов и не удаляет записи из базы APK. Для TAR.GZ-установки используй обычную инструкцию удаления в [README](../README.md#удаление).

## Что пока не поддерживается

- Установка APK поверх старой TAR.GZ-установки.
- Автоматическая миграция TAR.GZ → APK.
- Обновление APK через кнопку LuCI или Telegram Bot.
- Публичный APK feed и `packages.adb`.
- Подпись и автоматическая проверка доверенного APK-индекса на роутере.

Существующий `install-update.sh`, обновление из LuCI и Telegram Bot остаются на подписанном `nightfall-root.tar.gz`. Настройки, история, USB-хранилище, Telegram и проверенный маршрут `steer:zm_vpn2` не переводятся под APK автоматически.

## Следующие этапы

1. Добиться успешной и повторяемой сборки четырёх пакетов.
2. Проверить метаданные, версии, архитектуру, зависимости и содержимое пакетов.
3. Проверить чистую установку, выборочное обновление и удаление на Cudy WR3000U v1.
4. Подготовить отдельный ключ и подписанный APK-индекс.
5. Опубликовать тестовый feed.
6. Отдельно спроектировать миграцию legacy TAR.GZ с проверкой владения файлами, резервированием и откатом.

До прохождения этих этапов TAR.GZ остаётся основным поддерживаемым способом установки и обновления.

См. [план миграции](apk-migration.md) и [официальную документацию OpenWrt по APK](https://openwrt.org/docs/guide-user/additional-software/apk).
