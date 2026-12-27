"""Build frontend/public/sky/catalog.json: every naked-eye star plus nebulae, clusters and galaxies.

Run once: python engine/tools/build_catalog.py HYG.csv messier.json
HYG Database (CC BY-SA 4.0): github.com/astronexus/HYG-Database
Messier list (BSD 3-Clause, Olaf Frohn): github.com/ofrohn/d3-celestial
"""
import json
import sys
from pathlib import Path

import pandas as pd

LY = 3.2616
hyg, messier = sys.argv[1:3]
s = pd.read_csv(hyg, usecols=["hip", "proper", "ra", "dec", "dist", "mag", "ci"])
s = s[(s["mag"] < 6.5) & (s["mag"] > -20)].sort_values("mag")
stars = []
for r in s.itertuples():
    row = [round(r.ra * 15, 3), round(r.dec, 3), round(r.mag, 1), round(r.ci, 1) if r.ci == r.ci else 0.6,
           round(r.dist * LY) if 0 < r.dist < 10000 else 0, int(r.hip) if r.hip == r.hip else 0]
    stars.append(row + ([r.proper] if isinstance(r.proper, str) else []))

KIND = {"snr": "Supernova remnant", "gc": "Globular star cluster", "oc": "Open star cluster", "pn": "Planetary nebula", "en": "Glowing gas cloud",
        "bn": "Glowing gas cloud", "sfr": "Glowing gas cloud", "rn": "Reflecting dust cloud", "s": "Galaxy", "sd": "Galaxy", "e": "Galaxy", "s0": "Galaxy", "i": "Galaxy", "g": "Galaxy"}
deep, unknown = [], set()
for f in json.loads(Path(messier).read_text(encoding="utf-8"))["features"]:
    p, (lon, lat) = f["properties"], f["geometry"]["coordinates"][:2]
    kind = KIND.get(p["type"].lower())
    if not kind:
        unknown.add((p["name"], p["type"]))
        kind = "Star group"
    size = max(float(x) for x in str(p["dim"]).replace("'", "").split("x")) if p.get("dim") else 5
    # id, common name, kind, ra, dec, brightness, size in arcminutes, Wikipedia page
    deep.append([p["name"], {"Andromeda": "Andromeda Galaxy"}.get(p.get("alt"), p.get("alt") or ""), kind, round(lon % 360, 3), round(lat, 3), p["mag"], size, "Messier " + p["name"][1:]])
deep += [
    ["LMC", "Large Magellanic Cloud", "Galaxy", 80.894, -69.756, 0.9, 645, "Large Magellanic Cloud"],
    ["SMC", "Small Magellanic Cloud", "Galaxy", 13.187, -72.829, 2.7, 320, "Small Magellanic Cloud"],
    ["NGC 5139", "Omega Centauri", "Globular star cluster", 201.697, -47.48, 3.9, 36, "Omega Centauri"],
    ["NGC 104", "47 Tucanae", "Globular star cluster", 6.024, -72.081, 4.1, 44, "47 Tucanae"],
    ["NGC 3372", "Carina Nebula", "Glowing gas cloud", 161.265, -59.684, 1.0, 120, "Carina Nebula"],
    ["NGC 869", "Double Cluster", "Open star cluster", 34.75, 57.13, 3.7, 60, "Double Cluster"],
    ["Sgr A*", "Centre of our galaxy", "Black hole", 266.417, -29.008, 99, 1, "Sagittarius A*"],
]
out = Path(__file__).resolve().parents[2] / "frontend" / "public" / "sky" / "catalog.json"
out.write_text(json.dumps({"stars": stars, "deep": deep}, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
print(len(stars), "stars", sum(len(x) > 6 for x in stars), "named", len(deep), "deep", out.stat().st_size // 1024, "KB", "unknown types:", unknown)
