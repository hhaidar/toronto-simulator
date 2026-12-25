/**
 * Roundhouse Park in front of the John Street Roundhouse: the tracks that fan out from the turntable, the coaling tower of 1929, the brewery's
 * green water tower, Don Station (1896), Cabin D, a watchman's shanty and the rideable railway of 184 mm gauge. The locomotives and cars
 * on these tracks are in locomotives.ts. Track lines as surveyed; the pale strips between the lawns lie below them.
 */
import { Geo, type M4, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { PARK_BEDS, TURNTABLE } from './beds.ts';
import { field } from './facet.ts';
import { Face, beam, ccw, circle, clean, hip, lerp, lookFrom, rect, sheet, slab, sweep, v3 } from './kit.ts';
import { Drum, letters } from './letters.ts';
import { GL, L, M } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

export const PX = -545, PZ = 482; const Y = 0.15;
const paint = (n: string, c: [number, number, number], rough = 0.6, metal = 0) => defineMaterial(`lm.rp.${n}`, { color: c, rough, metal });
const BALLAST = defineMaterial('lm.rp.ballast', { color: [0.4, 0.37, 0.33], rough: 0.95, tex: 'ballast' }), TIE = defineMaterial('lm.rp.tie', { color: [0.22, 0.175, 0.14], rough: 0.92, tex: 'wood_planks' }), STEEL = paint('rail', [0.3, 0.255, 0.225], 0.42, 0.7), GROOVE = paint('groove', [0.07, 0.065, 0.06], 0.95);
const RAW = defineMaterial('lm.rp.concrete', { color: [0.6, 0.545, 0.44], rough: 0.92, tex: 'concrete_wall' }), STAIN = defineMaterial('lm.rp.stain', { color: [0.4, 0.335, 0.25], rough: 0.95, tex: 'concrete_wall' }), LID = paint('lid', [0.5, 0.5, 0.48], 0.9), BRICK = defineMaterial('lm.rp.brick', { color: [0.44, 0.2, 0.155], rough: 0.88, tex: 'brick_red' });
const BLACK = paint('black', [0.045, 0.047, 0.05], 0.5), WHITE = paint('white', [0.86, 0.86, 0.84]), GREEN = paint('green', [0.03, 0.42, 0.19], 0.45), BARN = paint('barn', [0.36, 0.05, 0.04], 0.7), CREAM = paint('cream', [0.74, 0.65, 0.46], 0.7), BROWN = paint('brown', [0.12, 0.07, 0.05], 0.7), SHINGLE = defineMaterial('lm.rp.shingle', { color: [0.11, 0.095, 0.085], rough: 0.95, tex: 'wood_planks' }), PINK = paint('ridge', [0.46, 0.24, 0.21], 0.8), CEDAR = defineMaterial('lm.rp.cedar', { color: [0.47, 0.32, 0.2], rough: 0.8, tex: 'wood_planks' }), RED = paint('red', [0.55, 0.035, 0.035], 0.5), YELLOW = paint('yellow', [0.85, 0.6, 0.06]);

/** Pavement-high point of the model from world coordinates. */
const at = (x: number, y: number, z: number): V3 => [x - PX, Y + y, z - PZ];
/** Frame that stands at (x, z) of the world with its x axis along (ux, uz). */
const frame = (x: number, z: number, ux: number, uz: number, y = Y): M4 => { const l = Math.hypot(ux, uz); return [ux / l, 0, uz / l, 0, 0, 1, 0, 0, -uz / l, 0, ux / l, 0, x - PX, y, z - PZ, 1]; };
const flat = (g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number): void => { g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); };

// ---- tracks ---------------------------------------------------------------------------------------------------------------------------
/** Tracks from the turntable outwards, world coordinates. */
export const TRACKS = {
  coal: [[-582.7, 504.9], [-587.6, 498.4], [-614.7, 465.1], [-620.2, 458.4]], cranes: [[-580.6, 503.3], [-585.1, 496.5], [-604.3, 465.8], [-609.2, 458]], coach: [[-568.8, 500.5], [-567.8, 491], [-564.9, 470.9], [-563, 458.1]], empty: [[-567.4, 500.7], [-565, 491.4], [-556.3, 459.1]], flat: [[-565, 501.4], [-561.6, 492.5], [-550, 461.3]],
  diesel: [[-561.5, 503.2], [-546.1, 481], [-531.8, 459.6], [-518.5, 440.1]], van: [[-558.1, 506.1], [-549.9, 498.4], [-536.8, 486.5], [-506.9, 459.3], [-485.1, 439.4]], varnish: [[-555.8, 509.4], [-549.1, 505.6], [-529.6, 495.8], [-487.7, 478.5], [-442.3, 459.9], [-418.1, 449.9]],
} satisfies Record<string, V2[]>;
export type TrackName = keyof typeof TRACKS;
const reach = (p: V2) => Math.hypot(p[0] - TURNTABLE.x, p[1] - TURNTABLE.z);
/** Point of a track at a distance from the pivot of the turntable; the ends go on straight. */
export function spot(t: TrackName, r: number): V2 {
  const p = TRACKS[t] as V2[]; let i = 0; while (i < p.length - 2 && reach(p[i + 1]!) < r) i++; const a = p[i]!, b = p[i + 1]!, dx = b[0] - a[0], dz = b[1] - a[1], ox = a[0] - TURNTABLE.x, oz = a[1] - TURNTABLE.z, A = dx * dx + dz * dz, B = ox * dx + oz * dz, k = (-B + Math.sqrt(Math.max(0, B * B - A * (ox * ox + oz * oz - r * r)))) / A; return [a[0] + dx * k, a[1] + dz * k];
}
/** Height of the rails: flush where people walk around the turntable and on the curved path, a hand's breadth higher between the lawns. */
const LOW: [number, number][] = [[0, 27], [60.5, 74]], FLUSH = 0.014, HIGH = 0.12;
export const railTop = (r: number): number => { let k = 1; for (const [a, b] of LOW) k = Math.min(k, r < a ? (a - r) / 1.6 : r > b ? (r - b) / 1.6 : 0); return lerp(FLUSH, HIGH, Math.max(0, Math.min(1, k))); };

