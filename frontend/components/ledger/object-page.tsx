"use client";

import { useEffect, useState, type ReactNode } from "react";
import { bjdToUtcJd, fromJd } from "@/lib/astro";
import type { ExoRow } from "@/lib/ledger/types";
import type { Tone } from "@/lib/objects";

const TONES: Record<Tone, string> = {
  calm: "border-emerald-500/40 bg-emerald-500/10",
  watch: "border-amber-500/40 bg-amber-500/10",
  alert: "border-red-500/50 bg-red-500/10",
};

/** The answer, before any detail. */
export function Answer({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  return (
    <section className={`rounded-lg border p-5 ${TONES[tone]}`}>
      <p className="font-display text-xl font-semibold text-white md:text-2xl">{title}</p>
      <div className="mt-2 max-w-2xl space-y-2 text-[15px] leading-relaxed text-slate-200">{children}</div>
    </section>
  );
}

/** One fact: a number, then what it means. */
export function Fact({ label, value, info, children }: { label: string; value: string; info?: ReactNode; children?: ReactNode }) {
  return (
    <div className="gap-6 py-4 md:grid md:grid-cols-[13rem_1fr]">
      <dt className="flex items-center gap-2 text-sm text-slate-400 md:self-start md:pt-1">{label}{info}</dt>
      <dd className="mt-1 md:mt-0">
        <div className="font-display text-lg font-semibold text-white">{value}</div>
        {children && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-slate-300">{children}</p>}
      </dd>
    </div>
  );
}

export function ShareButton({ title }: { title: string }) {
  const [done, setDone] = useState("");
  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ title, url });
      else { await navigator.clipboard.writeText(url); setDone("Link copied"); }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setDone(`Copy this link: ${url}`);
    }
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <button type="button" onClick={share} className="rounded-md border border-cyan-400/50 bg-cyan-400/15 px-4 py-2 text-sm font-medium text-cyan-100 hover:bg-cyan-400/25">Share this page</button>
      <span role="status" className="text-sm text-slate-300">{done}</span>
    </span>
  );
}

/** The next few times this star should dim, in the visitor's own time zone. */
export function NextDips({ row }: { row: ExoRow }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  const [ra, dec, t0, t0Err, period, periodErr, dur] = [row[4], row[5], row[7], row[8], row[9], row[10], row[11]];
  if (!period || !t0 || ra === null || dec === null) return <p className="text-sm text-slate-300">Only one dip has been seen so far, so nobody knows when the next one comes.</p>;
  if (now === null) return <p className="text-sm text-slate-400">Working out the times</p>;
  const n = Math.ceil((now / 86_400_000 + 2440587.5 - t0) / period);
  const sigma = 24 * Math.hypot(t0Err ?? 0, n * (periodErr ?? 0));
  if (sigma > 12 || sigma > period * 6) return <p className="text-sm text-slate-300">The timing has drifted too far to predict the next dip. It needs fresh observations.</p>;
  const when = (k: number) => new Date(fromJd(bjdToUtcJd(t0 + (n + k) * period, ra, dec)))
    .toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return (
    <div className="text-sm text-slate-300">
      <ul className="space-y-1.5 text-white">{[0, 1, 2].map((k) => <li key={k} className="tabular-nums">{when(k)}</li>)}</ul>
      <p className="mt-3 leading-relaxed">
        Middle of the dip, in your local time, give or take {sigma < 1 ? `${Math.max(1, Math.round(sigma * 60))} minutes` : `${sigma.toFixed(1)} hours`}.
        {dur ? ` Each dip lasts about ${dur.toFixed(1)} hours.` : ""} It may be daytime where you are, or the star may be below the horizon.
      </p>
    </div>
  );
}
