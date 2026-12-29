/**
 * Walmer Road Baptist Church at Lowther Avenue: the Sunday school of 1889 and the great church of 1892 by Langley and Burke, the link between them of 1913 by Burke, Horwood and White.
 * Dark rock-faced stone below, red-brown brick above. The front looks east over Walmer Road: three deep doorways under three lancets, a battered tower with a brick belfry on the corner, a round stair under a green copper cone
 * at the other end. Heights are scaled from the elevations in the City's report of 2024, the plan from OpenStreetMap; the north side and the back are a guess (docs/credits/north-annex.md).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { CH, battlement, buttress, coping, cross, door, gabled, hoop, pierced, pinnacle, plinth, slope, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { Face, beam, clean, lookFrom, rect, ringCircle, ringRect, sheet, slab, steps, text } from './kit.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -1322, OZ = -2889, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
/** Rock-faced sandstone, almost black. */
const DARKSTONE = defineMaterial('walmer.stone', { color: [0.24, 0.222, 0.205], rough: 0.94, tex: 'brick_buff', texSize: 7.5 }), BRICK = CH.red, T: Dress = { wall: BRICK, trim: CH.plum, roof: CH.slate, metal: CH.tin, frame: CH.stone }, S: Dress = { ...T, wall: DARKSTONE };
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.8, label: 0.2, bars: 2, depth: 0.32, ...o });
/** Window under a low arch, and one with a straight head. */
const low = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => light(c, w, v0, vs, { k: 0.52, head: 'none', label: 0.16, ...o });
const course = (g: Geo, f: Face, u0: number, u1: number, v: number, h = 0.22, d = 0.12, mat: number = CH.plum): void => { g.use(mat); slab(g, f, u0, v, u1, v + h, 0, d); };

/** The front stands at X; ridge at ZM; the front gable reaches from ZG to ZN; the walls of the clerestory stand at ZM +- C, those of the aisles at ZS and ZQ. */
const X = -1294.4, BACK = -1324.4, ZM = -2889.35, ZG = -2883.2, ZN = -2895.5, C = 8.9, ZS = -2877.9, ZQ = -2900.6, RIDGE = 18.3, PITCH = 0.878, AISLE = 6.7;

/** Four-sided roof: from the middle to its eave h, foot y, tip t. */
const tent = (g: Geo, x: number, z: number, h: number, y: number, t: number): void => { const r = ringRect(x - h, z - h, x + h, z + h); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.face3([r[i * 2]!, y, r[i * 2 + 1]!], [r[j * 2]!, y, r[j * 2 + 1]!], [x, t, z]); } };

