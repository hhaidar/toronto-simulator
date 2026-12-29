/**
 * St. Thomas's Anglican Church, Huron Street above Bloor's bend, by Eden Smith, opened in January 1893: an Arts and Crafts church of red-brown brick on a foot of dark rubble, low walls under big roofs. The front looks west:
 * from north to south a gabled porch with red doors, a flat-topped stair turret with the flagpole, a five-sided bay before the high white-edged gable, a low link, and the eight-sided baptistery of 1917.
 * Plan from OpenStreetMap, the front after photographs; the heights are judged by eye from them, both long sides and the back are a guess (docs/credits/north-annex.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { CH, buttress, coping, cross, door, facet, gabled, lancet, oct, octa, pierced, plinth, slope, voussoirs, win, type Dress, type Win } from './church-kit.ts';
import { Face, beam, clean, lookFrom, rect, ringRect, sheet, slab, text } from './kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -910, OZ = -2470, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
const BRICK = CH.red, PAINT = CH.stone, RUBBLE = CH.soot, T: Dress = { wall: BRICK, trim: CH.plum, roof: CH.slate, metal: PAINT, frame: PAINT };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.8, label: 0.16, bars: 2, depth: 0.28, ...o });
const small = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => light(c, w, v0, vs, { k: 0.5, label: 0.14, bars: 2, glass: CH.amber, ...o });
const foot = (g: Geo, hi: boolean, f: Face, u0 = 0, u1 = f.len, h = 1.1): void => { if (hi) plinth(g, f, u0, u1, h, RUBBLE, 0.12); };

/** Ridge of the nave at z = ZM; its west gable stands at XG, the walls of the clerestory at ZM +- N, those of the aisles at ZA and ZB. */
const XG = -926.2, XE = -885, ZM = -2470, N = 4.4, ZA = -2476.5, ZB = -2462.4, EV = 8.7, RIDGE = 14;