function tracks(g: Geo, hi: boolean): void {
  for (const t of Object.keys(TRACKS) as TrackName[]) {
    const p = TRACKS[t] as V2[], end = reach(p[p.length - 1]!), stops = new Set<number>([TURNTABLE.r + 0.06, end]); for (const q of p) stops.add(reach(q)); for (const [a, b] of LOW) for (const r of [a - 1.6, a, b, b + 1.6]) stops.add(r); const rs = [...stops].filter((r) => r >= TURNTABLE.r + 0.05 && r <= end).sort((a, b) => a - b), side = (r: number): V2 => { const a = spot(t, Math.max(20.2, r - 0.4)), b = spot(t, r + 0.4), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }, P = (r: number, o: number, y: number): V3 => { const q = spot(t, r), n = side(r); return at(q[0] + n[0] * o, y, q[1] + n[1] * o); };
    for (let i = 0; i + 1 < rs.length; i++) {
      const a = rs[i]!, b = rs[i + 1]!, ya = railTop(a), yb = railTop(b), up = ya > 0.03 || yb > 0.03; if (b - a < 0.02) continue; if (up) { g.use(BALLAST); const w = 1.45, k = (r: number) => Math.max(0.008, railTop(r) - 0.085); g.quad(P(a, -w, k(a)), P(a, w, k(a)), P(b, w, k(b)), P(b, -w, k(b))); if (hi) for (const e of [-1, 1]) { const q: V3[] = [P(a, e * w, k(a)), P(a, e * (w + 0.35), 0), P(b, e * (w + 0.35), 0), P(b, e * w, k(b))]; if (e > 0) g.quad(q[0]!, q[1]!, q[2]!, q[3]!); else g.quad(q[1]!, q[0]!, q[3]!, q[2]!); } } if (!hi) continue;
      for (const e of [-0.7175, 0.7175]) { g.use(STEEL); g.quad(P(a, e - 0.035, ya), P(a, e + 0.035, ya), P(b, e + 0.035, yb), P(b, e - 0.035, yb)); if (up) { g.quad(P(a, e + 0.035, ya), P(a, e + 0.035, ya - 0.09), P(b, e + 0.035, yb - 0.09), P(b, e + 0.035, yb)); g.quad(P(a, e - 0.035, ya - 0.09), P(a, e - 0.035, ya), P(b, e - 0.035, yb), P(b, e - 0.035, yb - 0.09)); } else { const o = e > 0 ? -0.075 : 0.075; g.use(GROOVE); g.quad(P(a, e + o - 0.038, 0.01), P(a, e + o + 0.038, 0.01), P(b, e + o + 0.038, 0.01), P(b, e + o - 0.038, 0.01)); } }
    }
    if (!hi) continue; g.use(TIE); for (let r = 28.4; r < end - 0.3; r += 0.72) { const y = railTop(r); if (y < HIGH - 0.02) continue; const a = P(r - 0.11, -1.22, y - 0.066), b = P(r - 0.11, 1.22, y - 0.066), c = P(r + 0.11, 1.22, y - 0.066), d = P(r + 0.11, -1.22, y - 0.066); g.quad(a, b, c, d, [[0, 0], [0, 2.4], [0.22, 2.4], [0.22, 0]]); }
    // buffer stop
    if (t !== 'varnish') { const a = P(end - 0.3, -0.72, 0), b = P(end - 0.3, 0.72, 0); g.use(BLACK); for (const q of [a, b]) g.box(q[0], q[1] + 0.55, q[2], 0.16, 1.1, 0.16, 'Y'); beam(g, [a[0], a[1] + 1, a[2]], [b[0], b[1] + 1, b[2]], 0.18, 0.28); g.use(RED); g.disc([0, 1, 2].map((k) => (a[k]! + b[k]!) / 2 + (k === 1 ? 1.3 : 0)) as V3, v3.norm(v3.sub(P(end, 0, 0), P(end - 1, 0, 0))), 0.17, 10); }
  }
}

/** Loop of the rideable railway, world coordinates, and the branch round the eastern lawn. */
const RIDE: V2[][] = [
  [[-502.6, 473], [-503.7, 471], [-505.7, 465.8], [-506.9, 459.3], [-508.1, 453.3], [-510.5, 448.5], [-514.8, 442.7], [-519.7, 439.3], [-526.8, 436.7], [-532.4, 436.4], [-540.2, 438], [-546.1, 439.9], [-559.8, 444.9], [-571.2, 449.8], [-579.9, 455.2], [-584.2, 458.9], [-587.4, 462.1], [-589.4, 465.8], [-591, 473.7], [-590.2, 477.8], [-588.5, 482.3], [-586, 485.5], [-582.5, 488.6], [-576.4, 490.5], [-567.8, 491], [-561.6, 492.5], [-555.9, 495.4], [-549.9, 498.4], [-546.9, 499], [-543.4, 498.5], [-539.9, 496.9], [-522.3, 485.3], [-512.7, 478.9], [-502.6, 473]],
  [[-502.6, 473], [-490.8, 467], [-481.2, 462.9], [-474.5, 460.9], [-466.6, 459.6], [-457.2, 459.2], [-449.8, 460.1], [-437.8, 464.2], [-428.5, 469.3], [-421.2, 475.8], [-416.1, 485.8], [-413.8, 496.7], [-414.7, 506.5], [-420.4, 526.6], [-427.5, 537.9], [-434.6, 541.9], [-442.3, 543.7], [-453.9, 543.3], [-463.4, 541], [-470.9, 535.8], [-478.8, 527.4], [-484.7, 520.3], [-488.1, 514.4], [-490.7, 507.2], [-495.1, 492.8], [-498.4, 482.1], [-502.6, 473]],
];
function ride(g: Geo): void {
  for (const l of RIDE) { const n = l.length, nrm = l.map((_, i): V2 => { const a = l[Math.max(0, i - 1)]!, b = l[Math.min(n - 1, i + 1)]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; }), P = (i: number, o: number, y: number): V3 => at(l[i]![0] + nrm[i]![0] * o, y, l[i]![1] + nrm[i]![1] * o); for (let i = 0; i + 1 < n; i++) { const strip = (a: number, b: number, y: number) => g.quad(P(i, a, y), P(i, b, y), P(i + 1, b, y), P(i + 1, a, y)); g.use(BALLAST); strip(-0.34, 0.34, 0.006); g.use(STEEL); for (const e of [-0.092, 0.092]) strip(e - 0.014, e + 0.014, 0.03); } }
  // a small engine and four cars at the station
  const l = RIDE[1]!, way = (s: number): [V2, V2] => { let k = s; for (let i = l.length - 1; i > 0; i--) { const a = l[i]!, b = l[i - 1]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (k <= d) return [[a[0] + ((b[0] - a[0]) * k) / d, a[1] + ((b[1] - a[1]) * k) / d], [(b[0] - a[0]) / d, (b[1] - a[1]) / d]]; k -= d; } return [l[0]!, [1, 0]]; };
  for (let k = 0; k < 5; k++) { const [p, d] = way(10.5 + k * 2.35), c = new Geo(); c.use(BLACK); c.box(0, 0.16, 0, 2.05, 0.14, 0.42); for (const x of [-0.62, 0.62]) c.box(x, 0.06, 0, 0.44, 0.14, 0.24, 'Y'); if (k === 4) { c.use(GREEN); c.box(-0.1, 0.46, 0, 1.5, 0.46, 0.4, 'y'); c.box(-0.62, 0.82, 0, 0.5, 0.3, 0.42, 'y'); c.use(YELLOW); c.box(0.68, 0.36, 0, 0.06, 0.26, 0.42); c.use(BLACK); c.box(-0.62, 0.99, 0, 0.6, 0.05, 0.5); } else { c.use(k % 2 ? BARN : GREEN); for (const e of [-1, 1]) c.box(0, 0.34, e * 0.2, 1.9, 0.24, 0.03); c.use(CEDAR); c.box(0, 0.44, 0, 1.85, 0.05, 0.3); for (const x of [-0.9, 0]) c.box(x, 0.62, 0, 0.04, 0.32, 0.34, 'y'); } g.append(c, frame(p[0], p[1], d[0], d[1], Y + 0.03)); }
}

