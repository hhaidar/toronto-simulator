/** Ways of the people through the hall of a station: from the foot of every stair of the street to the head of every stair to a platform, and back by other gates where there are some. Made in the worker that builds the station. */
import { flightRun, type MetroStation } from '../shared/metro.ts';
import { MetroWalk } from './metro-walk.ts';

/** `out`: from the platform to the street. Points: x, z and how far one can go aside there without touching anything. */
export interface HallWay { street: number; stairs: number; out: boolean; pts: [number, number, number][] }
/** Where somebody stands about in a hall: with the back to a wall, or opposite the one before (`pair`). `way`, `at`: the point of a way in from which they go on. */
export interface HallStay { x: number; z: number; yaw: number; pair: boolean; way: number; at: number }
const G = 0.25, /** Radius of somebody who walks. */ BODY = 0.27, FAR = 1e9;

export function hallWays(st: MetroStation, blocks: readonly (readonly [number, number, number, number, number, number?, number?])[]): { ways: HallWay[]; stays: HallStay[] } {
  const y = st.passage; if (y === null) return { ways: [], stays: [] }; const walk = new MetroWalk({ stations: [st] } as never); for (const b of blocks) walk.add(0, b[0], b[1], b[2], b[3], b[4], b[5], b[6]);
  let x0 = FAR, z0 = FAR, x1 = -FAR, z1 = -FAR; for (const a of st.areas) if (a.kind === 'passage') for (let i = 0; i < a.poly.outer.length; i += 2) { x0 = Math.min(x0, a.poly.outer[i]!); x1 = Math.max(x1, a.poly.outer[i]!); z0 = Math.min(z0, a.poly.outer[i + 1]!); z1 = Math.max(z1, a.poly.outer[i + 1]!); }
  x0 -= 1; z0 -= 1; const w = Math.ceil((x1 + 1 - x0) / G), w0 = w, h = Math.ceil((z1 + 1 - z0) / G), N = w * h, room = new Float32Array(N), t: [number, number] = [0, 0], X = (i: number) => x0 + (i % w) * G, Z = (i: number) => z0 + Math.floor(i / w) * G;
  for (let i = 0; i < N; i++) { const x = X(i), z = Z(i), edge = i % w === 0 || i % w === w - 1 || i < w || i >= N - w; room[i] = !edge && Math.abs(walk.floor(x, z, y + 0.3) - y) < 0.05 && !walk.push(x, z, BODY, y, y + 0.4, t) ? FAR : 0; }
  // how far everything is from what is in the way: once down, once up
  const D = G * Math.SQRT2; for (let i = w + 1; i < N; i++) if (room[i]) room[i] = Math.min(room[i]!, room[i - 1]! + G, room[i - w]! + G, room[i - w - 1]! + D, room[i - w + 1]! + D); for (let i = N - w - 2; i >= 0; i--) if (room[i]) room[i] = Math.min(room[i]!, room[i + 1]! + G, room[i + w]! + G, room[i + w + 1]! + D, room[i + w - 1]! + D);
  const cell = (x: number, z: number): number => { const a = Math.round((x - x0) / G), b = Math.round((z - z0) / G); let best = -1, d = FAR; for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) { const c = (b + k) * w + a + i; if (a + i < 0 || a + i >= w || c < 0 || c >= N || !room[c]) continue; const e = Math.hypot(X(c) - x, Z(c) - z); if (e < d) { d = e; best = c; } } return best; };
  const used = new Float32Array(N), cost = new Float32Array(N), from = new Int32Array(N), STEPS = [1, -1, w, -w, w + 1, w - 1, -w + 1, -w - 1];
  /** Cheapest ways from one cell to all others, over a queue of buckets. */
  const flood = (a: number): void => {
    cost.fill(FAR); from.fill(-1); cost[a] = 0; const Q: number[][] = [[a]], B = 8; for (let q = 0; q < Q.length; q++) { const l = Q[q]; if (l) for (let j = 0; j < l.length; j++) { const i = l[j]!, c = cost[i]!; if (Math.floor(c * B) < q) continue; for (let k = 0; k < 8; k++) { const n = i + STEPS[k]!, r = room[n]!; if (!r) continue; const e = c + (k < 4 ? G : D) * (1 + 1.1 * Math.max(0, 1.1 - r) + used[n]!); if (e < cost[n]! - 1e-5) { cost[n] = e; from[n] = i; const at = Math.max(q, Math.floor(e * B)); (Q[at] ??= []).push(n); } } } } // (holes in Q are buckets nobody needed)
  };
  const least = (a: readonly [number, number], b: readonly [number, number]): number => { const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12)); let r = FAR; for (let i = 0; i <= n; i++) { const c = Math.round((a[1] + (dz * i) / n - z0) / G) * w + Math.round((a[0] + (dx * i) / n - x0) / G); r = Math.min(r, room[c]!); } return r; };
  const line = (l: number[]): HallWay['pts'] => { const keep = [0]; for (let i = 0; i < l.length - 1; ) { let k = i + 1, r = room[l[i]!]!; for (let j = i + 1; j < l.length; j++) { r = Math.min(r, room[l[j]!]!); if (least([X(l[i]!), Z(l[i]!)], [X(l[j]!), Z(l[j]!)]) >= Math.min(r, 0.7) - 1e-3) k = j; else if (j > k + 40) break; } keep.push(k); i = k; }
    // a point every two metres, so that a gate is narrow only where it is
    const p: [number, number][] = [], q: number[] = []; keep.forEach((k, i) => { const c = l[k]!; if (i) { const b = l[keep[i - 1]!]!, n = Math.ceil(Math.hypot(X(c) - X(b), Z(c) - Z(b)) / 2); for (let j = 1; j < n; j++) p.push([X(b) + ((X(c) - X(b)) * j) / n, Z(b) + ((Z(c) - Z(b)) * j) / n]); } p.push([X(c), Z(c)]); });
    for (let i = 1; i < p.length; i++) q.push(least(p[i - 1]!, p[i]!)); return p.map(([x, z], i) => [x, z, Math.max(0, Math.min(q[i - 1] ?? FAR, q[i] ?? FAR) - G)]); };
  const out: HallWay[] = [], P = (f: MetroStation['flights'][number], d: number) => cell(f.x + f.dx * d, f.z + f.dz * d), down = st.flights.flatMap((f, i) => (f.kind === 'platform' ? [[i, P(f, -0.8)] as const] : [])), up = st.flights.flatMap((f, i) => (f.kind === 'street' ? [[i, P(f, flightRun(f) + 0.6)] as const] : []));
  for (const back of [false, true]) { const walked: number[][] = []; for (const [i, a] of up) { if (a < 0) continue; flood(a); for (const [k, b] of down) { if (b < 0 || cost[b]! >= FAR) continue; const l: number[] = []; for (let c = b; c >= 0; c = from[c]!) l.push(c); walked.push(l); const pts = line(l); out.push({ street: i, stairs: k, out: back, pts: back ? pts : pts.reverse() }); } }
    // who comes back takes the next gate, and the other side of a passage, if that is not far out of the way
    if (!back) for (const l of walked) for (const c of l) if (room[c]! < 1.4) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) used[c + a + b * w] = 2.2; }
  // places to stand: out of everybody's way, and with a clear line to one of the ways
  const stays: HallStay[] = [], path = new Uint8Array(N), R = Math.round(1 / G); for (const w of out) w.pts.forEach((p, i) => { const q = w.pts[i + 1] ?? p, n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / G)); for (let k = 0; k <= n; k++) { const c = cell(p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n); if (c >= 0) for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) path[c + a + b * w0] = 1; } });
  const join = (x: number, z: number): [number, number] | null => { let best: [number, number] | null = null, d = 14; out.forEach((w, k) => { if (!w.out) w.pts.forEach((p, i) => { const e = Math.hypot(p[0] - x, p[1] - z); if (i < w.pts.length - 1 && e < d && least([x, z], [p[0], p[1]]) >= G) { d = e; best = [k, i]; } }); }); return best; };
  for (const free of [false, true]) for (let i = w0 * 5; i < N - w0 * 5; i++) {
    const r = room[i]!; if (path[i] || !(free ? r > 1.6 && r < 2.4 : r > 0.2 && r < 0.45)) continue; const x = X(i), z = Z(i); if (stays.some((s) => Math.hypot(s.x - x, s.z - z) < (free ? 5 : 2.6))) continue;
    const gx = room[i + 1]! + room[i + 2]! - room[i - 1]! - room[i - 2]!, gz = room[i + w0]! + room[i + 2 * w0]! - room[i - w0]! - room[i - 2 * w0]!, turn = Math.sin(x * 12.9 + z * 78.2) * 0.35, j = join(x, z); if (!j || (!free && Math.hypot(gx, gz) < 0.5)) continue;
    if (!free) { stays.push({ x, z, yaw: Math.atan2(-gx, -gz) + turn, pair: false, way: j[0], at: j[1] }); continue; }
    const a = turn * 9, X2 = x - Math.sin(a) * 0.85, Z2 = z - Math.cos(a) * 0.85; stays.push({ x, z, yaw: a, pair: false, way: j[0], at: j[1] }, { x: X2, z: Z2, yaw: a + Math.PI, pair: true, way: j[0], at: j[1] });
  }
  return { ways: out, stays };
}
