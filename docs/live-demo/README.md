# Nightfall Live Demo · Онлайн-демонстрация · 在线演示

A standalone, responsive browser showcase with synthetic router metrics. The real Nightfall CSS tokens and overview tile styles are extracted from the source modules during the build. The demo has its own layout, fixtures, theme previews and interactions; it does not run real LuCI JavaScript or router RPC. It is not a hardware test or a complete replica of Nightfall.

Самостоятельная демонстрация с вымышленными данными. Использует оригинальные CSS-переменные и оформление плиток Nightfall; остальные элементы и действия имитируются отдельным кодом. Никаких запросов к роутеру, настоящего Telegram API, аккаунтов или токенов. Поддерживаются русский, английский и китайский языки демо; это не означает перевод всех экранов установленного Nightfall.

独立浏览器演示，使用模拟数据和 Nightfall 原始 CSS 变量及卡片样式。其他布局与操作为独立模拟，不调用真实 LuCI RPC 或 Telegram API，不代表实际设备测试结果。演示支持俄语、英语、简体中文，不代表正式界面已完整翻译。

## Local preview / Локальный просмотр / 本地预览

From the repository root:

```sh
node docs/live-demo/build.cjs _site
python3 -m http.server 8080 --directory _site
```

Open http://localhost:8080. For browser tests, install the same Playwright version as the repository smoke tests and run:

```sh
npm install --no-save playwright@1.49.0
npx playwright install chromium
node docs/live-demo/smoke.cjs _site
```

## Publish / Публикация / 发布

After review and merge into main, a repository administrator must enable **Settings → Pages → Source → GitHub Actions**, then run **Nightfall Live Demo → Run workflow → main**. The workflow tests desktop and mobile layouts before publication. PR runs cannot deploy. Only the generated static site is published; no router files or configuration are served. The website URL will be shown in the github-pages deployment environment. Do not link the public demo from README or About until publication is verified.

После слияния в main администратор включает GitHub Actions в настройках Pages и запускает Nightfall Live Demo вручную из main. До успешной публикации не добавляйте нерабочий адрес в README или About.

合并到 main 后，管理员在 Pages 设置中选择 GitHub Actions，并从 main 手动运行 Nightfall Live Demo 工作流。发布成功前请勿添加公开链接。

## Scope

All data is synthetic. Appearance changes and device blocking only modify in-memory state. The browser CSP blocks network connections; the demo uses no analytics, external assets or router/Telegram APIs. Links to GitHub are ordinary user-initiated navigation. No existing documentation or install files are moved or modified.
