/**
 * Cathedral of St. Alban the Martyr, Howland Avenue, the chapel of Royal St. George's College today: of the cathedral that Richard Cunningham Windeyer designed after St Albans in England only the chancel was built, 1885-91.
 * Dark red-brown sandstone with pale dressings, a steep slate roof hipped round an apse of five sides that looks east to the street, clerestory and lean-to aisles behind it; at the raw western end a round turret with a copper needle,
 * a side chapel of grey stone and the pale vestibule of the school. Plan from OpenStreetMap, the south side and the apse after a photograph; the north side, the western end and most heights are a guess (docs/credits/north-annex.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { CH, buttress, corbels, cross, door, facet, gabled, pierced, plinth, slope, win, type Dress, type Win } from './church-kit.ts';
import { Face, beam, clean, lookFrom, rect, ringRect, sheet, slab } from './kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -1571, OZ = -3020.6, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
const STONE = CH.rubble, TRIM = CH.stone, T: Dress = { wall: STONE, trim: TRIM, roof: CH.slate, metal: CH.copper };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.95, label: 0.22, bars: 3, depth: 0.42, ...o });
const course = (g: Geo, f: Face, u0: number, u1: number, v: number, h = 0.24, d = 0.14, mat: number = TRIM): void => { g.use(mat); slab(g, f, u0, v, u1, v + h, 0, d); };

/** Raw west end at XW; the aisles end at XA, the apse begins at XB and closes at XE; walls of the chancel at ZS and ZN, its eave EV, ridge at ZM up to XR. */
const XW = -1582, XA = -1567.7, XB = -1557.2, XE = -1553.6, ZM = -3020.6, H = 6.4, ZS = ZM + H, ZN = ZM - H, EV = 10.4, RIDGE = 17.4, XR = -1559.8, EDGE = 2.5;
/** Outline of the free part, from the southern aisle round the apse to the northern one. */
const WALK: V2[] = [[XA, ZS], [XB, ZS], [XE, ZM + EDGE], [XE, ZM - EDGE], [XB, ZN], [XA, ZN]];

