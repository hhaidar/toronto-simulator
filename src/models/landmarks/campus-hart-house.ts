/**
 * Hart House (Sproatt & Rolph, 1911 to 1919): four ranges round a quadrangle, the Great Hall at the south-east corner, the library range towards Soldiers' Tower. Outline from the
 * map, heights from a photograph taken in 1987 from the tower of University College, whose camera was worked out, windows from photographs of the south, west and court fronts.
 * Not known from pictures and therefore plain: the north front, the kitchens in the east. Carved heads and shields are plain blocks.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { CAMPUS, GREY, bayPath, facesOf, gable, merlons, op, pier, shafts, slates, steep, stonewall, type Op } from './campus-mullions.ts';
import { buttress, coping, corbels, lancet, oct, octa, type Dress } from './church-kit.ts';
import { Face, ccw, gableSlopes, reveal, ringOffset, ringRect, shift, skirt, slab, sweep } from './kit.ts';
import { M } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = -195, Z = 505, T = GREY, LIME: Dress = { ...GREY, wall: CAMPUS.lime };
const FLAGS = defineMaterial('campus.court.flags', { color: [0.55, 0.53, 0.49], rough: 0.92, tex: 'pavers_granite' }), LEADS = defineMaterial('campus.leads', { color: [0.42, 0.43, 0.44], rough: 0.8, tex: 'roof_gravel' }), SHADE = defineMaterial('campus.shade', { color: [0.06, 0.06, 0.06], rough: 0.95 });
/** Middle of the lane under the west range, and half its width. */ const PZ = 3.4, PH = 1.45;

/** Wall with a coping that hides the foot of the roof. */
function parapet(g: Geo, hi: boolean, path: number[], y: number, closed = false): void { g.use(CAMPUS.lime); sweep(g, path, closed, hi ? [[0, y - 0.28], [0.12, y - 0.18], [0.12, y], [-0.45, y + 0.12], [-0.45, y - 0.6]] : [[0.02, y], [-0.45, y + 0.12], [-0.45, y - 0.6]], 0, false); }
/** The course under the parapet with its carved blocks. */
function bosses(g: Geo, hi: boolean, f: Face, y: number, u0 = 0, u1 = f.len, step = 1.75): void {
  if (!hi) return; g.use(CAMPUS.lime); slab(g, f, u0, y - 0.09, u1, y + 0.1, 0, 0.13, 'lr'); const n = Math.max(1, Math.round((u1 - u0) / step)), w = (u1 - u0) / n; for (let i = 0; i < n; i++) { const c = u0 + (i + 0.5) * w; slab(g, f, c - 0.2, y - 0.3, c + 0.2, y + 0.06, 0, 0.27, ''); if (i % 2) slab(g, f, c - 0.09, y + 1.0, c + 0.09, y + 1.72, 0, 0.07, 't'); }
}
/** Bay of cut stone two storeys high: windows of `n` lights in front, one or `s` at the sides, panels of blind arches between the storeys, the parapet of the wall carried round it. */
function bay(g: Geo, hi: boolean, f: Face, c: number, w: number, out: number, cant: number, o: { n: number; s: number; hi: V2; lo: V2; top: number; foot?: number; body?: Dress; panel?: boolean }): void {
  const path = bayPath(f, c, w, out, cant), fs = facesOf(path); fs.forEach((q, i) => {
    const n = i === 1 ? o.n : o.s, m = q.len / 2, W = q.len - (i === 1 ? 0.5 : 0.62), ops = [o.hi, o.lo].map(([a, b]) => op(m, W, a, b, { n, x: [0.52], cusp: true, r: 0, sill: false, deep: 0.22 })), foot = o.foot ?? 2.5, head = o.hi[1] + 0.35, wall: Dress = o.body ?? LIME;
    stonewall(g, hi, q, T, [0, foot]); stonewall(g, hi, q, wall, [foot, head], ops, 31 + i + Math.round(c)); stonewall(g, hi, q, T, [head, o.top]); if (!hi) return; g.use(CAMPUS.lime); slab(g, q, 0, foot - 0.12, q.len, foot + 0.05, 0, 0.12, 'lr');
    if (o.panel) { const y0 = o.lo[1] + 0.25, y1 = o.hi[0] - 0.2, k = Math.max(1, n), e = W / k; for (let j = 0; j < k; j++) { const a = m - W / 2 + (j + 0.5) * e; g.use(CAMPUS.rubble); g.quad(q.p(a - e * 0.36, y0 + 0.9, 0.012), q.p(a + e * 0.36, y0 + 0.9, 0.012), q.p(a + e * 0.36, y1 - 0.2, 0.012), q.p(a - e * 0.36, y1 - 0.2, 0.012)); g.use(CAMPUS.lime); slab(g, q, a - 0.035, y0 + 0.9, a + 0.035, y1, 0, 0.07, 'tb'); slab(g, q, a - e * 0.26, y0 + 0.1, a + e * 0.26, y0 + 0.78, 0, 0.1); } }
    bosses(g, true, q, head + 0.12, 0, q.len, 1.3);
  });
  parapet(g, hi, path, o.top); g.use(LEADS).cap(ccw(path), o.top - 0.55);
}
/** Plain wing: walls with rows of the same window, a parapet, a flat roof. */
function wing(g: Geo, hi: boolean, r: number[], h: number, rows: readonly { v: number; t: number; w: number; n: number; step: number }[], skip: readonly number[] = []): void {
  const ring = ccw(r); Face.ring(ring).forEach((f, i) => { if (skip.includes(i)) return; const ops: Op[] = f.len < 2.6 ? [] : rows.flatMap((q) => { const n = Math.max(1, Math.round(f.len / q.step)), s = f.len / n; return Array.from({ length: n }, (_, k) => op((k + 0.5) * s, q.w, q.v, q.t, { n: q.n, x: q.t - q.v > 1.8 ? [0.55] : [], r: 0.16, plain: true, lite: true })); }); stonewall(g, hi, f, T, [0, h], ops); });
  parapet(g, hi, ring, h, true); g.use(LEADS).cap(ringOffset(ring, -0.4), h - 0.5);
}

