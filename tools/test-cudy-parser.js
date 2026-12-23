'use strict';
// Synthetic addresses only; no physical device, real router or account.
// Tests use an intercepted local browser origin; no request reaches a network.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources/nightfall-cudy.js'), 'utf8');
const fields = (i, name, ip, mac, band, signal, duration) => [
	String(i), String(i), name+'Wi-Fi '+band, name+'Wi-Fi '+band,
	name+'\n'+ip, name+'\n'+ip, ip+'\n'+mac, ip+'\n'+mac,
	'0,00 Кбит/с','0,00 Кбит/с','0,00 Кбит/с','0,00 Кбит/с',
	signal,signal,duration,duration
];
const a = fields(1,'Phone','192.0.2.10','02:00:00:00:00:10','5 ГГц','-60 дБм','2 День 03:04:05');
const b = fields(2,'Tablet','192.0.2.11','06:00:00:00:00:11','2,4 ГГц','−72 дБм','03:04:05');
const expected = [
	{mac:'02:00:00:00:00:10',ip:'192.0.2.10',name:'Phone',band:'5g',rssi:-60,seconds:183845},
	{mac:'06:00:00:00:00:11',ip:'192.0.2.11',name:'Tablet',band:'2g',rssi:-72,seconds:11045}
];

const c = fields(3,'Планшет','192.0.2.12','02:00:00:00:00:12','5 GHz','-61 dBm','2 days 03:04:05');
const d = fields(4,'测试设备','192.0.2.13','02:00:00:00:00:13','2.4 GHz','-62 dBm','2天03:04:05')
	.map(v=>v.replace('0,00 Кбит/с','0.00 千比特/秒'));
