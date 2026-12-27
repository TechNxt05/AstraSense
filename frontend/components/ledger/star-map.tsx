"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type MutableRefObject } from "react";
import type { V3 } from "@/lib/orbit";
import { REACH, drawShip, newShip, speedOf, step, type ShipInput, type ShipReport, type ShipState } from "@/lib/ship";
import { crossing, direction, oddsColour, type Sky, type Worlds } from "@/lib/worlds";

export type Filter = "all" | "likely" | "now" | "confirmed";
/** yaw/pitch: where we look, in degrees on the sky. zoom: how far we stand back from `at` (Earth unless given), 0 to 1. ly: distance from Earth. */
export interface View { yaw: number; pitch: number; zoom: number; at?: V3; ly?: number }
export interface MapHandle { zoom: (amount: number) => void }
export interface Picked { xyz: V3; toi: string; ly: number; p: number | null; ends: number | null }

export const MAX_LY = 9800;
export const zoomToLy = (z: number) => (z <= 0 ? 0 : 2 * (Math.exp(z * 8.5) - 1));
export const lyToZoom = (ly: number) => Math.log(ly / 2 + 1) / 8.5;

const get = async <T,>(url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return (await r.json()) as T;
};
export const useWorlds = () => useQuery({ queryKey: ["worlds"], queryFn: () => get<Worlds>("/worlds.json"), staleTime: Infinity });
const useSky = () => useQuery({ queryKey: ["sky"], queryFn: () => get<Sky>("/sky/stars.json"), staleTime: Infinity });

// The camera sits behind Earth at distance D, looking past it. At D = 0 that is simply the night sky.
const VERT = `
attribute vec3 pos; attribute vec4 col; attribute float size; attribute float kind;
uniform mat3 cam; uniform vec3 P; uniform float D, E, near, focal, aspect, dpr, time; varying vec4 c; varying float k;
void main() {
  vec3 q = pos - P; vec3 v = vec3(dot(q, cam[0]), dot(q, cam[1]), dot(q, cam[2]) + D);
  gl_Position = vec4(v.x * focal / aspect, v.y * focal, 0.0, v.z);
  float s = size; c = col; k = kind;
  if (kind == 1.0) { float d0 = length(pos); float f = clamp((d0 + 80.0) / (length(v) + 80.0), 0.12, 1.0); c.a *= f; s *= mix(0.6, 1.0, f); }
  if (kind == 5.0) c.a *= clamp(1.0 - E / 420.0, 0.05, 1.0);
  if (kind == 3.0) s *= 1.0 + 0.45 * sin(time * 3.0 + pos.x);
  if (near > 0.0) { float close = 1.0 / (1.0 + length(v) / 14.0); s *= 1.0 + 9.0 * close; if (kind == 1.0) c.a = max(c.a, 0.3); }
  gl_PointSize = min(s, 64.0) * dpr;
}`;
const FRAG = `
precision mediump float; varying vec4 c; varying float k; uniform float line;
void main() {
  if (line > 0.0) { gl_FragColor = vec4(c.rgb, c.a * line); return; }
  float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
  float a = k == 3.0 ? max(smoothstep(0.42, 0.3, r), smoothstep(0.2, 0.0, abs(r - 0.8)) * 0.8) : smoothstep(1.0, 0.35, r);
  gl_FragColor = vec4(c.rgb, c.a * a);
}`;

interface Dot { xyz: V3; pick: Picked }
const HOME: V3 = [0, 0, 0];

