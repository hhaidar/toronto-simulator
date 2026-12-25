/**
 * South front of the Enercare Centre (1997): a glass gallery under a quarter-round roof of ribbed metal along Princes' Boulevard, cut by four entrances, each with
 * a cylinder of green glass and a crown of steel rings. Plan and heights from OpenStreetMap and the City's massing model (towers 30.4 m, roof 15.5 m), the rest from
 * photos on Wikimedia Commons (docs/credits/landmarks.md). The brick halls behind it stay buildings of the city.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Face, TAU, along, lookFrom, pathLength, pathOffset, ringCircle, slab, text } from './kit.ts';
import { hall } from './halls.ts';
import { L, M } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = -2905, OZ = 632, local = (r: number[]): number[] => r.map((v, i) => v - (i % 2 ? OZ : OX));
const GRAVEL = defineMaterial('lm.en.gravel', { color: [0.5, 0.49, 0.46], rough: 0.95, tex: 'roof_gravel' }), GLASS = defineMaterial('lm.en.glass', { color: [0.045, 0.17, 0.145], rough: 0.05, glass: true, noSnow: true, emissive: [0.55, 1, 0.85], emit: 0.75, channel: Emit.Night }), RIB = defineMaterial('lm.en.roof', { color: [0.72, 0.72, 0.69], rough: 0.5, metal: 0.45, tex: 'metal_corrugated' }), STEEL = defineMaterial('lm.en.steel', { color: [0.56, 0.575, 0.58], rough: 0.45, metal: 0.4 }), RING = defineMaterial('lm.en.ring', { color: [0.8, 0.81, 0.81], rough: 0.35, metal: 0.5 }), SCREEN = defineMaterial('lm.en.screen', { color: [0.33, 0.35, 0.37], rough: 0.55, metal: 0.3, tex: 'metal_corrugated' }), PALE = defineMaterial('lm.en.letters', { color: [0.93, 0.93, 0.92], rough: 0.4, emissive: [1, 1, 1], emit: 2.4, channel: Emit.Night }), HALL = hall('enercare');

/** Foot of the glass, west to east, one line for each length of the roof; between them the entrances. */
const RUNS = [[-3031.9, 632.8, -3018, 634.4, -3004.8, 635.7, -2993, 636.7, -2982.4, 637.3], [-2975.8, 637.6, -2959.7, 638.2, -2945, 638.35, -2931.2, 638.2], [-2914.9, 637.7, -2903.2, 637.2, -2888.2, 636.1, -2875.3, 634.9], [-2858.9, 633, -2847, 631.5, -2835.7, 629.8, -2819.9, 627], [-2803.6, 623.8, -2791, 621.2, -2779.2, 618.4]].map(local);
const TOWERS: V2[] = ([[-2979.2, 637.2], [-2923, 637.8], [-2867.4, 633.6], [-2811.6, 624.9]] as V2[]).map(([x, z]) => [x - OX, z - OZ]);
/** South wall of the halls behind, where the flat roof between them and the gallery ends. */
const HALLS_WALL: V2[] = ([[-2996.8, 625.9], [-2790.2, 610.4]] as V2[]).map(([x, z]) => [x - OX, z - OZ]);
const wallAt = (x: number): number => { const [a, b] = HALLS_WALL as [V2, V2]; return a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1]); };
const EAVE = 6.35, RIDGE = 15.5, DEEP = 9.2, FOOT = 0.15;
/** Curve of the roof: distance behind the glass and height. */
const vault = (n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * (Math.PI / 2); return [DEEP * (1 - Math.cos(a)), EAVE + (RIDGE - EAVE) * Math.sin(a)]; });

