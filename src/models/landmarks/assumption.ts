/**
 * Former Ukrainian Catholic Church of the Assumption on Bathurst Street: an old brick hall with a gable, before which the parish set three towers of brick, glass and metal under many-sided golden
 * caps. The towers are measured from one photograph of 2026, scaled to the outline in OpenStreetMap; the hall has the City's survey of 2026; its side windows and the back are a guess
 * (docs/credits/churches-west.md).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { CH, coping, facet, oct, pierced, slope, win, type Dress, type Win } from './church-kit.ts';
import { Face, clean, lookFrom, rect, ringRect, sheet, slab } from './kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = -1790, OZ = -896, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
const RED = CH.red, GOLD = CH.honeystone, T: Dress = { wall: RED, trim: CH.stone, roof: CH.slate, metal: CH.iron };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.5, label: 0.1, bars: 2, depth: 0.25, ...o });

/** One of the three towers: `u` = its left side seen from the street, `w` wide, brick up to `y`, window from v0 to v1, cap `a` in half-width. */
const XF = -1775.2, ZA = -890.6;
function tower(g: Geo, hi: boolean, u: number, w: number, y: number, v0: number, v1: number, a: number, mid: boolean): void {
  const z1 = ZA - u, z0 = z1 - w, x0 = XF - w, p = mid ? 1.05 : 0.92; for (const f of Face.ring(RR(x0, z0, XF, z1))) {
    const e = f.nx > 0.5, back = f.nx < -0.5, d = 0.3; if (back) { g.use(RED); sheet(g, f, rect(0, 8, w, y)); continue; } const q = f.sub(0, w, 0, -d); // two piers of brick, between them glass, metal above, stone or a door below
    for (const [b, c] of [[0, p], [w - p, w]] as const) { g.use(RED); slab(g, f, b, 0, c, y, -d, 0, 'b'); if (hi) { const m = (b + c) / 2, t = 0.13; g.use(RED); for (const [k0, k1] of [[b, m - 0.17], [m + 0.17, c]] as const) slab(g, f, k0, 0, k1, y, 0, t, 'bt'); slab(g, f, b, y - 0.75, c, y, 0, t, 't'); g.use(CH.plum); for (const [s, h] of [[0.17, 0.75], [0.1, 0.62]] as const) sheet(g, f, rect(m - s, y - h - 0.14, m + s, y - h), [], 0.05 + s * 0.3); } }
    const b = p, c = w - p, m = w / 2; g.use(mid ? CH.iron : CH.lead); slab(g, q, b, v1, c, y + 0.2, 0, 0.12, 'tlr'); if (mid && hi) { g.use(CH.blue); sheet(g, q, rect(m - 0.24, v1, m + 0.24, v1 + 0.55), [], 0.13); } g.use(CH.blue); sheet(g, q, rect(b, v0, c, v1)); if (hi) { g.use(CH.soot); const t = 0.045; for (const k of mid ? [b + t, m, c - t] : [b + t, c - t]) slab(g, q, k - t, v0, k + t, v1, 0, 0.08, 'tb'); for (const v of [v0 + t, v0 + (v1 - v0) * 0.5, v0 + (v1 - v0) * 0.61]) slab(g, q, b, v - t, c, v + t, 0, 0.08, 'lr'); }
    if (mid && e) { g.use(RED); slab(g, q, b, 4.05, c, v0, 0, 0.14, 'lr'); sheet(g, f.sub(0, w, 0, -1.1), rect(b, 0, c, 4.05)); g.quad(f.p(b, 0, -d), f.p(b, 0, -1.1), f.p(b, 4.05, -1.1), f.p(b, 4.05, -d)); g.quad(f.p(c, 0, -1.1), f.p(c, 0, -d), f.p(c, 4.05, -d), f.p(c, 4.05, -1.1)); g.quad(f.p(b, 4.05, -0.16), f.p(b, 4.05, -1.1), f.p(c, 4.05, -1.1), f.p(c, 4.05, -0.16)); const k = f.sub(0, w, 0, -1.1); g.use(CH.pine); slab(g, k, b + 0.1, 0.22, c - 0.1, 2.75, 0, 0.07, 'b'); g.use(CH.dark); sheet(g, k, rect(b + 0.1, 2.85, c - 0.1, 3.95), [], 0.02); g.use(CH.stone); slab(g, k, b, 0, c, 0.2, 0, 0.8); if (hi) { g.use(CH.oak); sheet(g, k, rect(m - 0.012, 0.22, m + 0.012, 2.75), [], 0.075); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const h = 0.35 + i * 0.6, r = rect(m + s * 0.42 - 0.26, h, m + s * 0.42 + 0.26, h + 0.48); sheet(g, k, r, [rect(m + s * 0.42 - 0.23, h + 0.03, m + s * 0.42 + 0.23, h + 0.45)], 0.075); } } }
    else { g.use(CH.grey); slab(g, q, b, 0, c, v0, 0, 0.14, 'lrb'); }
  }
  // a flat little roof on every pier, leaning outwards
  for (const sx of [0, 1]) for (const sz of [0, 1]) { const c = p / 2, X = (sx ? XF - c : x0 + c) - OX, Z = (sz ? z1 - c : z0 + c) - OZ, h = c + 0.24, ox = sx ? -0.2 : 0.2, oz = sz ? -0.2 : 0.2; g.use(CH.iron); g.box(X, y, Z, h * 2, 0.12, h * 2, 'Y'); g.use(GOLD); const q: V3[] = [[X + h, y + 0.06, Z - h], [X - h, y + 0.06, Z - h], [X - h, y + 0.06, Z + h], [X + h, y + 0.06, Z + h]]; for (let i = 0; i < 4; i++) facet(g, [X, y - 1, Z], q[i]!, q[(i + 1) % 4]!, [X + ox, y + 0.42, Z + oz]); }
  // cap: drum, skirt, bowl, cone, and the same again small on a thin neck
  const x = (x0 + XF) / 2 - OX, z = (z0 + z1) / 2 - OZ, t = y + 0.25, r = a / 1.65; g.use(CH.iron); oct(g, x, z, [[a * 0.8, y - 0.4], [a * 0.8, t + 0.45 * r]]); g.use(GOLD); const H = mid ? 1.55 : 1.35, y1 = t + 0.45 * r, y2 = y1 + 0.62 * r, y3 = y2 + H * r * 0.95, n = 0.27, s = 0.5; oct(g, x, z, [[a * 0.74, y1], [a, y1 + 0.02], [a * 0.8, y1 + 0.24 * r], [a, y2 - 0.1], [a, y2], [n, y3], [n, y3 + 0.42]]); const k = y3 + 0.42; oct(g, x, z, hi ? [[n, k], [s, k + 0.02], [s * 0.72, k + 0.2], [s, k + 0.5], [s, k + 0.56], [0.05, k + 1.45]] : [[n, k], [s, k + 0.5], [0.05, k + 1.45]]); g.use(GOLD); if (hi) g.lathe(x, z, [[0.02, k + 1.4], [0.11, k + 1.51], [0, k + 1.62]], 6); g.use(CH.iron); oct(g, x, z, [[a + 0.015, y2 - 0.12], [a + 0.015, y2 - 0.01]]);
}
function hall(g: Geo, hi: boolean): void {
  // gable behind the towers, sandstone at its corners, long walls, roof
  const x1 = -1778.2, x0 = -1804.6, zs = -888.8, zn = -902.5, zm = -895.65, E = 7.1, R = 11.5, e = F(x1, zs, x1, zn), L = e.len, m = L / 2; g.use(RED); sheet(g, e, [[0, 0], [L, 0], [L, E + 0.9], [m, R + 0.5], [0, E + 0.9]]); g.use(CH.grey); slab(g, e, 0, 0, L, 2.7, 0, 0.12, 'b'); slab(g, e, 0, 4.7, L, 5, 0, 0.1, 'b'); slab(g, e, 0, 7.55, L, 7.8, 0, 0.1, 'b'); g.use(CH.plum); slab(g, e, -0.3, E - 0.25, 0.55, E + 0.95, -0.4, 0.15); slab(g, e, L - 0.55, E - 0.25, L + 0.3, E + 0.95, -0.4, 0.15); coping(g, e, -0.2, E + 0.9, m, R + 0.6, L + 0.2, CH.plum, { w: 0.5, t: 0.22, d: 0.12, caps: false });
  { const h = F(x1 - 0.3, zn, x1 - 0.3, zs); g.use(RED); sheet(g, h, [[0, E - 0.5], [L, E - 0.5], [L, E + 0.9], [L - m, R + 0.5], [0, E + 0.9]]); }
  for (const f of [F(x0, zs, x1, zs), F(x1, zn, x0, zn)]) { const n = 6, us = Array.from({ length: n }, (_, i) => 2.4 + (i * (f.len - 4.8)) / (n - 1)); pierced(g, f, hi, T, rect(0, 0, f.len, E), us.flatMap((u) => [light(u, 1.05, 3.4, 5.4), light(u, 0.8, 0.9, 1.7, { label: 0, bars: 1 })])); g.use(CH.grey); if (hi) { let a = 0; for (const u of us) { slab(g, f, a, 0, u - 0.6, 2.4, 0, 0.08, 'b'); a = u + 0.6; } slab(g, f, a, 0, f.len, 2.4, 0, 0.08, 'b'); } }
  const w = F(x0, zn, x0, zs); pierced(g, w, hi, T, [[0, 0], [w.len, 0], [w.len, E], [w.len - (zs - zm), R], [0, E]], [light(3.5, 0.9, 3.4, 5.2), light(10, 0.9, 3.4, 5.2)]); slope(g, hi, P(x0 - 0.2, E - 0.15, zs + 0.3), P(x1, E - 0.15, zs + 0.3), P(x1, R, zm), P(x0 - 0.2, R, zm), CH.plum, { gutter: CH.iron }); slope(g, hi, P(x1, E - 0.15, zn - 0.3), P(x0 - 0.2, E - 0.15, zn - 0.3), P(x0 - 0.2, R, zm), P(x1, R, zm), CH.plum, { gutter: CH.iron });
  g.use(RED); g.extrude(RR(-1806.5, -893.6, x0, -889), 0, E - 0.4, { bottom: false, topMat: CH.lead }); if (hi) { g.use(CH.iron); g.lathe(-1783 - OX, zs - 3.6 - OZ, [[0.3, 9], [0.3, 10.1], [0.42, 10.15], [0.42, 10.5], [0, 10.7]], 8); }
  // set-back walls between the towers, stone at the foot
  const q = F(XF - 0.75, ZA, XF - 0.75, ZA - 11.8); for (const [a, b] of [[2.9, 3.95], [7.85, 8.9]] as const) { g.use(RED); sheet(g, q, rect(a - 0.1, 0, b + 0.1, 11.2)); g.use(CH.grey); slab(g, q, a - 0.1, 0, b + 0.1, 4.5, 0, 0.35, 'lrb'); g.use(CH.iron); slab(g, q, a - 0.1, 4.5, b + 0.1, 4.62, 0, 0.4, 'lrb'); } g.use(CH.iron); g.cap(RR(x1 - 0.5, ZA - 9.2, XF - 0.75, ZA - 2.6), 11.2); g.use(RED); for (const [a, b] of [[2.6, 9.2]] as const) sheet(g, F(x1 - 0.5, ZA - b, x1 - 0.5, ZA - a), rect(0, 8, b - a, 11.2)); g.cap(RR(x1 - 0.3, ZA - 11.8, XF - 0.8, ZA), 8.5);
}
function build(hi: boolean): Geo { const g = new Geo(); hall(g, hi); tower(g, hi, 0, 2.9, 11.4, 3.1, 8.9, 1.65, false); tower(g, hi, 8.9, 2.9, 11.4, 3.1, 8.9, 1.65, false); tower(g, hi, 3.95, 3.9, 13.9, 5.5, 10.9, 2.35, true); return clean(g); }

export const assumption: LandmarkDef = {
  id: 'assumption', name: 'Church of the Assumption of the Blessed Virgin Mary', blurb: 'Three towers of brick and glass under golden caps, which the Ukrainian parish put before an older brick hall on Bathurst Street.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-1807, -903, -1774.8, -888.4)], view: lookFrom(-1757, -880, -1776, -894),
  build() { return { geo: build(true), far: build(false), solid: [RR(-1806.5, -902.5, -1778.2, -888.8), RR(-1778.4, ZA - 11.8, XF, ZA)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) }; },
};