function south(g: Geo, hi: boolean): void {
  const f = Face.from(-16.1, 32.1, 21, 32.1), at = [2.8, 6.2, 16.7, 20.25, 30.75, 34.15], ops = at.flatMap((c) => [op(c, 1.5, 7.4, 10.15, { n: 2, x: [0.55], cusp: true, label: true }), op(c, 1.5, 3.1, 5.75, { n: 2, x: [0.55], cusp: true, label: true }), op(c, 1.5, 0.3, 1.25, { n: 2, r: 0.14, plain: true })]);
  stonewall(g, hi, f, T, [0, 12.7], ops); if (hi) { g.use(CAMPUS.lime); slab(g, f, 0, 1.6, f.len, 1.85, 0, 0.13, 'lr'); bosses(g, true, f, 10.72); } parapet(g, hi, [-16.1, 32.1, 21, 32.1], 12.7);
  for (const c of [11.35, 25.6]) bay(g, hi, f, c, 4.7, 1.5, 0.95, { n: 3, s: 1, hi: [7.5, 10.3], lo: [3.1, 5.4], top: 12.75, panel: true });
  // the two porches: a low gable over a course with carved blocks
  for (const west of [true, false]) {
    const x0 = west ? -24.1 : 21, x1 = west ? -16.1 : 28.7, z = west ? 34.4 : 34.8, q = Face.from(x0, z, x1, z), w = q.len, c = w / 2, side = Face.from(x1, z, x1, 32.1), back = Face.from(x0, west ? 26.6 : 32.1, x0, z);
    const list = west ? [op(c, 2.3, 6.9, 9.2, { k: 0.62, n: 3, x: [0.46], cusp: true, label: true, r: 0.32, deep: 0.45 }), op(c, 2, 1.65, 3.1, { k: 0.74, r: 0.34, plain: true, fill: CAMPUS.oak, deep: 0.8, sill: false })] : [op(c, 1.7, 0.32, 1.75, { k: 0.8, r: 0.3, plain: true, fill: CAMPUS.oak, deep: 0.7, sill: false, label: true })];
    stonewall(g, hi, q, T, [[0, 0], [w, 0], [w, 12.2], [w - 0.7, 12.2], [c, 13.05], [0.7, 12.2], [0, 12.2]], list); stonewall(g, hi, side, T, [0, 12.2]); stonewall(g, hi, back, T, [0, 12.2]); g.use(CAMPUS.lime); parapet(g, hi, [x1, z, x1, 32.1], 12.2); parapet(g, hi, [x0, west ? 26.6 : 32.1, x0, z], 12.2); g.use(LEADS).cap(ringRect(x0, 31, x1, z), 11.9);
    if (!hi) continue; for (const e of [q, side, back]) bosses(g, true, e, 10.72); g.use(CAMPUS.lime); for (const [a, b, va, vb] of [[0, 0.7, 12.2, 12.2], [0.7, c, 12.2, 13.05], [c, w - 0.7, 13.05, 12.2], [w - 0.7, w, 12.2, 12.2]] as const) { const d = 0.1, e = -0.45, t = 0.24; g.quad(q.p(a, va, d), q.p(b, vb, d), q.p(b, vb + t, d), q.p(a, va + t, d)); g.quad(q.p(a, va + t, d), q.p(b, vb + t, d), q.p(b, vb + t, e), q.p(a, va + t, e)); g.quad(q.p(b, vb - 0.4, e), q.p(a, va - 0.4, e), q.p(a, va + t, e), q.p(b, vb + t, e)); }
    for (const u of [0, w - 0.75]) { const k = 13, s = 12.1 / k; for (let i = 0; i < k; i++) { const e = i % 2 ? 0.75 : 0.5; slab(g, q, u ? w - e : 0, i * s, u ? w : e, (i + 1) * s, 0, 0.02, 'tb'); } } slab(g, q, c - 0.22, 11.2, c + 0.22, 11.95, 0, 0.09);
    if (west) { g.use(CAMPUS.lime); slab(g, q, c - 1.7, 1.65, c - 1.45, 5.3, 0, 0.12); slab(g, q, c + 1.45, 1.65, c + 1.7, 5.3, 0, 0.12); slab(g, q, c - 1.7, 5.1, c + 1.7, 5.35, 0.001, 0.16); slab(g, q, c - 0.55, 5.35, c + 0.55, 6.3, 0, 0.1); stair(g, x0 + 0.9, x1 - 0.9, z); }
    else { oriel(g, q, c, 3, 1.1, 0.7, 4.9, 9.3, 3); g.use(FLAGS); g.box(24.85, 0.16, z + 1.1, 6.4, 0.3, 2.2, 'y'); for (const s of [-1, 1]) { g.use(CAMPUS.pale); g.box(24.85 + s * 3.4, 0.55, z + 1.1, 0.42, 1.1, 2.4, 'yY'); g.use(CAMPUS.lime); g.box(24.85 + s * 3.4, 1.18, z + 1.1, 0.6, 0.18, 2.6); } }
  }
  g.use(CAMPUS.rubble); stonewall(g, hi, Face.from(28.7, 32.1, 30.2, 32.1), T, [0, 12.2]); parapet(g, hi, [28.7, 32.1, 30.2, 32.1], 12.2);
  steep(g, hi, T, [-24.2, 14.2, 30, 31.75], 12.15, 18.2, 'x', [0, 0], 0);
  gable(g, hi, Face.from(30.2, 32.1, 30.2, 13.8), T, 0, 18.3, 0, 12.4, 18.55, 0.4, [], { roof: false }); gable(g, hi, Face.from(-24.4, 13.8, -24.4, 32.1), T, 0, 18.3, 0, 12.4, 18.55, 0.4, [op(12.6, 0.8, 11.2, 12.7, { r: 0.18 })], { roof: false });
  for (const [x, y] of [[-21.6, 19.6], [-14.4, 19.2], [21.8, 19.2], [27.4, 19.6]] as const) shafts(g, hi, T, x, 23, 16.9, y, 23.2);
}