// ---- coaling tower --------------------------------------------------------------------------------------------------------------------
/** Middle of the coaling tower and the direction of its long axis, that of the track below it. */
const COAL: V2 = [-610.7, 471], AX: V2 = [0.627, 0.779];
function coal(hi: boolean): Geo {
  const g = new Geo(), n = hi ? 9 : 4, half = 4.5, R = 4.1, round = (r: number): number[] => { const p: V2[] = []; for (const e of [1, -1]) for (let i = 0; i <= n; i++) { const a = (-90 + (i * 180) / n) * (Math.PI / 180); p.push([e * (half + Math.cos(a) * r), e * Math.sin(a) * r]); } return ccw(p.flat()); }, foot = 5.9, top = 16;
  g.use(RAW); g.extrude(round(R), foot, top, { bottom: true, top: false }); g.use(LID); g.cap(round(R), (x) => top + 0.05 + Math.max(0, (Math.abs(x) - half) * 0.02)); if (hi) { g.use(RAW); sweep(g, round(R), true, [[0, top - 0.16], [0.1, top - 0.16], [0.1, top + 0.14], [-0.22, top + 0.14], [-0.22, top - 0.02]], 0); sweep(g, round(R), true, [[-0.3, foot - 0.01], [0.07, foot - 0.01], [0.07, foot + 0.5], [0, foot + 0.55]], 0); }
  // legs, wider at the top, and the beams between them; the locomotives pass below with room to spare
  const legs: [number, number][] = [-7.25, -2.3, 2.3, 7.25].flatMap((s): [number, number][] => [-1, 1].map((e): [number, number] => [s, e * (Math.abs(s) > 5 ? 2.6 : 3.45)])); g.use(RAW); for (const [s, t] of legs) { g.box(s, 2.1, t, 0.86, 4.2, 0.86, 'yY'); const a = 0.43, b = 0.95, y0 = 4.2, q = (k: number, y: number): V3[] => [[s - k, y, t + a], [s + k, y, t + a], [s + k, y, t - a], [s - k, y, t - a]], lo = q(a, y0), up = q(b, 5.35); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad(lo[i]!, lo[j]!, up[j]!, up[i]!); } g.box(s, 5.62, t, 1.9, 0.56, 0.86); if (t > 0) g.box(s, 5.62, 0, 0.8, 0.56, 2 * t, 'Yz'); }
  if (hi) {
    // joints of the shuttering, runs of rust and rain
    for (const e of [1, -1]) { const f = new Face([0, 0, e * R], e, 0, 1); g.use(STAIN); for (const u of [-4.5, -1.5, 1.5, 4.5]) flat(g, f, u - 0.07, foot + 0.55, u + 0.07, top - 0.16, 0.008); for (const [u, w, v] of [[-3.4, 0.3, 9.5], [-0.5, 0.22, 11], [0.9, 0.4, 8.2], [2.4, 0.2, 12.4], [3.9, 0.3, 10.4]] as const) flat(g, f, u - w / 2, v, u + w / 2, top - 0.18, 0.005); } for (const e of [1, -1]) for (const a of [-60, -35, -8, 20, 48, 70]) { const t = (a + (e < 0 ? 180 : 0)) * (Math.PI / 180), c = [e * half + Math.cos(t) * R, Math.sin(t) * R] as const, f = new Face([c[0], 0, c[1]], -Math.sin(t), Math.cos(t), 1), v = 8 + ((a * 7 + 500) % 6); g.use(STAIN); g.quad(f.p(0.14, v, 0.01), f.p(-0.14, v, 0.01), f.p(-0.14, top - 0.18, 0.01), f.p(0.14, top - 0.18, 0.01)); }
    g.use(BLACK); for (const s of [-4.7, 0, 4.7]) for (const e of [1, -1]) { g.box(s, 5.55, e * 1.9, 1.3, 0.7, 0.1); }
  }
  // brick house on the middle, with the bins' hoist
  const W = 4.4, D = 4, h = 20.9, F = Face.ring(ccw([-W, -D, W, -D, W, D, -W, D]), 0); F.forEach((f) => { g.use(BRICK); sheet(g, f, rect(0, top, f.len, h)); g.use(RAW); slab(g, f, -0.12, h, f.len + 0.12, h + 0.6, -0.4, 0.14); if (!hi) return; slab(g, f, 0, top, f.len, top + 0.4, 0, 0.06); const long = Math.abs(f.nz) > 0.5, k = long ? 5 : 4; for (let i = 0; i <= k; i++) { const u = lerp(0.25, f.len - 0.25, i / k); slab(g, f, u - 0.2, top + 0.4, u + 0.2, h, 0, 0.07, 'tb'); } for (let i = 0; i < k; i++) { const u = lerp(0.25, f.len - 0.25, (i + 0.5) / k); if (long ? f.nz < 0 && i > 0 && i < 4 : f.nx < 0 && i > 0 && i < 3) continue; g.use(GL.dark); flat(g, f, u - 0.55, top + 1.9, u + 0.55, top + 3.9, 0.02); g.use(BLACK); if (i % 2) for (const v of [2.55, 3.2]) flat(g, f, u - 0.55, top + v, u + 0.55, top + v + 0.05, 0.03); if (i % 2) flat(g, f, u - 0.03, top + 1.9, u + 0.03, top + 3.9, 0.03); g.use(RAW); slab(g, f, u - 0.75, top + 3.9, u + 0.75, top + 4.2, 0, 0.04); } }); g.use(LID); g.quad([-W, h + 0.3, D], [W, h + 0.3, D], [W, h + 0.3, -D], [-W, h + 0.3, -D]);
  if (hi) { // tiles with the name of the games hall, towards the park and towards the stadium
    for (const f of [new Face([0, 0, -D], -1, 0, 1), new Face([-W, 0, 0], 0, 1, 1)]) { const tile = (u: number, v: number, c: string, s = 0.92) => { g.use(BLACK); slab(g, f, u - s / 2, v, u + s / 2, v + s, 0.02, 0.2); g.use(L.panelGrey); for (const [a, b, p, q] of [[-s / 2, 0, s / 2, 0.05], [-s / 2, s - 0.05, s / 2, s], [-s / 2, 0.05, -s / 2 + 0.05, s - 0.05], [s / 2 - 0.05, 0.05, s / 2, s - 0.05]] as const) flat(g, f, u + a, v + b, u + p, v + q, 0.204); letters(g, f, 'geo', c, u, v + s * (c.length > 1 ? 0.38 : 0.26), s * (c.length > 1 ? 0.24 : 0.48), { center: true, d: 0.21, face: L.letterWhite, tol: 0.03 }); }; tile(0, 19.55, 'THE'); [...'REC'].forEach((c, i) => tile(i - 1, 18.55, c)); [...'ROOM'].forEach((c, i) => tile(i - 1.5, 17.55, c)); }
    g.use(BLACK); for (const x of [-W + 0.5, W - 0.5]) for (const z of [-D + 0.5, D - 0.5]) g.box(x, h + 1.1, z, 0.05, 1.7, 0.05, 'y'); for (const z of [-D + 0.5, D - 0.5]) for (const y of [h + 1.2, h + 1.9]) beam(g, [-W + 0.5, y, z], [W - 0.5, y, z], 0.04, 0.04, [0, 1, 0], false);
  }
  return g;
}