function front(g: Geo, hi: boolean): void {
  const f = F(X, ZG, X, ZN), L = f.len, m = L / 2, SILL = 0.98, D = 2.9, doors = [-1, 0, 1].map((i): Hole => door(m + i * D, 2.02, 3.3, { k: 0.72, sill: SILL, orders: 1, head: 'glass', label: 0.2, tread: 0.1, panes: false }));
  pierced(g, f, hi, S, rect(0, 0, L, 6.3), [...doors, ...[-1, 1].map((s) => light(m + s * 5.3, 0.5, 1.9, 3.1, { bars: 0 }))]);
  pierced(g, f, hi, T, [[0, 6.3], [L, 6.3], [L, 12.9], [m, RIDGE], [0, 12.9]], [...[-1, 0, 1].map((i) => light(m + i * D, i ? 1.05 : 1.25, 6.75, i ? 9.75 : 11.05, { lights: 2, head: 'foils', bars: 3, label: 0.34, k: 0.95, glass: CH.blue, depth: 0.4 })), ...[-2, -1, 0, 1, 2].map((i) => light(m + i * 0.92, 0.42, 13.3, [15.6, 14.8, 14][Math.abs(i)]!, { fill: 'louvres', bars: 0, label: 0.1, sill: false }))]);
  course(g, f, 0, L, 6.2, 0.24, 0.14, CH.soot); course(g, f, m - 2.6, m + 2.6, 13.02, 0.2, 0.12, CH.soot); coping(g, f, -0.1, 12.8, m, RIDGE + 0.12, L + 0.1, CH.soot, { w: 0.55, t: 0.22, d: 0.16, caps: hi });
  if (hi) { // pale tracery in the heads of the doorways, and the arches of moulded brick between them
    const z = -0.42; g.use(CH.stone); for (const i of [-1, 0, 1]) { const c = m + i * D; for (const [x, v] of [[-0.42, 3.62], [0.42, 3.62], [0, 4.2]] as const) hoop(g, f, c + x, v, 0.22, 0.34, z, 8); slab(g, f, c - 1.01, 3.1, c + 1.01, 3.24, -0.52, z + 0.02, 'lr'); }
    for (const u of [m - D * 1.5 - 0.1, m + D * 1.5 + 0.1]) { const p = f.p(u, 0, 0.35); g.use(CH.iron); g.cylinder([p[0], 0.15, p[2]], [p[0], 2.6, p[2]], 0.05, 0.04, 6, false); g.use(CH.amber); g.lathe(p[0], p[2], [[0.07, 2.6], [0.17, 2.85], [0.1, 3.05]], 8); g.use(CH.tin); g.lathe(p[0], p[2], [[0.32, 3], [0.05, 3.2], [0, 3.35]], 8); }
  }
  // one broad flight of steps before the three doors
  const a = m - D * 1.5 - 0.3, b = m + D * 1.5 + 0.3, n = 5, d0 = 0.7; g.use(CH.soot); steps(g, f, a, b, 0.15, hi ? n : 1, (SILL - 0.15) / (hi ? n : 1), hi ? 0.36 : 1.8, d0); g.quad(f.p(a, SILL, d0), f.p(b, SILL, d0), f.p(b, SILL, 0), f.p(a, SILL, 0)); for (const [p, q] of [[f.p(a, 0, 0), f.p(a, 0, d0)], [f.p(b, 0, d0), f.p(b, 0, 0)]] as const) g.quad(p, q, [q[0], SILL, q[2]], [p[0], SILL, p[2]]); if (hi) { g.use(CH.iron); for (const u of [m - D / 2, m + D / 2]) g.tube([f.p(u, SILL, d0 - 0.2), f.p(u, SILL + 0.9, d0 - 0.2), f.p(u, 1.05, d0 + 1.9), f.p(u, 0.15, d0 + 1.9)], 0.022, 4); }
  { const p = f.p(L - 0.1, 0, 0); g.use(BRICK); g.cylinder([p[0], 6.3, p[2]], [p[0], 14.1, p[2]], 0.42, 0.42, hi ? 8 : 4, false); g.use(CH.plum); g.lathe(p[0], p[2], [[0.42, 14.1], [0.56, 14.25], [0.56, 14.5], [0, 15.4]], hi ? 8 : 4); }
}

