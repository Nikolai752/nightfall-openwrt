// Browser regression tests for LuCI rich dropdowns on mobile and desktop.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ASSETS = path.join(__dirname, '..', 'luci-theme-nightfall/htdocs/luci-static/nightfall');
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });

const html = "<!doctype html>\n<html lang=\"ru\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n<link rel=\"stylesheet\" href=\"/nightfall/cascade.css\">\n<link rel=\"stylesheet\" href=\"/nightfall/mobile.css\">\n<title>Nightfall dropdown regression</title>\n<script>\nwindow.addChoices = function(id, count) {\n  const root = document.getElementById(id), ul = root.querySelector('ul');\n  for (let i = 0; i < count; i++) {\n    const li = document.createElement('li'), form = document.createElement('form');\n    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; form.appendChild(checkbox);\n    const label = document.createElement('label');\n    label.textContent = i === 0\n      ? 'Программное ускорение маршрутизации и NAT с дополнительной проверкой совместимости с QoS и SQM'\n      : (i + 1) + '. Устройство 192.168.1.' + (100 + i) + ' (Yandex Station, длинное имя клиента и MAC-адрес AA:BB:CC:DD:EE:FF)';\n    li.append(form, label); ul.appendChild(li);\n  }\n};\nwindow.openLikeLuCI = function(id) {\n  const dropdown = document.getElementById(id), ul = dropdown.querySelector(':scope > ul');\n  const rect = dropdown.getBoundingClientRect();\n  const viewportWidth = Math.max(document.documentElement.clientWidth, window.innerWidth || 0);\n  dropdown.setAttribute('open', ''); ul.classList.add('dropdown');\n  ul.style.top = dropdown.offsetHeight + 'px';\n  ul.style.left = (-rect.left) + 'px';\n  ul.style.right = (rect.right - viewportWidth) + 'px';\n  ul.style.maxHeight = (window.innerHeight * 0.5) + 'px';\n};\n</script>\n</head>\n<body>\n  <header><div class=\"fill\"><div class=\"container\">OpenWrt</div></div></header>\n  <main id=\"view\">\n    <h2>Dropdown test</h2>\n    <section id=\"normal\">\n      <div class=\"cbi-value\">\n        <label class=\"cbi-value-title\">Тип ускорения потоков</label>\n        <div class=\"cbi-value-field\"><div class=\"cbi-dropdown\" id=\"normal-dropdown\"><ul></ul></div></div>\n      </div>\n      <div class=\"following\">Следующее поле формы — не должно перекрывать раскрытый список</div>\n    </section>\n    <section class=\"modal\" id=\"modal\">\n      <h3>Перенаправление портов</h3>\n      <div class=\"cbi-value\">\n        <label class=\"cbi-value-title\">Внутренний IP-адрес</label>\n        <div class=\"cbi-value-field\"><div class=\"cbi-dropdown\" id=\"modal-dropdown\"><ul></ul></div></div>\n      </div>\n      <div class=\"following\">Внутренний порт и следующие поля</div>\n    </section>\n    <section class=\"table\" id=\"table\">\n      <div class=\"tr\"><div class=\"td\">\n        <div class=\"cbi-value-field\"><div class=\"cbi-dropdown\" id=\"table-dropdown\"><ul></ul></div></div>\n      </div></div>\n      <div class=\"following\">Содержимое следующей строки таблицы</div>\n    </section>\n  </main>\n</body>\n</html>";
let failed = false;
function bad(message) {
  console.error('ОШИБКА: ' + message);
  failed = true;
}

