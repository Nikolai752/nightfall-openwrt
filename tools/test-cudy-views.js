// Synthetic clipboard selection through the real Overview and Resource Monitor UIs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const modules = ['nightfall-cudy','nightfall-cudy-ipv6','nightfall-cudy-view'];
const src = Object.fromEntries(modules.map(n => [n, fs.readFileSync(path.join(__dirname, '../luci-app-nightfall-monitor/htdocs/luci-static/resources', n+'.js'), 'utf8')]));
// Keep the dynamic dependency boundary faithful to LuCI. Evaluate the actual
// module source, in dependency order, with only baseclass mocked.
const loader = `const CUDY_MODULES = (() => {
    const sources = ${JSON.stringify(src)}, loaded = {};
    for (const [name, source] of Object.entries(sources)) {
        const args = ['baseclass','rpc'], values = [{ extend: o => o }, { declare: spec => (...a) => {
            if (spec.object === 'nightfall.cudy' || spec.object === 'session') {
                if (window.__cudyRPC) return Promise.resolve(window.__cudyRPC(spec, a));
                return Promise.resolve(spec.method === 'status' ? {enabled:false,state:'disabled'} : false);
            }
            return Promise.reject(Error('Unexpected Cudy service call'));
        }}];
        for (const [, id, alias] of source.matchAll(/^'require (nightfall-cudy[\\w-]*) as (\\w+)';/gm)) {
            if (!loaded[id]) throw Error('Cudy fixture missing dependency ' + id);
            args.push(alias); values.push(loaded[id]);
        }
        loaded[name] = new Function(...args, source)(...values);
    }
    return loaded;
})();\n`;
const KEY = 'nightfall.cudy.clients.v1';
const mac = n => '02:00:00:00:00:' + n;
function cells(i, name, ip, address) {
    const band = i % 2 ? '5 ГГц' : '2,4 ГГц';
    const fields = [String(i), name + 'Wi-Fi ' + band, name + '\n' + ip, ip + '\n' + address,
        '0,00 Кбит/с', '0,00 Кбит/с', '-' + (50+i) + ' дБм', '03:04:05'];
    // Stock table repeats desktop/mobile values.
    return fields.flatMap(x => [x, x]);
}
function makeTable(direct, proxy) {
    const rows = [cells(1,'DuplicateDirect',direct[0],direct[1]), cells(2,'DuplicateProxy',proxy[0],proxy[1])];
    for (let i=3;i<=6;i++) rows.push(cells(i,'SnapshotClient'+i,'192.0.2.'+(80+i),mac('8'+i)));
    // English stock header as served by the authenticated endpoint.
    // Last client has an unrecognized type label, but valid identity and duration.
    rows[5][2]=rows[5][3]='Unknown device category';
    const heads=['#','Host Name','Host Name','','IP or MAC Address','Rate','Signal','Time','Operation'];
    const html = '<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody><tr></tr>'+rows.map(r=>{
        const pair=(a,b)=>'<td><div><p class="hidden-xs">'+a.replaceAll('\n','<br>')+
            '</p><p class="visible-xs">'+b.replaceAll('\n','<br>')+'</p></div><div></div></td>';
        return '<tr>'+pair(r[0],r[1])+pair(r[2],r[3])+'<td><div class="visible-xs">'+[r[4],r[5]].map(x=>x.replaceAll('\n','<br>')).join('<br>')+'</div><div></div></td><td><div><svg><title>unrelated icon</title></svg></div></td>'+
            pair(r[6],r[7])+pair('Up 0 kbps Down 0 kbps','Up 0 kbps Down 0 kbps')+
            pair(r[12],r[13])+pair(r[14],r[15])+'<td><button type="button">Подробности</button></td></tr>';
    }).join('')+'</tbody></table>';
    return html;
}
async function checkCudy(page, card, direct, proxy, redraw) {
    const panel = card.locator('details.nf-cudy-snapshot');
    const external = [];
    const request = r => { if (!r.url().startsWith('http://t.local/')) external.push(r.url()); };
    page.on('request', request);
    try {
        await panel.waitFor({state:'attached'});
        await page.evaluate(()=>{window.__cudyExec=window.__exec;window.__cudyExecCalls=[];window.__exec=(c,a)=>{window.__cudyExecCalls.push([c,a]);return window.__cudyExec(c,a);};});
        if (!await panel.evaluate(e=>e.open)) await panel.locator(':scope > summary').click();
        await panel.getByText('Автоматический сбор выключен',{exact:true}).waitFor();
        assert(await panel.getByText('Откройте Nightfall по HTTPS',{exact:false}).count() === 1);
        assert(!await panel.locator('input[type=password]').isVisible(),'HTTP must not allow credential entry');
        assert(!await panel.getByRole('button',{name:'Сохранить и включить'}).isVisible());
        const paste = panel.locator('textarea'), apply = panel.getByRole('button',{name:'Применить снимок',exact:true});
        const clear = panel.getByRole('button',{name:'Удалить снимок',exact:true});
        const table = makeTable(direct, proxy);
        const overview = await card.evaluate(e=>e.classList.contains('nf-wifi'));
        if (overview) {
            await page.clock.install();
            const heading = card.locator(':scope > .cbi-title');
            await heading.click(); assert(!await panel.isVisible(),'folded Wi-Fi must hide the open importer');
            await heading.click(); assert(await panel.isVisible() && await panel.evaluate(e=>e.open),'unfold Wi-Fi preserves importer state');
        }
        const send = async html => paste.evaluate((el,html)=>{
            const ev = new Event('paste',{bubbles:true,cancelable:true});
            Object.defineProperty(ev,'clipboardData',{value:{getData:t=>t==='text/html'?html:''}});
            el.dispatchEvent(ev);
        },html);
        await send('<form></form>'+table);
        assert(await apply.isDisabled());
        await send(table+'<div><input type="password" value="synthetic-placeholder"></div>');
        assert(await apply.isDisabled());

        await send(table);
        assert(!await apply.isDisabled());
        assert.match(await panel.innerText(),/К импорту: 6/);
        assert.equal(await page.evaluate(()=>window.__cudyExecCalls.filter(([,a])=>a?.[0]==='cudy-neighbours6').length),0,'no Cudy-specific LAN read before import');
        await apply.click();
        await redraw();
        await panel.getByText('Клиентов в снимке: 6',{exact:false}).waitFor();
        const storage = () => page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),KEY);
        assert.equal((await storage()).rows.length,6);
        assert.equal((await storage()).rows.find(r=>r.name==='SnapshotClient6').band,'');
        const extras = panel.locator('details.nf-cudy-only');
        await panel.getByText('SnapshotClient3',{exact:false}).first().waitFor();
        assert.equal(await extras.count(),4,'direct and already identified relay clients must not duplicate');
        assert.equal(await panel.getByText('DuplicateDirect',{exact:false}).count(),0);
        assert.equal(await panel.getByText('DuplicateProxy',{exact:false}).count(),0);
        assert.match(await card.innerText(),/По снимку RE3000.*-52 дБм/);
        assert.doesNotMatch(await card.innerText(),/По снимку RE3000.*-51 дБм/);
        await extras.first().locator('summary').click();
        const facts = extras.first().locator('.nf-cudy-facts');
        await facts.waitFor();
        const copy = await facts.innerText();
        assert.match(copy,/-53 дБм/); assert.match(copy,/192\.0\.2\.83/);
        assert.match(copy,/Было подключено: 3 ч 4 мин/);
        await facts.getByText('IPv6 по данным LAN роутера: 2001:db8::83',{exact:true}).waitFor();
        await extras.nth(1).locator('summary').click();
        await extras.nth(1).locator('.nf-cudy-facts').getByText('IPv6 по данным LAN роутера: Не подтверждён',{exact:true}).waitFor();
        assert.doesNotMatch(copy,/offline|не в сети/i);
        // A regular UI poll must retain the snapshot; clock advances without waiting six minutes.
        await redraw(); assert.equal((await storage()).rows.length,6);
        if (overview) {
            // Focus a native Overview control with keyboard-visible focus. Polling
            // is intentionally paused; the independent snapshot expiry timer must
            // remove Cudy badges rather than recreate the focused native row.
            const native = card.locator('.nf-wifi-detail-trigger').first();
            await native.focus(); await native.press('Tab'); await page.keyboard.press('Shift+Tab');
            assert(await native.evaluate(e=>e===document.activeElement && e.matches(':focus-visible')));
            await page.clock.fastForward(300001);
            await panel.getByText('Снимок устарел.',{exact:false}).first().waitFor();
            assert(await native.evaluate(e=>e===document.activeElement),'expiry moved native keyboard focus');
            assert.doesNotMatch(await card.innerText(),/По снимку RE3000/,'paused Overview keeps expired Cudy badge');
            await page.clock.fastForward(3300000);
            await page.clock.setSystemTime(new Date());
        } else {
            await page.evaluate(()=>{window.__cudyClock=Date.now; Date.now=()=>window.__cudyClock()+300001;});
            await redraw();
        }
        if (!overview) {
            await panel.getByText('Снимок устарел.',{exact:false}).first().waitFor();
            assert.equal(await extras.count(),0);
            await page.evaluate(()=>{Date.now=()=>window.__cudyClock()+3600001;});
            await redraw();
            await page.evaluate(()=>{Date.now=window.__cudyClock; delete window.__cudyClock;});
        }
        await panel.getByText('Снимка нет',{exact:true}).waitFor();
        assert.equal(await extras.count(),0);
        assert.equal(await storage(),null);
        await send(table); await apply.click(); await redraw();
        assert.equal((await storage()).rows.length,6);
        await clear.click(); await redraw();
        assert.equal(await storage(),null); assert.equal(await extras.count(),0);
        // Simulate sanitized backend status only: no real authentication/credentials.
        const fixtures = Array.from({length:6},(_,i)=>({mac:'02:00:00:00:01:'+(95+i).toString(16).toUpperCase(),name:'AutoFixture'+i,ip:'192.0.2.'+(95+i),band:'5g',rssi:-44,seconds:20}));
        await page.evaluate(rows => {
            window.__cudyAutoCalls=0;window.__cudyInvalid=true;
            window.__cudyRPC=(spec,args)=>{
                if (spec.method === 'status') { window.__cudyAutoCalls++; return window.__cudyInvalid ? {enabled:true,state:'error',error:'invalid_input'} : { enabled:true,mode:'http-lan',state:window.__cudyAutoStale?'stale':'ok',observed:Math.floor(Date.now()/1000),rows }; }
                throw Error('Read-only fixture: '+spec.method);
            };
        },fixtures);
        if (!overview) await page.clock.install();
        await page.clock.fastForward(61000);
        await redraw();
        await panel.getByText('Не удалось получить подтверждённые данные RE3000.',{exact:false}).waitFor();
        const modeStatus = panel.locator('.nf-cudy-auto > p[role=status]').first();
        assert.doesNotMatch(await modeStatus.innerText(),/HTTPS|HTTP в LAN/);
        await page.evaluate(()=>window.__cudyInvalid=false);
        await page.clock.fastForward(61000); await redraw();
        await panel.getByText('AutoFixture0',{exact:false}).first().waitFor();
        assert.match(await modeStatus.innerText(),/HTTP в LAN/);
        assert.doesNotMatch(await modeStatus.innerText(),/HTTPS/);
        assert.equal(await storage(),null,'automatic observations must not persist to storage');
        assert.equal(await extras.count(),6);
        const reads=await page.evaluate(()=>window.__cudyAutoCalls);
        await redraw(); await redraw();
        assert.equal(await page.evaluate(()=>window.__cudyAutoCalls),reads,'status RPC rate limit');
        await page.evaluate(()=>window.__cudyAutoStale=true);
        await page.clock.fastForward(61000); await redraw();
        await panel.getByText('Автоматические данные устарели',{exact:false}).waitFor();
        assert.equal(await extras.count(),0);
        await page.evaluate(()=> { window.__cudyRPC=()=>({enabled:true,state:'error',error:'parse',detail:'row_format'}); });
        await page.clock.fastForward(61000); await redraw();
        await panel.getByText('Не удалось прочитать или распознать таблицу клиентов.',{exact:false}).waitFor();
        await panel.getByText('Неизвестный формат записи клиента.',{exact:false}).waitFor();
        await page.evaluate(()=> { window.__cudyRPC=()=>({enabled:true,state:'error',error:'parse',detail:'unrecognized private diagnostic'}); });
        await page.clock.fastForward(61000); await redraw();
        assert.doesNotMatch(await panel.innerText(),/unrecognized private diagnostic/);
        await page.evaluate(()=>{delete window.__cudyRPC;delete window.__cudyAutoStale;});
        const calls = await page.evaluate(()=>window.__cudyExecCalls);
        assert(calls.some(([,a])=>a?.[0]==='cudy-neighbours6'),'confirmed IPv6 requires router evidence');
        assert(calls.filter(([,a])=>a?.[0]==='cudy-neighbours6').every(([,a])=>a.length===1),'no clipboard or IP/MAC submitted in Cudy-specific read');
        assert.doesNotMatch(JSON.stringify(calls),/SnapshotClient|DuplicateDirect|DuplicateProxy/);
        assert.deepEqual(external,[],'no external Cudy/clipboard requests');
        console.log('Cudy UI snapshot OK: '+(await page.viewportSize()).width+'px');
    } finally {
        await page.evaluate(k=>{ if(window.__cudyClock) {Date.now=window.__cudyClock;delete window.__cudyClock;} sessionStorage.removeItem(k); if(window.__cudyExec){window.__exec=window.__cudyExec;delete window.__cudyExec;delete window.__cudyExecCalls;} }, KEY);
        page.off('request',request);
    }
}
module.exports={loader,checkCudy};