// ---- water tower ----------------------------------------------------------------------------------------------------------------------
const TANK: V2 = [-488.5, 543.7];
function tank(g: Geo, hi: boolean, lights: PropLight[] | null): void {
  const [cx, , cz] = at(TANK[0], 0, TANK[1]), n = hi ? 28 : 10, y = (v: number) => Y + v, R = 4.2, prof = (m: number, p: V2[]) => { g.use(m); g.lathe(cx, cz, p.map(([r, v]): V2 => [r, y(v)]), n); };
  prof(BLACK, hi ? [[0.75, 8.85], [2.1, 9.15], [3.3, 9.95], [4, 10.85], [R, 11.35]] : [[0.75, 8.85], [3.3, 9.95], [R, 11.35]]); prof(GREEN, [[R, 11.35], [R, 15.9]]); prof(BLACK, hi ? [[R, 15.86], [4.38, 15.86], [4.38, 15.86], [4.38, 16.04], [4.38, 16.04], [2.9, 16.66], [1.4, 16.98], [0.02, 17.06]] : [[4.38, 15.9], [2.9, 16.66], [0.02, 17.06]]); g.use(BLACK); g.cylinder([cx, y(0), cz], [cx, y(8.9), cz], 0.75, 0.75, hi ? 14 : 6, false);
  const legs = [0, 1, 2, 3].map((i) => 16.3 + i * 90).map((a) => a * (Math.PI / 180)), leg = (i: number, v: number): V3 => { const a = legs[i % 4]!, r = lerp(4.95, 4.1, v / 11.4); return [cx + Math.cos(a) * r, y(v), cz + Math.sin(a) * r]; }; for (let i = 0; i < 4; i++) { g.use(BLACK); beam(g, leg(i, 0), leg(i, 11.4), 0.34, 0.34, [Math.cos(legs[i]!), 0, Math.sin(legs[i]!)], false); if (!hi) continue; for (const v of [5.6, 10.9]) beam(g, leg(i, v), leg(i + 1, v), 0.16, 0.16, [0, 1, 0], false); for (const [a, b] of [[0.3, 5.5], [5.7, 10.8]] as const) { beam(g, leg(i, a), leg(i + 1, b), 0.04, 0.04, [0, 1, 0], false); beam(g, leg(i, b), leg(i + 1, a), 0.04, 0.04, [0, 1, 0], false); } beam(g, leg(i, 5.6), [cx, y(5.6), cz], 0.05, 0.05, [0, 1, 0], false); g.use(RAW); const f = leg(i, 0); g.box(f[0], y(0.12), f[2], 0.9, 0.24, 0.9, 'y'); }
  if (!hi) return; g.use(WHITE); for (const v of [11.62, 15.5]) g.lathe(cx, cz, [[R + 0.012, y(v)], [R + 0.012, y(v + 0.13)]], n);
  for (const a of [-52, 78]) { const d = new Drum(cx, cz, Y, R, a * (Math.PI / 180)); for (const [t, cut, v, h] of [['DRINK', 'sans', 14.66, 0.34], ['STEAM', 'black', 13.42, 1.0], ['WHISTLE', 'black', 12.28, 0.98]] as const) letters(g, d, cut, t, t === 'DRINK' ? -1.55 : 0, v, h, { center: true, d: 0.025, face: WHITE, tol: 0.02, track: 0.05 }); }
  // ladder on one leg, hoop around the riser
  const f = legs[1]!, o = (v: number, s: number): V3 => { const p = leg(1, v); return [p[0] + Math.cos(f) * 0.28 - Math.sin(f) * s, p[1], p[2] + Math.sin(f) * 0.28 + Math.cos(f) * s]; }; g.use(BLACK); for (const s of [-0.22, 0.22]) beam(g, o(2.4, s), o(11.2, s), 0.05, 0.05, [0, 1, 0], false); for (let v = 2.6; v < 11.1; v += 0.42) g.quad2(o(v, -0.22), o(v, 0.22), o(v + 0.035, 0.22), o(v + 0.035, -0.22));
  if (lights) for (const a of [-52, 78]) { const t = a * (Math.PI / 180); lights.push({ pos: [cx + Math.cos(t) * 8.2, y(0.5), cz + Math.sin(t) * 8.2], color: [1, 0.94, 0.84], intensity: 60, range: 19, dir: v3.norm([-Math.cos(t) * 0.36, 1, -Math.sin(t) * 0.36]), cone: 0.42 }); g.box(cx + Math.cos(t) * 8.2, y(0.14), cz + Math.sin(t) * 8.2, 0.36, 0.28, 0.36, 'y'); }
}

