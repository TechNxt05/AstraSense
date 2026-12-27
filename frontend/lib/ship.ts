import type { V3 } from "./orbit";

/** What the pilot is asking for. turn: -1 left to 1 right. climb: -1 down to 1 up. thrust: -1 slower to 1 faster. */
export interface ShipInput { turn: number; climb: number; thrust: number; stop: boolean; auto: { xyz: V3; id: string } | null }
export interface ShipState { pos: V3; yaw: number; pitch: number; throttle: number; turn: number; climb: number; visited: Set<string> }
export interface ShipReport { speed: number; fromEarth: number; visited: number; auto: string | null; next: { id: string; ly: number; xyz: V3 } | null; arrived: string | null }

export const newInput = (): ShipInput => ({ turn: 0, climb: 0, thrust: 0, stop: false, auto: null });
export const newShip = (yaw: number, pitch: number, pos: V3): ShipState => ({ pos, yaw, pitch, throttle: 0.3, turn: 0, climb: 0, visited: new Set() });
/** Light-years per second. Grows quickly, because distances run from 4 to 9,000 light-years. */
export const speedOf = (throttle: number) => (throttle <= 0.005 ? 0 : 2 * (Math.exp(throttle * 6.2) - 1));
export const REACH = 6;

const RAD = Math.PI / 180;
export const heading = (yaw: number, pitch: number): V3 => [Math.cos(pitch * RAD) * Math.cos(yaw * RAD), Math.cos(pitch * RAD) * Math.sin(yaw * RAD), Math.sin(pitch * RAD)];

/** Move the ship on by dt seconds. Returns true when the autopilot has arrived. */
export function step(s: ShipState, q: ShipInput, dt: number): boolean {
  let [turn, climb] = [q.turn, q.climb], cruise: number | null = null, there = false;
  if (turn || climb || q.thrust || q.stop) q.auto = null; // touching the controls takes over
  if (q.auto) {
    const d = [0, 1, 2].map((i) => q.auto!.xyz[i] - s.pos[i]) as V3, far = Math.hypot(...d);
    const dy = (((Math.atan2(d[1], d[0]) / RAD - s.yaw) % 360) + 540) % 360 - 180, dp = Math.asin(Math.max(-1, Math.min(1, d[2] / (far || 1)))) / RAD - s.pitch;
    turn = Math.max(-1, Math.min(1, -dy / 18)); climb = Math.max(-1, Math.min(1, dp / 18));
    const lined = Math.hypot(dy * Math.cos(s.pitch * RAD), dp) < 12;
    cruise = lined ? Math.max(2, Math.min(700, (far - 2) * 0.9)) : 0; // turn first, then go
    if (far < REACH * 0.7) { there = true; q.auto = null; cruise = 0; }
  }
  const e = 1 - Math.exp(-dt * 5);
  s.turn += (turn - s.turn) * e; s.climb += (climb - s.climb) * e;
  s.yaw -= s.turn * 62 * dt; s.pitch = Math.max(-85, Math.min(85, s.pitch + s.climb * 46 * dt));
  if (cruise !== null) s.throttle += (Math.log(cruise / 2 + 1) / 6.2 - s.throttle) * (1 - Math.exp(-dt * 6));
  else if (q.stop) s.throttle *= Math.exp(-dt * 7);
  else s.throttle = Math.max(0, Math.min(1, s.throttle + q.thrust * 0.38 * dt));
  const f = heading(s.yaw, s.pitch), v = speedOf(s.throttle) * dt;
  s.pos = [0, 1, 2].map((i) => s.pos[i] + f[i] * v) as V3;
  const out = Math.hypot(...s.pos); if (out > 9500) s.pos = s.pos.map((c) => (c * 9500) / out) as V3;
  return there;
}

