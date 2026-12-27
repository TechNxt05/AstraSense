import type { Metadata } from "next";
import Link from "next/link";
import { HundredDays, PenaltyGame } from "@/components/ledger/demos";
import { PageHeader, Panel } from "@/components/ledger/ui";
import { CHAPTERS, EXPLAIN } from "@/lib/explain";
import { getSpaceWeather } from "@/lib/ledger/server";

export const metadata: Metadata = {
  title: "Start here | ASTRA-SENSE",
  description: "What this site does and what every word on it means, explained from zero.",
};

const link = "font-medium text-cyan-300 underline underline-offset-4 hover:text-cyan-200";

const STEPS = [
  ["We guess", "Every night a small AI looks at fresh NASA and NOAA data and says how likely something is. For example: \"6% chance of a strong solar flare tomorrow\"."],
  ["We lock it", "The guess gets a digital seal and is published at once. After that, any change would be visible to everyone."],
  ["Reality answers", "Tomorrow comes. NOAA reports whether the flare happened. NASA clears an asteroid. Astronomers confirm a planet."],
  ["We get marked", "The site compares the guess with the answer and updates the Scoreboard by itself, including when we were wrong."],
];

const USES = [
  ["You are curious", "See what the Sun, asteroids and distant planets are up to, without the hype.", "/", "See tonight's predictions"],
  ["You saw a scary asteroid headline", "Look up its name. See its real size, NASA's real odds, and how likely it is to be cleared soon.", "/asteroid-tracker", "Look up an asteroid"],
  ["You own a telescope", "Get a list for your city of possible planets you could help confirm tonight.", "/observe", "Find a target"],
  ["You use radio, GPS or drones", "Check whether tomorrow looks calm or stormy. For safety decisions, always use official alerts.", "/space-weather", "Check space weather"],
  ["You study or teach AI", "Watch a real, unfiltered test of machine predictions, with every success and failure on record.", "/scoreboard", "Open the Scoreboard"],
];

export default async function LearnPage() {
  const { rounds } = await getSpaceWeather();
  const flare = rounds[rounds.length - 1]?.q.find((q) => q.id === "flare_m")?.p ?? 0.06;
  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <PageHeader title="Start here: the whole site in plain words">
        <p>
          You don&apos;t need any science background. In one line: <strong className="text-white">an AI makes guesses about space, locks them so it can&apos;t
          cheat, and gets marked when the real answer arrives.</strong>
        </p>
      </PageHeader>

      <Panel title="How it works">
        <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <span className="font-display text-2xl font-semibold text-cyan-300">{i + 1}</span>
              <h3 className="mt-1 font-medium text-white">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">{text}</p>
            </li>
          ))}
        </ol>
      </Panel>

      <Panel title="What is it useful for?">
        <ul className="divide-y divide-space-700">
          {USES.map(([who, what, href, label]) => (
            <li key={who} className="grid gap-x-6 gap-y-1 py-3 text-sm md:grid-cols-[14rem_1fr_auto] md:items-baseline">
              <span className="font-medium text-white">{who}</span>
              <span className="leading-relaxed text-slate-300">{what}</span>
              <Link href={href} className={link}>{label}</Link>
            </li>
          ))}
        </ul>
      </Panel>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title="Try it: what does a percentage mean?" note="It starts at our latest forecast for an M-class flare. Drag to change it.">
          <HundredDays start={flare} />
        </Panel>
        <Panel title="Try it: how a guess gets marked" note="A smaller penalty is better. Try being very sure.">
          <PenaltyGame />
        </Panel>
      </div>

      <nav aria-label="Topics" className="flex flex-wrap gap-2">
        {CHAPTERS.map((c) => (
          <a key={c.id} href={`#${c.id}`} className="rounded-md border border-space-600 bg-space-850 px-3 py-2 text-sm text-slate-200 hover:border-cyan-400">{c.title}</a>
        ))}
      </nav>

      {CHAPTERS.map((c) => (
        <section key={c.id} id={c.id} className="scroll-mt-20">
          <h2 className="font-display text-xl font-semibold text-white">{c.title}</h2>
          <p className="mt-1 text-sm text-slate-400">{c.intro}</p>
          <dl className="mt-4 divide-y divide-space-700 rounded-lg border border-space-700 bg-space-900/90 px-4 md:px-5">
            {c.items.map((id) => (
              <div key={id} id={id} className="scroll-mt-20 gap-6 py-4 target:-mx-4 target:bg-cyan-400/10 target:px-4 md:grid md:grid-cols-[12rem_1fr] md:target:-mx-5 md:target:px-5">
                <dt className="font-medium text-white">{EXPLAIN[id].title}</dt>
                <dd className="mt-1 max-w-2xl text-[15px] leading-relaxed text-slate-300 md:mt-0">
                  <p>{EXPLAIN[id].what}</p>
                  <p className="mt-2"><strong className="font-semibold text-white">Why it matters: </strong>{EXPLAIN[id].why}</p>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      <Panel title="What this site is not">
        <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
          It isn&apos;t an official warning service, and it isn&apos;t run by NASA or NOAA. The AI will be wrong sometimes, and that is part of the
          experiment. If something important depends on space weather, use the <a className={link} href="https://www.swpc.noaa.gov/">official NOAA alerts</a>.
        </p>
      </Panel>
    </div>
  );
}
