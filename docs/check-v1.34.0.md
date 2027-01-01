# Nightfall v1.34.0 · #373 / #374 / #375

[Русский](#русский) · [English](#english) · [简体中文](#简体中文) · [CHANGELOG](../CHANGELOG.md)

## Русский

Автотесты сравнивают штатные размеры плиток до и после переключения формы для каждого пресета с его собственным фоном. На обычной скорости WAN проверяется одна строка при широком запасном шрифте. Глубина январского сугроба проверяется отдельно от декабрьской и не зависит от даты запуска CI.

Для проверки материала откройте «Обзор → Сейчас» на фоне с заметными деталями и переключите штатную плитку на круг, овал и список. В светлом и тёмном Glass фон должен просвечивать через плитки, а в Android Material и при выключенном стекле оставаться непрозрачным. На том же фоне откройте обезличенный отчёт и мини-панель: проверьте подписи и кнопки также при принудительно противоположном тоне стекла. Наведите мышь на «Скопировать отчёт», затем перейдите к кнопкам клавишей Tab: надпись и обводка фокуса должны быть различимы.

В обоих пресетах Android откройте «Персонализация → Тема → Свой цвет» и замените штатный фиолетовый, например, на бирюзовый. Проверьте «Интернет» и «Трафик WAN» рядом с CPU: у всех 12 плиток один основной фон, акцент меняется в элементах интерфейса, предупреждения всё ещё отличаются по надписи и символу. В списке должен просвечивать общий контейнер, а не каждая строка по отдельности. В мобильном меню и персонализации подсвечена выбранная вкладка, не первые две по порядку.

На экране входа откройте шестерёнку и выберите другую компоновку: после ухода фокуса выбранная кнопка должна оставаться видимой без подсказки цветом. На узком экране проверьте вертикальные и перекидные часы, в том числе XL и 12-часовой формат: дата не перекрывает форму, шестерёнка доступна, кнопку входа можно достичь прокруткой. В светлом стекле проверьте подписи полей на очень тёмных обоях. Сбросьте параметры и сравните размер штатных часов. В широкой компоновке проверьте вход со сводкой слева и справа: пока запрос выполняется, само кольцо должно быть в центре экрана, а не в половине с формой. Пока запрос выполняется, проследите за полным оборотом: крутиться должен акцент, а не само кольцо вокруг центра. С отключённой анимацией кольцо должно оставаться видимым и неподвижным.

В «Персонализация → Вид» откройте «Вид вкладок» на телефоне и ПК. Нажмите стрелку, затем Escape: выбор не меняется. Откройте список снова, выберите «Линия», обновите страницу и проверьте, что выбор сохранился. Затем верните «Как у темы». Проверьте длинный список дневных тем и сравните открытое меню в «Стекле» и Android · Material. В Мониторе откройте «Приложения» и раскройте список устройств или периодов: дождитесь обновления статистики и проверьте, что список остаётся открыт, а фокус и выбор не сдвинулись.

**Не устанавливайте отозванные локальные ZIP test.1 и test.2.** Для уже установленной копии сначала [восстановите права](test-1.34.0-test.2.ru.md). [Порядок проверки test.3](test-1.34.0-test.3.ru.md).

Это план ручной проверки тестовой сборки. Перед началом [сохраните резервную копию](backup-restore.md), запишите версию OpenWrt, модель и текущую версию Nightfall. Для установки из APK сначала прочитайте [инструкцию по миграции](PACKAGED-INSTALLS.md). Для TAR распакуйте в отдельный каталог весь ZIP одного запуска CI. Возьмите SHA-256 файла `SHA256SUMS` из сводки именно этого запуска GitHub Actions (не из распакованного архива) и задайте его в `MANIFEST_SHA` для команд ниже. Сначала проверяются пять записей манифеста и обе подписи: TAR и установщика. Ключ одноразовый, не релизный; встроенный обновлятор сохраняет штатный ключ.

1. В отдельной папке на тестовом роутере проверьте архив и запустите установщик из того же ZIP по инструкции ниже. После повторного входа проверьте версию, историю, настройки и сопряжение ретранслятора.
2. На телефоне и ПК переключите «Южный берег» → Android · Material → Android 17 Glass. Проверьте оба тона, отключение стекла, возврат к прежней теме и переключение по расписанию. У панорамы не должно быть внешних запросов.
3. Для плиток «Сейчас» задайте список на телефоне и приборы на ПК. Сравните WAN и пинг на разных шкалах. Проверьте предпросмотр безопасного отчёта на отсутствие имён и адресов. Откройте подтверждение перезагрузки и отмените действие.
4. Измените фон входа шестерёнкой. В другом браузере он должен остаться прежним. Отключите сводку в общих настройках администратора и проверьте в приватном окне из LAN, что в HTML до входа нет имени устройства и показателей. Проверьте вход и восстановите исходную политику.
5. Проверьте отдельный переключатель восстановления связи с ботом. После перезагрузки страницы остальные уведомления должны сохранить свои значения.

Для отката к версии без защиты сводки понадобится режим «Только LAN». Он открывает сводку локальным посетителям. Если это неприемлемо, остановитесь. Не обходите отказ установщика. При сбое укажите шаг, версию, браузер и обезличенный результат.

## English

The matrix compares stock tile dimensions before and after shape switching with each preset’s own background. A normal WAN rate must fit on one line even with a wide fallback number face. The December and January snow depths are tested separately, independently of the CI runner’s calendar.

To check the material, open Overview → Now on a detailed wallpaper and switch from the stock tile to circle, oval and list. The background should show through in light and dark Glass, but not in Android Material or with glass disabled. Open the redacted report and mini-panel on the same wallpaper; check the text and buttons with a forced opposite glass tone too. Hover over Copy report, then reach the buttons with Tab: the label and focus ring must remain distinct.

For each Android preset, open Personalization → Theme → Custom color and change the default purple, e.g. to teal. Compare Internet and WAN traffic with CPU: the same base fill applies to all 12 tiles, the accent changes in interface elements, and warnings remain distinguishable by label and symbol. In list view the list itself owns the material, not the individual rows. In mobile navigation and Personalization, selection follows the active tab, not a fixed position.

On the sign-in page, open the gear, select a layout and move focus away: the choice must remain identifiable without relying on color. On a narrow viewport try stacked and flip clocks, including XL and 12-hour time. Check that the date clears the form and that the gear and submit button remain reachable, scrolling if needed. Put light Glass over a very dark wallpaper and read the field labels. Reset preferences and compare the stock clock size. Submit in a wide layout with the summary on either side: while the request is pending, the ring itself should be centered on the viewport, not on the form column. While the request is pending, watch a full turn: the accent should rotate in place, not move the ring around the center. With motion off the ring should remain visible and stationary.

Open Personalization → Appearance → Tab style on desktop and phone. Press an arrow, then Escape: the value should not change. Reopen, choose Line, reload and verify persistence, then restore the theme default. Try a long daytime-preset list and compare the open menu in Glass and Android Material. In Monitor → Apps, open the device or period list and wait for a statistics refresh. The list should stay open, with focus and selection unchanged.

**Do not install the withdrawn local test.1 and test.2 archives.** If already installed, repair the affected permissions before upgrading. See [the incident report](incident-tar-modes.ru.md) for affected SHA-256 values.

Manual checks for the test build. [Back up](backup-restore.en.md) and record the model, OpenWrt and Nightfall versions. For APK installs see [migration](PACKAGED-INSTALLS.en.md). For TAR, extract the complete ZIP from one CI run to a separate directory. Set `MANIFEST_SHA` below to the SHA-256 of `SHA256SUMS` shown in that exact GitHub Actions run summary, independently of the ZIP. Verify all five listed files and both signatures (TAR and installer). The key is disposable; the installed updater keeps its production key.

1. Run the commands below, sign back in and verify the version, history, settings and relay pairing.
2. On phone and desktop switch from Vice Coast to Android · Material and Android 17 Glass. Check both tones, glass off, restoring the original theme and scheduled transitions. The panorama should load locally.
3. Use a phone list and desktop instruments. Compare WAN and ping on separate scales. Check the safe report preview for names and addresses. Cancel the reboot confirmation.
4. Use the sign-in gear to change the background in one browser only. Disable the summary in shared admin settings. In a private LAN window check the pre-login HTML for absence of the device name and metrics. Sign in and restore the original policy.
5. Toggle the bot connection recovery notice and reload. Other notifications should retain their settings.

Downgrading to a build without summary protection requires LAN-only mode. This exposes the summary to LAN visitors. Stop if that is unacceptable. Respect installer safeguards. Report the step, build, browser and redacted result.

## 简体中文

测试使用各预设自己的背景，比对切换卡片形状前后的默认尺寸。即使数字使用较宽的备用字体，正常 WAN 速率也应在一行内显示。十二月与一月的积雪深度分别验证，不依赖 CI 的运行日期。

检查材质时，在细节明显的壁纸上打开「概览 → 当前状态」，将默认卡片依次切换为圆形、椭圆形和列表。浅色与深色玻璃模式应能透出背景，Android Material 或关闭玻璃时则应不透明。在同一壁纸上打开脱敏报告和迷你面板，强制指定相反的玻璃色调，检查文字和按钮是否仍然清晰。将鼠标悬停在「复制报告」上，再按 Tab 键依次聚焦按钮；按钮文字和焦点轮廓应清晰可辨。

在两种 Android 预设中分别打开「个性化 → 主题 → 自定义颜色」，将默认紫色改为青绿色等其他颜色。对照「互联网」、「WAN 流量」和 CPU：全部 12 张卡片应使用相同的基础填充，界面强调色应改变，告警仍通过文字和图标区分。列表模式下整张列表共用一层材质，行本身不另外叠加背景。移动端导航和个性化面板中，高亮随选中的标签页移动，而不是固定在前两个。

在登录页打开齿轮，选择不同布局并移开焦点：不依赖颜色也应能识别所选选项。在窄屏上测试堆叠与翻页时钟，包括超大尺寸和十二小时制；日期不得遮挡表单，齿轮和登录按钮应能正常使用，必要时可滚动页面。在深色壁纸上检查浅色玻璃表单的字段标签。重置设置并确认默认时钟尺寸。在宽布局中分别将概览放在左边和右边并登录；请求执行期间，圆环本身应居于整个可见区域中央，而非表单所在的一栏。 等待期间观察完整的一圈：只有圆环的强调色部分转动，圆环本身不应绕中心移动。关闭动画后，圆环应仍然可见且保持静止。

在桌面和手机上打开“个性化 → 外观 → 标签页样式”。先按方向键再按 Escape，原值不应改变。重新打开并选择“线条”，刷新后确认设置已保存，再恢复为跟随主题。滚动较长的白天主题列表，对比玻璃与 Android Material 菜单。 在“监视器 → 应用”中展开设备或时段列表并等待统计数据刷新；列表应保持展开，焦点和选项均不变。

**请勿安装已撤回的本地测试包 test.1 和 test.2。** 如已安装，请先修复权限，再升级。受影响的 SHA-256 值见[事件报告](incident-tar-modes.ru.md)。

测试版手动检查。先[备份](backup-restore.zh-CN.md)，记录机型、OpenWrt 和 Nightfall 版本。APK 用户请先阅读[迁移指南](PACKAGED-INSTALLS.zh-CN.md)。TAR 用户请将同一次 CI 运行的完整 ZIP 解压到单独目录。从此次 GitHub Actions 运行的摘要中独立获取 `SHA256SUMS` 的 SHA-256 值，并将其设置为下方的 `MANIFEST_SHA`，不要从 ZIP 内取得该值。请核对清单中的五个文件，并同时验证 TAR 包与安装程序的签名。测试密钥仅限本次构建，已安装的更新器仍使用正式发布密钥。

1. 运行下方命令，重新登录后核对版本、历史记录、设置和中继配对。
2. 在手机和电脑上依次切换南部海岸、Android · Material 和 Android 17 Glass。检查浅色与深色、关闭玻璃效果、恢复原主题及定时切换。全景图应从本地加载。
3. 手机上使用列表，电脑上使用仪表。用独立刻度对比 WAN 与延迟。确认安全报告预览不含名称和地址。打开重启确认框并取消。
4. 通过登录页齿轮更改背景，确认仅当前浏览器受影响。在管理员共享设置中禁用概览。使用局域网隐私窗口检查登录前 HTML 不含设备名称和指标。登录并恢复原策略。
5. 切换机器人连接恢复通知并刷新页面，其他通知设置应保持不变。

降级到不支持隐私策略的版本前需设置“仅限局域网”，这会向局域网访客显示概览。若无法接受，请停止降级。不要绕过安装保护。报告问题时请提供步骤、版本、浏览器及脱敏结果。

## SSH · TAR

```sh
[ -n "${MANIFEST_SHA:-}" ] &&
  printf '%s  SHA256SUMS\n' "$MANIFEST_SHA" | sha256sum -c - &&
  sha256sum -c SHA256SUMS &&
  usign -V -p test-signing.pub -m install-update.sh -x install-update.sh.sig &&
  usign -V -p test-signing.pub -m nightfall-root.tar.gz -x nightfall-root.tar.gz.sig &&
  sha256sum -c nightfall-root.tar.gz.sha256 &&
  sh ./install-update.sh --file ./nightfall-root.tar.gz
```
