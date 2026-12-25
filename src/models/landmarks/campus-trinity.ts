/**
 * Trinity College on Hoskin Avenue: the front of 1925 after the older college on Queen Street, with a gable between two stone turrets, an oriel over the door and a lantern
 * with a green dome behind it; the ranges round the quadrangle; the hall on its west side, and the tall chapel of 1955 that comes forward to the street.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { bayPath, CAMPUS, facesOf, gable, op, pier, steep, stonewall, strings, type Op } from './campus-mullions.ts';
import { coping, corbels, oct, pinnacle, type Dress } from './church-kit.ts';
import { Face, beam, ccw, lerp, ringRect, shift, slab, sweep } from './kit.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const TR = {
  wall: defineMaterial('trinity.rubble', { color: [0.415, 0.385, 0.335], rough: 0.93, tex: 'brick_buff', texSize: 6.6 }),
  trim: defineMaterial('trinity.stone', { color: [0.565, 0.505, 0.41], rough: 0.87, tex: 'limestone' }),
  dark: defineMaterial('trinity.weathered', { color: [0.31, 0.275, 0.225], rough: 0.9, tex: 'limestone' }),
  roof: defineMaterial('trinity.slate', { color: [0.33, 0.36, 0.31], rough: 0.78, tex: 'brick_dark', texSize: 4.6 }),
  mint: defineMaterial('trinity.copper', { color: [0.4, 0.655, 0.545], rough: 0.62, tex: 'copper_patina' }),
  chapel: defineMaterial('trinity.chapel', { color: [0.545, 0.5, 0.415], rough: 0.92, tex: 'brick_buff', texSize: 6.6 }),
} as const;
const T: Dress = { wall: TR.wall, trim: TR.trim, roof: TR.roof, metal: TR.mint, frame: CAMPUS.lead }, S: Dress = { ...T, wall: TR.trim, trim: TR.trim }, C: Dress = { ...T, wall: TR.chapel, trim: CAMPUS.lime, frame: CAMPUS.lime };

/** World metres of the origin: the middle of the front, the line of the quadrangle's south side. */ const X = -227, Z = 340;
const E = 9.3, R = 13.2;
/** Mullioned window with a flat head: 3 lights, 2 lights, a tall one with two rails. */
const w3 = (c: number, v: number, t: number, w = 1.45, n = 3, x: readonly number[] = [], o: Partial<Op> = {}): Op => op(c, w, v, t, { n, x, r: 0.14, plain: true, lite: true, deep: 0.24, ...o });
const storeys = (c: number, w = 1.45, n = 3): Op[] => [w3(c, 1.35, 3.25, w, n, [0.55]), w3(c, 4.8, 6.05, w, n), w3(c, 7.45, 8.65, w, n)];
/** A plain range: three rows of windows, an eave on small corbels. */
function range(g: Geo, hi: boolean, f: Face, step = 4.4, o: { n?: number; w?: number; corbel?: boolean; skip?: (u: number) => boolean; eave?: number } = {}): void {
  const n = Math.max(1, Math.floor(f.len / step)), ops: Op[] = []; for (let i = 0; i < n; i++) { const c = ((i + 0.5) * f.len) / n; if (!o.skip?.(c)) ops.push(...storeys(c, o.w ?? 1.45, o.n ?? 3)); }
  const e = o.eave ?? E; stonewall(g, hi, f, T, [0, e], ops); const a = f.p(0, 0), b = f.p(f.len, 0), p = [a[0], a[2], b[0], b[2]]; strings(g, hi, T, p, false, { foot: 0.7, at: o.corbel ? [3.95, 7] : [] }); if (!hi) return; if (o.corbel) corbels(g, f, 0, f.len, e - 0.3, 0.6, TR.trim, { d: 0.12, h: 0.3 }); g.use(TR.mint); sweep(g, p, false, [[0.02, e - 0.05], [0.42, e - 0.02], [0.42, e + 0.12], [0.3, e + 0.12]], 0, false);
}
/** Round-looking turret of eight sides: shaft, an open stage of niches, a stone cap like a bud, a cross of leaves. */
function turret(g: Geo, hi: boolean, x: number, z: number, r: number, y1: number, y2: number, tip: number, cap: number): void {
  g.use(TR.wall); if (!hi) { g.cylinder([x, 0, z], [x, y1, z], r * 1.05, r * 1.05, 6, false); g.use(cap).cylinder([x, y1, z], [x, tip, z], r, 0, 6, false); return; }
  oct(g, x, z, [[r, 0], [r, y1]]); g.use(TR.dark); for (const y of [y1 * 0.62, y1 - 0.1]) oct(g, x, z, [[r, y - 0.1], [r + 0.09, y], [r + 0.09, y + 0.16], [r, y + 0.28]]);
  if (y2 > y1 + 0.5) { g.use(TR.trim); oct(g, x, z, [[r * 0.86, y1], [r * 0.86, y2]]); g.use(TR.dark); for (let i = 0; i < 8; i++) { const t = ((22.5 + 45 * i) * Math.PI) / 180; g.box(x + Math.cos(t) * r * 0.95, (y1 + y2) / 2, z - Math.sin(t) * r * 0.95, 0.2, y2 - y1, 0.2, 'yY'); } }
  const h = tip - y2; g.use(cap); oct(g, x, z, [[r, y2 - 0.05], [r + 0.1, y2 + 0.05], [r + 0.1, y2 + 0.2], [r * 0.98, y2 + 0.25], [r * 0.95, y2 + h * 0.28], [r * 0.7, y2 + h * 0.5], [r * 0.32, y2 + h * 0.68], [r * 0.15, y2 + h * 0.8], [0.09, y2 + h * 0.86]]);
  g.box(x, tip - h * 0.09, z, 0.16, h * 0.18, 0.16); g.box(x, tip - h * 0.08, z, 0.52, 0.17, 0.17); g.box(x, tip - h * 0.08, z, 0.17, 0.17, 0.52);
}
/** Lantern of copper with a pointed dome, eight sides; the great one over the front stands on a stage of stone. */
function lantern(g: Geo, hi: boolean, x: number, z: number, r: number, y0: number, y1: number, tip: number, stone: number): void {
  const d = tip - y1, dome: V2[] = [[r * 1.08, y1], [r * 1.04, y1 + d * 0.16], [r * 0.9, y1 + d * 0.36], [r * 0.62, y1 + d * 0.56], [r * 0.24, y1 + d * 0.72], [0.12, y1 + d * 0.78]]; if (!hi) { g.use(stone).cylinder([x, y0, z], [x, y1, z], r, r, 6, false); g.use(TR.mint).cylinder([x, y1, z], [x, tip, z], r * 1.05, 0, 6, false); return; }
  g.use(CAMPUS.lead); oct(g, x, z, [[r * 0.8, y0], [r * 0.8, y1]]); const a = (k: number): number => ((22.5 + 45 * k) * Math.PI) / 180, C8 = Math.cos(Math.PI / 8), m = lerp(y0, y1, 0.36);
  g.use(stone); oct(g, x, z, [[r, y0 - 1], [r, m], [r * 0.82, m + 0.14]]); g.use(TR.mint); oct(g, x, z, [[r * 0.8, y1 - 0.5], [r, y1 - 0.34], [r * 1.12, y1 - 0.2], [r * 1.12, y1], ...dome]);
  for (let k = 0; k < 8; k++) { const c = Math.cos(a(k)) / C8, s = -Math.sin(a(k)) / C8; pinnacle(g, false, x + c * r * 1.02, z + s * r * 1.02, 0.17, y0 - 0.6, y1 - 0.1, y1 + 0.75, stone, stone); g.use(TR.mint); for (let i = 0; i + 1 < dome.length; i++) { const p = dome[i]!, q = dome[i + 1]!; beam(g, [x + c * p[0], p[1], z + s * p[0]], [x + c * q[0], q[1], z + s * q[0]], 0.12, 0.14, [c, 0.3, s], false); }
    const b = a(k) + Math.PI / 8; g.use(TR.mint).box(x + Math.cos(b) * r * 0.86, (m + y1) / 2, z - Math.sin(b) * r * 0.86, 0.12, y1 - m, 0.12, 'yY'); }
  g.use(TR.mint); g.lathe(x, z, [[0.1, tip - d * 0.24], [0.26, tip - d * 0.19], [0.1, tip - d * 0.13], [0.3, tip - d * 0.08], [0.06, tip - d * 0.03], [0, tip]], 6);
}

