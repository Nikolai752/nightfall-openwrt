'use strict';
// Local fixture only: no request reaches the network and no real password.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const { loader } = require('./test-cudy-views');
(async () => {
    const browser = await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.NF_TEST_BROWSER_EXEC || undefined});
    try {
        for (const variant of ['readonly','pristine','dirty']) {
            const allow=variant!=='readonly';
            const page = await browser.newPage();
            const requests = [];
            page.on('request', r => requests.push(r.url()));
            await page.route('**/*', r=>r.fulfill({ contentType:'text/html',body:'<!doctype html><html lang="ru"><body><main></main></body></html>' }));
            await page.goto('https://cudy-fixture.invalid/');
            assert(await page.evaluate(()=>window.isSecureContext));
            await page.clock.install();
            await page.addScriptTag({content:loader + `
                window.events = [];
                window.__cudyRPC = (spec,args)=>{
                    if(spec.object==='session') return ${allow};
                    if(spec.method==='status') return {state:'ok',enabled:true,mode:window.__remoteMode,address:'192.168.9.9',observed:Math.floor(Date.now()/1000),rows:[]};
                    // Record method + comparison only, not the secret.
                    events.push([spec.method,args[0]==='192.168.9.9',args[1]==='synthetic-password',args[2]==='a'.repeat(64),args[3],args[4],args[5]==='b'.repeat(64)]);
                    return {ok:true};
                };
                CUDY_MODULES['nightfall-cudy-view'].mount(document.querySelector('main'),()=>Promise.resolve({ok:false}),()=>{});
            `});
            await page.locator('.nf-cudy-snapshot > summary').click();
            const enable = page.getByRole('button',{name:'Сохранить и включить'}), password = page.getByLabel('Пароль репитера',{exact:true});
            const off = page.getByRole('button',{name:'Отключить и забыть пароль'});
            if (!allow) {
                await page.getByText('Настройка доступна только с правами записи.').waitFor();
                assert(!await password.isVisible());
                await page.locator('.nf-cudy-auto button').evaluateAll(bs=>bs.forEach(e=>e.click()));
                assert.deepEqual(await page.evaluate(()=>window.events),[]);
            } else {
                await enable.waitFor();
                const mode = page.getByLabel('Способ подключения к RE3000');
                if (variant==='dirty') { await mode.selectOption('https'); await password.fill('pending-draft'); }
                await page.evaluate(()=>window.__remoteMode='http-lan');
                await page.clock.fastForward(61000);
                await page.waitForFunction(()=>document.querySelector('.nf-cudy-auto > p[role=status]')?.textContent.includes('HTTP в LAN'));
                assert.equal(await mode.inputValue(),variant==='dirty'?'https':'http-lan');
                assert.equal(await password.inputValue(),variant==='dirty'?'pending-draft':'');
                assert.equal(await page.getByLabel('Доверенный SHA-256 ключа входа (SPKI)').inputValue(),'');
                assert(!(await page.getByLabel('Понимаю риск HTTP и явно разрешаю этот режим').isChecked()));
                await mode.selectOption('https');

                await page.getByLabel('Локальный IPv4 репитера').fill('192.168.9.9');
                await page.getByLabel('Доверенный SHA-256 сертификата (необязательно)').fill('a'.repeat(64));
                await password.fill('synthetic-password');
                await enable.click();
                assert.equal(await password.inputValue(),'');
                await page.waitForFunction(()=>window.events.length===1);
                assert.deepEqual(await page.evaluate(()=>window.events[0]),['configure',true,true,true,'https',false,false]);
                assert.deepEqual(await page.evaluate(()=>[sessionStorage.length,localStorage.length]),[0,0]);
                // HTTP mode never entered or proof sent without explicit opt-in + separate key.
                await page.getByLabel('Способ подключения к RE3000').selectOption('http-lan');
                const consent = page.getByLabel('Понимаю риск HTTP и явно разрешаю этот режим');
                assert(!(await consent.isChecked()));
                await page.getByLabel('Доверенный SHA-256 ключа входа (SPKI)').fill('b'.repeat(64));
                await password.fill('synthetic-password'); await enable.click();
                assert.equal(await password.inputValue(),'');
                assert.equal(await page.evaluate(()=>window.events.length),1);
                await consent.check();
                await page.getByLabel('Доверенный SHA-256 ключа входа (SPKI)').fill('');
                await password.fill('synthetic-password'); await enable.click();
                assert.equal(await page.evaluate(()=>window.events.length),1);
                await page.getByLabel('Доверенный SHA-256 ключа входа (SPKI)').fill('b'.repeat(64));
                await password.fill('synthetic-password'); await enable.click();
                await page.waitForFunction(()=>window.events.length===2);
                assert.deepEqual(await page.evaluate(()=>window.events[1]),['configure',true,true,false,'http-lan',true,true]);
                assert.equal(await password.inputValue(),'');
                await off.click();
                await page.waitForFunction(()=>window.events.length===3);
                assert.equal(await page.evaluate(()=>window.events[2][0]),'disable');
            }
            assert.deepEqual(requests,['https://cudy-fixture.invalid/']);
            await page.close();
        }
        console.log('Cudy authenticated HTTPS settings fixtures OK');
    } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exit(1);});
