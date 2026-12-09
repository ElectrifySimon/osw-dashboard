"""Distance from each offshore phase to the nearest coastline, in km.

Coastline: Natural Earth 10m land polygons (public domain).
Method: local equirectangular projection per point, vectorised point-to-segment
distance over land edges binned into 1 degree cells. Vertex spacing at 1:10m is
about 1 km at these latitudes, so error stays under 2 percent.
"""
import json, math, sys
import numpy as np

GEO = "data/geo/ne_10m_land.geojson"
PIPE = "data/pipeline.json"
OUT = "data/geo/coast_distance.json"

KM_LAT = 110.574
KM_LON = 111.320

def edges_from(path):
    with open(path) as f:
        gj = json.load(f)
    A, B = [], []
    for feat in gj["features"]:
        g = feat["geometry"]
        polys = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        for poly in polys:
            for ring in poly:
                a = np.asarray(ring, dtype="float64")[:, :2]
                if a.shape[0] < 2:
                    continue
                A.append(a[:-1]); B.append(a[1:])
    return np.vstack(A), np.vstack(B)

def build_index(A):
    lon = A[:, 0]; lat = A[:, 1]
    key = np.floor(lon).astype(np.int64) * 10000 + np.floor(lat).astype(np.int64)
    order = np.argsort(key, kind="stable")
    return order, key[order]

def candidates(order, key_sorted, cx, cy, rad):
    parts = []
    for dx in range(-rad, rad + 1):
        for dy in range(-rad, rad + 1):
            k = (cx + dx) * 10000 + (cy + dy)
            lo = np.searchsorted(key_sorted, k, "left")
            hi = np.searchsorted(key_sorted, k, "right")
            if hi > lo:
                parts.append(order[lo:hi])
    return np.concatenate(parts) if parts else np.empty(0, dtype=np.int64)

def main():
    A, B = edges_from(GEO)
    print("edges", len(A), file=sys.stderr)
    order, key_sorted = build_index(A)
    pipe = json.load(open(PIPE))
    rows = pipe.get("projects") or pipe.get("rows") or []
    out = []
    for row in rows:
        name, country, lat, lon, mw, stage, year = row[:7]
        coslat = math.cos(math.radians(lat))
        best = 1e9
        for rad in (2, 6, 15, 45):
            sel = candidates(order, key_sorted, int(math.floor(lon)), int(math.floor(lat)), rad)
            if sel.size == 0:
                continue
            ax = (A[sel, 0] - lon) * KM_LON * coslat
            ay = (A[sel, 1] - lat) * KM_LAT
            bx = (B[sel, 0] - lon) * KM_LON * coslat
            by = (B[sel, 1] - lat) * KM_LAT
            abx, aby = bx - ax, by - ay
            den = abx * abx + aby * aby
            den[den == 0] = 1e-12
            t = np.clip(-(ax * abx + ay * aby) / den, 0.0, 1.0)
            d = np.hypot(ax + t * abx, ay + t * aby)
            best = float(d.min())
            if best < 900:
                break
        out.append(round(best, 1))
    json.dump(out, open(OUT, "w"))
    arr = np.asarray(out)
    print("n", len(out), "median", round(float(np.median(arr)), 1),
          "p10", round(float(np.percentile(arr, 10)), 1),
          "p90", round(float(np.percentile(arr, 90)), 1), file=sys.stderr)

if __name__ == "__main__":
    main()
