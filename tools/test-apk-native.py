#!/usr/bin/env python3
"""Native apk v3 ownership/solver tests in disposable roots.

CI supplies five real SDK APKs. --selftest uses synthetic APK payloads only to
check the harness without an SDK. No router/host packages or release keys used.
"""
import argparse
import fcntl
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import stat
import sys
import subprocess as sp
import tempfile

SOURCE = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('nf_version', SOURCE / 'tools/nightfall-apk-version.py')
version_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(version_module)
PKGS = {
    'luci-theme-nightfall': ('www/luci-static/nightfall/version.json', 'www/luci-static/nightfall/cascade.css'),
    'luci-app-nightfall-monitor': ('usr/libexec/nightfall-collector', 'usr/libexec/nightfall-update'),
    'nightfall-dns-observer': ('usr/sbin/nightfall-dns-observer',),
    'luci-i18n-nightfall-zh-cn': ('usr/lib/lua/luci/i18n/nightfall.zh-cn.lmo',),
    'luci-i18n-nightfall-monitor-zh-cn': ('usr/lib/lua/luci/i18n/nightfall-monitor.zh-cn.lmo',),
}
OBSERVER = 'nightfall-dns-observer'
DEPS = {
    'luci-theme-nightfall': ['luci-base'],
    'luci-app-nightfall-monitor': ['luci-base', 'coreutils-base64', 'ip-full', 'shadow-su', 'shadow-useradd', 'curl', 'usign', OBSERVER],
    OBSERVER: ['libc'],
    'luci-i18n-nightfall-zh-cn': ['luci-theme-nightfall'],
    'luci-i18n-nightfall-monitor-zh-cn': ['luci-app-nightfall-monitor'],
}
USER_FILES = (
    'etc/nightfall-monitor.conf', 'etc/config/nightfall_relay_names',
    'etc/config/rpcd', 'etc/config/firewall', 'etc/config/luci',
    'etc/nightfall-devices.list', 'etc/nightfall-prefs.json',
    'mnt/sda1/nightfall-history/test-history', 'etc/shadow',
)


def run(cmd, ok=True, **kwargs):
    command = [str(x) for x in cmd]
    result = sp.run(command, text=True, stdout=sp.PIPE, stderr=sp.STDOUT, **kwargs)
    if (result.returncode == 0) != ok:
        raise AssertionError(f'unexpected rc={result.returncode}: {command}\n{result.stdout}')
    return result.stdout.strip()


