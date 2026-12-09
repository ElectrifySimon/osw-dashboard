#!/usr/bin/env python3
"""Build build/longread.html: inline the data layer, copy assets, stamp the date."""
import datetime
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
TPL = ROOT / "longread.tpl.html"
DATA = ROOT / "data" / "osw.json"
OUT = ROOT / "build"


def main():
    data = DATA.read_text(encoding="utf-8")
    json.loads(data)

    html = TPL.read_text(encoding="utf-8")
    if "{{DATA}}" not in html:
        raise SystemExit("template has no {{DATA}} slot")
    html = html.replace("{{DATA}}", data)
    html = html.replace("{{BUILD_DATE}}", datetime.date.today().strftime("%d %B %Y").lstrip("0"))

    if "{{" in html:
        raise SystemExit("unresolved template token in longread")

    OUT.mkdir(exist_ok=True)
    (OUT / "longread.html").write_text(html, encoding="utf-8")

    for rel in ("vendor/echarts.min.js", "assets/longread.js", "assets/longread.css",
                "vendor/fonts/montserrat-var.woff2", "vendor/fonts/inter-var.woff2"):
        if not (ROOT / rel).exists():
            raise SystemExit("missing asset: " + rel)

    land = ROOT / "data" / "land.svg"
    if not land.exists():
        raise SystemExit("missing data/land.svg, run scripts/make_land.py")
    (OUT / "data").mkdir(exist_ok=True)
    (OUT / "data" / "land.svg").write_bytes(land.read_bytes())

    print(f"built build/longread.html {(OUT / 'longread.html').stat().st_size} bytes")


if __name__ == "__main__":
    main()