/** Tower: walls of stone that lean inwards, a belfry of brick between four corner turrets, a pyramid of slate. */
function tower(g: Geo, hi: boolean): void {
  const h = 2.8, cx = X - h, cz = ZG + h, r = RR(cx - h, cz - h, cx + h, cz + h), x = cx - OX, z = cz - OZ, STONE = 14.6, TOP = 20.6, w = new Geo();
  for (const f of Face.ring(r)) { const L = f.len, c = L / 2, s = f.nz > 0.5, e = f.nx > 0.5, holes: Hole[] = s ? [...[-0.7, 0.7].map((o) => light(c + o, 0.5, 6.7, 9.5, { bars: 0 })), light(c, 0.7, 1.9, 3.2), light(c, 0.32, 12.2, 13.2, { bars: 0, label: 0.12 })] : e ? [light(c, 0.5, 9.9, 11.9, { bars: 0 }), light(c - 0.6, 0.5, 3.9, 5.7, { bars: 0 })] : [light(c, 0.5, 11.4, 13, { bars: 0 })]; pierced(w, f, hi, S, rect(0, s || e ? 0 : 5, L, STONE), holes); if (hi) { if (s || e) plinth(w, f, -0.16, L + 0.16, 1.7, DARKSTONE, 0.18); course(w, f, -0.1, L + 0.1, STONE - 0.2, 0.3, 0.16, CH.soot); } }
  const q = w.pos; for (let i = 0; i < q.length; i += 3) { const k = 1 + 0.13 * Math.max(0, 1 - q[i + 1]! / STONE); q[i] = x + (q[i]! - x) * k; q[i + 2] = z + (q[i + 2]! - z) * k; } g.append(w);
  for (const f of Face.ring(r)) { const L = f.len, c = L / 2; pierced(g, f, hi, T, rect(0, STONE, L, TOP), [-1.25, 0, 1.25].map((o) => light(c + o, 0.86, 15.15, 18.35, { fill: 'louvres', k: 0.9, label: 0.18, depth: 0.45, bars: 0 }))); if (hi) { course(g, f, 0.4, L - 0.4, 18.2, 0.12, 0.05); course(g, f, 0, L, 19.75, 0.2, 0.12); course(g, f, 0, L, TOP - 0.3, 0.3, 0.22); } }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const u = x + a * (h - 0.12), v = z + b * (h - 0.12), t = 0.5; g.use(BRICK); g.box(u, (STONE - 0.2 + 22) / 2, v, t * 2, 22 - STONE + 0.2, t * 2, 'yY'); g.use(CH.plum); if (hi) { g.box(u, 22.05, v, t * 2 + 0.26, 0.22, t * 2 + 0.26); g.box(u, STONE + 0.05, v, t * 2 + 0.2, 0.3, t * 2 + 0.2); } g.use(CH.slate); tent(g, u, v, hi ? t + 0.12 : t, hi ? 22.15 : 22, 23.6); }
  const o = hi ? 0.15 : 0, E: V3[] = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]): V3 => [x + a! * (h + o), TOP, z + b! * (h + o)]), tip: V3 = [x, 29, z]; g.use(CH.slate); for (let i = 0; i < 4; i++) g.face3(E[i]!, E[(i + 1) % 4]!, tip); g.use(CH.copper); if (hi) for (const e of E) beam(g, e, tip, 0.2, 0.14, [0, 1, 0], false); g.lathe(x, z, [[0.2, 28.4], [0.26, 28.9], [0.07, 29.3], [0.14, 29.6], [0, 30.4]], hi ? 6 : 4);
}
/** Round stair at the north end of the front. */
function stair(g: Geo, hi: boolean): void {
  const x = -1294.6 - OX, z = -2898.35 - OZ, n = hi ? 16 : 8, A = 7, tip = 11.9; for (const f of Face.ring(ringCircle(x, z, 3.1, n))) { if (f.nx < -0.75) continue; const c = f.len / 2; pierced(g, f, hi, S, rect(0, 0, f.len, 4.75), Math.abs(f.nz) < 0.3 && hi ? [light(c, 0.4, 2, 3.4, { bars: 0, label: 0 })] : []); if (hi) { pierced(g, f, hi, T, rect(0, 4.75, f.len, A), [light(c, 0.62, 5.1, 6.35, { k: 0, bars: 0, label: 0, depth: 0.22, sill: false })]); course(g, f, 0, f.len, 4.72, 0.22, 0.12, CH.soot); course(g, f, 0, f.len, 6.6, 0.3, 0.14); } else { g.use(BRICK); sheet(g, f, rect(0, 4.75, f.len, A)); g.use(CH.blue); sheet(g, f, rect(0.4, 5.1, f.len - 0.4, 6.3), [], 0.04); } }
  g.use(CH.copper); g.lathe(x, z, hi ? [[3.5, A - 0.05], [3.52, A + 0.1], [3.1, A + 0.65], [0.05, tip]] : [[3.5, A], [0.05, tip]], n); if (hi) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); beam(g, [x + c * 3.1, A + 0.66, z + s * 3.1], [x + c * 0.1, tip, z + s * 0.1], 0.06, 0.08, [0, 1, 0], false); } g.use(CH.plum); g.lathe(x, z, [[0.12, tip - 0.1], [0.26, tip + 0.15], [0.1, tip + 0.4], [0.16, tip + 0.6], [0, tip + 0.9]], hi ? 6 : 4);
}