def write(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(data, encoding='utf-8')


def tree_snapshot(root):
    """Compare file bytes and lstat metadata without following symlinks."""
    result = {}
    for p in [root, *sorted(root.rglob('*'))]:
        st = p.lstat()
        meta = (st.st_mode, st.st_uid, st.st_gid)
        if p.is_symlink():
            contents = os.readlink(p)
        elif stat.S_ISREG(st.st_mode):
            contents = hashlib.sha256(p.read_bytes()).hexdigest()
        else:
            assert stat.S_ISDIR(st.st_mode), p
            contents = None
        result[str(p.relative_to(root))] = (*meta, contents)
    return result


def test(apk, packages, selftest):
    with tempfile.TemporaryDirectory(prefix='nf-apk-native-') as temp:
        t = Path(temp)
        key = t / 'ephemeral.pem'
        keys = t / 'keys'
        keys.mkdir()
        run(['openssl', 'genpkey', '-algorithm', 'EC', '-pkeyopt', 'ec_paramgen_curve:P-256', '-out', key])
        run(['openssl', 'pkey', '-in', key, '-pubout', '-out', keys / 'test.pem'])
        key.chmod(0o600)
        version_json = json.loads(version_module.VERSION_JSON.read_text())
        base = version_module.apk_version(version_json['version'])
        revision = re.search(r'^PKG_RELEASE:=(\d+)$', (SOURCE / 'nightfall-apk-version.mk').read_text(), re.M).group(1)
        observer_make = (SOURCE / 'nightfall-dns-observer/Makefile').read_text()
        observer_version = re.search(r'^PKG_VERSION:=(.+)$', observer_make, re.M).group(1)
        observer_release = re.search(r'^PKG_RELEASE:=(\d+)$', observer_make, re.M).group(1)
        official = {n: (f'{observer_version}-r{observer_release}' if n == OBSERVER else f'{base}-r{revision}') for n in PKGS}
        arch = {n: ('aarch64_cortex-a53' if n == OBSERVER else 'noarch') for n in PKGS}
        apk_env = dict(os.environ, PATH=str(apk.parent) + os.pathsep + os.environ['PATH'])

        def makepkg(repo, name, ver, architecture, files, deps=(), pre=None, signed=True, description=None):
            with tempfile.TemporaryDirectory(dir=t) as data:
                root = Path(data)
                for path, content in files.items():
                    write(root / path, content)
                out = repo / f'{name}-{ver}.apk'
                args = [apk, 'mkpkg', '--info', f'name:{name}', '--info', f'version:{ver}',
                        '--info', f'arch:{architecture}', '--files', root,
                        '--output', out]
                if signed:
                    args += ['--sign-key', key]
                if description:
                    args += ['--info', 'description:' + description]
                if deps:
                    args += ['--info', 'depends:' + ' '.join(deps)]
                if pre:
                    hook = root.parent / 'fail-preinst.sh'
                    write(hook, pre)
                    args += ['--script', f'pre-install:{hook}']
                run(args)
                return out

        def index(repo, unsigned=False):
            # Host-only builder may ingest the freshly built unsigned fixture.
            cmd = [apk, '--keys-dir', keys]
            if unsigned:
                cmd += ['--allow-untrusted']
            run(cmd + ['mkndx', '--sign-key', key, '--output', repo / 'packages.adb',
                       *sorted(repo.glob('*.apk'))])

        new = t / 'new'
        new.mkdir()
        for name in PKGS:
            if selftest:
                files = {p: (json.dumps(version_json) if p.endswith('version.json') else f'new {name}\n')
                         for p in PKGS[name]}
                if name == 'luci-theme-nightfall':
                    files['www/luci-static/nightfall/logo.svg'] = '<svg/>'
                copy = makepkg(new, name, official[name], arch[name], files, DEPS[name], signed=False)
            else:
                actual = list(packages.rglob(f'{name}-[0-9]*.apk'))
                assert len(actual) == 1, (name, actual)
                copy = new / actual[0].name
                shutil.copyfile(actual[0], copy)
            # OpenWrt SDK packages are normally unsigned. ONLY this local
            # build-time test signer may read a fresh unsigned copy; the
            # client always verifies the signed output and index strictly.
            # apk 3.0.5 adbsign may print ERROR but exit zero, so verify again.
            out = run([apk, '--allow-untrusted', 'adbsign', '--reset-signatures', '--sign-key', key, copy])
            assert 'ERROR:' not in out, out
            run([apk, '--keys-dir', keys, 'verify', copy])
            if not selftest:
                dump = run([apk, '--keys-dir', keys, 'adbdump', copy])
                assert f'\n  name: {name}\n' in dump, name
                assert f'\n  version: {official[name]}\n' in dump, (name, official[name])
                assert f'\n  arch: {arch[name]}\n' in dump, name
                assert 'pre-install: |' in dump, f'missing TAR diagnostic in {name}'
                if name == 'luci-app-nightfall-monitor':
                    assert all(s in dump for s in ('pre-upgrade: |', 'post-upgrade: |', 'pre-deinstall: |'))
        # Only dependency resolution is modeled, not runtime ABI/procd.
        for dep in sorted(({d for names in DEPS.values() for d in names} - PKGS.keys()) | {'nf-fixture-unrelated'}):
            makepkg(new, dep, '1-r1', 'noarch', {f'fixture-deps/{dep}': dep})
        release = os.environ.get('NF_SDK_VERSION', '25.12.6')
        feature_version = official['luci-theme-nightfall']
        makepkg(new, 'nightfall-apk-feed-info', feature_version, 'noarch',
                {'fixture-feed-info': 'metadata only'},
                description=f'NF-APK-V1 {release} mediatek/filogic aarch64_cortex-a53 {official[OBSERVER]}')
        index(new)

        def root(name, trusted=True):
            r = t / name
            r.mkdir()
            if trusted:
                shutil.copytree(keys, r / 'etc/apk/keys')
            return r

        def call(r, repo, *args, architecture='aarch64_cortex-a53', ok=True, scripts=False):
            cmd = [apk, '--root', r, '--root-tmpfs=no', '--arch', architecture, '--repositories-file', '/dev/null',
                   '--repository', 'file://' + str(repo / 'packages.adb')]
            if not scripts and args[0] in ('add', 'upgrade', 'fix', 'del'):
                cmd += ['--no-scripts']
            elif scripts:
                # The only host-executed script below is literally "exit 1".
                assert repo == probe
                cmd += ['--force-no-chroot']
            return run(cmd + list(args), ok=ok)

        def check_preflight(r, ok=True):
            return run(['sh', SOURCE / 'tools/nightfall-apk-preflight.sh', '--root', r], ok=ok, env=apk_env)

        def query(r, repo):
            rows = json.loads(call(r, repo, 'query', '--from', 'installed', '--fields',
                                   'name,version,arch,status', '--format', 'json', *PKGS))
            return {item['name']: item for item in rows}

        def assert_payload(r, repo):
            rows = query(r, repo)
            assert set(rows) == set(PKGS), rows
            owned = {}
            for name, files in PKGS.items():
                assert rows[name]['version'] == official[name], rows[name]
                assert rows[name]['arch'] == arch[name], rows[name]
                assert rows[name]['status'] == ['installed'], rows[name]
                contents = call(r, repo, 'info', '-L', name).splitlines()[1:]
                for path in filter(None, contents):
                    assert path not in owned, f'overlapping ownership: {path} ({owned.get(path)}, {name})'
                    owned[path] = name
                for path in files:
                    assert (r / path).is_file(), path
                    assert call(r, repo, 'query', '--from', 'installed', '--fields',
                                'name', '--match', 'owner', '/' + path) == f'Name: {name}'
            assert json.loads((r / PKGS['luci-theme-nightfall'][0]).read_text())['version'] == version_json['version']
            assert 'ownership=apk' in check_preflight(r)

        checks = [('1.31.1-r1', '1.31.2-r1', '<'), ('1.31.2-r1', '1.31.2-r1', '='),
                  ('1.31.2-r1', '1.31.2-r2', '<'), ('1.31.2_alpha9-r1', '1.31.2_alpha10-r1', '<'),
                  ('1.31.2_beta10-r1', '1.31.2-r1', '<'), ('1.31.2_pre1259-r1', '1.31.2-r1', '<'),
                  ('26.359.18817~3f16261', '1.31.2-r1', '>'), ('0.261225.18817', '1.31.2-r1', '<')]
        for left, right, expected in checks:
            run([apk, 'version', '-c', left, right])
            assert run([apk, 'version', '-t', left, right]) == expected
        print('PASS native apk version grammar and legacy ordering')

        clean = root('clean')
        call(clean, new, 'add', '--initdb', '--no-chown', 'nf-fixture-unrelated')
        assert 'ownership=empty' in check_preflight(clean)
        for flag in ('tar-managed', 'observer-bundled.sha256'):
            marker = clean / 'usr/share/nightfall' / flag
            write(marker, 'fixture\n')
            assert 'TAR marker detected' in check_preflight(clean, ok=False)
            marker.unlink()
        legacy_tar = clean / PKGS['luci-theme-nightfall'][0]
        write(legacy_tar, '{"version":"1.30.0"}')
        assert 'unowned or unexpected owner' in check_preflight(clean, ok=False)
        legacy_tar.unlink()
        call(clean, new, 'add', '--no-chown', *PKGS)
        assert_payload(clean, new)
        untrusted = root('untrusted', trusted=False)
        call(untrusted, new, 'add', '--initdb', '--no-chown', *PKGS, ok=False)
        assert not (untrusted / PKGS[OBSERVER][0]).exists()
        tampered = t / 'tampered-index'
        shutil.copytree(new, tampered)
        idx = tampered / 'packages.adb'
        data = bytearray(idx.read_bytes())
        data[len(data) // 2] ^= 1
        idx.write_bytes(data)
        invalid = root('invalid-index')
        call(invalid, tampered, 'add', '--initdb', '--no-chown', *PKGS, ok=False)
        assert not (invalid / PKGS[OBSERVER][0]).exists()
        foreign = root('foreign')
        call(foreign, new, 'add', '--initdb', '--no-chown', OBSERVER, architecture='x86_64', ok=False)
        assert not (foreign / PKGS[OBSERVER][0]).exists()
        print('PASS signed package set, distinct owners, missing trust/wrong architecture, TAR-marker preflight')

        for label, old_version in (('older', '1.30.0-r1'), ('legacy-git', '26.359.18817~3f16261'),
                                   ('legacy-mtime', '0.261225.18817'), ('same-version-custom', base + '-r' + revision),
                                   ('repo-installed-unsigned', '1.30.0-r1'), ('repo-installed-plain', '1.30.0-r1')):
            old = t / label
            old.mkdir()
            versions = {name: (f'{observer_version}-r{max(0, int(observer_release)-1)}' if name == OBSERVER else old_version) for name in PKGS}
            for name, files in PKGS.items():
                makepkg(old, name, versions[name], arch[name], {
                    p: ('{"version":"1.30.0"}' if p.endswith('version.json') else 'old payload\n')
                    for p in files}, DEPS[name], signed=(label not in ('repo-installed-unsigned', 'repo-installed-plain')))
            for f in new.glob('*.apk'):
                if not any(f.name.startswith(name + '-') for name in PKGS):
                    shutil.copyfile(f, old / f.name)
            index(old, unsigned=(label in ('repo-installed-unsigned', 'repo-installed-plain')))
            r = root(label + '-root')
            fixture_marker = r / '.nightfall-offline-fixture'
            write(fixture_marker, 'NIGHTFALL_DISPOSABLE_ROOT_V1\n')
            # Local-file pins and repo-authenticated unsigned APKs use distinct identities.
            old_inputs = (list(PKGS) if label == 'repo-installed-plain' else
                          [name + '=' + versions[name] for name in PKGS] if label == 'repo-installed-unsigned' else
                          [old / f'{name}-{versions[name]}.apk' for name in PKGS])
            call(r, old, 'add', '--initdb', '--no-chown', 'nf-fixture-unrelated', *old_inputs)
            # Blank-root --initdb permits a missing native lock; a real
            # second native write establishes it before preparing this fixture.
            call(r, old, 'add', '--no-chown', 'nf-fixture-unrelated')
            assert (r / 'lib/apk/db/lock').is_file()
            old_world = (r / 'etc/apk/world').read_text()
            assert 'nf-fixture-unrelated' in old_world
            if not label.startswith('repo-installed'):
                assert all(any(line.startswith(name + '><') for line in old_world.splitlines())
                           for name in PKGS), old_world
            saved = {}
            for path in USER_FILES:
                write(r / path, 'synthetic private data:' + path + '\n')
                saved[path] = (r / path).read_bytes()
                if path in ('etc/shadow', 'etc/nightfall-monitor.conf'):
                    (r / path).chmod(0o600)
            assert 'ownership=apk' in check_preflight(r)
            write(r / 'etc/openwrt_release', f"DISTRIB_RELEASE='{release}'\nDISTRIB_TARGET='mediatek/filogic'\nDISTRIB_ARCH='aarch64_cortex-a53'\n")
            db = r / 'lib/apk/db/installed'
            old_db = db.read_bytes()
            kit = t / ('kit-' + label)
            prep = ['sh', SOURCE / 'tools/nightfall-apk-prepare.sh', '--root', r,
                    '--candidate', new, '--candidate-key', keys / 'test.pem',
                    '--originals', old, '--original-keys', keys,
                    '--version', feature_version, '--output', kit]
            if label == 'older':
                def refuse(tag, reason, replace=None, extra=()):
                    attempt = list(prep)
                    attempt[attempt.index('--output') + 1] = str(t / ('refused-' + tag))
                    for opt, arg in (replace or {}).items():
                        attempt[attempt.index(opt) + 1] = str(arg)
                    result = run(attempt + list(extra), env=apk_env, ok=False)
                    assert reason in result, (tag, result)
                    assert not (t / ('refused-' + tag)).exists()
                    assert db.read_bytes() == old_db
                    assert (r / 'etc/apk/world').read_text() == old_world
                    assert all((r / p).read_bytes() == data for p, data in saved.items())
                    assert not list(t.glob('.nightfall-apk-plan.*')), tag
                    print('PASS prepare negative control: ' + tag)
                refuse('low-space', 'insufficient space', extra=('--space-budget-kib', '1'))
                for tag, mode in (('public-output-parent', 0o755), ('sticky-output-parent', 0o1700)):
                    parent = t / tag
                    parent.mkdir()
                    parent.chmod(mode)
                    dest = parent / 'must-not-be-created'
                    refuse(tag, 'output parent must be owned by caller and mode 700', {'--output': dest})
                    assert not dest.exists(), tag
                dependency_root = root('dependency-only-root')
                call(dependency_root, old, 'add', '--initdb', '--no-chown',
                     *[name + '=' + versions[name] for name in PKGS if name != OBSERVER])
                write(dependency_root / 'etc/openwrt_release', (r / 'etc/openwrt_release').read_text())
                dependency_db = (dependency_root / 'lib/apk/db/installed').read_bytes()
                attempt = prep.copy()
                attempt[attempt.index('--root') + 1] = str(dependency_root)
                attempt[attempt.index('--output') + 1] = str(t / 'refused-dependency-only-world')
                res = run(attempt, env=apk_env, ok=False)
                assert 'unsupported original APK world constraints' in res, res
                assert (dependency_root / 'lib/apk/db/installed').read_bytes() == dependency_db
                print('PASS prepare negative control: dependency-only world constraint')
                marker = r / 'usr/share/nightfall/tar-managed'
                write(marker, 'fixture TAR'); refuse('tar-marker', 'ownership preflight failed'); marker.unlink()
                stale = r / 'tmp/nightfall-apk-upgrade'
                stale.mkdir(parents=True)
                refuse('stale-upgrade', 'ownership preflight failed')
                stale.rmdir()
                rom = r / 'rom' / PKGS[OBSERVER][0]
                write(rom, 'fixture ROM')
                refuse('embedded-rom', 'ROM-embedded')
                rom.unlink()
                # Signed candidate file already locally unowned, even with no TAR marker.
                collision = r / 'www/luci-static/nightfall/logo.svg'
                write(collision, 'fixture unowned')
                refuse('unowned-new-path', 'unowned existing candidate path')
                collision.unlink()
                # Known package path missing, beyond sentinel preflight.
                version_file = r / PKGS['luci-theme-nightfall'][0]
                vdata = version_file.read_text(); version_file.unlink()
                refuse('incomplete-installation', 'ownership preflight failed')
                write(version_file, vdata)
                missing = old / f'{OBSERVER}-{versions[OBSERVER]}.apk'
                hidden = missing.with_suffix('.hidden')
                missing.rename(hidden)
                refuse('missing-original', 'original fetch/identity verification failed')
                hidden.rename(missing)
                wrong = t / 'wrong-key.pem'
                wrong_priv = t / 'wrong-private.pem'
                run(['openssl', 'genpkey', '-algorithm', 'EC', '-pkeyopt', 'ec_paramgen_curve:P-256', '-out', wrong_priv])
                run(['openssl', 'pkey', '-in', wrong_priv, '-pubout', '-out', wrong])
                refuse('untrusted-candidate', 'candidate metadata', {'--candidate-key': wrong})
                wrong_original_keys = t / 'wrong-original-keys'
                wrong_original_keys.mkdir()
                shutil.copyfile(wrong, wrong_original_keys / 'wrong.pem')
                refuse('untrusted-original', 'original immutable version mismatch', {'--original-keys': wrong_original_keys})
                wrong_priv.unlink()
                bad_original = t / 'bad-original'
                shutil.copytree(old, bad_original)
                name = 'luci-theme-nightfall'
                makepkg(bad_original, name, versions[name], arch[name],
                        {p: 'different signed payload' for p in PKGS[name]}, DEPS[name])
                index(bad_original)
                refuse('same-version-different-identity', 'does not match installed native identity', {'--originals': bad_original})
                wrong_abi = t / 'bad-abi'
                shutil.copytree(new, wrong_abi)
                makepkg(wrong_abi, 'nightfall-apk-feed-info', feature_version, 'noarch',
                        {'fixture-feed-info': 'wrong ABI'}, description='NF-APK-V1 25.12.6 x86/64 x86_64 1.0.0-r2')
                index(wrong_abi)
                refuse('wrong-signed-abi', 'candidate OpenWrt release/ABI mismatch', {'--candidate': wrong_abi})
                foreign_pkg = t / 'wrong-candidate-arch'
                shutil.copytree(new, foreign_pkg)
                makepkg(foreign_pkg, OBSERVER, official[OBSERVER], 'x86_64',
                        {PKGS[OBSERVER][0]: 'foreign fixture'}, DEPS[OBSERVER])
                index(foreign_pkg)
                refuse('wrong-candidate-architecture', 'candidate architecture mismatch', {'--candidate': foreign_pkg})
                private_payload = t / 'bad-path'
                shutil.copytree(new, private_payload)
                makepkg(private_payload, name, official[name], arch[name], {
                    PKGS[name][0]: json.dumps(version_json), PKGS[name][1]: 'css',
                    'etc/config/firewall': 'must not touch'}, DEPS[name])
                index(private_payload)
                refuse('unexpected-private-payload', 'unexpected candidate path', {'--candidate': private_payload})
                surprise = t / 'surprise'
                shutil.copytree(new, surprise)
                name = 'luci-app-nightfall-monitor'
                makepkg(surprise, name, official[name], arch[name], {
                    p: 'fixture' for p in PKGS[name]}, DEPS[name] + ['nf-fixture-surprise'])
                makepkg(surprise, 'nf-fixture-surprise', '1-r1', 'noarch', {'fixture/surprise': 'not permitted'})
                index(surprise)
                refuse('unexpected-dependency', 'solver would change packages outside explicit replacement scope', {'--candidate': surprise})
            out = run(prep, env=apk_env)
            assert 'NOT installation approval' in out, out
            assert 'PREPARED_PLAN_ONLY' in (kit / 'STATE').read_text()
            assert (kit / 'original-mode').read_text().strip() == ('index-identity' if label.startswith('repo-installed') else 'local-signed-identity')
            assert db.read_bytes() == old_db
            assert (r / 'etc/apk/world').read_text() == old_world
            assert all((r / p).read_bytes() == data for p, data in saved.items())
            run(['sha256sum', '-c', 'kit.sha256'], cwd=kit)
            print(f'PASS offline prepare {label}: exact originals + signed metadata and all candidate paths, no mutations')
            # Entry point consumes only a verified staged kit and never runs APK
            # directly against the original fixture tree.
            candidate_repo = kit / 'candidate'
            original_repo = kit / 'originals'
            source_before = tree_snapshot(r)

            def tx(action, *, fixture=r, staged=kit, ok=True, stop=None, candidate_key=keys / 'test.pem'):
                env = dict(apk_env)
                if stop is not None:
                    env['NF_TRANSACTION_TEST_STOP_AT'] = stop
                else:
                    env.pop('NF_TRANSACTION_TEST_STOP_AT', None)
                args = [sys.executable, SOURCE / 'tools/nightfall-apk-transaction.py',
                        action, '--root', fixture, '--kit', staged,
                        '--candidate-key', candidate_key, '--original-keys', keys]
                if stop is None:
                    return run(args, ok=ok, env=env)
                result = sp.run([str(x) for x in args], text=True, stdout=sp.PIPE,
                                stderr=sp.STDOUT, env=env)
                assert result.returncode == 75, (stop, result.returncode, result.stdout)
                return result.stdout.strip()

            def unchanged():
                assert tree_snapshot(r) == source_before, 'refusal or preparation modified source'

            def refuse_tx(tag, reason, **kwargs):
                result = tx('apply', ok=False, **kwargs)
                assert reason in result, (tag, result)
                unchanged()
                print('PASS transaction refusal: ' + tag)

            if label == 'older':
                fixture_marker.unlink()
                without_marker = tree_snapshot(r)
                assert 'explicit disposable fixture marker required' in tx('apply', ok=False)
                assert tree_snapshot(r) == without_marker
                write(fixture_marker, 'invalid marker\n')
                invalid_marker = tree_snapshot(r)
                assert 'explicit disposable fixture marker required' in tx('apply', ok=False)
                assert tree_snapshot(r) == invalid_marker
                write(fixture_marker, 'NIGHTFALL_DISPOSABLE_ROOT_V1\n')
                unchanged()
                refuse_tx('live system root', 'canonical non-root path required', fixture=Path('/'))
                native_lock = r / 'lib/apk/db/lock'
                held_lock = t / 'native-lock-hidden'
                native_lock.rename(held_lock)
                lockless = tree_snapshot(r)
                assert 'native APK database lock unavailable' in tx('apply', ok=False)
                assert tree_snapshot(r) == lockless
                held_lock.rename(native_lock)
                unchanged()
                print('PASS transaction refusal: missing native database lock')
                with native_lock.open('rb') as held:
                    fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    refuse_tx('native database locked by other writer', 'BlockingIOError')
                controller_lock = r.parent / ('.' + r.name + '.nightfall-transaction') / 'controller.lock'
                with controller_lock.open('rb') as held:
                    fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    refuse_tx('controller locked by other instance', 'BlockingIOError')
                refuse_tx('wrong independent candidate key', 'candidate trust anchor mismatch', candidate_key=wrong)
                refuse_tx('trust anchor from staged kit', 'provide trust anchors independent', candidate_key=kit / 'candidate-keys/candidate.pem')
                # Unsupported private links never become followed/rewritten.
                link = r / 'etc/nightfall-history-link'
                link.symlink_to('../mnt/sda1/nightfall-history')
                link_before = tree_snapshot(r)
                assert 'unexpected link or special file' in tx('apply', ok=False)
                assert tree_snapshot(r) == link_before
                link.unlink()
                unchanged()
                other_root = t / 'wrong-root'
                shutil.copytree(r, other_root, symlinks=True)
                assert tree_snapshot(other_root) == source_before
                refuse_tx('byte-identical wrong-root', 'wrong root or installed database/world changed after prepare', fixture=other_root)
                assert tree_snapshot(other_root) == source_before
                other_world = other_root / 'etc/apk/world'
                other_world.write_text(old_world + 'nf-not-installed\n')
                other_before = tree_snapshot(other_root)
                refuse_tx('wrong-root', 'target changed since preparation began', fixture=other_root)
                assert tree_snapshot(other_root) == other_before

                # Alter the kit after preparation and confirm verification
                # fails before the original root is exchanged.
                missing_pkg = next(candidate_repo.glob('*.apk'))
                hidden = t / 'candidate-hidden.apk'
                missing_pkg.rename(hidden)
                refuse_tx('missing candidate', 'invalid or missing staged file')
                hidden.rename(missing_pkg)
                missing_orig = next(original_repo.glob('*.apk'))
                hidden = t / 'original-hidden.apk'
                missing_orig.rename(hidden)
                refuse_tx('missing original', 'invalid or missing staged file')
                hidden.rename(missing_orig)
                candidate_bytes = missing_pkg.read_bytes()
                modified = bytearray(candidate_bytes)
                modified[len(modified) // 2] ^= 0x40
                missing_pkg.write_bytes(modified)
                refuse_tx('tampered candidate', 'staged kit digest mismatch')
                missing_pkg.write_bytes(candidate_bytes)
                # Rehashing an altered candidate is not a valid signature.
                manifest = kit / 'kit.sha256'
                manifest_before = manifest.read_bytes()
                missing_pkg.write_bytes(modified)
                rel_candidate = str(missing_pkg.relative_to(kit))
                manifest.write_text('\n'.join(
                    hashlib.sha256(modified).hexdigest() + '  ' + rel_candidate
                    if line.split()[-1] == rel_candidate else line
                    for line in manifest.read_text().splitlines()) + '\n')
                refuse_tx('tampered candidate with recomputed manifest', 'native re-preparation refused')
                missing_pkg.write_bytes(candidate_bytes)
                manifest.write_bytes(manifest_before)

                # Any installed world or native database drift after prepare
                # invalidates the plan (restore synthetic fixture afterward).
                (r / 'etc/apk/world').write_text(old_world + 'nf-not-installed\n')
                drift = tree_snapshot(r)
                assert 'target changed since preparation began' in tx('apply', ok=False)
                assert tree_snapshot(r) == drift
                (r / 'etc/apk/world').write_text(old_world)
                db.write_bytes(old_db + b'\n')
                drift = tree_snapshot(r)
                assert 'target changed since preparation began' in tx('apply', ok=False)
                assert tree_snapshot(r) == drift
                db.write_bytes(old_db)
                unchanged()
                print('PASS transaction rejects unexpected installed drift')

            # Both repositories are disconnected. The transaction can use
            # only the local staged kit and the old fixture tree.
            old.rename(t / (label + '-source-offline'))
            offline_candidate = t / ('candidate-offline-' + label)
            new.rename(offline_candidate)
            try:
                # Independent proof that the staged original packages can
                # actually be reinstalled by native APK; the transaction's
                # atomic full-tree restore is deliberately tested separately.
                raw = t / ('raw-proof-' + label)
                shutil.copytree(r, raw, symlinks=True)
                raw_db = raw / 'lib/apk/db/installed'
                targets = [candidate_repo / f'{name}-{official[name]}.apk' for name in PKGS]
                call(raw, candidate_repo, 'add', '--simulate', *targets)
                call(raw, candidate_repo, 'add', '--no-chown', *targets)
                assert_payload(raw, candidate_repo)
                assert all((raw / p).read_bytes() == data for p, data in saved.items())
                assert 'nf-fixture-unrelated' in (raw / 'etc/apk/world').read_text().splitlines()
                before = (raw / 'etc/apk/world').read_bytes()
                call(raw, candidate_repo, 'add', '--no-chown', *targets)
                assert before == (raw / 'etc/apk/world').read_bytes()
                assert_payload(raw, candidate_repo)
                print(f'PASS independent native targeted {label} APK→APK replacement, private data/owners/world, repeat')
                originals = (kit / 'original-targets.txt').read_text().splitlines()
                if (kit / 'original-mode').read_text().strip() == 'local-signed-identity':
                    originals = [original_repo / f'{name}-{versions[name]}.apk' for name in PKGS]
                call(raw, original_repo, 'add', '--simulate', *originals)
                call(raw, original_repo, 'add', '--no-chown', *originals)
                if label.startswith('repo-installed'):
                    # Restore the original exact-version world through native apk,
                    # not by editing world or the installed database.
                    call(raw, original_repo, 'add', '--no-chown', *old_inputs)
                assert (raw / 'etc/apk/world').read_text() == old_world, 'original world constraints not restored'
                rows = query(raw, original_repo)
                assert all(rows[name]['version'] == versions[name] for name in PKGS), rows
                # Compare exact native identity fields read-only, not raw database bytes
                # (db order/status may differ following a native rewrite).
                for line in (kit / 'installed-identities.tsv').read_text().splitlines():
                    name, _, _, identity = line.split('|')
                    records = raw_db.read_text().split('\n\n')
                    assert any(f'P:{name}\n' in rec + '\n' and f'C:{identity}\n' in rec + '\n' for rec in records), name
                assert all((raw / p).read_bytes() == data for p, data in saved.items())
                assert all((raw / path).read_text() == ('{"version":"1.30.0"}' if path.endswith('version.json') else 'old payload\n')
                           for paths in PKGS.values() for path in paths)
                print(f'PASS independent native offline {label} rollback: original source absent, exact identities/world restored, private data unchanged')
                unchanged()
                if label == 'older':
                    tx('apply', stop='shadow-mutated')
                    unchanged()
                    assert json.loads(tx('status'))['state'] == 'building_original_unchanged'
                    tx('apply', stop='prepared')
                    unchanged()
                    assert json.loads(tx('status'))['state'] == 'prepared_original_visible'
                    # Resume the same transaction, interrupt it at the
                    # exchange boundary, then recover without repeating apk.
                    tx('apply', stop='exchanged')
                    assert json.loads(tx('status'))['state'] == 'prepared_new_visible'
                    assert_payload(r, candidate_repo)
                    print('PASS interrupted apply: prepared and exchanged checkpoints')
                tx('apply')
                assert_payload(r, candidate_repo)
                assert all((r / p).read_bytes() == data for p, data in saved.items())
                after = tree_snapshot(r)
                assert all(after[p] == source_before[p] for p in USER_FILES)
                if selftest:
                    assert 'www/luci-static/nightfall/logo.svg' in after
                    assert 'www/luci-static/nightfall/logo.svg' not in source_before
                assert 'nf-fixture-unrelated' in (r / 'etc/apk/world').read_text().splitlines()
                committed = tree_snapshot(r)
                assert json.loads(tx('status'))['state'] == 'applied'
                tx('apply')
                assert tree_snapshot(r) == committed, 'repeat apply changed committed tree'
                print(f'PASS native targeted {label} APK→APK replacement, private data/owners/world, repeat')

                if label == 'older':
                    # Rollback must refuse to discard newer private files,
                    # even if the package database is still unchanged.
                    created = r / 'etc/post-commit-user-file'
                    write(created, 'new synthetic private data')
                    drift = tree_snapshot(r)
                    assert 'preserve newer data' in tx('rollback', ok=False)
                    assert tree_snapshot(r) == drift
                    created.unlink()
                    assert tree_snapshot(r) == committed
                    private_file = r / USER_FILES[0]
                    private_before = private_file.read_bytes()
                    private_file.write_bytes(private_before + b'new user data')
                    drift = tree_snapshot(r)
                    assert 'preserve newer data' in tx('rollback', ok=False)
                    assert tree_snapshot(r) == drift
                    private_file.write_bytes(private_before)
                    assert tree_snapshot(r) == committed
                    print('PASS rollback refuses newer data and does not erase it')
                    tx('rollback', stop='restore-prepared')
                    assert tree_snapshot(r) == committed
                    assert json.loads(tx('status'))['state'] == 'restoring_new_visible'
                    tx('rollback', stop='restore-exchanged')
                    unchanged()
                    assert json.loads(tx('status'))['state'] == 'restoring_original_visible'
                    print('PASS interrupted rollback: restore-prepared and restore-exchanged checkpoints')
                tx('rollback')
                assert tree_snapshot(r) == source_before, 'rollback failed to restore complete original tree'
                assert db.read_bytes() == old_db
                assert (r / 'etc/apk/world').read_text() == old_world
                rows = query(r, original_repo)
                assert all(rows[name]['version'] == versions[name] for name in PKGS), rows
                for line in (kit / 'installed-identities.tsv').read_text().splitlines():
                    name, _, _, identity = line.split('|')
                    records = db.read_text().split('\n\n')
                    assert any(f'P:{name}\n' in rec + '\n' and f'C:{identity}\n' in rec + '\n' for rec in records), name
                assert all((r / p).read_bytes() == data for p, data in saved.items())
                assert all((r / path).read_text() == ('{"version":"1.30.0"}' if path.endswith('version.json') else 'old payload\n')
                           for paths in PKGS.values() for path in paths)
                assert json.loads(tx('status'))['state'] == 'rolled_back'
                tx('rollback')
                assert tree_snapshot(r) == source_before, 'repeat rollback mutated restored tree'
                if label == 'older':
                    tx('apply')
                    assert_payload(r, candidate_repo)
                    assert tree_snapshot(r) == committed, 'reapply differs from first committed tree'
                    tx('rollback')
                    unchanged()
                    print('PASS new apply/rollback after completed rollback')
                print(f'PASS native offline {label} rollback: sources absent, exact identities/world/tree/private data restored')
            finally:
                offline_candidate.rename(new)

        # apk preinst errors do NOT prevent file writes. Only relative fixture file and literal exit 1.
        probe = t / 'probe'
        probe.mkdir()
        makepkg(probe, 'nf-guard-probe', '1-r1', 'noarch', {'probe-file': 'after'}, pre='#!/bin/sh\nexit 1\n')
        index(probe)
        r = root('probe-root')
        write(r / 'probe-file', 'before')
        call(r, probe, 'add', '--initdb', '--no-chown', 'nf-guard-probe', ok=False, scripts=True)
        assert (r / 'probe-file').read_text() == 'after', 'apk preinst semantics changed; reassess gate'
        assert 'broken-script' in call(r, probe, 'query', '--from', 'installed', '--fields', 'status', 'nf-guard-probe')
        print('PASS negative control: raw apk failing preinst overwrites/registers broken package; never a hard guard')

        # Real installed APK DB, unchanged TAR entrypoint, temporary usign signing material.
        assert shutil.which('usign'), 'usign required for native TAR ownership guard'
        tar_root = t / 'tar-stage'
        write(tar_root / 'www/luci-static/nightfall/version.json', json.dumps({'version': version_json['version']}))
        write(tar_root / 'usr/libexec/nightfall-collector', 'TAR must not overwrite this\n')
        write(tar_root / 'usr/sbin/nightfall-dns-observer', 'TAR fixture\n')
        tar = t / 'nightfall-root.tar.gz'
        run(['tar', '-czf', tar, '-C', tar_root, '.'])
        priv, pub = t / 'tar.sec', t / 'tar.pub'
        run(['usign', '-G', '-s', priv, '-p', pub])
        run(['usign', '-S', '-s', priv, '-m', tar, '-x', str(tar) + '.sig'])
        original_key = (SOURCE / 'luci-theme-nightfall/root/etc/nightfall-release.pub').read_text().splitlines()[-1]
        text = (SOURCE / 'install-update.sh').read_text()
        assert original_key in text
        installer = t / 'install-update.sh'
        write(installer, text.replace(original_key, pub.read_text().splitlines()[-1]))
        scratch = t / 'tar-temp'
        scratch.mkdir()
        previous = (clean / 'usr/libexec/nightfall-collector').read_bytes()
        out = run(['sh', installer, '--force', '--file', tar],
                  env=dict(os.environ, NF_ROOT=str(clean), NF_TMP=str(scratch)), ok=False)
        assert 'Пакет luci-theme-nightfall' in out, out
        assert previous == (clean / 'usr/libexec/nightfall-collector').read_bytes()
        print('PASS unchanged signed TAR installer rejects actual APK database/payload')
        print('Native transaction suite: ' + ('synthetic payload harness check' if selftest else 'five actual SDK APKs; no runtime/ABI or power-loss claim'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apk', required=True, type=Path)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--packages-dir', type=Path)
    source.add_argument('--selftest', action='store_true')
    args = parser.parse_args()
    test(args.apk.resolve(), args.packages_dir, args.selftest)
