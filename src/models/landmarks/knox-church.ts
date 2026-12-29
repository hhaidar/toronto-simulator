/**
 * Knox Presbyterian Church, Spadina Avenue above Harbord Street, by James Wilson Gray, opened in 1909: neo-Gothic in pale rock-faced stone with smooth dressings. The front looks east:
 * three deep portals with gablets at the head of broad steps, three tall windows with flowing tracery over them, four small louvred lancets high in the gable, on the north corner the square tower that never got its spire,
 * on the south a stair house with a gable of its own. Behind the church stands the Sunday school of yellow brick. Plan from OpenStreetMap, heights from the City's survey, all sides after the photographs in the City's report of 2024;
 * the measures of the tracery and the roofs of the Sunday school are a guess (docs/credits/north-annex.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { CH, buttress, chevron, coping, corbels, cross, door, gabled, hood, hoop, knob, oct, pierced, pinnacle, plinth, slope, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { Face, clean, lookFrom, rect, ringRect, sheet, skirt, slab, steps } from './kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -1165, OZ = -2149.5, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
/** Rock-faced stone, grey-brown from the traffic of Spadina Avenue. */
const STONE = defineMaterial('knox.stone', { color: [0.45, 0.415, 0.36], rough: 0.93, tex: 'brick_buff', texSize: 7.6 }), TRIM = CH.stone, T: Dress = { wall: STONE, trim: TRIM, roof: CH.slate, metal: CH.iron }, Y: Dress = { ...T, wall: CH.buff, frame: TRIM };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.9, label: 0.2, bars: 3, depth: 0.36, ...o });
const louvres = (c: number, w: number, v0: number, vs: number): Win => light(c, w, v0, vs, { fill: 'louvres', bars: 0, sill: false, label: 0.14 });
const course = (g: Geo, f: Face, u0: number, u1: number, v: number, h = 0.26, d = 0.14): void => { g.use(TRIM); slab(g, f, u0, v, u1, v + h, 0, d); };

