"""Turn the IRENA offshore-wind workbook into one JSON data layer.

Input : data/raw/IRENA_OSW_Dashboard_Data_v81.xlsx
Output: data/osw.json

Rules: every number the page prints comes from this file, either as a series
row or from the `derived` block. No figure is typed into the copy.
"""
import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from xlsx_read import read  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "raw" / "IRENA_OSW_Dashboard_Data_v81.xlsx"
OUT = ROOT / "data" / "osw.json"

SERIES = [
    "Capacity", "Regions", "Top10", "Deploy_Gap", "Additions", "Turbine",
    "Project_Size", "Site_2025", "Patents", "LCOE", "Cost_Breakdown",
    "OM_Country", "Invest_Gap", "Potential_Region", "SIDS_Potential",
    "Resource_Map", "Potential_Table", "Generation", "Gen_Top10",
    "TIC_Trend", "CF_Trend", "OM_Trend", "LCOE_Range", "Market_2025",
    "WACC_Offshore", "Ambition",
]


def clean(rows):
    out = []
    for r in rows:
        if not r:
            continue
        first = r[0]
        if isinstance(first, str) and first.strip().lower().startswith("source:"):
            continue
        if all(v is None or (isinstance(v, str) and not v.strip()) for v in r):
            continue
        out.append([int(v) if isinstance(v, float) and v.is_integer() else v for v in r])
    return out


def table(rows):
    """First row is the header; return dict of column name -> list."""
    rows = clean(rows)
    if not rows:
        return {"columns": [], "rows": []}
    header = [str(c).strip() if c is not None else f"col{i}" for i, c in enumerate(rows[0])]
    body = [r + [None] * (len(header) - len(r)) for r in rows[1:]]
    return {"columns": header, "rows": body}


def rows_of(rows, skip_header=True):
    rows = clean(rows)
    return rows[1:] if skip_header else rows


def first_number(rows, col=1):
    for r in rows:
        if len(r) > col and isinstance(r[col], (int, float)):
            return r[col]
    return None