/** One length of the gallery: glass between steel posts, gutter, roof, glazed ends. `u0`: metres of glass before it, so that the hall behind runs on. */
function run(g: Geo, p: number[], u0: number, hi: boolean): void {
  const n = p.length / 2, len = pathLength(p); let u = u0;
  for (let i = 0; i < n - 1; i++) { const f = Face.from(p[i * 2]!, p[i * 2 + 1]!, p[i * 2 + 2]!, p[i * 2 + 3]!); g.use(HALL); g.quad(f.p(0, FOOT), f.p(f.len, FOOT), f.p(f.len, EAVE), f.p(0, EAVE), [[u, FOOT], [u + f.len, FOOT], [u + f.len, EAVE], [u, EAVE]]); if (hi) { g.use(STEEL); for (const y of [2.75, 4.55]) slab(g, f, 0, y, f.len, y + 0.09, 0, 0.07); } g.use(STEEL); slab(g, f, 0, 0, f.len, 0.32, 0, 0.12); u += f.len; }
  const k = Math.round(len / 3.05); g.use(STEEL); for (let i = 0; i <= k; i++) { const q = along(p, Math.min(len - 0.001, Math.max(0.001, (i / k) * len))), f = new Face([q.x, 0, q.z], q.dx, q.dz, 1); slab(g, f, -0.13, 0, 0.13, EAVE, 0, hi ? 0.32 : 0.2); }
  const curve = vault(hi ? 14 : 5), rows = curve.map(([d]) => pathOffset(p, -d)), at = (r: number, i: number): V3 => [rows[r]![i * 2]!, curve[r]![1], rows[r]![i * 2 + 1]!];
  // gutter in front of the foot of the roof
  const out = pathOffset(p, 0.55); g.use(STEEL); for (let i = 0; i < n - 1; i++) { const f = Face.from(out[i * 2]!, out[i * 2 + 1]!, out[i * 2 + 2]!, out[i * 2 + 3]!); slab(g, f, 0, EAVE - 0.08, f.len, EAVE + 0.24, -0.62, 0); }
  g.use(RIB); const dist = [0]; for (let i = 1; i < n; i++) dist.push(dist[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!)); const ids = curve.map((_, r) => Array.from({ length: n }, (_, i) => { const q = along(p, Math.min(len - 0.001, dist[i]!)), a = (r / (curve.length - 1)) * (Math.PI / 2), c = Math.cos(a) * (RIDGE - EAVE), s = Math.sin(a) * DEEP, l = Math.hypot(c, s) || 1; return g.v(at(r, i), [(-q.dz * c) / l, s / l, (q.dx * c) / l], dist[i]!, r); }));
  for (let r = 0; r + 1 < curve.length; r++) for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [ids[r]![i]!, ids[r]![i + 1]!, ids[r + 1]![i + 1]!, ids[r + 1]![i]!]; g.tri(a, b, c).tri(a, c, d); }
  // glazed ends with a rim along the curve
  for (const [i, s] of [[0, -1], [n - 1, 1]] as const) {
    const ring: V2[] = [[0, FOOT], ...curve, [DEEP, FOOT]], foot = at(0, i), back = at(curve.length - 1, i), dx = (back[0] - foot[0]) / DEEP, dz = (back[2] - foot[2]) / DEEP, f = s < 0 ? new Face([back[0], 0, back[2]], -dx, -dz, DEEP) : new Face([foot[0], 0, foot[2]], dx, dz, DEEP), w = (d: number): number => (s < 0 ? DEEP - d : d);
    g.use(GLASS); const c = f.p(w(DEEP), FOOT); for (let j = 0; j + 1 < ring.length - 1; j++) { const a = f.p(w(ring[j]![0]), ring[j]![1]), b = f.p(w(ring[j + 1]![0]), ring[j + 1]![1]); if (s > 0) g.face3(c, b, a); else g.face3(c, a, b); } if (!hi) continue;
    g.use(STEEL); for (const d of [0, 3.05, 6.1, DEEP]) { const top = curve.find(([q]) => q >= d - 0.01)?.[1] ?? RIDGE; slab(g, f, w(d) - 0.07, 0, w(d) + 0.07, top, 0, 0.12); } for (const y of [2.75, 4.55, 6.35, 9.4, 12.4]) { const d = y <= EAVE ? 0 : DEEP * (1 - Math.sqrt(Math.max(0, 1 - ((y - EAVE) / (RIDGE - EAVE)) ** 2))); slab(g, f, Math.min(w(d), w(DEEP)), y, Math.max(w(d), w(DEEP)), y + 0.09, 0, 0.09); }
    g.use(RING); for (let j = 0; j + 1 < curve.length; j++) { const [d0, y0] = curve[j]!, [d1, y1] = curve[j + 1]!; const A = f.p(w(d0), y0 + 0.02, 0.34), B = f.p(w(d1), y1 + 0.02, 0.34), C = f.p(w(d1), y1 - 0.34, 0.34), D = f.p(w(d0) + (s < 0 ? -0.3 : 0.3), y0 - 0.12, 0.34); if (s > 0) g.quad(D, C, B, A); else g.quad(A, B, C, D); const E = f.p(w(d0), y0 + 0.02, -0.02), F = f.p(w(d1), y1 + 0.02, -0.02); if (s > 0) g.quad(A, B, F, E); else g.quad(B, A, E, F); }
  }
  // flat roof and brick walls between the gallery and the halls
  const ridge = pathOffset(p, -DEEP), poly: number[] = [...ridge], x0 = ridge[0]!, x1 = ridge[ridge.length - 2]!; if (wallAt(x1) < ridge[ridge.length - 1]! - 0.5) { poly.push(x1, wallAt(x1), x0, Math.min(wallAt(x0), ridge[1]! - 0.1)); const r = poly; g.use(GRAVEL); g.cap(cw(r), RIDGE - 0.02); g.use(M.brickBuff); for (const f of Face.ring(cw(r))) g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, RIDGE + 0.12), f.p(0, RIDGE + 0.12)); }
}
const cw = (r: number[]): number[] => { let s = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length; s += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } if (s <= 0) return r; const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; };

