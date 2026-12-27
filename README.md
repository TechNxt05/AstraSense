# ASTRA-SENSE

**AI that bets on space, and gets graded by reality.** Every night, models publish sealed predictions about solar
flares, risky asteroids and possible planets. When NASA and NOAA publish the answers, the site scores itself.

| Question | Asked | Answered | Must beat |
|---|---|---|---|
| M flare, X flare or geomagnetic storm tomorrow? | daily | 1-2 days later | NOAA's forecast, past-year average |
| Which Sentry risk-list asteroids get cleared in 30 days? | weekly | after 30 days | average clearance rate |
| Is this TESS candidate a real planet? | once per candidate and model | when astronomers decide | average confirmation rate |

## How it works

GitHub Actions runs `engine/` nightly: fetch, score old predictions, predict, seal, commit. Vercel rebuilds the static site
from the committed JSON. No server, no database, no API keys.

- `engine/astra_engine/` prediction engine. `nightly.py` is the job, `ledger.py` the hash chain, `train.py` the baselines.
- `engine/models/` portable models (JSON, or LightGBM text). `engine/state/` working data.
- `frontend/` Next.js site. `frontend/public/ledger/` is the sealed record: **never edit or reformat it by hand.**
- `notebooks/` Colab notebooks that try to beat the live models. Rebuild with `python notebooks/build.py`.
- `backend/` optional FastAPI lab for spacecraft telemetry experiments.

## Run locally (Windows PowerShell)

```powershell
# Site
cd frontend; npm install; npm run dev

# Engine: tests, then one real nightly run (it seals a real round for today)
cd engine; ..\backend\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
..\backend\.venv\Scripts\python.exe -m pytest
..\backend\.venv\Scripts\python.exe -m astra_engine.nightly

# Optional lab backend. Copy frontend/.env.example to frontend/.env.local to show the lab pages.
cd backend; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

## Upgrading a model

Run a notebook in Colab. If it reports WIN, copy the exported `.json` and `.txt` into `engine/models/`, commit and push.
The next nightly run uses it. Old predictions stay scored under the model that made them.

## Honest limits

- Backtests on the site are not live results, and the site keeps them apart.
- Settled planet candidates are not a random sample: easy ones get settled first.
- The hash chain proves files have not changed. Public commits and OpenTimestamps prove when they existed.
- Not affiliated with NASA or NOAA, and not for safety decisions.

Data: NOAA SWPC, NASA/JPL CNEOS, ExoFOP-TESS, GFZ Potsdam Kp index (CC BY 4.0), Telemanom.
