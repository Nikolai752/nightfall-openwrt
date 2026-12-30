// #200: reproduce LuCI's touch geometry and rich single/multiple choices.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', 'luci-theme-nightfall');
const assets = path.join(root, 'htdocs/luci-static/nightfall');
const css = fs.readFileSync(path.join(assets, 'cascade.css'), 'utf8') +
  '\n' + fs.readFileSync(path.join(assets, 'mobile.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'modules/theme/dropdowns.js.part'), 'utf8');
const out = path.join(__dirname, 'out');
fs.mkdirSync(out, { recursive: true });

function options(multiple) {
  return Array.from({ length: 20 }, (_, i) => {
    const label = i === 0 ? 'fd61:bde8:2d8d:1234:5678:9abc:def0:1234 (<strong>Redmi-Pad-with-a-long-device-name.lan</strong>)' :
      '192.168.1.' + (100 + i) + ' (<strong>Device ' + i + '.lan</strong>)';
    return '<li data-value="' + i + '"' + (i === 0 ? ' selected display="0"' : '') + '>' +
      (multiple ? '<form><input type="checkbox"></form><label>' + label + '</label>' : label) + '</li>';
  }).join('');
}
function fixture(modal, multiple, style, dark) {
  const dropdown = '<div class="cbi-value"><label class="cbi-value-title">Internal IP address</label>' +
    '<div class="cbi-value-field"><div id="widget" class="cbi-dropdown"' + (multiple ? ' multiple' : '') +
    '><ul>' + options(multiple) + '</ul><span class="open">▾</span></div></div></div>';
  const content = modal
    ? '<div id="modal_overlay"><div class="modal cbi-modal" id="dialog"><h4>Port forwarding</h4>' +
      '<div style="height:200px">Protocol and firewall settings</div>' + dropdown +
      '<div style="height:100px">More settings</div><div class="button-row"><button id="close" class="btn">Close</button><button class="btn">Save</button></div></div></div>'
    : '<div id="maincontent"><div id="view"><div class="cbi-map"><div class="cbi-section">' + dropdown + '<p>Next field</p></div></div></div></div>';
  return '<!doctype html><html data-nf-motion="off" data-nf-style="' + style + '" data-darkmode="' + dark + '"><head>' +
    '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css +
    '\n#dialog { max-height: 86vh; overflow: auto; box-sizing: border-box; }' +
    '\n#dialog .button-row { box-sizing: border-box; width: 100%; margin-left: 0; margin-right: 0; }' +
    '</style></head><body' + (modal ? ' class="modal-overlay-active"' : '') + '>' + content + '</body></html>';
}
async function open(page) {
  await page.evaluate(() => {
    const w = document.getElementById('widget'), u = w.querySelector('ul');
    const r = w.getBoundingClientRect();
    w.setAttribute('open', '');
    const pv = u.cloneNode(true);
    pv.classList.add('preview');
    w.insertBefore(pv, u.nextElementSibling);
    u.classList.add('dropdown');
    u.style.top = w.offsetHeight + 'px';
    u.style.left = -r.left + 'px';
    u.style.right = (r.right - innerWidth) + 'px';
    u.style.maxHeight = (innerHeight * .5) + 'px';
  });
}
async function geometry(page) {
  return page.evaluate(() => {
    const w = document.getElementById('widget'), u = w.querySelector('ul.dropdown');
    const r = u.getBoundingClientRect(), wr = w.getBoundingClientRect();
    const row = u.firstElementChild, rc = getComputedStyle(row);
    const footer = document.querySelector('#dialog > .button-row');
    const fr = footer && footer.getBoundingClientRect();
    const dialog = document.getElementById('dialog');
    const dr = dialog && dialog.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + Math.min(12, r.width / 2), r.top + Math.min(12, r.height / 2));
    return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height, width: r.width,
      anchorTop: wr.top, anchorBottom: wr.bottom, viewport: document.documentElement.clientWidth,
      footerTop: fr && fr.top, dialogTop: dr && dr.top, dialogBottom: dr && dr.bottom,
      scrollHeight: u.scrollHeight, clientHeight: u.clientHeight, scrollWidth: u.scrollWidth, clientWidth: u.clientWidth,
      managed: u.hasAttribute('data-nf-mobile-menu'), up: u.hasAttribute('data-nf-dd-up'),
      background: getComputedStyle(u).backgroundColor, display: rc.display, whiteSpace: rc.whiteSpace,
      hit: u.contains(hit), labelDisplay: row.querySelector('label') && getComputedStyle(row.querySelector('label')).display };
  });
}
(async () => {
  const browser = await chromium.launch();
  try {
    for (const width of [320, 375, 393, 440, 768, 1280]) {
      for (const modal of [true, false]) {
        for (const multiple of [false, true]) {
          for (const [style, dark] of [['fluent', false], ['mac', true], ['glass', false]]) {
            const page = await browser.newPage({ viewport: { width, height: width <= 375 ? 667 : 852 }, isMobile: width < 899, hasTouch: width < 899 });
            try {
              await page.setContent(fixture(modal, multiple, style, dark));
              await page.addScriptTag({ content: js + '\ninitMobileDropdowns();' });
              const closed = await page.locator('#widget').boundingBox();
              if (width < 899) {
                assert.equal(await page.locator('#widget > ul > li:visible').count(), 1, 'closed anchor must only show displayed choice');
              }
              await open(page);
              if (width < 899) {
                await page.waitForFunction(() => document.querySelector('ul.dropdown').hasAttribute('data-nf-mobile-menu'));
                // Allow LuCI-style height transition to settle.
                await page.waitForTimeout(180);
              }
              if (width < 899) {
                assert.equal(await page.locator('#widget > ul.preview > li:visible').count(), 1, 'open anchor must not expose every cloned option');
                assert.equal(await page.locator('#widget > ul.dropdown > li:visible').count(), 20, 'all actual options must remain available');
                assert.equal(await page.locator('#widget > ul.preview > li[display]').evaluate(e => getComputedStyle(e).display), multiple ? 'flex' : 'block');
              }
              const g = await geometry(page), msg = JSON.stringify({ width, modal, multiple, style, g });
              if (width < 899) {
                assert(g.managed && g.left >= -1 && g.right <= g.viewport + 1, msg);
                assert(g.height > 20 && g.width > 100 && g.scrollHeight > g.clientHeight, msg);
                assert(g.scrollWidth <= g.clientWidth + 2, msg);
                assert(g.whiteSpace === 'normal' && g.display === (multiple ? 'flex' : 'block'), msg);
                assert(!multiple || g.labelDisplay === 'block', msg);
                assert(/^rgb\(/.test(g.background) || /^rgba\([^)]*,\s*1\)$/.test(g.background), msg);
                assert(g.hit, msg);
                assert(g.up ? g.bottom <= g.anchorTop + 1 : g.top >= g.anchorBottom - 1, msg);
                if (modal) {
                  assert(g.top >= g.dialogTop - 1 && g.bottom <= g.dialogBottom + 1, msg);
                  if (g.footerTop > g.anchorTop) assert(g.bottom <= g.footerTop + 1, msg);
                }
                if (width === 440 && modal && !multiple && style === 'fluent')
                  await page.screenshot({ path: path.join(out, 'dropdown-mobile-440.png') });
                await page.locator('ul.dropdown').evaluate(u => { u.scrollTop = 100; });
                assert(await page.locator('ul.dropdown').evaluate(u => u.scrollTop > 0), msg);
              } else {
                assert(!g.managed, msg);
              }
              await page.evaluate(() => {
                const w = document.getElementById('widget'), u = w.querySelector('ul.dropdown');
                w.querySelector('.preview').remove();
                w.removeAttribute('open'); u.classList.remove('dropdown'); u.removeAttribute('style');
              });
              await page.waitForFunction(() => !document.querySelector('#widget > ul').hasAttribute('data-nf-mobile-menu'));
              const after = await page.locator('#widget').boundingBox();
              if (width < 899) assert.equal(await page.locator('#widget > ul > li:visible').count(), 1, 'closed anchor after cleanup');
              assert(Math.abs(closed.width - after.width) <= 1, msg);
            } finally { await page.close(); }
          }
        }
      }
    }
    // A native mobile page may open a long list upward into the fixed brand
    // header. Geometry alone is not enough: the first row must win hit tests.
    for (const dark of [false, true]) for (const multiple of [false, true]) {
      const page = await browser.newPage({ viewport: {width:320,height:667}, isMobile:true, hasTouch:true });
      try {
        await page.setContent(fixture(false, multiple, 'fluent', dark).replace('<body>', '<body class="nf-app"><header style="position:fixed;left:0;right:0;top:0;height:52px;z-index:99999;background:#344"><a class="brand">OpenWrt</a></header>'));
        await page.addStyleTag({content:'#maincontent{padding-top:340px!important}'});
        await page.addScriptTag({content:js+'\ninitMobileDropdowns();'});
        await open(page);
        await page.waitForFunction(()=>document.querySelector('ul.dropdown').hasAttribute('data-nf-mobile-menu'));
        await page.waitForTimeout(180);
        const g = await geometry(page);
        assert(g.up && g.top >= 56-1 && g.hit && g.bottom <= g.anchorTop+1, JSON.stringify({dark,multiple,g}));
      } finally { await page.close(); }
    }
    await require('./smoke-dropdown-stacking')(browser);
    console.log('Mobile LuCI dropdown layout regression passed');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
