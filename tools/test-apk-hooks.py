#!/usr/bin/env python3
"""Native APK hook-order test on a copied, pinned OpenWrt x86 rootfs.
Uses SDK-generated scripts, stock functions.sh and uci-defaults, with a stub
procd-facing init command. Requires root only for isolated CI chroot.
"""
import argparse
import os
from pathlib import Path
import shutil
import subprocess as sp
import tempfile

SRC = Path(__file__).resolve().parents[1]
NAME = 'luci-app-nightfall-monitor'
INIT = SRC / 'luci-app-nightfall-monitor/root/etc/init.d/nightfall-collector'
DEFAULT = SRC / 'luci-app-nightfall-monitor/root/etc/uci-defaults/40_nightfall-collector'


def run(cmd, ok=True):
    p = sp.run([str(x) for x in cmd], text=True, stdout=sp.PIPE, stderr=sp.STDOUT)
    if (p.returncode == 0) != ok:
        raise AssertionError(f'rc={p.returncode}: {cmd}\n{p.stdout}')
    return p.stdout


def put(root, path, text, executable=False):
    f = root / path
    f.parent.mkdir(parents=True, exist_ok=True)
    assert f.parent.resolve().is_relative_to(root.resolve()), f
    if f.is_symlink():
        f.unlink()
    f.write_text(text)
    if executable:
        f.chmod(0o755)
    return f


STUB_INIT = r'''#!/bin/sh
case "$1" in
    running) test -f /tmp/nf-fixture-running ;;
    enabled) test -f /tmp/nf-fixture-enabled ;;
    enable) : > /tmp/nf-fixture-enabled; echo enable >> /tmp/nf-fixture-actions ;;
    disable) rm -f /tmp/nf-fixture-enabled; echo disable >> /tmp/nf-fixture-actions ;;
    stop) rm -f /tmp/nf-fixture-running; echo stop >> /tmp/nf-fixture-actions ;;
    restart) : > /tmp/nf-fixture-running; echo restart >> /tmp/nf-fixture-actions ;;
    start)
        . /usr/share/nightfall/native-test-real-init
        apk_upgrade_start_allowed || exit 0
        : > /tmp/nf-fixture-running
        echo start >> /tmp/nf-fixture-actions
        ;;
    *) exit 1 ;;
esac
'''


def extract_scripts(dump, output):
    """Extract literal script blocks from the actual SDK APK adbdump."""
    lines = dump.read_text().splitlines()
    output.mkdir()
    for hook in ('pre-upgrade', 'post-upgrade', 'pre-deinstall'):
        indexes = [i for i, line in enumerate(lines) if line == f'  {hook}: |']
        assert len(indexes) == 1, f'actual artifact missing/ambiguous {hook}'
        i = indexes[0] + 1
        body = []
        while i < len(lines) and (lines[i].startswith('    ') or not lines[i]):
            body.append(lines[i][4:] if lines[i].startswith('    ') else '')
            i += 1
        text = '\n'.join(body) + '\n'
        assert text.startswith('#!/bin/sh\n'), hook
        if hook in ('pre-upgrade', 'post-upgrade'):
            assert 'export PKG_UPGRADE=1' in text, hook
        path = output / hook
        path.write_text(text)
        run(['sh', '-n', path])
    return output


