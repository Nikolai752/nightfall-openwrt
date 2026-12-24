#!/usr/bin/env python3
"""Exercise the installer's real state() JSON emitter, without running the installer."""
import argparse
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import tempfile


def verify(source, rootfs=None):
    match = re.search(r"^state\(\) \{\n.*?^\}", source, re.M | re.S)
    assert match, "Could not locate the installer's state()"
    state = match.group()
    env = dict(os.environ, LC_ALL="C")
    if rootfs:
        # The existing native CI job supplies a SHA-256-verified OpenWrt rootfs.
        rootfs = rootfs.resolve()
        bb = [
            str(rootfs / "lib/ld-musl-x86_64.so.1"), "--library-path",
            f"{rootfs}/lib:{rootfs}/usr/lib", str(rootfs / "bin/busybox"),
        ]
        wrappers = "\n".join(
            f'{app}() {{ {shlex.join(bb + [app])} "$@"; }}'
            for app in ("sed", "tr", "mktemp", "mv")
        )
        modes = [("stock OpenWrt BusyBox", bb + ["ash"], wrappers, True)]
    else:
        # Ubuntu's tr supports character classes. Model the actual class-disabled
        # BusyBox expansion of [:cntrl:] as its eight literal ASCII bytes.
        # All other tr calls use the real host tr (including the repaired range).
        shim = r"""tr() {
    if [ "$#" -eq 2 ] && [ "$1" = -d ] && [ "$2" = '[:cntrl:]' ]; then
        command tr -d '\133\072\143\156\164\162\154\135'
    else
        command tr "$@"
    fi
}"""
        modes = [
            ("host GNU tr", ["sh"], "", False),
            ("OpenWrt class-disabled tr shim", ["sh"], shim, True),
        ]

    guard = ("Пакет luci-theme-nightfall уже установлен. "
             "Используйте пакетный менеджер вместо TAR.")
    path = "nightfall-dns-observer: [docs/PACKAGED-INSTALLS.md] /tmp/coreutils-base64"
    unicode = "Русский / 简体中文 / 🐝 / \u0085\u2028\u2029"
    # Shell arguments cannot contain NUL; cover all other C0 bytes and DEL.
    controls = "".join(chr(c) for c in range(1, 32)) + "\x7f"
    cases = [
        (guard, guard),
        (path, path),
        (unicode, unicode),
        (f"A{controls}B", "AB"),
        ('A"\\B: [C]', "A  B: [C]"),
        ("", ""),
    ]

    for name, shell, wrappers, classes_disabled in modes:
        # Confirm the fixture actually reproduces the original bug.
        if classes_disabled:
            old = subprocess.check_output(
                shell + ["-c", wrappers + "\nprintf '%s' 'luci-theme-nightfall' | tr -d '[:cntrl:]'"],
                env=env,
            )
            assert old == b"ui-heme-ighfa", f"{name}: wrong class-disabled fixture: {old!r}"

        # Run the production state(), including its temp file and atomic move.
        # Only the isolated status path and command wrappers are supplied here.
        script = wrappers + "\n" + state + '\nUI=1; CHECK=0; ST=$1; state error 100 "$2"'
        with tempfile.TemporaryDirectory(prefix="nightfall-updater-state-") as tmp:
            status = Path(tmp) / "nightfall-update.status"
            for message, expected in cases:
                subprocess.run(
                    shell + ["-c", script, "state-test", str(status), message],
                    env=env, check=True, capture_output=True,
                )
                raw = status.read_bytes()
                assert raw.endswith(b"\n") and raw.count(b"\n") == 1, (name, raw)
                actual = json.loads(raw.decode("utf-8"))
                assert actual == {"state": "error", "pct": 100, "msg": expected}, (name, actual)
                assert list(Path(tmp).iterdir()) == [status], "Leaked temporary state file"
        print(f"PASS: {name}: single-line JSON, intact package/path, quotes/controls, UTF-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--rootfs", type=Path, help="Verified official x86_64 OpenWrt rootfs")
    args = parser.parse_args()
    installer = Path(__file__).resolve().parents[1] / "install-update.sh"
    verify(installer.read_text(encoding="utf-8"), args.rootfs)
