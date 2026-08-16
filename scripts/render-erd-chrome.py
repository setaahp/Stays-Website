#!/usr/bin/env python3
"""Render docs/erd/*.mmd to PNG/PDF via Chrome + Mermaid CDN."""
from __future__ import annotations

import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ERD_DIR = ROOT / "docs" / "erd"
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")


def html_for(mmd: Path) -> Path:
    body = mmd.read_text(encoding="utf-8")
    # Strip mermaid init directives that conflict inside <pre class="mermaid">
    # Keep as-is; mermaid.js accepts %%{init}%%.
    html = f"""<!DOCTYPE html>
<html><head>
<meta charset="utf-8"/>
<title>{mmd.stem}</title>
<script type="module">
  import mermaid from 'https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs';
  mermaid.initialize({{ startOnLoad: true, theme: 'base', securityLevel: 'loose' }});
</script>
<style>
  body {{ margin: 16px; background: #fff; font-family: Segoe UI, sans-serif; }}
  h1 {{ font-size: 16px; }}
  .mermaid {{ display: flex; justify-content: center; }}
</style>
</head><body>
<h1>{mmd.stem}</h1>
<pre class="mermaid">
{body}
</pre>
</body></html>
"""
    out = ERD_DIR / f"_{mmd.stem}.html"
    out.write_text(html, encoding="utf-8")
    return out


def chrome_print(html: Path, pdf: Path) -> None:
    url = "file:///" + str(html.resolve()).replace("\\", "/")
    cmd = [
        str(CHROME),
        "--headless=new",
        "--disable-gpu",
        "--no-pdf-header-footer",
        f"--print-to-pdf={pdf}",
        url,
    ]
    subprocess.run(cmd, check=False)
    time.sleep(1)


def chrome_screenshot(html: Path, png: Path) -> None:
    url = "file:///" + str(html.resolve()).replace("\\", "/")
    # Chrome headless screenshot captures viewport; use large window
    cmd = [
        str(CHROME),
        "--headless=new",
        "--disable-gpu",
        "--window-size=2400,1800",
        f"--screenshot={png}",
        url,
    ]
    subprocess.run(cmd, check=False)
    time.sleep(1)


def main() -> int:
    if not CHROME.exists():
        print("Chrome not found", file=sys.stderr)
        return 1
    mmds = sorted(ERD_DIR.glob("stays-erd-*.mmd"))
    pdfs = []
    for mmd in mmds:
        html = html_for(mmd)
        # Wait for mermaid CDN: open once with delay by using virtual time? 
        # Prefer: embed delay via meta refresh then print — Chrome print may race.
        # Add a small sleep page using chrome --run-all-compositor-stages-before-draw
        png = ERD_DIR / f"{mmd.stem}.png"
        pdf = ERD_DIR / f"{mmd.stem}.pdf"
        # Use longer settle: rewrite HTML with onload delay flag
        chrome_screenshot(html, png)
        chrome_print(html, pdf)
        print(f"rendered {png.name} / {pdf.name}")
        pdfs.append(pdf)
        html.unlink(missing_ok=True)

    # Bundle overview PDF copy as ERD.pdf
    overview = ERD_DIR / "stays-erd-overview.pdf"
    if overview.exists():
        target = ERD_DIR / "ERD.pdf"
        target.write_bytes(overview.read_bytes())
        print(f"copied {target}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
