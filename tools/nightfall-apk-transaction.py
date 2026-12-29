#!/usr/bin/env python3
"""Atomic APK transitions for an EXCLUSIVELY OWNED, UNMOUNTED, SYNTHETIC Linux
fixture. Never install this host-side qualification tool on a running router.
The old target is not opened for writing by apk; a single RENAME_EXCHANGE
publishes the tested shadow. The independent recovery tree is never exported.
"""
import argparse
import ctypes
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import tempfile

TOOL = Path(__file__).resolve().with_name('nightfall-apk-prepare.sh')
MARK = '.nightfall-offline-fixture'
TOKEN = b'NIGHTFALL_DISPOSABLE_ROOT_V1\n'
ARCH = 'aarch64_cortex-a53'
MAX_FILES = 40000
MAX_BYTES = 256 << 20
RESERVE = 16 << 20
CORE = {'luci-theme-nightfall', 'luci-app-nightfall-monitor', 'nightfall-dns-observer'}
OPTIONAL = {'luci-i18n-nightfall-zh-cn', 'luci-i18n-nightfall-monitor-zh-cn'}
LINKS = {
    'www/luci-static/nightfall-dark': 'nightfall',
    'www/luci-static/nightfall-light': 'nightfall',
    'usr/share/ucode/luci/template/themes/nightfall-dark': 'nightfall',
    'usr/share/ucode/luci/template/themes/nightfall-light': 'nightfall',
    **{'www/luci-static/nightfall/' + k + '.json': '/etc/nightfall-' + k + '.json'
       for k in ('bg', 'logo', 'prefs')},
}
DB_FILES = {'world', 'installed', 'scripts.tar', 'scripts.tar.gz', 'triggers', 'lock'}


class Refused(Exception):
    pass


def need(test, message):
    if not test:
        raise Refused(message)


def digest(path):
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(262144), b''):
            h.update(chunk)
    return h.hexdigest()


def stamp(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def fsync(path, directory=False):
    fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | (os.O_DIRECTORY if directory else 0))
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def lexpath(arg):
    p = Path(arg)
    need(p.is_absolute() and p == p.resolve() and p != Path('/'), 'canonical non-root path required')
    return p


def private(p):
    s = p.lstat()
    need(stat.S_ISDIR(s.st_mode) and stat.S_IMODE(s.st_mode) == 0o700 and s.st_uid == os.geteuid(),
         'directory must be private, owner-only (0700)')


def mounts_excluded(*paths):
    # st_dev alone does not detect same-filesystem bind mounts.
    for entry in Path('/proc/self/mountinfo').read_text().splitlines():
        p = Path(re.sub(r'\\([0-7]{3})', lambda m: chr(int(m[1], 8)), entry.split()[4]))
        need(not any(p == q or q in p.parents for q in paths), 'mounted tree, not an offline fixture')


def inventory(root, sync=False):
    """Fingerprint without following links. Reject objects we cannot copy exactly.
    Use relative paths exclusively; journal stores the final digest, never names.
    """
    rows, total = {}, 0
    device = root.lstat().st_dev

    def visit(path, key):
        nonlocal total
        s = path.lstat()
        need(s.st_dev == device, 'cross-filesystem fixture')
        need(s.st_uid == os.geteuid() and s.st_gid == os.getegid(), 'unsupported owner/group in fixture')
        need(len(rows) < MAX_FILES and not os.listxattr(path, follow_symlinks=False),
             'fixture size or extended attributes outside tested scope')
        mode = stat.S_IMODE(s.st_mode)
        if stat.S_ISDIR(s.st_mode):
            rows[key] = ('d', mode, s.st_uid, s.st_gid)
            for child in path.iterdir():
                visit(child, child.name if not key else key + '/' + child.name)
            if sync:
                fsync(path, True)
        elif stat.S_ISREG(s.st_mode):
            total += s.st_size
            need(s.st_nlink == 1 and total <= MAX_BYTES, 'hard links or oversized fixture refused')
            rows[key] = ('f', mode, s.st_uid, s.st_gid, s.st_size, digest(path))
            if sync:
                fsync(path)
        else:
            need(stat.S_ISLNK(s.st_mode) and os.readlink(path) == LINKS.get(key),
                 'unexpected link or special file in fixture')
            rows[key] = ('l', mode, s.st_uid, s.st_gid, os.readlink(path))

    visit(root, '')
    return rows, total


