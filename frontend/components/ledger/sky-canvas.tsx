"use client";

import { useEffect, useRef, type MutableRefObject } from "react";
import { skyPhoto } from "@/lib/use-sky";
import { azAlt, dot, localToStars, lookAt, mix, phoneBasis, spin, unit, type Basis, type SkyObject, type Vec } from "@/lib/skymath";
import { direction, type Sky } from "@/lib/worlds";

export interface Aim { az: number; alt: number; fov: number }
export interface SkyHandle { zoom: (factor: number) => void; look: (o: SkyObject, fov?: number) => void }
export interface Seen { o: SkyObject; az: number; alt: number }

const RAD = Math.PI / 180, MIN_FOV = 0.25, MAX_FOV = 95;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** Real star colours, from blue-white to orange. */
const tint = (ci = 0.6) => (ci < 0 ? "#C4D4FF" : ci < 0.3 ? "#E4EBFF" : ci < 0.7 ? "#FFFBF2" : ci < 1.1 ? "#FFE9C4" : ci < 1.5 ? "#FFD29B" : "#FFB879");
const SOLAR_TINT: Record<string, string> = { Sun: "#FFE07A", Moon: "#F1EEE4", Mercury: "#C9C0B6", Venus: "#FFF3CF", Mars: "#FF8A5C", Jupiter: "#FFE0B5", Saturn: "#F5DFA3", Uranus: "#B5F0F5", Neptune: "#93ABFF", Pluto: "#D9C7B0" };

interface Props {
  stars: SkyObject[]; deep: SkyObject[]; solar: SkyObject[]; worlds: SkyObject[]; names: SkyObject[]; figures: Sky;
  ms: number; place: { lat: number; lon: number }; phone: boolean; picked: SkyObject | null; start: Aim;
  handle: MutableRefObject<SkyHandle | null>; onPick: (o: SkyObject | null) => void; onView: (aim: Aim, seen: Seen[]) => void; onSensor: (works: boolean) => void;
}

