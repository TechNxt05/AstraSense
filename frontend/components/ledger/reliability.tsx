"use client";

import { useState } from "react";
import type { ScoreSummary } from "@/lib/ledger/types";
import { pct } from "@/lib/ledger/format";
import { SERIES } from "./odds";

const S = 220, L = 38, B = 34, T = 8;
const x = (v: number) => L + v * (S - L - 8);
const y = (v: number) => T + (1 - v) * (S - T - B);

/** "When we said 30%, how often did it happen?" Dots on the diagonal are honest. */
export function Reliability({ data, label }: { data: ScoreSummary; label: string }) {
  const [active, setActive] = useState<number | null>(null);
  const bins = data.reliability ?? [];
  const hit = active === null ? null : bins[active];
  return (
    <figure className="w-full max-w-[260px]">
      <svg viewBox={`0 0 ${S} ${S}`} className="w-full" role="group" aria-label={`Calibration for ${label}`}>
        {[0, 0.5, 1].map((v) => (
          <g key={v} className="fill-slate-400 text-[10px]">
            <line x1={x(0)} x2={x(1)} y1={y(v)} y2={y(v)} stroke="#1D2842" />
            <text x={L - 6} y={y(v) + 3} textAnchor="end">{v * 100}%</text>
            <text x={x(v)} y={S - B + 14} textAnchor={v === 1 ? "end" : "middle"}>{v * 100}%</text>
          </g>
        ))}
        <text x={x(0.5)} y={S - 4} textAnchor="middle" className="fill-slate-400 text-[10px]">we said</text>
        <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} stroke={SERIES.average} strokeWidth={1.5} strokeDasharray="6 4" />
        {bins.map((b, i) => (
          <g key={b.lo} tabIndex={0} role="img"
            aria-label={`Said ${pct(b.p)}, happened ${pct(b.y)}, ${b.n} cases`}
            onPointerEnter={() => setActive(i)} onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(i)} onBlur={() => setActive(null)} className="outline-none">
            <circle cx={x(b.p)} cy={y(b.y)} r={13} fill="transparent" />
            <circle cx={x(b.p)} cy={y(b.y)} r={active === i ? 6 : 4.5} fill={SERIES.ours} stroke="#090E1A" strokeWidth={2} opacity={b.n < 10 ? 0.5 : 1} />
          </g>
        ))}
      </svg>
      <figcaption className="min-h-10 text-xs text-slate-400" aria-live="polite">
        {hit ? <><strong className="text-white">Happened {pct(hit.y)}</strong> of the time when we said about {pct(hit.p)} ({hit.n.toLocaleString("en-US")} cases)</>
          : "Dots on the dashed line mean the odds were honest. Faded dots have under 10 cases."}
      </figcaption>
    </figure>
  );
}
