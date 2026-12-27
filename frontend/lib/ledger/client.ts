"use client";

import { useQuery } from "@tanstack/react-query";
import type { AsteroidData, ExoData, Status } from "./types";

async function load<T>(name: string): Promise<T> {
  const res = await fetch(`/data/${name}`);
  if (!res.ok) throw new Error(`Could not load ${name} (HTTP ${res.status})`);
  return res.json() as Promise<T>;
}

export const useStatus = () =>
  useQuery({ queryKey: ["status"], queryFn: () => load<Status>("status.json"), refetchInterval: 600_000 });
export const useAsteroids = () =>
  useQuery({ queryKey: ["asteroids"], queryFn: () => load<AsteroidData>("asteroids.json"), staleTime: Infinity });
export const useExoplanets = () =>
  useQuery({ queryKey: ["exoplanets"], queryFn: () => load<ExoData>("exoplanets.json"), staleTime: Infinity });
