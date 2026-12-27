"use client";

import { useEffect, useRef, useState } from "react";
import { num } from "@/lib/ledger/format";

/** A planet crossing its star. The two sizes are in true proportion; the crossing is speeded up. */
export function TransitView({ depthPpm, hours, mag }: { depthPpm: number; hours: number | null; mag?: number | null }) {
  const [x, setX] = useState(0.5);
  const [run, setRun] = useState(false);
  const pos = useRef(0.5);
  useEffect(() => { setRun(!matchMedia("(prefers-reduced-motion: reduce)").matches); }, []);
  useEffect(() => {
    if (!run) return;
    let raf = 0, last = performance.now();
    const tick = (t: number) => { pos.current = (pos.current + Math.min(t - last, 100) / 9000) % 1; last = t; setX(pos.current); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  const k = Math.min(Math.sqrt(depthPpm / 1e6), 0.6), R = 88, CX = 200, CY = 104, b = 0.25 * R;
  const at = (u: number) => CX + (u - 0.5) * 2 * (R * 1.9);
  // Share of the planet's disc in front of the star, for the light curve.
  const cover = (u: number) => {
    const d = Math.hypot(at(u) - CX, b), r = k * R;
    if (d >= R + r) return 0;
    if (d <= R - r) return 1;
    const a = Math.acos((d * d + r * r - R * R) / (2 * d * r)), c = Math.acos((d * d + R * R - r * r) / (2 * d * R));
    return (r * r * a + R * R * c - 0.5 * Math.sqrt((-d + r + R) * (d + r - R) * (d - r + R) * (d + r + R))) / (Math.PI * r * r);
  };
  const y = (u: number) => 236 + cover(u) * 44;
  const line = Array.from({ length: 241 }, (_, i) => `${20 + (i / 240) * 360},${y(i / 240).toFixed(2)}`);
  const depth = depthPpm / 1e4;
  return (
    <div>
      <svg viewBox="0 0 400 300" className="w-full max-w-xl rounded-md bg-[#03050B]" role="img" aria-label={`The planet covers ${depth.toFixed(3)}% of its star's light as it crosses`}>
        <defs><radialGradient id="star"><stop offset="0" stopColor="#FFF8E1" /><stop offset="0.7" stopColor="#FFD97A" /><stop offset="1" stopColor="#F0A030" /></radialGradient>
          <radialGradient id="glow"><stop offset="0.6" stopColor="#FFC85A" stopOpacity="0.35" /><stop offset="1" stopColor="#FFC85A" stopOpacity="0" /></radialGradient></defs>
        <circle cx={CX} cy={CY} r={R * 1.18} fill="url(#glow)" /><circle cx={CX} cy={CY} r={R} fill="url(#star)" />
        <circle cx={at(x)} cy={CY + b} r={Math.max(k * R, 0.6)} fill="#03050B" stroke="#3B4A6B" strokeWidth={0.4} />
        {k * R < 5 && <circle cx={at(x)} cy={CY + b} r={11} fill="none" stroke="#0E7490" strokeWidth={1.2} />}
        <text x={20} y={222} className="fill-slate-400 text-[14px]">Brightness of the star</text>
        <polyline points={line.join(" ")} fill="none" stroke="#2B395B" strokeWidth={2} />
        <polyline points={line.slice(0, Math.floor(x * 240) + 1).join(" ")} fill="none" stroke="#0EA5C4" strokeWidth={2.5} strokeLinejoin="round" />
        <circle cx={20 + x * 360} cy={y(x)} r={4} fill="#22D3EE" />
      </svg>
      <div className="mt-3 flex max-w-xl items-center gap-3">
        <button type="button" onClick={() => setRun((v) => !v)} className="rounded-md border border-space-600 bg-space-850 px-3 py-2 text-sm text-slate-100 hover:border-cyan-400">{run ? "Pause" : "Play"}</button>
        <input type="range" min={0} max={1} step={0.002} value={x} aria-label="Move the planet across the star" onChange={(e) => { setRun(false); pos.current = Number(e.target.value); setX(pos.current); }} className="w-full accent-cyan-400" />
      </div>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">
        {k * R < 5 ? "Look inside the ring: that speck is the planet. " : ""}The planet and star are drawn in true proportion. The star gets only {depth < 0.1 ? depth.toFixed(3) : depth.toFixed(2)}% dimmer, so the dip in the lower line is stretched to make it visible.
        {hours ? ` The real crossing takes about ${hours.toFixed(1)} hours.` : ""}{mag && mag > 6 ? " Even through a telescope you'd see only a point of light, never this view." : ""}
      </p>
    </div>
  );
}

const THINGS = [
  { name: "Person", h: 1.7, w: 0.6, d: "M.3 0a.13.13 0 1 0 .001 0M.12.3h.36l.05.62h-.12V1.7H.33V1.05H.27V1.7H.19V.92H.07z" },
  { name: "Bus", h: 3.2, w: 12, d: "M.3 0h11.4a.3.3 0 0 1 .3.3v2.4h-1.2a.8.8 0 0 0-1.6 0H3.4a.8.8 0 0 0-1.6 0H0V.3A.3.3 0 0 1 .3 0z" },
  { name: "Qutub Minar", h: 73, w: 14.3, d: "M6.6 0h1.1l.6 6h.7v1.5h-.4l.8 12h.9v1.6h-.5l1 13h1v1.8h-.5l1.2 14h1v1.8h-.5L14.3 73H0l1.3-21.300H.8v-1.8h1l1.200-14h-.5v-1.800h1l1-13H4v-1.600h.9l.8-12h-.4V6H6z" },
  { name: "Eiffel Tower", h: 330, w: 125, d: "M61 0h3l2 60 6 70h4v8h-3l14 82h7v10h-5l36 100h-28q-12-50-34.500-50T28 330H0l36-100h-5v-10h7l14-82h-3v-8h4l6-70z" },
  { name: "Burj Khalifa", h: 828, w: 160, d: "M78 0h4l3 200h8v120h12v130h14v130h16v120h13v128H12V700h13V580h16V450h14V320h12V200h8z" },
];

/** The asteroid beside familiar things, all at one scale. */
export function SizeLineup({ metres, name }: { metres: number; name: string }) {
  const bigger = THINGS.findIndex((t) => Math.max(t.h, t.w) > metres * 0.8);
  const end = bigger < 0 ? THINGS.length - 1 : bigger;
  const show = THINGS.slice(Math.max(0, end - 1), end + 1);
  const total = metres + show.reduce((s, t) => s + t.w, 0), tall = Math.max(metres, ...show.map((t) => t.h));
  // Each thing gets a slot at least as wide as its label, so names never collide.
  const LABEL = 150;
  let scale = Math.min(560 / total, 225 / tall);
  const px = (v: number) => v * scale;
  const widths = () => [metres, ...show.map((t) => t.w)].map((w) => Math.max(px(w) + 24, LABEL));
  while (widths().reduce((a, b) => a + b, 0) > 640) scale *= 0.97;
  const slots = widths(), start = (640 - slots.reduce((a, b) => a + b, 0)) / 2;
  let seed = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const lumps = Array.from({ length: 11 }, () => 0.8 + rnd() * 0.2), r = px(metres) / 2;
  const left = start + slots[0] / 2 - r;
  const pts = lumps.map((q, i) => [left + r + Math.cos((i / 11) * 6.2832) * r * q, 250 - r + Math.sin((i / 11) * 6.2832) * r * q]);
  const mid = (a: number[], b: number[]) => `${((a[0] + b[0]) / 2).toFixed(1)},${((a[1] + b[1]) / 2).toFixed(1)}`;
  const rock = `M${mid(pts[10], pts[0])}` + pts.map((p, i) => `Q${p[0].toFixed(1)},${p[1].toFixed(1)} ${mid(p, pts[(i + 1) % 11])}`).join("") + "Z";
  let cursor = start + slots[0];
  return (
    <div>
      <svg viewBox="0 0 640 296" className="w-full rounded-md bg-[#03050B]" role="img" aria-label={`${name}, about ${num(Math.round(metres))} m wide, beside ${show.map((t) => t.name).join(" and ")}`}>
        <defs><radialGradient id="rock" cx="0.35" cy="0.3"><stop offset="0" stopColor="#B9A58C" /><stop offset="1" stopColor="#54483B" /></radialGradient></defs>
        <line x1={0} x2={640} y1={250} y2={250} stroke="#2B395B" />
        <path d={rock} fill="url(#rock)" /><text x={left + r} y={278} textAnchor="middle" className="fill-white text-[22px] sm:text-[14px]">The asteroid</text>
        {show.map((t, i) => {
          const x = cursor + (slots[i + 1] - px(t.w)) / 2; cursor += slots[i + 1];
          return <g key={t.name}><path transform={`translate(${x} ${250 - px(t.h)}) scale(${scale})`} d={t.d} fill="#7C8DB0" /><text x={x + px(t.w) / 2} y={278} textAnchor="middle" className="fill-slate-300 text-[22px] sm:text-[14px]">{t.name}</text></g>;
        })}
      </svg>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-300">{name === "101955"
        ? "Drawn to the same scale. Bennu is one of the few asteroids we have visited: NASA's OSIRIS-REx spacecraft orbited it and brought a sample home in 2023. In real life it is shaped more like a spinning top."
        : "Drawn to the same scale. Most asteroid widths are estimated from brightness and can be off by about a factor of two. The shape here is imagined."}</p>
    </div>
  );
}

const SUNS = [
  { id: "0193", label: "Hot atmosphere", text: "Gas at more than a million degrees, in ultraviolet light our eyes can't see. Bright knots are where flares usually start. Dark patches are gaps where the solar wind escapes faster." },
  { id: "0304", label: "Loops and jets", text: "Cooler gas, around 50,000 degrees. Look at the edge: the wisps are huge loops of gas, often bigger than Earth." },
  { id: "HMIIC", label: "Visible surface", text: "Close to what your eyes would see through a safe solar filter. Dark specks are sunspots. If the disc looks plain, the Sun is quiet today." },
];

/** NASA's newest images, loaded straight from NASA. */
export function SunNow() {
  const [i, setI] = useState(0);
  const [bad, setBad] = useState<string[]>([]);
  const s = SUNS[i];
  return (
    <div className="grid items-start gap-6 md:grid-cols-[minmax(0,22rem)_1fr]">
      {bad.includes(s.id) ? <p className="grid aspect-square place-items-center rounded-md bg-[#03050B] p-6 text-center text-sm text-slate-300">NASA&apos;s picture isn&apos;t available right now.</p> : (
        // eslint-disable-next-line @next/next/no-img-element -- live image, must not be cached or resized by our server
        <img key={s.id} src={`https://sdo.gsfc.nasa.gov/assets/img/latest/latest_512_${s.id}.jpg`} alt={`The Sun right now: ${s.label.toLowerCase()}`} width={512} height={512} referrerPolicy="no-referrer"
          onError={() => setBad((b) => [...b, s.id])} className="aspect-square w-full rounded-md bg-[#03050B]" />
      )}
      <div>
        <div role="group" aria-label="Kind of light" className="flex flex-wrap gap-2">
          {SUNS.map((q, n) => <button key={q.id} type="button" aria-pressed={n === i} onClick={() => setI(n)} className={`rounded-md border px-3 py-2 text-sm ${n === i ? "border-cyan-400 text-white" : "border-space-600 text-slate-300 hover:border-cyan-400"}`}>{q.label}</button>)}
        </div>
        <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-200">{s.text}</p>
        <p className="mt-3 text-sm text-slate-400">The time the picture was taken is printed on it, in UTC. Image: NASA/SDO and the AIA, EVE and HMI science teams.</p>
      </div>
    </div>
  );
}
