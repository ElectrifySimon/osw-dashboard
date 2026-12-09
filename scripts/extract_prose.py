#!/usr/bin/env python3
"""Extract running prose from longread.tpl.html for the text pipeline gates.

Strips figures, tables, headings, kickers, hero furniture, part dividers and
inline emphasis, because those are page furniture, not prose. Inline tags are
removed BEFORE the tag-to-newline pass, otherwise <b> inside a list item turns
one paragraph into three.
"""
import pathlib
import re
import sys

SRC = pathlib.Path(__file__).resolve().parent.parent / "longread.tpl.html"
OUT = pathlib.Path("/home/simon/.hermes/cache/scratch/osw/lr_prose.md")


def main() -> int:
    h = SRC.read_text()
    body = h[h.index("<main"):h.index("</main>")]
    body = re.sub(r"<figure.*?</figure>", "", body, flags=re.S)
    body = re.sub(r"<table.*?</table>", "", body, flags=re.S)
    body = re.sub(r"<h[12][^>]*>.*?</h[12]>", "", body, flags=re.S)
    body = re.sub(r'<p class="(about-kicker|hero-sub|hero-lead)">.*?</p>', "", body, flags=re.S)
    body = re.sub(r'<div class="hero-actions">.*?</div>', "", body, flags=re.S)
    body = re.sub(r'<div class="part">.*?</div></div></div>', "", body, flags=re.S)
    # inline emphasis must not become a paragraph boundary
    body = re.sub(r"</?(b|strong|i|em|span|a|small|sup|sub)\b[^>]*>", "", body)
    prose = re.sub(r"<[^>]+>", "\n", body)
    lines = [l.strip() for l in prose.split("\n") if l.strip()]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n\n".join(lines))
    print(f"{OUT}  ({len(' '.join(lines).split())} words, {len(lines)} paragraphs)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
