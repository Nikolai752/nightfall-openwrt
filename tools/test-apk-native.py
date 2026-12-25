#!/usr/bin/env python3
"""Native apk v3 ownership/solver tests in disposable roots.

CI supplies five real SDK APKs. --selftest uses synthetic APK payloads only to
check the harness without an SDK. No router/host packages or release keys used.
"""
import argparse
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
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

        def makepkg(repo, name, ver, architecture, files, deps=(), pre=None, signed=True):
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
                if deps:
                    args += ['--info', 'depends:' + ' '.join(deps)]
                if pre:
                    hook = root.parent / 'fail-preinst.sh'
                    write(hook, pre)
                    args += ['--script', f'pre-install:{hook}']
                run(args)
                return out

        def index(repo):
            run([apk, '--keys-dir', keys, 'mkndx', '--sign-key', key,
                 '--output', repo / 'packages.adb', *sorted(repo.glob('*.apk'))])

        new = t / 'new'
        new.mkdir()
        for name in PKGS:
            if selftest:
                copy = makepkg(new, name, official[name], arch[name], {
                    p: (json.dumps(version_json) if p.endswith('version.json') else f'new {name}\n')
                    for p in PKGS[name]}, DEPS[name], signed=False)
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

        for label, old_version in (('older', '1.30.0-r1'), ('legacy-git', '26.359.18817~3f16261'), ('legacy-mtime', '0.261225.18817')):
            old = t / label
            old.mkdir()
            versions = {name: (f'{observer_version}-r{max(0, int(observer_release)-1)}' if name == OBSERVER else old_version) for name in PKGS}
            for name, files in PKGS.items():
                makepkg(old, name, versions[name], arch[name], {
                    p: ('{"version":"1.30.0"}' if p.endswith('version.json') else 'old payload\n')
                    for p in files}, DEPS[name])
            for f in new.glob('*.apk'):
                if not any(f.name.startswith(name + '-') for name in PKGS):
                    shutil.copyfile(f, old / f.name)
            index(old)
            r = root(label + '-root')
            # Local APK files create identity-pinned world entries, unlike feeds.
            call(r, old, 'add', '--initdb', '--no-chown', 'nf-fixture-unrelated',
                 *[old / f'{name}-{versions[name]}.apk' for name in PKGS])
            old_world = (r / 'etc/apk/world').read_text()
            assert 'nf-fixture-unrelated' in old_world
            assert all(any(line.startswith(name + '><') for line in old_world.splitlines())
                       for name in PKGS), old_world
            saved = {}
            for path in USER_FILES:
                write(r / path, 'synthetic private data:' + path + '\n')
                saved[path] = (r / path).read_bytes()
            assert 'ownership=apk' in check_preflight(r)
            # Exact constraints replace legacy identity pins; never global upgrade or deletion.
            targets = [name + '=' + official[name] for name in PKGS]
            call(r, new, 'add', '--simulate', *targets)
            call(r, new, 'add', '--no-chown', *targets)
            assert_payload(r, new)
            assert all((r / p).read_bytes() == data for p, data in saved.items())
            assert 'nf-fixture-unrelated' in (r / 'etc/apk/world').read_text().splitlines()
            before = (r / 'etc/apk/world').read_bytes()
            call(r, new, 'add', '--no-chown', *targets)
            assert before == (r / 'etc/apk/world').read_bytes()
            assert_payload(r, new)
            print(f'PASS native targeted {label} APK→APK replacement, private data/owners/world, repeat')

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
