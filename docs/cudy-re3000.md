# Cudy RE3000 v1.0 · Клиенты репитера / Repeater clients / 中继器客户端

[Русский](#русский) · [English](#english) · [简体中文](#简体中文) · [Документация / Documentation / 文档](README.md)

## Русский

**Экспериментальная функция, ещё не выпущена.** Целевая модель — Cudy RE3000 v1.0, штатная прошивка 2.5.33. На ней подтверждено получение авторизованной английской таблицы клиентов. Исправление прошло синтетические и браузерные тесты и разовый A/B на одном реальном ответе: прежний парсер отклонял его, новый передал в проверку worker все 6 из 6 клиентов с индивидуальными MAC/IP, именами, диапазоном, сигналом и длительностью. Во время A/B кэш и установленный пакет не менялись. После локальных исправлений на одном физическом RE3000 v1.0/2.5.33 подтверждены статус `ok`, повторное обновление и видимость автоматического снимка в «Статус → Обзор» через HTTP LAN. «Монитор ресурсов → Wi-Fi» проверен пока только в браузерном стенде; длительная работа и другие прошивки не проверены. Протокол входа основан на [опубликованной реализации Cudy Router](https://github.com/usersaynoso/ha-cudy-router/blob/main/custom_components/cudy_router/router.py).

### Автоматическое получение данных

1. Опция отключена по умолчанию. На основном OpenWrt проверьте свободное место и наличие Python 3 и `cryptography`. Для OpenWrt 25.12 эти пакеты называются `python3` и [`python3-cryptography`](https://github.com/openwrt/packages/blob/openwrt-25.12/lang/python/python-cryptography/Makefile). Установите их через штатный менеджер пакетов, только если будете включать функцию. Ручной импорт их не требует.
2. Откройте «Статус → Обзор → Wi-Fi сейчас» или «Монитор ресурсов → Wi-Fi», раздел Cudy. Введите локальный IPv4 репитера, способ подключения и пароль администратора только через доверенный HTTPS-интерфейс основного роутера. Если LuCI открыт по HTTP, используйте локальный SSH и команду `/usr/libexec/nightfall-cudy-setup`: пароль вводится скрытно, а не аргументом команды.
3. Предпочтителен HTTPS до репитера: требуется действительный сертификат или отдельно проверенный отпечаток SHA-256 сертификата. Не отключайте проверку. Нет автоматического перехода на HTTP.
4. Если репитер поддерживает только HTTP, отдельно выберите режим HTTP в доверенной изолированной LAN. При первичной настройке на проверенном прямом подключении узнайте и независимо сверьте SHA-256 отпечаток публичного DER SPKI ключа входа с помощью `/usr/libexec/nightfall-cudy-key ADDRESS` (вместо ADDRESS — IPv4 репитера). Однократное получение отпечатка через то же HTTP-соединение (TOFU) не является независимой аутентификацией и не защищает сессию. Не доверяйте отпечатку из непроверенного канала. При изменении ключа вход отклоняется. **HTTP не защищает административную cookie и прочие данные сессии, даже если используется штатное преобразование пароля и проверка ключа. SSH до основного роутера не шифрует участок между роутером и репитером.** В общей или недоверенной сети, либо без надёжной первичной сверки, используйте только ручной снимок.
5. Служба считывает таблицу устройств штатным способом раз в 60 секунд по HTTPS или 120 секунд по HTTP. При временной ошибке увеличивает интервал до 15 минут; после отказа пароля или несовпадения ключа не повторяет вход до перенастройки. Она не меняет конфигурацию репитера. Смотрите источник, время последнего удачного чтения, состояние ошибки или устаревания. Неподдерживаемая форма входа или изменившийся сертификат/ключ не обходятся; режим можно отключить и удалить пароль.

### Диагностика автоматического чтения

`error=parse` означает, что ответ или таблица не прошли проверку. Это не свидетельство неправильного пароля: не сбрасывайте пароль из-за этого кода. Необязательное поле `detail` содержит только один из фиксированных кодов:

- `http_limit`: превышен предел ответа HTTP;
- `table_size`: превышен предел размера таблицы;
- `table_shape`: неподдерживаемая структура таблицы;
- `row_format`: неподдерживаемый формат строки;
- `identity_conflict`: противоречивые данные идентификации;
- `empty_response`: пустой ответ.

Реальная английская таблица содержит девять столбцов, включая скорость/длительность и служебные действия. В разметке есть отдельные мобильные и настольные представления, повтор одной пары «имя, IPv4», пустая служебная строка и поле пароля в том же ответе. Эти особенности прежний выбор схемы не учитывал. Исправление разбирает обе формы отображения, строго сверяет MAC и IP, не использует одинаковые имена как ключ идентификации и не угадывает неизвестные частоты или соответствующий RSSI. Значения полей ввода не считываются; HTTP 200 сам по себе не подтверждает успешный разбор.

Если SSH показывает `ok`, а LuCI — `invalid_input`, причиной могло быть служебное RPC-поле, добавляемое LuCI/uhttpd после проверки прав. Обработчик исправлен, ACL, учёт, файрвол и сохранённые данные входа неизменны. При обновлении только `settings.py` достаточно обновить вкладку: перезапуск служб и повторный ввод пароля не требуются. Значение служебного поля не нужно запрашивать или передавать.

Передавайте разработчику только код ошибки и уточняющий код, если он выдан. Уточнение не содержит содержимого страницы, секретов, учётных данных, MAC/IP клиентов или имён. Для безопасного получения только этих полей через SSH на основном роутере:

```sh
ubus call nightfall.cudy status | jsonfilter -e '@.error' -e '@.detail'
```

Для временной остановки диагностики можно через SSH выполнить `/etc/init.d/nightfall-cudy stop`, а для возобновления — `/etc/init.d/nightfall-cudy start`. Эти команды управляют только необязательной службой Cudy и не забывают сохранённый пароль, в отличие от действия «Отключить и забыть пароль» (RPC `disable`).

Не публикуйте полный JSON статуса, сырой ответ HTTP, журналы сеансов или файлы конфигурации.

### Ручной запасной вариант

Самостоятельно войдите в веб-интерфейс Cudy, на странице «Устройства» (Devices) выделите и скопируйте только видимую таблицу клиентов. В Nightfall вставьте её в раздел ручного импорта Cudy и примените снимок. Не копируйте пароль, cookies, HAR, HTML-код страницы, токены или настройки репитера.

Любой снимок отображает диапазон и сигнал клиента репитера, длительность подключения на момент чтения и IPv4, если они присутствуют в таблице. Это не непрерывное измерение. Прямое Wi-Fi-подключение к роутеру имеет приоритет; нулевые скорости не означают, что клиент отключён. Через 5 минут снимок не дополняет живой список, через час отбрасывается при следующей проверке. Ручной снимок хранится в текущей вкладке браузера; автоматический кэш находится в оперативной памяти основного роутера.

IPv6 показывается только при однозначном подтверждении индивидуального адреса по актуальным LAN/NDP-данным и уникальному MAC клиента. Общий MAC репитера и спорные адреса не используются. Ни один режим не меняет статистику приложений и трафика, DNS Observer, правила доступа или блокировку IPv6.

### Конфиденциальность

Настройки автоматического входа хранятся локально на основном роутере в закрытом каталоге, доступном только root; пароль хранится в виде, позволяющем повторный вход. Nightfall не показывает его через чтение RPC и не включает в свой резервный архив или диагностику. Стандартный список сохраняемых файлов Nightfall для sysupgrade также не включает этот каталог. Это не защита от доступа root, полного образа диска и произвольно расширенного бэкапа (например, sysupgrade -c/-o): перед такими копиями проверьте `sysupgrade -l`, отключите интеграцию и забудьте пароль. Не публикуйте секреты, IP/MAC или таблицы сессий в Issues. При полном удалении Nightfall настройки входа и кэш Cudy удаляются.

## English

**Experimental, unreleased.** Intended for Cudy RE3000 v1.0, stock firmware 2.5.33. Retrieval of an authenticated English client table has been confirmed on this model. The fix passed synthetic and browser tests and a one-off A/B on the same real response: the earlier parser rejected it, while the revised parser passed all 6 of 6 clients with individual MAC/IP, names, band, RSSI and duration to worker validation. The cache and installed package were unchanged during A/B. After local fixes, status `ok`, snapshot refresh and display in Status → Overview over HTTP LAN were confirmed on one physical RE3000 v1.0/2.5.33. Resource Monitor → Wi-Fi has so far been tested only in the browser fixture; long-term operation and other firmware versions remain untested. The sign-in flow follows the [published Cudy Router implementation](https://github.com/usersaynoso/ha-cudy-router/blob/main/custom_components/cudy_router/router.py).

### Automatic collection

1. Disabled by default. Check free space and install Python 3 and `cryptography` on the main OpenWrt router only if enabling this feature. The OpenWrt 25.12 packages are `python3` and [`python3-cryptography`](https://github.com/openwrt/packages/blob/openwrt-25.12/lang/python/python-cryptography/Makefile). Manual import does not require either.
2. Open Status → Overview → Wi-Fi now or Resource Monitor → Wi-Fi, Cudy section. Enter the repeater's LAN IPv4, connection mode and administrator password only through the main router's trusted HTTPS interface. If LuCI uses HTTP, use local SSH and run `/usr/libexec/nightfall-cudy-setup`. Enter the password at the hidden prompt, never as a command argument.
3. Prefer HTTPS to the repeater: a valid certificate or an independently verified certificate SHA-256 fingerprint is required. Do not disable validation. There is no automatic HTTP downgrade.
4. For HTTP-only repeaters, explicitly opt in on a trusted isolated LAN. On a verified direct connection, use `/usr/libexec/nightfall-cudy-key ADDRESS` (replace ADDRESS with the repeater IPv4) to obtain the login public key's DER SPKI SHA-256 fingerprint and verify it independently. Obtaining the fingerprint once over the same HTTP link (trust on first use, TOFU) is not independent authentication and does not protect the session. Do not trust a fingerprint from an unverified channel. A changed key prevents login. **HTTP leaves the admin session cookie and other session data unencrypted even when the ordinary password transformation and key verification are used. SSH to the main router does not encrypt the router-to-repeater link.** If the LAN is shared/untrusted or the initial key cannot be verified reliably, use manual import instead.
5. The optional service reads the client table using ordinary authenticated requests every 60 seconds over HTTPS or every 120 seconds over HTTP. Transient errors back off to 15 minutes. A rejected password or key mismatch stops login attempts until reconfiguration. It does not configure the repeater. Check the source, last successful reading, stale/error status. An unsupported form or changed certificate/key is not bypassed. Disable the integration and forget the password at any time.

### Automatic reading diagnostics

`error=parse` means the response or table failed validation; it does not establish that the password is wrong. Do not reset the password because of this code. The optional `detail` field uses only the following fixed codes:

- `http_limit`: HTTP response limit exceeded;
- `table_size`: table size limit exceeded;
- `table_shape`: unsupported table structure;
- `row_format`: unsupported row format;
- `identity_conflict`: conflicting identity data;
- `empty_response`: empty response.

The real English table has nine columns, including rate/duration and row operations. The markup contains separate mobile and desktop representations, repeated identical name/IPv4 pairs, an empty housekeeping row and a password control in the same response. The earlier schema selection missed these variations. The revised parser handles both representations, strictly checks MAC/IP identity, permits identical hostnames, and does not guess unknown bands or corresponding RSSI. Input values are not collected; HTTP 200 alone does not establish a successful parse.

If SSH shows `ok` but LuCI shows `invalid_input`, this could be caused by an RPC metadata field added by LuCI/uhttpd after its access check. The handler is fixed; ACLs, accounting, firewall and saved sign-in data are unchanged. When updating only `settings.py`, refresh the tab: no service restart or password re-entry is needed. Never request or share the metadata value.

Share just the error code and detail code, if present. The detail contains no page content, secrets, credentials, client MAC/IP addresses or names. To extract only these fields over SSH on the main router:

```sh
ubus call nightfall.cudy status | jsonfilter -e '@.error' -e '@.detail'
```

For a temporary diagnostic pause over SSH, use `/etc/init.d/nightfall-cudy stop`; resume with `/etc/init.d/nightfall-cudy start`. These commands control only the optional Cudy service and retain the saved password, unlike Disable and forget password (RPC `disable`).

Do not publish the entire status JSON, raw HTTP response, session logs or configuration files.

### Manual fallback

Sign in to Cudy yourself and select and copy only the visible client table on Devices. Paste it into the manual import section in Nightfall and apply. Do not copy passwords, cookies, HAR, page-source HTML, tokens or settings.

Both modes show access band, client RSSI, connection duration at capture and IPv4 where present. These are snapshots, not continuous measurements. A direct router association takes priority; zero transfer rates do not indicate that a client disconnected. After five minutes a snapshot no longer augments live data; after an hour it is discarded on next access. Manual data remains in the current browser tab; automatic cache remains in the main router's RAM.

IPv6 requires a unique, current LAN/NDP match for the client's individual MAC; shared repeater MACs and conflicting owners are excluded. Neither mode alters traffic or application accounting, DNS Observer, access rules or IPv6 enforcement.

### Privacy

Automatic sign-in settings remain in a private root-only directory on the main router; the stored password permits subsequent sign-ins. Nightfall does not disclose it through read RPC, its backup archive or diagnostics. The normal Nightfall sysupgrade keep list also excludes this directory. This is not protection against root access, a full disk image or expanded backup modes (e.g. sysupgrade -c/-o): check `sysupgrade -l` and disable/forget the password before such backups. Never post credentials or live client/session data in Issues. Completely uninstalling Nightfall removes Cudy credentials and cache.

## 简体中文

**实验性功能，尚未发布。** 目标设备为原厂固件 2.5.33 的 Cudy RE3000 v1.0。实机已确认可读取经身份验证的英文客户端表格。修正通过模拟、浏览器测试及同一实机响应上的一次 A/B 测试：旧版拒绝响应，修正版将全部 6 个客户端（6/6）的独立 MAC/IP、名称、频段、信号和时长传入 worker 验证。A/B 期间未更改缓存或已安装软件包。本地修复后，已在一台 RE3000 v1.0/2.5.33 实机上确认状态 `ok`、快照再次更新及通过 HTTP LAN 在“状态 → 概览”显示快照。“资源监控 → Wi-Fi”目前仅通过浏览器测试；长期运行及其他固件尚未验证。登录流程参考[公开 Cudy Router 实现](https://github.com/usersaynoso/ha-cudy-router/blob/main/custom_components/cudy_router/router.py)。

### 自动采集

1. 默认关闭。仅在需要自动采集时，检查主 OpenWrt 路由器剩余空间并通过包管理器安装 Python 3 和 `cryptography`。OpenWrt 25.12 的包名为 `python3` 及 [`python3-cryptography`](https://github.com/openwrt/packages/blob/openwrt-25.12/lang/python/python-cryptography/Makefile)。手动导入无需这些依赖。
2. 打开“状态 → 概览 → 当前 Wi-Fi”或“资源监控 → Wi-Fi”中的 Cudy 区域。仅通过主路由器可信 HTTPS 界面输入中继器局域网 IPv4、连接方式及管理员密码。LuCI 使用 HTTP 时，通过本地 SSH 运行 `/usr/libexec/nightfall-cudy-setup`，在隐藏提示处输入密码，请勿将密码作为命令行参数。
3. 优先使用到中继器的 HTTPS，要求有效证书或独立核验的 SHA-256 证书指纹。请勿关闭验证，系统不会自动降级至 HTTP。
4. 仅支持 HTTP 的中继器，在可信隔离 LAN 环境中明确选择 HTTP 模式。首次在经过验证的直连环境中运行 `/usr/libexec/nightfall-cudy-key ADDRESS`（将 ADDRESS 替换为中继器 IPv4），获取并独立核验登录公钥 DER SPKI 的 SHA-256 指纹。通过同一 HTTP 链路首次取得指纹（首次使用时信任，TOFU）不属于独立身份验证，也不保护会话。请勿信任未经验证的渠道提供的指纹。密钥改变时拒绝登录。**即使使用正常密码转换及公钥验证，HTTP 仍不加密管理员会话 Cookie 和其他会话数据。到主路由器的 SSH 不会加密主路由器至中继器的链路。** 如果网络不可信或无法可靠核验初始密钥，请使用手动导入。
5. 可选服务通过正常身份验证读取客户端表格，HTTPS 每 60 秒或 HTTP 每 120 秒一次。临时错误将间隔延长至 15 分钟；密码被拒绝或密钥不匹配时，重新配置前停止登录尝试。服务不更改中继器配置。查看来源、最后成功读取时间及过期或错误状态。不绕过不支持的登录表单、证书或密钥变更。可随时关闭集成并忘记密码。

### 自动读取诊断

`error=parse` 表示响应或表格未通过验证，不表示密码错误。不要仅因该错误码重置密码。可选的 `detail` 字段只包含以下固定代码之一：

- `http_limit`：HTTP 响应超过限制；
- `table_size`：表格大小超过限制；
- `table_shape`：不支持的表格结构；
- `row_format`：不支持的行格式；
- `identity_conflict`：身份数据冲突；
- `empty_response`：空响应。

实机英文表格有九列，包括速率／时长及操作项。标记中包含独立移动端和桌面端表示、重复的相同“名称、IPv4”组合、空白辅助行及同一响应中的密码控件。旧版结构识别未考虑这些差异。修正版分别解析两种表示，严格核对 MAC/IP 身份，允许相同主机名，不猜测未知频段或相应 RSSI。不采集输入框的值；HTTP 200 本身不代表解析成功。

若 SSH 显示 `ok` 而 LuCI 显示 `invalid_input`，可能由 LuCI/uhttpd 权限检查后添加的 RPC 元数据字段引起。处理程序已修复，ACL、流量统计、防火墙及已保存登录凭据未改变。仅更新 `settings.py` 时刷新页面即可，无需重启服务或再次输入密码。无需索取或分享该字段值。

请仅向开发者提供错误码及详细代码（若存在）。详细代码不包含网页内容、秘密、凭据、客户端 MAC/IP 或名称。在主路由器上通过 SSH 仅提取这些字段：

```sh
ubus call nightfall.cudy status | jsonfilter -e '@.error' -e '@.detail'
```

通过 SSH 临时暂停诊断可运行 `/etc/init.d/nightfall-cudy stop`，恢复时运行 `/etc/init.d/nightfall-cudy start`。这些命令仅控制可选 Cudy 服务，并保留已保存的密码，不同于“禁用并忘记密码”（RPC `disable`）。

请勿发布完整状态 JSON、原始 HTTP 响应、会话日志或配置文件。

### 手动备用方式

自行登录 Cudy 后，在“设备”(Devices) 页面中仅选择和复制可见客户端表格，粘贴到 Nightfall 手动导入区域并应用。请勿复制密码、Cookie、HAR、网页源码 HTML、令牌或设置。

两种模式显示客户端接入频段、信号强度、采集时连接时长及 IPv4（若存在）。这些是快照而非连续测量。主路由器确认的直连关联优先；零传输速率并不意味着离线。5 分钟后快照不再补充实时列表，1 小时后再次访问时丢弃。手动数据留在当前浏览器标签页；自动缓存留在主路由器 RAM。

只有当前 LAN/NDP 能够唯一确认客户端独立 MAC 时才显示 IPv6；不采用中继器共享 MAC 或有冲突的归属信息。两种模式均不改变流量统计、应用统计、DNS Observer、访问控制或 IPv6 封锁。

### 隐私

自动登录设置保存在主路由器仅 root 可访问的私有目录；保存的密码可用于再次登录。Nightfall 不通过只读 RPC、自己的备份档案或诊断披露密码。Nightfall 的常规 sysupgrade 保留文件列表也不包含该目录。这无法防御 root 访问、完整磁盘镜像或任意扩展的备份模式（如 sysupgrade -c/-o）：此类备份前，请检查 `sysupgrade -l` 并关闭集成、忘记密码。请勿在公开 Issue 中发布密码、客户端 IP/MAC 或会话数据。完整卸载 Nightfall 会清除 Cudy 凭据及缓存。