/** Oriel on corbels: three lights in front, a crest of stone on top. */
function oriel(g: Geo, f: Face, c: number, w: number, out: number, cant: number, v0: number, v1: number, n: number): void {
  const path = bayPath(f, c, w, out, cant), fs = facesOf(path), b = [f.p(c - w / 2, 0), ...[[c - w / 2 + cant, out], [c + w / 2 - cant, out], [c + w / 2, 0]].map(([u, d]) => f.p(u!, 0, d!))]; fs.forEach((q, i) => { stonewall(g, true, q, LIME, [v0 - 0.7, v1 + 0.75], [op(q.len / 2, q.len - 0.42, v0, v1, { n: i === 1 ? n : 1, x: [0.62], cusp: true, r: 0, sill: false, deep: 0.16 })], 71 + i); merlons(g, true, LIME, path.slice(i * 2, i * 2 + 4), false, v1 + 0.75, { low: 0.15, h: 0.25, w: 0.35, t: 0.18 }); });
  g.use(LEADS).cap(ccw(path), v1 + 0.8); g.use(CAMPUS.lime); let y = v0 - 0.7, k = 1; const P = (e: number, s: number, h: number): V3 => { const m = f.p(c, 0, 0), q = b[e]!; return [m[0] + (q[0] - m[0]) * s, h, m[2] + (q[2] - m[2]) * s]; };
  for (const [s, h] of [[1.05, 0.16], [0.86, 0.42], [0.62, 0.42], [0.3, 0.5]] as const) { for (let i = 0; i < 3; i++) g.quad(P(i, s, y - h), P(i + 1, s, y - h), P(i + 1, k, y), P(i, k, y)); y -= h; k = s; }
}

/** The steps to the main door: a landing behind a stone wall, a flight down on both sides. */
function stair(g: Geo, x0: number, x1: number, z: number): void {
  const Y = 1.65, d = 2.1, n = 9, r = Y / n, t = 0.33; g.use(FLAGS); g.cap(ringRect(x0, z, x1, z + d), Y); for (const s of [-1, 1]) for (let i = 1; i < n; i++) { const a = s > 0 ? x1 + (i - 1) * t : x0 - (i - 1) * t, y = Y - i * r; g.box(a + (s * t) / 2, y / 2, z + d / 2, t, y, d, 'yzZ'); }
  const L0 = (n - 1) * t, path: V2[] = [[x0 - L0, 0.95], [x0, Y + 0.95], [x1, Y + 0.95], [x1 + L0, 0.95]]; for (let i = 0; i < 3; i++) { const [a, va] = path[i]!, [b, vb] = path[i + 1]!, f = Face.from(a, z + d + 0.4, b, z + d + 0.4), q = f.back(-0.4); g.use(CAMPUS.pale); g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, vb), f.p(0, va)); g.quad(q.p(0, 0), q.p(f.len, 0), q.p(f.len, va), q.p(0, vb)); g.use(CAMPUS.lime); g.quad(f.p(0, va - 0.02, 0.09), f.p(f.len, vb - 0.02, 0.09), f.p(f.len, vb + 0.16, 0.09), f.p(0, va + 0.16, 0.09)); g.quad(f.p(0, va + 0.16, 0.09), f.p(f.len, vb + 0.16, 0.09), f.p(f.len, vb + 0.16, -0.49), f.p(0, va + 0.16, -0.49)); g.quad(q.p(0, vb - 0.02, 0.09), q.p(f.len, va - 0.02, 0.09), q.p(f.len, va + 0.16, 0.09), q.p(0, vb + 0.16, 0.09)); }
  for (const s of [-1, 1]) { const x = s > 0 ? x1 + L0 : x0 - L0; g.use(CAMPUS.lime); g.box(x + s * 0.24, 0.62, z + d + 0.2, 0.52, 1.24, 0.56, 'y'); g.use(M.steelDark); const a = s > 0 ? x1 : x0; for (const k of [0, 0.5, 1]) g.cylinder([a + s * L0 * k, Y * (1 - k) - 0.05, z + 0.2], [a + s * L0 * k, Y * (1 - k) + 0.95, z + 0.2], 0.02, 0.02, 5, false); g.cylinder([a, Y + 0.95, z + 0.2], [a + s * L0, 0.95, z + 0.2], 0.026, 0.026, 6, true); }
}

