import {
  Body, DefineStar, Equator, GeoVector, Illumination, JupiterMoons, KM_PER_AU, MakeTime, Observer, Rotation_HOR_EQJ, SearchRiseSet, type RotationMatrix,
} from "astronomy-engine";
import { direction } from "./worlds";

export type Vec = readonly [number, number, number];
/** Right, up and forward of the camera, as directions among the stars. */
export type Basis = readonly [Vec, Vec, Vec];
export type SkyKind = "Star" | "Sun" | "Moon" | "Planet" | "Dwarf planet" | "Moon of Jupiter" | "Constellation" | "Possible planet" | "Confirmed planet" | (string & {});
export interface SkyObject {
  id: string; name: string; kind: SkyKind; v: Vec; ra: number; dec: number; mag: number;
  /** Width on the sky, in degrees. */
  size: number;
  /** Distance in words. */
  far?: string; wiki: string[]; body?: Body; toi?: string; ci?: number; lit?: number;
}

const RAD = Math.PI / 180;
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
export const mix = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Turns local directions (north, west, up) into directions among the stars. */
export function localToStars(ms: number, lat: number, lon: number): (v: Vec) => Vec {
  const m: RotationMatrix = Rotation_HOR_EQJ(MakeTime(new Date(ms)), new Observer(lat, lon, 0));
  return (v) => [0, 1, 2].map((k) => m.rot[0][k] * v[0] + m.rot[1][k] * v[1] + m.rot[2][k] * v[2]) as unknown as Vec;
}

/** Camera for someone facing compass direction az, looking alt degrees above the horizon. */
export function lookAt(az: number, alt: number): Basis {
  const [ca, sa, ch, sh] = [Math.cos(az * RAD), Math.sin(az * RAD), Math.cos(alt * RAD), Math.sin(alt * RAD)];
  const f: Vec = [ch * ca, -ch * sa, sh], r: Vec = [-sa, -ca, 0];
  return [r, cross(r, f), f];
}

