'use strict';
// Open the pinned upstream LuCI Wireless Scan through its real button and
// renderer. The RPC fixture has two synthetic APs; no request leaves Playwright.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const repo = path.join(__dirname, '..');
const luci = process.env.NF_TEST_LUCI_ROOT || (process.env.PO2LMO && path.resolve(path.dirname(process.env.PO2LMO), '../../..'));
assert(luci && fs.existsSync(path.join(luci, 'modules/luci-base/htdocs/luci-static/resources/luci.js')), 'Pinned LuCI checkout required (PO2LMO or NF_TEST_LUCI_ROOT)');
const resourceDirs = ['modules','libs','applications','protocols'].flatMap(group => fs.readdirSync(path.join(luci,group)).map(d => group+'/'+d))
  .map(d => path.join(luci,d,'htdocs/luci-static/resources')).filter(d => fs.existsSync(d));
const theme = path.join(repo,'luci-theme-nightfall/htdocs/luci-static/nightfall');
const section = (type,name,data) => ({ '.type':type,'.name':name,'.index':0,'.anonymous':false,...data });
const config = {
  network:{ lan:section('interface','lan',{proto:'static',ipaddr:'192.0.2.1',netmask:'255.255.255.0',device:'eth0'}) },
  wireless:{ radio0:section('wifi-device','radio0',{type:'mac80211',band:'5g',channel:'36',htmode:'HE80',country:'US'}), demo:section('wifi-iface','demo',{device:'radio0',network:'lan',mode:'ap',ssid:'Example Demo',encryption:'none'}) },
  system:{}, firewall:{}
};
const APs=[
 {ssid:'Example-'+'long-network-name-'.repeat(4),bssid:'02:00:00:00:00:05',channel:36,mode:'Master',signal:-60,noise:-95,quality:50,quality_max:70,encryption:{enabled:true,wpa:[2],authentication:['psk'],ciphers:['ccmp']}},
 {ssid:'Guest lab',bssid:'02:00:00:00:00:06',channel:40,mode:'Master',signal:-75,noise:-95,quality:30,quality_max:70,encryption:{enabled:false}}
];
const core=['preferences-sync','colors','login','backgrounds-animation','appearance-weather','backup'].map(n=>fs.readFileSync(path.join(repo,'luci-theme-nightfall/modules/theme',n+'.js.part'),'utf8')).join('\n');
const html=`<!doctype html><html data-nf-motion="off" data-nf-style="" data-nf-glass="on"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="/theme/cascade.css"><link rel=stylesheet media="only screen and (max-device-width: 854px)" href="/theme/mobile.css"><script src="/luci/cbi.js"></script><script src="/luci/luci.js"></script><script>window._=s=>s;window.L=new LuCI({base_url:'/luci',scriptname:'/cgi-bin/luci',ubuspath:'/ubus/',sessionid:'test',token:'test',pollinterval:1,resource:'',nodespec:{satisfied:true,readonly:false},dispatchpath:['admin','network','wireless']});</script></head><body class="nf-app" data-page="admin-network-wireless"><header><a class=brand>OpenWrt</a></header><main id=maincontent class=container><div id=view></div></main></body></html>`;
(async()=>{ const browser=await chromium.launch();try{
 for(const [width,mobile] of [[320,false],[390,true],[768,false],[1280,false]]){
  const page=await browser.newPage({viewport:{width,height:900},screen:{width:mobile?width:1280,height:900},isMobile:mobile,hasTouch:mobile});
  let allowScan;const scanGate=new Promise(resolve=>{allowScan=resolve});const writes=[];
  async function rpc(m){let [sid,o,f,a]=m.params||[], result={};
   if(m.method==='list')return {jsonrpc:'2.0',id:m.id,result:[]};
   if(o==='uci'&&f==='get')result={values:config[a?.config]||{}};
   else if(o==='uci'&&f==='changes')result={changes:{}};
   else if(o==='luci'&&f==='getFeatures')result={dnsmasq:{dhcp:true},hostapd:{sae:true},wifi:true};
   else if(o==='file'&&f==='list')result={entries:[]};
   else if(o==='session'&&f==='access')result={access:true};
   else if(o==='network'&&f==='get_proto_handlers')result={none:{no_device:false},static:{no_device:false}};
   else if(o==='network.interface'&&f==='dump')result={interface:[{interface:'lan',up:true,device:'eth0',l3_device:'eth0',proto:'static','ipv4-address':[{address:'192.0.2.1',mask:24}]}]};
   else if(o==='luci-rpc'&&f==='getNetworkDevices')result={eth0:{name:'eth0',device:'eth0',type:1,up:true,mac:'02:00:00:00:00:02',mtu:1500}};
   else if(o==='luci-rpc'&&f==='getWirelessDevices')result={radio0:{up:true,pending:false,disabled:false,config:config.wireless.radio0,interfaces:[{section:'demo',ifname:'phy0-ap0',config:config.wireless.demo,iwinfo:{ssid:'Example Demo',mode:'Master',channel:36,frequency:5180,hwmodes:['a','n','ac','ax'],htmodes:['HE80'],hardware:{name:'Example lab radio'},encryption:{enabled:false}}}]}};
   else if(o==='iwinfo'&&f==='scan'){await scanGate;result={results:APs};}
   else if(o==='iwinfo'&&f==='assoclist')result={results:[]};
   else if(o==='uci'||o==='file'||o==='network.interface'){if(['set','add','delete','rename','apply','commit','write','exec','up','down'].includes(f))writes.push([o,f]);}
   return {jsonrpc:'2.0',id:m.id,result:[0,result]};
  }
  await page.route('**/*',async r=>{const u=new URL(r.request().url());if(u.origin!=='http://nf-lab.invalid')return r.abort();
   if(u.pathname==='/page')return r.fulfill({contentType:'text/html',body:html});
   if(u.pathname.startsWith('/ubus/')){const m=r.request().postDataJSON();return r.fulfill({json:Array.isArray(m)?await Promise.all(m.map(rpc)):await rpc(m)});}
   if(u.pathname.startsWith('/theme/')){const f=path.join(theme,path.basename(u.pathname));if(fs.existsSync(f))return r.fulfill({path:f});}
   if(u.pathname.startsWith('/luci/')){const f=resourceDirs.map(d=>path.join(d,u.pathname.slice('/luci/'.length))).find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());if(f)return r.fulfill({path:f});}
   if(u.pathname.endsWith('.svg'))return r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg"/>'});
   return r.fulfill({status:404,body:''});
  });
  try {
   await page.goto('http://nf-lab.invalid/page');await page.waitForFunction(()=>window.L?.loaded);
   await page.addScriptTag({content:core+'\nwindow._presets=PRESETS;window._select=(i,mode,glass)=>{prefs=Object.assign({},DEFAULTS,PRESETS[i][2],{mode,glass,motion:false});applyMode();applyLook();applyBg();applyCustom();applyFont()};})();'});
   await page.evaluate(()=>L.require('view.network.wireless'));
   await page.getByRole('button',{name:'Scan',exact:true}).click();
   const modal=page.locator('#modal_overlay .modal');await modal.getByText('Starting wireless scan...').waitFor();
   const loading=await modal.evaluate(e=>({wide:e.scrollWidth-e.clientWidth,h:e.querySelector('em.spinning').getBoundingClientRect().height}));
   assert(loading.wide<=2 && loading.h<112, JSON.stringify({width,mobile,loading}));
   allowScan();await modal.getByRole('button',{name:'Join Network',exact:true}).first().waitFor();
   for(const style of ['win11','glass','macos'])for(const mode of ['light','dark'])for(const glass of ['on','off']){
    await page.evaluate(({style,mode,glass})=>window._select(window._presets.findIndex(v=>v[0]===style),mode,glass),{style,mode,glass});
    const result=await modal.evaluate(e=>{const b=e.getBoundingClientRect(),rows=[...e.querySelectorAll('table.table .tr:not(.table-titles)')],buttons=[...e.querySelectorAll('table.table button')];return {overflow:e.scrollWidth-e.clientWidth,rows:rows.length,buttons:buttons.length,buttonFit:buttons.every(x=>{let r=x.getBoundingClientRect();return r.width>0&&r.left>=b.left-1&&r.right<=b.right+1;})}});
    assert(result.overflow<=2&&result.rows===2&&result.buttons===2&&result.buttonFit,JSON.stringify({width,mobile,style,mode,glass,result}));
   }
   await modal.getByRole('button',{name:'Dismiss'}).click();await modal.waitFor({state:'hidden'});assert.deepEqual(writes,[]);
   // Re-enter from the actual list, open the real Join form, then cancel.
   // Nothing is sent: the synthetic UCI backend records every attempted write.
   await page.getByRole('button',{name:'Scan',exact:true}).click();
   await modal.getByRole('button',{name:'Join Network',exact:true}).first().click();
   await modal.getByRole('heading',{name:/Joining Network/}).waitFor();
   const joined = await modal.evaluate(e=>({overflow:e.scrollWidth-e.clientWidth,heading:e.querySelector('h4')?.textContent}));
   assert(joined.overflow<=2 && joined.heading.includes('Example-'),JSON.stringify({width,joined}));
   await modal.getByRole('button',{name:'Cancel'}).click();
   await modal.waitFor({state:'hidden'});assert.deepEqual(writes,[]);
  } finally { allowScan();await page.close(); }
 }
 console.log('Pinned native LuCI Wireless Scan: loading, long synthetic results, both Join controls, Join/Cancel and Dismiss, 48 style/viewport combinations OK');
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