/** Aisles, clerestory, transept and roof of the church. */
function nave(g: Geo, hi: boolean): void {
  const e = C + 0.45, y = RIDGE - PITCH * e, bays = [0, 1, 2, 3].map((i) => 2.05 + i * 4.1); slope(g, hi, P(BACK, y, ZM + e), P(X - 0.3, y, ZM + e), P(X - 0.3, RIDGE, ZM), P(BACK, RIDGE, ZM), CH.slate, { gutter: CH.tin }); slope(g, hi, P(X - 0.3, y, ZM - e), P(BACK, y, ZM - e), P(BACK, RIDGE, ZM), P(X - 0.3, RIDGE, ZM), CH.slate, { gutter: CH.tin });
  for (const s of [1, -1]) {
    const w = s > 0 ? F(BACK, ZM + C, X - 0.4, ZM + C) : F(X - 0.4, ZM - C, BACK, ZM - C), z = s > 0 ? ZS : ZQ, x0 = s > 0 ? -1316.7 : BACK, x1 = s > 0 ? X - 5.4 : X - 0.6, a = s > 0 ? F(x0, z, x1, z) : F(x1, z, x0, z), R = (u: number): number => (s > 0 ? u + (x0 - BACK) : w.len - u - 2);
    g.use(BRICK); sheet(g, w, rect(0, 7.5, w.len, RIDGE - PITCH * C)); for (const b of bays) { const c = s > 0 ? R(b) : b + 3; g.use(CH.stone); slab(g, w, c - 1.4, 8.6, c + 1.4, 10.1, 0, 0.06); g.use(CH.amber); if (hi) for (let i = 0; i < 4; i++) sheet(g, w, rect(c - 1.3 + i * 0.66, 8.72, c - 0.72 + i * 0.66, 9.98), [], 0.085); else sheet(g, w, rect(c - 1.3, 8.7, c + 1.3, 10), [], 0.1); }
    // aisle: a pair of small windows over a wide one in every bay, buttresses with gables between them
    const at = s > 0 ? bays : [3, 8, 13, 18, 23]; pierced(g, a, hi, T, rect(0, 0, a.len, AISLE), at.flatMap((c): Hole[] => [light(c - 0.5, 0.72, 4.85, 5.75, { bars: 0, label: s > 0 ? 0.14 : 0 }), light(c + 0.5, 0.72, 4.85, 5.75, { bars: 0, label: s > 0 ? 0.14 : 0 }), low(c, 2, 1.95, 2.6, { lights: 3, label: s > 0 ? 0.2 : 0 })]));
    if (hi) { plinth(g, a, 0, a.len, 1.25, DARKSTONE, 0.14); course(g, a, 0, a.len, 4.2, 0.18, 0.1); course(g, a, 0, a.len, AISLE - 0.25, 0.25, 0.16); } if (s > 0) for (let i = 1; i < 4; i++) buttress(g, a, i * 4.1 - 0.4, i * 4.1 + 0.4, 0, [{ y: 4, p: 0.85, slope: 0.5 }, { y: 6.6, p: 0.55, gable: 0.7 }], T, hi);
    slope(g, hi, ...(s > 0 ? [P(x0, AISLE, z + 0.25), P(x1, AISLE, z + 0.25), P(x1, 8.55, ZM + C), P(x0, 8.55, ZM + C)] as const : [P(x1, AISLE, z - 0.25), P(x0, AISLE, z - 0.25), P(x0, 8.55, ZM - C), P(x1, 8.55, ZM - C)] as const), CH.slate, { gutter: CH.tin });
  }
  { const f = F(BACK, ZM - C, BACK, ZM + C); g.use(BRICK); sheet(g, f, [[0, 7], [C * 2, 7], [C * 2, RIDGE - PITCH * C], [C, RIDGE], [0, RIDGE - PITCH * C]]); if (hi) { const q = F(BACK, ZQ, BACK, ZM - C); sheet(g, q, [[0, 6], [q.len, 6], [q.len, 8.5], [0, AISLE]]); const t = F(X - 0.6, ZM - C, X - 0.6, ZQ); sheet(g, t, [[0, 5], [t.len, 5], [t.len, AISLE], [0, 8.5]]); } }
  // transept at the far end of the southern side
  const x0 = BACK, x1 = -1316.7, z = -2876.4, f = F(x0, z, x1, z), L = f.len, m = L / 2, EV = 9.3, TOP = 12.8; pierced(g, f, hi, T, gabled(0, L, 0, EV, TOP), [...[-1.75, 0, 1.75].map((o) => light(m + o, 0.95, 5.2, o ? 7.35 : 8.6, { label: 0.2 })), ...[-2.2, 0, 2.2].map((o) => low(m + o, 1.15, 1.95, 3))]); coping(g, f, -0.15, EV - 0.1, m, TOP + 0.12, L + 0.15, CH.plum, { w: 0.5, t: 0.22, d: 0.14, caps: hi }); if (hi) { plinth(g, f, 0, L, 1.25, DARKSTONE, 0.14); course(g, f, 0, L, 4.5, 0.2, 0.12); }
  for (const u of [0.05, L - 0.05]) { const p = f.p(u, 0, 0); pinnacle(g, hi, p[0], p[2], 0.42, 0, 10.4, 12.2, BRICK, CH.plum); }
  g.use(BRICK); for (const [a, b] of [[F(x1, z, x1, ZM + 5), 0], [F(x0, ZM + 5, x0, z), 1]] as const) sheet(g, a, rect(b ? 0 : 0, 0, a.len, EV)); const zi = ZM + 5.5; slope(g, hi, P(x1 + 0.15, EV, z - 0.2), P(x1 + 0.15, EV, zi), P((x0 + x1) / 2, TOP, zi), P((x0 + x1) / 2, TOP, z - 0.2), CH.slate); slope(g, hi, P(x0 - 0.15, EV, zi), P(x0 - 0.15, EV, z - 0.2), P((x0 + x1) / 2, TOP, z - 0.2), P((x0 + x1) / 2, TOP, zi), CH.slate);
  { const c = P(-1320, 0, -2883); g.use(BRICK); g.box(c[0], 14, c[2], 0.9, 5, 0.9, 'y'); }
}
/** The link of 1913: two storeys behind a parapet with battlements, an entrance of its own. */
function link(g: Geo, hi: boolean): void {
  const x0 = -1336.5, x1 = BACK, z = -2878.4, H = 8.1, f = F(x0, z, x1, z), pairs = [2.1, 5.1, 8.2]; pierced(g, f, hi, T, rect(0, 0, f.len, H), [...pairs.flatMap((c) => [-0.5, 0.5].map((o) => low(c + o, 0.78, 5, 6.2, { bars: 1, label: 0.12 }))), low(11, 0.85, 5, 6.2, { bars: 1, label: 0.12 }), ...[1.6, 2.6, 4.6, 5.6, 10.9].map((c) => light(c, 0.85, 1.35, 3.55, { k: 0, bars: 1, label: 0 })), door(8.2, 1.6, 2.65, { k: 0.85, sill: 0.48, orders: 2, head: 'glass', label: 0.3 })]);
  if (hi) { plinth(g, f, 0, 6.6, 0.95, CH.soot, 0.12); plinth(g, f, 9.8, f.len, 0.95, CH.soot, 0.12); course(g, f, 0, f.len, 4.55, 0.18, 0.1); course(g, f, 0, f.len, 7.55, 0.2, 0.14); g.use(CH.dark); text(g, f, 'THE WALMER CENTRE', 11.05, 0.42, 0.2, { center: true, depth: 0.015, d: 0.12, weight: 0.13 }); for (const u of [6.95, 9.45]) { const p = f.p(u, 2.75, 0.22); g.use(CH.amber); g.box(p[0], p[1], p[2], 0.18, 0.4, 0.18); g.use(CH.iron); g.box(p[0], p[1] + 0.25, p[2], 0.26, 0.08, 0.26); } for (const u of [3.6, 6.65]) buttress(g, f, u - 0.25, u + 0.25, 0, [{ y: 4.4, p: 0.3, slope: 0.25 }, { y: 7.4, p: 0.18, slope: 0.2 }], T, true); }
  battlement(g, RR(x0, z, x1, z - 0.45).slice(), H, T, { low: 0.35, h: 0.55, w: 1.5, t: 0.2, hi }); g.use(BRICK); g.extrude(RR(x0, -2901.4, x1, z - 1), 0, H - 0.02, { bottom: false, topMat: CH.soot }); g.use(CH.soot); g.cap(RR(x0, z - 1, x1, z - 0.1), H - 0.02);
}
/** The Sunday school of 1889: a wide gable under painted bargeboards, a tower with a metal pyramid, and the addition behind. */
function school(g: Geo, hi: boolean): void {
  const x0 = -1351.2, xt = -1341.5, x1 = -1336.5, z = -2876.9, f = F(x0, z, xt, z), L = f.len, m = L / 2, EV = 8.1, TOP = 13.4, back = -2895, cream = CH.stone;
  const frame = (q: Face, c: number, w: number, v0: number, v1: number, n: number): void => { g.use(cream); slab(g, q, c - w / 2 - 0.14, v0 - 0.14, c + w / 2 + 0.14, v1 + 0.14, 0, 0.1); g.use(CH.amber); const e = w / n; for (let i = 0; i < (hi ? n : 1); i++) sheet(g, q, hi ? rect(c - w / 2 + i * e + 0.06, v0 + 0.05, c - w / 2 + (i + 1) * e - 0.06, v1 - 0.05) : rect(c - w / 2, v0, c + w / 2, v1), [], 0.13); };
  pierced(g, f, hi, T, gabled(0, L, 0, EV + 0.28, TOP + 0.3), [...[-2.3, 2.3].map((o) => light(m + o, 1.5, 3.85, 5, { k: 0.62, lights: 2, head: 'none', label: 0.2 })), ...[-2.3, 2.3].map((o) => low(m + o, 1.7, 0.95, 2.4, { lights: 2 }))]); frame(f, m, 2.9, 8.3, 11.1, 3); frame(f, m, 6.4, 6.55, 7.85, 6);
  if (hi) { course(g, f, 0, L, 6.05, 0.2, 0.12); course(g, f, 0, L, 3.35, 0.2, 0.12); plinth(g, f, 0, L, 0.7, CH.soot, 0.12); for (const u of [0, L / 2 - 0.3, L - 0.6]) buttress(g, f, u, u + 0.6, 0, [{ y: 5.8, p: 0.25, slope: 0.3 }], T, true); }
  coping(g, f, -0.7, EV - 0.6, m, TOP + 0.3, L + 0.4, cream, { w: 0.16, t: 0.42, d: 0.62, caps: hi }); { const xm = (x0 + xt) / 2, k = (TOP - EV) / (L / 2), o = 0.7; g.use(cream); if (hi) for (const [e, w] of [[xt + 0.4, 0.4], [x0 - o, o]] as const) { const y = EV + 0.3 - k * w, a = P(e, y, z), b = P(e, y, z + 0.6), c = P(xm, TOP + 0.3, z + 0.6), d = P(xm, TOP + 0.3, z); if (e > xm) g.quad(b, a, d, c); else g.quad(a, b, c, d); } slope(g, hi, P(xt + 0.4, EV + 0.35 - k * 0.4, z + 0.62), P(xt + 0.4, EV + 0.35 - k * 0.4, back), P(xm, TOP + 0.35, back), P(xm, TOP + 0.35, z + 0.62), CH.slate); slope(g, hi, P(x0 - o, EV + 0.35 - k * o, back), P(x0 - o, EV + 0.35 - k * o, z + 0.62), P(xm, TOP + 0.35, z + 0.62), P(xm, TOP + 0.35, back), CH.slate); if (hi) { g.use(cream); for (const s of [0, 1]) { const u = s ? L - 0.15 : 0.15; beam(g, f.p(u, EV - 1.2, 0.02), f.p(u, EV + 0.05, 0.55), 0.16, 0.16, [0.001, 1, 0]); } } }
  // tower
  { const H = 10.7, r = RR(xt, z + 0.25 - 5.2, x1, z + 0.25), c = P((xt + x1) / 2, 0, z + 0.25 - 2.6); for (const q of Face.ring(r)) { const s = q.nz > 0.5, l = q.len; pierced(g, q, hi, T, rect(0, 0, l, H), s ? [low(l / 2, 1.9, 3.8, 4.9, { lights: 2 }), low(l / 2, 1.7, 0.95, 2.4, { lights: 2 })] : []); if (s || f.nx) frame(q, l / 2, 2.7, 7.2, 9.9, 3); if (hi && s) { g.use(cream); for (let i = 0; i < 3; i++) hoop(g, q, l / 2 - 0.9 + i * 0.9, 9.45, 0.24, 0.36, 0.16, 8); slab(g, q, l / 2 - 1.35, 8.9, l / 2 + 1.35, 9.02, 0.1, 0.17, 'lr'); course(g, q, 0, l, 6.05, 0.2, 0.12); course(g, q, 0, l, 3.35, 0.2, 0.12); plinth(g, q, 0, l, 0.7, CH.soot, 0.12); } course(g, q, -0.15, l + 0.15, H - 0.35, 0.7, 0.2, cream); } g.use(CH.tin); tent(g, c[0], c[2], 2.95, H + 0.35, 16.6); g.use(CH.plum); g.lathe(c[0], c[2], [[0.1, 16.2], [0.2, 16.6], [0.06, 16.8], [0, 17.2]], hi ? 6 : 4); }
  // low bay to the west, flat parts behind
  { const q = F(-1355.5, -2878.4, x0, -2878.4), l = q.len; pierced(g, q, hi, T, rect(0, 0, l, 8.4), [...[-0.65, 0.65].map((o) => low(l / 2 + o, 0.75, 6.2, 7.2)), light(l / 2 + 0.2, 1.3, 3.8, 5, { k: 0.62, lights: 2, head: 'none' }), door(l / 2, 1.2, 2.5, { k: 0, sill: 0.31, orders: 0, head: 'oak', label: 0 })]); g.use(BRICK); g.box(q.p(0.25, 0)[0], 4.6, q.p(0, 0)[2] - 0.2, 0.7, 9.2, 0.7); if (hi) { course(g, q, 0, l, 8.2, 0.25, 0.12); course(g, q, 0, l, 5.8, 0.18, 0.1); } }
  const block = (a: number, b: number, c: number, d: number, H: number, us: number, vs: readonly number[]): void => { const r = RR(a, b, c, d); g.use(BRICK); g.extrude(r, 0, H, { bottom: false, topMat: CH.soot }); for (const q of Face.ring(r)) { if (hi) course(g, q, -0.1, q.len + 0.1, H - 0.15, 0.3, 0.1); if (q.nx > 0.5) continue; const n = Math.max(1, Math.floor(q.len / us)); g.use(CH.blue); if (hi || q.nz > 0.5) for (const v of vs) for (let i = 0; i < n; i++) { const u = ((i + 0.5) * q.len) / n; sheet(g, q, rect(u - 0.55, v, u + 0.55, v + 1.7), [], 0.03); } } };
  block(-1355.5, back, x0 + 0.05, -2879.4, 8.3, 4, [1.2, 4.6]); g.use(CH.soot); g.cap(RR(-1355.5, -2879.4, x0, -2878.42), 8.3); g.use(BRICK); sheet(g, F(-1355.5, -2879.4, -1355.5, -2878.4), rect(0, 0, 1, 8.3)); block(-1357.7, -2913.9, -1338.3, back, 11.6, 3.4, [1.4, 4.8, 8.2]); block(xt - 0.05, back, x1 - 0.02, -2881, 9.3, 5, []);
  g.use(BRICK); sheet(g, F(x0, back + 0.02, x0, z), rect(0, 0, z - back, EV + 0.2)); sheet(g, F(xt, back, x0, back), gabled(0, xt - x0, 8, EV + 0.28, TOP + 0.3)); sheet(g, F(xt, z, xt, back), rect(0, 7, z - back, EV));
}
function build(hi: boolean): Geo { const g = new Geo(); front(g, hi); tower(g, hi); stair(g, hi); nave(g, hi); link(g, hi); school(g, hi); return clean(g); }

