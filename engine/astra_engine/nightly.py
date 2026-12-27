"""Nightly job: python -m astra_engine.nightly

Order matters. Old predictions are scored before new ones are issued, and streams are isolated:
if NASA's asteroid API is down, the solar forecast still goes out.
"""
from __future__ import annotations

import sys
import traceback
from datetime import datetime, timezone

from . import publish
from .fetch import get_json
from .ledger import Ledger
from .streams import asteroids, exoplanets, space_weather


def main() -> int:
    ledger = Ledger()
    problems = ledger.verify()
    if problems:
        print("LEDGER DAMAGED, refusing to add to it:", *problems, sep="\n  ")
        return 2

    data: dict = {}
    errors: dict[str, str] = {}

    def stream(name, job):
        try:
            print(f"[{name}] {job()}")
        except Exception as exc:  # one broken feed must not stop the others
            traceback.print_exc()
            errors[name] = f"{type(exc).__name__}: {exc}"[:200]

    def clock() -> datetime:
        # Read after the download, so issued_at is never earlier than the data it used.
        return datetime.now(timezone.utc).replace(microsecond=0)

    def run_space():
        d = space_weather.fetch_all()
        now = clock()
        outcomes = space_weather.resolve(ledger, d, now)
        ledger.record(outcomes)
        rid = ledger.seal("space_weather", now, space_weather.predict(d, now))
        space_weather.save_state(d)
        return f"resolved {len(outcomes)}, sealed {rid or 'nothing (already done today)'}"

    def run_asteroids():
        d = data["asteroids"] = asteroids.fetch_all()
        now = clock()
        outcomes = asteroids.resolve(ledger, d, now)
        ledger.record(outcomes)
        rid = None
        if asteroids.due(ledger, now):
            rid = ledger.seal("asteroids", now, asteroids.predict(d, now))
            asteroids.save_snapshot(d, now)
        return f"resolved {len(outcomes)}, sealed {rid or 'nothing (weekly)'}"

    def run_exoplanets():
        d = exoplanets.fetch_all()
        now = clock()
        current = exoplanets.standing()
        outcomes = exoplanets.resolve(ledger, d, now, current)
        body, rid = exoplanets.predict(d, now, current), None
        if body:
            rid = ledger.seal("exoplanets", now, body)
            if rid:
                exoplanets.update_standing(current, rid, body)
        ledger.record(outcomes)
        exoplanets.save_state(current)
        data["exoplanets"] = {**d, "standing": current}
        return f"resolved {len(outcomes)}, sealed {rid or 'nothing new'}"

    stream("space_weather", run_space)
    stream("asteroids", run_asteroids)
    stream("exoplanets", run_exoplanets)
    publish.build(ledger, data, clock(), errors)
    if "asteroids" in data:  # pictures only, so a failure here keeps yesterday's file and is not a failed run
        try:
            d = data["asteroids"]
            print(f"[orbits] {publish.orbits(get_json('orbits'), d['sentry'].index, d['removed'].index, clock())} paths")
        except Exception as exc:
            print(f"::warning::orbits not refreshed: {exc}")
    print("chain:", ledger.verify() or "intact")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