def manifest(kit):
    def staged_file(path):
        st = path.lstat()
        need(stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and st.st_uid == os.geteuid()
             and not stat.S_IMODE(st.st_mode) & 0o022 and path.resolve() == path,
             'invalid or missing staged file')
        return st

    private(kit)
    expected = {'db-before.sha256', 'installed-identities.tsv', 'original.world', 'original-targets.txt',
                'candidate-targets.txt', 'candidate-paths.tsv', 'signed-abi.txt', 'original-mode',
                'original-versions.txt', 'simulate.txt', 'space.txt', 'original-solver.txt',
                'original-closure.txt', 'candidate-sizes.txt',
                'candidate/packages.adb', 'originals/packages.adb', 'candidate-keys/candidate.pem'}
    for d in ('candidate', 'originals', 'original-keys', 'candidate-keys'):
        directory = kit / d
        private(directory)
        names = {f.name for f in directory.iterdir()}
        if d in ('candidate', 'originals'):
            need('packages.adb' in names and any(n.endswith('.apk') for n in names)
                 and all(n == 'packages.adb' or re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9+._~-]*\.apk', n)
                         for n in names), 'invalid or missing staged file')
        elif d == 'candidate-keys':
            need(names == {'candidate.pem'}, 'unexpected staged candidate trust key')
        else:
            need(1 <= len(names) <= 16 and names == {f'key-{i}.pem' for i in range(1, len(names)+1)},
                 'invalid staged original trust key set')
        expected.update(d + '/' + n for n in names)
    sums = {}
    raw = kit / 'kit.sha256'
    need(staged_file(raw).st_size <= 2 << 20, 'unsafe kit manifest')
    content = raw.read_bytes()
    need(len(content) <= 2 << 20, 'unsafe kit manifest')
    for line in content.decode('ascii').splitlines():
        m = re.fullmatch(r'([a-f0-9]{64})  ([A-Za-z0-9+._~/-]+)', line)
        need(m and m[2] not in sums, 'invalid kit digest entry')
        need(m[2] in expected, 'invalid or missing staged file')
        path = kit / m[2]
        need(path.exists(), 'invalid or missing staged file')
        staged_file(path)
        need(digest(path) == m[1], 'staged kit digest mismatch')
        sums[m[2]] = m[1]
    need(expected == sums.keys(), 'incomplete kit manifest')
    return sums, hashlib.sha256(content).hexdigest()


def run(cmd, label):
    proc = subprocess.run([str(x) for x in cmd], stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          env=dict(os.environ, LC_ALL='C'), timeout=600)
    # Never print a user's private configuration or disclose file contents.
    need(proc.returncode == 0 and b'ERROR:' not in proc.stderr, label)
    return proc.stdout


def db_state(root):
    paths = [root / name / 'apk/db/installed' for name in ('lib', 'usr/lib')]
    found = [p for p in paths if p.is_file()]
    need(len(found) == 1 and found[0].resolve() == found[0], 'ambiguous installed APK database')
    result = {}
    for rec in found[0].read_text().strip().split('\n\n'):
        fields = {}
        for v in rec.splitlines():
            if v[:2] in ('P:', 'V:', 'A:', 'C:', 's:'):
                need(v[0] not in fields, 'duplicate APK identity field')
                fields[v[0]] = v[2:]
        need(set('PVAC') <= fields.keys() and fields['P'] not in result, 'invalid APK identity')
        need(not fields.get('s'), 'broken package in installed database')
        result[fields['P']] = (fields['V'], fields['A'], fields['C'])
    return result, found[0]


