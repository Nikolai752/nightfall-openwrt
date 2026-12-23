"use strict";
// OpenWrt 25.12 network/wireless.js renders the network badge with data-ifname,
// then the station MAC, host, signal, rate and its native Disconnect control.
const assert=require('node:assert/strict');
module.exports=async function checkWirelessWds(p,boot,mobile,compact=false) {
	await p.goto('http://t.local/page');
	await p.evaluate(compact => {
		const direct='02:00:00:00:00:10', peer='02:00:00:00:00:20', endpoint='02:00:00:00:00:30';
		window.__wdsNowOffset=0;
		const now=Date.now.bind(Date); Date.now=()=>now()+window.__wdsNowOffset;
		window.setInterval=(cb,ms)=>{if(ms===10000 && !window.__wdsWirelessTick)window.__wdsWirelessTick=cb;return 0;};
		window.__wdsWirelessResponse={ok:true,ports:[['phy1-ap0.sta7','phy1-ap0',peer,5220]],members:[['phy1-ap0.sta7',endpoint,'192.0.2.30','REACHABLE']]};
		window.__wdsWirelessReads=0; window.__wdsDisconnects=0;
		const originalExec=window.__exec;
		window.__exec=async(file,args)=>{
			if(!/nightfall-history$/.test(file)||args.join()!=='wifi-wds') {
				if(compact)return originalExec(file,args);
				throw Error('unexpected command');
			}
			window.__wdsWirelessReads++;
			return JSON.stringify(window.__wdsWirelessResponse);
		};
		document.body.dataset.page=compact?'admin-status':'admin-network-wireless';
		const table=document.createElement('div');table.id='wifi_assoclist_table';table.className='table assoclist';
		table.innerHTML='<div class="tr table-titles"><div class="th">Network</div><div class="th">MAC</div><div class="th">Host</div><div class="th">Signal</div><div class="th">Rate</div><div class="th">Action</div></div>';
		window.__wdsMakeRow=(key,mac,iface)=>{
			const row=document.createElement('div');row.className='tr';row.dataset.fixture=key;
			row.innerHTML='<div class="td"><span class="ifacebadge" data-ifname="'+iface+'" data-ssid="Lab"><img alt="" src="/icons/port_down.svg"><span>Lab <small>('+iface+')</small></span></span></div><div class="td">'+mac+'</div><div class="td">192.0.2.9</div><div class="td"><span data-signal="-57" title="-57/-90 дБм"><span>-57 дБм</span></span></div><div class="td"><span><span>240 Мбит/с</span><br><span>120 Мбит/с</span></span></div><div class="td"><button>Отключить</button></div>';
			row.querySelector('button').addEventListener('click',()=>window.__wdsDisconnects++);return row;
		};
		table.append(window.__wdsMakeRow('direct',direct,'phy1-ap0'),window.__wdsMakeRow('peer',peer.toUpperCase(),'phy1-ap0'),
			window.__wdsMakeRow('wrong-radio',peer,'phy0-ap0'),window.__wdsMakeRow('endpoint',endpoint,'phy1-ap0'));
		if(compact) {
			const section=document.createElement('div');section.className='cbi-section';
			section.innerHTML='<div class="cbi-title"><h3>Подключённые клиенты</h3></div>';section.append(table);
			document.getElementById('view').replaceChildren(section);
		} else document.getElementById('view').replaceChildren(table);
		window.__wdsOriginalAction=table.querySelector('[data-fixture=peer] button');
	},compact);
	await p.addScriptTag({content:compact?boot:boot.replace("[ 'admin', 'status', 'overview' ]","[ 'admin', 'network', 'wireless' ]")});
	const table=p.locator('#wifi_assoclist_table'), badges=table.locator('.nf-wds-badge');
	const peer=table.locator('[data-fixture=peer]');
	if(compact) {
		// The production compactor removes the MAC cell and data-ifname.
		// Wait for that real transformation (not a fabricated compact row).
		await table.locator('[data-fixture=peer].nf-ac-row').waitFor({state:'attached'});
		// The stock section may start folded depending on preferences.
		const card=table.locator('xpath=ancestor::div[contains(@class,"cbi-section")][1]');
		if(!await table.isVisible())await card.locator(':scope > .cbi-title').click();
		assert.equal(await peer.locator('.ifacebadge[data-ifname]').count(),0);
		assert.deepEqual(JSON.parse(await peer.getAttribute('data-nf-station')),['phy1-ap0','02:00:00:00:00:20']);
	}
	await peer.locator('.nf-wds-badge').waitFor();
	assert.equal(await badges.count(),1);
	assert.equal(await table.locator('.tr:not(.table-titles)').count(),4,'do not add WDS member rows');
	assert.equal(await table.locator('[data-fixture=wrong-radio] .nf-wds-badge').count(),0);
	assert.equal(await table.locator('[data-fixture=endpoint] .nf-wds-badge').count(),0);
	assert.match(await peer.locator('.td').nth(3).textContent(),/-57/);
	assert.match(await peer.locator('.td').nth(4).textContent(),/240 Мбит\/с/);
	assert.equal(await peer.locator('.nf-wds-badge').getAttribute('title'),'Подтверждённый WDS-мост');
	assert(await p.evaluate(()=>window.__wdsOriginalAction===document.querySelector('[data-fixture=peer] .td:last-child button')),'native action DOM node retained');
	if(compact) {
		await peer.locator('.nf-ac-toggle').click();
		assert(await peer.locator('.nf-ac-facts').isVisible());
		assert.match(await peer.locator('.nf-ac-facts').textContent(),/02:00:00:00:00:20/i);
	}
	await peer.getByRole('button',{name:'Отключить'}).click(); assert.equal(await p.evaluate(()=>window.__wdsDisconnects),1);
	for(const [skin,dark] of [['fluent',false],['fluent',true],['mac',false],['mac',true],['glass',false],['glass',true]]){
		await p.evaluate(([style,dark])=>{const h=document.documentElement;h.setAttribute('data-nf-style',style);h.setAttribute('data-darkmode',dark);h.setAttribute('data-nf-theme',dark?'dark':'light');h.setAttribute('data-nf-gtone',dark?'dark':'light');},[skin,dark]);
		assert(await badges.first().isVisible());
		assert(await badges.first().evaluate(b=>{const x=b.getBoundingClientRect(), y=b.closest('.ifacebadge,.td').getBoundingClientRect();return x.left>=y.left-1&&x.right<=y.right+1&&x.width>10;}),'WDS badge fits existing AP badge');
	}
	await p.evaluate(()=>{
		const r=document.querySelector('[data-fixture=peer]');r.replaceWith(window.__wdsMakeRow('peer','02:00:00:00:00:20','phy1-ap0.sta7'));
	});
	if(compact)await table.locator('[data-fixture=peer].nf-ac-row').waitFor({state:'attached'});
	await peer.locator('.nf-wds-badge').waitFor(); assert.equal(await badges.count(),1);
	assert.equal(await p.evaluate(()=>__wdsWirelessReads),1,'native row rebuild needs no new read');
	await p.evaluate(()=>{window.__wdsWirelessResponse={ok:false};window.__wdsNowOffset+=12000;window.__wdsWirelessTick();});
	await badges.first().waitFor({state:'detached'});
	assert.equal(await table.locator('.tr:not(.table-titles)').count(),4);
	assert.equal(await p.evaluate(()=>__wdsWirelessReads),2);
	console.log((compact?'Real compact Overview':'Stock Wireless')+' WDS badge '+(mobile?'mobile':'desktop')+': verified MAC+AP, six themes, native action, rerender and fail-closed OK');
};