/** Cylinder of glass with hoops and posts, on top an open crown of four steel rings. */
function tower(g: Geo, [x, z]: V2, hi: boolean): void {
  const R = 2.95, H = 25.1, n = hi ? 32 : 12; g.use(GLASS); g.cylinder([x, FOOT, z], [x, H, z], R, R, n, false); g.use(STEEL); if (hi) { for (let y = 3.1; y < H; y += 3.12) g.lathe(x, z, [[R, y], [R + 0.07, y], [R + 0.07, y + 0.1], [R, y + 0.1]], n); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, c = Math.cos(a), s = Math.sin(a), f = new Face([x + c * R, 0, z + s * R], s, -c, 1); slab(g, f, -0.045, 0, 0.045, H, 0, 0.09); } }
  g.use(RING); g.lathe(x, z, [[0, H], [R + 0.12, H], [R + 0.24, H + 0.08], [R + 0.24, H + 0.32], [R + 0.1, H + 0.42], [0, H + 0.42]], n); const posts = hi ? 12 : 6; for (let i = 0; i < posts; i++) { const a = ((i + 0.5) / posts) * TAU, px = x + Math.cos(a) * 2.75, pz = z + Math.sin(a) * 2.75; g.cylinder([px, H + 0.4, pz], [px, 30.4, pz], hi ? 0.11 : 0.16, hi ? 0.11 : 0.16, hi ? 8 : 4, 'top'); }
  for (let k = 0; k < 4; k++) { const y = 26.5 + k * 1.05, q = hi ? 32 : 10; if (hi) g.tube(Array.from({ length: q + 1 }, (_, i): V3 => { const a = (i / q) * TAU; return [x + Math.cos(a) * 3.02, y, z + Math.sin(a) * 3.02]; }), 0.13, 8, false); else g.lathe(x, z, [[3.02, y - 0.13], [3.15, y], [3.02, y + 0.13], [2.89, y], [3.02, y - 0.13]], q); }
  // crescent of steel on the west side at two thirds of the height, held by two posts
  const arc = Array.from({ length: hi ? 15 : 6 }, (_, i, l = hi ? 14 : 5): number => Math.PI * (0.42 + (0.98 * i) / l)); for (let i = 0; i + 1 < arc.length; i++) { const P = (a: number, r: number, y: number): V3 => [x + Math.cos(a) * r, y, z + Math.sin(a) * r], w = (a: number): number => R + 0.35 + 1.25 * Math.sin(((a - arc[0]!) / (arc[arc.length - 1]! - arc[0]!)) * Math.PI) ** 0.7, a = arc[i]!, b = arc[i + 1]!; for (const [y0, y1] of [[20.9, 21.35]] as const) { g.quad(P(b, w(b), y0), P(a, w(a), y0), P(a, w(a), y1), P(b, w(b), y1)); g.quad(P(a, R, y1), P(b, R, y1), P(b, w(b), y1), P(a, w(a), y1)); g.quad(P(a, w(a), y0), P(b, w(b), y0), P(b, R, y0), P(a, R, y0)); } } for (const a of [arc[0]!, arc[arc.length - 1]!]) g.cylinder([x + Math.cos(a) * (R + 0.42), 17.6, z + Math.sin(a) * (R + 0.42)], [x + Math.cos(a) * (R + 0.42), 22.7, z + Math.sin(a) * (R + 0.42)], 0.13, 0.13, hi ? 8 : 4);
}
/** Entrance beside a tower: glass doors under a canopy, a low flat roof, and on both sides a sail of glass that falls from the front to the back. */
function entrance(g: Geo, a: V2, b: V2, hi: boolean): void {
  const f = Face.from(a[0], a[1], b[0], b[1]), H = 8.9; g.use(GLASS); g.quad(f.p(0, FOOT), f.p(f.len, FOOT), f.p(f.len, H), f.p(0, H)); g.use(STEEL); const k = Math.round(f.len / 1.9); if (hi) for (let i = 0; i <= k; i++) slab(g, f, (i / k) * f.len - 0.05, 0, (i / k) * f.len + 0.05, H, 0, 0.12); for (const v of hi ? [2.45, 3.4, 6.2] : []) slab(g, f, 0, v, f.len, v + 0.1, 0, 0.1); slab(g, f, -0.2, H, f.len + 0.2, H + 0.4, -DEEP, 0.3); g.use(RING); slab(g, f, 0.6, 3.5, f.len - 0.6, 3.72, 0, 3.4); if (hi) for (const u of [1.4, f.len - 1.4]) g.cylinder(f.p(u, 0, 3.1), f.p(u, 3.5, 3.1), 0.11, 0.11, 10, false);
  const TOP = 17.6, LOW = 9.3, n = hi ? 12 : 4; for (const u of [0, f.len]) { const P = (d: number, v: number, e = 0): V3 => f.p(u + e, v, -d), y = (d: number): number => LOW + (TOP - LOW) * Math.sqrt(Math.max(0, 1 - (d / DEEP) ** 2)); g.use(GLASS); for (let i = 0; i < n; i++) { const d0 = (i / n) * DEEP, d1 = ((i + 1) / n) * DEEP; g.quad(P(d1, H, 0.03), P(d0, H, 0.03), P(d0, y(d0), 0.03), P(d1, y(d1), 0.03)); g.quad(P(d0, H, -0.03), P(d1, H, -0.03), P(d1, y(d1), -0.03), P(d0, y(d0), -0.03)); } g.use(RING); const rim = Array.from({ length: n + 1 }, (_, i): V3 => { const d = DEEP * Math.sin((i / n) * (Math.PI / 2)); return P(d, y(d)); }); g.tube(rim, 0.17, hi ? 6 : 4, true); g.use(STEEL); slab(g, f, u - 0.2, 0, u + 0.2, TOP + 1.3, -0.2, 0.2); if (hi) for (const v of [11.6, 14.4]) { const d = DEEP * Math.sqrt(Math.max(0, 1 - ((v - LOW) / (TOP - LOW)) ** 2)); g.cylinder(P(0, v), P(d, v), 0.05, 0.05, 5, false); } if (hi) for (const d of [3, 6]) g.cylinder(P(d, H), P(d, y(d)), 0.05, 0.05, 5, false); }
}

