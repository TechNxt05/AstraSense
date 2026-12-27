"use client";

import { useEffect, useRef, useState, type MutableRefObject, type PointerEvent as Touch } from "react";
import { Info } from "./info";
import { num } from "@/lib/ledger/format";
import { newInput, type ShipInput, type ShipReport } from "@/lib/ship";

const lys = (v: number) => num(v < 10 ? Math.round(v * 10) / 10 : Math.round(v));

/** Everything the pilot sees and touches: keys on a computer, a thumb stick and two buttons on a phone. */
export function Cockpit({ controls, report, onLeave }: { controls: MutableRefObject<ShipInput>; report: ShipReport | null; onLeave: () => void }) {
  const [knob, setKnob] = useState<[number, number]>([0, 0]);
  const pad = useRef<HTMLDivElement>(null), leave = useRef(onLeave); leave.current = onLeave;

  useEffect(() => {
    // Space means stop in here, so it must not also press the button that was clicked last. Enter still does.
    (document.activeElement as HTMLElement | null)?.blur();
    const held = new Set<string>(), input = controls.current; Object.assign(input, newInput());
    const apply = () => {
      const on = (...k: string[]) => k.some((x) => held.has(x));
      input.turn = Number(on("arrowright", "d")) - Number(on("arrowleft", "a")); input.climb = Number(on("arrowup")) - Number(on("arrowdown"));
      input.thrust = Number(on("w")) - Number(on("s")); input.stop = on(" ");
    };
    const USED = ["arrowright", "arrowleft", "arrowup", "arrowdown", "w", "a", "s", "d", " "];
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase(), on = e.target as HTMLElement;
      if (k === "escape") { if (!document.fullscreenElement) leave.current(); return; }
      if (!USED.includes(k) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(on.tagName)) return;
      e.preventDefault(); held.add(k); apply();
    };
    const up = (e: KeyboardEvent) => { if (e.key === " " && held.has(" ")) e.preventDefault(); if (held.delete(e.key.toLowerCase())) apply(); };
    const drop = () => { held.clear(); apply(); };
    window.addEventListener("keydown", down); window.addEventListener("keyup", up); window.addEventListener("blur", drop);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); window.removeEventListener("blur", drop); Object.assign(input, newInput()); };
  }, [controls]);

  const steer = (e: Touch<HTMLDivElement>) => {
    if (e.type === "pointerdown") e.currentTarget.setPointerCapture(e.pointerId); else if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const b = pad.current!.getBoundingClientRect(), r = b.width / 2, x = (e.clientX - b.left - r) / r, y = (e.clientY - b.top - r) / r, n = Math.max(1, Math.hypot(x, y));
    setKnob([x / n, y / n]); controls.current.turn = x / n; controls.current.climb = -y / n;
  };
  const release = () => { setKnob([0, 0]); controls.current.turn = controls.current.climb = 0; };
  const hold = (patch: Partial<ShipInput>, off: Partial<ShipInput>) => ({
    onPointerDown: (e: Touch<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); Object.assign(controls.current, patch); },
    onPointerUp: () => Object.assign(controls.current, off), onPointerCancel: () => Object.assign(controls.current, off), onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  const go = "pointer-events-auto rounded-md border border-space-600 bg-space-900/90 px-3 py-2 text-sm font-medium text-slate-100 hover:border-cyan-400 disabled:opacity-50";
  const big = "pointer-events-auto grid h-16 w-24 touch-none select-none place-items-center rounded-xl border border-space-600 bg-space-900/85 font-medium text-white active:border-cyan-300 active:bg-cyan-400/25";
  const next = report?.next;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 md:p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="rounded-md bg-space-950/80 px-3 py-2 text-sm text-slate-300">
          <p className="flex items-center gap-2 font-display text-base font-semibold tabular-nums text-white">{report && report.speed > 0 ? `${lys(report.speed)} light-years a second` : "Stopped"} <span className="pointer-events-auto"><Info id="spaceship" /></span></p>
          <p className="tabular-nums">{lys(report?.fromEarth ?? 0)} light-years from Earth</p>
          <p className="tabular-nums">Worlds visited: {report?.visited ?? 0}</p>
        </div>
        <button type="button" onClick={onLeave} className={go}>Leave ship</button>
      </div>
      <div className="space-y-3">
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" disabled={!next || report?.auto === next.id} className={go} onClick={() => { if (next) controls.current.auto = { xyz: next.xyz, id: next.id }; }}>
            {report?.auto && report.auto !== "Earth" ? `Flying to TOI-${report.auto}` : next ? `Take me to TOI-${next.id}, ${lys(next.ly)} light-years` : "No unvisited worlds here"}
          </button>
          <button type="button" className={go} disabled={(report?.fromEarth ?? 0) < 6} onClick={() => { controls.current.auto = { xyz: [0, 0, 0], id: "Earth" }; }}>{report?.auto === "Earth" ? "Heading home" : "Take me home"}</button>
        </div>
        <p className="mx-auto w-fit rounded-md bg-space-950/80 px-3 py-1.5 text-center text-sm text-slate-200 [@media(pointer:coarse)]:hidden">Arrow keys steer. <b>W</b> faster, <b>S</b> slower, <b>Space</b> stop, <b>Esc</b> leave.</p>
        <div className="hidden items-end justify-between pb-[env(safe-area-inset-bottom)] [@media(pointer:coarse)]:flex">
          <div ref={pad} role="application" aria-label="Steering stick" onPointerDown={steer} onPointerMove={steer} onPointerUp={release} onPointerCancel={release} className="pointer-events-auto relative h-32 w-32 touch-none select-none rounded-full border border-space-600 bg-space-900/70">
            <span className="absolute left-1/2 top-1/2 -ml-7 -mt-7 h-14 w-14 rounded-full border border-cyan-300 bg-cyan-400/30" style={{ transform: `translate(${knob[0] * 40}px, ${knob[1] * 40}px)` }} />
          </div>
          <div className="flex flex-col gap-2">
            <button type="button" className={big} {...hold({ thrust: 1 }, { thrust: 0 })}>Faster</button>
            <button type="button" className={big} {...hold({ thrust: -1 }, { thrust: 0 })}>Slower</button>
          </div>
        </div>
      </div>
    </div>
  );
}
