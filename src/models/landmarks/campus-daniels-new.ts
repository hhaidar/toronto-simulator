/**
 * The addition of 2017 on the north side of 1 Spadina Crescent: a wide wall of glass towards the avenue, sides of thin concrete panels that stand like shingles with dark
 * slots between them, a crest that dips and rises, two pointed skylights over the studio, and a dark block with a planted roof in the old court. Local metres as in campus-daniels-old.ts.
 */
import type { Geo, V3 } from '../../core/geo.ts';
import { rng } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { facet } from './church-kit.ts';
import { Face, lerp, ringRect, slab, sweep } from './kit.ts';
import { litGlass } from './mats.ts';

export const NEW = {
  panel: defineMaterial('daniels.panel', { color: [0.565, 0.56, 0.55], rough: 0.84, tex: 'concrete', texSize: 5 }),
  black: defineMaterial('daniels.black', { color: [0.075, 0.08, 0.088], rough: 0.5, metal: 0.55 }),
  roof: defineMaterial('daniels.zinc', { color: [0.42, 0.44, 0.46], rough: 0.55, metal: 0.45 }),
  white: defineMaterial('daniels.white', { color: [0.83, 0.83, 0.81], rough: 0.7 }),
  sedum: defineMaterial('daniels.sedum', { color: [0.33, 0.36, 0.17], rough: 0.95, tex: 'grass', texSize: 2.4 }),
  frit: defineMaterial('daniels.fin', { color: [0.3, 0.32, 0.34], rough: 0.4, metal: 0.7 }),
} as const;

const XW = -27, XE = 29.3, ZN = -38.6, ZS = -18.2;
/** Height of the crest along a side, from its north corner (0) to the fold (1), and along the north front from the west to the east. */
const side = (t: number): number => (t < 0.42 ? lerp(15.3, 13.9, t / 0.42) : lerp(13.9, 14.7, (t - 0.42) / 0.58));
const front = (t: number): number => { const e = Math.abs(t - 0.5) * 2; return e < 0.55 ? lerp(14.5, 13.9, e / 0.55) : lerp(13.9, 15.3, (e - 0.55) / 0.45); };