/** Camera for a phone, from its motion sensor (W3C device angles). `turn` is how far the screen is rotated. */
export function phoneBasis(alpha: number, beta: number, gamma: number, turn: number): Basis {
  const [ca, sa, cb, sb, cg, sg] = [Math.cos(alpha * RAD), Math.sin(alpha * RAD), Math.cos(beta * RAD), Math.sin(beta * RAD), Math.cos(gamma * RAD), Math.sin(gamma * RAD)];
  // Phone axes in east, north, up; then rewritten as north, west, up.
  const nwu = (e: number, n: number, u: number): Vec => [n, -e, u];
  const x = nwu(ca * cg - sa * sb * sg, cg * sa + ca * sb * sg, -cb * sg), y = nwu(-cb * sa, ca * cb, sb), z = nwu(ca * sg + cg * sa * sb, sa * sg - ca * cg * sb, cb * cg);
  const [ct, st] = [Math.cos(turn * RAD), Math.sin(turn * RAD)];
  const add = (a: Vec, p: number, b: Vec, q: number): Vec => [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
  return [add(x, ct, y, -st), add(x, st, y, ct), [-z[0], -z[1], -z[2]]];
}

/** Turn a local camera around the vertical, clockwise as seen from above. */
export function spin(b: Basis, deg: number): Basis {
  const [c, s] = [Math.cos(deg * RAD), Math.sin(deg * RAD)];
  return b.map(([n, w, u]) => [n * c + w * s, w * c - n * s, u] as Vec) as unknown as Basis;
}
export const azAlt = (local: Vec) => ({ az: ((Math.atan2(-local[1], local[0]) / RAD) + 360) % 360, alt: Math.asin(Math.max(-1, Math.min(1, local[2]))) / RAD });

const POINTS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const compass = (az: number) => POINTS[Math.round(az / 45) % 8];
export function whereWords(az: number, alt: number): string {
  if (alt < -1) return "Below the horizon now, so the ground hides it.";
  const h = alt < 12 ? "very low, just above the horizon" : alt < 35 ? "about a third of the way up" : alt < 60 ? "about halfway up" : alt < 80 ? "high up" : "almost straight overhead";
  return alt >= 80 ? "Look almost straight overhead." : `Look ${compass(az)}, ${h}.`;
}
export function eyeWords(mag: number, kind: string): string {
  if (kind === "Sun") return "Never look at the Sun directly, with or without a telescope. It can blind you.";
  if (kind === "Constellation") return "A pattern of stars you can trace with your eyes.";
  if (mag > 90) return "It can't be seen with ordinary telescopes. It shows up in radio and infrared.";
  if (mag < 2.5) return "Bright enough to see from a city.";
  if (mag < 4.5) return "You can see it with your eyes from a fairly dark place.";
  if (mag < 6.3) return "Your eyes can only just see it, from a very dark place.";
  if (mag < 9.5) return "Too faint for your eyes, but binoculars or a small telescope can show it.";
  return "You need a telescope.";
}

const SOLAR: Array<[Body, SkyObject["kind"], string[], number]> = [
  [Body.Sun, "Sun", ["Sun"], 1_391_400], [Body.Moon, "Moon", ["Moon"], 3474.8], [Body.Mercury, "Planet", ["Mercury (planet)"], 4879], [Body.Venus, "Planet", ["Venus"], 12104],
  [Body.Mars, "Planet", ["Mars"], 6779], [Body.Jupiter, "Planet", ["Jupiter"], 139_820], [Body.Saturn, "Planet", ["Saturn"], 116_460],
  [Body.Uranus, "Planet", ["Uranus"], 50_724], [Body.Neptune, "Planet", ["Neptune"], 49_244], [Body.Pluto, "Dwarf planet", ["Pluto"], 2377],
];
const km = (au: number) => { const k = au * KM_PER_AU; return k < 1e6 ? `${Math.round(k / 1000).toLocaleString("en-US")},000 km away` : `${Math.round(k / 1e6).toLocaleString("en-US")} million km away`; };

/** Sun, Moon, planets and Jupiter's four big moons, as seen from this spot at this moment. */
export function solarObjects(ms: number, lat: number, lon: number): SkyObject[] {
  const date = new Date(ms), who = new Observer(lat, lon, 0);
  const out = SOLAR.map(([body, kind, wiki, width]): SkyObject => {
    const e = Equator(body, date, who, false, true), [ra, dec] = [e.ra * 15, e.dec], light = body === Body.Sun ? null : Illumination(body, date);
    return { id: body, name: body === Body.Moon ? "The Moon" : body === Body.Sun ? "The Sun" : body, kind, v: direction(ra, dec), ra, dec, mag: light ? light.mag : -26.7,
      size: (2 * Math.atan(width / 2 / (e.dist * KM_PER_AU))) / RAD, far: km(e.dist), wiki, body, lit: light?.phase_fraction };
  });
  const j = GeoVector(Body.Jupiter, date, true), far = Math.hypot(j.x, j.y, j.z);
  const moons = JupiterMoons(new Date(ms - far * 499_004.8)); // seen as they were when the light left
  ([["Io", moons.io, 5, 3643], ["Europa", moons.europa, 5.3, 3122], ["Ganymede", moons.ganymede, 4.6, 5268], ["Callisto", moons.callisto, 5.7, 4821]] as const).forEach(([name, m, mag, width]) => {
    const v = unit([j.x + m.x, j.y + m.y, j.z + m.z]);
    out.push({ id: name, name, kind: "Moon of Jupiter", v, ra: ((Math.atan2(v[1], v[0]) / RAD) + 360) % 360, dec: Math.asin(v[2]) / RAD, mag,
      size: width / (far * KM_PER_AU) / RAD, far: km(far), wiki: [`${name} (moon)`] });
  });
  return out;
}

/** Next rise and set after this moment, in milliseconds. Null when it never crosses the horizon. */
export function riseSet(o: SkyObject, ms: number, lat: number, lon: number): { rise: number | null; set: number | null } {
  let body = o.body;
  if (!body) { DefineStar(Body.Star1, o.ra / 15, o.dec, 1000); body = Body.Star1; }
  const who = new Observer(lat, lon, 0), find = (d: number) => SearchRiseSet(body, who, d, new Date(ms), 1.1)?.date.getTime() ?? null;
  return { rise: find(1), set: find(-1) };
}
