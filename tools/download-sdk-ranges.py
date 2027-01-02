#!/usr/bin/env python3
"""CI only. Fetch a large HTTPS object in bounded ranges, never accept it without its pin."""
import concurrent.futures
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import time


class RangeUnavailable(Exception):
    pass


def get_range(url, first, last, total, target, timeout):
    size = last - first + 1
    cmd = ["curl", "--disable", "--http1.1", "--proto", "=https", "--proto-redir",
           "=https", "-fsSL", "--range", f"{first}-{last}", "--max-filesize", str(size),
           "--connect-timeout", "15", "--max-time", str(timeout),
           "--write-out", "%{http_code}\\t%header{content-range}", "--output", str(target), url]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    code, _, content_range = res.stdout.strip().partition("\t")
    if code in {"200", "416"} or res.returncode in (1, 3, 60, 63):
        raise RangeUnavailable(f"range rejected (HTTP {code}, curl {res.returncode})")
    if res.returncode:
        raise OSError(f"curl {res.returncode}: {res.stderr.strip()[:160]}")
    if code != "206" or content_range.lower() != f"bytes {first}-{last}/{total}":
        raise RangeUnavailable(f"unexpected HTTP {code} or Content-Range for {first}-{last}")
    if not target.is_file() or target.stat().st_size != size:
        raise OSError(f"short range {first}-{last}")


def download(url, dest, pin, size, *, block=4*1024*1024, workers=4, budget=840,
             fetch=get_range, backoff=2):
    if not url.startswith("https://") or min(size, block, workers, budget) <= 0:
        raise ValueError("invalid pinned HTTPS transfer")
    deadline, cancel = time.monotonic() + budget, threading.Event()
    offsets = range(0, size, block)
    with tempfile.TemporaryDirectory(prefix="nf-sdk-ranges-", dir=dest.parent) as tmp:
        tmp = Path(tmp)
        def piece(first):
            last = min(first + block, size) - 1
            for attempt in range(4):
                remaining = int(deadline - time.monotonic())
                if cancel.is_set() or remaining < 1:
                    raise RuntimeError("range transfer budget exhausted or cancelled")
                try:
                    fetch(url, first, last, size, tmp / str(first), min(remaining, 180))
                    return
                except OSError:
                    if attempt == 3:
                        raise
                    cancel.wait(min(backoff * (attempt + 1), remaining))
        # One probe avoids several concurrent full-file downloads on servers
        # without byte ranges. Max-filesize bounds that very first response too.
        piece(0)
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
            jobs = [pool.submit(piece, off) for off in offsets[1:]]
            try:
                for job in concurrent.futures.as_completed(jobs):
                    job.result()
            finally:
                cancel.set()
                for job in jobs:
                    job.cancel()
        complete = tmp / "complete"
        h = hashlib.sha256()
        with complete.open("wb") as target:
            for off in offsets:
                with (tmp / str(off)).open("rb") as part:
                    for data in iter(lambda: part.read(1024*1024), b""):
                        h.update(data)
                        target.write(data)
        if complete.stat().st_size != size or h.hexdigest() != pin:
            raise ValueError("completed ranges do not match the pinned SDK size/SHA-256")
        os.replace(complete, dest)


if __name__ == "__main__":
    try:
        download(sys.argv[1], Path(sys.argv[2]), sys.argv[3], int(sys.argv[4]))
    except (OSError, ValueError, RuntimeError, RangeUnavailable) as err:
        print(f"Pinned SDK ranges: {err}", file=sys.stderr)
        sys.exit(1)
