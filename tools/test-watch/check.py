"""Test the signed candidate's watcher in a disposable OpenWrt BusyBox root.
Run in a private user/PID/network namespace. Mount tables and process samples
are fixtures. No physical mounts, network peers, or actual service changes.
"""
from pathlib import Path
import tempfile, os, sys, shutil, subprocess as sp, tarfile, time

assert os.geteuid() == 0
with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)/'stock'
    shutil.copytree(sys.argv[1], root, symlinks=True)
    with tarfile.open('dist/nightfall-root.tar.gz') as tar:
        for path, source in [('usr/libexec/nightfall-watch','watch'),('etc/init.d/nightfall-watch','init')]:
            info = tar.getmember('./'+path)
            content = tar.extractfile(info).read()
            assert info.mode == 0o755 and content == Path('tools/test-watch',source).read_bytes()
            (root/path).write_bytes(content)
            (root/path).chmod(info.mode)
    def write(path, data):
        f = root/path
        f.parent.mkdir(exist_ok=True, parents=True)
        f.write_text(data)
        return f
    def tool(name, text):
        path = root/'fixture'/name
        write(path,'#!/bin/sh\n'+text+'\n').chmod(0o755)
    cmd = ['chroot',str(root),'/bin/ash','-c','PATH=/fixture:/bin:/usr/bin:/sbin:/usr/sbin; export PATH; exec /usr/libexec/nightfall-watch "$1"','test']
    write('dev/null','')
    write('proc/uptime','12345.67 1')
    write('proc/meminfo','MemAvailable: 314159 kB')
    write('proc/sys/fs/file-nr','123 0 65536')
    write('proc/961/status','State: S (sleeping)\nVmRSS: 512 kB\n')
    write('proc/961/limits','Max open files 1024 4096 files')
    for n in range(4):
        (root/'proc/961/fd').mkdir(exist_ok=True)
        (root/f'proc/961/fd/{n}').symlink_to('socket:[1234]')
    tool('pidof','[ "$1" = ubusd ] && echo 961')
    tool('pgrep','exit 1')
    tool('ubus','echo SECRET-DO-NOT-LOG; [ ! -e /tmp/down ]')
    tool('curl','case "$*" in */ubus) echo \'{"result":[0,{"access":true}]}\';; *) echo 403;; esac')
    tool('df','echo header; echo "/dev/sda1 20000 1 $(cat /tmp/free) 1% /mnt/flash"')
    tool('sleep','if [ "$1" = 30 ]; then echo ready > /tmp/ready; read tick < /tmp/tick; fi')
    write('tmp/free','19999')
    pipe = root/'tmp/tick'
    os.mkfifo(pipe)
    fd = os.open(pipe,os.O_RDWR)
    mounts=write('proc/mounts','')
    rw='/dev/sda1 /mnt/flash exfat rw,noatime 0 0\n'
    flash=root/'mnt/flash'
    flash.mkdir(parents=True)
    history=write('mnt/flash/nightfall/hist.fine','previous data')
    logs=flash/'nightfall-watch-v2'
    ram=root/'tmp/nightfall-watch'
    ready=root/'tmp/ready'
    p=sp.Popen(cmd+['run'])
    def tick(first=False):
        if not first:
            ready.unlink()
            os.write(fd,b'next\n')
        until=time.monotonic()+6
        while not ready.exists():
            assert p.poll() is None and time.monotonic()<until, ('watcher stopped',p.poll())
            time.sleep(.01)
        return (ram/'latest').read_text()
    try:
        row=tick(True)
        print(row.strip(),flush=True)
        assert 'ubusd=961:S:512:4/1024' in row and 'available_kb=314159' in row
        assert 'state=ok' in row and 'ram_only' in row and not logs.exists()
        assert sp.run(cmd+['run'],timeout=3).returncode!=0
        assert sp.check_output(cmd+['status'],text=True)==row
        print('PASS stock ash, fd/RSS/limits, status, lock and missing mount',flush=True)
        down=write('tmp/down','')
        mounts.write_text(rw.replace(' rw,',' ro,'))
        assert 'state=bus_error' in tick() and not logs.exists()
        mounts.write_text(rw)
        write('tmp/free','123')
        down.unlink()
        assert 'event=recovered' in tick() and not logs.exists()
        write('tmp/free','19999')
        logs.symlink_to(flash/'nightfall')
        down.touch()
        assert 'ram_only' in tick() and not (flash/'nightfall/current.log').exists()
        logs.unlink()
        down.unlink()
        assert 'event=recovered' in tick()
        log=logs/'current.log'
        assert len(log.read_text().splitlines())==5 and 'SECRET' not in log.read_text()
        print('PASS read-only, low space, symlink, reconnect, pre-failure records, recovery, no payload',flush=True)
        with log.open('ab') as f: f.truncate(4194304)
        down.touch()
        tick()
        assert (logs/'previous.log').stat().st_size==4194304 and 'bus_error' in log.read_text()
        mounts.write_text('')
        old=log.read_bytes()
        for i in range(70):tick()
        assert log.read_bytes()==old and len((ram/'pending').read_text().splitlines())==60
        mounts.write_text(rw)
        down.unlink()
        tick()
        assert len(log.read_text().splitlines())==62 and history.read_text()=='previous data'
        print('PASS 4 MiB rotation, bounded RAM queue during 70 missing USB cycles, old history unchanged',flush=True)
    finally:
        if p.poll() is None: p.terminate()
        p.wait(timeout=5)
        os.close(fd)
