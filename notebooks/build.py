"""Rebuild the Colab notebooks: python notebooks/build.py

All except 05 carry a copy of the engine source, so the notebook and the nightly job always
compute features the same way. Run this again after changing anything in engine/astra_engine.
"""
import json
from pathlib import Path

HERE = Path(__file__).parent
ENGINE = HERE.parent / "engine" / "astra_engine"
FILES = ["__init__", "config", "fetch", "feeds", "features", "models", "score", "train", "challenge"]

SETUP = '''#@title 1. Connect Google Drive (everything is saved there)
import os, sys, json, time, shutil
from pathlib import Path
try:
    from google.colab import drive
    drive.mount("/content/drive")
    ROOT = Path("/content/drive/MyDrive/AstraSense")
except ImportError:  # running outside Colab
    ROOT = Path(os.environ.get("ASTRA_ROOT", "AstraSense"))
FAST = bool(os.environ.get("ASTRA_FAST"))  # tiny run, only for testing the notebook
DATA, WORK, EXPORT = ROOT / "data", ROOT / "work", ROOT / "export"
for p in (DATA, WORK, EXPORT): p.mkdir(parents=True, exist_ok=True)
print("Saving to", ROOT)'''


def engine_cell() -> str:
    body = ["#@title 2. Load the ASTRA-SENSE engine (same code as the nightly job) { display-mode: \"form\" }", "SOURCES = {}"]
    for name in FILES:
        src = (ENGINE / f"{name}.py").read_text(encoding="utf-8")
        assert "'''" not in src, name
        body.append(f"SOURCES[{name!r}] = r'''{src}'''")
    body.append('''pkg = Path("astra_src/astra_engine"); pkg.mkdir(parents=True, exist_ok=True)
for name, src in SOURCES.items(): (pkg / f"{name}.py").write_text(src, encoding="utf-8")
sys.path.insert(0, str(Path("astra_src").resolve()))
from astra_engine import challenge, train, score, feeds, features
print("Engine ready")''')
    return "\n".join(body)


REFRESH = '''#@title 3. Download the data (cached in Drive)
REFRESH = False  #@param {type:"boolean"}
if REFRESH:
    for f in DATA.glob("*.txt"): f.unlink()
'''
PLOT = '''#@title Is it honest? Calibration on the held-out years
import matplotlib.pyplot as plt
fig, axes = plt.subplots(1, len(results), figsize=(5 * len(results), 4.6), squeeze=False)
for ax, r in zip(axes[0], results):
    for key, name, colour, marker in [("p_old", "simple model", "#D97706", "D"), ("p_new", "boosted trees", "#0EA5C4", "o")]:
        rel = score.reliability(r[key], r["y"])
        ax.scatter([b["p"] for b in rel], [b["y"] for b in rel], s=45, c=colour, marker=marker, label=name)
    ax.plot([0, 1], [0, 1], "--", c="#94A3B8", lw=1.5)
    ax.set(title=r["target"], xlabel="we said", ylabel="it happened", xlim=(0, 1), ylim=(0, 1)); ax.legend()
plt.tight_layout(); plt.show()'''
DONE = '''#@title Results and files to copy into the project
won = [r["target"] for r in results if r["wins"]]
for r in results:
    print(f"{r['target']:10s} {'WIN ' if r['wins'] else 'keep'}  improvement {r['duel'].get('skill', 0):+.1%}  90% range {r['duel'].get('ci')}")
if won:
    print("\\nCopy these from Drive (AstraSense/export/models) into engine/models, then commit and push:")
    for t in won: print("  ", f"{t}.json", " ", f"{t}.txt")
else:
    print("\\nNothing to copy. The simple model already on the site is as good as this one, which is a real result.")'''


def md(s): return {"cell_type": "markdown", "metadata": {}, "source": s.strip().splitlines(True)}
def code(s): return {"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": s.strip("\n").splitlines(True)}


def save(name, cells, gpu=False):
    cells = [{**c, "id": f"c{i:02d}"} for i, c in enumerate(cells)]
    meta = {"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"},
            "language_info": {"name": "python"}, "colab": {"provenance": []}}
    if gpu:
        meta["accelerator"] = "GPU"
    (HERE / name).write_text(json.dumps({"cells": cells, "metadata": meta, "nbformat": 4, "nbformat_minor": 5}, indent=1) + "\n",
                             encoding="utf-8", newline="\n")
    print("built", name)


RESUME = "**If Colab disconnects:** reconnect and choose *Runtime > Run all*. Finished work is read back from Drive and skipped."