/** The library range with its two square bays, and the lower wall to Soldiers' Tower. */
function library(g: Geo, hi: boolean): void {
  const f = Face.from(-44, 26.6, -24.4, 26.6), ops = [8, 16.6].flatMap((c) => [op(c, 1.5, 7.2, 9.5, { n: 2, x: [0.55], label: true }), op(c, 1.4, 2.9, 4.9, { n: 2, x: [0.55] })]); stonewall(g, hi, f, T, [0, 11.5], ops); parapet(g, hi, [-44, 26.6, -24.4, 26.6], 11.5); bosses(g, hi, f, 10.1, 0, f.len, 2.4);
  for (const c of [4.35, 11.75]) { bay(g, hi, f, c, 4.2, 2.3, 0, { n: 5, s: 2, hi: [6.9, 9.6], lo: [2.7, 5.1], top: 11.9, foot: 2.3, body: T }); if (hi) { g.use(CAMPUS.lime); for (const q of facesOf(bayPath(f, c, 4.2, 2.3, 0))) for (const u of [0, q.len - 0.3]) slab(g, q, u, 0, u + 0.3, 11.6, 0, 0.03, 'tb'); } }
  gable(g, hi, Face.from(-44, 18.6, -44, 26.6), T, 0, 8, 0, 11.6, 15.3, 0.4, [], { roof: false }); stonewall(g, hi, Face.from(-24.4, 18.6, -44, 18.6), T, [0, 11.5]); steep(g, hi, T, [-43.8, 18.9, -24.4, 26.3], 11.3, 15.1, 'x', [0, 0], 0);
  g.use(CAMPUS.rubble); g.box(-44.4, 13.2, 22.6, 1.5, 11, 1.75, 'yY'); g.use(CAMPUS.lime); g.box(-44.4, 18.85, 22.6, 1.75, 0.3, 2); if (hi) for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(-44.4 + a * 0.66, 13.2, 22.6 + b * 0.78, 0.24, 10.9, 0.24, 'yY');
  const q = Face.from(-51.3, 26, -44, 26), low = [op(3.4, 0.85, 4.9, 6.5, { k: 1, r: 0.18 }), op(5.3, 0.85, 4.9, 6.5, { k: 1, r: 0.18 }), op(5.2, 1.15, 0.2, 2.2, { rise: 0.22, r: 0.26, label: true, fill: CAMPUS.oak, deep: 0.4, sill: false })]; stonewall(g, hi, q, T, [0, 8.5], low); stonewall(g, hi, q.back(-4), T, [0, 8.5], [op(2.6, 0.9, 4.9, 6.6, { k: 1, r: 0.18 })]); parapet(g, hi, [-51.3, 26, -44, 26], 8.5); parapet(g, hi, [-44, 22, -51.3, 22], 8.5); g.use(LEADS).cap(ringRect(-51.3, 22, -44, 26), 8); if (hi) { g.use(CAMPUS.lime); slab(g, q, 1.2, 3.95, q.len, 4.15, 0, 0.11, 'lr'); }
}

