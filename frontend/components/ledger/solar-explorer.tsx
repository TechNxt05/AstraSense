"use client";

import { useQuery } from "@tanstack/react-query";
import { Maximize2, Minus, Pause, Play, Plus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CelestialCard } from "./celestial-card";
import { Info } from "./info";
import { SolarCanvas, type SolarHandle } from "./solar-canvas";
import { PageHeader, Panel, control } from "./ui";
import { fromJd, toJd } from "@/lib/astro";
import { num } from "@/lib/ledger/format";
import { NAMES, asteroidHref, asteroidName, danger, key, sizeStory } from "@/lib/objects";
import { PLANETS, farWords, gapKm, orbit, planetAt, type OrbitRow } from "@/lib/orbit";

const BACK = -365, AHEAD = 730;
const btn = "grid h-11 w-11 place-items-center rounded-md border border-space-600 bg-space-900/90 text-slate-200 hover:border-cyan-400";
const useSolar = () => useQuery({ queryKey: ["solar"], staleTime: Infinity, queryFn: async () => { const r = await fetch("/solar.json"); if (!r.ok) throw new Error(String(r.status)); return (await r.json()) as { updated: string; rows: OrbitRow[] }; } });

export function SolarExplorer() {
  const { data, isError } = useSolar();
  const jd = useRef(0), today = useRef(0), handle = useRef<SolarHandle | null>(null), box = useRef<HTMLDivElement>(null);
  const [day, setDay] = useState<number | null>(null), [playing, setPlaying] = useState(false), [picked, setPicked] = useState<string | null>(null), [query, setQuery] = useState(""), [canFill, setCanFill] = useState(false);

  useEffect(() => { today.current = jd.current = toJd(Date.now()); setDay(0); setCanFill(Boolean(document.fullscreenEnabled)); }, []);
  useEffect(() => {
    if (!playing) return;
    let raf = 0, last = performance.now(), told = 0;
    const tick = (t: number) => {
      jd.current = Math.min(today.current + AHEAD, jd.current + ((t - last) / 1000) * 20); last = t;
      if (t - told > 200) { told = t; setDay(jd.current - today.current); }
      if (jd.current >= today.current + AHEAD) { setPlaying(false); setDay(AHEAD); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [playing]);
  const set = (d: number) => { setPlaying(false); jd.current = today.current + d; setDay(d); };

  const rows = data?.rows, row = useMemo(() => rows?.find((r) => r[0] === picked), [rows, picked]);
  const hits = useMemo(() => { const q = key(query); return q && rows ? [...PLANETS.map((p) => p.name), ...rows.map((r) => r[0])].filter((n) => key(asteroidName(n)).includes(q)).slice(0, 7) : []; }, [query, rows]);
  const watch = useMemo(() => (rows ?? []).filter((r) => r[8] !== null && r[8] >= -2).sort((a, b) => b[8]! - a[8]!), [rows]);
  const show = (id: string) => { setPicked(id); setQuery(""); handle.current?.focus(id); };
  const when = day === null ? "" : new Date(fromJd(today.current + day)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const km = picked && picked !== "Earth" && day !== null ? gapKm(planetAt(PLANETS[2].body, today.current + day), row ? orbit(row).at(today.current + day) : picked === "Sun" ? [0, 0, 0] : planetAt(PLANETS.find((p) => p.name === picked)!.body, today.current + day)) : null;
  const card = picked && (
    <CelestialCard name={row ? `Asteroid ${asteroidName(picked)}` : picked} kind={row ? "On NASA's risk list" : picked === "Sun" ? "Our star" : "Planet"} wiki={row ? [] : [picked === "Mercury" ? "Mercury (planet)" : picked]} onClose={() => setPicked(null)}
      facts={<>
        {km !== null && (km < 2e7 && row ? <p>On this date it is somewhat near Earth in space terms. This drawing isn&apos;t exact enough to say how near, so please use NASA&apos;s page.</p> : <p>{row ? "Roughly" : "About"} {farWords(km)}.</p>)}
        {row && <><p>{danger(row[8]).short}.</p>{row[9] !== null && <p>About {num(Math.round(row[9]))} m wide. {sizeStory(row[9])}</p>}<p>It goes around the Sun once every {(orbit(row).periodDays / 365.25).toFixed(1)} years.</p></>}
      </>}
      actions={<>
        {row && <Link prefetch={false} href={asteroidHref(picked)} className="rounded-md border border-cyan-400/50 bg-cyan-400/15 px-3 py-2 font-medium text-cyan-100 hover:bg-cyan-400/25">Is it dangerous?</Link>}
        <button type="button" onClick={() => handle.current?.focus(picked)} className="rounded-md border border-space-600 px-3 py-2 text-slate-100 hover:border-cyan-400">Follow it</button>
      </>} />
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader title="Where are the risky asteroids right now?">
        <p>Every dot is a real asteroid on NASA&apos;s risk list, going around the Sun with us. Press play to watch them move, and tap one to see its path.</p>
      </PageHeader>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="space-y-4">
          <div ref={box} className="relative h-[62vh] min-h-[25rem] overflow-hidden rounded-lg border border-space-700 bg-[#04060D] [&:fullscreen]:h-screen">
            {rows && day !== null ? <SolarCanvas rows={rows} jd={jd} picked={picked} label={row && (NAMES[row[0]] ?? row[0])} handle={handle} onPick={setPicked} /> : <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-300">{isError ? "The asteroid paths didn't load. Refresh the page to try again." : "Loading the asteroid paths"}</p>}
            <div className="pointer-events-none absolute left-3 top-3 rounded-md bg-space-950/75 px-3 py-2"><p className="font-display text-base font-semibold tabular-nums text-white">{when}</p><p className="text-xs text-slate-300">{day !== null && Math.abs(day) < 0.6 ? "Today" : "Drag to turn, scroll or pinch to zoom"}</p></div>
            <div className="absolute right-3 top-3 flex flex-col gap-2">
              <button type="button" className={btn} aria-label="Zoom in" onClick={() => handle.current?.zoom(0.6)}><Plus className="h-4 w-4" /></button>
              <button type="button" className={btn} aria-label="Zoom out" onClick={() => handle.current?.zoom(1.7)}><Minus className="h-4 w-4" /></button>
              {canFill && <button type="button" className={btn} aria-label="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())}><Maximize2 className="h-4 w-4" /></button>}
            </div>
            {card && <section className="absolute inset-x-0 bottom-0 max-h-[60%] overflow-y-auto overscroll-contain rounded-t-xl border-t border-space-600 bg-space-900/95 p-4 lg:hidden [:fullscreen_&]:block [:fullscreen_&]:left-auto [:fullscreen_&]:right-4 [:fullscreen_&]:w-96">{card}</section>}
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => { if (!playing && (day ?? 0) >= AHEAD) set(0); setPlaying(!playing); }} className="inline-flex shrink-0 items-center gap-2 rounded-md bg-cyan-400 px-4 py-2.5 font-medium text-space-950">{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{playing ? "Pause" : "Play"}</button>
            <input type="range" min={BACK} max={AHEAD} step={1} value={Math.round(day ?? 0)} aria-label="Date" aria-valuetext={when} onChange={(e) => set(Number(e.target.value))} className="w-full accent-cyan-400" />
            <button type="button" onClick={() => set(0)} className="shrink-0 rounded-md border border-space-600 px-3 py-2.5 text-sm text-slate-200 hover:border-cyan-400">Today</button>
          </div>
        </div>
        <div className="space-y-6">
          {card && <section aria-live="polite" className="hidden rounded-lg border border-cyan-400/40 bg-space-900 p-4 lg:block">{card}</section>}
          <Panel title="Find one" info={<Info id="solar_map" />}>
            <input type="search" aria-label="Asteroid or planet name" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) show(hits[0]); }} placeholder="Bennu, Mars, 2000 SG344" className={`${control} w-full text-base`} />
            {query ? (
              <ul className="mt-2 divide-y divide-space-700 text-sm">{hits.map((h) => <li key={h}><button type="button" onClick={() => show(h)} className="w-full py-2.5 text-left font-medium text-cyan-300 hover:text-cyan-200">{asteroidName(h)}</button></li>)}{!hits.length && <li className="py-2 text-slate-300">Not on NASA&apos;s list now. It may have been cleared.</li>}</ul>
            ) : watch.length > 0 && (
              <><p className="mt-4 text-sm leading-relaxed text-slate-300"><span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-amber-400" />NASA rates these {num(watch.length)} worth watching. The other {num((rows?.length ?? 0) - watch.length)} have no likely consequences.</p>
                <div className="mt-3 flex flex-wrap gap-2">{watch.map((r) => <button key={r[0]} type="button" onClick={() => show(r[0])} className="rounded-md border border-space-600 px-3 py-2 text-sm text-slate-100 hover:border-cyan-400">{asteroidName(r[0])}</button>)}</div></>
            )}
          </Panel>
          <Panel title="How to read it">
            <div className="space-y-3 text-sm leading-relaxed text-slate-300">
              <p>The blue ring is Earth&apos;s path. Sizes are exaggerated: at true scale you couldn&apos;t see a single dot, and that is why collisions are so rare.</p>
              <p>Two paths that seem to cross usually don&apos;t meet. Turn the view sideways and you&apos;ll often see one passing above the other.</p>
              <p>This is a picture, not a warning system. Asteroids measured long ago can be about 15 million km from where we draw them.</p>
            </div>
          </Panel>
        </div>
      </div>
      <p className="text-xs text-slate-400">Paths: NASA/JPL Small-Body Database{data ? `, fetched ${data.updated.slice(0, 10)}` : ""}. Planets: Astronomy Engine.</p>
    </div>
  );
}

/** One asteroid's path next to Earth's, for its own page. */
export function OrbitFigure({ row, name }: { row: OrbitRow; name: string }) {
  const jd = useRef(0), [ready, setReady] = useState(false), rows = useMemo(() => [row], [row]);
  useEffect(() => { jd.current = toJd(Date.now()); setReady(true); }, []);
  const far = row[3] * (1 + row[2]);
  return <div className="relative h-80 overflow-hidden rounded-md bg-[#04060D]">{ready && <SolarCanvas rows={rows} jd={jd} picked={row[0]} label={name} compact start={{ yaw: -60, pitch: 40, dist: Math.min(14, Math.max(1.6, far) * 2.7) }} />}</div>;
}
