"""Daily questions about tomorrow (UTC): M flare, X flare, geomagnetic storm."""
from __future__ import annotations

from datetime import date, datetime, timedelta

import pandas as pd

from .. import feeds, fetch, models
from ..config import STATE
from ..features import STORM_KP, flare_features, storm_features
from ..ledger import Ledger, parse_iso

STREAM = "space_weather"
QUESTIONS = {
    "flare_m": "Will the Sun produce an M-class or stronger flare?",
    "flare_x": "Will the Sun produce an X-class flare?",
    "storm": "Will a geomagnetic storm (Kp 5- or higher, NOAA G1+) hit Earth?",
}
SOLAR_CSV = STATE / "solar_daily.csv"


def load_solar(dsd_text: str) -> pd.DataFrame:
    """Committed history plus NOAA's rolling 30-day file. New values win."""
    old = pd.read_csv(SOLAR_CSV, index_col="date", parse_dates=["date"])
    new = feeds.parse_dsd(dsd_text)
    return new.combine_first(old)[["f107", "ssn", "area", "c", "m", "x"]]


def fetch_all() -> dict:
    return {
        "solar": load_solar(fetch.get("dsd")),
        "flares": feeds.parse_flares(fetch.get_json("flares")),
        "gfz": feeds.parse_gfz(fetch.get("gfz")),
        "kp": feeds.parse_noaa_kp(fetch.get_json("kp")),
        "forecast3": fetch.get("forecast3"),
        "geomag3": fetch.get("geomag3"),
    }


def _with_today(solar: pd.DataFrame, flares: pd.DataFrame, today: pd.Timestamp) -> pd.DataFrame:
    """Daily summaries lag by a day, so recent flare counts come from the live event list."""
    s = solar[solar.index < today].copy()
    days = pd.date_range(s.index.max() + timedelta(days=1), today)
    for d in days:
        row = flares.loc[d] if d in flares.index else {"c": 0, "m": 0, "x": 0}
        s.loc[d, ["c", "m", "x"]] = [row["c"], row["m"], row["x"]]
    return s


def _kp_series(data: dict, today: pd.Timestamp) -> pd.DataFrame:
    kp = data["gfz"][["kpmax", "kpmean"]].copy()
    live = data["kp"][["kpmax", "kpmean"]]
    kp = kp[kp.index < today]
    return live[~live.index.isin(kp.index) & (live.index <= today)].combine_first(kp).sort_index()


def predict(data: dict, now: datetime) -> dict:
    today = pd.Timestamp(now.date())
    target: date = now.date() + timedelta(days=1)
    solar = _with_today(data["solar"], data["flares"], today)
    kp = _kp_series(data, today)
    if kp.index.max() < today - timedelta(days=1):
        raise RuntimeError("Kp data is more than a day old")
    # Before 03:00 UTC today has no Kp yet; carry yesterday's rather than guess.
    kp = kp.reindex(pd.date_range(kp.index.min(), today)).ffill(limit=1)
    x = {"flare_m": flare_features(solar), "flare_x": flare_features(solar), "storm": storm_features(kp)}

    year = solar[solar.index < today].tail(365)
    kyear = kp[kp.index < today].tail(365)
    climate = {
        "flare_m": ((year["m"] + year["x"]) > 0).sum(),
        "flare_x": (year["x"] > 0).sum(),
        "storm": (kyear["kpmax"] >= STORM_KP).sum(),
    }
    noaa = feeds.noaa_flare_reference(data["forecast3"], target) or {}
    noaa["storm"] = feeds.noaa_storm_reference(data["geomag3"], target)

    predictions, versions = [], {}
    for q in QUESTIONS:
        model = models.load(q)
        p = float(model.predict(x[q].loc[[today]])[0])
        versions[q] = model.version
        predictions.append({
            "id": q, "p": round(p, 4),
            "ref": {"noaa": noaa.get(q), "climatology": round((float(climate[q]) + 0.5) / 366, 4)},
        })
    return {"target_date": target.isoformat(), "models": versions, "predictions": predictions}


def resolve(ledger: Ledger, data: dict, now: datetime) -> list[dict]:
    """A flare day resolves from NOAA's daily summary; a storm day needs all eight Kp values."""
    done = {(o["round_id"], o["id"]) for o in ledger.outcomes() if o["stream"] == STREAM}
    dsd, kp, gfz = data["solar"], data["kp"], data["gfz"]
    rows = []
    for rid in ledger.round_ids(STREAM):
        r = ledger.round(rid)
        target = pd.Timestamp(r["target_date"])
        if now < parse_iso(r["target_date"] + "T00:00:00Z") + timedelta(days=1):
            continue
        for q in r["predictions"]:
            if (rid, q["id"]) in done:
                continue
            if q["id"] == "storm":
                src = kp if target in kp.index and kp.loc[target, "n"] == 8 else gfz
                if target not in src.index or src.loc[target, "n"] != 8:
                    continue
                value = float(src.loc[target, "kpmax"])
                y, evidence = int(value >= STORM_KP), f"max Kp {value:.2f}"
            else:
                if target not in dsd.index:
                    continue
                d = dsd.loc[target]
                y = int(d["x"] > 0) if q["id"] == "flare_x" else int(d["m"] + d["x"] > 0)
                evidence = f"{int(d['m'])} M-class, {int(d['x'])} X-class flares"
            rows.append({"stream": STREAM, "round_id": rid, "id": q["id"], "y": y,
                         "resolved_at": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "evidence": evidence})
    return rows


def save_state(data: dict) -> None:
    data["solar"].to_csv(SOLAR_CSV, index_label="date", float_format="%g", lineterminator="\n")
