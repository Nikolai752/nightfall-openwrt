// Проверка вёрстки окон и таблиц LuCI на экране компьютера (ловит регрессии вроде «Здесь пока что пусто» не по центру
// и узкого окна поиска Wi-Fi). Страница собирается из разметки LuCI и стилей темы, сеть не нужна.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const CSS = fs.readFileSync(path.join(__dirname, '..', 'luci-theme-nightfall/htdocs/luci-static/nightfall/cascade.css'), 'utf8');
const MCSS = fs.readFileSync(path.join(__dirname, '..', 'luci-theme-nightfall/htdocs/luci-static/nightfall/mobile.css'), 'utf8');
const TH = ['Интерфейс', 'Цели', 'Шлюз', 'Метрика', 'Таблица', 'Отключить'].map(t => '<div class="th cbi-section-table-cell">' + t + '</div>').join('');
const html = '<!doctype html><html lang="ru"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>' + CSS + '</style></head>' +
	'<body class="modal-overlay-active"><div id="maincontent"><div id="view"><div class="cbi-map"><div class="cbi-section"><div class="cbi-section-node">' +
	'<div class="table cbi-section-table" id="t1"><div class="tr cbi-section-table-titles">' + TH + '</div>' +
	'<div class="tr cbi-section-table-row placeholder"><div class="td"><em>Здесь пока что пусто</em></div></div></div></div></div>' +
	'<div class="cbi-section"><div class="cbi-section-node"><div class="table cbi-section-table" id="t2"><div class="tr cbi-section-table-titles">' +
	['Имя хоста', 'MAC-адреса', 'IPv4-адрес', 'Срок аренды', 'DUID/IAID', 'Токен IPv6', 'Установить тег', 'Тег совпадения'].map(t => '<div class="th cbi-section-table-cell">' + t + '</div>').join('') +
	'</div><div class="tr cbi-section-table-row placeholder"><div class="td"><em>Здесь пока что пусто</em></div></div></div></div></div>' +
	'<div class="cbi-page-actions" id="pa"><button class="cbi-button cbi-button-apply">Сохранить и применить</button><button class="cbi-button cbi-button-save">Сохранить</button><button class="cbi-button cbi-button-reset">Сброс</button></div></div></div></div>' +
	'<div id="modal_overlay" class="active"><div class="modal" id="scan"><h4>Найденные точки доступа Wi-Fi</h4><div class="table"><div class="tr table-titles">' +
	['Сигнал', 'SSID', 'Канал', 'Режим работы', 'BSSID', 'Шифрование'].map(t => '<div class="th">' + t + '</div>').join('') +
	'</div><div class="tr placeholder"><div class="td"><em class="spinning">Сканирование беспроводных сетей…</em></div></div></div>' +
	'<div class="button-row"><button class="btn cbi-button">Закрыть</button></div></div></div></body></html>';
// окно входа: отдельная страница, как её рисует sysauth.ut
const login = '<!doctype html><html lang="ru"><head><meta charset=utf-8><style>' + CSS + '</style></head><body class="nf-blank modal-overlay-active"><div id="modal_overlay" class="active"><div class="modal login"><h4>Веб-интерфейс</h4>' +
	'<form class="cbi-map"><div class="cbi-section"><div class="cbi-section-node"><div class="cbi-value"><label class="cbi-value-title">Имя пользователя</label><div class="cbi-value-field"><input type="text" value="root"></div></div>' +
	'<div class="cbi-value"><label class="cbi-value-title">Пароль</label><div class="cbi-value-field"><input type="password"></div></div></div></div></form><button class="btn cbi-button-positive important">Войти</button></div></div></body></html>';
/* Real LuCI Status → Overview markup for the active DHCPv6 lease table. */
const DHCP = '<!doctype html><html lang="ru"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>' + CSS + '</style></head>' +
	'<body data-page="admin-status-overview"><div id="maincontent"><div id="view"><div class="cbi-section fade-in">' +
	'<h3>Active DHCPv6 Leases</h3><table class="table leases6" id="status_leases6">' +
	'<tr class="tr table-titles"><th class="th">Interface</th><th class="th">Hostname</th><th class="th">IPv6 addresses</th><th class="th">DUID</th><th class="th">IAID</th><th class="th">Static Lease</th></tr>' +
	'<tr class="tr placeholder"><td class="td"><em>No active leases found</em></td></tr>' +
	'</table></div></div></div></body></html>';

