import json
from datetime import date, datetime, timedelta, timezone

import numpy as np
import pandas as pd
import pytest

from astra_engine import feeds, models, publish, score
from astra_engine.features import EXO_FEATURES, exoplanet_features, flare_features, storm_features
from astra_engine.ledger import Ledger
from astra_engine.streams import asteroids, exoplanets, space_weather

UTC = timezone.utc
NOW = datetime(2026, 12, 27, 21, 17, tzinfo=UTC)

FORECAST = """:Issued: 2026 Dec 27 1230 UTC
Radio Blackout Forecast for Dec 27-Dec 29 2026

              Dec 27        Dec 28        Dec 29
R1-R2            5%           10%            5%
R3 or greater    1%            2%            1%
"""
GEOMAG = """:Issued: 2026 Dec 26 2205 UTC
Active                35/20/15
Minor storm           20/05/01
Moderate storm        05/01/01
Strong-Extreme storm  01/01/01
"""


# ---- feeds ----
def test_noaa_reference_picks_the_right_day():
    ref = feeds.noaa_flare_reference(FORECAST, date(2026, 12, 28))
    assert ref == {"flare_m": pytest.approx(1 - 0.9 * 0.98), "flare_x": 0.02}
    assert feeds.noaa_flare_reference(FORECAST, date(2027, 1, 5)) is None
    assert feeds.noaa_storm_reference(GEOMAG, date(2026, 12, 27)) == pytest.approx(0.26)
    assert feeds.noaa_storm_reference(GEOMAG, date(2026, 12, 28)) == pytest.approx(0.07)
    assert feeds.noaa_storm_reference(GEOMAG, date(2026, 12, 30)) is None


@pytest.mark.parametrize("des,expected", [
    ("2026 XZ8", date(2026, 12, 1)), ("2026 YL1", date(2026, 12, 16)), ("2011 TO", date(2011, 10, 1)),
    ("2024 JA", date(2024, 5, 1)), ("2024 AB12", date(2024, 1, 1)), ("99942", None)])
def test_designation_date(des, expected):
    assert feeds.designation_date(des) == expected


def test_dsd_skips_missing_flares():
    text = "2026 12 25   96     24      100      0    -999      *   3  1  0  0  0  0  0\n" \
           "2026 12 26   96     24      100      0    -999      *   -1  -1  -1  0  0  0  0\n"
    d = feeds.parse_dsd(text)
    assert len(d) == 1 and d.iloc[0]["m"] == 1


# ---- no peeking at the future ----
def _solar(n=500, seed=0):
    r = np.random.default_rng(seed)
    i = pd.date_range("2025-01-01", periods=n)
    return pd.DataFrame({"f107": r.uniform(70, 200, n), "ssn": 50.0, "area": r.uniform(0, 900, n),
                         "c": r.poisson(3, n), "m": r.poisson(0.4, n), "x": r.poisson(0.03, n)}, index=i).astype(float)


def test_features_never_use_later_days():
    s = _solar()
    day = s.index[450]
    changed = s.copy()
    changed.loc[changed.index > day] = 999
    pd.testing.assert_series_equal(flare_features(s).loc[day], flare_features(changed).loc[day])
    kp = pd.DataFrame({"kpmax": s["f107"] / 25, "kpmean": s["f107"] / 40})
    late = kp.copy()
    late.loc[late.index > day] = 9
    pd.testing.assert_series_equal(storm_features(kp).loc[day], storm_features(late).loc[day])


def test_storm_recurrence_is_27_days_before_target():
    i = pd.date_range("2025-01-01", periods=500)
    kp = pd.DataFrame({"kpmax": np.arange(500.0), "kpmean": 1.0}, index=i)
    assert storm_features(kp).loc[i[450], "rec27"] == 451 - 27


# ---- ledger ----
def _seal(led, day, preds=None):
    return led.seal("space_weather", NOW + timedelta(days=day), {
        "target_date": f"{NOW + timedelta(days=day + 1):%Y-%m-%d}", "models": {},
        "predictions": preds or [{"id": "flare_m", "p": 0.2, "ref": {"noaa": 0.1, "climatology": 0.3}}]})


def test_ledger_detects_tampering_and_never_overwrites(tmp_path):
    led = Ledger(tmp_path)
    assert _seal(led, 0) and _seal(led, 1)
    before = (tmp_path / "rounds/2026-12-27/space_weather.json").read_bytes()
    assert _seal(led, 0, [{"id": "flare_m", "p": 0.99, "ref": {}}]) is None
    f = tmp_path / "rounds/2026-12-27/space_weather.json"
    assert f.read_bytes() == before and led.verify() == []
    f.write_bytes(before.replace(b"0.2", b"0.9"))
    assert "does not match" in Ledger(tmp_path).verify()[0]


