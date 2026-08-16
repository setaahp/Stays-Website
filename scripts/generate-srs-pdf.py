#!/usr/bin/env python3
"""Convert SRS.md to print-ready HTML for Chrome headless PDF."""
from __future__ import annotations

import pathlib
import sys

try:
    import markdown
except ImportError:
    sys.exit("markdown package required")

root = pathlib.Path(__file__).resolve().parents[1]
src = (root / "SRS.md").read_text(encoding="utf-8")
body = markdown.markdown(
    src,
    extensions=["tables", "fenced_code", "toc", "nl2br", "sane_lists"],
)
doc = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>SRS — Sabat / Stays</title>
<style>
  @page {{ size: A4; margin: 18mm 14mm; }}
  body {{ font-family: "Segoe UI", Tahoma, sans-serif; font-size: 10.5pt; line-height: 1.45; color: #1a1a1a; }}
  h1 {{ font-size: 20pt; border-bottom: 2px solid #222; padding-bottom: 6px; }}
  h2 {{ font-size: 14pt; margin-top: 1.4em; color: #111; border-bottom: 1px solid #ccc; page-break-after: avoid; }}
  h3 {{ font-size: 12pt; margin-top: 1.1em; page-break-after: avoid; }}
  table {{ border-collapse: collapse; width: 100%; margin: 0.8em 0; font-size: 9pt; }}
  th, td {{ border: 1px solid #bbb; padding: 4px 6px; vertical-align: top; }}
  th {{ background: #f0f0f0; }}
  tr {{ page-break-inside: avoid; }}
  code {{ font-family: Consolas, monospace; font-size: 9pt; background: #f5f5f5; padding: 1px 3px; }}
  pre {{ background: #f5f5f5; padding: 8px; overflow-x: auto; font-size: 8.5pt; white-space: pre-wrap; }}
  blockquote {{ border-left: 3px solid #888; margin-left: 0; padding-left: 10px; color: #333; }}
  ul, ol {{ padding-left: 1.3em; }}
  a {{ color: #0645ad; text-decoration: none; }}
</style>
</head>
<body>
{body}
</body>
</html>
"""
out = root / "_srs_print.html"
out.write_text(doc, encoding="utf-8")
print(out)
