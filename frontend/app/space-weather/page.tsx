import type { Metadata } from "next";
import { Info, Th } from "@/components/ledger/info";
import { SunNow } from "@/components/ledger/visuals";
import { OddsLegend, OddsTrack } from "@/components/ledger/odds";
import { PageHeader, Panel, td } from "@/components/ledger/ui";
import { inWords, outOf } from "@/lib/explain";
import { day, pct, utc } from "@/lib/ledger/format";
import { getSpaceWeather } from "@/lib/ledger/server";
import type { SpacePrediction } from "@/lib/ledger/types";

export const metadata: Metadata = { title: "Space weather | ASTRA-SENSE" };

function Cell({ q }: { q: SpacePrediction }) {
  return (
    <td className={td}>
      {pct(q.p)} <span className="text-slate-400">/ {q.ref.noaa === null ? "n/a" : pct(q.ref.noaa)}</span>
      <span className="ml-3 inline-block w-14" title={q.evidence ?? undefined}>{q.y === null ? <span className="text-slate-400">open</span> : q.y ? "yes" : "no"}</span>
    </td>
  );
}

export default async function SpaceWeatherPage() {
  const { questions, rounds } = await getSpaceWeather();
  const latest = rounds[rounds.length - 1];
  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="Space weather">
        <p>
          Strong flares black out HF radio on the day side of Earth. Geomagnetic storms disturb GPS, power grids and
          satellites, and light up auroras. Each night we forecast the next UTC day, side by side with NOAA.
        </p>
      </PageHeader>
      {latest && (
        <Panel title={`Forecast for ${day(latest.date)}`} info={<Info id="utc" />} note={`Sealed ${utc(latest.issued_at)}.`}>
          <OddsLegend />
          <div className="mt-4 divide-y divide-space-700">
            {latest.q.map((q) => (
              <div key={q.id} className="grid items-center gap-x-8 gap-y-2 py-4 md:grid-cols-[1fr_5rem_1fr]">
                <div>
                  <div className="flex items-start gap-2"><h3 className="text-sm text-slate-200">{questions[q.id]}</h3><Info id={q.id} /></div>
                  <p className="mt-1 text-sm text-slate-400">{inWords(q.p)}: {outOf(q.p)} days like this.</p>
                </div>
                <span className="font-display text-2xl font-semibold text-white">{pct(q.p)}</span>
                <OddsTrack ours={q.p} noaa={q.ref.noaa} average={q.ref.climatology} />
              </div>
            ))}
          </div>
        </Panel>
      )}
      <Panel title="The Sun right now" info={<Info id="sun_photo" />}><SunNow /></Panel>
      <Panel title="Every forecast so far" info={<Info id="probability" />} note="Our odds / NOAA's odds, then what really happened. Open means the answer isn't in yet.">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-space-700"><tr><Th info="utc">Day (UTC)</Th><Th info="flare_m">M-class flare</Th><Th info="flare_x">X-class flare</Th><Th info="storm">Geomagnetic storm</Th></tr></thead>
            <tbody className="divide-y divide-space-800">
              {[...rounds].reverse().map((r) => (
                <tr key={r.round_id}>
                  <td className={td}>{day(r.date)}</td>
                  {(["flare_m", "flare_x", "storm"] as const).map((id) => {
                    const q = r.q.find((v) => v.id === id);
                    return q ? <Cell key={id} q={q} /> : <td key={id} className={td}>–</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Is the NOAA comparison fair?" info={<Info id="noaa" />}>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
          Not perfectly. We normally run around 21:00 UTC and use the newest NOAA bulletin at that moment, which was written
          hours earlier, so we know slightly more about the day. NOAA publishes M-class and X-class odds separately; we combine
          them into &quot;M-class or stronger&quot;. Its storm odds are the sum of its minor, moderate and severe storm
          chances. Our models see no solar-wind data and no images of the Sun, which NOAA&apos;s forecasters do.
        </p>
      </Panel>
    </div>
  );
}
