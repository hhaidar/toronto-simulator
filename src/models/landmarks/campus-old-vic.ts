/**
 * Victoria College ("Old Vic") of 1892: rock-faced walls, red-brown below and buff above, every corner with a slim round turret, gables with great round arches, a square
 * tower beside the arch of the south porch and an eight-sided one over the round porch in the east, both under steep roofs of red tiles.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { CAMPUS, op, stonewall, type Op } from './campus-mullions.ts';
import { corbels, facet, gablet, oct, octa, square, type Dress } from './church-kit.ts';
import { notched } from './romanesque.ts';
import { Face, arch, ccw, circle, hip, lerp, rect, reveal, ringRect, sheet, shift, skirt, slab, steps, sweep, gableSlopes } from './kit.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const VIC = {
  buff: defineMaterial('vic.buff', { color: [0.49, 0.425, 0.345], rough: 0.94, tex: 'brick_buff', texSize: 6.6 }),
  brown: defineMaterial('vic.brown', { color: [0.275, 0.185, 0.155], rough: 0.93, tex: 'brick_buff', texSize: 6.6 }),
  cut: defineMaterial('vic.cut', { color: [0.265, 0.165, 0.13], rough: 0.86, tex: 'limestone' }),
  slate: defineMaterial('vic.slate', { color: [0.215, 0.235, 0.265], rough: 0.74, tex: 'brick_dark', texSize: 4.6 }),
  tile: defineMaterial('vic.tile', { color: [0.4, 0.2, 0.145], rough: 0.8, tex: 'brick_red', texSize: 3.2 }),
  gutter: defineMaterial('vic.gutter', { color: [0.13, 0.2, 0.175], rough: 0.6, metal: 0.3 }),
  verd: defineMaterial('vic.verdigris', { color: [0.33, 0.58, 0.48], rough: 0.62, tex: 'copper_patina' }),
  frame: defineMaterial('vic.frame', { color: [0.5, 0.42, 0.35], rough: 0.6 }),
  carved: defineMaterial('vic.carved', { color: [0.52, 0.45, 0.33], rough: 0.85, tex: 'limestone' }),
  slats: defineMaterial('vic.slats', { color: [0.58, 0.51, 0.38], rough: 0.8 }),
} as const;
const B: Dress = { wall: VIC.brown, trim: VIC.cut, roof: VIC.slate, metal: VIC.gutter, frame: VIC.frame }, U: Dress = { ...B, wall: VIC.buff };
const X = 109, Z = 245, S1 = 8.2, S2 = 12.6, E = 15.8, VN = 13.1;
const sq = (c: number, w: number, v: number, t: number, o: Partial<Op> = {}): Op => op(c, w, v, t, { r: 0.22, plain: true, lite: true, x: [0.6], deep: 0.32, ...o });
const rd = (c: number, w: number, v: number, t: number, r = 0.5, o: Partial<Op> = {}): Op => op(c, w, v, t, { k: 0.5, r, plain: true, lite: true, deep: 0.38, ...o });
const trio = (c: number, s: number, w: number, v: number, t: number, n = 3, o: Partial<Op> = {}): Op[] => Array.from({ length: n }, (_, i) => sq(c + (i - (n - 1) / 2) * s, w, v, t, o));
const line = (g: Geo, hi: boolean, f: Face, ys: readonly number[], d = 0.16): void => { g.use(VIC.cut); for (const y of ys) { if (hi) { slab(g, f, 0, y, f.len, y + 0.3, 0, d, 'b'); g.quad(f.p(0, y - 0.18, 0), f.p(f.len, y - 0.18, 0), f.p(f.len, y, d), f.p(0, y, d)); } else g.quad(f.p(0, y - 0.1, 0.03), f.p(f.len, y - 0.1, 0.03), f.p(f.len, y + 0.3, 0.03), f.p(0, y + 0.3, 0.03)); } };
/** A wall of three storeys: brown up to the first course, buff above it. */
function wall(g: Geo, hi: boolean, f: Face, low: Op[], up: Op[], o: { top?: number; eave?: boolean; from?: number; /** where a gable takes over the wall above VN and the gutter stops */ gaps?: readonly (readonly [number, number])[] } = {}): void {
  const top = o.top ?? E; if (!o.from) { g.use(VIC.cut); if (hi) { slab(g, f, 0, 0, f.len, 1.6, 0, 0.22, 'tb'); g.quad(f.p(0, 1.6, 0.22), f.p(f.len, 1.6, 0.22), f.p(f.len, 1.85, 0), f.p(0, 1.85, 0)); } stonewall(g, hi, f, B, [0, S1], low); }
  const gaps = o.gaps ?? []; if (gaps.length) stonewall(g, hi, f, U, notched(f.len, o.from ?? S1, top, VN, gaps), up); else stonewall(g, hi, f, U, [o.from ?? S1, top], up); line(g, hi, f, o.from ? [S2] : top > S2 ? [S1, S2] : [S1]);
  if (o.eave === false) return; let u = 0; for (const [a, b] of [...gaps, [f.len, f.len] as const]) { if (a - u > 0.1) { const q = f.sub(u, a); if (top === E) { g.use(VIC.slate).quad(q.p(0, E + 0.02, 0.3), q.p(q.len, E + 0.02, 0.3), q.p(q.len, E + 0.85, -0.8), q.p(0, E + 0.85, -0.8)); } g.use(VIC.gutter); if (hi) { slab(g, q, 0, top - 0.75, q.len, top - 0.1, 0, 0.14, 'lr'); corbels(g, q, 0, q.len, top - 0.15, 0.5, VIC.gutter, { d: 0.4, h: 0.45 }); } else slab(g, q, 0, top - 0.6, q.len, top + 0.05, 0, 0.4, 'b'); } u = b; }
}
/** Slim round turret on a corner: a knob of carved stone, a shaft in rings, a cone with a ball. From the ground if `y0` is 0. */
function turret(g: Geo, hi: boolean, x: number, z: number, r: number, y0: number, y1: number, tip: number): void {
  if (!hi) { g.use(VIC.buff).cylinder([x, y0, z], [x, y1, z], r, r, 5, false); g.use(VIC.cut).cylinder([x, y1, z], [x, tip, z], r * 1.15, 0, 5, false); return; }
  const n = 9; if (y0 > 0) g.use(VIC.cut).lathe(x, z, [[0.05, y0 - r * 2.4], [r * 0.4, y0 - r * 2], [r * 0.6, y0 - r * 1.3], [r * 1.25, y0 - r * 0.5], [r * 1.25, y0 - 0.05], [r, y0]], n); let v = y0; const m = Math.max(2, Math.round((y1 - y0) / 1.5)), h = (y1 - y0) / m;
  for (let i = 0; i < m; i++, v += h) { g.use(i % 2 ? VIC.cut : VIC.buff).lathe(x, z, [[r, v], [r, v + h - 0.14]], n); g.use(VIC.cut).lathe(x, z, [[r, v + h - 0.14], [r + 0.07, v + h - 0.1], [r + 0.07, v + h - 0.02], [r, v + h]], n); }
  const c = tip - y1; g.use(VIC.cut).lathe(x, z, [[r, y1], [r * 1.28, y1 + 0.12], [r * 1.28, y1 + 0.3], [r * 1.05, y1 + 0.42], [r * 0.42, y1 + c * 0.72], [r * 0.3, y1 + c * 0.88], [r * 0.45, y1 + c * 0.93], [r * 0.3, tip - 0.04], [0, tip]], n);
}
/** Gable that carries on the wall above the second course; its copings end in curls. */
function peak(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, ve: number, va: number, back: number, ops: Op[], ball = false, over = 0.1): void {
  const m = (u0 + u1) / 2, k = (va - ve) / (m - u0); stonewall(g, hi, f, U, [[u0, v0], [u1, v0], [u1, ve], [m, va], [u0, ve]], ops); g.use(VIC.buff); for (const [u, s] of [[u0, 0], [u1, 1]] as const) if (ve - v0 > 0.05) { if (s) g.quad(f.p(u, v0), f.p(u, v0, -back), f.p(u, ve, -back), f.p(u, ve)); else g.quad(f.p(u, v0, -back), f.p(u, v0), f.p(u, ve), f.p(u, ve, -back)); }
  g.use(VIC.slate); gableSlopes(g, f, u0, u1, ve, va - ve - 0.12, -back, -0.1, over); const b = f.back(-0.62); g.use(VIC.buff).face3(b.p(b.len - u1, ve - 0.1), b.p(b.len - u0, ve - 0.1), b.p(b.len - m, va)); if (!hi) return; g.use(VIC.cut);
  for (const s of [-1, 1]) { const e = m + s * (m - u0 + 0.1), y = ve - 0.1 * k, P = (u: number, v: number, d: number) => f.p(u, v, d), o = P(m, (ve + va) / 2 - 2, -0.2), a = P(e, y, 0.16), c = P(m, va, 0.16), t = 0.34; facet(g, o, a, c, P(m, va + t, 0.16), P(e, y + t, 0.16)); facet(g, o, P(e, y + t, 0.16), P(m, va + t, 0.16), P(m, va + t, -0.45), P(e, y + t, -0.45)); facet(g, P(m, va + 5, -0.1), a, c, P(m, va, -0.02), P(e, y, -0.02)); const q = P(e - s * 0.1, ve + 0.15, -0.12); g.cylinder([q[0] - f.nx * 0.3, q[1], q[2] - f.nz * 0.3], [q[0] + f.nx * 0.42, q[1], q[2] + f.nz * 0.42], 0.34, 0.34, 7, true); }
  if (ball) { const q = f.p(m, 0, -0.1); g.box(q[0], va + 0.55, q[2], 0.5, 0.7, 0.5, 'y'); g.cylinder([q[0] - f.nx * 0.2, va + 1.35, q[2] - f.nz * 0.2], [q[0] + f.nx * 0.2, va + 1.35, q[2] + f.nz * 0.2], 0.62, 0.62, 10, true); }
}
/** Dormer with a round arch over three lights, on brackets. */
function arched(g: Geo, hi: boolean, f: Face, c: number, w: number, va: number, cw = w * 0.52, deep = 0.45): void {
  const v = 14.2, t = 17.1; peak(g, hi, f, c - w / 2, c + w / 2, VN, 17.6, va, 6, [op(c, cw, v, t, { k: 0.5, n: 3, x: [0.98], r: 0.75, plain: true, lite: true, deep })]); if (hi) { g.use(VIC.cut); slab(g, f, c - w / 2, 13.35, c + w / 2, 13.75, 0, 0.32); corbels(g, f, c - w / 2, c + w / 2, 13.35, 0.45, VIC.cut, { d: 0.22, h: 0.3 }); }
}
/** Steep roof of tiles on a ring, with ribs up its corners and a finial of green copper. */
function cone(g: Geo, hi: boolean, ring: number[], x: number, z: number, y0: number, tip: number): void {
  const n = ring.length / 2, t = 0.93, top = ring.map((v, i) => lerp(v, i % 2 ? z : x, t)), y = lerp(y0, tip, t); g.use(VIC.tile); skirt(g, ring, y0, top, y); g.use(VIC.verd); skirt(g, top.map((v, i) => lerp(i % 2 ? z : x, v, 1.18)), y - 0.1, top.map((v, i) => lerp(i % 2 ? z : x, v, 0.35)), tip); if (!hi) return;
  g.lathe(x, z, [[0.14, tip - 0.3], [0.34, tip + 0.1], [0.14, tip + 0.4], [0.4, tip + 0.95], [0.28, tip + 1.7], [0.36, tip + 1.9], [0, tip + 2.3]], 7); g.use(VIC.tile); for (let i = 0; i < n; i++) g.cylinder([ring[i * 2]!, y0, ring[i * 2 + 1]!], [top[i * 2]!, y, top[i * 2 + 1]!], 0.13, 0.08, 4, false);
}

