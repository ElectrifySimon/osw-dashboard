"""Project countries.geo.json into the equirectangular frame the resource map uses.

Output: data/land.svg, one path, no labels, no borders.
Frame: lon -180..180, lat 84..-58, viewBox 1000x430, pad 10 (same as longread.js).
"""
import json
import pathlib

W, H, PAD = 1000, 430, 10
SRC = pathlib.Path("/home/simon/projects/dashdist/data/countries.geo.json")
OUT = pathlib.Path(__file__).resolve().parents[1] / "data" / "land.svg"


def px(lon, lat):
    x = PAD + ((lon + 180) / 360) * (W - PAD * 2)
    y = PAD + ((84 - max(-58, min(84, lat))) / (84 + 58)) * (H - PAD * 2)
    return round(x, 1), round(y, 1)


def ring(coords, out, step=1):
    pts = coords[::step]
    if pts[-1] != coords[-1]:
        pts.append(coords[-1])
    x, y = px(*pts[0])
    out.append(f"M{x} {y}")
    for lon, lat in pts[1:]:
        x, y = px(lon, lat)
        out.append(f"L{x} {y}")
    out.append("Z")


def main():
    geo = json.loads(SRC.read_text())
    d = []
    for f in geo["features"]:
        g = f.get("geometry") or {}
        t = g.get("type")
        polys = g.get("coordinates") or []
        if t == "Polygon":
            polys = [polys]
        if t != "MultiPolygon":
            continue
        for poly in polys:
            for i, ring_ in enumerate(poly):
                if len(ring_) < 4:
                    continue
                step = 1 if len(ring_) < 400 else 2
                ring(ring_, d, step)
    path = "".join(d)
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><path d="{path}" fill-rule="evenodd"/></svg>'
    OUT.write_text(svg)
    print("wrote", OUT, len(svg), "bytes, subpaths", path.count("M"))


if __name__ == "__main__":
    main()
