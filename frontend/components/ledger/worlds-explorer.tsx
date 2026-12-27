"use client";

import { Maximize2, Minus, Plus, Rocket } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Cockpit } from "./cockpit";
import { Info } from "./info";
import { StarMap, lyToZoom, useWorlds, type Filter, type MapHandle, type Picked, type View } from "./star-map";
import { PageHeader, Panel } from "./ui";
import { num, pct } from "@/lib/ledger/format";
import { planetHref } from "@/lib/objects";
import { newInput, type ShipReport } from "@/lib/ship";
import { crossing, yearSeen } from "@/lib/worlds";

const STEPS: Array<{ title: string; text: string; view: View; filter: Filter }> = [
  { title: "Your sky", text: "You are on Earth, looking at Orion, drawn in gold. The lines are the shapes people have drawn for thousands of years. Drag to look around.", view: { yaw: 84, pitch: 2, zoom: 0 }, filter: "all" },
  { title: "Break Orion", text: "We've flown away from Earth. The gold lines are the same Orion, now stretched out of shape. Its stars were never close together. They only line up when seen from home.", view: { yaw: 20, pitch: 12, zoom: lyToZoom(1500) }, filter: "all" },
  { title: "Every possible planet", text: "Each coloured dot is a star that may have a planet. Blue means our AI thinks it's real, orange means probably a false alarm. Tap any dot.", view: { yaw: 320, pitch: 22, zoom: lyToZoom(5200) }, filter: "all" },
  { title: "Happening now", text: "At this very moment, these possible planets should be passing in front of their stars, blocking a little of the light.", view: { yaw: 250, pitch: 18, zoom: lyToZoom(3000) }, filter: "now" },
  { title: "Real planets", text: "Green dots are confirmed. Astronomers checked them, and there really is a world there.", view: { yaw: 180, pitch: 10, zoom: lyToZoom(2600) }, filter: "confirmed" },
];
const FILTERS: Array<[Filter, string]> = [["all", "All candidates"], ["likely", "Probably real"], ["now", "Crossing now"], ["confirmed", "Confirmed"]];

