"""Portable models: a JSON card, plus a LightGBM text file when the model is boosted trees.

No pickles. A pickle breaks when Colab and GitHub run different library versions, and it can
run code when loaded.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

from .config import MODELS


class Model:
    def __init__(self, card: dict, booster=None):
        self.card, self.booster = card, booster

    @property
    def version(self) -> str:
        return self.card["version"]

    def predict(self, x: pd.DataFrame) -> np.ndarray:
        x = x[self.card["features"]].astype(float)
        if self.card["type"] == "logistic":
            z = x.fillna(pd.Series(self.card["median"])).to_numpy()
            z = (z - np.array(self.card["mean"])) / np.array(self.card["scale"])
            z = np.clip(z, -6, 6)
            raw = z @ np.array(self.card["coef"]) + self.card["intercept"]
        elif self.card["type"] == "lightgbm":
            raw = self.booster.predict(x.to_numpy(), raw_score=True)
        else:
            raise ValueError(f"unknown model type {self.card['type']}")
        a, b = self.card.get("calibration", [1.0, 0.0])
        p = 1 / (1 + np.exp(-(a * raw + b)))
        lo, hi = self.card.get("clip", [0.001, 0.999])
        return np.clip(p, lo, hi)


def load(target: str, folder: Path = MODELS) -> Model:
    card = json.loads((folder / f"{target}.json").read_text(encoding="utf-8"))
    booster = None
    if card["type"] == "lightgbm":
        import lightgbm as lgb

        # model_str, not model_file: LightGBM cannot open some non-ASCII Windows paths.
        booster = lgb.Booster(model_str=(folder / card["booster_file"]).read_text(encoding="utf-8"))
    return Model(card, booster)


def cards(folder: Path = MODELS) -> dict[str, dict]:
    return {p.stem: json.loads(p.read_text(encoding="utf-8")) for p in sorted(folder.glob("*.json"))}