def test_ledger_detects_rewritten_chain(tmp_path):
    led = Ledger(tmp_path)
    _seal(led, 0), _seal(led, 1)
    rows = led.chain()
    led.chain_file.write_text(json.dumps(rows[1]) + "\n")
    assert Ledger(tmp_path).verify()


# ---- resolution ----
def _space_data(target, m=0, x=0, kp=3.0, kp_n=8):
    t = pd.Timestamp(target)
    solar = pd.DataFrame({"m": [float(m)], "x": [float(x)]}, index=[t])
    k = pd.DataFrame({"kpmax": [kp], "kpmean": [2.0], "n": [kp_n]}, index=[t])
    return {"solar": solar, "kp": k, "gfz": k.iloc[:0]}


def test_space_weather_waits_for_day_end_and_resolves_once(tmp_path):
    led = Ledger(tmp_path)
    ref = {"noaa": None, "climatology": 0.1}
    _seal(led, 0, [{"id": q, "p": 0.3, "ref": ref} for q in space_weather.QUESTIONS])
    d = _space_data("2026-12-28", x=1, kp=4.67)
    assert space_weather.resolve(led, d, NOW + timedelta(days=1)) == []
    rows = space_weather.resolve(led, d, NOW + timedelta(days=2))
    assert {r["id"]: r["y"] for r in rows} == {"flare_m": 1, "flare_x": 1, "storm": 1}
    led.record(rows)
    assert space_weather.resolve(led, d, NOW + timedelta(days=3)) == []


def test_storm_needs_all_eight_readings(tmp_path):
    led = Ledger(tmp_path)
    _seal(led, 0, [{"id": "storm", "p": 0.3, "ref": {}}])
    assert space_weather.resolve(led, _space_data("2026-12-28", kp_n=6), NOW + timedelta(days=2)) == []


def test_asteroid_round_scores_only_when_closed(tmp_path):
    led = Ledger(tmp_path)
    end = NOW + timedelta(days=30)
    led.seal("asteroids", NOW, {"horizon_end": f"{end:%Y-%m-%dT%H:%M:%SZ}", "models": {}, "ref": {"base_rate": 0.01},
                                "predictions": [{"id": i, "p": 0.1} for i in ("A", "B", "C", "D")]})
    removed = pd.Series({"A": pd.Timestamp("2027-01-05"), "D": pd.Timestamp("2027-02-20")})
    data = {"removed": removed, "sentry": pd.DataFrame(index=["B"])}  # C vanished, D left after the deadline
    first = asteroids.resolve(led, data, NOW + timedelta(days=12))
    assert [r["id"] for r in first] == ["A"]
    led.record(first)
    assert publish.scored(led)["clearance"]["y"] == []
    last = asteroids.resolve(led, data, NOW + timedelta(days=60))
    assert [r["id"] for r in last] == ["*"] and last[0]["void"] == ["C"]
    led.record(last)
    assert publish.scored(led)["clearance"]["y"] == [1, 0, 0]
    assert asteroids.resolve(led, data, NOW + timedelta(days=61)) == []


def test_exoplanet_verdict_uses_last_sealed_prediction(tmp_path):
    led = Ledger(tmp_path)
    body = {"models": {"planet": "v1"}, "ref": {"base_rate": 0.4}, "predictions": [{"id": "1.01", "p": 0.8}, {"id": "2.01", "p": 0.3}]}
    rid = led.seal("exoplanets", NOW, body)
    current = exoplanets.update_standing({}, rid, body)
    toi = pd.DataFrame({"disp": ["CP", "PC"]}, index=["1.01", "2.01"])
    rows = exoplanets.resolve(led, {"toi": toi}, NOW + timedelta(days=5), current)
    assert [(r["id"], r["y"], r["round_id"]) for r in rows] == [("1.01", 1, rid)] and "1.01" not in current
    led.record(rows)
    current["1.01"] = {"p": 0.8, "r": rid, "v": "v1"}  # as if a crash lost the saved state
    assert exoplanets.resolve(led, {"toi": toi}, NOW + timedelta(days=6), current) == []


# ---- scoring ----
def test_scores():
    p, y = [0.9, 0.8, 0.2, 0.1], [1, 1, 0, 0]
    assert score.auc(p, y) == 1 and score.auc([0.5] * 4, y) == 0.5 and score.auc(p, [1] * 4) is None
    s = score.summary(p, y, {"noaa": [0.5, None, 0.5, 0.5]})
    assert s["vs"]["noaa"]["n"] == 3 and s["vs"]["noaa"]["skill"] > 0 and not s["enough"]
    assert score.summary([], [])["n"] == 0


