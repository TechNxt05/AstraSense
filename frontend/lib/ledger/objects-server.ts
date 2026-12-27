import { promises as fs } from "fs";
import path from "path";
import type { AsteroidData, AsteroidRow, ExoData, ExoRow } from "./types";
import { NAMES, key } from "../objects";

export type ClearedRow = [des: string, removed: string, p: number | null];
type N = number | null;
export type OrbitFileRow = [des: string, epoch: number, e: number, a: number, i: number, node: number, peri: number, m0: number, doubt: N, listed: 0 | 1];
export type VerdictRow = [toi: string, tic: number, disp: string, p: N, period: N, rp: N, teq: N, dist: N, tmag: N, ra: N, dec: N, depth: N, dur: N];

/** Pages are made on first visit, so keep parsed files in memory between requests. Data only changes with a deploy. */
const cache = new Map<string, Promise<unknown>>();
function read<T>(name: string): Promise<T> {
  let hit = cache.get(name) as Promise<T> | undefined;
  if (!hit) {
    hit = fs.readFile(path.join(process.cwd(), "public", "data", name), "utf-8").then((t) => JSON.parse(t) as T);
    cache.set(name, hit);
  }
  return hit;
}
export const asteroids = () => read<AsteroidData>("asteroids.json");
export const cleared = () => read<{ rows: ClearedRow[] }>("cleared.json");
export const planets = () => read<ExoData>("exoplanets.json");
export const orbits = () => read<{ updated: string; rows: OrbitFileRow[] }>("orbits.json");
export const verdicts = () => read<{ rows: VerdictRow[] }>("verdicts.json");

export async function findAsteroid(slug: string): Promise<{ des: string; row?: AsteroidRow; removed?: ClearedRow; data: AsteroidData } | null> {
  const want = key(slug);
  const alias = Object.keys(NAMES).find((d) => key(NAMES[d]) === want);
  const is = (des: string) => des === alias || key(des) === want;
  const data = await asteroids();
  const row = data.rows.find((r) => is(r[0])) ?? data.new.find((r) => is(r[0]));
  if (row) return { des: row[0], row, data };
  const removed = (await cleared()).rows.find((r) => is(r[0]));
  return removed ? { des: removed[0], removed, data } : null;
}

export async function findPlanet(slug: string): Promise<{ toi: string; tic: number; open?: ExoRow; verdict?: VerdictRow; siblings: string[] } | null> {
  const id = slug.toLowerCase().replace(/^toi-?/, "");
  const want = id.includes(".") ? id : `${id}.01`;
  const [a, b] = [(await planets()).rows, (await verdicts()).rows];
  const open = a.find((r) => r[0] === want);
  const verdict = b.find((r) => r[0] === want);
  const hit = open ?? verdict;
  if (!hit) return null;
  const siblings = [...a, ...b].filter((r) => r[1] === hit[1] && r[0] !== want).map((r) => r[0]).sort();
  return { toi: want, tic: hit[1], open, verdict: open ? undefined : verdict, siblings };
}