// ---- wooden houses --------------------------------------------------------------------------------------------------------------------
/** Sash window with white frame, on a wall that goes on behind it. */
function sash(g: Geo, f: Face, u: number, v0: number, w: number, h: number, hi: boolean, lit = false): void { g.use(WHITE); if (hi) slab(g, f, u - w / 2 - 0.09, v0 - 0.09, u + w / 2 + 0.09, v0 + h + 0.12, 0, 0.05); g.use(lit ? GL.warm : GL.dim); flat(g, f, u - w / 2, v0, u + w / 2, v0 + h, 0.056); if (!hi) return; g.use(WHITE); flat(g, f, u - w / 2, v0 + h * 0.5 - 0.03, u + w / 2, v0 + h * 0.5 + 0.03, 0.064); flat(g, f, u - 0.02, v0, u + 0.02, v0 + h, 0.062); }
const plank = (g: Geo, f: Face, u: number, w: number, h: number): void => { g.use(BROWN); slab(g, f, u - w / 2 - 0.1, 0, u + w / 2 + 0.1, h + 0.12, 0, 0.05, 'b'); g.use(BARN); flat(g, f, u - w / 2, 0.02, u + w / 2, h, 0.056); g.use(GL.lobby); flat(g, f, u - w / 2 + 0.16, 1.15, u + w / 2 - 0.16, h - 0.2, 0.062);
  // cross in the panes, two panels below, hinges on the left, knob and lock plate on the right
  g.use(BARN); slab(g, f, u - 0.012, 1.15, u + 0.012, h - 0.2, 0.056, 0.076, 'tb'); slab(g, f, u - w / 2 + 0.16, (h + 0.95) / 2 - 0.012, u + w / 2 - 0.16, (h + 0.95) / 2 + 0.012, 0.056, 0.074, 'lr'); for (const s of [-1, 1]) slab(g, f, u + s * (w / 4 - 0.035) - w / 4 + 0.105, 0.2, u + s * (w / 4 - 0.035) + w / 4 - 0.105, 0.98, 0.056, 0.07);
  g.use(BLACK); for (const v of [0.25, h * 0.52, h - 0.25]) slab(g, f, u - w / 2 - 0.012, v - 0.05, u - w / 2 + 0.03, v + 0.05, 0.05, 0.068); slab(g, f, u + w / 2 - 0.1, 0.94, u + w / 2 - 0.05, 1.12, 0.056, 0.064); g.use(L.brass); g.ellipsoid(f.p(u + w / 2 - 0.075, 1.06, 0.105), [0.028, 0.028, 0.028], 8, 6); g.cylinder(f.p(u + w / 2 - 0.075, 1.06, 0.06), f.p(u + w / 2 - 0.075, 1.06, 0.1), 0.011, 0.011, 6, false);
};

