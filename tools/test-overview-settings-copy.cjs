'use strict';
// Exercise the real compiled Personalization → Overview pane in an isolated
// LuCI shell. RPC data is synthetic; no settings are sent to a router.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {lab,errors}=require('./test-overview-studio.cjs'),pw=require('playwright');
const engine=process.env.NF_TEST_ENGINE||'chromium',langs=(process.env.NF_COPY_LANGS||'ru,en,zh_Hans').split(',');
const widths=(process.env.NF_COPY_WIDTHS||'320,390,1450').split(',').map(Number);
function dict(lang){if(lang==='ru')return {};const s=fs.readFileSync(path.join(__dirname,'../luci-theme-nightfall/po',lang,'nightfall.po'),'utf8'),m={};for(const [,k,v] of s.matchAll(/^msgid ("[^\n]*")\nmsgstr ("[^\n]*")$/gm)){try{m[JSON.parse(k)]=JSON.parse(v);}catch{}}return m;}
const nls={ru:'Время с последнего замера',en:'Time since the last reading',zh_Hans:'距上次测量的时间'};
const keys=['ovGroup','ovDetailsPlace','ovCompareNet','ovAttention','ovAge','ovQuickCustomize','ovMonitorCustomize','ovSafeDiag','chartSelect','chartCompare','chartEvents'];
(async()=>{let cases=0,labels=0;
for(const lang of langs){const trans=dict(lang);
 for(const width of widths){
  // Recycle the compositor between batches; presets draw real surfaces and canvases.
  const b=await pw[engine].launch(engine==='chromium'?{executablePath:process.env.NF_TEST_BROWSER_EXEC||undefined,args:['--disable-gpu','--renderer-process-limit=1']}:{});
  try{const p=await lab(b,'overview',{width,height:width>=900?940:844});
  try{await p.evaluate(({lang,trans})=>{document.documentElement.lang=lang==='zh_Hans'?'zh-CN':lang;window._=s=>trans[s]||s;},{lang,trans});
   await p.locator('.nf-pers-main').evaluate(e=>e.click());const pop=p.locator('.nf-pop.open');await pop.locator('button[data-t="ov"]').click();
   const age=pop.locator('[data-ov-toggle=ovAge]');assert.equal(await age.getAttribute('aria-label'),nls[lang]);
   const names=await p.locator('[data-pane=theme] .nf-presets button').allTextContents();assert.equal(names.length,33);
   for(let i=0;i<names.length;i++){const result=await p.evaluate(async({i,keys,lang})=>{
     const root=document.documentElement,pop=document.querySelector('.nf-pop.open'),pane=pop.querySelector('[data-pane=ov]'),box=pane.querySelector('.nf-ov-studio');
     const frame=()=>new Promise(r=>requestAnimationFrame(r)); const issues=[];
     const R=(x)=>x.getBoundingClientRect();
     pop.querySelector('[data-pane=theme] .nf-presets').children[i].click();
     Nightfall.set('motion',false);
     for(const mode of ['light','dark']){
       Nightfall.set('mode',mode);await frame();
       if(!R(pane).width||!R(box).width)issues.push('overview pane hidden');
       const rows=[...box.querySelectorAll('input[data-ov-toggle]')];
       if(rows.length!==keys.length||keys.some(k=>!rows.some(r=>r.dataset.ovToggle===k)))issues.push('missing or duplicated setting');
       for(const el of rows){const row=el.closest('label'),t=row?.firstElementChild,sw=row?.lastElementChild;if(!t||!sw){issues.push('malformed switch');continue;}
        const rr=R(row),sr=R(sw),tr=R(t),r=document.createRange();r.selectNodeContents(t);
        const text=t.textContent,desc=el.getAttribute('aria-describedby');
        if(text!==el.getAttribute('aria-label')||!text)issues.push('label mismatch:'+el.dataset.ovToggle);
        if(sr.width<10||sr.height<9||tr.width<8||Math.min(sr.right,rr.right)-Math.max(sr.left,rr.left)<sr.width-.9||tr.right>sr.left+1)issues.push('overlap:'+el.dataset.ovToggle+' '+[rr.width,tr.width,sr.width]);
        for(const z of r.getClientRects()){if(z.width&& (z.left<rr.left-1||z.right>sr.left+1))issues.push('glyph clipped:'+el.dataset.ovToggle);}
        if(desc&&!document.getElementById(desc)?.textContent)issues.push('missing help:'+el.dataset.ovToggle);
       }
       if(!box.querySelector('[data-ov-toggle=ovAge]').getAttribute('aria-describedby'))issues.push('missing time example');
       if(/[Оо]браз(ец|ца)|[Сс]борщик|Collector|[Ss]ample age|样本(年龄|时效)/.test(box.innerText))issues.push('implementation or specimen wording still visible');
       if(lang!=='ru'&&/[А-Яа-яЁё]/.test(box.innerText))issues.push('untranslated copy');
       if(!root.dataset.nfStyle&&root.dataset.nfStyle!=='')issues.push('preset not applied');
     }
     return {issues,labelCount:2*keys.length};
    },{i,keys,lang});assert.deepEqual(result.issues,[],lang+' / '+width+' / '+names[i]+': '+result.issues.join('; '));cases+=2;labels+=result.labelCount;
   }
   await age.scrollIntoViewIfNeeded();const label=age.locator('xpath=ancestor::label[1]');const initial=await age.isChecked();await label.click();assert.equal(await age.isChecked(),!initial);assert.equal(await p.evaluate(()=>Nightfall.prefs().ovAge),!initial);await label.click();assert.equal(await age.isChecked(),initial);
   const select=pop.locator('[data-ov-toggle=chartSelect]'),compare=pop.locator('[data-ov-toggle=chartCompare]');await p.evaluate(()=>Nightfall.set('chartSelect',false));assert(await compare.isDisabled());await select.locator('xpath=ancestor::label[1]').click();assert(!(await compare.isDisabled()));
   console.log(engine,lang,width,'presets',names.length,'both tones');
  }finally{await p.close();}}finally{await b.close();}
 }
}assert.deepEqual(errors,[]);console.log('PASS',engine,cases,'preset/tone/viewport/language states;',labels,'visible/accessibility switch labels.');})().catch(e=>{console.error(e);process.exitCode=1;});
