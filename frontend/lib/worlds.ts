import { toJd } from "./astro";

export type OpenWorld = [toi: string, ra: number, dec: number, ly: number, p: number, t0: number | null, period: number | null, dur: number | null, e0: number, eP: number];
export type KnownWorld = [toi: string, ra: number, dec: number, ly: number];
export interface Worlds { open: OpenWorld[]; confirmed: KnownWorld[] }
export interface Sky { stars: Array<[number, number, number, number, string?]>; lines: Array<[number, number, number?]>; constellations: Array<[string, number, number]> }

/** Minutes until the dip ends if this candidate should be crossing its star now, else null. Skips ones whose timing has drifted. */
export function crossing(w: OpenWorld, ms: number): number | null {
  const [, , , , , t0, period, dur, e0, eP] = w;
  if (!t0 || !period || !dur) return null;
  const jd = toJd(ms), n = Math.round((jd - t0) / period);
  const off = (jd - t0 - n * period) * 24; // hours from the middle of the dip; the 8-minute light-travel shift is ignored
  if (Math.abs(off) > dur / 2 || 24 * Math.hypot(e0, n * eP) > dur) return null;
  return Math.max(1, Math.round((dur / 2 - off) * 60));
}

export function direction(ra: number, dec: number): [number, number, number] {
  const a = (ra * Math.PI) / 180, d = (dec * Math.PI) / 180;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}

/** Amber (false alarm) through grey (unsure) to cyan (planet). */
export function oddsColour(p: number): [number, number, number] {
  const lo = [0.95, 0.55, 0.1], mid = [0.62, 0.68, 0.78], hi = [0.13, 0.85, 0.98];
  const [a, b, t] = p < 0.5 ? [lo, mid, p * 2] : [mid, hi, p * 2 - 1];
  return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as [number, number, number];
}

export function yearSeen(ly: number): string {
  const y = new Date().getUTCFullYear() - Math.round(ly);
  return y > 0 ? `the year ${y}` : `about ${(1 - y).toLocaleString("en-US")} BC`;
}