function west(g: Geo, hi: boolean): void {
  const f = Face.from(-41.1, -27.9, -41.1, 18.5), up = ([[3.6, 1.3, 2], [7.6, 1.2, 2], [11.1, 1.9, 3], [15.6, 1.9, 3], [19.1, 1.3, 2], [22.8, 1.9, 3], [26.7, 1.6, 3], [36.5, 1.6, 3], [40, 1.5, 2]] as const).map(([c, w, n]) => op(c, w, 6.6, 8.7, { n, x: [0.58], label: true })), lo = ([[3.6, 1.6, 3], [11.1, 1.6, 2], [15.6, 1.6, 2], [22.9, 2.5, 4], [26.8, 1.6, 3], [36.5, 1.6, 3], [40.2, 1.6, 3]] as const).map(([c, w, n]) => op(c, w, 1.3, 3.85, { n, x: [0.58] }));
  const ops = [...up, ...lo, op(44.1, 1.9, 6.9, 8.2, { n: 4 }), op(7.6, 1.2, 1.8, 3.4, { n: 2 }), op(19.1, 1.7, 0.15, 1.9, { k: 0.75, r: 0.3, plain: true, fill: CAMPUS.oak, deep: 0.7, sill: false, label: true }), ...[6.6, 15.5].map((c) => op(c, 1.5, 11.2, 12.7, { n: 3, r: 0.18, label: true }))], H = 10.6;
  ops.push(op(PZ + 27.9, PH * 2, 0, 1.7, { k: 0.8, open: true, deep: 0, r: 0, sill: false })); stonewall(g, hi, f, T, [0, H], ops.filter((q) => q.v < H), 3); for (const [u0, u1, v] of [[3, 10.2, 15], [12, 19, 14.9]] as const) stonewall(g, hi, f, T, [[u0, H], [u1, H], [(u0 + u1) / 2, v]], ops.filter((q) => q.v > H && q.c > u0 && q.c < u1), 4 + u0); if (hi) { g.use(CAMPUS.lime); slab(g, f, 0, 9.55, 28.4, 9.7, 0, 0.1, 'lr'); slab(g, f, 34.2, 9.55, 46.4, 9.7, 0, 0.1, 'lr'); for (const [a, b, c, d] of [[0, 0, 3, 0], [10.2, 0, 12, 0], [19, 0, 46.4, 0]]) { void b; void d; slab(g, f, a!, H, c!, H + 0.2, -0.45, 0.1); } for (const u of [21.1, 24.9]) buttress(g, f, u - 0.35, u + 0.35, 0, [{ y: 1.6, p: 0.95, slope: 0.35 }, { y: 4.3, p: 0.65, gable: 0.8 }], T, true); for (const [u0, u1, v] of [[3, 10.2, 15], [12, 19, 14.9]] as const) coping(g, f, u0, H + 0.05, (u0 + u1) / 2, v + 0.1, u1, CAMPUS.lime, { w: 0.55, t: 0.22 }); }
  g.use(T.roof); for (const [u0, u1, v] of [[3, 10.2, 14.9], [12, 19, 14.8]] as const) gableSlopes(g, f, u0, u1, H - 0.1, v - H, -8, -0.2, 0.1);
  steep(g, hi, T, [-40.9, -27.7, -23.9, 18.9], 10.4, 15.3, 'z', [0, 0], 0); gable(g, hi, Face.from(-23.7, -27.9, -41.1, -27.9), T, 0, 17.4, 0, 10.7, 15.65, 0.4, [op(4.6, 1.5, 6.6, 8.7, { n: 2, x: [0.58] }), op(12.8, 1.5, 6.6, 8.7, { n: 2, x: [0.58] })], { roof: false });
  // the bay over the lane into the court: arch, oriel, pale battlements
  const b = f.sub(28.4, 34.2, 0, 1.8), arch = op(PZ + 27.9 - 28.4, PH * 2, 0, 1.7, { k: 0.8, open: true, deep: 0, r: 0.34, plain: true, sill: false, label: true }), c = arch.c; stonewall(g, hi, b, T, [0, 11.2], [arch, ...(hi ? [-1.95, 1.95].map((e) => op(c + e, 0.6, 6.5, 8.8, { x: [0.62], cusp: true, r: 0.2, label: true })) : [])]); for (const s of [Face.from(-41.1, f.p(28.4, 0)[2], -42.9, f.p(28.4, 0)[2]), Face.from(-42.9, f.p(34.2, 0)[2], -41.1, f.p(34.2, 0)[2])]) stonewall(g, hi, s, T, [0, 11.2]); g.use(LEADS).cap(ringRect(-42.9, f.p(28.4, 0)[2], -40.5, f.p(34.2, 0)[2]), 11);
  if (hi) { oriel(g, b, c, 2.5, 0.85, 0.55, 6.1, 9, 3); for (const u of [0.4, 5.4]) buttress(g, b, u - 0.4, u + 0.4, 0, [{ y: 4.6, p: 0.7, slope: 0.9 }], T, true); merlons(g, true, LIME, [-41.1, f.p(28.4, 0)[2], -42.9, f.p(28.4, 0)[2], -42.9, f.p(34.2, 0)[2], -41.1, f.p(34.2, 0)[2]], false, 11.2, { low: 0.5, h: 0.45, w: 0.8 }); g.use(CAMPUS.lime); slab(g, b, c - 0.7, 11.7, c + 0.7, 12.7, -0.32, 0.06); }
  g.use(CAMPUS.pale); reveal(g, b, lancet(c, PH * 2, 0, 1.7, 0.8, hi ? 5 : 1), 0, -19.05, true); g.use(FLAGS).cap(ringRect(-42.9, PZ - PH, -23.8, PZ + PH), 0.17); if (hi) for (const x of [-37, -29]) { g.use(M.steelDark).cylinder([x, 3.25, PZ], [x, 3.8, PZ], 0.015, 0.015, 4, false); g.use(M.lampWarm).box(x, 3.1, PZ, 0.24, 0.3, 0.24); }
  // court side
  const e = Face.from(-23.8, 13.8, -23.8, -7.6), gate = { ...arch, c: 13.8 - PZ }; stonewall(g, hi, e, T, [0, H], [gate, ...[2, 5.4, 15, 18.6].flatMap((u) => [op(u, 1.5, 1.2, 3.5, { n: 2, x: [0.58] })]), ...[2, 5.4, 8.4, 12.2, 15.4, 18.6].map((u) => op(u, 1.5, 6.4, 8.6, { n: 2, x: [0.58], label: true }))]); parapet(g, hi, [-23.8, 13.8, -23.8, -7.6], H);
  // the bridge to the neighbours in the north, with a path below it
  for (const x0 of [-36.2, 35.5]) { const x1 = x0 + 6.3, z0 = -34.2, h = x0 < 0 ? 10.4 : 7.2; for (const [i, q] of Face.ring(ringRect(x0, z0, x1, -27.7)).entries()) { const side = i % 2 === 0; stonewall(g, hi, q, T, [0, h], side ? [op(q.len - (i ? 1 : 0) * 0 - (i === 0 ? q.len - 4.2 : 4.2), 2.8, 0, 1.8, { k: 0.72, open: true, deep: 0, r: 0.28, plain: true, sill: false }), op(q.len / 2, 1.3, h - 3.2, h - 1.5, { n: 2, r: 0.16 })] : []); } steep(g, hi, T, [x0, z0, x1, -27.7], h, h + 2.6, 'z', [0, 0], 0.25); g.use(CAMPUS.pale); reveal(g, Face.from(x0, z0, x0, -27.7), lancet(4.2, 2.8, 0, 1.8, 0.72, hi ? 4 : 1), 0, -6.3, true); const n = Face.from(x1, z0, x0, z0); g.use(T.wall).face3(n.p(0, h), n.p(6.3, h), n.p(3.15, h + 2.55)); }
}

