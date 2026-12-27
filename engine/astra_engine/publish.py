"""Build the small JSON files the website reads. Everything here can be rebuilt from the ledger."""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

import numpy as np
import pandas as pd

from . import models, score
from .config import SITE_DATA
from .feeds import designation_date
from .ledger import Ledger, iso
from .streams import asteroids, exoplanets, space_weather


def write(name: str, obj, folder: Path = SITE_DATA) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    text = json.dumps(obj, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    (folder / name).write_bytes((text + "\n").encode("utf-8"))


def _num(v, digits=4):
    if v is None or not np.isfinite(v):
        return None
    return float(f"{float(v):.{digits}g}")


def _day(v) -> str:
    """JPL writes some dates with a fraction and no padding: '2020-10-3.80160' is 3 October."""
    y, m, d = str(v).split("-")
    return f"{y}-{int(m):02d}-{int(float(d)):02d}"


def scored(ledger: Ledger) -> dict[str, dict]:
    """Join outcomes to sealed predictions. Asteroid rounds count only once closed, or the early
    clearances would arrive before the 'not cleared' cases and flatter the score."""
    out = {k: {"p": [], "y": [], "refs": {}} for k in ["flare_m", "flare_x", "storm", "clearance", "planet"]}

    def add(key, p, y, refs):
        o = out[key]
        o["p"].append(p)
        o["y"].append(y)
        for name, v in refs.items():
            o["refs"].setdefault(name, []).append(v)

    outcomes = ledger.outcomes()
    cleared: dict[str, set] = {}
    for o in outcomes:
        if o["stream"] == "asteroids" and o["id"] != "*":
            cleared.setdefault(o["round_id"], set()).add(o["id"])
    lookup: dict[str, dict] = {}
    for o in outcomes:
        r = ledger.round(o["round_id"])
        if o["stream"] == "asteroids":
            if o["id"] == "*":
                void, hit = set(o.get("void", [])), cleared.get(o["round_id"], set())
                for q in r["predictions"]:
                    if q["id"] not in void:
                        add("clearance", q["p"], int(q["id"] in hit), r["ref"])
            continue
        q = lookup.setdefault(o["round_id"], {q["id"]: q for q in r["predictions"]})[o["id"]]
        if o["stream"] == "space_weather":
            add(o["id"], q["p"], o["y"], q["ref"])
        else:
            add("planet", q["p"], o["y"], r["ref"])
    return out


def orbits(raw: dict, listed, cleared, now: datetime, folder: Path = SITE_DATA) -> int:
    """Paths around the Sun, for drawing only. No prediction uses this file."""
    at = {f: i for i, f in enumerate(raw["fields"])}
    listed, cleared, rows = set(listed), set(cleared), []
    for r in raw["data"]:
        des = r[at["pdes"]]
        if des not in listed and des not in cleared:
            continue
        try:
            epoch, e, a, i, om, w, ma = (float(r[at[k]]) for k in ("epoch", "e", "a", "i", "om", "w", "ma"))
        except (TypeError, ValueError):
            continue
        if not (0 <= e < 1 and a > 0):
            continue  # not a closed path
        doubt = r[at["condition_code"]]
        rows.append([des, epoch, *(_num(v, 8) for v in (e, a, i, om, w, ma)), int(doubt) if str(doubt).isdigit() else None, 1 if des in listed else 0])
    if len(rows) < 0.8 * len(listed):
        raise ValueError(f"only {len(rows)} usable orbits for {len(listed)} listed asteroids")
    write("orbits.json", {"updated": iso(now), "columns": ["des", "epoch_jd", "e", "a_au", "i", "node", "peri", "mean_anomaly", "uncertainty", "listed"], "rows": rows}, folder)
    return len(rows)


def build(ledger: Ledger, data: dict, now: datetime, errors: dict[str, str], folder: Path = SITE_DATA) -> None:
    outcomes, chain = ledger.outcomes(), ledger.chain()
    cards = models.cards()

    # Space weather: latest forecast plus history
    ids = ledger.round_ids("space_weather")
    known = {(o["round_id"], o["id"]): o for o in outcomes if o["stream"] == "space_weather"}
    history = []
    for rid in ids[-60:]:
        r = ledger.round(rid)
        history.append({"round_id": rid, "date": r["target_date"], "issued_at": r["issued_at"], "q": [
            {**q, "y": known.get((rid, q["id"]), {}).get("y"), "evidence": known.get((rid, q["id"]), {}).get("evidence")}
            for q in r["predictions"]]})
    write("space_weather.json", {"questions": space_weather.QUESTIONS, "rounds": history}, folder)

    recent = []
    for o in reversed(outcomes):
        if o["id"] == "*":
            continue
        r = ledger.round(o["round_id"])
        p = next(q["p"] for q in r["predictions"] if q["id"] == o["id"])
        recent.append({**o, "p": p, "date": r.get("target_date")})
        if len(recent) == 40:
            break
    s = scored(ledger)
    write("scoreboard.json", {
        "min_n": score.MIN_N, "recent": recent,
        "live": {k: score.summary(v["p"], v["y"], v["refs"]) for k, v in s.items()},
        "models": {k: {f: c.get(f) for f in ("version", "type", "trained_at", "trained_on", "features", "backtest", "notes")}
                   for k, c in cards.items()},
    }, folder)

    if "asteroids" in data and ledger.round_ids("asteroids"):
        r = ledger.round(ledger.round_ids("asteroids")[-1])
        st = data["asteroids"]["sentry"]

        def row(des, p):
            a, disc = st.loc[des], designation_date(des)
            return [des, p, disc.isoformat() if disc else None, _num(a["h"]), _num(a["diameter"] * 1000, 3),
                    _num(a["ip"], 3), _num(a["ps_cum"], 3), _day(a["last_obs"]), str(a["range"])]

        odds = {q["id"]: q["p"] for q in r["predictions"]}
        rows = sorted((row(d, p) for d, p in odds.items() if d in st.index), key=lambda x: -x[1])
        rem = data["asteroids"]["removed"].sort_values(ascending=False).head(12)
        write("asteroids.json", {
            "round_id": r["round_id"], "issued_at": r["issued_at"], "horizon_end": r["horizon_end"], "base_rate": r["ref"]["base_rate"],
            "columns": ["des", "p", "discovered", "h", "diameter_m", "impact_p", "palermo", "last_obs", "years"], "rows": rows,
            # Listed by NASA since our weekly round, so not predicted yet. Often the ones in the news.
            "new": [row(d, None) for d in st.index if d not in odds],
            "recently_cleared": [[k, f"{v:%Y-%m-%d}"] for k, v in rem.items()],
            "early_hits": sum(1 for o in outcomes if o["stream"] == "asteroids" and o["id"] != "*" and o["round_id"] == r["round_id"]),
        }, folder)
        ours = {}  # the last odds we sealed before an object was cleared
        for o in outcomes:
            if o["stream"] == "asteroids" and o["id"] != "*":
                ours[o["id"]] = next(q["p"] for q in ledger.round(o["round_id"])["predictions"] if q["id"] == o["id"])
        write("cleared.json", {"columns": ["des", "removed", "p"], "rows": [
            [k, f"{v:%Y-%m-%d}", ours.get(k)] for k, v in data["asteroids"]["removed"].sort_values(ascending=False).items()
            if k not in st.index]}, folder)

    if "exoplanets" in data:
        t, current = data["exoplanets"]["toi"], data["exoplanets"]["standing"]
        rows = []
        for toi, c in current.items():
            if toi not in t.index:
                continue
            a = t.loc[toi]
            rows.append([toi, int(a["tic"]), c["p"], c["r"], _num(a["ra"], 8), _num(a["dec"], 8), _num(a["tmag"]),
                         _num(a["t0"], 13), _num(a["t0_err"], 3), _num(a["period"], 10), _num(a["period_err"], 3),
                         _num(a["dur"]), _num(a["depth"]), _num(a["rp"]), _num(a["teq"]), _num(a["dist"]), a["disp"]])
        rows.sort(key=lambda x: -x[2])
        write("exoplanets.json", {"columns": [
            "toi", "tic", "p", "round_id", "ra", "dec", "tmag", "t0", "t0_err", "period", "period_err",
            "dur_h", "depth_ppm", "rp", "teq", "dist_pc", "disp"], "rows": rows}, folder)
        ours = {o["id"]: next(q["p"] for q in ledger.round(o["round_id"])["predictions"] if q["id"] == o["id"])
                for o in outcomes if o["stream"] == "exoplanets"}
        done = t[t["disp"].isin(exoplanets.VERDICT.keys())]
        write("verdicts.json", {"columns": ["toi", "tic", "disp", "p", "period", "rp", "teq", "dist_pc", "tmag", "ra", "dec", "depth_ppm", "dur_h"], "rows": [
            [toi, int(a["tic"]), a["disp"], ours.get(toi), _num(a["period"], 6), _num(a["rp"]), _num(a["teq"]), _num(a["dist"]), _num(a["tmag"]),
             _num(a["ra"], 7), _num(a["dec"], 7), _num(a["depth"]), _num(a["dur"])]
            for toi, a in done.iterrows()]}, folder)

    problems = ledger.verify()
    counts = {k: sum(e["n"] for e in chain if e["round_id"][11:] == k) for k in ("space_weather", "asteroids", "exoplanets")}
    write("status.json", {
        "generated_at": iso(now), "errors": errors, "ledger_ok": not problems, "problems": problems[:5],
        "rounds": len(chain), "sealed": counts, "resolved": sum(len(v["y"]) for v in s.values()),
        "open_planets": len(exoplanets.standing()), "first_round": chain[0]["sealed_at"] if chain else None, "head": chain[-1]["entry"] if chain else None,
    }, folder)