export function SkyCanvas(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const live = useRef(props); live.current = props;
  const aim = useRef<Aim>(props.start), turn = useRef(0);

  useEffect(() => {
    const canvas = ref.current, g = canvas?.getContext("2d");
    if (!canvas || !g) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let W = 1, H = 1, dpr = 1;
    const resize = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = canvas.clientWidth || 1; H = canvas.clientHeight || 1; canvas.width = W * dpr; canvas.height = H * dpr; };
    const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

    // ---- which way we are looking
    let key = "", toStars: (v: Vec) => Vec = (v) => v, up: Vec = [0, 0, 1], north: Vec = [1, 0, 0], west: Vec = [0, 1, 0];
    let basis: Basis = [[1, 0, 0], [0, 0, 1], [0, 1, 0]], smooth: Basis | null = null, sensor: Basis | null = null, goal: (Aim & { o?: SkyObject }) | null = null;
    const local = (v: Vec): Vec => [dot(v, north), dot(v, west), dot(v, up)];
    const spot = (v: Vec) => azAlt(local(v));
    const refresh = () => {
      const { ms, place } = live.current, next = `${Math.round(ms / 500)}|${place.lat}|${place.lon}`;
      if (next === key) return;
      const locked = key && aim.current.fov < 20 && !live.current.phone ? basis[2] : null; // zoomed in: stay on the same stars as the sky turns
      key = next; toStars = localToStars(ms, place.lat, place.lon);
      [north, west, up] = [toStars([1, 0, 0]), toStars([0, 1, 0]), toStars([0, 0, 1])];
      if (locked) Object.assign(aim.current, spot(locked));
    };
    const focal = () => Math.max(W, H) / 2 / Math.tan((aim.current.fov / 2) * RAD);
    const project = (v: Vec): readonly [number, number] | null => {
      const z = dot(v, basis[2]); if (z < 0.02) return null;
      const k = focal() / z; return [W / 2 + dot(v, basis[0]) * k, H / 2 - dot(v, basis[1]) * k];
    };
    const ray = (x: number, y: number, b = basis): Vec => { const f = focal(), [p, q] = [(x - W / 2) / f, (H / 2 - y) / f]; return unit([0, 1, 2].map((i) => b[2][i] + b[0][i] * p + b[1][i] * q) as unknown as Vec); };
    const aimBasis = () => lookAt(aim.current.az, aim.current.alt).map(toStars) as unknown as Basis;

    /** Turn the camera until the given spot in the sky sits under this pixel. */
    const pin = (x: number, y: number, s: { az: number; alt: number }) => {
      const a = aim.current;
      for (let i = 0; i < 6; i++) { const now = spot(ray(x, y, aimBasis())); a.az += ((s.az - now.az + 540) % 360) - 180; a.alt = clamp(a.alt + s.alt - now.alt, -89, 89); }
      basis = aimBasis();
    };
    /** Zoom, keeping whatever is under the pointer where it is. */
    const zoomAt = (x: number, y: number, factor: number) => {
      const a = aim.current; goal = null;
      const before = spot(ray(x, y)); a.fov = clamp(a.fov * factor, MIN_FOV, MAX_FOV);
      if (live.current.phone) return;
      pin(x, y, before);
    };
    live.current.handle.current = {
      zoom: (f) => { const a = goal ?? aim.current; const o = goal?.o; goal = { ...a, fov: clamp(a.fov * f, MIN_FOV, MAX_FOV), o }; },
      look: (o, fov) => { const s = spot(o.v); goal = { ...s, fov: fov ?? aim.current.fov, o }; },
    };

    // ---- photo of the patch we are zoomed into
    let photo: { img: HTMLImageElement; ra: number; dec: number; c: Vec; fov: number; born: number } | null = null, asked = "", calm = 0, was = "", busy: HTMLImageElement | null = null;
    const wantPhoto = (t: number) => {
      const a = aim.current, sign = `${a.fov.toFixed(2)}|${a.az.toFixed(a.fov < 2 ? 2 : 1)}|${a.alt.toFixed(a.fov < 2 ? 2 : 1)}`;
      if (sign !== was) { was = sign; calm = t; }
      if (a.fov > 14 || t - calm < 450 || live.current.phone) return;
      const c = basis[2], fov = Math.min(20, a.fov * 1.5);
      if (photo && photo.fov / a.fov > 1.25 && photo.fov / a.fov < 2.2 && Math.acos(clamp(dot(photo.c, c), -1, 1)) / RAD < a.fov * 0.15) return;
      const ra = ((Math.atan2(c[1], c[0]) / RAD) + 360) % 360, dec = Math.asin(clamp(c[2], -1, 1)) / RAD, url = skyPhoto(ra, dec, fov, 900);
      if (url === asked) return;
      asked = url; if (busy) busy.onload = null;
      const img = new Image(); busy = img;
      img.onload = () => { photo = { img, ra, dec, c: direction(ra, dec), fov, born: performance.now() }; };
      img.src = url;
    };
    const drawPhoto = (t: number) => {
      if (!photo || aim.current.fov > 16 || aim.current.fov > photo.fov * 3) return false;
      const p = project(photo.c), n = project(direction(photo.ra, clamp(photo.dec + (photo.dec > 89 ? -0.01 : 0.01), -90, 90)));
      if (!p || !n) return false;
      const s = photo.dec > 89 ? -1 : 1, size = (2 * focal() * Math.tan((photo.fov / 2) * RAD));
      g.save(); g.globalAlpha = Math.min(1, (t - photo.born) / 400) * clamp((16 - aim.current.fov) / 4, 0, 1); g.translate(p[0], p[1]); g.rotate(Math.atan2((n[0] - p[0]) * s, -(n[1] - p[1]) * s)); g.drawImage(photo.img, -size / 2, -size / 2, size, size); g.restore();
      return true;
    };

    // ---- drawing
    let shown: Array<{ o: SkyObject; x: number; y: number; r: number }> = [], boxes: number[][] = [];
    const say = (text: string, x: number, y: number, font: string, fill: string, force = false) => {
      g.font = font; const w = g.measureText(text).width / 2 + 4, box = [x - w, y - 13, x + w, y + 5];
      if (box[0] < 2 || box[2] > W - 2 || y < 14 || y > H - 4) return;
      if (!force && boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return;
      boxes.push(box); g.lineWidth = 3; g.strokeStyle = "rgba(3,5,11,.85)"; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
    };
    const disc = (o: SkyObject, x: number, y: number) => {
      const real = (o.size / 2) * RAD * focal(), r = Math.max(real, o.id === "Sun" ? 11 : o.id === "Moon" ? 9 : o.kind === "Moon of Jupiter" ? 1.8 : clamp(5 - o.mag * 0.55, 2.4, 7));
      const c = SOLAR_TINT[o.id] ?? "#E8E2D4";
      if (o.id === "Sun" || o.mag < -1) { const glow = g.createRadialGradient(x, y, r * 0.6, x, y, r * (o.id === "Sun" ? 4 : 2.4)); glow.addColorStop(0, `${c}88`); glow.addColorStop(1, `${c}00`); g.fillStyle = glow; g.beginPath(); g.arc(x, y, r * 4, 0, 7); g.fill(); }
      if (o.id !== "Moon") { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      else {
        const sunSpot = live.current.solar.find((s) => s.id === "Sun")!; // the lit side faces the Sun
        const [dx, dy] = [dot(sunSpot.v, basis[0]) - dot(o.v, basis[0]) * dot(sunSpot.v, o.v), dot(sunSpot.v, basis[1]) - dot(o.v, basis[1]) * dot(sunSpot.v, o.v)], lit = o.lit ?? 1;
        g.save(); g.translate(x, y); g.rotate(Math.atan2(-dy, dx)); g.fillStyle = "#3A3F4B"; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
        g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); g.ellipse(0, 0, r * Math.abs(1 - 2 * lit), r, 0, Math.PI / 2, -Math.PI / 2, lit < 0.5); g.fill(); g.restore();
      }
      return r;
    };

    let raf = 0, told = 0, visible = true, last = performance.now();
    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (t - last) / 1000); last = t;
      if (!visible) return;
      refresh();
      const p = live.current, a = aim.current;
      if (goal) {
        if (goal.o) Object.assign(goal, spot(goal.o.v));
        const e = still ? 1 : 1 - Math.exp(-dt * 4.5);
        if (!p.phone) { a.az += (((goal.az - a.az + 540) % 360) - 180) * e; a.alt += (goal.alt - a.alt) * e; }
        a.fov *= (goal.fov / a.fov) ** e;
        if (Math.abs(goal.fov / a.fov - 1) < 0.004 && (p.phone || Math.abs(goal.az - a.az) + Math.abs(goal.alt - a.alt) < a.fov / 500)) goal = null;
      }
      if (p.phone && sensor) {
        const k = 1 - Math.exp(-dt * 9), s = smooth;
        const f = unit(s ? mix(s[2], sensor[2], k) : sensor[2]), u0 = s ? mix(s[1], sensor[1], k) : sensor[1], d = dot(u0, f), u = unit([u0[0] - f[0] * d, u0[1] - f[1] * d, u0[2] - f[2] * d]);
        smooth = [[f[1] * u[2] - f[2] * u[1], f[2] * u[0] - f[0] * u[2], f[0] * u[1] - f[1] * u[0]], u, f];
        const held = spin(smooth, turn.current); basis = held.map(toStars) as unknown as Basis;
        const at = azAlt(held[2]); a.az = at.az; a.alt = clamp(at.alt, -89, 89);
      } else basis = aimBasis();

      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = "center"; g.fillStyle = "#04060D"; g.fillRect(0, 0, W, H);
      shown = []; boxes = [];
      const F = focal(), hasPhoto = drawPhoto(t); wantPhoto(t);
      const inside = (s: readonly [number, number] | null, m = 0) => s && s[0] > -m && s[0] < W + m && s[1] > -m && s[1] < H + m ? s : null;

      // Constellation lines
      if (a.fov > 6) {
        g.strokeStyle = `rgba(110,146,220,${clamp((a.fov - 6) / 30, 0.1, 0.42)})`; g.lineWidth = 1; g.beginPath();
        for (const [i, j] of p.figures.lines) { const [m, n] = [p.figures.stars[i], p.figures.stars[j]].map((s) => project(direction(s[0], s[1]))); if (m && n && (inside(m, 300) || inside(n, 300))) { g.moveTo(m[0], m[1]); g.lineTo(n[0], n[1]); } }
        g.stroke();
      }
      // Ground: the horizon is a straight line in this projection
      const [hr, hu, hf] = [dot(basis[0], up), dot(basis[1], up), dot(basis[2], up) * F];
      const height = (x: number, y: number) => (x - W / 2) * hr + (H / 2 - y) * hu + hf;
      const corners: Array<[number, number]> = [[0, 0], [W, 0], [W, H], [0, H]], ground: Array<[number, number]> = [];
      corners.forEach((c, i) => { const n = corners[(i + 1) % 4], [h1, h2] = [height(...c), height(...n)]; if (h1 < 0) ground.push(c); if (h1 < 0 !== h2 < 0) { const k = h1 / (h1 - h2); ground.push([c[0] + (n[0] - c[0]) * k, c[1] + (n[1] - c[1]) * k]); } });

      // Stars
      const faint = clamp(6.6 - (a.fov - 22) * 0.03, 4.4, 6.6), edge = Math.cos(Math.min(89, Math.atan(Math.hypot(W, H) / 2 / F) / RAD + 1) * RAD);
      for (const o of p.stars) {
        if (o.mag > faint) break;
        if (dot(o.v, basis[2]) < edge) continue;
        const s = inside(project(o.v), 4); if (!s) continue;
        const r = clamp((faint + 0.7 - o.mag) * 0.78, 0.7, 6);
        if (!hasPhoto) { g.globalAlpha = clamp(0.35 + (faint - o.mag) * 0.25, 0.35, 1); g.fillStyle = tint(o.ci); g.beginPath(); g.arc(s[0], s[1], r, 0, 7); g.fill(); }
        shown.push({ o, x: s[0], y: s[1], r });
      }
      g.globalAlpha = 1;
      const base = shown.length;
      if (a.fov < 30) for (const o of p.worlds) {
        if (dot(o.v, basis[2]) < edge) continue;
        const s = inside(project(o.v)); if (!s) continue;
        g.strokeStyle = o.kind === "Confirmed planet" ? "#4ADE80" : "#22D3EE"; g.lineWidth = 1.5; g.beginPath(); g.arc(s[0], s[1], 5, 0, 7); g.stroke();
        shown.push({ o, x: s[0], y: s[1], r: 5 }); if (a.fov < 9) say(o.name, s[0], s[1] + 20, "12px system-ui", "#A5F3FC");
      }
      for (const o of p.deep) {
        const s = o.mag > a.fov * -0.06 + 11 && o.mag < 90 ? null : inside(project(o.v)); if (!s) continue;
        const r = Math.max(5, (o.size / 2) * RAD * F);
        if (r < Math.max(W, H)) { g.strokeStyle = "rgba(196,181,253,.75)"; g.lineWidth = 1.2; g.setLineDash([3, 3]); g.beginPath(); g.arc(s[0], s[1], r, 0, 7); g.stroke(); g.setLineDash([]); }
        shown.push({ o, x: s[0], y: s[1], r: Math.min(r, 40) });
      }
      if (ground.length > 2) { g.fillStyle = "rgba(20,32,30,.72)"; g.beginPath(); ground.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); }
      for (const o of [...p.solar].sort((m, n) => n.mag - m.mag)) {
        if (o.kind === "Moon of Jupiter" && a.fov > 3) continue;
        const s = inside(project(o.v), 60); if (!s) continue;
        const r = disc(o, s[0], s[1]); shown.push({ o, x: s[0], y: s[1], r });
      }
      // Labels, most important first
      const top = shown.slice(base).reverse(), below = (o: SkyObject) => dot(o.v, up) < 0;
      for (const { o, x, y, r } of top) if (o.body || o.kind === "Moon of Jupiter") say(o.name, x, y + Math.min(r, H / 3) + 17, "600 14px system-ui", below(o) ? "#B9B08F" : "#FFF1BF", o.kind !== "Moon of Jupiter");
      ["N", "NE", "E", "SE", "S", "SW", "W", "NW"].forEach((n, i) => { const v = toStars([Math.cos(i * 45 * RAD), -Math.sin(i * 45 * RAD), 0]), s = project(v); if (s) say(n, s[0], s[1] - 5, `700 ${i % 2 ? 13 : 16}px system-ui`, "#86EFAC", true); });
      for (const { o, x, y, r } of shown) if (o.kind === "Star" && o.wiki.length > 0 && o.mag < (a.fov > 60 ? 1.8 : a.fov > 35 ? 2.8 : a.fov > 18 ? 4 : 7)) say(o.name, x, y - r - 5, "12px system-ui", "#E2E8F0");
      for (const { o, x, y, r } of top) if (o.size && !o.body && (a.fov < 45 || o.mag < 4.5) && r < H / 3) say(o.name, x, y + r + 15, "12px system-ui", "#DDD6FE");
      if (a.fov > 14) for (const o of p.names) { const s = inside(project(o.v)); if (!s) continue; say(o.name, s[0], s[1], "italic 13px system-ui", "rgba(150,178,235,.85)"); shown.push({ o, x: s[0], y: s[1], r: 14 }); }

      // The chosen thing: a ring, or an arrow towards it when it is out of view
      if (p.picked) {
        const now = p.solar.find((s) => s.id === p.picked!.id) ?? p.picked, s = inside(project(now.v), -8);
        g.strokeStyle = g.fillStyle = "#67E8F9"; g.lineWidth = 2;
        if (s) { g.beginPath(); g.arc(s[0], s[1], clamp((now.size / 2) * RAD * F + 8, 16, H / 2.4), 0, 7); g.stroke(); }
        else {
          const [dx, dy] = [dot(now.v, basis[0]), -dot(now.v, basis[1])], ang = Math.atan2(dy, dx), R = Math.min(W, H) / 2 - 34;
          g.save(); g.translate(W / 2 + Math.cos(ang) * R, H / 2 + Math.sin(ang) * R); g.save(); g.rotate(ang); g.beginPath(); g.moveTo(16, 0); g.lineTo(-10, -11); g.lineTo(-10, 11); g.fill(); g.restore(); g.restore();
          say(`${now.name} is this way`, W / 2 + Math.cos(ang) * (R - 62) * (Math.abs(Math.cos(ang)) > 0.6 ? 0.6 : 1), H / 2 + Math.sin(ang) * (R - 34), "600 13px system-ui", "#A5F3FC", true);
        }
      }
      if (p.phone && !p.picked) { g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.5; g.beginPath(); g.arc(W / 2, H / 2, 26, 0, 7); g.stroke(); }

      if (t - told > 350) {
        told = t;
        const rank = (o: SkyObject) => (o.body ? 0 : o.kind === "Moon of Jupiter" ? 1 : o.kind === "Star" ? 2 + o.mag * 0.5 : o.kind === "Constellation" ? 3 : o.toi ? (a.fov < 10 ? 2.5 : 6) : 3 + o.mag * 0.25);
        const seen = shown.filter(({ o, x, y }) => x > 0 && x < W && y > 0 && y < H && !(o.kind === "Star" && !o.wiki.length && a.fov > 5));
        // When pointing a phone, what is nearest the middle comes first.
        const off = (s: (typeof seen)[number]) => (p.phone ? Math.hypot(s.x - W / 2, s.y - H / 2) / (Math.min(W, H) / 9) : 0);
        p.onView({ ...a, az: ((a.az % 360) + 360) % 360 }, seen.sort((m, n) => rank(m.o) + off(m) - rank(n.o) - off(n)).slice(0, 14).map(({ o }) => ({ o, ...spot(o.v) })));
      }
    };
    raf = requestAnimationFrame(frame);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(canvas);

    // ---- motion sensor
    let good = false, offset: number | null = null;
    const tilt = (ev: DeviceOrientationEvent) => {
      if (!live.current.phone || ev.beta === null || ev.gamma === null || ev.alpha === null) return;
      let alpha = ev.alpha; const heading = (ev as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof heading === "number" && heading >= 0) { // iPhone: tie its free-running angle to the compass, which it reports best when held flat
        const want = ((360 - heading - alpha + 540) % 360) - 180;
        if (offset === null) offset = want; else if (Math.abs(ev.beta) < 50) offset += ((((want - offset) % 360) + 540) % 360 - 180) * 0.06;
        alpha += offset;
      }
      sensor = phoneBasis(alpha, ev.beta, ev.gamma, screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 0);
      if (!good) { good = true; live.current.onSensor(true); }
    };
    const event = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
    window.addEventListener(event, tilt as EventListener);

    // ---- hands
    const held = new Map<number, [number, number]>(); let moved = 0, gap = 0, wheelOk = false, grab = { az: 0, alt: 0 };
    const at = (e: PointerEvent | WheelEvent): [number, number] => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    const down = (e: PointerEvent) => { held.set(e.pointerId, at(e)); moved = held.size > 1 ? 99 : 0; gap = 0; wheelOk = true; grab = spot(ray(...at(e))); canvas.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      const from = held.get(e.pointerId); if (!from) return;
      const to = at(e); held.set(e.pointerId, to);
      if (held.size === 2) { const [m, n] = [...held.values()], d = Math.hypot(m[0] - n[0], m[1] - n[1]); if (gap && d) zoomAt((m[0] + n[0]) / 2, (m[1] + n[1]) / 2, gap / d); gap = d; grab = spot(ray(...[...held.values()][0])); return; }
      moved += Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]); if (moved < 6) return;
      goal = null; 
      if (live.current.phone) { turn.current -= (to[0] - from[0]) / focal() / RAD; return; } // line the picture up with the real sky
      pin(to[0], to[1], grab); grab = spot(ray(to[0], to[1])); // re-read, so hitting the top of the sky does not build up a jump
    };
    const up_ = (e: PointerEvent) => {
      const tap = held.has(e.pointerId) && moved < 6 && e.type === "pointerup"; held.delete(e.pointerId); gap = 0; if (held.size) grab = spot(ray(...[...held.values()][0])); if (!tap) return;
      const [x, y] = at(e), reach = e.pointerType === "touch" ? 26 : 14; let best: SkyObject | null = null, score = Infinity;
      for (const s of shown) { const d = Math.max(0, Math.hypot(s.x - x, s.y - y) - s.r); if (d > reach) continue; const q = d + (s.o.kind === "Constellation" ? 20 : s.o.kind === "Star" ? s.o.mag * 1.5 : s.o.body ? -12 : 2); if (q < score) { score = q; best = s.o; } }
      live.current.onPick(best);
    };
    const wheel = (e: WheelEvent) => { if (!wheelOk && !e.ctrlKey) return; e.preventDefault(); zoomAt(...at(e), Math.exp(clamp(e.deltaY, -240, 240) * 0.0016)); };
    const leave = () => { wheelOk = false; };
    const keys = (e: KeyboardEvent) => {
      const a = goal ?? aim.current, step = a.fov / 8, d = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] } as Record<string, [number, number]>)[e.key];
      if (d) goal = { az: a.az + d[0], alt: clamp(a.alt + d[1], -89, 89), fov: a.fov }; else if (e.key === "+" || e.key === "=") live.current.handle.current?.zoom(0.7); else if (e.key === "-") live.current.handle.current?.zoom(1.4); else return;
      e.preventDefault();
    };
    canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up_); canvas.addEventListener("pointercancel", up_);
    canvas.addEventListener("wheel", wheel, { passive: false }); canvas.addEventListener("pointerleave", leave); canvas.addEventListener("keydown", keys);
    const handle = live.current.handle;
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); window.removeEventListener(event, tilt as EventListener); handle.current = null;
      canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up_); canvas.removeEventListener("pointercancel", up_);
      canvas.removeEventListener("wheel", wheel); canvas.removeEventListener("pointerleave", leave); canvas.removeEventListener("keydown", keys);
    };
  }, []);

  return <canvas ref={ref} tabIndex={0} role="application" aria-label="Map of the sky. Drag or use the arrow keys to look around, plus and minus to zoom. The list below names what is in view."
    className="absolute inset-0 h-full w-full cursor-grab touch-none select-none active:cursor-grabbing focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-cyan-300" />;
}
