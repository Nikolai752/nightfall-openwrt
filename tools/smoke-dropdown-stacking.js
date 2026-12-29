// #238: native LuCI 25.12 form shape (DNS Log facility / Cache arbitrary RR).
// Exercise the painted/clickable layer, not just the list's z-index value.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..', 'luci-theme-nightfall');
const assets = path.join(root, 'htdocs/luci-static/nightfall');
const css = fs.readFileSync(path.join(assets, 'cascade.css'), 'utf8') +
  '\n' + fs.readFileSync(path.join(assets, 'mobile.css'), 'utf8');
const mobile = fs.readFileSync(path.join(root, 'modules/theme/dropdowns.js.part'), 'utf8');

function fixture({ style, multiple, nested = false, touch = false, dark = false, glassOff = false }) {
  const values = (multiple ?
    'ANY A AAAA CAA CERT CNAME DNSKEY DS HINFO HIP HTTPS KEY LOC MX NAPTR NS OPENPGPKEY PTR RP RRSIG SRV SSHFP SVCB TLSA TXT' :
    'default KERN USER MAIL DAEMON AUTH LPR NEWS UUCP CRON LOCAL0 LOCAL1 LOCAL2 LOCAL3 LOCAL4 LOCAL5 LOCAL6 LOCAL7 stderr').split(' ');
  const items = values.map((value, i) => '<li data-value="' + value + '"' + (i === 0 ? ' display="0" selected' : '') + '>' +
    (multiple ? '<form><input type="checkbox"' + (i === 0 ? ' checked' : '') + '></form><label>' + value + '</label>' : value) + '</li>').join('');
  const widget = '<div class="cbi-value"><label class="cbi-value-title">' + (multiple ? 'Cache arbitrary resource records' : 'Log facility') + '</label>' +
    '<div class="cbi-value-field"><div id="widget" class="cbi-dropdown" tabindex="0"' + (multiple ? ' multiple' : '') +
    '><ul>' + items + '</ul><span class="open">▾</span></div><div class="cbi-value-description">DNS settings</div></div></div>';
  // A nested form section uses the normal (non-clipping) card radius;
  // the separate rounded-card clipping behavior is not this stacking bug.
  const content = nested ? '<div id="inner" class="cbi-section">' + widget + '</div>' : widget;
  return '<!doctype html><html data-nf-motion="off" data-nf-settled="" data-nf-style="' + style + '" data-darkmode="' + dark + '"' + (glassOff ? ' data-nf-glass="off"' : ' data-nf-glass="on" data-nf-gtone="auto"') + (nested ? '' : ' data-nf-radius="round"') + '>' +
    '<head><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + '</style></head>' +
    '<body data-page="admin-network-dns"' + (touch ? ' class="nf-app nf-has-tabbar"' : '') + '>' +
    '<header><a class="brand">OpenWrt</a><ul class="nav"><li><a>Network</a></li></ul></header>' +
    '<div id="maincontent" class="container"><div id="view"><div id="cbi-dhcp" class="cbi-map"><h2>DNS</h2>' +
    '<div class="cbi-section" id="section"><div class="cbi-section-node cbi-section-node-tabbed" data-initialized="true" data-section-id="default">' +
    '<ul class="cbi-tabmenu"><li class="cbi-tab"><a>DNS</a></li></ul><div data-tab="dns" data-tab-title="DNS" data-tab-active="true">' +
    '<div class="cbi-value"><label class="cbi-value-title">Log queries</label><div class="cbi-value-field"><input type="checkbox"></div></div>' +
    content + '</div></div><div class="cbi-section-create cbi-section-create-name"><input><button>Add server instance</button></div></div>' +
    (nested ? '<div class="cbi-section" id="sibling"><p>Another DNS instance</p></div>' : '') + '</div>' +
    '<div class="cbi-page-actions" id="actions"><button class="cbi-button cbi-button-apply">Save &amp; apply</button>' +
    '<button id="save" class="cbi-button cbi-button-save">Save</button><button class="cbi-button cbi-button-reset">Reset</button></div></div></div>' +
    '<footer>Powered by LuCI</footer>' +
    (touch ? '<div id="nf-tabbar"><button id="navbutton">Network</button></div>' : '') +
    '</body></html>';
}

