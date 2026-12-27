import { Info } from "./info";
import { pct } from "@/lib/ledger/format";

export const SERIES = { ours: "#0EA5C4", noaa: "#D97706", average: "#94A3B8" };

/** One probability on a 0-100% track, with NOAA and the long-run average for comparison. */
export function OddsTrack({ ours, noaa, average }: { ours: number; noaa: number | null; average: number }) {
  const at = (p: number) => `${Math.min(Math.max(p, 0.006), 0.994) * 100}%`;
  return (
    <div>
      <div
        className="relative h-8"
        role="img"
        aria-label={`Us ${pct(ours)}, NOAA ${noaa === null ? "not available" : pct(noaa)}, one-year average ${pct(average)}`}
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-space-600" />
        {[0, 0.5, 1].map((x) => (
          <div key={x} className="absolute top-1/2 h-2 w-px -translate-y-1/2 bg-space-600" style={{ left: `${x * 100}%` }} />
        ))}
        <div className="absolute top-1 h-6 w-0.5 -translate-x-1/2" style={{ left: at(average), background: SERIES.average }} />
        {noaa !== null && (
          <div
            className="absolute top-[78%] h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 ring-2 ring-space-900"
            style={{ left: at(noaa), background: SERIES.noaa }}
          />
        )}
        <div
          className="absolute top-[24%] h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-space-900"
          style={{ left: at(ours), background: SERIES.ours }}
        />
      </div>
      <div className="flex justify-between text-xs text-slate-500">
        <span>0%</span><span>50%</span><span>100%</span>
      </div>
    </div>
  );
}

export function OddsLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-300">
      <li className="flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ background: SERIES.ours }} />Our model<Info id="ai_model" /></li>
      <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rotate-45" style={{ background: SERIES.noaa }} />NOAA forecast<Info id="noaa" /></li>
      <li className="flex items-center gap-2"><span className="h-3.5 w-0.5" style={{ background: SERIES.average }} />Past-year average<Info id="average" /></li>
    </ul>
  );
}
