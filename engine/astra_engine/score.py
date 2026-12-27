"""Forecast scoring. Brier score is the headline: it rewards honest probabilities."""
from __future__ import annotations

import numpy as np

MIN_N = 30  # below this the site says "too early to judge"


def brier(p, y) -> float:
    return float(np.mean((np.asarray(p, float) - np.asarray(y, float)) ** 2))


def auc(p, y) -> float | None:
    p, y = np.asarray(p, float), np.asarray(y, int)
    n1, n0 = int(y.sum()), int(len(y) - y.sum())
    if not n1 or not n0:
        return None
    order = np.argsort(p, kind="mergesort")
    sp = p[order]
    _, start, count = np.unique(sp, return_index=True, return_counts=True)
    ranks = np.empty(len(p))
    ranks[order] = np.repeat(start + (count + 1) / 2, count)  # average ranks for ties
    return float((ranks[y == 1].sum() - n1 * (n1 + 1) / 2) / (n1 * n0))


def reliability(p, y, bins: int = 10) -> list[dict]:
    p, y = np.asarray(p, float), np.asarray(y, float)
    idx = np.minimum((p * bins).astype(int), bins - 1)
    return [
        {"lo": i / bins, "hi": (i + 1) / bins, "p": round(float(p[idx == i].mean()), 4),
         "y": round(float(y[idx == i].mean()), 4), "n": int((idx == i).sum())}
        for i in range(bins) if (idx == i).any()
    ]


def summary(p, y, refs: dict[str, list] | None = None, seed: int = 0) -> dict:
    """refs may contain None where a reference was not published; only shared cases are compared."""
    p, y = np.asarray(p, float), np.asarray(y, float)
    out = {"n": len(y), "events": int(y.sum()) if len(y) else 0, "enough": len(y) >= MIN_N}
    if not len(y):
        return out
    out["brier"] = round(brier(p, y), 5)
    a = auc(p, y)
    out["auc"] = None if a is None else round(a, 4)
    out["reliability"] = reliability(p, y)
    out["vs"] = {}
    rng = np.random.default_rng(seed)
    for name, r in (refs or {}).items():
        r = np.array([np.nan if v is None else v for v in r], float)
        ok = ~np.isnan(r)
        if not ok.any():
            continue
        ours, theirs = (p[ok] - y[ok]) ** 2, (r[ok] - y[ok]) ** 2
        rec = {"n": int(ok.sum()), "brier": round(float(theirs.mean()), 5)}
        if theirs.mean() > 0:
            rec["skill"] = round(float(1 - ours.mean() / theirs.mean()), 4)
        if ok.sum() >= MIN_N:
            pick = rng.integers(0, ok.sum(), (1000, int(ok.sum())))
            t = theirs[pick].mean(1)
            s = 1 - ours[pick].mean(1) / np.where(t > 0, t, np.nan)
            rec["ci"] = [round(float(v), 4) for v in np.nanpercentile(s, [5, 95])]
        out["vs"][name] = rec
    return out
