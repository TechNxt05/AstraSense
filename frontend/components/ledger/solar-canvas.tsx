"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import { PLANETS, orbit, planetAt, planetPath, type Orbit, type OrbitRow, type V3 } from "@/lib/orbit";

export interface Body3 { id: string; planet?: number; row?: OrbitRow }
export interface SolarHandle { zoom: (f: number) => void; focus: (id: string | null) => void }
const RAD = Math.PI / 180;

/** The Solar System from above. `jd` is a ref so time can run without re-rendering the page. */
export function SolarCanvas({ rows, jd, picked, handle, onPick, start = { yaw: -60, pitch: 38, dist: 5.2 }, label, compact = false }: {
  rows: OrbitRow[]; jd: MutableRefObject<number>; picked: string | null; handle?: MutableRefObject<SolarHandle | null>; onPick?: (id: string | null) => void;
  start?: { yaw: number; pitch: number; dist: number }; label?: string; compact?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef({ picked, onPick, label }); live.current = { picked, onPick, label };

  useEffect(() => {
    const canvas = ref.current, g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 1, H = 1, dpr = 1;
    const ro = new ResizeObserver(() => { dpr = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; canvas.width = W * dpr; canvas.height = H * dpr; }); ro.observe(canvas);
    const rocks = rows.map((r) => ({ id: r[0], o: orbit(r), hot: r[8] !== null && r[8] >= -2 }));
    const byId = new Map(rocks.map((r) => [r.id, r]));
    const rings = PLANETS.map((p) => planetPath(p.body, p.days, jd.current));
    const cam = { ...start }; let centre: V3 = [0, 0, 0], follow: string | null = null, want = start.dist, touched = compact;
    let R: V3 = [1, 0, 0], U: V3 = [0, 1, 0], F: V3 = [0, 0, 1];
    const aim = () => { const [cy, sy, cp, sp] = [Math.cos(cam.yaw * RAD), Math.sin(cam.yaw * RAD), Math.cos(cam.pitch * RAD), Math.sin(cam.pitch * RAD)]; R = [-sy, cy, 0]; U = [-cy * sp, -sy * sp, cp]; F = [-cy * cp, -sy * cp, -sp]; };
    const focal = () => Math.min(W, H) * 1.1;
    const project = (p: V3): [number, number, number] | null => {
      const d: V3 = [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]], z = d[0] * F[0] + d[1] * F[1] + d[2] * F[2] + cam.dist;
      if (z < cam.dist * 0.04) return null;
      const k = focal() / z; return [W / 2 + (d[0] * R[0] + d[1] * R[1] + d[2] * R[2]) * k, H / 2 - (d[0] * U[0] + d[1] * U[1] + d[2] * U[2]) * k, z];
    };
    const zoomAt = (x: number, y: number, f: number) => {
      const d0 = cam.dist, d1 = Math.max(0.03, Math.min(90, d0 * f)), k = (d0 - d1) / focal(), [dx, dy] = [(x - W / 2) * k, (H / 2 - y) * k];
      if (!follow || f > 1) centre = [0, 1, 2].map((i) => centre[i] + R[i] * dx + U[i] * dy) as V3;
      cam.dist = want = d1; touched = true;
    };
    const place = (id: string): V3 | null => { const i = PLANETS.findIndex((p) => p.name === id); return i >= 0 ? planetAt(PLANETS[i].body, jd.current) : id === "Sun" ? [0, 0, 0] : byId.get(id)?.o.at(jd.current) ?? null; };
    if (handle) handle.current = { zoom: (f) => { want = Math.max(0.03, Math.min(90, want * f)); touched = true; }, focus: (id) => { follow = id; touched = true; if (id) want = Math.min(want, PLANETS.findIndex((p) => p.name === id) > 3 ? 8 : 2.2); else { want = start.dist; follow = "Sun"; } } };

    let spots: Array<{ id: string; x: number; y: number; r: number }> = [];
    const line = (path: V3[], colour: string, width: number) => { g.strokeStyle = colour; g.lineWidth = width; g.beginPath(); let pen = false; for (const p of path) { const s = project(p); if (!s) { pen = false; continue; } if (pen) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); pen = true; } g.stroke(); };
    const say = (t: string, x: number, y: number, c: string, font = "600 13px system-ui") => { g.font = font; g.textAlign = "center"; g.lineWidth = 4; g.strokeStyle = "rgba(3,5,11,.9)"; g.strokeText(t, x, y); g.fillStyle = c; g.fillText(t, x, y); };
    const cache = new Map<Orbit, V3[]>();

    let raf = 0, last = performance.now(), visible = true;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame); const dt = Math.min(0.1, (t - last) / 1000); last = t; if (!visible) return;
      const ease = still ? 1 : 1 - Math.exp(-dt * 4); cam.dist *= (want / cam.dist) ** ease;
      if (!touched && !still) cam.yaw += dt * 2.5;
      if (follow) { const p = place(follow); if (p) centre = centre.map((c, i) => c + (p[i] - c) * ease) as V3; }
      aim(); const chosen = live.current.picked, now = jd.current;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = "#04060D"; g.fillRect(0, 0, W, H); spots = [];
      PLANETS.forEach((p, i) => line(rings[i], p.name === "Earth" ? "rgba(91,184,255,.75)" : "rgba(148,163,184,.28)", p.name === "Earth" ? 1.8 : 1));
      const size = cam.dist < 1.5 ? 3 : cam.dist < 9 ? 2.1 : 1.5;
      for (const hot of [false, true]) {
        g.fillStyle = hot ? "#FBBF24" : "rgba(186,200,224,.72)";
        for (const r of rocks) { if (r.hot !== hot) continue; const s = project(r.o.at(now)); if (!s || s[0] < 0 || s[0] > W || s[1] < 0 || s[1] > H) continue; const q = hot ? size + 2.5 : size; if (hot) { g.beginPath(); g.arc(s[0], s[1], q, 0, 7); g.fill(); } else g.fillRect(s[0] - q / 2, s[1] - q / 2, q, q); spots.push({ id: r.id, x: s[0], y: s[1], r: q }); }
      }
      const sun = project([0, 0, 0]);
      if (sun) { const gl = g.createRadialGradient(sun[0], sun[1], 2, sun[0], sun[1], 26); gl.addColorStop(0, "#FFF3C4"); gl.addColorStop(0.35, "#FFC94D"); gl.addColorStop(1, "#FFC94D00"); g.fillStyle = gl; g.beginPath(); g.arc(sun[0], sun[1], 26, 0, 7); g.fill(); spots.push({ id: "Sun", x: sun[0], y: sun[1], r: 9 }); }
      const taken: Array<[number, number]> = sun ? [[sun[0], sun[1]]] : []; if (sun) say("Sun", sun[0], sun[1] + 30, "#FFE9A8");
      const drawPlanet = (i: number) => {
        const p = PLANETS[i], s = project(planetAt(p.body, now)); if (!s) return;
        g.fillStyle = p.colour; g.beginPath(); g.arc(s[0], s[1], p.r, 0, 7); g.fill(); spots.push({ id: p.name, x: s[0], y: s[1], r: p.r });
        if (p.name === "Earth" || p.name === chosen || !taken.some(([x, y]) => Math.abs(x - s[0]) < 46 && Math.abs(y - s[1]) < 24)) { taken.push([s[0], s[1]]); say(p.name, s[0], s[1] + p.r + 15, p.colour); }
      };
      [2, 4, 5, 6, 7, 3, 1, 0].forEach(drawPlanet);
      const rock = chosen ? byId.get(chosen) : undefined;
      if (rock) {
        let path = cache.get(rock.o); if (!path) { path = rock.o.path(360); cache.set(rock.o, path); }
        line(path, "#22D3EE", 1.8); const s = project(rock.o.at(now));
        if (s) { g.fillStyle = "#67E8F9"; g.beginPath(); g.arc(s[0], s[1], 5.5, 0, 7); g.fill(); g.strokeStyle = "#67E8F9"; g.beginPath(); g.arc(s[0], s[1], 12, 0, 7); g.stroke(); say(live.current.label ?? rock.id, s[0], s[1] - 19, "#A5F3FC"); }
      }
    };
    raf = requestAnimationFrame(frame);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(canvas);

    const held = new Map<number, [number, number]>(); let moved = 0, gap = 0, wheelOk = false;
    const at = (e: MouseEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const down = (e: PointerEvent) => { held.set(e.pointerId, at(e)); moved = held.size > 1 ? 99 : 0; gap = 0; wheelOk = true; canvas.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      const a = held.get(e.pointerId); if (!a) return; const b = at(e); held.set(e.pointerId, b);
      if (held.size === 2) { const [m, n] = [...held.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); if (gap && d) zoomAt((m[0] + n[0]) / 2, (m[1] + n[1]) / 2, gap / d); gap = d; return; }
      moved += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); if (moved < 6) return; touched = true;
      cam.yaw -= (b[0] - a[0]) * 0.3; cam.pitch = Math.max(-89, Math.min(89, cam.pitch + (b[1] - a[1]) * 0.3));
    };
    const up = (e: PointerEvent) => {
      const tap = held.has(e.pointerId) && moved < 6 && e.type === "pointerup"; held.delete(e.pointerId); gap = 0; if (!tap || !live.current.onPick) return;
      const [x, y] = at(e); let best: string | null = null, score = e.pointerType === "touch" ? 24 : 12;
      for (const s of spots) { const d = Math.hypot(s.x - x, s.y - y) - s.r; if (d <= score) { score = d; best = s.id; } }
      live.current.onPick(best);
    };
    const wheel = (e: WheelEvent) => { if (!wheelOk && !e.ctrlKey) return; e.preventDefault(); zoomAt(...at(e), Math.exp(Math.max(-240, Math.min(240, e.deltaY)) * 0.0016)); };
    const leave = () => { wheelOk = false; };
    canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("wheel", wheel, { passive: false }); canvas.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up); canvas.removeEventListener("wheel", wheel); canvas.removeEventListener("pointerleave", leave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the drawing restarts only when the asteroids change
  }, [rows]);

  return <canvas ref={ref} role="img" aria-label="Map of the Solar System with asteroids moving around the Sun" className={`absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing ${compact ? "touch-pan-y" : "touch-none"}`} />;
}