/** Porch with a broad arch and red doors at the head of six steps. */
function porch(g: Geo, hi: boolean): void {
  const X = -930.2, z0 = -2479.3, z1 = -2474.7, f = F(X, z0, X, z1), L = f.len, c = L / 2, SILL = 1.15, E = 4.3, H = 7.5, back = -919.2; pierced(g, f, hi, T, gabled(0, L, 0, E, H), [door(c, 2.1, 3.15, { k: 0.6, sill: SILL, orders: 1, head: 'glass', label: 0, door: CH.scarlet, tread: 0.33 })]); coping(g, f, -0.25, E - 0.15, c, H + 0.14, L + 0.25, PAINT, { w: 0.5, t: 0.2, d: 0.14, caps: hi });
  if (hi) { voussoirs(g, f, c, 2.54, 3.15, 0.6, 0.5, 9, CH.plum, BRICK, 0.03); g.use(PAINT); const z = -0.42; for (let i = 0; i < 5; i++) { const u = c - 0.84 + i * 0.42; slab(g, f, u - 0.02, 3.09, u + 0.02, 3.15 + Math.sqrt(Math.max(0, 1.1 - (u - c) ** 2)), -0.52, z, 'tb'); } g.use(CH.iron); const p = f.p(c, 5.9, 0.3); g.box(p[0], p[1], p[2], 0.26, 0.05, 0.26); g.box(p[0] + 0.15, p[1] + 0.06, p[2], 0.34, 0.04, 0.04); g.use(CH.amber); g.box(p[0], p[1] - 0.24, p[2], 0.2, 0.42, 0.2, 'y'); foot(g, hi, f, 0, c - 1.6); foot(g, hi, f, c + 1.6, L); }
  // low walls of stone beside the steps
  for (const u of [c - 1.78, c + 1.52]) { g.use(RUBBLE); const a = f.p(u, 0), w = 0.26, q = (d: number, v: number, s: number): V3 => f.p(u + s, v, d); if (hi) { g.quad(q(2.2, 0, 0), q(2.2, 0, w), q(2.2, 0.75, w), q(2.2, 0.75, 0)); g.quad(q(0, 0, 0), q(2.2, 0, 0), q(2.2, 0.75, 0), q(0, 1.55, 0)); g.quad(q(2.2, 0, w), q(0, 0, w), q(0, 1.55, w), q(2.2, 0.75, w)); g.use(PAINT); g.quad(q(2.2, 0.76, 0), q(2.2, 0.76, w), q(0, 1.56, w), q(0, 1.56, 0)); } else void a; }
  if (!hi) { g.use(CH.plum); g.quad(f.p(c - 1.5, 0, 1.9), f.p(c + 1.5, 0, 1.9), f.p(c + 1.5, SILL, 0.1), f.p(c - 1.5, SILL, 0.1)); }
  const n = F(back, z0, X, z0), e = F(back, z1, back, z0); pierced(g, n, hi, T, rect(0, 0, n.len, E), [2.6, 5.4, 8.2].map((u) => small(u, 0.6, 1.9, 2.9))); foot(g, hi, n); g.use(BRICK); sheet(g, e, gabled(0, L, 0, E, H)); buttress(g, n, n.len - 0.9, n.len - 0.1, 0, [{ y: 3.1, p: 0.75, gable: 0.7 }], { ...T, trim: PAINT }, hi);
  const m = (z0 + z1) / 2, q = 0.25; slope(g, hi, P(X + 0.1, E - q, z0 - q), P(back - 0.02, E - q, z0 - q), P(back - 0.02, H, m), P(X + 0.1, H, m), CH.slate, { gutter: CH.tin }); slope(g, hi, P(back, E - q, z1 + q), P(X + 0.1, E - q, z1 + q), P(X + 0.1, H, m), P(back, H, m), CH.slate); { const s = F(X, z1, XG, z1); g.use(BRICK); sheet(g, s, rect(0, 0, s.len, E)); }
}
/** Stair turret with a flat top, the flagpole on it. */
function turret(g: Geo, hi: boolean): void {
  const c = P(-926.4, 0, -2475.4), H = 13.1; g.use(BRICK); oct(g, c[0], c[2], [[1.35, 0], [1.35, H]]); g.use(PAINT); oct(g, c[0], c[2], [[1.34, H], [1.5, H + 0.02], [1.5, H + 0.25]]); g.cap(octa(c[0], c[2], 1.5, 0).flatMap((p) => [p[0], p[2]]), H + 0.25); if (hi) { g.use(CH.plum); for (const y of [7.7, 11.9]) oct(g, c[0], c[2], [[1.35, y], [1.45, y + 0.05], [1.45, y + 0.25], [1.35, y + 0.3]]); g.use(CH.dark); const f = F(-927.75, -2475.96, -927.75, -2474.84); for (const v of [8.5, 10.2]) sheet(g, f, lancet(f.len / 2, 0.28, v, v + 0.9, 0.5, 2), [], 0.012); }
  g.use(PAINT); g.cylinder([c[0], H + 0.2, c[2]], [c[0], H + 6.8, c[2]], 0.07, 0.035, hi ? 8 : 4, false); g.use(CH.brass); g.ellipsoid([c[0], H + 6.85, c[2]], [0.1, 0.1, 0.1], hi ? 8 : 4, hi ? 5 : 3);
}
/** High gable edged in white, before it a five-sided bay under a dark tent. */
function west(g: Geo, hi: boolean): void {
  const f = F(XG, ZM - N, XG, ZM + N), L = f.len, c = L / 2; pierced(g, f, hi, T, gabled(0, L, 0, EV, RIDGE), [light(c, 0.34, 10.6, 11.9, { bars: 0, label: 0.12, sill: false, glass: CH.dark })]); coping(g, f, -0.35, EV - 0.35, c, RIDGE + 0.16, L + 0.35, PAINT, { w: 0.55, t: 0.26, d: 0.18, caps: hi }); cross(g, f, c, RIDGE + 0.15, -0.08, 1.35, PAINT, { t: 0.13 });
  const x = -927.4 - OX, z = ZM - OZ, a = 2.8, W = 5.1, tip = P(XG - 0.1, 8.7, ZM), r = octa(x, z, a, 0); for (let i = 1; i < 6; i++) { // the sides of an octagon that look west, north and south
    const p = r[i]!, q = r[i + 1]!, k = Face.from(p[0], p[2], q[0], q[2]); pierced(g, k, hi, T, rect(0, 0, k.len, W), hi || Math.abs(k.nz) < 0.9 ? [small(k.len / 2, 0.85, 2.3, 3.35, { label: 0.24 })] : []); foot(g, hi, k); if (hi) { g.use(CH.plum); slab(g, k, 0, 1.95, k.len, 2.1, 0, 0.08, 'lr'); slab(g, k, 0, W - 0.3, k.len, W, 0, 0.12, 'lr'); } g.use(CH.slate); facet(g, [x + 3, 0, z], k.p(-0.12, W, 0.28), k.p(k.len + 0.12, W, 0.28), tip); if (hi) { g.use(CH.tin); beam(g, k.p(-0.12, W + 0.02, 0.28), tip, 0.12, 0.1, [0, 1, 0], false); }
  }
  // link towards the baptistery
  const X = -929.4, z0 = ZM + 2.6, z1 = -2463, l = F(X, z0, X, z1), M = l.len, H = 3.6; pierced(g, l, hi, { ...T, wall: BRICK }, rect(0, 0, M, H), [-1, 0, 1].map((i) => light(M / 2 + 0.35 + i * 0.85, 0.6, 1.95, 3, { k: 0, bars: 3, label: 0, glass: CH.amber }))); foot(g, hi, l, 0, M, 1.45); const s = F(X, z1, -924, z1); g.use(BRICK); sheet(g, s, rect(0, 0, s.len, H)); foot(g, hi, s, 0, s.len, 1.45); slope(g, hi, P(X - 0.25, H, z1 + 0.2), P(X - 0.25, H, z0), P(XG, 5.9, z0), P(XG, 5.9, z1 + 0.2), CH.slate, { gutter: CH.tin }); g.use(BRICK); g.face3(s.p(0, H, 0), s.p(X - XG > 0 ? 0 : XG - X, H, 0), s.p(XG - X, 5.88, 0));
}
/** Baptistery: eight sides, a window of two lights in each that is free. */
function baptistery(g: Geo, hi: boolean): void {
  const x = -922.8 - OX, z = -2465.1 - OZ, a = 4.8, H = 6, r = octa(x, z, a, 0), e = octa(x, z, a + 0.4, H - 0.05), m = octa(x, z, a * 0.62, 8.8); for (let i = 0; i < 8; i++) {
    const p = r[i]!, q = r[(i + 1) % 8]!, f = Face.from(p[0], p[2], q[0], q[2]), L = f.len, free = f.nz > 0.5 || (f.nx < -0.5 && f.nz > -0.1), g2 = f.nz > 0.5; if (f.nz > -0.5 || f.nx < -0.5) pierced(g, f, hi, T, rect(0, 0, L, H), g2 ? [light(L / 2, 2.05, 2.05, 3.6, { lights: 2, head: 'foils', label: 0.26, k: 0.85, depth: 0.36 })] : []);
    if (hi && free) { foot(g, hi, f); g.use(CH.plum); slab(g, f, 0, 1.7, L, 1.84, 0, 0.08, 'lr'); slab(g, f, 0, H - 0.35, L, H - 0.05, 0, 0.16, 'lr'); if (g2) for (const u of [0.02, L - 0.42]) buttress(g, f, u, u + 0.4, 0, [{ y: 2.6, p: 0.45, slope: 0.4 }, { y: 4.7, p: 0.28, slope: 0.45 }], T, true); }
    const j = (i + 1) % 8, t: V3 = [x, 11.6, z]; g.use(CH.slate); facet(g, [x, 0, z], e[i]!, e[j]!, m[j]!, m[i]!); facet(g, [x, 0, z], m[i]!, m[j]!, t); if (hi) { g.use(CH.tin); beam(g, e[i]!, m[i]!, 0.12, 0.1, [0, 1, 0], false); beam(g, m[i]!, t, 0.12, 0.1, [0, 1, 0], false); }
  }
  g.use(PAINT); g.lathe(x, z, [[0.16, 11.4], [0.2, 11.8], [0.05, 12], [0, 13]], hi ? 6 : 4);
}
/** Nave, aisles and the arms across. */
function nave(g: Geo, hi: boolean): void {
  const o = 0.35, k = (RIDGE - EV) / N, y = EV - o * k; slope(g, hi, P(XG + 0.1, y, ZM + N + o), P(XE, y, ZM + N + o), P(XE, RIDGE, ZM), P(XG + 0.1, RIDGE, ZM), CH.slate, { gutter: CH.tin }); slope(g, hi, P(XE, y, ZM - N - o), P(XG + 0.1, y, ZM - N - o), P(XG + 0.1, RIDGE, ZM), P(XE, RIDGE, ZM), CH.slate, { gutter: CH.tin });
  { const f = F(XE, ZM + N, XE, ZM - N), L = f.len; pierced(g, f, hi, T, gabled(0, L, 0, EV, RIDGE), [light(L / 2, 3.4, 5.2, 8.2, { lights: 3, label: 0.26 })]); coping(g, f, -0.35, EV - 0.35, L / 2, RIDGE + 0.16, L + 0.35, PAINT, { w: 0.5, t: 0.24, caps: false }); }
  for (const s of [1, -1]) {
    const zc = ZM + s * N, w = s > 0 ? F(XG, zc, XE, zc) : F(XE, zc, XG, zc), n = 9; pierced(g, w, hi, T, rect(0, 0, w.len, EV), Array.from({ length: n }, (_, i) => light(((i + 0.5) * w.len) / n, 0.8, 6.9, 7.8, { label: hi ? 0.12 : 0, bars: 0 })));
    const za = s > 0 ? ZB : ZA, xa = s > 0 ? -918 : -919.3, xb = s > 0 ? -888.5 : XE, f = s > 0 ? F(xa, za, xb, za) : F(xb, za, xa, za), L = f.len, H = 4.1, U = (x: number): number => (s > 0 ? x - xa : xb - x), at = s > 0 ? [-911.4, -908, -892.4] : [-917]; pierced(g, f, hi, T, rect(0, 0, L, H), [...at.map((x) => light(U(x), 1.1, 1.9, 2.8, { lights: 2 })), ...(s > 0 ? [door(U(-914.6), 1.2, 2.2, { k: 0.6, sill: 0.48, orders: 1, head: 'oak', door: CH.scarlet, label: 0.16 })] : [])]); foot(g, hi, f, s > 0 ? U(-913.4) : 0, L);
    slope(g, hi, ...(s > 0 ? [P(xa, H, za + 0.3), P(xb, H, za + 0.3), P(xb, 6.4, zc), P(xa, 6.4, zc)] as const : [P(xb, H, za - 0.3), P(xa, H, za - 0.3), P(xa, 6.4, zc), P(xb, 6.4, zc)] as const), CH.slate, { gutter: CH.tin }); g.use(BRICK); const e = s > 0 ? F(xb, za, xb, zc) : F(xb, zc, xb, za), E = e.len; sheet(g, e, s > 0 ? [[0, 0], [E, 0], [E, 6.35], [0, H]] : [[0, 0], [E, 0], [E, H], [0, 6.35]]); const b = s > 0 ? F(xa, zc, xa, za) : F(xa, za, xa, zc); sheet(g, b, s > 0 ? [[0, 0], [E, 0], [E, H], [0, 6.35]] : [[0, 0], [E, 0], [E, 6.35], [0, H]]);
    // arm with a gable of its own
    const x0 = s > 0 ? -905.3 : -909.8, x1 = s > 0 ? -895.8 : -900.4, z = s > 0 ? -2460.7 : -2481, q = s > 0 ? F(x0, z, x1, z) : F(x1, z, x0, z), Q = q.len, A = 6.2, B = 11.8, xm = (x0 + x1) / 2, kk = (B - A) / (Q / 2), h = 0.3; pierced(g, q, hi, T, gabled(0, Q, 0, A, B), [light(Q / 2, 2.8, 3, 5.4, { lights: 3, label: 0.26, glass: CH.blue }), light(Q / 2, 0.4, 9.2, 10, { bars: 0, sill: false, glass: CH.dark })]); coping(g, q, -0.3, A - 0.35, Q / 2, B + 0.16, Q + 0.3, PAINT, { w: 0.5, t: 0.24, caps: false }); foot(g, hi, q); g.use(BRICK); for (const t of s > 0 ? [F(x1, z, x1, zc), F(x0, zc, x0, z)] : [F(x1, zc, x1, z), F(x0, z, x0, zc)]) sheet(g, t, rect(0, 0, t.len, A));
    const e0 = s > 0 ? P(x1 + h, A - h * kk, z - 0.1) : P(x1 + h, A - h * kk, ZM), e1 = s > 0 ? P(x1 + h, A - h * kk, ZM) : P(x1 + h, A - h * kk, z + 0.1), w0 = s > 0 ? P(x0 - h, A - h * kk, ZM) : P(x0 - h, A - h * kk, z + 0.1), w1 = s > 0 ? P(x0 - h, A - h * kk, z - 0.1) : P(x0 - h, A - h * kk, ZM); slope(g, hi, e0, e1, P(xm, B, e1[2] + OZ), P(xm, B, e0[2] + OZ), CH.slate); slope(g, hi, w0, w1, P(xm, B, w1[2] + OZ), P(xm, B, w0[2] + OZ), CH.slate);
  }
  // sacristy in the north-east corner, a small room between porch and arm
  for (const [r, h] of [[RR(-900.42, -2480.9, XE - 0.02, ZA + 0.02), 4.4], [RR(-914.1, -2481, -909.78, ZA + 0.02), 3.4]] as const) { g.use(BRICK); g.extrude(r, 0, h, { bottom: false, topMat: CH.soot }); if (hi) for (const f of Face.ring(r)) { if (f.nz > 0.5) continue; g.use(PAINT); slab(g, f, 0, h - 0.1, f.len, h + 0.12, 0, 0.1); foot(g, hi, f); g.use(CH.amber); if (f.len > 3) for (let u = 1.5; u < f.len - 0.8; u += 2.6) sheet(g, f, rect(u - 0.45, 1.8, u + 0.45, 3), [], 0.03); } }
  g.use(BRICK); { const c = P(-898, 0, -2475); g.box(c[0], 7.5, c[2], 0.9, 8, 0.9, 'y'); }
}
/** Board with the name on the lawn before the link. */
function board(g: Geo): void {
  const f = F(-931.4, -2467.4, -931.4, -2464.8), L = f.len; g.use(PAINT); for (const u of [0.1, L - 0.1]) { const p = f.p(u, 0, 0); g.box(p[0], 0.95, p[2], 0.12, 1.9, 0.12, 'y'); } for (const q of [f, f.back()]) { g.use(CH.oak); slab(g, q, 0.16, 0.75, L - 0.16, 1.75, 0, 0.04); } g.use(PAINT); text(g, f, "Saint Thomas's", L / 2, 1.33, 0.17, { center: true, depth: 0.012, d: 0.045 }); text(g, f, 'Anglican Church of Canada', L / 2, 0.98, 0.095, { center: true, depth: 0.01, d: 0.045 });
}
function build(hi: boolean): Geo { const g = new Geo(); porch(g, hi); turret(g, hi); west(g, hi); baptistery(g, hi); nave(g, hi); if (hi) board(g); return clean(g); }

