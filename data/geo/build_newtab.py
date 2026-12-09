"""Build the New tab datasets: UK CfD strike prices by allocation round.

Input: LCCC auction outcomes CSV (public, dp.lowcarboncontracts.uk), fetched via
a browser context because the datastore 403s plain curl.
Output: data/newtab.json with the series the New tab renders plus coast distance.
"""
import csv, json, collections
import numpy as np

CSV = "/tmp/cfd.csv"
OUT = "data/newtab.json"

def cfd():
    rows = list(csv.DictReader(open(CSV)))
    off = [r for r in rows if "Offshore" in (r.get("Technology_Type") or "")]
    by = collections.defaultdict(list)
    for r in off:
        rnd = r["Auction"].strip()
        mw = float(r["Capacity_MW"] or 0)
        sp = float(r["Strike_Price_GBP_Per_MWh"] or 0)
        by[rnd].append({"name": r["Project_Name"], "mw": mw, "sp": sp,
                        "year": int(r["Delivery_Year"]) if r["Delivery_Year"] else None})
    out = []
    for rnd, items in by.items():
        mw = sum(i["mw"] for i in items)
        w = sum(i["mw"] * i["sp"] for i in items) / mw
        out.append({"round": rnd, "projects": len(items), "gw": round(mw / 1000, 2),
                    "price": round(w, 2),
                    "min": round(min(i["sp"] for i in items), 2),
                    "max": round(max(i["sp"] for i in items), 2)})
    out.sort(key=lambda d: int(d["round"][2:]))
    # rounds with no offshore award must appear as zero, not vanish
    present = {d["round"] for d in out}
    for n in range(1, 8):
        r = f"AR{n}"
        if r not in present:
            out.append({"round": r, "projects": 0, "gw": 0.0, "price": None, "min": None, "max": None})
    out.sort(key=lambda d: int(d["round"][2:]))
    return out

def main():
    pipe = json.load(open("data/pipeline.json"))["projects"]
    dist = json.load(open("data/geo/coast_distance.json"))
    pts = []
    for row, d in zip(pipe, dist):
        name, country, lat, lon, mw, stage, year = row[:7]
        pts.append({"n": name, "c": country, "mw": mw, "km": d, "st": stage})
    payload = {"cfd_uk": cfd(), "points": pts}
    json.dump(payload, open(OUT, "w"))
    arr = np.asarray([p["km"] for p in pts])
    print("cfd rounds", [(d["round"], d["gw"], d["price"]) for d in payload["cfd_uk"]])
    print("points", len(pts), "km median", round(float(np.median(arr)), 1))

if __name__ == "__main__":
    main()