/** Side towards the crescent: five leaves of panels, then fins before glass. `f` runs in ring order; `flip` = its first end is the south one. */
function leaves(g: Geo, hi: boolean, f: Face, flip: boolean): void {
  const L = f.len, rnd = rng(flip ? 921 : 922), U = (t: number): number => (flip ? L - t : t), top = (t: number): number => side(t / L), P = 16.6, n = 5, w = P / n;
  const q = (t0: number, v0: number, t1: number, v1a: number, v1b: number, d0: number, d1: number): void => { const a = f.p(U(t0), v0, d0), b = f.p(U(t1), v0, d1), c = f.p(U(t1), v1b, d1), e = f.p(U(t0), v1a, d0); if (flip) g.quad(b, a, e, c); else g.quad(a, b, c, e); };
  g.use(NEW.black); q(0, 0, L, 1.1, 1.1, 0, 0); g.use(litGlass(rnd())); for (let k = 0; k < n; k++) { g.use(litGlass(rnd())); q(k * w + w - 0.45, 1.1, (k + 1) * w, top(k * w + w), top((k + 1) * w), 0, 0); }
  for (let k = 0; k < n; k++) { // every leaf leans out a little to the south, every storey a hand further than the one below
    const a = k * w, b = a + w - 0.42; for (let r = 0; r < 3; r++) { const v0 = [0.9, 5.4, 9.2][r]!, v1 = [5.35, 9.15, 0][r]!, z = 0.1 + r * 0.05, y0 = v1 || top(a), y1 = v1 || top(b); g.use(NEW.panel); q(a, v0, b, y0, y1, z, z + 0.22);
      if (!hi) continue; const o = f.p(U((a + b) / 2), v0 + 0.6, 0); for (const [t, d, y] of [[b, z + 0.22, y1], [a, z, y0]] as const) facet(g, o, f.p(U(t), v0, d), f.p(U(t), v0, 0), f.p(U(t), y, 0), f.p(U(t), y, d)); g.use(NEW.black); facet(g, o, f.p(U(a), v0, z), f.p(U(b), v0, z + 0.22), f.p(U(b), v0, 0), f.p(U(a), v0, 0));
      const m = 5; for (let s = 1; s < m; s++) { const t = lerp(a, b, s / m), d = z + 0.22 * (s / m) + 0.006; g.use(NEW.black); q(t - 0.012, v0, t + 0.012, v1 || top(t), v1 || top(t), d, d); } } }
  // the glass with its fins, up to the fold
  const cells = 3; for (let k = 0; k < cells; k++) for (const [v0, v1] of [[1.1, 5.3], [5.3, 9.2], [9.2, 0]] as const) { const a = lerp(P, L, k / cells), b = lerp(P, L, (k + 1) / cells); g.use(litGlass(rnd())); q(a, v0, b, v1 || top(a), v1 || top(b), 0, 0); }
  if (hi) { for (let t = P + 0.2; t < L; t += 0.42) { g.use(Math.round(t / 0.42) % 3 ? NEW.panel : NEW.black); slab(g, f, U(t) - 0.05, 1.1, U(t) + 0.05, top(t) - 0.1, 0, 0.3, 'tb'); } g.use(NEW.black); for (const v of [1.1, 5.3, 9.2]) slab(g, f, Math.min(U(P), U(L)), v - 0.12, Math.max(U(P), U(L)), v + 0.12, 0, 0.12, 'lr'); }
  // dark edge along the crest
  g.use(NEW.black); const K = [0, 0.42, 1]; for (let i = 0; i < 2; i++) { const a = K[i]! * L, b = K[i + 1]! * L, ya = top(a), yb = top(b); for (const [d0, v0, d1, v1] of [[0.5, -0.08, 0.5, 0.24], [0.5, 0.24, -0.4, 0.24], [0, -0.1, 0.5, -0.08]] as const) { const A = f.p(U(a), ya + v0, d0), B = f.p(U(b), yb + v0, d0), C = f.p(U(b), yb + v1, d1), D = f.p(U(a), ya + v1, d1); if (flip) g.quad(B, A, D, C); else g.quad(A, B, C, D); } }
}
/** Wall of black and grey fins between the new crest and the old roof, on a slanting line. */
function fold(g: Geo, hi: boolean, f: Face, a: number, b: number, foot: (t: number) => number): void {
  g.use(NEW.black); const n = hi ? 16 : 3; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, u0 = t0 * f.len, u1 = t1 * f.len; g.quad(f.p(u0, foot(t0)), f.p(u1, foot(t1)), f.p(u1, lerp(a, b, t1)), f.p(u0, lerp(a, b, t0))); }
  const k = f.back(-0.3); g.quad(k.p(0, 9), k.p(k.len, 9), k.p(k.len, a), k.p(0, b)); g.quad(f.p(0, a), f.p(f.len, b), f.p(f.len, b, -0.3), f.p(0, a, -0.3)); for (const [u, y] of [[0, a], [f.len, b]] as const) facet(g, f.p(f.len / 2, 12, -0.15), f.p(u, Math.min(foot(u / f.len), y), 0), f.p(u, y, 0), f.p(u, y, -0.3), f.p(u, Math.min(foot(u / f.len), y), -0.3)); if (!hi) return; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; g.use(i % 2 ? NEW.black : NEW.panel); slab(g, f, t * f.len - 0.06, foot(t) - 0.2, t * f.len + 0.06, lerp(a, b, t) - 0.05, 0, 0.32, 'tb'); }
}