export const walmerBaptist: LandmarkDef = {
  id: 'walmer-road-baptist', name: 'Walmer Road Baptist Church', blurb: 'The church of 1892 was built for the growing congregation of Elmore Harris, with seats in a half circle round the pulpit. The Sunday school beside it is three years older.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-1358.5, -2904, -1291, -2876)], view: lookFrom(-1272, -2866, -1298, -2886),
  build() {
    const f = F(X, ZG, X, ZN), k = F(-1336.5, -2878.4, BACK, -2878.4), lights: PropLight[] = [f.p(1.7, 3.2, 1), f.p(10.6, 3.2, 1), k.p(8.2, 3.6, 0.8)].map((pos) => ({ pos, color: [1, 0.82, 0.58], intensity: 9, range: 8 }));
    return { geo: build(true), far: build(false), lights, solid: [RR(-1300.4, ZG, X, -2877.4), RR(BACK, ZQ, X, ZS), RR(-1297.6, -2901.4, -1291.6, -2895.3), RR(BACK, -2880, -1316.7, -2876.4), RR(-1336.5, -2901.4, BACK, -2878.4), RR(-1351.2, -2895, -1336.5, -2876.7), RR(-1355.5, -2895, -1351, -2878.4), RR(-1357.7, -2913.9, -1338.3, -2895)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) };
  },
};