/** Gymnasium and pool in the north, the corridor in front of the Great Hall. */
function north(g: Geo, hi: boolean): void {
  const s = Face.from(-23.8, -7.6, 35.7, -7.6), n = Face.from(41.8, -27.6, -23.7, -27.6), B = 11; for (const [f, h] of [[s, 13.2], [n, 12.4]] as const) { const w = f.len / B; stonewall(g, hi, f, T, [0, h], Array.from({ length: B }, (_, i) => (i + 0.5) * w).flatMap((c) => [...(hi && f === s ? [-0.62, 0.62].map((e) => op(c + e, 0.62, 7.4, 11, { x: [0.5], r: 0.16, plain: true, lite: true })) : [op(c, 1.9, 7.4, 11, { n: 3, r: 0.16, plain: true, lite: true })]), op(c, 1.9, 1.5, 3.3, { rise: 0.42, n: 3, r: 0.2, plain: true, lite: true })])); if (hi) { for (let i = 1; i < B; i++) pier(g, true, f, T, i * w - 0.4, i * w + 0.4, 0, [[4.4, 1], [9.4, 0.62]]); g.use(CAMPUS.lime); slab(g, f, 0, h - 1.4, f.len, h - 1.2, 0, 0.12, 'lr'); } parapet(g, hi, f === s ? [-23.8, -7.6, 35.7, -7.6] : [41.8, -27.6, -23.7, -27.6], h); }
  steep(g, hi, T, [-23.5, -27.3, 41.6, -7.9], 12.2, 17.2, 'x', [0, 0], 0); for (const e of [Face.from(-23.7, -27.6, -23.7, -7.6), Face.from(41.8, -7.6, 41.8, -27.6)]) gable(g, hi, e, T, 0, 20, 0, 12.6, 17.6, 0.4, [op(10, 2, 13, 14.6, { n: 3 })], { roof: false }); if (hi) for (const x of [-14, 24]) { g.use(CAMPUS.copper); g.lathe(x, -17.6, [[0.55, 17], [0.55, 17.7], [0.4, 17.8], [0.4, 18.6], [0.75, 18.7], [0.2, 19.3], [0.03, 19.9]], 8); }
  const c = Face.from(35.7, -7.6, 35.7, 13.8), at = [1.8, 5.8, 9.9, 13.9, 18]; stonewall(g, hi, c, T, [0, 11.2], at.flatMap((u) => [op(u, 1.5, 5.3, 8.1, { k: 0.95, n: 2, x: [0.5], cusp: true, label: true, r: 0.24 }), op(u, 1.7, u === 9.9 ? 0.15 : 0.9, 2.6, { rise: 0.45, n: u === 9.9 ? 2 : 3, r: 0.2, fill: u === 9.9 ? CAMPUS.oak : undefined })])); merlons(g, hi, T, [35.7, -7.6, 35.7, 13.8], false, 11.2, { low: 0.4, h: 0.4, w: 2.1 }); if (hi) { g.use(CAMPUS.lime); slab(g, c, 0, 10.2, c.len, 10.38, 0, 0.12, 'lr'); }
  const p = Face.from(30.2, 27.3, 41.4, 27.3); stonewall(g, hi, p, T, [0, 11.8], [3.2, 7].flatMap((u) => [op(u, 1.5, 6, 8.5, { k: 1, n: 2, x: [0.5], cusp: true, label: true, r: 0.24 }), op(u, 2.2, 0.35, 2.4, { k: 0.86, r: 0.3, plain: true, fill: CAMPUS.oak, deep: 1, sill: false, label: true })])); parapet(g, hi, [30.2, 27.3, 41.4, 27.3], 11.8); g.use(LEADS).cap(ringRect(35.7, -7.6, 41.6, 27.3), 11.1).cap(ringRect(30.2, 13.8, 35.7, 27.3), 11.1); if (hi) { g.use(FLAGS); for (const [y, d] of [[0.35, 1.4], [0.24, 1.8]] as const) g.box(35.3, y / 2, 27.3 + d / 2, 8, y, d, 'yz'); }
}

