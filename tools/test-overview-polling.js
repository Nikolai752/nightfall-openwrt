'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const part = name => fs.readFileSync(path.join(__dirname, '../luci-theme-nightfall/modules/overview', name + '.js.part'), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

async function test(initial, expected) {
    const timers = [], calls = [];
    const ctx = vm.createContext({
        document: { hidden: false, documentElement: { getAttribute: () => ' cli sig day ' } },
        window: {
            getComputedStyle: () => ({ display: 'block' }),
            setInterval: (fn, ms) => timers.push({ fn, ms })
        },
        MutationObserver: class { observe() {} },
        callIfaces: async () => ({}), ingest() {}, render() {},
        strip: {}, R: { tgRow: {} }, S: {stamps:{}}, SHARED: {},
        studio:{get(){},refreshAge(){},destroy(){}}, openQr(){},openBoard(){},
        EVERY: 3000, ALERTS_EVERY: 5, STATS: 'stats', HIST: 'history', NOTIFYBIN: 'telegram',
        fs: { async exec(cmd, args) {
            calls.push(args[0] || cmd);
            if (args[0] !== 'alerts') return { stdout: '{}' };
            if (initial === 'error') throw Error('unavailable');
            if (initial === 'invalid') return { stdout: 'x' };
            return { stdout: JSON.stringify({ info: { started: 1 }, now: 100, last: [[initial]] }) };
        } }
    });
    vm.runInContext(part('polling'), ctx);
    // sampling closes the liveStrip function, whose DOM setup is stubbed here.
    const live = vm.runInContext('function liveStrip() {\n' + part('sampling') + '\nliveStrip()', ctx);
    live.start();
    await flush();
    const count = key => calls.filter(k => k === key).length;
    assert.equal(count('alerts'), expected);
    assert.equal(count('stats'), 1);
    assert.equal(timers.length, 1);
    ctx.document.hidden = true;
    timers[0].fn();
    await flush();
    assert.equal(count('stats'), 1);
    ctx.document.hidden = false;
    for (let i = 0; i < 5; i++) { timers[0].fn(); await flush(); }
    assert.equal(count('alerts'), expected + 1);
    assert.equal(count('stats'), 6);
    let release;
    ctx.fs.exec = () => new Promise(resolve => { release = resolve; });
    const first = ctx.fineHistory();
    assert.equal(first, ctx.fineHistory());
    release({});
    await first;
    ctx.fs.exec = async () => { throw Error('unavailable'); };
    await assert.rejects(ctx.fineHistory());
    let inFlight = 0;
    ctx.fs.exec = () => new Promise(resolve => { inFlight++; release = resolve; });
    const next = ctx.fineHistory();
    release({});
    await next;
    inFlight = 0;
    const pending = timers[0].fn();
    timers[0].fn();
    assert.equal(inFlight, 1);
    release({ stdout: '{}' });
    await pending;
    const resumed = timers[0].fn();
    assert.equal(inFlight, 2);
    release({ stdout: '{}' });
    await resumed;

    const flags = [];
    const start = ctx.cardStarter(force => flags.push(force), 20000, () => flags.push(true));
    start();
    start();
    assert.equal(timers.length, 2);
    assert.equal(timers[1].ms, 20000);
    timers[1].fn();
    assert.deepEqual(flags, [true, undefined]);
}
async function reboot(mode) {
    const source = part('quick-actions');
    const wait = source.slice(source.indexOf('async function waitBack'), source.indexOf('const wifi = action'));
    let now = 0, calls = 0, reloads = 0, timeout;
    const note = {};
    const ctx = {
        note, tr: s => s, Date: { now: () => now }, AbortController,
        window: {
            location: { reload() { reloads++; } },
            setTimeout(fn, delay) {
                if (delay === 3000) { now += delay; fn(); }
                else timeout = () => { now += delay; fn(); };
                return 1;
            },
            clearTimeout() { timeout = null; }
        },
        fetch: async (url, opts) => {
            calls++;
            if (mode === 'stuck') { timeout(); assert.ok(opts.signal.aborted); throw Error('timeout'); }
            if (mode === 'offline' && calls === 1) throw Error('offline');
            return { ok: mode !== 'http' || calls > 1 };
        }
    };
    await vm.runInNewContext(wait + '\nwaitBack()', ctx);
    assert.equal(timeout, null);
    if (mode === 'offline' || mode === 'http') {
        assert.equal(calls, 2);
        assert.equal(reloads, 1);
    } else {
        assert.equal(reloads, 0);
        assert.match(note.textContent, /вручную/);
        assert.ok(now >= 180000 && calls <= 60);
    }
}
(async () => {
    for (const mode of ['offline', 'http', 'ok', 'stuck']) await reboot(mode);
    await test(99, 1);
    await test(1, 2);
    await test('error', 2);
    await test('invalid', 2);
    console.log('Overview polling passed');
})().catch(err => { console.error(err); process.exitCode = 1; });
