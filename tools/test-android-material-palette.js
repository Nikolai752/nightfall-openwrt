'use strict';
// Pure local regression: actual shipped sRGB roles and all four intensities.
// Compare text AA contrast even with a fully dark/white backdrop at minimum fill.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const theme = path.join(__dirname, '../luci-theme-nightfall/modules/theme');
const source = fs.readFileSync(path.join(theme, 'colors.js.part'), 'utf8');
const {mdTokens,mdGlassTokens} = new Function(source.slice(0,source.indexOf('function rgbToHsl')) +
  source.slice(source.indexOf('var MD_KEYS'),source.indexOf('function applyMaterialPalette')) + ';return {mdTokens,mdGlassTokens};')();
const palette = vm.runInNewContext(fs.readFileSync(path.join(theme,'preferences-sync.js.part'),'utf8').match(/var PRESETS = (\[[\s\S]*?\n\s*\]);/)[1]);
const stockIds='win11 glass macos night aurora graphite sakura nord dracula tokyo gruvbox mocha rosepine oled terminal paper newyear autumn solard solarl latte mountains city space lava synthwave rainy nightforest fogpeaks deepsea'.split(' ');
const original = palette.filter(p=>stockIds.includes(p[0]));
assert.equal(original.length,30);
assert.equal(crypto.createHash('sha256').update(JSON.stringify(original)).digest('hex'), '5fcc65eee1fdda8b70471603ca242e4faa36900d1b3de2eca0c1fd49e5bd520d','Intentional stock preset changes require an updated fixture');
assert.equal(new Set(palette.map(x=>x[0])).size,palette.length,'Preset identifiers must stay unique');
for (const id of ['material','materialglass']) {let p=palette.find(x=>x[0]===id)[2];assert.equal(p.materialMode,true);assert.equal(p.materialGlass,id==='materialglass');assert.equal(p.glass,id==='materialglass'?'on':'off');assert(!Object.hasOwn(p,'icStyle'),'Do not overwrite user icon mode');assert(!Object.hasOwn(p,'motion'),'Do not overwrite the user motion preference');}
const rgb=h=>h.slice(1).match(/../g).map(a=>parseInt(a,16));
const lum=c=>c.map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
const cr=(a,b)=>{let x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
let n=0, min=Infinity;
for(let h=0;h<360;h+=3)for(let k of [.24,.58,.89,1.16])for(let dark of [false,true]){
  const solid=mdTokens(h,k,dark), glass=mdGlassTokens(h,k,dark);
  for(const [t, checks] of [[solid,[['on-primary','primary',1],['on-cont','cont',1],['text','surface',1],['text','canvas',1],['dim','surface',1],['dim','low',1],['dim','high',1],['dim','highest',1],['direct-ink','surface',1],['vpn-ink','surface',1],['primary','high',1]]],[glass,[['on-primary','primary',1],['on-cont','cont',1],['primary','surface',dark?.71:.65],['dim','surface',dark?.71:.65],['text','surface',dark?.71:.65],['on-cont','cont',.94],['text','cont',.94],['dim','cont',.94],['primary','low',dark?.80:.78],['text','low',dark?.80:.78],['dim','low',dark?.80:.78],['primary','surface',dark?.74:.68],['dim','surface',dark?.74:.68],['text','surface',dark?.74:.68],['direct-ink','surface',dark?.71:.65],['vpn-ink','surface',dark?.71:.65],['primary','high',1]]]]){
    for (const [fg,bg,alpha] of checks) for (const backdrop of (alpha===1?[0]:[0,255])){
      const c=cr(rgb(t[fg]),rgb(t[bg]).map(v=>alpha*v+(1-alpha)*backdrop));
      assert(c>=4.5,`hue ${h} intensity ${k} dark ${dark}: ${fg}/${bg} alpha ${alpha} backdrop ${backdrop} ${c}`);n++;min=Math.min(c,min);
    }
  }
}
console.log(`Material family: 30 stock presets unchanged, 2 new; ${n} role/backdrop contrast samples, minimum ${min.toFixed(2)}:1.`);
