"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Menu, Radar, Search } from "lucide-react";
import { NAV_ITEMS, isActive } from "@/lib/navigation";
import { useLookup } from "@/lib/use-lookup";
import { useStatus } from "@/lib/ledger/client";

function LedgerStatus() {
  const { data, isError } = useStatus();
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  if (isError) return <span className="text-sm text-amber-300">Status unavailable</span>;
  if (!data || now === null) return null;
  const hours = Math.max(0, (now - Date.parse(data.generated_at)) / 3_600_000);
  const ago = hours < 1 ? "just now" : hours < 48 ? `${Math.floor(hours)}h ago` : `${Math.floor(hours / 24)} days ago`;
  const failed = Object.keys(data.errors).length;
  const [tone, text] = !data.ledger_ok
    ? ["bg-red-400", "Ledger check failed"]
    : hours > 36
      ? ["bg-amber-400", `Nightly run late, last ${ago}`]
      : failed
        ? ["bg-amber-400", `Updated ${ago}, ${failed} feed${failed > 1 ? "s" : ""} down`]
        : ["bg-emerald-400", `Updated ${ago}`];
  return (
    <Link href="/verify" className="flex items-center gap-2 whitespace-nowrap text-sm text-slate-300 hover:text-white">
      <span className={`h-2 w-2 rounded-full ${tone}`} />
      {text}
    </Link>
  );
}

export function Topbar({ onOpenMobileMenu }: { onOpenMobileMenu: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");

  const current = useMemo(
    () => NAV_ITEMS.find((i) => isActive(i.href, pathname)),
    [pathname]
  );
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? NAV_ITEMS.filter((i) => `${i.label} ${i.shortLabel}`.toLowerCase().includes(q)) : [];
  }, [query]);

  const { hits } = useLookup(query, 6);

  const go = (href: string) => {
    router.push(href);
    setQuery("");
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-space-700/80 bg-space-900/95 px-4">
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" onClick={onOpenMobileMenu} aria-label="Open navigation menu"
          className="rounded border border-space-700 bg-space-850 p-2.5 text-slate-300 hover:text-white lg:hidden">
          <Menu className="h-4 w-4" />
        </button>
        <Link href="/" className="flex items-center gap-2 lg:hidden">
          <Radar className="h-4 w-4 text-cyan-400" />
          <span className="font-display text-sm font-bold text-white">ASTRA-SENSE</span>
        </Link>
        <span className="hidden font-display text-sm font-semibold text-white lg:inline">{current?.label}</span>
      </div>
      <div className="flex items-center gap-4">
        <form className="relative hidden md:block" role="search" onSubmit={(e) => {
          e.preventDefault();
          const first = results[0] ?? hits[0];
          if (first) go(first.href);
        }}>
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
            placeholder="Asteroid, planet or page" aria-label="Search asteroids, planets and pages"
            className="w-60 rounded-md border border-space-700 bg-space-950/80 py-1.5 pl-8 pr-3 text-sm text-slate-100 placeholder:text-slate-400 focus-visible:border-cyan-400 focus-visible:outline-none" />
          {query.trim() && (
            <div className="absolute right-0 top-full z-40 mt-1.5 w-80 rounded-md border border-space-700 bg-space-900 p-1.5 shadow-xl">
              {results.length + hits.length === 0 && <div className="px-2.5 py-2 text-sm text-slate-400">No match yet.</div>}
              {results.map((item) => (
                <button key={item.id} type="button" onClick={() => go(item.href)}
                  className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-sm text-slate-200 hover:bg-space-800 focus-visible:bg-space-800 focus-visible:outline-none">
                  <item.icon className="h-4 w-4 text-cyan-400" />
                  {item.label}
                </button>
              ))}
              {hits.map((h) => (
                <button key={h.href} type="button" onClick={() => go(h.href)}
                  className="flex w-full items-baseline justify-between gap-2.5 rounded px-2.5 py-2 text-left text-sm text-slate-200 hover:bg-space-800 focus-visible:bg-space-800 focus-visible:outline-none">
                  {h.label}<span className="text-xs text-slate-400">{h.note}</span>
                </button>
              ))}
            </div>
          )}
        </form>
        <LedgerStatus />
      </div>
    </header>
  );
}
