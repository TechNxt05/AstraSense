"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Info, Th } from "@/components/ledger/info";
import { planetHref } from "@/lib/objects";
import { PageHeader, Panel, control, td } from "@/components/ledger/ui";
import { fromJd, nextNight, transitTonight, type TransitEvent } from "@/lib/astro";
import { CITIES, type City } from "@/lib/cities";
import { useExoplanets } from "@/lib/ledger/client";
import { num, pct } from "@/lib/ledger/format";
import type { ExoRow } from "@/lib/ledger/types";

const SCOPES = {
  small: { label: "Small telescope (15-25 cm) with a camera", mag: 11.5, depth: 8000 },
  medium: { label: "Medium telescope (28-40 cm)", mag: 13, depth: 4000 },
  large: { label: "Observatory (50 cm or more)", mag: 14.5, depth: 1500 },
} as const;
type Scope = keyof typeof SCOPES;

export default function ObservePage() {
  const { data, isError } = useExoplanets();
  const [place, setPlace] = useState<City>(CITIES.find((c) => c.name === "Delhi")!);
  const [scope, setScope] = useState<Scope>("medium");
  const [now, setNow] = useState<number | null>(null);
  const [geoError, setGeoError] = useState("");
  useEffect(() => setNow(Date.now()), []);

  const night = useMemo(() => (now === null ? null : nextNight(place.lat, place.lon, now)), [place, now]);
  const picks = useMemo(() => {
    if (!data || !night) return [];
    const s = SCOPES[scope];
    const out: Array<{ r: ExoRow; e: TransitEvent }> = [];
    for (const r of data.rows) {
      const [, , , , ra, dec, tmag, t0, t0Err, period, periodErr, dur, depth] = r;
      if (ra === null || dec === null || tmag === null || !t0 || !period || !dur || !depth) continue;
      if (tmag > s.mag || depth < s.depth || t0Err === null || periodErr === null) continue;
      const e = transitTonight({ ra, dec, t0, t0Err, period, periodErr, durHours: dur }, place.lat, place.lon, night);
      if (e && e.sigmaHours < 1.5) out.push({ r, e });
    }
    return out.sort((a, b) => Math.abs(a.r[2] - 0.5) - Math.abs(b.r[2] - 0.5));
  }, [data, night, place, scope]);

  const clock = (jd: number) => new Date(fromJd(jd)).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: place.tz });
  const date = (jd: number) => new Date(fromJd(jd)).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: place.tz });

  const locate = () => {
    setGeoError("");
    if (!navigator.geolocation) return setGeoError("This browser can't share a location. Pick the nearest city.");
    navigator.geolocation.getCurrentPosition(
      (p) => setPlace({ name: "My location", lat: p.coords.latitude, lon: p.coords.longitude, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      () => setGeoError("Location was not shared. Pick the nearest city instead.")
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <PageHeader title="Observe tonight">
        <p>
          Unsettled planet candidates that cross their star tonight, while it is dark and the star is at least 30° up where you are.
          The ones our model is least sure about come first, because your measurement tells us the most there.
        </p>
      </PageHeader>
      <Panel>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm text-slate-300">City
            <select className={`${control} mt-1 block`} value={place.name} onChange={(e) => setPlace(CITIES.find((c) => c.name === e.target.value) ?? place)}>
              {place.name === "My location" && <option>My location</option>}
              {CITIES.map((c) => <option key={c.name}>{c.name}</option>)}
            </select>
          </label>
          <div className="flex max-w-full items-end gap-2">
          <label className="min-w-0 text-sm text-slate-300">Telescope
            <select className={`${control} mt-1 block max-w-full`} value={scope} onChange={(e) => setScope(e.target.value as Scope)}>
              {Object.entries(SCOPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <span className="pb-2"><Info id="telescope" /></span>
          </div>
          <button type="button" onClick={locate} className={`${control} hover:border-cyan-400`}>Use my location</button>
        </div>
        <p className="mt-2 text-xs text-slate-400">{geoError || "Your location stays in this browser."}</p>

        <div className="mt-6">
          {isError ? <p className="text-sm text-amber-300">The candidate list didn&apos;t load. Refresh the page to try again.</p>
            : !data || now === null ? <p className="text-sm text-slate-400">Working out tonight&apos;s transits</p>
            : !night ? <p className="text-sm text-slate-300">It doesn&apos;t get fully dark there at this time of year.</p>
            : (
              <>
                <h2 className="font-display text-base font-semibold text-white">
                  {num(picks.length)} {picks.length === 1 ? "target" : "targets"} from {place.name}, {date(night.start)}
                </h2>
                <p className="mt-1 text-sm text-slate-400">Dark from {clock(night.start)} to {clock(night.end)}. Times are local to {place.tz.replace("_", " ")}.</p>
                {picks.length === 0 ? (
                  <p className="mt-4 text-sm text-slate-300">Nothing fits tonight. Try a larger telescope setting or come back tomorrow: the list changes every night.</p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full">
                      <thead className="border-b border-space-700"><tr>
                        <Th info="candidate">Candidate</Th><Th info="transit">Dip starts</Th><Th>Middle</Th><Th>Ends</Th><Th info="timing_error">Timing error</Th><Th info="height">Lowest height</Th><Th info="magnitude">Star</Th><Th info="dimming">Dimming</Th><Th info="planet">Real planet</Th>
                      </tr></thead>
                      <tbody className="divide-y divide-space-800">
                        {picks.slice(0, 40).map(({ r, e }) => (
                          <tr key={r[0]}>
                            <td className={td}><Link prefetch={false} className="font-medium text-cyan-300 hover:underline" href={planetHref(r[0])}>TOI-{r[0]}</Link></td>
                            <td className={td}>{clock(e.ingress)}</td><td className={td}>{clock(e.mid)}</td><td className={td}>{clock(e.egress)}</td>
                            <td className={td}>±{Math.max(1, Math.round(e.sigmaHours * 60))} min</td>
                            <td className={td}>{Math.round(e.altMin)}°</td>
                            <td className={td}>mag {r[6]!.toFixed(1)}</td>
                            <td className={td}>{(r[12]! / 10000).toFixed(2)}%</td>
                            <td className={`${td} font-medium text-white`}>{pct(r[2])}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {picks.length > 40 && <p className="mt-3 text-sm text-slate-400">Showing the 40 most useful.</p>}
                  </div>
                )}
              </>
            )}
        </div>
      </Panel>
      <Panel title="Before you go out" info={<Info id="transit" />}>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
          Start an hour before the dip and stay an hour after. Moonlight and weather aren&apos;t considered here. Telescope limits are
          rules of thumb. To submit real measurements, see the{" "}
          <a className="text-cyan-300 underline underline-offset-4" href="https://science.nasa.gov/citizen-science/exoplanet-watch/">NASA Exoplanet Watch</a> programme.
        </p>
      </Panel>
    </div>
  );
}