def test(args):
    assert os.geteuid() == 0, 'chroot tests require isolated root'
    assert (args.rootfs / 'etc/openwrt_release').is_file(), 'expected pinned OpenWrt fixture'
    assert (args.rootfs / 'usr/bin/apk').exists()
    print(run(['chroot', args.rootfs, '/bin/sh', '-c',
               'command -v ls && command -v awk && { command -v stat || echo "stock stat unavailable"; }']))
    with tempfile.TemporaryDirectory(prefix='nf-apk-hooks-') as tmp:
        t = Path(tmp)
        scripts = extract_scripts(args.dump, t / 'actual-sdk-scripts') if args.dump else args.scripts
        for hook in ('pre-upgrade', 'post-upgrade', 'pre-deinstall'):
            assert (scripts / hook).is_file(), hook
        key = t / 'fixture.pem'
        keys = t / 'keys'
        keys.mkdir()
        run(['openssl', 'genpkey', '-algorithm', 'EC', '-pkeyopt', 'ec_paramgen_curve:P-256', '-out', key])
        run(['openssl', 'pkey', '-in', key, '-pubout', '-out', keys / 'fixture.pem'])
        key.chmod(0o600)
        repo = t / 'repo'
        repo.mkdir()
        for version in ('1.30.0-r1', '1.31.2-r1'):
            data = t / ('payload-' + version)
            data.mkdir()
            put(data, 'etc/init.d/nightfall-collector', STUB_INIT, True)
            put(data, 'usr/share/nightfall/native-test-real-init', INIT.read_text())
            put(data, 'usr/libexec/nightfall-relay-names-setup', '#!/bin/sh\necho REVOKED >> /tmp/nf-fixture-actions\nexit 1\n', True)
            put(data, 'etc/uci-defaults/40_nightfall-collector', DEFAULT.read_text(), True)
            put(data, 'usr/share/nightfall/nightfall-monitor.conf.default', 'A=1\n')
            put(data, 'lib/apk/packages/' + NAME + '.list',
                '/etc/init.d/nightfall-collector\n/etc/uci-defaults/40_nightfall-collector\n')
            cmd = [args.apk, 'mkpkg', '--info', 'name:' + NAME, '--info', 'version:' + version,
                   '--info', 'arch:noarch', '--files', data, '--sign-key', key,
                   '--output', repo / (NAME + '-' + version + '.apk')]
            # Even the old fixture has the actual deinstall script; upgrades
            # must not execute it (Relay pairing would be revoked).
            cmd += ['--script', 'pre-deinstall:' + str(scripts / 'pre-deinstall')]
            if version == '1.31.2-r1':
                for hook in ('pre-upgrade', 'post-upgrade'):
                    cmd += ['--script', hook + ':' + str(scripts / hook)]
            run(cmd)
        run([args.apk, '--keys-dir', keys, 'mkndx', '--sign-key', key, '--output',
             repo / 'packages.adb', *sorted(repo.glob('*.apk'))])

        cases = [(False, False, 'none'), (False, True, 'none'),
                 (True, False, 'none'), (True, True, 'none'),
                 (False, False, 'stale'), (False, False, 'public'),
                 (False, False, 'sticky'), (False, False, 'foreign-owner'),
                 (False, False, 'symlink')]
        for enabled, active, recovery in cases:
            r = t / f'root-{int(enabled)}-{int(active)}-{recovery}'
            shutil.copytree(args.rootfs, r, symlinks=True)
            shutil.copyfile(keys / 'fixture.pem', r / 'etc/apk/keys/nightfall-test-only.pem')
            # Only inside the isolated test root, stub procd-facing commands.
            put(r, 'bin/ubus', '#!/bin/sh\necho "{}"\nexit 0\n', True)
            put(r, 'etc/init.d/rpcd', '#!/bin/sh\nexit 0\n', True)
            (r / 'tmp').mkdir(exist_ok=True)
            def apk(*items, ok=True):
                return run([args.apk, '--root', r, '--root-tmpfs=no', '--arch', 'x86_64',
                            '--repositories-file', '/dev/null', '--repository',
                            'file://' + str(repo / 'packages.adb'), *items], ok=ok)
            apk('add', NAME + '=1.30.0-r1')
            # Synthetic data, including sensitive types only, not real secrets.
            saved = {
                'etc/nightfall-monitor.conf': 'DNS_KEEP_HOURS=6\nTG_TOKEN=fixture-token\n',
                'etc/config/nightfall_relay_names': "config lookup 'lookup'\n\toption enabled '1'\n",
                'etc/config/rpcd': "config login 'nightfall_relay_names'\n\toption username 'fixture'\n",
                'etc/config/firewall': "config defaults\n\toption input 'ACCEPT'\n",
                'mnt/sda1/nightfall-history/test': 'fixture history\n',
            }
            for path, text in saved.items():
                put(r, path, text)
            # Stock uci commits may canonicalize formatting; record actual form.
            run(['chroot', r, '/sbin/uci', 'commit'])
            before = {path: (r / path).read_bytes() for path in saved}
            if enabled:
                put(r, 'tmp/nf-fixture-enabled', '')
            if active:
                put(r, 'tmp/nf-fixture-running', '')
            (r / 'etc/uci-defaults/40_nightfall-collector').unlink()
            d = r / 'tmp/nightfall-apk-upgrade'
            if recovery != 'none':
                if recovery == 'symlink':
                    target = r / 'tmp/nf-fixture-target'
                    target.mkdir(mode=0o700)
                    d.symlink_to(target.name, target_is_directory=True)
                else:
                    d.mkdir(mode=0o700)
                put(r, 'tmp/nightfall-apk-upgrade/state', 'running enabled\n')
                if recovery == 'public':
                    d.chmod(0o755)
                elif recovery == 'sticky':
                    d.chmod(0o1700)
                elif recovery == 'foreign-owner':
                    os.chown(d, 65534, 65534)
            apk('add', NAME + '=1.31.2-r1', ok=recovery == 'none')
            assert (r / 'tmp/nf-fixture-enabled').exists() == enabled
            assert (r / 'tmp/nf-fixture-running').exists() == active
            log = r / 'tmp/nf-fixture-actions'
            actions = log.read_text().splitlines() if log.exists() else []
            assert actions == (['stop', 'start'] if active else []), (enabled, active, actions)
            if recovery == 'stale':
                assert (d / 'blocked').exists()
            elif recovery != 'none':
                # Never create a sentinel or remove state in an untrusted directory.
                assert not (d / 'blocked').exists()
                assert (d / 'state').read_text() == 'running enabled\n'
                if recovery == 'symlink':
                    assert d.is_symlink()
            else:
                assert not d.exists()
            assert all((r / path).read_bytes() == data for path, data in before.items()), (enabled, active)
            print(f'PASS native apk upgrade wrappers, real defaults: enabled={enabled} running={active} recovery={recovery}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apk', type=Path, required=True)
    parser.add_argument('--rootfs', type=Path, required=True)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--dump', type=Path)
    source.add_argument('--scripts', type=Path)
    test(parser.parse_args())
