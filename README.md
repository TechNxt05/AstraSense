# ASTRA-SENSE

**AI that bets on space, and gets graded by reality.** Every night, models publish sealed predictions about solar
flares, risky asteroids and possible planets. When NASA and NOAA publish the answers, the site scores itself.

**Live: https://astra-sense.vercel.app**

| Question | Asked | Answered | Must beat |
|---|---|---|---|
| M flare, X flare or geomagnetic storm tomorrow? | daily | 1-2 days later | NOAA's forecast, past-year average |
| Which Sentry risk-list asteroids get cleared in 30 days? | weekly | after 30 days | average clearance rate |
| Is this TESS candidate a real planet? | once per candidate and model | when astronomers decide | average confirmation rate |

## What is on the site

| Page | What you can do there |
|---|---|
| [Tonight](https://astra-sense.vercel.app) | See the latest predictions and look up any asteroid or planet candidate |
| [Fly through in 3D](https://astra-sense.vercel.app/worlds) | Leave Earth, watch Orion fall apart, and see which possible planets are crossing their stars right now. Take the spaceship: arrow keys on a PC, a thumb stick on a phone |
| [Point at the sky](https://astra-sense.vercel.app/sky) | Point your phone at the sky, or drag and zoom on a PC, to see which planets, moons, stars and nebulae are there. Tap one for its picture and story |
| [Asteroids in motion](https://astra-sense.vercel.app/solar-system) | Every asteroid on NASA's risk list moving around the Sun next to Earth |
| [Start here](https://astra-sense.vercel.app/learn) | Every term explained from zero. The same text is behind the "i" buttons |
| [Scoreboard](https://astra-sense.vercel.app/scoreboard) | How right or wrong the models have been, live results and backtests kept apart |
| [Observe tonight](https://astra-sense.vercel.app/observe) | Possible planets you could measure from your city with your telescope |
| [Space weather](https://astra-sense.vercel.app/space-weather) | Flare and storm odds beside NOAA's, plus NASA's newest photo of the Sun |
| [Risky asteroids](https://astra-sense.vercel.app/asteroid-tracker) | NASA's risk list with the odds of each object being cleared |
| [Planet candidates](https://astra-sense.vercel.app/exoplanet) | Every open TESS candidate with our odds that it is real |
| [Verify](https://astra-sense.vercel.app/verify) | Check in your own browser that no prediction was edited |
| [Spacecraft lab](https://astra-sense.vercel.app/spacecraft) | Five anomaly detectors compared on NASA telemetry |

Every asteroid and candidate also has its own page with a plain answer, such as
[Is asteroid 2024 YR4 dangerous?](https://astra-sense.vercel.app/asteroid/2024-YR4)

## Notebook results so far

| Notebook | Result on held-out data |
|---|---|
| 01 Planet candidates, boosted trees | 21% less error than the simple model. **Live** |
| 02 Light-curve CNN plus summary numbers | 13% less error than the simple model |
| 03 Flares and storms, boosted trees | No clear gain. Simple models kept |
| 04 Asteroid clearance, boosted trees | No clear gain. Simple model kept |
| 05 Spacecraft anomaly detectors | No detector good enough: the best F1 still flags 41% of normal data |
| 06 Notebook 01's model plus a light-only CNN | +2.4%, could be luck. Not used |

## How it works

GitHub Actions runs `engine/` nightly: fetch, score old predictions, predict, seal, commit. Vercel rebuilds the site
from the committed JSON. Single asteroid and planet pages are made on first visit. No database, no API keys.

- `engine/astra_engine/` prediction engine. `nightly.py` is the job, `ledger.py` the hash chain, `train.py` the baselines.
- `engine/models/` portable models (JSON, or LightGBM text). `engine/state/` working data.
- `frontend/` Next.js site. `frontend/public/ledger/` is the sealed record: **never edit or reformat it by hand.**
- `engine/tools/build_sky.py` rebuilds the star data for the 3D map. `frontend/lib/explain.ts` holds every explanation.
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

Data: NOAA SWPC, NASA/JPL CNEOS, ExoFOP-TESS, GFZ Potsdam Kp index (CC BY 4.0), Telemanom, NASA/SDO images, HYG star database
(CC BY-SA 4.0), d3-celestial constellation lines and Messier list (BSD), Digitized Sky Survey photos served by CDS, Wikipedia summaries and pictures,
positions from Astronomy Engine (MIT). See [star data credits](frontend/public/sky/CREDITS.txt).
