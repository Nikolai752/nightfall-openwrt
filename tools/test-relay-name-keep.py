#!/usr/bin/env python3
"""Read only stock sysupgrade -l inside a disposable OpenWrt fixture root."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

p = argparse.ArgumentParser()
p.add_argument('--rootfs', required=True, type=Path)
args = p.parse_args()
repo = Path(__file__).resolve().parents[1]
keep = repo / 'luci-app-nightfall-monitor/root/lib/upgrade/keep.d/nightfall-relay-names'
expected = {
    '/etc/config/nightfall_relay_names', '/etc/config/rpcd', '/etc/config/uhttpd',
    '/etc/uhttpd-relay.crt', '/etc/uhttpd-relay.key', '/etc/uhttpd-relay.pem',
}
assert set(keep.read_text().splitlines()) == expected
assert shutil.which('unshare') and shutil.which('chroot')
with tempfile.TemporaryDirectory(prefix='nf-keep-native-') as d:
    root = Path(d) / 'rootfs'
    shutil.copytree(args.rootfs, root, symlinks=True)
    for name in expected:
        dst = root / name.lstrip('/')
        dst.parent.mkdir(parents=True, exist_ok=True)
        if not dst.exists():
            dst.write_text('synthetic file for sysupgrade list fixture only\n')
    userns = [] if os.geteuid() == 0 else ['--user', '--map-root-user']
    command = ['unshare', *userns, '--mount', '--pid', '--fork',
               'chroot', str(root), '/sbin/sysupgrade', '-l']
    def listed():
        out = subprocess.run(command, capture_output=True, text=True, timeout=30)
        assert out.returncode == 0, out.stderr
        return set(out.stdout.splitlines())
    before = listed()
    # Stock uhttpd keep list only has the original TLS paths.
    assert not (before & {x for x in expected if x.startswith('/etc/uhttpd-relay')})
    shutil.copy2(keep, root / 'lib/upgrade/keep.d/nightfall-relay-names')
    after = listed()
    assert expected <= after, expected - after
    print('PASS: actual stock sysupgrade -l includes all six Relay config/TLS paths only after explicit keep list')
