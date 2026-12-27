"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { planetHref } from "@/lib/objects";
import { skyPhoto, useWiki } from "@/lib/use-sky";
import { eyeWords, riseSet, whereWords, type SkyObject } from "@/lib/skymath";

const link = "font-medium text-cyan-300 underline underline-offset-4 hover:text-cyan-200";

/** Picture and a short text about anything in space, with a one-tap search as the fallback. */
export function CelestialCard({ name, kind, wiki, photo, facts, actions, onClose }: {
  name: string; kind: string; wiki: string[]; photo?: string; facts?: ReactNode; actions?: ReactNode; onClose: () => void;
}) {
  const { data, isPending, isError } = useWiki(wiki);
  const waiting = wiki.length > 0 && isPending;
  const [bad, setBad] = useState("");
  // Wikipedia often shows a chart for a star. A real photo of that patch of sky says more.
  const chart = Boolean(photo && data?.image && /\.svg|map|chart|location|diagram/i.test(data.image.src)), image = chart ? undefined : data?.image;
  const src = image?.src ?? (waiting ? undefined : photo);
  return (
    <article className="text-sm leading-relaxed text-slate-300">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold leading-tight text-white">{name}</h2>
          <p className="text-slate-400">{kind}</p>
        </div>
        <button type="button" onClick={onClose} className="-m-2 p-2 text-slate-300 hover:text-white">Close</button>
      </div>
      {src && bad !== src && (
        <figure className="mt-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- comes from Wikipedia or the sky survey, never from us */}
          <img key={src} src={src} alt={`${name}, picture`} onError={() => setBad(src)} className="max-h-56 w-full rounded-md bg-black object-contain" />
          <figcaption className="mt-1 text-xs text-slate-400">{image && data ? <>Picture from <a className="underline" href={data.url} target="_blank" rel="noreferrer">Wikipedia</a></> : "The patch of sky around it. Photo: Digitized Sky Survey, CDS."}</figcaption>
        </figure>
      )}
      {facts && <div className="mt-3 space-y-1.5 text-slate-200">{facts}</div>}
      {waiting && <p className="mt-3 text-slate-400">Getting the picture and facts</p>}
      {data && <p className="mt-3">{data.text}</p>}
      {(isError || (!waiting && !data && !facts)) && <p className="mt-3">We couldn&apos;t load a description. A search will find it.</p>}
      {actions && <div className="mt-3 flex flex-wrap gap-2">{actions}</div>}
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
        <a className={link} target="_blank" rel="noreferrer" href={`https://www.google.com/search?q=${encodeURIComponent(`${name} ${kind === "Star" || kind.includes("planet") || kind === "Constellation" ? "" : kind} astronomy`.replace(/\s+/g, " "))}`}>Search Google</a>
        {data && <a className={link} target="_blank" rel="noreferrer" href={data.url}>Read more on Wikipedia</a>}
      </p>
      {data && <p className="mt-2 text-xs text-slate-400">Text: Wikipedia, CC BY-SA 4.0.</p>}
    </article>
  );
}

/** The card for something in the sky: where to look, when it is up, and whether you can see it. */
export function SkyCard({ o, now, place, az, alt, dark, onZoom, onClose }: {
  o: SkyObject; now: number; place: { lat: number; lon: number; tz?: string }; az: number; alt: number; dark: boolean; onZoom?: () => void; onClose: () => void;
}) {
  const [minute, setMinute] = useState(now);
  useEffect(() => { if (Math.abs(now - minute) > 60_000) setMinute(now); }, [now, minute]);
  const times = useMemo(() => (o.kind === "Constellation" ? null : riseSet(o, minute, place.lat, place.lon)), [o, minute, place.lat, place.lon]);
  const clock = (ms: number) => new Date(ms).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: place.tz });
  const next = alt > 0 ? times?.set : times?.rise;
  return (
    <CelestialCard name={o.name} kind={o.kind} wiki={o.wiki} onClose={onClose} photo={o.kind === "Constellation" || o.body ? undefined : skyPhoto(o.ra, o.dec, Math.min(4, Math.max(0.4, o.size * 1.6)), 480)}
      facts={<>
        <p className="font-medium text-white">{whereWords(az, alt)}</p>
        {next ? <p>It {alt > 0 ? "sets" : "rises"} at {clock(next)}.</p> : times && !times.rise && !times.set ? <p>{alt > 0 ? "It never sets here." : "It never rises here."}</p> : null}
        {o.far && <p>{o.far[0].toUpperCase() + o.far.slice(1)}.</p>}
        {o.kind === "Moon" && o.lit !== undefined && <p>{Math.round(o.lit * 100)}% of its face is lit.</p>}
        <p>{eyeWords(o.mag, o.kind)}{!dark && o.kind !== "Sun" && o.mag > -3 ? " It's too light outside to see it right now." : ""}</p>
      </>}
      actions={<>
        {onZoom && <button type="button" onClick={onZoom} className="rounded-md border border-cyan-400/50 bg-cyan-400/15 px-3 py-2 font-medium text-cyan-100 hover:bg-cyan-400/25">Zoom in on it</button>}
        {o.toi && <Link prefetch={false} href={planetHref(o.toi)} className="rounded-md border border-cyan-400/50 bg-cyan-400/15 px-3 py-2 font-medium text-cyan-100 hover:bg-cyan-400/25">What is this world like?</Link>}
      </>} />
  );
}