/** Don Station of the Canadian Pacific: broad hipped roof on brackets, round turret with a metal cone at one corner. */
function station(hi: boolean, lights: V3[] | null): Geo {
  const g = new Geo(), W = 5.4, D = 3.7, h = 3.15, e = 1.45; Face.ring(ccw([-W, -D, W, -D, W, D, -W, D]), 0).forEach((f, i) => {
    g.use(BARN); sheet(g, f, rect(0, 0, f.len, 1.05)); g.use(CREAM); sheet(g, f, rect(0, 1.05, f.len, h)); const long = f.len > 8; if (hi) { g.use(BROWN); slab(g, f, 0, 1.02, f.len, 1.14, 0, 0.05, 'lr'); for (const u of [0.09, f.len - 0.09]) slab(g, f, u - 0.09, 0, u + 0.09, h, 0, 0.045, 'tb'); }
    if (long) { for (const u of f.nz > 0 ? [4.6, 8.9] : [1.8, 4, 6.8, 9]) sash(g, f, u, 1.3, 0.95, 1.45, hi, u > 5); if (hi) plank(g, f, f.nz > 0 ? 6.75 : 5.4, 1, 2.35); } else { for (const u of f.nx > 0 ? [1.7, 5.7] : [1.6]) sash(g, f, u, 1.3, 0.95, 1.45, hi, true); }
    if (!hi) return; g.use(BROWN); const n = long ? 4 : 3; for (let k = 0; k <= n; k++) { const u = lerp(0.25, f.len - 0.25, k / n); beam(g, f.p(u, 2.05, 0.04), f.p(u, h - 0.08, e - 0.35), 0.1, 0.1, [0, 1, 0], false); beam(g, f.p(u, h - 0.1, 0), f.p(u, h - 0.1, e - 0.05), 0.1, 0.12, [0, 1, 0], false); }
  });
  // roof: soffit, fascia, shingles
  const X = W + e, Z = D + e, y = h; g.use(BROWN); g.quad([-X, y - 0.02, -Z], [X, y - 0.02, -Z], [X, y - 0.02, Z], [-X, y - 0.02, Z]); for (const f of Face.ring(ccw([-X, -Z, X, -Z, X, Z, -X, Z]), 0)) fascia(g, f, y - 0.02, y + 0.16); g.use(SHINGLE); hip(g, -X - 0.04, -Z - 0.04, X + 0.04, Z + 0.04, y + 0.16, 3.55, 0);
  // turret at the corner towards the roundhouse
  const tx = -W + 0.75, tz = D - 0.75, n = hi ? 16 : 8, part = (m: number, p: V2[]) => { g.use(m); g.lathe(tx, tz, p, n); }; part(BARN, [[1.62, 0], [1.62, 1.05]]); part(CREAM, [[1.6, 1.05], [1.6, 3.95]]); part(BARN, [[1.66, 3.95], [1.66, 4.2]]); part(GL.dark, [[1.5, 4.2], [1.5, 4.95]]); part(CREAM, [[1.66, 4.95], [1.66, 5.15]]); part(WHITE, [[1.62, 5.12], [2, 5.1], [1.25, 6.4], [0.62, 7.9], [0.1, 8.9]]); g.use(WHITE); g.cylinder([tx, 8.8, tz], [tx, 9.9, tz], 0.05, 0.03, 5, false); if (hi) { g.use(CREAM); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.box(tx + Math.cos(a) * 1.6, 4.58, tz + Math.sin(a) * 1.6, 0.16, 0.78, 0.16, 'yY'); } }
  if (hi) { // chimney, name boards at both ends and towards the track
    g.use(BRICK); g.box(1.6, 6.4, 0.9, 0.6, 1.9, 0.6, 'y'); g.use(BROWN); g.box(1.6, 7.38, 0.9, 0.72, 0.12, 0.72); for (const f of [new Face([X, 0, 0], 0, -1, 1), new Face([0, 0, -Z], -1, 0, 1), new Face([1.2, 0, Z], 1, 0, 1)]) { g.use(WHITE); slab(g, f, -0.85, h + 0.2, 0.85, h + 0.72, -0.05, 0.03); letters(g, f, 'slab', 'DON', 0, h + 0.3, 0.32, { center: true, d: 0.036, face: BLACK, track: 0.2, tol: 0.03 }); }
    lights?.push([0, 2.8, Z - 0.3], [X - 0.3, 2.8, 0]); g.use(L.letterWhite); for (const p of [[0, Z - 0.3], [X - 0.3, 0]] as const) g.lathe(p[0], p[1], [[0.02, h - 0.3], [0.13, h - 0.22], [0.13, h - 0.1]], 7);
  }
  return g;
}
/** Edge board of a roof. */
function fascia(g: Geo, f: Face, v0: number, v1: number): void { flat(g, f, -0.04, v0, f.len + 0.04, v1, 0.04); }

/** Cabin D: signal tower of two storeys with windows all round upstairs, beside it a low tool house with a chimney. */
function cabin(hi: boolean): Geo {
  const g = new Geo(), W = 2.9, D = 2.2, cx = -3.6, h = 5.5, ring = (x: number, w: number, d: number) => ccw([x - w, -d, x + w, -d, x + w, d, x - w, d]); Face.ring(ring(cx, W, D), 0).forEach((f, i) => { g.use(BARN); sheet(g, f, rect(0, 0, f.len, 2.9)); g.use(CREAM); sheet(g, f, rect(0, 2.9, f.len, h)); if (hi) { g.use(BROWN); slab(g, f, -0.03, 2.82, f.len + 0.03, 3, 0, 0.07); for (const u of [0.08, f.len - 0.08]) slab(g, f, u - 0.08, 0, u + 0.08, h, 0, 0.045, 'tb'); } const n = f.len > 5 ? 4 : 3; for (let k = 0; k < n; k++) sash(g, f, ((k + 0.5) / n) * f.len, 3.7, 0.95, 1.25, hi, true); if (i % 2 === 0) sash(g, f, f.len / 2, 1.1, 0.9, 1.2, hi); else if (hi) plank(g, f, f.len / 2, 0.9, 2.1); });
  const roof = (x: number, w: number, d: number, y: number, up: number, o: number) => { g.use(BROWN); g.quad([x - w - o, y, -d - o], [x + w + o, y, -d - o], [x + w + o, y, d + o], [x - w - o, y, d + o]); for (const f of Face.ring(ring(x, w + o, d + o), 0)) fascia(g, f, y, y + 0.14); g.use(SHINGLE); hip(g, x - w - o - 0.04, -d - o - 0.04, x + w + o + 0.04, d + o + 0.04, y + 0.14, up, 0); if (!hi) return; g.use(PINK); const r = Math.max(0, w - d), a: V3[] = [[x - r, y + 0.2 + up, 0], [x + r, y + 0.2 + up, 0]]; if (r > 0.05) beam(g, a[0]!, a[1]!, 0.16, 0.1, [0, 1, 0], false); for (const [q, sx] of [[a[0]!, -1], [a[1]!, 1]] as const) for (const sz of [-1, 1]) beam(g, q, [x + sx * (w + o), y + 0.19, sz * (d + o)], 0.15, 0.08, [0, 1, 0], false); };
  roof(cx, W, D, h, 1.75, 0.75); const lw = 2.7, ld = 1.75, lx = 3.4; Face.ring(ring(lx, lw, ld), 0).forEach((f, i) => { g.use(BARN); sheet(g, f, rect(0, 0, f.len, 2.6)); if (i % 2 === 0) for (const u of [1.3, f.len - 1.3]) sash(g, f, u, 1, 0.8, 1.1, hi); else if (hi) plank(g, f, f.len / 2, 0.9, 2.05); }); roof(lx, lw, ld, 2.6, 1.5, 0.45);
  if (hi) { g.use(BRICK); g.box(lx + 0.6, 3.9, 0.3, 0.55, 2.2, 0.55, 'y'); g.box(cx + 1.2, 7, 0.4, 0.5, 1.5, 0.5, 'y'); letterboard(g, new Face([cx, 0, D], 1, 0, 1), 'CABIN D'); letterboard(g, new Face([cx, 0, -D], -1, 0, 1), 'CABIN D'); // stairs to the upper floor
    g.use(CEDAR); g.box(cx + W + 0.55, 2.88, 0.9, 1.1, 0.1, 1.6); for (let i = 0; i < 9; i++) g.box(cx + W + 0.45, 0.3 + i * 0.29, -2.55 + i * 0.3, 0.85, 0.05, 0.3); for (const x of [0.05, 0.95]) { beam(g, [cx + W + x, 0.12, -2.7], [cx + W + x, 2.8, 0.1], 0.06, 0.24, [0, 1, 0], false); beam(g, [cx + W + x, 1.05, -2.7], [cx + W + x, 3.8, 0.1], 0.05, 0.06, [0, 1, 0], false); } for (const z of [0.15, 1.65]) g.box(cx + W + 1.02, 1.9, z, 0.09, 3.8, 0.09, 'y'); beam(g, [cx + W + 1.02, 3.8, 0.15], [cx + W + 1.02, 3.8, 1.65], 0.06, 0.06, [0, 1, 0], false); }
  return g;
}
const letterboard = (g: Geo, f: Face, t: string): void => { g.use(WHITE); slab(g, f, -0.95, 3.1, 0.95, 3.46, 0.05, 0.09); letters(g, f, 'slab', t, 0, 3.17, 0.22, { center: true, d: 0.095, face: BLACK, track: 0.08, tol: 0.04 }); };

