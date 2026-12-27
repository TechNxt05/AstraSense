"use client";

import { LocateFixed, Maximize2, Minus, Plus, Smartphone } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SkyCard } from "./celestial-card";
import { Info } from "./info";
import { SkyCanvas, type Aim, type Seen, type SkyHandle } from "./sky-canvas";
import { useWorlds } from "./star-map";
import { PageHeader, Panel, control } from "./ui";
import { CITIES, type City } from "@/lib/cities";
import { azAlt, compass, dot, localToStars, solarObjects, whereWords, type SkyObject, type Vec } from "@/lib/skymath";
import { useCatalog, useFigures } from "@/lib/use-sky";
import { direction } from "@/lib/worlds";
import { key } from "@/lib/objects";

const HOUR = 3_600_000;
const btn = "grid h-11 w-11 place-items-center rounded-md border border-space-600 bg-space-900/90 text-slate-200 hover:border-cyan-400";
type Permit = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };

export function SkyExplorer() {
  const [now, setNow] = useState<number | null>(null);
  const [ahead, setAhead] = useState(0);
  const [place, setPlace] = useState<City>(CITIES.find((c) => c.name === "Delhi")!);
  const [phone, setPhone] = useState(false), [canPoint, setCanPoint] = useState(false), [note, setNote] = useState("");
  const [picked, setPicked] = useState<SkyObject | null>(null);
  const [view, setView] = useState<{ aim: Aim; seen: Seen[] }>({ aim: { az: 150, alt: 35, fov: 75 }, seen: [] });
  const [query, setQuery] = useState(""), [canFill, setCanFill] = useState(false);
  const box = useRef<HTMLDivElement>(null), handle = useRef<SkyHandle | null>(null), sensorOk = useRef(false);
  const cat = useCatalog(), figures = useFigures(), worlds = useWorlds();

  useEffect(() => {
    setNow(Date.now()); setCanFill(Boolean(document.fullscreenEnabled)); setCanPoint(matchMedia("(pointer: coarse)").matches && "DeviceOrientationEvent" in window);
    const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t);
  }, []);

  const ms = (now ?? 0) + ahead * HOUR, slow = Math.floor(ms / 10_000) * 10_000; // the Moon moves slowly enough for 10-second steps
  const solar = useMemo(() => (slow > 1e12 ? solarObjects(slow, place.lat, place.lon) : []), [slow, place]);
  const sunV = solar.find((o) => o.id === "Sun")?.v;
  const toLocal = useMemo(() => { if (slow < 1e12) return null; const f = localToStars(slow, place.lat, place.lon), [n, w, u] = [f([1, 0, 0]), f([0, 1, 0]), f([0, 0, 1])]; return (v: Vec) => azAlt([dot(v, n), dot(v, w), dot(v, u)]); }, [slow, place]);
  const sunAlt = sunV && toLocal ? toLocal(sunV).alt : -90, dark = sunAlt < -6;
  const names = useMemo(() => (figures.data?.constellations ?? []).map(([name, ra, dec]): SkyObject => ({ id: `con-${name}`, name, kind: "Constellation", v: direction(ra, dec), ra, dec, mag: 3, size: 0, wiki: [`${name} (constellation)`, name] })), [figures.data]);
  const planets = useMemo(() => {
    const make = (toi: string, ra: number, dec: number, ly: number, kind: string): SkyObject => ({ id: `toi-${toi}`, name: `TOI-${toi}`, kind, v: direction(ra, dec), ra, dec, mag: 11, size: 0, far: `${ly.toLocaleString("en-US")} light-years away`, wiki: [], toi });
    return [...(worlds.data?.open ?? []).map((w) => make(w[0], w[1], w[2], w[3], "Possible planet")), ...(worlds.data?.confirmed ?? []).map((w) => make(w[0], w[1], w[2], w[3], "Confirmed planet"))];
  }, [worlds.data]);

  const all = useMemo(() => [...solar, ...(cat.data?.deep ?? []), ...names, ...(cat.data?.stars.filter((s) => s.wiki.length) ?? []), ...planets], [solar, cat.data, names, planets]);
  const hits = useMemo(() => {
    const q = key(query); if (!q) return [];
    const score = (o: SkyObject) => { const n = key(o.name.replace(/^The /, "")), i = key(o.id); return n === q || i === q ? 0 : n.startsWith(q) || i.startsWith(q) ? 1 : n.includes(q) && q.length > 2 ? 2 : 9; };
    return all.map((o) => [score(o), o] as const).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).slice(0, 7).map(([, o]) => o);
  }, [query, all]);

  const show = useCallback((o: SkyObject, zoom = false) => {
    setPicked(o); setQuery("");
    handle.current?.look(o, zoom ? (o.kind === "Constellation" ? 40 : o.id === "Jupiter" ? 0.6 : o.body ? Math.max(0.5, o.size * 4) : Math.max(1, Math.min(14, o.size * 2.2))) : Math.min(60, view.aim.fov));
  }, [view.aim.fov]);

  // Links such as /sky?find=TOI-700.01 open on that object.
  const [find, setFind] = useState<string | null>(null);
  useEffect(() => setFind(new URLSearchParams(window.location.search).get("find")), []);
  useEffect(() => {
    if (!find || !handle.current) return;
    const o = all.find((x) => key(x.name) === key(find) || key(x.id) === key(find));
    if (o && (o.toi ? planets.length : true)) { setFind(null); show(o); }
  }, [find, all, planets, show]);

  const point = async () => {
    if (phone) { setPhone(false); setNote(""); return; }
    try {
      const E = DeviceOrientationEvent as Permit;
      if (E.requestPermission && (await E.requestPermission()) !== "granted") { setNote("Your phone said no to motion access. You can still drag the sky with your finger."); return; }
    } catch { setNote("This phone won't share its motion sensor here. You can still drag the sky with your finger."); return; }
    sensorOk.current = false; setAhead(0); setPhone(true); setNote("Hold the phone flat for a second, then raise it to the sky.");
    void (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<unknown> } }).wakeLock?.request("screen").catch(() => undefined);
    setTimeout(() => { if (!sensorOk.current) { setPhone(false); setNote("We're not getting any motion readings from this device. You can still drag the sky with your finger."); } }, 2500);
  };
  const locate = () => navigator.geolocation?.getCurrentPosition(
    (p) => setPlace({ name: "My location", lat: p.coords.latitude, lon: p.coords.longitude, tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    () => setNote("We couldn't get your location. Pick the nearest city below."), { timeout: 10_000 });
  const tonight = () => { for (let h = 0; h <= 24; h += 0.25) { const s = solarObjects((now ?? Date.now()) + h * HOUR, place.lat, place.lon)[0], f = localToStars((now ?? Date.now()) + h * HOUR, place.lat, place.lon); if (dot(s.v, f([0, 0, 1])) < -0.25) return setAhead(h); } setNote("The sky doesn't get properly dark there today."); };

  const ready = now !== null && cat.data && figures.data;
  const spot = picked && toLocal ? toLocal((solar.find((o) => o.id === picked.id) ?? picked).v) : null;
  const pickedNow = picked && (solar.find((o) => o.id === picked.id) ?? picked);
  const clock = now === null ? "" : new Date(ms).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit", timeZone: place.tz });
  const { aim, seen } = view;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader title="What is that in the sky?">
        <p>{canPoint ? "Tap the button, then point your phone at anything in the sky. It tells you what is there." : "Drag to look around and scroll to zoom in anywhere. Click anything to find out what it is. On a phone, you can point it at the real sky."}</p>
      </PageHeader>

      {canPoint && (
        <div className="space-y-3">
          <button type="button" onClick={point} aria-pressed={phone} className="flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-400 px-4 py-3.5 font-display text-base font-semibold text-space-950"><Smartphone className="h-5 w-5" />{phone ? "Stop pointing" : "Point my phone at the sky"}</button>
          {place.name !== "My location" && <button type="button" onClick={locate} className="flex w-full items-center justify-center gap-2 rounded-lg border border-space-600 px-4 py-3 text-sm text-slate-100"><LocateFixed className="h-4 w-4" />Use my location (now set to {place.name})</button>}
        </div>
      )}
      {note && <p role="status" className="text-sm text-amber-200">{note}</p>}

      <div className="relative max-w-xl">
        <label htmlFor="sky-find" className="block text-sm text-slate-300">Find something in the sky</label>
        <input id="sky-find" type="search" value={query} autoComplete="off" onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) show(hits[0]); if (e.key === "Escape") setQuery(""); }} placeholder="Jupiter, Orion, Andromeda, TOI-700.01" className={`${control} mt-1 w-full text-base`} />
        {query && (
          <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-md border border-space-600 bg-space-850 shadow-2xl">
            {hits.map((o) => <li key={o.id}><button type="button" onClick={() => show(o)} className="flex w-full justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-space-700"><span className="text-white">{o.name}</span><span className="text-slate-400">{o.kind}</span></button></li>)}
            {!hits.length && <li className="px-3 py-2.5 text-sm text-slate-300">Nothing here has that name.</li>}
          </ul>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div ref={box} className={`overflow-hidden bg-[#04060D] [&:fullscreen]:h-screen ${phone ? "fixed inset-0 z-[60] h-[100dvh]" : "relative h-[68vh] min-h-[26rem] rounded-lg border border-space-700"}`}>
          {ready ? (
            <SkyCanvas stars={cat.data.stars} deep={cat.data.deep} solar={solar} worlds={planets} names={names} figures={figures.data} ms={ms} place={place} phone={phone} picked={picked} start={view.aim} handle={handle}
              onPick={setPicked} onView={(a, s) => setView({ aim: a, seen: s })} onSensor={() => { sensorOk.current = true; setNote("Sky not lined up? Drag it sideways until something you can see matches. Phone compasses are often a little off."); }} />
          ) : <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-300">{cat.isError || figures.isError ? "The star list didn't load. Refresh the page to try again." : "Loading the sky"}</p>}
          <div className="pointer-events-none absolute left-3 top-3 max-w-[70%] rounded-md bg-space-950/75 px-3 py-2">
            <p className="font-display text-sm font-semibold text-white">Looking {aim.alt > 80 ? "straight up" : compass(aim.az)}{aim.alt < -3 ? ", through the ground" : ""}</p>
            <p className="text-xs text-slate-300">{clock} in {place.name === "My location" ? "your time zone" : place.name}{aim.fov < 14 ? ". Real sky photo: DSS, CDS" : ""}</p>
          </div>
          <div className="absolute right-3 top-3 flex flex-col gap-2">
            <button type="button" className={btn} aria-label="Zoom in" onClick={() => handle.current?.zoom(0.55)}><Plus className="h-4 w-4" /></button>
            <button type="button" className={btn} aria-label="Zoom out" onClick={() => handle.current?.zoom(1.8)}><Minus className="h-4 w-4" /></button>
            {canFill && !phone && <button type="button" className={btn} aria-label="Full screen" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : box.current?.requestFullscreen())}><Maximize2 className="h-4 w-4" /></button>}
          </div>
          {/* Phones and full screen: everything you need sits on top of the sky */}
          {pickedNow && spot && (
            <section className={`absolute inset-x-0 bottom-0 z-10 max-h-[55%] overflow-y-auto overscroll-contain rounded-t-xl border-t border-space-600 bg-space-900/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] md:left-auto md:right-4 md:bottom-4 md:w-96 md:rounded-xl md:border ${phone ? "" : "lg:hidden [:fullscreen_&]:block"}`}>
              <SkyCard key={pickedNow.id} o={pickedNow} now={ms} place={place} az={spot.az} alt={spot.alt} dark={dark} onZoom={phone ? undefined : () => show(pickedNow, true)} onClose={() => setPicked(null)} />
            </section>
          )}
          {phone && !pickedNow && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-space-950 via-space-950/90 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-12">
              <p className="text-sm text-slate-300">{seen.length ? "Nearest to the circle. Tap one to learn about it." : "Nothing named here. Try another direction."}</p>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                {seen.slice(0, 6).map(({ o }) => <button key={o.id} type="button" onClick={() => setPicked(o)} className="shrink-0 rounded-lg border border-space-600 bg-space-850 px-3.5 py-2.5 text-left"><span className="block font-medium text-white">{o.name}</span><span className="block text-xs text-slate-400">{o.kind}</span></button>)}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-amber-200">{note}</p>
              <button type="button" onClick={point} className="mt-3 w-full rounded-lg border border-space-600 bg-space-900 px-4 py-3 font-medium text-white">Stop pointing</button>
            </div>
          )}
          {!dark && ready && ahead === 0 && !phone && !pickedNow && (
            <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-space-950/80 px-3 py-2 text-sm text-slate-200">
              <span>{sunAlt > 0 ? "It's daytime there" : "It isn't dark there yet"}, so this is what the light is hiding.</span>
              <button type="button" onClick={tonight} className="font-medium text-cyan-300 underline underline-offset-4">Show tonight&apos;s sky</button>
            </div>
          )}
        </div>

        <div className="space-y-6">
          {pickedNow && spot && (
            <section aria-live="polite" className="hidden rounded-lg border border-cyan-400/40 bg-space-900 p-4 lg:block">
              <SkyCard key={pickedNow.id} o={pickedNow} now={ms} place={place} az={spot.az} alt={spot.alt} dark={dark} onZoom={phone ? undefined : () => show(pickedNow, true)} onClose={() => setPicked(null)} />
            </section>
          )}
          <Panel title={phone && seen[0] ? `Pointing near: ${seen[0].o.name}` : "In view now"} info={<Info id="sky_view" />}>
            <ul className="divide-y divide-space-700 text-sm">
              {seen.map(({ o, az, alt }) => (
                <li key={o.id}><button type="button" onClick={() => setPicked(o)} title={whereWords(az, alt)} className="flex w-full items-baseline justify-between gap-3 py-2.5 text-left hover:text-cyan-200">
                  <span className="font-medium text-cyan-300">{o.name}</span><span className="text-right text-slate-400">{o.kind}{alt < -1 ? ", below the horizon" : ""}</span>
                </button></li>
              ))}
              {!seen.length && <li className="py-2 text-slate-400">Nothing named in this patch. Zoom out a little.</li>}
            </ul>
          </Panel>
        </div>
      </div>

      <Panel title="Your place and time">
        <div className="grid gap-5 text-sm text-slate-300 sm:grid-cols-2">
          <div className="flex flex-wrap items-end gap-3">
            <label>Where you are
              <select className={`${control} mt-1 block`} value={place.name} onChange={(e) => setPlace(CITIES.find((c) => c.name === e.target.value) ?? place)}>
                {place.name === "My location" && <option>My location</option>}{CITIES.map((c) => <option key={c.name}>{c.name}</option>)}
              </select>
            </label>
            <button type="button" onClick={locate} className="rounded-md border border-space-600 px-3 py-2 text-slate-200 hover:border-cyan-400">Use my location</button>
          </div>
          <label className="block">Time: {ahead === 0 ? "now" : `${clock}, ${ahead < 1 ? `${Math.round(ahead * 60)} minutes` : `${ahead.toFixed(ahead % 1 ? 1 : 0)} hours`} from now`}
            <input type="range" min={0} max={24} step={0.25} value={ahead} onChange={(e) => { setPhone(false); setAhead(Number(e.target.value)); }} className="mt-2 w-full accent-cyan-400" />
          </label>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-400">Your exact location stays in your browser. When you open something, your browser asks Wikipedia for its picture. When you zoom in, it asks the CDS sky archive in Strasbourg for a photo of that patch.</p>
      </Panel>
      <p className="text-xs leading-relaxed text-slate-400">Stars: <a className="underline" href="https://github.com/astronexus/HYG-Database">HYG Database</a>, CC BY-SA 4.0. Lines and nebula list: <a className="underline" href="https://github.com/ofrohn/d3-celestial">d3-celestial</a>. Sky photos: Digitized Sky Survey, STScI/NASA, coloured and served by CDS. <a className="underline" href="/sky/CREDITS.txt">Full credits</a>.</p>
    </div>
  );
}
