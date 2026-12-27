"""Train the simple first-generation models: python -m astra_engine.train [target ...] [--cache DIR]

Each is a logistic regression checked on a later time period than it was trained on. The Colab
notebooks try to beat these; a challenger replaces one only if it wins on the same holdout.
"""
from __future__ import annotations

import argparse
import ftplib
import json
import re
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from . import feeds, fetch, score
from .config import MODELS, STATE
from .models import Model
from .features import (ASTEROID_FEATURES, STORM_KP, asteroid_features, exoplanet_features,
                       flare_features, storm_features)

SPACE_SPLIT = "2023-01-01"
ASTEROID_SPLIT = "2024-01-01"
EXO_SPLIT = "2022-01-01"


def cached(cache: Path, name: str) -> str:
    f = cache / f"{name}.txt"
    if not f.exists():
        f.write_bytes(fetch.get(name).encode("utf-8"))
    return f.read_text(encoding="utf-8")


def solar_history(cache: Path) -> pd.DataFrame:
    """NOAA daily solar data since 1997, one small FTP file per year or quarter."""
    folder = cache / "dsd"
    folder.mkdir(exist_ok=True)
    ftp = ftplib.FTP("ftp.swpc.noaa.gov", timeout=30)
    ftp.login()
    ftp.cwd("pub/indices/old_indices")
    for n in sorted(x for x in ftp.nlst() if re.fullmatch(r"\d{4}(Q\d)?_DSD\.txt", x)):
        f = folder / n
        if not f.exists() or n.startswith(str(date.today().year)):
            with f.open("wb") as out:
                ftp.retrbinary(f"RETR {n}", out.write)
    ftp.quit()
    parts = [feeds.parse_dsd(f.read_text(errors="replace")) for f in sorted(folder.glob("*.txt"))]
    df = pd.concat([p for p in parts if len(p)])  # 1994-96 files have no flare counts
    return df[~df.index.duplicated(keep="last")].sort_index()


@dataclass
class Dataset:
    """Everything needed to train and judge one target. Rows are in time order."""
    x: pd.DataFrame
    y: np.ndarray
    time: pd.DatetimeIndex
    split: str
    refs: dict[str, np.ndarray]
    trained_on: str
    notes: str

    @property
    def train(self) -> np.ndarray:
        return np.asarray(self.time < self.split)


def logit_card(x: pd.DataFrame, y: np.ndarray, c: float = 0.3) -> dict:
    from sklearn.linear_model import LogisticRegression
    from sklearn.preprocessing import StandardScaler

    med = x.median()
    sc = StandardScaler().fit(x.fillna(med))
    m = LogisticRegression(C=c, max_iter=3000).fit(np.clip(sc.transform(x.fillna(med)), -6, 6), y)
    return {"type": "logistic", "features": list(x.columns), "median": med.round(6).to_dict(),
            "mean": [round(float(v), 6) for v in sc.mean_], "scale": [round(float(v), 6) for v in sc.scale_],
            "coef": [round(float(v), 6) for v in m.coef_[0]], "intercept": round(float(m.intercept_[0]), 6)}


def fit(target: str, d: Dataset, folder: Path = MODELS) -> dict:
    """Judge on the held-out later period, then refit on everything for real use."""
    tr = d.train
    held = score.summary(Model(logit_card(d.x[tr], d.y[tr])).predict(d.x[~tr]), d.y[~tr], {k: v[~tr] for k, v in d.refs.items()})
    now = datetime.now(timezone.utc)
    card = {**logit_card(d.x, d.y), "version": f"{target}-logit-{now:%Y%m%d}", "trained_at": f"{now:%Y-%m-%d}",
            "trained_on": d.trained_on, "notes": d.notes, "clip": [0.001, 0.999], "backtest": held}
    folder.mkdir(parents=True, exist_ok=True)
    (folder / f"{target}.json").write_bytes((json.dumps(card, indent=1) + "\n").encode())
    print(f"{target:10s} train={int(tr.sum())} test={held['n']} events={held['events']} "
          f"brier={held['brier']} auc={held['auc']} vs={held['vs']}")
    return card


def flare_data(cache: Path) -> dict[str, Dataset]:
    solar = solar_history(cache)
    s = solar.asfreq("D")
    x = flare_features(solar)
    out = {}
    for t, hit in {"flare_m": (s["m"] + s["x"]) > 0, "flare_x": s["x"] > 0}.items():
        known = s["m"].notna()
        y = hit.astype(float).where(known).shift(-1)
        climate = y.shift(2).rolling(365, min_periods=200).mean()
        persist = hit.astype(float).where(known).clip(0.02, 0.6)
        ok = (y.notna() & x.drop(columns=["f107", "area"]).notna().all(axis=1) & climate.notna()).to_numpy()
        i = x.index[ok]
        out[t] = Dataset(x[ok], y[ok].to_numpy(int), i, SPACE_SPLIT,
                         {"climatology": climate[ok].to_numpy(), "persistence": persist[ok].to_numpy()},
                         f"NOAA daily solar data, {i[0]:%Y} to {i[-1]:%Y-%m-%d}",
                         f"Backtest holds out every day from {SPACE_SPLIT}. NOAA's old forecasts are not in this backtest; "
                         "the live scoreboard compares against them.")
    return out