/** The front between the two pinnacles. */
function middle(g: Geo, hi: boolean): void {
  const z = 19.05, q = 5.5, f = Face.from(-q, z, q, z), c = q; gable(g, hi, f, T, 0, f.len, 0, 12, 18.5, 14, [op(c, 2.3, 0.45, 2.05, { k: 0.56, r: 0.5, plain: true, fill: CAMPUS.oak, deep: 0.5, sill: false, lite: true }), w3(c, 4.75, 7.5, 2.55, 3, [0.36, 0.7], { r: 0.3, cusp: true }), ...(hi ? [op(c - 3.15, 0.85, 0.35, 1.9, { rise: 0.3, r: 0.18, plain: true, fill: CAMPUS.oak, sill: false, lite: true }), op(c + 3.15, 0.85, 0.35, 1.9, { rise: 0.3, r: 0.18, plain: true, fill: CAMPUS.oak, sill: false, lite: true })] : []), w3(c - 3.2, 9.35, 11.05, 1.1, 2, [0.5]), w3(c, 9.35, 11.05, 1.75, 3, [0.5]), w3(c + 3.2, 9.35, 11.05, 1.1, 2, [0.5]), ...[-1, 1].map((s) => op(c + s, 1.05, 12.55, 13.55, { rise: 0.45, n: 2, r: 0.18, plain: true, lite: true, label: true }))], { cope: TR.dark });
  for (const s of [-1, 1]) { const e = Face.from(s * q, s > 0 ? z : 16, s * q, s > 0 ? 16 : z); g.use(TR.wall); g.quad(e.p(0, 0), e.p(e.len, 0), e.p(e.len, 12), e.p(0, 12)); turret(g, hi, s * (q + 0.05), z - 0.1, 0.88, 13.7, 16.7, 20.1, TR.dark); }
  if (hi) { g.use(TR.trim); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const a = (i + 0.12) / 9, b = (i + 0.88) / 9, u = (t: number): number => c + s * lerp(q - 0.95, 0.35, t), v = (t: number): number => lerp(12.05, 17.35, t); const P = [f.p(u(a), v(a), 0.05), f.p(u(b), v(b), 0.05), f.p(u(b), v(b) + 0.62, 0.05), f.p(u(a), v(a) + 0.62, 0.05)] as const; if (s < 0) g.quad(P[0], P[1], P[2], P[3]); else g.quad(P[1], P[0], P[3], P[2]); } g.use(TR.trim); g.lathe(0, z - 0.1, [[0.3, 17.6], [0.24, 18.9], [0.34, 19.1], [0.26, 19.3], [0.24, 20.7], [0.36, 20.85], [0.03, 21.7]], 6); }
  // porch and oriel of buff stone, a pier with a crown on either side
  const p = f.sub(c - 2.05, c + 2.05, 0, 0.55); stonewall(g, hi, p, S, [0, 8.95], [op(2.05, 2.3, 0.4, 2.05, { k: 0.56, r: 0.36, plain: true, fill: CAMPUS.oak, deep: 0.95, sill: false, lite: true }), w3(2.05, 4.75, 7.5, 2.55, 3, [0.36, 0.7], { r: 0.16, cusp: true })], 77); g.cap(ccw([p.p(0, 0, 0), p.p(4.1, 0, 0), p.p(4.1, 0, -0.55), p.p(0, 0, -0.55)].flatMap((k) => [k[0], k[2]])), 8.95);
  for (const s of [-1, 1]) { const x = s * 2.2, zz = z + 0.42; g.use(TR.trim); if (hi) { oct(g, x, zz, [[0.62, 0], [0.62, 1.2], [0.5, 1.35], [0.5, 8.4], [0.6, 8.55], [0.6, 8.75], [0.5, 8.85], [0.5, 10], [0.62, 10.12], [0.62, 10.35], [0.35, 10.5], [0, 10.5]]); } else g.box(x, 5.1, zz, 1, 10.2, 1, 'y'); }
  if (hi) { g.use(TR.trim); for (const v of [4.2, 8.15]) slab(g, p, 0, v, 4.1, v + 0.22, 0, 0.12, 'lr'); slab(g, p, 1.6, 8.35, 2.5, 9.5, -0.2, 0.06, 'b'); g.use(M.granite); for (let i = 0; i < 3; i++) g.box(0, 0.06 + i * 0.13, z + 2.1 - i * 0.4, 6.6, 0.13, 2.4 - i * 0.8 + 0.8, 'y'); g.use(TR.dark); for (const s of [-1, 1]) { g.box(s * 3.75, 0.55, z + 2.6, 0.95, 1.1, 0.95, 'y'); g.box(s * 3.75, 1.18, z + 2.6, 1.15, 0.16, 1.15); g.box(s * 3.75, 1.45, z + 2.6, 0.6, 0.4, 0.6, 'y'); } }
  // flat bays beside it, a pinnacle at their ends
  for (const s of [-1, 1]) { const a = Face.from(s > 0 ? q : -10.1, 17.25, s > 0 ? 10.1 : -q, 17.25), m = a.len / 2 + s * 0.15; stonewall(g, hi, a, T, [0, 12.1], [w3(m, 1.35, 3.25, 2, 4, [0.55]), w3(m, 5.3, 8.4, 1.75, 3, [0.33, 0.67]), ...(s > 0 ? [w3(m, 9.35, 10.9, 1.3, 2, [0.5])] : [])], 80 + s); const r = s > 0 ? Face.from(10.1, 17.25, 10.1, 5) : Face.from(-10.1, 5, -10.1, 17.25); g.use(TR.wall); g.quad(r.p(0, 0), r.p(r.len, 0), r.p(r.len, 12.1), r.p(0, 12.1)); const k = a.back(-0.35); g.quad(k.p(0, 12), k.p(k.len, 12), k.p(k.len, 12.35), k.p(0, 12.35));
    g.use(TR.dark); slab(g, a, 0, 12.1, a.len, 12.35, -0.35, 0.12); if (hi) { slab(g, a, m - 0.7, 12.35, m + 0.7, 12.75, -0.35, 0.08, 'b'); slab(g, a, 0, 11, a.len, 11.12, 0, 0.09, 'lr'); pier(g, true, a, T, s > 0 ? a.len - 0.9 : 0, s > 0 ? a.len : 0.9, 0, [[4.5, 0.9], [9.6, 0.55], [12.2, 0.25]]); } const px = s * 9.75; pinnacle(g, hi, px, 17.05, 0.36, 12.2, 13.4, 16.3, TR.dark, TR.dark); }
  g.use(TR.roof).cap(ringRect(-10.1, 5, 10.1, 17), 11.9); stack2(g, hi, 8.4, 11.5, 11.8, 14.8); g.use(TR.wall); Face.ring(ringRect(-10.1, 3.4, 10.1, 5)).slice(3).forEach((e) => g.quad(e.p(0, E), e.p(e.len, E), e.p(e.len, 12), e.p(0, 12))); { const e = Face.from(5.5, 5, -5.5, 5); g.face3(e.p(0, 11.8), e.p(e.len, 11.8), e.p(e.len / 2, 18.4)); }
  g.use(TR.wall); const b = ringRect(-2.6, 7.5, 2.6, 12.7); for (const e of Face.ring(b)) g.quad(e.p(0, 11.8), e.p(e.len, 11.8), e.p(e.len, 18.2), e.p(0, 18.2)); g.use(TR.dark).cap(b, 18.2); lantern(g, hi, 0, 10.1, 2.05, 18.6, 23.4, 28, TR.dark);
}
/** Eight-sided chimney of rubble, as thick as a stair. */
const stack2 = (g: Geo, hi: boolean, x: number, z: number, y0: number, y1: number, r = 0.75): void => { g.use(TR.wall); if (!hi) { g.box(x, (y0 + y1) / 2, z, r * 2, y1 - y0, r * 2, 'y'); return; } oct(g, x, z, [[r, y0], [r, y1 - 0.5]]); g.use(TR.trim); oct(g, x, z, [[r, y1 - 0.5], [r + 0.14, y1 - 0.35], [r + 0.14, y1], [r - 0.2, y1 + 0.04], [0, y1]]); };
/** Gabled bay between two turrets with pale caps. */
function tall(g: Geo, hi: boolean, x: number, w: number, z: number): void {
  const f = Face.from(x - w / 2, z, x + w / 2, z), c = w / 2; gable(g, hi, f, T, 0, w, 0, 11, 14.5, 8, [w3(c, 1.35, 3.25, 2.9, 5, [0.55]), w3(c, 4.8, 6.6, 1.5, 3, [0.5]), w3(c - 1.7, 7.75, 9.1, 0.65, 1), w3(c, 7.75, 9.1, 1.45, 3), w3(c + 1.7, 7.75, 9.1, 0.65, 1), w3(c, 10.75, 11.9, 1.45, 3)], { cope: TR.dark, tip: 3 }); for (const s of [-1, 1]) turret(g, hi, x + (s * w) / 2, z - 0.15, 0.72, 14.6, 14.6, 17, TR.trim); if (hi) strings(g, true, T, [x - w / 2, z, x + w / 2, z], false, { foot: 0.7, at: [3.95, 7] });
}
/** Canted bay of three storeys with a small gable above it. */
function oriel(g: Geo, hi: boolean, f: Face, c: number, tall2: boolean): void {
  const p = bayPath(f, c, 2.75, 0.75, 0.75); facesOf(p).forEach((q, i) => { const n = i === 1 ? 2 : 1, w = i === 1 ? 1 : 0.55, m = q.len / 2; stonewall(g, hi, q, T, [0, 8.7], [w3(m, 1.35, 3.35, w, n, [0.55]), ...(tall2 ? [w3(m, 4.85, 8.2, w, n, [0.33, 0.66])] : [w3(m, 4.8, 6.05, w, n), w3(m, 7.4, 8.4, w, n)])], 90 + i); });
  g.use(tall2 ? TR.trim : TR.mint); const o = [0, 1, 2, 3].flatMap((i) => [p[i * 2]!, p[i * 2 + 1]!]); if (hi) sweep(g, p, false, [[0, 8.6], [0.16, 8.7], [0.16, 8.9]], 0, false); const top = [f.p(c - 1.35, 9.35), f.p(c - 0.6, 9.35), f.p(c + 0.6, 9.35), f.p(c + 1.35, 9.35)]; for (let i = 0; i < 3; i++) g.quad([o[i * 2]!, 8.8, o[i * 2 + 1]!], [o[i * 2 + 2]!, 8.8, o[i * 2 + 3]!], top[i + 1]!, top[i]!);
  gable(g, hi, f, T, c - 1.8, c + 1.8, E, 10.55, 11.95, 5, [], { cope: TR.dark, tip: 1.6, d: 0.03 });
}
function dormer(g: Geo, hi: boolean, f: Face, c: number): void { const w = 0.85, d0 = -0.75, q = f.sub(c - w, c + w, 9.75, d0); g.use(TR.mint); slab(g, q, 0, 0, w * 2, 1.35, -2.4, 0, 'b'); slab(g, q, -0.16, 1.35, w * 2 + 0.16, 1.5, -2.6, 0.18); g.use(CAMPUS.lead); g.quad(q.p(0.12, 0.2, 0.012), q.p(w * 2 - 0.12, 0.2, 0.012), q.p(w * 2 - 0.12, 1.2, 0.012), q.p(0.12, 1.2, 0.012)); if (hi) { g.use(CAMPUS.lime); for (const u of [0.12, 0.62, 1.08, 1.58]) slab(g, q, u - 0.04, 0.2, u + 0.04, 1.2, 0, 0.05, 'tb'); } }

