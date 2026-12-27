"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type PointerEvent } from "react";
import { Info } from "./info";
import { Panel, control, td, th } from "./ui";
import { SERIES } from "./odds";

interface Totals {
  model: string; events: number; caught: number; alarms: number;
  recall: number; precision: number; f1: number; false_alarm_rate: number;
}
export interface TelemetryData {
  names: Record<string, string>;
  epochs: number;
  totals: Totals[];
  per_channel: Array<{ channel: string; model: string; caught: number; false_points: number; normal_points: number }>;
  channels: Record<string, { mission: string; step: number; value: number[]; anomalies: Array<[number, number]>; score: Record<string, number[]> }>;
}

/** The file only exists after notebook 05 has been run, so a 404 simply means "no results yet". */
export function useTelemetryResults() {
  return useQuery({
    queryKey: ["telemetry-results"],
    queryFn: async () => {
      const res = await fetch("/data/spacecraft.json");
      return res.ok ? ((await res.json()) as TelemetryData) : null;
    },
    staleTime: Infinity,
  });
}

const W = 900, H = 130, L = 44;

function Trace({ values, anomalies, step, color, limit, at, onAt, label }: {
  values: number[]; anomalies: Array<[number, number]>; step: number; color: string; limit?: number;
  at: number | null; onAt: (i: number | null) => void; label: string;
}) {
  const lo = Math.min(...values, 0), hi = Math.max(...values, limit ? limit * 1.2 : lo + 1e-6);
  const x = (i: number) => L + (i / Math.max(values.length - 1, 1)) * (W - L);
  const y = (v: number) => 6 + (1 - (v - lo) / (hi - lo)) * (H - 12);
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const f = (((e.clientX - box.left) / box.width) * W - L) / (W - L);
    onAt(Math.max(0, Math.min(values.length - 1, Math.round(f * (values.length - 1)))));
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label} onPointerMove={move} onPointerLeave={() => onAt(null)}>
      {anomalies.map(([a, b]) => (
        <rect key={a} x={x(a / step)} width={Math.max(x(b / step) - x(a / step), 2)} y={0} height={H} fill="#EF4444" opacity={0.22} />
      ))}
      {[lo, hi].map((v) => <text key={v} x={L - 6} y={y(v) + 4} textAnchor="end" className="fill-slate-400 text-[11px]">{v.toFixed(1)}</text>)}
      {limit !== undefined && <line x1={L} x2={W} y1={y(limit)} y2={y(limit)} stroke={SERIES.average} strokeWidth={1.5} strokeDasharray="6 4" />}
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      {at !== null && <line x1={x(at)} x2={x(at)} y1={0} y2={H} stroke="#94A3B8" />}
    </svg>
  );
}

export function TelemetryResults({ data, channel, onChannel }: { data: TelemetryData; channel: string; onChannel: (c: string) => void }) {
  const best = [...data.totals].sort((a, b) => b.f1 - a.f1)[0].model;
  const [model, setModel] = useState(best);
  const [at, setAt] = useState<number | null>(null);
  const id = data.channels[channel] ? channel : Object.keys(data.channels)[0];
  const c = data.channels[id];
  const score = c.score[model];
  // An alarm that is on nearly all the time "catches" everything by accident.
  const stuck = data.per_channel.filter((r) => r.caught > 0 && r.false_points > 0.9 * r.normal_points);
  const stuckChannels = [...new Set(stuck.map((r) => r.channel))];
  const top = data.totals.find((t) => t.model === best)!;
  const percent = (v: number) => `${(v * 100).toFixed(1)}%`;
  return (
    <div className="space-y-6">
      <Panel title="Which detector works best?" info={<Info id="detector_scores" />} note={`Same threshold rule for all, channels tested: ${Object.keys(data.channels).length}. Precision is the share of alarms that were real.`}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-space-700"><tr>{["Detector", "Anomalies caught", "Alarms raised", "Precision", "F1", "Normal data flagged"].map((h) => <th key={h} className={th}>{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-space-800">
              {data.totals.map((t) => (
                <tr key={t.model}>
                  <td className={`${td} font-medium text-white`}>{data.names[t.model]}</td>
                  <td className={td}>{t.caught} of {t.events}</td><td className={td}>{t.alarms}</td>
                  <td className={td}>{percent(t.precision)}</td><td className={td}>{t.f1.toFixed(2)}</td><td className={td}>{percent(t.false_alarm_rate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 max-w-3xl space-y-2 text-sm leading-relaxed text-slate-300">
          <p>
            <strong className="text-white">Our reading: </strong>{data.names[best]} has the highest F1, but it also flags {percent(top.false_alarm_rate)} of
            normal data. With only {top.events} real anomalies here, small gaps between detectors could be luck.
          </p>
          {stuck.length > 0 && (
            <p>
              On {stuckChannels.join(" and ")}, some detectors kept their alarm on for over 90% of normal data. They get credit for {stuck.length} catches that
              way, like a smoke alarm that never stops ringing, so don&apos;t count those as real skill.
            </p>
          )}
        </div>
      </Panel>
      <Panel title={`Channel ${id}, ${c.mission}`} info={<Info id="telemetry" />} note="Red bands are anomalies labelled by NASA. A score above the dashed line (1.0) is an alarm.">
        <div className="mb-4 flex flex-wrap gap-3">
          <select className={control} aria-label="Channel" value={id} onChange={(e) => onChannel(e.target.value)}>
            {Object.keys(data.channels).map((k) => <option key={k}>{k}</option>)}
          </select>
          <select className={control} aria-label="Detector" value={model} onChange={(e) => setModel(e.target.value)}>
            {Object.entries(data.names).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <h3 className="mb-1 text-sm text-slate-300">Telemetry (scaled)</h3>
        <Trace values={c.value} anomalies={c.anomalies} step={c.step} color={SERIES.ours} at={at} onAt={setAt} label={`Telemetry for ${id}`} />
        <h3 className="mb-1 mt-4 text-sm text-slate-300">{data.names[model]} score</h3>
        <Trace values={score} anomalies={c.anomalies} step={c.step} color={SERIES.noaa} limit={1} at={at} onAt={setAt} label={`${data.names[model]} score for ${id}`} />
        <p className="mt-2 min-h-5 text-sm text-slate-300">
          {at !== null && <>Step {(at * c.step).toLocaleString("en-US")}: telemetry <strong>{c.value[at]?.toFixed(2)}</strong>, score <strong>{score[at]?.toFixed(2)}</strong></>}
        </p>
      </Panel>
    </div>
  );
}