export function addition(g: Geo, hi: boolean): void {
  const N = Face.from(XE, ZN, XW, ZN), W = Face.from(XW, ZN, XW, ZS), E = Face.from(XE, ZS, XE, ZN), rnd = rng(931); leaves(g, hi, W, false); leaves(g, hi, E, true);
  g.use(NEW.black); for (const x of [XE, XW]) g.box(x + (x > 0 ? 0.16 : -0.16), 7.79, ZN - 0.16, 0.8, 15.58, 0.8, 'y');
  // the glass wall to the north: three storeys, the studio on top as high as two; `front` counts from the west, the face runs from the east
  const L = N.len, m = hi ? 40 : 10, top = (u: number): number => front(1 - u / L); for (let i = 0; i < m; i++) { const a = (i * L) / m, b = ((i + 1) * L) / m; for (const [v0, v1] of [[0.5, 4.1], [4.6, 7.9], [8.4, 0]] as const) { g.use(litGlass(rnd() * 0.75)); g.quad(N.p(a, v0), N.p(b, v0), N.p(b, v1 || top(b)), N.p(a, v1 || top(a))); } if (hi) { g.use(NEW.frit); slab(g, N, a - 0.03, 0.5, a + 0.03, Math.min(top(a), top(b)) - 0.02, 0, 0.32, 'tb'); } }
  g.use(NEW.black); for (const [v0, v1] of [[0, 0.5], [4.1, 4.6], [7.9, 8.4]] as const) slab(g, N, 0, v0, L, v1, 0, 0.1, 'lr'); if (hi) for (const v of [11.1]) slab(g, N, 0, v - 0.05, L, v + 0.05, 0, 0.08, 'lr');
  const K = [0, 0.225, 0.5, 0.775, 1]; for (let i = 0; i < 4; i++) { const a = K[i]! * L, b = K[i + 1]! * L, ya = top(a), yb = top(b); g.quad(N.p(a, ya - 0.12, 0.55), N.p(b, yb - 0.12, 0.55), N.p(b, yb + 0.28, 0.55), N.p(a, ya + 0.28, 0.55)); g.quad(N.p(a, ya + 0.28, 0.55), N.p(b, yb + 0.28, 0.55), N.p(b, yb + 0.28, -0.5), N.p(a, ya + 0.28, -0.5)); g.quad(N.p(a, ya - 0.12, 0), N.p(b, yb - 0.12, 0), N.p(b, yb - 0.12, 0.55), N.p(a, ya - 0.12, 0.55)); }
  // the roof of grey metal: from the crests down to a line across the middle
  const zm = -28.5, zs = -15.6, ym = 13.4; g.use(NEW.roof); const nx = [XW, lerp(XW, XE, 0.225), lerp(XW, XE, 0.5), lerp(XW, XE, 0.775), XE], hN = nx.map((_, i) => front(i / 4 === 0.25 ? 0.225 : i / 4 === 0.75 ? 0.775 : i / 4) + 0.2), hM = [side(0.42) + 0.15, ym, ym + 0.3, ym, side(0.42) + 0.15], hS = [side(1) + 0.1, 14, 14, 14, side(1) + 0.1];
  for (let i = 0; i < 4; i++) { const a = nx[i]!, b = nx[i + 1]!; for (const [z0, z1, p, q] of [[ZN, zm, hN, hM], [zm, zs, hM, hS]] as const) facet(g, null, [a, p[i]!, z0], [a, q[i]!, z1], [b, q[i + 1]!, z1], [b, p[i + 1]!, z0]); }
  // two skylights, each of two sharp waves: glass to the north, a white slope, a black outer wall
  for (const s of [-1, 1]) { const c = 1.15, x0 = c + s * 5.6, x1 = c + s * 17.6; for (const z of [-37.4, -29.4]) { const z1 = z + 7.2, lo = 13.7, up = 18.2, a: V3 = [x0, lo, z], b: V3 = [x1, lo, z], t: V3 = [x1, up, z], A: V3 = [x0, lo, z1], B: V3 = [x1, lo, z1], T: V3 = [x1, up - 1.2, z1], mid: V3 = [(x0 + x1) / 2, 14, z + 3.6];
    g.use(litGlass(0.35)); facet(g, mid, a, b, t); g.use(NEW.white); facet(g, mid, a, t, T, A); g.use(NEW.black); facet(g, mid, b, B, T, t); facet(g, mid, A, B, T); if (hi) for (let k = 1; k < 7; k++) { const x = lerp(x0, x1, k / 7), y = lerp(lo, up, k / 7); g.use(NEW.black).box(x, (lo + y) / 2, z - 0.04, 0.07, y - lo, 0.1, 'yY'); } } }
  if (hi) { g.use(NEW.black); for (let i = 0; i <= 40; i++) { const x = 8.2 + (i * 12.4) / 40; g.box(x, 16.1, -18.4, 0.08, 4, 0.14, 'yY'); } g.box(14.4, 18.1, -18.4, 12.5, 0.14, 0.2); }
  // dark block in the old court, its roof planted between white strips
  const X0 = -20.9, X1 = 17.6, Z0 = -16.8, Z1 = 4.6, H = 17.6, r = ringRect(X0, Z0, X1, Z1); g.use(NEW.black); for (const f of Face.ring(r)) { g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, H), f.p(0, H)); if (hi) for (let u = 1.6; u < f.len; u += 1.6) slab(g, f, u - 0.03, 9, u + 0.03, H, 0, 0.05, 'tb'); }
  sweep(g, r, true, [[0, H], [0.12, H], [0.12, H + 0.45], [-0.3, H + 0.45], [-0.3, H]], 0, false); g.use(NEW.white).cap(ringRect(X0 + 0.3, Z0 + 0.3, X1 - 0.3, Z1 - 0.3), H + 0.05); g.use(NEW.sedum); const st = 4; for (let i = 0; i < st; i++) { const a = lerp(X0 + 1.4, X1 - 1.4, i / st) + 0.5, b = lerp(X0 + 1.4, X1 - 1.4, (i + 1) / st) - 0.5; g.box((a + b) / 2, H + 0.13, (Z0 + Z1) / 2, b - a, 0.2, Z1 - Z0 - 3.2, 'y'); }
  g.use(NEW.black); for (const [a, b, c, d, h] of [[X1, -15.6, 21, 6.6, 12.6], [-21.2, 4.6, 21, 7, 12.6]] as const) { const q = ringRect(a, b, c, d); g.cap(q, h); for (const f of Face.ring(q)) g.quad(f.p(0, 9), f.p(f.len, 9), f.p(f.len, h), f.p(0, h)); }
  // the folds between new and old, the doors below them
  fold(g, hi, Face.from(27, -9.5, 30.4, -16.7), 17.5, 17.9, (t) => (t < 0.85 ? lerp(17.2, 9.2, Math.min(1, t / 0.85)) - 0.2 : 0)); fold(g, hi, Face.from(-28.9, -16.6, -27.4, -11), 16.8, 14.6, (t) => (t < 0.18 ? 0 : lerp(11.4, 16, (t - 0.18) / 0.82) - 0.3));
  for (const [x, z, x2, z2, y, y2] of [[30.4, -16.7, XE - 1.4, ZS, 17.9, 14.8], [XW + 1.4, ZS, -28.9, -16.6, 14.8, 16.8]] as const) { const f = Face.from(x, z, x2, z2); g.use(NEW.black); g.quad(f.p(0, 0), f.p(f.len, 0), f.p(f.len, y2), f.p(0, y)); const b = f.back(-0.25); g.quad(b.p(0, 9), b.p(b.len, 9), b.p(b.len, y), b.p(0, y2)); }
  g.use(NEW.panel); for (const s of [-1, 1]) { const x = s > 0 ? 31.3 : -29.6, z = -18.6; g.box(x, 3.22, z - 0.1, 4, 0.35, 3.8); if (hi) for (const e of [-1.7, 1.7]) g.box(x + e, 1.6, z - 1.7, 0.3, 2.95, 0.4, 'yY'); }
}