/** The chapel: one tall room of buff rubble, great windows between buttresses, two short arms near its south end. */
function chapel(g: Geo, hi: boolean): void {
  const x0 = -43.6, x1 = -34.5, z0 = 5, z1 = 44.7, H = 13.4, big = (c: number, w = 2.5): Op => op(c, w, 4.6, 9.8, { k: 0.72, n: 4, x: [0.5], r: 0.24, plain: true, cusp: true, deep: 0.5, lite: true });
  const ring = ringRect(x0, z0, x1, z1), fs = Face.ring(ring); fs.forEach((f, i) => { if (i === 3 && !hi) return; const ops = i === 1 ? [op(f.len / 2, 4.6, 3.8, 9.6, { k: 0.72, n: 6, x: [0.5], r: 0.32, plain: true, cusp: true, deep: 0.6, lite: true })] : i === 3 ? [] : [6, 11.4, 16.8].map((u) => big(i === 0 ? u : f.len - u)); if (i === 1) { gable(g, hi, f, C, 0, f.len, 0, H, 17.6, 1, ops, { roof: false, tip: 1.6 }); } else stonewall(g, hi, f, C, [0, H], ops, 60 + i); if (i === 0 || i === 2) for (const u of [3.3, 8.7, 14.1, 19.5]) pier(g, hi, f, C, (i === 0 ? u : f.len - u) - 0.45, (i === 0 ? u : f.len - u) + 0.45, 0, [[5.5, 1.1], [11, 0.7]]); if (i === 1) for (const u of [0.55, f.len - 0.55]) pier(g, hi, f, C, u - 0.5, u + 0.5, 0, [[6, 1], [12.4, 0.6]]); });
  strings(g, hi, C, ring, true, { foot: 0.9, at: [4], eave: H - 0.2 }); steep(g, hi, C, [x0, z0, x1, z1 - 0.2], H, 17.4, 'z');
  for (const s of [-1, 1]) { const a = s < 0 ? -48.5 : -28.8, f = s < 0 ? Face.from(a, 28, a, 37) : Face.from(a, 37, a, 28.1), y = 11.6; gable(g, hi, f, C, 0, f.len, 0, y, 14.6, Math.abs(a - (s < 0 ? x0 : x1)) + 2, [op(f.len / 2, 2.1, 5, 8.4, { k: 0.75, n: 3, x: [0.5], r: 0.24, plain: true, cusp: true, lite: true })], {}); g.use(CAMPUS.lime); if (hi) for (const u of [0.5, f.len - 0.5]) pier(g, true, f, C, u - 0.45, u + 0.45, 0, [[5.5, 0.8], [10.4, 0.45]]); }
}

