#!/usr/bin/env python3
"""Convert PRD_SECTIONS_4_5.md to print-ready RTL HTML for Chrome headless PDF."""
from __future__ import annotations

import pathlib
import re
import sys

try:
    import markdown
except ImportError:
    sys.exit("markdown package required")

root = pathlib.Path(__file__).resolve().parents[1]
src = (root / "PRD_SECTIONS_4_5.md").read_text(encoding="utf-8")

# Strip YAML front matter and embedded preview <style>/<div> wrappers;
# this script owns the print CSS.
src = re.sub(r"^---\n.*?\n---\n", "", src, count=1, flags=re.S)
src = re.sub(r"<style>.*?</style>", "", src, count=1, flags=re.S)
src = re.sub(r"</?div[^>]*>", "", src)

body = markdown.markdown(
    src,
    extensions=["tables", "fenced_code", "nl2br", "sane_lists"],
)

doc = f"""<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8"/>
<title>PRD — بخش ۴ و ۵ — ساباط</title>
<style>
  @page {{ size: A4; margin: 18mm 14mm; }}
  body {{
    direction: rtl;
    text-align: right;
    font-family: Tahoma, "Segoe UI", "Iran Sans", "Vazirmatn", sans-serif;
    font-size: 11pt;
    line-height: 1.75;
    color: #1a1a1a;
  }}
  h1 {{ font-size: 20pt; border-bottom: 2px solid #222; padding-bottom: 6px; }}
  h2 {{ font-size: 14pt; margin-top: 1.4em; border-bottom: 1px solid #ccc; page-break-after: avoid; }}
  h3 {{ font-size: 12pt; margin-top: 1.1em; page-break-after: avoid; }}
  h4 {{ font-size: 11pt; margin-top: 1em; page-break-after: avoid; }}
  table {{
    border-collapse: collapse;
    width: 100%;
    margin: 0.8em 0;
    font-size: 9.5pt;
    direction: rtl;
  }}
  th, td {{
    border: 1px solid #bbb;
    padding: 5px 7px;
    vertical-align: top;
    text-align: right;
  }}
  th {{ background: #f0f0f0; }}
  tr {{ page-break-inside: avoid; }}
  ul, ol {{ padding-right: 1.4em; padding-left: 0; }}
  code {{
    direction: ltr;
    unicode-bidi: embed;
    font-family: Consolas, monospace;
    font-size: 9pt;
    background: #f5f5f5;
    padding: 1px 3px;
  }}
</style>
</head>
<body>
{body}
</body>
</html>
"""

out_html = root / "_prd_sections_4_5_print.html"
out_html.write_text(doc, encoding="utf-8")
print(out_html)
