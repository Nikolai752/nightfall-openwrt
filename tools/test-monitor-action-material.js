'use strict';
// Run on the Monitor DOM rendered by smoke-monitor.js, never by constructing
// look-alike buttons. RPC/commands are stubbed there, including restart/WoL.
const assert = require('node:assert/strict');

module.exports = async function checkMonitorActionMaterial(page, optical = false) {
	const actions = '.nfm-shortcuts > .nfm-act, .nfm-self-summary > .nfm-self-toggle';
	const failures = await page.evaluate(selector => {
		const root = document.documentElement, failures = [];
		const attrs = ['data-nf-style','data-nf-glass','data-nf-gtone','data-darkmode','style'];
		const saved = attrs.map(a => root.getAttribute(a));
		const ctx = document.createElement('canvas').getContext('2d', {willReadFrequently:true});
		const rgba = css => { ctx.clearRect(0,0,1,1); ctx.fillStyle=css; ctx.fillRect(0,0,1,1); return Array.from(ctx.getImageData(0,0,1,1).data); };
		const lum = c => c.slice(0,3).reduce((s,v,i) => {const t=v/255; return s+[.2126,.7152,.0722][i]*(t<=.04045?t/12.92:((t+.055)/1.055)**2.4);},0);
		const contrast = (fg,bg,b) => {
			const y=lum(bg.map((v,i)=>i===3?255:v*bg[3]/255 + b*(1-bg[3]/255))), z=lum(fg);
			return (Math.max(y,z)+.05)/(Math.min(y,z)+.05);
		};
		const controls = Array.from(document.querySelectorAll(selector));
		if (controls.length!==6) return ['expected 5 shortcuts + 1 disclosure; got '+controls.length];
		try {
			for (const [style,glass] of [['glass','on'],['glass','off'],['mac','on'],['','on']])
			for (const dark of [false,true]) for (const tone of (style==='glass'&&glass==='on'?['auto','light','dark']:['auto']))
			for (const blur of (style==='glass'&&glass==='on'?[0,8,18,28]:[28])) {
				Object.assign(root.dataset, {nfStyle:style,nfGlass:glass,nfGtone:tone,darkmode:String(dark)});
				root.style.setProperty('--nf-gblur',blur+'px'); root.style.setProperty('--nf-gk','1');
				root.style.setProperty('--nf-overlay-floor',String(Math.max(0,Math.min(1,(20-blur)/12))));
				const on=style==='glass'&&glass==='on', darkTone=tone==='auto'?dark:tone==='dark';
				for(const el of controls){
					const s=getComputedStyle(el), bg=rgba(s.backgroundColor), fg=rgba(s.color), label=el.textContent.trim();
					const actual=on ? (blur<=8?bg[3]===255:bg[3]>0&&bg[3]<255)&&
						s.backdropFilter.includes('blur('+Math.min(blur,12)+'px)')&&
						contrast(fg,bg,darkTone?255:0)>=4.5 : bg[3]===255 && s.backdropFilter==='none';
					if(!actual) failures.push({label,style,glass,dark,tone,blur,bg,fg,filter:s.backdropFilter});
				}
				const nested=document.querySelector('.nfm .nfm-card button.nfm-btn');
				const danger=document.querySelector('dialog.nfm-quick button.danger');
				const primary=document.querySelector('.nfm-cfg-actions > button:first-child');
				if(nested && getComputedStyle(nested).backdropFilter!=='none') failures.push('nested blur '+nested.className);
				if(!danger || getComputedStyle(danger).color===getComputedStyle(danger.previousElementSibling).color) failures.push('danger color lost');
				if(primary && rgba(getComputedStyle(primary).backgroundColor)[3]!==255) failures.push('primary lost solid background');
			}
		} finally { attrs.forEach((a,i)=>saved[i]==null?root.removeAttribute(a):root.setAttribute(a,saved[i])); }
		return failures;
	},actions);
	assert.deepEqual(failures.slice(0,3),[]);

	if(!optical) return;
	// Only use a known-good compositor for this mandatory positive control. The
	// same real control is sampled at opposite stripe phases with and without blur.
	await page.evaluate(()=>{Object.assign(document.documentElement.dataset,{nfStyle:'glass',nfGlass:'on',nfGtone:'dark',darkmode:'true'});document.documentElement.style.setProperty('--nf-gblur','28px');});
	const states=[['overview','.nfm-self-toggle'],['net','.nfm-shortcuts button'],['wifi','.nfm-shortcuts button'],['devs','.nfm-shortcuts button'],['diag','.nfm-shortcuts button']];
	for(const [tab,sel] of states){
		await page.locator('.nfm-ti[data-ic="'+tab+'"]').click();
		const buttons=page.locator(sel+':visible');
		assert.equal(await buttons.count(),tab==='diag'?2:1,tab);
		for(const el of await buttons.all()){
			await el.scrollIntoViewIfNeeded();
			await page.mouse.move(1,1);
			const old=await el.evaluate(e=>{ const p=e.parentNode; const saved=p.getAttribute('style');p.style.setProperty('background-image','repeating-linear-gradient(90deg,#000 0 4px,#fff 4px 8px)','important');return saved; });
			// Opposite stripe phases cancel stationary text, icons and borders.
			// Compare the element itself (locator coordinates remain correct after scroll).
			const contrastOfPattern=async()=>{
				const captures=[];
				for(const phase of ['0px','4px']){
					await el.evaluate((e,x)=>e.parentNode.style.setProperty('background-position-x',x,'important'),phase);
					captures.push((await el.screenshot({animations:'disabled'})).toString('base64'));
				}
				return page.evaluate(async data=>{
					const pixels=await Promise.all(data.map(async item=>{const img=new Image();img.src='data:image/png;base64,'+item;await img.decode();
						const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);
						return g.getImageData(0,0,c.width,c.height);}));
					const [a,b]=pixels; if(a.width!==b.width||a.height!==b.height)throw Error('button moved during optical test');
					let n=0,s=0;const margin=Math.ceil(a.height/2);
					for(let y=3;y<a.height-3;y++)for(let x=margin;x<a.width-margin;x++){
						const i=4*(y*a.width+x);s+=Math.abs(.2126*(a.data[i]-b.data[i])+.7152*(a.data[i+1]-b.data[i+1])+.0722*(a.data[i+2]-b.data[i+2]));n++;
					} return s/n;
				},captures);
			};
			const filtered=await contrastOfPattern();
			const oldStyle=await el.evaluate(e=>{const s=e.getAttribute('style');for(const k of ['backdrop-filter','-webkit-backdrop-filter']) e.style.setProperty(k,'none','important');return s;});
			const raw=await contrastOfPattern();
			await el.evaluate((e,[old,own])=>{if(own==null)e.removeAttribute('style');else e.setAttribute('style',own);if(old==null)e.parentNode.removeAttribute('style');else e.parentNode.setAttribute('style',old);},[old,oldStyle]);
			console.log('Monitor material pixels:', tab, await el.textContent(), 'filtered='+filtered.toFixed(2), 'raw='+raw.toFixed(2));
			assert(raw>18 && filtered<raw*.3,'unfiltered stripes should be clearly visible, filtered stripes should disappear');
		}
	}
};