function model(hi: boolean): Geo {
  const g = new Geo(), F = 17; middle(g, hi);
  // the front: wings to both sides
  const w = Face.from(-22.2, F, -10.1, F), e = Face.from(10.1, F, 44.2, F), sk = (a: number, b: number) => (u: number): boolean => u > a && u < b;
  stonewall(g, hi, w, T, [0, E], [w3(1.7, 1.35, 3.25, 2.4, 4, [0.55]), w3(1.9, 5.3, 8, 1.05, 2, [0.33, 0.67]), w3(10.7, 1.35, 3.25, 1.5, 3, [0.55]), w3(10.7, 5.3, 8, 1.05, 2, [0.33, 0.67])]); strings(g, hi, T, [-22.2, F, -10.1, F], false, { foot: 0.7, at: [3.95] }); if (hi) corbels(g, w, 0, w.len, E - 0.3, 0.6, TR.trim, { d: 0.12, h: 0.3 }); oriel(g, hi, w, 6.45, true);
  stonewall(g, hi, e, T, [0, E], [2.3, 9.2, 21.8, 25.7, 29.6, 33].flatMap((c) => storeys(c, c > 32 ? 0.9 : 1.45, c > 32 ? 2 : 3))); strings(g, hi, T, [10.1, F, 44.2, F], false, { foot: 0.7, at: [3.95, 7] }); if (hi) corbels(g, e, 0, e.len, E - 0.3, 0.6, TR.trim, { d: 0.12, h: 0.3 }); oriel(g, hi, e, 5.45, false); for (const c of [1.6, 8.1, 24, 28.5]) dormer(g, hi, e, c); tall(g, hi, 25.85, 6.7, F + 0.25); tall(g, hi, -27.6, 7, 19.6);
  const ee = Face.from(44.2, F, 44.2, -2.8); range(g, hi, ee); steep(g, hi, T, [-22.4, 3.4, 44, F], E, R, 'x'); g.use(TR.wall); { const q = Face.from(44, F, 44, 3.4); g.face3(q.p(0, E), q.p(q.len, E), q.p(q.len / 2, R)); if (hi) coping(g, q, -0.2, E - 0.1, q.len / 2, R + 0.05, q.len + 0.2, TR.dark, { w: 0.5, t: 0.2, caps: false }); } range(g, hi, Face.from(44.2, -2.8, 28.7, -2.8)); g.use(TR.roof).cap(ringRect(28.7, -2.8, 44, 3.5), E);
  // the pavilion in the south-west and what joins it to the chapel and the hall
  for (const [a, b, c, d] of [[-34, 3, -24, 19.4], [-24.1, 3.2, -22.2, 19]] as const) for (const q of Face.ring(ringRect(a, b, c, d))) { g.use(TR.wall); g.quad(q.p(0, 0), q.p(q.len, 0), q.p(q.len, a < -30 ? 10.9 : E), q.p(0, a < -30 ? 10.9 : E)); } steep(g, hi, T, [-33.9, 3, -22.2, 19.4], 10.8, 14.2, 'z'); { const q = Face.from(-22.2, 3, -33.9, 3); g.use(TR.wall); g.face3(q.p(0, 10.8), q.p(q.len, 10.8), q.p(q.len / 2, 14.2)); }
  // quadrangle: west, north and east side, inside and outside
  range(g, hi, Face.from(32.2, -65, -48.6, -65), 4.8); range(g, hi, Face.from(28.7, -2.8, 28.7, -54), 4.6); range(g, hi, Face.from(28.7, -54, 32.2, -54), 3.4); range(g, hi, Face.from(32.2, -54, 32.2, -65), 5);
  range(g, hi, Face.from(16, -51.8, 16, 3.4), 4.6, { n: 2, w: 1.05 }); range(g, hi, Face.from(-28.6, -51.8, 16, -51.8), 4.6, { n: 2, w: 1.05 }); range(g, hi, Face.from(16, 3.4, -22.2, 3.4), 4.6, { n: 2, w: 1.05, skip: sk(16, 21) }); steep(g, hi, T, [-48.4, -65, 32, -51.8], E, R, 'x'); steep(g, hi, T, [16, -58.4, 28.7, 10.2], E, R, 'z'); for (const a of [Face.from(32, -51.8, 32, -65), Face.from(-48.4, -65, -48.4, -51.8)]) { g.use(TR.wall); g.face3(a.p(0, E), a.p(a.len, E), a.p(a.len / 2, R)); if (hi) coping(g, a, -0.2, E - 0.1, a.len / 2, R + 0.05, a.len + 0.2, TR.dark, { w: 0.4, t: 0.2, caps: false }); }
  if (hi) { const d = Face.from(1.5, 3.42, -4, 3.42); stonewall(g, true, d.sub(0, d.len, 0, 0.35), S, [0, 5], [op(d.len / 2, 2.2, 0.2, 2.1, { k: 0.56, r: 0.4, plain: true, fill: CAMPUS.oak, deep: 0.3, sill: false, lite: true })]); g.use(TR.trim); g.box((d.o[0] + d.p(d.len, 0)[0]) / 2, 5.06, 3.27, d.len + 0.2, 0.16, 0.5); for (const e of [Face.from(1.5, 3.42, 1.5, 3.07), Face.from(-4, 3.07, -4, 3.42)]) g.quad(e.p(0, 0), e.p(e.len, 0), e.p(e.len, 5), e.p(0, 5)); }
  // the hall: high windows over a cloister towards the court
  const hw = Face.from(-48.6, -65, -48.6, -12.5), hc = Face.from(-28.6, -12.5, -28.6, -51.8), hall = (c: number): Op => op(c, 2.2, 5.3, 9.1, { rise: 0.5, n: 4, x: [0.5], r: 0.2, plain: true, lite: true, cusp: true }), H = 11.2; stonewall(g, hi, hw, T, [0, H], [16, 20.8, 25.6, 30.4, 35.2, 40, 44.8].flatMap((c) => [hall(c), w3(c, 1.35, 3, 1.5, 3)]).concat(storeys(4), storeys(9))); stonewall(g, hi, hc, T, [0, H], [4, 8.8, 13.6, 18.4, 23.2, 28, 32.8].map(hall));
  if (hi) for (const [f, o] of [[hw, 13.6], [hc, 1.6]] as const) for (let i = 0; i < 8; i++) pier(g, true, f, T, o + i * 4.8 - 0.35, o + i * 4.8 + 0.35, 0, [[5.6, 0.9], [9, 0.5]]); steep(g, hi, T, [-48.6, -58.5, -28.6, -12.5], H, 18.4, 'z'); { const q = Face.from(-48.6, -12.5, -28.6, -12.5); gable(g, hi, q, T, 0, q.len, 0, H, 18.4, 1, [op(q.len / 2 - 5.2, 2.8, 5.3, 9.2, { rise: 0.6, n: 5, x: [0.5], r: 0.22, plain: true, lite: true, cusp: true }), w3(4, 1.35, 3, 1.5, 3)], { roof: false, cope: TR.dark, tip: 1.5 }); }
  const cl = Face.from(-25, -12.5, -25, -51.8); stonewall(g, hi, cl, T, [0, 4.4], Array.from({ length: 9 }, (_, i) => op(2.2 + i * 4.36, 2, 0.9, 2.5, { rise: 0.6, n: 3, r: 0.2, plain: true, lite: true }))); g.use(TR.roof); g.quad(cl.p(0, 4.4, 0.2), cl.p(cl.len, 4.4, 0.2), cl.p(cl.len, 5.2, -3.6), cl.p(0, 5.2, -3.6));
  const lk = ringRect(-40.6, -12.6, -22.9, 5.2); for (const [i, f] of Face.ring(lk).entries()) if (i === 0 || i === 2) range(g, hi, f, 4.4); else { g.use(TR.wall); g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, E), f.p(0, E)); } steep(g, hi, T, [-40.6, -13, -22.9, 5.2], E, 13, 'z'); { const q = Face.from(-40.6, 5.2, -22.9, 5.2); g.use(TR.wall); sheetGable(g, q, E - 0.1, 13); } chapel(g, hi);
  for (const [x, z] of [[-21.5, 9.6], [21.8, 9.6]] as const) { g.use(TR.wall); for (const f of Face.ring(ringRect(x - 1.9, z - 1.9, x + 1.9, z + 1.9))) g.quad(f.p(0, 9), f.p(f.len, 9), f.p(f.len, 13.7), f.p(0, 13.7)); g.use(TR.roof).cap(ringRect(x - 1.9, z - 1.9, x + 1.9, z + 1.9), 13.7); lantern(g, hi, x, z, 1.45, 14.2, 17.2, 20.8, TR.mint); }
  stack2(g, hi, 20.1, 13.2, 9, 14.8, 0.98); stack2(g, hi, 17.4, 10.2, 11, 14, 0.6); for (const [x, z] of [[-15, 10.2], [36, 10.2], [22.3, -14], [22.3, -36], [-6, -58.4], [12, -58.4]] as const) stack2(g, hi, x, z, 11.4, 15.2, 0.7);
  return g;
}
const sheetGable = (g: Geo, f: Face, v: number, top: number): void => { g.face3(f.p(0, v), f.p(f.len, v), f.p(f.len / 2, top)); };

