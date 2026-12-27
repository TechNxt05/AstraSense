"use client";

import { useState } from "react";
import { pct } from "@/lib/ledger/format";
import { SERIES } from "./odds";

const slider = "w-full accent-cyan-400";

/** 100 dots, some filled: the quickest way to feel what a percentage means. */
export function HundredDays({ start }: { start: number }) {
  const [p, setP] = useState(Math.max(1, Math.round(start * 100)));
  return (
    <div>
      <label className="text-sm text-slate-300">Chance of a flare: <strong className="text-white">{p}%</strong>
        <input type="range" min={0} max={100} value={p} onChange={(e) => setP(Number(e.target.value))} className={`${slider} mt-2`} />
      </label>
      <div className="mt-4 grid max-w-xs grid-cols-[repeat(20,minmax(0,1fr))] gap-1" role="img" aria-label={`${p} of 100 days filled in`}>
        {Array.from({ length: 100 }, (_, i) => (
          // 37 shares no factor with 100, so this scatters the filled days evenly.
          <span key={i} className="aspect-square rounded-full" style={{ background: (i * 37) % 100 < p ? SERIES.noaa : "#1D2842" }} />
        ))}
      </div>
      <p className="mt-3 text-sm text-slate-300">Each dot is a day that looks like tomorrow. We expect a flare on the {p} orange {p === 1 ? "one" : "ones"}, but can&apos;t say which kind of day tomorrow is.</p>
    </div>
  );
}

/** Pick your odds, see the penalty for both outcomes. */
export function PenaltyGame() {
  const [p, setP] = useState(70);
  const yes = (1 - p / 100) ** 2, no = (p / 100) ** 2;
  const row = (label: string, v: number) => (
    <div>
      <div className="flex justify-between text-sm"><span className="text-slate-300">{label}</span><span className="tabular-nums text-white">{v.toFixed(2)} penalty</span></div>
      <div className="mt-1 h-3 rounded-r bg-space-700"><div className="h-3 rounded-r" style={{ width: `${v * 100}%`, background: SERIES.ours }} /></div>
    </div>
  );
  return (
    <div>
      <label className="text-sm text-slate-300">You say it will rain tomorrow with a chance of <strong className="text-white">{pct(p / 100).replace(".0", "")}</strong>
        <input type="range" min={0} max={100} value={p} onChange={(e) => setP(Number(e.target.value))} className={`${slider} mt-2`} />
      </label>
      <div className="mt-4 space-y-3">{row("If it rains", yes)}{row("If it stays dry", no)}</div>
      <p className="mt-3 text-sm text-slate-300">
        {p >= 90 || p <= 10 ? "Very sure: almost no penalty if you are right, a huge one if you are wrong." : p > 40 && p < 60 ? "Sitting on the fence: a medium penalty either way. Safe, but you never win." : "A leaning, not a promise. Saying what you really believe gives the best result in the long run."}
      </p>
    </div>
  );
}
