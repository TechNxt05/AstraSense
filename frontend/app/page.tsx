import Link from "next/link";
import { Info } from "@/components/ledger/info";
import { WorldsTeaser } from "@/components/ledger/worlds-teaser";
import { Lookup } from "@/components/ledger/lookup";
import { OddsLegend, OddsTrack } from "@/components/ledger/odds";
import { PageHeader, Panel, Stat } from "@/components/ledger/ui";
import { asteroidHref, asteroidName } from "@/lib/objects";
import { inWords, outOf } from "@/lib/explain";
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
        <p className="mt-2"><Link href="/learn" className={link}>New to this? Start here</Link>, no science background needed.</p>
      </PageHeader>

      <div className="grid grid-cols-2 gap-6 border-y border-space-700 py-5 sm:grid-cols-4">
        <Stat label="Predictions sealed" value={num(total)} info={<Info id="prediction" />} />
        <Stat label="Answered so far" value={num(status.resolved)} info={<Info id="answered" />} />
        <Stat label="Running since" value={status.first_round ? day(status.first_round, false) : "Not yet"} />
        <Stat label="Ledger check" value={status.ledger_ok ? "Intact" : "Broken"} info={<Info id="ledger" />} />
      </div>

      <WorldsTeaser />
      <div className="grid gap-4 md:grid-cols-2">
        {[["/sky", "What is that in the sky?", "Point your phone at any star or planet and find out. On a computer, drag and zoom."],
          ["/solar-system", "Where are the risky asteroids?", "Watch every one on NASA's list move around the Sun, next to Earth."]].map(([href, title, text]) => (
          <Link key={href} href={href} className="rounded-lg border border-space-700 bg-space-900/90 p-4 hover:border-cyan-400 md:p-5">
            <span className="block font-display text-lg font-semibold text-white">{title}</span>
            <span className="mt-1 block text-sm leading-relaxed text-slate-300">{text}</span>
          </Link>
        ))}
      </div>

      <Panel title="Look something up" note="Saw an asteroid in the news? Curious about a possible planet? Get a plain answer.">
        <Lookup />
      </Panel>

      {latest && (
        <Panel title={`The Sun and Earth on ${day(latest.date)} (UTC)`} info={<Info id="space_weather" />} note={`Sealed ${utc(latest.issued_at)}.`}>
          <OddsLegend />
          <div className="mt-5 grid gap-8 md:grid-cols-3">
            {latest.q.map((q) => (
              <div key={q.id} className="flex flex-col">
                <div className="flex items-start gap-2 md:min-h-[3.75rem]">
                  <h3 className="text-sm leading-snug text-slate-200">{space.questions[q.id]}</h3>
                  <Info id={q.id} />
                </div>
                <div className="mb-3 mt-1 flex items-baseline gap-3">
                  <span className="font-display text-4xl font-semibold text-white">{pct(q.p)}</span>
                  <span className="text-sm text-slate-400">NOAA {q.ref.noaa === null ? "n/a" : pct(q.ref.noaa)}</span>
                </div>
                <p className="mb-2 text-sm text-slate-300">{inWords(q.p)}: {outOf(q.p)} days like this.</p>
                <OddsTrack ours={q.p} noaa={q.ref.noaa} average={q.ref.climatology} />
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Asteroids we expect NASA to clear next" info={<Info id="clearance" />}
          note={`Chance of leaving the Sentry risk list by ${day(asteroids.horizon_end)}. An average object has ${pct(asteroids.base_rate)}.`}>
          <ol className="divide-y divide-space-700">
            {asteroids.rows.slice(0, 6).map(([des, p, , , diameter]) => (
              <li key={des} className="flex items-center justify-between gap-4 py-2.5 text-sm">
                <Link prefetch={false} href={asteroidHref(des)} className="font-medium text-cyan-300 hover:underline">{asteroidName(des)}</Link>
                <span className="ml-auto text-slate-400">{diameter ? `about ${Math.round(diameter)} m` : ""}</span>
                <span className="w-16 text-right tabular-nums text-slate-100">{p === null ? "–" : pct(p)}</span>
              </li>
            ))}
          </ol>
          <Link href="/asteroid-tracker" className={`${link} mt-4 inline-block text-sm`}>See all {num(asteroids.rows.length)} objects</Link>
        </Panel>

        <Panel title="Have a telescope? Help settle a planet" info={<Info id="candidate" />}
          note={`${num(status.open_planets)} candidate planets from NASA's TESS mission have no verdict yet. Pick your city and see which ones pass in front of their star tonight.`}>
          <Link href="/observe" className="inline-flex rounded-md bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-space-950 hover:bg-cyan-300">
            Find a target for tonight
          </Link>
          <p className="mt-5 text-sm text-slate-400">
            In a practice test on {board.models.planet.backtest.n} candidates it had never seen, we showed our AI one real planet and one false
            alarm at a time. It gave the real planet the higher score {Math.round((board.models.planet.backtest.auc ?? 0.5) * 100)} times out of 100. The{" "}
            <Link href="/scoreboard" className={link}>live score</Link> is what counts.
          </p>
        </Panel>
      </div>
    </div>
  );
}