def test_lightgbm_card_round_trip(tmp_path):
    lgb = pytest.importorskip("lightgbm")
    r = np.random.default_rng(0)
    x = pd.DataFrame(r.normal(size=(400, 2)), columns=["a", "b"])
    y = (x["a"] > 0).astype(int)
    b = lgb.train({"objective": "binary", "verbose": -1, "num_threads": 1}, lgb.Dataset(x.to_numpy(), y), 20)
    (tmp_path / "m.txt").write_text(b.model_to_string(), encoding="utf-8")
    (tmp_path / "m.json").write_text(json.dumps({"type": "lightgbm", "version": "t", "features": ["a", "b"], "booster_file": "m.txt"}))
    assert np.allclose(models.load("m", tmp_path).predict(x), np.clip(b.predict(x.to_numpy()), 0.001, 0.999))


def test_shipped_models_load_and_handle_missing_values():
    for name, card in models.cards().items():
        p = models.load(name).predict(pd.DataFrame([{f: np.nan for f in card["features"]}]))
        assert 0 < p[0] < 1, name


def test_exoplanet_features_survive_bad_rows():
    cols = ["period", "dur", "depth", "rp", "insol", "teq", "snr", "dist", "teff", "logg", "rs", "tmag"]
    f = exoplanet_features(pd.DataFrame([[0] * 12, [np.nan] * 12, [3, 2, 500, 2, 100, 900, 12, 50, 5500, 4.4, 1, 10]], columns=cols, dtype=float))
    assert list(f.columns) == EXO_FEATURES and not np.isinf(f.to_numpy()).any()
    assert abs(f.iloc[2]["dur_ratio"]) < 0.3


def test_site_keeps_cleared_and_newly_listed_objects(tmp_path):
    """People look up asteroids from the news, which are usually brand new or already cleared."""
    led = Ledger(tmp_path / "ledger")
    preds = [{"id": "2024 AA", "p": 0.4}, {"id": "101955", "p": 0.01}]
    rid = led.seal("asteroids", NOW, {"horizon_end": "2030-01-01T00:00:00Z", "ref": {"base_rate": 0.01}, "models": {}, "predictions": preds})
    led.record([{"stream": "asteroids", "round_id": rid, "id": "2024 AA", "y": 1, "resolved_at": "2026-01-02T00:00:00Z", "evidence": "x"}])
    cols = ["h", "diameter", "ip", "ps_cum", "last_obs", "range"]
    listed = pd.DataFrame([[20, 0.49, 6e-4, -1.4, "2020-10-3.80160", "2178-2290"], [27, 0.01, 1e-6, -7, "2026-01-01", "2050-2060"]],
                          index=["101955", "2026 ZZ"], columns=cols)
    removed = pd.Series({"2024 AA": pd.Timestamp("2026-01-02"), "101955": pd.Timestamp("2019-01-01")})
    publish.build(led, {"asteroids": {"sentry": listed, "removed": removed}}, NOW, {}, tmp_path / "data")
    site = json.loads((tmp_path / "data" / "asteroids.json").read_text(encoding="utf-8"))
    assert [r[0] for r in site["rows"]] == ["101955"] and site["rows"][0][7] == "2020-10-03"
    assert [(r[0], r[1]) for r in site["new"]] == [("2026 ZZ", None)]
    # An object NASA put back on the list must not also be reported as cleared.
    assert json.loads((tmp_path / "data" / "cleared.json").read_text(encoding="utf-8"))["rows"] == [["2024 AA", "2026-01-02", 0.4]]


def test_orbits_keep_only_usable_known_asteroids(tmp_path):
    raw = {"fields": ["pdes", "epoch", "e", "a", "i", "om", "w", "ma", "condition_code"], "data": [
        ["A", "2461200.5", ".22", "1.4", "10", "304", "178", "62", "0"], ["B", "2461200.5", "0.5", "2", "1", "2", "3", "4", None],
        ["HYPERBOLIC", "2461200.5", "1.2", "-2", "1", "2", "3", "4", "0"], ["BLANK", "2461200.5", None, "2", "1", "2", "3", "4", "0"],
        ["STRANGER", "2461200.5", "0.5", "2", "1", "2", "3", "4", "0"]]}
    assert publish.orbits(raw, ["A"], ["B", "HYPERBOLIC", "BLANK"], NOW, tmp_path) == 2
    rows = json.loads((tmp_path / "orbits.json").read_text())["rows"]
    assert [(r[0], r[8], r[9]) for r in rows] == [("A", 0, 1), ("B", None, 0)]
    with pytest.raises(ValueError):  # a half-empty download must not replace a good file
        publish.orbits(raw, ["A", "C", "D"], [], NOW, tmp_path)
