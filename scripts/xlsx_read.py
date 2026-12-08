"""Minimal stdlib xlsx reader: sheet names + rows as lists of values."""
import zipfile, re
from xml.etree import ElementTree as ET

NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
      "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
      "p": "http://schemas.openxmlformats.org/package/2006/relationships"}


def col_index(ref):
    letters = re.match(r"([A-Z]+)", ref).group(1)
    n = 0
    for ch in letters:
        n = n * 26 + (ord(ch) - 64)
    return n - 1


def read(path):
    z = zipfile.ZipFile(path)
    shared = []
    if "xl/sharedStrings.xml" in z.namelist():
        root = ET.fromstring(z.read("xl/sharedStrings.xml"))
        for si in root.findall("m:si", NS):
            shared.append("".join(t.text or "" for t in si.iter("{%s}t" % NS["m"])))

    wb = ET.fromstring(z.read("xl/workbook.xml"))
    rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
    relmap = {r.get("Id"): r.get("Target") for r in rels.findall("p:Relationship", NS)}

    out = {}
    for sh in wb.find("m:sheets", NS).findall("m:sheet", NS):
        name = sh.get("name")
        rid = sh.get("{%s}id" % NS["r"])
        target = relmap[rid]
        target = target.lstrip("/")
        if not target.startswith("xl/"):
            target = "xl/" + target
        root = ET.fromstring(z.read(target))
        rows = []
        for row in root.iter("{%s}row" % NS["m"]):
            cells = {}
            for c in row.findall("m:c", NS):
                ref = c.get("r") or ""
                t = c.get("t")
                v = c.find("m:v", NS)
                isel = c.find("m:is", NS)
                if t == "s" and v is not None:
                    val = shared[int(v.text)]
                elif t == "inlineStr" and isel is not None:
                    val = "".join(x.text or "" for x in isel.iter("{%s}t" % NS["m"]))
                elif v is not None:
                    try:
                        val = float(v.text)
                    except (TypeError, ValueError):
                        val = v.text
                else:
                    val = None
                if ref:
                    cells[col_index(ref)] = val
            width = max(cells) + 1 if cells else 0
            rows.append([cells.get(i) for i in range(width)])
        out[name] = rows
    return out


if __name__ == "__main__":
    import sys, json
    wb = read(sys.argv[1])
    for name, rows in wb.items():
        print(f"### {name}  ({len(rows)} rows x {max((len(r) for r in rows), default=0)} cols)")
        for r in rows[:6]:
            print("   ", [("" if v is None else (round(v, 4) if isinstance(v, float) else str(v)[:38])) for v in r[:9]])
