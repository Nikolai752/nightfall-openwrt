# Участие в Nightfall · Contributing · 参与贡献

[Документация · Documentation · 文档](docs/README.md) · [Security](SECURITY.md) · [Apache-2.0](LICENSE) · [NOTICE](NOTICE)

## Русский

1. Проверьте [существующие Issues](https://github.com/Nikolai752/nightfall-openwrt/issues). Для ошибки укажите модель, архитектуру, версии OpenWrt и Nightfall, способ установки, шаги и ожидаемый результат. Для уязвимостей используйте приватный канал.
2. Создайте ветку от актуального `main`. Отделите исправление от несвязанных изменений. Не добавляйте реальные конфиги, адреса пользователей и ключи.
3. Добавьте пример, воспроизводящий ошибку, и прогоните относящиеся к ней проверки. Примеры для монитора приведены ниже. В PR разделите проверки на тестовых данных и реальном оборудовании.
4. Обновляйте изменившиеся инструкции на трёх языках. Для строк интерфейса проверьте перевод `zh_Hans`. Сохраняйте авторские уведомления и указывайте происхождение новых материалов.
5. Откройте PR в `main`. Проверьте задачи `check` и `Test build archive` именно для последнего коммита. [Процесс выпуска](docs/release-process.md) описан отдельно.

## English

Check [existing issues](https://github.com/Nikolai752/nightfall-openwrt/issues) first. Include versions, hardware, installation method, reproduction steps and expected behavior. Report security issues privately. Branch from current `main`, keep changes focused and use synthetic data. Add a regression test, update affected guides in all three languages and check `zh_Hans` UI strings. Keep copyright notices and document the origin of new assets. Describe hardware and simulated tests separately in the PR. Verify both workflows on the latest commit. See the [release process](docs/release-process.en.md).

## 简体中文

请先查阅[已有问题](https://github.com/Nikolai752/nightfall-openwrt/issues)。报告时注明版本、硬件、安装方式、复现步骤及预期结果。安全问题请私下报告。请从最新 `main` 创建分支，保持修改范围集中，使用模拟数据并添加回归测试。同步更新三种语言的相关说明，检查界面 `zh_Hans` 翻译。保留版权声明，注明新增资源的来源。提交 PR 时请区分模拟测试和实机测试，确认最新提交的两个工作流通过。参阅[发布流程](docs/release-process.zh-CN.md)。

## Исходники · Sources · 源文件

Правьте файлы `*.part` в `luci-theme-nightfall/modules/` и `luci-app-nightfall-monitor/modules/`. Порядок задаёт локальный `modules/build.sh`. Части одного файла используют общую область видимости. Сборка пакета, архива и `tools/check.sh` выполняет склейку автоматически. Перед отдельными тестами выполните команды ниже. Правки в сгенерированных файлах перезаписываются.

Edit `*.part` files in each package's `modules/`. Its `build.sh` defines source order. Parts of one file share scope. Package builds, archives and `tools/check.sh` assemble automatically. Run the commands below before individual tests. Generated files are overwritten.

请编辑各软件包 `modules/` 中的 `*.part` 文件。合并顺序由该目录中的 `build.sh` 指定。同一文件的各部分共享作用域。构建软件包、归档及运行 `tools/check.sh` 时会自动合并。单独测试前请执行以下命令。生成的文件会被覆盖。

```sh
sh luci-theme-nightfall/modules/build.sh
sh luci-app-nightfall-monitor/modules/build.sh
sh tools/test-module-build.sh
node tools/test-overview-polling.js
```

### Общие функции · Shared helpers · 共享函数

Для изменения SVG, nfPlot, trBackup и trBackupOut правьте исходники темы. Выполните `node tools/sync-shared-ui.js --write` и добавьте изменения монитора в тот же коммит. Пакеты по-прежнему собираются отдельно.

Edit SVG, nfPlot, trBackup and trBackupOut in the theme, run `node tools/sync-shared-ui.js --write` and commit the monitor updates together. The packages still build independently.

在主题中修改 SVG、nfPlot、trBackup 和 trBackupOut 后，运行 `node tools/sync-shared-ui.js --write`，一并提交监控器的更改。两个软件包仍可独立构建。

## Локальные проверки · Local checks · 本地检查

Linux · POSIX shell · C compiler · Node.js 20

```sh
git diff --check
sh tools/test-dns-observer.sh
sh tools/test-device-map.sh
sh tools/test-dns-observer-accounting.sh
sh tools/test-device-accounting.sh
sh tools/test-persist.sh
node tools/test-monitor-device-identity.js
```

[Полный CI · Full CI · 完整检查](.github/workflows/check.yml)