// Match LuCI's open-widget structure and desktop anchor-relative positioning.
// No network or dependency on a second project is needed for this CSS regression.
function bindTestDropdown() {
  const widget = document.getElementById('widget'), list = widget.querySelector('ul');
  function close() {
    if (!widget.hasAttribute('open')) return;
    widget.querySelector('ul.preview').remove();
    widget.removeAttribute('open');
    list.classList.remove('dropdown');
    list.removeAttribute('style');
    widget.parentElement.classList.remove('cbi-dropdown-open');
  }
  function open() {
    const rect = widget.getBoundingClientRect();
    widget.setAttribute('open', '');
    widget.parentElement.classList.add('cbi-dropdown-open');
    const preview = list.cloneNode(true);
    preview.classList.add('preview');
    widget.insertBefore(preview, list.nextElementSibling);
    list.classList.add('dropdown');
    list.style.top = rect.height + 'px';
    list.style.maxHeight = Math.floor(window.innerHeight * .55) + 'px';
  }
  widget.addEventListener('click', event => {
    if (!widget.hasAttribute('open')) open();
    else {
      const row = event.target.closest('ul.dropdown > li');
      if (row && list.contains(row)) {
        if (widget.hasAttribute('multiple')) {
          const selected = row.toggleAttribute('selected');
          row.querySelector('input').checked = selected;
        } else {
          const previous = list.querySelector('[selected]');
          previous.removeAttribute('selected');
          previous.removeAttribute('display');
          row.setAttribute('selected', '');
          row.setAttribute('display', '0');
          close();
        }
      } else close();
    }
    event.preventDefault();
    event.stopPropagation();
  });
  document.addEventListener('click', close);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
}

