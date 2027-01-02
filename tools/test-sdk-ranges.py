#!/usr/bin/env python3
"""Deterministic regressions for the HTTPS range/size/digest gates; no network."""
import hashlib
import importlib.util
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('sdk_ranges', Path(__file__).with_name('download-sdk-ranges.py'))
sdk = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sdk)


class SDK(unittest.TestCase):
    def test_complete_retries_only_interrupted_piece(self):
        data = bytes(range(37))
        pin = hashlib.sha256(data).hexdigest()
        seen = []
        def read(url, first, last, total, path, timeout):
            seen.append(first)
            if first == 5 and seen.count(5) == 1:
                path.write_bytes(data[first:first+1])
                raise OSError('interrupted')
            path.write_bytes(data[first:last+1])
        with tempfile.TemporaryDirectory() as work:
            dest = Path(work) / 'sdk'
            sdk.download('https://sdk.invalid/test', dest, pin, len(data), block=5, workers=2, fetch=read, backoff=0)
            self.assertEqual(dest.read_bytes(), data)
            self.assertEqual(sorted(seen), [0,5,5,10,15,20,25,30,35])

    def test_invalid_archive_never_replaces_destination(self):
        for error in ('digest','short','unavailable','timeout'):
            with self.subTest(error=error), tempfile.TemporaryDirectory() as work:
                dest = Path(work) / 'sdk'
                dest.write_bytes(b'previous-good')
                def read(url, first, last, total, path, timeout):
                    if error == 'unavailable': raise sdk.RangeUnavailable('200')
                    if error == 'timeout': raise OSError('timeout')
                    path.write_bytes((b'x' if error=='short' else b'z')*(1 if error=='short' else last-first+1))
                with self.assertRaises((OSError, ValueError, sdk.RangeUnavailable)):
                    sdk.download('https://sdk.invalid/test', dest, hashlib.sha256(b'a'*17).hexdigest(), 17, block=4, fetch=read, backoff=0)
                self.assertEqual(dest.read_bytes(), b'previous-good')
                self.assertEqual(list(Path(work).iterdir()), [dest])

    def test_content_range_and_transport(self):
        for code,header,body,rc,ok in [('206','bytes 2-4/7',b'abc',0,True),('206','bytes 0-2/7',b'abc',0,False),('206','bytes 2-4/8',b'abc',0,False),('200','',b'abc',0,False),('206','bytes 2-4/7',b'ab',0,False),('000','',b'',60,False)]:
            with self.subTest(code=code,header=header,body=body,rc=rc),tempfile.TemporaryDirectory() as work:
                t=Path(work)/'piece'
                def curl(args, **kw):
                    self.assertEqual(args[args.index('--proto')+1], '=https')
                    self.assertEqual(args[args.index('--proto-redir')+1], '=https')
                    self.assertEqual(args[args.index('--max-filesize')+1], '3')
                    self.assertEqual(args[args.index('--range')+1], '2-4')
                    self.assertNotIn('--insecure', args)
                    t.write_bytes(body)
                    return subprocess.CompletedProcess(args, rc, code+'\t'+header, '')
                with patch.object(sdk.subprocess,'run',curl):
                    if ok: sdk.get_range('https://sdk.invalid/test',2,4,7,t,10)
                    else:
                        with self.assertRaises((OSError,sdk.RangeUnavailable)):
                            sdk.get_range('https://sdk.invalid/test',2,4,7,t,10)

if __name__ == '__main__':
    unittest.main()