function model(hi: boolean): Geo {
  const g = new Geo(); let u = 0; for (const [i, p] of RUNS.entries()) { run(g, p, u, hi); u += pathLength(p); const q = RUNS[i + 1]; if (q) { const a: V2 = [p[p.length - 2]!, p[p.length - 1]!], b: V2 = [q[0]!, q[1]!]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 9) entrance(g, a, b, hi); u += Math.hypot(b[0] - a[0], b[1] - a[1]); } } for (const t of TOWERS) tower(g, t, hi);
  // the west end: a box of dark ribbed metal with the name
  const f = Face.from(-3050.6 - OX, 626.2 - OZ, -3032.6 - OX, 632 - OZ); g.use(SCREEN); slab(g, f, 0, 6.4, f.len, 11.9, -6, 0); g.use(M.brickBuff); slab(g, f, 0, 0, f.len, 6.4, -6, -0.12); if (hi) { g.use(PALE); text(g, f, 'ENERCARE CENTRE', f.len / 2, 8.5, 1.15, { center: true, depth: 0.12, d: 0.02, weight: 0.17 }); } return g;
}
function build(): LandmarkBuild {
  const solid: number[][] = [], loose: [number, number, number][] = [], lights: PropLight[] = []; for (const [i, p] of RUNS.entries()) { const back = pathOffset(p, -DEEP), ring = [...p]; for (let k = back.length - 2; k >= 0; k -= 2) ring.push(back[k]!, back[k + 1]!); solid.push(world(ring)); const q = RUNS[i + 1]; if (q) { const bq = pathOffset(q, -DEEP); solid.push(world([p[p.length - 2]!, p[p.length - 1]!, q[0]!, q[1]!, bq[0]!, bq[1]!, back[back.length - 2]!, back[back.length - 1]!])); } }
  for (const [x, z] of TOWERS) { solid.push(world(ringCircle(x, z, 3.05, 14))); for (let k = 0; k < 3; k++) lights.push({ pos: [x, 3 + k * 8.5, z + 3.6], color: [0.6, 1, 0.86], intensity: 16, range: 12, dir: [0, 0.9, -0.42], cone: 0.9 }); lights.push({ pos: [x, 25.8, z], color: [0.7, 0.95, 1], intensity: 24, range: 8 }); } return { geo: model(true), far: model(false), solid: solid.map(cw), loose, lights };
}
const world = (r: number[]): number[] => r.map((v, i) => v + (i % 2 ? OZ : OX)), box = (x0: number, z0: number, x1: number, z1: number): number[] => [x0, z0, x0, z1, x1, z1, x1, z0];
export const enercare: LandmarkDef = {
  id: 'enercare', name: 'Enercare Centre', blurb: "Canada's largest exhibition hall, opened as the National Trade Centre in 1997. The four glass towers mark the entrances along Princes' Boulevard.",
  x: OX, z: OZ, yaw: 0, clear: [box(-3034, 630.6, -2990, 638), box(-2990, 634.6, -2928, 641), box(-2928, 628, -2872, 641), box(-2872, 621, -2808, 638), box(-2810, 614, -2778, 627)], view: lookFrom(-2990, 690, -2940, 637), build,
};