const SX = 8.55, SZ = 13.1, SH = 4.15;
/** Square tower of the south front. */
function south(g: Geo, hi: boolean): void {
  const r = square(SX, SZ, SH); Face.ring(r).forEach((f, i) => { const c = f.len / 2, S = i === 1; if (i === 3) { g.use(VIC.buff).quad(f.p(0, 14), f.p(f.len, 14), f.p(f.len, 24.6), f.p(0, 24.6)); } else {
    if (S) stonewall(g, hi, f, B, [0, 8.6], [...trio(c, 1.5, 1.05, 3, 6.2, 2)]); if (S && hi) { g.use(VIC.cut); slab(g, f, 0, 0, f.len, 1.6, 0, 0.2, 'tb'); }
    stonewall(g, hi, f, U, [S ? 8.6 : 0, 21], [...trio(c, 1.35, 0.95, 9.4, 11.7, 3), op(c, 3, 13.6, 17.2, { k: 0.5, n: 2, x: [0.55, 0.98], r: 0.75, plain: true, lite: true, deep: 0.6 })], 30 + i); line(g, hi, f, S ? [8.6, S2, 20.9] : [S2, 20.9], 0.22); }
    stonewall(g, hi, f, U, [21.2, 24.6], trio(c, 1.02, 0.62, 21.75, 23.5, 4, { k: 0.5, x: [], r: 0.14 }), 40 + i); if (hi) { g.use(VIC.gutter); slab(g, f, 0, 23.85, f.len, 24.6, 0, 0.35, 'lr'); }
    gablet(g, f, c - 2.45, c + 2.45, 24.3, 4.3, 0.12, -2.2, VIC.buff, VIC.cut, hi); if (hi) { g.use(VIC.cut); slab(g, f, c - 2.5, 21.2, c - 2.2, 24.3, 0, 0.14, 'b'); slab(g, f, c + 2.2, 21.2, c + 2.5, 24.3, 0, 0.14, 'b'); g.use(CAMPUS.lead); sheet(g, f, circle(c, 25.9, 0.42, 10), [], 0.15); const p = f.p(c, 0, -0.1); g.use(VIC.cut).lathe(p[0], p[2], [[0.24, 28.5], [0.16, 29], [0.1, 30], [0.2, 30.2], [0, 30.5]], 6); } });
  cone(g, hi, square(SX, SZ, SH + 0.15), SX, SZ, 24.5, 41.6); for (const a of [-1, 1]) for (const b of [-1, 1]) turret(g, hi, SX + a * (SH - 0.1), SZ + b * (SH - 0.1), 0.88, b > 0 ? 8.7 : 15.5, 26.4, 31);
}
/** Eight-sided tower over the round porch of the east side. */
function east(g: Geo, hi: boolean): void {
  const x = 20.3, z = 0.85, a = 4.3, ring = (r: number): number[] => ccw(octa(x, z, r, 0).flatMap((p) => [p[0], p[2]])), fs = Face.ring(ring(a)); // the building hides the three sides in the west
  for (const [i, f] of fs.entries()) { const out = f.nx > -0.3, c = f.len / 2; if (out) stonewall(g, hi, f, B, [S1, 20.4], [sq(c, 1.75, 9.3, 11, { r: 0.55, x: [] }), rd(c, 1.75, 13.3, 17, 0.75, { x: [0.75] })], 20 + i); else { g.use(VIC.buff).quad(f.p(0, 14), f.p(f.len, 14), f.p(f.len, 20.4), f.p(0, 20.4)); }
    g.use(VIC.buff); if (out && hi) { sheet(g, f, [[0, 18.2], [f.len, 18.2], [f.len, 20.4], [0, 20.4]], [], 0.02); g.use(VIC.carved); sheet(g, f, rect(c - 0.88, 11.35, c + 0.88, 12.6), [], 0.03); g.use(VIC.cut); sheet(g, f, circle(c, 11.95, 0.42, 8), [], 0.05); }
    // gallery of pale posts, then the gutter
    stonewall(g, false, f, U, [20.4, 23.6]); g.use(CAMPUS.lead).quad(f.p(0.5, 20.9, 0.02), f.p(f.len - 0.5, 20.9, 0.02), f.p(f.len - 0.5, 23.2, 0.02), f.p(0.5, 23.2, 0.02)); g.use(VIC.slats); if (hi) for (let k = 0; k < 6; k++) { const u = 0.62 + (k * (f.len - 1.24)) / 5; slab(g, f, u - 0.14, 20.9, u + 0.14, 23.2, 0, 0.16, 'tb'); } else for (let k = 0; k < 3; k++) { const u = 0.8 + (k * (f.len - 1.6)) / 2; g.quad(f.p(u - 0.25, 20.9, 0.05), f.p(u + 0.25, 20.9, 0.05), f.p(u + 0.25, 23.2, 0.05), f.p(u - 0.25, 23.2, 0.05)); } }
  g.use(VIC.cut); sweep(g, ring(a), true, [[0, 20.1], [0.3, 20.35], [0.3, 20.6], [0, 20.75]], 0, false); g.use(VIC.gutter); sweep(g, ring(a), true, [[0.02, 23.3], [0.2, 23.5], [0.2, 24.1], [0.5, 24.3], [0.5, 24.6], [0, 24.7]], 0, false); cone(g, hi, ring(a + 0.45), x, z, 24.55, 45.6);
  octa(x, z, a + 0.05, 0).forEach((p) => { if (p[0] > x - 3 || hi) turret(g, hi, p[0], p[2], 0.52, 20.6, 25.6, 28.8); });
  // the porch: round arches on short columns, a pierced parapet, steps
  const R = 5.55, N = hi ? 30 : 10, A = (t: number): number => lerp(-Math.PI * 0.54, Math.PI * 0.54, t), P = (r: number, t: number, y: number) => [x + Math.cos(A(t)) * r, y, z - Math.sin(A(t)) * r] as [number, number, number], m = 5, fl = 1.55;
  g.use(VIC.brown); for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, y = (t: number): number => { const k = (t * m) % 1, e = Math.abs(k - 0.5) * 2; return e > 0.76 ? 4.1 : 4.1 + Math.sqrt(1 - (e / 0.76) ** 2) * 1.45; }; const ya = hi ? y(t0) : 4.6, yb = hi ? y(t1) : 4.6; g.quad(P(R, t0, ya), P(R, t1, yb), P(R, t1, S1), P(R, t0, S1)); g.quad(P(R - 0.7, t1, yb), P(R - 0.7, t0, ya), P(R - 0.7, t0, S1 - 0.6), P(R - 0.7, t1, S1 - 0.6)); g.quad(P(R - 0.7, t0, ya), P(R - 0.7, t1, yb), P(R, t1, yb), P(R, t0, ya)); g.use(VIC.cut); g.quad(P(R, t0, 0), P(R, t1, 0), P(R, t1, fl), P(R, t0, fl)); for (const [v0, v1, d] of [[S1 - 0.1, S1 + 0.25, 0.2], [S1 + 0.95, S1 + 1.2, 0.2]] as const) { g.quad(P(R + d, t0, v0), P(R + d, t1, v0), P(R + d, t1, v1), P(R + d, t0, v1)); g.quad(P(R + d, t0, v1), P(R + d, t1, v1), P(R - 0.25, t1, v1), P(R - 0.25, t0, v1)); g.quad(P(R - 0.25, t0, v0), P(R - 0.25, t1, v0), P(R + d, t1, v0), P(R + d, t0, v0)); }
    if (i % 2 === 0 && hi) { g.quad(P(R - 0.14, t0, S1 + 0.25), P(R - 0.14, t1, S1 + 0.25), P(R - 0.14, t1, S1 + 0.95), P(R - 0.14, t0, S1 + 0.95)); g.quad(P(R - 0.25, t1, S1 + 0.25), P(R - 0.25, t0, S1 + 0.25), P(R - 0.25, t0, S1 + 1.2), P(R - 0.25, t1, S1 + 1.2)); const o = P(R - 0.05, (t0 + t1) / 2, S1 + 0.6); for (const t of [t0, t1]) facet(g, [2 * P(R, t, 0)[0] - o[0], S1 + 0.6, 2 * P(R, t, 0)[2] - o[2]], P(R, t, S1 + 0.25), P(R - 0.14, t, S1 + 0.25), P(R - 0.14, t, S1 + 0.95), P(R, t, S1 + 0.95)); } else { g.quad(P(R, t0, S1 + 0.25), P(R, t1, S1 + 0.25), P(R, t1, S1 + 0.95), P(R, t0, S1 + 0.95)); g.quad(P(R - 0.25, t1, S1 + 0.25), P(R - 0.25, t0, S1 + 0.25), P(R - 0.25, t0, S1 + 1.2), P(R - 0.25, t1, S1 + 1.2)); } g.use(VIC.cut); g.face3([x, S1 - 0.05, z], P(R, t0, S1 - 0.05), P(R, t1, S1 - 0.05)); g.face3([x, S1 - 0.65, z], P(R, t1, S1 - 0.65), P(R, t0, S1 - 0.65)); g.face3([x, fl, z], P(R, t0, fl), P(R, t1, fl)); g.use(VIC.brown); }
  for (let k = 0; k <= m; k++) { const p = P(R - 0.35, k / m, 0); g.use(VIC.cut); if (hi) g.lathe(p[0], p[2], [[0.52, fl], [0.52, fl + 0.45], [0.42, fl + 0.55], [0.36, fl + 0.65], [0.36, 3.45], [0.5, 3.8], [0.5, 4.1], [0, 4.11]], 8); else g.cylinder([p[0], fl, p[2]], [p[0], 4.7, p[2]], 0.45, 0.45, 5, false); }
  const w = Face.from(x + 0.6, 6, x + 0.6, -4.4); g.use(VIC.brown).quad(w.p(0, 0), w.p(w.len, 0), w.p(w.len, S1), w.p(0, S1)); if (hi) { stonewall(g, true, w.sub(2, 8.4, 0, 0.02), B, [fl, S1 - 0.7], [op(1.6, 1.9, fl + 0.02, 4.9, { r: 0.2, plain: true, fill: CAMPUS.oak, sill: false, lite: true, x: [0.72] }), sq(4.8, 1.7, 2.6, 5)]); }
  if (hi) { g.use(VIC.cut); const q = 10; for (let s = 0; s < 9; s++) for (let i = 0; i < q; i++) { const r0 = R + s * 0.36, y = fl - s * 0.172, B2 = (r: number, k: number, v: number) => { const t = lerp(-0.62, 0.62, k / q); return [x + Math.cos(t) * r, v, z - Math.sin(t) * r] as [number, number, number]; }; g.quad(B2(r0, i, y), B2(r0 + 0.36, i, y), B2(r0 + 0.36, i + 1, y), B2(r0, i + 1, y)); g.quad(B2(r0 + 0.36, i, y - 0.172), B2(r0 + 0.36, i + 1, y - 0.172), B2(r0 + 0.36, i + 1, y), B2(r0 + 0.36, i, y)); } }
}