function apse(g: Geo, hi: boolean): void {
  WALK.slice(1).forEach((b, i) => {
    const a = WALK[i]!, f = F(a[0], a[1], b[0], b[1]), L = f.len, long = L > 8; pierced(g, f, hi, T, rect(0, 0, L, EV), (long ? [L * 0.25 + (i ? -0.15 : 0.15), L * 0.75 + (i ? -0.15 : 0.15)] : [L / 2]).map((u) => light(u, 2, 3.9, 7.5, { lights: 2, label: 0.3, glass: CH.blue, depth: 0.5 })));
    if (hi) { plinth(g, f, 0, L, 1.25, TRIM, 0.22); course(g, f, 0, L, 3.4, 0.24, 0.16); corbels(g, f, 0, L, EV - 0.35, 0.56, TRIM, { h: 0.5, d: 0.2, arched: true }); if (long) buttress(g, f, L / 2 - 0.45, L / 2 + 0.45, 0, [{ y: 3.4, p: 1.35, slope: 0.7 }, { y: 7.3, p: 0.95, gable: 1.1 }, { y: 8.9, p: 0.35, slope: 0.6 }], T, true); }
  });
  // buttresses on the corners, each looking along the line that halves its angle
  for (let i = 1; i < 5; i++) { const c = WALK[i]!, a = WALK[i - 1]!, b = WALK[i + 1]!, n = (p: V2, q: V2): V2 => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }, m = n(a, c), k = n(c, b), x = m[0] + k[0], z = m[1] + k[1], l = Math.hypot(x, z), w = 0.45, ux = z / l, uz = -x / l, f = F(c[0] - ux * w - (x / l) * 0.3, c[1] - uz * w - (z / l) * 0.3, c[0] + ux * w - (x / l) * 0.3, c[1] + uz * w - (z / l) * 0.3); buttress(g, f, 0, f.len, 0, [{ y: 3.4, p: 1.6, slope: 0.7 }, { y: 7.3, p: 1.2, gable: 1.1 }, { y: 8.9, p: 0.6, slope: 0.6 }], T, hi); }
}
/** The long roof with its hipped end, copper on ridge and hips. */
function roof(g: Geo, hi: boolean): void {
  const o = 0.45, y = EV - 0.05, e = (p: V2): V3 => { const dz = p[1] - ZM, on = Math.abs(p[0] - XE) < 0.01 ? [o, Math.sign(dz) * o * 0.45] : p[0] === XB ? [o * 0.45, Math.sign(dz) * o] : [0, Math.sign(dz) * o]; return P(p[0] + on[0]!, y, p[1] + on[1]!); }, tip = P(XR, RIDGE, ZM), back = P(XW, RIDGE, ZM), q = [[XW, ZS] as V2, ...WALK.slice(1, 5), [XW, ZN] as V2].map(e);
  slope(g, hi, q[0]!, q[1]!, tip, back, CH.slate, { gutter: CH.copper }); slope(g, hi, q[4]!, q[5]!, back, tip, CH.slate, { gutter: CH.copper }); g.use(CH.slate); for (let i = 1; i < 4; i++) facet(g, null, q[i]!, q[i + 1]!, tip); g.use(CH.copper); if (hi) { for (let i = 1; i < 5; i++) beam(g, q[i]!, tip, 0.24, 0.16, [0, 1, 0], false); beam(g, back, tip, 0.3, 0.2, [0, 1, 0]); for (let i = 1; i < 4; i++) beam(g, q[i]!, q[i + 1]!, 0.18, 0.16, [0, 1, 0], false); } g.lathe(tip[0], tip[2], [[0.22, RIDGE - 0.1], [0.28, RIDGE + 0.3], [0.08, RIDGE + 0.5], [0.05, RIDGE + 0.9]], hi ? 6 : 4); cross(g, F(XR, ZM + 1, XR, ZM - 1), 1, RIDGE + 0.85, 0, 1.3, CH.copper, { t: 0.1 });
}
/** Clerestory and aisles west of the free part. */
function aisles(g: Geo, hi: boolean): void {
  for (const s of [1, -1]) {
    const zc = s > 0 ? ZS : ZN, za = s > 0 ? -3009.75 : -3032.7, x0 = s > 0 ? XW - 0.5 : XW, w = s > 0 ? F(XW, zc, XA, zc) : F(XA, zc, XW, zc), n = 3, d = w.len / n; pierced(g, w, hi, T, rect(0, 5.5, w.len, EV), Array.from({ length: n }, (_, i) => light((i + 0.5) * d, 1.5, 8, 8.9, { lights: 2, head: 'none', label: 0.2, bars: 1, glass: CH.amber }))); if (hi) corbels(g, w, 0, w.len, EV - 0.35, 0.56, TRIM, { h: 0.5, d: 0.2, arched: true });
    const f = s > 0 ? F(x0, za, XA, za) : F(XA, za, x0, za), L = f.len, W = 5.3, top = 7.7, b = L / 3; pierced(g, f, hi, T, rect(0, 0, L, W), [0, 1, 2].map((i) => light((i + 0.5) * b, 1.75, 2, 3.6, { lights: 2, label: 0.24, glass: i % 2 ? CH.amber : CH.blue })));
    if (hi) { plinth(g, f, 0, L, 1.1, TRIM, 0.18); course(g, f, 0, L, W - 0.3, 0.26, 0.16); for (const u of [0.45, b, 2 * b, L - 0.45]) buttress(g, f, u - 0.36, u + 0.36, 0, [{ y: 2.9, p: 0.95, slope: 0.6 }, { y: 4.5, p: 0.5, slope: 0.6 }], T, true); }
    slope(g, hi, ...(s > 0 ? [P(x0, W, za + 0.3), P(XA + 0.15, W, za + 0.3), P(XA + 0.15, top, zc), P(x0, top, zc)] as const : [P(XA + 0.15, W, za - 0.3), P(x0, W, za - 0.3), P(x0, top, zc), P(XA + 0.15, top, zc)] as const), CH.slate, { gutter: CH.copper });
    const e = s > 0 ? F(XA, za, XA, zc) : F(XA, zc, XA, za), M = e.len, lo: V2[] = s > 0 ? [[0, 0], [M, 0], [M, top], [0, W]] : [[0, 0], [M, 0], [M, W], [0, top]]; pierced(g, e, hi, T, lo, [s > 0 ? door(M / 2 - 0.1, 1.3, 2.6, { k: 0.95, sill: 0.48, orders: 1, head: 'oak', label: 0.2, panes: false }) : light(M / 2, 1.5, 2.2, 3.8, { lights: 2 })]); g.use(TRIM); beam(g, e.p(s > 0 ? -0.2 : M + 0.2, W - 0.02, -0.12), e.p(s > 0 ? M : 0, top + 0.1, -0.12), 0.5, 0.2, [0.001, 1, 0]);
  }
}
/** What later times set before the raw western end: vestibule, side chapel, turret. */
function west(g: Geo, hi: boolean): void {
  { const f = F(XW, ZN, XW, ZS), L = f.len; pierced(g, f, hi, { ...T, wall: CH.dusk }, gabled(0, L, 0, EV, RIDGE - 0.05), [light(L / 2, 3, 9.2, 11.6, { lights: 3 })]); }
  const PALE = CH.cement; for (const [r, h] of [[RR(-1589.2, -3032.7, XW - 0.02, -3009.85), 7.6], [RR(-1589, -3042.9, -1579.9, -3032.72), 6.2]] as const) { g.use(PALE); g.extrude(r, 0, h, { bottom: false, topMat: CH.soot }); for (const f of Face.ring(r)) { if (hi) course(g, f, 0, f.len, h - 0.18, 0.3, 0.08, CH.lead); if (f.nx < -0.5) continue; const n = Math.round(f.len / 2.4), w = f.len / n; g.use(CH.blue); if (h < 7) for (let i = 0; i < n; i++) for (const v of [1.1, 3.9]) sheet(g, f, rect((i + 0.5) * w - 0.7, v, (i + 0.5) * w + 0.7, v + 1.5), [], 0.03); } }
  // side chapel of grey stone with a little three-sided apse to the east
  const G: Dress = { ...T, wall: CH.grey }, x0 = -1589.3, x1 = -1584.2, xe = -1582.1, z0 = -3008.4, z1 = -2998.7, m = (z0 + z1) / 2, W = 4.8, tip = P(-1585.2, 8.3, m), q: V2[] = [[x0, z1], [x1, z1], [xe, m + 2.1], [xe, m - 2.1], [x1, z0], [x0, z0]]; for (let i = 0; i + 1 < q.length; i++) {
    const a = q[i]!, b = q[i + 1]!, f = F(a[0], a[1], b[0], b[1]), L = f.len, c = L / 2; pierced(g, f, hi, G, rect(0, 0, L, W), i === 0 ? [door(c, 1.5, 2.4, { k: 0.95, sill: 0.31, orders: 1, head: 'glass', label: 0.2 })] : [light(c, 1.1, 1.9, 3.2, { lights: 1, glass: i % 2 ? CH.blue : CH.amber, bars: 2 })]); if (hi) { if (i) plinth(g, f, 0, L, 1, TRIM, 0.14); course(g, f, 0, L, W - 0.28, 0.28, 0.18); }
    const out = 0.25, A = f.p(-0.1, W, out), B = f.p(L + 0.1, W, out), w = P(-1589.3, 8.3, m); g.use(CH.slate); if (i === 0 || i === 4) facet(g, null, A, B, i ? w : tip, i ? tip : w); else facet(g, null, A, B, tip); if (hi && i < 4) { g.use(CH.copper); beam(g, B, tip, 0.16, 0.12, [0, 1, 0], false); }
  }
  g.use(CH.grey); { const f = F(x0, z0, x0, z1); sheet(g, f, [[0, 0], [f.len, 0], [f.len, W], [f.len / 2, 8.25], [0, W]]); }
  // turret: rendered shaft, stepped needle of copper
  const c = P(-1583.6, 0, -3010.9), n = hi ? 16 : 7; g.use(PALE); g.lathe(c[0], c[2], [[1.25, 0], [1.25, 12.6]], n); g.use(CH.copper); g.lathe(c[0], c[2], hi ? [[1.25, 12.6], [1.5, 12.65], [1.5, 12.85], [0.95, 13.5], [0.95, 13.5], [0.95, 14], [0.95, 14], [0.6, 14.4], [0.6, 14.4], [0.6, 14.9], [0.6, 14.9], [0.3, 15.3], [0.04, 19]] : [[1.5, 12.6], [0.6, 14.4], [0.04, 19]], n); cross(g, F(-1583.6, -3009.9, -1583.6, -3011.9), 1, 18.9, 0, 1.2, CH.copper, { t: 0.09 }); if (hi) { g.use(CH.dark); for (const v of [7.6, 10.2]) for (const f of [F(-1584, -3009.655, -1583.2, -3009.655), F(-1582.355, -3010.5, -1582.355, -3011.3)]) sheet(g, f, rect(0.26, v, 0.54, v + 1.1), [], 0.02); }
}
function build(hi: boolean): Geo { const g = new Geo(); apse(g, hi); roof(g, hi); aisles(g, hi); west(g, hi); return clean(g); }

export const stAlban: LandmarkDef = {
  id: 'st-alban-the-martyr', name: 'St. Alban the Martyr', blurb: 'The beginning of a cathedral. The Anglican diocese built the chancel by 1891, then the money ran out; St. James stayed its cathedral, and this became the chapel of a school.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-1582, -3033, -1553, -3009)], view: lookFrom(-1530.5, -3001, -1561, -3018),
  build() {
    const e = F(XA, -3009.75, XA, ZS), s = F(-1589.3, -2998.7, -1584.2, -2998.7), lights: PropLight[] = [e.p(2, 4.2, 0.8), s.p(2.5, 4, 0.8)].map((pos) => ({ pos, color: [1, 0.82, 0.58], intensity: 8, range: 7 })), free = WALK.flatMap((p) => [p[0], p[1]]);
    return { geo: build(true), far: build(false), lights, solid: [RR(XW, ZN, XA, ZS), RR(XW, -3032.7, XA, ZN), RR(XW - 0.5, ZS, XA, -3009.75), RR(-1589.2, -3042.9, -1579.9, -3032.7), RR(-1589.2, -3032.7, XW, -3009.8), RR(-1589.3, -3009.8, -1582.4, -2998.7)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))).concat([free]) };
  },
};
