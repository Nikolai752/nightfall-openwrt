#!/usr/bin/env python3
"""Fixture-only pairing tests, optionally using native UCI from an OpenWrt rootfs.
No router, credentials, or live configuration are touched.
"""
import argparse
import os
import pathlib
import pty
import re
import select
import shlex
import shutil
import subprocess
import tempfile
import time

parser = argparse.ArgumentParser()
parser.add_argument('--rootfs', type=pathlib.Path, help='Extracted OpenWrt x86_64 rootfs containing musl and UCI')
args = parser.parse_args()
if args.rootfs:
    r = args.rootfs.resolve()
    ash = [str(r / 'lib/ld-musl-x86_64.so.1'), '--library-path', str(r / 'lib') + ':' + str(r / 'usr/lib'), str(r / 'bin/busybox'), 'ash']
    uci = [str(r / 'lib/ld-musl-x86_64.so.1'), '--library-path', str(r / 'lib') + ':' + str(r / 'usr/lib'), str(r / 'sbin/uci')]
else:
    ash = ['busybox','ash']
    assert shutil.which('busybox'), 'BusyBox ash required'
    uci = ['uci']
    if not shutil.which('uci'):
        parser.error('UCI not installed; supply --rootfs')
assert shutil.which('openssl'), 'OpenSSL CLI required'
source = (pathlib.Path(__file__).resolve().parents[1] / 'luci-app-nightfall-monitor/root/usr/libexec/nightfall-relay-names-setup').read_text()
username = 'nightfall-relay-names'
password = 'fixture-only-1234567890-abcd'
peer = '02:00:00:00:00:11'
excluded = '02:00:00:00:00:22'


def terminal(command, passwords):
    pid, fd = pty.fork()
    if pid == 0:
        os.execv(command[0], command)
    content, deadline, sent = b'', time.monotonic() + 15, 0
    try:
        while time.monotonic() < deadline:
            if select.select([fd], [], [], 0.1)[0]:
                try:
                    data = os.read(fd, 4096)
                except OSError:
                    break
                if not data:
                    break
                content += data
                prompts = [b'(24', 'Повторите пароль: '.encode()]
                if sent < len(passwords) and prompts[sent] in content:
                    # Wait until full first prompt is printed; terminal echo is off.
                    if sent == 0 and b': ' not in content:
                        continue
                    os.write(fd, (passwords[sent] + '\n').encode())
                    sent += 1
            done, status = os.waitpid(pid, os.WNOHANG)
            if done:
                return os.waitstatus_to_exitcode(status), content.decode(errors='replace')
        done, status = os.waitpid(pid, os.WNOHANG)
        if done:
            return os.waitstatus_to_exitcode(status), content.decode(errors='replace')
        if sent == len(passwords):
            _, status = os.waitpid(pid, 0)
            return os.waitstatus_to_exitcode(status), content.decode(errors='replace')
        raise AssertionError(f'PTY timeout: prompts sent {sent}')
    finally:
        os.close(fd)
        try:
            os.kill(pid, 9)
        except ProcessLookupError:
            pass
        try:
            os.waitpid(pid, 0)
        except ChildProcessError:
            pass


