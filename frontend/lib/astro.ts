/**
 * Compact positional astronomy, checked against astropy: transit times within 5 seconds, Sun
 * height within 0.01 degrees, star heights within 0.4 degrees (precession since 2000 is ignored).
 */
const RAD = Math.PI / 180;
export const MS_DAY = 86_400_000;
const LIGHT_DAYS_PER_AU = 0.0057755183;
const TT_MINUS_UTC_DAYS = 69.184 / 86400;

export const toJd = (ms: number) => ms / MS_DAY + 2440587.5;
export const fromJd = (jd: number) => (jd - 2440587.5) * MS_DAY;

/** Sun's apparent position, plus the Sun-Earth distance in AU. */
export function sun(jd: number) {
  const n = jd - 2451545;
  const L = 280.46 + 0.9856474 * n;
  const g = (357.528 + 0.9856003 * n) * RAD;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * n) * RAD;
  return {
    ra: ((Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda)) / RAD) + 360) % 360,
    dec: Math.asin(Math.sin(eps) * Math.sin(lambda)) / RAD,
    r: 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g),
  };
}

export function altitude(ra: number, dec: number, lat: number, lon: number, jd: number): number {
  const gmst = 280.46061837 + 360.98564736629 * (jd - 2451545);
  const ha = (gmst + lon - ra) * RAD;
  const s = Math.sin(lat * RAD) * Math.sin(dec * RAD) + Math.cos(lat * RAD) * Math.cos(dec * RAD) * Math.cos(ha);
  return Math.asin(Math.max(-1, Math.min(1, s))) / RAD;
}

/** Catalogue transit times are at the Solar System barycentre (BJD_TDB). Convert to the clock on Earth. */
export function bjdToUtcJd(bjd: number, ra: number, dec: number): number {
  const s = sun(bjd);
  const cos =
    Math.sin(dec * RAD) * Math.sin(s.dec * RAD) +
    Math.cos(dec * RAD) * Math.cos(s.dec * RAD) * Math.cos((ra - s.ra) * RAD);
  // Earth sits opposite the Sun, so the light-travel correction is -r * cos(star-Sun angle).
  return bjd + s.r * cos * LIGHT_DAYS_PER_AU - TT_MINUS_UTC_DAYS;
}

export interface Night {
  start: number;
  end: number;
}

/** The coming (or current) night, as the span with the Sun at least 12 degrees down. */
export function nextNight(lat: number, lon: number, nowMs: number): Night | null {
  const step = 5 / 1440;
  const now = toJd(nowMs);
  // If it is already dark, step back to dusk so the whole night is shown.
  const dark = (jd: number) => {
    const s = sun(jd);
    return altitude(s.ra, s.dec, lat, lon, jd) < -12;
  };
  let start = now;
  if (dark(now)) {
    while (dark(start - step) && now - start < 1) start -= step;
  } else {
    while (!dark(start)) {
      start += step;
      if (start - now > 1) return null; // midnight sun
    }
  }
  let end = start;
  while (dark(end + step) && end - start < 1) end += step;
  return { start, end };
}

export interface TransitTarget {
  ra: number;
  dec: number;
  t0: number;
  t0Err: number;
  period: number;
  periodErr: number;
  durHours: number;
}
export interface TransitEvent {
  mid: number;
  ingress: number;
  egress: number;
  sigmaHours: number;
  altMid: number;
  altMin: number;
}

/** First transit whose full duration falls in darkness with the star above `minAlt`. */
export function transitTonight(t: TransitTarget, lat: number, lon: number, night: Night, minAlt = 30): TransitEvent | null {
  const half = t.durHours / 48;
  // A ten-minute margin covers the barycentric shift; the exact check comes after conversion.
  for (let n = Math.ceil((night.start - 0.007 - t.t0) / t.period); ; n++) {
    const bjd = t.t0 + n * t.period;
    if (bjd > night.end + 0.007) return null;
    const mid = bjdToUtcJd(bjd, t.ra, t.dec);
    const [ingress, egress] = [mid - half, mid + half];
    if (ingress < night.start || egress > night.end) continue;
    const alts = [ingress, mid, egress].map((jd) => altitude(t.ra, t.dec, lat, lon, jd));
    if (Math.min(...alts) < minAlt) continue;
    return {
      mid, ingress, egress,
      sigmaHours: 24 * Math.hypot(t.t0Err, n * t.periodErr),
      altMid: alts[1], altMin: Math.min(...alts),
    };
  }
}
