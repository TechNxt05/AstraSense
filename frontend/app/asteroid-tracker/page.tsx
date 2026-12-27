"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Info, Th } from "@/components/ledger/info";
import { Pager } from "@/components/ledger/pager";
import { PageHeader, Panel, control, td } from "@/components/ledger/ui";
import { useAsteroids } from "@/lib/ledger/client";
import { asteroidHref, asteroidName } from "@/lib/objects";
import { day, num, oneIn, pct } from "@/lib/ledger/format";

const SIZE = 25;
type Sort = "p" | "impact" | "size";

export default function AsteroidPage() {
  const { data, isError } = useAsteroids();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("p");
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const key = { p: 1, impact: 5, size: 4 }[sort];
    return [...(data?.new ?? []), ...(data?.rows ?? [])]
      .filter((r) => asteroidName(r[0]).toLowerCase().includes(q))
      .sort((a, b) => (Number(b[key]) || 0) - (Number(a[key]) || 0));
  }, [data, query, sort]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="Risky asteroids">
        <p>
          NASA&apos;s Sentry system lists objects that can&apos;t yet be ruled out as future impactors. Nearly every new entry is
          cleared once astronomers measure its orbit better. Once a week we predict which ones go in the next 30 days.
          A low chance here does not mean danger: most old entries are tiny and simply lost.
        </p>
      </PageHeader>

      {isError && <Panel><p className="text-sm text-amber-300">The asteroid list didn&apos;t load. Refresh the page to try again.</p></Panel>}
      {data && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
          <Panel title={`Clearance odds until ${day(data.horizon_end)}`} info={<Info id="sentry" />} note={`An average object has ${pct(data.base_rate)}. ${data.early_hits} from this round cleared so far.`}>
            <div className="mb-3 flex flex-wrap gap-3">
              <input type="search" className={control} placeholder="Search, e.g. 2026 YL2" aria-label="Search asteroids" value={query}
                onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
              <select className={control} aria-label="Sort by" value={sort} onChange={(e) => { setSort(e.target.value as Sort); setPage(0); }}>
                <option value="p">Most likely to clear</option>
                <option value="impact">Highest impact chance</option>
                <option value="size">Largest</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-space-700"><tr>
                  <Th>Object</Th><Th info="clearance">Clears in 30 days</Th><Th info="asteroid_size">Size</Th><Th info="impact_chance">Impact chance (NASA)</Th><Th info="possible_years">Possible years</Th><Th info="last_seen">Last seen</Th>
                </tr></thead>
                <tbody className="divide-y divide-space-800">
                  {rows.slice(page * SIZE, (page + 1) * SIZE).map((r) => (
                    <tr key={r[0]}>
                      <td className={td}><Link prefetch={false} className="font-medium text-cyan-300 hover:underline" href={asteroidHref(r[0])}>{asteroidName(r[0])}</Link></td>
                      <td className={`${td} font-medium text-white`}>{r[1] === null ? "New, not predicted yet" : pct(r[1])}</td>
                      <td className={td}>{r[4] ? `${num(Math.round(r[4]))} m` : "–"}</td>
                      <td className={td}>{r[5] ? oneIn(r[5]) : "–"}</td>
                      <td className={td}>{r[8]}</td>
                      <td className={td}>{r[7]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && <p className="py-4 text-sm text-slate-400">Nothing on the current list matches. NASA may have cleared it already: search for it on the front page.</p>}
            </div>
            <Pager page={page} pages={Math.ceil(rows.length / SIZE)} onPage={setPage} />
          </Panel>
          <Panel title="Recently cleared" info={<Info id="clearance" />} className="self-start">
            <ul className="space-y-2 text-sm">
              {data.recently_cleared.map(([d, when]) => (
                <li key={d} className="flex justify-between gap-3"><Link prefetch={false} className="text-cyan-300 hover:underline" href={asteroidHref(d)}>{d}</Link><span className="text-slate-400">{day(when, false)}</span></li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </div>
  );
}
