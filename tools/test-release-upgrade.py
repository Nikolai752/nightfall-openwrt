#!/usr/bin/env python3
"""Verify a signed TAR upgrade between actual release archives in a disposable root.

With --rootfs, run the real offline installer and stock OpenWrt tools in a
private chroot. NF_ROOT deliberately excludes real procd/network/config writes.
No router credentials, production private keys, package DB edits or live install.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess as sp
import tempfile

SRC = Path(__file__).resolve().parents[1]
VERSION = 'www/luci-static/nightfall/version.json'
FIXTURES = {
    'etc/nightfall-monitor.conf': 'TG=1\nTG_TOKEN=fixture-token-not-real\nTG_CHAT=fixture-chat\nPERSIST=1\n',
    'etc/nightfall-prefs.json': '{"fixture":true}\n',
    'etc/nightfall-logo.json': '{"fixtureLogo":true}\n',
    'etc/nightfall-bg.json': '{"fixtureBg":true}\n',
    'etc/nightfall-known.list': 'fixture-known\n',
    'etc/nightfall-block.list': 'fixture-block\n',
    'etc/nightfall-devices.list': 'fixture-device\n',
    'etc/nightfall-groups.list': 'fixture-group\n',
    'etc/nightfall-journal.log': 'fixture journal\n',
    'etc/config/rpcd': "config login 'nightfall_relay_names'\n\toption username 'fixture'\n\toption password 'fixture-hash-not-real'\n",
    'etc/config/nightfall_relay_names': "config lookup 'lookup'\n\toption enabled '1'\n",
    'etc/config/uhttpd': "config uhttpd 'main'\n\toption cert '/etc/uhttpd-relay.crt'\n",
    'etc/uhttpd-relay.key': 'fixture-private-key-not-real\n',
    'etc/uhttpd-relay.crt': 'fixture-certificate-not-real\n',
    'etc/uhttpd-relay.pem': 'fixture-public-certificate-not-real\n',
    'etc/config/firewall': 'fixture firewall\n',
    'etc/config/network': 'fixture network\n',
    'mnt/sda1/nightfall-history/apps.day': 'fixture persisted app history\n',
    'mnt/sda1/nightfall-history/hist.fine': 'fixture persisted samples\n',
}


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def snapshot(root):
    result = {}
    for path in sorted(root.rglob('*')):
        mode = stat.S_IMODE(path.lstat().st_mode)
        if path.is_symlink():
            value = ('link', os.readlink(path))
        elif path.is_file():
            value = ('file', digest(path))
        elif path.is_dir():
            value = ('directory', '')
        else:
            raise AssertionError(f'unexpected filesystem entry: {path}')
        result[str(path.relative_to(root))] = (mode, value)
    return result


def test(args):
    with tempfile.TemporaryDirectory(prefix='nf-signed-upgrade-') as name:
        base = Path(name)
        if args.rootfs:
            assert os.geteuid() == 0, 'stock chroot requires isolated root'
            assert (args.rootfs / 'etc/openwrt_release').is_file(), 'expected pinned stock rootfs'
            native = base / 'stock'
            shutil.copytree(args.rootfs, native, symlinks=True)
            sandbox = native / 'tmp/nightfall-release-qualification'
            shell = ['chroot', str(native), '/bin/sh']
            device_path = '/tmp/nightfall-release-qualification'
        else:
            sandbox = base / 'fixture'
            shell = ['sh']
            device_path = str(sandbox)
        sandbox.mkdir(parents=True, mode=0o700)
        target = sandbox / 'target'
        target.mkdir()
        (sandbox / 'work').mkdir()
        for path, dest in ((args.old_archive, 'old.tar.gz'), (args.candidate_archive, 'new.tar.gz')):
            shutil.copyfile(path, sandbox / dest)
            shutil.copyfile(Path(str(path) + '.sig'), sandbox / (dest + '.sig'))
        shutil.copyfile(args.old_installer, sandbox / 'old-install.sh')
        shutil.copyfile(args.candidate_installer, sandbox / 'new-install.sh')
        env = dict(os.environ)
        # Avoid inheriting preflight fixture overrides and always keep writes inside the root.
        for key in list(env):
            if key.startswith('NF_'):
                del env[key]
        env.update(NF_ROOT=device_path + '/target', NF_TMP=device_path + '/work', NF_NORELOAD='1', LC_ALL='C')
        if args.rootfs:
            env['PATH'] = '/usr/sbin:/usr/bin:/sbin:/bin'
        def install(which, archive, expected=0, message=None):
            p = sp.run(shell + [device_path + '/' + which + '-install.sh', '--file', device_path + '/' + archive],
                       env=env, text=True, stdout=sp.PIPE, stderr=sp.STDOUT)
            assert (p.returncode == 0) == (expected == 0), p.stdout
            if message:
                assert message in p.stdout, p.stdout
        def version():
            return json.loads((target / VERSION).read_text())['version']

        install('old', 'old.tar.gz')
        assert version() == args.old_version, version()
        for path, value in FIXTURES.items():
            p = target / path
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(value)
            # The normal updater explicitly makes these browser-visible files
            # readable to LuCI. Credentials, pairing and all other fixtures
            # start private, and must preserve their permissions as well.
            public = path in ('etc/nightfall-prefs.json', 'etc/nightfall-logo.json', 'etc/nightfall-bg.json')
            p.chmod(0o644 if public else 0o600)
        before = snapshot(target)
        parent_modes = {d: stat.S_IMODE(d.stat().st_mode) for d in (target, *target.rglob('*'))
                        if not d.is_symlink() and d.is_dir()}
        # Keep the real test signature but change the archive bytes: must fail closed.
        altered = sandbox / 'tampered.tar.gz'
        shutil.copyfile(sandbox / 'new.tar.gz', altered)
        with altered.open('ab') as stream:
            stream.write(b'unsupported alteration')
        shutil.copyfile(sandbox / 'new.tar.gz.sig', sandbox / 'tampered.tar.gz.sig')
        install('new', 'tampered.tar.gz', expected=1, message='нет действительной подписи')
        assert snapshot(target) == before, 'failed signature mutated target'
        # Real archive, real signature, production updater with only the test key in the outer fixture.
        install('new', 'new.tar.gz')
        assert version() == args.candidate_version, version()
        updated = snapshot(target)
        for directory, mode in parent_modes.items():
            assert not directory.is_symlink() and stat.S_IMODE(directory.stat().st_mode) == mode, (
                'existing directory permissions changed', directory.relative_to(target))
        print(f'PASS {len(parent_modes)} existing directory modes unchanged, including root')
        for path in FIXTURES:
            assert updated[path] == before[path], f'private data/mode changed: {path}'
        assert (target / 'usr/libexec/nightfall-update').read_bytes() == (SRC / 'install-update.sh').read_bytes()
        assert (target / 'etc/nightfall-release.pub').read_bytes() == (SRC / 'luci-theme-nightfall/root/etc/nightfall-release.pub').read_bytes()
        assert (target / 'usr/libexec/nightfall-collector').is_file()
        assert (target / 'usr/lib/lua/luci/i18n/nightfall.zh-cn.lmo').stat().st_size > 0
        assert (target / 'www/luci-static/nightfall/CHANGELOG.md').read_bytes() == (SRC / 'CHANGELOG.md').read_bytes()
        install('old', 'old.tar.gz', expected=1, message='понижение версии запрещено')
        assert snapshot(target) == updated, 'signed downgrade mutated target'
        print(f'PASS signed {args.old_version} → {args.candidate_version}; {len(FIXTURES)} data fixtures unchanged, tamper/downgrade rejected, updater/key intact')
        if args.rootfs:
            print('PASS stock OpenWrt chroot: ' + (args.rootfs / 'etc/openwrt_release').read_text().splitlines()[1])
        print(f'candidate archive SHA256={digest(args.candidate_archive)} size={args.candidate_archive.stat().st_size}')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--rootfs', type=Path, help='SHA-256-verified stock OpenWrt x86_64 rootfs')
    p.add_argument('--old-archive', type=Path, required=True)
    p.add_argument('--old-installer', type=Path, default=SRC / 'install-update.sh')
    p.add_argument('--old-version', default='1.31.2')
    p.add_argument('--candidate-archive', type=Path, required=True)
    p.add_argument('--candidate-installer', type=Path, required=True)
    p.add_argument('--candidate-version', required=True)
    test(p.parse_args())