def check_anchors(args, kit, root, state):
    need(args.candidate_key and args.original_keys, 'independent trust anchors required for apply')
    paths = [lexpath(args.candidate_key), lexpath(args.original_keys)]
    for p in paths:
        need(not any(p == q or q in p.parents for q in (kit, root, state)),
             'provide trust anchors independent of the staged kit')
    need(paths[0].is_file() and paths[1].is_dir(), 'trust anchors unavailable')

    def read_public_key(path, dir_fd=None):
        # Read each key once from a non-following descriptor. Reject all
        # unexpected directory entries instead of silently omitting them.
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=dir_fd)
        with os.fdopen(fd, 'rb') as f:
            st = os.fstat(f.fileno())
            need(stat.S_ISREG(st.st_mode) and st.st_nlink == 1 and 0 < st.st_size <= 65536
                 and not stat.S_IMODE(st.st_mode) & 0o022, 'invalid independent trust key')
            data = f.read(65537)
            need(len(data) == st.st_size and re.fullmatch(
                rb'-----BEGIN (RSA PUBLIC KEY|PUBLIC KEY)-----\n(?:[A-Za-z0-9+/=]+\n)+-----END \1-----\n?', data),
                'independent public PEM key required')
            return data

    candidate = read_public_key(paths[0])
    fd = os.open(paths[1], os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        need(not stat.S_IMODE(os.fstat(fd).st_mode) & 0o022, 'unsafe independent original key directory')
        names = sorted(os.listdir(fd))
        need(1 <= len(names) <= 16 and all(re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', n) for n in names),
             'invalid independent original key set')
        originals = tuple(read_public_key(n, dir_fd=fd) for n in names)
        need(sorted(os.listdir(fd)) == names, 'independent original key set changed')
    finally:
        os.close(fd)
    return candidate, originals


def anchor_hashes(anchors):
    candidate, originals = anchors
    return hashlib.sha256(candidate).hexdigest(), sorted(hashlib.sha256(k).hexdigest() for k in originals)


def match_anchors(anchors, sums):
    candidate, originals = anchor_hashes(anchors)
    need(candidate == sums['candidate-keys/candidate.pem'], 'candidate trust anchor mismatch')
    need(originals == sorted(h for k, h in sums.items() if k.startswith('original-keys/')),
         'original trust anchor mismatch')


def compare_data(old, new, allowed):
    dirs = {str(d) for f in allowed for d in Path(f).parents}
    for path in old.keys() | new.keys():
        if old.get(path) == new.get(path) or path in allowed:
            continue
        if path in dirs and path not in old and new[path][0] == 'd':
            continue
        raise Refused('APK would change data outside the verified package payload/database')


def prepare_shadow(r, kit, stage, slot, before, inp, kit_hash, anchors):
    # Rebuild the security decision, not just an unsigned checksum list. This
    # verifies both signed indexes and ABI, all scoped payloads/owners, world,
    # exact native original identities/closure, and a fresh solver run.
    need(manifest(kit) == (inp, kit_hash), 'plan changed before re-verification')
    match_anchors(anchors, inp)
    targets = {}
    for l in (kit / 'candidate-targets.txt').read_text().splitlines():
        m = re.fullmatch(r'([A-Za-z0-9-]+)=([0-9][A-Za-z0-9._~-]+)', l)
        need(m and m[1] not in targets, 'invalid candidate constraint')
        targets[m[1]] = m[2]
    need(CORE <= targets.keys() <= CORE | OPTIONAL, 'unsupported target set')
    installed, db = db_state(r)
    oldworld = (r / 'etc/apk/world').read_text().splitlines()
    known = {(str(db), digest(db)), (str(r / 'etc/apk/world'), digest(r / 'etc/apk/world'))}
    need(set((l[66:], l[:64]) for l in (kit / 'db-before.sha256').read_text().splitlines()) == known,
         'wrong root or installed database/world changed after prepare')
    with tempfile.TemporaryDirectory(dir=stage, prefix='verify-') as name:
        tmp = Path(name)
        fresh = tmp / 'verified'
        # Use the exact validated bytes, not another read of the caller's
        # mutable external paths. Staging is private and the snapshots are
        # public keys only; fresh preparation copies and independently checks them.
        snapshot_candidate = tmp / 'candidate.pem'
        snapshot_candidate.write_bytes(anchors[0])
        snapshot_originals = tmp / 'original-keys'
        snapshot_originals.mkdir(mode=0o700)
        for i, key in enumerate(anchors[1], 1):
            (snapshot_originals / f'key-{i:02}.pem').write_bytes(key)
        run(['sh', TOOL, '--root', r, '--candidate', kit / 'candidate', '--candidate-key', snapshot_candidate,
             '--originals', kit / 'originals', '--original-keys', snapshot_originals,
             '--version', targets['luci-theme-nightfall'], '--output', fresh], 'native re-preparation refused')
        checked, _ = manifest(fresh)
        match_anchors(anchors, checked)
        # Compare authoritative fields. Simulate logs can name the temporary
        # directory, and key file ordering is not a trusted protocol.
        for f in ('candidate-targets.txt', 'candidate-paths.tsv', 'installed-identities.tsv',
                  'original.world', 'original-targets.txt', 'original-versions.txt',
                  'original-mode', 'signed-abi.txt', 'db-before.sha256', 'original-closure.txt',
                  'candidate-sizes.txt'):
            need(inp[f] == checked[f], 'plan differs after independent verification')
        for d in ('candidate/', 'originals/'):
            need({k:v for k,v in inp.items() if k.startswith(d)} ==
                 {k:v for k,v in checked.items() if k.startswith(d)}, 're-verified artifact set changed')
        cmd = ['apk', '--root', slot, '--root-tmpfs=no', '--arch', ARCH, '--repositories-file', '/dev/null',
               '--no-network', '--no-cache', '--no-logfile', '--keys-dir', fresh / 'candidate-keys',
               '--repository', 'file://' + str(fresh / 'candidate/packages.adb')]
        allowed = {p.split('|', 1)[1] for p in (fresh / 'candidate-paths.tsv').read_text().splitlines()}
        for p in targets:
            allowed.update((fresh / ('paths.' + p)).read_text().splitlines())
        allowed.update(str(db.relative_to(r).parent / k) for k in DB_FILES - {'world'})
        allowed.add('etc/apk/world')
        # All apk writes stay in a private shadow, scripts and triggers disabled:
        # native OpenWrt hooks are qualified separately; never pretend this
        # operation tests runtime services.
        files = [fresh / 'candidate' / (p + '-' + v + '.apk') for p, v in targets.items()]
        run(cmd + ['--no-scripts', 'add', '--no-chown', *files], 'native shadow APK transaction failed')
        point('shadow-mutated')
        after, _ = db_state(slot)
        need(installed.keys() == after.keys() and
             all(installed[p] == after[p] for p in installed.keys() - targets.keys()),
             'installed set or unrelated native package identities changed')
        world = (slot / 'etc/apk/world').read_text().splitlines()
        def target(line):
            return re.split(r'[=@<>~]', line, maxsplit=1)[0] in targets
        need(sorted(x for x in oldworld if not target(x)) == sorted(x for x in world if not target(x)),
             'unrelated world entries changed')
        need(sorted(x for x in world if target(x)) == sorted(p + '><' + after[p][2] for p in targets),
             'candidate world not pinned to exact installed identities')
        # Actual installed bytes must equal the individually signed payload;
        # name/version or the new world alone is not proof of installation.
        for p, v in targets.items():
            need(after[p][:2] == (v, ARCH if p == 'nightfall-dns-observer' else 'noarch'),
                 'unexpected installed version/architecture')
            extracted = tmp / ('x-' + p)
            extracted.mkdir()
            apkfile = fresh / 'candidate' / (p + '-' + v + '.apk')
            run(['apk', '--keys-dir', fresh / 'candidate-keys', 'extract', '--no-chown',
                 '--destination', extracted, apkfile], 'signed payload comparison failed')
            expected, _ = inventory(extracted)
            for rel, row in expected.items():
                if row[0] != 'd':
                    dest = slot / rel
                    need(all(not a.is_symlink() for a in dest.parents if slot in a.parents), 'unexpected payload redirection')
                    s = dest.lstat()
                    if row[0] == 'f':
                        need(stat.S_ISREG(s.st_mode) and stat.S_IMODE(s.st_mode) == row[1] and digest(dest) == row[-1],
                             'installed file differs from signed candidate')
                    else:
                        need(stat.S_ISLNK(s.st_mode) and os.readlink(dest) == row[-1], 'installed link differs from candidate')
        final, _ = inventory(slot, sync=True)
        compare_data(before, final, allowed)
        return stamp(final)


def point(name):
    # Only reached after require_fixture() on a disposable, unmounted tree.
    if os.environ.get('NF_TRANSACTION_TEST_STOP_AT') == name:
        os._exit(75)


def set_journal(state, j, phase):
    j['phase'] = phase
    fd, temp = tempfile.mkstemp(prefix='journal-', dir=state)
    try:
        with os.fdopen(fd, 'w', encoding='ascii') as f:
            json.dump(j, f, sort_keys=True)
            f.flush()
            os.fsync(f.fileno())
        os.replace(temp, state / 'journal.json')
        fsync(state, True)
    finally:
        if os.path.exists(temp):
            os.unlink(temp)


def pair(path):
    s = path.lstat()
    need(stat.S_ISDIR(s.st_mode), 'expected a fixture directory')
    return [s.st_dev, s.st_ino]


def lock(path, create=False):
    flags = os.O_CLOEXEC | os.O_NOFOLLOW | (os.O_RDWR | os.O_CREAT if create else os.O_RDONLY)
    fd = os.open(path, flags, 0o600)
    try:
        s = os.fstat(fd)
        need(stat.S_ISREG(s.st_mode) and s.st_nlink == 1 and s.st_uid == os.geteuid(), 'invalid lock file')
        need(not create or stat.S_IMODE(s.st_mode) == 0o600, 'non-private controller lock')
        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BaseException:
        os.close(fd)
        raise
    return fd


def exchange(a, b):
    mounts_excluded(a, b)
    fn = getattr(ctypes.CDLL(None, use_errno=True), 'renameat2', None)
    need(fn is not None, 'atomic directory exchange unavailable; no non-atomic fallback')
    fn.argtypes = [ctypes.c_int, ctypes.c_char_p, ctypes.c_int, ctypes.c_char_p, ctypes.c_uint]
    if fn(-100, os.fsencode(a), -100, os.fsencode(b), 2) != 0:
        raise Refused('filesystem cannot exchange the fixture directories atomically')
    fsync(a.parent, True)
    fsync(b.parent, True)


def require_fixture(r):
    marker = r / MARK
    need(marker.is_file() and not marker.is_symlink() and marker.stat().st_nlink == 1
         and marker.stat().st_size == len(TOKEN) and marker.read_bytes() == TOKEN,
         'explicit disposable fixture marker required')
    need(not (r / 'proc/self').exists() and not (r / 'sys/class').exists(),
         'running system is not a disposable fixture')
    # apk opens its regular native lock through this path; no symlink redirects.
    apklock = r / 'lib/apk/db/lock'
    need(apklock.resolve() == apklock and apklock.is_file(), 'native APK database lock unavailable')


def execute(args):
    os.umask(0o077)
    need(not Path('/etc/openwrt_release').exists(), 'host qualification only; running OpenWrt refused')
    r, kit = lexpath(args.root), lexpath(args.kit)
    private(r.parent)
    need(kit.parent == r.parent and kit != r and re.fullmatch(r'[A-Za-z0-9._-]+', r.name),
         'fixture and kit must be distinct siblings in a private directory')
    state = r.parent / ('.' + r.name + '.nightfall-transaction')
    need(kit != state and sys.platform == 'linux', 'unsupported target or recovery location')
    mounts_excluded(r, state, kit)
    require_fixture(r)
    if not state.exists():
        if args.action == 'status':
            return 'not_started'
        need(args.action == 'apply', 'no transaction to roll back')
        state.mkdir(mode=0o700, exist_ok=True)
        fsync(r.parent, True)
    private(state)
    locks = [lock(state / 'controller.lock', create=True)]
    try:
        # Keep the native input db locked across validation, preparation and
        # exchange. In the sterile fixture there are no services/external
        # writers; a live router would need a different quiescing protocol.
        locks.append(lock(r / 'lib/apk/db/lock'))
        slot, jp = state / 'slot', state / 'journal.json'
        # A first ever journal may have been interrupted before rename. These
        # are private controller temporaries, not candidate recovery records.
        for residue in state.glob('journal-*'):
            rs = residue.lstat()
            need(re.fullmatch(r'journal-[a-zA-Z0-9_-]{8}', residue.name) and stat.S_ISREG(rs.st_mode)
                 and rs.st_nlink == 1 and rs.st_uid == os.geteuid() and stat.S_IMODE(rs.st_mode) == 0o600,
                 'unrecognized journal fragment')
            residue.unlink()
        fsync(state, True)
        if jp.exists():
            need(jp.resolve() == jp and jp.is_file() and jp.stat().st_size < 4096,
                 'invalid recovery journal')
            j = json.loads(jp.read_text())
            need(isinstance(j, dict) and j.get('v') == 1 and j.get('root') == str(r)
                 and j.get('kit') == str(kit) and j.get('phase') in
                 ('building','rolled_back','prepared','applied','restoring'), 'journal binding mismatch')
            def sig_ok(k):
                return isinstance(j.get(k), str) and re.fullmatch(r'[a-f0-9]{64}', j[k])
            def id_ok(k):
                i = j.get(k)
                return isinstance(i, list) and len(i) == 2 and all(type(x) is int and x >= 0 for x in i)
            need(id_ok('old_id') and sig_ok('old_sig'), 'incomplete recovery journal')
            if j['phase'] != 'building':
                need(id_ok('new_id') and all(sig_ok(k) for k in ('new_sig', 'kit_digest', 'candidate_key'))
                     and isinstance(j.get('original_keys'), list) and 1 <= len(j['original_keys']) <= 16 and
                     all(isinstance(k, str) and re.fullmatch(r'[a-f0-9]{64}', k) for k in j['original_keys']),
                     'incomplete verified state')
        else:
            need(args.action == 'apply' and not slot.exists() and not slot.is_symlink(),
                 'no verified recovery journal; no change')
            j = None
        if args.action == 'apply':
            private(kit)
            inp, kit_hash = manifest(kit)
            anchors = check_anchors(args, kit, r, state)
            match_anchors(anchors, inp)
        before, size = inventory(r, sync=(j is None))
        sig = stamp(before)
        if j is None:
            need(not any(x.name != 'controller.lock' for x in state.iterdir()), 'unknown recovery artifacts')
            j = {'v':1, 'root':str(r), 'kit':str(kit), 'old_id':pair(r), 'old_sig':sig}
            set_journal(state, j, 'building')
        phase = j['phase']
        if phase == 'building':
            need(pair(r) == j['old_id'] and sig == j['old_sig'], 'target changed since preparation began')
            if args.action == 'status':
                return 'building_original_unchanged'
            if args.action == 'rollback':
                return 'original_unchanged'
            # The input is still unchanged. Only discard an *unpublished*,
            # incomplete private shadow; never guess with an ambiguous journal.
            if slot.exists() or slot.is_symlink():
                pair(slot)
                mounts_excluded(slot)
                shutil.rmtree(slot)
            # Bound resource usage. Native prepare independently checks both
            # repositories and overlay; never allocate a blind whole-device copy.
            for residue in state.glob('verify-*'):
                need(re.fullmatch(r'verify-[A-Za-z0-9_-]+', residue.name) and residue.resolve() == residue,
                     'unrecognized temporary verification directory')
                private(residue)
                mounts_excluded(residue)
                shutil.rmtree(residue)
            real_need = size + sum(f.stat().st_size for f in kit.glob('*/*.apk')) * 3 + RESERVE
            need(shutil.disk_usage(state).free >= real_need, 'insufficient space for a complete private shadow')
            shutil.copytree(r, slot, symlinks=True)
            need(stamp(inventory(slot)[0]) == sig, 'original fixture could not be copied exactly')
            new = prepare_shadow(r, kit, state, slot, before, inp, kit_hash, anchors)
            need(stamp(inventory(r)[0]) == sig, 'original changed during shadow construction')
            candidate_hash, original_hashes = anchor_hashes(anchors)
            j.update(new_sig=new, new_id=pair(slot), kit_digest=kit_hash,
                     candidate_key=candidate_hash, original_keys=original_hashes)
            fsync(state, True)
            set_journal(state, j, 'prepared')
            point('prepared')
        # In both directions detect which side won even if the last operation
        # before interruption was renameat2 (prior to the final journal write).
        need(slot.is_dir() and not slot.is_symlink(), 'recovery slot missing')
        require_fixture(slot)
        locks.append(lock(slot / 'lib/apk/db/lock'))
        rid, sid = pair(r), pair(slot)
        if rid == j['old_id'] and sid == j['new_id']:
            at_new = False
        elif rid == j['new_id'] and sid == j['old_id']:
            at_new = True
        else:
            raise Refused('tree identity changed; no automatic overwrite')
        need(j['phase'] not in ('applied', 'rolled_back') or at_new == (j['phase'] == 'applied'),
             'durable journal does not match the visible tree')
        need(sig == j['new_sig' if at_new else 'old_sig'] and
             stamp(inventory(slot)[0]) == j['old_sig' if at_new else 'new_sig'],
             'tree changed since last verified state; preserve newer data, do not overwrite')
        if args.action == 'status':
            if (j['phase'], at_new) in (('applied', True), ('rolled_back', False)):
                return j['phase']
            return j['phase'] + ('_new_visible' if at_new else '_original_visible')
        if args.action == 'apply':
            current = check_anchors(args, kit, r, state)
            candidate_hash, original_hashes = anchor_hashes(current)
            need(manifest(kit) == (inp, kit_hash) and j['kit_digest'] == kit_hash
                 and j['candidate_key'] == candidate_hash and j['original_keys'] == original_hashes,
                 'trusted inputs changed after preparation')
            need(j['phase'] != 'restoring', 'interrupted rollback: finish rollback first')
            if not at_new:
                set_journal(state, j, 'prepared')
                point('prepared')
                exchange(r, slot)
                point('exchanged')
            target = 'applied'
        else:
            if at_new:
                set_journal(state, j, 'restoring')
                point('restore-prepared')
                exchange(r, slot)
                point('restore-exchanged')
            target = 'rolled_back'
        fsync(r.parent, True)
        fsync(state, True)
        set_journal(state, j, target)
        return target
    finally:
        for fd in reversed(locks):
            os.close(fd)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('apply', 'rollback', 'status'))
    parser.add_argument('--root', required=True, help='marked, offline, disposable fixture only')
    parser.add_argument('--kit', required=True, help='private prepare output, sibling of fixture')
    parser.add_argument('--candidate-key', help='independently supplied signing public key (apply)')
    parser.add_argument('--original-keys', help='independently supplied original trust directory (apply)')
    try:
        result = execute(parser.parse_args())
        print(json.dumps({'scope':'offline-fixture', 'state':result}))
    except (Refused, OSError, ValueError, RuntimeError, subprocess.SubprocessError) as e:
        print('APK transaction refused: ' + (str(e) if isinstance(e, Refused) else type(e).__name__),
              file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
