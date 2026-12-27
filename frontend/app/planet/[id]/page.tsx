import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Info } from "@/components/ledger/info";
import { Answer, Fact, NextDips, ShareButton } from "@/components/ledger/object-page";
import { TransitView } from "@/components/ledger/visuals";
import { PageHeader, Panel } from "@/components/ledger/ui";
import { inWords } from "@/lib/explain";
import { findPlanet, planets } from "@/lib/ledger/objects-server";
import { day, num, pct } from "@/lib/ledger/format";
import { VERDICT, planetHref, planetSize, warmth } from "@/lib/objects";

type Props = { params: Promise<{ id: string }> };
const link = "font-medium text-cyan-300 underline underline-offset-4 hover:text-cyan-200";

export async function generateStaticParams() {
  return [...(await planets()).rows.slice(0, 10).map((r) => r[0]), "700.01"].map((t) => ({ id: `toi-${t}` }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const hit = await findPlanet(decodeURIComponent((await params).id));
  if (!hit) return { title: "Planet candidate not found | ASTRA-SENSE" };
  const title = `Is TOI-${hit.toi} a real planet?`;
  const v = hit.verdict && VERDICT[hit.verdict[2]];
  const description = v ? `${v.real ? "Yes" : "No"}. ${v.text}` : `Nobody knows yet. Our AI gives it a ${pct(hit.open![2])} chance. See its size, year and temperature in plain words.`;
  return { title: `${title} | ASTRA-SENSE`, description, alternates: { canonical: planetHref(hit.toi) }, openGraph: { title, description, url: planetHref(hit.toi), siteName: "ASTRA-SENSE", type: "article" } };
}

export default async function PlanetObjectPage({ params }: Props) {
  const hit = await findPlanet(decodeURIComponent((await params).id));
  if (!hit) notFound();
  const { toi, tic, open, verdict, siblings } = hit;
  const title = `Is TOI-${toi} a real planet?`;
  const v = verdict && VERDICT[verdict[2]];
  const [period, rp, teq, dist, mag] = open ? [open[9], open[13], open[14], open[15], open[6]] : [verdict![4], verdict![5], verdict![6], verdict![7], verdict![8]];
  const p = open ? open[2] : verdict![3];
  const [depth, hours] = open ? [open[12], open[11]] : [verdict![11], verdict![12]];
  const onMap = Boolean(dist) && (open ? open[4] !== null : v?.real && verdict![9] !== null);
  const ly = dist ? dist * 3.2616 : null;
  const orbits = period ? 365.25 / period : 0;
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader title={title}><p>The short answer first, then the details. Tap any <span className="font-serif italic">i</span> for more help.</p></PageHeader>
      {v ? (
        <Answer tone="calm" title={v.real ? "Yes, it is a real planet." : "No, it isn't a planet."}>
          <p>{v.text}</p>
          {p !== null && <p>Before the verdict, our AI gave it a {pct(p)} chance of being real.</p>}
        </Answer>
      ) : (
        <Answer tone="watch" title={`Nobody knows yet. Our AI says ${pct(p!)}.`}>
          <p>{p! < 0.35 ? "The AI thinks this is probably a false alarm." : p! <= 0.65 ? "The AI can't decide, which makes it one of the more useful ones to check." : `${inWords(p!)} to be real, in the AI's opinion.`} NASA&apos;s TESS telescope saw this star dim at least once. Astronomers still have to find out why.</p>
          <p>This is an opinion, not a discovery. We locked it on {day(open![3])}, and it will be marked right or wrong when the verdict comes.</p>
        </Answer>
      )}
      <Panel title={v && !v.real ? "What it would have been like" : v ? "What it is like" : "What it would be like"} info={<Info id="candidate" />}
        note={v && !v.real ? "These numbers assumed it was a planet, so don't read much into them now." : undefined}>
        <dl className="divide-y divide-space-700">
          <Fact label="Width" info={<Info id="radius" />} value={rp ? `${rp.toFixed(1)} times Earth` : "Unknown"}>{v && !v.real ? undefined : planetSize(rp)}</Fact>
          <Fact label="Its year" info={<Info id="orbit" />} value={period ? `${period < 10 ? period.toFixed(1) : num(Math.round(period))} days` : "Unknown"}>
            {period ? (orbits >= 2 ? `It would go around its star about ${num(Math.round(orbits))} times in one Earth year.` : "A long year for this kind of find.") : "Only one dip has been seen, so the length of its year isn't known."}
          </Fact>
          <Fact label="Temperature" info={<Info id="temperature" />} value={teq ? `About ${num(Math.round(teq - 273.15))} °C` : "Unknown"}>{warmth(teq)}</Fact>
          <Fact label="Distance from us" info={<Info id="distance" />} value={ly ? `${num(Math.round(ly))} light-years` : "Unknown"}>{ly ? `Its light set off about ${num(Math.round(ly))} years ago.` : undefined}</Fact>
          <Fact label="Star brightness" info={<Info id="magnitude" />} value={mag !== null ? `Magnitude ${mag.toFixed(1)}` : "Unknown"}>
            {mag === null ? undefined : mag < 6 ? "Bright enough to see with your own eyes under a dark sky." : mag < 9 ? "Visible in ordinary binoculars." : mag < 13 ? "You need a telescope to see this star." : "Faint. You need a large telescope."}
          </Fact>
        </dl>
      </Panel>
      {depth !== null && depth > 0 && (!v || v.real) && (
        <Panel title={v ? "Watch it cross its star" : "Watch it cross its star, if it's real"} info={<Info id="dimming" />}><TransitView depthPpm={depth} hours={hours} mag={mag} /></Panel>
      )}
      {open && (
        <Panel title="When will the star dim next?" info={<Info id="transit" />}>
          <NextDips row={open} />
          <p className="mt-3 text-sm"><Link href="/observe" className={link}>See what you can observe tonight</Link></p>
        </Panel>
      )}
      {siblings.length > 0 && (
        <Panel title="Around the same star">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">{siblings.map((s) => <li key={s}><Link prefetch={false} href={planetHref(s)} className={link}>TOI-{s}</Link></li>)}</ul>
        </Panel>
      )}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <ShareButton title={title} />
        {onMap && <Link href={`/sky?find=TOI-${toi}`} className={`${link} text-sm`}>Find its star in the sky</Link>}
        <Link href="/exoplanet" className={`${link} text-sm`}>See all planet candidates</Link>
        <a className={`${link} text-sm`} href={`https://exofop.ipac.caltech.edu/tess/target.php?id=${tic}`}>See the astronomers&apos; notes</a>
      </div>
    </div>
  );
}
