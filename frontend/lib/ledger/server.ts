import { promises as fs } from "fs";
import path from "path";
import type { AsteroidData, Scoreboard, SpaceWeatherData, Status } from "./types";

/** Read at build time. The nightly commit triggers a rebuild, so pages ship as static HTML. */
async function read<T>(name: string): Promise<T> {
  const file = path.join(process.cwd(), "public", "data", name);
  return JSON.parse(await fs.readFile(file, "utf-8")) as T;
}

export const getStatus = () => read<Status>("status.json");
export const getSpaceWeather = () => read<SpaceWeatherData>("space_weather.json");
export const getScoreboard = () => read<Scoreboard>("scoreboard.json");
export const getAsteroids = () => read<AsteroidData>("asteroids.json");