with tempfile.TemporaryDirectory(prefix='nf-names-fixture.') as d:
    t = pathlib.Path(d)
    binpath, config, locks = (t / x for x in ('bin', 'config', 'locks'))
    for p in (binpath, config, locks):
        p.mkdir()

    def script(name, program):
        p = binpath / name
        p.write_text('#!/bin/sh\n' + program + '\n')
        p.chmod(0o755)
        return p

    script('uci', 'exec ' + ' '.join(map(shlex.quote, uci)) + ' -c ' + shlex.quote(str(config)) + ' "$@"')
    script('id', 'printf "0\\n"')
    script('ubus', 'printf "nightfall.relay.names\\n"')
    restart = script('rpcd-init', f'[ "$1" = restart ] && echo restart >> {shlex.quote(str(t / "restart.log"))}')
    passwd = t / 'passwd'
    passwd.write_text('root:x:0:0:root:/root:/bin/ash\n')
    release = t / 'release'
    release.write_text("DISTRIB_RELEASE='25.12.7'\n")
    original = "config rpcd\n\toption timeout '30'\nconfig login\n\toption username 'root'\n\toption password '$p$root'\n\tlist read '*'\n\tlist write '*'\nconfig login 'another'\n\toption username 'other'\n\toption password '$p$other'\n\tlist read 'something'\n"
    rpc = config / 'rpcd'
    rpc.write_text(original)
    own = config / 'nightfall_relay_names'
    target = t / 'setup'
    replacements = {
        'PATH=/usr/sbin:/usr/bin:/sbin:/bin': f'PATH={binpath}:/usr/sbin:/usr/bin:/sbin:/bin',
        'configdir=/etc/config': f'configdir={config}',
        'passwd_file=/etc/passwd': f'passwd_file={passwd}',
        'release_file=/etc/openwrt_release': f'release_file={release}',
        'rpc_init=/etc/init.d/rpcd': f'rpc_init={restart}',
        'lock=/var/lock/nightfall-relay-names-setup.lock': f'lock={locks}/lock',
    }
    patched = source
    for a, b in replacements.items():
        assert patched.count(a) == 1, a
        patched = patched.replace(a, b)
    target.write_text(patched)
    target.chmod(0o755)

    def get(key):
        return subprocess.check_output(uci + ['-c', str(config), '-q', 'get', key], text=True).strip()

    def absent(key):
        return subprocess.run(uci + ['-c', str(config), '-q', 'get', key], capture_output=True).returncode != 0

    # Do not let a host stty accidentally satisfy the stock ash test.
    script('stty', 'exit 127')
    command = ash + [str(target)]
    # Default off, and invalid peer cannot create configuration or credentials.
    result = subprocess.run(command + ['enable', '00:00:00:00:00:00'], capture_output=True)
    assert result.returncode and not own.exists() and rpc.read_text() == original
    # Successful enable through an actual non-echo TTY + native UCI.
    code, output = terminal(command + ['enable', peer, excluded], [password, password])
    assert code == 0, output
    assert password not in output and '$6$' not in output
    assert get('nightfall_relay_names.lookup.enabled') == '1'
    assert get('nightfall_relay_names.lookup.peer') == peer
    assert get('nightfall_relay_names.lookup.exclude') == excluded
    assert get('rpcd.nightfall_relay_names.username') == username
    assert get('rpcd.nightfall_relay_names.read') == username
    assert absent('rpcd.nightfall_relay_names.write')
    first_hash = get('rpcd.nightfall_relay_names.password')
    assert re.fullmatch(r'\$6\$[A-Za-z0-9./]{1,16}\$[A-Za-z0-9./]{86}', first_hash)
    assert subprocess.check_output(['openssl', 'passwd', '-6', '-salt', first_hash.split('$')[2], '-stdin'], input=password+'\n', text=True).strip() == first_hash
    assert get('rpcd.@login[0].username') == 'root' and get('rpcd.@login[0].read') == '*'
    assert get('rpcd.another.read') == 'something'
    assert own.stat().st_mode & 0o777 == 0o600 and rpc.stat().st_mode & 0o777 == 0o600
    # Re-pair rotates the hash and keeps the single account, no password in output.
    code, output = terminal(command + ['enable', peer], [password, password])
    assert code == 0, output
    assert get('rpcd.nightfall_relay_names.password') != first_hash and password not in output
    assert absent('nightfall_relay_names.lookup.exclude')
    # Disable removes only managed login, preserves other login and makes service OFF.
    result = subprocess.run(command + ['disable'], capture_output=True)
    assert result.returncode == 0, result.stderr
    assert get('nightfall_relay_names.lookup.enabled') == '0'
    assert absent('rpcd.nightfall_relay_names') and get('rpcd.another.username') == 'other'
    # Collision with a separate username fails closed.
    rpc.write_text(original+"config login 'foreign'\n\toption username 'nightfall-relay-names'\n\tlist read 'unrelated'\n")
    contents = rpc.read_text()
    result = subprocess.run(command + ['enable', peer], capture_output=True)
    assert result.returncode and rpc.read_text() == contents
    # A same-name foreign section is never overwritten; disable still shuts lookup OFF.
    rpc.write_text(original+"config login 'nightfall_relay_names'\n\toption username 'someone-else'\n\tlist read 'personal'\n")
    own.write_text(f"config lookup 'lookup'\n\toption enabled '1'\n\toption peer '{peer}'\n")
    contents = rpc.read_text()
    result = subprocess.run(command + ['disable'], capture_output=True)
    assert result.returncode and rpc.read_text() == contents
    assert get('nightfall_relay_names.lookup.enabled') == '0'
    # A pre-existing Unix account is not silently reused.
    rpc.write_text(original)
    passwd.write_text(passwd.read_text() + username + ':x:1000:1000::/:/bin/ash\n')
    result = subprocess.run(command + ['enable', peer], capture_output=True)
    assert result.returncode and rpc.read_text() == original
    print('PASS: native BusyBox ash without stty, UCI pairing, hash, re-pair, disable, permissions, collisions, and hidden terminal input')
