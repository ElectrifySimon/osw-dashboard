"""Build the New tab payload.

Sources
  LCCC auction outcomes (UK CfD strike prices), fetched via browser
  Ember European wholesale electricity prices, monthly, EUR/MWh
  ECB euro area HICP annual rate, ECB USD/EUR annual reference rate
  IRENA LCOE series already in data/osw.json
  Project depth: OpenTopoData ETOPO1 point query (data/geo/depth_m.json)
  Coast distance: data/geo/coast_distance.json
"""
import csv, json, collections, statistics

MARKETS = ["Germany", "United Kingdom", "Netherlands", "Denmark", "Belgium", "France"]

def read_csv(p):
    return list(csv.DictReader(open(p)))

def hicp_index():
    rows = read_csv("/tmp/hicp.csv")
    by_year = collections.defaultdict(list)
    for r in rows:
        y = int(r["TIME_PERIOD"][:4]); v = float(r["OBS_VALUE"])
        by_year[y].append(v)
    annual = {y: statistics.mean(v) for y, v in by_year.items() if len(v) >= 6}
    idx, cur = {}, 100.0
    for y in sorted(annual):
        cur *= 1 + annual[y] / 100
        idx[y] = cur
    return idx

def ecb_rates():
    out = {}
    for r in read_csv("/tmp/ecb.csv"):
        if r["OBS_VALUE"]:
            out[int(r["TIME_PERIOD"])] = float(r["OBS_VALUE"])
    return out

def prices(hicp, fx):
    rows = read_csv("data/geo/ember_monthly.csv")
    by = collections.defaultdict(lambda: collections.defaultdict(list))
    for r in rows:
        p = r["Price (EUR/MWhe)"]
        if not p:
            continue
        y = int(r["Date"][:4])
        by[r["Country"]][y].append(float(p))
    base = hicp[2025]
    out = {}
    for m in MARKETS:
        if m not in by:
            continue
        series = {}
        for y, vals in by[m].items():
            if y < 2015 or y > 2025 or y not in hicp:
                continue
            eur_nom = statistics.mean(vals)
            eur_real = eur_nom * base / hicp[y]
            series[y] = round(eur_real * fx.get(2025, fx[max(fx)]), 1)
        out[m] = [{"y": y, "v": v} for y, v in sorted(series.items())]
    return out

def main():
    data = json.load(open("data/newtab.json"))
    S = json.load(open("data/osw.json"))["series"]
    depth = json.load(open("data/geo/depth_m.json"))
    for p, d in zip(data["points"], depth):
        p["depth"] = None if d is None or d >= 0 else round(-d)
    hicp = hicp_index(); fx = ecb_rates()
    data["prices"] = prices(hicp, fx)
    data["lcoe"] = [{"y": r[0], "v": round(r[1] * 1000, 1)} for r in S["lcoe"]]
    data["meta"] = {
        "cfd": "LCCC auction outcomes, allocation rounds 1 to 7, offshore wind only",
        "prices": "Ember European wholesale electricity prices, annual mean, deflated with euro area HICP to 2025 and converted at the 2025 ECB rate",
        "lcoe": "IRENA, global offshore wind, real 2025 US dollars",
        "depth": "ETOPO1 one arc-minute point query; near-shore cells flagged null where the grid reads land",
        "distance": "Natural Earth 1:10m land polygons, point to nearest coastline",
    }
    json.dump(data, open("data/newtab.json", "w"))
    print("markets", {k: len(v) for k, v in data["prices"].items()})
    print("lcoe", data["lcoe"][:2], data["lcoe"][-2:])
    dd = [p["depth"] for p in data["points"] if p["depth"] is not None]
    print("depth n", len(dd), "median", statistics.median(dd), "max", max(dd))

if __name__ == "__main__":
    main()
