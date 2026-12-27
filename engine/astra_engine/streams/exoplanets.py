"""Standing question: when astronomers settle this TESS candidate, will it be a real planet?"""
from __future__ import annotations

import json
from datetime import datetime

from .. import feeds, fetch, models
from ..config import STATE
from ..features import exoplanet_features
from ..ledger import Ledger, iso

STREAM = "exoplanets"
OPEN = {"PC", "APC"}
VERDICT = {"CP": 1, "KP": 1, "FP": 0, "FA": 0}
LABEL = {"CP": "confirmed planet", "KP": "known planet", "FP": "false positive", "FA": "false alarm"}
STANDING = STATE / "exoplanet_standing.json"


def fetch_all() -> dict:
    return {"toi": feeds.parse_toi(fetch.get("toi"))}


def standing() -> dict:
    return json.loads(STANDING.read_text(encoding="utf-8")) if STANDING.exists() else {}


def predict(data: dict, now: datetime, current: dict) -> dict | None:
    """Issue only what is new: candidates never predicted, or all of them after a model change."""
    t = data["toi"]
    model = models.load("planet")
    unresolved = t[t["disp"].isin(OPEN)]
    todo = unresolved[[current.get(i, {}).get("v") != model.version for i in unresolved.index]]
    if todo.empty:
        return None
    p = model.predict(exoplanet_features(todo))
    settled = t["disp"].map(VERDICT).where(t["disp"].isin({"CP", "FP", "FA"})).dropna()
    return {"models": {"planet": model.version}, "ref": {"base_rate": round(float(settled.mean()), 4)},
            "predictions": [{"id": i, "p": round(float(v), 4)} for i, v in zip(todo.index, p)]}


def update_standing(current: dict, round_id: str, body: dict) -> dict:
    v = body["models"]["planet"]
    current.update({q["id"]: {"p": q["p"], "r": round_id, "v": v} for q in body["predictions"]})
    return current


def resolve(ledger: Ledger, data: dict, now: datetime, current: dict) -> list[dict]:
    """The first verdict counts, scored against the last prediction sealed before we saw it."""
    disp, rows = data["toi"]["disp"], []
    done = {(o["round_id"], o["id"]) for o in ledger.outcomes() if o["stream"] == STREAM}
    for toi in list(current):
        d = disp.get(toi)
        if d in VERDICT:
            if (current[toi]["r"], toi) in done:  # logged by a run that crashed before saving state
                del current[toi]
                continue
            rows.append({"stream": STREAM, "round_id": current[toi]["r"], "id": toi, "y": VERDICT[d],
                         "resolved_at": iso(now), "evidence": f"ExoFOP now says {LABEL[d]}"})
            del current[toi]
    return rows


def save_state(current: dict) -> None:
    STANDING.parent.mkdir(parents=True, exist_ok=True)
    body = ",\n".join(f"{json.dumps(k)}:{json.dumps(current[k], sort_keys=True)}" for k in sorted(current))
    STANDING.write_bytes(("{\n" + body + "\n}\n").encode())