// A long unbroken token must scroll inside the card. The last action must
// remain reachable, including immediately above the mobile breakpoint.
async function checkWideTable(browser) {
  const page = await browser.newPage();
  try {
    for (const width of [390, 899, 900, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      await page.setContent('<!doctype html><html data-nf-motion="off" data-nf-settled="" data-nf-style="glass" data-nf-glass="on">' +
        '<head><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + '</style></head>' +
        '<body class="nf-app" data-page="admin-docker-containers"><header><a class="brand">OpenWrt</a></header>' +
        '<main id="maincontent" class="container"><div id="view"><div class="cbi-map">' +
        '<div class="cbi-section cbi-tblsection" id="cbi-containers-table"><table class="table cbi-section-table">' +
        '<tbody><tr class="tr cbi-section-table-row"><td class="td cbi-section-table-cell">172.17.0.7</td>' +
        '<td class="td cbi-section-table-cell" id="cmd">demo ' + 'X'.repeat(250) + '</td>' +
        '<td class="td cbi-section-actions"><div><button class="cbi-button cbi-button-edit">Edit</button></div></td>' +
        '</tr></tbody></table></div></div></div></main></body></html>');
      const m = await page.evaluate(() => {
        const card = document.querySelector('.cbi-section'), btn = card.querySelector('button');
        const doc = document.documentElement.scrollWidth;
        card.scrollLeft = card.scrollWidth;
        const scroll = card.scrollLeft, right = btn.getBoundingClientRect().right;
        const visible = right <= Math.min(innerWidth, card.getBoundingClientRect().right) + 1;
        document.querySelector('#cmd').textContent = 'demo';
        return { doc, scroll, visible, spare: card.scrollWidth - card.clientWidth };
      });
      const info = width + 'px ' + JSON.stringify(m);
      assert(m.doc <= width + 1 && m.visible, 'table spills outside the card: ' + info);
      assert.equal(m.scroll > 0, width >= 900, 'unexpected scrolling: ' + info);
      assert(m.spare <= 1, 'short table should fit: ' + info);
    }
    console.log('Wide table containment passed (390/899/900/1280)');
  } finally { await page.close(); }
}

function layers() {
  return ['section', 'inner', 'sibling', 'actions', 'maincontent', 'nf-tabbar'].map(id => {
    const e = document.getElementById(id);
    return e && [getComputedStyle(e).position, getComputedStyle(e).zIndex, getComputedStyle(e).overflow, getComputedStyle(e).backdropFilter];
  });
}
function overlap(target) {
  const list = document.querySelector('#widget > ul.dropdown'), area = document.getElementById(target);
  const a = area.getBoundingClientRect(), l = list.getBoundingClientRect();
  for (const row of list.children) {
    // Check an actual selectable row that intersects both the list viewport
    // and the competing surface. Exclude the already selected choice.
    if (row.hasAttribute('selected')) continue;
    const r = row.getBoundingClientRect();
    const left = Math.max(a.left, l.left + 2, r.left, 0), right = Math.min(a.right, l.right - 12, r.right, innerWidth);
    const top = Math.max(a.top + 2, l.top + 2, r.top + 2, 0), bottom = Math.min(a.bottom - 2, l.bottom - 2, r.bottom - 2, innerHeight);
    if (right - left < 6 || bottom - top < 6) continue;
    const x = (left + right) / 2, y = (top + bottom) / 2;
    const stack = document.elementsFromPoint(x, y);
    if (!stack.some(node => row.contains(node))) continue;
    return { x, y, value: row.dataset.value, hit: row.contains(stack[0]), topElement: stack[0].className };
  }
  return null;
}

// The sticky footer has its own material. Two highly opaque layers made
// otherwise translucent Save/Reset appear solid. Keep the primary action
// unchanged and the destructive Reset semantic, including opposite tones.
async function checkSaveMaterial(browser) {
  for (const width of [320,390,1280]) {
    const touch = width < 900;
    const page = await browser.newPage({ viewport: {width,height:844}, isMobile:touch, hasTouch:touch });
    try {
      await page.setContent(fixture({ style:'glass', multiple:false, touch }));
      await page.locator('#actions').scrollIntoViewIfNeeded();
      const result = await page.evaluate(() => {
        const root = document.documentElement, panel = document.getElementById('actions');
        const buttons = [...panel.querySelectorAll('button')], failures = [];
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d');
        const pixel = c => {
          ctx.clearRect(0,0,1,1);ctx.fillStyle=c;ctx.fillRect(0,0,1,1);
          return [...ctx.getImageData(0,0,1,1).data];
        };
        const mix = (top,base) => top.slice(0,3).map((v,i)=>v*top[3]/255 + base[i]*(1-top[3]/255));
        const lum = rgb => rgb.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
          .reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);
        const ratio = (a,b) => (Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
        const measure = el => {
          const s=getComputedStyle(el),r=el.getBoundingClientRect();
          return {bg:pixel(s.backgroundColor),fg:pixel(s.color),blur:s.backdropFilter,
            geometry:[r.x,r.y,r.width,r.height,s.position,s.zIndex],
            hit:el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
        };
        const state = (style,dark,glass,tone) => {
          Object.assign(root.dataset,{nfStyle:style,darkmode:String(dark),nfGlass:glass,nfGtone:tone});
          // read styles immediately after each real attribute transition
          return [panel,...buttons].map(measure);
        };
        for (const dark of [false,true]) {
          const off=state('glass',dark,'off','auto');
          for (const tone of ['auto','light','dark']) {
            const on=state('glass',dark,'on',tone);
            const fgTone = tone==='auto'?(dark?'dark':'light'):tone;
            if (!(on[0].bg[3] >= (fgTone==='dark'?183:167) && on[0].bg[3] < 240 &&
                on[0].blur.includes('blur(') && on[1].bg[3]===255 &&
                on[2].bg[3] >= 18 && on[2].bg[3]<=22 && on[3].bg[3]>=28 && on[3].bg[3]<=33 &&
                on[3].fg[0]>on[3].fg[1] && on[3].fg[0]>on[3].fg[2]))
              failures.push({dark,tone,reason:'surface',on});
            if (JSON.stringify(on[1].bg)!==JSON.stringify(off[1].bg) ||
                JSON.stringify(on[1].fg)!==JSON.stringify(off[1].fg) ||
                on.some((e,i)=>JSON.stringify(e.geometry)!==JSON.stringify(off[i].geometry)||!e.hit))
              failures.push({dark,tone,reason:'primary/action geometry changed',on,off});
            // Test the conservative contrast extremes: a fully black/white
            // backdrop behind the translucent panel and each button.
            for (const button of on.slice(1)) for (const c of [0,255])
              if (ratio(button.fg,mix(button.bg,mix(on[0].bg,[c,c,c])))<4.5)
                failures.push({dark,tone,reason:'AA contrast',button});
          }
          for (const style of ['','mac']) {
            const a=state(style,dark,'off','auto'),b=state(style,dark,'on','auto');
            if (getComputedStyle(panel).getPropertyValue('--nf-footer-fill').trim())
              failures.push({style,dark,reason:'Glass footer token leaked to another style'});
            // Global style machinery may change other surfaces; the new
            // Glass-only footer must not alter secondary button fills.
            if (JSON.stringify(a.slice(1).map(e=>[e.bg,e.fg]))!==JSON.stringify(b.slice(1).map(e=>[e.bg,e.fg])))
              failures.push({style,dark,reason:'non-Glass actions changed'});
          }
        }
        return failures;
      });
      assert.deepEqual(result,[],width+'px Save material regression');
    } finally { await page.close(); }
  }
  console.log('LuCI Glass Save action material/contrast passed (18 profiles, 3 widths)');
}

module.exports = async function checkDropdownStacking(browser) {
  await checkWideTable(browser);
  for (const variant of [{ style: 'glass' }, { style: 'glass', dark: true }, { style: 'glass', glassOff: true }, { style: 'fluent' }]) {
    for (const c of [
      { width: 1199, height: 875, multiple: false },
      { width: 1195, height: 879, multiple: true },
      { width: 1280, height: 900, multiple: false, nested: true },
      { width: 393, height: 852, multiple: true, nested: true, touch: true }
    ]) {
      const msg = JSON.stringify({ ...variant, ...c });
      const page = await browser.newPage({ viewport: { width: c.width, height: c.height }, isMobile: !!c.touch, hasTouch: !!c.touch });
      try {
        await page.setContent(fixture({ ...variant, ...c }));
        // DNS Cache can share a section with a table in an inactive tab.
        // The list must still extend beyond the card and accept clicks.
        if (c.multiple && !c.touch) await page.locator('#section').evaluate(section => {
          section.insertAdjacentHTML('beforeend', '<table class="table cbi-section-table" style="display:none"></table>');
        });
        await page.evaluate(bindTestDropdown);
        if (c.touch) await page.addScriptTag({ content: mobile + '\ninitMobileDropdowns();' });
        const before = await page.evaluate(layers);
        const widget = page.locator('#widget');
        const open = () => c.touch ? widget.tap() : widget.click();
        await open();
        if (c.touch) await page.waitForFunction(() => document.querySelector('ul.dropdown').hasAttribute('data-nf-mobile-menu'));
        await page.waitForTimeout(180);
        const point = await page.evaluate(overlap, c.nested ? 'sibling' : 'actions');
        assert(point && point.hit, msg + ' option must receive the click above its competing surface: ' + JSON.stringify(point));
        const during = await page.evaluate(layers);
        assert.deepEqual(during.slice(2), before.slice(2), msg + ' unrelated layers must not move');
        if (c.touch) await page.touchscreen.tap(point.x, point.y);
        else await page.mouse.click(point.x, point.y);
        assert.equal(await page.locator('#widget > ul:first-child > li[data-value="' + point.value + '"]').getAttribute('selected'), '', msg);
        if (c.multiple) {
          assert(await page.locator('#widget').getAttribute('open') !== null, msg + ' multiple selection must stay open');
          assert(await page.locator('#widget li[data-value="' + point.value + '"] input').first().isChecked(), msg);
        } else {
          assert.equal(await page.locator('#widget').getAttribute('open'), null, msg + ' single selection must close');
        }
        // Open again, then confirm higher-level dialog / mobile navigation
        // still receives input instead of the form card.
        if (!c.multiple) await open();
        await page.evaluate(({x, y}) => {
          const overlay = document.createElement('div');
          overlay.id = 'modal_overlay';
          overlay.innerHTML = '<div class="modal"><h4>Unsaved changes</h4><div class="button-row"><button>Close</button></div></div>';
          document.body.classList.add('modal-overlay-active');
          document.body.appendChild(overlay);
          window.overlayHit = !!document.elementFromPoint(x, y).closest('#modal_overlay');
        }, point);
        assert(await page.evaluate(() => window.overlayHit), msg + ' modal must outrank open page dropdown');
        await page.evaluate(() => {
          document.getElementById('modal_overlay').remove();
          document.body.classList.remove('modal-overlay-active');
        });
        if (c.touch) {
          assert(await page.locator('#navbutton').evaluate(e => {
            const r = e.getBoundingClientRect();
            return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
          }), msg + ' mobile navigation must outrank open page dropdown');
          await page.locator('#navbutton').tap();
        } else await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('#widget').hasAttribute('open'));
        assert.deepEqual(await page.evaluate(layers), before, msg + ' close must restore original stacking');
        await page.locator('#save').click();
      } finally { await page.close(); }
    }
  }
  console.log('LuCI #238 dropdown / save-panel stacking regression passed');
  await checkSaveMaterial(browser);
};

if (require.main === module) (async () => {
  const browser = await require('playwright').chromium.launch();
  try { await module.exports(browser); } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
