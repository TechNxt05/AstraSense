"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Info, Th } from "@/components/ledger/info";
import { Pager } from "@/components/ledger/pager";
import { PageHeader, Panel, control, td } from "@/components/ledger/ui";
import { useExoplanets } from "@/lib/ledger/client";
import { planetHref } from "@/lib/objects";
import { num, pct } from "@/lib/ledger/format";

const SIZE = 25;
const SORTS = {
  high: "Most likely planets",
  low: "Most likely false alarms",
  unsure: "Hardest to call",
  small: "Smallest",
} as const;
type Sort = keyof typeof SORTS;

export default function ExoplanetPage() {
  const { data, isError } = useExoplanets();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("high");
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^to[i]?[-\s]*/, "");
    const by: Record<Sort, (r: NonNullable<typeof data>["rows"][number]) => number> = {
      high: (r) => -r[2], low: (r) => r[2], unsure: (r) => Math.abs(r[2] - 0.5), small: (r) => r[13] ?? 1e9,
    };
    return (data?.rows ?? []).filter((r) => r[0].startsWith(q) || String(r[1]).startsWith(q)).sort((a, b) => by[sort](a) - by[sort](b));
  }, [data, query, sort]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="Planet candidates">
        <p>
          NASA&apos;s TESS telescope flagged these stars for tiny, regular dips in brightness. Some are planets, some are
          eclipsing stars or noise. Each one has a sealed prediction waiting for astronomers&apos; verdict. A high number is
          our model&apos;s opinion, not a discovery.
        </p>
      </PageHeader>
      <Panel title={data ? `${num(data.rows.length)} candidates without a verdict` : isError ? "The candidate list didn't load" : "Loading candidates"}
        info={<Info id="candidate" />}
        note={isError ? "Refresh the page to try again." : undefined}>
        <div className="mb-3 flex flex-wrap items-center gap-3">
          <input type="search" className={control} placeholder="TOI or TIC number" aria-label="Search by TOI or TIC number" value={query}
            onChange={(e) => { setQuery(e.target.value); setPage(0); }} />
          <select className={control} aria-label="Sort by" value={sort} onChange={(e) => { setSort(e.target.value as Sort); setPage(0); }}>
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <Link href="/observe" className="text-sm font-medium text-cyan-300 underline underline-offset-4">Which can I observe tonight?</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-space-700"><tr>
              <Th>Candidate</Th><Th info="planet">Real planet</Th><Th info="radius">Radius (Earth = 1)</Th><Th info="orbit">Orbit</Th><Th info="temperature">Temperature</Th><Th info="distance">Distance</Th><Th info="magnitude">Star brightness</Th>
            </tr></thead>
            <tbody className="divide-y divide-space-800">
              {rows.slice(page * SIZE, (page + 1) * SIZE).map((r) => (
                <tr key={r[0]}>
                  <td className={td}><Link prefetch={false} className="font-medium text-cyan-300 hover:underline" href={planetHref(r[0])}>TOI-{r[0]}</Link></td>
                  <td className={`${td} font-medium text-white`}>{pct(r[2])}</td>
                  <td className={td}>{r[13]?.toFixed(1) ?? "–"}</td>
                  <td className={td}>{r[9] ? `${r[9].toFixed(2)} days` : "one dip seen"}</td>
                  <td className={td}>{r[14] ? `${num(Math.round(r[14] - 273.15))} °C` : "–"}</td>
                  <td className={td}>{r[15] ? `${num(Math.round(r[15] * 3.2616))} light-years` : "–"}</td>
                  <td className={td}>{r[6] ? `mag ${r[6].toFixed(1)}` : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && rows.length === 0 && <p className="py-4 text-sm text-slate-400">No open candidate matches. It may already have a verdict.</p>}
        </div>
        <Pager page={page} pages={Math.ceil(rows.length / SIZE)} onPage={setPage} />
      </Panel>
    </div>
  );
}
