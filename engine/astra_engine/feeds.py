"""Turn raw feed text into tidy tables. Pure functions: no network in here."""
from __future__ import annotations

import io
import re
from datetime import date, datetime, timedelta

import numpy as np
import pandas as pd

MONTHS = {m: i for i, m in enumerate("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(), 1)}


# ---------- space weather ----------
def parse_dsd(text: str) -> pd.DataFrame:
    """NOAA Daily Solar Data. Columns: f107, ssn, area, c, m, x (flare counts)."""
    rows = []
    for line in text.splitlines():
        p = line.split()
        if len(p) < 16 or not re.fullmatch(r"\d{4}", p[0]):
            continue
        try:
            day = date(int(p[0]), int(p[1]), int(p[2]))
            f107, ssn, area = float(p[3]), float(p[4]), float(p[5])
            c, m, x = int(p[9]), int(p[10]), int(p[11])
        except ValueError:
            continue
        if min(c, m, x) < 0:  # negative = missing
            continue
        rows.append((day, f107 if f107 > 0 else np.nan, max(ssn, 0), max(area, 0), c, m, x))
    df = pd.DataFrame(rows, columns=["date", "f107", "ssn", "area", "c", "m", "x"])
    df = df.astype({c: float for c in ["f107", "ssn", "area", "c", "m", "x"]})
    df["date"] = pd.to_datetime(df["date"])
    return df.drop_duplicates("date", keep="last").set_index("date").sort_index()


def parse_flares(events: list[dict]) -> pd.DataFrame:
    """Daily C/M/X counts from the live GOES event list (covers today, unlike DSD)."""
    out: dict[pd.Timestamp, dict[str, int]] = {}
    for e in events:
        cls, when = e.get("max_class"), e.get("max_time")
        if not cls or not when:
            continue
        day = pd.Timestamp(when[:10])
        rec = out.setdefault(day, {"c": 0, "m": 0, "x": 0})
        if cls[0].lower() in rec:
            rec[cls[0].lower()] += 1
    return pd.DataFrame.from_dict(out, orient="index", columns=["c", "m", "x"]).sort_index()


def parse_gfz(text: str) -> pd.DataFrame:
    """GFZ Potsdam Kp since 1932 (CC BY 4.0). Daily max Kp and Ap."""
    rows = []
    for line in text.splitlines():
        if not line or line[0] == "#":
            continue
        p = line.split()
        kp = [float(v) for v in p[7:15]]
        valid = [v for v in kp if v >= 0]
        if not valid:
            continue
        rows.append((f"{p[0]}-{p[1]}-{p[2]}", max(valid), float(np.mean(valid)), len(valid)))
    df = pd.DataFrame(rows, columns=["date", "kpmax", "kpmean", "n"])
    df["date"] = pd.to_datetime(df["date"])
    return df.set_index("date").sort_index()


def parse_noaa_kp(rows: list[dict]) -> pd.DataFrame:
    df = pd.DataFrame(rows)
    df["date"] = pd.to_datetime(df["time_tag"]).dt.normalize()
    df["Kp"] = df["Kp"].astype(float)
    g = df.groupby("date")["Kp"]
    return pd.DataFrame({"kpmax": g.max(), "kpmean": g.mean(), "n": g.size()})


def _issued(text: str) -> datetime:
    m = re.search(r":Issued:\s*(\d{4}) (\w{3}) (\d{1,2}) (\d{4}) UTC", text)
    if not m:
        raise ValueError("NOAA product has no issue time")
    return datetime(int(m[1]), MONTHS[m[2]], int(m[3]), int(m[4][:2]), int(m[4][2:]))


def noaa_flare_reference(text: str, target: date) -> dict[str, float] | None:
    """NOAA's own published flare odds for the target day, if the product covers it."""
    issued = _issued(text)
    section = text.split("Radio Blackout Forecast for", 1)
    if len(section) < 2:
        return None
    header = re.search(r"\n\s*((?:\w{3} \d{1,2}\s+){2}\w{3} \d{1,2})", section[1])
    r12 = re.search(r"R1-R2\s+(\d+)%\s+(\d+)%\s+(\d+)%", section[1])
    r3 = re.search(r"R3 or greater\s+(\d+)%\s+(\d+)%\s+(\d+)%", section[1])
    if not (header and r12 and r3):
        return None
    days = [(MONTHS[a], int(b)) for a, b in re.findall(r"(\w{3}) (\d{1,2})", header[1])]
    if (target.month, target.day) not in days or abs((target - issued.date()).days) > 3:
        return None
    i = days.index((target.month, target.day)) + 1
    m, x = int(r12[i]) / 100, int(r3[i]) / 100
    return {"flare_m": round(1 - (1 - m) * (1 - x), 4), "flare_x": x}


def noaa_storm_reference(text: str, target: date) -> float | None:
    """Sum of NOAA's Minor + Moderate + Strong-Extreme probabilities for the target day."""
    issued = _issued(text)
    first = issued.date() + timedelta(days=1)
    i = (target - first).days
    if not 0 <= i <= 2:
        return None
    total = 0
    for label in ("Minor storm", "Moderate storm", "Strong-Extreme storm"):
        m = re.search(re.escape(label) + r"\s+(\d+)/(\d+)/(\d+)", text)
        if not m:
            return None
        total += int(m[i + 1])
    return min(total / 100, 0.99)


# ---------- asteroids ----------
_HALF = "ABCDEFGHJKLMNOPQRSTUVWXY"


def designation_date(des: str) -> date | None:
    """'2026 XZ8' was discovered in the first half of December 2026."""
    m = re.match(r"^(\d{4}) ([A-HJ-Y])[A-Z]\d*$", des.strip())
    if not m:
        return None
    i = _HALF.index(m[2])
    return date(int(m[1]), i // 2 + 1, 1 if i % 2 == 0 else 16)


def parse_sentry(payload: dict) -> pd.DataFrame:
    df = pd.DataFrame(payload["data"])
    for c in ("h", "ip", "ps_cum", "ts_max", "diameter", "n_imp", "v_inf"):
        df[c] = pd.to_numeric(df[c], errors="coerce")
    return df.drop_duplicates("des").set_index("des")


def parse_removed(payload: dict) -> pd.Series:
    df = pd.DataFrame(payload["data"])
    df["removed"] = pd.to_datetime(df["removed"])
    return df.groupby("des")["removed"].max()


# ---------- exoplanets ----------
TOI_COLS = {
    "TOI": "toi", "TIC ID": "tic", "TFOPWG Disposition": "disp", "TESS Mag": "tmag",
    "RA": "ra", "Dec": "dec", "Epoch (BJD)": "t0", "Epoch (BJD) err": "t0_err",
    "Period (days)": "period", "Period (days) err": "period_err",
    "Duration (hours)": "dur", "Depth (ppm)": "depth", "Planet Radius (R_Earth)": "rp",
    "Planet Insolation (Earth Flux)": "insol", "Planet Equil Temp (K)": "teq",
    "Planet SNR": "snr", "Stellar Distance (pc)": "dist", "Stellar Eff Temp (K)": "teff",
    "Stellar log(g) (cm/s^2)": "logg", "Stellar Radius (R_Sun)": "rs",
    "Date TOI Alerted (UTC)": "alerted",
}


def _sexagesimal(s: pd.Series, hours: bool) -> pd.Series:
    def one(v):
        try:
            a, b, c = str(v).strip().split(":")
            sign = -1 if a.startswith("-") else 1
            deg = sign * (abs(float(a)) + float(b) / 60 + float(c) / 3600)
            return deg * 15 if hours else deg
        except ValueError:
            return np.nan
    return s.map(one)


def parse_toi(text: str) -> pd.DataFrame:
    df = pd.read_csv(io.StringIO(text), dtype={"TOI": str}, low_memory=False)
    missing = set(TOI_COLS) - set(df.columns)
    if missing:
        raise ValueError(f"ExoFOP columns changed, missing: {sorted(missing)}")
    df = df[list(TOI_COLS)].rename(columns=TOI_COLS)
    df["ra"], df["dec"] = _sexagesimal(df["ra"], True), _sexagesimal(df["dec"], False)
    for c in df.columns.difference(["toi", "disp", "alerted"]):
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df["alerted"] = pd.to_datetime(df["alerted"], errors="coerce")
    df["disp"] = df["disp"].fillna("").str.strip()
    return df.drop_duplicates("toi").set_index("toi")