// A small wedge-shaped ship seen from behind: x right, y up, z forward.
const VERTS: V3[] = [[0, 0.02, 1.7], [-1.25, -0.12, -0.75], [1.25, -0.12, -0.75], [0, 0.44, -0.45], [-0.42, 0.06, -0.95], [0.42, 0.06, -0.95], [0, -0.2, -0.7], [-0.62, 0.5, -1.05], [0.62, 0.5, -1.05], [0, 0.28, 0.55], [-0.2, 0.2, 0.1], [0.2, 0.2, 0.1]];
const FACES: Array<[number[], [number, number, number]]> = [
  [[0, 1, 3], [196, 208, 228]], [[0, 3, 2], [170, 184, 208]], [[1, 4, 3], [148, 163, 190]], [[2, 3, 5], [128, 143, 172]], [[3, 4, 6, 5], [58, 68, 92]], [[1, 6, 4], [84, 97, 124]], [[2, 5, 6], [84, 97, 124]],
  [[0, 6, 1], [92, 106, 134]], [[0, 2, 6], [92, 106, 134]], [[4, 7, 1], [34, 190, 220]], [[5, 2, 8], [34, 190, 220]], [[9, 10, 3], [28, 60, 92]], [[9, 3, 11], [36, 76, 112]],
];

/** Draw the ship, and dust streaming past it so that speed is visible between the stars. */
export function drawShip(g: CanvasRenderingContext2D, W: number, H: number, s: ShipState, dt: number, t: number, dust: V3[], still: boolean) {
  const go = s.throttle;
  if (!still && go > 0.01) {
    g.lineCap = "round";
    for (const p of dust) {
      p[2] -= go * 11 * dt; p[0] += s.turn * -1.6 * dt; p[1] -= s.climb * 1.2 * dt;
      if (p[2] < 0.25 || Math.abs(p[0]) > 7 || Math.abs(p[1]) > 5) { p[0] = (Math.random() - 0.5) * 12; p[1] = (Math.random() - 0.5) * 8; p[2] = 6 + Math.random() * 5; }
      const k = H * 0.75, a = [W / 2 + (p[0] / p[2]) * k, H / 2 - (p[1] / p[2]) * k], far = p[2] + go * 0.5;
      g.strokeStyle = `rgba(190,215,255,${Math.min(0.5, (0.9 * go) / p[2])})`; g.lineWidth = Math.min(2.2, 1.6 / p[2] + 0.5);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(W / 2 + (p[0] / far) * k, H / 2 - (p[1] / far) * k); g.stroke();
    }
  }
  const roll = still ? 0 : s.turn * 0.62, nose = 0.3 + s.climb * 0.24, side = s.turn * 0.3, size = Math.min(W * 0.115, H * 0.12);
  const [cr, sr, cn, sn, cs, ss] = [Math.cos(roll), Math.sin(roll), Math.cos(nose), Math.sin(nose), Math.cos(side), Math.sin(side)];
  const bob = still ? 0 : Math.sin(t / 700) * 3, cx = W / 2 + s.turn * W * 0.03, cy = H * (W < 640 ? 0.6 : 0.72) + bob;
  const put = ([x, y, z]: V3): V3 => {
    const [x1, y1] = [x * cr + y * sr, y * cr - x * sr], [x2, z2] = [x1 * cs + z * ss, z * cs - x1 * ss], [y3, z3] = [y1 * cn + z2 * sn, z2 * cn - y1 * sn], k = size * (5 / (5 + z3));
    return [cx + x2 * k, cy - y3 * k, z3];
  };
  const v = VERTS.map(put);
  for (const i of [4, 5]) {
    const len = size * (0.25 + go * 1.1 + (still ? 0 : Math.random() * 0.08)), [x, y] = v[i], glow = g.createRadialGradient(x, y, 1, x, y, len);
    glow.addColorStop(0, "rgba(220,250,255,.95)"); glow.addColorStop(0.3, "rgba(34,211,238,.6)"); glow.addColorStop(1, "rgba(34,211,238,0)"); g.fillStyle = glow; g.beginPath(); g.arc(x, y, len, 0, 7); g.fill();
  }
  FACES.map(([f, c]) => ({ f, c, z: f.reduce((m, i) => m + v[i][2], 0) / f.length })).sort((a, b) => b.z - a.z).forEach(({ f, c }) => {
    g.fillStyle = g.strokeStyle = `rgb(${c.join(",")})`; g.lineWidth = 0.8; g.beginPath(); f.forEach((i, n) => (n ? g.lineTo(v[i][0], v[i][1]) : g.moveTo(v[i][0], v[i][1]))); g.closePath(); g.fill(); g.stroke();
  });
}
