#!/usr/bin/env python3
"""Render ERD Mermaid files to PNG via Kroki (no local Chromium puppeteer needed)."""
from __future__ import annotations

import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ERD_DIR = ROOT / "docs" / "erd"
KROKI = "https://kroki.io/mermaid/png"


def render_one(mmd: Path) -> Path:
    data = mmd.read_text(encoding="utf-8").encode("utf-8")
    req = urllib.request.Request(
        KROKI,
        data=data,
        headers={"Content-Type": "text/plain", "User-Agent": "stays-erd-render/1.0"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        png_bytes = resp.read()
    out = mmd.with_suffix(".png")
    out.write_bytes(png_bytes)
    print(f"wrote {out} ({len(png_bytes)} bytes)")
    return out


def main() -> int:
    mmds = sorted(ERD_DIR.glob("stays-erd-*.mmd"))
    if not mmds:
        print("no mmd files", file=sys.stderr)
        return 1
    for mmd in mmds:
        try:
            render_one(mmd)
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="replace")
            print(f"HTTP {e.code} for {mmd.name}: {body[:500]}", file=sys.stderr)
            return 1
        except Exception as e:
            print(f"failed {mmd.name}: {e}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
