"""Feature builders shared by training and the nightly job, so the two cannot drift apart."""
from __future__ import annotations

from datetime import date

import numpy as np
import pandas as pd

from .feeds import designation_date

STORM_KP = 4.6  # Kp 5- (4.67) and above is NOAA G1

FLARE_FEATURES = ["f107", "area", "c0", "m0", "c3", "m3", "c7", "m7", "x7", "c27", "m27"]
STORM_FEATURES = ["kp0", "kp1", "kp2", "kpmean0", "kpmean3", "rec27", "rec26", "rec28", "storms27", "storms365"]
ASTEROID_FEATURES = ["age_lt15", "age_15_45", "age_45_120", "age_120_400", "log_age", "h", "h_young"]
EXO_FEATURES = [
    "l_period", "l_dur", "l_depth", "l_rp", "l_insol", "teq", "l_snr", "l_dist",
    "teff", "logg", "l_rs", "tmag", "dur_ratio", "deep", "giant",
]


def flare_features(solar: pd.DataFrame) -> pd.DataFrame:
    """Row D uses flares up to and including day D, and radio flux/area up to D-1."""
    s = solar.asfreq("D")
    flares = s[["c", "m", "x"]].fillna(0)
    out = pd.DataFrame(index=s.index)
    out["f107"] = s["f107"].ffill(limit=5).shift(1)
    out["area"] = np.log1p(s["area"].ffill(limit=5).shift(1))
    out["c0"], out["m0"] = np.log1p(flares["c"]), np.log1p(flares["m"])
    for n in (3, 7, 27):
        r = flares.rolling(n, min_periods=n).sum()
        out[f"c{n}"], out[f"m{n}"] = np.log1p(r["c"]), np.log1p(r["m"])
        if n == 7:
            out["x7"] = np.log1p(r["x"])
    return out[FLARE_FEATURES]


def storm_features(kp: pd.DataFrame) -> pd.DataFrame:
    """Row D predicts D+1. rec27 is the value one solar rotation before the target day."""
    k = kp.asfreq("D")
    out = pd.DataFrame(index=k.index)
    out["kp0"], out["kp1"], out["kp2"] = k["kpmax"], k["kpmax"].shift(1), k["kpmax"].shift(2)
    out["kpmean0"] = k["kpmean"]
    out["kpmean3"] = k["kpmean"].rolling(3).mean()
    out["rec27"], out["rec26"], out["rec28"] = k["kpmax"].shift(26), k["kpmax"].shift(25), k["kpmax"].shift(27)
    storm = (k["kpmax"] >= STORM_KP).astype(float)
    out["storms27"] = storm.rolling(27).mean()
    out["storms365"] = storm.rolling(365).mean()
    return out[STORM_FEATURES]


def asteroid_features(des: list[str], h: pd.Series, asof: date, first_obs: dict[str, str] | None = None) -> pd.DataFrame:
    """Only facts knowable on `asof`: time since discovery, and brightness (a size proxy)."""
    ages = []
    for d in des:
        disc = designation_date(d)
        if disc is None and first_obs and first_obs.get(d):
            disc = date.fromisoformat(first_obs[d][:10])
        ages.append(max((asof - disc).days, 0) if disc else 9999)
    age = np.array(ages, float)
    hv = pd.to_numeric(h.reindex(des), errors="coerce").to_numpy(float)
    out = pd.DataFrame(index=pd.Index(des, name="des"))
    out["age_lt15"] = (age < 15).astype(float)
    out["age_15_45"] = ((age >= 15) & (age < 45)).astype(float)
    out["age_45_120"] = ((age >= 45) & (age < 120)).astype(float)
    out["age_120_400"] = ((age >= 120) & (age < 400)).astype(float)
    out["log_age"] = np.log1p(age)
    out["h"] = hv
    out["h_young"] = np.where(age < 45, hv - 25, 0.0)
    return out[ASTEROID_FEATURES]


def exoplanet_features(t: pd.DataFrame) -> pd.DataFrame:
    """Transit and star measurements only. Follow-up counts are excluded: they leak the verdict."""
    lg = lambda s: np.log10(s.where(s > 0))
    out = pd.DataFrame(index=t.index)
    out["l_period"], out["l_dur"], out["l_depth"] = lg(t["period"]), lg(t["dur"]), lg(t["depth"])
    out["l_rp"], out["l_insol"], out["teq"] = lg(t["rp"]), lg(t["insol"]), t["teq"]
    out["l_snr"], out["l_dist"] = lg(t["snr"]), lg(t["dist"])
    out["teff"], out["logg"], out["l_rs"], out["tmag"] = t["teff"], t["logg"], lg(t["rs"]), t["tmag"]
    # Observed duration against a central transit of this star (rho from logg and radius).
    rho = 10 ** (t["logg"] - 4.438) / t["rs"].where(t["rs"] > 0)
    expected = 13.0 * (t["period"].where(t["period"] > 0) / 365.25) ** (1 / 3) * rho.where(rho > 0) ** (-1 / 3)
    out["dur_ratio"] = lg(t["dur"] / expected)
    out["deep"] = (t["depth"] > 25000).astype(float)
    out["giant"] = (t["rp"] > 22).astype(float)
    return out[EXO_FEATURES].replace([np.inf, -np.inf], np.nan)
