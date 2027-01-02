## v1.34.0 · Новые темы, графики и приватность экрана входа

- **Обзор и навигация.** «Время с последнего замера» поясняет подпись на плитках. В штатных карточках с включённой подписью место под неё и реальные приборы сохраняется при изменении времени или отсутствии данных; без подписи исходные размеры прежние. Понятнее названы фильтр, быстрые действия и графики; в свёрнутом меню избранные страницы теперь обозначены своими значками вместо номеров. «Линия» и «Сегменты» следуют стилю темы. В «Списке» у каждого показателя есть строка со значком; мини-график отображается только для показателей с историей.

- **Фигурные плитки и материалы.** У фигурных плиток «Сейчас» в стеклянных стилях одна кромка вместо двойной полосы; клавиатурный фокус сохранён. Android 17 Glass получил более прозрачные панели и вложенный WAN, светлый «Южный берег» — розово-сиреневые карточки. Android · Material и тёмный «Южный берег» сохраняют прежнюю заливку. Стандартные панели Android реагируют на скругление, а собственные контуры фигур не меняются.
- **Дополнительные графики.** Шесть отдельных переключателей добавляют подходящие виды в подробности карточек, не заменяя основной график. По умолчанию они выключены; прежний выбор специального вида сохраняется как отдельный переключатель.
- **Вход и движение.** Карточка входа не сжимается до стандартной при отправке широкой формы. Отдельная плитка календаря показывает дату один раз по местному времени браузера. Выбор темы Android сохраняет текущую настройку анимации, а не выключает движение сезонов. На экране входа шесть кнопок сезонов имеют одинаковый размер; снег следует контуру карточек и сходит на нет по краям широкой формы. Секунды можно включить отдельно для любого циферблата, не меняя его; по умолчанию они не добавляются.

- **Выбор настроек.** Списки Nightfall, например «Вид вкладок», открываются в стиле текущей темы. Выбранный вариант отмечен галочкой отдельно от фокуса. Стрелки перемещают фокус, Enter применяет выбор, Escape отменяет его. Если браузер не поддерживает такие списки, работают штатные. Повторное включение возраста замера больше не меняет порядок строк в карточке прибора. В Мониторе открытый список устройств или периодов больше не теряет фокус при обновлении статистики.

- **Экран входа.** Пользовательские часы и дата больше не накладываются на форму; на низком экране до кнопки входа можно прокрутить. Исправлена читаемость светлой стеклянной формы на тёмных обоях. В шестерёнке выбранный вариант теперь отмечен отдельным контуром даже после ухода фокуса. Размер штатных часов и политика показа данных не менялись. При отправке формы кольцо ожидания теперь по центру всего экрана, независимо от стороны формы.
- В Android · Material и Android 17 Glass все 12 показателей используют одну базовую поверхность: у «Интернета» и «Трафика WAN» больше нет обязательной отдельной заливки. Пользовательский акцент и цвета состояний сохраняются.
- Стекло на карте устройств больше не перекрывают сплошные карточки. В Android 17 Glass это также касается групп каталога, блоков подробностей и вложенных карточек показателей Монитора ресурсов. Системное уменьшение прозрачности сохраняет сплошную поверхность у штатных и фигурных карточек «Сейчас». На узком экране у WAN-прибора в форме цветка переносится подпись, а у температуры в форме цветка, звезды или гальки помещаются название и метка состояния, в том числе рядом с возрастом замера. При широких системных шрифтах подписи WAN, температуры и потерь пакетов, а также пороговые штрихи приборов не пересекают контур. Android 17 Glass использует единые контрастные цвета текста в штатных секциях, Мониторе и карточках устройств.
- В «Обзоре → Сейчас» фигурные плитки больше не закрывают фон белой или чёрной заливкой. «Список» рисует один слой материала вместо двух. Отчёт и всплывающая мини-панель используют оформление выбранной темы; отчёт открывается по центру. Подписи и кнопки в этих двух окнах остаются читаемыми на светлых и тёмных обоях, в том числе при принудительном тоне стекла. В настольном Android 17 Glass заголовок графика больше не накладывает второй слой стекла: при прокрутке текст графика остаётся ниже заголовка.

- 12 форм плиток «Сейчас», три представления (тренды, приборы, список) и независимый вид телефона. Новые формы включают круг, овал, капсулу и органические контуры; зимняя шапка следует форме. Группы показателей (сеть, ресурсы, система), карта долей только показанных клиентов за сутки, фильтр «Требует внимания» и время с последнего замера, компактные индикаторы в заголовке (телефон отдельно), состав быстрых действий Обзора (4 штатных + QR/табло) и вертикального меню Монитора (8 штатных), безопасный отчёт с предпросмотром без имён, адресов и исходного JSON. Всё опционально; исходное отображение и подтверждения опасных команд сохранены.
- Опциональные стили дня и ночи, акцент из палитры фона, отдельная непрозрачность меню и карточек, вид вкладок и контрастные метки состояния. Добавлены локальные избранные страницы, временная пауза декора и управление весенними лепестками/осенними листьями. Старые профили сохраняют привычный вид.
- **Персонализация экрана входа.** Шестерёнка, независимые стили и компоновки, десять видов часов и карточек, часовые пояса, календарь, размер и акцент, настройки фона, фото и интенсивности анимации. Штатные поля входа, сохранение имени пользователя и размеры часов по умолчанию не изменены; локальные настройки не перезаписывают общую персонализацию.
- **Приватность до авторизации.** Настраиваемая серверная политика LAN-only/отключено, отдельные общие значения оформления с проверкой ACL и явным сохранением. При отключении или повреждённой политике сервер не отдаёт системное имя, модель и показатели. При первом явном сохранении LAN имя и модель также ограничиваются LAN; старое поведение до сохранения совместимо. Общий заголовок и приветствие остаются публичным текстом. Файл политики входит в резервную копию sysupgrade, но не входит в обычный архив Монитора и не меняется при его восстановлении; обычное удаление темы сохраняет файл.
- **Защита отката и движения.** Подписанный установщик останавливает несовместимый откат при отключённой либо повреждённой политике до остановки служб; для намеренного отката сначала явно сохраните LAN-only, повреждённую политику восстановите из sysupgrade-копии. Динамическое системное сокращение движений останавливает активный фон. Проверки выполнены в изолированных браузерах и нативном тестовом окружении; физический роутер не изменялся.
- Графики: восемь дополнительных видов и семь палитр; выбранный и предыдущий равный интервал, отметки событий, независимые шкалы WAN/пинг. Специализированные графики только для подходящих показателей, без дополнительного опроса.

- Единые контурные SVG-значки обозначают состояния и раскрытия в «Обзоре», «Устройствах», Мониторе и персонализации. Состояние различается по символу и тексту, а не только по цвету; сохраняются клавиатурное управление и режим высокого контраста.
- Карточки не подставляют ноль или зелёную норму вместо отсутствующего измерения. Если первый запрос статистики не удался, карточки пробуют снова без перезагрузки страницы. Настоящий ноль сохраняется; старые измерения графика отмечены временем замера. При повреждении локальных настроек часы и штатная форма входа остаются доступны. Длинные значения, давность замера и показания вентилятора помещаются в фигурных карточках; штатное оформление не меняется. Во время сохранения общих настроек входа редактор показывает ход запроса; при отсутствии ответа снимает блокировку и оставляет черновик, не повторяя запись сам.
- Индикатор связи и отметки порогов остаются внутри фигурной карточки даже на предельных значениях. В системном режиме высокой контрастности заполнение шкалы приборов больше не сливается с фоном. В истории пропуски не затирают достоверные поля дубликата; ошибочный ответ сборщика не выдаётся за измерение.
- На штатной плитке WAN единицы скорости больше не обрезаются. Обычная скорость в Android Material помещается в одну строку даже с широким системным шрифтом, без уменьшения самих цифр. В окне «Wi-Fi клиенты» цвет полосы соответствует качеству сигнала: сильный сигнал больше не помечается красным.

- **Защита системных каталогов.** Новый TAR содержит только файлы и ссылки. Установщик проверяет права каталогов в старых архивах до распаковки. Локальные сборки test.1 и test.2 отозваны.
- **Доступность входа.** Если при открытии экрана входа нет связи с ubus, Nightfall возвращает HTTP 503 с кратким объяснением без формы пароля, данных устройства и трассировки.
- **Telegram.** В «Telegram → Уведомления» появился независимый переключатель сообщений о восстановлении получения команд после сбоя связи. По умолчанию включён, в том числе при обновлении. Отключение не затрагивает перезагрузки, другие предупреждения, обработку команд и диагностику.
- **Южный берег.** Новый пресет Liquid Glass с локальной панорамой побережья. Фон можно выбрать отдельно для интерфейса и экрана входа. Для загрузки рисунка интернет не нужен.
- **Новые пресеты Android.** «Android · Material» и «Android 17 Glass» в духе Material 3 Expressive; прежние 30 пресетов сохранены (33 всего). Они используют тональные поверхности, кнопки-капсулы, собственное оформление значков, локальную акцентную палитру с четырьмя уровнями насыщенности и светлый/тёмный режим.
- **Стекло Android.** Реальное размытие (26 px по умолчанию), регулируемая плотность и оттенок; без стекла поверхности непрозрачны. Это независимый от Liquid Glass материал, а не системная интеграция с Android или изменение пользовательских данных.
- **Интерфейс LuCI.** Адаптивные штатные таблицы и формы, меню сохранения, диалоги и возврат клавиатурного фокуса при закрытии; существующие функции и сценарии применения не изменены.

### English

## v1.34.0 · New themes, charts and sign-in privacy

- **Overview and navigation.** “Time since the last reading” explains the timestamp on tiles. With that label enabled, stock cards keep their layout as the time changes or readings become unavailable; the original layout is retained when it is off. Filter, action and chart settings now say what they do. Collapsed shortcuts use page icons instead of numbers. Underline and Segments follow the current theme. List view shows one row per reading, with a theme icon and a mini chart only for readings that have history.

- **Shaped tiles and materials.** Glass Now tiles use one contour rather than a double line; keyboard focus remains visible. Android 17 Glass panels and the native WAN box show more of the backdrop. Light Vice Coast uses rose-lilac cards; Android · Material and dark Vice Coast retain their previous fills. Android’s standard panels respond to corner settings; custom tile outlines keep their shape.
- **Additional charts.** Six separate switches add appropriate views to card details without replacing the main chart. All start off; an existing specialty selection is migrated to its own switch.
- **Sign-in and motion.** Submitting a wide sign-in form no longer shrinks the card to its default size. The separate calendar tile shows the date once, in the chosen time zone. Choosing an Android preset preserves the current motion setting rather than disabling the live seasons. The six sign-in season buttons are equal in size; snow follows rounded card edges and tapers off on wide sign-in forms. Optional seconds work with every clock face without changing the selected face and are off by default.

- **Settings menus.** Nightfall selectors such as Tab style now open in the current theme. A check mark identifies the selected option independently of focus. Arrows move focus, Enter applies, and Escape cancels. Browsers without popover support retain native selects. Turning the time-since-last-reading label back on no longer reorders the rows of an instrument tile. In the Monitor, an open device or period selector keeps its focus when the statistics refresh.

- **Sign-in.** Custom clocks and dates no longer overlap the form, and the submit button stays reachable by scrolling on short screens. Light Glass labels remain readable against dark wallpaper. A separate outline marks the selected gear option after focus moves away. The stock clock size and data visibility policy are unchanged. The sign-in progress ring now centers on the viewport, regardless of which side holds the form.
- All 12 Now metrics share a base surface in Android · Material and Android 17 Glass; Internet and WAN traffic no longer have a forced accent fill. User accents and status colors are preserved.
- Device map cards no longer hide the glass surface. In Android 17 Glass this also covers catalog groups, detail cards and nested metric cards in Resource Monitor. The system’s reduced-transparency preference keeps both stock and shaped Now cards solid. On narrow screens the flower-shaped WAN instrument wraps its caption, and flower/star/pebble temperature cards fit their title and status badge, including when the measurement age is shown. WAN, temperature and packet-loss labels and instrument threshold marks stay inside their contours with wider system fonts. Android 17 Glass uses consistent high-contrast text in native sections, Resource Monitor and device cards.
- In Overview → Now, shaped tiles no longer cover the background with white or black. List view uses one material surface, and the diagnostic report and mini-panel flyout follow the active theme. The report opens in the center. Text and buttons in both panels remain readable over light and dark wallpapers, including when a glass tone is forced. In desktop Android 17 Glass the chart header no longer paints a second glass layer; chart content scrolls below the header.

- 12 Current tile shapes, three presentations (trends, instruments, list), and an independent phone appearance. New shapes include circles, ovals, capsules and organic outlines; winter snow caps follow their outlines. Metric groups (network, resources, system), shares among displayed clients only for the day, a Needs attention filter and the time since the last reading, compact header indicators (phone separately), customization of Overview actions (four standard plus QR/board) and the separate vertical Monitor menu (eight standard actions), safe report preview without names, addresses or raw JSON. All optional; original display and dangerous-action confirmations are preserved.
- Optional day/night styles, accents from built-in background palettes, separate menu/card opacity, tab styles and high-contrast status labels. Added browser-local favorite pages, temporary decoration pause and spring/autumn particle controls; existing profiles keep their original appearance.
- **Sign-in customization.** Page gear, independent styles and layouts, ten clock and card appearances, time zones, calendar, size and accent, background/photo controls and animation intensity. Existing sign-in fields, username remembering and default clock sizes remain unchanged; local choices do not overwrite shared theme preferences.
- **Pre-sign-in privacy.** Configurable server-side LAN-only/disabled policy, separate shared visual defaults with ACL validation and explicit saving. Disabled or damaged policy omits the system hostname, model and metrics. The first explicit LAN-only save also limits hostname and model to LAN, while preserving legacy behavior before saving. Shared title and greeting remain public text. The policy file is included in sysupgrade backups, but not ordinary Monitor backups, whose restore does not change it; normal uninstall keeps the file.
- **Downgrade and motion safeguards.** The signed installer stops an incompatible downgrade under a disabled or damaged policy before stopping services; for an intentional downgrade, explicitly save LAN-only first and restore damaged policy from sysupgrade backup. Dynamic system reduced-motion changes stop the active background. Tested with isolated browsers and native fixtures; no physical router was changed.
- Charts: eight additional views, seven palettes, selected and previous equal interval analysis, event markers and independent WAN/ping axes. Specialized charts apply only to suitable metrics, without additional polling.

- Consistent outline SVG icons indicate status and disclosure in Overview, Devices, Resource Monitor and Personalization. Status remains distinguishable by glyph and text, not color alone; keyboard operation and high-contrast mode are retained.
- Cards do not turn a missing measurement into zero or a healthy status. A failed first statistics request now retries without reloading the page. A measured zero is preserved, and historical chart samples show their observation time. Damaged local preferences no longer prevent the clock or native sign-in form from loading. Long values, elapsed-time labels and fan readings fit inside custom-shaped tiles without changing the stock layout. The global sign-in editor shows when a save is pending; if the server never responds, it unlocks and keeps the draft without resending the write.
- Connection and threshold markers stay inside custom-shaped cards even at the ends of the scale. Instrument bars remain distinct from their tracks in system forced-colors mode. In chart history, missing fields in duplicate samples no longer erase valid values; failed collector replies are not displayed as measurements.
- The stock WAN tile shows the full speed unit. Ordinary rates in Android Material fit on one line even with wider system fonts, without shrinking the number. In Wi-Fi client details, bar colors now follow signal quality: a strong signal is no longer marked red.

- **System directory permissions.** New TARs contain only files and links. The installer checks directory permissions in legacy archives before extraction. Local builds test.1 and test.2 have been withdrawn.
- **Sign-in availability.** If LuCI cannot connect to ubus when opening the sign-in page, Nightfall returns HTTP 503 with a short explanation and no password form, device information or stack trace.
- **Telegram.** Telegram → Notifications now has an independent switch for command-reception recovery notices after a connection outage. Enabled by default, including upgrades. Muting leaves reboot alerts, other warnings, command processing and diagnostics unchanged.
- **Vice Coast.** A new Liquid Glass preset with a bundled coastal panorama. The wallpaper also works independently on the dashboard and sign-in page, even offline.
- **New Android presets.** Android · Material and Android 17 Glass inspired by Material 3 Expressive; the previous 30 presets are retained (33 total). Tonal surfaces, pill controls, dedicated icon treatment, local accent palette with four colour-intensity levels and light/dark modes.
- **Android Glass.** Real blur (26 px by default), adjustable density and tone; surfaces are opaque when glass is off. This is independent of Liquid Glass, not Android system integration or a change to user data.
- **LuCI interface.** Responsive stock tables and forms, save menu, dialogs and keyboard focus return on close; existing features and apply workflows are unchanged.

### 中文

## v1.34.0 · 新主题、图表与登录隐私

- **概览和导航。**“距上次测量的时间”说明卡片显示的时间。启用该标签时，默认卡片在时间变化或没有有效测量值时保持原布局；关闭后保留原始尺寸。筛选、操作和图表设置的名称更清楚。折叠的快捷入口使用页面图标代替序号，下划线和分段标签随当前主题显示。列表中每个指标独占一行，使用主题图标；只有带有历史趋势的指标才显示迷你图表。

- **异形卡片与材质。** 玻璃风格的「当前状态」卡片仅绘制一层轮廓，不再出现双线；键盘焦点仍清晰可见。Android 17 Glass 的面板与内嵌 WAN 区块可透出更多背景；浅色「南部海岸」采用玫瑰淡紫色。Android · Material 和深色「南部海岸」保留原有填充。 Android 的标准面板会响应圆角设置，自定义磁贴轮廓则保持原样。
- **附加图表。** 六个独立开关仅在适用的指标详情中添加视图，不会替换主图表。默认全部关闭，旧配置中选定的附加图表会自动迁移到相应开关。
- **登录与动态效果。** 提交宽版登录表单时卡片不会缩回默认尺寸。独立日历卡片仅显示一次浏览器当地时区的日期。选择 Android 预设会保留当前动画设置，不会关闭季节动画。 登录界面的六个季节按钮大小一致；积雪贴合卡片的圆角边缘，在宽版登录表单的两端逐渐变薄。 每种表盘都可单独开启秒数，无需切换表盘，默认不额外显示。

- **设置菜单。** Nightfall 的单选列表（如标签页样式）现在沿用当前主题。勾号标识已选项，与焦点分开。方向键移动焦点，Enter 确认，Escape 取消。不支持弹出层的浏览器仍使用原生控件。重新显示采样时间后，仪表卡片不会改变行顺序。 在监视器中，统计数据刷新时，已展开的设备或时段列表不会丢失焦点。

- **登录页。** 自定义时钟和日期不再与表单重叠；在较矮的屏幕上可以滚动至登录按钮。改善了深色壁纸上浅色玻璃表单的文字可读性。齿轮菜单中的已选项在移开焦点后仍保留独立轮廓。默认时钟尺寸和数据可见性策略不变。提交表单时，等待圆环始终位于整个可见区域的中心，不再偏向左侧或右侧表单。
- Android · Material 与 Android 17 Glass 的 12 项指标使用相同的基础材质；「互联网」和「WAN 流量」不再强制使用单独的强调色背景。保留用户强调色和状态颜色。
- 设备地图上的卡片不再遮挡玻璃材质；在 Android 17 Glass 中，设备目录分组、详情卡片和资源监控中的嵌套指标卡片也采用了这一处理。开启系统的“降低透明度”后，默认和异形「当前状态」卡片都保持不透明。窄屏下，花形 WAN 仪表的说明能正确换行，花形、星形和卵石形温度卡片不会再截断标题或状态标签，即使同时显示测量数据的新旧程度也是如此。采用较宽的系统字体时，WAN、温度和丢包率标签以及仪表阈值标记均不会超出轮廓。Android 17 Glass 的原生区块、资源监控和设备卡片使用一致的高对比度文字颜色。
- 在「概览 → 当前状态」中，异形卡片不再用白色或黑色遮住背景。列表只绘制一层背景材质，诊断报告和迷你面板弹窗使用当前主题样式；报告居中显示。两个面板中的文字和按钮在浅色或深色壁纸上均保持清晰，包括强制指定玻璃色调时。桌面 Android 17 Glass 的图表标题不再叠加第二层玻璃，图表内容在标题下方滚动。

- 12 种当前状态卡片形状、三种显示方式（趋势、仪表、列表）及独立手机外观。新增圆形、椭圆、胶囊和有机轮廓；冬季积雪沿卡片轮廓分布。网络、资源、系统指标分组，仅显示列出的客户端当日流量份额，“需要关注”筛选项和距上次测量的时间，紧凑标题指标（手机单独设置），概览快捷动作（四个原有动作及二维码/仪表板）和资源监控垂直菜单（八个原有动作）可分别定制，安全报告预览不包含名称、地址或原始 JSON。所有新功能均为可选，原有外观和危险操作确认保持不变。
- 新增可选的日夜样式、内置背景配色强调色、菜单与卡片独立不透明度、标签页样式和高对比度状态标签。新增浏览器本地收藏、临时暂停背景以及春季花瓣和秋季落叶控制。旧配置的默认外观保持不变。
- **登录页面个性化。** 登录页齿轮按钮、独立样式和布局、十种时钟与卡片外观、时区、日历、尺寸与强调色、背景/照片控制和动画强度。原有登录字段、记住用户名及默认时钟尺寸不变；本地选择不会覆盖共享主题偏好。
- **登录前隐私。** 可配置服务器端仅本地网络/禁用概览策略，并通过 ACL 验证和明确保存独立共享外观。禁用或损坏的策略不发送系统主机名、型号和指标。首次明确保存仅本地网络后，主机名和型号也仅在本地网络可见；保存前沿用旧行为。共享标题及问候语仍是公开文字。策略文件包含在 sysupgrade 备份中，但不包含在普通资源监控备份中，恢复该备份不会更改策略；普通卸载也保留此文件。
- **降级保护与动态效果。** 在禁用或损坏的策略下，签名安装器在停止服务前拒绝不兼容的降级；如需有意降级，先明确保存仅本地网络，损坏的策略需从 sysupgrade 备份恢复。系统动态切换减少动态效果时，活动背景停止。已在隔离浏览器和原生测试环境验证，未修改实体路由器。
- 图表：新增八种视图、七种配色、选定区间及上一等长区间的分析、事件标记和独立 WAN/延迟刻度；仅适用于相应指标，无新增轮询。
- 概览、设备、资源监控和个性化使用统一的线框 SVG 状态及展开图标。状态可通过图形和文字区分，不仅依赖颜色；保留键盘操作和高对比度模式。
- 指标缺失时，卡片不会将其显示为零或正常。首次统计请求失败后，卡片会自动重试，无需刷新页面。实际测量到的零值会保留；历史图表会标明采样时间。本地设置损坏也不会妨碍时钟和原生登录表单加载。异形卡片可以完整显示长数值、采样时间和风扇读数；默认卡片的布局保持不变。全局登录编辑器会显示保存中的状态；服务器未响应时会解除锁定并保留草稿，不会自动重发写入。
- 即使数值达到量程边界，连接指示点和阈值标记也保持在异形卡片内。在系统强制颜色模式下，仪表条的填充部分不再与背景融为一色。历史记录中，重复样本的缺失字段不会覆盖有效值；采集失败的响应不会被当作测量结果。
- 默认 WAN 卡片完整显示速率单位。即使系统字体较宽，Android Material 的常用速率也能在一行内显示，不会缩小数字。Wi-Fi 客户端详情中的信号条颜色现在与信号质量一致，强信号不再显示为红色。
- **保护系统目录权限。** 新 TAR 包只包含文件和链接。安装程序在解包前检查旧归档的目录权限。本地测试包 test.1 和 test.2 已撤回。
- **登录可用性。** 打开登录页时若 LuCI 无法连接到 ubus，Nightfall 将返回 HTTP 503 和简短说明，不显示密码表单、设备信息或调用堆栈。
- **Telegram。** 在“Telegram → 通知”中新增独立开关，用于控制命令接收在连接中断后恢复时的通知。默认启用，升级后亦然。关闭不会影响重启提醒、其他告警、命令处理或诊断。
- **南部海岸 (Vice Coast)。** 新增 Liquid Glass 预设，内置海岸全景图。可在界面和登录页单独选择该背景，无需联网。
- **Android 新预设。** 新增受 Material 3 Expressive 启发的 Android · Material 和 Android 17 Glass，保留原有 30 种预设（共 33 种）。提供色调表面、胶囊形控件、独立图标样式、本地强调色与四档色彩强度，以及浅色/深色模式。
- **Android Glass。** 真正的背景模糊（默认 26 px），可调密度与色调；关闭玻璃效果时使用不透明表面。独立于 Liquid Glass，不涉及 Android 系统集成，也不修改用户数据。
- **LuCI 界面。** 改善原生表格、表单、保存菜单和对话框的响应式表现，关闭时恢复键盘焦点；原有功能与应用设置流程保持不变。

## v1.33.7 · Журнал роутера, значки тем и стриминг Яндекса

- **Журнал.** В «Мониторе ресурсов → Журнал» нажмите запись: на широком экране подробности открываются справа, на узком — под строкой. Закройте их повторным нажатием, крестиком или клавишей Esc. Автообновление и копирование через HTTP не уводят фокус; копирование и CSV сохраняют отдельные исходные записи, даже когда повторы сгруппированы.
- **DNS Observer.** Штатный запуск, путь к карте и итоговые счётчики больше не выглядят как ошибки: в системном журнале это `daemon.info`. Если сборщик не нашёл интерфейс LAN, это `daemon.warn`; настоящие ошибки запуска остаются `daemon.err`. Захват DNS и хранение истории не менялись.
- **Значки.** Все 30 пресетов наследуют значки своего базового стиля: тонкие линии Windows 11, цветной контур Liquid Glass и цветные плитки macOS. Оформление переключается вместе с темой; сохранены доступные названия кнопок и цвета системного режима высокой контрастности.
- **Трафик приложений.** Новые соединения с доменами `kinopoisk.ru` и `music.yandex.ru` учитываются отдельно как Кинопоиск и Яндекс Музыка. Общие узлы `strm.yandex.net` и `strm.yandex.ru` относятся к «Яндекс · стриминг»: по ним нельзя надёжно отличить видео от музыки. Остальные совпадения общего правила остаются «Яндексом». Прошлая статистика не перераспределяется, а открытые соединения могут сохранить прежнюю метку.
- **Совместимость правил.** Пользовательское правило, существовавшее до появления нового встроенного домена, по-прежнему можно отключить и отредактировать. Новые конфликты не разрешаются. В карточке устройства новые категории переведены на английский и упрощённый китайский; пользовательские названия не меняются.

### English

## v1.33.7 · Router log, theme icons and Yandex streaming

- **Router log.** Select an entry in Resource Monitor → Log. Its details open on the right in a wide view or below the row in a narrow one. Select it again, click the close button or press Esc to dismiss. Auto-refresh and copying over HTTP now preserve keyboard focus. Copy and CSV export keep the original individual entries even when repeats are grouped.
- **DNS Observer.** Normal startup, the map path and final counters now appear as `daemon.info` in the system log. A LAN interface missing from the collector is a `daemon.warn`; actual observer startup errors remain `daemon.err`. DNS capture and history storage are unchanged.
- **Icons.** All 30 presets inherit icons from their base style: thin strokes for Windows 11, coloured outlines for Liquid Glass and coloured tiles for macOS. Switching styles switches the icons; accessible button names and system high-contrast colours are preserved.
- **Application traffic.** New connections attributed to `kinopoisk.ru` and `music.yandex.ru` are labelled Kinopoisk and Yandex Music. Shared `strm.yandex.net` and `strm.yandex.ru` hosts are labelled Yandex · streaming: their DNS names do not reliably distinguish video from music. Other matches of the generic Yandex rule keep their label. Existing history is not redistributed, and active connections may retain the prior label.
- **Existing rules.** A custom rule that predates a new built-in domain can still be disabled or edited. New conflicts are rejected. The new categories in device details are translated into English and Simplified Chinese; custom names are unchanged.

### 中文

## v1.33.7 · 路由器日志、主题图标与 Yandex 流媒体

- **路由器日志。** 在“资源监控 → 日志”中选择一条记录，宽屏在右侧显示详细信息，窄屏则显示在该行下方。再次选择、点击关闭按钮或按 Esc 即可收起。自动刷新和通过 HTTP 复制后保留键盘焦点；即使重复记录已分组，复制和 CSV 导出仍保留每条原始记录。
- **DNS Observer。** 正常启动、映射文件路径和结束时的计数现在以 `daemon.info` 级别写入系统日志。采集器找不到 LAN 接口时记为 `daemon.warn`；Observer 实际启动失败仍记为 `daemon.err`。DNS 采集与历史数据存储方式未变。
- **图标。** 全部 30 种预设继承基础样式的图标：Windows 11 使用细线，Liquid Glass 使用彩色轮廓，macOS 使用彩色方块。切换样式时图标随之更新；保留按钮的无障碍名称和系统高对比度配色。
- **应用流量。** 归属于 `kinopoisk.ru` 和 `music.yandex.ru` 的新连接分别计入 Kinopoisk 和 Yandex 音乐。`strm.yandex.net` 和 `strm.yandex.ru` 是共用主机，统一计入“Yandex · 流媒体”：仅凭这些 DNS 名称无法可靠区分视频和音乐。其他匹配通用规则的流量仍计入 Yandex。历史流量不重新分配，已有连接可能继续使用旧分类。
- **已有规则。** 如果自定义规则早于新增的内置域名，仍可停用或编辑该规则；新建的冲突规则会被拒绝。设备详情中的新分类提供英文和简体中文翻译，自定义名称保持不变。

## v1.33.6 · Liquid Glass, персонализация и читаемость интерфейса

- **Персонализация и сезоны.** В Liquid Glass вкладки, переключатели, категории фонов и выбранные элементы получили лёгкую заливку цветом акцента. В окнах «Сезоны» и «Снежная мастерская» вложенные элементы окрашиваются без дополнительного размытия, сохраняя различимость активных настроек.
- **Контраст окон и поиска страниц.** Принудительно светлый или тёмный тон стекла применяется и к компактному поиску, меню и отдельным действиям монитора. При малом размытии (0–8 px) подложка всплывающих панелей становится непрозрачной, а при увеличении значения до 20 px плавно возвращается к штатной плотности. Количество размытия и плотность по-прежнему настраиваются независимо.
- **Монитор ресурсов.** Кнопки сворачивания, перезапуска сети и Wi-Fi, пробуждения устройства, копирования диагностики и скачивания отчёта используют стеклянный материал непосредственно поверх фона. Внутри уже размытых карточек применяется лёгкая тонировка, а не второй слой размытия. Цвета важных действий, состояний доступности и предупреждений журнала учитывают выбранный тон; команды управления не изменились.
- **Обзор — сеть, порты и Wi-Fi.** В Liquid Glass карточки подключений IPv4/IPv6 и портов LAN/WAN используют прозрачную акцентную заливку без дополнительной плотной подложки внутри. Блоки радиомодулей и беспроводных сетей перестраиваются по фактической ширине карточки; длинные параметры и подписи переносятся, настройки и действия WPS остаются доступными. В режиме без стекла используются непрозрачные материалы темы. В свёрнутом боковом меню добавлен мягкий акцентный оттенок без второго слоя размытия.
- **Журнал обновлений.** Окно «Что нового» получило непрозрачную, читаемую подложку выбранного тона, улучшенную компоновку заголовка, версий, списка изменений и кнопок на ПК и телефоне. Жирный текст и фрагменты кода поддерживаются как раньше. Ссылки Markdown на `https://github.com/` и `https://t.me/` теперь можно открыть; остальные ссылки остаются текстом.
- **Сохранённые настройки графиков.** При открытии персонализации и после перезагрузки страницы флажки «Сетка на графиках», «Кольца на плитках Обзора», «Цвет линии по нагрузке» и «Бегущий блик по линии» теперь отражают фактически сохранённые значения. Сами функции графиков сохранены.
- **Проверки.** Расширены браузерные регрессии оформления, контраста, поиска, меню, кнопок монитора, портов и персонализации, включая проверку реального размытия по пикселям Chromium. Использованы изолированные среды и демонстрационные данные; отдельная проверка физического роутера не проводилась.

