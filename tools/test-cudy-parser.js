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
// Firmware 2.5.33 responsive table shape: duplicated values within one <td>.
const doubled = rows => rows.map(row=>Array.from({length:row.length/2},(_,i)=>row[i*2]+' '+row[i*2+1]));
const responsiveRows = rows => '<table><thead><tr>'+['№','Имя хоста','Имя хоста','IP- или MAC-адрес','Скорость в реальном времени','Скорость','Сигнал','Продолжительность','Действие'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+
	rows.map(row=>'<tr>'+Array.from({length:row.length/2},(_,i)=>{
		const a = i===4 ? 'Up 0 kbps Down 0 kbps' : row[i*2], b = i===4 ? a : row[i*2+1];
		const tag = i%2 ? 'div' : 'p';
		return '<td><'+tag+' class="hidden-xs">'+a.replaceAll('\n','<br>')+'</'+tag+'><span class="visible-xs">'+b.replaceAll('\n','<br>')+'</span></td>';
	}).join('')+'<td><button type="button">Подробности</button></td></tr>').join('')+'</tbody></table>';
const stockTable = rows => '<table><tbody><tr></tr>'+rows.map(r=>{
	const pair=(x,y)=>
		'<td><div class="visible-xs">'+x.replaceAll('\n','<br>')+'</div><div class="hidden-xs">'+y.replaceAll('\n','<br>')+'</div></td>';
	return '<tr>'+pair(r[0],r[1])+pair(r[2],r[3])+pair(r[4],r[5])+
		'<td><span>Station</span></td>'+pair(r[6],r[7])+pair('Up 0 kbps Down 0 kbps','Up 0 kbps Down 0 kbps')+
		pair(r[12],r[13])+pair(r[14],r[15])+'<td><button type="button">Подробности</button></td></tr>';
}).join('')+'</tbody></table>';
const responsiveText = doubled([a,b]);
responsiveText[0][4] = 'Up 0 kbps Down 0 kbps';
responsiveText[1][4] = 'Up 0 kbps Down 0 kbps Up 0 kbps Down 0 kbps';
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
	assert.deepEqual(api.parseClipboard('',tsv(responsiveText)),expected);
	assert.deepEqual(api.parseClipboard('',plain(responsiveText)),expected);
	const header=['№','Имя хоста','Имя хоста','IP- или MAC-адрес','Скорость в реальном времени','Скорость','Сигнал','Продолжительность','Действие'];
	assert.deepEqual(api.parseClipboard('',tsv([header,...responsiveText.map(row=>[...row,'Подробности'])])),expected);
	assert.throws(()=>api.parseClipboard('',tsv([header,[...responsiveText[0],'192.0.2.250']])));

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
		assert.deepEqual(await parse(responsiveRows([a,b]),''),expected);
		assert.deepEqual(await parse(stockTable([a,b]),''),expected);
		await assert.rejects(parse(stockTable([a]).replace('<span>Station</span>','<span>192.0.2.240</span>'),''));
		await assert.rejects(parse(stockTable([a]).replace('class="hidden-xs">192.0.2.10<br>02:00:00:00:00:10','class="hidden-xs">192.0.2.10<br>02:00:00:00:00:09'),''));
		// Browser-style fragment of only the selected table, surrounded in the
		// original DOM by an unrelated password input. Never copy the whole page.
		const selection = await p.evaluate(tableHTML=>{
			document.body.innerHTML='<div><input type="password" value="synthetic-placeholder"></div>'+tableHTML;
			const range=document.createRange(), table=document.querySelector('table');
			range.selectNode(table);
			const container=document.createElement('div'); container.appendChild(range.cloneContents());
			const result={selected:container.innerHTML,whole:document.body.innerHTML};
			document.body.replaceChildren(); return result;
		},stockTable([a,b]));
		assert.deepEqual(await parse(selection.selected,''),expected);
		await assert.rejects(parse(selection.whole,''));
		await assert.rejects(parse('<input type="password" value="synthetic-placeholder">',''));
		// Shared synthetic full response reproduces the observed nested wrappers
		// and includes a sibling editor. The clipboard must contain only the table.
		const stockFixture = fs.readFileSync(path.join(__dirname,'fixtures/cudy-re3000-stock-2533.html'),'utf8');
		const selectedFixture=await p.evaluate(html=>{
			const holder=document.createElement('template'); holder.innerHTML=html;
			const table=holder.content.querySelector('table');
			const range=document.createRange(); range.selectNode(table);
			const container=document.createElement('div'); container.appendChild(range.cloneContents());
			return container.innerHTML;
		},stockFixture);
		const observedRows=await parse(selectedFixture,'');
		assert.equal(observedRows.length,5);
		assert.deepEqual(observedRows.map(r=>r.ip),['192.0.2.21','192.0.2.22','192.0.2.23','192.0.2.24','192.0.2.25']);
		assert.deepEqual(observedRows.map(r=>r.rssi),[-60,-61,-62,-63,-64]);
		assert.deepEqual(observedRows.map(r=>r.seconds),[61,62,63,64,65]);
		assert.doesNotMatch(JSON.stringify(observedRows),/SYNTHETIC_IGNORED_FIELD|unrelated icon label/);
		await assert.rejects(parse(stockFixture,''));
		const newFixture=fs.readFileSync(path.join(__dirname,'fixtures/cudy-re3000-stock-2533-mobile-pairs.html'),'utf8');
		const selected=await p.evaluate(html=>{const t=document.createElement('template');t.innerHTML=html;return t.content.querySelector('table').outerHTML;},newFixture);
		const observed=await parse(selected,'');
		assert.deepEqual(observed.map(r=>r.ip),['192.0.2.41','192.0.2.42','192.0.2.43','192.0.2.44','192.0.2.45','192.0.2.46','192.0.2.47']);
		assert.deepEqual(observed.map(r=>r.band),['5g','5g','5g','2g','2g','2g','5g']);
		assert.deepEqual(observed.map(r=>r.rssi),[-51,-55,-67,-69,-73,-55,-55]);
		assert.deepEqual(observed.map(r=>r.seconds),[121,86522,123,124,125,126,127]);
		assert.equal(observed.filter(r=>r.name==='Guest').length,4);
		await assert.rejects(parse(selected.replace('192.0.2.41</span><br><span>Планшет тест</span><br><span>192.0.2.41','192.0.2.41</span><br><span>Планшет тест</span><br><span>192.0.2.250'),''));
		await assert.rejects(parse(selected.replace('02:CA:00:00:00:01</span></p><p class="visible-xs">','02:CA:00:00:00:09</span></p><p class="visible-xs">'),''));
		assert.deepEqual(await parse(selected.replace(/<thead>[^]*?<\/thead>/,''),''),observed);
		// Browser TSV has line breaks between field parts, represented here as spaces.
		const stockHead=['№','Имя хоста','Имя хоста','','IP- или MAC-адрес','Скорость в реальном времени','Сигнал','Продолжительность','Действие'];
		const typedTsv=[stockHead,['1','LabelWi-Fi 5 GHz','Other 192.0.2.41 Other 192.0.2.41','','192.0.2.41 02:CA:00:00:00:01 192.0.2.41 02:CA:00:00:00:01','0 kbps 0 kbps','-51 dBm','00:02:01','Edit']];
		assert.deepEqual(await parse('',tsv(typedTsv)),[{...observed[0],name:''}]);
		const englishHead=['#','Host Name','Host Name','','IP or MAC Address','Rate','Signal','Time','Operation'];
		const en=typedTsv[1].slice(); en[1]='Unknown category label';en[2]='Known client 192.0.2.41 Known client 192.0.2.41';
		assert.deepEqual(await parse('',tsv([englishHead,en])),[{...observed[0],name:'Known client',band:'',rssi:null}]);
		await assert.rejects(parse('',tsv([englishHead,en.map((v,i)=>i===4?'malformed':v)])));
		const englishFixture=fs.readFileSync(path.join(__dirname,'fixtures/cudy-re3000-stock-2533-english-worker.html'),'utf8');
		const englishTable=await p.evaluate(html=>{const t=document.createElement('template');t.innerHTML=html;return t.content.querySelector('table').outerHTML;},englishFixture);
		const englishRows=await parse(englishTable,'');
		assert.deepEqual(englishRows.map(r=>r.ip),Array.from({length:7},(_,i)=>'192.0.2.'+(61+i)));
		assert.equal(englishRows.filter(r=>r.name==='Guest').length,4);
		assert.equal(englishRows[0].name,'Example A');
		assert(englishRows.every(r=>r.band===''&&r.rssi===null));
		assert.deepEqual(englishRows.map(r=>r.seconds),[181,182,183,184,185,186,187]);
		assert.deepEqual(await parse(englishTable.replace(/<thead>[^]*?<\/thead>/,''),''),englishRows);
		await assert.rejects(parse(englishFixture,''));


		const noIp=typedTsv[1].slice(); noIp[4]='02:CA:00:00:00:01 02:CA:00:00:00:01';
		noIp[6]='-51 dBm';
		assert.deepEqual(await parse('',tsv([stockHead,noIp])),[{...observed[0],ip:'',name:''}]);
		const noIpHtml=selected.replaceAll('192.0.2.41</span><br><span>02:CA:00:00:00:01','02:CA:00:00:00:01').replace('class="visible-xs">-51 дБм','class="visible-xs">-52 дБм');
		const noIpRows=await parse(noIpHtml,'');
		assert.equal(noIpRows[0].ip,'');assert.equal(noIpRows[0].rssi,null);

		await assert.rejects(parse('',tsv([stockHead,typedTsv[1].map((v,i)=>i===4?'malformed':i===2?'02:CA:00:00:00:01 192.0.2.41':v)])));




		assert.deepEqual(await parse(html(responsiveText),''),expected);
		await assert.rejects(parse(responsiveRows([a]).replace('class="visible-xs">192.0.2.10<br>02:00:00:00:00:10','class="visible-xs">192.0.2.10<br>02:00:00:00:00:20'),''));
		await assert.rejects(parse(responsiveRows([a]).replace('<td><button type="button">Подробности','<td><button type="button">192.0.2.250'),''));
		await assert.rejects(parse(html([a]).replace('<td>1</td>','<td><button>1</button></td>'),''));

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