export function WorldsExplorer() {
  const [step, setStep] = useState(0);
  const [filter, setFilter] = useState<Filter>("all");
  const [target, setTarget] = useState<View>(STEPS[0].view);
  const [view, setView] = useState<View>(STEPS[0].view);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [canFill, setCanFill] = useState(false);
  const [now, setNow] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null), map = useRef<MapHandle | null>(null), controls = useRef(newInput());
  const [flying, setFlying] = useState(false), [report, setReport] = useState<ShipReport | null>(null);
  const { data } = useWorlds();

  useEffect(() => {
    setNow(Date.now()); setCanFill(Boolean(document.fullscreenEnabled));
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const live = useMemo(() => (data && now ? data.open.flatMap((w) => { const e = crossing(w, now); return e === null ? [] : [{ w, e }]; }).sort((a, b) => b.w[4] - a.w[4]) : []), [data, now]);
  const counts: Record<Filter, number> = { all: data?.open.length ?? 0, likely: data?.open.filter((w) => w[4] >= 0.65).length ?? 0, now: live.length, confirmed: data?.confirmed.length ?? 0 };

  const go = (i: number) => { setFlying(false); setStep(i); setFilter(STEPS[i].filter); setTarget({ ...STEPS[i].view }); setPicked(null); };
  const zoom = (z: number) => setTarget({ ...view, zoom: Math.min(1, Math.max(0, z)) });
  const ly = view.ly ?? 0;
  const launch = () => { setPicked(null); setReport(null); if (filter === "now") setFilter("all"); setFlying(true); box.current?.scrollIntoView({ block: "center" }); };
  const leave = () => { setFlying(false); setTarget({ ...view }); };
  const btn = "grid h-10 w-10 place-items-center rounded-md border border-space-600 bg-space-900/90 text-slate-200 hover:border-cyan-400";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader title="Fly through the possible planets">
        <p>Every dot is a real star at its real position. Start on Earth and follow the five steps, drag and zoom wherever you like, or take the spaceship.</p>
      </PageHeader>

      <div ref={box} className={`overflow-hidden bg-[#03050B] ${flying ? "[@media(pointer:coarse)]:fixed [@media(pointer:coarse)]:inset-0 [@media(pointer:coarse)]:!m-0 [@media(pointer:coarse)]:z-[60] [@media(pointer:fine)]:relative [@media(pointer:fine)]:rounded-lg" : "relative rounded-lg border border-space-700"}`}>
        <StarMap target={target} filter={filter} onView={setView} onPick={setPicked} handle={map} flying={flying} controls={controls} onShip={setReport}
          className={`w-full [:fullscreen_&]:h-screen ${flying ? "h-[66vh] min-h-[28rem] [@media(pointer:coarse)]:h-[100dvh]" : "h-[66vh] min-h-[28rem]"}`} />
        {flying && <Cockpit controls={controls} report={report} onLeave={leave} />}

        {!flying && <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-3 p-3 md:p-4">
          <div className="max-w-xs rounded-md bg-space-950/75 px-3 py-2 md:max-w-sm">
            <p className="font-display text-sm font-semibold text-white md:text-base">{ly < 1 ? "You are on Earth" : `${num(Math.round(ly < 100 ? ly : Number(ly.toPrecision(2))))} light-years from Earth`}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-300 md:text-sm">
              {ly < 1 ? "Looking up at the night sky." : `Someone here with an impossibly good telescope would see Earth as it was in ${yearSeen(Number(ly.toPrecision(2)))}.`}
            </p>
          </div>
          <div className="pointer-events-auto flex flex-col gap-2">
            <button type="button" className={btn} aria-label="Zoom in" onClick={() => { for (let i = 0; i < 3; i++) map.current?.zoom(-0.05); }}><Plus className="h-4 w-4" /></button>
            <button type="button" className={btn} aria-label="Zoom out" onClick={() => map.current?.zoom(0.12)}><Minus className="h-4 w-4" /></button>
            {canFill && <button type="button" className={btn} aria-label="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())}><Maximize2 className="h-4 w-4" /></button>}
          </div>
        </div>}

        {!picked && !flying && (step !== 0 || ly < 1) && (
          <p aria-live="polite" className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-space-950 via-space-950/85 to-transparent px-4 pb-4 pt-12 text-[15px] leading-relaxed text-white md:px-5 md:text-base">
            <span className="block max-w-2xl">{STEPS[step].text}</span>
          </p>
        )}
        {picked && (
          <div role="status" className={`absolute left-3 right-3 z-20 rounded-lg border border-space-600 bg-space-900/95 p-4 text-sm text-slate-300 md:right-auto md:w-80 ${flying ? "top-28 md:top-32" : "bottom-3"}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="font-display text-lg font-semibold text-white">TOI-{picked.toi}</p>
              <button type="button" onClick={() => setPicked(null)} className="-m-2 p-2 text-slate-300 hover:text-white">Close</button>
            </div>
            <p className="mt-1">{picked.p === null ? "Confirmed: a real planet." : `Our AI gives it a ${pct(picked.p)} chance of being real.`} It is {num(picked.ly)} light-years away.</p>
            {picked.ends !== null && <p className="mt-1 text-cyan-200">Should be crossing its star right now.</p>}
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
              <button type="button" onClick={() => { if (flying) { controls.current.auto = { xyz: picked.xyz, id: picked.toi }; setPicked(null); } else setTarget({ ...view, at: picked.xyz, zoom: lyToZoom(40) }); }} className="font-medium text-cyan-300 underline underline-offset-4">Fly to it</button>
              <Link prefetch={false} href={planetHref(picked.toi)} className="font-medium text-cyan-300 underline underline-offset-4">What is it like?</Link>
            </div>
          </div>
        )}
      </div>

      <button type="button" onClick={flying ? leave : launch} className="inline-flex items-center gap-2 rounded-lg bg-cyan-400 px-5 py-3 font-display text-base font-semibold text-space-950"><Rocket className="h-5 w-5" />{flying ? "Leave the spaceship" : "Take the spaceship"}</button>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Guided steps">
        {STEPS.map((s, i) => (
          <button key={s.title} type="button" aria-pressed={step === i} onClick={() => go(i)}
            className={`rounded-md border px-3.5 py-2.5 text-sm font-medium ${step === i ? "border-cyan-400 bg-cyan-400/15 text-cyan-100" : "border-space-600 bg-space-850 text-slate-200 hover:border-cyan-400"}`}>
            {i + 1}. {s.title}
          </button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Panel title="What am I looking at?" info={<Info id="map3d" />}>
          <div className="space-y-4 text-sm leading-relaxed text-slate-300">
            <div role="group" aria-label="Show" className="flex flex-wrap gap-2">
              {FILTERS.map(([f, label]) => (
                <button key={f} type="button" aria-pressed={filter === f} onClick={() => { setFilter(f); setPicked(null); }}
                  className={`rounded-md border px-3 py-2 ${filter === f ? "border-cyan-400 text-white" : "border-space-600 text-slate-300 hover:border-cyan-400"}`}>{label} <span className="tabular-nums text-slate-400">{num(counts[f])}</span></button>
              ))}
            </div>
            <div>
              <div className="h-2.5 rounded-full" style={{ background: "linear-gradient(90deg,#F28C1A,#9EADC7,#21D9FA)" }} />
              <div className="mt-1 flex justify-between text-xs text-slate-400"><span>Probably a false alarm</span><span>Unsure</span><span>Probably a planet</span></div>
            </div>
            <label className="block">Stand further back
              <input type="range" min={0} max={1} step={0.005} value={view.zoom} aria-valuetext={`${num(Math.round(ly))} light-years`} disabled={flying} onChange={(e) => zoom(Number(e.target.value))} className="mt-2 w-full accent-cyan-400" />
            </label>
            <p>The clumps aren&apos;t real clusters. They are the patches of sky NASA&apos;s TESS telescope has stared at the longest.</p>
          </div>
        </Panel>
        <Panel title={`Crossing their stars right now: ${num(live.length)}`} info={<Info id="transit" />} note="Worked out from each candidate's timing, for this minute. Ones with unreliable timing are left out.">
          <ul className="divide-y divide-space-700 text-sm">
            {live.slice(0, 8).map(({ w, e }) => (
              <li key={w[0]} className="flex items-baseline justify-between gap-3 py-2">
                <Link prefetch={false} href={planetHref(w[0])} className="font-medium text-cyan-300 hover:underline">TOI-{w[0]}</Link>
                <span className="ml-auto text-slate-400">{pct(w[4])} real</span>
                <span className="w-28 text-right tabular-nums text-slate-200">{e < 60 ? `${e} min left` : `${(e / 60).toFixed(1)} h left`}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
      <p className="text-xs leading-relaxed text-slate-400">Stars: <a className="underline" href="https://github.com/astronexus/HYG-Database">HYG Database</a>, CC BY-SA 4.0. Constellation lines: <a className="underline" href="https://github.com/ofrohn/d3-celestial">d3-celestial</a>. <a className="underline" href="/sky/CREDITS.txt">Full credits</a>.</p>
    </div>
  );
}
