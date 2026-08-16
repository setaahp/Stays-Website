#!/usr/bin/env python3
"""Verify ERD artifacts against root schema.sql and optionally render PNGs."""
from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCHEMA = ROOT / "schema.sql"
ERD_DIR = ROOT / "docs" / "erd"

TABLE_RE = re.compile(r"^CREATE TABLE stays\.(\w+)", re.M)
FK_RE = re.compile(
    r"ADD CONSTRAINT (\w+) FOREIGN KEY \(([^)]+)\) REFERENCES stays\.(\w+)\((\w+)\)",
    re.M,
)


def read_schema() -> str:
    raw = SCHEMA.read_bytes()
    if raw.startswith(b"\xff\xfe"):
        return raw.decode("utf-16")
    if raw.startswith(b"\xfe\xff"):
        return raw.decode("utf-16-be")
    if raw.startswith(b"\xef\xbb\xbf"):
        return raw.decode("utf-8-sig")
    return raw.decode("utf-8")


def verify() -> int:
    text = read_schema()
    tables = TABLE_RE.findall(text)
    fks = FK_RE.findall(text)
    print(f"schema.sql tables: {len(tables)}")
    print("  " + ", ".join(sorted(tables)))
    print(f"schema.sql FKs: {len(fks)}")
    for name, cols, ref_t, ref_c in sorted(fks, key=lambda x: x[0]):
        print(f"  {name}: ({cols}) -> {ref_t}({ref_c})")

    overview = (ERD_DIR / "stays-erd-overview.mmd").read_text(encoding="utf-8")
    missing_tables = [t for t in tables if t not in overview]
    # FK edges are expressed as relationship lines; check each child.col pattern exists somehow
    # Minimal: every referenced parent table name appears
    missing_fk_parents = []
    for _name, _cols, ref_t, _ref_c in fks:
        if ref_t not in overview:
            missing_fk_parents.append(ref_t)

    print()
    print(f"overview missing tables: {missing_tables or 'none'}")
    print(f"overview missing FK parents: {missing_fk_parents or 'none'}")

    expected = 21
    expected_fk = 38
    ok = (
        len(tables) == expected
        and len(fks) == expected_fk
        and not missing_tables
        and not missing_fk_parents
    )
    print(f"sync OK: {ok}")
    return 0 if ok else 1


def render() -> int:
    mmds = sorted(ERD_DIR.glob("stays-erd-*.mmd"))
    if not mmds:
        print("no .mmd files", file=sys.stderr)
        return 1
    for mmd in mmds:
        png = mmd.with_suffix(".png")
        cmd = ["npx", "--yes", "@mermaid-js/mermaid-cli", "-i", str(mmd), "-o", str(png), "-b", "white"]
        print(" ".join(cmd))
        try:
            r = subprocess.run(cmd, cwd=str(ROOT), check=False)
            if r.returncode != 0:
                print(f"render failed for {mmd.name}: {r.returncode}", file=sys.stderr)
                return r.returncode
            print(f"wrote {png}")
        except FileNotFoundError:
            print("npx not found", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "verify"
    if mode == "verify":
        raise SystemExit(verify())
    if mode == "render":
        raise SystemExit(render())
    if mode == "all":
        code = verify()
        if code != 0:
            raise SystemExit(code)
        raise SystemExit(render())
    print("usage: render-erd.py [verify|render|all]")
    raise SystemExit(2)