/** Watchman's shanty: timber frame with pale panels under a steep roof. */
function shanty(hi: boolean): Geo {
  const g = new Geo(), w = 1.25, h = 2.5, up = 1.7, o = 0.3; Face.ring(ccw([-w, -w, w, -w, w, w, -w, w]), 0).forEach((f, i) => { const gable = Math.abs(f.nx) > 0.5; g.use(CREAM); sheet(g, f, gable ? [[0, 0], [2 * w, 0], [2 * w, h], [w, h + up * 0.96], [0, h]] : rect(0, 0, 2 * w, h)); if (!hi) return; g.use(BROWN); for (const u of [0.07, w, 2 * w - 0.07]) if (u !== w || !gable) slab(g, f, u - 0.07, 0, u + 0.07, h, 0, 0.05, 'tb'); for (const v of [0.02, 0.95, h - 0.14]) slab(g, f, 0, v, 2 * w, v + 0.13, 0, 0.05, 'lr'); if (gable) { slab(g, f, w - 0.06, h, w + 0.06, h + up * 0.9, 0, 0.05, 'tb'); if (f.nx > 0) plank(g, f, w, 0.8, 2.05); else sash(g, f, w, 1.15, 0.7, 0.95, hi, true); } else sash(g, f, i ? 0.62 : 1.85, 1.15, 0.6, 0.95, hi, true); });
  for (const e of [1, -1]) { const a: V3 = [-w - o, h + up, 0], b: V3 = [w + o, h + up, 0], c: V3 = [w + o, h - 0.35, e * (w + 0.28)], d: V3 = [-w - o, h - 0.35, e * (w + 0.28)], u = (p: V3): V3 => [p[0], p[1] - 0.09, p[2]]; g.use(SHINGLE); if (e > 0) g.quad(d, c, b, a); else g.quad(c, d, a, b); g.use(BROWN); if (e > 0) g.quad(u(a), u(b), u(c), u(d)); else g.quad(u(b), u(a), u(d), u(c)); g.quad2(u(d), u(c), c, d); for (const [p, q] of [[a, d], [b, c]] as const) g.quad2(u(p), u(q), q, p); }
  return g;
}

/** Level crossing post, semaphore, wooden ramps through the beds, the drum by the station, the hall's sign at the street. */
function details(g: Geo): void {
  const post = (x: number, z: number, h: number, w = 0.12) => { const p = at(x, h / 2, z); g.box(p[0], p[1], p[2], w, h, w, 'y'); };
  { g.use(WHITE); post(-500.2, 479.6, 3.3); const o = at(-500.2, 3, 479.6), s = Math.SQRT1_2, f = new Face([o[0], 0, o[2]], -s, -s, 1); for (const e of [1, -1]) { const a: V2[] = [[-0.62, o[1] - 0.62 * e - 0.1], [0.62, o[1] + 0.62 * e - 0.1], [0.62, o[1] + 0.62 * e + 0.1], [-0.62, o[1] - 0.62 * e + 0.1]]; g.use(WHITE); sheet(g, f, a, [], 0.08 + e * 0.01); sheet(g, f.back(0), a.map(([u, v]): V2 => [1 - u, v]).reverse(), [], -0.062 - e * 0.01); } g.use(BLACK); slab(g, f, -0.5, 2.05, 0.5, 2.17, 0.03, 0.1); for (const u of [-0.4, 0.4]) { sheet(g, f, circle(u, 2.12, 0.26, 12), [], 0.11); g.use(RED); sheet(g, f, circle(u, 2.12, 0.11, 8), [], 0.13); g.use(BLACK); } }
  { g.use(BLACK); post(-477.6, 527.4, 6.6, 0.16); const o = at(-477.6, 0, 527.4), f = new Face(o, -0.8, 0.6, 1); g.use(YELLOW); slab(g, f, 0.05, 5.9, 1.35, 6.12, 0.1, 0.13); g.use(BLACK); slab(g, f, 0.95, 5.89, 1.08, 6.13, 0.13, 0.135); slab(g, f, -0.3, 5.75, 0.08, 6.4, 0.08, 0.16); g.use(M.beacon); for (const v of [5.88, 6.12]) g.disc(f.p(-0.14, v + 0.06, 0.17), f.n, 0.07, 8); }
  { const [x, , z] = at(-479.2, 0, 500.6); g.use(BARN); g.lathe(x, z, [[0.8, Y], [0.8, Y + 2.35]], 14); g.use(WHITE); g.lathe(x, z, [[0.8, Y + 2.35], [0.95, Y + 2.32], [0.95, Y + 2.42], [0.05, Y + 3]], 14); }
  // ramps: cedar rails along the paths that cross the beds
  for (const l of [[[-539.4, 513.9], [-529.5, 505.9], [-513.7, 492.8]], [[-546.9, 505.7], [-538.4, 502.6], [-511.3, 509.9]], [[-530, 507.3], [-510.6, 511.6]]] as V2[][]) { g.use(CEDAR); for (let i = 0; i + 1 < l.length; i++) { const a = l[i]!, b = l[i + 1]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(d / 2.3)); for (const v of [0.45, 0.95]) beam(g, at(a[0], v, a[1]), at(b[0], v, b[1]), 0.05, 0.14, [0, 1, 0], false); for (let k = 0; k <= n; k++) post(lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n), 1.05, 0.1); } }
  { const [x, , z] = at(-602.6, 0, 451.6), f = new Face([x, Y, z], -0.85, -0.52, 1); g.use(BLACK); for (const [q, e] of [[f, 0], [f.back(0), 1]] as const) { slab(g, q, -0.8 + e, 0, 0.8 + e, 3.7, 0, 0.16); for (const [t, v, h] of [['THE', 3.05, 0.2], ['REC', 2.5, 0.4], ['ROOM', 1.95, 0.4]] as const) letters(g, q, 'geo', t, e, v, h, { center: true, d: 0.165, face: L.letterWhite, tol: 0.03, track: 0.08 }); letters(g, q, 'sans', 'EATS & ENTERTAINMENT', e, 1.65, 0.085, { center: true, d: 0.165, face: L.letterWhite, tol: 0.06, track: 0.05 }); g.use(BLACK); } }
}

