'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const part = name => fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/modules', name + '.js.part'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
const key = 'nightfall-prefs-v1', time = 'nightfall-prefs-t';
const logo = 'nightfall-logo-v1', photo = 'nightfall-photo-v1';
const image = value => 'data:image/webp;base64,' + value;
const reply = (data, status = 200) => ({ status, ok: status === 200, json: async () => data });

function browser(request, initial = {}) {
    const data = new Map(Object.entries(initial)), listeners = {}, styles = new Map(), writes = [];
    const root = {
        setAttribute() {}, removeAttribute() {}, hasAttribute: () => false,
        style: { setProperty: (k, v) => styles.set(k, v), removeProperty: k => styles.delete(k) }
    };
    const window = {
        localStorage: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) },
        addEventListener: (k, fn) => { const before = listeners[k]; listeners[k] = before ? ((...a) => { before(...a); fn(...a); }) : fn; },
        setTimeout: fn => fn(), setInterval() {}, L: { env: { sessionid: 'test' } },
        async fetch(url, opts) {
            if (opts.method === 'POST') {
                writes.push(JSON.parse(opts.body).params[3].params);
                return reply({ result: [0, { stdout: '{"ok":true}' }] });
            }
            return request(url.split('?')[0].split('/').pop());
        }
    };
    const ctx = vm.createContext({
        document: { documentElement: root, addEventListener() {}, querySelector: () => null },
        window, setTimeout() {}, clearTimeout() {}, loadVer() {}, refreshPanel() {}
    });
    const source = require('./test-theme-core')();
    const api = vm.runInContext(source + '\nreturn { pull, load, save, prefs }; })();', ctx);
    return { ...api, listeners, data, styles, writes };
}

async function sync() {
    const local = { [key]: '{"mode":"dark"}', [time]: '10' };
    for (const response of [reply(null, 404), reply(null, 503), reply({ t: 12, p: [] }),
        reply({ t: 12, p: { mode: 'unknown' } }), reply({}), null]) {
        const b = browser(() => { if (!response) throw Error('offline'); return response; }, local);
        assert.equal(await b.pull(true), false);
        if (response?.status !== 404) assert.equal(await b.pull(), false);
        assert.equal(b.data.get(key), local[key]);
        assert.equal(b.writes.length, 0, 'a failed read must not upload settings');
    }
    const empty = browser(() => reply(null, 404), local);
    await empty.pull();
    assert.equal(empty.writes[0][0], 'prefs-set', 'automatic initial sync still works');
    const newer = browser(() => reply({ t: 20, p: { mode: 'light', snowPile: 60 } }), local);
    assert.equal(await newer.pull(), true);
    assert.equal(newer.load().mode, 'light');
    assert.equal(newer.load().snowPile, 90);
    assert.equal(newer.data.get(time), '20');
    let release;
    const changing = browser(() => new Promise(resolve => { release = resolve; }), local);
    const pending = changing.pull(true);
    changing.save();
    release(reply({ t: 20, p: { mode: 'light' } }));
    assert.equal(await pending, false);
    assert.equal(changing.load().mode, 'dark');
    const fresh = browser(() => reply(null, 404));
    fresh.prefs.snowPile = 65;
    fresh.save();
    assert.equal(fresh.load().snowPile, 65);
    assert.equal(browser(() => {}, { [key]: '{"snowPile":150}' }).load().snowPile, 150);
}

async function login() {
    let releasePrefs, releaseLogo;
    const b = browser(file => {
        if (file === 'prefs.json') return new Promise(resolve => { releasePrefs = resolve; });
        if (file === 'logo.json') return new Promise(resolve => { releaseLogo = resolve; });
        if (file === 'bg.json') return reply({ d: image('BBBB') });
        throw Error(file);
    }, { [photo]: image('AAAA') });
    b.listeners.load();
    await flush(); // Router preferences arrive after all startup timers.
    releasePrefs(reply({ t: 20, p: { loginBg: 'photo', loginLogo: true } }));
    await flush();
    assert.equal(b.styles.get('--nf-photo'), 'url("' + image('BBBB') + '")');
    b.data.set(logo, image('CCCC'));
    b.listeners.storage({ key: logo });
    releaseLogo(reply({ d: image('DDDD') }));
    await flush();
    assert.equal(b.data.get(logo), image('CCCC'));
    assert.equal(b.styles.get('--nf-logo'), 'url("' + image('CCCC') + '")');
}

async function weather() {
    const prefs = { bg: 'weather', wxLat: '50', wxLon: '10' }, pending = [];
    let cache = JSON.stringify({ k: 'fog', t: Date.now(), la: 50, lo: 10 }), shown;
    const ctx = vm.createContext({ prefs, systemView: () => prefs, systemPaused: false, setInterval: () => 1,
        root: { setAttribute(k,v) { if (k === 'data-nf-wx') shown = v; } },
        window: {
            sessionStorage: { getItem: () => cache, setItem: (k,v) => { cache = v; } },
            fetch: () => new Promise(resolve => pending.push(resolve))
        }
    });
    const source = part('theme/appearance-weather');
    const update = vm.runInContext(source.slice(source.indexOf('var wxCode'), source.indexOf('function applyLook()')) + '\nskyUpdate', ctx);
    update();
    assert.equal(shown, 'fog');
    assert.equal(pending.length, 0);
    prefs.wxLat = '51'; update(); update();
    assert.notEqual(shown, 'fog');
    assert.equal(pending.length, 1);
    prefs.wxLat = '52'; update();
    pending[1](reply({ current: { weather_code: 71, is_day: 1 } }));
    await flush();
    pending[0](reply({ current: { weather_code: 61, is_day: 1 } }));
    await flush();
    assert.equal(shown, 'snow');
    assert.equal(JSON.parse(cache).la, 52);
}

async function overview() {
    const S = {stamps:{}}, ctx = vm.createContext({ S, HIST: 'history', fs: {} });
    const source = part('overview/sampling');
    const read = vm.runInContext(source.slice(source.indexOf('function history()'), source.indexOf('function seed()')) + '\nhistory', ctx);
    const row = { now: 100, last: [[99,0,0,0,0,0,4,30,7]], info: { started: 1 } };
    for (const bad of [null, 'invalid', '{}', JSON.stringify({ ...row, now: 300, active: [['wan']] })]) {
        ctx.fs.exec = async () => ({ stdout: JSON.stringify(row) });
        await read();
        assert.deepEqual([S.net,S.gw,S.loss,S.online], [30,4,7,true]);
        ctx.fs.exec = async () => { if (bad === null) throw Error('offline'); return { stdout: bad }; };
        await read();
        assert.deepEqual([S.net,S.gw,S.loss,S.online], [null,null,null,null]);
    }
}

(async () => {
    await sync();
    await login();
    await weather();
    await overview();
    console.log('Theme preferences, login images and overview recovery passed');
})().catch(err => { console.error(err); process.exitCode = 1; });