function model(hi: boolean): Geo {
  const g = new Geo(), x0 = -20.4, x1 = 21.7, zn = -16.4, zs = 14.8, three = (c: number): Op[] => trio(c, 1.62, 1.12, 9.1, 11.6), base = (c: number, n = 3): Op[] => trio(c, 1.62, 1.12, 3.1, 6.2, n);
  // the corner wing of the south-west: its lower corners are cut off, the storey above stands on brackets
  const xw = -10.3, zf = 17.6, k = 1.7, lowp = [x0, 8, x0, zf - k, x0 + k, zf, xw - k, zf, xw, zf - k, xw, zs]; for (let i = 0; i < 5; i++) { const f = Face.from(lowp[i * 2]!, lowp[i * 2 + 1]!, lowp[i * 2 + 2]!, lowp[i * 2 + 3]!), c = f.len / 2, L = f.len < 3; wall(g, hi, f, L ? (i === 4 ? [] : [sq(c, 1.1, 3.1, 6.2)]) : base(c, 2), i === 4 ? [] : L ? [sq(c, 1.3, 9, 11.6)] : i === 0 ? trio(c, 1.7, 1.15, 9.1, 11.6, 3) : trio(c, 1.9, 1.35, 9, 11.6, 2), { top: S2, eave: false }); }
  { const f = Face.from(x0, zf, xw, zf), c = f.len / 2; g.use(VIC.cut); for (const [a, b, d] of [[x0, x0 + k, x0], [xw - k, xw, xw]] as const) facet(g, [a, 20, zf - 1], [a, S2 + 0.02, zf], [b, S2 + 0.02, zf], [d, S2 + 0.02, zf - k]); if (hi) { for (const [x, z] of [[x0 + 0.3, zf - 0.9], [x0 + 0.9, zf - 0.3], [xw - 0.3, zf - 0.9], [xw - 0.9, zf - 0.3]] as const) for (let i = 0; i < 3; i++) g.box(lerp(x, (x0 + xw) / 2, 0.012 * i), S2 - 0.25 - i * 0.5, lerp(z, zf - 2, 0.12 * i), 0.62 - i * 0.12, 0.5, 0.62 - i * 0.12); }
    peak(g, hi, f, 0, f.len, S2, 15.4, 21.6, 9, [rd(c - 1.95, 1.4, 14, 15.6, 0.45, { x: [0.9] }), rd(c, 1.4, 14, 16.2, 0.45, { x: [0.9] }), rd(c + 1.95, 1.4, 14, 15.6, 0.45, { x: [0.9] }), ...[-0.95, 0, 0.95].map((e) => sq(c + e, 0.42, 18.4, 19.5 - Math.abs(e) * 0.2, { x: [], r: 0.14 }))], true, -0.25); line(g, hi, f, [S2, 13.7]); const s = Face.from(x0, 8, x0, zf); wall(g, hi, s, [], [], { from: S2, gaps: [[1.1, 5.7]] }); const e = Face.from(xw, zf, xw, zs); wall(g, hi, e, [], [], { from: S2 }); }
  turret(g, hi, x0, zf, 0.62, 14.6, 19.6, 23.4); turret(g, hi, xw, zf, 0.52, 13.2, 17.4, 20.4);
  // south front: the recess with its gable over the porch, the gable of the south-east corner
  const re = Face.from(xw, zs, SX - SH, zs), RW = 6.4, rc = 8.8, gap = (c: number, w: number): [number, number] => [c - w / 2, c + w / 2]; wall(g, hi, re, [sq(2.2, 1.15, 3.1, 6.2)], [...trio(2.2, 1.45, 1.05, 9.3, 11.8, 2), ...trio(rc, 1.35, 1, 9.3, 11.2)], { gaps: [gap(rc, RW)] }); arched(g, hi, re, rc, RW, 21.4, 3.3); turret(g, hi, xw + 5.5, zs + 0.1, 0.55, 13, 18.6, 22); if (hi) { g.use(VIC.carved); sheet(g, re, rect(rc - 2.1, 11.5, rc + 2.1, 12.3), [], 0.04); }
  const se = Face.from(SX + SH, zs, x1, zs), sc = se.len / 2; wall(g, hi, se, base(sc, 3), three(sc), { eave: false }); peak(g, hi, se, 0.75, se.len - 0.75, E, 16.2, 22, 6, [op(sc, 3.6, 14.2 + 1.9, 17, { k: 0.5, n: 3, r: 0.75, plain: true, lite: true, sill: false })]); turret(g, hi, x1, zs, 0.62, 13.4, 19.2, 23.2);
  // the porch of the south front
  const py = 8.9, pf = Face.from(-5.8, 17.4, SX - SH + 0.1, 17.4), pw = Face.from(-5.8, zs, -5.8, 17.4), pc = pf.len / 2 + 0.1; { const l = arch(pc - 2.3, 1.55, pc + 2.3, 4.2, 2.3, hi ? 12 : 6); g.use(VIC.brown); sheet(g, pf, rect(0, 0, pf.len, py), [l]); g.quad(pw.p(0, 0), pw.p(pw.len, 0), pw.p(pw.len, py), pw.p(0, py)); g.use(VIC.cut); reveal(g, pf, l, 0, -1.4); g.cap(ringRect(-5.8, zs, SX - SH, 17.4), py - 0.35); g.box(-0.7, 0.77, 16, 10, 1.55, 2.7, 'y');
    g.use(CAMPUS.lead).quad(pf.p(pc - 2.6, 1.5, -2.3), pf.p(pc + 2.6, 1.5, -2.3), pf.p(pc + 2.6, 6.8, -2.3), pf.p(pc - 2.6, 6.8, -2.3)); g.use(CAMPUS.oak).quad(pf.p(pc - 1, 1.55, -2.2), pf.p(pc + 1, 1.55, -2.2), pf.p(pc + 1, 4.2, -2.2), pf.p(pc - 1, 4.2, -2.2));
    if (hi) { g.use(VIC.cut); for (const [a, b, d] of [[2.3, 2.75, 0.06], [2.75, 3.15, 0.14], [3.15, 3.5, 0.24]] as const) for (let i = 0; i < 14; i++) { const t0 = (i / 14) * Math.PI, t1 = ((i + 1) / 14) * Math.PI, P = (r: number, t: number, z: number) => pf.p(pc + Math.cos(t) * r, 4.2 + Math.sin(t) * r, z); g.quad(P(a, t0, d), P(b, t0, d), P(b, t1, d), P(a, t1, d)); g.quad(P(b, t0, d), P(b, t0, 0), P(b, t1, 0), P(b, t1, d)); g.quad(P(a, t0, 0), P(a, t0, d), P(a, t1, d), P(a, t1, 0)); } for (const s of [-1, 1]) slab(g, pf, pc + s * 2.9 - 0.6, 3.75, pc + s * 2.9 + 0.6, 4.2, 0, 0.3); g.use(VIC.carved); for (const s of [-1, 1]) sheet(g, pf, s < 0 ? [[0.5, 4.6], [1.35, 4.6], [1.7, 6.4], [2.6, 7.6], [0.5, 7.6]] : [[pf.len - 0.5, 4.6], [pf.len - 0.5, 7.6], [pc + 2.65, 7.6], [pc + 3.4, 6.4], [pc + 3.6, 4.6]], [], 0.03); }
    g.use(VIC.brown); for (const f of [pf, pw]) { const b = f.back(-0.4); g.quad(b.p(0, py - 0.4), b.p(b.len, py - 0.4), b.p(b.len, py), b.p(0, py)); g.quad(f.p(0, py), f.p(f.len, py), f.p(f.len, py, -0.4), f.p(0, py, -0.4)); } { const e = Face.from(SX - SH + 0.1, 17.4, SX - SH + 0.1, 17.1); g.quad(e.p(0, 0), e.p(e.len, 0), e.p(e.len, py), e.p(0, py)); }
    for (const f of [pf, pw]) line(g, hi, f, [py - 0.6], 0.24); if (hi) { steps(g, pf.sub(pc - 3.4, pc + 3.4), 0, 6.8, 0, 9, 0.172, 0.36, 0); g.use(M.steelDark); for (const u of [pc - 3.3, pc, pc + 3.3]) { const a = pf.p(u, 1.55 + 0.95, 0.2), b = pf.p(u, 0.95, 3.3); g.cylinder(a, b, 0.025, 0.025, 4, false); g.cylinder([b[0], 0, b[2]], b, 0.025, 0.025, 4, false); } } }
  south(g, hi);
  // east side: gable, tower with the porch, gable
  const e1 = Face.from(x1, zs, x1, 5.1), e2 = Face.from(x1, -3.4, x1, zn); for (const [f, i] of [[e1, 0], [e2, 1]] as const) { const c = f.len / 2 - (i ? -0.4 : 0.2); wall(g, hi, f, base(c), three(c), { gaps: [gap(c, 6.4)] }); arched(g, hi, f, c, 6.4, 22.2); } east(g, hi); turret(g, hi, x1, zn, 0.62, 13.4, 19.2, 23.2);
  // north side with a round bay
  const n1 = Face.from(x1, zn, 4.9, zn), n2 = Face.from(-5.7, zn, x0, zn); for (const f of [n1, n2]) { const c = f.len / 2; wall(g, hi, f, [...base(c - 3.2, 2), ...base(c + 3.2, 2)], [...three(c - 3.4), ...three(c + 3.4)], { gaps: [gap(c, 6.4)] }); arched(g, hi, f, c, 6.4, 22); }
  { const n = hi ? 9 : 5, p: number[] = []; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI; p.push(-0.4 + Math.cos(t) * 5.3, zn - Math.sin(t) * 5.3); } for (let i = 0; i < n; i++) { const f = Face.from(p[i * 2]!, p[i * 2 + 1]!, p[i * 2 + 2]!, p[i * 2 + 3]!), c = f.len / 2; wall(g, hi, f, i % 2 || !hi ? [sq(c, 1, 3.1, 6.2)] : [], i % 2 || !hi ? [sq(c, 1, 9.1, 11.6), rd(c, 1, 13.4, 14.4, 0.2)] : []); g.use(VIC.slate); facet(g, [-0.4, 10, zn + 3], [f.o[0], E, f.o[2]], [p[i * 2 + 2]!, E, p[i * 2 + 3]!], [-0.4, 21.5, zn + 1.5]); } }
  turret(g, hi, x0, zn, 0.62, 13.4, 19.2, 23.2);
  // west side: small gable, the bow with its balustrade below a wide gable, dormer
  const w1 = Face.from(x0, zn, x0, 8), at = (z: number): number => z - zn; wall(g, hi, w1, [...base(at(-11.5)), ...base(at(6.2), 1)], [...three(at(-11.5)), ...trio(at(6.2), 1.5, 1.1, 9.1, 11.6, 1)], { gaps: [gap(at(-11.5), 6), [at(-3.9), at(5.3)]] }); arched(g, hi, w1, at(-11.5), 6, 21.4); peak(g, hi, Face.from(x0 - 0.05, zn, x0 - 0.05, 8), at(-3.9), at(5.3), VN, 16.2, 22.6, 8, [...trio(at(0.7), 1.35, 0.8, 13.6, 15.4, 4, { k: 0.5, x: [], r: 0.3 }), sq(at(0.2), 0.45, 18.6, 19.8, { x: [], r: 0.16 }), sq(at(1.2), 0.45, 18.6, 19.8, { x: [], r: 0.16 })], true);
  { const d = Face.from(x0, 8, x0, zf); arched(g, hi, d, 3.4, 4.6, 20.4, 1.9, 0.14); const n = hi ? 8 : 4, p: number[] = []; for (let i = 0; i <= n; i++) { const t = lerp(-0.9, 0.9, i / n); p.push(x0 + 2.6 - Math.cos(t) * 5.6 * 1.02, 0.7 + Math.sin(t) * 4.9); } for (let i = 0; i < n; i++) { const f = Face.from(p[i * 2]!, p[i * 2 + 1]!, p[i * 2 + 2]!, p[i * 2 + 3]!), c = f.len / 2, win = !hi || i % 2 === 1; wall(g, hi, f, win ? [sq(c, 0.85, 3.1, 6.2, { r: 0.1 })] : [], win ? [sq(c, 0.85, 9.1, 11.6, { r: 0.1 })] : [], { top: S2, eave: false }); }
    const q = [...p]; g.use(VIC.cut); sweep(g, q, false, [[0, S2 - 0.25], [0.24, S2 - 0.05], [0.24, S2 + 0.2], [0, S2 + 0.2]], 0, false); g.cap(ccw(q), S2 + 0.15); sweep(g, q, false, [[0.1, S2 + 1], [0.2, S2 + 1], [0.2, S2 + 1.22], [-0.14, S2 + 1.22], [-0.14, S2 + 1], [0.1, S2 + 1]], 0, false); if (hi) for (let i = 0; i < n; i++) for (const t of [0.12, 0.37, 0.62, 0.87]) { const a = lerp(q[i * 2]!, q[i * 2 + 2]!, t), b = lerp(q[i * 2 + 1]!, q[i * 2 + 3]!, t); g.cylinder([a + 0.05, S2 + 0.2, b], [a + 0.05, S2 + 1, b], 0.1, 0.1, 5, false); } }
  // roof: slopes of slate to a flat top
  g.use(VIC.slate); hip(g, x0 + 0.75, zn + 0.75, x1 - 0.75, zs - 0.75, E + 0.8, 6.6, 0.5825); hip(g, x0, zs - 2, xw, zf - 0.6, E, 0.02, 0.9); if (hi) { g.use(VIC.cut); for (const [x, z, y] of [[-13, 2, 26.4], [-3, 6.5, 26.2], [9.5, -8.5, 26.4], [-9, -9.5, 26.4]] as const) { g.use(VIC.brown).box(x, (20 + y) / 2, z, 2.4, y - 20, 1.1, 'yY'); g.use(VIC.cut).box(x, y, z, 2.7, 0.5, 1.4); } }
  return g;
}

