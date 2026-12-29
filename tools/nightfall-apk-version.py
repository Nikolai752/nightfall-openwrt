#!/usr/bin/env python3
"""Map the canonical Nightfall version to the OpenWrt apk v3 version grammar."""
import json
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
VERSION_JSON = ROOT / "luci-theme-nightfall/htdocs/luci-static/nightfall/version.json"


def apk_version(value):
    n = r"(?:0|[1-9][0-9]*)"
    match = re.fullmatch(rf"({n}\.{n}\.{n})(?:-(alpha|beta|rc|test)\.?({n}))?", value)
    if not match:
        raise ValueError(f"unsupported Nightfall APK version: {value!r}")
    base, channel, number = match.groups()
    if channel:
        # apk recognizes _alpha/_beta/_pre/_rc, not SemVer's -test.N.
        # Preserve numeric ordering within the existing test series.
        return f"{base}_{'pre' if channel == 'test' else channel}{number}"
    return base


if __name__ == "__main__":
    try:
        path = Path(sys.argv[1]) if len(sys.argv) == 2 else VERSION_JSON
        if len(sys.argv) > 2:
            raise ValueError("expected an optional version.json path")
        value = json.loads(path.read_text(encoding="utf-8"))["version"]
        print(apk_version(value))
    except (OSError, KeyError, ValueError, TypeError) as error:
        print(f"Nightfall APK version: {error}", file=sys.stderr)
        sys.exit(1)