# ------------------------------------------------------------------ 01
save("01_exoplanet_tabular.ipynb", [
    md(f"""# 01. Planet or false alarm?
Trains boosted trees to beat the simple model now on the site. No GPU needed.

It also repeats the test from the Instagram reel: learn only from Kepler verdicts known in 2017, then check against what astronomers decided later.

{RESUME}"""),
    code(SETUP), code("!pip -q install lightgbm"), code(engine_cell()),
    code(REFRESH + '''data = train.planet_data(DATA)
d = data["planet"]
print(f"{len(d.y)} settled candidates, {d.y.mean():.0%} planets. Training on {d.train.sum()}, holding out {(~d.train).sum()} alerted from {d.split} on.")'''),
    code('''#@title 4. Tune, then open the holdout once
results = [challenge.run("planet", d, WORK / "trials", EXPORT / "models", trials=3 if FAST else 80)]'''),
    code(PLOT),
    md("## The 2017 time machine\nWe rebuild what was known at the end of 2017: planets already published by then, and signals already ruled out in Kepler's final table (DR25). Then we predict the rest and check against today.\n\nOne trap we avoid: NASA keeps updating the verdict column in its 'old' DR25 table, so planets are dated by their publication year instead."),
    code('''#@title 5. Train on 2017 knowledge, test on what came later
import io, urllib.parse, urllib.request
import numpy as np, pandas as pd, lightgbm as lgb
def tap(sql, name):
    f = DATA / name
    if not f.exists():
        url = "https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=csv&query=" + urllib.parse.quote_plus(sql)
        f.write_bytes(urllib.request.urlopen(url, timeout=180).read())
    return pd.read_csv(f)
cols = {"koi_period": "period", "koi_duration": "dur", "koi_depth": "depth", "koi_prad": "rp", "koi_insol": "insol", "koi_teq": "teq",
        "koi_model_snr": "snr", "koi_steff": "teff", "koi_slogg": "logg", "koi_srad": "rs", "koi_kepmag": "tmag"}
old = tap("select kepoi_name,koi_disposition," + ",".join(cols) + " from q1_q17_dr25_koi", "koi_dr25.csv").set_index("kepoi_name")
now = tap("select kepoi_name,koi_disposition,kepler_name from cumulative", "koi_verdicts_now.csv").set_index("kepoi_name").reindex(old.index)
year = tap("select pl_name,disc_year from pscomppars", "planet_years.csv").set_index("pl_name")["disc_year"]
published = now["kepler_name"].map(year)
raw = old.rename(columns=cols).assign(dist=np.nan)
X = features.exoplanet_features(raw)
planet, false = now["koi_disposition"] == "CONFIRMED", now["koi_disposition"] == "FALSE POSITIVE"
known = (planet & (published <= 2017)) | (false & (old["koi_disposition"] == "FALSE POSITIVE"))
test = (planet & (published > 2017)) | (false & (old["koi_disposition"] == "CANDIDATE"))
ytr, yte = planet[known].astype(int), planet[test].astype(int)
m = lgb.LGBMClassifier(n_estimators=300, learning_rate=0.03, num_leaves=15, min_child_samples=30, subsample=0.8, subsample_freq=1, colsample_bytree=0.7, reg_lambda=5, verbose=-1).fit(X[known], ytr)
p = m.predict_proba(X[test])[:, 1]
print(f"Settled after 2017: {test.sum()} ({yte.sum()} planets, {(1 - yte).sum()} false positives)")
print(f"Planets found: {((p > .5) & (yte == 1)).sum()} of {yte.sum()}   False alarms rejected: {((p <= .5) & (yte == 0)).sum()} of {(1 - yte).sum()}   AUC: {score.auc(p, yte)}")
print("The reel reported 349 of 442 planets and 129 of 145 false alarms, on its own data cut.")'''),
    code(DONE),
])

# ------------------------------------------------------------------ 03
save("03_space_weather.ipynb", [
    md(f"""# 03. Tomorrow's flares and storms
Tries to beat the simple flare and storm models. No GPU needed. The first download takes a minute or two because NOAA keeps one file per quarter.

{RESUME}"""),
    code(SETUP), code("!pip -q install lightgbm"), code(engine_cell()),
    code(REFRESH + '''data = {**train.flare_data(DATA), **train.storm_data(DATA)}
for k, d in data.items():
    print(f"{k:8s} {len(d.y):6d} days, happened on {d.y.mean():.1%}. Holdout: {(~d.train).sum()} days from {d.split}")'''),
    code('''#@title 4. The solar cycle, and why old accuracy numbers mislead
import matplotlib.pyplot as plt, pandas as pd
fig, ax = plt.subplots(figsize=(11, 3.6))
for k, c in [("flare_m", "#D97706"), ("storm", "#0EA5C4")]:
    s = pd.Series(data[k].y, index=data[k].time)["1997":].rolling(365).mean() * 100
    ax.plot(s, lw=2, c=c, label={"flare_m": "days with an M+ flare", "storm": "days with a storm"}[k])
ax.set(ylabel="% of days, past year"); ax.legend(); plt.show()'''),
    code('''#@title 5. Tune, then open the holdout once
results = [challenge.run(k, d, WORK / "trials", EXPORT / "models", trials=2 if FAST else 60) for k, d in data.items()]'''),
    code(PLOT), code(DONE),
])

# ------------------------------------------------------------------ 04
save("04_sentry_clearance.ipynb", [
    md(f"""# 04. Which risky asteroids will NASA clear?
Rebuilds NASA's Sentry risk list month by month from the removal log, then tries to beat the simple model. No GPU needed.

Rerun this in a few months: the nightly job saves weekly snapshots with impact odds in `engine/state/sentry_history`, data NASA doesn't archive publicly. Those will allow a stronger model.

{RESUME}"""),
    code(SETUP), code("!pip -q install lightgbm"), code(engine_cell()),
    code(REFRESH + '''data = train.clearance_data(DATA)
d = data["clearance"]
print(f"{len(d.y):,} object-months, {d.y.sum()} clearances. Holdout from {d.split}.")'''),
    code('''#@title 4. How long does a scary asteroid stay scary?
import matplotlib.pyplot as plt, numpy as np
age = np.expm1(d.x["log_age"]); edges = [0, 15, 30, 60, 120, 250, 500, 1000, 3000]
rate = [100 * d.y[(age >= a) & (age < b)].mean() for a, b in zip(edges, edges[1:])]
fig, ax = plt.subplots(figsize=(9, 3.6))
ax.bar([f"{a}-{b}" for a, b in zip(edges, edges[1:])], rate, color="#0EA5C4", width=0.6)
ax.set(xlabel="days since discovery", ylabel="% cleared within 30 days"); plt.show()'''),
    code('''#@title 5. Tune, then open the holdout once
results = [challenge.run("clearance", d, WORK / "trials", EXPORT / "models", trials=2 if FAST else 40, rounds=100 if FAST else 1000)]'''),
    code(PLOT), code(DONE),
])

