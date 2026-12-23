"use strict";
// OpenWrt 25.12 network/wireless.js renders the network badge with data-ifname,
// then the station MAC, host, signal, rate and its native Disconnect control.
const assert=require('node:assert/strict');
module.exports=async function checkWirelessWds(p,boot,mobile) {
	await p.goto('http://t.local/page');
	await p.evaluate(() => {
		const direct='02:00:00:00:00:10', peer='02:00:00:00:00:20', endpoint='02:00:00:00:00:30';
		window.__wdsNowOffset=0;
		const now=Date.now.bind(Date); Date.now=()=>now()+window.__wdsNowOffset;
		const interval=window.setInterval.bind(window);
		window.setInterval=(cb,ms,...a)=>{if(ms===10000){window.__wdsWirelessTick=cb;return 0;} return interval(cb,ms,...a);};
		window.__wdsWirelessResponse={ok:true,ports:[['phy1-ap0.sta7','phy1-ap0',peer,5220]],members:[['phy1-ap0.sta7',endpoint,'192.0.2.30','REACHABLE']]};
		window.__wdsWirelessReads=0; window.__wdsDisconnects=0;
		window.__exec=async(file,args)=>{
			assertRead(file,args); window.__wdsWirelessReads++;
			return JSON.stringify(window.__wdsWirelessResponse);
		};
		function assertRead(file,args) { if(!/nightfall-history$/.test(file)||args.join()!=='wifi-wds')throw Error('unexpected command'); }
		document.body.dataset.page='admin-network-wireless';
		const table=document.createElement('div');table.id='wifi_assoclist_table';table.className='table assoclist';
		table.innerHTML='<div class="tr table-titles"><div class="th">Network</div><div class="th">MAC</div><div class="th">Host</div><div class="th">Signal</div><div class="th">Rate</div><div class="th">Action</div></div>';
		window.__wdsMakeRow=(key,mac,iface)=>{
			const row=document.createElement('div');row.className='tr';row.dataset.fixture=key;
			row.innerHTML='<div class="td"><span class="ifacebadge" data-ifname="'+iface+'" data-ssid="Lab"><img alt="" src="/icons/port_down.svg"><span>Lab <small>('+iface+')</small></span></span></div><div class="td">'+mac+'</div><div class="td">192.0.2.9</div><div class="td">-57 дБм</div><div class="td">240 Мбит/с</div><div class="td"><button>Отключить</button></div>';
			row.querySelector('button').addEventListener('click',()=>window.__wdsDisconnects++);return row;
		};
		table.append(window.__wdsMakeRow('direct',direct,'phy1-ap0'),window.__wdsMakeRow('peer',peer.toUpperCase(),'phy1-ap0'),
			window.__wdsMakeRow('wrong-radio',peer,'phy0-ap0'),window.__wdsMakeRow('endpoint',endpoint,'phy1-ap0'));
		document.getElementById('view').replaceChildren(table);
		window.__wdsOriginalAction=table.querySelector('[data-fixture=peer] button');
	});
	await p.addScriptTag({content:boot.replace("[ 'admin', 'status', 'overview' ]","[ 'admin', 'network', 'wireless' ]")});
	const table=p.locator('#wifi_assoclist_table'), badges=table.locator('.nf-wds-badge');
	const peer=table.locator('[data-fixture=peer]');
	await peer.locator('.nf-wds-badge').waitFor();
	assert.equal(await badges.count(),1);
	assert.equal(await table.locator('.tr:not(.table-titles)').count(),4,'do not add WDS member rows');
	assert.equal(await table.locator('[data-fixture=wrong-radio] .nf-wds-badge').count(),0);
	assert.equal(await table.locator('[data-fixture=endpoint] .nf-wds-badge').count(),0);
	assert.equal(await peer.locator('.td').nth(3).textContent(),'-57 дБм');
	assert.equal(await peer.locator('.td').nth(4).textContent(),'240 Мбит/с');
	assert.equal(await peer.locator('.nf-wds-badge').getAttribute('title'),'Подтверждённый WDS-мост');
	assert(await p.evaluate(()=>window.__wdsOriginalAction===document.querySelector('[data-fixture=peer] button')),'native action DOM node retained');
	await peer.getByRole('button',{name:'Отключить'}).click(); assert.equal(await p.evaluate(()=>window.__wdsDisconnects),1);
	for(const [skin,dark] of [['fluent',false],['fluent',true],['mac',false],['mac',true],['glass',false],['glass',true]]){
		await p.evaluate(([style,dark])=>{const h=document.documentElement;h.setAttribute('data-nf-style',style);h.setAttribute('data-darkmode',dark);h.setAttribute('data-nf-theme',dark?'dark':'light');h.setAttribute('data-nf-gtone',dark?'dark':'light');},[skin,dark]);
		assert(await badges.first().isVisible());
		assert(await badges.first().evaluate(b=>{const x=b.getBoundingClientRect(), y=b.closest('.ifacebadge').getBoundingClientRect();return x.left>=y.left-1&&x.right<=y.right+1&&x.width>10;}),'WDS badge fits existing AP badge');
	}
	await p.evaluate(()=>{
		const r=document.querySelector('[data-fixture=peer]');r.replaceWith(window.__wdsMakeRow('peer','02:00:00:00:00:20','phy1-ap0.sta7'));
	});
	await peer.locator('.nf-wds-badge').waitFor(); assert.equal(await badges.count(),1);
	assert.equal(await p.evaluate(()=>__wdsWirelessReads),1,'native row rebuild needs no new read');
	await p.evaluate(()=>{window.__wdsWirelessResponse={ok:false};window.__wdsNowOffset+=12000;window.__wdsWirelessTick();});
	await badges.first().waitFor({state:'detached'});
	assert.equal(await table.locator('.tr:not(.table-titles)').count(),4);
	assert.equal(await p.evaluate(()=>__wdsWirelessReads),2);
	console.log('Stock Wireless WDS badge '+(mobile?'mobile':'desktop')+': verified MAC+AP, six themes, native action, rerender and fail-closed OK');
};
