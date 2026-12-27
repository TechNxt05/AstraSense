import type { Metadata } from "next";
import { Info, Th } from "@/components/ledger/info";
import { Reliability } from "@/components/ledger/reliability";
import { PageHeader, Panel, td } from "@/components/ledger/ui";
import { day, num, pct } from "@/lib/ledger/format";
import { getScoreboard } from "@/lib/ledger/server";
import type { Comparison, ScoreSummary, TargetId } from "@/lib/ledger/types";

export const metadata: Metadata = { title: "Scoreboard | ASTRA-SENSE" };

const TARGETS: Array<{ id: TargetId; name: string }> = [
  { id: "flare_m", name: "M-class flare tomorrow" },
  { id: "flare_x", name: "X-class flare tomorrow" },
  { id: "storm", name: "Geomagnetic storm tomorrow" },
  { id: "clearance", name: "Asteroid cleared in 30 days" },
  { id: "planet", name: "Candidate is a real planet" },
];
const REF: Record<string, string> = {
  noaa: "NOAA", climatology: "past-year average", persistence: "same as today", base_rate: "average rate",
};

function verdict(c: Comparison): string {
  if (c.skill === undefined) return "no difference yet";
  const size = `${Math.abs(c.skill * 100).toFixed(0)}% ${c.skill >= 0 ? "less" : "more"} error`;
  if (!c.ci) return `${size}, too early to judge`;
  if (c.ci[0] > 0) return `${size}, a clear win`;
  if (c.ci[1] < 0) return `${size}, a clear loss`;
  return `${size}, could be luck`;
}

function Versus({ s }: { s: ScoreSummary }) {
  const rows = Object.entries(s.vs ?? {});
  if (!rows.length) return <span className="text-slate-400">Waiting for the first answer</span>;
  return (
    <ul className="space-y-0.5">
      {rows.map(([k, c]) => (
        <li key={k}><span className="text-slate-400">vs {REF[k] ?? k}: </span>{verdict(c)}</li>
      ))}
    </ul>
  );
}

function ScoreTable({ get }: { get: (id: TargetId) => ScoreSummary }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead className="border-b border-space-700">
          <tr><Th>Question</Th><Th info="answered">Answered</Th><Th>Happened</Th><Th info="brier">Brier error</Th><Th info="compared">Compared with</Th></tr>
        </thead>
        <tbody className="divide-y divide-space-800 align-top">
          {TARGETS.map(({ id, name }) => {
            const s = get(id);
            return (
              <tr key={id}>
                <td className={`${td} font-medium text-white`}><span className="inline-flex items-center gap-2">{name}<Info id={id} /></span></td>
                <td className={td}>{num(s.n)}</td>
                <td className={td}>{num(s.events)}</td>
                <td className={td}>{s.brier?.toFixed(4) ?? "–"}</td>
                <td className={td}><Versus s={s} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function ScoreboardPage() {
  const b = await getScoreboard();
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="Scoreboard">
        <p>
          This is our report card. &quot;Brier error&quot; is a penalty for being wrong, so lower is better. We don&apos;t call a
          result until at least {b.min_n} predictions have been answered.
        </p>
      </PageHeader>

      <Panel title="Live score" info={<Info id="live" />} note="Only predictions sealed before the answer existed. Solar questions are answered daily, planets when astronomers publish a verdict, asteroids after each 30-day window closes.">
        <ScoreTable get={(id) => b.live[id]} />
      </Panel>

      <Panel title="Latest answers">
        {b.recent.length === 0 ? (
          <p className="text-sm text-slate-400">No answers yet. The first solar predictions resolve a day or two after they are sealed.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-space-700"><tr><Th>Prediction</Th><Th info="probability">We said</Th><Th>Result</Th><Th>Evidence</Th></tr></thead>
              <tbody className="divide-y divide-space-800">
                {b.recent.map((r) => (
                  <tr key={r.round_id + r.id}>
                    <td className={td}>
                      {r.stream === "space_weather" ? `${TARGETS.find((t) => t.id === r.id)?.name.replace(" tomorrow", "")}, ${day(r.date ?? r.round_id, false)}`
                        : r.stream === "asteroids" ? `${r.id} cleared` : `TOI-${r.id} is a planet`}
                    </td>
                    <td className={td}>{pct(r.p)}</td>
                    <td className={td}>{r.y ? "Yes" : "No"}</td>
                    <td className={`${td} text-slate-400`}>{r.evidence}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Backtest, not live" info={<Info id="backtest" />} note="How each model did on past years kept out of its training. Backtests are easier than real forecasting, and neighbouring days resemble each other, so treat this as a promise and the live score as the proof.">
        <ScoreTable get={(id) => b.models[id].backtest} />
        <div className="mt-8 flex items-center gap-2"><h3 className="font-medium text-white">Were the odds honest?</h3><Info id="calibration" /></div>
        <div className="mt-4 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
          {TARGETS.map(({ id, name }) => (
            <div key={id}>
              <h4 className="mb-2 text-sm text-slate-300">{name}</h4>
              <Reliability data={b.models[id].backtest} label={name} />
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="The models" info={<Info id="versions" />}>
        <dl className="space-y-5">
          {TARGETS.map(({ id, name }) => {
            const m = b.models[id];
            return (
              <div key={id} className="max-w-3xl text-sm">
                <dt className="font-medium text-white">{name}</dt>
                <dd className="mt-1 text-slate-300">
                  {m.type === "logistic" ? "Logistic regression" : "Gradient-boosted trees"} with {m.features.length} inputs. Trained on: {m.trained_on}. {m.notes}
                  <span className="mt-1 block font-mono text-xs text-slate-400">{m.version}</span>
                </dd>
              </div>
            );
          })}
        </dl>
      </Panel>
    </div>
  );
}
