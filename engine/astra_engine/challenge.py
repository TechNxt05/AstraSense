"""Try to beat a baseline with tuned boosted trees. Used by the Colab notebooks.

Tuning sees only the training period, using folds that always validate on later data. The holdout
is opened once at the end, and a model is exported only if it beats the baseline there. Every trial
is saved as it finishes, so a Colab disconnect costs at most one trial.
"""
from __future__ import annotations

import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from . import score
from .models import Model
from .train import Dataset, logit_card


def _params(i: int) -> dict:
    r = np.random.default_rng(1000 + i)  # tied to the trial number, so a resumed run is identical
    return {"objective": "binary", "verbose": -1, "seed": i, "bagging_freq": 1, "deterministic": True, "force_col_wise": True,
            "learning_rate": float(10 ** r.uniform(-2.2, -1)), "num_leaves": int(r.integers(4, 48)),
            "min_data_in_leaf": int(10 ** r.uniform(1, 2.6)), "feature_fraction": float(r.uniform(0.4, 1)),
            "bagging_fraction": float(r.uniform(0.5, 1)), "lambda_l2": float(10 ** r.uniform(-2, 1.7)),
            "max_depth": int(r.integers(2, 9))}


def _folds(time: pd.DatetimeIndex, k: int = 4):
    cuts = [time[int(len(time) * q)] for q in np.linspace(0.4, 1, k + 1)[:-1]] + [time.max() + pd.Timedelta(days=1)]
    for a, b in zip(cuts, cuts[1:]):
        fit, val = np.asarray(time < a), np.asarray((time >= a) & (time < b))
        if fit.any() and val.any():
            yield fit, val


def run(target: str, d: Dataset, work: Path, export: Path, trials: int = 60, rounds: int = 1500) -> dict:
    import lightgbm as lgb
    from sklearn.linear_model import LogisticRegression

    work.mkdir(parents=True, exist_ok=True)
    tr = d.train
    x, y, t = d.x[tr].to_numpy(float), d.y[tr], d.time[tr]
    # Trials belong to one exact dataset: fresh data starts a fresh log.
    tag = hashlib.sha256(np.nan_to_num(x, nan=-999).tobytes() + y.astype(np.int8).tobytes()).hexdigest()[:10]
    log = work / f"{target}-{tag}.jsonl"
    done = {}
    if log.exists():
        for line in log.read_text().splitlines():
            try:
                rec = json.loads(line)
                done[rec["i"]] = rec
            except json.JSONDecodeError:
                pass  # half-written last line from a disconnect
    if done:
        print(f"{target}: resuming, {len(done)} of {trials} trials already saved")

    folds = list(_folds(t))
    for i in range(trials):
        if i in done:
            continue
        losses, trees = [], []
        for fit, val in folds:
            b = lgb.train(_params(i), lgb.Dataset(x[fit], y[fit]), rounds, valid_sets=[lgb.Dataset(x[val], y[val])],
                          callbacks=[lgb.early_stopping(50, verbose=False)])
            losses.append(b.best_score["valid_0"]["binary_logloss"])
            trees.append(b.best_iteration)
        done[i] = {"i": i, "loss": float(np.mean(losses)), "trees": int(np.median(trees))}
        with log.open("a") as f:
            f.write("\n" + json.dumps(done[i]))
            f.flush()
            os.fsync(f.fileno())
        if (i + 1) % 10 == 0:
            print(f"{target}: trial {i + 1}/{trials}, best loss {min(v['loss'] for v in done.values()):.4f}")

    best = min((v for k, v in done.items() if k < trials), key=lambda v: v["loss"])
    params, trees = _params(best["i"]), max(best["trees"], 10)

    # Calibrate on out-of-fold predictions from the training period.
    raw, truth = [], []
    for fit, val in folds:
        b = lgb.train(params, lgb.Dataset(x[fit], y[fit]), trees)
        raw.append(b.predict(x[val], raw_score=True))
        truth.append(y[val])
    platt = LogisticRegression(C=1e6).fit(np.concatenate(raw)[:, None], np.concatenate(truth))
    calibration = [round(float(platt.coef_[0, 0]), 6), round(float(platt.intercept_[0]), 6)]

    def card(mask):
        b = lgb.train(params, lgb.Dataset(d.x[mask].to_numpy(float), d.y[mask]), trees)
        return Model({"type": "lightgbm", "version": "", "features": list(d.x.columns), "calibration": calibration}, b)

    test = ~tr
    p_new = card(tr).predict(d.x[test])
    p_old = Model(logit_card(d.x[tr], d.y[tr])).predict(d.x[test])
    held = score.summary(p_new, d.y[test], {k: v[test] for k, v in d.refs.items()})
    duel = score.summary(p_new, d.y[test], {"baseline": p_old})["vs"]["baseline"]
    wins = duel.get("skill", 0) > 0 and duel.get("ci", [-1])[0] > 0
    print(f"{target}: new Brier {held['brier']}, baseline {duel['brier']}, improvement {duel.get('skill', 0):+.1%}, "
          f"90% range {duel.get('ci')} -> {'WINS, exporting' if wins else 'no clear win, keeping the simple model'}")
    if wins:
        now = datetime.now(timezone.utc)
        final = card(np.ones(len(d.y), bool))
        export.mkdir(parents=True, exist_ok=True)
        final.card.update({"version": f"{target}-lgbm-{now:%Y%m%d}", "trained_at": f"{now:%Y-%m-%d}", "trained_on": d.trained_on,
                           "notes": d.notes, "clip": [0.001, 0.999], "backtest": held, "booster_file": f"{target}.txt"})
        (export / f"{target}.txt").write_text(final.booster.model_to_string(), encoding="utf-8")
        (export / f"{target}.json").write_text(json.dumps(final.card, indent=1) + "\n", encoding="utf-8")
    return {"target": target, "wins": wins, "holdout": held, "duel": duel, "p_new": p_new, "p_old": p_old, "y": d.y[test]}