def storm_data(cache: Path) -> dict[str, Dataset]:
    kp = feeds.parse_gfz(cached(cache, "gfz"))
    kp = kp[kp["n"] == 8]
    x, k = storm_features(kp), kp.asfreq("D")
    hit = (k["kpmax"] >= STORM_KP).astype(float).where(k["kpmax"].notna())
    y = hit.shift(-1)
    climate = y.shift(2).rolling(365, min_periods=300).mean()
    ok = (y.notna() & x.notna().all(axis=1) & climate.notna() & (x.index >= "1970-01-01")).to_numpy()
    i = x.index[ok]
    return {"storm": Dataset(x[ok], y[ok].to_numpy(int), i, SPACE_SPLIT,
                             {"climatology": climate[ok].to_numpy(), "persistence": hit.clip(0.05, 0.5)[ok].to_numpy()},
                             f"GFZ Potsdam Kp index, 1970 to {i[-1]:%Y-%m-%d}",
                             f"Backtest holds out every day from {SPACE_SPLIT}. Uses no solar-wind data, so it cannot see a CME on its way.")}


def clearance_table(sentry, removed, neo, start="2014-01-01", every=30):
    """Rebuild the risk list as it stood each month, then ask what left in the next 30 days."""
    h = pd.Series({r[0]: r[1] for r in neo["data"]})
    first = {r[0]: r[2] for r in neo["data"] if r[2]}
    h = pd.to_numeric(pd.concat([sentry["h"], h[~h.index.isin(sentry.index)]]), errors="coerce")
    gone = removed.dt.tz_localize(None)
    names = list(sentry.index) + [d for d in gone.index if d not in sentry.index]
    left = gone.reindex(names).fillna(pd.Timestamp("2100-01-01"))
    disc = pd.Series({d: feeds.designation_date(d) or (date.fromisoformat(first[d]) if d in first else None) for d in names})
    disc = pd.to_datetime(disc).fillna(pd.Timestamp("1990-01-01"))
    frames, last = [], pd.Timestamp.now().normalize() - timedelta(days=31)
    for t in pd.date_range(start, last, freq=f"{every}D"):
        if pd.Timestamp("2021-01-01") <= t < pd.Timestamp("2021-12-01"):
            continue  # NASA switched to Sentry-II and bulk-removed objects
        on = [d for d in names if disc[d] <= t < left[d]]
        f = asteroid_features(on, h, t.date(), first)
        f["y"] = ((left[on] - t).dt.days < 30).astype(int).to_numpy()
        f["t"] = t
        frames.append(f)
    return pd.concat(frames)


def clearance_data(cache: Path) -> dict[str, Dataset]:
    d = clearance_table(feeds.parse_sentry(json.loads(cached(cache, "sentry"))),
                        feeds.parse_removed(json.loads(cached(cache, "sentry_removed"))), json.loads(cached(cache, "neo")))
    base = d.groupby("t")["y"].mean().shift(1).rolling(12, min_periods=1).mean().bfill()
    return {"clearance": Dataset(
        d[ASTEROID_FEATURES], d["y"].to_numpy(int), pd.DatetimeIndex(d["t"]), ASTEROID_SPLIT, {"base_rate": d["t"].map(base).to_numpy()},
        "Sentry risk list rebuilt monthly since 2014 from NASA's removal log",
        "Uses only time since discovery and brightness: NASA does not publish old risk-list snapshots. "
        "Listing dates are approximated by discovery dates.")}


def planet_data(cache: Path) -> dict[str, Dataset]:
    t = feeds.parse_toi(cached(cache, "toi"))
    t = t[t["disp"].isin({"CP", "FP", "FA"}) & t["alerted"].notna()].sort_values("alerted", kind="stable")
    y = t["disp"].eq("CP").to_numpy(int)
    base = np.full(len(t), y[np.asarray(t["alerted"] < EXO_SPLIT)].mean())
    return {"planet": Dataset(
        exoplanet_features(t), y, pd.DatetimeIndex(t["alerted"]), EXO_SPLIT, {"base_rate": base},
        "Settled TESS candidates from ExoFOP (planets confirmed from TESS vs false positives)",
        f"Backtest: trained on candidates alerted before {EXO_SPLIT}, tested on later ones. Planets already known before TESS "
        "are left out. Settled candidates are not a random sample: easy targets are settled first.")}


JOBS = {"flares": flare_data, "storm": storm_data, "clearance": clearance_data, "planet": planet_data}

if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("targets", nargs="*", default=[])
    ap.add_argument("--cache", default=".cache")
    a = ap.parse_args()
    folder = Path(a.cache)
    folder.mkdir(parents=True, exist_ok=True)
    for name in a.targets or JOBS:
        for target, data in JOBS[name](folder).items():
            fit(target, data)
        if name == "flares":
            STATE.mkdir(exist_ok=True)
            solar_history(folder).to_csv(STATE / "solar_daily.csv", index_label="date", float_format="%g", lineterminator="\n")