### English

## v1.33.6 · Liquid Glass, personalization and interface readability

- **Personalization and seasons.** In Liquid Glass, tabs, selectors, background categories and selected controls now use subtle accent tints. Nested elements in Seasons and Snow Workshop are tinted without an additional blur layer, keeping active settings distinguishable.
- **Popup and page-search contrast.** Forced light or dark glass tones also apply to compact search, menus and standalone Monitor actions. At low blur (0–8 px), popup surfaces become opaque; as blur increases towards 20 px, they gradually return to their normal density. Blur and density remain independently configurable.
- **Resource Monitor.** The collapse, restart network and Wi-Fi, wake device, copy diagnostics and download report controls use glass material directly over the wallpaper. Controls within already-blurred cards use a light tint rather than a second blur layer. Important actions, availability states and journal severity colors account for the selected tone; management commands are unchanged.
- **Overview — network, ports and Wi-Fi.** In Liquid Glass, IPv4/IPv6 connections and LAN/WAN port cards use translucent accent tints without an extra dense inner fill. Radio and wireless-network blocks adapt to the actual card width; long parameters and labels wrap, while existing settings and WPS actions remain available. Glass-off mode uses solid theme materials. The collapsed sidebar gains a subtle accent tint without a second blur layer.
- **Update journal.** The What's new dialog has a solid, readable surface in the selected tone, with an improved header, version display, change list and action layout on desktop and phones. Bold text and inline code still work. Markdown links to `https://github.com/` and `https://t.me/` can now be opened; other links remain plain text.
- **Saved chart settings.** When opening Personalization or reloading the page, the Chart grid, Overview tile rings, Load-based line color and Running highlight switches now reflect their actual saved values. The chart functions themselves are retained.
- **Verification.** Expanded browser regression checks for styling, contrast, search, menus, Monitor buttons, ports and personalization, including actual Chromium pixel-level blur verification. Tests used isolated environments and sample data; no separate physical-router test was performed.

### 中文

## v1.33.6 · Liquid Glass、个性化与界面可读性

- **个性化与季节设置。** Liquid Glass 模式中的选项卡、选择控件、背景分类及选中项采用柔和的强调色填充。“季节”和“雪人工坊”窗口中的嵌套元素仅着色，不叠加额外的模糊层，同时保持选中设置清晰可辨。
- **弹窗与页面搜索对比度。** 强制浅色或深色玻璃色调也应用于紧凑搜索、菜单及资源监控中的独立操作按钮。模糊值较低（0–8 px）时，浮动面板背景变为不透明；随着模糊值逐渐增加至 20 px，恢复正常密度。模糊程度与密度仍可分别调整。
- **资源监控。** 折叠、重启网络及 Wi-Fi、唤醒设备、复制诊断和下载报告按钮直接在背景上使用玻璃材质。已经模糊的卡片内部仅添加淡色填充，不叠加第二层模糊。重要操作、可用状态及日志级别的颜色随所选色调调整，管理命令保持不变。
- **概览 — 网络、端口与 Wi-Fi。** Liquid Glass 模式中的 IPv4/IPv6 连接及 LAN/WAN 端口卡片采用半透明强调色填充，不再叠加较厚重的内部背景。无线电模块及无线网络区域根据卡片实际宽度自适应排版，较长的参数和标签可换行，现有设置及 WPS 操作保持可用。关闭玻璃效果时使用不透明的主题材质。折叠侧栏菜单增加柔和的强调色，不叠加第二层模糊。
- **更新日志。** “更新内容”窗口采用符合当前色调的实色背景，提高可读性，并改进桌面端及手机端的标题、版本、变更列表和操作按钮布局。粗体和行内代码的显示方式不变。现在可以打开指向 `https://github.com/` 和 `https://t.me/` 的 Markdown 链接；其他链接仍以纯文本显示。
- **已保存的图表设置。** 打开个性化界面或重新加载页面后，图表网格线、概览磁贴圆环、按负载改变线条颜色及流动高光开关会正确反映实际保存的设置。原有图表功能保持不变。
- **验证。** 扩展了样式、对比度、搜索、菜单、资源监控按钮、端口及个性化的浏览器回归测试，包括 Chromium 实际像素级模糊验证。测试使用隔离环境和模拟数据，未单独进行实体路由器测试。

## v1.33.5 · Английский интерфейс и Telegram проекта

