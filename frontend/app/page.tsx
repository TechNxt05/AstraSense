import Link from "next/link";
import { OddsLegend, OddsTrack } from "@/components/ledger/odds";
import { PageHeader, Panel, Stat } from "@/components/ledger/ui";
import { day, num, pct, utc } from "@/lib/ledger/format";
import { getAsteroids, getScoreboard, getSpaceWeather, getStatus } from "@/lib/ledger/server";

const link = "font-medium text-cyan-300 underline underline-offset-4 hover:text-cyan-200";

export default async function TonightPage() {
  const [status, space, asteroids, board] = await Promise.all([getStatus(), getSpaceWeather(), getAsteroids(), getScoreboard()]);
  const latest = space.rounds[space.rounds.length - 1];
  const total = status.sealed.space_weather + status.sealed.asteroids + status.sealed.exoplanets;

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="AI that bets on space, and gets graded by reality">
        <p>
          Every night our models publish predictions nobody can answer yet, sealed so they can&apos;t be edited later.
          When NASA and NOAA publish the answers, we score ourselves here, misses included.
        </p>
      </PageHeader>

      <div className="grid grid-cols-2 gap-6 border-y border-space-700 py-5 sm:grid-cols-4">
        <Stat label="Predictions sealed" value={num(total)} />
        <Stat label="Answered so far" value={num(status.resolved)} />
        <Stat label="Running since" value={status.first_round ? day(status.first_round, false) : "Not yet"} />
        <Stat label="Ledger check" value={status.ledger_ok ? "Intact" : "Broken"} />
      </div>

      {latest && (
        <Panel title={`The Sun and Earth on ${day(latest.date)} (UTC)`} note={`Sealed ${utc(latest.issued_at)}.`}>
          <OddsLegend />
          <div className="mt-5 grid gap-8 md:grid-cols-3">
            {latest.q.map((q) => (
              <div key={q.id} className="flex flex-col">
                <h3 className="text-sm leading-snug text-slate-200 md:min-h-[3.75rem]">{space.questions[q.id]}</h3>
                <div className="mb-3 mt-1 flex items-baseline gap-3">
                  <span className="font-display text-4xl font-semibold text-white">{pct(q.p)}</span>
                  <span className="text-sm text-slate-400">NOAA {q.ref.noaa === null ? "n/a" : pct(q.ref.noaa)}</span>
                </div>
                <OddsTrack ours={q.p} noaa={q.ref.noaa} average={q.ref.climatology} />
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Asteroids we expect NASA to clear next"
          note={`Chance of leaving the Sentry risk list by ${day(asteroids.horizon_end)}. An average object has ${pct(asteroids.base_rate)}.`}>
          <ol className="divide-y divide-space-700">
            {asteroids.rows.slice(0, 6).map(([des, p, , , diameter]) => (
              <li key={des} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <span className="font-medium text-white">{des}</span>
                <span className="ml-auto text-slate-400">{diameter ? `about ${Math.round(diameter)} m` : ""}</span>
                <span className="w-16 text-right tabular-nums text-slate-100">{pct(p)}</span>
              </li>
            ))}
          </ol>
          <Link href="/asteroid-tracker" className={`${link} mt-4 inline-block text-sm`}>See all {num(asteroids.rows.length)} objects</Link>
        </Panel>

        <Panel title="Have a telescope? Help settle a planet"
          note={`${num(status.open_planets)} candidate planets from NASA's TESS mission have no verdict yet. Pick your city and see which ones pass in front of their star tonight.`}>
          <Link href="/observe" className="inline-flex rounded-md bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-space-950 hover:bg-cyan-300">
            Find a target for tonight
          </Link>
          <p className="mt-5 text-sm text-slate-400">
            Our planet model separated real planets from false alarms with an AUC of {board.models.planet.backtest.auc?.toFixed(2)} on{" "}
            {board.models.planet.backtest.n} candidates it had never seen. That is a backtest; the{" "}
            <Link href="/scoreboard" className={link}>live score</Link> is what counts.
          </p>
        </Panel>
      </div>
    </div>
  );
}