d[d.length-1]='2天 03:04:05';
const e = fields(5,'台式机','192.0.2.14','02:00:00:00:00:14','5 GHz','-63 dBm','03:04:05');
e[2]='台式机有线'; e[3]='以太网'; e[12]='-'; e[13]='-';
const multilingual = [
	{mac:'02:00:00:00:00:12',ip:'192.0.2.12',name:'Планшет',band:'5g',rssi:-61,seconds:183845},
	{mac:'02:00:00:00:00:13',ip:'192.0.2.13',name:'测试设备',band:'2g',rssi:-62,seconds:183845},
	{mac:'02:00:00:00:00:14',ip:'192.0.2.14',name:'台式机',band:'',rssi:null,seconds:11045}
];
const html = rows => '<table><tbody>'+rows.map(r=>'<tr>'+r.map(s=>'<td>'+s.replaceAll('\n','<br>')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
const tsv = rows=>rows.map(r=>r.map(s=>s.includes('\n')?'"'+s+'"':s).join('\t')).join('\n');
const plain = rows=>rows.flat().join('\n\n');
function testNode() {
	const store = new Map(), storage = {
		getItem: key => store.has(key) ? store.get(key) : null,
		setItem: (key, value) => store.set(key, value),
		removeItem: key => store.delete(key)
	};
	const api = new Function('baseclass','sessionStorage',source)({extend:x=>x}, storage);
	assert.deepEqual(api.parseClipboard('',plain([a,b])),expected);
	assert.deepEqual(api.parseClipboard('',tsv([a,b])),expected);
	assert.deepEqual(api.parseClipboard('',plain([['MAC/IP','Имя'],c,d,e])),multilingual);
	assert.deepEqual(api.parseClipboard('',tsv([c,d,e])),multilingual);
	assert.deepEqual(api.parseClipboard('',tsv([a,a])),[expected[0]]);
	assert.throws(()=>api.parseClipboard('',plain([a,b.map(s=>s.replaceAll('06:00:00:00:00:11','03:00:00:00:00:11'))])));
	assert.throws(()=>api.parseClipboard('',tsv([a,b.map(s=>s.replaceAll('192.0.2.11','192.0.2.10'))])));
	assert.throws(()=>api.parseClipboard('',tsv([a,a.map(s=>s.replace('-60','-50'))])));
	assert.throws(()=>api.parseClipboard('', 'x'.repeat(131073)));
	assert.throws(()=>api.save([{...expected[0],mac:''}]));
	api.save(expected);
	assert.deepEqual(api.load().rows,expected);
	const key='nightfall.cudy.clients.v1';
	let snap=JSON.parse(store.get(key)); snap.at-=300001; store.set(key,JSON.stringify(snap));
	assert.equal(api.load().stale,true);
	snap.at-=3600001; store.set(key,JSON.stringify(snap)); assert.equal(api.load(),null);
	store.set(key,JSON.stringify({rows:expected,at:Date.now()+1000})); assert.equal(api.load(),null);
	api.save(expected); api.clear(); assert.equal(api.load(),null);
	console.log('Cudy plain-text and storage fixture passed');
}
async function main() {
	testNode();
	if(process.env.NF_CUDY_HTML_TEST !== '1') return;
	const { chromium } = require('playwright');
	const browser = await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.CHROMIUM || undefined});
	try {
		const p = await browser.newPage();
		let requests = [];
		await p.route('**/*',async r => {
			requests.push(r.request().url());
			if (r.request().url()==='https://snapshot.example.test/') await r.fulfill({body:'<!doctype html><title>Fixture</title>',contentType:'text/html'});
			else await r.abort();
		});
		await p.goto('https://snapshot.example.test/');
		await p.evaluate(s=>window.api=new Function('baseclass',s)({extend:x=>x}),source);
		const parse = (h,t)=>p.evaluate(([h,t])=>api.parseClipboard(h,t),[h,t]);
		assert.deepEqual(await parse(html([a,b]),''),expected);
		assert.deepEqual(await parse(html([c,d,e]),''),multilingual);
		assert.deepEqual(await parse('',plain([a,b])),expected);
		assert.deepEqual(await parse('',tsv([a,b])),expected);
		assert.deepEqual(await parse(html([a,a]),''),[expected[0]]);
		await assert.rejects(parse(html([a,a.map(s=>s.replace('-60','-50'))]),''));
		await assert.rejects(parse('',plain([a,b.map(s=>s.replaceAll('06:00:00:00:00:11','03:00:00:00:00:11'))])));
		await assert.rejects(parse('',tsv([a,b.map(s=>s.replaceAll('192.0.2.11','192.0.2.10'))])));
		await assert.rejects(parse('<p>full page</p>'+html([a]),''));
		await assert.rejects(parse(html([a])+html([b]),''));
		await assert.rejects(parse('<form></form>'+html([a]),''));
		const inert = html([a]).replace('<td>1</td>','<td><img src="https://snapshot.example.test/image.png">1</td>');
		assert.deepEqual(await parse(inert,''),[expected[0]]);
		assert.deepEqual(requests,['https://snapshot.example.test/']);
		await assert.rejects(parse('x'.repeat(131073),''));
		await p.evaluate(rows=>api.save(rows),expected);
		const stored = await p.evaluate(()=>api.load());
		assert.deepEqual(stored.rows,expected); assert.equal(stored.stale,false);
		await p.evaluate(()=>{const key='nightfall.cudy.clients.v1',s=JSON.parse(sessionStorage.getItem(key));s.at=Date.now()-300001;sessionStorage.setItem(key,JSON.stringify(s));});
		assert.equal(await p.evaluate(()=>api.load().stale),true);
		await p.evaluate(()=>{const key='nightfall.cudy.clients.v1',s=JSON.parse(sessionStorage.getItem(key));s.at=Date.now()-3600001;sessionStorage.setItem(key,JSON.stringify(s));});
		assert.equal(await p.evaluate(()=>api.load()),null);
		await p.evaluate(()=>sessionStorage.setItem('nightfall.cudy.clients.v1','{"at":4,"rows":[]}'));
		assert.equal(await p.evaluate(()=>api.load()),null);
		await p.evaluate(rows=>api.save(rows),expected);
		await p.evaluate(()=>api.clear());
		assert.equal(await p.evaluate(()=>api.load()),null);
		console.log('Cudy snapshot fixture passed');
	} finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