export const stThomas: LandmarkDef = {
  id: 'st-thomas', name: "St. Thomas's Anglican Church", blurb: 'Eden Smith, who later gave Toronto its Arts and Crafts houses, belonged to this parish and built its church in 1892. It is known for its high liturgy and its choir.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-931, -2482, -899, -2468.2)], view: lookFrom(-947, -2466, -924, -2472),
  build() {
    const f = F(-930.2, -2479.3, -930.2, -2474.7), b = F(-927.6, -2463, -922.8, -2459.6), lights: PropLight[] = [{ pos: f.p(2.3, 5.5, 0.7), color: [1, 0.8, 0.55], intensity: 11, range: 8 }, { pos: b.p(2, 0.6, 2.2), color: [1, 0.86, 0.68], intensity: 6, range: 8 }], c: V2 = [-922.8, -2465.1];
    return { geo: build(true), far: build(false), lights, solid: [RR(-930.2, -2479.3, -919.2, -2474.7), RR(-930.2, -2475, -918, -2463), RR(-919.3, ZA, XE, ZB), RR(-914.1, -2481, XE, ZA), RR(-905.3, ZB, -895.8, -2460.7)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))).concat([octa(c[0], c[1], 4.8, 0).flatMap((p) => [p[0], p[2]])]) };
  },
};
