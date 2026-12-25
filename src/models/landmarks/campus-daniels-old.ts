/**
 * The old Knox College of 1875 at 1 Spadina Crescent: a long front of buff brick with two gabled wings, a tower over the door with a green lantern in its spire, rows of
 * pointed windows in pairs, wall dormers, a chapel to the east and a small stair tower beside it. Local metres: x east, z south, the middle of the tower near x 0.
 */
import type { Geo, V2 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { CAMPUS, gable, op, pier, steep, stonewall, strings, type Op } from './campus-mullions.ts';
import { coping, corbels, drip, gablet, pinnacle, square, type Dress } from './church-kit.ts';
import { Face, rect, ringRect, sheet, skirt, slab, sweep } from './kit.ts';

export const DAN = {
  buff: defineMaterial('daniels.brick', { color: [0.56, 0.475, 0.36], rough: 0.92, tex: 'brick_buff', texSize: 3.4 }),
  stone: defineMaterial('daniels.stone', { color: [0.5, 0.42, 0.315], rough: 0.88, tex: 'limestone' }),
  slate: defineMaterial('daniels.slate', { color: [0.2, 0.212, 0.23], rough: 0.76, tex: 'brick_dark', texSize: 4.2 }),
  lead: defineMaterial('daniels.flashing', { color: [0.52, 0.55, 0.57], rough: 0.5, metal: 0.4 }),
  spire: defineMaterial('daniels.spire', { color: [0.2, 0.165, 0.15], rough: 0.66, tex: 'brick_dark', texSize: 3 }),
  sash: defineMaterial('daniels.sash', { color: [0.1, 0.105, 0.11], rough: 0.5, metal: 0.2 }),
  slat: defineMaterial('daniels.louvre', { color: [0.62, 0.575, 0.48], rough: 0.8 }),
  door: defineMaterial('daniels.door', { color: [0.12, 0.27, 0.21], rough: 0.55, tex: 'wood_planks' }),
} as const;
const T: Dress = { wall: DAN.buff, trim: DAN.stone, roof: DAN.slate, metal: DAN.lead, frame: DAN.sash };
/** Gables carry a pale coping of metal, as after the repair of 2017. */ const LEAD = { cope: DAN.lead };

const light = (c: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => op(c, w, v, t, { k: 0.9, r: 0.2, plain: true, x: [0.52], lite: true, deep: 0.26, ...o });
const row = (n: number, c: number, w: number, s: number, v: number, t: number, o: Partial<Op> = {}): Op[] => Array.from({ length: n }, (_, i) => light(c + (i - (n - 1) / 2) * s, w, v, t, o));
const low = (c: number, n = 2): Op[] => row(n, c, n === 1 ? 1.5 : 1.08, 1.42, 1.25, 3.05), mid = (c: number, n = 2): Op[] => row(n, c, 0.86, 1.3, 5.55, 7.2);
interface Dormer { c: number; w: number; ve: number; va: number; ops: Op[] }
const dormer = (c: number, big = true): Dormer => big ? { c, w: 2.9, ve: 11.3, va: 14.2, ops: row(2, c, 0.72, 1.1, 9.55, 10.85) } : { c, w: 1.75, ve: 11.2, va: 13.1, ops: row(1, c, 0.8, 1, 9.55, 10.85) };

/** Long wall of three storeys: the third one stands half in the roof, its windows in gables that grow out of the wall. */
function flank(g: Geo, hi: boolean, f: Face, ops: Op[], ds: Dormer[], eave: number, arches: readonly number[] = []): void {
  const E = 9.2; stonewall(g, hi, f, T, [0, E], ops); let u = 0; const cuts: V2[] = [];
  for (const d of [...ds].sort((a, b) => a.c - b.c)) { cuts.push([u, d.c - d.w / 2]); u = d.c + d.w / 2; gable(g, hi, f, T, d.c - d.w / 2, u, E, d.ve, d.va, 4.6, d.ops, LEAD); } cuts.push([u, f.len]);
  for (const [a, b] of cuts) { if (b - a < 0.05) continue; const q = f.sub(a, b); g.use(T.wall); g.quad(q.p(0, E), q.p(q.len, E), q.p(q.len, eave), q.p(0, eave)); if (hi) { corbels(g, q, 0, q.len, eave - 0.32, 0.55, T.trim, { d: 0.18, h: 0.4 }); } }
  const p0 = f.p(0, 0), p1 = f.p(f.len, 0); strings(g, hi, T, [p0[0], p0[2], p1[0], p1[2]], false, { foot: 0.95, at: [4.85, 8.55] });
  if (hi) for (const c of arches) { g.use(T.trim); drip(g, f, c, 3, 2.75, 0.72, 0, 0.17, 0.1, 5); }
}
/** Front of a wing: a tall gable. */
const wing = (g: Geo, hi: boolean, f: Face, ve: number, va: number, ops: Op[]): void => { gable(g, hi, f, T, 0, f.len, 0, ve, va, 0.5, ops, { roof: false, ...LEAD }); const a = f.p(0, 0), b = f.p(f.len, 0); strings(g, hi, T, [a[0], a[2], b[0], b[2]], false, { foot: 0.95, at: [4.85, 8.55] }); if (hi) for (const u of [0.42, f.len - 0.42]) pier(g, true, f, T, u - 0.42, u + 0.42, 0, [[4.6, 0.34], [9.3, 0.2]]); };

/** Round chimney of brick with a heavy head. */
const flue = (g: Geo, hi: boolean, x: number, z: number, y0: number, y1: number, r: number): void => { g.use(T.wall); if (!hi) { g.cylinder([x, y0, z], [x, y1, z], r, r, 5, true); return; } g.lathe(x, z, [[r * 0.9, y0], [r * 0.9, y1 - 1], [r * 1.05, y1 - 0.85], [r * 0.95, y1 - 0.7], [r * 1.05, y1 - 0.5], [r * 1.34, y1 - 0.25], [r * 1.34, y1]], 10); g.use(DAN.sash).lathe(x, z, [[r * 1.34, y1], [0, y1 - 0.02]], 10); };

const TX = 0.1, TZ = 18.75;
/** Tower over the door: louvred bell stage, a gallery on corbels, a spire in two steps with a green lantern between them. */
function tower(g: Geo, hi: boolean): void {
  const h = 3.3, h2 = 3.12, r1 = square(TX, TZ, h), r2 = square(TX, TZ, h2);
  Face.ring(r1).forEach((f, i) => { const c = f.len / 2, S = i === 1;
    stonewall(g, hi, f, T, [0, 13.7], [...(S ? [op(c, 1.95, 0.62, 3.35, { k: 0.95, r: 0.42, plain: true, fill: DAN.door, deep: 0.75, sill: false, x: [0.98] }), op(c, 1.9, 5.95, 7.5, { k: 0.92, n: 2, r: 0.5, plain: true, deep: 0.4, lite: true })] : []), ...(i === 3 ? [] : row(3, c, 0.72, 1.12, 10.7, 12.35, { deep: 0.4, x: [] }))], 40 + i);
    if (S && hi) { gablet(g, f, c - 1.95, c + 1.95, 4.3, 1.95, 0.34, 0, T.wall, T.trim, true); g.use(T.trim); for (const u of [c - 1.68, c + 1.68]) { const p = f.p(u, 0, 0.2); g.cylinder([p[0], 0.6, p[2]], [p[0], 3.5, p[2]], 0.16, 0.16, 6, false); slab(g, f, u - 0.28, 3.45, u + 0.28, 4.3, 0, 0.4); slab(g, f, u - 0.28, 0, u + 0.28, 0.62, 0, 0.42); } }
    if (hi) corbels(g, f, 0, f.len, 13.75, 0.62, T.trim, { d: 0.16, h: 0.55 });
    const q = Face.ring(r2)[i]!, m = q.len / 2; stonewall(g, hi, q, T, [13.9, 24], [-0.92, 0.92].flatMap((e) => [op(m + e, 1.24, 14.9, 19.1, { r: 0.12, plain: true, fill: DAN.sash, deep: 0.45, lite: true }), op(m + e, 1.2, 19.75, 20.3, { k: 0.95, r: 0.26, plain: true, fill: DAN.stone, deep: 0.16, sill: false, lite: true })]), 50 + i);
    for (const e of [-0.92, 0.92]) { g.use(DAN.slat); const n = hi ? 9 : 3; for (let k = 0; k < n; k++) { const v = 14.95 + ((k + 0.1) * 4.1) / n, a = m + e - 0.62, b = m + e + 0.62, t = (4.1 / n) * 0.55; g.quad(q.p(a, v, -0.05), q.p(b, v, -0.05), q.p(b, v + t, -0.3), q.p(a, v + t, -0.3)); if (hi) g.quad(q.p(b, v - 0.03, -0.05), q.p(a, v - 0.03, -0.05), q.p(a, v + t - 0.03, -0.3), q.p(b, v + t - 0.03, -0.3)); } }
    if (hi) { corbels(g, q, -0.2, q.len + 0.2, 23.15, 0.52, T.wall, { d: 0.42, h: 1.1 }); for (const u of [0.24, q.len - 0.24]) slab(g, q, u - 0.24, 14.5, u + 0.24, 22, 0, 0.1, 'b'); }
  });
  g.use(T.trim); sweep(g, r2, true, [[0.18, 13.7], [0.18, 14.1], [0, 14.5]], 0, false); if (hi) sweep(g, r2, true, [[0, 19.3], [0.12, 19.36], [0.12, 19.55], [0, 19.62]], 0, false);
  sweep(g, r2, true, hi ? [[0.05, 23.1], [0.52, 23.4], [0.52, 23.9], [0.75, 24.05], [0.75, 24.3], [0.3, 24.55], [-0.2, 24.6]] : [[0, 23], [0.75, 24], [-0.2, 24.6]], 0, false);
  const a = square(TX, TZ, 2.95), b = square(TX, TZ, 1.78), c = square(TX, TZ, 2.12); g.use(DAN.spire); skirt(g, a, 24.55, b, 28.9); skirt(g, square(TX, TZ, 1.95), 31.15, square(TX, TZ, 1.5), 32.7); skirt(g, square(TX, TZ, 1.5), 32.7, square(TX, TZ, 0.05), 38.1);
  g.use(CAMPUS.copper); sweep(g, b, true, [[0, 28.8], [0.22, 28.95], [0.22, 29.15], [-0.2, 29.2]], 0, false); sweep(g, c, true, [[-0.4, 30.85], [0, 31], [0, 31.2], [-0.2, 31.25]], 0, false); g.use(DAN.sash); Face.ring(square(TX, TZ, 1.62)).forEach((f) => g.quad(f.p(0, 29.1), f.p(f.len, 29.1), f.p(f.len, 31), f.p(0, 31)));
  Face.ring(square(TX, TZ, 1.68)).forEach((f) => { g.use(CAMPUS.copper); if (!hi) { for (const u of [0.2, f.len / 2, f.len - 0.2]) g.quad(f.p(u - 0.16, 29.1), f.p(u + 0.16, 29.1), f.p(u + 0.16, 31), f.p(u - 0.16, 31)); return; } sheet(g, f, rect(0, 29.1, f.len, 31), [0, 1, 2, 3].map((k): V2[] => { const u = 0.24 + (k + 0.5) * ((f.len - 0.48) / 4), w = 0.27; return [[u - w, 29.3], [u + w, 29.3], [u + w, 30.3], [u + w * 0.6, 30.58], [u, 30.7], [u - w * 0.6, 30.58], [u - w, 30.3]]; })); });
  if (!hi) return; g.use(DAN.lead); g.cylinder([TX, 38, TZ], [TX, 41.6, TZ], 0.05, 0.02, 5, false); g.lathe(TX, TZ, [[0.05, 38.5], [0.2, 38.75], [0.05, 39]], 6);
  for (const x of [-1, 1]) for (const z of [-1, 1]) pinnacle(g, false, TX + x * 3.2, TZ + z * 3.2, 0.36, 24.4, 27.2, 29.6, T.wall, DAN.spire);
  Face.ring(ringRect(TX - 2.4, TZ - 2.4, TX + 2.4, TZ + 2.4)).forEach((f) => gablet(g, f, f.len / 2 - 0.75, f.len / 2 + 0.75, 25.2, 1.55, 0.35, -0.75, DAN.sash, DAN.spire, true));
}
/** Stair tower between the east wing and the chapel. */
function stair(g: Geo, hi: boolean): void {
  const x = 27.75, z = -1.35, r = square(x, z, 2.1); Face.ring(r).forEach((f, i) => { const c = f.len / 2; stonewall(g, hi, f, T, [0, 19.4], i === 0 && !hi ? [] : [-0.78, 0.78].map((e) => op(c + e, 0.82, 14.4, 17.2, { k: 0.95, r: 0.18, plain: true, deep: 0.4, fill: DAN.sash, lite: true })), 70 + i);
    if (hi) { gablet(g, f, 0.62, f.len - 0.62, 19.5, 2.5, 0.12, -1.2, T.wall, DAN.lead, true); g.use(DAN.slat); slab(g, f, c - 0.3, 19.75, c + 0.3, 20.9, 0.12, 0.2, 'b'); corbels(g, f, 0, f.len, 18.75, 0.5, T.trim, { d: 0.14, h: 0.45 }); } });
  strings(g, hi, T, r, true, { at: [13.6], foot: 0.95 }); g.use(T.trim); sweep(g, r, true, [[0, 19.1], [0.26, 19.3], [0.26, 19.5], [-0.3, 19.6]], 0, false); g.use(DAN.slate); skirt(g, square(x, z, 1.95), 19.55, square(x, z, 0.62), 26); g.use(DAN.lead).cap(square(x, z, 0.62), 26); if (hi) for (const a of [-1, 1]) for (const b of [-1, 1]) pinnacle(g, false, x + a * 1.95, z + b * 1.95, 0.24, 19.5, 21.4, 23.4, DAN.slate, DAN.slate);
}

/** Everything of 1875. */
export function college(g: Geo, hi: boolean): void {
  // the wings to the west and the east of the south front
  for (const s of [-1, 1]) {
    const [x0, x1] = s < 0 ? [-29.75, -21.35] : [21, 29.55], Z = 20.2, n = s < 0 ? -10.8 : -9.45, f = Face.from(x0, Z, x1, Z), c = f.len / 2;
    wing(g, hi, f, 11.7, 17.9, [...row(3, c, 0.98, 1.42, 1.25, 3.05), ...row(3, c, 0.84, 1.28, 5.55, 7.2), ...row(2, c, 0.72, 1.05, 9.9, 11.4), light(c, 0.34, 14, 14.9, { x: [] })]);
    const o = s < 0 ? Face.from(x0, -6, x0, Z) : Face.from(x1, Z, x1, 0.7), L = o.len, at = (u: number): number => (s < 0 ? L - u : u);
    flank(g, hi, o, [...low(at(3.2)), ...low(at(7.3), 1), ...low(at(11.4), 1), ...low(at(15.5)), ...mid(at(3.2)), ...mid(at(7.3)), ...mid(at(11.4)), ...mid(at(15.5)), ...(s > 0 ? mid(at(18.7), 1) : [])], [dormer(at(7.3), false), dormer(at(11.4)), dormer(at(15.5), false)], 11.6, [at(3.2), at(15.5)]);
    const i = s < 0 ? Face.from(x1, Z, x1, -15.6) : Face.from(x0, -15.6, x0, Z); g.use(T.wall); g.quad(i.p(0, 0), i.p(i.len, 0), i.p(i.len, 11.7), i.p(0, 11.7)); steep(g, hi, T, [x0, n, x1, Z - 0.2], 11.6, 17.6, 'z');
  }
  // the two lower parts between them and the middle
  for (const [x0, x1] of [[-21.35, -8.15], [7.95, 21]] as const) { const f = Face.from(x0, 18.1, x1, 18.1), at = [2.35, 6.5, 10.7]; flank(g, hi, f, at.flatMap((c) => [...low(c), ...mid(c)]), at.map((c) => dormer(c)), 10.2, at); steep(g, hi, T, [x0 - (x0 < -20 ? 3.4 : 0.2), 6.6, x1 + (x1 > 20 ? 3.4 : 0.2), 18.1], 10.1, 15.6, 'x'); }
  // the middle, with a gable on either side of the tower
  { const f = Face.from(-8.15, 20.4, 7.95, 20.4), E = 12.2; stonewall(g, hi, f, T, [0, E], [2.35, f.len - 2.25].flatMap((c) => [...low(c), ...mid(c), ...row(2, c, 0.72, 1.1, 9.75, 11.2)])); strings(g, hi, T, [-8.15, 20.4, 7.95, 20.4], false, { foot: 0.95, at: [4.85, 8.55], eave: E - 0.1 });
    for (const c of [2.35, f.len - 2.25]) { gable(g, hi, f.sub(c - 1.75, c + 1.75, 0, 0.01), T, 0, 3.5, E, E + 0.35, 15.9, 5, [light(1.75, 0.62, 13.2, 13.4, { x: [], sill: false })], LEAD); if (hi) { g.use(T.trim); drip(g, f, c, 3, 2.75, 0.72, 0, 0.17, 0.1, 5); } }
    for (const e of [Face.from(7.95, 20.4, 7.95, 5), Face.from(-8.15, 5, -8.15, 20.4)]) { g.use(T.wall); sheet(g, e, [[0, 0], [e.len, 0], [e.len, E], [e.len / 2, 18.6], [0, E]]); const b = e.back(-0.3); sheet(g, b, [[0, 10], [b.len, 10], [b.len, E], [b.len / 2, 18.6], [0, E]]); coping(g, e, 0, E, e.len / 2, 18.7, e.len, DAN.lead, { w: 0.42, t: 0.22, caps: false }); }
    steep(g, hi, T, [-7.9, 5, 7.7, 20.4], E, 18.4, 'x'); if (hi) for (const x of [-8.15, 7.95]) pinnacle(g, false, x, 20.35, 0.34, 11.6, 14.2, 17.6, T.wall, DAN.slate); }
  tower(g, hi); if (hi) { g.use(M.granite); for (let i = 0; i < 4; i++) g.box(TX, 0.08 + i * 0.155, 22.9 - i * 0.2 - 0.1, 4.4 - i * 0.3, 0.155, 1.9 - i * 0.35, 'y'); }
  // the chapel, and its counterpart to the west
  const ch = Face.from(39, -3.3, 39, -15.6), c = ch.len / 2; gable(g, hi, ch, T, 0, ch.len, 0, 9.6, 17.6, 0.5, [...row(2, c - 2.7, 1.05, 1.45, 3.2, 5.1), ...row(2, c + 2.7, 1.05, 1.45, 3.2, 5.1), light(c, 0.66, 12.6, 14.4, { x: [], fill: DAN.slat }), light(c - 0.8, 0.5, 12.6, 13.5, { x: [], fill: DAN.slat }), light(c + 0.8, 0.5, 12.6, 13.5, { x: [], fill: DAN.slat })], { roof: false, ...LEAD });
  if (hi) { const ring = (r0: number, r1: number, d: number, m: number): void => { g.use(m); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, b = ((i + 1) / 16) * Math.PI * 2, P = (r: number, t: number) => ch.p(c + Math.cos(t) * r, 9.35 + Math.sin(t) * r, d); if (r0) g.quad(P(r0, a), P(r1, a), P(r1, b), P(r0, b)); else g.face3(ch.p(c, 9.35, d), P(r1, a), P(r1, b)); } }; ring(0, 0.95, 0.03, DAN.sash); ring(0.92, 1.25, 0.06, T.trim); for (const z of [-3.3, -15.6]) { pinnacle(g, false, 38.9, z, 0.45, 0, 9.8, 14.2, T.wall, DAN.slate); } }
  const cs = Face.from(29.6, -3.3, 39, -3.3), cn = Face.from(39, -15.6, 20.3, -15.6); stonewall(g, hi, cs, T, [0, 9.6], [2.4, 6.6].map((u) => light(u, 1.05, 1.9, 6)).concat(light(4.5, 0.5, 6.9, 7.6, { x: [], sill: false }))); stonewall(g, hi, cn, T, [0, 9.6], [3, 7].map((u) => light(u, 1.05, 1.9, 6))); for (const f of [cs, cn]) { const a = f.p(0, 0), b = f.p(f.len, 0); strings(g, hi, T, [a[0], a[2], b[0], b[2]], false, { foot: 0.95, at: [8.3], eave: 9.5 }); if (hi && f === cs) for (const u of [0.35, 4.5]) pier(g, true, f, T, u - 0.35, u + 0.35, 0, [[4.2, 0.6], [7.2, 0.3]]); }
  steep(g, hi, T, [21, -15.6, 38.8, -3.3], 9.5, 17.6, 'x'); const cw = Face.from(20.98, -15.6, 20.98, -3.3); g.use(T.wall); sheet(g, cw, [[0, 9], [cw.len, 9], [cw.len, 9.5], [cw.len / 2, 17.5], [0, 9.5]]); const we = Face.from(-21.36, -6, -21.36, -15.6); sheet(g, we, [[0, 11.4], [we.len, 11.4], [we.len, 11.5], [we.len / 2, 17.5], [0, 11.5]]);
  const w = Face.from(-36.9, -15.6, -36.9, -6), wc = w.len / 2; wing(g, hi, w, 11.6, 17.4, [...low(wc), ...mid(wc), ...row(2, wc, 0.72, 1.05, 9.9, 11.4)]); for (const f of [Face.from(-36.9, -6, -29.75, -6), Face.from(-21.4, -15.6, -36.9, -15.6)]) stonewall(g, hi, f, T, [0, 11.6], f.len < 8 ? [...low(3.6), ...mid(3.6)] : [5, 9, 13].flatMap((u) => [...low(u), ...mid(u)])); steep(g, hi, T, [-36.7, -15.6, -21.35, -6], 11.5, 17.6, 'x');
  for (const [x, z, y, r] of [[-19.1, 9.4, 17.4, 0.52], [-15.4, 9.4, 17.2, 0.52], [-11.8, 9.4, 17.2, 0.52], [-6.9, 8.6, 20, 0.55], [7, 8.6, 20.4, 0.55], [10.6, 11, 19.6, 0.95], [13.6, 9.4, 17.4, 0.52], [17.7, 9.4, 17.4, 0.52]] as const) flue(g, hi, x, z, 12, y, r); stair(g, hi);
}