- **Английская локализация.** Тема Nightfall, «Обзор» и «Монитор ресурсов» получили английские переводы, включая персонализацию, экран входа и Снежную мастерскую. Каталоги включены в TAR-установку и основные APK-пакеты.
- **Языки интерфейса.** Сохранён текущий выбор языка LuCI; режим «Авто» распознаёт русский язык браузера даже без системного пакета русского перевода. Исправлены китайские подтверждения учёта трафика, многострочное поле галереи, подсказки резервного копирования и заголовки CSV. Добавлены регрессионные проверки скомпилированных переводов. Стандартные страницы используют переводы LuCI, произвольные сообщения служб, внешние журналы и тексты уведомлений Telegram могут сохранять исходный язык.
- **Китайская локализация.** Добавлены 139 недостающих переводов на упрощённый китайский: 136 в теме (настройки сезонов и Снежная мастерская) и 3 в Мониторе ресурсов. Спасибо [ntbowen](https://github.com/ntbowen) за [#366](https://github.com/Nikolai752/nightfall-openwrt/pull/366).
- **Официальный Telegram.** [Новости и релизы](https://t.me/nightfall_openwrt) и [сообщество и поддержка](https://t.me/nightfall_openwrt_community). Ссылки добавлены во все три README и в компактное меню «Telegram проекта» рядом с персонализацией. В свёрнутом меню остаётся значок самолётика, на телефоне пункт доступен через верхнее меню. Ссылки открываются только по нажатию; настройки Telegram-бота не затрагиваются.
- **Поиск страниц.** В свёрнутом боковом меню и на телефоне появился компактный поиск по доступным страницам LuCI. На широком экране с развёрнутым меню сохранено привычное поле. Поддерживаются Ctrl+K / Cmd+K, стрелки и Enter, касания, очистка и закрытие по Esc; результаты показывают названия разделов. Поиск работает локально, без обращения к внешним сервисам. Интерфейс поиска переведён на английский и упрощённый китайский.
- **Оформление окон.** Меню действий, подсказки и диалоги используют материал выбранного стиля и тона, включая отключённое стекло. Исправлены выходы за границы в журнале служб, карточке устройства, штатном окне сканирования Wi-Fi и поле пароля на узких экранах; Esc в карточке устройства закрывает окно вместо запуска блокировки.

### English

## v1.33.5 · English interface and project Telegram

- **English localization.** The Nightfall theme, Overview and Resource Monitor now include English translations, including Personalization, the login screen and Snow Workshop. Catalogs ship with TAR installations and the main APK packages.
- **Interface languages.** The selected LuCI language is preserved; Auto recognizes Russian browser preferences even without the system Russian translation package. Fixed Chinese traffic-tracking confirmations, the gallery multiline field, backup messages and CSV headers. Added compiled-catalog regression checks. Standard pages use LuCI translations; free-form service messages, external logs and Telegram notification texts may retain their original language.
- **Chinese localization.** Added 139 missing Simplified Chinese translations: 136 in the theme (season settings and Snow Workshop) and 3 in Resource Monitor. Thanks to [ntbowen](https://github.com/ntbowen) for [#366](https://github.com/Nikolai752/nightfall-openwrt/pull/366).
- **Official Telegram.** [News and releases](https://t.me/nightfall_openwrt) and [community and support](https://t.me/nightfall_openwrt_community). Links are included in all three README files and in a compact Project Telegram menu next to Personalization. The collapsed sidebar shows the paper-plane icon; phones use the top menu. Links open only on request, without affecting Telegram bot settings.
- **Page search.** The collapsed sidebar and phones now have compact search for available LuCI pages. The expanded desktop menu retains its familiar search field. Ctrl+K / Cmd+K, arrow keys and Enter, touch, clear and Escape are supported; results show their section. Search runs locally without contacting external services. Search controls are available in English and Simplified Chinese.
- **Popup styling.** Action menus, tooltips and dialogs follow the selected style and material tone, including Glass-off mode. Fixed narrow-screen overflow in the service log, device details, native Wi-Fi scan and password field; Escape in device details closes the dialog instead of starting a block action.

### 中文

## v1.33.5 · 英语界面与项目 Telegram

- **英语本地化。** Nightfall 主题、概览和资源监控现在提供英语翻译，包括个性化、登录界面和雪人工坊。翻译目录随 TAR 安装包及主要 APK 软件包提供。
- **界面语言。** 保留用户选定的 LuCI 语言；即使未安装系统俄语翻译包，“自动”模式也能识别浏览器的俄语偏好。修复中文流量统计确认提示、图库多行文本框、备份提示和 CSV 表头，并新增编译后翻译目录的回归检查。标准页面使用 LuCI 翻译；服务自由文本消息、外部日志和 Telegram 通知内容可能保留原始语言。
- **中文本地化。** 补充了 139 条简体中文翻译：主题新增 136 条（季节设置和雪人工坊），资源监控新增 3 条。感谢 [ntbowen](https://github.com/ntbowen) 提交 [#366](https://github.com/Nikolai752/nightfall-openwrt/pull/366)。
- **官方 Telegram。** [公告与版本发布](https://t.me/nightfall_openwrt) 和 [社区与支持](https://t.me/nightfall_openwrt_community)。三种语言的 README 均已添加相应链接，个性化旁还新增了紧凑的“项目 Telegram”菜单。折叠侧栏只显示纸飞机图标；手机可通过顶部菜单打开。仅在用户点击时打开链接，不影响 Telegram 机器人设置。
- **页面搜索。** 折叠侧栏及手机界面新增紧凑搜索，可查找可访问的 LuCI 页面；桌面端展开菜单保留原有搜索框。支持 Ctrl+K / Cmd+K、方向键和 Enter、触屏、清除及 Esc 关闭，结果显示所属栏目。搜索在本地运行，不访问外部服务。搜索控件已提供英语和简体中文翻译。
- **弹窗样式。** 操作菜单、提示和对话框跟随当前风格及材质色调，包括关闭玻璃效果的模式。修复窄屏下服务日志、设备详情、原生 Wi-Fi 扫描窗口及密码输入框的溢出问题；在设备详情中按 Esc 关闭窗口，而非触发封禁操作。

## v1.33.4 · Широкие таблицы, адаптивные кнопки и контраст Liquid Glass

- **Широкие таблицы LuCI.** На экранах от 900 px длинные команды и пути в списке контейнеров Dockerman можно прокручивать внутри карточки. Для секций с выпадающими списками сохранено прежнее поведение, чтобы меню DNS оставалось видимым. Спасибо [ntbowen](https://github.com/ntbowen) ([#363](https://github.com/Nikolai752/nightfall-openwrt/pull/363)).
- **Монитор ресурсов → Журнал.** Фильтры уровня события переносятся при нехватке ширины. Все пять доступны на телефоне, в том числе при открытом боковом меню. На широком экране компоновка сохранена.
- **Telegram.** Цвет надписи «Сохранить настройки» теперь подбирается под фон кнопки, в том числе в профиле «Аврора».
- **Liquid Glass.** Обычные и опасные действия в штатных формах LuCI читаемы при принудительно светлом стекле в тёмной теме и наоборот. Цвет заливки основных кнопок сохранён.
- **Система → Автозагрузка.** Пять кнопок переносятся по ширине карточки. Длинные русские подписи помещаются и на телефоне, и при открытом боковом меню. Команды управления службами не изменились.
- **Монитор ресурсов и TG Bot.** Строка состояния, четыре карточки показателей и верхние кнопки «Пауза» и «Действия» используют прозрачный материал Liquid Glass выбранного тона. Другие темы и режим без стекла сохранены.
- **Панель сохранения LuCI.** «Сохранить» и «Сброс» используют лёгкую стеклянную заливку, сама панель полупрозрачна с достаточным контрастом. «Сохранить и применить» сохраняет акцент, а выпадающие списки и текущая компоновка не меняются.
- **Документация.** Обновили README и вынесли подробные инструкции в отдельный справочник на трёх языках. В галерее разделили снимки v1.33.3 и примеры исправлений v1.33.4 на демонстрационных данных.

### English

## v1.33.4 · Wide tables, responsive buttons and Liquid Glass contrast

- **Wide LuCI tables.** At 900 px and above, long commands and paths in the Dockerman container list scroll inside the card. Sections with dropdowns retain their previous behavior to keep menus such as DNS Cache visible. Thanks to [ntbowen](https://github.com/ntbowen) ([#363](https://github.com/Nikolai752/nightfall-openwrt/pull/363)).
- **Resource Monitor → Journal.** Severity filters wrap when space is limited. All five are accessible on phones, including with the sidebar open. The wide layout is retained.
- **Telegram.** The primary Save settings button uses readable text matched to the profile accent, including Aurora.
- **Liquid Glass.** Standard and destructive actions in native LuCI forms remain readable with a forced light material on a dark theme or the reverse. Action semantics and primary accent buttons remain unchanged.
- **System → Startup.** The five actions wrap to fit the card, including long Russian labels on phones and with the sidebar open. Service commands are unchanged.
- **Resource Monitor and TG Bot.** The status strip, four metric cards and Pause/Actions controls use translucent Liquid Glass material in the selected tone. Other styles and Glass-off rendering are retained.
- **LuCI save bar.** Save and Reset use a light glass tint. The bar is translucent with readable contrast. Save & Apply retains its accent, with the existing layout and dropdown behavior unchanged.
- **Documentation.** Shorter READMEs link to detailed guides in three languages. The gallery separates v1.33.3 screenshots from v1.33.4 examples rendered with sample data.

### 中文

## v1.33.4 · 宽表格、自适应按钮与 Liquid Glass 对比度

- **LuCI 宽表格。** 在宽度不小于 900 像素的屏幕上，Dockerman 容器列表中的长命令和路径可在卡片内横向滚动。含下拉列表的区域保留原有行为，避免 DNS 缓存等菜单被裁切。感谢 [ntbowen](https://github.com/ntbowen) ([#363](https://github.com/Nikolai752/nightfall-openwrt/pull/363))。
- **资源监控 → 日志。** 空间不足时，事件级别筛选器自动换行。手机及侧栏打开时均可使用全部五个筛选器，宽屏布局保持不变。
- **Telegram。** “保存设置”主按钮的文字颜色适配预设强调色，包括极光预设，确保可读性。
- **Liquid Glass。** 深色主题强制使用浅色玻璃或相反色调时，原生 LuCI 表单中的普通与危险操作文字保持清晰。操作功能和强调色主按钮不变。
- **系统 → 自启动。** 五个操作按钮会根据卡片宽度自动换行，手机上或侧栏展开时也能显示较长的俄语标签。服务管理命令保持不变。
- **资源监控与 TG Bot。** 状态栏、四个指标卡片及顶部暂停/操作按钮采用所选色调的半透明 Liquid Glass 材质。其他风格及关闭玻璃效果时的外观不变。
- **LuCI 保存栏。** 保存与重置按钮使用淡玻璃材质，保存栏半透明并保持文字对比度。“保存并应用”保留强调色，原有布局及下拉列表行为不变。
- **文档。** 三种语言的 README 已精简，详细说明移至独立指南。图库分别展示 v1.33.3 的截图和使用模拟数据生成的 v1.33.4 界面改进示例。

## v1.33.3 · Живые сезоны, единый интерфейс и устройства

- **Единый сезонный пейзаж.** Весна, лето, осень и зима теперь используют одно озеро с берегами, мостиком и домиком. Естественные кроны лиственных деревьев, осенняя роща на фактической линии берега, дневные и ночные палитры. Новый раздел «Персонализация → Вид → Сезоны» содержит выбор сезона (включая «Авто» по календарю), времени суток, погоды, животных, интерактивности и производительности. Независимый сезонный эффект входа сохранён; остальные фоновые режимы сохранены.
- **Снежная мастерская (Winter Blue v11).** Галерея из 85 персонажей, избранное, конструктор, лепка мышью и касанием, восемь эффектов четвёртого комка, четыре цвета северного сияния, падающие звёзды, метель, гирлянда, выглядывающие животные, один переключатель случайных декоративных событий и 11 эффектов курсора. Всё зимнее управление находится в меню «Сезоны» и оформлено в стиле активной темы. Удалены лишние подарки, иней по краям и старый неиспользуемый игровой движок деревушки/поездов; прежние сохранённые профили и персонажи не удаляются.
- **Живая зима.** При 200% сугробы у нижнего края заметно выше на ПК и телефоне; предельная высота до 150% и снег на карточках сохранены. Нижний слой начинается тонким и постепенно накапливается до выбранной высоты с учётом интенсивности снегопада; при 0% или отсутствии снегопада в ясной/реальной погоде новый слой не растёт. Изменение ползунка и размеров экрана не сбрасывает рельеф. Нижний сугроб и снеговики рисуются единым передним слоем без прямоугольных вырезов. Глубокий снег может временно скрывать нижнюю часть карточек; его можно расчистить движением мыши, при этом настоящие кнопки и ссылки сохраняют своё действие. При высоте свыше 150% расчистка шире и эффективнее; обычная высота и кромки карточек сохраняют прежнюю механику. Нижние кнопки зимнего меню используют штатный прозрачный вид; на белом снегу цвет значков и подписей меняется для контраста без отдельных плашек. Снег с карточек продолжает иногда осыпаться сам. С елей снег осыпается плавно примерно за 0,85 секунды и постепенно восстанавливается после отвода указателя. Двойное короткое нажатие выращивает временную ель; большой снежный ком оставляет дорожку, на верхнем собранном комке нарастает снег. Пингвины катаются по более широкой ледовой траектории за карточками, плавно замедляясь на разворотах.
- **Животные и взаимодействие.** Весной к лягушке, птицам и бабочкам добавлены редкие появления зайца и улитки (в дождь она появляется дольше). Летом бабочки появляются самостоятельно в дневной сцене, а не только по клику на сушу; ночью на суше появляются светлячки. Рыбы реагируют только на нажатие по воде, утки с утятами сохранены. Весной и осенью круги возникают только на воде, на суше разлетаются лепестки или листья. Осенние белка и ёж сохранены, добавлен редкий плывущий бобр. Реакции учитывают землю, островки, мост, настройки и обычные элементы управления.
- **Меню в стиле темы.** В свёрнутой боковой панели Liquid Glass раскрывающиеся разделы и активные кнопки используют полупрозрачное стекло и выбранное размытие, с контрастной подложкой для текста. Размытие берёт настоящий фон страницы; нативные пункты остаются на своём месте. macOS сохраняет собственный матовый материал, Fluent — непрозрачный. Действия пунктов и структура навигации сохранены.
- **Единый интерфейс LuCI.** Карточки, формы, таблицы, поля и диалоги «Монитора ресурсов», «Устройств», сезонной персонализации и штатных страниц используют палитру, шрифт и скругления выбранного стиля Windows 11 / Liquid Glass / macOS. Светлые и тёмные пресеты, собственные цвета и отключённое стекло сохранены; повысили контраст вторичных подписей, поправили переносы длинных полей DNS/DHCP, синхронизации времени, менеджера пакетов, маршрутов и диагностики на узких экранах. Снежинки больше не рисуются поверх основных карточек и панелей управления; нижний сугроб, лепка и снег на кромках остаются перед ними по прежним правилам.
- **Статус → Устройства.** Карточка открывается из списка и карты; отдельно сгруппированы подключение, IP/MAC, текущая скорость и объёмы за сегодня, графики скорости и трафика за семь дней. На широком экране графики рядом, на узком — один под другим. Полоса расхода видна только при заданном лимите; настройки имени/группы и правила доступа собраны в отдельных разделах. Общий график скорости за последние три минуты теперь собирается в RAM маршрутизатора самим Collector, даже когда LuCI закрыт: до 64 анонимных замеров учтённых RX/TX LAN/VLAN-клиентов (IPv4 и IPv6), без адресов и имён. Используются уже опубликованные значения скорости, без повторного обхода conntrack и изменения накопительных счётчиков. Пропуски не заполняются, ускорение может скрывать часть трафика, после остановки нет свежих данных, после перезапуска сбор начинается заново. Это не скорость порта WAN и не персональная история каждого клиента: персональный график текущей скорости по-прежнему набирается на открытой странице, а новый общий ряд не сохраняется в браузер, на USB или флеш.
- **Китайская локализация.** В журнале перезагрузок и обрывов связи переводятся причины обрыва, сообщения о загрузке роутера и длительность отсутствия данных. Единица секунд исправлена с «从» на «秒». Проверка выводит реальные строки журнала из синтетических записей и ловит отсутствующий перевод, необработанную причину и неверную единицу. Спасибо [ntbowen](https://github.com/ntbowen) за [#360](https://github.com/Nikolai752/nightfall-openwrt/pull/360).
- **Сохранность и производительность.** Сезонные кадры вычисляются в браузере, с ограниченным числом частиц, кешированными деревьями/персонажами, режимом экономии и остановкой скрытой вкладки. Системное сокращение движения оставляет статичный кадр. Прежние настройки, галерея, родные действия, накопленные счётчики и история, конфигурация служб и штатный подписанный обновлятель сохранены. Проверки используют локальные демонстрационные данные, браузер и изолированные установки; совместимость каждого физического устройства не заявляется. После обновления войдите в LuCI заново, нажмите Ctrl+F5 на ПК или переоткройте страницу/веб-приложение на телефоне.

### English

## v1.33.3 · Living seasons, unified interface and devices

- **One seasonal landscape.** Spring, summer, autumn and winter share one lake, shoreline, bridge and cottage. More natural deciduous crowns, an autumn grove anchored to the actual bank, and day/night palettes. The new Personalization → Appearance → Seasons dialog controls season (including calendar Auto), time of day, weather, animals, interactivity and performance. The separate sign-in seasonal effect remains available; other background modes are retained.
- **Snow Workshop (Winter Blue v11).** An 85-character gallery, favorites, constructor, mouse/touch sculpting, eight fourth-snowball effects, four aurora hues, falling stars, blizzards, garland, peeking animals, one random decorative-events switch and eleven cursor effects. All winter settings are in Seasons and follow the active theme. Removed decorative gifts, edge frost and the unused legacy village/train game engine; saved profiles and characters are not deleted.
- **Living winter.** At 200%, bottom snowdrifts are visibly deeper on desktop and phones; target heights through 150% and card-top snow are unchanged. The bottom snow starts as a thin layer and gradually grows to the selected depth according to snowfall intensity; at 0% or without snowfall in Clear/Real weather no new snow accumulates. Slider changes and resizing preserve the snow field. The bottom snow and snowmen form one continuous foreground layer without rectangular cutouts. A deep bank can temporarily cover the bottom of cards; sweep it away with the pointer while native buttons and links retain their actions. Above 150%, clearing is wider and more effective; ordinary depths and card ledges retain their previous physics. Winter sidebar controls retain their native transparent appearance; icon and label ink adapts over white snow without individual backplates. Snow still occasionally slides from cards by itself. Fir snow sheds smoothly in about 0.85 seconds and gradually returns after the pointer leaves. Two quick taps grow a temporary fir; a large rolling snowball leaves a trail and snow accumulates on the top assembled ball. Penguins skate across a wider ice circuit behind cards with smooth turns.
- **Wildlife and interaction.** Spring adds occasional hare and snail visits (longer in rain) alongside the existing frog, birds and butterflies. Summer butterflies also appear automatically in daylight, not just after a land tap; at night a land tap attracts fireflies. Fish respond only to water taps, while the duck family is preserved. Spring and autumn likewise create ripples only on water and scatter petals or leaves on land. Autumn retains its squirrel and hedgehog and gains an occasional swimming beaver. Reactions respect banks, islands, bridges, preferences and native controls.
- **Theme-native navigation.** In the collapsed sidebar, Liquid Glass flyouts and active buttons use translucent materials and the selected blur, with a higher minimum tint for readable text. Blur samples the actual page backdrop while native menu items stay in place. macOS keeps its own frosted material, Fluent its opaque one. Menu actions and navigation structure are retained.
- **Unified LuCI interface.** Cards, forms, tables, fields and dialogs in Resource Monitor, Devices, seasonal personalization and stock LuCI use the active Windows 11 / Liquid Glass / macOS palette, font and radii. Light and dark presets, custom colours and glass-off mode remain available. Muted-label contrast and narrow-screen wrapping are improved for DNS/DHCP, time synchronization, package management, routes and diagnostics. Falling flakes no longer obscure the main cards and action panels; the foreground snowbank, sculpting and card ledges keep their existing interaction rules.
- **Status → Devices.** The same detail dialog opens from the list and map, grouping connection, IP/MAC, current rates, today's totals and speed/seven-day traffic charts. Charts sit alongside each other on wide screens and stack on narrow ones. The usage bar appears only for a configured quota; name/group and access rules have separate sections. Collector now keeps the last three minutes of accounted aggregate LAN/VLAN-client Internet RX/TX (IPv4 and IPv6) in router RAM even with LuCI closed: at most 64 anonymous samples, without addresses or names. It reuses already-published rates without another conntrack scan or changes to cumulative ledgers. Missing samples stay missing, offloading can conceal traffic, stopping Collector leaves no fresh data and restarting starts a new window. This is neither WAN port speed nor a persistent per-client series: each device's live chart still accumulates on the open page, while the new aggregate is not stored in the browser, USB or flash.
- **Chinese localization.** The reboot and outage journal translates outage reasons, router boot events and gaps in data. The seconds unit now reads “秒” instead of “从”. A regression test renders real journal strings from synthetic entries and detects missing translations, unhandled causes and the wrong unit. Thanks to [ntbowen](https://github.com/ntbowen) for [#360](https://github.com/Nikolai752/nightfall-openwrt/pull/360).
- **Preservation and performance.** The browser renders seasonal frames with bounded particles, cached artwork, economy mode and hidden-tab suspension. Reduced motion provides a static frame. Existing preferences, gallery, native actions, accumulated counters and history, service configuration and the signed production updater are preserved. Tests use synthetic data, browser fixtures and isolated installations; compatibility with every physical device is not claimed. After updating, sign in again and press Ctrl+F5 on desktop or reopen the page/web app on phones.

### 中文

## v1.33.3 · 动态四季、统一界面与设备

- **统一湖畔风景。** 春夏秋冬共享湖泊、湖岸、桥梁与小屋。落叶树树冠更加自然，秋季树林扎根于实际湖岸，并提供日夜配色。新增个性化 → 外观 → 季节对话框，可选择季节（含按日历自动切换）、时段、天气、动物、互动与性能。保留独立登录页季节效果，保留其他背景模式。
- **雪人工坊（Winter Blue v11）。** 保留 85 个角色图库、收藏、自定义构建器、鼠标及触屏堆雪人、八种第四雪球效果、四种极光颜色、流星、暴风雪、灯串、探头动物、单一随机装饰事件开关及十一种光标效果。冬季设置集中在季节菜单内，跟随当前主题样式。移除装饰礼物、屏幕边缘霜纹和未使用的旧村庄/列车游戏引擎；不删除已保存的角色及配置。
- **动态冬季。** 雪堆高度设为 200% 时，电脑和手机的底部积雪明显加厚；150% 及以下的目标高度与卡片顶部积雪保持不变。底部积雪从薄层开始，随降雪强度逐渐达到所选高度；0% 或晴朗/真实天气无降雪时不新增积雪，调整滑块或屏幕尺寸不会重置雪地形状。底部积雪与雪人绘制为连续的前景层，不再产生矩形缺口。深雪可能暂时覆盖卡片底部，移动鼠标即可扫开，原生按钮和链接仍保留正常操作。高度超过 150% 时，扫雪范围更大、效率更高；常规高度及卡片顶部积雪的物理效果不变。冬季侧栏下方按钮保留原生透明样式，白雪背景上的图标与文字自适应颜色，不添加独立底板。卡片上的雪仍会偶尔自行滑落。云杉积雪约在 0.85 秒内平滑脱落，光标移开后逐渐恢复。快速点击两次可长出临时云杉；大雪球滚动时留下轨迹，已叠放的顶部雪球逐渐积雪。企鹅在卡片后方沿更宽的冰面轨迹滑行并平滑转弯。
- **动物与互动。** 春季在原有青蛙、鸟类和蝴蝶之外，偶尔出现野兔和蜗牛（雨天蜗牛停留更久）。夏季蝴蝶白天也会自动出现，不仅响应陆地点击；夜间点击陆地可吸引萤火虫。鱼儿仅响应水面点击，鸭子一家保持不变。春秋季涟漪仅出现在水面，陆地点击散落花瓣或落叶。秋季保留松鼠和刺猬，新增偶尔游过的海狸。互动考虑湖岸、岛屿、桥梁、偏好及原生控件。
- **原生主题导航。** 折叠侧栏中 Liquid Glass 的弹出菜单及活动按钮使用半透明玻璃材质及所选模糊程度，并提高菜单文字背景的最低不透明度。模糊使用真实页面背景，原生菜单项位置保持不变。macOS 保留自身的磨砂材质，Fluent 保留不透明材质。保留菜单操作及导航结构。
- **统一 LuCI 界面。** 资源监控、设备、季节个性化和原生 LuCI 的卡片、表单、表格、字段及对话框跟随当前 Windows 11 / Liquid Glass / macOS 的配色、字体和圆角。保留浅色及深色预设、自定义颜色与关闭玻璃模式。改善次要文字的对比度，并修复 DNS/DHCP、时间同步、软件包管理、路由和诊断在窄屏中的长文本换行。飘落的雪花不再遮挡主要卡片及操作栏；前景雪堆、堆雪人及卡片顶部积雪保留原有互动规则。
- **状态 → 设备。** 列表与地图打开相同的详情对话框，分组显示连接、IP/MAC、当前速率、今日流量以及速率和七日流量图表；宽屏并排，窄屏上下排列。仅配置限额时显示用量进度条；名称、分组和访问规则集中于独立区域。即使关闭 LuCI，Collector 也在路由器 RAM 中保留最近三分钟 LAN/VLAN 客户端（IPv4 和 IPv6）的已计量互联网接收及发送总速率，最多 64 条匿名采样，不含地址或名称。复用已发布的速率，不重复遍历 conntrack，也不改变累计计数。保留缺失采样；流量卸载可能隐藏部分流量；停止 Collector 后没有新数据，重启后重新积累。该数据并非 WAN 端口速率，也不是每台设备的持久历史：设备实时图仍在页面打开时积累；新增汇总记录不会写入浏览器、USB 或闪存。
- **中文本地化。** 重启及断连日志现在会翻译断连原因、路由器重启及无数据时长；秒的单位由“从”修正为“秒”。回归测试使用模拟记录执行实际日志渲染，检查翻译缺失、未处理原因及错误单位。感谢 [ntbowen](https://github.com/ntbowen) 提交 [#360](https://github.com/Nikolai752/nightfall-openwrt/pull/360)。
- **数据保留与性能。** 浏览器绘制四季动画，限制粒子数量，缓存图形，支持节能模式，隐藏标签页暂停绘制。系统减少动态效果时显示静态画面。保留原有偏好、图库、原生操作、累计计数与历史、服务配置及签名正式更新器。测试使用模拟数据、浏览器及隔离安装；并不声称覆盖所有实体设备。更新后重新登录 LuCI，电脑按 Ctrl+F5，手机重新打开网页或 Web 应用。

## v1.33.2 · Исправление раскрывающихся списков Liquid Glass

- **Формы LuCI.** Открытые раскрывающиеся списки в стеклянных карточках (например, «Сеть → DNS → Журнал» и «Кэш») больше не перекрываются панелью «Сохранить и применить / Сохранить / Сброс». В обычных и вложенных формах исправлен порядок слоёв только на время открытия списка; после закрытия исходный порядок восстанавливается. Одиночный и множественный выбор, модальные окна и мобильная навигация сохранены.
- **Проверка.** Добавлен браузерный регрессионный тест с проверкой реальных кликов и касаний, светлого и тёмного Glass, отключённого стекла и Fluent. Это визуальное исправление: DNS Observer, учёт трафика, история, службы и установщик не менялись. Проверено на синтетических данных и обработчиках LuCI 25.12 в браузере; отдельного испытания на физическом роутере не проводилось.
- После обновления войдите в LuCI заново, на компьютере нажмите Ctrl+F5, на телефоне повторно откройте страницу или веб-приложение. Спасибо [pronuman](https://github.com/pronuman) за [отчёт со снимками в #238](https://github.com/Nikolai752/nightfall-openwrt/issues/238#issuecomment-8169898178).

### English

## v1.33.2 · Liquid Glass dropdown layout fix

- **LuCI forms.** Open dropdown lists within Glass cards (for example Network → DNS → Logging and Cache) no longer appear behind the “Save & apply / Save / Reset” bar. The stacking order of standard and nested forms changes only while a dropdown is open and is restored on close. Single and multiple selection, modal dialogs and mobile navigation remain available.
- **Verification.** Added a browser regression test for real clicks and taps, light and dark Glass, glass-disabled mode and Fluent. This is a visual fix: DNS Observer, traffic accounting, history, services and the installer are unchanged. Validated with synthetic data and LuCI 25.12 widget handlers in a browser; no separate physical-router test was performed.
- After updating, sign in again and press Ctrl+F5 on desktop; on a phone, close and reopen the page or web app. Thanks to [pronuman](https://github.com/pronuman) for the [screenshots in #238](https://github.com/Nikolai752/nightfall-openwrt/issues/238#issuecomment-8169898178).

### 中文

## v1.33.2 · 修复 Liquid Glass 下拉列表层级

- **LuCI 表单。** Glass 卡片中打开的下拉列表（例如“网络 → DNS → 日志”和“缓存”）不再被“保存并应用 / 保存 / 重置”操作栏遮挡。普通表单与嵌套表单仅在下拉列表打开时调整层级，关闭后恢复原有层级。单选、多选、模态窗口和移动端导航保持可用。
- **验证。** 新增浏览器回归测试，覆盖实际点击和触摸、浅色与深色 Glass、关闭玻璃效果及 Fluent。此次仅修复界面显示，DNS Observer、流量统计、历史记录、服务和安装程序不变。使用模拟数据与 LuCI 25.12 原生控件处理程序进行了浏览器测试，未单独进行实体路由器测试。
- 更新后请重新登录 LuCI，电脑端按 Ctrl+F5，手机端关闭并重新打开网页或 Web 应用。感谢 [pronuman](https://github.com/pronuman) 在 [#238 中提供截图反馈](https://github.com/Nikolai752/nightfall-openwrt/issues/238#issuecomment-8169898178)。

## v1.33.1 · Надёжность статистики, диагностики и Telegram

- **Wi-Fi и диагностика.** Сканирование ведёт отдельный статус каждого интерфейса. Ошибка драйвера, таймаут или неполный результат больше не выдаются за свободный канал; данные других радиомодулей сохраняются. Убраны конфликты параллельных сканирований. Замер скорости использует сохранённый источник и расписание, ждёт сохранения настроек и не подменяет неудачный результат прошлым успешным. Повреждённая история браузера не блокирует монитор; длинные результаты диагностики переносятся, а нетипичный вывод df не ломает JSON. [#352](https://github.com/Nikolai752/nightfall-openwrt/pull/352)
- **Учёт трафика и история USB.** Суточные итоги WAN используют точные приращения байтов до округления скорости. При смене даты и штатной остановке сохраняются накопленные итоги. При ошибке записи приращения ожидают повторной записи в RAM с привязкой к дате; сбой записи WAN не останавливает сохранение остальных файлов на доступный USB. При восстановлении истории сохраняются оба дополнительных счётчика Steer. Штатная остановка в момент замены файла не удваивает отложенные приращения. [#353](https://github.com/Nikolai752/nightfall-openwrt/pull/353)
- **DNS Observer 1.0.0-r3.** Исправлена загрузка старых четырёхколоночных DNS-карт; неизменившаяся карта больше не перезаписывается, отсутствующий файл создаётся заново. Счётчик записей в LuCI исключает заголовок и просроченные данные. Правила классификации приложений не изменены.
- **Telegram и настройки.** Параллельные уведомления резервируют место в часовом лимите под блокировкой, будущие отметки после перевода часов игнорируются, многострочные ошибки возвращаются корректным JSON. Исправлена обработка десятичных настроек и квот с ведущими нулями.
- **LuCI и резервные копии.** Исправлены фон и логотип входа, синхронизация настроек, обработка запоздавшего ответа погоды, сброс устаревших показателей «Обзора», появление новых ядер и проверка результата Wake-on-LAN. Ротация удаляет только старые завершённые архивы установленного формата для текущего роутера, не затрагивает другие устройства с похожим именем и сохраняет только что созданный архив.
- **Живой статус Telegram.** При отказе Telegram с `INPUT_MEDIA_WIDGET_NOT_ALLOWED` бот показывает одну текстовую карточку и обновляет её каждые 15 секунд в течение 2 минут; `/live` запускает этот режим напрямую. Работает для владельца в личном чате при включённых живых виджетах, остановка доступна кнопкой. Отключение настройки прекращает передачу свежих показаний ранее отправленным виджетам; уже показанные данные остаются. Настоящий HTML-виджет зависит от доступности функции Telegram. [#354](https://github.com/Nikolai752/nightfall-openwrt/pull/354)
- **Проверки.** Добавлены регрессии для диагностики, восстановления истории, DNS, Telegram, квот и темы. Обновлены инструкции на трёх языках. Проверки используют синтетические данные и изолированные среды; изменения ещё не проверены на физическом роутере.

### English

## v1.33.1 · More reliable statistics, diagnostics and Telegram

- **Wi-Fi and diagnostics.** Each interface reports its own scan status. Driver errors, timeouts and incomplete scans are no longer treated as free channels; readings from other radios are retained. Concurrent scans no longer share a temporary result file. The speed test loads the saved source and schedule, waits for settings to be saved and never substitutes the previous successful reading for a failed test. Corrupt browser history cannot prevent the monitor from opening; long diagnostic output wraps, and unusual df output no longer breaks the summary JSON. [#352](https://github.com/Nikolai752/nightfall-openwrt/pull/352)
- **Traffic accounting and USB history.** Daily WAN totals use exact byte-counter increments before rate rounding. Accumulated totals are saved at the day change and on graceful stop. During a write failure, increments remain queued by date in RAM until a successful retry; a localized WAN write failure does not stop the rest of the history from being saved to an available USB drive. Both extra Steer counters survive history restoration. A graceful stop during file replacement cannot replay the queued increments. [#353](https://github.com/Nikolai752/nightfall-openwrt/pull/353)
- **DNS Observer 1.0.0-r3.** Legacy four-column DNS maps load correctly; unchanged maps are no longer rewritten, and a missing map is recreated. LuCI's record count excludes the header and expired entries. Application classification rules are unchanged.
- **Telegram and settings.** Concurrent notifications reserve hourly limit slots under a lock, future-dated records after a clock correction are ignored, and multiline errors return valid JSON. Decimal settings and quotas with leading zeroes are normalized.
- **LuCI and backups.** Fixed sign-in backgrounds and logos, settings synchronization, stale weather replies, outdated Overview readings, newly online CPU cores and Wake-on-LAN result handling. Backup rotation targets only completed generated archives from the current router, protects archives belonging to another router with a similar hostname, and retains the newly created archive.
- **Live Telegram status.** If Telegram rejects the widget with `INPUT_MEDIA_WIDGET_NOT_ALLOWED`, the bot displays one textual status card and updates it every 15 seconds for 2 minutes; `/live` starts this mode directly. It works for the owner in a private chat with live widgets enabled and has a Stop button. Turning widgets off stops delivering fresh readings to earlier widgets; previously displayed readings remain. Actual HTML widgets depend on Telegram feature availability. [#354](https://github.com/Nikolai752/nightfall-openwrt/pull/354)
- **Verification.** Regression tests cover diagnostics, history restoration, DNS, Telegram, quotas and the theme. Documentation is updated in three languages. Tests use synthetic data and isolated environments; the changes have not yet been tested on a physical router.

### 中文

## v1.33.1 · 提升统计、诊断和 Telegram 的可靠性

- **Wi-Fi 与诊断。** 每个无线接口独立报告扫描状态。驱动错误、超时或扫描结果不完整时，不再误判为空闲信道，并保留其他无线模块的结果。并发扫描不再共用临时结果文件。测速读取已保存的来源和计划，等待设置保存后再启动，失败时不再显示上一次成功结果。浏览器中损坏的诊断历史不会阻止打开监控页面，长结果可在卡片内换行，异常 df 输出不再破坏汇总 JSON。 [#352](https://github.com/Nikolai752/nightfall-openwrt/pull/352)
- **流量统计与 USB 历史。** WAN 每日总量直接使用精确的字节计数增量，不受速率取整影响。跨日和正常停止时保存累计数据；写入失败时，增量按日期暂存在 RAM 中，直到重试成功。WAN 单独写入失败不会阻止将其他历史文件保存到可用 USB 设备。恢复历史时保留两个额外的 Steer 计数器；文件替换期间正常停止不会重复计入待写增量。 [#353](https://github.com/Nikolai752/nightfall-openwrt/pull/353)
- **DNS Observer 1.0.0-r3。** 修复旧四列 DNS 映射的读取；未变化的映射不再重复写入，文件缺失时会重新创建。LuCI 记录数不再包含表头和已过期记录。应用分类规则未变更。
- **Telegram 与设置。** 并发通知通过加锁预留每小时限额，时钟校正后忽略未来时间记录，多行错误返回有效 JSON。修复带前导零的十进制设置及限额处理。
- **LuCI 与备份。** 修复登录背景与标志、设置同步、延迟返回的天气结果、概览中的过期网络读数、新上线的 CPU 核心以及网络唤醒结果判断。备份轮换仅删除当前路由器生成且已完成的旧归档，保护名称相似的其他路由器归档，并保留刚创建的备份。
- **Telegram 实时状态。** 若 Telegram 返回 `INPUT_MEDIA_WIDGET_NOT_ALLOWED`，机器人会显示一张文本状态卡片，每 15 秒更新一次，持续 2 分钟；`/live` 可直接启动此模式。该功能仅限启用实时组件的配置所有者私聊，可按停止按钮结束。关闭组件后，已发送的组件不再取得新读数，但已显示的数据仍会保留。真正的 HTML 组件取决于 Telegram 的功能可用性。 [#354](https://github.com/Nikolai752/nightfall-openwrt/pull/354)
- **验证。** 新增诊断、历史恢复、DNS、Telegram、限额及主题回归测试，并同步三种语言的文档。采用模拟数据与隔离环境进行测试，尚未在实际路由器上验证这些变更。

## v1.33.0 · Winter Blue v10 и раскладка «Обзора»

- Скорость прогулок теперь почти одинакова при 20, 30 и 60 кадрах в секунду. При длительной нагрузке деревушка снижает детализацию. Добавлены следы на снегу, сход снега с карточек, плавная смена погоды и приближение к домику при нажатии на дверь.
- Выберите фон «Снег» в «Персонализации». Откройте «Интерактивный снег» → «Настроить». На экране входа при активной зиме настройки открывает шестерёнка в правом нижнем углу.
- Введите часть названия в поиск разделов. Enter откроет первый результат, Esc очистит запрос. Если снег не движется, проверьте плотность выше нуля, анимацию Nightfall и сокращение движения в системе. Откройте «Диагностику» для проверки частоты кадров. После обновления перезагрузите страницу без кэша.
- «Статус → Обзор» распознаёт заголовки LuCI 24.10 и 25.12. Карточки занимают естественную высоту до измерения. При изменении высоты таблицы сетка пересчитывается. [#344](https://github.com/Nikolai752/nightfall-openwrt/issues/344)

### English

## v1.33.0 · Winter Blue v10 and Overview layout

- Walking speed stays consistent across the 20, 30 and 60 fps profiles. The village reduces detail under sustained load. Snow slides off cards, walkers leave tracks and weather changes gradually. Tap a door to zoom into the house.
- Choose Snow in Personalization and open Winter Blue settings. On the sign-in screen the bottom-right gear appears when winter is active.
- The village panel currently uses Russian labels. Search by part of a section name. Enter opens the first result and Esc clears the query. If snow stops, check density, Nightfall animation and system reduced motion. Open Диагностика to check frame rate. Hard refresh after an upgrade.
- Status → Overview recognizes LuCI 24.10 and 25.12 headings. Cards use their natural height until measured. The grid updates as tables grow. [#344](https://github.com/Nikolai752/nightfall-openwrt/issues/344)

### 中文

## v1.33.0 · Winter Blue v10 与概览布局

- 在每秒 20、30 和 60 帧的模式下，居民的步速保持一致。持续高负载时会自动降低村庄细节。积雪会从卡片边缘滑落，居民会留下足迹，天气会逐渐变化。点击房门即可拉近画面并进入室内。
- 在个性化设置中选择雪景并打开 Winter Blue 设置。登录页启用冬季背景后，右下角会显示齿轮按钮。
- 村庄面板目前使用俄语。输入部分栏目名称，按 Enter 打开第一项，按 Esc 清空搜索。如果雪花静止，请检查雪花密度、主题动画和系统减少动态效果设置。打开 Диагностика 查看帧率。升级后请强制刷新页面。
- 状态 → 概览支持 LuCI 24.10 和 25.12 的标题结构。测量前卡片使用自然高度，表格高度变化时自动调整网格。 [#344](https://github.com/Nikolai752/nightfall-openwrt/issues/344)

## v1.32.2 · Исправления китайского интерфейса LuCI

- **Обзор и монитор ресурсов.** Исправлены подписи, которые оставались на русском при выборе упрощённого китайского. Теперь переводятся «Активные компоненты», единицы измерения и сообщения диагностики. В обозначениях времени «мин» отображается как «分钟».
- **Проверка переводов.** Убраны лишние пробелы и дубликаты ключей. Автоматический тест теперь проверяет и соседние записи без пустой строки между ними, и ключи из нескольких строк.
- Спасибо [ntbowen](https://github.com/ntbowen) за [исправление переводов темы и монитора ресурсов](https://github.com/Nikolai752/nightfall-openwrt/pull/349), тест на повторное появление ошибки и проверку интерфейса на устройстве AArch64 с OpenWrt 25.12.

### English

## v1.32.2 · Simplified Chinese fixes in LuCI

- **Overview and Resource Monitor.** Fixed labels that stayed in Russian when Simplified Chinese was selected. The active component count, measurement units and diagnostic messages now use their translations. Time intervals use “分钟” for minutes.
- **Translation checks.** Removed extra whitespace and duplicate keys. The regression test now checks adjacent entries without blank lines and keys split across multiple lines.
- Thanks to [ntbowen](https://github.com/ntbowen) for [fixing translations in the theme and Resource Monitor](https://github.com/Nikolai752/nightfall-openwrt/pull/349), adding a regression test and verifying the interface on an AArch64 device running OpenWrt 25.12.

### 中文

## v1.32.2 · 修复 LuCI 简体中文界面中的俄文残留

- **概览与资源监控。** 修复了选择简体中文后部分标签仍显示俄文的问题。活动组件数量、计量单位和诊断消息现在能正确显示译文。时间单位“分钟”不再误显示为温度变化速率。
- **翻译检查。** 清理了翻译键中的多余空白和重复条目。回归测试现在也会检查没有空行分隔的相邻条目以及分成多行的翻译键。
- 感谢 [ntbowen](https://github.com/ntbowen) [修复主题和资源监控的翻译](https://github.com/Nikolai752/nightfall-openwrt/pull/349)、添加回归测试，并在运行 OpenWrt 25.12 的 AArch64 设备上验证界面显示。

## v1.32.1 · Установка и восстановление по SSH на трёх языках

- **Выбор языка.** Установщик использует язык LuCI, затем настройки сеанса SSH. Если определить язык не удалось, используется русский. Для ручного выбора добавьте `--lang ru`, `--lang en` или `--lang zh-cn`. Настройки LuCI не меняются.
- **Миграция и восстановление.** Справка, предупреждения, ошибки, журнал и подсказки для `--resume` доступны на всех трёх языках. Скрипт отката `rollback.sh` сохраняет язык миграции. Слово подтверждения `MIGRATE` одинаково для всех языков.
- **Предпросмотр.** Команда `sh install-update.sh --help --lang zh-cn` покажет справку на упрощённом китайском без установки. [Инструкция по миграции](https://github.com/Nikolai752/nightfall-openwrt/blob/v1.32.1/docs/PACKAGED-INSTALLS.md).
- Спасибо [ntbowen](https://github.com/ntbowen) за [перевод всех 187 строк на упрощённый китайский](https://github.com/Nikolai752/nightfall-openwrt/pull/348) и [проверку автовыбора языка и миграции без отката](https://github.com/Nikolai752/nightfall-openwrt/pull/347#issuecomment-8096485641) на реальном устройстве AArch64 с OpenWrt 25.12.

### English

## v1.32.1 · SSH installation and recovery in three languages

- **Language selection.** The installer checks the LuCI language first, then the SSH session locale, and defaults to Russian. Use `--lang ru`, `--lang en` or `--lang zh-cn` to override it for one run. LuCI settings stay unchanged.
- **Migration and recovery.** Help, warnings, errors, journal entries and `--resume` instructions are available in all three languages. The saved `rollback.sh` uses the migration language. The confirmation word is always `MIGRATE`.
- **Preview.** Run `sh install-update.sh --help --lang en` to read the English help without installing anything. [Migration guide](https://github.com/Nikolai752/nightfall-openwrt/blob/v1.32.1/docs/PACKAGED-INSTALLS.en.md).
- Thanks to [ntbowen](https://github.com/ntbowen) for [translating all 187 messages into Simplified Chinese](https://github.com/Nikolai752/nightfall-openwrt/pull/348) and [testing automatic language selection and migration without rollback](https://github.com/Nikolai752/nightfall-openwrt/pull/347#issuecomment-8096485641) on an AArch64 device running OpenWrt 25.12.

### 中文

## v1.32.1 · SSH 安装与恢复支持三种语言

- **语言选择。** 安装程序优先使用 LuCI 语言，其次读取 SSH 会话的语言设置。无法识别时默认使用俄语。可通过 `--lang ru`、`--lang en` 或 `--lang zh-cn` 指定本次运行的语言，不会更改 LuCI 设置。
- **迁移与恢复。** 帮助、警告、错误、日志和 `--resume` 操作提示均支持三种语言。保存的 `rollback.sh` 沿用迁移时的语言。所有语言的确认词均为 `MIGRATE`。
- **预览。** 运行 `sh install-update.sh --help --lang zh-cn` 即可查看简体中文帮助，不会执行安装。[迁移指南](https://github.com/Nikolai752/nightfall-openwrt/blob/v1.32.1/docs/PACKAGED-INSTALLS.zh-CN.md)。
- 感谢 [ntbowen](https://github.com/ntbowen) [将全部 187 条消息翻译为简体中文](https://github.com/Nikolai752/nightfall-openwrt/pull/348)，并在运行 OpenWrt 25.12 的 AArch64 真机上[验证语言自动选择和无回滚迁移](https://github.com/Nikolai752/nightfall-openwrt/pull/347#issuecomment-8096485641)。

## v1.32.0 · Переход с APK на подписанные обновления TAR

- **Если Nightfall встроен в прошивку как APK**, теперь можно один раз перейти на подписанный TAR через SSH, даже при совпадении версий. После перехода обновления доступны через LuCI, SSH и Telegram. Обычным TAR-установкам миграция не нужна.
- **С откатом.** `--migrate` проверяет подпись архива, исходные APK и возможность вернуть их без сети. Локальные оригиналы можно указать через `--apk-dir`. Установщик сохраняет сопряжение Relay и проверяет его после установки.
- **Без исходных APK.** Перед запуском сохраните настройки и историю вне роутера. Режим `--migrate --no-rollback` требует ввода `MIGRATE` в терминале. Вернуть APK этим способом нельзя. При сбое может потребоваться перепрошивка.
- **После прерывания.** В режиме без отката команда `--resume` проверяет сохранённый TAR и продолжает установку. Для миграции нужен `flock`. Переход с opkg не поддерживается. [Инструкция и восстановление](https://github.com/Nikolai752/nightfall-openwrt/blob/v1.32.0/docs/PACKAGED-INSTALLS.md).
- **SSH.** Установщик показывает прогресс и результат каждого этапа.
- Спасибо [ntbowen](https://github.com/ntbowen) за [исходную реализацию](https://github.com/Nikolai752/nightfall-openwrt/pull/341) и испытания [миграции и восстановления](https://github.com/Nikolai752/nightfall-openwrt/pull/345) на x86_64 и AArch64.

### English

## v1.32.0 · Switch from APK to signed TAR updates

- **Firmware with Nightfall APKs** can now switch to signed TAR updates once over SSH, even at the same version. Subsequent updates work through LuCI, SSH and Telegram. Existing TAR installations need no migration.
- **With rollback.** `--migrate` verifies the archive signature, the original APKs and offline recovery before removing packages. Supply local originals with `--apk-dir`. The installer saves Relay pairing and checks it after installation.
- **Without original APKs.** Back up settings and history off the router first. `--migrate --no-rollback` requires typing `MIGRATE` in a terminal. This mode cannot restore APKs. A failure may require reflashing.
- **After interruption.** In no-rollback mode, `--resume` verifies the saved TAR and continues installation. Migration requires `flock` and excludes opkg. [Instructions and recovery](https://github.com/Nikolai752/nightfall-openwrt/blob/v1.32.0/docs/PACKAGED-INSTALLS.en.md).
- **SSH.** The installer shows progress and the outcome of each step.
- Thanks to [ntbowen](https://github.com/ntbowen) for the [original implementation](https://github.com/Nikolai752/nightfall-openwrt/pull/341) and for testing [migration and recovery](https://github.com/Nikolai752/nightfall-openwrt/pull/345) on x86_64 and AArch64.

### 中文

## v1.32.0 · 从 APK 迁移到签名 TAR 更新

- **预装 Nightfall APK 的固件**现在可通过 SSH 一次性切换到签名 TAR 更新，即使版本相同也能迁移。此后可通过 LuCI、SSH 或 Telegram 更新。已有 TAR 安装无需迁移。
- **可回滚模式。** `--migrate` 在卸载前验证归档签名、原始 APK 及离线恢复能力。可用 `--apk-dir` 指定本地原始包。安装程序会保存 Relay 配对信息并在安装后核对。
- **没有原始 APK 时。** 请先在路由器外备份配置和历史记录。`--migrate --no-rollback` 要求在终端输入 `MIGRATE`。此模式无法恢复 APK，失败时可能需要重新刷机。
- **中断后恢复。** 在无回滚模式下，`--resume` 会重新验证已保存的 TAR 并继续安装。迁移需要 `flock`，不支持 opkg。[迁移与恢复指南](https://github.com/Nikolai752/nightfall-openwrt/blob/v1.32.0/docs/PACKAGED-INSTALLS.zh-CN.md)。
- **SSH。** 安装程序显示各阶段进度和结果。
- 感谢 [ntbowen](https://github.com/ntbowen) 提供[初始实现](https://github.com/Nikolai752/nightfall-openwrt/pull/341)，并在 x86_64 和 AArch64 设备上测试[迁移和恢复](https://github.com/Nikolai752/nightfall-openwrt/pull/345)。

## v1.31.3 · Надёжность обновления и документация

- **Обновление на OpenWrt BusyBox.** Исправлено удаление управляющих символов из сообщений установщика: буквы в именах пакетов и путях больше не пропадают, а статус LuCI остаётся корректным однострочным JSON. Благодарим [ntbowen за #339](https://github.com/Nikolai752/nightfall-openwrt/pull/339); добавлены регрессионные проверки, включая штатный BusyBox OpenWrt ([#340](https://github.com/Nikolai752/nightfall-openwrt/pull/340)).
- **简体中文.** Расширен перевод хода подписанного обновления и ошибок проверки архива, подписи, версии и запрета понижения в LuCI. Благодарим [ntbowen за #336](https://github.com/Nikolai752/nightfall-openwrt/pull/336).
- **Сборщикам прошивок.** [Пошаговое руководство](docs/PACKAGED-INSTALLS.md) объясняет различия TAR, apk/opkg и предустановки через `files/`; пример проверяет подпись и версию архива до распаковки. Сообщение защиты от смешанного владения указывает на документацию. Благодарим [ntbowen за #338](https://github.com/Nikolai752/nightfall-openwrt/pull/338). Официального APK-канала и автоматической миграции из пакетной установки в этом выпуске нет.
- **Совместимость.** Способ штатного подписанного TAR-обновления, Collector, DNS Observer, учёт трафика, WDS, блокировки и функции Telegram не изменены.

### English

## v1.31.3 · Update reliability and documentation

- **Updates on OpenWrt BusyBox.** Fixed control-character stripping in installer messages: letters in package names and paths are preserved, and LuCI status remains valid single-line JSON. Thanks to [ntbowen for #339](https://github.com/Nikolai752/nightfall-openwrt/pull/339); added regression coverage, including stock OpenWrt BusyBox ([#340](https://github.com/Nikolai752/nightfall-openwrt/pull/340)).
- **Simplified Chinese.** Expanded translations for signed-update progress and archive, signature, version and downgrade errors in LuCI. Thanks to [ntbowen for #336](https://github.com/Nikolai752/nightfall-openwrt/pull/336).
- **Firmware builders.** The [step-by-step guide](docs/PACKAGED-INSTALLS.en.md) explains TAR, apk/opkg and `files/` preinstallation; its example verifies the archive signature and version before extraction. The mixed-ownership guard now links to the guide. Thanks to [ntbowen for #338](https://github.com/Nikolai752/nightfall-openwrt/pull/338). This release does not provide an official APK feed or automatic migration from packaged installations.
- **Compatibility.** The standard signed TAR update path, Collector, DNS Observer, traffic accounting, WDS, access blocking and Telegram features are unchanged.

### 中文

## v1.31.3 · 更新可靠性与文档

- **OpenWrt BusyBox 更新。** 修复安装程序消息中控制字符的清理方式：软件包名称和路径中的字母不再被误删，LuCI 状态保持为有效的单行 JSON。感谢 [ntbowen 的 #339](https://github.com/Nikolai752/nightfall-openwrt/pull/339)；新增回归测试，包括原版 OpenWrt BusyBox（[#340](https://github.com/Nikolai752/nightfall-openwrt/pull/340)）。
- **简体中文。** 扩充 LuCI 中签名更新进度以及归档、签名、版本和禁止降级等错误提示的译文。感谢 [ntbowen 的 #336](https://github.com/Nikolai752/nightfall-openwrt/pull/336)。
- **固件构建者。** [分步指南](docs/PACKAGED-INSTALLS.zh-CN.md) 说明 TAR、apk/opkg 与 `files/` 预装的区别，示例在解压前验证归档签名和版本。混合文件归属防护提示现指向该文档。感谢 [ntbowen 的 #338](https://github.com/Nikolai752/nightfall-openwrt/pull/338)。本版本不提供官方 APK 软件源，也不提供从软件包安装自动迁移的功能。
- **兼容性。** 常规签名 TAR 更新方式、Collector、DNS Observer、流量统计、WDS、访问封禁及 Telegram 功能均未改变。

## v1.31.2 · Имена клиентов WDS для Nightfall Relay

- **Имена на ретрансляторе.** Совместимый Nightfall Relay может запросить на основном роутере имена своих Wi-Fi-клиентов. Поиск по умолчанию выключен; после привязки одного WDS-пира отдельной учётной записи по проверенному HTTPS разрешено только чтение запрошенных имён. Правила сети, Collector, DNS Observer, учёт и распознавание трафика не изменены.
- **Без догадок по IP.** Ручная метка относится к точному MAC на подтверждённом порту моста. Для DHCP-имени нужна действующая однозначная аренда с тем же IPv4 и MAC; устаревшая запись соседа сама по себе недостаточна. Новый Relay может запросить срок действия ответа: для DHCP он не выходит за срок аренды. Неизвестные и неоднозначные устройства остаются без имени.
- **Обновление и конфиденциальность.** Сопряжение сохраняется при штатном обновлении темы. В системную резервную копию OpenWrt с сохранением настроек включены файлы пары и TLS: храните её приватно, в ней может быть закрытый ключ и хеш пароля. Эти данные не входят в пакет темы или в обычную резервную копию Nightfall. После перепрошивки проверьте наличие компонента до запуска синхронизации.
- **简体中文.** Четыре перевода ошибок проверки блокировки от [ntbowen, #334](https://github.com/Nikolai752/nightfall-openwrt/pull/334). Страницы LuCI «Устройства», «Обзор» и карточка устройства в Мониторе ресурсов теперь обращаются к каталогу при выводе ошибки блокировки. Если перевода нет, показывается исходный текст.

### English

## v1.31.2 · WDS client names for Nightfall Relay

- **Names on the repeater.** A compatible Nightfall Relay can look up names for its Wi-Fi clients on the main router. Lookup is off by default. Pairing grants a dedicated account read-only access to the requested names for one WDS peer over verified HTTPS. Network rules, Collector, DNS Observer, traffic accounting and classification are unchanged.
- **No guessing by IP.** A manual label belongs to an exact MAC confirmed on the paired bridge port. A DHCP name requires an unambiguous active lease matching both IPv4 and MAC; a stale neighbour entry alone is not enough. Newer Relay clients can request expiry times, bounded by the lease for DHCP names. Unknown or ambiguous identities remain unnamed.
- **Upgrades and privacy.** Normal theme upgrades preserve pairing. OpenWrt's system backup with settings retained includes the pairing and TLS files: keep it private, as it can contain a private key and password hash. Neither the theme package nor Nightfall's ordinary backup includes these credentials. After flashing new firmware, check that the component is installed before resuming sync.
- **Simplified Chinese.** [ntbowen's #334](https://github.com/Nikolai752/nightfall-openwrt/pull/334) adds translations for four device-blocking validation errors. The LuCI Devices and Overview pages and Resource Monitor device card now look up blocking errors in the translation catalog; untranslated replies keep their original wording.

### 中文

## v1.31.2 · 向 Nightfall Relay 提供 WDS 客户端名称

- **在中继器上显示名称。** 兼容的 Nightfall Relay 可以向主路由器查询其 Wi-Fi 客户端的名称。此功能默认关闭。配对后，专用账户只能通过经过验证的 HTTPS 只读查询一个 WDS 对端下指定设备的名称。网络规则、Collector、DNS Observer、流量统计及应用识别均未改变。
- **不凭 IP 猜测名称。** 手动名称须与已配对网桥端口上确认的 MAC 完全匹配。使用 DHCP 名称还要求有效且唯一的租约同时匹配 IPv4 和 MAC；仅有陈旧的邻居记录并不够。新版 Relay 可以请求名称的有效期，DHCP 名称不会超过租约到期时间。身份不明或有冲突时不返回名称。
- **升级与隐私。** 正常升级主题会保留配对。保留设置的 OpenWrt 系统备份包含配对和 TLS 文件，可能带有私钥和密码哈希，请勿分享。主题安装包和 Nightfall 的常规备份均不包含这些凭据。刷新固件后，应先确认组件已安装，再恢复同步。
- **简体中文本地化。** 感谢 [ntbowen 的 #334](https://github.com/Nikolai752/nightfall-openwrt/pull/334) 补充四条设备封锁校验错误的译文。LuCI 的「设备」和「概览」页面以及资源监视器的设备卡片现在会查表翻译后端返回的封锁错误；没有译文时保留原文。

## v1.31.1 · Поддержка прозрачных WDS-мостов OpenWrt

- **Wi-Fi сейчас.** Устройства за четырёхадресным WDS-мостом объединяются под подтверждённым радиопиром по таблице моста и ARP/NDP. IPv4 и IPv6 одного MAC показываются вместе; запись DHCP не обязательна. Путь при неизвестном пире показывается по имени WDS-интерфейса, неоднозначные адреса не приписываются клиентам.
- **Монитор ресурсов → Wi-Fi-клиенты.** Подтверждённые устройства за WDS появляются сразу при открытии вкладки, запросы при переключении объединяются. Сигнал и скорость связи удалённого клиента не подменяются значениями радиолинка репитера. Старое распознавание ретрансляторов с подменой MAC сохранено.
- **Доступ в интернет и беспроводная сеть.** В Обзоре сетевое оборудование выделено отдельно, в «Подключённых клиентах» Обзора и штатной беспроводной таблице подтверждённый радиопир получает метку WDS. Адреса управления остаются отдельными записями: правила, кнопки, действия, подсчёт трафика и история не изменены.
- **Совместимость и нагрузка.** Топология читается локально, без удалённого агента, паролей, Python и изменений настроек моста. При отсутствии сведений WDS сохраняется обычное отображение. Добавлены проверки смешанных сетей, IPv6, перехода между точками доступа, ошибочных ответов и интерфейса в настольном и мобильном видах.

### English

## v1.31.1 · Native OpenWrt WDS bridging

- **Wi-Fi now.** Verified endpoints behind transparent four-address WDS are grouped by their bridge port and radio peer using the local forwarding table and LAN ARP/NDP. IPv4 and IPv6 aliases of a MAC appear together without requiring a DHCP lease. An unidentified peer is labelled by its WDS interface; ambiguous addresses are not attributed.
- **Resource Monitor → Wi-Fi clients.** WDS devices load on tab entry and concurrent reads are shared. Remote client signal and link rate are not replaced with the repeater's radio measurements. Legacy proxy-MAC relay discovery remains available.
- **Internet access and wireless settings.** Overview separates confirmed network equipment; both the compact Overview and stock Network → Wireless association lists mark confirmed radio peers with WDS. Management interfaces retain independent identities, controls and rules. Traffic accounting and stored history are unchanged.
- **Compatibility and overhead.** Local, read-only discovery needs no remote agent, password, Python or bridge configuration changes. Ordinary display remains available if WDS evidence is missing. Regression tests cover mixed networks, IPv6, roaming, missing data and desktop/phone interfaces.

### 中文

## v1.31.1 · 原生 OpenWrt WDS 网桥支持

- **实时 Wi-Fi：** 通过本地转发表和 LAN 的 ARP/NDP 记录，将透明四地址 WDS 网桥后的已确认设备归入对应端口及无线对端。同一 MAC 的 IPv4、IPv6 地址合并显示，无需 DHCP 租约。无法确认对端时显示 WDS 接口名；不归属有歧义的地址。
- **资源监控 → Wi-Fi 客户端：** 打开标签页时立即读取 WDS 设备，并合并并发请求。不以中继器的无线链路数据冒充终端信号或速率。保留原有的共享 MAC 中继设备识别方式。
- **互联网访问与无线设置：** 概览单独显示已确认的网络设备，概览的紧凑客户端列表及原生「网络 → 无线」列表为已确认的无线对端添加 WDS 标记。管理接口保持独立标识、按钮及访问规则，不改变流量统计和历史记录。
- **兼容性与开销：** 本地只读识别，无需远程代理、密码、Python 或修改网桥配置。缺少 WDS 证据时保持普通显示。新增混合网络、IPv6、漫游、数据缺失及桌面和手机界面的回归测试。

## v1.31.0 · Мониторинг, трафик и надёжность управления

- **Трафик WAN и USB.** Позднее подключение диска сохраняет уже накопленный суточный итог. После переключения WAN отсчёт начинается от нового интерфейса без ложного скачка.
- **Трафик устройств.** Считаются глобальные IPv6-адреса из подтверждённых префиксов LAN; свои адреса роутера исключены, правила IPv4 и IPv6 разбираются отдельно. После смены владельца DHCP-адреса старые байты не переходят новому устройству. Неоднозначные приращения остаются в общем итоге; исправление не пересчитывает старые архивы и не расширяет блокировку IPv6 за репитером.
- **Обзор и история.** Значения «Сегодня» и «Вчера» не подменяют друг друга; просроченная скорость не выглядит текущей. При недоступном лимите conntrack сбор продолжается, отключённый ping не рисует 100% потерь. При холодном запуске история температур остаётся корректной, исчезнувший датчик помечается как недоступный. Сводка учитывает все действующие предупреждения.
- **Wi‑Fi.** Первое подключение после пустого списка попадает в события. Сбой одного радиомодуля не скрывает результаты остальных. Совет по каналу даётся только для ширины 20 МГц и при подтверждённых разрешённых частотах. Свёрнутая карточка доступа не запускает активные опросы.
- **Настройки, гостевая сеть и копии.** Одновременные изменения настроек применяются последовательно. Неудачная попытка автоотключения гостевой сети не стирает таймер. Списки настроек сохраняются при штатном sysupgrade; чтение передаваемых частей архива ограничено. При удалении Nightfall не затрагиваются отдельные установки Doctor и Observer.
- **DNS и диагностика.** Учитывается выбранный источник DNS-журнала. Observer ограничивает частоту обслуживания кэша; ревизия его нативного пакета повышена до `1.0.0-r2`. Экспорт диагностики скрывает идентификаторы; журнал и имена Wi‑Fi отображаются как текст.
- **Устройства.** Карточка открывается в окне на любой ширине экрана. Добавлены график скорости за три минуты, трафик за семь дней, сортировка, индикатор сигнала Wi-Fi и отключение интернета на один час.
- **Telegram.** Кнопка группы сохраняет связь с её идентификатором и выбранным действием после перестановки групп. На доставку суточного отчёта отведено 15 минут, попытки не чаще раза в минуту; результат отмечается после подтверждения Telegram. При потере самого ответа повтор всё ещё возможен. Если проверка маршрута не стартовала, её блокировка освобождается. Если связи с Telegram нет больше 60 секунд, бот пропускает старые команды и нажатия кнопок и сообщает о восстановлении связи. При более коротком сбое очередь сохраняется.
- **Доступ и обновления.** Для роли просмотра доступны статус, история и ограниченный набор настроек; изменение конфигурации, правил, обновления и операции с копиями требуют прав записи. Неопределённая политика WAN больше не называется безопасной. Ошибки снятия запрета nft, действий баннера устройства и установки обновления видны пользователю. Исправлен порядок последовательных тестовых сборок.
- **Персонализация.** Импорт/экспорт сохраняет порядок плиток, пороги, координаты и поля экрана входа. Скрытую плитку можно включить; исправлены ярлык Wi‑Fi в PWA, распознавание Android TV и контраст журнала. Упрощены общие стили быстрых действий без смены палитр. Фон загружает эффекты только выбранной сцены.
- **Сборка и проверки.** В примерах используются синтетические устройства. Добавлены проверки WebKit на мобильном размере и сборки трёх APK официальным OpenWrt SDK. Основным остаётся подписанный архив; нативные пакеты проверяются отдельно, без изменения способа установки.

### English

## v1.31.0 · Monitoring, traffic accounting and reliable controls

- **WAN and USB traffic.** Mounting history storage late preserves the day's running total. Switching WAN establishes a fresh counter baseline instead of adding a spurious spike.
- **Per-device accounting.** Global IPv6 addresses count only within observed LAN prefixes; router addresses are excluded and IPv4/IPv6 policy tables are interpreted separately. Reassigning a DHCP address no longer attributes old bytes to its next owner. Ambiguous increments stay in the aggregate; old archives are not reconstructed, and IPv6 enforcement behind a repeater is unchanged.
- **Overview and history.** Today and yesterday use independent values; expired rates are not shown as current. A missing conntrack limit does not stop the collector, and disabled ping is not reported as 100% loss. Cold-start temperature history stays valid, a missing sensor is marked unavailable, and the summary counts all active alerts.
- **Wi‑Fi.** The first join after an empty station list is recorded. One failed radio cannot erase the others' results. Channel advice requires a 20 MHz channel and a confirmed regulatory frequency list. A collapsed access panel no longer sends active probes.
- **Settings, guests and backups.** Concurrent configuration changes are serialized; a failed guest auto-shutdown keeps its timer. Configuration lists survive standard sysupgrade; reading backup chunks is bounded. Removing Nightfall preserves separately installed Doctor and Observer packages.
- **DNS and diagnostics.** The selected DNS log source is used. Observer bounds the frequency of cache maintenance, and its native package revision is now `1.0.0-r2`. Diagnostic exports mask identifiers; log entries and Wi‑Fi names are rendered as text.
- **Devices.** Device details open in a dialog at every screen width. The page adds a three-minute speed graph, seven days of traffic, sorting, Wi-Fi signal bars and a one-hour internet pause.
- **Telegram.** Group buttons keep their stable group ID and intended action when groups are reordered. Daily reports retry for 15 minutes, at most once per minute, and are marked sent only after acknowledgment. A lost acknowledgment can still cause a duplicate. A failed route-check start clears its lock. After more than 60 seconds offline, the bot skips queued commands and button presses and sends a recovery message. Shorter outages preserve the queue.
- **Permissions and updates.** Viewers get status, history and limited settings; configuration writes, rule changes, backups and updates require write access. Unknown WAN policy is not labelled safe. Failed nft unban, device-banner and update actions report errors. Consecutive test builds are ordered correctly.
- **Personalisation.** Import/export retains tile order, thresholds, coordinates and login fields. Hidden tiles can be re-enabled; the Wi‑Fi PWA shortcut, Android TV classification and log contrast are corrected. Quick-action styles share unchanged palettes; only the selected scene's effects load.
- **Build and verification.** Public examples now use synthetic devices. CI includes mobile-size WebKit checks and builds three APKs with the official OpenWrt SDK. The signed archive remains the default; native packages are checked independently without changing the installation method.

### 中文

## v1.31.0 · 监控、流量统计与操作可靠性

- **WAN 和 USB 流量：** 延迟挂载历史存储时保留当天累计值。切换 WAN 时以新接口计数为起点，不产生虚假峰值。
- **设备流量：** 仅统计已确认 LAN 前缀内的全球 IPv6 地址，排除路由器自身地址，并分别处理 IPv4 与 IPv6 策略表。DHCP 地址换人后，旧流量不再归入新设备；无法确定归属的增量只计入总量。不会回算旧档案，也不会改变中继后的 IPv6 封锁行为。
- **概览与历史：** 今天和昨天分别取值；过期速率不再显示为实时速度。缺少 conntrack 上限不再中断采集，停用 ping 不再显示为 100% 丢包。冷启动时温度历史格式正确；消失的传感器标为不可用，概览会统计所有生效的警报。
- **Wi‑Fi：** 空站点列表后的首次加入会记录为事件。单个无线电故障不会清空其他结果。仅对监管频率列表已确认的 20 MHz 信道提供建议。折叠访问面板后不再主动探测。
- **设置、访客网络与备份：** 并发配置写入依次执行。访客网络自动关闭失败后保留计时器。标准 sysupgrade 保留配置列表，读取备份分块时限制大小。卸载 Nightfall 时保留独立安装的 Doctor 和 Observer。
- **DNS 与诊断：** 使用实际设置的 DNS 日志来源，限制 Observer 缓存维护频率，其原生软件包修订号升至 `1.0.0-r2`。诊断导出隐藏标识符；日志条目与 Wi‑Fi 名称按纯文本显示。
- **设备。** 在所有屏幕宽度下，设备详情均在对话框中打开。新增最近三分钟的速率曲线、七天流量、排序、Wi-Fi 信号指示和暂停上网一小时的功能。
- **Telegram：** 群组按钮按稳定 ID 和原定操作执行，重新排列群组不会导致误操作。每日报告在 15 分钟内重试，间隔至少一分钟；收到确认后才标记成功。确认响应丢失时仍可能重复投递。路由检查无法启动时释放锁。 与 Telegram 断开连接超过 60 秒后，机器人会跳过积压的命令和按钮操作，并发送连接恢复通知。断线不超过 60 秒时会保留队列。
- **权限与更新：** 只读用户可查看状态、历史及有限设置；修改配置和规则、备份及更新需要写权限。未知的 WAN 策略不再标为安全。取消 nft 封锁、设备横幅操作及安装更新失败时显示错误。修正连续测试构建的版本排序。
- **个性化：** 导入和导出保留磁贴顺序、阈值、坐标及登录字段。修复重新启用隐藏磁贴、Wi‑Fi PWA 快捷方式、Android TV 分类与日志对比度。快捷操作共用样式但保留原配色，仅加载所选背景场景的效果。
- **构建与验证：** 公开示例使用合成设备数据。CI 新增移动尺寸 WebKit 检查，并通过官方 OpenWrt SDK 构建三个 APK。默认仍使用已签名压缩包；原生软件包独立验证，不改变安装方式。

## v1.30.34 · Проверка установки через зеркала

- По результатам проверки **@ntbowen** на роутере в Китае первым зеркалом стало `gh-proxy.com`, запасным — `ghproxy.net`.
- Установка одной командой через зеркала проверяет загрузчик по SHA-256, а установщик и архив по подписи usign. Обновления из LuCI и Telegram используют тот же установщик, запрещают понижение версии и регистрируют китайский перевод.
- Монитор читает настройки как данные. Бот ждёт связи с Telegram и пропускает очередь старых команд перед началом работы.

### English

## v1.30.34 · Verified installation through mirrors

- Thanks to **@ntbowen** for testing on a router in mainland China. The installer now tries `gh-proxy.com` first and uses `ghproxy.net` as a fallback.
- The one-line mirror command checks the bootstrap hash and verifies signatures on the installer and archive. LuCI and Telegram use the same installer, prevent downgrades and register the Chinese translation.
- The monitor reads settings as data. The bot waits for Telegram and skips queued commands before polling.

### 中文

## v1.30.34 · 镜像安装验证

- 感谢 **@ntbowen** 在中国大陆的路由器上进行实测。安装程序现优先使用 `gh-proxy.com`，并将 `ghproxy.net` 作为备用镜像。
- 镜像一键安装先校验引导脚本的 SHA-256，再验证安装程序和归档的 usign 签名。LuCI 与 Telegram 共用安装程序，禁止自动降级并注册简体中文翻译。
- 监控程序仅将设置作为数据读取。机器人会等待 Telegram 连接成功，跳过积压的旧命令后再开始轮询。

## v1.30.33 · Настройки монитора ресурсов и китайский перевод

- **Монитор ресурсов → Настройки.** На телефоне при открытии виден режим мониторинга, остальные разделы раскрываются по нажатию. На широком экране все семь разделов расположены в две колонки. Создать резервную копию можно в разделе «Хранение истории и резервные копии», перезагрузить роутер — в меню «Действия».
- **Telegram.** Сохранение настроек монитора и возврат к значениям по умолчанию больше не меняют параметры Telegram, включая пороги оповещений о работе вентилятора.
- **Китайский перевод.** Переведены новые настройки, сообщения диагностики RPC в Telegram и ошибки при настройке доступа в интернет, включая предупреждение об общем MAC ретранслятора.
- [Благодарность] Спасибо **@ntbowen** за перевод диагностики RPC и сообщений об ошибках доступа в интернет на упрощённый китайский язык (#326).

### English

## v1.30.33 · Resource Monitor settings and Simplified Chinese translations

- **Resource Monitor → Settings.** On phones, the monitoring mode is open by default. Tap any other section to expand it. Wide screens show all seven sections in two columns. Create a backup under History storage and backups or reboot the router from the Actions menu.
- **Telegram.** Saving monitor settings or restoring their defaults now preserves Telegram settings, including fan alert thresholds.
- **Simplified Chinese.** Translations now cover the new settings, Telegram RPC diagnostics and internet access errors, including the warning about a repeater’s shared MAC address.
- [Acknowledgements] Thank you to **@ntbowen** for translating RPC diagnostics and internet access errors into Simplified Chinese (#326).

### 中文

## v1.30.33 · 资源监控设置与简体中文翻译

- **资源监控 → 设置。** 手机上默认展开“监控模式”，点按即可展开其他分区。宽屏上七个分区分两列显示。可在“历史存储与备份”中创建备份，在“操作”菜单中重启路由器。
- **Telegram。** 保存监控设置或恢复默认值时，Telegram 设置保持不变，包括风扇告警阈值。
- **简体中文。** 补充了新增设置、Telegram RPC 诊断信息和互联网访问设置错误的翻译，包括中继器共享 MAC 地址的提示。
- [致谢] 感谢 **@ntbowen** 为 RPC 诊断信息和互联网访问错误提示补充简体中文翻译（#326）。

## v1.30.32 · Устройства, Wi-Fi и безопасное восстановление DNS

- **Статус → Устройства.** Страница открывается списком с поиском по имени, IP и MAC. Карту можно выбрать вместо списка. В карточке сначала видны скорость сейчас и трафик за сегодня; имя, группа, расписание и лимит открываются отдельно. При отсутствии данных о подключении устройство больше не помечается как проводное.
- **Обзор → Wi-Fi сейчас.** В карточке устройства можно выбрать замер сигнала за последний час или столбец трафика за последние 24 часа: загрузка и отдача показаны отдельно. Для клиента за ретранслятором подписан сигнал самого ретранслятора. Кнопка закрытия остаётся видимой на телефоне; обновление списка не сбивает фокус. Если одна точка доступа не отвечает, клиенты остальных не исчезают.
- **Подключённые клиенты и аренды DHCP.** На «Обзоре» у подключённых станций компактная строка с раскрываемыми подробностями. На телефоне аренды IPv4 и IPv6 показывают адрес и срок действия без пустых полей; имеющиеся идентификаторы DHCPv6 и кнопка закрепления адреса сохранены. Страницы настройки беспроводной сети и DHCP не изменены.
- **Доступ в интернет на «Обзоре» и в «Мониторе ресурсов».** Новый фильтр «Заблокированы» показывает действующие ограничения независимо от подключения к локальной сети. В строке видны причина, время по часам роутера или расход лимита. На «Обзоре» действия открываются по нажатию, в широкой карточке монитора кнопки видны сразу. На OpenWrt с BusyBox снова можно сохранять и снимать ограничения без ложного сообщения «Настройки доступа заняты» (#324).
- **Клиенты за Wi-Fi-ретранслятором.** Общий MAC защищён и при запуске с пустым кешем, даже если у ретранслятора есть своя аренда. Для отдельного клиента нужна однозначная действующая аренда DHCPv4 с конечным сроком. LuCI и Telegram показывают, когда правило не подтверждено в nftables, и предупреждают, что за ретранслятором с подменой MAC блокируется только IPv4. IPv6 остаётся доступен.
- **Лимиты трафика.** Дневной лимит учитывает расход каждого MAC отдельно. После обновления отсчёт начинается с новых замеров. Прежняя статистика по IP сохраняется и не расходует лимит нового владельца адреса.
- **Монитор ресурсов → Wi-Fi.** На телефоне список клиентов стал компактнее. График в карточке показывает время и уровень выбранного замера, не соединяет пропуски линией и отличает пятиминутные средние старше часа от свежих измерений.
- **Трафик и DNS.** Учёт приложений не перезаписывает несохранённые изменения DHCP. Если прежние параметры dnsmasq не удалось вернуть, Nightfall сохраняет их копию для повтора и останавливает удаление до очистки файлов. При обновлении OpenWrt с сохранением настроек в список включены правила приложений и копия параметров DNS. Ответы CNAME без идентификатора запроса больше не смешиваются; «сегодня» в истории трафика определяется по календарю роутера. При показе IP-истории файл больше не читается дважды; учёт трафика и сохранённая история не меняются.
- **Telegram.** После установки бот сообщает фактический результат: обновлено, восстановлена прежняя версия, произошла ошибка или результат не подтверждён. При неудачном откате сообщает о необходимости ручного восстановления; если Telegram не принял сообщение, бот повторяет отправку результата, а не установку.

### English

## v1.30.32 · Devices, Wi-Fi and safer DNS restoration

- **Status → Devices.** The page opens as a list searchable by name, IP or MAC; the map is an alternative view. The device panel shows current rates and today’s traffic first, with name, group, schedule and quota in expandable sections. An unknown connection is no longer labelled as wired.
- **Overview → Wi-Fi now.** Select a signal sample from the past hour or a traffic bar from the past 24 hours to read the values. Download and upload are shown separately. For a client behind a repeater, the signal is labelled as the repeater’s link. The close button stays visible on phones, refreshes preserve keyboard focus, and one unresponsive access point no longer hides clients from the others.
- **Associated stations and DHCP leases.** On Overview, compact station rows expand for details. On phones, IPv4 and IPv6 leases show the address and expiry without empty fields; DHCPv6 identifiers and the address reservation action are retained when present. The Wireless and DHCP configuration pages are unchanged.
- **Internet access on Overview and Resource Monitor.** The Blocked filter shows current restrictions independently of LAN presence. Rows show the reason, router-local schedule times or quota usage. Expand a row for actions on Overview or use quick actions on wide Monitor cards. Saving and removing rules works again on BusyBox without a false busy error (#324).
- **Clients behind a Wi-Fi repeater.** A shared MAC is protected even on cold start with a management lease. Individual restrictions require a unique, active DHCPv4 lease with a finite expiry. LuCI and Telegram show unconfirmed nftables rules and warn that only IPv4 is blocked behind a MAC-translating repeater. IPv6 remains unaffected.
- **Traffic quotas.** Daily quota usage is tracked per MAC from new samples after the upgrade. Existing IP totals are preserved and do not count against a new owner’s quota.
- **Resource Monitor → Wi-Fi.** Client rows take up less space on phones. The device chart shows the time and level of the selected sample, leaves gaps where no measurements exist and distinguishes five-minute averages older than an hour from recent readings.
- **Traffic and DNS.** Application accounting leaves pending DHCP edits alone. If dnsmasq settings cannot be restored, Nightfall keeps the snapshot for another attempt and stops uninstallation before removing files. OpenWrt upgrades that keep settings also preserve custom app rules and the DNS settings snapshot. CNAME replies without query IDs are no longer mixed, and traffic history uses the router’s calendar for “today”. Showing per-IP history no longer reads its file twice; traffic accounting and stored history are unchanged.
- **Telegram.** After an installation attempt the bot reports the updater’s result: success, previous version restored, failure or unconfirmed outcome. A failed rollback is flagged for manual recovery. If Telegram does not accept the notification, the bot retries delivery, not installation.

### 中文

## v1.30.32 · 设备列表、Wi-Fi 与 DNS 设置恢复

- **状态 → 设备。** 默认显示列表，可按名称、IP 或 MAC 地址搜索，也可切换到地图。设备面板先显示当前速率和今日流量，名称、分组、计划与限额按需展开。无法确定连接类型时不再标为有线。
- **概览 → 当前 Wi-Fi。** 可选择过去一小时的信号采样点或过去 24 小时的流量柱，查看时间和数值。下载和上传分开显示；对于中继器后的客户端，图表明确标注信号来自中继器链路。手机上的关闭按钮保持可见，刷新列表不会打断键盘焦点，某个接入点无响应也不会隐藏其他接入点的客户端。
- **已连接的客户端与 DHCP 租约。** 概览中的客户端列表采用紧凑布局，可展开查看详情。手机上的 IPv4 和 IPv6 租约显示地址和剩余时间，省略空字段，保留已有的 DHCPv6 标识及地址保留按钮。无线网络和 DHCP 设置页面不变。
- **概览和资源监视器中的互联网访问。** “已阻止”筛选当前受限的设备，与局域网连接状态分开显示。设备行显示原因、路由器本地时间或限额用量。概览中展开设备行即可操作，宽屏监视器还提供快捷按钮。修复了使用 BusyBox 的 OpenWrt 上误报设置忙、无法保存或解除访问限制的问题（#324）。
- **Wi-Fi 中继器后的客户端。** 即使刚启动时缓存为空且中继器有自己的管理租约，也会保护共享 MAC 地址。单独限制客户端需要唯一、有效且有到期时间的 DHCPv4 租约。LuCI 与 Telegram 会标明未确认的 nftables 规则，并提示替换 MAC 地址的中继器后仅阻止 IPv4，IPv6 不受限制。
- **流量限额。** 升级后，每日限额从新采样开始按 MAC 地址单独计量。原有的 IP 流量统计会保留，不会占用新设备的限额。
- **资源监控 → Wi-Fi。** 手机上的客户端列表更紧凑。设备图表显示所选采样点的时间与信号强度，缺少测量数据的区间保留为空白；超过一小时的数据按五分钟平均值显示，与近期实测值区分。
- **流量与 DNS。** 应用流量统计不会覆盖尚未应用的 DHCP 更改。若无法恢复 dnsmasq 设置，Nightfall 会保留快照以便重试；卸载程序会在删除文件前停止。保留设置升级 OpenWrt 时，自定义应用规则和 DNS 设置快照也会保留。不再混用没有查询标识符的 CNAME 响应；流量历史按路由器的本地日期判断“今天”。显示 IP 历史时不再重复读取文件；流量统计和已保存的历史记录不变。
- **Telegram。** 安装结束后，机器人区分更新成功、已恢复旧版、出错以及结果未确认。若回滚失败，会提示手动恢复。如果 Telegram 未接收通知，机器人只重试发送结果，不会重新安装。

## v1.30.31 · Свои правила приложений, клиенты Wi-Fi и Telegram

- В «Обзоре» откройте «Трафик по приложениям» → «Не распознано» и назначьте домен новому или существующему приложению. В «Моих правилах» можно объединять домены и точные назначения IP, выбирать значок, отключать правило и удалять адреса по одному. Для сохранённых доменов доступна обратимая группировка истории.
- В «Wi-Fi сейчас» имя ретранслятора раскрывает список клиентов, а кружок открывает карточку устройства с графиками. На телефоне сигнал и кнопка отключения выровнены. Улучшена читаемость в стеклянной теме.
- Добавлено распознавание TVIP и уточнён учёт сеансов «Ассистента» при смене серверов. При свёртке таблицы приложений и восстановлении истории сохраняются итоги. Исправлена сортировка больших объёмов на OpenWrt.
- Обновлены статус, виджет и отчёты Telegram. При отказе в правке бот сохраняет прежнюю панель до успешной замены. Кнопки работают без утилиты paste. Отмена аннулирует подтверждение перезапуска, а сети по таймеру остаются в списке гостевого Wi-Fi.

### English

## v1.30.31 · Custom application rules, Wi-Fi clients and Telegram

- Assign an unrecognized domain to an existing or new app from Overview → Traffic by application. My rules groups domains and exact IP endpoints under one icon. Disable a rule, remove individual addresses or optionally regroup matching historical domains.
- Select a repeater name to expand its clients or an avatar to open device charts. Mobile signal and disconnect controls align, with improved contrast on light glass.
- Added TVIP recognition and refined Assistant session detection across relay changes. Traffic totals survive table compaction and history restoration. Large counters sort correctly on OpenWrt.
- Refreshed Telegram status, widget and reports. The bot keeps the old panel until its replacement succeeds and works without paste. Cancel invalidates restart confirmations. Timed guest networks stay accessible.

### 中文

## v1.30.31 · 自定义应用规则、Wi-Fi 客户端与 Telegram

- 在概览的应用流量卡片中，可将未识别的域名归入新应用或已有应用。“我的规则”支持为多个域名和精确 IP 目标设置统一图标、停用规则、单独删除地址，以及按完全匹配的域名重新归类历史记录。
- 点击中继器名称即可展开客户端，点击头像可查看设备图表。移动端信号和断开按钮已对齐，并提高了浅色玻璃主题的对比度。
- 新增 TVIP 识别，改进了 Ассистент 切换中继服务器时的识别。应用表压缩和历史恢复时保留流量总计，修复了 OpenWrt 大数值排序。
- 更新了 Telegram 状态、组件和报告。新面板发送成功后才清理旧面板，无需 paste 工具。取消操作会使重启确认失效，定时访客网络在启用后仍可管理。

## v1.30.30 · Быстрые действия и Wi-Fi на планшетах

- В «Мониторе ресурсов» кнопка «⚡ Действия» рядом с «Паузой» доступна на всех вкладках. На телефоне панель открывается снизу. «Обновить данные» выполняет один опрос даже на паузе. «Проверить интернет» открывает диагностику шлюза, интернета и DNS. (#83)
- Перезапуск Wi-Fi и сети доступен на соответствующих вкладках, пробуждение по Wake-on-LAN — в «Устройствах», копирование и скачивание отчёта — в «Диагностике», перезагрузка роутера — в «Настройках». Перезапуск и перезагрузка требуют подтверждения.
- На планшетах с шириной окна 641–899 пикселей скорость и время подключения клиентов Wi-Fi больше не переносятся по одному символу. (#238)

### English

## v1.30.30 · Quick actions and tablet Wi-Fi layout

- The ⚡ Actions button next to Pause is available on every Resource Monitor tab. On phones the panel opens at the bottom. Refresh data runs one poll even while paused. Check internet opens diagnostics for the gateway, internet connection and DNS. (#83)
- Restart Wi-Fi or networking on the corresponding tab, wake a device under Devices, copy or download a report under Diagnostics, or reboot the router under Settings. Restarts and reboots require confirmation.
- Wi-Fi client link speeds and connection times no longer wrap one character at a time at viewport widths of 641–899 pixels. (#238)

### 中文

## v1.30.30 · 快捷操作与平板电脑 Wi-Fi 布局

- 资源监控各标签页的“暂停”旁均有“⚡ 操作”按钮。手机上面板从底部打开。“刷新数据”可在暂停期间单次采样。“检查互联网连接”会打开诊断页面，检查网关、互联网和 DNS。 (#83)
- 在 Wi-Fi 和网络标签页可分别重启无线网络和网络服务，在设备页可通过局域网唤醒设备，在诊断页可复制或下载报告，在设置页可重启路由器。重启前需要确认。
- 在视口宽度为 641–899 像素的平板电脑上，Wi-Fi 客户端的连接速率和在线时长不再逐字换行。 (#238)

## v1.30.29 · Стеклянный интерфейс и совместимость Telegram со Steer

- [Обзор] Исправлены заголовки окон «Не распознано» и «Диагностика распознавания»: устранено повторное размытие стеклянной поверхности и появление лишней подложки.
- [TG Bot] Улучшено оформление диалогов в стиле «Стекло». Поля ввода и выпадающие списки получили более заметные границы и индикаторы фокуса.
- [TG Bot] Исправлено кольцо обнаруженных интеграций: центр остаётся прозрачным, без сплошной заливки акцентным цветом.
- [TG Bot] Заголовки таблиц «Опросы за 24 ч» и «Потери» больше не имеют непрозрачной подложки и прокручиваются вместе со строками во всех стилях.
- [Настройки] Улучшена видимость полей, выпадающих списков и второстепенных кнопок в стиле «Стекло» и macOS с включённым стеклом.
- [История] В ежедневном отчёте, карточке устройства и истории Wi-Fi прокручивается внутреннее содержимое; полоса прокрутки остаётся внутри скруглённых границ окна, заголовок и кнопки не прокручиваются.
- [Telegram / Steer] Улучшена совместимость VPN-маршрутизации: при наличии полноценного iproute2 Nightfall использует `ip-full` напрямую вместо зависимости от порядка команд в PATH. Работа проверена на Steer 2.5.0 и 2.7.0.
- [Telegram / Диагностика] Проверка маршрута учитывает код завершения команды и точное имя интерфейса. При ошибке отображаются данные поиска маршрута; защита от выхода через WAN при недоступности выбранного VPN сохранена.
- [Telegram / Системные компоненты] В VPN-режиме добавлены обнаружение, проверка и установка недостающего `ip-full` через штатное исправление компонентов; существующий пользователь и настройки маршрута сохраняются.
- [Локализация] Дополнен китайский перевод детализации трафика по IP, включая IPv6 и элементы пассивного DNS Observer.
- [Локализация] Исправлен перевод динамических ошибок Telegram при отправке тестового сообщения и резервной копии, определении Chat ID, обнаружении выходов и проверке маршрутов.
- [Тестирование] Расширены автоматические проверки интерфейса, маршрутизации, системных компонентов и локализации. Повышена стабильность браузерных тестов, включая мобильные размеры iPhone 15 Pro Max и iPhone 16 Pro Max.
- [Благодарность] Спасибо **@ntbowen** за дополнение китайского перевода и исправление локализации динамических ошибок Telegram ([#300](https://github.com/Nikolai752/nightfall-openwrt/pull/300), [#317](https://github.com/Nikolai752/nightfall-openwrt/pull/317)).
- [Благодарность] Спасибо **@tatadmins** за помощь в диагностике маршрутизации Telegram и проверку исправления на Steer 2.5.0 ([#280](https://github.com/Nikolai752/nightfall-openwrt/issues/280)).

### English

## v1.30.29 · Glass interface and Telegram compatibility with Steer

- [Overview] Fixed the unrecognized traffic and classification diagnostics dialog headers, removing redundant backdrop blur and unwanted background overlays.
- [TG Bot] Improved Glass dialog styling with more visible input fields, dropdown borders and focus indicators.
- [TG Bot] Fixed the integration ring: its center remains transparent instead of being filled with the accent color.
- [TG Bot] Removed opaque table header backgrounds in the 24-hour polling and packet loss dialogs. Headers now scroll with the rows in all appearance styles.
- [Settings] Improved input, dropdown and secondary button outlines in Glass and macOS with glass effects enabled.
- [History] Daily reports, device details and Wi-Fi history dialogs now scroll internally, keeping scrollbars inside the rounded boundaries and headers and buttons stationary.
- [Telegram / Steer] Improved VPN routing compatibility: Nightfall explicitly uses `ip-full` when available rather than relying on PATH order. Verified with Steer 2.5.0 and 2.7.0.
- [Telegram / Diagnostics] Kernel route verification checks command exit status and exact interface names. Routing errors include lookup details, while protection against unintended WAN fallback is preserved.
- [Telegram / System Components] VPN mode now detects, verifies and installs missing `ip-full` through the component repair action, preserving the existing user and route settings.
- [Localization] Added missing Simplified Chinese translations for IP traffic details, IPv6 and passive DNS Observer elements.
- [Localization] Fixed dynamic Telegram error translations for test messages, backups, Chat ID detection, exit discovery and route checks.
- [Testing] Expanded automated UI, routing, system component and localization coverage. Improved browser test reliability, including iPhone 15 Pro Max and iPhone 16 Pro Max viewport sizes.
- [Acknowledgements] Thank you to **@ntbowen** for the Chinese translations and dynamic Telegram error localization fixes ([#300](https://github.com/Nikolai752/nightfall-openwrt/pull/300), [#317](https://github.com/Nikolai752/nightfall-openwrt/pull/317)).
- [Acknowledgements] Thank you to **@tatadmins** for helping diagnose and verify the Telegram routing fix on Steer 2.5.0 ([#280](https://github.com/Nikolai752/nightfall-openwrt/issues/280)).

### 中文

## v1.30.29 · 玻璃风格界面与 Telegram 的 Steer 兼容性

- [概览] 修复未识别流量和识别诊断弹窗的标题区域，消除重复背景模糊和多余的背景覆盖层。
- [TG Bot] 改进玻璃风格弹窗，增强输入框、下拉列表边框及焦点指示效果。
- [TG Bot] 修复集成状态环形指示器，圆环中心保持透明，不再被强调色填充。
- [TG Bot] 移除 24 小时轮询和丢包详情弹窗中的不透明表头背景，所有外观风格的表头均随内容滚动。
- [设置] 增强玻璃风格及启用玻璃效果的 macOS 风格中输入框、下拉列表和次要按钮的边框可见性。
- [历史记录] 每日报告、设备详情及 Wi-Fi 历史弹窗改为内部滚动，滚动条保持在圆角边界内，标题和按钮固定显示。
- [Telegram / Steer] 改进 VPN 路由兼容性：存在完整的 `ip-full` 时直接使用，不再依赖 PATH 中命令的排列顺序。已在 Steer 2.5.0 和 2.7.0 上验证。
- [Telegram / 诊断] 内核路由验证检查命令退出状态及准确的接口名称，错误信息包含路由查询详情，并保留防止意外回退至 WAN 的保护机制。
- [Telegram / 系统组件] VPN 模式新增 `ip-full` 检测、验证及缺失时的组件修复安装功能，保留已有用户和路由设置。
- [本地化] 补充 IP 流量详情、IPv6 和被动 DNS Observer 相关的简体中文翻译。
- [本地化] 修复 Telegram 测试消息、备份、Chat ID 检测、出口发现及路由检查中的动态错误消息翻译。
- [测试] 扩展界面、路由、系统组件和本地化自动化测试，提高浏览器测试稳定性，包括 iPhone 15 Pro Max 和 iPhone 16 Pro Max 屏幕尺寸。
- [致谢] 感谢 **@ntbowen** 补充中文翻译并修复 Telegram 动态错误的本地化问题（[#300](https://github.com/Nikolai752/nightfall-openwrt/pull/300)、[#317](https://github.com/Nikolai752/nightfall-openwrt/pull/317)）。
- [致谢] 感谢 **@tatadmins** 协助诊断 Telegram 路由问题并在 Steer 2.5.0 上验证修复（[#280](https://github.com/Nikolai752/nightfall-openwrt/issues/280)）。

## v1.30.28 · Мобильный интерфейс и диагностика сети

- [Мобильный интерфейс] Выпадающие списки LuCI помещаются в доступную область экрана, раскрываются вверх или вниз и прокручиваются независимо от окна. Длинные адреса и названия переносятся, фон списка непрозрачный, в поле остаётся выбранное значение. Штатные списки браузера не изменены.
- [Таблицы] Значок и надпись пустого состояния центрируются на всю ширину мобильной таблицы, в том числе в современной разметке LuCI с tbody.
- [Обзор] В окнах «Трафик за сутки» и «Хранилище» выровнены полосы и значения. На узких экранах полосы располагаются под подписями. Переключатель журнала блокировок больше не получает лишний фон при наведении.
- [Монитор ресурсов] Разделы «Скрипты без отдельного процесса» и «Справка по настройкам» получили единый акцентный шеврон. Список скриптов сохраняет состояние раскрытия при автоматическом обновлении и фильтрации.
- [Диагностика] WAN-шлюз определяется по фактическому маршруту ядра. При отсутствии ответа на ICMP проверяется состояние соседа на канальном уровне. Если интернет работает, отсутствие ответа шлюза отображается как предупреждение, а не ошибка; предупреждения учитываются в истории проверок.
- [Благодарность] Спасибо **@yurik56** за сообщение о проблеме мобильных списков и помощь в её диагностике ([#200](https://github.com/Nikolai752/nightfall-openwrt/issues/200)).

### English

## v1.30.28 · Mobile interface and network diagnostics

- [Mobile UI] LuCI dropdowns fit the available viewport, open above or below the field and scroll independently of the dialog. Long addresses and names wrap, menus have an opaque background, and the field displays the selected value. Native browser selects are unchanged.
- [Tables] Empty-state icons and text are centered across the full width of mobile tables, including modern LuCI markup with tbody.
- [Overview] Daily traffic and storage detail dialogs have aligned bars and values. On narrow screens the bars sit below the labels. The block log toggle no longer gains an unwanted hover background.
- [Resource Monitor] Scripts without a separate process and settings help use matching accent chevrons. The scripts list retains its expanded or collapsed state during automatic refresh and filtering.
- [Diagnostics] The WAN gateway is determined from the actual kernel route. If ICMP receives no response, the link-layer neighbor state is checked. An unresponsive gateway is reported as a warning rather than an error when the internet works; warnings are reflected in check history.
- [Acknowledgements] Thank you to **@yurik56** for reporting and helping diagnose the mobile dropdown issue ([#200](https://github.com/Nikolai752/nightfall-openwrt/issues/200)).

### 中文

## v1.30.28 · 移动端界面与网络诊断

- [移动端] LuCI 下拉列表适应可用屏幕空间，可向上或向下展开，并在弹窗内独立滚动。较长的地址和名称可换行，列表背景不透明，选择框显示已选值。浏览器原生选择框保持不变。
- [表格] 移动端空表格的图标和文字在整个表格宽度内居中，包括带有 tbody 的新版 LuCI 表格。
- [概览] 对齐每日流量和存储详情弹窗中的进度条及数值。窄屏下进度条位于标签下方。修复封锁日志切换按钮悬停时多余的背景。
- [资源监控] 无独立进程的脚本列表与设置帮助采用统一的强调色箭头。脚本列表在自动刷新和筛选时保留展开或折叠状态。
- [诊断] 根据内核实际路由确定 WAN 网关。ICMP 无响应时检查链路层邻居状态。如果互联网连接正常，网关无响应显示为警告而非错误，检查历史也会记录警告。
- [致谢] 感谢 **@yurik56** 报告移动端下拉列表问题并协助诊断（[#200](https://github.com/Nikolai752/nightfall-openwrt/issues/200)）。

## v1.30.27 · Telegram в мониторе ресурсов

- На вкладке TG Bot видны состояние бота, активный маршрут и четыре карточки показателей. Настройки и диагностика открываются в отдельных окнах с собственной прокруткой.
- Графики связи с Telegram API и доступности бота используют оформление «Обзора» и по умолчанию показывают сутки. Для API также доступны час и семь дней. Подсказки показывают время и значения, пропуски в истории опросов остаются пустыми.
- В «Опросах» доступны 48 получасовых интервалов. «История доступности» показывает время сбоя, восстановление и длительность. Столбцы выровнены для коротких и длинных событий.
- Разделены данные о вызовах API, проверках без ответа и этапах задержки. Статус маршрута можно посмотреть отдельно от выбора VPN-выхода.

### English

## v1.30.27 · Telegram in Resource Monitor

- The TG Bot tab shows bot status, the active route and four metric cards. Settings and diagnostics open in separate scrollable dialogs.
- API latency and bot availability charts use the Overview style and default to 24 hours. API history also supports one hour and seven days. Tooltips show times and values, and missing polling data leaves gaps.
- Polls lists 48 half-hour intervals. Availability history shows outages, recovery times and durations in aligned columns.
- API calls, unanswered checks and latency stages have separate views. Route status opens independently of VPN exit selection.

### 中文

## v1.30.27 · 资源监控中的 Telegram

- TG Bot 标签页显示机器人状态、当前路由和四张指标卡片。设置和诊断分别在可滚动的弹窗中打开。
- API 延迟和机器人可用性图表沿用概览页的样式，默认显示最近 24 小时。API 还可切换到 1 小时或 7 天。提示框显示时间和数值，缺失的轮询数据保留为空白。
- 轮询统计按半小时分为 48 个时段。可用性历史按列对齐故障、恢复时间和持续时长。
- API 调用、未响应的检查和延迟分解分别显示。可以单独查看路由状态，无需打开 VPN 出口选择窗口。

## v1.30.26 · Ресурсы Nightfall и распознавание приложений через Steer

- Добавлена категория «Удалённый доступ» для «Ассистента», AnyDesk, RustDesk, TeamViewer, Splashtop и Chrome Remote Desktop. Появились точные правила по IP, протоколу и порту. При однозначном позднем DNS-ответе сборщик может уточнить предыдущий замер.

- В карточке «Трафик по приложениям» списки «Не распознано» и «Диагностика распознавания» открываются в отдельных окнах с поиском и прокруткой.
- Исправлена обработка параллельных CNAME в нумерованном журнале dnsmasq. Добавлены проверка локальных DNS-портов, Plati.Market и узел DigiSeller.
- В «Трафике по приложениям» за сегодня можно посмотреть вклад каждого источника, объём расхождений и крупнейшие назначения «Прочего». Домен vkuserlive.net закреплён за VK Видео.

- [Распознавание] Индикатор показывает долю трафика, для которого удалось определить приложение. В расчёт входят все приложения за выбранный период. Уточнены правила для Wildberries, Apple и IPv6. Поздний ответ DNS Observer может вывести новые байты активного соединения из «Прочего».

- [Монитор ресурсов] На вкладке «Обзор» появился сворачиваемый блок «Ресурсы Nightfall». Он показывает нагрузку на процессор и память за последние пять минут, состояние компонентов, время последнего учёта и сохранения истории.
- [Трафик по приложениям] Nightfall может распознавать сервисы внутри общего канала по DNS-карте Steer 2.7.0 и новее. Карточка показывает объём и долю такого трафика для выбранного устройства и периода. Эти байты уже входят в общий итог.
- [Точность учёта] Если позднее приходит DNS-ответ конкретного устройства, сборщик уточняет приложение для новых байтов соединения. При конфликте приложений на одном IP адрес остаётся в «Прочем». Без Steer прежние способы распознавания продолжают работать.
- [Steer] В карточке приложений отдельно показаны совпадения IP с действующей картой и трафик, для которого Steer помог определить приложение. Однозначная запись Steer может уточнить одиночное «Прочее» от dnsmasq. Данные устройства и конфликты на общих IP сохраняют приоритет.
- [Диагностика] В «Ресурсах Nightfall» видны состояние импорта Steer, число записей и уникальных IP, время загрузки карты и пик памяти скрипта.
- [Благодарность] Спасибо команде **Steer** и лично **@xyzmean** за то, что откликнулись на запрос Nightfall и реализовали [команду `steer dns-map` в Steer 2.7.0](https://github.com/splify2/steer/issues/45#issuecomment-7749112540). Благодаря вам Nightfall может различать сервисы без отдельного канала маршрутизации для каждого приложения.

### English

## v1.30.26 · Nightfall resources and app identification with Steer

- Added Remote access for Ассистент, AnyDesk, RustDesk, TeamViewer, Splashtop and Chrome Remote Desktop, exact IP/protocol/port rules and correction of the previous sample on unambiguous late DNS answers.

- Open unrecognized traffic and attribution diagnostics in separate searchable dialogs from the app traffic card.
- Fixed overlapping CNAME replies in numbered dnsmasq logs. Added a local DNS port check, Plati.Market and a DigiSeller host.
- Today’s app diagnostics show attribution by source, overlapping disagreements and top Other destinations. VK Video now owns vkuserlive.net.

- [Identification] A progress bar shows the share of traffic identified across all apps in the selected period. Updated Wildberries, Apple and IPv6 matching. A late DNS Observer answer can identify subsequent bytes on a connection previously shown under Other.

- [Resource Monitor] The new collapsible Nightfall resources panel on Overview shows five minutes of CPU and memory usage, component status, the last accounting run and the last history save.
- [Application traffic] Nightfall can use the DNS map in Steer 2.7.0 and later to identify services that share a routing channel. The card shows the bytes and percentage identified through Steer for the selected device and period. These bytes are already included in the total.
- [Accounting] A later device-specific DNS answer can correct the app for subsequent bytes on a connection. Conflicting app labels on a shared IP remain under Other. Existing methods continue to work without Steer.
- [Steer] The app card separates live IP map matches from traffic identified through Steer. A single unclassified dnsmasq label can be refined when Steer agrees on one app. Device-specific evidence and shared IP conflicts retain priority.
- [Diagnostics] Nightfall resources shows the import status, record and unique IP counts, import time and peak memory used by the import script.
- [Acknowledgements] Thank you to the **Steer** developers, especially **@xyzmean**, for responding to Nightfall’s request and [implementing `steer dns-map` in Steer 2.7.0](https://github.com/splify2/steer/issues/45#issuecomment-7749112540). This lets Nightfall distinguish services without a separate routing channel for each app.

### 中文

## v1.30.26 · Nightfall 资源监控与 Steer 应用识别

- 新增远程访问分类，支持 Ассистент、AnyDesk、RustDesk、TeamViewer、Splashtop 和 Chrome Remote Desktop。支持精确 IP、协议和端口规则，可根据明确的延迟 DNS 响应修正上一次采样。

- 应用流量卡片中的未识别流量和识别诊断分别在可搜索的独立窗口中打开。
- 修复了带编号的 dnsmasq 日志中的并发 CNAME 解析，新增本地 DNS 端口检查、Plati.Market 和 DigiSeller 主机。
- 今天的应用诊断显示各来源的流量、来源冲突和“其他”的主要目标。vkuserlive.net 归入 VK 视频。

- [应用识别] 进度条显示所选时段内所有已识别应用的流量占比。改进了 Wildberries、Apple 和 IPv6 的匹配规则。DNS Observer 的延迟响应可以识别之前归入“其他”的连接的后续流量。

- [资源监控] “概览”新增可折叠的 Nightfall 资源面板，显示最近五分钟的 CPU 和内存使用情况、各组件状态、上次流量统计及历史记录保存时间。
- [应用流量] Nightfall 可通过 Steer 2.7.0 及以上版本的 DNS 映射识别共用路由通道的服务。卡片显示所选设备和时段内通过 Steer 识别的流量及占比。这部分流量已计入总量。
- [流量统计] 收到特定设备的 DNS 响应后，采集器可以修正该连接后续流量的应用归属。同一 IP 对应多个冲突的应用时，流量仍归入“其他”。未安装 Steer 时，原有识别方式仍可使用。
- [Steer] 应用卡片分别显示与有效映射匹配的 IP 流量和通过 Steer 额外识别的流量。若 dnsmasq 仅有一条未分类的域名记录，Steer 可以补充明确的应用归属。设备级信息和共享 IP 冲突仍优先处理。
- [诊断] Nightfall 资源面板显示导入状态、记录数、不同 IP 数、导入耗时及导入脚本的峰值内存。
- [致谢] 感谢 **Steer** 开发团队，特别是 **@xyzmean**，响应 Nightfall 的需求，在 [Steer 2.7.0 中实现了 `steer dns-map` 命令](https://github.com/splify2/steer/issues/45#issuecomment-7749112540)。有了这项功能，Nightfall 无需为每个应用单独设置路由通道即可区分不同服务。

## v1.30.25 · Управление доступом и обновление графиков

- [Доступ в интернет] Если роутер не смог применить правило, Nightfall сообщает об ошибке. Сохранённое правило остаётся для повторной попытки. Журнал и уведомления обновляются после успешного применения.
- [Устройства] Одновременные изменения из LuCI и Telegram записываются по очереди, чтобы сохранить правки разных устройств и групп.
- [Обзор] Медленные ответы больше не заменяют свежие замеры. Карточки используют один запрос, когда им одновременно нужна одна и та же история.
- [Графики] При переподключении интерфейса пропуски остаются на своих местах. Пустые ряды исчезнувших интерфейсов удаляются из кеша.
- [Перезагрузка] Если за три минуты не удалось подтвердить возвращение роутера, «Обзор» предлагает обновить страницу вручную.
- [Сборка] Исходники темы, «Обзора», стилей, Telegram, сборщика статистики и управления доступом разделены на 104 части. Из них собираются девять файлов по прежним путям. Исправлены права запуска утилиты подготовки Telegram.

### English

## v1.30.25 · Internet access controls and chart updates

- [Internet access] Nightfall reports an error if the router cannot apply a rule. The saved rule remains available for retry. Logs and notifications reflect successfully applied changes.
- [Devices] Changes from LuCI and Telegram are written in sequence to preserve concurrent edits to devices and groups.
- [Overview] Slow responses no longer overwrite newer samples. Cards share a request when they need the same history at the same time.
- [Charts] Gaps stay at the correct timestamps when an interface reconnects. Empty series for disconnected interfaces are removed from the cache.
- [Reboot] If the router’s return cannot be confirmed within three minutes, Overview prompts you to refresh the page manually.
- [Build] The theme, Overview, styles, Telegram, collector and access control sources are split into 104 parts. They build into nine files at their existing paths. The Telegram provisioning helper now has executable permissions.

### 中文

## v1.30.25 · 互联网访问控制与图表更新

- [互联网访问] 路由器无法应用规则时，Nightfall 会提示错误，并保留已保存的规则以便重试。规则成功应用后才会更新日志并发送通知。
- [设备] 依次写入来自 LuCI 和 Telegram 的更改，避免同时修改设备或分组时丢失设置。
- [概览] 响应较慢的请求不会再覆盖较新的采样数据。多个卡片同时需要相同的历史数据时会共用一次请求。
- [图表] 接口重新连接后，缺失的数据仍对应原来的时间点。已断开接口的空数据序列会从缓存中清除。
- [重启] 如果三分钟内无法确认路由器已恢复在线，概览页面会提示手动刷新。
- [构建] 主题、概览、样式、Telegram、采集器和访问控制的源代码已拆分为 104 个部分，构建后仍按原路径生成九个文件。已修复 Telegram 初始化工具的执行权限。

## v1.30.24 · Модульная структура монитора ресурсов

- [Монитор] Код вкладок, стили и сбор данных разделены на модули LuCI. Все 13 вкладок сохранили прежний вид и расположение. Основной файл `monitor.js` сократился с 6 253 до 421 строки.
- [Обновление данных] «Обзор» и «Сеть» используют один расчёт скорости для выбранного интерфейса. Интервал обновления монитора остался прежним — 2 секунды.
- [Тесты] Добавлены автоматические проверки паузы и возобновления опроса, восстановления после ошибки и сохранения данных графиков при повторном открытии монитора.

### English

## v1.30.24 · Modular resource monitor

- [Monitor] The tabs, styles and data collector now live in separate LuCI modules. All 13 tabs retain their layout and order. The main `monitor.js` file went from 6,253 lines to 421.
- [Data updates] Overview and Network share the same speed calculation for the selected interface. The monitor still refreshes every two seconds.
- [Tests] New automated checks cover pausing and resuming polling, recovering from a failed sample and restoring chart data when the monitor reopens.

### 中文

## v1.30.24 · 资源监视器模块化

- [监视器] 将各选项卡、样式和数据采集逻辑拆分为独立的 LuCI 模块。全部 13 个选项卡均保留原有布局和顺序。主文件 `monitor.js` 从 6,253 行精简至 421 行。
- [数据更新] 概览和网络选项卡共用所选接口的速率计算结果。监视器仍每 2 秒刷新一次。
- [测试] 新增自动化测试，涵盖暂停和恢复轮询、采样失败后恢复以及重新打开监视器时恢复图表数据。

## v1.30.23 · Точный учёт трафика после простоя и автоматическое определение IPv6 за репитером

- [Исправлено] **Повторный учёт трафика** — если соединение ненадолго пропадало из таблицы conntrack, при его возвращении весь загруженный объём мог повторно попасть в статистику. Теперь Collector до 120 секунд хранит последние счётчики таких потоков и при продолжении соединения учитывает только прирост.
- [Добавлено] **Автоматическое определение IPv6 за репитером** — Nightfall связывает новый временный IPv6 с устройством по данным DHCPv6 или сетевым сообщениям DAD и MLDv2. При наличии достаточных данных вручную обновлять привязку после переподключения к Wi-Fi больше не нужно.
- [Улучшено] **Устройства за общим MAC-адресом** — при сопоставлении адресов проверяются действующие DHCP-аренды, подсказки LuCI и таблица соседей. Общий MAC репитера не используется для объединения клиентов. При конфликте автоматическая привязка отклоняется.
- [Улучшено] **Распознавание YouTube и других приложений** — если устройство запрашивает DNS по IPv6, а загружает данные по IPv4, Nightfall учитывает связь обоих адресов с одним устройством. Это уменьшает долю трафика в категории «Прочее · Нет DNS-имени».
- [Добавлено] **Индикаторы в «Обзоре»** — в карточке «Трафик по приложениям» отображаются состояния DNS Observer и Collector. Индикатор VPN / Direct показывает, определён ли маршрут для сегодняшнего трафика.
- [Производительность] **Оптимизация Collector** — на Cudy WR3000U время обработки DNS-карты из 7 367 записей сократилось с 47 до 2 секунд. После удаления 16 устаревших записей содержимое карт у обеих версий совпало.
- [Улучшено] **Хранение DNS-записей** — срок хранения записей задаётся параметром `DNS_KEEP_HOURS` от 6 до 168 часов. При обновлении сохраняется явно заданное значение.
- [Исправлено] **Детализация по IP назначения** — при достижении лимита в 5000 строк сохраняются записи с наибольшей суммой входящего и исходящего трафика. Исправлена сортировка на сборках OpenWrt с BusyBox.
- [Исправлено] **Запуск служб** — устранён повторный запуск Collector при обновлении, усилена защита от одновременного запуска нескольких экземпляров. DNS Observer точнее определяет LAN-интерфейс в конфигурациях с нестандартным именем моста.
- [Исправлено] **История на USB** — при ошибке восстановления Collector блокирует перезапись сохранённой истории. При перезапуске службы сохраняются ещё не записанные на накопитель данные из оперативной памяти.
- [Совместимость] **OpenWrt 25.12** — добавлена поддержка обоих форматов ответа `ubus call dhcp ipv6leases` с разделами `device` и `interface`. В готовом архиве DNS Observer по-прежнему предназначен для AArch64.
- [Обновление] **Накопленная статистика** — ранее записанные суточные итоги и история приложений сохраняются. Исправления применяются к новым замерам без пересчёта прошлых периодов.
- [Документация] **Руководства на трёх языках** — добавлены инструкции по учёту трафика и восстановлению статистики. В архив включены Apache License 2.0 и уведомления о сторонних компонентах.
- [Проверка] **PR #297** — успешно пройдены `check` и `Test build archive`. На Cudy WR3000U с репитером RE3000 проверены смена временного IPv6 и распознавание YouTube. Возврат пропавших потоков и раздельный учёт клиентов за одним репитером проверены на тестовых данных.

### English

## v1.30.23 · Accurate traffic accounting after idle periods and automatic IPv6 identification behind repeaters

- [Fixed] **Double counting** — a connection briefly missing from a conntrack snapshot could add its entire lifetime traffic again. Collector keeps the last counters for up to 120 seconds and counts only the increase when the same flow resumes.
- [Added] **Automatic IPv6 identification behind repeaters** — Nightfall links new temporary IPv6 addresses to devices using DHCPv6 or DAD and MLDv2 messages. When sufficient evidence is available, reconnecting to Wi-Fi no longer requires a manual mapping update.
- [Improved] **Clients sharing a repeater MAC** — active DHCP leases, LuCI host hints and the neighbour table help distinguish clients. A shared repeater MAC cannot merge clients. Conflicting automatic mappings are rejected.
- [Improved] **YouTube and other applications** — DNS queries over IPv6 can now be matched more reliably to IPv4 downloads from the same device, reducing traffic classified as having no DNS name.
- [Added] **Overview indicators** — the application traffic card shows DNS Observer and Collector status. The VPN / Direct indicator shows whether routes have been identified for today's traffic.
- [Performance] **Collector optimization** — on a Cudy WR3000U, processing a DNS map with 7,367 entries took 2 seconds, down from 47 seconds. Both versions discarded 16 expired entries and retained the same 7,351 records.
- [Improved] **DNS retention** — set `DNS_KEEP_HOURS` from 6 to 168 hours to control retention. Updates preserve explicitly configured values.
- [Fixed] **Destination IP details** — once the table reaches 5,000 rows, entries with the highest combined download and upload totals are retained. Sorting now works correctly on OpenWrt builds using BusyBox.
- [Fixed] **Service startup** — updates avoid starting Collector twice. Concurrent startup protection and LAN interface selection for DNS Observer on custom bridge configurations have been improved.
- [Fixed] **USB history** — a failed restore blocks writes to the saved history. Restarting Collector preserves counters still waiting to be saved from RAM.
- [Compatibility] **OpenWrt 25.12** — both `device` and `interface` layouts of `ubus call dhcp ipv6leases` are supported. The bundled DNS Observer still targets AArch64.
- [Update] **Existing statistics** — daily totals and application history are preserved. Fixes apply to new samples without recalculating past periods.
- [Documentation] **Guides in three languages** — added instructions for traffic accounting and restoring statistics. The archive includes the Apache License 2.0 and third-party notices.
- [Verification] **PR #297** — `check` and `Test build archive` passed. Temporary IPv6 rotation and YouTube identification were tested on a Cudy WR3000U with an RE3000 repeater. Returning flows and separate client accounting were verified with synthetic traffic.

### 中文

## v1.30.23 · 改进空闲后的流量统计，自动识别中继器后的 IPv6 地址

- [修复] **流量重复统计** — 连接短暂从 conntrack 快照中消失后，重新出现时可能重复计入全部历史流量。Collector 现在最多保留 120 秒的计数记录，同一连接恢复后仅统计增量。
- [新增] **自动识别中继器后的 IPv6 地址** — Nightfall 可根据 DHCPv6 信息或 DAD 和 MLDv2 报文，将新的临时 IPv6 地址关联到设备。信息充分时，重新连接 Wi-Fi 后无需手动更新绑定。
- [改进] **共用中继器 MAC 地址的设备** — 结合有效 DHCP 租约、LuCI 主机提示和邻居表区分客户端。不会仅凭中继器的共享 MAC 地址合并设备，信息冲突时拒绝自动绑定。
- [改进] **YouTube 等应用识别** — 设备通过 IPv6 查询 DNS、通过 IPv4 下载时，能更准确地关联同一设备的两个地址，减少归入“无 DNS 名称”的流量。
- [新增] **概览状态指示器** — 应用流量卡片显示 DNS Observer 和 Collector 的运行状态。VPN / Direct 指示器显示当天流量的路由识别情况。
- [性能] **Collector 优化** — 在 Cudy WR3000U 上，处理含 7,367 条记录的 DNS 映射表所需时间从 47 秒缩短至 2 秒。两个版本均剔除了 16 条过期记录，保留的 7,351 条记录完全一致。
- [改进] **DNS 记录保留时间** — 可通过 `DNS_KEEP_HOURS` 将保留时间设为 6 至 168 小时。升级时保留已明确设置的值。
- [修复] **目标 IP 明细** — 达到 5000 行上限后，优先保留下载和上传总量最大的记录。修复 OpenWrt 上 BusyBox 的排序兼容性问题。
- [修复] **服务启动** — 避免升级时重复启动 Collector，加强并发启动保护，改进 DNS Observer 对自定义 LAN 网桥的识别。
- [修复] **USB 历史数据** — 恢复失败后阻止覆盖已保存的历史记录。重启 Collector 时保留内存中尚未写入存储设备的统计数据。
- [兼容性] **OpenWrt 25.12** — 支持 `ubus call dhcp ipv6leases` 返回的 `device` 和 `interface` 两种结构。安装包内的 DNS Observer 仍适用于 AArch64。
- [更新] **已有统计数据** — 保留每日统计和应用历史记录。修复仅对新采样生效，不重新计算过去的数据。
- [文档] **三语指南** — 新增流量统计和恢复统计数据的说明。安装包包含 Apache License 2.0 和第三方声明。
- [验证] **PR #297** — `check` 和 `Test build archive` 均已通过。在 Cudy WR3000U 和 RE3000 中继器上验证了临时 IPv6 地址切换和 YouTube 识别。使用模拟流量验证了连接恢复和多客户端独立计量。

## v1.30.22 · Пассивный DNS Observer и точная идентификация трафика

- [Добавлено] **DNS Observer**: пассивно связывает DNS-имена, IP-адреса и клиентов сети, чтобы точнее определять приложения и уменьшать долю нераспознанного трафика. Собирает DNS-ответы на LAN-интерфейсе с поддержкой IPv4/IPv6, CNAME-цепочек, TTL, клиентского IP и наблюдаемого Ethernet MAC. Observer ведёт отдельную атомарно обновляемую карту и восстанавливает кэш после перезапуска.
- [Добавлено] **Интеграция с учётом приложений**: DNS-данные Observer проходят через существующий каталог `apps.list` и пользовательские правила. Клиентская привязка сохраняется до этапа conntrack-учёта; существующие `dns.map` и смещение dnsmasq не заменяются.
- [Добавлено] **Учёт по IP назначения**: добавлены отдельные дневные и исторические данные по адресу назначения, с фильтрацией по устройству и раздельным отображением VPN, Direct и Unknown.
- [Улучшено] **Каталог приложений**: расширены правила Apple, Google, Microsoft, YouTube и других сервисов по результатам анализа DNS-журнала и сверки доменных источников. Сохранён приоритет специализированных категорий, включая YouTube, Google Drive, Google Photos, Google Meet, Google Play и OneDrive, над общими правилами поставщиков.
- [Исправлено] **Общие CDN и anycast IP**: разные клиенты могут иметь независимые ассоциации одного IP. Конфликтующие приложения для одного устройства и IP остаются неоднозначными; классификация больше не зависит от того, какой DNS-ответ пришёл последним.
- [Исправлено] **DNS TTL для активных соединений**: DNS-классификация сохраняется за conntrack-потоком до его завершения после истечения TTL; новый поток получает свежую классификацию, а ранее нераспознанный активный поток может быть классифицирован при появлении DNS-связи.
- [Добавлено] **Device Map**: добавлено отдельное сопоставление IP и MAC на основе действующих DHCP-аренд, LuCI Host Hints и neighbour table. DHCP остаётся приоритетным источником; неоднозначные подсказки не используются для объединения устройств.
- [Улучшено] **IPv6 за ретранслятором**: добавлены явные проверяемые связи privacy IPv6-адреса с MAC устройства через `/etc/nightfall-device-map.list`. MAC принимается только при действующей DHCP-аренде; DHCP остаётся выше ручной связи, конфликтующие записи остаются неразрешёнными.
- [Исправлено] **IPv6-идентификация**: адреса нормализуются; разные неидентифицированные IPv6-клиенты больше не объединяются в одну строку. IPv6- и IPv4-адреса одного устройства объединяются только при подтверждённой связи с endpoint MAC.
- [Исправлено] **Клиенты за Cudy RE3000**: общий proxy MAC репитера не принимается за MAC каждого downstream-устройства. Link-local EUI-64 может восстановить MAC клиента только при совпадении с действующей DHCP-арендой; глобальные IPv6 privacy addresses не объединяются по MAC репитера.
- [Улучшено] **Управление Observer**: Observer запускается отдельным экземпляром procd с автоматическим перезапуском и только при включённом учёте приложений и отключённом Lite-режиме.
- [Совместимость] **Только AArch64**: релизный root-архив включает статический DNS Observer, собранный для OpenWrt 25.12.6 / MediaTek Filogic / AArch64; в этой версии Observer запускается только на AArch64 (`aarch64`/`arm64`). На других архитектурах Observer не запускается, остальные функции Nightfall продолжают работать. LAN-интерфейс определяется автоматически через ubus/UCI; `br-lan` не задан жёстко. Отдельный OpenWrt feed package собирается целевым toolchain.
- [Безопасность] **Границы пассивного анализа**: Observer не перенаправляет DNS, не меняет dnsmasq, firewall, Steer или VPN-маршрутизацию. Текущая реализация анализирует неповреждённые UDP DNS-ответы на портах 53/5300; DNS over TCP, DoH, DoT, DoQ и фрагментированные IP-пакеты не декодируются.
- [Документация] Добавлено руководство по архитектуре Observer, формату карт, сборке, тестированию и ограничениям: `docs/dns-observer.md`.
- [Тесты] Добавлены проверки DNS-парсера и кэша, CNAME/TTL, client-scoped accounting, общих CDN, каталога приложений, Device Map, IPv6, RE3000 proxy MAC, обновления и проверки релизного архива.
- [Проверка] Последние проверки PR #294: `check` и `Test build archive` завершились успешно. Архив проверяется на SHA-256, наличие Observer и статический AArch64 ELF.
- [Благодарность] **@Dushnilin**: за Tachyon Lists и доменные наработки, использованные как один из источников для сверки каталога приложений и YouTube.

### English

## v1.30.22 · Passive DNS Observer and accurate traffic identification

- [Added] **DNS Observer**: passively links DNS names, IP addresses, and LAN clients to improve application identification and reduce unrecognized traffic. It collects LAN DNS responses with IPv4/IPv6, CNAME-chain, TTL, client-IP, and observed Ethernet-MAC support. Observer maintains a separate atomically updated map and restores its cache after restart.
- [Added] **Application accounting integration**: Observer DNS data is classified through the existing `apps.list` catalog and user rules. Client association is preserved through conntrack accounting; the existing `dns.map` and dnsmasq offset are not replaced.
- [Added] **Destination IP accounting**: introduced separate daily and historical destination-address data, with device filtering and distinct VPN, Direct, and Unknown route totals.
- [Improved] **Application catalog**: expanded Apple, Google, Microsoft, YouTube, and other service rules using DNS-log analysis and cross-checks against domain sources. Specific categories, including YouTube, Google Drive, Google Photos, Google Meet, Google Play, and OneDrive, retain precedence over broad vendor rules.
- [Fixed] **Shared CDN and anycast IPs**: different clients can maintain independent associations for the same IP. Conflicting applications for one device/IP remain ambiguous; classification no longer depends on the most recent DNS response.
- [Added] **Device Map**: added dedicated IP-to-MAC resolution using active DHCP leases, LuCI Host Hints, and the neighbour table. DHCP remains authoritative; ambiguous hints are not used to merge devices.
- [Fixed] **IPv6 identity**: addresses are normalized, and distinct unidentified IPv6 clients no longer collapse into one row. IPv4 and IPv6 addresses are grouped only when their endpoint MAC relationship is established.
- [Fixed] **Cudy RE3000 clients**: a repeater's shared proxy MAC is no longer treated as the endpoint MAC of every downstream device. Link-local EUI-64 recovery is accepted only when it matches an active DHCP lease; global IPv6 privacy addresses are not grouped by repeater MAC.
- [Improved] **Observer supervision**: Observer runs as a dedicated procd instance with automatic respawn, only when application accounting is enabled and Lite mode is disabled.
- [Compatibility] **AArch64 only**: this release root archive includes a static DNS Observer built for OpenWrt 25.12.6 / MediaTek Filogic / AArch64. Observer runs only on `aarch64`/`arm64`; other architectures keep the remaining Nightfall functionality without Observer. The LAN interface is detected through ubus/UCI rather than hardcoded as `br-lan`. A separate OpenWrt feed package is built with the target toolchain.
- [Security] **Passive inspection boundaries**: Observer does not redirect DNS or modify dnsmasq, firewall, Steer, or VPN routing. The current implementation parses unfragmented UDP DNS responses on ports 53/5300; DNS over TCP, DoH, DoT, DoQ, and fragmented IP packets are not decoded.
- [Documentation] Added the Observer architecture, map format, build, test, and limitations guide: `docs/dns-observer.md`.
- [Tests] Added coverage for DNS parsing and cache, CNAME/TTL, client-scoped accounting, shared CDNs, application catalog, Device Map, IPv6, RE3000 proxy MAC, updates, and release archive validation.
- [Verification] The latest PR #294 checks, `check` and `Test build archive`, completed successfully. The archive is checked for SHA-256, Observer presence, and a static AArch64 ELF binary.
- [Thanks] **@Dushnilin** for Tachyon Lists and domain research used as one of the sources for cross-checking the application catalog and YouTube rules.

### 中文

## v1.30.22 · 被动 DNS Observer 与精准流量识别

- [新增] **DNS Observer**：被动关联 DNS 名称、IP 地址和 LAN 客户端，以提高应用识别准确度并减少未识别流量。它在 LAN 接口收集 DNS 响应，支持 IPv4/IPv6、CNAME 链、TTL、客户端 IP 和观测到的以太网 MAC。Observer 使用独立的原子更新映射，并在重启后恢复缓存。
- [新增] **应用流量统计集成**：Observer DNS 数据通过现有的 `apps.list` 目录和用户规则进行分类。客户端关联信息保留到 conntrack 统计阶段；原有 `dns.map` 和 dnsmasq 偏移量不会被替换。
- [新增] **目标 IP 统计**：新增独立的目标地址每日及历史数据，支持按设备筛选，并分别统计 VPN、Direct 和 Unknown 路由。
- [改进] **应用目录**：根据 DNS 日志分析及域名来源交叉核对，扩展 Apple、Google、Microsoft、YouTube 等服务规则。YouTube、Google Drive、Google Photos、Google Meet、Google Play 和 OneDrive 等专用分类继续优先于宽泛的厂商规则。
- [修复] **共享 CDN 与 anycast IP**：不同客户端可以为同一 IP 保留独立关联。同一设备/IP 的应用冲突保持为歧义状态，不再由最后收到的 DNS 响应决定分类。
- [新增] **Device Map**：新增独立 IP 与 MAC 映射，依据有效 DHCP 租约、LuCI Host Hints 和 neighbour table 进行解析。DHCP 保持最高优先级；存在歧义的提示不会用于合并设备。
- [修复] **IPv6 设备识别**：统一规范化 IPv6 地址，不同的未识别 IPv6 客户端不再合并为同一记录。只有确认属于同一 endpoint MAC 时，才会合并 IPv4 和 IPv6 地址。
- [修复] **Cudy RE3000 客户端**：不再将中继器共享 proxy MAC 误认为所有下游设备的 MAC。只有 link-local EUI-64 恢复出的 MAC 与有效 DHCP 租约匹配时才进行关联；全局 IPv6 privacy address 不会根据中继器 MAC 合并。
- [改进] **Observer 服务管理**：Observer 作为独立 procd 实例运行并支持自动重启，仅在启用应用统计且关闭 Lite 模式时启动。
- [兼容性] **仅限 AArch64**：本版本 root 归档包含为 OpenWrt 25.12.6 / MediaTek Filogic / AArch64 构建的静态 DNS Observer；Observer 仅在 `aarch64`/`arm64` 上运行。其他架构仍可使用 Nightfall 的其余功能，但不提供 Observer。LAN 接口通过 ubus/UCI 自动检测，不再硬编码为 `br-lan`。独立 OpenWrt feed 软件包使用目标 toolchain 构建.
- [安全] **被动分析边界**：Observer 不重定向 DNS，也不修改 dnsmasq、firewall、Steer 或 VPN 路由。当前版本解析端口 53/5300 上未分片的 UDP DNS 响应；不解析 DNS over TCP、DoH、DoT、DoQ 和分片 IP 数据包。
- [文档] 新增 Observer 架构、映射格式、构建、测试及限制说明：`docs/dns-observer.md`。
- [测试] 新增 DNS 解析与缓存、CNAME/TTL、客户端独立统计、共享 CDN、应用目录、Device Map、IPv6、RE3000 proxy MAC、更新及发布归档验证测试。
- [验证] PR #294 最新的 `check` 和 `Test build archive` 检查均已成功完成。归档验证包括 SHA-256、Observer 文件存在性及静态 AArch64 ELF 检查。
- [致谢] 感谢 **@Dushnilin** 提供 Tachyon Lists 和域名研究成果，用于交叉核对应用目录及 YouTube 规则。

## v1.30.21 · Надёжное скачивание обновлений через зеркала GitHub

- [Улучшено] **Устойчивость загрузки релизов**: при сбое прямого доступа к GitHub установщик и обновлятор LuCI используют резервные публичные зеркала; успешное зеркало сохраняется в /tmp для последующих загрузок.
- [Улучшено] **Проверка обновлений**: если GitHub Releases API недоступен, обновлятор использует резервный latest.json из репозитория.
- [Безопасность] **Целостность и подлинность релиза**: загрузка через зеркало не отменяет проверку SHA-256 и подписи usign; архив с неверной контрольной суммой или подписью не устанавливается.
- [Исправлено] **Переводы ошибок Telegram API**: сообщения об ошибках, поступающие от backend, проходят через систему локализации, включая карточки текущего состояния и истории.
- [Благодарность] **@ntbowen**: за реализацию резервных зеркал GitHub и вклад в локализацию ошибок Telegram API.

### English
## v1.30.21 · Reliable update downloads through GitHub mirrors

- [Improved] **Release download resilience**: when direct GitHub access fails, the installer and LuCI updater fall back to public mirrors; a working mirror is cached in /tmp for subsequent downloads.
- [Improved] **Update checks**: if the GitHub Releases API is unavailable, the updater falls back to the repository's latest.json.
- [Security] **Release integrity and authenticity**: mirror downloads still undergo SHA-256 and usign signature verification; archives with an invalid checksum or signature are rejected.
- [Fixed] **Telegram API error localization**: backend-sourced error messages now pass through the translation system, including live status and history cards.
- [Thanks] **@ntbowen** for implementing GitHub mirror fallback and contributing Telegram API error localization.

### 中文
## v1.30.21 · 通过 GitHub 镜像提高更新下载可靠性

- [改进] **发布包下载可靠性**：直接访问 GitHub 失败时，安装程序和 LuCI 更新器会回退到公共镜像；可用镜像会缓存在 /tmp 中，供后续下载使用。
- [改进] **更新检查**：如果 GitHub Releases API 不可用，更新器会改用仓库中的 latest.json。
- [安全] **发布包完整性与真实性**：通过镜像下载的文件仍会进行 SHA-256 和 usign 签名验证；校验和或签名无效的归档不会安装。
- [修复] **Telegram API 错误本地化**：来自后端的错误消息现在会经过翻译系统处理，包括实时状态卡片和历史记录卡片。
- [致谢] 感谢 **@ntbowen** 实现 GitHub 镜像回退功能，并为 Telegram API 错误本地化作出贡献。

## v1.30.20 · Полная китайская локализация библиотеки фонов и экрана входа

- [Улучшено] **Упрощённая китайская локализация темы**: добавлены переводы категорий библиотеки фонов, сезонных режимов, элементов поиска и избранного, настроек снега и интерактивных эффектов.
- [Улучшено] **Экран входа**: переведены подсказки восстановления доступа, сообщения об ошибке авторизации, предупреждения Caps Lock и раскладки клавиатуры, а также связанные элементы персонализации.
- [Улучшено] **Статус Telegram**: добавлены китайские подписи состояния бота и доступности Bot API в интерфейсе обзора.
- [Улучшено] **Мониторинг вентилятора**: дополнены китайские переводы заголовка предупреждения о перегреве, порога PWM, условия предупреждения при максимальном PWM и роста температуры.
- [Проверка] Автор PR #282 выполнил проверку покрытия кириллических строк JavaScript темы и проверил компиляцию каталога po2lmo на устройстве с v1.30.18.
- [Благодарность] **@ntbowen**: за вклад в китайскую локализацию Nightfall.

### English
## v1.30.20 · Expanded Simplified Chinese localization for backgrounds and login

- [Improved] **Simplified Chinese theme localization**: added translations for background-library categories, seasonal modes, search and favorites, snow controls, and interactive effects.
- [Improved] **Login page**: translated password-recovery guidance, authentication error messages, Caps Lock and keyboard-layout warnings, and related personalization labels.
- [Improved] **Telegram status**: added Chinese labels for bot status and Bot API availability in the overview.
- [Improved] **Fan monitoring**: completed Chinese translations for the overheating warning section, PWM warning threshold, maximum-PWM warning condition, and temperature-rise label.
- [Verification] The author of PR #282 performed a coverage scan of Cyrillic strings in the theme JavaScript and verified po2lmo catalog compilation on a v1.30.18 device.
- [Thanks] **@ntbowen** for contributing Simplified Chinese localization to Nightfall.

### 中文
## v1.30.20 · 扩展背景库与登录页面的简体中文本地化

- [改进] **主题简体中文本地化**：新增背景库分类、季节模式、搜索与收藏、降雪控制及交互特效相关翻译。
- [改进] **登录页面**：补充密码恢复说明、登录错误提示、Caps Lock 和键盘布局警告，以及相关个性化选项的翻译。
- [改进] **Telegram 状态**：为概览页面中的机器人状态和 Bot API 可用性添加中文标签。
- [改进] **风扇监控**：补全过热警告标题、PWM 警告阈值、最大 PWM 警告条件和温升标签的中文翻译。
- [验证] PR #282 作者对主题 JavaScript 中的西里尔字母字符串进行了覆盖检查，并在运行 v1.30.18 的设备上验证了 po2lmo 语言目录编译。
- [致谢] 感谢 **@ntbowen** 为 Nightfall 简体中文本地化作出的贡献。

## v1.30.19 · Мониторинг вентилятора и Telegram-предупреждения

- [Добавлено] **Мониторинг PWM/RPM вентилятора**: автоматическое обнаружение доступных каналов hwmon, отображение текущего PWM и доступных оборотов.
- [Добавлено] **Режимы источника вентилятора**: автоматический поиск, ручное указание sysfs-путей и полное отключение сбора показателей. В ручном режиме при недоступном или пустом пути автоматический поиск не включается.
- [Добавлено] **График и обзор**: текущие значения PWM/RPM отображаются в обзоре, значок вентилятора вращается в соответствии с PWM и останавливается при нулевом значении; история PWM выводится отдельной линией, а легенда и подсказка показывают актуальное значение. Если устройство не предоставляет данные вентилятора или подходящий датчик не обнаружен, элементы вентилятора не отображаются; остальные функции монитора продолжают работать в штатном режиме.
- [Добавлено] **Telegram-предупреждения о перегреве**: опциональное уведомление при длительной работе вентилятора на высоком PWM и продолжающемся росте температуры; настраиваются порог, длительность, рост температуры и пауза между повторными сообщениями.
- [Улучшено] **Отказоустойчивость**: отсутствие датчика, недоступные sysfs-пути и выключенный режим не мешают сбору остальных показателей монитора.
- [Документация] Добавлено руководство по режимам вентилятора, ручной настройке PWM/RPM и условиям Telegram-предупреждений: `docs/fan-monitoring.md`.
- [Тесты] Добавлены проверки источников PWM/RPM, Telegram-предупреждений и браузерные проверки отображения вентилятора на настольных и мобильных экранах.
- [Благодарность] **@rn777**: за аппаратное тестирование мониторинга PWM/RPM и проверку интерфейса на Banana Pi BPI-R4 Pro 8X.

### English
## v1.30.19 · Fan monitoring and Telegram alerts

- [Added] **Fan PWM/RPM monitoring**: automatically discover available hwmon channels and display current PWM and available fan speed.
- [Added] **Fan source modes**: automatic discovery, manual sysfs paths, or fully disabled fan telemetry. In manual mode, an empty or unavailable path does not trigger automatic discovery.
- [Added] **Charts and overview**: show current PWM/RPM readings in the overview; the fan icon spins according to PWM and stops at zero. Plot PWM history as a separate series, with live values in the legend and tooltip. If the device does not expose fan data or no supported sensor is detected, fan-specific elements remain hidden and all other monitor features continue to work normally.
- [Added] **Telegram overheating alerts**: optional notification when the fan remains at a high PWM level while temperature continues to rise; configure the PWM threshold, hold time, temperature rise, and repeat cooldown.
- [Improved] **Fault tolerance**: missing sensors, unavailable sysfs paths, and disabled fan monitoring do not interrupt other monitor metrics.
- [Documentation] Added a guide to fan modes, manual PWM/RPM configuration, and Telegram alert conditions: `docs/fan-monitoring.md`.
- [Tests] Added PWM/RPM source tests, Telegram alert tests, and browser checks for fan display on desktop and mobile layouts.
- [Thanks] **@rn777** for hardware testing of PWM/RPM monitoring and UI verification on the Banana Pi BPI-R4 Pro 8X.

### 中文
## v1.30.19 · 风扇监控与 Telegram 告警

- [新增] **风扇 PWM/RPM 监控**：自动发现可用的 hwmon 通道，并显示当前 PWM 和可读取的风扇转速。
- [新增] **风扇数据源模式**：支持自动发现、手动指定 sysfs 路径，或完全关闭风扇数据采集。手动模式下，如果路径为空或不可用，不会自动切换到自动发现。
- [新增] **图表与概览**：在概览中显示当前 PWM/RPM 数据；风扇图标根据 PWM 转速旋转，并在 PWM 为零时停止。将 PWM 历史记录绘制为独立曲线，并在图例和提示框中显示实时数值。如果设备未提供风扇数据或未检测到受支持的传感器，则不显示风扇相关界面，监控器的其他功能仍正常运行。
- [新增] **Telegram 过热告警**：当风扇长时间保持高 PWM 且温度持续上升时，可选择发送通知；支持配置 PWM 阈值、持续时间、温升和重复通知冷却时间。
- [改进] **故障容错**：传感器缺失、sysfs 路径不可用或关闭风扇监控时，不会影响其他监控指标。
- [文档] 新增风扇模式、PWM/RPM 手动配置和 Telegram 告警条件说明：`docs/fan-monitoring.md`。
- [测试] 新增 PWM/RPM 数据源测试、Telegram 告警测试，以及桌面和移动端风扇显示浏览器测试。
- [致谢] 感谢 **@rn777** 在 Banana Pi BPI-R4 Pro 8X 上对 PWM/RPM 监控功能和界面进行硬件测试。

## v1.30.18 · Новые живые фоны и восстановление зимнего оформления

- [Добавлено] **Семь живых Canvas-эффектов**: добавлены динамические фоновые эффекты с анимацией и реакцией на указатель.
- [Добавлено] **Живые фоны мира**: Mountains, Waves, Forest и Space получили отдельные анимированные Canvas-сцены.
- [Улучшено] **Общая архитектура Canvas**: новые сцены используют общую инфраструктуру жизненного цикла и отрисовки.
- [Исправлено] **Зимнее оформление входа**: восстановлены сезонные украшения на экране авторизации — ёлка, снеговик и фонари; обновлён кэш сезонного модуля.

### English
## v1.30.18 · New live backgrounds and restored winter decorations

- [Added] **Seven live Canvas effects**: new animated background effects with pointer interaction.
- [Added] **Live world backgrounds**: Mountains, Waves, Forest, and Space now have dedicated animated Canvas scenes.
- [Improved] **Shared Canvas architecture**: the new scenes use the common lifecycle and rendering infrastructure.
- [Fixed] **Winter login decorations**: restored seasonal decorations on the login screen, including the tree, snowman, and lanterns; refreshed the seasonal module cache.

### 中文
## v1.30.18 · 新增动态背景并恢复冬季装饰

- [新增] **七种动态 Canvas 特效**：新增支持动画和指针交互的动态背景效果。
- [新增] **动态世界背景**：Mountains、Waves、Forest 和 Space 现已拥有独立的动画 Canvas 场景。
- [改进] **统一 Canvas 架构**：新场景采用共享的生命周期与渲染基础设施。
- [修复] **登录页面冬季装饰**：恢复登录页面的季节装饰，包括圣诞树、雪人和灯笼，并更新季节模块缓存。

## v1.30.17 · Библиотека фонов и сезонные эффекты на экране входа

- [Добавлено] **Библиотека фоновых изображений**: каталог из 30 фонов с категориями, поиском, избранным и недавно использованными вариантами.
- [Добавлено] **Предпросмотр фонов**: просмотр при наведении или фокусе и применение выбранного фона нажатием.
- [Улучшено] **Модульная структура CSS**: оставшиеся стили фоновых сцен разделены на 11 тематических модулей без изменения исходного визуального поведения.
- [Добавлено] **Сезонные эффекты на экране входа**: независимый выбор зимы, весны, лета и осени либо отключение анимации.
- [Улучшено] **Сочетание фона и анимации**: сезонные эффекты накладываются поверх выбранного фона входа и не зависят от сезона основного интерфейса.
- [Улучшено] **Персонализация**: отображается выбранный сезонный режим; добавлены цветные значки сезонов.
- [Тесты] Добавлены регрессионные проверки изоляции сезонных эффектов, каталога и модульной загрузки стилей.

### English
## v1.30.17 · Background library and login seasonal effects

- [Added] **Background library**: a catalog of 30 backgrounds with categories, search, favorites, and recently used items.
- [Added] **Background previews**: preview on hover or focus and apply a background with a click.
- [Improved] **Modular CSS structure**: remaining background scene styles are organized into 11 focused modules while preserving their original visual behavior.
- [Added] **Login seasonal effects**: independently select winter, spring, summer, or autumn, or turn the animation off.
- [Improved] **Background and animation composition**: seasonal effects overlay the selected login background and are independent of the main interface season.
- [Improved] **Personalization**: the selected seasonal mode is visibly indicated; season icons use color emoji.
- [Tests] Added regression checks for seasonal-effect isolation, the background catalog, and modular stylesheet loading.


### 中文

## v1.30.17 · 背景库与登录页面季节特效

- [新增] **背景库**：提供包含 30 种背景的目录，支持分类、搜索、收藏和最近使用。
- [新增] **背景预览**：悬停或聚焦时预览背景，点击即可应用。
- [改进] **模块化 CSS 结构**：将剩余背景场景样式整理为 11 个独立模块，同时保留原有视觉效果。
- [新增] **登录页面季节特效**：可独立选择冬季、春季、夏季或秋季，也可关闭动画。
- [改进] **背景与动画叠加**：季节特效叠加在所选登录背景之上，并独立于主界面的季节设置。
- [改进] **个性化设置**：清晰显示当前选中的季节模式，并使用彩色季节图标。
- [测试] 新增季节特效隔离、背景目录和模块化样式加载的回归检查。


## v1.30.16 · Интерактивные сезонные фоны

- [Добавлено] **Модульная система сезонных фонов**: общая инфраструктура canvas, анимации, масштабирования и взаимодействия с указателем вынесена в отдельное ядро.
- [Добавлено] **Четыре независимых сезонных эффекта**: зима, весна, лето и осень получили собственные модули и параметры анимации.
- [Улучшено] **Зимний фон**: доработаны снег, сугробы, взаимодействие с указателем, детали сцены и сохранение глубины снежинок.
- [Улучшено] **Весенний, летний и осенний фоны**: добавлены плавное движение лепестков, многослойный летний пейзаж со светлячками и накопление опавших листьев.
- [Улучшено] **Надёжность анимации**: учтены изменение размеров и плотности экрана, скрытие вкладки и настройка reduced motion.
- [Тесты] Добавлены проверки новых сезонных модулей и их регистрации.

### English
## v1.30.16 · Interactive seasonal backgrounds

- [Added] **Modular seasonal background system**: shared canvas, animation, scaling, and pointer interaction infrastructure is now provided by a dedicated core.
- [Added] **Four independent seasonal effects**: winter, spring, summer, and autumn now have separate modules and animation parameters.
- [Improved] **Winter background**: refined snowfall, snowdrifts, pointer interaction, scene details, and snowflake depth preservation.
- [Improved] **Spring, summer, and autumn backgrounds**: added gently drifting petals, a layered summer landscape with fireflies, and persistent fallen-leaf accumulation.
- [Improved] **Animation reliability**: handles display resizing and pixel ratio, hidden tabs, and reduced-motion preferences.
- [Tests] Added checks for the new seasonal modules and their registration.

### 中文
## v1.30.16 · 交互式季节背景

- [新增] **模块化季节背景系统**：将共享的 Canvas、动画、缩放和指针交互功能整合到独立核心中。
- [新增] **四种独立季节效果**：冬季、春季、夏季和秋季现在拥有各自的模块与动画参数。
- [改进] **冬季背景**：优化降雪、积雪、指针交互、场景细节，并修复雪花深度保持问题。
- [改进] **春季、夏季和秋季背景**：新增缓慢飘落的花瓣、带萤火虫的多层夏日景观，以及可持续累积的落叶。
- [改进] **动画可靠性**：适配屏幕尺寸与像素比例变化、隐藏标签页以及减少动态效果偏好。
- [测试] 新增季节模块及其注册逻辑的检查。

## v1.30.15 · Исправление статистики приложений и локализация

- [Исправлено] **Загрузка истории приложений**: большие объёмы истории трафика теперь загружаются напрямую через LuCI, без ограничения размера ответа ubus. Статистика приложений продолжает отображаться при увеличении истории.
- [Улучшено] **Совместимость запросов истории**: новый способ загрузки применяется только к статистике приложений; остальные запросы истории работают по прежнему механизму.
- [Улучшено] **Китайская локализация**: дополнены переводы диагностики Telegram, VPN-выходов и состояния фоновых проверок.
- [Тесты] **Проверка загрузки истории**: добавлены регрессионные проверки нового способа выполнения запросов и обновлён браузерный smoke-тест.
- [Благодарность] **@ntbowen**: за вклад в китайскую локализацию диагностики Telegram и VPN.

### English
## v1.30.15 · Application statistics fix and localization

- [Fixed] **Application history loading**: large traffic histories are now loaded directly through LuCI, avoiding ubus response-size limitations. Application statistics remain available as history grows.
- [Improved] **History request compatibility**: the new loading method is used only for application statistics; other history requests retain their existing execution path.
- [Improved] **Simplified Chinese localization**: expanded translations for Telegram diagnostics, VPN exits, and background check status.
- [Tests] **History loading coverage**: added regression checks for the new execution path and updated the browser smoke test.
- [Thanks] **@ntbowen**: for contributing Simplified Chinese translations for Telegram and VPN diagnostics.

### 中文
## v1.30.15 · 应用统计修复与本地化

- [修复] **应用历史记录加载**：现在通过 LuCI 直接加载较大的流量历史记录，避免 ubus 响应大小限制。随着历史数据增长，应用统计仍可正常显示。
- [改进] **历史请求兼容性**：新加载方式仅用于应用统计；其他历史请求继续使用原有执行方式。
- [改进] **简体中文本地化**：补充 Telegram 诊断、VPN 出口和后台检查状态的翻译。
- [测试] **历史加载测试**：新增对执行方式的回归检查，并更新浏览器 smoke 测试。
- [致谢] **@ntbowen**：感谢其对 Telegram 和 VPN 诊断简体中文翻译的贡献。

## v1.30.14 · Исправление статистики по приложениям

- [Исправлено] **Загрузка истории приложений**: большая история трафика теперь запрашивается через прямое выполнение LuCI с разбором JSON, поэтому карточка продолжает показывать статистику по мере роста истории.
- [Тесты] Добавлены регрессионные проверки прямого JSON-вызова и обновлена заглушка браузерного smoke-теста.

### English
## v1.30.14 · Application traffic statistics fix

- [Fixed] **Application history loading**: large application-traffic histories are now fetched through LuCI direct execution with JSON decoding, so the card continues to display statistics as history grows.
- [Tests] Added regression checks for the direct JSON path and updated the browser smoke-test mock.

### 中文
## v1.30.14 · 应用流量统计修复

- [修复] **应用历史记录加载**：通过 LuCI 直接执行并解析 JSON 来获取较大的应用流量历史，避免历史数据增长后统计卡片无法显示。
- [测试] 增加直接 JSON 请求路径的回归检查，并更新浏览器 smoke 测试模拟。

## v1.30.13 · Мониторинг Telegram, VPN-выходы и история

- [Исправлено] **Разбивка задержки Telegram API**: неполные этапы curl больше не скрывают весь блок; показываются доступные измерения, а средние считаются только по полным успешным пробам.
- [Добавлено] **Периоды графика API**: доступны 1 час, 24 часа и 7 дней; фоновая история сохраняется до недели.
- [Добавлено] **Состояние фонового опроса**: отображаются последняя проверка API и примерное время следующей проверки; состояние бота и API остаётся раздельным.
- [Добавлено] **История на USB**: при доступном подключённом накопителе журнал Telegram хранится там; при отсутствии или недоступности накопителя используется /tmp, а накопленные точки переносятся на USB после его возвращения.
- [Тесты] Проверяются диапазоны истории, разбор таймингов и выбор USB-хранилища с резервом в /tmp.
- [Исправлено] **Ручная проверка Telegram API**: кнопка «Проверить сейчас» обходит 10-секундный кэш и действительно выполняет новый запрос.
- [Улучшено] **Компактная карточка API**: переключатели периода перенесены в заголовок; опрос при открытой вкладке синхронизирован с фоновой проверкой (5 минут), чтобы сократить лишние обращения и записи на USB.
- [Исправлено] **Состояние расписания**: вместо бесконечной надписи загрузки показывается понятное состояние, если служба не вернула историю.
- [Исправлено] **Отображение разбивки задержки**: если агрегированные этапы отсутствуют, средние значения рассчитываются по успешным сохранённым пробам; последняя успешная проба используется как резерв.
- [Исправлено] **Разбивка при недоступной истории**: исправлена передача таймингов последнего запроса в компактный режим карточки; неполный ответ истории теперь явно диагностируется.
- [Исправлено] **Независимое отображение истории**: ответ `health-log` применяется сразу после получения, не дожидаясь завершения живой проверки API.

- [Добавлено] **Проверка VPN-выходов Telegram**: Nightfall обнаруживает доступные выходы Steer по их фактическим параметрам и самостоятельные VPN-интерфейсы OpenWrt/Linux, в том числе без установленного Steer. Список не ограничен заранее заданными именами протоколов.
- [Добавлено] **Проверка Telegram API через каждый выход**: команда «Проверить все выходы» последовательно проверяет маршрут, временно применяет подтверждённый кандидат и выполняет запрос Bot API `getMe` от пользователя `nightfall-tg`. Результат отличает ошибку маршрута от недоступности API.
- [Безопасность] **Восстановление маршрута**: после проверки возвращается исходная конфигурация Telegram; на время матрицы обычные Telegram-запросы блокируются. Если восстановить исходный маршрут не удалось, Telegram остаётся заблокированным вместо незаметного выхода через WAN.
- [Совместимость] Поддерживаются самостоятельные tunnel/point-to-point интерфейсы (например, WireGuard и TUN/PPP/GRE/XFRM), а также обнаруженные выходы Steer, включая проверяемые фикстурами Trojan и Hysteria2. Менеджеры только с TProxy/REDIRECT без отдельного интерфейса или адаптера не дают универсально перечислить и проверить отдельные узлы.
- [Документация] Добавлено описание обнаружения, проверки, ограничений совместимости и безопасного восстановления в `docs/TELEGRAM-VPN-COMPATIBILITY.md`.

### English
## v1.30.13 · Telegram monitoring, VPN exits, and history

- [Fixed] **Telegram API latency breakdown**: incomplete curl phases no longer hide the entire panel; available measurements remain visible, and averages use only complete successful probes.
- [Added] **API chart ranges**: choose 1 hour, 24 hours, or 7 days; background history is retained for up to a week.
- [Added] **Background polling status**: the UI shows the last API check and approximate next check, with bot and API health reported separately.
- [Added] **USB history storage**: Telegram logs use an available mounted drive; /tmp is used when it is unavailable, and fallback samples are merged back after the drive returns.
- [Tests] Cover history ranges, timing breakdowns, and USB storage selection with /tmp fallback.
- [Fixed] **Manual Telegram API check**: “Check now” bypasses the 10-second cache and sends a fresh request.
- [Improved] **Compact API card**: range controls move into the card title; foreground polling is aligned with the 5-minute background interval to reduce redundant requests and USB writes.
- [Fixed] **Polling schedule state**: the UI reports when schedule data is unavailable instead of remaining in a loading state indefinitely.
- [Fixed] **Latency breakdown rendering**: calculate missing stage averages from successful saved API samples and use the latest successful sample as a fallback.
- [Fixed] **Breakdown without loaded history**: pass the latest request timings to the compact-card fallback and report incomplete history responses explicitly.
- [Fixed] **Independent history rendering**: apply the `health-log` response as soon as it arrives instead of waiting for the live API probe to finish.

- [Added] **Telegram VPN exit checks**: Nightfall discovers Steer exits from their live attributes and standalone OpenWrt/Linux VPN interfaces, including systems without Steer. Discovery is not limited to a hard-coded list of protocol names.
- [Added] **Telegram API test per exit**: “Check all exits” sequentially preflights each route, temporarily applies a verified candidate, and calls Telegram Bot API `getMe` as `nightfall-tg`. Results distinguish route failures from API connectivity failures.
- [Security] **Route restoration**: the original Telegram route is restored after the matrix; ordinary Telegram requests are blocked while candidates are being tested. If restoration fails, Telegram remains blocked rather than silently falling back to WAN.
- [Compatibility] Supports standalone tunnel/point-to-point interfaces (such as WireGuard and TUN/PPP/GRE/XFRM) and discovered Steer exits, with Trojan and Hysteria2 represented in test fixtures. TProxy/REDIRECT-only managers without a dedicated interface or adapter cannot expose individual nodes for universal per-exit testing.
- [Documentation] Added discovery, test-flow, compatibility limits, and safe-restoration details in `docs/TELEGRAM-VPN-COMPATIBILITY.md`.

### 中文
- [新增] **Telegram VPN 出口检查**：Nightfall 根据实时属性发现 Steer 出口，也可发现不依赖 Steer 的 OpenWrt/Linux 独立 VPN 接口；出口发现不依赖预设的协议名称列表。
- [新增] **逐个出口测试 Telegram API**：“检查所有出口”会依次预检查路由、临时应用已验证的候选出口，并以 `nightfall-tg` 用户调用 Telegram Bot API `getMe`。结果可区分路由失败与 API 连接失败。
- [安全] **恢复原路由**：测试结束后恢复原有 Telegram 路由；测试期间阻止普通 Telegram 请求。如果无法恢复原路由，则继续阻止 Telegram 流量，避免意外回退到 WAN。
- [兼容性] 支持独立 tunnel/point-to-point 接口（例如 WireGuard、TUN/PPP/GRE/XFRM）以及发现的 Steer 出口；测试数据覆盖 Trojan 和 Hysteria2。仅使用 TProxy/REDIRECT 且没有独立接口或适配器的管理器，无法通用地枚举并逐个测试节点。
- [文档] 在 `docs/TELEGRAM-VPN-COMPATIBILITY.md` 中补充出口发现、测试流程、兼容性限制和安全恢复说明。

## v1.30.13 · Telegram 监控、VPN 出口与历史记录

- [修复] **Telegram API 延迟拆分**：curl 阶段数据不完整时不再隐藏整个区域；显示可用测量值，平均值仅使用完整成功的探测结果。
- [新增] **API 图表范围**：可选择 1 小时、24 小时或 7 天；后台历史最多保留一周。
- [新增] **后台轮询状态**：界面显示 API 上次检查时间和预计下次检查时间，并分别显示机器人与 API 状态。
- [新增] **USB 历史存储**：连接的存储设备可用时保存 Telegram 日志；设备不可用时使用 /tmp，设备恢复后合并临时记录。
- [测试] 覆盖历史范围、延迟拆分及带 /tmp 后备的 USB 存储选择。
- [修复] **手动检查 Telegram API**：「立即检查」会绕过 10 秒缓存并真正发起新请求。
- [改进] **紧凑的 API 卡片**：将时间范围切换按钮移至卡片标题；前台轮询调整为与 5 分钟后台间隔一致，以减少重复请求和 USB 写入。
- [修复] **轮询计划状态**：服务未返回历史数据时显示明确状态，不再无限停留在加载提示。
- [修复] **延迟拆分显示**：聚合阶段数据缺失时，从已保存的成功 API 样本计算平均值，并使用最近一次成功样本作为后备。
- [修复] **历史未加载时的延迟拆分**：修正紧凑卡片中最近一次请求计时的传递，并明确报告不完整的历史响应。
- [修复] **独立显示历史记录**：收到 `health-log` 响应后立即更新界面，无需等待实时 API 探测完成。

## v1.30.12 · Автоматическая подготовка системных компонентов Telegram

- [Исправлено] **Подготовка пользователя Telegram**: добавлен единый механизм подготовки системных компонентов; в режиме VPN пользователь `nightfall-tg` создаётся только при его отсутствии, существующая учётная запись сохраняется, UID проверяется.
- [Добавлено] **Проверка и восстановление зависимостей**: проверяются `curl`, `su`, `chown` и системный пользователь Telegram; недостающие зависимости устанавливаются через `apk`/`opkg`.
- [Добавлено] **Карточка диагностики TG Bot**: во вкладке «Монитор ресурсов → TG Bot» доступны проверка без изменений и явное исправление с отображением состояния до и после.
- [Безопасность] **Границы исправления**: проверка только читает локальное состояние; исправление не проверяет Telegram API, VPN или Steer и не меняет маршруты либо правила nftables.
- [Тесты] **Автоматическое покрытие**: изолированные тесты проверяют отсутствие зависимостей, создание пользователя, повторный запуск, границы UID и сценарий с отключённым Telegram.

### English
## v1.30.12 · Telegram system prerequisite repair

- [Fixed] **Telegram user provisioning**: added a shared prerequisite setup mechanism; in VPN mode, create `nightfall-tg` only when missing, preserve existing accounts, and validate the UID.
- [Added] **Dependency check and repair**: check `curl`, `su`, `chown`, and the Telegram system user; install missing dependencies through `apk`/`opkg`.
- [Added] **TG Bot diagnostics card**: provide read-only checks and explicit repair under “Resource Monitor → TG Bot”, with before-and-after status.
- [Security] **Repair boundaries**: checks read local state only; repair does not test Telegram API, VPN, or Steer and does not change routes or nftables rules.
- [Tests] **Automated coverage**: isolated tests cover missing dependencies, user creation, idempotency, UID boundaries, and the disabled-Telegram case.

### 中文
## v1.30.12 · Telegram 系统组件自动修复

- [修复] **Telegram 用户准备**：新增统一的系统组件准备机制；在 VPN 模式下，仅当用户不存在时创建 `nightfall-tg`，保留现有账户并校验 UID。
- [新增] **依赖项检查与修复**：检查 `curl`、`su`、`chown` 和 Telegram 系统用户；通过 `apk`/`opkg` 安装缺失依赖。
- [新增] **TG Bot 诊断卡片**：在“资源监控 → TG Bot”中提供只读检查和显式修复，并显示修复前后的状态。
- [安全] **修复范围**：检查仅读取本地状态；修复不会测试 Telegram API、VPN 或 Steer，也不会更改路由或 nftables 规则。
- [测试] **自动化覆盖**：隔离测试覆盖依赖缺失、用户创建、重复执行、UID 边界及 Telegram 关闭场景。

## v1.30.11 · Улучшение сетевой диагностики

- [Исправлено] **Долгие проверки маршрута**: «Маршрут» и «Потери по маршруту» выполняются в фоне, предотвращая тайм-ауты длительных LuCI RPC-запросов.
- [Исправлено] **Вывод диагностики**: длинные результаты отображаются во внутренней прокручиваемой области и не выходят за границы панели.

### English
## v1.30.11 · Network diagnostics improvements

- [Fixed] **Long-running route checks**: “Traceroute” and “Route loss” run as background tasks, preventing timeouts from long-running LuCI RPC requests.
- [Fixed] **Diagnostic output**: long results stay in an internal scrollable area and no longer overflow the diagnostics panel.

### 中文
## v1.30.11 · 网络诊断改进

- [修复] **长时间路由检查**：“路由跟踪”和“路由丢包”改为后台任务执行，避免耗时较长的 LuCI RPC 请求超时。
- [修复] **诊断结果显示**：较长的结果显示在内部可滚动区域，不再溢出诊断面板。

## v1.30.10 · Исправления интерфейса и локализация

- [Исправлено] **Мобильные уведомления**: баннер больше не перекрывает содержимое на узких экранах.
- [Исправлено] **Отображение устройств**: длинные названия и описания корректно переносятся и не сжимают соседние элементы.
- [Добавлено] **Китайская локализация Telegram/VPN**: переведены элементы управления, выбор VPN-выходов и сообщения об ошибках.
- [Улучшено] **Окно «Что нового»**: добавлена китайская история изменений и автоматический выбор языка по настройкам LuCI.
- [Благодарность] **@ntbowen**: за исправления мобильной вёрстки, локализацию Telegram/VPN и поддержку многоязычной истории изменений.

### English
## v1.30.10 · Interface fixes and localization

- [Fixed] **Mobile notifications**: the banner no longer overlaps content on narrow screens.
- [Fixed] **Device display**: long names and descriptions wrap correctly without squeezing adjacent elements.
- [Added] **Telegram/VPN Chinese localization**: translated controls, VPN exit selection, and error messages.
- [Improved] **What's New dialog**: added Chinese release notes and automatic language selection based on LuCI settings.
- [Thanks] **@ntbowen**: for the mobile layout fixes, Telegram/VPN localization, and multilingual release notes.

### 中文
## v1.30.10 · 界面修复与本地化

- [修复] **移动端通知**：通知横幅在窄屏设备上不再遮挡页面内容。
- [修复] **设备显示**：较长的名称和描述现在可以正确换行，不再挤压相邻元素。
- [新增] **Telegram/VPN 中文本地化**：翻译了控制选项、VPN 出口选择和错误消息。
- [改进] **“更新内容”窗口**：新增中文更新日志，并根据 LuCI 设置自动选择语言。
- [致谢] **@ntbowen**：感谢其对移动端布局、Telegram/VPN 本地化及多语言更新日志的贡献。

## v1.30.9 · Имена клиентов и диагностика трафика

- [Исправлено] **Имена клиентов по MAC**: обзор и монитор показывают единые пользовательские имена; старое имя DHCP не переходит на другой MAC, а одинаковые имена различаются по IP.
- [Исправлено] **Категории приложений в мониторе**: раскрытые категории остаются открытыми при автоматическом обновлении данных.
- [Улучшено] **Маршруты в списке нераспознанного трафика**: текстовые метки VPN, напрямую и неизвестного маршрута расположены рядом с доменом без фоновой заливки.
- [Добавлено] **Проверка расхождения трафика**: на экране приложений появляется предупреждение, если дневные суммы по приложениям и устройствам существенно различаются.

### English
## v1.30.9 · Client identity and traffic diagnostics

- [Fixed] **Client names by MAC**: Overview and Resource Monitor use consistent custom names; a stale DHCP name no longer transfers to a different MAC, and duplicate hostnames are distinguished by IP.
- [Fixed] **Application categories in Resource Monitor**: expanded categories stay open during automatic data refreshes.
- [Improved] **Routes in the unclassified-traffic list**: VPN, direct, and unknown labels sit beside each domain as unfilled text.
- [Added] **Traffic mismatch notice**: the applications view warns when today's totals by application and device differ materially.

### 中文
## v1.30.9 · 客户端名称与流量诊断

- [修复] **按 MAC 识别客户端名称**：概览与资源监控使用一致的用户自定义名称；过期的 DHCP 名称不再转移到其他 MAC，重名主机按 IP 区分。
- [修复] **资源监控的应用分类**：已展开的分类在数据自动刷新时保持展开状态。
- [改进] **未识别流量列表中的路由**：VPN、直连和未知路由的文字标签紧跟域名显示，无背景填充。
- [新增] **流量差异提醒**：当应用与设备的当日总量明显不一致时，应用页面显示警告。

## v1.30.8 · Мониторинг Telegram и выравнивание статуса

- [Добавлено] **Фоновые проверки Telegram Bot API**: запрос `getMe` выполняется раз в 5 минут, в том числе при закрытой вкладке монитора; во время сбоя — раз в минуту. Проверку можно отключить через `TG_PROBE=0`.
- [Добавлено] **Учёт простоев API**: после восстановления связи бот сообщает о простое, если он длился не меньше `TG_OUTAGE_MIN` минут (по умолчанию — 5 минут). Недоставленное сообщение остаётся на повторную отправку.
- [Добавлено] **Подробная диагностика задержки**: график и статистика за 24 часа, потери и разбивка времени на DNS, соединение, TLS и ответ Telegram.
- [Исправлено] **Положение статуса Telegram на странице «Обзор»**: строка «Бот онлайн · API …» выровнена относительно статуса «Всё в порядке».
- [Безопасность] Проверка использует текущий маршрут Telegram и не меняет настройки VPN, Steer или policy routing.
- [Тесты] CI проверяет фоновые health-проверки, учёт простоев, статистику API и изоляцию маршрута.

### English
## v1.30.8 · Telegram monitoring and status alignment

- [Added] **Background Telegram Bot API checks**: `getMe` runs every 5 minutes, including while the monitor tab is closed, and every minute during an outage. Set `TG_PROBE=0` to disable it.
- [Added] **API outage tracking**: after connectivity returns, the bot reports outages lasting at least `TG_OUTAGE_MIN` minutes (5 minutes by default). Undelivered notices remain queued for retry.
- [Added] **Detailed latency diagnostics**: 24-hour chart and statistics, packet loss, and a breakdown of DNS, connection, TLS, and Telegram response time.
- [Fixed] **Telegram status on Overview**: the “Bot online · API …” line is aligned with “All systems operational.”
- [Security] Checks use the current Telegram route and do not change VPN, Steer, or policy routing settings.
- [Tests] CI covers background health checks, outage tracking, API statistics, and route isolation.

### 中文
## v1.30.8 · Telegram 监控与状态对齐

- [新增] **Telegram Bot API 后台检查**：`getMe` 每 5 分钟执行一次，包括监控标签页关闭期间；故障期间每分钟一次。可通过 `TG_PROBE=0` 关闭。
- [新增] **API 中断统计**：连接恢复后，若中断时长达到 `TG_OUTAGE_MIN` 分钟（默认 5 分钟），机器人会报告中断情况。未送达的消息将保留并重试。
- [新增] **详细延迟诊断**：24 小时图表与统计、丢包率，以及 DNS、连接、TLS 和 Telegram 响应的耗时细分。
- [修复] **概览页 Telegram 状态位置**：「机器人在线 · API …」一行与「一切正常」状态对齐。
- [安全] 检查使用当前 Telegram 路由，不修改 VPN、Steer 或策略路由设置。
- [测试] CI 覆盖后台健康检查、中断统计、API 统计与路由隔离。

## v1.30.7 · Telegram Bot API диагностика и учёт вызовов
- [Добавлено] **Раздельный учёт Telegram Bot API**: вызовы группируются по источнику (бот, уведомления, проверки) и методу; журнал хранит только время, источник, метод и результат, без токена и текста сообщений.
- [Добавлено] **Состояние Telegram в LuCI**: проверка Bot API через `getMe`, задержка ответа, доступность бота по heartbeat опросов `getUpdates`, история ошибок и графики во вкладке TG Bot.
- [Безопасность] Проверка health только читает состояние текущего маршрута Telegram и не применяет правила маршрутизации; конфигурация Steer и рабочий выход `zm_vpn2` не изменяются.
- [Тесты] Добавлены smoke-проверки интерфейса и тесты health/health-log, учёта источников API и отсутствия токенов/текстов в диагностических журналах.

### English
## v1.30.7 · Telegram Bot API diagnostics and call accounting
- [Added] **Telegram Bot API call accounting**: calls are grouped by source (bot, notifications, health checks) and method; diagnostics store only timestamp, source, method, and result, never the token or message contents.
- [Added] **Telegram health in LuCI**: Bot API `getMe` check, response latency, bot availability from `getUpdates` heartbeat samples, error history, and charts on the TG Bot tab.
- [Security] The health check only reads the current Telegram route state and does not apply routing rules; Steer configuration and the working `zm_vpn2` route are not changed.
- [Tests] Added UI smoke coverage and health/health-log tests for source attribution and ensuring tokens/message text are not written to diagnostic logs.

### 中文
## v1.30.7 · Telegram Bot API 诊断与调用统计

- [新增] **Telegram Bot API 分类统计**：调用按来源（机器人、通知、健康检查）和方法分组；日志只记录时间、来源、方法和结果，绝不包含令牌和消息内容。
- [新增] **LuCI 中的 Telegram 状态**：Bot API `getMe` 检查、响应延迟、基于 `getUpdates` 心跳采样的机器人可用性、错误历史以及 TG Bot 标签页图表。
- [安全] 健康检查只读取当前 Telegram 路由状态，不应用路由规则；Steer 配置和 `zm_vpn2` 工作出口不受影响。
- [测试] 新增界面冒烟测试和 health/health-log 测试，覆盖 API 来源归因，确保令牌/消息文本不会写入诊断日志。

## v1.30.6 · Исправление учёта трафика устройств
- [Исправлено] **Источник conntrack в сборщике мониторинга**: данные соединений теперь явно передаются на вход AWK. Исправлена ситуация, когда фоновый сборщик читал пустой stdin и не обновлял статистику устройств и приложений.
- [Тесты] **Регрессия учёта устройств**: проверяется production-функция `do_devices()` на нескольких LAN-клиентах, маршрутах Direct/VPN, большой таблице conntrack (свыше 45 000 строк), а также на исключении LAN↔LAN и адресов роутера.

### English
## v1.30.6 · Device traffic accounting fix
- [Fixed] **Conntrack input in the monitor collector**: conntrack data is now explicitly passed to AWK. This fixes the case where the background collector read an empty stdin and failed to update device and application statistics.
- [Tests] **Device accounting regression coverage**: exercise the production `do_devices()` function with multiple LAN clients, Direct/VPN routes, a large conntrack table (over 45,000 lines), and exclusions for LAN↔LAN traffic and router addresses.

### 中文
## v1.30.6 · 设备流量统计修复

- [修复] **监控收集器的 conntrack 输入**：连接数据现在显式传递给 AWK。修复了后台收集器读取空 stdin 导致设备和应用统计不更新的问题。
- [测试] **设备统计回归覆盖**：使用多个 LAN 客户端、Direct/VPN 路由、大型 conntrack 表（超过 45,000 行）以及 LAN↔LAN 和路由器地址排除场景检验生产函数 `do_devices()`。

## v1.30.5 · Исправление доставки истории изменений в APK
- [Исправлено] **Окно «Что нового» в APK-сборках**: актуальный `CHANGELOG.md` теперь находится в `htdocs/luci-static/nightfall/` и попадает в пакет темы через стандартную упаковку LuCI.
- [Улучшено] **Синхронизация истории изменений**: релизная сборка обновляет копию в `htdocs` из корневого `CHANGELOG.md`, чтобы содержимое TAR.GZ и исходников для APK не расходилось.
- [Благодарности] **@ntbowen** — за обнаружение проблемы с отсутствием `CHANGELOG.md` в APK-пакетах и предложение первоначального подхода к её решению (PR #222).

### English
- [Fixed] **What's New dialog in APK builds**: the current `CHANGELOG.md` is now included in `htdocs/luci-static/nightfall/` and packaged with the theme through the standard LuCI packaging flow.
- [Improved] **Changelog synchronization**: release builds refresh the `htdocs` copy from the root `CHANGELOG.md` so the TAR.GZ and APK source contents stay aligned.
- [Credits] **@ntbowen** for identifying the missing `CHANGELOG.md` in APK packages and proposing the initial approach to solving it (PR #222).

### 中文
## v1.30.5 · 修复 APK 中更新日志的交付

- [修复] **APK 构建中的「更新内容」窗口**：最新的 `CHANGELOG.md` 现在位于 `htdocs/luci-static/nightfall/`，通过标准 LuCI 打包流程进入主题包。
- [改进] **更新日志同步**：发布构建会从根目录 `CHANGELOG.md` 刷新 `htdocs` 副本，使 TAR.GZ 与 APK 源码内容保持一致。
- [致谢] **@ntbowen** —— 发现 APK 包中缺少 `CHANGELOG.md` 的问题并提出初始解决方案（PR #222）。

## v1.30.4 · Отчёты Telegram и выравнивание интерфейса
- [Исправлено] **Трафик в Telegram**: приложения объединяются по сервису и выводятся по убыванию; сумма включает входящий и исходящий трафик, маршруты показываются отдельными долями VPN / напрямую / неизвестно.
- [Исправлено] **Сортировка больших объёмов**: устранено переполнение числового поля при ранжировании свыше 2 ГБ.
- [Улучшено] **Вкладка Telegram**: выровнены настройки и значки, приведены к общей шкале размеры текста, уведомления открыты по умолчанию.
- [Исправлено] **Wi‑Fi клиенты**: выровнен заголовок сигнала и шума, убран повторный MAC в таблице подключённых клиентов.

### English
- [Fixed] **Telegram traffic**: services are grouped and sorted by descending total; totals include both directions and show VPN / direct / unknown route breakdowns.
- [Fixed] **Large traffic sorting**: prevent numeric overflow when ranking totals above 2 GB.
- [Improved] **Telegram tab**: align settings and icons, normalize typography, and expand notifications by default.
- [Fixed] **Wi‑Fi clients**: align the signal/noise header and remove the duplicated MAC column.

### 中文
## v1.30.4 · Telegram 报告与界面对齐

- [修复] **Telegram 流量报告**：应用按服务归并并按总量降序排列；总量包含收发双向流量，并按 VPN / 直连 / 未知分别显示路由占比。
- [修复] **大流量排序**：消除了超过 2 GB 排名时的数值溢出问题。
- [改进] **Telegram 标签页**：对齐设置项与图标，统一文字尺寸，通知默认展开。
- [修复] **Wi-Fi 客户端**：对齐信号/噪声表头，移除已连接客户端表中重复的 MAC 列。

## v1.30.3 · Точность учёта трафика и устройств
- [Исправлено] **Сводка трафика**: дневная сводка и календарь используют согласованный источник данных; fallback применяется только при отсутствии канонической суточной записи.
- [Исправлено] **Трафик устройств**: убран предел в 40 000 строк conntrack, из-за которого терялись соединения при большой таблице.
- [Улучшено] **Распознавание приложений**: добавлены домены популярных российских и международных сервисов, включая видеосервисы, магазины приложений, банки, игры и сервисы разработки.
- [Исправлено] **Клиенты за RE3000 и другими мостами**: DHCP MAC сохраняется как идентификатор клиента при общем proxy MAC; безымянные устройства показываются по IP вместо устаревших host hints.

### English

## v1.30.3 · More accurate traffic and device accounting
- [Fixed] **Traffic summaries**: daily summary and calendar use consistent data sources; fallback applies only when a canonical daily record is unavailable.
- [Fixed] **Device traffic**: removed the 40,000-line conntrack limit that dropped connections on large tables.
- [Improved] **Application recognition**: added domains for popular Russian and international services, including streaming, app stores, banks, games, and developer tools.
- [Fixed] **Clients behind RE3000 and other bridges**: DHCP MAC remains the client identity when neighbors share a proxy MAC; unnamed clients use their IP instead of stale host hints.

### 中文
## v1.30.3 · 更精确的流量与设备统计

- [修复] **流量汇总**：每日汇总与日历使用一致的数据源；仅在缺少规范日记录时才使用回退数据。
- [修复] **设备流量**：移除了 40,000 行 conntrack 上限，该限制会导致大表时丢失连接。
- [改进] **应用识别**：新增俄罗斯及国际流行服务域名，包括视频服务、应用商店、银行、游戏和开发服务。
- [修复] **RE3000 及其他桥接后的客户端**：当邻居共享代理 MAC 时，DHCP MAC 保持为客户端标识；未命名设备按 IP 显示，不再使用过期的主机提示。

## v1.30.2 · Центр управления Telegram и улучшения монитора ресурсов
- [Улучшено] **Центр управления Telegram**: компактный интерфейс выбора VPN-выхода и отображения состояния маршрутизации.
- [Исправлено] **Маршрутизация Telegram**: усилена изоляция исходящего маршрута и защита от утечки трафика через неподходящий интерфейс; сохранена проверенная конфигурация `steer:zm_vpn2`.
- [Улучшено] **Монитор ресурсов**: доработана мобильная навигация по вкладкам с поддержкой горизонтальной прокрутки и свайпа.
- [Исправлено] **Адаптивная компоновка**: уточнены проверки мобильного и настольного отображения, устранены выявленные проблемы переполнения.
- [Тесты] Полный CI успешно проверил монитор, Telegram, изоляцию маршрутов Steer и обычного VPN, резервное копирование и восстановление, установку и обновление.
- [Проверка сборки] Установочный архив собран из `main`; SHA-256 проверен.

### English

## v1.30.2 · Telegram Control Center and Resource Monitor improvements
- [Improved] **Telegram Control Center**: compact VPN output selection and routing status display.
- [Fixed] **Telegram routing**: strengthened egress isolation and protection against traffic leaving through an unintended interface; preserved the verified `steer:zm_vpn2` configuration.
- [Improved] **Resource Monitor**: refined mobile tab navigation with horizontal scrolling and swipe support.
- [Fixed] **Responsive layout**: improved mobile and desktop layout checks and addressed identified overflow issues.
- [Tests] Full CI passed for the monitor, Telegram, Steer and ordinary VPN route isolation, backup and restore, installation, and update.
- [Build verification] The installable archive was built from `main`; its SHA-256 checksum was verified.

### 中文
## v1.30.2 · Telegram 控制中心与资源监控改进

- [改进] **Telegram 控制中心**：紧凑的 VPN 出口选择与路由状态显示界面。
- [修复] **Telegram 路由**：加强出站路由隔离，防止流量经不当接口泄漏；保留已验证的 `steer:zm_vpn2` 配置。
- [改进] **资源监控**：改进移动端标签导航，支持横向滚动和滑动。
- [修复] **自适应布局**：完善移动端和桌面端布局检查，修复已发现的溢出问题。
- [测试] 完整 CI 通过：监控、Telegram、Steer 与普通 VPN 路由隔离、备份与恢复、安装与更新。
- [构建验证] 安装包由 `main` 构建；SHA-256 已校验。

## v1.30.1 · Расширенная китайская локализация сообщений интерфейса
- [Добавлено] **Переводы backend-сообщений zh_Hans**: локализация сообщений, формируемых скриптами Nightfall и отображаемых в LuCI, включая обновление, резервное копирование и восстановление, сетевую диагностику, ошибки конфигурации и настроек, сообщения Telegram, причины блокировки доступа и ошибки Wake-on-LAN.
- [Исправлено] **Многострочный вывод резервного копирования**: сообщения создания, проверки и восстановления обрабатываются построчно в теме и мониторе; машинные поля манифеста `key=value` остаются без изменений.
- [Исправлено] **Сообщения ошибок настроек**: точки отображения ошибок Telegram, настроек диска и сохранения конфигурации теперь проходят через механизмы локализации.
- [Улучшено] **Обновление кэша ресурсов**: версия ресурсов изменена, чтобы браузер загружал обновлённые скрипты локализации.
- [Тесты] Полный CI PR #208, сборка установочного TAR.GZ, проверка SHA-256 и установка тестовой сборки на Cudy WR3000U v1 прошли успешно; проверены оба скомпилированных каталога LuCI.
- [Благодарности] **@ntbowen** — за PR #208, расширение китайской локализации backend-сообщений и исправление перевода многострочного вывода резервного копирования.

### English

## v1.30.1 · Expanded Chinese localization for UI messages
- [Added] **zh_Hans translations for backend-generated messages** displayed in LuCI, covering updater progress, backup and restore, network diagnostics, configuration and settings errors, Telegram messages, access-block reasons, and Wake-on-LAN errors.
- [Fixed] **Multiline backup output**: backup creation, validation, and restore messages are translated line by line in both the theme and Resource Monitor; machine-generated `key=value` manifest fields remain unchanged.
- [Fixed] **Settings error messages**: Telegram, disk settings, and configuration-save error display paths now use the localization helpers.
- [Improved] **Resource cache versioning** so browsers load the updated localization scripts.
- [Tests] PR #208 CI, installable TAR.GZ build, SHA-256 verification, and test-build installation on a Cudy WR3000U v1 completed successfully; both compiled LuCI catalogs were checked.
- [Credits] **@ntbowen** for PR #208, the expanded backend-message translations, and the multiline backup-output translation fix.

### 中文
## v1.30.1 · 扩展界面消息的中文本地化

- [新增] **zh_Hans 后端消息翻译**：本地化 Nightfall 脚本生成并显示在 LuCI 中的消息，涵盖更新、备份与恢复、网络诊断、配置与设置错误、Telegram 消息、访问封禁原因和 Wake-on-LAN 错误。
- [修复] **备份多行输出**：创建、校验和恢复消息在主题和监控中逐行翻译；机器生成的 `key=value` 清单字段保持不变。
- [修复] **设置错误消息**：Telegram、磁盘设置和配置保存的错误显示路径现在经过本地化机制。
- [改进] **资源缓存版本更新**：确保浏览器加载更新后的本地化脚本。
- [测试] PR #208 完整 CI、安装版 TAR.GZ 构建、SHA-256 校验及 Cudy WR3000U v1 测试安装全部通过；两个编译后的 LuCI 目录均已验证。
- [致谢] **@ntbowen** —— PR #208、后端消息翻译扩展以及备份多行输出翻译修复。

## v1.30.0 · Надёжная сборка релиза и китайская локализация
- [Исправлено] **Упаковщик релиза**: сохранение штатных символических ссылок без повторного создания; конфликтующие или неверные пути приводят к понятной ошибке без перезаписи.
- [Исправлено] **Доставка локализации zh_Hans**: TAR.GZ включает скомпилированные LuCI-каталоги `.lmo` и регистрирует `zh_cn`, не меняя выбранный пользователем язык интерфейса.
- [Добавлено] **Упрощённый китайский язык (zh_Hans)** для темы Nightfall и монитора ресурсов, включая меню, уведомления, журнал, проверки безопасности, устройства и категории трафика.
- [Исправлено] **Сборка и установка пакетов**: сохранение исполняемых прав скриптов, отключение повреждающей CSS/JS-минификации и добавление необходимых ссылок для вариантов темы и конфигурационных файлов.
- [Улучшено] **Совместимость монитора с другими темами LuCI**: адаптация цветов карточек для светлых и тёмных сторонних тем.
- [Исправлено] **Страница устройств**: стили больше не зависят от Nightfall и корректно работают с другими темами оформления.
- [Исправлено] **Индикатор активного пункта меню**: устранено дрожание бокового индикатора.
- [Благодарности] **@ntbowen** — за китайскую локализацию, исправления сборки и runtime, улучшения совместимости и большую работу над PR #199.


### English

## v1.30.0 · Reliable release packaging and Simplified Chinese localization
- [Fixed] **Release packager**: preserve existing expected symlinks without recreating them; invalid or conflicting paths fail clearly without being overwritten.
- [Fixed] **zh_Hans localization delivery**: include compiled LuCI `.lmo` catalogs in the TAR.GZ and register `zh_cn` without changing the user's selected interface language.
- [Added] **Simplified Chinese (zh_Hans)** localization for the Nightfall theme and resource monitor, including menus, notifications, journal, security checks, devices, and traffic categories.
- [Fixed] **Package build and installation**: preserve executable permissions for scripts, disable CSS/JS minification that breaks assets, and include required theme-variant and configuration symlinks.
- [Improved] **Monitor compatibility with other LuCI themes**: card colors now adapt to light and dark third-party themes.
- [Fixed] **Devices page**: styling is self-contained and no longer depends on the Nightfall theme.
- [Fixed] **Active menu indicator**: resolved sidebar indicator jitter.
- [Credits] **@ntbowen** for the Simplified Chinese localization, packaging/runtime fixes, compatibility improvements, and the substantial work in PR #199.

### 中文
## v1.30.0 · 可靠的发布打包与简体中文本地化

- [修复] **发布打包器**：保留既有的符号链接而不重建；冲突或无效路径会清晰报错而不会被覆盖。
- [修复] **zh_Hans 本地化交付**：TAR.GZ 包含编译后的 LuCI `.lmo` 目录并注册 `zh_cn`，不改变用户已选的界面语言。
- [新增] **简体中文（zh_Hans）**：Nightfall 主题与资源监控的中文本地化，包括菜单、通知、日志、安全检查、设备和流量分类。
- [修复] **软件包构建与安装**：保留脚本可执行权限，禁用会破坏资源的 CSS/JS 压缩，并补充主题变体和配置文件所需的链接。
- [改进] **监控与其他 LuCI 主题的兼容性**：卡片颜色适配浅色和深色第三方主题。
- [修复] **设备页面**：样式自包含，不再依赖 Nightfall 主题。
- [修复] **活动菜单指示器**：消除侧边指示器抖动。
- [致谢] **@ntbowen** —— 简体中文本地化、构建与运行时修复、兼容性改进以及 PR #199 的大量工作。


## v1.29.0 · Центр журнала роутера и интеллектуальная диагностика
- [Добавлено] **Центр журнала роутера**: распознавание уровней syslog и встроенных маркеров сообщений (err, warn, notice, info, debug) с визуальным разделением ошибок, предупреждений и уведомлений.
- [Добавлено] **Фильтры и инструменты журнала**: быстрые фильтры по уровню, поиск по службе и тексту, ручное обновление, автообновление, копирование записей и экспорт CSV.
- [Добавлено] **Подробности событий**: раскрытие полной записи с приоритетом syslog, службой и исходным текстом сообщения.
- [Добавлено] **Группировка повторов**: объединение одинаковых событий с числом повторов, временем каждого появления и границами первого/последнего события; группировку можно отключить.
- [Исправлено] **Раскрытые группы**: открытое событие сохраняет состояние при периодическом обновлении журнала; позиция прокрутки не сбрасывается.
- [Добавлено] **Интеллектуальная диагностика**: шаблонные подсказки по WAN/интернету, DNS, Wi-Fi, VPN/прокси, перезапускам служб и попыткам входа; выбор категории фильтрует соответствующие записи.
- [Исправлено] **Классификация cron**: штатные строки crond о запуске задания (USER ... cmd ...) отображаются как NOTICE, а не как ошибка выполнения команды.
- [Важно] Диагностика анализирует уже имеющийся logread и выдаёт подсказки по шаблонам, а не окончательный диагноз. Новые фоновые службы, постоянная запись журнала на flash и автоматические изменения сети, firewall или VPN не добавляются.
- [Тесты] Добавлены проверки уровней syslog, диагностики WAN/DNS, группировки повторов, сохранения раскрытого состояния и адаптивного отображения журнала.

## v1.28.11 · Исправления интерфейса LuCI и резервных копий
- [Исправлено] **Навигация LuCI**: при открытии другого раздела корректно закрывается предыдущее верхнее меню и обновляется `aria-expanded`.
- [Исправлено] **Кнопка «Сохранить»**: улучшена видимость в macOS-оформлении для светлой и тёмной тем.
- [Исправлено] **DHCP-таблицы**: стабилизирована ширина пустых таблиц DHCPv4/DHCPv6 при первом раскрытии карточки.
- [Исправлено] **Подсказки портов**: устранено обрезание подсказок границами карточек сетевых интерфейсов.
- [Исправлено] **Валидация форм**: повышена заметность полей с ошибками.
- [Исправлено] **Резервные копии**: добавлен POSIX fallback на `od` и `awk`, если Base64-кодировщик отсутствует, завершается с ошибкой или выдаёт неполный блок; права файлов резервных копий не меняются.
- [Тесты] Добавлены регрессионные проверки fallback-кодирования резервных копий.

## v1.28.10 · Исправление фильтра мостовых MAC
- [Исправлено] **Список устройств**: несколько MAC ретранслятора теперь корректно передаются фильтру как список; мостовые станции с DHCP-подтверждением не показываются как отдельные устройства для блокировки.

## v1.28.9 · Точность отображения клиентов за ретранслятором
- [Исправлено] **Список устройств**: MAC Wi-Fi моста больше не отображается как отдельное клиентское устройство с кнопкой отключения, если DHCP и таблица соседей подтверждают, что это промежуточный узел.
- [Исправлено] **Wi-Fi клиенты**: для мостовых станций не подставляются IP конечных устройств из подсказок DHCP.
- [Исправлено] **Качество Wi-Fi и тепловая карта**: история сигнала промежуточного моста исключена из оценок конечных клиентов; мост не учитывается как отдельный домочадец или источник рекомендации о слабом сигнале.

## v1.28.8 · Исправление списка устройств за ретранслятором
- [Исправлено] **Доступ в интернет**: если `ip neigh` показывает MAC ретранслятора, список использует MAC конечного устройства из DHCP-аренды.
- [Исправлено] **Дубликаты устройств**: общий MAC следующего узла больше не выдаётся за MAC нескольких клиентов, если DHCP не позволяет определить их отдельно.

## v1.28.7 · Идентификация устройств и исправления монитора
- [Исправлено] **Устройства за ретранслятором**: DHCP-аренды используются как достоверное соответствие IP и MAC; клиенты за мостом не объединяются в радио MAC ретранслятора.
- [Исправлено] **История трафика**: большие суточные счётчики сериализуются без усечения.
- [Улучшено] **Настройки монитора**: устранены артефакты заголовков секций, переполнение длинных полей и лишняя рамка карточки при фокусе.

## v1.28.6 · Стабильный выпуск: точность трафика, история и резервные копии
- [Исправлено] **Трафик устройств**: нормализация IPv4/IPv6, сопоставление истории по MAC с IP-fallback только для старых записей без MAC, агрегация всех адресов устройства.
- [Исправлено] **Трафик приложений**: защита от некорректных значений, учёт нескольких адресов устройства и сохранение разделения VPN / напрямую / неизвестный маршрут.
- [Исправлено] **Числовые значения**: форматтеры отклоняют `NaN`, бесконечности и отрицательные объёмы вместо вывода некорректных единиц.
- [Исправлено] **Постоянная история**: безопасное восстановление после отключения и повторного подключения накопителя; запись во внутренний `/overlay` доступна только при явном разрешении и наличии резерва свободного места.
- [Исправлено] **Резервные копии**: передача блоков проверяет чтение, размер и Base64; ошибки промежуточных команд больше не маскируются успешным конвейером.
- [Исправлено] **Telegram-виджет**: исключены параллельные запросы при инициализации и первом взаимодействии.
- [Тесты] Расширены регрессионные проверки трафика, USB/overlay-хранения, резервного копирования и браузерной компоновки истории.
- [Проверка] Полный GitHub Actions CI и сборка релизного установочного архива прошли успешно.
- [Проверка] На Cudy WR3000U-256MB с OpenWrt 25.12.6 проверены collector, Telegram-бот и уведомления, статистика устройств и приложений, USB-история, создание и восстановление резервной копии.
- [Примечание] Аппаратные результаты относятся только к указанной конфигурации; совместимость с другими моделями подтверждается отдельными тестами сообщества.

## v1.28.5 · Исправление компоновки настроек
- [Исправлено] **Карточки настроек предупреждений**: секции оформлены как сворачиваемые карточки с отдельными заголовками и индикаторами раскрытия.
- [Исправлено] **Настройки Telegram**: карточки уведомлений, управления ботом и подключения больше не растягиваются по высоте соседних колонок; устранены большие пустые области.
- [Адаптивность] Сетка настроек перестраивается в две колонки на планшетах и в одну колонку на узких экранах.
- [Совместимость] Изменения ограничены интерфейсом `monitor.js`; конфигурация, UCI-параметры, backend, Telegram и сетевые настройки не меняются.

## v1.28.3 · Переработка настроек во вкладке «История»
- [Улучшено] **Компоновка настроек**: основные параметры распределены по двум колонкам с высотой карточек по содержимому.
- [Улучшено] **Настройки Telegram**: выделены отдельные подразделы уведомлений, управления ботом и подключения.
- [Улучшено] **Переключатели**: параметры 0/1 отображаются как понятные переключатели, при сохранении сохраняется прежний формат конфигурации.
- [Улучшено] **Действия и справка**: кнопки собраны в общую панель, технические пояснения свёрнуты.
- [Адаптивность] На узких экранах блоки перестраиваются в одну колонку.
- [Совместимость] Существующие UCI-параметры, backend, обработчики Telegram, диагностика и резервное копирование сохранены.

## v1.28.2 · Исправление вкладки «Журнал»
- [Исправлено] **Надпись `undefined`**: удалён лишний пустой элемент в разметке вкладки «Журнал» монитора ресурсов.
- [Тесты] Полный CI успешно пройден на PR #159 и повторно на `main`.

## v1.28.1 · Адаптивность и компоновка вкладки «Трафик»
- [Исправлено] **Расположение диаграммы и легенды**: на настольных экранах они выровнены по верхнему краю; на мобильных экранах сохраняется вертикальная компоновка.
- [Улучшено] **Адаптивная карточка распределения**: диаграмма и легенда корректно располагаются на широких и узких экранах, без смещения легенды из-за вертикального центрирования.
- [Улучшено] **Категории трафика**: длинный список сворачивается в «Прочие» с корректным суммированием исходных категорий.
- [Тесты] Проверки компоновки desktop/mobile используют геометрию элементов, а не только их вертикальные координаты; добавлены проверки расположения легенды справа и под диаграммой.

## v1.28.0 · Трафик приложений в мониторе ресурсов
- [Добавлено] **Отдельная вкладка «Трафик»** в мониторе ресурсов: статистика по категориям, приложениям и доменам без изменения существующих вкладок.
- [Добавлено] **Фильтры периода и устройства**: сегодня, 7 или 30 дней; сводка общего трафика и распределение VPN / напрямую / неизвестный маршрут.
- [Улучшено] **Консервативная классификация**: социальные сети, мессенджеры, видео, магазины, игры, банки, облака, системные службы, реклама, CDN, DNS и сертификаты. Неоднозначные IP и домены остаются нераспознанными.
- [Совместимость] Вкладка использует существующий сборщик и endpoint истории приложений; новые службы, DNS-настройки, маршруты, VPN и firewall не добавляются и не меняются.
- [Улучшено] **Единое оформление**: карточки, цвета и элементы управления наследуют активную тему и настройки персонализации Nightfall.
- [Тесты] Добавлены проверки подсчёта, фильтра устройств, маршрутов, классификации доменов и Playwright smoke для настольного и мобильного экранов.

## v1.27.12 · Точность распознавания приложений и DNS
- [Исправлено] **Общие CDN VK**: `okcdn.ru` больше не приписывается целиком Одноклассникам; подтверждённые `calls.okcdn.ru` и `videowebrtc.okcdn.ru` выделены для MAX.
- [Улучшено] **MAX-звонки и видео**: добавлены узкие шаблоны `videostun*.okcdn.ru` и `call*-*.vkuser.net`; общие родительские домены не классифицируются целиком.
- [Добавлено] **Wibes**: отдельная категория для `wibes.ru` и `wibes.com`, чтобы не смешивать сервис с основным Wildberries.
- [Улучшено] **Каталог VK**: добавлены домены VK CDN, пользовательских медиа и видео по публичным спискам доменов и наблюдаемым хостам.
- [Исправлено] **IP без DNS-имени**: вместо безымянного «Прочее» показывается отдельная причина. Она не делает предположений, что устройство обязательно использует DoH/DoT.
- [Исправлено] **Общие IP/CDN**: конфликт нескольких известных приложений явно маркируется и не присваивается последнему DNS-ответу.
- [Улучшено] **Пояснения**: интерфейс объясняет отсутствие DNS-имени, общие CDN и неоднозначные домены.
- [Тесты] Добавлены проверки MAX/OK на общих доменах, отсутствующего DNS-имени, конфликтов CDN, сохранения Unknown и разметки пояснений.
- [Улучшено] **Каталог приложений**: добавлены подтверждённые домены VK, VK Видео, MAX, Wildberries, Apple, Mail.ru, Microsoft и Дзена; сомнительный `rtbcdn.ru` больше не приписывается RuTube.
- [Исправлено] **Переклассификация DNS**: уже собранные домены «Прочее» повторно сверяются с обновлённым каталогом без ожидания нового DNS-запроса.
- [Исправлено] **Срок жизни DNS-карты**: при сохранении записей не обновляется искусственно время наблюдения; шестичасовой срок теперь действительно истекает.
- [Улучшено] **Карточка трафика**: подробности «Прочее» оформлены отдельной адаптивной панелью со столбцами домен, маршрут, объём и доля; неизвестный маршрут подписан явно.
- [Тесты] Добавлены проверки повторной классификации старых DNS-записей, реального истечения TTL, подтверждённых доменов и новой разметки карточки.
- [Улучшено] **Статистика приложений**: исправлено разделение доменов в расшифровке «Прочее», объёмы VPN/Direct/Unknown видны прямо в метках маршрутов.
- [Исправлено] **DNS-карта приложений**: записи IP↔домен имеют ограниченный срок актуальности (6 часов), старые двухколоночные карты безопасно перестраиваются по новым DNS-ответам.
- [Тесты] Добавлены регрессии DNS/CNAME, устаревших и конфликтующих IP-сопоставлений, фильтра устройства, маршрутов и UI-разбивки.
- [Исправлено] **Постоянные DHCP-аренды**: длинные имена хостов и несколько MAC-адресов переносятся внутри таблицы, не выталкивая столбцы и кнопки за границы карточки.
- [Проверка] На Cudy WR3000U-256MB с OpenWrt 25.12.6 проверены длинное имя, два MAC-адреса, кнопки действий и DHCP-таблица на широком и узком экране.
- [Улучшено] **Статистика приложений**: исправлено разделение доменов в расшифровке «Прочее», объёмы VPN/Direct/Unknown видны прямо в метках маршрутов.
- [Исправлено] **DNS-карта приложений**: записи IP↔домен имеют ограниченный срок актуальности (6 часов), старые двухколоночные карты безопасно перестраиваются по новым DNS-ответам.
- [Тесты] Добавлены регрессии DNS/CNAME, устаревших и конфликтующих IP-сопоставлений, фильтра устройства, маршрутов и UI-разбивки.
- [Исправлено] **Постоянные DHCP-аренды**: длинные имена хостов и несколько MAC-адресов переносятся внутри таблицы, не выталкивая столбцы и кнопки за границы карточки.
- [Проверка] На Cudy WR3000U-256MB с OpenWrt 25.12.6 проверены длинное имя, два MAC-адреса, кнопки действий и DHCP-таблица на широком и узком экране.

## v1.27.10 · История изменений и окно «Что нового»
- [Добавлено] **Ручной просмотр истории**: в настройках темы, в разделе «О теме», доступна кнопка «Что нового». Полное окно истории можно открыть в любой момент, а не только сразу после обновления.
- [Исправлено] **Повторное уведомление**: если CHANGELOG.md временно недоступен или в нём ещё нет раздела установленной версии, версия не отмечается просмотренной. Nightfall повторит попытку при следующем входе.
- [Улучшено] **Единый формат релизов**: журнал изменений включается в архив автоматически и отображается в фирменном окне Nightfall с карточками изменений и кнопкой «Понятно».
- [Проверка релиза] Публикация блокируется, если верхний раздел CHANGELOG.md не соответствует тегу релиза или не содержит описания изменений.
- [Тесты] Добавлены проверки ручного открытия окна, повторной загрузки журнала и обязательного раздела CHANGELOG для каждого релиза.

## v1.27.9 · Надёжность обновления и резервного копирования
- [Исправлено] **Проверка архивов обновления**: установщик принимает штатные символические ссылки Nightfall только по точному списку разрешённых путей и целей; посторонние ссылки, жёсткие ссылки и специальные типы файлов отклоняются.
- [Исправлено] **Безопасный откат обновления**: перед заменой файлов проверяется возможность сохранить предыдущую версию. При ошибке установки выполняется возврат прежних файлов; критическая ошибка отката не маскируется под обычный сбой.
- [Исправлено] **Резервное копирование и восстановление**: усилена проверка совместимости манифеста и состава архива, а операции восстановления выполняются с подготовкой данных до применения изменений.
- [Исправлено] **Жизненный цикл служб**: проверки запуска, остановки и перезапуска сборщика и связанных компонентов стали устойчивее к повторным вызовам и неполным состояниям.
- [Исправлено] **История и мониторинг**: укреплена работа сбора событий, температурной истории, расписания блокировок и учёта LAN-трафика.

## v1.27.8 · Исправление окна «Что нового»
- [Исправлено] **Переход с тестовой версии на стабильную**: сравнение версий учитывает prerelease-суффиксы. Стабильная `1.27.7` теперь корректно считается новее `1.27.7-alpha…`, поэтому окно с историей изменений не пропускается.
- [Тесты] Добавлены проверки порядка стабильных и предварительных версий, включая переход `1.27.7-alpha.1-test5 → 1.27.7`.
- [Документация] Обновлены русское и английское README, FAQ и инструкция резервного копирования: USB/SD-хранилище, временный fallback в `/tmp`, ротация архивов и безопасное восстановление.

## v1.27.7 · Надёжность постоянного хранения
- [Исправлено] **Защита от отключения USB**: перед каждым сохранением проверяется фактическая точка монтирования, а не только доступность каталога.
- [Исправлено] Если накопитель отключён, Nightfall не создаёт каталог и временные файлы в нижележащем `/overlay`; сбор истории продолжается в RAM.
- [Добавлено] После повторного подключения USB сохранение автоматически возобновляется. История с накопителя объединяется с данными из RAM: временные точки дедуплицируются, дневные счётчики суммируются без повторного учёта уже синхронизированных данных.
- [Безопасность] Запись выполняется изнутри смонтированной файловой системы; перед публикацией временного файла mount проверяется повторно.
- [Тесты] Добавлены сценарии отсутствующего накопителя при старте, отключения во время работы, повторного подключения, восстановления истории и режима `PERSIST_ANY`.
- [Добавлено] Резервные копии настроек по умолчанию сохраняются рядом с историей на подключённом USB/SD; если внешний накопитель недоступен, используется временный каталог `/tmp` с явным предупреждением.
- [Добавлено] Автоматическая ротация: по умолчанию сохраняются последние 5 архивов (настраиваемый диапазон 1–20) через настройку LuCI.
- [Добавлено] Ручное создание проверенной локальной резервной копии прямо из настроек монитора LuCI.
- [Исправлено] Резервная копия из Telegram теперь создаётся тем же проверенным инструментом и остаётся сохранённой локально; токен и прокси Telegram исключаются из архива.

## v1.27.6 · Определение проводных подключений
- [Исправлено] **Отображение LAN-подключений**: список «Доступ в интернет» показывает физический порт (`LAN1`, `LAN2` и т. д.), когда его можно определить по FDB моста.
- [Исправлено] Для определения порта используются `bridge fdb` или связка `brctl showmacs` / `brctl showstp`; если прошивка не предоставляет таблицу физических портов, остаётся нейтральный статус «в сети».
- [Без изменений] Wi-Fi-клиенты по-прежнему определяются по активной ассоциации с точкой доступа и отображаются отдельно; проводные устройства не попадают в список «Wi-Fi сейчас».
- [Тесты] Добавлена проверка передачи LAN-порта в JSON списка устройств.

## v1.27.5 · Точная идентификация клиентов сети
- [Исправлено] **Неверные имена устройств при смене или рандомизации MAC**: активный MAC Wi-Fi-клиента теперь имеет приоритет над устаревшей DHCP-привязкой к тому же IP.
- [Исправлено] Имена из DHCP/LuCI больше не выбираются по случайному порядку ключей: если одному IP соответствуют несколько MAC, неоднозначное имя не подставляется.
- [Исправлено] В блоке «Топ клиентов» и таблице устройств активная Wi-Fi-станция больше не получает имя другого устройства только из-за повторно использованного IP.
- [Важно] Старые исторические счётчики остаются привязаны к IP и не могут быть достоверно переатрибутированы задним числом. Новая идентификация применяется к текущим данным; при неоднозначности показывается IP, а не предположительное имя.

# История изменений Nightfall

## v1.27.4 · Исправление окна «Что нового»
- [Исправлено] **Повторная попытка загрузки журнала изменений**: если \`CHANGELOG.md\` не удалось получить из-за сетевой или HTTP-ошибки, следующая загрузка LuCI повторяет запрос, а не считает версию уже просмотренной.
- [Исправлено] **Подтверждение просмотра**: версия отмечается просмотренной только после успешной загрузки и разбора журнала и нажатия пользователем кнопки «Понятно».
- [Исправлено] Для пользователей, у которых старый механизм успел отметить версию без показа окна, предусмотрено однократное восстановление уведомления с последними четырьмя разделами истории.
- [Изменено] На чистой установке окно «Что нового» не появляется без необходимости.
- [Тесты] Добавлены регрессионные проверки подтверждения, повторной загрузки после ошибки и восстановления пропущенного уведомления.

## v1.27.3 · Обнаружение устройств, безопасность и учёт трафика
- [Исправлено] **Клиенты за Wi-Fi-ретрансляторами**: DHCP-устройства, чьи IP-адреса связаны с MAC-адресом реально подключённой станции, теперь могут отображаться отдельно. Несколько устройств за ретранслятором не объединяются в одну запись только из-за общего proxy MAC.
- [Исправлено] Состояние таких клиентов определяется по NUD-состоянию соседей. Для них не выдумываются уровень сигнала и скорость Wi-Fi; неподтверждённые записи не выдаются за достоверно доступные.
- [Исправлено] Проверка SSH учитывает оба параметра Dropbear: \`PasswordAuth\` и \`RootPasswordAuth\`. Раздельно оценивается парольный вход root и остальных пользователей.
- [Добавлено] В стандартных карточках интерфейсов LuCI добавлена локальная пользовательская подпись порта. В текущей реализации она хранится в \`localStorage\` браузера и не меняет UCI, DSA, switch или системные имена портов.
- [Добавлено] В интерфейсе поясняется влияние аппаратного Flow Offloading на расхождения между WAN-счётчиками и conntrack. Сам алгоритм учёта трафика этим изменением не подменяется.
- [Исправлено] Классификация трафика устройств больше не полагается на признак «частный IP». Клиентские IPv4-подсети определяются по connected routes основной таблицы маршрутизации; WAN-подсеть включается только при наличии DHCP-клиента для схемы «на одной ноге».
- [Исправлено] Исключаются текущие IPv4-адреса самого роутера, включая WAN и VPN /32; обращения LAN↔LAN и к самому роутеру не учитываются как интернет-трафик клиентских устройств.
- [Изменено] Однократная миграция \`acct.v=3\` очищает прежние суточные итоги и базовые значения conntrack: старые данные могли включать WAN/VPN-адреса и не могут быть достоверно пересчитаны задним числом.
- [Тесты] Добавлены регрессионные проверки определения LAN-подсетей, учёта клиентов за ретранслятором и вариантов настроек Dropbear.

## v1.27.2 · Надёжность резервного копирования и обновления
- [Исправлено] **Передача резервных копий на минимальных сборках OpenWrt**: \`base64\` теперь объявлена зависимостью пакета; установщик проверяет наличие команды и при необходимости устанавливает \`coreutils-base64\` через \`apk\`/\`opkg\`. Утилита резервного копирования выдаёт понятную ошибку, если кодировщик недоступен, вместо пустого блока. Версия инструмента в манифесте исправлена с \`1.27.0\` на \`1.27.2\`.
- [Исправлено] **Пустой архив при скачивании из LuCI**: браузер больше не принимает пустой ответ за конец передачи. Перед скачиванием получает ожидаемый размер и SHA-256, затем проверяет каждый блок, итоговый размер и заголовок gzip; SHA-256 сверяется при доступности Web Crypto, а в поддерживаемых браузерах дополнительно проверяется gzip CRC и длина распакованного потока.
- [Исправлено] Создание резервной копии проверяет gzip и tar до публикации файла. Повторное создание в ту же секунду не перезаписывает предыдущий архив.
- [Безопасность] Восстановление стало транзакционным: все файлы и rollback-копии готовятся до изменения /etc; при ошибке применения выполняется возврат исходных файлов. Символические ссылки и специальные типы текущих целевых файлов отклоняются.
- [Исправлено] Обновление прекращается, если не удалось сохранить прежние файлы для отката. Ошибка автоматического возврата после неудачной распаковки теперь явно обозначается как критическая.
- [Тесты] Добавлены проверки многоблочной загрузки/выгрузки архива, размера и SHA-256, повторного создания с одинаковым именем, отката прерванного восстановления и отказа обновления без rollback-копии.
- [Документация] Обновлена инструкция по резервному копированию и восстановлению.
- [Релиз] Предварительные теги вида \`v1.27.2-rc.1\` публикуются как Pre-release и не меняют \`latest.json\`, поэтому не попадают в канал автоматических обновлений стабильной версии.
- [Тесты] Дымовой тест монитора переведён на детерминированные фикстуры без фонового LuCI-поллинга: устранена гонка, из-за которой периодический rerender заменял DOM вкладок во время кликов Playwright.
- [Тесты] Временные метки фикстур монитора и журнала безопасности формируются относительно текущего запуска, чтобы проверки последних 24 часов не зависели от даты запуска CI.
- [Тесты] Исправлена заглушка UCI для DNS-статистики: аргумент \`logqueries\` проверяется в фактической позиции команды \`uci -q get\`.
- [Тесты] Исправлены границы heredoc в фикстурах безопасности: syslog, /proc, UCI и DNS-заглушки теперь создаются как отдельные файлы и выполняются, а не попадают внутрь одного тестового журнала.
- [Тесты] Дымовой тест монитора запускает один управляемый цикл обновления после каждого переключения вкладки: данные подгружаются без фоновой гонки и без отключения логики обновления.
- [Тесты] Время обнаружения тестовых устройств задаётся относительно запуска CI, чтобы карточки новых устройств не исчезали из-за устаревших дат.
- [Тесты] Проверка порядка новых устройств больше не сравнивает абсолютную дату из старой фикстуры: она проверяет MAC, подпись и фактический порядок временных меток.
