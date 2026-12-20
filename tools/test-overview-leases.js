'use strict';
// Exercise the Overview entry point, LuCI 25.12 lease markup, and like-for-like
// network/desktop controls. No router operations. The action is a local stub.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const dir = path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static');
const src = fs.readFileSync(path.join(dir, 'resources/nightfall-overview.js'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'nightfall/cascade.css'), 'utf8');
const mobileCss = fs.readFileSync(path.join(dir, 'nightfall/mobile.css'), 'utf8');
const leaseCss = fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/modules/cascade/overview-leases.css.part'), 'utf8').trim();
assert(css.includes(leaseCss), 'The lease CSS is included in the production bundle');
const beforeCss = css.replace(leaseCss, '');

function fixture({src,route}) {
	const dict = { Interface:'Интерфейс', Hostname:'Имя хоста', 'IPv4 address':'IPv4-адрес', 'MAC address':'MAC-адрес',
		'IPv6 addresses':'IPv6-адрес', DUID:'<abbr title="Код DHCP &amp; IPv6">DUID</abbr>',
		IAID:'<abbr title="Код интерфейса">IAID</abbr>', 'Remaining time':'Остаток времени', 'Static Lease':'Бессрочная аренда' };
	window._ = k => dict[k] || k;
	window.L = {env:{ dispatchpath:route.split('/') }};
	window.reserveEvents = 0;
	function node(tag, cls, txt) { const el=document.createElement(tag); el.className=cls; if (txt!=null) el.append(txt); return el; }
	window.draw = (version, {ro=false, withIface=false, empty=false, body=false, numeric=false, noAction=false, generic=false}={}) => {
		const v6=version===6, overview=route==='admin/status/overview';
		const name=overview?'status_leases'+(v6?'6':''):'lease'+(v6?'6':'')+'_status_table';
		const table=node('table','table'+(!overview||generic?'':v6?' leases6':' leases')); table.id=name;
		const parent=body ? table.appendChild(node('tbody','')) : table;
		const names=['Hostname',v6?'IPv6 addresses':'IPv4 address',...v6?[]:['MAC address'],'DUID','IAID','Remaining time'];
		if (withIface) names.unshift('Interface'); if (!ro) names.push('Static Lease');
		const titles=node('tr','tr table-titles'); parent.append(titles);
		for (const h of names) {
			const th=node('th','th'+(h==='Static Lease'?' cbi-section-actions':''));
			th.innerHTML=_(h); // LuCI E() parses the official Russian DUID/IAID abbreviations into elements.
			th.dataset.sortableRow='true'; titles.append(th);
		}
		window.lastAction=null;
		if (empty) {
			const row=node('tr','tr placeholder'); row.append(node('td','td',node('em','','Нет активных аренд'))); parent.append(row);
		} else {
			const addr=v6?document.createDocumentFragment():'192.0.2.21';
			if (v6) addr.append('2001:db8:0:1:1111:2222:3333:4444/128',document.createElement('br'),'2001:db8:0:2:1111:2222:3333:4444/128');
			const vals=[numeric?'-':'Телефон (phone.lan)',addr,...v6?[]:['02:00:00:00:22:01'],v6||withIface?'0002000000010203040506070809101112131415161718192021':'-',v6||withIface?'00000001':'-',v6?node('em','','без ограничения'):'8ч 21м 52с'];
			if(withIface) vals.unshift('br-lan'); if(!ro) {const button=node('button','cbi-button cbi-button-apply','Закрепить IP'); button.disabled=v6; button.onclick=()=>window.reserveEvents++; vals.push(noAction?'':button);window.lastAction=button;}
			const row=node('tr','tr cbi-rowstyle-1');parent.append(row);
			vals.forEach((v,i)=>{const td=node('td','td'+(names[i]==='Static Lease'?' cbi-section-actions':''),v); td.dataset.title=titles.children[i].textContent.trim(); row.append(td);});
		}
		document.getElementById('sample').replaceChildren(table);
	};
	const baseclass={extend:x=>x}, rpc={declare:()=>()=>Promise.resolve({})};
	window.start = () => new Function('baseclass','fs','rpc','NfQr',src)(baseclass,{},rpc,{}).__init__();
}

