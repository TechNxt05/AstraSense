"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { NAMES, asteroidHref, asteroidName, key, planetHref } from "./objects";

interface Index { listed: string[]; cleared: string[]; open: string[]; settled: string[] }
export interface Hit { label: string; note: string; href: string }

/** Matches asteroids by designation or name, and planet candidates by TOI number. Loads only once someone types. */
export function useLookup(query: string, limit = 7) {
  const q = key(query);
  const ready = q.length >= 2;
  const { data, isError } = useQuery({
    queryKey: ["lookup"], enabled: ready, staleTime: Infinity,
    queryFn: async () => {
      const res = await fetch("/lookup.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as Index;
    },
  });
  const hits = useMemo(() => {
    if (!data || !ready) return [];
    const found: Array<Hit & { rank: number }> = [];
    const rank = (k: string, want: string) => (k === want ? 0 : k.startsWith(want) ? 1 : k.includes(want) ? 2 : 9);
    const rock = /^(asteroid)?(.*)$/.exec(q)![2];
    const toi = query.trim().toLowerCase().replace(/^toi[-\s]*/, "");
    const add = (list: string[], note: string) => list.forEach((d) => {
      const r = Math.min(rank(key(d), rock), NAMES[d] ? rank(key(NAMES[d]), rock) : 9);
      if (r < 9) found.push({ label: `Asteroid ${asteroidName(d)}`, note, href: asteroidHref(d), rank: r });
    });
    if (rock.length >= 2) { add(data.listed, "On NASA's risk list"); add(data.cleared, "Cleared by NASA"); }
    if (/^\d[\d.]*$/.test(toi)) {
      const planet = (list: string[], note: string) => list.forEach((t) => {
        if (t.startsWith(toi)) found.push({ label: `TOI-${t}`, note, href: planetHref(t), rank: t === toi || t.split(".")[0] === toi ? 0 : 1.5 });
      });
      planet(data.open, "Planet candidate"); planet(data.settled, "Verdict is in");
    }
    return found.sort((a, b) => a.rank - b.rank || a.label.length - b.label.length || (a.label < b.label ? 1 : -1) * (a.label.startsWith("TOI") ? -1 : 1)).slice(0, limit);
  }, [data, ready, q, query, limit]);
  return { hits, ready, loading: ready && !data && !isError, isError };
}