(async () => {
  const browser = await chromium.launch();
  const cases = [
    { name: 'iphone-390', width: 390, height: 844, mobile: true },
    { name: 'iphone-430', width: 430, height: 932, mobile: true },
    { name: 'iphone-440', width: 440, height: 956, mobile: true },
    { name: 'desktop-1280', width: 1280, height: 900, mobile: false }
  ];

  for (const test of cases) {
    const page = await browser.newPage({
      viewport: { width: test.width, height: test.height },
      isMobile: test.mobile,
      hasTouch: test.mobile,
      deviceScaleFactor: test.mobile ? 3 : 1
    });
    page.on('pageerror', error => bad(test.name + ': ' + error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.pathname === '/fixture')
        return route.fulfill({ contentType: 'text/html', body: html });
      const file = path.join(ASSETS, url.pathname.replace('/nightfall/', ''));
      if (url.hostname === 'nightfall.test' && fs.existsSync(file) && fs.statSync(file).isFile()) {
        return route.fulfill({
          body: fs.readFileSync(file),
          contentType: file.endsWith('.css') ? 'text/css' : 'application/octet-stream'
        });
      }
      return route.fulfill({ status: 404, body: '' });
    });

    await page.goto('http://nightfall.test/fixture');
    await page.evaluate(() => {
      for (const id of ['normal-dropdown', 'modal-dropdown', 'table-dropdown'])
        window.addChoices(id, 16);
      for (const id of ['normal-dropdown', 'modal-dropdown', 'table-dropdown'])
        window.openLikeLuCI(id);
    });

    const result = await page.evaluate(() => {
      return ['normal-dropdown', 'modal-dropdown', 'table-dropdown'].map(id => {
        const dropdown = document.getElementById(id);
        const list = dropdown.querySelector(':scope > ul.dropdown');
        const item = list.querySelector('li');
        const label = item.querySelector('label');
        const r = list.getBoundingClientRect();
        const lr = label.getBoundingClientRect();
        const firstPoint = document.elementFromPoint(
          Math.min(r.right - 4, r.left + 18),
          Math.min(r.bottom - 4, r.top + 18)
        );
        return {
          id, left: r.left, right: r.right, width: r.width,
          viewport: document.documentElement.clientWidth,
          scrollHeight: list.scrollHeight, clientHeight: list.clientHeight,
          itemWhiteSpace: getComputedStyle(item).whiteSpace,
          labelWhiteSpace: getComputedStyle(label).whiteSpace,
          labelScrollWidth: label.scrollWidth, labelClientWidth: label.clientWidth,
          labelHeight: lr.height, listOwnsHit: list.contains(firstPoint),
          pageScrollWidth: document.documentElement.scrollWidth
        };
      });
    });

    if (test.mobile) {
      for (const item of result) {
        if (item.left < -1 || item.right > item.viewport + 1)
          bad(test.name + ' ' + item.id + ': раскрытый список выходит за экран: ' + JSON.stringify(item));
        if (item.width < item.viewport - 24)
          bad(test.name + ' ' + item.id + ': список неожиданно уже доступной ширины: ' + JSON.stringify(item));
        if (item.itemWhiteSpace !== 'normal' || item.labelWhiteSpace !== 'normal')
          bad(test.name + ' ' + item.id + ': длинные пункты не переносятся: ' + JSON.stringify(item));
        if (item.labelScrollWidth > item.labelClientWidth + 2 || item.labelHeight < 30)
          bad(test.name + ' ' + item.id + ': текст пункта обрезан вместо переноса: ' + JSON.stringify(item));
        if (item.scrollHeight <= item.clientHeight)
          bad(test.name + ' ' + item.id + ': длинный список не прокручивается внутри меню: ' + JSON.stringify(item));
        if (!item.listOwnsHit)
          bad(test.name + ' ' + item.id + ': меню перекрыто соседним содержимым: ' + JSON.stringify(item));
        if (item.pageScrollWidth > item.viewport + 1)
          bad(test.name + ' ' + item.id + ': появилась горизонтальная прокрутка страницы: ' + JSON.stringify(item));
      }
    }
    else {
      for (const item of result) {
        if (item.itemWhiteSpace !== 'nowrap')
          bad(test.name + ' ' + item.id + ': мобильное правило изменило desktop-перенос текста');
      }
    }

    await page.screenshot({ path: path.join(OUT, 'dropdown-' + test.name + '.png'), fullPage: true });
    await page.close();
  }

  await browser.close();
  console.log(failed ? 'ТЕСТ DROPDOWN НЕ ПРОЙДЕН' : 'ТЕСТ DROPDOWN ПРОЙДЕН');
  process.exit(failed ? 1 : 0);
})();