# ------------------------------------------------------------------ 02
save("02_transit_lightcurve_cnn.ipynb", [
    md(f"""# 02. A neural network that looks at the dip itself
Notebook 01 uses summary numbers. This one downloads each star's TESS brightness record, folds it on the candidate's orbit, and lets a 1D CNN judge the shape. Planets make U-shaped dips; eclipsing stars often make V shapes or a second dip half an orbit later.

**Use a GPU:** *Runtime > Change runtime type > T4 GPU*. The download is the slow part and needs no GPU. It saves every 50 stars, so spread it over as many sessions as you like.

This is research: the result does not feed the website yet. If it clearly beats the summary-number model here, wiring it in is the next step.

{RESUME}"""),
    code(SETUP), code("!pip -q install astropy lightgbm"), code(engine_cell()),
    code('''#@title 3. Choose the stars
import numpy as np, pandas as pd
MAX_TARGETS = 3000  #@param {type:"integer"}
if FAST: MAX_TARGETS = int(os.environ.get("ASTRA_TARGETS", 12))
t = feeds.parse_toi(train.cached(DATA, "toi"))
t = t[t["disp"].isin(["CP", "FP", "FA"]) & t["alerted"].notna() & (t["period"] > 0) & (t["dur"] > 0)]
t["y"] = (t["disp"] == "CP").astype(int)
t = t.sample(frac=1, random_state=0).head(MAX_TARGETS)  # random order, so a partial download is still a fair sample
print(len(t), "candidates,", t["y"].sum(), "planets")'''),
    code('''#@title 4. Download and fold light curves (resumes automatically)
import io, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from astropy.io import fits
SHARDS = DATA / "lightcurves"; SHARDS.mkdir(exist_ok=True)
N_GLOBAL, N_LOCAL, SECTORS = 201, 61, 2
MAST = "https://mast.stsci.edu/api/"

def fetch_bytes(url, data=None):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(url, data=data), timeout=60).read()
        except Exception:
            if k == 2: raise
            time.sleep(3 * (k + 1))

def light_curves(tic):
    """Yield (time, flux) for a few sectors, straight from NASA's MAST archive."""
    flt = [("target_name", [str(tic)]), ("obs_collection", ["TESS", "HLSP"]), ("dataproduct_type", ["timeseries"])]
    q = {"service": "Mast.Caom.Filtered", "format": "json", "params": {"columns": "provenance_name,dataURL", "filters": [{"paramName": a, "values": b} for a, b in flt]}}
    rows = json.loads(fetch_bytes(MAST + "v0/invoke", ("request=" + urllib.parse.quote(json.dumps(q))).encode()))["data"]
    pick = []
    for source in ("SPOC", "TESS-SPOC", "QLP"):  # best quality first
        urls = sorted({r["dataURL"] for r in rows if r["provenance_name"] == source and (r["dataURL"] or "").endswith(("lc.fits", "llc.fits")) and "fast" not in r["dataURL"]})
        if urls: pick = [urls[i] for i in sorted(set(np.linspace(0, len(urls) - 1, SECTORS).astype(int)))]; break
    for url in pick:
        with fits.open(io.BytesIO(fetch_bytes(MAST + "v0.1/Download/file?uri=" + urllib.parse.quote(url, safe=":/")))) as h:
            d = h[1].data; col = "PDCSAP_FLUX" if "PDCSAP_FLUX" in d.names else "SAP_FLUX"
            tm, f = np.asarray(d["TIME"], float), np.asarray(d[col], float); ok = np.isfinite(tm) & np.isfinite(f)
            if "QUALITY" in d.names: ok &= np.asarray(d["QUALITY"]) == 0
        if ok.sum() > 200: yield tm[ok], f[ok] / np.median(f[ok])

def binned(phase, flux, lo, hi, n):
    idx = np.floor((phase - lo) / (hi - lo) * n).astype(int); out = np.full(n, np.nan)
    for i in range(n):
        v = flux[idx == i]
        if len(v): out[i] = np.median(v)
    ok = ~np.isnan(out)
    return np.interp(np.arange(n), np.where(ok)[0], out[ok]) if ok.sum() > n * 0.3 else None

def views(row):
    parts, P, dur, t0 = [], row.period, row.dur / 24, row.t0 - 2457000
    for tm, f in light_curves(int(row.tic)):
        ph = (tm - t0 + P / 2) % P - P / 2; inside = np.abs(ph) < dur
        # Remove slow stellar changes with a running median that ignores the transit itself.
        trend = pd.Series(np.where(inside, np.nan, f), index=pd.to_timedelta(tm, unit="D")).rolling("1.5D", center=True, min_periods=20).median()
        g = f / trend.interpolate(limit_direction="both").to_numpy(); ok = np.isfinite(g) & (np.abs(g - 1) < 0.5)
        parts.append((ph[ok], g[ok]))
    if not parts: return None
    ph, f = np.concatenate([p[0] for p in parts]), np.concatenate([p[1] for p in parts])
    w = min(2.5 * dur, P / 2); sec = (ph + P) % P - P / 2  # centred half an orbit later
    v = [binned(ph, f, -P / 2, P / 2, N_GLOBAL), binned(ph, f, -w, w, N_LOCAL), binned(sec, f, -w, w, N_LOCAL)]
    if any(x is None for x in v): return None
    depth = max(1 - v[1][N_LOCAL // 2 - 3: N_LOCAL // 2 + 4].mean(), 1e-5)
    return [((x - np.median(x)) / depth).clip(-5, 5).astype("float32") for x in v]

def safe(item):
    try: return item[0], views(item[1]), None
    except Exception as e: return item[0], None, repr(e)[:80]  # network trouble: try again next time

store, failed = {}, set()
for f in sorted(SHARDS.glob("*.npz")):
    try:
        z = np.load(f); failed |= set(z["failed"].tolist())
        for i, k in enumerate(z["toi"].tolist()): store[k] = (z["g"][i], z["l"][i], z["s"][i])
    except Exception: print("skipping unreadable shard", f.name)
todo = [(k, r) for k, r in t.iterrows() if k not in store and k not in failed]
print(f"{len(store)} ready, {len(failed)} without usable data, {len(todo)} to go")
size = 6 if FAST else 50; begun = time.time()
for a in range(0, len(todo), size):
    with ThreadPoolExecutor(8) as pool: got = list(pool.map(safe, todo[a:a + size]))
    good = [(k, v) for k, v, _ in got if v is not None]; bad = [k for k, v, e in got if v is None and e is None]; errs = [e for *_, e in got if e]
    if len(errs) > len(got) / 2:
        print("NASA's archive is not answering:", errs[0], "\\nProgress is saved. Run this cell again later."); break
    tmp = SHARDS / "tmp.partial"
    with open(tmp, "wb") as fh:
        np.savez_compressed(fh, toi=np.array([k for k, _ in good], dtype=str), failed=np.array(bad, dtype=str),
            g=np.array([v[0] for _, v in good]).reshape(-1, N_GLOBAL), l=np.array([v[1] for _, v in good]).reshape(-1, N_LOCAL), s=np.array([v[2] for _, v in good]).reshape(-1, N_LOCAL))
    os.replace(tmp, SHARDS / f"{int(time.time() * 1000)}.npz")
    store.update({k: tuple(v) for k, v in good}); failed |= set(bad); n = min(a + size, len(todo))
    print(f"{n}/{len(todo)}  usable {len(store)}  network errors {len(errs)}  about {(time.time() - begun) / n * (len(todo) - n) / 60:.0f} min left")'''),
    code('''#@title 5. Split by time and train (checkpoint after every epoch)
import torch, torch.nn as nn, hashlib
dev = "cuda" if torch.cuda.is_available() else "cpu"; print("Device:", dev)
u = t.loc[[k for k in t.index if k in store]].sort_values("alerted")
is_test = (u["alerted"] >= train.EXO_SPLIT).to_numpy()
if FAST: is_test = np.arange(len(u)) >= len(u) * 0.6
n_dev = int((~is_test).sum()); is_val = np.zeros(len(u), bool); is_val[int(n_dev * 0.8):n_dev] = True; is_tr = ~is_test & ~is_val
F = features.exoplanet_features(u); med, sd = F[is_tr].median(), F[is_tr].std().replace(0, 1).fillna(1)
S_ = ((F - med) / sd).fillna(0).clip(-6, 6).to_numpy("float32")
G, L, Se = (torch.tensor(np.array([store[k][i] for k in u.index]))[:, None] for i in range(3))
S_, Y = torch.tensor(S_), torch.tensor(u["y"].to_numpy("float32"))
print(f"train {is_tr.sum()}  validation {is_val.sum()}  holdout {is_test.sum()}")

def tower(n):
    out, c = [], 1
    for w in (16, 32, 64)[:n]: out += [nn.Conv1d(c, w, 5, padding=2), nn.BatchNorm1d(w), nn.ReLU(), nn.MaxPool1d(3, 2)]; c = w
    return nn.Sequential(*out, nn.AdaptiveMaxPool1d(4), nn.Flatten())
class Net(nn.Module):
    def __init__(s):
        super().__init__(); s.g, s.l, s.s = tower(3), tower(2), tower(2)
        s.head = nn.Sequential(nn.Linear(64 * 4 + 32 * 8 + S_.shape[1], 64), nn.ReLU(), nn.Dropout(0.4), nn.Linear(64, 1))
    def forward(s, g, l, e, x): return s.head(torch.cat([s.g(g), s.l(l), s.s(e), x], 1))[:, 0]

EPOCHS, SEEDS = (int(os.environ.get("ASTRA_EPOCHS", 2)), 1) if FAST else (40, 5)
tag = hashlib.sha256("|".join(u.index).encode()).hexdigest()[:8]  # more stars = a new experiment
CK = WORK / f"cnn-{tag}"; CK.mkdir(exist_ok=True)
loss_fn = nn.BCEWithLogitsLoss(); idx = {k: np.where(m)[0] for k, m in dict(tr=is_tr, va=is_val, te=is_test).items()}
def batch(i): return [a[i].to(dev) for a in (G, L, Se, S_)]
def infer(m, i):
    m.eval()
    with torch.no_grad(): return torch.cat([m(*batch(i[a:a + 256])) for a in range(0, len(i), 256)]).cpu().numpy()
def save_ck(obj, f): tmp = f.with_suffix(".tmp"); torch.save(obj, tmp); os.replace(tmp, f)

logits = {"va": [], "te": []}
for seed in range(SEEDS):
    torch.manual_seed(seed); m = Net().to(dev); opt = torch.optim.AdamW(m.parameters(), 1e-3, weight_decay=1e-2)
    f = CK / f"seed{seed}.pt"; start, best, best_state = 0, 9e9, None
    if f.exists():
        c = torch.load(f, map_location=dev, weights_only=True); m.load_state_dict(c["model"]); opt.load_state_dict(c["opt"])
        start, best, best_state = c["epoch"], c["best"], c["best_state"]; print(f"seed {seed}: resuming after epoch {start}")
    for ep in range(start, EPOCHS):
        m.train(); r = np.random.default_rng([seed, ep]); order = r.permutation(idx["tr"])  # same order after a resume
        for a in range(0, len(order), 64):
            i = order[a:a + 64]
            if len(i) < 2: continue
            g, l, e, x = batch(i)
            if r.random() < 0.5: g, l, e = g.flip(2), l.flip(2), e.flip(2)  # a transit looks the same backwards
            opt.zero_grad(); loss = loss_fn(m(g, l + 0.05 * torch.randn_like(l), e, x), Y[i].to(dev)); loss.backward(); opt.step()
        v = float(loss_fn(torch.tensor(infer(m, idx["va"])), Y[idx["va"]]))
        if v < best: best, best_state = v, {k: q.detach().clone() for k, q in m.state_dict().items()}
        save_ck(dict(model=m.state_dict(), opt=opt.state_dict(), epoch=ep + 1, best=best, best_state=best_state), f)
    m.load_state_dict(best_state); print(f"seed {seed}: best validation loss {best:.4f}")
    for k in logits: logits[k].append(infer(m, idx[k]))'''),
    code('''#@title 6. Does the shape of the dip beat the summary numbers?
from astra_engine.models import Model
sig = lambda z: 1 / (1 + np.exp(-z)); lo = lambda p: np.log(p / (1 - p))
cnn = {k: np.mean(v, 0) for k, v in logits.items()}
yv, yt = u["y"].to_numpy()[is_val], u["y"].to_numpy()[is_test]
simple = Model(train.logit_card(F[is_tr], u["y"].to_numpy()[is_tr])); sv, st = lo(simple.predict(F[is_val])), lo(simple.predict(F[is_test]))
weights = np.linspace(0, 1, 21); w = weights[np.argmin([score.brier(sig(a * cnn["va"] + (1 - a) * sv), yv) for a in weights])]  # chosen on validation only
out = {"simple model": sig(st), "CNN": sig(cnn["te"]), f"blend ({w:.0%} CNN)": sig(w * cnn["te"] + (1 - w) * st)}
for k, p in out.items():
    s = score.summary(p, yt, {"simple": sig(st)}); print(f"{k:18s} Brier {s['brier']:.4f}  AUC {s['auc']}  vs simple {s['vs']['simple'].get('skill', 0):+.1%} {s['vs']['simple'].get('ci', '(too few cases to judge)')}")
EXPORT.joinpath("cnn_report.json").write_text(json.dumps({k: score.summary(p, yt, {"simple": sig(st)}) for k, p in out.items()}, indent=1))
print("\\nSaved AstraSense/export/cnn_report.json. A range entirely above zero is a clear win.")'''),
], gpu=True)

