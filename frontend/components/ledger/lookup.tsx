"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLookup } from "@/lib/use-lookup";
import { control } from "./ui";

const EXAMPLES = [["2024 YR4", "/asteroid/2024-YR4"], ["Apophis", "/asteroid/99942"], ["Bennu", "/asteroid/101955"], ["TOI-700.01", "/planet/toi-700.01"]];

/** "Look up any asteroid or planet candidate." */
export function Lookup() {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const { hits, ready, loading, isError } = useLookup(query);
  return (
    <div>
      <form role="search" onSubmit={(e) => { e.preventDefault(); if (hits[0]) router.push(hits[0].href); }}>
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a name, e.g. 2024 YR4"
          aria-label="Look up an asteroid or planet candidate" className={`${control} w-full max-w-md text-base`} />
      </form>
      {ready && (
        <div aria-live="polite" className="mt-2 max-w-md">
          {loading && <p className="text-sm text-slate-400">Searching</p>}
          {isError && <p className="text-sm text-amber-300">Search didn&apos;t load. Refresh the page to try again.</p>}
          {!loading && !isError && hits.length === 0 && (
            <p className="text-sm leading-relaxed text-slate-300">No match. If it&apos;s an asteroid, check the spelling. If the name is right, NASA&apos;s risk list doesn&apos;t include it.</p>
          )}
          <ul className="divide-y divide-space-700">
            {hits.map((h) => (
              <li key={h.href}>
                <Link prefetch={false} href={h.href} className="flex items-baseline justify-between gap-3 py-2.5 text-sm hover:bg-space-850">
                  <span className="font-medium text-cyan-300">{h.label}</span><span className="text-right text-slate-400">{h.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!ready && (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-400">Try:
          {EXAMPLES.map(([label, href]) => <Link key={href} prefetch={false} href={href} className="text-cyan-300 underline underline-offset-4">{label}</Link>)}
        </p>
      )}
    </div>
  );
}