function hall(g: Geo, hi: boolean): void {
  const x0 = 41.4, x1 = 55.8, z0 = -6.5, z1 = 30, e = Face.from(x1, z1, x1, z0), B = 6, w = (e.len - 3.5) / B; stonewall(g, hi, e, T, [0, 14.4], Array.from({ length: B }, (_, i) => op(3 + (i + 0.5) * w, 2.3, 6.4, 10.5, { k: 0.86, n: 3, x: [0.5], cusp: true, r: 0.28, label: true, deep: 0.45 }))); if (hi) for (let i = 0; i <= B; i++) pier(g, true, e, T, 3 + i * w - 0.45, 3 + i * w + 0.45, 0, [[7, 1.1], [11.6, 0.7]]);
  const u = Face.from(x0, z0, x0, z1); stonewall(g, hi, u, T, [0, 14.4], hi ? [6, 12, 18, 24].map((c) => op(c, 2, 12, 13.2, { rise: 0.35, n: 3, r: 0.18, plain: true })) : []); stonewall(g, hi, Face.from(x1, z0, x0, z0), T, [0, 14.4]); merlons(g, hi, T, [x1, z1, x1, z0, x0, z0, x0, z1], false, 14.4, { low: 0.3, h: 0.35, w: 1.5 }); steep(g, hi, { ...T, roof: LEADS }, [x0 + 0.3, z0 + 0.3, x1 - 0.3, z1 - 0.3], 14.3, 16, 'z', [0, 0], 0);
  // the south front between its two eight-sided turrets
  const f = Face.from(x0, z1, x1, z1), c = 7.2; stonewall(g, hi, f, T, [[0, 0], [f.len, 0], [f.len, 15.2], [c + 2.3, 15.2], [c + 1.2, 16.35], [c - 1.2, 16.35], [c - 2.3, 15.2], [0, 15.2]], [op(c, 3.4, 5.5, 9.6, { k: 0.98, n: 5, x: [0.5], cusp: true, label: true, r: 0.36, deep: 0.6, sill: false })]);
  g.use(CAMPUS.rubble); const back = f.back(-0.4); g.quad(back.p(0, 14.4), back.p(f.len, 14.4), back.p(f.len, 15.2), back.p(0, 15.2)); if (hi) { g.use(CAMPUS.lime); g.quad(f.p(c - 2.1, 4.7, 0.18), f.p(c + 2.1, 4.7, 0.18), f.p(c + 1.7, 5.5, -0.3), f.p(c - 1.7, 5.5, -0.3)); slab(g, f, c - 2.1, 4.5, c + 2.1, 4.7, 0, 0.18); corbels(g, f, 2.4, f.len - 2.4, 13.2, 0.7, CAMPUS.lime); for (const [a, b, va, vb] of [[c - 2.3, c - 1.2, 15.2, 16.35], [c - 1.2, c + 1.2, 16.35, 16.35], [c + 1.2, c + 2.3, 16.35, 15.2]] as const) { g.quad(f.p(a, va, 0.1), f.p(b, vb, 0.1), f.p(b, vb + 0.22, 0.1), f.p(a, va + 0.22, 0.1)); g.quad(f.p(a, va + 0.22, 0.1), f.p(b, vb + 0.22, 0.1), f.p(b, vb + 0.22, -0.45), f.p(a, va + 0.22, -0.45)); } slab(g, f, c - 0.6, 14, c + 0.6, 15.7, 0, 0.1); g.use(CAMPUS.rubble); g.quad(f.p(c - 2.3, 15.2, -0.4), f.p(c - 1.2, 16.35, -0.4), f.p(c + 1.2, 16.35, -0.4), f.p(c + 2.3, 15.2, -0.4)); g.quad(f.p(c + 2.3, 15.2, -0.4), f.p(c + 1.2, 16.35, -0.4), f.p(c - 1.2, 16.35, -0.4), f.p(c - 2.3, 15.2, -0.4)); }
  for (const x of [x0 + 2.2, x1 - 2.2]) { const z = z1 - 0.7; if (!hi) { g.use(T.wall).cylinder([x, 0, z], [x, 12.9, z], 2.05, 2.05, 6, false); g.use(CAMPUS.lime).cylinder([x, 12.9, z], [x, 18.2, z], 1.7, 1.6, 6, 'top'); continue; }
    g.use(CAMPUS.pale); oct(g, x, z, [[2.3, 0], [2.3, 2.45]]); g.use(CAMPUS.lime); oct(g, x, z, [[2.3, 2.45], [2.38, 2.5], [2.38, 2.65], [2, 3.05]]); g.use(T.wall); oct(g, x, z, [[2, 3.05], [2, 12.8]]); g.use(CAMPUS.lime); oct(g, x, z, [[2, 12.8], [2.12, 12.9], [2.12, 13.1], [1.66, 13.45], [1.66, 17.5], [1.8, 17.6], [1.8, 17.85], [1.5, 18.2], [0, 18.3]]); const o = octa(x, z, 1.66, 0); for (let i = 0; i < 8; i++) { const a = o[i]!, b = o[(i + 1) % 8]!, q = Face.from(a[0], a[2], b[0], b[2]); g.use(SHADE); const l = lancet(q.len / 2, 0.4, 14, 16.5, 1, 2); const j = g.vertexCount; void j; g.quad(q.p(l[0]![0], 14, 0.012), q.p(l[1]![0], 14, 0.012), q.p(l[1]![0], 16.6, 0.012), q.p(l[0]![0], 16.6, 0.012)); g.face3(q.p(l[0]![0], 16.6, 0.012), q.p(l[1]![0], 16.6, 0.012), q.p(q.len / 2, 16.95, 0.012)); g.use(CAMPUS.lime); slab(g, q, -0.09, 13.4, 0.09, 17.6, -0.03, 0.09, 'tb'); } }
  g.use(CAMPUS.rubble); g.box(55.6, 14.2, -9.4, 3.1, 12.6, 1.7, 'yY'); g.use(CAMPUS.lime); g.box(55.6, 20.6, -9.4, 3.4, 0.35, 2); if (hi) for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(55.6 + a * 1.45, 14.2, -9.4 + b * 0.75, 0.26, 12.5, 0.26, 'yY');
}

/** The quadrangle: lawns, a cross of flagstones, the court side of the south range. */
function court(g: Geo, hi: boolean): void {
  const f = Face.from(35.7, 13.8, -23.8, 13.8), ops: Op[] = []; for (let i = 0; i < 15; i++) { const c = 8.6 + i * 3.45; ops.push(op(c, 1.15, 0.9, 2.5, { k: 0.95, n: 2, r: 0.2, plain: true, lite: true }), op(c, 1.5, 4.7, 6.9, { n: 2, r: 0.18, plain: true, lite: true }), op(c, 1.4, 8.3, 10.4, { n: 2, r: 0.18, plain: true, lite: true })); }
  stonewall(g, hi, f, T, [0, 12.7], ops); stonewall(g, hi, f, T, [[6, 12.7], [12.8, 12.7], [9.4, 17.4]], [op(9.4, 1.3, 13, 14.4, { n: 2 })]); parapet(g, hi, [35.7, 13.8, 29.7, 13.8], 12.7); parapet(g, hi, [22.9, 13.8, -23.8, 13.8], 12.7); g.use(T.roof); gableSlopes(g, f, 6, 12.8, 12.6, 4.6, -8, -0.2, 0.1); if (hi) coping(g, f, 6, 12.75, 9.4, 17.5, 12.8, CAMPUS.lime, { w: 0.55, t: 0.22 }); bosses(g, hi, f, 11.4, 7, f.len, 3.45);
  if (hi) { const path = bayPath(f, 3.6, 3.2, 1.2, 0.8); facesOf(path).forEach((q, i) => stonewall(g, true, q, LIME, [0, 9.4], [op(q.len / 2, i === 1 ? 1.25 : 0.62, 2.6, 7, { k: 0.95, n: i === 1 ? 2 : 1, x: [0.35, 0.7], cusp: true, r: 0, deep: 0.2 })], 81 + i)); parapet(g, true, path, 9.4); g.use(LEADS).cap(ccw(path), 9); }
  const x0 = -23.8, x1 = 35.7, z0 = -7.6, z1 = 13.8, mx = 8; g.use(FLAGS).cap(ringRect(x0, z0, x1, z1), 0.16); g.use(CAMPUS.lawn); for (const [a, b] of [[x0 + 3, mx - 1.1], [mx + 1.1, x1 - 6]] as const) for (const [c, d] of [[z0 + 1.8, PZ - 1.1], [PZ + 1.1, z1 - 1.8]] as const) g.cap(ringRect(a, c, b, d), 0.19); if (hi) { g.use(CAMPUS.lime).lathe(mx, PZ, [[0.42, 0.16], [0.42, 0.3], [0.22, 0.42], [0.18, 1.1], [0.3, 1.2], [0.3, 1.28], [0, 1.28]], 8); g.use(CAMPUS.copper).lathe(mx, PZ, [[0.2, 1.28], [0.2, 1.33], [0, 1.36]], 10); }
}

