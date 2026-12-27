import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Info } from "@/components/ledger/info";
import { Answer, Fact, ShareButton } from "@/components/ledger/object-page";
import { OrbitFigure } from "@/components/ledger/solar-explorer";
import { SizeLineup } from "@/components/ledger/visuals";
import { PageHeader, Panel } from "@/components/ledger/ui";
import { inWords, outOf } from "@/lib/explain";
import { asteroids, findAsteroid, orbits } from "@/lib/ledger/objects-server";
import { day, num, oneIn, pct } from "@/lib/ledger/format";
import type { OrbitRow } from "@/lib/orbit";
import { NAMES, asteroidHref, asteroidName, danger, sizeStory } from "@/lib/objects";

type Props = { params: Promise<{ id: string }> };
const link = "font-medium text-cyan-300 underline underline-offset-4 hover:text-cyan-200";
const slugOf = (des: string) => asteroidHref(des).split("/").pop()!;

/** Build the ones people are likeliest to open. The rest are made on first visit and then kept. */
export async function generateStaticParams() {
  const a = await asteroids();
  return [...Object.keys(NAMES), "2024 YR4", ...a.new.map((r) => r[0]), ...a.rows.slice(0, 10).map((r) => r[0])].map((d) => ({ id: slugOf(d) }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const hit = await findAsteroid(decodeURIComponent((await params).id));
  if (!hit) return { title: "Asteroid not found | ASTRA-SENSE" };
  const title = `Is asteroid ${asteroidName(hit.des)} dangerous?`;
  const description = hit.removed
    ? `No. NASA removed it from its impact risk list on ${day(hit.removed[1])}.`
    : `${danger(hit.row![6]).short}. See its size, NASA's odds and what they mean in plain words.`;
  return { title: `${title} | ASTRA-SENSE`, description, alternates: { canonical: asteroidHref(hit.des) }, openGraph: { title, description, url: asteroidHref(hit.des), siteName: "ASTRA-SENSE", type: "article" } };
}

export default async function AsteroidObjectPage({ params }: Props) {
  const hit = await findAsteroid(decodeURIComponent((await params).id));
  if (!hit) notFound();
  const { des, row, removed, data } = hit;
  const name = asteroidName(des);
  const title = `Is asteroid ${name} dangerous?`;
  const found = (await orbits()).rows.find((r) => r[0] === des);
  const path = found && ([...found.slice(0, 8), row?.[6] ?? null, row?.[4] ?? null] as unknown as OrbitRow);
  const more = (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <ShareButton title={title} />
      <Link href="/asteroid-tracker" className={`${link} text-sm`}>See all risky asteroids</Link>
      <a className={`${link} text-sm`} href={removed ? "https://cneos.jpl.nasa.gov/sentry/removed.html" : `https://cneos.jpl.nasa.gov/sentry/details.html#?des=${encodeURIComponent(des)}`}>Check NASA&apos;s page</a>
    </div>
  );

  if (removed || !row) {
    const [, date, p] = removed!;
    return (
      <div className="mx-auto max-w-4xl space-y-8">
        <PageHeader title={title}><p>The short answer first, then why.</p></PageHeader>
        <Answer tone="calm" title="No. NASA has cleared it.">
          <p>NASA took {name} off its impact risk list on {day(date)}.</p>
        </Answer>
        <Panel title="What does cleared mean?" info={<Info id="clearance" />}>
          <div className="max-w-2xl space-y-3 text-[15px] leading-relaxed text-slate-300">
            <p>When an asteroid is first found, its path is blurry, so a few of the possible paths may touch Earth. New measurements sharpen the path. Once none of the possible paths hit Earth in about the next 100 years, NASA removes it from the list.</p>
            <p>It can still fly past us. It just isn&apos;t expected to hit.</p>
            {p !== null && <p>Before that happened, our sealed prediction gave it a {pct(p)} chance of being cleared within 30 days.</p>}
          </div>
        </Panel>
      {path && (
        <Panel title="Its path around the Sun" info={<Info id="solar_map" />} note="Where it is today. The blue ring is Earth's path. Drag to turn it.">
          <OrbitFigure row={path} name={NAMES[des] ?? des} />
          <p className="mt-3 text-sm leading-relaxed text-slate-300">Paths that look like they cross usually pass above or below each other. {removed ? "" : <Link href="/solar-system" className={link}>See all the risky asteroids moving together</Link>}</p>
        </Panel>
      )}
        {more}
      </div>
    );
  }

  const [, p, , , size, impact, palermo, lastObs, years] = row;
  const verdict = danger(palermo);
  const lone = years.split("-")[0] === years.split("-")[1];
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader title={title}><p>The short answer first, then the numbers behind it. Tap any <span className="font-serif italic">i</span> for more help.</p></PageHeader>
      <Answer tone={verdict.tone} title={`${verdict.short}.`}>
        <p>{verdict.text}</p>
        {impact !== null && impact > 0 && <p>By NASA&apos;s numbers, the chance that it <strong>misses</strong> Earth is {impact < 1e-5 ? "more than 99.999%" : `${((1 - impact) * 100).toFixed(impact < 1e-3 ? 3 : 2)}%`}.</p>}
      </Answer>
      <Panel title="The numbers, explained">
        <dl className="divide-y divide-space-700">
          <Fact label="Chance of impact" info={<Info id="impact_chance" />} value={impact ? oneIn(impact) : "Not published"}>
            NASA&apos;s estimate, adding up every possible date on its list.
          </Fact>
          <Fact label="When" info={<Info id="possible_years" />} value={lone ? years.split("-")[0] : years.replace("-", " to ")}>
            {lone ? "The only year in which a possible path touches Earth." : "The years in which at least one possible path touches Earth."}
          </Fact>
          <Fact label="Size" info={<Info id="asteroid_size" />} value={size ? `About ${num(size < 10 ? size : Math.round(size))} m wide` : "Unknown"}>{sizeStory(size)}</Fact>
          <Fact label="Last seen" info={<Info id="last_seen" />} value={day(lastObs)}>The more recently it was measured, the sooner its path can be pinned down.</Fact>
        </dl>
      </Panel>
      {size !== null && size > 0 && <Panel title="How big is that?" info={<Info id="asteroid_size" />}><SizeLineup metres={size} name={des} /></Panel>}
      {path && (
        <Panel title="Its path around the Sun" info={<Info id="solar_map" />} note="Where it is today. The blue ring is Earth's path. Drag to turn it.">
          <OrbitFigure row={path} name={NAMES[des] ?? des} />
          <p className="mt-3 text-sm leading-relaxed text-slate-300">Paths that look like they cross usually pass above or below each other. {removed ? "" : <Link href="/solar-system" className={link}>See all the risky asteroids moving together</Link>}</p>
        </Panel>
      )}
      <Panel title="Will NASA clear it soon?" info={<Info id="clearance" />}>
        {p === null ? (
          <p className="max-w-2xl text-[15px] leading-relaxed text-slate-300">NASA listed it after our last weekly round, so we haven&apos;t predicted it yet. It will be in the next one. Nearly every new entry is cleared in the end.</p>
        ) : (
          <div className="max-w-2xl space-y-2 text-[15px] leading-relaxed text-slate-300">
            <p className="font-display text-3xl font-semibold text-white">{pct(p)}</p>
            <p>{inWords(p)}: {outOf(p)} objects like this. That is our AI&apos;s estimate that NASA removes it from the list by {day(data.horizon_end)}. An average object has {pct(data.base_rate)}.</p>
            {p < 0.05 && <p>A low number here is <strong className="text-white">not</strong> bad news. It usually means nobody can see the asteroid right now, so there is nothing new to measure.</p>}
            <p>We locked this on {day(data.issued_at)}, and <Link href="/verify" className={link}>anyone can check it hasn&apos;t changed</Link>.</p>
          </div>
        )}
      </Panel>
      {more}
    </div>
  );
}
