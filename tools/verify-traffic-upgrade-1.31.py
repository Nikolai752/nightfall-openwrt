#!/usr/bin/env python3
"""Offline v1.30.34 -> v1.31 acceptance replay; see docs/audit-v1.31.0.md.

Run in a trusted clone with both Git commits already present. No fetch, router,
packet capture, mounted disk, user histories or Python dependencies are required.
"""
import collections
import ipaddress
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

REPO = Path(__file__).resolve().parents[1]
APP = "luci-app-nightfall-monitor"
LIB = APP + "/root/usr/libexec/"
MOD = APP + "/modules/collector/"
SRC = "nightfall-dns-observer/src/nightfall-dns-observer.c"
CAT = APP + "/root/usr/share/nightfall/apps.list"
FILES = ([SRC, CAT] + [LIB + f for f in ("nightfall-device-map", "nightfall-dns-map", "nightfall-history")]
         + [MOD + f + ".sh.part" for f in ("discovery-dns", "traffic-accounting", "ledger-info", "persistence")])
NOW = 1797934610
D, R, R2 = "192.168.7.10", "192.168.7.20", "192.168.7.21"
U, G = "fd42:7::10", "2001:db8:1234:1008::20"
WAN, ROUTER = "2001:db8:ffff::33", "2001:db8:1234:1008::1"
DM, RM, RM2, SHARED = ("02:00:00:07:00:" + n for n in ("10", "20", "21", "ee"))
MARK = 4194304
# Client, observed link MAC, DNS name, destination, policy mark, RX/TX delta.
FLOWS = [
    (D, DM, "rr1.example.googlevideo.com", "203.0.113.10", 0, 81111, 1555),
    (R, SHARED, "www.google.com", "203.0.113.10", MARK, 41222, 2666),
    (R2, SHARED, "api.telegram.org", "198.51.100.20", 0, 16333, 3777),
    (U, DM, "rr2.example.googlevideo.com", "2001:db8:88::10", MARK, 26444, 4888),
    (D, DM, "api.github.com", "198.51.100.31", MARK, 12555, 5999),
    (R, SHARED, "www.netflix.com", "203.0.113.12", 0, 40666, 6111),
    (G, SHARED, "api.telegram.org", "2001:db8:88::20", MARK, 27777, 7222),
    (WAN, SHARED, "www.netflix.com", "2001:db8:88::31", 0, 98888, 8333),
    (ROUTER, DM, "www.google.com", "2001:db8:88::41", 0, 99999, 9444),
]
OBSERVER = r'''#define DNS_OBSERVER_TEST 1
#define main nightfall_original_selftest
#include "nightfall-dns-observer.c"
#undef main
int main(int argc, char **argv) {
    struct cache c = {0};
    if (argc < 6 || (argc - 3) % 3) return 1;
    unsigned long ts = strtoul(argv[2], NULL, 10);
    for (int i = 3; i < argc; i += 3) {
        FILE *f = fopen(argv[i], "rb");
        unsigned char data[4096];
        if (!f) return 2;
        size_t n = fread(data, 1, sizeof(data), f);
        fclose(f);
        if (parse_dns(data, n, argv[i+1], argv[i+2], &c, ts) != 1) return 3;
    }
    return cache_flush(&c, argv[1], ts) != 0;
}'''
IP = '''#!/bin/sh
case "$*" in
"-4 route show table main") echo "192.168.7.0/24 dev br-lan proto kernel scope link src 192.168.7.1";;
"-o -6 addr show") printf '%s\\n' '12: br-lan inet6 2001:db8:1234:1008::1/61 scope global' '20: eth1 inet6 2001:db8:ffff::1/64 scope global' '12: br-lan inet6 fd42:7::1/64 scope global';;
"-4 addr show") echo ' inet 192.168.7.1/24 scope global br-lan';;
"-o link show") printf '%s\\n' '2: eth1: <BROADCAST,UP,LOWER_UP> mtu 1500' '3: zm_vpn2: <POINTOPOINT,UP,LOWER_UP> mtu 1420';;
"-4 rule show") echo '100: from all fwmark 0x400000/0xff0000 lookup 400';;
"-6 rule show") [ "$PROFILE" = v4 ] || echo '100: from all fwmark 0x400000/0xff0000 lookup 400';;
"-4 route show table 400 default"|"-6 route show table 400 default") echo 'default dev zm_vpn2';;
"-4 route show table main default"|"-6 route show table main default") echo 'default dev eth1';;
"-d link show dev zm_vpn2") echo '3: zm_vpn2: <POINTOPOINT,UP,LOWER_UP> type wireguard';;
esac
exit 0
'''
DATE = '''#!/bin/sh
case "$1" in +%s) echo "$TSEC";; +%Y%m%d) echo 20261222;; *) exec /usr/bin/date "$@";; esac
'''
COLLECT = r'''
APPS=1; STEP=15; wdev=eth1; dtm=0; now=$TSEC
RULES=$ROOT/luci-app-nightfall-monitor/root/usr/share/nightfall/apps.list; RULES_USER=$F/empty
LEASES=$NF_LEASES; DIR=$NF_DIR; CT=$DIR/ct
DEVICE_MAP=$DIR/device.ipmac.map; DEVICE_MAP_BIN=$LIB/nightfall-device-map
DNS_OBSERVER_MAP=$DIR/dns-observer.map; DNS_OBSERVER_APPS=$DIR/dns-observer.apps.map; DNSLOG=$F/empty
. "$MOD/discovery-dns.sh.part"; . "$MOD/traffic-accounting.sh.part"; . "$MOD/ledger-info.sh.part"
do_dns || exit 1
# Replay the documented output boundary of the Steer exporter. Its fetch and
# pagination have their own production-helper test (tools/test-steer-dns-map.sh).
if [ "$PROFILE" = steer ]; then cp "$F/steer.cached" "$DIR/steer-dns.apps.map" || exit 1; fi
for sample in "$DIR"/sample*; do
    cp "$sample" "$CT" && cp "$DIR/lease-${sample##*-}" "$LEASES" || exit 1
    do_devices || exit 1
    dtm=15; TSEC=$((TSEC+15)); now=$TSEC
done
[ "$PROFILE" != reuse ] || archive_devday 20261222
'''
RESTORE = r'''
. "$MOD/traffic-accounting.sh.part"; . "$MOD/persistence.sh.part"
PERSIST_DIR=$F/usb/nightfall; DIR=$NF_DIR; NF_MOUNTS=$F/mounts
persist_need_restore=1; PERSIST_ANY=0; HIST_DAYS=90
restore && restore && test -f "$DIR/restored"
'''