function model(hi: boolean): Geo {
  const g = new Geo(); south(g, hi); library(g, hi); west(g, hi); north(g, hi); hall(g, hi); court(g, hi);
  wing(g, hi, [41.8, -27.5, 67, -27, 67.3, -24.7, 69.3, -24.6, 70.5, -22.9, 70.5, -12, 68.7, -10.8, 66.2, -10.7, 66.3, -6.5, 41.8, -6.5], 8, [{ v: 4.8, t: 6.6, w: 1.6, n: 3, step: 4.2 }, { v: 1, t: 2.8, w: 1.4, n: 2, step: 4.2 }]);
  wing(g, hi, [55.8, -6.4, 66.3, -6.4, 66.5, 0.9, 68.2, 1, 68.1, 13.5, 70.1, 13.7, 70.3, 27.5, 55.8, 27.2], 4.2, [{ v: 1.4, t: 2.9, w: 1.4, n: 2, step: 4.4 }]); void merlons; void slates; void skirt; return g;
}

export const hartHouse: LandmarkDef = {
  id: 'hart-house', name: 'Hart House', blurb: 'Students dine, argue, swim and act here since 1919. The Great Hall is behind the big window between the two turrets; the lane under the west range leads into the court.',
  x: X, z: Z, yaw: 0, clear: [shift(ccw([-51, 21.5, -44.6, 18, -41.6, 18, -43.2, 6, -43.2, 0, -41.6, -28.5, -36.6, -34.6, -29.5, -34.6, -29.5, -28.2, 35, -28.2, 35, -34.6, 42.2, -34.6, 42.2, -28, 71, -27.5, 71, 28, 56.5, 32, 41, 32, 41, 28, 30.8, 28, 30.8, 33, 29.2, 37, 20.4, 37, 20.4, 34, -15.5, 34, -15.5, 37, -25, 37, -25, 29.4, -51, 26.6]), X, Z)],
  view: { x: -207, z: 572, yaw: 0 },
  build(): LandmarkBuild {
    const at = (r: number[]): number[] => shift(ccw(r), X, Z), P0 = PZ - PH, P1 = PZ + PH;
    return { geo: model(true), far: model(false), solid: [[-24.4, 13.8, 30.2, 13.8, 30.2, 32.1, 28.7, 34.8, 21, 34.8, 21, 32.1, 14.4, 33.6, -16.1, 32.1, -16.1, 34.4, -24.1, 34.4], [-23.2, 34.4, -16.9, 34.4, -13.8, 36.9, -26, 36.9], [-51.3, 22, -44, 18.6, -24.4, 18.6, -24.4, 26.6, -30.4, 28.9, -41.7, 28.9, -44, 26.2, -51.3, 26], [-41.1, P1, -23.8, P1, -23.8, 18.6, -41.1, 18.6], [-41.1, -27.9, -23.8, -27.9, -23.8, P0, -41.1, P0], [-42.9, 0.4, -41, 0.4, -41, P0, -42.9, P0], [-42.9, P1, -41, P1, -41, 6.3, -42.9, 6.3], [-23.8, -27.6, 41.8, -27.6, 41.8, -7.6, -23.8, -7.6], [35.7, -7.6, 41.4, -7.6, 55.8, -7.6, 55.8, 31.2, 41.4, 31.2, 41.4, 27.3, 30.2, 27.3, 30.2, 13.8, 35.7, 13.8], [41.8, -27.5, 67, -27, 70.5, -23, 70.5, -12, 66.3, -6.4, 41.8, -6.4], [55.8, -6.4, 66.3, -6.4, 68.2, 1, 70.3, 27.5, 55.8, 27.2], [-36.2, -34.2, -29.9, -34.2, -29.9, -31.5, -36.2, -31.5], [35.5, -34.2, 41.8, -34.2, 41.8, -31.5, 35.5, -31.5]].map(at), loose: [[mxz(8, PZ)[0], mxz(8, PZ)[1], 0.45]],
      lights: [{ pos: [-20, 4.9, 35.6], color: [1, 0.82, 0.58], intensity: 22, range: 10 }, { pos: [-33, 3, PZ], color: [1, 0.8, 0.55], intensity: 14, range: 9 }] };
  },
};
function mxz(x: number, z: number): readonly [number, number] { return [x + X, z + Z]; }