# ------------------------------------------------------------------ 05
save("05_spacecraft_telemetry.ipynb", [
    md(f"""# 05. Spacecraft telemetry: do neural networks beat your baselines?
Rebuilds your three statistical detectors (global z-score, rolling z-score, rolling MAD) and compares them with an LSTM autoencoder and a TCN forecaster on NASA's SMAP and MSL data, all with the same threshold rule.

**Use a GPU:** *Runtime > Change runtime type > T4 GPU*.

This is a benchmark on anonymised channels. It does not show that anything here could run a real spacecraft.

{RESUME}"""),
    code(SETUP),
    code('''#@title 2. Choose channels and download them
import ast, io, urllib.request, hashlib
import numpy as np, pandas as pd
CHANNELS = "C-1, F-5, D-16, M-3, A-8, A-9, T-2"  #@param {type:"string"}
ALL_82 = False  #@param {type:"boolean"}
if FAST: CHANNELS = os.environ.get("ASTRA_CHANNELS", "C-1")
BASE = "https://huggingface.co/datasets/appleparan/telemanom/resolve/main/"; TD = DATA / "telemanom"; TD.mkdir(exist_ok=True)
def grab(remote, name):
    f = TD / name
    if not f.exists():
        b = urllib.request.urlopen(BASE + remote, timeout=120).read(); tmp = f.with_suffix(".part"); tmp.write_bytes(b); os.replace(tmp, f)
    return f
labels = pd.read_csv(grab("labeled_anomalies.csv", "labels.csv"))
seqs = labels.groupby("chan_id")["anomaly_sequences"].apply(lambda s: [tuple(x) for v in s for x in ast.literal_eval(v)]).to_dict()
craft = labels.groupby("chan_id")["spacecraft"].first().to_dict()
chans = sorted(seqs) if ALL_82 else [c.strip() for c in CHANNELS.split(",")]
raw = {}
for c in chans:
    raw[c] = tuple(np.load(grab(f"data/data/{part}/{c}.npy", f"{part}_{c}.npy"), allow_pickle=False).astype("float32") for part in ("train", "test"))
    print(c, craft[c], "train", raw[c][0].shape, "test", raw[c][1].shape, "anomalies", len(seqs[c]))'''),
    code('''#@title 3. Detectors and scoring
import torch, torch.nn as nn
dev = "cuda" if torch.cuda.is_available() else "cpu"; print("Device:", dev)
W = 100; ROLL = 50; Q = 0.99  # window 50 and quantile 0.99 are your baseline settings
EPOCHS = int(os.environ.get("ASTRA_EPOCHS", 2)) if FAST else 25

def roll(x, kind):  # uses only earlier values
    s = pd.Series(x); past = s.shift(1).rolling(ROLL, min_periods=10)
    if kind == "z": c, d = past.mean(), past.std()
    else: c = past.median(); d = (s - c).abs().shift(1).rolling(ROLL, min_periods=10).median() * 1.4826
    return ((s - c).abs() / (d.fillna(0) + 0.05 * (np.std(x) + 1e-3))).fillna(0).to_numpy()

class LSTMAE(nn.Module):
    def __init__(s, d): super().__init__(); s.e = nn.LSTM(d, 48, batch_first=True); s.b = nn.Linear(48, 12); s.d = nn.LSTM(12, 48, batch_first=True); s.o = nn.Linear(48, 1)
    def forward(s, x): h = s.b(s.e(x)[1][0][-1]); return s.o(s.d(h[:, None].expand(-1, x.shape[1], -1))[0])[..., 0]
class TCN(nn.Module):
    def __init__(s, d):
        super().__init__(); s.c = nn.ModuleList([nn.Conv1d(d if i == 0 else 32, 32, 3, dilation=2 ** i) for i in range(5)]); s.o = nn.Linear(32, 1)
    def forward(s, x):
        h = x.transpose(1, 2)
        for i, c in enumerate(s.c): y = torch.relu(c(nn.functional.pad(h, (2 * 2 ** i, 0)))); h = y + h if y.shape == h.shape else y
        return s.o(h[:, :, -1])[:, 0]

def windows(a, ends): return torch.tensor(np.stack([a[e - W:e] for e in ends]))
def errors(m, kind, a, start):
    """One error per time step from `start`, using only data up to that step."""
    m.eval(); ends = np.arange(max(start, W), len(a)); out = np.zeros(len(a), "float32")
    with torch.no_grad():
        for i in range(0, len(ends), 512):
            e = ends[i:i + 512]
            if kind == "tcn": out[e] = np.abs(m(windows(a, e).to(dev)).cpu().numpy() - a[e, 0])
            else: x = windows(a, e + 1); out[e] = (m(x.to(dev)).cpu() - x[..., 0]).abs()[:, -10:].mean(1).numpy()
    return out

def fit(kind, c, a, cut):
    torch.manual_seed(0); m = (TCN if kind == "tcn" else LSTMAE)(a.shape[1]).to(dev); opt = torch.optim.Adam(m.parameters(), 1e-3)
    f = WORK / f"telemetry_{c}_{kind}.pt"; start = 0
    if f.exists():
        k = torch.load(f, map_location=dev, weights_only=True); m.load_state_dict(k["model"]); opt.load_state_dict(k["opt"]); start = k["epoch"]
        if start < EPOCHS: print(f"  {c} {kind}: resuming after epoch {start}")
    ends = np.arange(W, cut)
    for ep in range(start, EPOCHS):
        m.train(); order = np.random.default_rng([ep, 7]).permutation(ends)[:20000]
        for i in range(0, len(order), 128):
            e = order[i:i + 128]; x = windows(a, e).to(dev)
            loss = nn.functional.smooth_l1_loss(m(x), torch.tensor(a[e, 0]).to(dev) if kind == "tcn" else x[..., 0])
            opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(m.parameters(), 1.0); opt.step()
        tmp = f.with_suffix(".tmp"); torch.save(dict(model=m.state_dict(), opt=opt.state_dict(), epoch=ep + 1), tmp); os.replace(tmp, f)
    return m

def runs(flag):
    e = np.flatnonzero(np.diff(np.r_[0, flag.astype(int), 0])); return list(zip(e[::2], e[1::2]))
def judge(flag, truth):
    y = np.zeros(len(flag), bool)
    for a, b in truth: y[a:b + 1] = True
    alarms = runs(flag); hit = sum(flag[a:b + 1].any() for a, b in truth); good = sum(y[a:b].any() for a, b in alarms)
    return dict(events=len(truth), caught=int(hit), alarms=len(alarms), true_alarms=int(good), false_points=int((flag & ~y).sum()), normal_points=int((~y).sum()))'''),
    code('''#@title 4. Run everything (each finished channel is saved)
NAMES = {"global_z": "Global z-score", "rolling_z": "Rolling z-score", "rolling_mad": "Rolling MAD", "lstm_ae": "LSTM autoencoder", "tcn": "TCN forecaster"}
RES = WORK / f"telemetry_results_e{EPOCHS}"; RES.mkdir(exist_ok=True)
smooth = lambda s: pd.Series(s).ewm(span=30).mean().to_numpy()  # causal
for c in chans:
    f = RES / f"{c}.npz"
    if f.exists(): print(c, "already done"); continue
    a, b = raw[c]; cut = int(len(a) * 0.8); ctx = np.concatenate([a[-W:], b]); mu, sd = a[:cut, 0].mean(), a[:cut, 0].std() + 1e-3
    s = {"global_z": (np.abs(a[:, 0] - mu) / sd, np.abs(b[:, 0] - mu) / sd)}
    for n, k in (("rolling_z", "z"), ("rolling_mad", "mad")): s[n] = (roll(a[:, 0], k), roll(ctx[:, 0], k)[W:])
    for k in ("lstm_ae", "tcn"): m = fit(k, c, a, cut); s[k] = (errors(m, k, a, cut), errors(m, k, ctx, W)[W:])
    save = {"value": b[:, 0]}
    for n, (v, te) in s.items():
        v, te = smooth(v[cut:]), smooth(te)
        save["score_" + n] = te; save["thr_" + n] = np.quantile(v, Q) * 1.1 + 1e-6  # same rule for every detector
    tmp = RES / "tmp.partial"
    with open(tmp, "wb") as fh: np.savez_compressed(fh, **save)
    os.replace(tmp, f); print(c, "done")'''),
    code('''#@title 5. Compare and export for the website
rows, traces = [], {}
for c in chans:
    z = np.load(RES / f"{c}.npz"); n = len(z["value"]); k = max(n // 700, 1)
    for m in NAMES: rows.append({"channel": c, "model": m, **judge(z["score_" + m] > z["thr_" + m], seqs[c])})
    cutdown = lambda v: [round(float(q), 4) for q in np.maximum.reduceat(v, np.arange(0, n, k))]
    traces[c] = {"mission": craft[c], "step": k, "value": [round(float(q), 4) for q in z["value"][::k]], "anomalies": [list(map(int, s)) for s in seqs[c]],
                 "score": {m: cutdown(z["score_" + m] / z["thr_" + m]) for m in NAMES}}
R = pd.DataFrame(rows); T = R.groupby("model").sum(numeric_only=True).loc[list(NAMES)]
T["recall"] = T.caught / T.events; T["precision"] = (T.true_alarms / T.alarms.clip(lower=1)); T["f1"] = (2 * T.recall * T.precision / (T.recall + T.precision).clip(lower=1e-9)); T["false_alarm_rate"] = T.false_points / T.normal_points
print(T[["events", "caught", "alarms", "recall", "precision", "f1", "false_alarm_rate"]].round(3).to_string())
json.dump({"channels": traces, "names": NAMES, "epochs": EPOCHS, "totals": json.loads(T.round(4).reset_index().to_json(orient="records")), "per_channel": rows}, open(EXPORT / "spacecraft.json", "w"), separators=(",", ":"))
print("\\nCopy AstraSense/export/spacecraft.json into frontend/public/data/ and push. The Spacecraft page will show it.")'''),
    code('''#@title 6. Look at one channel
import matplotlib.pyplot as plt
SHOW = chans[0]; tr = traces[SHOW]; best = T["f1"].idxmax()
fig, ax = plt.subplots(2, 1, figsize=(12, 5), sharex=True); xs = np.arange(len(tr["value"])) * tr["step"]
ax[0].plot(xs, tr["value"], c="#0EA5C4", lw=1); ax[0].set_ylabel("telemetry"); ys = tr["score"][best]
ax[1].plot(np.arange(len(ys)) * tr["step"], ys, c="#D97706", lw=1); ax[1].axhline(1, ls="--", c="#94A3B8"); ax[1].set_ylabel(NAMES[best] + "\\n(1 = alarm)")
for a, b in tr["anomalies"]: [q.axvspan(a, b, color="#EF4444", alpha=.2) for q in ax]
plt.suptitle(f"{SHOW}: labelled anomalies in red"); plt.show()'''),
], gpu=True)

