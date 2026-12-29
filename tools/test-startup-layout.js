'use strict';
// Stock LuCI 25.12 system/startup renders table.table (not cbi-section-table).
// Replicate its exact table/action markup, without any real init-script RPC.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const css = fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall/cascade.css'), 'utf8');
const names = ['Enabled', 'Start', 'Restart', 'Reload', 'Stop'];
const row = '<tr class="tr cbi-rowstyle-1"><td class="td" data-title="Start priority">19</td><td class="td" data-title="Initscript">dnsmasq</td><td class="td nowrap cbi-section-actions"><div>' + names.map((name,i) => `<button class="btn cbi-button-${i===0?'positive':'action'}">${name}</button>`).join('') + '</div></td></tr>';
const page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body class="nf-app" data-page="admin-system-startup"><header><a class="brand">Demo LuCI</a></header><main id="maincontent" class="container"><div id="view"><h2>Startup</h2><div class="cbi-section" data-tab="init"><table class="table"><tr class="tr table-titles"><th class="th">Start priority</th><th class="th">Initscript</th><th class="th nowrap cbi-section-actions"></th></tr>' + row + '</table></div></div></main></body></html>';
(async()=>{
	const b=await chromium.launch();let count=0;
	try {
		for(const width of [320,390,1280]) {
			const mobile=width<500;
			const p=await b.newPage({viewport:{width,height:800}, screen:{width,height:800},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
			await p.setContent(page); await p.addStyleTag({content:css+'\n* { animation:none !important; transition:none !important; }'});
			await p.evaluate(()=>{window.__actions=[];document.querySelectorAll('.cbi-section-actions button').forEach(e=>e.addEventListener('click',()=>window.__actions.push(e.textContent)));});
			const palettes=['','glass','mac'].flatMap(style=>['false','true'].map(dark=>[style,dark,dark==='true'?'dark':'light']));
			palettes.push(['glass','true','light'],['glass','false','dark']);
			for(const [style,dark,tone] of palettes){
				await p.evaluate(({style,dark,tone})=>Object.assign(document.documentElement.dataset,{nfStyle:style,darkmode:dark,nfGlass:'on',nfGtone:tone}),{style,dark,tone});
				const label=[width,style,dark,tone].join('/');
				const metrics=await p.evaluate(()=>{const v=document.querySelector('#view'),g=v.querySelector('.td.cbi-section-actions > div'),r=v.getBoundingClientRect();return {w:innerWidth,screen:document.documentElement.scrollWidth,grid:getComputedStyle(g).display,fit:[...g.querySelectorAll('button')].map(e=>{const b=e.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1&&b.right<=innerWidth+1;})};});
				assert.ok(metrics.w<=width+1&&metrics.screen<=width+1&&metrics.fit.every(Boolean),label+' '+JSON.stringify(metrics));
				assert.equal(metrics.grid==='grid',mobile,label+' startup-only grid');
				await p.evaluate(()=>window.__actions.length=0);
				for(const name of names){const btn=p.getByRole('button',{name,exact:true});await btn.scrollIntoViewIfNeeded();if(mobile)await btn.tap();else await btn.click();}
				const last=p.getByRole('button',{name:'Stop',exact:true});await last.focus();await last.press('Enter');
				assert.deepEqual(await p.evaluate(()=>window.__actions),[...names,'Stop'],label+' actions');count++;
			}
			if(mobile){await p.evaluate(()=>document.body.dataset.page='admin-system-other');assert.notEqual(await p.locator('.td.cbi-section-actions > div').evaluate(e=>getComputedStyle(e).display),'grid');}
			await p.close();
		}
		console.log('Native Startup layout/actions passed: '+count+' combinations, 320/390/1280');
		// Long localized labels above the phone breakpoint, including the desktop sidebar.
		const ru = page.replace('lang="en"', 'lang="ru"').replace('dnsmasq', 'nightfall-collector')
			.replaceAll('Start priority', 'Приоритет').replaceAll('Initscript', 'Скрипт инициализации')
			.replace('>Enabled<', '>Включено<').replace('>Start<', '>Старт<')
			.replace('>Restart<', '>Перезапустить<').replace('>Reload<', '>Перезагрузить<').replace('>Stop<', '>Остановить<');
		const mobileCss = fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/htdocs/luci-static/nightfall/mobile.css'), 'utf8');
		for (const width of [320, 390, 600, 601, 640, 768, 899, 900, 1024, 1280]) {
			const size = { width, height: 820 };
			const p = await b.newPage({ viewport: size, screen: size, isMobile: width <= 854, hasTouch: width <= 854 });
			await p.setContent(ru);
			await p.addStyleTag({ content: css + (width <= 854 ? mobileCss : '') + '\n* { animation:none !important; transition:none !important; }' });
			const fits = await p.evaluate(() => {
				const card = document.querySelector('.cbi-section').getBoundingClientRect();
				const buttons = [...document.querySelectorAll('.cbi-section-actions button')];
				return document.documentElement.scrollWidth <= innerWidth + 1 && buttons.length === 5 && buttons.every(btn => {
					const r = btn.getBoundingClientRect();
					return r.width > 0 && r.height > 0 && r.left >= card.left - 1 && r.right <= card.right + 1 &&
						btn.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
				});
			});
			assert.ok(fits, 'Russian Startup actions clipped or covered at ' + width);
			await p.close();
		}
		console.log('Russian Startup actions fit at 10 viewport widths');
	}finally{await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