export const trinity: LandmarkDef = {
  id: 'trinity-college', name: 'Trinity College', blurb: 'The front repeats the older Trinity College that stood on Queen Street until 1956. Behind it lies a quadrangle, and to the west a chapel of 1955 that rises to the street.',
  x: X, z: Z, yaw: 0, clear: [shift(ringRect(-49, -65.5, 32.6, 5), X, Z), shift(ringRect(-49, 5, 44.6, 21), X, Z), shift(ringRect(-49, 21, -28, 45.2), X, Z), shift(ringRect(28, -3.2, 44.6, 5), X, Z)], view: { x: -227, z: 397, yaw: 0 },
  build(): LandmarkBuild {
    const at = (x0: number, z0: number, x1: number, z1: number): number[] => shift(ringRect(x0, z0, x1, z1), X, Z);
    return { geo: model(true), far: model(false), solid: [at(-22.2, 3.4, 44.2, 17), at(-5.8, 17, 5.8, 19.6), at(-34.4, 3, -22.2, 19.8), at(28.7, -2.8, 44.2, 3.4), at(16, -51.8, 28.7, 3.4), at(-48.6, -65, 32.2, -51.8), at(-48.6, -51.8, -25, -12.5), at(-40.6, -12.5, -22.9, 5.2), at(-43.6, 5, -34.4, 44.7), at(-48.5, 28, -28.8, 37)],
      lights: [{ pos: [0, 3.4, 21.6], color: [1, 0.8, 0.55], intensity: 9, range: 9 }, { pos: [0, 21, 13.2], color: [1, 0.86, 0.62], intensity: 10, range: 8 }] };
  },
};