def main():
    wb = read(str(SRC))

    data = {"meta": {}, "kpis": {}, "charts": {}, "texts": {}, "sources": [],
            "series": {}, "tables": {}, "derived": {}}

    for r in wb.get("Settings", [])[1:]:
        if r and r[0]:
            data["meta"][str(r[0])] = r[1] if len(r) > 1 else None

    for r in wb.get("KPIs", [])[1:]:
        if not r or len(r) < 2 or not r[0] or not r[1]:
            continue
        data["kpis"].setdefault(str(r[1]), []).append({
            "key": r[0], "label": r[2], "value": r[3], "unit": r[4],
            "note": r[5] if len(r) > 5 else "",
            "note_style": r[6] if len(r) > 6 else "",
            "source": r[7] if len(r) > 7 else "",
        })

    for r in wb.get("Chart_Text", [])[1:]:
        if not r or not r[0]:
            continue
        data["charts"][str(r[0])] = {
            "module": r[1], "title": r[2], "subtitle": r[3] if len(r) > 3 else "",
            "source1": r[4] if len(r) > 4 else "",
        }

    for r in wb.get("Texts", [])[1:]:
        if r and r[0]:
            data["texts"][str(r[0])] = r[1] if len(r) > 1 else ""

    for name in ("Tech_Cards", "Market_Cards"):
        data["tables"][name.lower()] = table(wb[name])

    for name in SERIES:
        data["series"][name.lower()] = rows_of(wb[name])

    for name in ("Potential_Table", "Market_2025", "Site_2025", "Top10",
                 "Gen_Top10", "OM_Country", "WACC_Offshore", "Regions",
                 "Cost_Breakdown", "Ambition", "Resource_Map", "SIDS_Potential"):
        data["tables"][name.lower()] = table(wb[name])

    for r in wb.get("Sources", [])[1:]:
        if r and r[0]:
            data["sources"].append({
                "module": r[0], "citation": r[1], "title": r[2],
                "used_for": r[3] if len(r) > 3 else "",
                "url": r[4] if len(r) > 4 else "",
                "publisher": r[5] if len(r) > 5 else "",
            })

    # ---- derived: every figure the copy quotes -------------------------
    cap = [(r[0], r[1]) for r in data["series"]["capacity"] if len(r) > 1
           and isinstance(r[0], int) and isinstance(r[1], (int, float))]
    gen = [(r[0], r[1]) for r in data["series"]["generation"] if len(r) > 1
           and isinstance(r[0], int) and isinstance(r[1], (int, float))]
    lcoe = [(r[0], r[1]) for r in data["series"]["lcoe"] if len(r) > 1
            and isinstance(r[0], int) and isinstance(r[1], (int, float))]
    tic = [(r[0], r[1], r[2]) for r in data["series"]["tic_trend"] if len(r) > 2
           and isinstance(r[0], int) and isinstance(r[2], (int, float))]
    potential = [r for r in data["series"]["potential_table"]
                 if r and isinstance(r[0], str) and len(r) > 4 and isinstance(r[4], (int, float))]

    pathway = 494.0
    for r in data["series"]["ambition"]:
        if r and isinstance(r[0], str) and "pathway" in r[0].lower():
            pathway = float(r[2])

    def pct(new, old):
        return round((new / old - 1) * 100, 1) if old else None

    d = data["derived"]
    d["capacity_now"] = cap[-1][1] if cap else None
    d["capacity_year"] = cap[-1][0] if cap else None
    d["capacity_added"] = round(cap[-1][1] - cap[-2][1], 1) if len(cap) > 1 else None
    d["capacity_first_year"] = cap[0][0] if cap else None
    d["capacity_first"] = cap[0][1] if cap else None
    d["capacity_multiple"] = round(cap[-1][1] / cap[0][1], 1) if cap and cap[0][1] else None
    d["generation_now"] = gen[-1][1] if gen else None
    d["generation_year"] = gen[-1][0] if gen else None
    d["generation_prev"] = gen[-2][1] if len(gen) > 1 else None
    d["generation_yoy"] = pct(gen[-1][1], gen[-2][1]) if len(gen) > 1 else None
    d["lcoe_now"] = lcoe[-1][1] if lcoe else None
    d["lcoe_first"] = lcoe[0][1] if lcoe else None
    d["lcoe_first_year"] = lcoe[0][0] if lcoe else None
    d["lcoe_change"] = pct(lcoe[-1][1], lcoe[0][1]) if lcoe else None
    d["tic_now"] = tic[-1][2] if tic else None
    d["tic_first"] = tic[0][2] if tic else None
    d["tic_change"] = pct(tic[-1][2], tic[0][2]) if tic else None
    d["pathway_2030"] = pathway
    d["pathway_pct"] = round(d["capacity_now"] / pathway * 100, 1) if d["capacity_now"] else None
    d["pathway_built"] = d["capacity_now"]
    d["potential_total"] = round(sum(r[4] for r in potential)) if potential else None
    d["potential_countries"] = len(potential)
    d["potential_region_series"] = data["series"]["potential_region"]
    fixed = floating = 0
    for r in data["series"]["potential_region"]:
        if len(r) > 2 and isinstance(r[1], (int, float)):
            fixed += r[1]
            floating += r[2] if isinstance(r[2], (int, float)) else 0
    d["potential_fixed"] = round(fixed)
    d["potential_floating"] = round(floating)
    gap = data["series"]["deploy_gap"]
    d["added_2025"] = gap[0][1] if gap else None
    d["needed_per_year"] = gap[1][1] if len(gap) > 1 else None
    d["build_ratio"] = round(gap[1][1] / gap[0][1], 1) if len(gap) > 1 and gap[0][1] else None
    d["year_first"] = cap[0][0] if cap else None
    d["year_last"] = cap[-1][0] if cap else None
    turb = data["series"]["turbine"]
    if turb:
        d["turbine_first"] = turb[0][1]
        d["turbine_now"] = turb[-1][1]
        d["turbine_growth"] = round(turb[-1][1] / turb[0][1], 1)
    d["top10"] = data["tables"]["top10"]

    OUT.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    OUT.write_text(payload, encoding="utf-8")
    print("wrote", OUT, len(payload), "bytes")
    print("derived:", json.dumps({k: d[k] for k in sorted(d) if not isinstance(d[k], (list, dict))}, indent=0)[:1200])


if __name__ == "__main__":
    main()