module.exports=async function checkLeases(browser) {
	const cases=[
		[390,390,'admin/status/overview','admin-status-overview'],[320,320,'admin/status/overview','admin-status'],[430,430,'admin/status/overview',''],
		[390,768,'admin/status/overview','admin-status'],[854,854,'admin/status/overview',''],
		[1280,1280,'admin/status/overview','admin-status-overview'],[390,1366,'admin/status/overview','admin-status'],
		[900,854,'admin/status/overview','admin-status-overview'],[390,390,'admin/network/dhcp','admin-network-dhcp']
	];
	for(const [width,screen,route,raw] of cases) {
		const ctx=await browser.newContext({viewport:{width,height:844},screen:{width:screen,height:844},isMobile:screen<=854,hasTouch:screen<=854});
		try {
			const page=await ctx.newPage(), errors=[];page.on('pageerror',e=>errors.push(e.message));
			await page.setContent('<!doctype html><html lang="ru"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style id="cascade">'+beforeCss+'</style><style media="only screen and (max-device-width:854px)">'+mobileCss+'</style></head><body data-page="'+raw+'"><div id="view"><div id="sample"></div></div></body></html>');
			await page.evaluate(fixture,{src,route});await page.evaluate(()=>draw(4));
			const table=page.locator('table'), row=table.locator('tr.cbi-rowstyle-1');
			const height=()=>row.evaluate(r=>r.getBoundingClientRect().height);
			const before=await height();
			await page.evaluate(fullCss=>{document.getElementById('cascade').textContent=fullCss;},css);
			const fallback=await height();
			if (width>899 || route!=='admin/status/overview') {
				assert(Math.abs(fallback-before)<2,'CSS alone leaves desktop/network table unchanged');
				await page.evaluate(()=>{start();draw(4);});
				await page.waitForTimeout(100);
				assert.equal(await page.locator('.nf-phone-leases,[data-nf-lease-field]').count(),0,'nothing marked outside the phone Overview');
				assert(Math.abs(await height()-before)<2,'unchanged desktop/network table');continue;
			}
			assert.equal(await row.evaluate(r=>getComputedStyle(r).display),'grid','responsive CSS must not wait for the Overview JS');
			assert(fallback<before*.8 && fallback<178, 'CSS-only lease '+width+'/'+screen+': '+before+' → '+fallback);
			assert(!await table.locator('.table-titles').isVisible(), 'CSS-only cards must not also show the table heading row');
			const fallbackAction=row.locator('.cbi-section-actions');
			assert.equal(await fallbackAction.evaluate(el=>getComputedStyle(el,'::before').content),'none');
			const fallbackButton=fallbackAction.getByRole('button');assert(await fallbackButton.evaluate(b=>b===window.lastAction));
			assert((await fallbackButton.boundingBox()).height>=44);
			await fallbackButton.click();assert.equal(await page.evaluate(()=>reserveEvents),1);
			assert(await row.getByText('192.0.2.21').isVisible());assert(await row.getByText('8ч 21м 52с').isVisible());
			assert.equal(await page.locator('.nf-phone-leases,[data-nf-lease-field]').count(),0);
			if(screen===1366) {
				await page.evaluate(()=>draw(6,{withIface:true,generic:true}));
				const cell=row.locator('.td[data-title="IPv6-адрес"]');
				assert.equal(await cell.locator('br').count(),1);
				const bounds=await cell.boundingBox(),rt=await row.boundingBox(); assert(bounds.width>=rt.width*.90);
				assert(await table.evaluate(t=>t.scrollWidth<=t.clientWidth+1));
			}
			await page.evaluate(()=>{window.reserveEvents=0;start();draw(4);});
			await row.locator('[data-nf-lease-field="address"]').waitFor();const first=await height();
			assert(first<before*.78 && first<=126, 'compact lease '+width+': '+before+' → '+first);
			assert(!await table.locator('.table-titles').isVisible(), 'mobile cards must not also show the table heading row');
			const field=role=>row.locator('[data-nf-lease-field="'+role+'"]');
			for(const name of ['duid','iaid']) assert.equal(await field(name).isVisible(),false,'absent '+name);
			for(const name of ['host','mac','address','expires','action']) assert(await field(name).isVisible());
			assert.equal(await field('action').evaluate(el=>getComputedStyle(el,'::before').display),'none');
			const button=field('action').getByRole('button');assert(await button.evaluate(b=>b===window.lastAction)); assert((await button.boundingBox()).height>=44);
			await button.click();assert.equal(await page.evaluate(()=>reserveEvents),1);
			for(const [variant,dark] of [['fluent',false],['fluent',true],['mac',false],['mac',true],['glass',false],['glass',true]]) {
				await page.evaluate(([s,d])=>{document.documentElement.dataset.nfStyle=s;document.documentElement.dataset.darkmode=String(d);document.documentElement.dataset.nfGlass=s==='glass'?'on':'off';},[variant,dark]);
				assert(await height()<=126);assert(await table.evaluate(t=>t.scrollWidth<=t.clientWidth+1));
			}
			await page.evaluate(()=>draw(4,{numeric:true,withIface:true,body:true,noAction:true}));await field('address').waitFor();
			assert(!await field('host').isVisible());assert(!await field('action').isVisible());assert(await field('iface').isVisible());assert(await field('duid').isVisible());
			assert(await field('address').evaluate(el=>Number(getComputedStyle(el).fontWeight)>=600));
			for(const numeric of [false,true]) {
				await page.evaluate(n=>draw(6,{numeric:n,withIface:true,generic:true}),numeric);await field('duid').waitFor();
				assert((await field('address').innerText()).includes('2001:db8:0:2'));assert.equal(await field('address').locator('br').count(),1);
				assert((await field('expires').innerText()).includes('без ограничения'));assert(await field('iaid').isVisible());
				assert(await field('action').getByRole('button').isDisabled());assert(await table.evaluate(t=>t.scrollWidth<=t.clientWidth+1));
				const ip=await field('address').boundingBox(),exp=await field('expires').boundingBox(),rt=await row.boundingBox();assert(ip.width>=rt.width*.90);
				assert(ip.y+ip.height<=exp.y+1 || exp.y+exp.height<=ip.y+1,'address and expiry must not overlap');
			}
			await page.evaluate(()=>{draw(4); document.querySelectorAll('.table-titles > th')[1].textContent='Unknown nonstandard field';});
			assert.equal(await table.locator('[data-nf-lease-field]').count(),0,'unknown custom fields retain the generic CSS layout');
			assert(await row.getByText('192.0.2.21').isVisible(), 'CSS never hides an unknown field');
			await page.evaluate(()=>{document.querySelectorAll('.table-titles > th')[1].textContent=_('IPv4 address');});
			await field('address').waitFor();
			await page.evaluate(()=>{document.querySelectorAll('.table-titles > th')[1].textContent=_('MAC address');});
			await field('address').waitFor({state:'detached'});
			assert.equal(await table.locator('[data-nf-lease-field]').count(),0,'a changed ambiguous layout clears stale phone markers');
			await page.evaluate(()=>draw(6,{ro:true}));await field('address').waitFor();assert.equal(await row.getByRole('button').count(),0,'readonly stays readonly');
			await page.evaluate(()=>draw(6,{empty:true}));assert(await table.getByText('Нет активных аренд').isVisible());assert.equal(await table.locator('[data-nf-lease-field]').count(),0);
			if(screen===1366) {
				await page.evaluate(()=>draw(4));await field('address').waitFor();
				await page.setViewportSize({width:900,height:844});await field('address').waitFor({state:'detached'});
				assert.notEqual(await row.evaluate(r=>getComputedStyle(r).display),'grid','desktop layout resumes at 900px');
				await page.setViewportSize({width,height:844});await field('address').waitFor();
			}
			await page.evaluate(()=>document.getElementById('sample').replaceChildren());assert.deepEqual(errors,[]);
			console.log('DHCP Overview phone '+width+'/'+screen+'px '+(raw||'homepage')+': '+Math.round(before)+' → '+Math.round(fallback)+' without JS → '+Math.round(first)+'px per normal IPv4 lease');
		}finally {await ctx.close();}
	}
};
if(require.main===module)(async()=>{const b=await require('playwright')[process.env.NF_ENGINE||'chromium'].launch();try{await module.exports(b);} finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
