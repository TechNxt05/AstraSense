"""Build frontend/public/sky/stars.json: naked-eye stars in 3D plus constellation lines.

Run once: python engine/tools/build_sky.py HYG.csv constellations.lines.json constellations.json
HYG Database (CC BY-SA 4.0): github.com/astronexus/HYG-Database
Constellation lines and names (BSD 3-Clause, Olaf Frohn): github.com/ofrohn/d3-celestial
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

LY = 3.2616
hyg, lines, names = sys.argv[1:4]
s = pd.read_csv(hyg, usecols=["proper", "ra", "dec", "dist", "mag"])
s = s[(s["mag"] < 6.5) & (s["dist"] > 0) & (s["dist"] < 10000)].reset_index(drop=True)  # HYG writes 100000 for unknown distance


def unit(ra, dec):
    a, d = np.radians(ra), np.radians(dec)
    return np.stack([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)], -1)


xyz = unit(s["ra"] * 15, s["dec"])
keep, segments, missed = {}, [], 0


def nearest(ra, dec):
    near = np.where(xyz @ unit(ra, dec) > np.cos(np.radians(0.4)))[0]
    return None if not len(near) else int(near[np.argmin(s["mag"].to_numpy()[near])])


def index(i):
    return keep.setdefault(i, len(keep))


for i in s.index[s["mag"] < 4.6]:
    index(int(i))
for f in json.loads(Path(lines).read_text(encoding="utf-8"))["features"]:
    for path in f["geometry"]["coordinates"]:
        ids = [nearest(*p) for p in path]
        for a, b in zip(ids, ids[1:]):
            if a is None or b is None:
                missed += 1
            elif a != b:
                segments.append([index(a), index(b)] + ([1] if f["id"] == "Ori" else []))  # Orion is highlighted
labels = []
for f in json.loads(Path(names).read_text(encoding="utf-8"))["features"]:
    lon, lat = f["geometry"]["coordinates"][:2]
    if str(f["properties"].get("rank")) in {"1", "2"}:
        labels.append([f["properties"]["name"], round(lon % 360, 1), round(lat, 1)])
stars = [[round(r.ra * 15, 3), round(r.dec, 3), round(r.dist * LY, 1), round(r.mag, 1)] + ([r.proper] if isinstance(r.proper, str) and r.mag < 1.7 else [])
         for r in s.loc[list(keep)].itertuples()]
out = Path(__file__).resolve().parents[2] / "frontend" / "public" / "sky" / "stars.json"
out.write_text(json.dumps({"stars": stars, "lines": segments, "constellations": labels}, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
print(len(stars), "stars", len(segments), "lines", missed, "unmatched", len(labels), "labels", out.stat().st_size // 1024, "KB")