export function StarMap({ target, filter, onPick, onView, handle, flying = false, controls, onShip, teaser = false, className }: {
  target: View; filter: Filter; onPick?: (p: Picked | null) => void; onView?: (v: View) => void; handle?: MutableRefObject<MapHandle | null>;
  flying?: boolean; controls?: MutableRefObject<ShipInput>; onShip?: (r: ShipReport) => void; teaser?: boolean; className?: string;
}) {
  const gl = useRef<HTMLCanvasElement>(null), text = useRef<HTMLCanvasElement>(null);
  const { data: worlds, isError: e1 } = useWorlds();
  const { data: sky, isError: e2 } = useSky();
  const [broken, setBroken] = useState(false);
  const view = useRef<View>({ ...target }), goal = useRef<View>(target), touched = useRef(0);
  const cb = useRef({ onPick, onView, onShip, flying }), ship = useRef<ShipState | null>(null);
  cb.current = { onPick, onView, onShip, flying };
  useEffect(() => { goal.current = target; }, [target]);

  useEffect(() => {
    const canvas = gl.current, over = text.current;
    if (!canvas || !over || !worlds || !sky) return;
    const g = canvas.getContext("webgl", { antialias: true, alpha: false });
    const ink = over.getContext("2d");
    if (!g || !ink) { setBroken(true); return; }
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const shader = (type: number, src: string) => { const s = g.createShader(type)!; g.shaderSource(s, src); g.compileShader(s); return s; };
    const prog = g.createProgram()!;
    g.attachShader(prog, shader(g.VERTEX_SHADER, VERT)); g.attachShader(prog, shader(g.FRAGMENT_SHADER, FRAG)); g.linkProgram(prog);
    if (!g.getProgramParameter(prog, g.LINK_STATUS)) { setBroken(true); return; }
    g.useProgram(prog); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.clearColor(0.012, 0.018, 0.045, 1);
    const U = Object.fromEntries(["cam", "P", "D", "E", "near", "focal", "aspect", "dpr", "time", "line"].map((n) => [n, g.getUniformLocation(prog, n)]));

    // One vertex: position, colour, size, kind (1 star, 2 candidate, 3 crossing now)
    const at = (ra: number, dec: number, ly: number) => direction(ra, dec).map((v) => v * ly) as V3;
    const points: number[] = [], rings: number[] = [], wires: number[] = [], dots: Dot[] = [];
    const starPos = sky.stars.map((s) => at(s[0], s[1], s[2]));
    sky.stars.forEach((s, i) => points.push(...starPos[i], 0.86, 0.91, 1, Math.min(1, 1.05 - s[3] * 0.12), Math.max(1.8, 7.2 - s[3] * 1.15), 1));
    for (const [a, b, orion] of sky.lines) for (const i of [a, b]) wires.push(...starPos[i], ...(orion ? [1, 0.8, 0.3, 0.95, 1, 6] : [0.45, 0.6, 0.95, 0.5, 1, 5]));
    const now = Date.now();
    if (filter !== "confirmed") for (const w of worlds.open) {
      const ends = crossing(w, now);
      if ((filter === "likely" && w[4] < 0.65) || (filter === "now" && ends === null)) continue;
      const xyz = at(w[1], w[2], w[3]);
      (ends !== null ? rings : points).push(...xyz, ...oddsColour(w[4]), ends !== null ? 1 : 0.62, ends !== null ? 15 : 3.4, ends !== null ? 3 : 2);
      dots.push({ xyz, pick: { xyz, toi: w[0], ly: w[3], p: w[4], ends } });
    }
    if (filter === "confirmed") for (const w of worlds.confirmed) {
      const xyz = at(w[1], w[2], w[3]);
      points.push(...xyz, 0.3, 0.92, 0.62, 0.85, 4.2, 2);
      dots.push({ xyz, pick: { xyz, toi: w[0], ly: w[3], p: null, ends: null } });
    }
    points.push(...rings); // drawn last, so they sit on top
    const buffer = (d: number[]) => { const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW); return b; };
    const pb = buffer(points), wb = buffer(wires);
    const bind = (b: WebGLBuffer | null) => {
      g.bindBuffer(g.ARRAY_BUFFER, b);
      ([["pos", 3, 0], ["col", 4, 12], ["size", 1, 28], ["kind", 1, 32]] as const).forEach(([n, len, off]) => {
        const l = g.getAttribLocation(prog, n);
        g.enableVertexAttribArray(l); g.vertexAttribPointer(l, len, g.FLOAT, false, 36, off);
      });
    };

    let W = 1, H = 1, dpr = 1;
    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
      for (const c of [canvas, over]) { c.width = W * dpr; c.height = H * dpr; }
      g.viewport(0, 0, canvas.width, canvas.height);
    };
    const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

    let basis = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], D = 0, E = 0, P: V3 = view.current.at ?? HOME;
    const focal = () => (W < H ? 1.15 : 1.5);
    const project = (p: readonly number[]) => {
      const [x, y, z] = basis.map((b) => (p[0] - P[0]) * b[0] + (p[1] - P[1]) * b[1] + (p[2] - P[2]) * b[2]);
      return z + D <= 0.001 ? null : [((x * focal() * H) / W / (z + D) + 1) * W / 2, (1 - (y * focal()) / (z + D)) * H / 2] as const;
    };

    const labels = () => {
      ink.setTransform(dpr, 0, 0, dpr, 0, 0); ink.clearRect(0, 0, W, H); ink.textAlign = "center";
      const say = (t: string, p: readonly number[], dy: number, font: string, fill: string) => {
        const s = project(p);
        if (s && s[0] > 30 && s[0] < W - 30 && s[1] > 16 && s[1] < H - 10) { ink.font = font; ink.fillStyle = fill; ink.fillText(t, s[0], s[1] + dy); }
      };
      const near = Math.max(0, 1 - E / 60), mid = Math.max(0, 1 - E / 1200);
      if (near > 0) for (const [n, ra, dec] of sky.constellations) say(n, at(ra, dec, 1e5), 0, "13px system-ui", `rgba(148,175,230,${0.75 * near})`);
      if (mid > 0) sky.stars.forEach((s, i) => s[4] && say(s[4], starPos[i], -10, "12px system-ui", `rgba(235,240,255,${0.85 * mid})`));
      if (E > 4) {
        const s = project([0, 0, 0]);
        if (s) {
          ink.fillStyle = "#FDE68A"; ink.beginPath(); ink.arc(s[0], s[1], 4, 0, 7); ink.fill();
          ink.font = "600 14px system-ui"; ink.lineWidth = 5; ink.strokeStyle = "rgba(3,5,11,0.9)"; ink.strokeText("You are here", s[0], s[1] + 22); ink.fillText("You are here", s[0], s[1] + 22);
        }
      }
    };

    const dust: V3[] = Array.from({ length: 90 }, () => [(Math.random() - 0.5) * 12, (Math.random() - 0.5) * 8, 0.5 + Math.random() * 10]);
    let wasFlying = false, arrived: string | null = null, toldShip = 0;
    /** Steer the ship and put the camera where it is. */
    const fly = (dt: number, t: number) => {
      const v = view.current, q = controls!.current;
      if (!wasFlying || !ship.current) {
        const f = direction(v.yaw, v.pitch); ship.current = { ...newShip(v.yaw, v.pitch, P.map((c, i) => c - f[i] * D) as V3), visited: ship.current?.visited ?? new Set() };
      }
      const s = ship.current, goalId = q.auto?.id ?? null;
      if (step(s, q, dt) && goalId) { arrived = goalId; if (goalId !== "Earth") s.visited.add(goalId); }
      Object.assign(v, { yaw: s.yaw, pitch: s.pitch, zoom: 0, at: s.pos }); goal.current = { ...v };
      if (t - toldShip < 250) return;
      toldShip = t; let next: ShipReport["next"] = null;
      for (const o of dots) {
        const ly = Math.hypot(o.xyz[0] - s.pos[0], o.xyz[1] - s.pos[1], o.xyz[2] - s.pos[2]);
        if (ly < REACH) s.visited.add(o.pick.toi);
        if ((!next || ly < next.ly) && !s.visited.has(o.pick.toi) && (o.pick.p === null || o.pick.p >= 0.5)) next = { id: o.pick.toi, ly, xyz: o.xyz };
      }
      cb.current.onShip?.({ speed: speedOf(s.throttle), fromEarth: Math.hypot(...s.pos), visited: s.visited.size, auto: q.auto?.id ?? null, next, arrived });
      if (arrived) { const hit = dots.find((o) => o.pick.toi === arrived); if (hit) cb.current.onPick?.(hit.pick); arrived = null; }
    };

    let raf = 0, last = performance.now(), visible = true, told = 0;
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((t - last) / 1000, 0.1); last = t;
      if (!visible) return;
      const v = view.current, q = goal.current, ease = still ? 1 : 1 - Math.exp(-dt * 1.7);
      const flown = cb.current.flying && controls;
      if (flown) fly(dt, t);
      wasFlying = Boolean(flown);
      if (!flown && t > touched.current) {
        const [p0, p1] = [v.at ?? HOME, q.at ?? HOME]; v.at = p0.map((c, i) => c + (p1[i] - c) * ease) as V3;
        v.zoom += (q.zoom - v.zoom) * ease; v.pitch += (q.pitch - v.pitch) * ease;
        v.yaw += ((((q.yaw - v.yaw) % 360) + 540) % 360 - 180) * ease;
        if (!still && v.zoom > 0.3 && Math.abs(q.zoom - v.zoom) < 0.02) goal.current = { ...q, yaw: q.yaw + dt * (teaser ? 5 : 3) };
      }
      D = zoomToLy(v.zoom); P = v.at ?? HOME;
      const a = (v.yaw * Math.PI) / 180, d = (v.pitch * Math.PI) / 180, [ca, sa, cd, sd] = [Math.cos(a), Math.sin(a), Math.cos(d), Math.sin(d)];
      basis = [[sa, -ca, 0], [-sd * ca, -sd * sa, cd], [cd * ca, cd * sa, sd]];
      E = Math.hypot(...P.map((c, i) => c - basis[2][i] * D));
      g.clear(g.COLOR_BUFFER_BIT);
      g.uniformMatrix3fv(U.cam, false, basis.flat()); g.uniform1f(U.D, D); g.uniform3f(U.P, ...P); g.uniform1f(U.E, E); g.uniform1f(U.near, flown ? 1 : 0); g.uniform1f(U.focal, focal()); g.uniform1f(U.aspect, W / H);
      g.uniform1f(U.dpr, dpr); g.uniform1f(U.time, still ? 0 : t / 1000);
      const wire = Math.max(0, 1 - E / 4000);
      if (wire > 0) { bind(wb); g.uniform1f(U.line, wire); g.drawArrays(g.LINES, 0, wires.length / 9); }
      bind(pb); g.uniform1f(U.line, 0); g.drawArrays(g.POINTS, 0, points.length / 9);
      labels();
      if (flown && ship.current) drawShip(ink, W, H, ship.current, dt, t, dust, still);
      if (t - told > 150) { told = t; cb.current.onView?.({ ...v, ly: E }); }
    };
    raf = requestAnimationFrame(frame);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(canvas);

    // Hand control
    const held = new Map<number, { x: number; y: number }>(); let moved = 0, gap = 0, side = 1, engaged = false;
    const hold = () => { touched.current = performance.now() + 60; goal.current = { ...view.current }; };
    /** Zoom towards the pointer: whatever is under it stays under it. Close in, we fly forward instead. */
    const zoomAt = (x: number, y: number, amount: number) => {
      const v = view.current, k = (focal() * H) / 2, [ox, oy] = [(x - W / 2) / k, (H / 2 - y) / k], p = v.at ?? HOME, d0 = zoomToLy(v.zoom);
      if (amount < 0 && d0 < 5) {
        const go = Math.max(3, E * 0.12) * Math.min(2, -amount / 0.1), n = Math.hypot(1, ox, oy);
        v.at = p.map((c, i) => c + ((basis[2][i] + basis[0][i] * ox + basis[1][i] * oy) / n) * go) as V3;
        if (Math.hypot(...v.at) > MAX_LY) v.at = p;
      } else {
        v.zoom = Math.min(1, Math.max(0, v.zoom + amount)); const shift = d0 - zoomToLy(v.zoom);
        v.at = amount < 0 ? p.map((c, i) => c + (basis[0][i] * ox + basis[1][i] * oy) * shift) as V3 : p.map((c) => (Math.abs(c) < 0.5 ? 0 : c * 0.94)) as V3; // backing out drifts home
      }
      hold();
    };
    if (handle) handle.current = { zoom: (amount) => zoomAt(W / 2, H / 2, amount) };
    const down = (e: PointerEvent) => {
      if (!teaser && cb.current.flying) canvas.focus({ preventScroll: true });
      held.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = held.size > 1 ? 99 : 0; gap = 0; engaged = true;
      side = E < 150 || D < 60 ? 1 : -1; // inside we drag the sky, outside we drag the cloud
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      const p = held.get(e.pointerId); if (!p) return;
      const [dx, dy] = [e.clientX - p.x, e.clientY - p.y]; held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (held.size === 2) {
        const [m, n] = [...held.values()], now = Math.hypot(m.x - n.x, m.y - n.y);
        if (gap && !cb.current.flying) { const b = canvas.getBoundingClientRect(); zoomAt((m.x + n.x) / 2 - b.left, (m.y + n.y) / 2 - b.top, (gap - now) / 500); }
        gap = now; return;
      }
      moved += Math.abs(dx) + Math.abs(dy); if (moved < 5 || cb.current.flying) return;
      const v = view.current, k = 75 / H;
      v.yaw += side * dx * k; v.pitch = Math.max(-88, Math.min(88, v.pitch + side * dy * k)); hold();
    };
    const up = (e: PointerEvent) => {
      const tap = held.has(e.pointerId) && moved < 5 && e.type === "pointerup"; held.delete(e.pointerId); gap = 0;
      if (!tap) return;
      const box = canvas.getBoundingClientRect(), [x, y] = [e.clientX - box.left, e.clientY - box.top];
      let best: Dot | null = null, score = e.pointerType === "touch" ? 26 : 16;
      for (const o of dots) {
        const s = project(o.xyz); if (!s) continue;
        const r = Math.hypot(s[0] - x, s[1] - y) - (o.pick.ends !== null ? 6 : 0);
        if (r < score) { score = r; best = o; }
      }
      cb.current.onPick?.(best?.pick ?? null);
    };
    // The page keeps scrolling normally until someone has clicked into the map.
    const wheel = (e: WheelEvent) => { if (!engaged && !e.ctrlKey) return; e.preventDefault(); if (cb.current.flying) return; const b = canvas.getBoundingClientRect(); zoomAt(e.clientX - b.left, e.clientY - b.top, Math.max(-240, Math.min(240, e.deltaY)) * 0.0006); };
    const leave = () => { engaged = false; };
    if (!teaser) {
      canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up); canvas.addEventListener("wheel", wheel, { passive: false }); canvas.addEventListener("pointerleave", leave);
    }
    const lost = (e: Event) => { e.preventDefault(); setBroken(true); };
    canvas.addEventListener("webglcontextlost", lost);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up); canvas.removeEventListener("wheel", wheel); canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("webglcontextlost", lost);
      g.deleteBuffer(pb); g.deleteBuffer(wb); g.deleteProgram(prog);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handle and controls are refs
  }, [worlds, sky, filter, teaser]);

  return (
    <div className={`relative overflow-hidden bg-[#03050B] ${className ?? ""}`}>
      <canvas ref={gl} aria-label="3D map of stars with possible planets around Earth" role="img"
        className={`absolute inset-0 h-full w-full ${teaser ? "" : flying ? "touch-none" : "cursor-grab touch-pan-y active:cursor-grabbing"}`} />
      <canvas ref={text} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      {(broken || e1 || e2) && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-slate-300">The 3D map can&apos;t run in this browser. {teaser ? "" : "The list below has the same planets."}</p>}
      {!broken && !e1 && !e2 && (!worlds || !sky) && <p className="absolute inset-0 grid place-items-center text-sm text-slate-400">Loading the stars</p>}
    </div>
  );
}
