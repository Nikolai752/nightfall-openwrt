'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');
const dir=path.resolve(process.argv[2]||'_site');
const types={'/index.html':'text/html','/theme.css':'text/css','/demo.css':'text/css','/demo.js':'text/javascript'};
const server=http.createServer((req,res)=>{
  const name=req.url==='/'?'/index.html':req.url;
  if (!Object.hasOwn(types,name)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':types[name]});res.end(fs.readFileSync(path.join(dir,name.slice(1))));
});
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch();
  try{
    for(const [name,width,height] of [['desktop',1440,900],['mobile',390,844]]){
      const page=await browser.newPage({viewport:{width,height},hasTouch:name==='mobile',isMobile:name==='mobile'});
      const errors=[], external=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
      await page.route('**/*',r=>{if(new URL(r.request().url()).origin!==origin){external.push(r.request().url());return r.abort();}return r.continue();});
      await page.goto(origin+'/');
      await page.locator('#pause').click();
      assert.equal(await page.locator('.nf-tile').count(),5);
      assert.equal(await page.locator('#pause').getAttribute('aria-pressed'),'true');
      assert.equal(await page.evaluate(()=>getComputedStyle(document.querySelector('.nf-tile')).borderRadius),'16px');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'initial page overflow: '+name);
      await page.screenshot({path:path.join(dir,'../demo-'+name+'.png'),fullPage:true});
      await page.locator('[data-page=traffic]').click();
      const total=await page.locator('.amount').first().textContent();
      await page.locator('[data-period="7"]').click();
      assert.notEqual(await page.locator('.amount').first().textContent(),total);
      const weekly=await page.locator('.amount').first().textContent();
      await page.locator('#device-filter').selectOption('tv');
      assert.notEqual(await page.locator('.amount').first().textContent(),weekly);
      await page.locator('[data-page=devices]').click();
      await page.locator('[data-block=tv]').click();
      assert.match(await page.locator('[data-block=tv]').textContent(),/Разрешить/);
      await page.locator('[data-block=tv]').click();
      assert.match(await page.locator('[data-block=tv]').textContent(),/Отключить/);
      await page.locator('[data-page=wifi]').click();
      assert.equal(await page.locator('.line').count(),5);
      await page.locator('[data-page=telegram]').click();
      await page.locator('[data-bot=report]').click();
      assert.match(await page.locator('.tg-bubble.mine').textContent(),/YouTube/);
      await page.locator('[data-page=monitor]').click();
      assert.equal(await page.locator('.big-chart').count(),2);
      await page.locator('#language').selectOption('en');
      assert.equal(await page.locator('#page-title').textContent(),'Resource Monitor');
      await page.locator('#language').selectOption('zh');
      assert.equal(await page.locator('#page-title').textContent(),'资源监视器');
      await page.locator(name==='mobile'?'#mobile-settings':'#personalize').click();
      await page.locator('#theme').selectOption('light');
      assert.equal(await page.locator('html').getAttribute('data-darkmode'),'false');
      await page.locator('#theme').selectOption('nord');
      assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--nf-bg').trim()),'#2e3440');
      await page.locator('#background').selectOption('grid');
      assert.equal(await page.locator('html').getAttribute('data-demo-bg'),'grid');
      await page.locator('#reset').click();
      assert.equal(await page.locator('html').getAttribute('data-demo-theme'),'dark');
      assert.equal(await page.locator('#language').inputValue(),'zh');
      await page.locator('#language').selectOption('ru');
      for(const key of ['overview','monitor','traffic','wifi','devices','telegram']){
        await page.locator('[data-page='+key+']').click();
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name+' '+key);
      }
      assert.deepEqual(errors,[]);
      assert.deepEqual(external,[]);
      await page.close();
    }
  }finally{await browser.close();server.close();}
})().catch(err=>{console.error(err);server.close();process.exitCode=1;});
