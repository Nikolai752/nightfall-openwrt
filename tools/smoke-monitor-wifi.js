// Feed a deterministic association/neighbour snapshot to the real monitor view.
// No router is contacted; the restart confirmation is deliberately cancelled.
const assert = require('assert');
const path = require('path');
const mac = n => '02:00:00:00:00:' + n;
function wifiHistoryFixture(args, now) {
	if (args[0] !== 'wifi' || !args[1] || !args[1].startsWith('02:00:00:00:00:')) return null;
	return { now, events: [], rows: args[1] === mac('30') ?
		[ [ now - 60, args[1], -67 ], [ now, args[1], -64 ] ] : [] };
}
async function checkWifiClients(p, vn, vp, out) {
	const list = p.locator('.nfm-wifi-list'), table = p.locator('.nfm-clients-table');
	const button = n => list.locator('button[data-mac="' + mac(n) + '"]');
	const direct = button('10'), bridge = button('30'), viaIp = button('41'), stale = button('42');
	const short = text => text.replace(/\s+/gu, ' ').trim();
	const fixture = {
		wifi: [ { mac: mac('10'), ssid: '5 GHz', band: '5g', signal: -56, tx: { rate: 390000 }, rx: { rate: 6000 }, connected_time: 125 },
			{ mac: mac('30'), ssid: 'Home Lab', band: '5g', signal: -74, rx: { rate: 1201000 }, tx: null, connected_time: 42 },
			{ mac: mac('50'), ssid: '2.4 GHz', band: '2g', signal: null } ],
		leases: [ [ '192.0.2.10', mac('10'), 'Телефон' ], [ '192.0.2.30', mac('31'), 'RE3000' ],
			[ '192.0.2.41', mac('41'), '*' ], [ '192.0.2.42', mac('42'), 'Планшет' ], [ '192.0.2.50', mac('50'), 'Датчик' ] ],
		neigh: [ [ '192.0.2.30', mac('30'), 'REACHABLE' ], [ '192.0.2.41', mac('30'), 'REACHABLE' ], [ '192.0.2.42', mac('30'), 'STALE' ] ]
	};
	await p.evaluate(f => {
		const s = window.__mod._state;
		window.__beforeWifiFixture = { wifi: s.wifi, devs: s.devs };
		s.wifi = f.wifi; s.devs = Object.assign({}, s.devs, { leases: f.leases, neigh: f.neigh });
		document.querySelector('.nfm-ti[data-ic="wifi"]').click();
	}, fixture);
	const compact = async () => {
		assert(await list.isVisible() && !await table.isVisible(), 'mobile list must replace the table');
		assert.strictEqual(await list.getByRole('button').count(), 5);
		assert.strictEqual(await p.locator('[data-nfm-wifi] .nfm-shortcuts:visible').count(), 0);
		const text = short(await direct.innerText());
		assert(text.includes('Телефон') && text.includes('-56 дБм') && text.includes('5 ГГц') && text.includes('Линк ↓390 / ↑6 Мбит/с'), text);
		assert(!text.includes('5 GHz') && !text.includes('MAC') && !text.includes('2 мин'), text);
		assert((await bridge.innerText()).includes('Home Lab') && (await bridge.innerText()).includes('↑1'), 'named SSID and one available rate must survive');
		assert(!(await bridge.innerText()).includes('↓'), 'missing TX rate must not get a placeholder');
		assert.strictEqual(short(await viaIp.innerText()), '192.0.2.41 Доступен Через RE3000');
		assert.strictEqual(short(await stale.innerText()), 'Планшет Не подтверждён Через RE3000');
		assert.strictEqual(short(await button('50').innerText()), 'Датчик 2,4 ГГц');
		assert.strictEqual(await viaIp.locator('.nfm-sig').count(), 0);
		const geometry = await list.evaluate(el => {
			const rows = Array.from(el.querySelectorAll('button')), signals = rows.map(r => r.querySelector('.nfm-wifi-level')).filter(Boolean);
			return { heights: rows.map(r => r.getBoundingClientRect().height), overflow: rows.some(r => r.scrollWidth > r.clientWidth + 1),
				right: signals.map(el => el.getBoundingClientRect().right), secondLine: rows.every(r => r.querySelector('.nfm-wifi-meta').getBoundingClientRect().top >= r.querySelector('.nfm-wifi-name').getBoundingClientRect().bottom - 1) };
		});
		assert(geometry.heights.every(h => h >= 44 && h < 76) && !geometry.overflow && geometry.secondLine &&
			Math.max(...geometry.right) - Math.min(...geometry.right) <= 1, JSON.stringify(geometry));
	};
	try {
		if (vn === 'desktop') {
			assert(await table.isVisible() && !await list.isVisible());
			assert.strictEqual(await table.locator('thead th:visible').count(), 6);
			const row = table.getByRole('button', { name: /Телефон/ });
			assert((await row.innerText()).includes('2 мин'));
			assert.strictEqual(await p.locator('[data-nfm-wifi] .nfm-shortcuts button:visible').count(), 1);
			await row.focus(); await row.press('Enter');
			assert((await p.locator('#mock-modal .nfm-wifi-facts').innerText()).includes(mac('10')));
			await p.getByRole('button', { name: 'Закрыть', exact: true }).click();
			await p.setViewportSize({ width: 768, height: 1024 });
			await compact(); // Resizing must not require another polling tick.
			await p.setViewportSize(vp);
		} else {
			await compact();
			const attrs = await p.evaluate(() => [ 'data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode' ].map(k => [k,document.documentElement.getAttribute(k)]));
			try {
				for (const tone of [ 'light', 'dark' ]) {
					await p.evaluate(t => {
						const root = document.documentElement;
						root.setAttribute('data-nf-style', 'glass'); root.setAttribute('data-nf-glass', 'on'); root.setAttribute('data-nf-gtone', t);
						if (t === 'dark') root.setAttribute('data-darkmode', 'true'); else root.removeAttribute('data-darkmode');
					}, tone);
					await compact();
					if (vn === 'mobile') await p.locator('[data-nfm-wifi] .nfm-card').first().screenshot({ path: path.join(out, 'monitor-wifi-clients-' + tone + '.png') });
				}
			} finally {
				await p.evaluate(attrs => { for (const [k,v] of attrs) { if (v == null) document.documentElement.removeAttribute(k); else document.documentElement.setAttribute(k, v); } }, attrs);
			}
			await direct.focus();
			await p.evaluate(() => document.querySelector('.nfm-ti[data-ic="wifi"]').click());
			assert(await direct.evaluate(el => el === document.activeElement), 'refresh moved keyboard focus');
			await direct.press('Enter');
			const modal = p.locator('#mock-modal');
			await modal.getByText('История сигнала копится', { exact: false }).waitFor();
			const facts = await modal.locator('.nfm-wifi-facts').innerText();
			assert(facts.includes(mac('10')) && facts.includes('В сети: 2 мин') && facts.includes('↓390 / ↑6'), facts);
			await modal.getByRole('button', { name: 'Закрыть' }).click();
			await viaIp.click();
			await modal.locator('svg path').waitFor();
			assert((await modal.innerText()).includes('Сигнал ретранслятора: ' + mac('30')), 'proxy graph must identify the upstream station');
			await modal.getByRole('button', { name: 'Закрыть' }).click();
			await p.locator('.nfm-quick-trigger').click();
			assert.strictEqual(await p.getByRole('button', { name: 'Перезапустить Wi-Fi', exact: true }).count(), 1);
			await p.getByRole('button', { name: 'Перезапустить Wi-Fi', exact: true }).click();
			await modal.getByText('Беспроводные клиенты ненадолго отключатся.').waitFor();
			await modal.getByRole('button', { name: 'Отмена' }).click();

			await p.evaluate(() => {
				const s = window.__mod._state; s.devs.leases = s.devs.leases.filter(l => l[0] !== '192.0.2.30');
				document.querySelector('.nfm-ti[data-ic="wifi"]').click();
			});
			assert.strictEqual(short(await viaIp.innerText()), '192.0.2.41 Доступен За ретранслятором', 'no guessed bridge name');
			for (const empty of [ [], null ]) {
				await p.evaluate(value => { window.__mod._state.wifi = value; document.querySelector('.nfm-ti[data-ic="wifi"]').click(); }, empty);
				assert.strictEqual(await list.getByRole('button').count(), 0);
				assert((await list.innerText()).includes(empty ? 'клиентов нет' : 'недоступны'));
			}
		}
	} finally {
		await p.evaluate(() => { Object.assign(window.__mod._state, window.__beforeWifiFixture); delete window.__beforeWifiFixture; document.querySelector('.nfm-ti[data-ic="wifi"]').click(); });
	}
}
module.exports = { checkWifiClients, wifiHistoryFixture };