# ------------------------------------------------------------------ 06
save("06_combined_planet_model.ipynb", [
    md(f"""# 06. Two judges, one verdict
The planet model on the site reads a table of facts: size, orbit, star type. This notebook trains a second judge that sees **only the starlight**, then asks whether the two together beat the site's model.

**Run notebooks 01 and 02 first.** This one reuses their files in Drive and downloads no light curves. A GPU helps but isn't required.

**How we keep it fair**
- Each judge predicts candidates that came later than the ones it learned from. How much to trust each judge is learned from those predictions.
- Candidates alerted from 2022 on are used only for the final comparison.
- Notebooks 01 and 02 were tested on the same period, so a win here is promising, not proof. The live scoreboard is the real test.

{RESUME}"""),
    code(SETUP), code("!pip -q install lightgbm"), code(engine_cell()),
    code('''#@title 3. Load what notebooks 01 and 02 saved
import hashlib
import numpy as np, pandas as pd
N_GLOBAL, N_LOCAL = 201, 61
store = {}
for f in sorted((DATA / "lightcurves").glob("*.npz")):
    try:
        z = np.load(f)
        for i, k in enumerate(z["toi"].tolist()): store[k] = (z["g"][i], z["l"][i], z["s"][i])
    except Exception: print("skipping unreadable shard", f.name)
if not store: raise RuntimeError("No light curves in Drive. Run notebook 02 first, with the same Google account.")
d = train.planet_data(DATA)["planet"]                      # every settled candidate, for the table judge
has = np.array([k in store for k in d.x.index]); x, y, when = d.x[has], d.y[has], d.time[has]
dev = np.asarray(when < d.split); test = ~dev
G, L, Se = (np.array([store[k][i] for k in x.index], "float32")[:, None] for i in range(3))
print(f"{len(y)} candidates with light curves: {dev.sum()} to learn from, {test.sum()} held out ({y[test].sum()} planets)")

logs = sorted((WORK / "trials").glob("planet-*.jsonl"), key=lambda f: f.stat().st_mtime)
best = None
if logs:
    recs = []
    for line in logs[-1].read_text().splitlines():
        try: recs.append(json.loads(line))
        except json.JSONDecodeError: pass
    if recs: best = min(recs, key=lambda r: r["loss"])
if best is None:
    print("No tuning found from notebook 01, so using plain settings. Run 01 first for a fair comparison."); best = {"i": 0, "trees": 200}
else: print(f"Table judge uses the best of {len(recs)} settings tried in notebook 01")
folds = list(challenge._folds(when[dev])); print(len(folds), "practice rounds, each tested on later candidates")'''),
    code('''#@title 4. Train the starlight judge (saved after every epoch)
import torch, torch.nn as nn
dv = "cuda" if torch.cuda.is_available() else "cpu"; print("Device:", dv)
EPOCHS, SEEDS = (int(os.environ.get("ASTRA_EPOCHS", 3)), 1) if FAST else (40, 3)
T = [torch.tensor(a) for a in (G, L, Se)]; Y = torch.tensor(y.astype("float32"))
tag = hashlib.sha256(("|".join(x.index) + "".join(map(str, y))).encode()).hexdigest()[:8]
CK = WORK / f"shape-{tag}"; CK.mkdir(exist_ok=True)
loss_fn = nn.BCEWithLogitsLoss(); bce = lambda z, t: float(np.mean(np.logaddexp(0, z) - t * z))

def tower(n):
    out, c = [], 1
    for w in (16, 32, 64)[:n]: out += [nn.Conv1d(c, w, 5, padding=2), nn.BatchNorm1d(w), nn.ReLU(), nn.MaxPool1d(3, 2)]; c = w
    return nn.Sequential(*out, nn.AdaptiveMaxPool1d(4), nn.Flatten())
class Shape(nn.Module):
    """Sees the whole orbit, the dip, and the spot half an orbit later. No table of facts."""
    def __init__(s):
        super().__init__(); s.g, s.l, s.s = tower(3), tower(2), tower(2)
        s.head = nn.Sequential(nn.Linear(64 * 4 + 32 * 8, 64), nn.ReLU(), nn.Dropout(0.4), nn.Linear(64, 1))
    def forward(s, g, l, e): return s.head(torch.cat([s.g(g), s.l(l), s.s(e)], 1))[:, 0]

def infer(m, i):
    m.eval()
    with torch.no_grad(): return torch.cat([m(*(a[i[k:k + 256]].to(dv) for a in T)) for k in range(0, len(i), 256)]).cpu()

def fit_shape(name, fit, look, epochs, seed):
    """Train on rows `fit`. Returns scores for rows `look` after every epoch, and the network."""
    torch.manual_seed(seed); m = Shape().to(dv); opt = torch.optim.AdamW(m.parameters(), 1e-3, weight_decay=1e-2)
    f = CK / f"{name}-{seed}.pt"; seen = []
    if f.exists():
        c = torch.load(f, map_location=dv, weights_only=True); m.load_state_dict(c["model"]); opt.load_state_dict(c["opt"]); seen = [q.cpu() for q in c["seen"]]
        if len(seen) < epochs: print(f"  {name} seed {seed}: resuming after epoch {len(seen)}")
    for ep in range(len(seen), epochs):
        m.train(); r = np.random.default_rng([seed, ep]); order = r.permutation(fit)
        for a in range(0, len(order), 64):
            i = order[a:a + 64]
            if len(i) < 2: continue
            g, l, e = (q[i].to(dv) for q in T)
            if r.random() < 0.5: g, l, e = g.flip(2), l.flip(2), e.flip(2)  # a transit looks the same backwards
            opt.zero_grad(); loss_fn(m(g, l + 0.05 * torch.randn_like(l), e), Y[i].to(dv)).backward(); opt.step()
        seen.append(infer(m, look)); tmp = f.with_suffix(".tmp")
        torch.save(dict(model=m.state_dict(), opt=opt.state_dict(), seen=seen), tmp); os.replace(tmp, f)
    return torch.stack(seen[:epochs]).numpy(), m

di = np.where(dev)[0]; practice = []
for n, (a, b) in enumerate(folds):
    runs = [fit_shape(f"fold{n}", di[a], di[b], EPOCHS, s)[0] for s in range(SEEDS)]
    practice.append((di[b], np.mean(runs, 0))); print(f"practice round {n + 1}/{len(folds)} done")
per_epoch = [np.mean([bce(p[e], y[i]) for i, p in practice]) for e in range(EPOCHS)]
stop = int(np.argmin(per_epoch)) + 1; print(f"Best stopping point: {stop} epochs")
# The held-out rows are scored only by the finished networks.
final = [fit_shape(f"final{stop}", di, di[:1], stop, s)[1] for s in range(SEEDS)]
shape_test = np.mean([infer(m, np.where(test)[0]).numpy() for m in final], 0)'''),
    code('''#@title 5. Combine the judges and open the held-out set
import lightgbm as lgb
from sklearn.linear_model import LogisticRegression
params, trees = challenge._params(best["i"]), max(best["trees"], 10)
if FAST: trees = min(trees, 50)
def table(before, rows):  # learns from every settled candidate before a date, with or without a light curve
    m = np.asarray(d.time < before)
    return lgb.train(params, lgb.Dataset(d.x[m].to_numpy(float), d.y[m]), trees).predict(x.iloc[rows].to_numpy(float), raw_score=True)
rows = np.concatenate([i for i, _ in practice]); yp = y[rows]
shape_p = np.concatenate([p[stop - 1] for _, p in practice]); table_p = np.concatenate([table(when[i].min(), i) for i, _ in practice])
table_test = table(pd.Timestamp(d.split), np.where(test)[0])

def judge(train_cols, test_cols):
    m = LogisticRegression(C=1e6).fit(np.column_stack(train_cols), yp); return m.predict_proba(np.column_stack(test_cols))[:, 1], m
P = {}
P["table (site model)"], _ = judge([table_p], [table_test])
P["starlight only"], _ = judge([shape_p], [shape_test])
P["both together"], mix = judge([table_p, shape_p], [table_test, shape_test])
useful = mix.coef_[0][1] > 0  # negative trust would mean "believe the opposite", which only happens with noise
if not useful: P["both together"] = P["table (site model)"]; print("The starlight judge showed no skill in practice, so it gets no say.\\n")
base = P["table (site model)"]; unsure = (base > 0.1) & (base < 0.9)  # limits fixed before looking at any result
P["both, if unsure"] = np.where(unsure, P["both together"], base)
yt, report = y[test], {}
print(f"{'judge':20s} {'error':>7s} {'AUC':>7s}   less error than the site model")
for k, p in P.items():
    s = report[k] = score.summary(p, yt, {"site": base}); v = s["vs"]["site"]
    print(f"{k:20s} {s['brier']:7.4f} {s['auc'] or 0:7.4f}   " + ("-" if p is base else f"{v.get('skill', 0):+.1%}  90% range {v.get('ci', 'too few cases')}"))
if useful: print(f"\\nTrust given to each judge: table {mix.coef_[0][0]:.2f}, starlight {mix.coef_[0][1]:.2f}")
print(f"The site model is unsure (10% to 90%) about {unsure.mean():.0%} of held-out candidates. Only those need a light curve.")'''),
    code('''#@title 6. Is it honest? Calibration on the held-out candidates
import matplotlib.pyplot as plt
fig, ax = plt.subplots(figsize=(5, 4.6))
for k, colour, marker in [("table (site model)", "#D97706", "D"), ("both together", "#0EA5C4", "o")]:
    rel = report[k]["reliability"]; ax.scatter([b["p"] for b in rel], [b["y"] for b in rel], s=45, c=colour, marker=marker, label=k)
ax.plot([0, 1], [0, 1], "--", c="#94A3B8", lw=1.5); ax.set(xlabel="we said", ylabel="it was a planet", xlim=(0, 1), ylim=(0, 1)); ax.legend(); plt.show()'''),
    code('''#@title 7. Verdict (send this to Claude)
def verdict(k):
    v = report[k]["vs"]["site"]; ci = v.get("ci"); won = bool(ci and ci[0] > 0)
    print(f"{k:16s} {'WIN ' if won else 'keep'}  improvement {v.get('skill', 0):+.1%}  90% range {ci}"); return won
wins = {k: verdict(k) for k in ("both together", "both, if unsure")}
out = EXPORT / "combined"; out.mkdir(exist_ok=True)
for s, m in enumerate(final): torch.save({k: q.cpu() for k, q in m.state_dict().items()}, out / f"shape_seed{s}.pt")
(out / "report.json").write_text(json.dumps({"wins": wins, "epochs": stop, "n_dev": int(dev.sum()), "unsure": float(unsure.mean()),
    "useful": bool(useful), "mix": {"table": float(mix.coef_[0][0]), "starlight": float(mix.coef_[0][1]), "intercept": float(mix.intercept_[0])}, "judges": report}, indent=1))
print("\\nSaved in Drive: AstraSense/export/combined. Nothing to copy yet.")
print("The starlight adds something real. Next step: connect it to the website." if any(wins.values()) else "The starlight adds no clear gain, so the site keeps its current model. That is a real result too.")'''),
], gpu=True)