/** The gable of the front stands at X between ZL and ZR, the porch before it at PX; ridge at ZM, side walls at ZN and ZS. */
const X = -1149.1, PX = -1147.1, ZL = -2142, ZR = -2157, ZM = -2149.45, ZN = -2160.85, ZS = -2137.85, EV = 9.6, RIDGE = 19.5, PITCH = (RIDGE - EV) / (ZS - ZM), SILL = 1.15;
function front(g: Geo, hi: boolean): void {
  const f = F(X, ZL, X, ZR), L = f.len, m = L / 2, E = RIDGE - PITCH * m; const great: Win[] = [-1, 0, 1].map((i) => light(m + i * 4.15, i ? 2.6 : 3, 7.6, i ? 10.3 : 11.7, { lights: 3, label: 0.34, depth: 0.6, bars: 4, glass: CH.blue }));
  pierced(g, f, hi, T, gabled(0, L, 0, E, RIDGE), [...great, ...[-1.5, -0.5, 0.5, 1.5].map((o) => louvres(m + o * 0.92, 0.5, 15.1, 15.95))]); if (hi) { g.use(TRIM); for (const w of great) hood(g, f, w.c, w.w, w.vs, w.k, 0.42, 0.72, 0.1, 0, 4); course(g, f, m - 2, m + 2, 16.75, 0.2, 0.16); course(g, f, m - 2, m + 2, 14.75, 0.2, 0.12); course(g, f, 0, L, 7.05, 0.3, 0.16); }
  coping(g, f, -0.1, E - 0.1, m, RIDGE + 0.15, L + 0.1, TRIM, { w: 0.6, t: 0.26, d: 0.18, caps: hi }); { const t = f.p(m, 0, -0.1); g.use(TRIM); g.box(t[0], RIDGE + 0.45, t[2], 0.75, 1.1, 0.7, 'y'); if (hi) g.box(t[0], RIDGE + 1.06, t[2], 0.9, 0.16, 0.86); }
  // eight-sided turret on the southern corner, its little columned top above the gable's foot, a lower one beside it
  for (const [z, a, y, tip] of [[ZL + 0.1, 0.85, 14.6, 18.4], [ZL + 1.75, 0.6, 11.4, 14]] as const) { const c = P(X - 0.25, 0, z); g.use(STONE); oct(g, c[0], c[2], [[a, 0], [a, y]]); g.use(TRIM); if (hi) { for (const v of [7.05, y - 2.3]) oct(g, c[0], c[2], [[a, v], [a + 0.12, v + 0.06], [a + 0.12, v + 0.24], [a, v + 0.3]]); oct(g, c[0], c[2], [[a, y], [a + 0.16, y + 0.1], [a + 0.16, y + 0.3], [a * 0.62, y + 0.4], [a * 0.62, y + 1.35], [a * 0.9, y + 1.45], [a * 0.85, y + 1.65]]); g.use(CH.dark); for (const q of Face.ring(ringRect(c[0] - a * 0.62, c[2] - a * 0.62, c[0] + a * 0.62, c[2] + a * 0.62))) sheet(g, q, rect(q.len / 2 - 0.13, y + 0.5, q.len / 2 + 0.13, y + 1.25), [], 0.012); g.use(TRIM); oct(g, c[0], c[2], [[a * 0.85, y + 1.65], [0, tip]]); knob(g, c[0], c[2], tip - 0.35, 0.6); } else oct(g, c[0], c[2], [[a, y], [0, tip]]); }
}
/** Three portals under gablets, piers with pinnacles between them, and the steps. */
function porch(g: Geo, hi: boolean): void {
  const f = F(PX, ZL - 0.95, PX, ZR + 0.65), L = f.len, m = L / 2, D = 3.95, H = 5.6, tops = [[m - D, 1.5, 7.2], [m, 1.72, 7.9], [m + D, 1.5, 7.2]] as const, out: V2[] = [[0, 0], [L, 0], [L, H], ...[...tops].reverse().flatMap(([c, w, y]): V2[] => [[c + w, H], [c, y], [c - w, H]]), [0, H]];
  pierced(g, f, hi, T, out, tops.map(([c], i): Hole => door(c, i === 1 ? 2.1 : 1.95, 3.1, { k: 0.78, sill: SILL, orders: 2, head: 'glass', label: 0.22, tread: 0.08, door: CH.oak })));
  for (const s of [F(X, ZL - 0.95, PX, ZL - 0.95), F(PX, ZR + 0.65, X, ZR + 0.65)]) { g.use(STONE); sheet(g, s, rect(0, 0, s.len, H)); if (hi) course(g, s, 0, s.len, H - 0.2); } g.use(CH.lead); g.quad(f.p(0, H - 0.05, 0), f.p(L, H - 0.05, 0), f.p(L, H + 1.2, X - PX), f.p(0, H + 1.2, X - PX));
  if (hi) {
    g.use(STONE); sheet(g, f.back(-0.4), out.slice(2).map(([u, v]): V2 => [L - u, v - (v === H ? 0.3 : 0)]).reverse()); for (const [c, w, y] of tops) { chevron(g, f, c, w * 2 + 0.25, H - 0.05, y + 0.3, 0.26, 0.2, TRIM); g.quad(f.p(c - w - 0.1, H, 0.2), f.p(c, y + 0.3, 0.2), f.p(c, y + 0.3, -0.45), f.p(c - w - 0.1, H, -0.45)); g.quad(f.p(c, y + 0.3, 0.2), f.p(c + w + 0.1, H, 0.2), f.p(c + w + 0.1, H, -0.45), f.p(c, y + 0.3, -0.45)); const p = f.p(c, 0, 0.02); knob(g, p[0], p[2], y + 0.25, 0.85); g.use(TRIM); for (const a of [0, 1, 2]) hoop(g, f, c + Math.cos(a * 2.094 + 0.524) * 0.16, y - 1.02 + Math.sin(a * 2.094 + 0.524) * 0.16, 0.1, 0.17, 0.05, 6); }
    for (const [a, b] of [[0, m - D - 1.55], [m - D + 1.55, m - 1.78], [m + 1.78, m + D - 1.55], [m + D + 1.55, L]] as const) course(g, f, a, b, H - 0.2, 0.25, 0.14);
    for (const [c] of tops) { g.use(TRIM); const z = -0.7; for (const o of [-0.45, 0.45]) hoop(g, f, c + o, 3.38, 0.26, 0.36, z, 8); hoop(g, f, c, 4.02, 0.22, 0.32, z, 8); }
  }
  for (const u of [m - D * 1.5 + 0.1, m - D / 2, m + D / 2, m + D * 1.5 - 0.1]) { const p = f.p(u, 0, 0.18); g.use(STONE); if (hi) { slab(g, f, u - 0.3, 0, u + 0.3, 4.5, 0, 0.48, 'tb'); g.use(TRIM); g.quad(f.p(u - 0.3, 4.5, 0.48), f.p(u + 0.3, 4.5, 0.48), f.p(u + 0.3, 4.85, 0), f.p(u - 0.3, 4.85, 0)); slab(g, f, u - 0.34, 2.9, u + 0.34, 3.05, 0, 0.54); } pinnacle(g, hi, p[0], p[2], 0.21, 4.5, 6.1, 7.9, STONE, TRIM); }
  const a = 0.1, b = L - 0.1, n = 6, d0 = 0.7; g.use(TRIM); if (hi) { steps(g, f, a, b, 0.15, n, (SILL - 0.15) / n, 0.35, d0); g.quad(f.p(a, SILL, d0), f.p(b, SILL, d0), f.p(b, SILL, 0), f.p(a, SILL, 0)); g.quad(f.p(a, 0, 0), f.p(a, 0, d0), f.p(a, SILL, d0), f.p(a, SILL, 0)); g.quad(f.p(b, 0, d0), f.p(b, 0, 0), f.p(b, SILL, 0), f.p(b, SILL, d0)); g.use(CH.iron); for (const u of [0.35, m - D / 2, m + D / 2, L - 0.35]) { g.tube([f.p(u, SILL, d0 - 0.1), f.p(u, SILL + 0.95, d0 - 0.1), f.p(u, 1.08, d0 + 2.1), f.p(u, 0.15, d0 + 2.1)], 0.024, 4); } } else g.quad(f.p(a, 0, 2.6), f.p(b, 0, 2.6), f.p(b, SILL, 0.3), f.p(a, SILL, 0.3));
}
/** Unfinished tower: stepped buttresses in pairs at the corners, two tall louvred lancets on every side, a low roof. */
function tower(g: Geo, hi: boolean): void {
  const x0 = -1153.65, x1 = -1146.1, z0 = -2164.45, z1 = -2157, TOP = 21.6, ring = RR(x0, z0, x1, z1); for (const f of Face.ring(ring)) {
    const L = f.len, c = L / 2, free = f.nx > 0.5 || f.nz < -0.5, lo = f.nx < -0.5 ? 8 : 0; pierced(g, f, hi, T, rect(0, lo, L, TOP), [...[-1.05, 1.05].map((o) => light(c + o, 1.3, 13.4, 18.3, { fill: 'louvres', label: 0.22, depth: 0.45, bars: 0 })), ...(free ? [...[-1.05, 1.05].map((o) => light(c + o, 0.55, 7.7, 9.6, { bars: 1, label: 0.18 })), ...[-1, 0, 1].map((o) => light(c + o, 0.55, 2.2, 3.6, { bars: 1, label: 0.16 }))] : [])]);
    if (hi) { course(g, f, 0, L, 12.4, 0.3, 0.18); course(g, f, 0, L, 19.9, 0.18, 0.1); corbels(g, f, 0, L, TOP - 0.25, 0.75, TRIM, { h: 0.35, d: 0.2 }); if (free) { course(g, f, 0, L, 5.6, 0.24, 0.12); plinth(g, f, 0, L, 1.3, STONE, 0.18); } }
    for (const u of [0, L - 1.25]) { buttress(g, f, u, u + 1.25, free ? 0 : 8, hi ? [{ y: 6.2, p: free ? 0.95 : 0.5, slope: 0.7 }, { y: 11.8, p: free ? 0.68 : 0.45, slope: 0.7 }, { y: 17.4, p: 0.4, slope: 0.7 }, { y: 20.6, p: 0.2, slope: 0.5 }].filter((s) => free || s.y > 8) : [{ y: 12, p: 0.7 }], T, hi); }
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, e = 0.55, r = RR(x0 - e, z0 - e, x1 + e, z1 + e), t = P(cx, 24.4, cz); g.use(CH.tin); skirt(g, r, TOP, r, TOP + 0.22); g.quad([r[0]!, TOP, r[1]!], [r[6]!, TOP, r[7]!], [r[4]!, TOP, r[5]!], [r[2]!, TOP, r[3]!]); g.use(CH.slate); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.face3([r[i * 2]!, TOP + 0.22, r[i * 2 + 1]!], [r[j * 2]!, TOP + 0.22, r[j * 2 + 1]!], t); } g.use(CH.copper); g.lathe(t[0], t[2], [[0.2, 24.2], [0.26, 24.6], [0.08, 24.8], [0.14, 25.1], [0, 26]], hi ? 6 : 4);
}
/** Nave under one roof, its arms across, the stair house to the south. */
function nave(g: Geo, hi: boolean): void {
  const x0 = -1177, o = 0.35, y = EV - o * PITCH, s0 = -2134.4; slope(g, hi, P(x0, y, ZS + o), P(X - 0.15, y, ZS + o), P(X - 0.15, RIDGE, ZM), P(x0, RIDGE, ZM), CH.slate, { gutter: CH.copper }); slope(g, hi, P(X - 0.15, y, ZN + (ZM - ZN) - (ZS - ZM) - o), P(x0, y, ZM - (ZS - ZM) - o), P(x0, RIDGE, ZM), P(X - 0.15, RIDGE, ZM), CH.slate, { gutter: CH.copper });
  { const b = F(x0, ZN, x0, ZS); g.use(STONE); sheet(g, b, gabled(0, b.len, 6, EV - 0.1, RIDGE - 0.05)); }
  for (const s of [1, -1]) {
    const z = s > 0 ? ZS : ZN, a = -1166.6, b = -1153.7, f = s > 0 ? F(a, z, b, z) : F(b, z, a, z), L = f.len, at = s > 0 ? [1.6, 5.2, 9.6] : [3.2, 7.7, 11.4]; pierced(g, f, hi, T, rect(0, 0, L, EV), at.map((u) => { const thin = s > 0 ? u < 2 : u > 11; return light(u, thin ? 1.2 : 2.35, 2.9, thin ? 5.4 : 6.1, { lights: thin ? 1 : 3, label: 0.26, glass: thin ? CH.amber : CH.blue }); }));
    if (hi) { for (const u of s > 0 ? [3.2, 7.4, L - 0.6] : [0.6, 5.45, 10]) buttress(g, f, u - 0.38, u + 0.38, 0, [{ y: 4.4, p: 0.9, slope: 0.6 }, { y: 7.8, p: 0.5, slope: 0.7 }], T, true); plinth(g, f, 0, L, 1.3, STONE, 0.16); course(g, f, 0, L, 2.55, 0.18, 0.1); course(g, f, 0, L, 9.15, 0.24, 0.16); }
    // arm across: three windows that step up to the middle, a gable with a cut-off tip
    const c0 = -1176.1, zo = s > 0 ? -2135.2 : -2163.6, q = s > 0 ? F(c0, zo, a, zo) : F(a, zo, c0, zo), Q = q.len, m = Q / 2, E = 11.2, B = 15.9, xm = (c0 + a) / 2; pierced(g, q, hi, T, gabled(0, Q, 0, E, B), [light(m, 2.1, 2.9, 8.2, { lights: 3, label: 0.3, bars: 4 }), ...[-2.55, 2.55].map((d) => light(m + d, 1.35, 2.9, 6.6, { lights: 2, label: 0.26, bars: 3 }))]); coping(g, q, -0.1, E - 0.1, m, B + 0.16, Q + 0.1, TRIM, { w: 0.55, t: 0.24, d: 0.16, caps: hi }); { const t = q.p(m, 0, -0.1); g.use(TRIM); g.box(t[0], B + 0.4, t[2], 0.6, 0.9, 0.6, 'y'); }
    if (hi) { course(g, q, 0, Q, 11.3, 0.22, 0.14); plinth(g, q, 0, Q, 1.3, STONE, 0.16); for (const u of [0.4, Q - 0.4]) buttress(g, q, u - 0.38, u + 0.38, 0, [{ y: 4.4, p: 0.75, slope: 0.6 }, { y: 8.8, p: 0.4, slope: 0.7 }], T, true); } g.use(STONE); for (const w of s > 0 ? [F(a, zo, a, ZS - 3)] : [F(a, ZN + 3, a, zo)]) sheet(g, w, rect(0, 0, w.len, E));
    const zi = ZM + s * 4.2, e = 0.25, k = (B - E) / m, za = Math.max(zo - s * 0.1, zi), zb = Math.min(zo - s * 0.1, zi); slope(g, hi, P(a + e, E - e * k, za), P(a + e, E - e * k, zb), P(xm, B, zb), P(xm, B, za), CH.slate); slope(g, hi, P(c0 - e, E - e * k, zb), P(c0 - e, E - e * k, za), P(xm, B, za), P(xm, B, zb), CH.slate);
  }
  // stair house
  const w0 = -1153.9, w1 = -1145.85, E = 8.4, B = 13, xm = (w0 + w1) / 2, f = F(w0, s0, w1, s0), L = f.len, k = (B - E) / (L / 2), e = F(w1, s0, w1, -2142.1), h = 0.25; pierced(g, f, hi, T, gabled(0, L, 0, E, B), [light(L / 2, 1.5, 6.9, 8.6, { lights: 2, label: 0.24 }), ...[-0.85, 0, 0.85].map((d) => light(L / 2 + d, 0.52, 2.9, 4.2, { bars: 1, label: 0.16 }))]); coping(g, f, -0.15, E - 0.15, L / 2, B + 0.14, L + 0.15, TRIM, { w: 0.5, t: 0.24, d: 0.16, caps: hi }); if (hi) { cross(g, f, L / 2, B + 0.12, -0.05, 0.9, TRIM, { t: 0.12 }); course(g, f, 0, L, 6.4, 0.2, 0.12); plinth(g, f, 0, L, 1.3, STONE, 0.16); }
  pierced(g, e, hi, T, rect(0, 0, e.len, E), [...[-0.75, 0, 0.75].map((d) => light(e.len / 2 + d, 0.5, 2.9, 4.2, { bars: 1, label: 0.16 })), light(e.len / 2, 1.4, 5.6, 6.8, { lights: 2 })]); if (hi) { course(g, e, 0, e.len, 8, 0.3, 0.16); plinth(g, e, 0, e.len, 1.3, STONE, 0.16); } g.use(STONE); { const w = F(w0, -2142, w0, s0), n = F(w1, -2142.1, X - 0.4, -2142.1); sheet(g, w, rect(0, 0, w.len, E)); sheet(g, n, [[0, 0], [n.len, 0], [n.len, B - 0.8], [0, E]]); }
  slope(g, hi, P(w1 + h, E - h * k, s0 - 0.15), P(w1 + h, E - h * k, -2142.2), P(xm, B, -2142.2), P(xm, B, s0 - 0.15), CH.slate, { gutter: CH.copper }); slope(g, hi, P(w0 - h, E - h * k, -2142.2), P(w0 - h, E - h * k, s0 - 0.15), P(xm, B, s0 - 0.15), P(xm, B, -2142.2), CH.slate);
}
/** Sunday school: three storeys of yellow brick, pairs of windows with pointed heads, a low roof with chimneys. */
function school(g: Geo, hi: boolean): void {
  const x0 = -1196.5, x1 = -1176.15, z0 = -2166.2, z1 = -2133, H = 11.6, ring = RR(x0, z0, x1, z1); for (const f of Face.ring(ring)) {
    const L = f.len, e = f.nx > 0.5, n = Math.max(2, Math.round(L / 4.1)), w = L / n; pierced(g, f, hi, Y, rect(0, 0, L, H), e ? [] : Array.from({ length: n }, (_, i) => (i + 0.5) * w).flatMap((u): Hole[] => hi ? [1.5, 5.1, 8.7].flatMap((v) => [-0.55, 0.55].map((o) => light(u + o, 0.85, v, v + (v < 2 ? 1.9 : 1.55), { k: v < 2 ? 0 : 0.62, bars: 0, label: 0, depth: 0.2, glass: (i3(u, v) ? CH.amber : CH.blue) }))) : [5.1, 8.7].map((v) => light(u, 1.9, v, v + 1.8, { k: 0 }))));
    if (hi && !e) { course(g, f, 0, L, 4.55, 0.18, 0.08); plinth(g, f, 0, L, 1, CH.grey, 0.12); } g.use(CH.tin); slab(g, f, -0.45, H, L + 0.45, H + 0.2, 0, 0.45, 'lr');
  }
  const o = 0.45, r = RR(x0 - o, z0 - o, x1 + o, z1 + o), i = RR(x0 + 5, z0 + 5, x1 - 5, z1 - 5); g.use(CH.slate); skirt(g, r, H + 0.2, i, 14.1); g.use(CH.soot); g.cap(i, 14.1);
  for (const [x, z, a, b, y] of [[-1195.4, -2157, 0.9, 1.4, 17.4], [-1195.4, -2143, 0.9, 1.4, 17.4], [-1178.5, -2137.2, 2.2, 1.6, 20.5], [-1178.5, -2161.6, 2.4, 1.6, 20.5]] as const) { const c = P(x, 0, z); g.use(CH.buff); g.box(c[0], (y + 10) / 2, c[2], a, y - 10, b, 'yY'); g.use(TRIM); g.box(c[0], y + 0.12, c[2], a + 0.24, 0.24, b + 0.24); }
}
/** Which of the school's windows are lit in the evening. */
const i3 = (u: number, v: number): boolean => Math.round(u * 3 + v) % 3 === 0;
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); porch(g, hi); tower(g, hi); nave(g, hi); school(g, hi); return clean(g); }

export const knoxChurch: LandmarkDef = {
  id: 'knox-presbyterian', name: 'Knox Presbyterian Church', blurb: 'The oldest Presbyterian congregation of Toronto, founded in 1820, sold its church on Queen Street to a department store and moved here in 1909. The spire of the plans was never built.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-1197, -2167, -1145.5, -2134)], view: lookFrom(-1102, -2138, -1148, -2151),
  build() {
    const f = F(PX, ZL - 0.95, PX, ZR + 0.65), m = f.len / 2, lights: PropLight[] = [-1.97, 1.97].map((o) => ({ pos: f.p(m + o, 4.2, 1.4), color: [1, 0.82, 0.58], intensity: 12, range: 9 }));
    return { geo: build(true), far: build(false), lights, solid: [RR(-1177, ZN, X, ZS), RR(X, ZR + 0.65, PX, ZL - 0.95), RR(-1153.65, -2164.45, -1146.1, -2157), RR(-1176.1, -2163.6, -1166.6, -2135.2), RR(-1153.9, -2142.1, -1145.85, -2134.4), RR(-1196.5, -2166.2, -1176.1, -2133)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) };
  },
};