def verify(ok, description):
    if not ok:
        raise SystemExit("FAIL: " + description)


def put(path, data, executable=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(data, encoding="utf-8")
    if executable:
        path.chmod(0o755)


def snapshot(ref, dest):
    sha = subprocess.check_output(["git", "rev-parse", "--verify", "--end-of-options", ref + "^{commit}"],
                                  cwd=REPO, text=True).strip()
    for name in FILES:
        out = dest / name
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(subprocess.check_output(["git", "show", sha + ":" + name], cwd=REPO))
        if name.startswith(LIB):
            out.chmod(0o755)
    print("Source:", ref, sha)
    return dest


def fixture(f):
    put(f/"empty", "")
    put(f/"bin/ip", IP, True)
    put(f/"bin/date", DATE, True)
    # The legacy monthly view tests a hard-coded optional config path. Resolve
    # only that read to the empty fixture; all other sed calls reach the OS tool.
    put(f/"bin/sed", "#!/bin/sh\nif [ \"$3\" = /etc/nightfall-monitor.conf ]; then exec /usr/bin/sed \"$1\" \"$2\" \"$F/empty\"; fi\nexec /usr/bin/sed \"$@\"\n", True)
    put(f/"steer.cached", f"198.51.100.191|OpenAI|{NOW+1200}|chatgpt.com\n203.0.113.10|Telegram|{NOW+1200}|api.telegram.org\n")
    # Stub optional router programs; the acceptance runner is a Linux host, not a router.
    for cmd in ("ubus", "jsonfilter"):
        put(f/"bin"/cmd, "#!/bin/sh\nexit 1\n", True)
    put(f/"neigh", "".join(f"{ip} dev br-lan lladdr {m} REACHABLE\n"
                           for ip, m in ((D, DM), (R, SHARED), (R2, SHARED), (U, DM), (G, SHARED))))
    put(f/"hints", "".join(f"{m}|{ip}\n" for ip, m in ((D, DM), (U, DM), (R, RM), (G, RM), (R2, RM2))))
    for i, (_, _, name, dst, *_) in enumerate(FLOWS):
        a = ipaddress.ip_address(dst)
        qtype = 1 if a.version == 4 else 28
        labels = b"".join(bytes([len(c)]) + c.encode("ascii") for c in name.split(".")) + b"\x00"
        (f/f"answer{i}").write_bytes(struct.pack("!6H", i+1, 0x8180, 1, 1, 0, 0) + labels
                                    + struct.pack("!HH", qtype, 1) + b"\xc0\x0c"
                                    + struct.pack("!HHIH", qtype, 1, 1200, len(a.packed)) + a.packed)
    put(f/"observer.c", OBSERVER)


def env_for(f, root, run, profile):
    return {**os.environ, "PATH":str(f/"bin")+":"+os.environ["PATH"], "LC_ALL":"C", "TZ":"UTC",
            "TSEC":str(NOW), "ROOT":str(root), "LIB":str(root/LIB), "MOD":str(root/MOD), "F":str(f), "PROFILE":profile,
            "NF_DIR":str(run), "NF_CONF":str(f/"empty"), "NF_RULES_USER":str(f/"empty"), "NF_ARCH":"aarch64",
            "NF_DNS_KEEP":"21600", "NF_DNSMAP":str(root/LIB/"nightfall-dns-map"),
            "NF_STEER_BIN":str(f/"no-steer"), "NF_IP":str(f/"bin/ip"), "NF_NEIGH":str(f/"neigh"),
            "NF_LEASES":str(run/"leases"), "NF_HINTS_FILE":str(f/"hints"), "NF_STATIC_MAP":str(f/"empty"),
            "NF_DHCP6_FILE":str(f/"empty"), "NF_JSHN":str(f/"none"), "NF_CONFIRMED_DIR":str(run/"confirmed6"),
            "TMPDIR":str(run)}


def conntrack(i, rx, tx, destination=None):
    src, _, _, dst, mark, *_ = FLOWS[i]
    dst = destination or dst
    family = ipaddress.ip_address(dst).version
    sp = 42000 + i
    return (f"ipv{family} {2 if family==4 else 10} tcp 6 300 ESTABLISHED src={src} dst={dst} "
            f"sport={sp} dport=443 packets=8 bytes={tx} src={dst} dst={src} sport=443 dport={sp} "
            f"packets=12 bytes={rx} mark={mark} zone=0 use=2\n")


def capture(f, root, profile):
    run = root / ("run-"+profile)
    run.mkdir()
    env = env_for(f, root, run, profile)
    observer = root/"test-observer"
    if not observer.exists():
        subprocess.run(["cc", "-O2", "-std=c99", "-I"+str((root/SRC).parent), str(f/"observer.c"),
                        "-o", str(observer)], check=True)
    args = [observer, run/"dns-observer.map", str(NOW)]
    for i, (src, mac, *_) in enumerate(FLOWS):
        args.extend([f/f"answer{i}", src, mac])
    subprocess.run(args, check=True)
    for name, val in (("day.date", "20261222"), ("apps.v", "2"), ("acct.v", "3"), ("router.ips", "192.168.7.1")):
        put(run/name, val+"\n")
    lease = lambda pair: "".join(f"{NOW+36000} {mac} {ip} fixture -\n" for ip, mac in pair)
    if profile == "reuse":
        for i, (rx, tx, mac) in enumerate(((3000, 1000, RM), (3700, 1050, RM),
                                          (3733, 1061, "02:00:00:07:00:23"), (4183, 1091, "02:00:00:07:00:23"))):
            put(run/f"sample-{i}", conntrack(1, rx, tx))
            put(run/f"lease-{i}", lease([(R, mac)]))
    else:
        for i in range(2):
            packets = "".join(conntrack(j, 2000+i*r[5], 1000+i*r[6]) for j, r in enumerate(FLOWS))
            if profile == "steer":
                packets += conntrack(0, 2000+i*9500, 1000+i*1100, "198.51.100.191")
            put(run/f"sample-{i}", packets)
            put(run/f"lease-{i}", lease([(D, DM), (R, RM), (R2, RM2)]))
    subprocess.run(["sh", "-c", COLLECT], env=env, check=True)
    return run


def ledger(run, name):
    return [s.split(None if name == "dev.day" else "|") for s in (run/name).read_text().splitlines()]


def compare_flows(f, roots):
    for profile in ("dual", "v4", "steer", "reuse"):
        a, b = [capture(f, root, profile) for root in roots]
        for name in ("dns-observer.map", "dns-observer.apps.map", "device.ipmac.map"):
            verify((a/name).read_bytes() == (b/name).read_bytes(), profile+" "+name)
        old, new = ledger(a, "apps.day"), ledger(b, "apps.day")
        if profile == "reuse":
            verify(old == new == [[R, "Google", "VPN", "1183", "91"]], "DHCP reuse preserves the full app delta")
            archived = lambda r: {p[4]:(int(p[2]), int(p[3])) for p in (l.split() for l in (r/"dev.daily").read_text().splitlines())}
            verify(archived(a) == {"02:00:00:07:00:23":(1183,91)}, "reproduce old reassignment")
            verify(archived(b) == {RM:(700,50), "02:00:00:07:00:23":(450,30), "?":(33,11)}, "new owner boundaries")
            print("DHCP reuse: unchanged Google/VPN 1183/91; A 700/50, B 450/30, unconfirmed 33/11")
            continue
        expected = [[r[0], app, "VPN" if r[4] else "Direct", str(r[5]), str(r[6])]
                    for r, app in zip(FLOWS, ("YouTube","Google","Telegram","YouTube","GitHub","Netflix"))]
        if profile == "steer":
            # A cached Steer answer supplies a name only where there is no
            # stronger client-scoped Observer evidence for the same destination.
            steer = [D, "OpenAI", "Direct", "9500", "1100"]
            for ledger_rows in (old, new):
                hits = [r for r in ledger_rows if r[1] == "OpenAI"]
                verify(len(hits) == 1 and hits[0][:5] == steer, "cached Steer fallback")
            verify(next(r for r in old if r[1] == "OpenAI") == next(r for r in new if r[1] == "OpenAI"), "Steer source metadata")
            expected.append(steer)
            old, new = [r[:5] for r in old], [r[:5] for r in new]
        verify(sorted(old) == sorted(expected), "baseline service/route/bytes")
        wanted = [r[:] for r in expected]
        if profile == "v4":
            next(r for r in wanted if r[0] == U)[2] = "Unknown"
        wanted.append([G, "Telegram", "Unknown" if profile == "v4" else "VPN", "27777", "7222"])
        verify(sorted(new) == sorted(wanted), "candidate service/route/bytes, no router or WAN devices")
        for name in ("apps.ip.day", "dev.day"):
            old_detail = ledger(a, name)
            new_detail = [r for r in ledger(b, name) if r[0] != G]
            if profile == "v4" and name == "apps.ip.day":
                next(r for r in old_detail if r[0] == U)[2] = "Unknown"
            verify(sorted(old_detail) == sorted(new_detail), profile+" "+name)
        if profile == "steer":
            print("Steer: cached OpenAI fallback adds 9500/1100, client-specific Observer still wins the shared CDN.")
        else:
            print(profile+": six shared flows RX/TX 218331/24996; confirmed LAN IPv6 adds 27777/7222")


def archive_case(f, roots):
    # Synthetic archive only: values are generated, never exported from a real router.
    usb = f/"usb/nightfall"
    put(f/"mounts", f"/dev/root / ext4 rw 0 0\n/dev/sda1 {usb.parent} exfat rw 0 0\n")
    apps, ips, devices = [], [], collections.defaultdict(lambda:[0,0])
    names = ("YouTube","Telegram","GitHub","Netflix","OpenAI","Прочее · example.org")
    for i in range(503):
        ip, route, name = f"192.0.2.{10+i//12}", ("Direct","VPN")[(i%12)//6], names[i%6]
        rx, tx = 1_000_000 + i*27777, 2000 + i*91
        apps.append(f"{ip}|{name}|{route}|{rx}|{tx}")
        ips.append(f"{ip}|198.51.100.{1+i%12}|{route}|{rx}|{tx}")
        devices[ip][0] += rx; devices[ip][1] += tx
    for name, rows in (("apps.day", apps), ("apps.ip.day", ips), ("apps.hist", ["20261221|"+r for r in apps]),
                       ("apps.ip.hist", ["20261221|"+r for r in ips])):
        put(usb/name, "\n".join(rows)+"\n")
    put(usb/"dev.day", "".join(f"{ip} {d} {u}\n" for ip,(d,u) in devices.items()))
    put(usb/"dev.daily", "".join(f"20261221 {ip} {d} {u} "+("-" if i%2 else f"02:00:00:07:00:{i:02x}")+"\n"
                                 for i,(ip,(d,u)) in enumerate(devices.items())))
    total = tuple(sum(v[j] for v in devices.values()) for j in (0,1))
    for name, data in (("day.date","20261222"),("apps.v","2"),("acct.v","3"),
                       ("traffic.daily","20261221 %d %d\n20261222 %d %d" % (total+total))):
        put(usb/name, data+"\n")
    results = []
    views = (("apps",),("apps","summary"),("apps","today"),("apps","archive","20261221"),
             ("devices",),("devdaily",),("traffic",))
    for root in roots:
        ram=root/"restored"; ram.mkdir()
        env=env_for(f, root, ram, "dual")
        subprocess.run(["sh","-c",RESTORE],env=env,check=True)
        for p in usb.iterdir():
            verify(p.read_bytes()==(ram/p.name).read_bytes(), "non-destructive double restore: "+p.name)
        obj = {v:json.loads(subprocess.check_output(["sh",root/LIB/"nightfall-history",*v],env=env)) for v in views}
        daily=obj["apps","today"]["day"]
        verify(len(daily)==503 and tuple(sum(r[q] for r in daily) for q in (3,4))==total,"503 daily rows and all bytes")
        verify(len(obj["apps","archive","20261221"]["iphist"])==503 and len(obj["devdaily",]["rows"])==42, "legacy archives")
        results.append(obj)
    # The device chart now exposes the calendar day from the router. Require
    # that exact addition, while still comparing every pre-existing field.
    expected, actual = results
    expected["devices",]["today"] = (usb/"day.date").read_text().strip()
    for view in views:
        verify(expected[view] == actual[view], "history API response: " + " ".join(view))
    print("History: 503 synthetic rows, 10 unchanged files, double restore, 7 views including the router day.")


if __name__ == "__main__":
    if len(sys.argv)>3:
        raise SystemExit("Usage: python3 tools/verify-traffic-upgrade-1.31.py [baseline-ref] [candidate-ref]")
    refs=(sys.argv[1:] + ["HEAD"])[:2] if len(sys.argv)>1 else ["v1.30.34","HEAD"]
    with tempfile.TemporaryDirectory(prefix="nightfall-traffic-replay-") as tmp:
        base=Path(tmp); f=base/"fixtures"; fixture(f)
        roots=[snapshot(ref,base/label) for ref,label in zip(refs,("old","new"))]
        compare_flows(f,roots)
        archive_case(f,roots)
    print("PASS: known traffic recognition preserved on these fixtures.")
