#!/usr/bin/env python3
"""Build docs/erd/ERD.pdf from ERD.md + PNG diagrams via Chrome."""
from __future__ import annotations

import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ERD_DIR = ROOT / "docs" / "erd"
CHROME = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")


def main() -> int:
    try:
        import markdown
    except ImportError:
        print("pip install markdown")
        return 1

    md = (ROOT / "ERD.md").read_text(encoding="utf-8")
    # Rewrite relative image links to file URLs for local PNGs
    for name in [
        "stays-erd-overview.png",
        "stays-erd-01-users-listings.png",
        "stays-erd-02-bookings-reviews.png",
        "stays-erd-03-wishlist-messaging-extras.png",
    ]:
        p = (ERD_DIR / name).resolve().as_uri()
        md = md.replace(f"](docs/erd/{name})", f"]({p})")
        md = md.replace(f"]({name})", f"]({p})")

    # Inject diagram section with images at top after summary
    imgs = "\n\n".join(
        f"## Diagram: {p.stem}\n\n![{p.stem}]({p.resolve().as_uri()})\n"
        for p in sorted(ERD_DIR.glob("stays-erd-*.png"))
    )
    body = markdown.markdown(md, extensions=["tables", "fenced_code", "nl2br"])
    html = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"/>
<title>ERD — stays schema</title>
<style>
@page {{ size: A4; margin: 14mm; }}
body {{ font-family: Segoe UI, sans-serif; font-size: 10.5pt; color:#1a1a1a; }}
h1 {{ font-size: 18pt; border-bottom: 2px solid #222; }}
h2 {{ font-size: 13pt; border-bottom: 1px solid #ccc; page-break-after: avoid; }}
table {{ border-collapse: collapse; width: 100%; font-size: 8.5pt; margin: 0.6em 0; }}
th, td {{ border: 1px solid #bbb; padding: 3px 5px; vertical-align: top; }}
th {{ background: #f0f0f0; }}
img {{ max-width: 100%; height: auto; page-break-inside: avoid; border: 1px solid #ddd; }}
code {{ font-family: Consolas, monospace; font-size: 9pt; }}
pre {{ background:#f5f5f5; padding:8px; white-space: pre-wrap; font-size: 8pt; }}
</style></head><body>
{body}
<hr/>
<h1>Rendered diagrams</h1>
{markdown.markdown(imgs)}
</body></html>
"""
    html_path = ERD_DIR / "_erd_print.html"
    html_path.write_text(html, encoding="utf-8")
    pdf_path = ERD_DIR / "ERD.pdf"
    url = html_path.resolve().as_uri()
    subprocess.run(
        [
            str(CHROME),
            "--headless=new",
            "--disable-gpu",
            "--no-pdf-header-footer",
            f"--print-to-pdf={pdf_path}",
            url,
        ],
        check=False,
    )
    time.sleep(2)
    html_path.unlink(missing_ok=True)
    if pdf_path.exists():
        print(f"wrote {pdf_path} ({pdf_path.stat().st_size} bytes)")
        return 0
    print("PDF missing")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
