#!/usr/bin/env python3
"""Verify canonical version mapping without Git history or source mtimes."""
from pathlib import Path
import json
import os
import subprocess as sp
import tempfile

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'tools/nightfall-apk-version.py'


def test():
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
    with tempfile.TemporaryDirectory() as d:
        j = Path(d) / 'version.json'
        cases = {
            '1.31.2': '1.31.2', '1.31.3-alpha.9': '1.31.3_alpha9',
            '1.31.3-alpha10': '1.31.3_alpha10', '1.31.3-beta.1': '1.31.3_beta1',
            '1.31.3-rc.2': '1.31.3_rc2', '1.31.3-test.1259': '1.31.3_pre1259',
            '1.31': None, 'v1.31.2': None, '1.31.2-dev.1': None,
            '1.31.2-test.01': None, '1.031.2': None, '1.31.2+local': None,
            '1.31.2-r1': None, '1.31.2\nrogue': None, 123: None,
        }
        for value, expected in cases.items():
            j.write_text(json.dumps({'version': value, 'build': '20261224'}))
            p = sp.run(['python3', str(SCRIPT), str(j)], capture_output=True, text=True, env=env)
            if expected is None:
                assert p.returncode != 0 and not p.stdout.strip(), (value, p.stdout, p.stderr)
            else:
                assert p.returncode == 0 and p.stdout.strip() == expected, (value, p.stdout, p.stderr)
                os.utime(j, (1, 1))
                q = sp.check_output(['python3', str(SCRIPT), str(j)], text=True, env=env)
                assert q == p.stdout
        print(f'PASS {len(cases)} deterministic APK version mappings and invalid inputs')


if __name__ == '__main__':
    test()
