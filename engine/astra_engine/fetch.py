"""HTTP with retries. Every feed used here is public and needs no API key."""
from __future__ import annotations

import json
import time
import urllib.error
import urllib.request

URLS = {
    "dsd": "https://services.swpc.noaa.gov/text/daily-solar-indices.txt",
    "flares": "https://services.swpc.noaa.gov/json/goes/primary/xray-flares-7-day.json",
    "kp": "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json",
    "forecast3": "https://services.swpc.noaa.gov/text/3-day-forecast.txt",
    "geomag3": "https://services.swpc.noaa.gov/text/3-day-geomag-forecast.txt",
    "gfz": "https://kp.gfz.de/app/files/Kp_ap_Ap_SN_F107_since_1932.txt",
    "sentry": "https://ssd-api.jpl.nasa.gov/sentry.api",
    "sentry_removed": "https://ssd-api.jpl.nasa.gov/sentry.api?removed=1",
    "neo": "https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=pdes,H,first_obs&sb-group=neo",
    "orbits": "https://ssd-api.jpl.nasa.gov/sbdb_query.api?fields=pdes,epoch,e,a,i,om,w,ma,condition_code&sb-group=neo&full-prec=1",
    "toi": "https://exofop.ipac.caltech.edu/tess/download_toi.php?sort=toi&output=csv",
}


def get(name: str, timeout: int = 120, tries: int = 3) -> str:
    request = urllib.request.Request(URLS[name], headers={"User-Agent": "astra-sense-ledger/1.0"})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                body = response.read().decode("utf-8", "replace")
            if not body.strip():
                raise ValueError("empty response")
            return body
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as exc:
            if attempt == tries - 1:
                raise RuntimeError(f"feed '{name}' failed after {tries} tries: {exc}") from exc
            time.sleep(5 * (attempt + 1))
    raise AssertionError("unreachable")


def get_json(name: str, **kw):
    return json.loads(get(name, **kw))