const DON = frame(-485.43, 490.62, 0.3815, 0.9244), CAB = frame(-473.6, 465.4, -0.928, 0.372), HUT = frame(-504.55, 480.1, 0.92, -0.39);
function build(hi: boolean, lights: PropLight[] | null = null): Geo {
  const g = new Geo(); tracks(g, hi); g.append(coal(hi), frame(COAL[0], COAL[1], AX[0], AX[1])); tank(g, hi, lights); const spots: V3[] = []; g.append(station(hi, spots), DON); g.append(cabin(hi), CAB); g.append(shanty(hi), HUT); if (hi) { ride(g); details(g); g.use(M.soil); for (const b of PARK_BEDS) for (const f of b.soil) field(g, f.map(([x, y, z]): V3 => [x - PX, y, z - PZ])); }
  if (lights) { for (const p of spots) lights.push({ pos: [DON[0]! * p[0] + DON[8]! * p[2] + DON[12]!, Y + p[1], DON[2]! * p[0] + DON[10]! * p[2] + DON[14]!], color: [1, 0.78, 0.5], intensity: 9, range: 9, dir: [0, -1, 0], cone: 1.3 }); const [x, , z] = at(COAL[0] + 6.5, 0, COAL[1] - 5); lights.push({ pos: [x, Y + 0.4, z], color: [1, 0.86, 0.66], intensity: 60, range: 24, dir: v3.norm([-0.35, 1, 0.27]), cone: 0.55 }); }
  return clean(g);
}
/** Outline of a box of a frame, in the world. */
const area = (m: M4, x0: number, z0: number, x1: number, z1: number): number[] => ccw([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([x, z]) => [m[0]! * x! + m[8]! * z! + m[12]! + PX, m[2]! * x! + m[10]! * z! + m[14]! + PZ]));
/** Strips along the tracks, where no tree or bench may stand. */
const strips = (lines: V2[][], w: number): number[][] => lines.flatMap((l) => l.slice(1).map((b, i) => { const a = l[i]!, d = Math.hypot(b[0] - a[0], b[1] - a[1]), x = ((b[0] - a[0]) / d) * w, z = ((b[1] - a[1]) / d) * w; return ccw([a[0] - x - z, a[1] - z + x, b[0] + x - z, b[1] + z + x, b[0] + x + z, b[1] + z - x, a[0] - x + z, a[1] - z - x]); }));
const square = (x: number, z: number, w: number) => ccw([x - w, z - w, x + w, z - w, x + w, z + w, x - w, z + w]);

export const railwayPark: LandmarkDef = {
  id: 'railway-park', name: 'Roundhouse Park',
  blurb: 'Tracks of the Toronto Railway Museum around the old turntable, with the coaling tower of 1929, Don Station from 1896 and a small railway that visitors ride on.',
  x: PX, z: PZ, yaw: 0, clear: [square(-485.4, 490.6, 2), square(-472.9, 465.9, 2), ccw([-619, 470, -606, 470, -606, 478.6, -619, 478.6]), square(-488.5, 543.8, 2)], bare: [...strips(Object.values(TRACKS), 1.75), ...strips(RIDE, 0.75)], view: lookFrom(-520, 448, -585, 500),
  build() {
    const lights: PropLight[] = [], k = frame(COAL[0], COAL[1], AX[0], AX[1]), legs = [-7.25, -2.3, 2.3, 7.25].flatMap((s) => [-1, 1].map((e) => { const t = e * (Math.abs(s) > 5 ? 2.6 : 3.45); return area(k, s - 0.5, t - 0.5, s + 0.5, t + 0.5); })), tower = [0, 1, 2, 3].map((i) => { const a = (16.3 + i * 90) * (Math.PI / 180); return square(TANK[0] + Math.cos(a) * 4.95, TANK[1] + Math.sin(a) * 4.95, 0.5); });
    return { geo: build(true, lights), far: build(false), lights, solid: [...legs, ...tower, square(TANK[0], TANK[1], 0.8), area(DON, -5.5, -3.8, 5.5, 3.8), ccw(circle(-5.4 + 0.75, 3.7 - 0.75, 1.75, 10).flatMap(([x, z]) => [DON[0]! * x + DON[8]! * z + DON[12]! + PX, DON[2]! * x + DON[10]! * z + DON[14]! + PZ])), area(CAB, -6.6, -2.3, -0.7, 2.3), area(CAB, -0.7, -2.7, 0.5, 1.8), area(CAB, 0.6, -1.85, 6.2, 1.85), area(HUT, -1.3, -1.3, 1.3, 1.3), square(-479.2, 500.6, 0.85), area(frame(-602.6, 451.6, -0.85, -0.52), -0.8, -0.2, 0.8, 0.2), ...PARK_BEDS.flatMap((b) => b.soil.map((f) => ccw(f.flatMap(([x, , z]) => [x, z])))) ] };
  },
};