export const oldVic: LandmarkDef = {
  id: 'old-vic', name: 'Victoria College', blurb: 'Opened in 1892 for a college that moved here from Cobourg, in red-brown sandstone and buff limestone. Students call it Old Vic.',
  x: X, z: Z, yaw: 0, clear: [shift(ringRect(-24.5, -23, 26.5, 18.5), X, Z)], view: { x: 72, z: 292, yaw: -0.75 },
  build(): LandmarkBuild {
    const at = (r: number[]): number[] => shift(ccw(r), X, Z);
    return { geo: model(true), far: model(false), solid: [at(ringRect(-20.6, -16.6, 21.9, 14.9)), at(ringRect(-20.6, 14.9, -10.2, 17.8)), at(ringRect(-5.9, 14.9, -3.4, 17.5)), at(ringRect(1.8, 14.9, 12.8, 17.5)), at([-20.4, -3.2, -23.1, -1.6, -23.6, 0.7, -23.1, 3, -20.4, 4.6]), at([-5.9, -16.4, -4.4, -20.2, -0.4, -21.8, 3.6, -20.2, 5, -16.4])],
      lights: [{ pos: [-0.6, 5.2, 16], color: [1, 0.78, 0.5], intensity: 9, range: 9 }, { pos: [23.4, 5.4, 0.9], color: [1, 0.78, 0.5], intensity: 9, range: 9 }] };
  },
};