let fail = 0; const bad = m => { console.log('ОШИБКА: ' + m); fail = 1; };
(async () => {
	const b = await chromium.launch();
	await require('./test-overview-stations')(b);
	await require('./test-overview-leases')(b);
	await require('./test-status-devices')(b);
	// LuCI changes.displayStatus() reuses the same modal and resets its classes every second.
	const applyPage = await b.newPage({ viewport: { width: 390, height: 844 } });
	await applyPage.setContent('<!doctype html><html lang="ru"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>' + CSS + '</style></head><body class="modal-overlay-active"><div id="modal_overlay"><div class="modal alert-message notice spinning" id="apply-status"><h4></h4><p>Applying configuration changes… 30s</p></div></div></body></html>');
	let applyPrev = null;
	for (let i = 0; i < 4; i++) {
		await applyPage.evaluate(n => {
			const modal = document.getElementById('apply-status');
			// Match LuCI: showModal() resets the class list, then displayStatus adds these classes again.
			modal.setAttribute('class', 'modal');
			modal.classList.add('alert-message', 'notice', 'spinning');
			const h = document.createElement('h4');
			const p = document.createElement('p');
			p.textContent = 'Applying configuration changes… ' + (30 - n) + 's';
			modal.replaceChildren(h, p);
		}, i);
		await applyPage.waitForTimeout(70);
		const st = await applyPage.evaluate(() => {
			const modal = document.getElementById('apply-status');
			const rect = modal.getBoundingClientRect();
			const cs = getComputedStyle(modal), before = getComputedStyle(modal, '::before');
			return {
				animation: cs.animationName,
				leftPadding: parseFloat(cs.paddingLeft),
				iconLeft: parseFloat(before.left),
				iconWidth: parseFloat(before.width),
				iconHeight: parseFloat(before.height),
				iconMarginTop: before.marginTop,
				top: rect.top, height: rect.height
			};
		});
		if (st.animation !== 'none') bad('окно применения: анимация появления повторно запускается при обновлении статуса (' + st.animation + ')');
		if (st.leftPadding < st.iconLeft + st.iconWidth + 4) bad('окно применения: индикатор перекрывает текст');
		if (st.iconWidth !== 28 || st.iconHeight !== 28) bad('окно применения: размер индикатора неожиданно изменился (' + st.iconWidth + '×' + st.iconHeight + ' px)');
		if (st.iconMarginTop !== '0px') bad('окно применения: у увеличенного индикатора остался старый вертикальный отступ (' + st.iconMarginTop + ')');
		if (applyPrev && (Math.abs(st.top - applyPrev.top) > 1 || Math.abs(st.height - applyPrev.height) > 1)) bad('окно применения: геометрия меняется при обновлении текста статуса');
		applyPrev = st;
	}
	await applyPage.close();
	// Reproduce the actual active DHCPv6 table ID and its empty-state markup.
	const dp = await b.newPage({ viewport: { width: 1280, height: 900 } });
	await dp.setContent(DHCP); await dp.waitForTimeout(250);
	const measureDhcpEmpty = () => dp.evaluate(() => {
		const table = document.getElementById('status_leases6');
		const cell = table.querySelector('.tr.placeholder > .td');
		const em = cell.querySelector('em');
		const range = document.createRange(); range.selectNodeContents(em);
		const t = table.getBoundingClientRect(), c = cell.getBoundingClientRect(), x = range.getBoundingClientRect();
		return {
			textShift: Math.abs((x.left + x.width / 2) - (t.left + t.width / 2)),
			cellShift: Math.abs((c.left + c.width / 2) - (t.left + t.width / 2)),
			cellWidth: c.width, tableWidth: t.width,
			overflow: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - document.documentElement.clientWidth
		};
	});
	for (let i = 0; i < 4; i++) {
		const lease = await measureDhcpEmpty();
		if (lease.textShift > 4) bad('активные аренды DHCPv6: текст пустого состояния смещён влево (' + Math.round(lease.textShift) + ' px)');
		if (lease.cellShift > 4 || lease.cellWidth < lease.tableWidth - 4) bad('активные аренды DHCPv6: пустая ячейка уже таблицы или не по центру');
		if (lease.overflow > 2) bad('активные аренды DHCPv6: появляется горизонтальная прокрутка страницы (' + Math.round(lease.overflow) + ' px)');
		if (i < 3) {
			await dp.evaluate(() => {
				const row = document.querySelector('#status_leases6 .tr.placeholder');
				row.replaceWith(row.cloneNode(true));
			});
			await dp.waitForTimeout(80);
		}
	}
	await dp.close();
	const p = await b.newPage({ viewport: { width: 1400, height: 900 } });
	p.on('pageerror', e => bad(e.message));
	await p.setContent(html); await p.waitForTimeout(700);
	const r = await p.evaluate(() => {
		const c = el => { const b = el.getBoundingClientRect(); return { l: b.left, w: b.width, cx: b.left + b.width / 2 }; };
		const t = c(document.getElementById('t1')), td = c(document.querySelector('#t1 .placeholder .td'));
		const m = c(document.getElementById('scan')), sp = c(document.querySelector('#scan .placeholder .td'));
		const mt = c(document.querySelector('#scan .table'));
		const btns = [...document.querySelectorAll('#pa button')].map(x => x.getBoundingClientRect());
		return { t, td, m, sp, mt, gap: btns[1].left - btns[0].right, h: btns.map(x => Math.round(x.height)) };
	});
	if (Math.abs(r.td.cx - r.t.cx) > 4) bad('«Здесь пока что пусто» не по центру таблицы (сдвиг ' + Math.round(r.td.cx - r.t.cx) + ' px)');
	if (r.td.w < r.t.w - 4) bad('пустая строка уже таблицы (' + Math.round(r.td.w) + ' из ' + Math.round(r.t.w) + ' px)');
	// индикатор загрузки: маленький (20 px) и не налезает на текст, значка пустого состояния (46 px) нет
	const sc = await p.evaluate(() => {
		const em = document.querySelector('#scan .placeholder em'), cs = getComputedStyle(em, '::before');
		const rg = document.createRange(); rg.selectNodeContents(em); const tx = rg.getBoundingClientRect(), eb = em.getBoundingClientRect();
		return { w: parseFloat(cs.width), gap: tx.left - (eb.left + 4 + 20) };
	});
	if (sc.w > 24) bad('сканирование: вместо индикатора большой круг ' + Math.round(sc.w) + ' px');
	if (sc.gap < 2) bad('сканирование: индикатор налезает на текст (зазор ' + Math.round(sc.gap) + ' px)');
	const d = await p.evaluate(() => {
		const t = document.getElementById('t2'), td = t.querySelector('.placeholder .td'), tb = t.getBoundingClientRect(), b = td.getBoundingClientRect(), th = t.querySelector('.th').getBoundingClientRect();
		return { cx: Math.abs((b.left + b.width / 2) - (tb.left + tb.width / 2)), wide: b.width, tw: tb.width, bot: Math.abs(b.bottom - tb.bottom), over: b.top < th.bottom - 1, th: tb.height };
	});
	if (d.cx > 4) bad('таблица аренд DHCP: «пусто» не по центру (сдвиг ' + Math.round(d.cx) + ' px)');
	if (d.wide < d.tw - 4) bad('таблица аренд DHCP: «пусто» уже таблицы (' + Math.round(d.wide) + ' из ' + Math.round(d.tw) + ' px)');
	if (d.bot > 2 || d.over) bad('таблица аренд DHCP: пустая строка наезжает на заголовок или не у нижнего края');
	// высота таблицы не должна зависеть от содержимого пустой строки (иначе таблица «плавает»)
	await p.evaluate(() => { document.querySelector('#t2 .placeholder .td em').textContent = 'Сбор данных…'; });
	await p.waitForTimeout(100);
	const h2 = await p.evaluate(() => document.getElementById('t2').getBoundingClientRect().height);
	if (Math.abs(h2 - d.th) > 1) bad('высота таблицы меняется от текста пустой строки: ' + Math.round(d.th) + ' → ' + Math.round(h2) + ' px');
	if (r.m.w < 900) bad('окно поиска Wi-Fi узкое: ' + Math.round(r.m.w) + ' px, нужно от 900');
	if (Math.abs(r.sp.cx - r.mt.cx) > 4) bad('надпись сканирования не по центру окна (сдвиг ' + Math.round(r.sp.cx - r.mt.cx) + ' px)');
	if (r.gap < 6) bad('кнопки панели сохранения слишком близко: ' + Math.round(r.gap) + ' px');
	if (new Set(r.h).size > 1) bad('кнопки панели сохранения разной высоты: ' + r.h.join(', '));
	// окно входа: исходные 380 px и по центру
	const lp = await b.newPage({ viewport: { width: 1400, height: 900 } });
	await lp.setContent(login); await lp.waitForTimeout(300);
	const lg = await lp.evaluate(() => { const m = document.querySelector('.modal.login').getBoundingClientRect(); return { w: m.width, cx: m.left + m.width / 2 }; });
	if (lg.w > 381) bad('окно входа растянуто: ' + Math.round(lg.w) + ' px, должно быть 380');
	if (Math.abs(lg.cx - 700) > 4) bad('окно входа не по центру экрана (сдвиг ' + Math.round(lg.cx - 700) + ' px)');

	// Wi-Fi association list: the network/AP badge must not collapse into a narrow column.
	const ap = await b.newPage({ viewport: { width: 1340, height: 900 } });
	await ap.setContent('<!doctype html><html lang="ru"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><style>' + CSS + '</style></head>' +
		'<body data-page="admin-status-overview"><div id="maincontent"><div id="view"><div class="cbi-section">' +
		'<h3>Подключённые клиенты</h3><div class="table assoclist" id="wifi_assoclist_table">' +
		'<div class="tr table-titles"><div class="th">Сеть</div><div class="th">MAC-адрес</div><div class="th">Хост</div><div class="th">Сигнал / шум</div><div class="th">Скорость приёма / отправки</div><div class="th"></div></div>' +
		'<div class="tr"><div class="td"><span class="ifacebadge"><img alt="" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="><span>Точка доступа "2.4 GHz" (phy0-ap0)</span></span></div>' +
		'<div class="td">D2:0D:AB:73:AA:8E</div><div class="td">AppleWahNik...lan (192.168.1.144, fd61:bde8:2d8d:0:76d7:b229:21bb:1259)</div>' +
		'<div class="td">-50/-89 дБм</div><div class="td">172 Мбит/с, 20 МГц, HE-MCS 7, HE-NSS 2</div><div class="td"><button>Отключить</button></div></div></div>' +
		'</div></div></div></body></html>');
	await ap.waitForTimeout(150);
	const apLayout = await ap.evaluate(() => {
		const table = document.getElementById('wifi_assoclist_table');
		const cell = table.querySelector('.tr:not(.table-titles) .td:first-child');
		const badge = cell.querySelector('.ifacebadge');
		const firstHeader = table.querySelector('.table-titles .th:first-child');
		const rect = el => { const r = el.getBoundingClientRect(); return { width: r.width, left: r.left, right: r.right }; };
		return {
			viewport: document.documentElement.clientWidth,
			table: rect(table), cell: rect(cell), badge: rect(badge), header: rect(firstHeader),
			action: rect(table.querySelector('.tr:not(.table-titles) .td:last-child')),
			scrollWidth: table.scrollWidth, clientWidth: table.clientWidth
		};
	});
	if (apLayout.cell.width < 190 || apLayout.header.width < 190 || apLayout.badge.width < 150)
	bad('таблица Wi-Fi клиентов: колонка «Сеть» или бейдж слишком узкие: ' + JSON.stringify(apLayout));
if (apLayout.action.right > apLayout.table.right + 2 || apLayout.action.width < 88)
	bad('таблица Wi-Fi клиентов: кнопка отключения выходит за границы или слишком узкая: ' + JSON.stringify(apLayout));
	if (apLayout.table.right > apLayout.viewport + 2 || apLayout.scrollWidth > apLayout.clientWidth + 2)
		bad('таблица Wi-Fi клиентов: после расширения колонки появилась горизонтальная прокрутка: ' + JSON.stringify(apLayout));
	await ap.close();

	await lp.close();
	// телефон (как в шапке темы: mobile.css подключается только на узком экране): пустая строка и сканирование по центру
	const mctx = await b.newContext({ viewport: { width: 390, height: 800 }, screen: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
	const mp = await mctx.newPage();
	await mp.setContent(html.replace('</style>', MCSS + '\n@media screen { .table .tr { display: flex; flex-wrap: wrap; } .table .td { flex: 0 0 50% !important; width: 50% !important; display: inline-block !important; } }</style>')); await mp.waitForTimeout(400);
	const mo = await mp.evaluate(() => {
		const res = {};
		for (const [k, tsel, dsel] of [['карточка настроек', '#t2', '#t2 .placeholder .td'], ['окно сканирования', '#scan .table', '#scan .placeholder .td']]) {
			const t = document.querySelector(tsel), td = document.querySelector(dsel), a = t.getBoundingClientRect(), c = td.getBoundingClientRect();
			res[k] = { dx: Math.abs((c.left + c.width / 2) - (a.left + a.width / 2)), w: c.width, tw: a.width };
		}
		const em = document.querySelector('#scan .placeholder em'), cs = getComputedStyle(em, '::before');
		const rg = document.createRange(); rg.selectNodeContents(em);
		res.spin = { w: parseFloat(cs.width), gap: rg.getBoundingClientRect().left - (em.getBoundingClientRect().left + 4 + 20) };
		res.dbg = ['#t2', '#t2 .tr.placeholder', '#t2 .tr.placeholder .td', '#scan .table', '#scan .tr.placeholder', '#scan .tr.placeholder .td'].map(q => { const e = document.querySelector(q), c = getComputedStyle(e), r = e.getBoundingClientRect(); return q + ' ' + c.display + ' pos=' + c.position + ' flex=' + c.flex + ' L=' + Math.round(r.left) + ' W=' + Math.round(r.width); }).join('\n') + '\nmq=' + matchMedia('(max-device-width: 600px)').matches;
		return res;
	});
	if (process.env.DBG) console.log(mo.dbg);
	for (const k of ['карточка настроек', 'окно сканирования'])
		if (mo[k].dx > 4 || mo[k].w < mo[k].tw - 30) bad('телефон, ' + k + ': «пусто» не по центру (сдвиг ' + Math.round(mo[k].dx) + ', ширина ' + Math.round(mo[k].w) + ' из ' + Math.round(mo[k].tw) + ')');
	if (mo.spin.w > 24 || mo.spin.gap < 2) bad('телефон: индикатор сканирования: ' + Math.round(mo.spin.w) + ' px, зазор до текста ' + Math.round(mo.spin.gap) + ' px');
	// Real TableSection markup: header and data have separate containers.
	// Run without the JS fallback so the CSS regression cannot be masked.
	for (const width of [320, 393, 440, 1280]) {
		const mobile = width < 899;
		const ctx = await b.newContext({ viewport: { width, height: 900 }, screen: { width, height: 900 }, isMobile: mobile, hasTouch: mobile });
		const page = await ctx.newPage();
		const dataRow = '<tr class="tr cbi-section-table-row"><td class="td cbi-section-table-cell" data-title="Имя">HTTPS</td><td class="td cbi-section-table-cell" data-title="Порт">443</td><td class="td cbi-section-table-cell" data-title="Адрес">192.168.1.10</td></tr>';
		const placeholder = '<tr class="tr cbi-section-table-row placeholder"><td class="td"><em>Здесь пока что пусто</em></td></tr>';
		const table = (id, rows) => '<table class="table cbi-section-table" id="' + id + '"><thead><tr class="tr cbi-section-table-titles">' +
			['Имя','Порт','Адрес'].map(t => '<th class="th cbi-section-table-cell">' + t + '</th>').join('') +
			'</tr></thead><tbody>' + rows + '</tbody></table>';
		await page.setContent('<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
			CSS + (mobile ? '\n' + MCSS : '') + '</style></head><body data-page="admin-network-firewall-forwards"><div id="maincontent"><div id="view"><div class="cbi-map"><div class="cbi-section"><div class="cbi-section-node">' +
			table('empty-native', placeholder) + table('populated-native', dataRow + dataRow) +
			'</div></div></div></div></div></body></html>');
		const read = () => page.evaluate(() => {
			const table = document.querySelector('#empty-native'), body = table.tBodies[0], row = body.rows[0], cell = row.cells[0], text = cell.querySelector('em');
			const rect = e => { const r = e.getBoundingClientRect(); return { w:r.width, cx:r.left+r.width/2 }; };
			const range = document.createRange(); range.selectNodeContents(text); const r = range.getBoundingClientRect();
			const full = document.querySelector('#populated-native tbody');
			const selector = 'html body #view .table > tbody:has(> .tr.placeholder:only-child)';
			return { table:rect(table), body:rect(body), row:rect(row), cell:rect(cell), textCx:r.left+r.width/2,
				emptyMatches:body.matches(selector), dataMatches:full.matches(selector),
				dataDisplay:getComputedStyle(full).display, dataRows:full.rows.length,
				dataWidths:[...full.rows[0].cells].map(c=>c.getBoundingClientRect().width) };
		});
		const before = await read();
		if (!before.emptyMatches || before.dataMatches || before.dataRows !== 2 || before.dataWidths.some(w=>w<=0))
			bad(width + ': native tbody fixture or selector isolation failed: ' + JSON.stringify(before));
		if (mobile && ([before.body,before.row,before.cell].some(r=>r.w < before.table.w-4 || Math.abs(r.cx-before.table.cx)>4) || Math.abs(before.textCx-before.table.cx)>4))
			bad(width + ': native empty tbody not centered: ' + JSON.stringify(before));
		// Once real data is inserted, the targeted rule must no longer match.
		const changed = await page.evaluate(rowHtml => {
			const body = document.querySelector('#empty-native tbody');
			body.innerHTML = rowHtml;
			return { match:body.matches('html body #view .table > tbody:has(> .tr.placeholder:only-child)'), cells:body.rows[0].cells.length, display:getComputedStyle(body).display };
		}, dataRow);
		if (changed.match || changed.cells !== 3 || changed.display !== before.dataDisplay)
			bad(width + ': native tbody retained empty-only layout after inserting data: ' + JSON.stringify(changed));
		await ctx.close();
	}
	// запасной JS: даже если стили сжимают ячейку с !important на самом элементе-строке (специфичнее наших), nightfall.js растягивает её
	const NJS = fs.readFileSync(path.join(__dirname, '..', 'luci-theme-nightfall', 'htdocs', 'luci-static', 'nightfall', 'nightfall-empty.js'), 'utf8');
	await mp.addStyleTag({ content: 'html body .table .tr.placeholder > .td { width: 40% !important; flex: 0 0 40% !important; display: inline-block !important; position: absolute !important; left: 0 !important; }' });
	await mp.evaluate(() => { const t = document.createElement('div'); t.className = 'table'; t.id = 't3'; t.innerHTML = '<div class="tr"><div class="td" style="width:44%;display:inline-block"><em>Нет данных</em></div></div>'; document.body.appendChild(t); });
	await mp.evaluate(src => { window.eval(src); }, NJS); await mp.waitForTimeout(300);
	const fb = await mp.evaluate(() => [ '#t2', '#scan .table', '#t3' ].map(q => { const t = document.querySelector(q), td = t.querySelector('.td'), a = t.getBoundingClientRect(), c = td.getBoundingClientRect(); return { dx: Math.abs((c.left + c.width / 2) - (a.left + a.width / 2)), w: c.width, tw: a.width }; }));
	fb.forEach((r, i) => { if (r.dx > 4 || r.w < r.tw - 30) bad('телефон, запасной JS не выправил пустую строку #' + (i + 1) + ' (сдвиг ' + Math.round(r.dx) + ', ширина ' + Math.round(r.w) + ' из ' + Math.round(r.tw) + ')'); });
	// #98: слова в кнопках не рвутся по буквам (word-break: break-all у button в исходной теме LuCI)
	const wb = await mp.evaluate(() => { const b = document.createElement('button'); b.className = 'nf-linkbtn'; document.body.appendChild(b); const c = getComputedStyle(b); return c.wordBreak + '/' + c.whiteSpace; });
	if (wb.indexOf('break-all') >= 0) bad('кнопки рвут слова по буквам (word-break: ' + wb + ')');
	// свёрнутое меню: после клика по значку раздела его всплывающее окно не должно оставаться при наведении на другой раздел
	const np = await b.newPage({ viewport: { width: 1400, height: 900 } });
	await np.setContent('<!doctype html><html data-nf-nav="mini"><head><meta charset=utf-8><style>' + CSS + '</style></head><body><header><ul id="topmenu" class="nav">' +
		'<li class="dropdown" id="m1"><a class="menu" href="#">Статус</a><ul class="dropdown-menu"><li><a href="#x">Обзор</a></li></ul></li>' +
		'<li class="dropdown" id="m2"><a class="menu" href="#">Система</a><ul class="dropdown-menu"><li><a href="#y">Система</a></li></ul></li></ul></header>' +
		'<div class="nf-blk-sched nf-blk-days"><label><input type="checkbox" checked>Пн</label></div></body></html>');
	await np.waitForTimeout(200);
	const vis = id => np.evaluate(i => getComputedStyle(document.querySelector('#' + i + ' > ul')).display, id);
	await np.hover('#m1 > a'); await np.mouse.down(); await np.mouse.up();
	await np.hover('#m2 > a'); await np.waitForTimeout(150);
	if (await vis('m1') !== 'none') bad('свёрнутое меню: окно первого раздела залипло после клика');
	if (await vis('m2') === 'none') bad('свёрнутое меню: окно второго раздела не открылось при наведении');
	// всплывающие подсказки в плитках портов не должны обрезаться плиткой
	const ov = await np.evaluate(() => { const d = document.createElement('div'); d.className = 'ifacebox'; d.innerHTML = '<div class="ifacebox-head">lan4</div><div class="ifacebox-body">x</div>'; document.body.appendChild(d); return getComputedStyle(d.querySelector('.ifacebox-body')).overflow; });
	if (ov !== 'visible') bad('плитка порта обрезает подсказки (overflow: ' + ov + ')');
	// подсказки у плиток портов скрыты
	const tp = await np.evaluate(() => { const d = document.createElement('div'); d.className = 'ifacebox'; d.setAttribute('data-nf-port', 'up'); d.innerHTML = '<div class="ifacebox-body"><span class="cbi-tooltip-container">1 GbE<span class="cbi-tooltip">Принято</span></span></div>'; document.body.appendChild(d); return getComputedStyle(d.querySelector('.cbi-tooltip')).display; });
	if (tp !== 'none') bad('подсказка у плитки порта не скрыта (display: ' + tp + ')');
	const cb = await np.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.nf-blk-days input')).width));
	if (cb < 12) bad('флажок дня недели схлопнулся (' + cb + ' px) и перекрывает подпись');
	await np.close();
	await mctx.close();
	fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true });
	await p.screenshot({ path: path.join(__dirname, 'out', 'layout.png') }).catch(() => {});
	await b.close();
	console.log(fail ? 'ТЕСТ ВЁРСТКИ НЕ ПРОЙДЕН' : 'ТЕСТ ВЁРСТКИ ПРОЙДЕН'); process.exit(fail);
})();
