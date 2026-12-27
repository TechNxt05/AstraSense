import { Body, HelioVector } from "astronomy-engine";
import { MS_DAY, fromJd } from "./astro";

export type V3 = [number, number, number];
/** One row of /solar.json: name, epoch, orbit shape, NASA rating, width in metres. */
export type OrbitRow = [des: string, epoch: number, e: number, a: number, i: number, node: number, peri: number, m0: number, palermo: number | null, metres: number | null];

const RAD = Math.PI / 180, GAUSS = 0.01720209895;
export const KM_PER_AU = 149_597_870.7;
export const MOON_KM = 384_400;

export interface Orbit { at: (jd: number) => V3; path: (steps?: number) => V3[]; periodDays: number }

/** Position on a fixed ellipse around the Sun: x and y in the plane of Earth's orbit, in AU. Planets' pulls are ignored. */
export function orbit([, epoch, e, a, i, node, peri, m0]: readonly [string, number, number, number, number, number, number, number, ...unknown[]]): Orbit {
  const [ci, si, cn, sn, cw, sw] = [Math.cos(i * RAD), Math.sin(i * RAD), Math.cos(node * RAD), Math.sin(node * RAD), Math.cos(peri * RAD), Math.sin(peri * RAD)];
  const P: V3 = [cn * cw - sn * sw * ci, sn * cw + cn * sw * ci, sw * si];
  const Q: V3 = [-cn * sw - sn * cw * ci, -sn * sw + cn * cw * ci, cw * si];
  const b = a * Math.sqrt(1 - e * e), n = GAUSS / a ** 1.5;
  const on = (E: number): V3 => { const x = a * (Math.cos(E) - e), y = b * Math.sin(E); return [P[0] * x + Q[0] * y, P[1] * x + Q[1] * y, P[2] * x + Q[2] * y]; };
  return {
    periodDays: (2 * Math.PI) / n,
    at(jd) {
      const turn = 2 * Math.PI, raw = m0 * RAD + n * (jd - epoch), M = raw - turn * Math.round(raw / turn);
      let E = e > 0.8 ? Math.PI * Math.sign(M || 1) : M + e * Math.sin(M);
      for (let k = 0; k < 30; k++) { const d = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); E -= d; if (Math.abs(d) < 1e-9) break; }
      return on(E);
    },
    path: (steps = 240) => Array.from({ length: steps + 1 }, (_, k) => on((k / steps) * 2 * Math.PI)),
  };
}

const [CE, SE] = [Math.cos(23.4392911 * RAD), Math.sin(23.4392911 * RAD)];
const flat = (v: { x: number; y: number; z: number }): V3 => [v.x, v.y * CE + v.z * SE, v.z * CE - v.y * SE];

export const PLANETS: Array<{ name: string; body: Body; colour: string; days: number; r: number }> = [
  { name: "Mercury", body: Body.Mercury, colour: "#B8AFA6", days: 87.97, r: 3 },
  { name: "Venus", body: Body.Venus, colour: "#F0D9A0", days: 224.7, r: 4.5 },
  { name: "Earth", body: Body.Earth, colour: "#5BB8FF", days: 365.26, r: 5 },
  { name: "Mars", body: Body.Mars, colour: "#F0714A", days: 686.98, r: 4 },
  { name: "Jupiter", body: Body.Jupiter, colour: "#E3B98B", days: 4332.6, r: 9 },
  { name: "Saturn", body: Body.Saturn, colour: "#EBD59B", days: 10759, r: 8 },
  { name: "Uranus", body: Body.Uranus, colour: "#A6E3E9", days: 30687, r: 6 },
  { name: "Neptune", body: Body.Neptune, colour: "#7C9BFF", days: 60190, r: 6 },
];
export const planetAt = (body: Body, jd: number): V3 => flat(HelioVector(body, new Date(fromJd(jd))));
export const planetPath = (body: Body, days: number, jd: number, steps = 180): V3[] =>
  Array.from({ length: steps + 1 }, (_, k) => flat(HelioVector(body, new Date(fromJd(jd) + ((k / steps) * days * MS_DAY)))));

export const gapKm = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * KM_PER_AU;
export function farWords(km: number): string {
  const moons = km / MOON_KM;
  return `${km < 1e6 ? `${Math.round(km / 1000).toLocaleString("en-US")},000` : `${km < 1e7 ? (km / 1e6).toFixed(1) : Math.round(km / 1e6).toLocaleString("en-US")} million`} km, or ${moons < 10 ? moons.toFixed(1) : Math.round(moons).toLocaleString("en-US")} times as far as the Moon`;
}
