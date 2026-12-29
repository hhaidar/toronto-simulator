/**
 * St. Peter's Church, Bathurst Street above Bloor, completed in 1925 after plans by J. P. Hynes for the Paulist Fathers: late Gothic in tawny, rock-faced stone. The front looks east:
 * one broad square tower without a spire, a great window in it, and before it a low porch with three doors; lower stair houses lean against its sides, behind lies a wide nave under a single grey roof.
 * Plan from OpenStreetMap, the tower and the porch after photographs; the height of the tower, the sides behind the trees and the back are a guess (docs/credits/north-annex.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { CH, buttress, coping, cross, door, facet, gabled, pierced, plinth, slope, win, type Dress, type Win } from './church-kit.ts';
import { Face, beam, clean, lookFrom, rect, ringRect, sheet, slab } from './kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -1810, OZ = -2746, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
const STONE = CH.tawny, TRIM = CH.stone, T: Dress = { wall: STONE, trim: TRIM, roof: CH.slate, metal: CH.iron };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.95, label: 0.2, bars: 3, depth: 0.36, ...o });
const course = (g: Geo, f: Face, u0: number, u1: number, v: number, h = 0.26, d = 0.14): void => { g.use(TRIM); slab(g, f, u0, v, u1, v + h, 0, d); };

/** Tower from TX0 to TX1 and Z0 to Z1; the porch stands before it up to PX. */
const TX1 = -1785, TX0 = -1794.1, Z0 = -2750.9, Z1 = -2741.8, ZM = (Z0 + Z1) / 2, PX = -1781.9, TOP = 23.6;
function tower(g: Geo, hi: boolean): void {
  for (const f of Face.ring(RR(TX0, Z0, TX1, Z1))) {
    const L = f.len, c = L / 2, e = f.nx > 0.5, back = f.nx < -0.5, lo = back ? 9 : 0; pierced(g, f, hi, T, rect(0, lo, L, TOP), [...[-1.15, 0, 1.15].map((o) => light(c + o, 0.72, 18.9, o ? 20.9 : 21.4, { fill: 'louvres', label: 0.16, depth: 0.4, sill: false, bars: 0 })), ...(e ? [light(c, 4.3, 7.9, 12.3, { lights: 4, head: 'foils', bars: 4, label: 0.4, depth: 0.7, k: 0.9, glass: CH.blue })] : back ? [] : [light(c, 0.6, 12.6, 15.4, { bars: 0 })])]);
    if (hi) { course(g, f, 0, L, 18.1, 0.35, 0.2); course(g, f, 0, L, 22.35, 0.24, 0.12); course(g, f, 0, L, TOP - 0.1, 0.3, 0.22); if (e) { course(g, f, 1.4, L - 1.4, 7.55, 0.3, 0.2); course(g, f, 1.4, L - 1.4, 17.2, 0.2, 0.1); } if (!back) plinth(g, f, 0, L, 1.1, TRIM, 0.15); }
    // two buttresses on every wall, drawn in at three weathered set-offs
    for (const u of [0.05, L - 1.45]) buttress(g, f, u, u + 1.4, lo, hi ? [{ y: 6.6, p: 1.05, slope: 0.7 }, { y: 12.8, p: 0.78, slope: 0.7 }, { y: 17.8, p: 0.52, slope: 0.6 }, { y: 21.6, p: 0.3, slope: 0.6 }] : [{ y: 6.6, p: 0.8 }, { y: 21.6, p: 0.4 }], T, hi);
    // parapet: higher in the middle, little gabled blocks at the corners
    const t = 0.45, y = hi ? TOP + 0.2 : TOP, up = (a: number, b: number, h: number): void => { g.use(STONE); slab(g, f, a, y, b, TOP + h, -t, 0, 'tb'); g.quad(f.p(b, y, -t), f.p(a, y, -t), f.p(a, TOP + h, -t), f.p(b, TOP + h, -t)); g.use(TRIM); slab(g, f, a - 0.06, TOP + h, b + 0.06, TOP + h + 0.16, -t - 0.06, 0.08); }; up(0, L, 1); if (hi) { up(c - 1.7, c + 1.7, 1.55); up(c - 0.75, c + 0.75, 2); }
    if (hi) for (const u of [0, L - 1.3]) { g.use(STONE); slab(g, f, u, TOP + 1.1, u + 1.3, TOP + 1.75, -1.3, 0.12, 'b'); g.use(TRIM); g.face3(f.p(u, TOP + 1.75, 0.12), f.p(u + 1.3, TOP + 1.75, 0.12), f.p(u + 0.65, TOP + 2.35, 0.12)); }
  }
  if (hi) for (const [x, z] of [[TX0, Z0], [TX0, Z1], [TX1, Z0], [TX1, Z1]] as const) { const sx = x === TX0 ? 1 : -1, sz = z === Z0 ? 1 : -1, c = P(x + sx * 0.6, 0, z + sz * 0.6); g.use(TRIM); g.lathe(c[0], c[2], [[0.92, TOP + 1.7], [0, TOP + 2.75]], 4); }
  g.use(CH.soot); g.cap(RR(TX0 + 0.2, Z0 + 0.2, TX1 - 0.2, Z1 - 0.2), TOP + 0.3); cross(g, F(TX1, Z1, TX1, Z0), (Z1 - Z0) / 2, hi ? TOP + 2.1 : TOP + 1.1, -0.2, hi ? 2.6 : 3.6, TRIM, { t: 0.3, celtic: hi });
}
/** Porch with three doors under a stepped pediment edged with copper. */
function porch(g: Geo, hi: boolean): void {
  const f = F(PX, Z1, PX, Z0), L = f.len, m = L / 2, SILL = 0.64, D = 2.62, H = 5.3, out: V2[] = [[0, 0], [L, 0], [L, H], [m + 2.9, H], [m + 2.9, H + 0.55], [m + 1.5, H + 0.55], [m, H + 1.75], [m - 1.5, H + 0.55], [m - 2.9, H + 0.55], [m - 2.9, H], [0, H]];
  pierced(g, f, hi, T, out, [-1, 0, 1].map((i) => door(m + i * D, 1.62, 2.75, { k: 0.9, sill: SILL, orders: 1, head: 'glass', label: 0.2, tread: 0.36, panes: false })));
  const line = out.slice(2); if (hi) for (let i = 0; i + 1 < line.length; i++) { const a = line[i]!, b = line[i + 1]!; g.use(CH.copper); if (a[0] === b[0]) continue; beam(g, f.p(a[0], a[1] + 0.06, -0.2), f.p(b[0], b[1] + 0.06, -0.2), 0.6, 0.14, [0.001, 1, 0]); }
  g.use(CH.lead); g.cap(RR(TX1, Z0, PX, Z1), H - 0.1); g.use(STONE); for (const s of [F(TX1, Z1, PX, Z1), F(PX, Z0, TX1, Z0)]) { pierced(g, s, hi, T, rect(0, 0, s.len, H), [light(s.len / 2 + 0.1, 0.6, 2.2, 3.4, { bars: 1 })]); if (hi) { g.use(CH.copper); slab(g, s, 0, H, s.len, H + 0.14, -0.4, 0.08, 'l'); plinth(g, s, 0, s.len, 0.9, TRIM, 0.12); } }
  if (hi) g.use(STONE), g.quad(f.p(L, H - 0.1, -0.45), f.p(0, H - 0.1, -0.45), f.p(0, H, -0.45), f.p(L, H, -0.45)), sheet(g, f.back(-0.4), out.slice(2).map(([u, v]): V2 => [L - u, v]).reverse(), []);
  if (hi) for (const u of [0.02, L - 0.62]) buttress(g, f, u, u + 0.6, 0, [{ y: 2.6, p: 0.6, slope: 0.4 }, { y: 4.4, p: 0.35, slope: 0.5 }], T, hi); cross(g, f, m, H + 1.75, -0.2, 0.95, TRIM, { t: 0.14 });
  if (!hi) return; course(g, f, 0.65, L - 0.65, 4.72, 0.16, 0.1); for (const u of [m - D / 2, m + D / 2]) { const p = f.p(u, 0, 0.3); g.use(CH.iron); g.box(p[0], 3.38, p[2], 0.3, 0.06, 0.3); g.box(p[0], 2.88, p[2], 0.26, 0.05, 0.26); g.box(p[0] - 0.15, 3.44, p[2], 0.35, 0.05, 0.05); g.use(CH.amber); g.box(p[0], 3.13, p[2], 0.22, 0.45, 0.22, 'yY'); }
}
/** Stair houses at both sides of the tower: the parapet slides down from it, a side door in each. */
function stairs(g: Geo, hi: boolean): void {
  const X = -1789.15, B = -1794.2; for (const s of [1, -1]) {
    const zo = s > 0 ? -2736.4 : -2756.2, zi = s > 0 ? Z1 : Z0, f = s > 0 ? F(X, zo, X, zi) : F(X, zi, X, zo), L = f.len, U = (u: number): number => (s > 0 ? u : L - u), o: V2[] = [[0, 0], [L, 0], ...((s > 0 ? [[L, 10.8], [1.3, 7.3], [0, 7.3]] : [[L, 7.3], [L - 1.3, 7.3], [0, 10.8]]) as V2[])];
    pierced(g, f, hi, T, o, [door(U(2.5), 1.15, 2.65, { k: 0.95, sill: 0.48, orders: 1, head: 'oak', label: 0.18, panes: false }), light(U(2.5), 0.5, 5, 6.5, { bars: 0 }), light(U(3.9), 0.5, 5.6, 7.4, { bars: 0 }), light(U(1.1), 0.5, 4.4, 5.7, { bars: 0 })]); if (hi) { course(g, f, 0, L, 4.15, 0.2, 0.12); }
    g.use(TRIM); beam(g, f.p(U(1.3), 7.38, -0.2), f.p(U(L), 10.88, -0.2), 0.6, 0.2, [0.001, 1, 0]); slab(g, f, Math.min(U(-0.1), U(1.3)), 7.3, Math.max(U(-0.1), U(1.3)), 7.48, -0.5, 0.1); g.use(CH.slate); { const a = f.p(U(0), 7.2, -0.4), b = f.p(U(1.3), 7.2, -0.4), c = f.p(U(L), 10.7, -0.4), w = (p: V3): V3 => [B - OX, p[1], p[2]]; facet(g, null, a, b, w(b), w(a)); facet(g, null, b, c, w(c), w(b)); }
    const q = s > 0 ? F(B, zo, X, zo) : F(X, zo, B, zo); pierced(g, q, hi, T, rect(0, 0, q.len, 7.3), [light(q.len / 2, 0.8, 2.4, 4.6)]); if (hi) buttress(g, f, U(0.35) - 0.35, U(0.35) + 0.35, 0, [{ y: 3.6, p: 0.6, slope: 0.5 }, { y: 6.2, p: 0.35, slope: 0.5 }], T, hi); if (hi) { g.use(CH.copper); const p = f.p(U(L - 0.25), 0, 0.12); g.cylinder([p[0], 0.15, p[2]], [p[0], 10, p[2]], 0.06, 0.06, 5, false); }
  }
}
/** The wide nave with its one roof, the two arms across its western end, low rooms round them, a chimney. */
function nave(g: Geo, hi: boolean): void {
  const X1 = -1794.05, X0 = -1843.9, ZN = -2755.9, ZS = -2736.2, m = (ZN + ZS) / 2, EV = 7.2, RIDGE = 17.2, o = 0.4, k = (RIDGE - EV) / (ZS - m), y = EV - o * k; slope(g, hi, P(X0, y, ZS + o), P(X1, y, ZS + o), P(X1, RIDGE, m), P(X0, RIDGE, m), CH.slate, { gutter: CH.copper }); slope(g, hi, P(X1, y, ZN - o), P(X0, y, ZN - o), P(X0, RIDGE, m), P(X1, RIDGE, m), CH.slate, { gutter: CH.copper });
  for (const f of [F(X1, ZS, X1, ZN), F(X0, ZN, X0, ZS)]) { const w = f.nx < 0; pierced(g, f, hi, T, gabled(0, f.len, 0, EV, RIDGE), w ? [light(f.len / 2, 3, 8.4, 11.4, { lights: 3 })] : []); coping(g, f, -0.45, EV - 0.4, f.len / 2, RIDGE + 0.16, f.len + 0.45, TRIM, { w: 0.6, t: 0.26, caps: false }); }
  for (const s of [1, -1]) {
    const z = s > 0 ? ZS : ZN, f = s > 0 ? F(-1817.7, z, -1794.2, z) : F(-1794.2, z, -1817.7, z), n = 5, w = f.len / n; pierced(g, f, hi, T, rect(0, 0, f.len, EV), Array.from({ length: n }, (_, i) => light((i + 0.5) * w, 2.1, 2.3, 4.2, { lights: 2, glass: i % 2 ? CH.amber : CH.blue, label: 0.22 }))); if (hi) for (let i = 0; i <= n; i++) { const u = Math.min(f.len - 0.4, Math.max(0.4, i * w)); buttress(g, f, u - 0.4, u + 0.4, 0, [{ y: 3.4, p: 0.95, slope: 0.6 }, { y: 5.9, p: 0.55, slope: 0.7 }], T, hi); } if (hi) { plinth(g, f, 0, f.len, 0.9, TRIM, 0.13); course(g, f, 0, f.len, 1.95, 0.2, 0.1); }
    { const q = s > 0 ? F(X0, z, -1817.7, z) : F(-1817.7, z, X0, z); g.use(STONE); sheet(g, q, rect(0, 4, q.len, EV)); }
    // arm across, gable to the north and south
    const x0 = -1833, x1 = -1827.8, zo = s > 0 ? -2728.1 : -2763.1, q = s > 0 ? F(x0, zo, x1, zo) : F(x1, zo, x0, zo), E = 8.4, H = 11.9, xm = (x0 + x1) / 2, zi = m + s * 3; pierced(g, q, hi, T, gabled(0, q.len, 0, E, H), [light(q.len / 2, 2, 3, 6.4, { lights: 2, label: 0.24 })]); if (hi) coping(g, q, -0.2, E - 0.15, q.len / 2, H + 0.14, q.len + 0.2, TRIM, { w: 0.5, t: 0.22, caps: false }); g.use(STONE); for (const a of s > 0 ? [F(x1, zo, x1, ZS - 2), F(x0, ZS - 2, x0, zo)] : [F(x1, ZN + 2, x1, zo), F(x0, zo, x0, ZN + 2)]) sheet(g, a, rect(0, 0, a.len, E)); const e = 0.2; slope(g, hi, ...(s > 0 ? [P(x1 + e, E - e, zo - 0.2), P(x1 + e, E - e, zi), P(xm, H, zi), P(xm, H, zo - 0.2)] as const : [P(x1 + e, E - e, zi), P(x1 + e, E - e, zo + 0.2), P(xm, H, zo + 0.2), P(xm, H, zi)] as const), CH.slate); slope(g, hi, ...(s > 0 ? [P(x0 - e, E - e, zi), P(x0 - e, E - e, zo - 0.2), P(xm, H, zo - 0.2), P(xm, H, zi)] as const : [P(x0 - e, E - e, zo + 0.2), P(x0 - e, E - e, zi), P(xm, H, zi), P(xm, H, zo + 0.2)] as const), CH.slate);
    if (hi) for (const u of [0.35, q.len - 0.35]) buttress(g, q, u - 0.35, u + 0.35, 0, [{ y: 4, p: 0.7, slope: 0.5 }, { y: 7, p: 0.4, slope: 0.6 }], T, true);
    // low rooms on both sides of the arm
    for (const [a, b] of [[-1827.8, -1817.7], [-1844, -1833]] as const) { const zz = s > 0 ? -2732.2 : -2758.9, r = s > 0 ? RR(a, ZS - 0.5, b, zz) : RR(a, zz, b, ZN + 0.5); g.use(STONE); g.extrude(r, 0, 4.4, { bottom: false, topMat: CH.soot }); if (hi) for (const h of Face.ring(r)) { if (h.nz * s < -0.5) continue; course(g, h, 0, h.len, 4.25, 0.25, 0.1); if (h.len < 5) continue; const c = Math.round(h.len / 3); for (let i = 0; i < c; i++) { const u = ((i + 0.5) * h.len) / c; g.use(TRIM); slab(g, h, u - 0.65, 1.35, u + 0.65, 3.35, 0, 0.05); g.use(CH.blue); sheet(g, h, rect(u - 0.5, 1.5, u + 0.5, 3.2), [], 0.075); } } }
  }
  { const c = P(-1843.2, 0, -2741.4); g.use(STONE); g.box(c[0], 8.8, c[2], 1.6, 17.6, 1.3, 'y'); g.use(TRIM); g.box(c[0], 17.7, c[2], 1.85, 0.3, 1.55); }
}
function build(hi: boolean): Geo { const g = new Geo(); tower(g, hi); porch(g, hi); stairs(g, hi); nave(g, hi); return clean(g); }

export const stPeters: LandmarkDef = {
  id: 'st-peters', name: "St. Peter's Church", blurb: 'The Paulist Fathers looked after this Catholic parish for a hundred years, from 1914 on. Their stone church was finished in 1925; the tower never got a spire.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-1845, -2759, -1780.5, -2733)], view: lookFrom(-1744.5, -2727, -1784, -2745),
  build() {
    const f = F(PX, Z1, PX, Z0), lights: PropLight[] = [-1.31, 1.31].map((o) => ({ pos: f.p(f.len / 2 + o, 3.1, 0.8), color: [1, 0.8, 0.55], intensity: 11, range: 8 }));
    return { geo: build(true), far: build(false), lights, solid: [RR(TX0, Z0, PX, Z1), RR(-1843.9, -2756, -1789.2, -2736.3), RR(-1844, -2758.9, -1817.7, -2732.2), RR(-1833, -2763.1, -1827.8, -2728.1)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) };
  },
};
