// SPDX-License-Identifier: Apache-2.0
// Only this deliberately small allowlist may be embedded in the public login page.
// This file is NOT part of the browser preference timestamp/synchronization protocol.
'use strict';

import * as fs from 'fs';

const PATH = '/etc/nightfall-login-page.json';
const LIMIT = 4096;
const MAX_REV = 2147483647;
const zones = ['local','UTC','Europe/Moscow','Europe/London','Europe/Paris','Asia/Yekaterinburg','Asia/Tokyo','America/New_York'];
const cells = ['net','speed','test','up','fw','temp','cpu','mem','clients','none'];
const enums = {
	style: ['stock','fluent','mac','material','gnome'], layout: ['stock','wide','compact'], position: ['auto','left','right','top'],
	clockFace: ['stock','analog','flip','expressive','minimal','stack','segment','seconds','dual','outline'],
	clockSize: ['stock','small','large','xl'], clockAccent: ['theme','cool','warm'], hourFormat: ['locale','24','12'],
	clockZone1: zones, clockZone2: zones, cardFace: ['stock','capsule','circle','gauge','list','organic','strip','vertical','colors','asymmetric'],
	loginBg: ['mica','flat','aurora','waves','tod','rain','sunset','mountains','city','vicecoast','space','lava','cyber','rainglass','forest','fogmount','underwater','photo'],
	loginSeason: ['off','seasonal','winter','spring','summer','autumn'],
	constKind: ['off','net','bubbles','meteors','rain','sparks','matrix','petals','ripples','orbits','confetti']
};
const bools = ['calendar','loginClock','loginInfo','constLogin','noEffects','soft'];
const ints = { intensity: 150, photoDim: 80, photoBlur: 20 };
const caps = { title: 40, welcome: 70 };

function plainText(v, cap) {
	if (type(v) != 'string' || length(v) > cap * 4) return false;
	let chars = 0;
	for (let i = 0; i < length(v); i++) {
		let b = ord(v, i);
		if (b < 32 || b == 127) return false;
		if (b < 128 || b >= 192) chars++;
	}
	return chars <= cap;
}

function valid(k, v, patch) {
	// An explicit null in a patch removes ONLY that allowed key; it never
	// inserts a global default or changes any preference in nightfall-prefs.json.
	let remove = (patch && v === null);
	if (exists(enums,k)) return remove || (type(v) == 'string' && index(enums[k],v) >= 0);
	if (index(bools,k) >= 0) return remove || type(v) == 'bool';
	if (exists(ints,k)) return remove || (type(v) == 'int' && v >= 0 && v <= ints[k]);
	if (exists(caps,k)) return remove || plainText(v, caps[k]);
	if (k != 'loginCells') return false;
	if (remove) return true;
	if (type(v) != 'array' || length(v) != 3) return false;
	for (let c in v) if (type(c) != 'string' || index(cells,c) < 0) return false;
	return true;
}

function clean(p, patch) {
	if (type(p) != 'object' || length(keys(p)) > 32) return null;
	let out = {};
	for (let k, v in p) {
		if (!valid(k, v, patch)) return null;
		out[k] = v;
	}
	return out;
}

function failure(why) { return { ok:false, error:why }; }

// Optional path is for the verified installer's offline downgrade check. No
// RPC takes a filesystem path; the public and authenticated requests always
// use the fixed private policy file above.
export function readPolicy(path) {
	path ??= PATH;
	let st = fs.lstat(path);
	if (!st) {
		// Only absence (on the stock OpenWrt libc), not permission/I/O errors,
		// admits a legacy installation without any saved administrator policy.
		return fs.error() == 'No such file or directory'
			? { ok:true, rev:0, summary:'lan', visual:{} } : failure('storage');
	}
	if (st.type != 'file' || st.size > LIMIT) return failure('storage');
	try {
		let raw = fs.readfile(path, LIMIT + 1);
		if (raw == null || length(raw) > LIMIT) return failure('storage');
		let state = json(raw);
		if (type(state) != 'object' || length(keys(state)) != 4 || state.schema !== 1 || type(state.rev) != 'int' ||
			state.rev < 1 || state.rev > MAX_REV || index(['off','lan'],state.summary) < 0)
			return failure('storage');
		let visual = clean(state.visual, false);
		if (visual == null) return failure('storage');
		return { ok:true, rev:state.rev, summary:state.summary, visual };
	} catch(e) { return failure('storage'); }
};

export function publicPolicy() {
	let p = readPolicy();
	return p.ok ? p : { rev:-1, summary:'off', visual:{} }; // Fail closed on corrupt/unreadable state.
};

function storeState(state) {
	let buf = sprintf('%J\n', state), tmp = PATH + '.new';
	if (length(buf) > LIMIT) return false;
	// Only our exclusive writer can own .new under trusted /etc. Recover from
	// interruption before rename without following a temporary symbolic link.
	let left = fs.lstat(tmp);
	if (left && (left.type != 'file' || !fs.unlink(tmp))) return false;
	let fd = fs.open(tmp, 'wxe', 0600);
	if (!fd) return false;
	let ok = fd.write(buf) == length(buf) && fd.flush();
	if (!fd.close() || !ok || !fs.rename(tmp, PATH)) { fs.unlink(tmp); return false; }
	return true;
}

export function setPolicy(args) {
	if (type(args) != 'object' || type(args.rev) != 'int' || args.rev < 0 || args.rev >= MAX_REV ||
		index(['off','lan'],args.summary) < 0) return failure('invalid');
	let patch = clean(args.visual, true);
	if (patch == null) return failure('invalid');
	// /etc is a stable inode across replacement of the actual policy file. A
	// short nonblocking advisory lock allocates no files and never stalls rpcd.
	let guard = fs.open('/etc', 're');
	if (!guard) return failure('storage');
	if (!guard.lock('xn')) { guard.close(); return failure('busy'); }
	let old = readPolicy(), ret;
	if (!old.ok) ret = old;
	else if (old.rev !== args.rev) ret = failure('stale');
	else {
		let changed = !old.rev || old.summary !== args.summary;
		for (let k, v in patch) {
			if (v === null) {
				if (exists(old.visual,k)) { delete old.visual[k]; changed = true; }
			}
			else if (!exists(old.visual,k) || sprintf('%J',old.visual[k]) != sprintf('%J',v)) {
				old.visual[k] = v;
				changed = true;
			}
		}
		if (!changed) ret = old; // A repeated Save does not write the flash.
		else {
			let next = { schema:1, rev:old.rev + 1, summary:args.summary, visual:old.visual };
			ret = storeState(next) ? { ok:true, rev:next.rev, summary:next.summary, visual:next.visual } : failure('storage');
		}
	}
	guard.close();
	return ret;
};
