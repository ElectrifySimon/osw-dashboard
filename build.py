#!/usr/bin/env python3
"""Build build/index.html: inline the data layer, copy assets, stamp the date."""
import datetime
import json
import pathlib
import shutil
import re

ROOT = pathlib.Path(__file__).resolve().parent
TPL = ROOT / "index.tpl.html"
DATA = ROOT / "data" / "osw.json"
OUT = ROOT / "build"


def main():
    data = DATA.read_text(encoding="utf-8")
    json.loads(data)  # fail loudly on a broken data file

    html = TPL.read_text(encoding="utf-8")
    if "{{DATA}}" not in html:
        raise SystemExit("template has no {{DATA}} slot")
    html = html.replace("{{DATA}}", data)

    stamp = datetime.date.today().strftime("%d %B %Y").lstrip("0")
    html = html.replace("{{BUILD_DATE}}", stamp)

    leftovers = [t for t in ("{{DATA}}", "{{BUILD_DATE}}") if t in html]
    if leftovers:
        raise SystemExit("unresolved tokens: " + ", ".join(leftovers))

    OUT.mkdir(exist_ok=True)
    (OUT / "index.html").write_text(html, encoding="utf-8")

    for d in ("vendor", "assets"):
        dst = OUT / d
        if dst.exists():
            shutil.rmtree(dst)
        shutil.copytree(ROOT / d, dst)


    (OUT / "data").mkdir(exist_ok=True)
    for name in ("pipeline.json", "newtab.json"):
        shutil.copy2(ROOT / "data" / name, OUT / "data" / name)

    # assert the artefacts the page needs are present
    for rel in ("vendor/echarts.min.js", "vendor/fonts/montserrat-var.woff2",
                "vendor/fonts/inter-var.woff2", "assets/app.js"):
        if not (OUT / rel).exists():
            raise SystemExit("missing asset: " + rel)

    size = (OUT / "index.html").stat().st_size
    print(f"built build/index.html {size} bytes; data {len(data)} bytes; date {stamp}")


if __name__ == "__main__":
    main()
