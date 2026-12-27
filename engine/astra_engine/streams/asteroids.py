"""Weekly question: which objects on NASA's Sentry risk list get cleared within 30 days?"""
from __future__ import annotations

from datetime import datetime, timedelta

import pandas as pd

from .. import feeds, fetch, models
from ..config import ASTEROID_HORIZON_DAYS, ASTEROID_ROUND_EVERY_DAYS, STATE
from ..features import asteroid_features
from ..ledger import Ledger, iso, parse_iso

STREAM = "asteroids"


def fetch_all() -> dict:
    return {"sentry": feeds.parse_sentry(fetch.get_json("sentry")),
            "removed": feeds.parse_removed(fetch.get_json("sentry_removed"))}


def due(ledger: Ledger, now: datetime) -> bool:
    ids = ledger.round_ids(STREAM)
    return not ids or (now.date() - datetime.fromisoformat(ids[-1][:10]).date()).days >= ASTEROID_ROUND_EVERY_DAYS


def predict(data: dict, now: datetime) -> dict:
    s = data["sentry"]
    model = models.load("clearance")
    p = model.predict(asteroid_features(list(s.index), s["h"], now.date()))
    # Reference: last year's clearance rate applied equally to every object on the list.
    recent = (data["removed"] > pd.Timestamp(now.date()) - timedelta(days=365)).sum()
    base = round(float(recent) * ASTEROID_HORIZON_DAYS / 365 / len(s), 5)
    return {
        "horizon_end": iso(now + timedelta(days=ASTEROID_HORIZON_DAYS)),
        "models": {"clearance": model.version}, "ref": {"base_rate": base},
        "predictions": [{"id": d, "p": round(float(v), 4)} for d, v in zip(s.index, p)],
    }


def resolve(ledger: Ledger, data: dict, now: datetime) -> list[dict]:
    """Clearances are logged as they happen. The round closes at 30 days: the rest are 'not cleared'."""
    removed, listed = data["removed"], set(data["sentry"].index)
    seen, closed = set(), set()
    for o in ledger.outcomes():
        if o["stream"] == STREAM:
            closed.add(o["round_id"]) if o["id"] == "*" else seen.add((o["round_id"], o["id"]))
    rows, stamp = [], iso(now)
    for rid in ledger.round_ids(STREAM):
        if rid in closed:
            continue
        r = ledger.round(rid)
        # JPL gives removal times without a zone, so compare them as calendar time.
        start = pd.Timestamp(r["issued_at"][:19])
        end = pd.Timestamp(r["horizon_end"][:19])
        void = []
        for q in r["predictions"]:
            d = q["id"]
            when = removed.get(d)
            if when is not None and start < when <= end:
                if (rid, d) not in seen:
                    rows.append({"stream": STREAM, "round_id": rid, "id": d, "y": 1, "resolved_at": stamp,
                                 "evidence": f"removed from Sentry {when:%Y-%m-%d}"})
            elif d not in listed and (when is None or when <= start):
                void.append(d)  # vanished without a removal record, e.g. renamed
        if now > parse_iso(r["horizon_end"]) + timedelta(days=1):
            rows.append({"stream": STREAM, "round_id": rid, "id": "*", "y": 0, "resolved_at": stamp,
                         "evidence": "30 days passed; every other object stayed on the list", "void": void})
    return rows


def save_snapshot(data: dict, now: datetime) -> None:
    """Sentry publishes no history. Our own weekly copies become training data for a better model."""
    folder = STATE / "sentry_history"
    folder.mkdir(parents=True, exist_ok=True)
    cols = ["h", "ip", "ps_cum", "n_imp", "last_obs"]
    data["sentry"][cols].sort_index().to_csv(folder / f"{now:%Y-%m-%d}.csv", lineterminator="\n")
