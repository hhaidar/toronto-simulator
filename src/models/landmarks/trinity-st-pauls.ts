/**
 * Trinity-St. Paul's United Church, Bloor Street West at Robert Street, built 1887-89 as Trinity Methodist Church by Langley and Burke: Romanesque in dark, rock-faced sandstone from the Credit Valley.
 * The plan is a cross with four equal arms round a square lantern; a great wheel of a window in each street gable, the tower with its open belfry on the corner, a stair hall under a steep red roof to the south,
 * and to the west a porch, a small tower and the gabled house of the Sunday school. Plan and tops follow OpenStreetMap and the City's survey, the two street fronts photographs; the back is a guess (docs/credits/north-annex.md).
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { CH, coping, corbels, door, facet, gabled, hood, pierced, plinth, rose, slope, win, type Dress, type Hole, type Win } from './church-kit.ts';
import { Face, arch, clean, lookFrom, rect, reveal, ringRect, sheet, slab } from './kit.ts';
import { M } from './mats.ts';
import { romanesque } from './romanesque.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -1292, OZ = -2597, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ], RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
/** The sandstone of its walls, darkened by a hundred and thirty years of the street. */
const STONE = defineMaterial('trinity.stone', { color: [0.285, 0.24, 0.205], rough: 0.94, tex: 'brick_buff', texSize: 7.5 }), TRIM = CH.plum, T: Dress = { wall: STONE, trim: TRIM, roof: CH.slate, metal: CH.tin, frame: CH.oak }, RED = CH.russet, RO = romanesque({ stone: STONE, trim: TRIM, carve: TRIM, frame: CH.oak, slate: RED, copper: CH.tin });
/** Round-arched window. */
const light = (c: number, w: number, v0: number, vs: number, o: Partial<Win> = {}): Win => win(c, w, v0, vs, { k: 0.5, label: 0.2, bars: 2, depth: 0.34, head: 'none', ...o });
const slit = (c: number, w: number, v0: number, vs: number): Win => light(c, w, v0, vs, { label: 0.12, bars: 0, sill: false, glass: CH.dark, depth: 0.28 });
const course = (g: Geo, f: Face, u0: number, u1: number, v: number, h = 0.26, d = 0.14): void => { g.use(TRIM); slab(g, f, u0, v, u1, v + h, 0, d); };

/** Walls of the cross: the arm to the north between XA and XB, the one to the east between ZA and ZB. */
const XA = -1298.7, XB = -1286, ZA = -2602.7, ZB = -2591, NZ = -2611.6, SZ = -2583.6, EX = -1273.7, WX = -1310.8, XM = (XA + XB) / 2, ZM = (ZA + ZB) / 2, EAVE = 9, RIDGE = 16.4;

/** Street gable to the north: a great arch in the wall, in it three wheels above a row of seven lights. */
function north(g: Geo, hi: boolean): void {
  const f = F(XB, NZ, XA, NZ), L = f.len, m = L / 2, R = 4, vs = 7.7, k = (RIDGE - EAVE) / m, a = arch(m - R, 5, m + R, vs, R, hi ? 14 : 6);
  const inner: Hole[] = [rose(m, 9.05, 1.8, { spokes: 12, ring: 0.2, depth: 0.2, glass: CH.amber }), ...[-1, 1].map((s) => rose(m + s * 2.75, 8.35, 0.68, { spokes: 0, ring: 0.14, depth: 0.2, glass: CH.ruby })), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => light(m + i * 1.05, 0.72, 5.3, 6.4, { label: 0, depth: 0.2, sill: false, bars: 1 }))];
  pierced(g, f, hi, T, rect(0, 0, L, 4.7), [-2.6, 0, 2.6].map((x) => light(m + x, 0.95, 2, 3.2))); g.use(STONE); const y = 12.4, e = (RIDGE - y) / k; sheet(g, f, [[0, 4.7], [L, 4.7], [L, EAVE], [m + e, y], [m - e, y], [0, EAVE]], hi ? [a] : []);
  pierced(g, f, hi, T, [[m - e, y], [m + e, y], [m, RIDGE]], [-0.75, 0, 0.75].map((x) => slit(m + x, 0.34, 12.8, x ? 13.4 : 14)));
  const q = hi ? f.sub(0, L, 0, -0.42) : f; if (hi) { g.use(TRIM); reveal(g, f, a, 0, -0.42); hood(g, f, m, R * 2, vs, 0.5, 0, 0.6, 0.12, 0, 8); pierced(g, q, hi, T, a, inner); course(g, f, m - R - 0.6, m + R + 0.6, 4.62, 0.38, 0.18); } else for (const h of inner) if (h.is === 'rose') pierced(g, f.sub(0, L, 0, 0.03), hi, T, [], [h]); else if (h.is === 'win' && h.c === m) pierced(g, f, hi, T, [], [light(m, 7, 5.3, 6.6, { k: 0 })]);
  gableTrim(g, hi, f);
}
/** Coping, finial, corner shafts and plinth of a street gable. */
function gableTrim(g: Geo, hi: boolean, f: Face): void {
  const L = f.len, m = L / 2; coping(g, f, -0.3, EAVE - 0.2, m, RIDGE + 0.14, L + 0.3, TRIM, { w: 0.6, t: 0.26, d: 0.18, caps: hi }); const t = f.p(m, 0, -0.12); g.use(TRIM); g.lathe(t[0], t[2], [[0.24, RIDGE], [0.2, RIDGE + 0.6], [0.36, RIDGE + 0.75], [0.12, RIDGE + 1], [0, RIDGE + 1.5]], hi ? 6 : 4);
  for (const u of [0.1, L - 0.1]) { const p = f.p(u, 0, 0.1); RO.shaft(g, hi, p[0], p[2], 4.4, 11.6, 0.55, { foot: 1.1, cap: 2.5, segs: 10 }); if (hi) { g.use(TRIM); g.lathe(p[0], p[2], [[0.56, 11], [0.7, 11.15], [0.7, 11.45], [0.56, 11.6]], 10); } } if (hi) plinth(g, f, 0, L, 1.3, STONE, 0.18);
}
/** Street gable to the east: one wheel above two double windows. */
function east(g: Geo, hi: boolean): void {
  const f = F(EX, ZB, EX, ZA), L = f.len, m = L / 2; pierced(g, f, hi, T, gabled(0, L, 0, EAVE, RIDGE), [rose(m, 9.1, 2.25, { spokes: 12, ring: 0.45, depth: 0.45, glass: CH.amber }), ...[-2.05, 2.05].map((x) => light(m + x, 2.3, 2.9, 4.7, { lights: 2, head: 'wheel', label: 0.34, depth: 0.4 })), ...[-0.75, 0, 0.75].map((x) => slit(m + x, 0.34, 12.8, x ? 13.4 : 14))]);
  if (hi) { course(g, f, 0.6, L - 0.6, 6.35); g.use(CH.dark); for (const x of [-2.6, -1.5, 1.5, 2.6]) sheet(g, f, rect(m + x - 0.35, 0.35, m + x + 0.35, 1.05), [], 0.2); } gableTrim(g, hi, f);
}

/** Tower on the corner: portals to both streets, slits, a belfry one can see through, a steep red roof between four stone cones. */
const TX0 = -1281.1, TX1 = -1273.55, TZ0 = -2610.2, TZ1 = -2602.65, BELL = 14.6, TOP = 21.6, TIP = 31;
function tower(g: Geo, hi: boolean): void {
  const ring = RR(TX0, TZ0, TX1, TZ1), cx = (TX0 + TX1) / 2 - OX, cz = (TZ0 + TZ1) / 2 - OZ, h = (TX1 - TX0) / 2;
  for (const f of Face.ring(ring)) {
    const L = f.len, c = L / 2, street = f.nz < -0.5 || f.nx > 0.5; pierced(g, f, hi, T, rect(0, street || f.nx < -0.5 ? 0 : 6, L, BELL), [slit(c, 0.55, street ? 7.4 : 9.2, 10), ...[-1.3, 0, 1.3].map((x) => slit(c + x, 0.42, 11.7, 13)), ...(street ? [door(c, 2.3, 3.7, { k: 0.5, sill: 1.15, orders: 3, head: 'glass', label: 0.4, door: M.wood, tread: 0.3 })] : [])]);
    const w = 2.7, bell = arch(c - w / 2, 15.9, c + w / 2, 18.7, w / 2, hi ? 10 : 4); g.use(STONE); if (hi) { sheet(g, f, rect(0, BELL, L, TOP), [bell]); reveal(g, f, bell, 0, -0.75); sheet(g, f.back(-0.75), rect(0, 15.8, L, TOP), [bell]); hood(g, f, c, w, 18.7, 0.5, 0, 0.42, 0.1, 0, 6); for (const [a, b] of [[0, c - w / 2 - 0.42], [c + w / 2 + 0.42, L]] as const) course(g, f, a, b, 18.45, 0.24, 0.1); g.use(TRIM); slab(g, f, c - w / 2 - 0.2, 15.65, c + w / 2 + 0.2, 15.9, 0, 0.16); }
    else { sheet(g, f, rect(0, BELL, L, TOP)); g.use(CH.dark); sheet(g, f, bell, [], 0.06); }
    if (hi) { corbels(g, f, 0, L, BELL - 0.3, 0.62, TRIM, { h: 0.45, d: 0.2 }); course(g, f, 0, L, 6.55); course(g, f, 0, L, 10.95, 0.22, 0.12); if (street) { plinth(g, f, 0, 1.1, 1.3, STONE, 0.2); plinth(g, f, L - 1.1, L, 1.3, STONE, 0.2); } }
  }
  if (hi) { g.use(CH.dark); g.cap(ring, 15.85); g.box(cx, TOP - 0.3, cz, h * 1.9, 0.1, h * 1.9, 'yY'); g.quad([cx - h, TOP - 0.3, cz - h], [cx + h, TOP - 0.3, cz - h], [cx + h, TOP - 0.3, cz + h], [cx - h, TOP - 0.3, cz + h]); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const x = cx + sx * h, z = cz + sz * h; RO.shaft(g, hi, x, z, BELL - 1.2, TOP + 0.6, 0.62, { foot: 1.2, cap: 3.1, segs: 10 }); if (hi) { g.use(TRIM); g.lathe(x, z, [[0.62, TOP - 0.1], [0.78, TOP + 0.05], [0.78, TOP + 0.4], [0.62, TOP + 0.6]], 10); } }
  const e = h + 0.32, eave = ringRect(cx - e, cz - e, cx + e, cz + e); RO.courses(g, hi, ring, true, 0, [], TOP); g.use(RED); RO.pyramid(g, eave, TOP + 0.24, [cx, TIP, cz]); if (hi) RO.hips(g, [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]): [V3, V3] => [[cx + a! * e, TOP + 0.24, cz + b! * e], [cx, TIP, cz]]), 0.2); RO.spike(g, [cx, TIP - 0.3, cz], 1.7, 0.18);
}

/** Two slopes of a roof whose ridge runs along x or z. */
function roof(g: Geo, hi: boolean, x0: number, z0: number, x1: number, z1: number, eave: number, ridge: number, alongX: boolean, mat = CH.slate): void {
  const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, o = { gutter: CH.tin }; if (alongX) { slope(g, hi, P(x0, eave, z1), P(x1, eave, z1), P(x1, ridge, zm), P(x0, ridge, zm), mat, o); slope(g, hi, P(x1, eave, z0), P(x0, eave, z0), P(x0, ridge, zm), P(x1, ridge, zm), mat, o); }
  else { slope(g, hi, P(x1, eave, z1), P(x1, eave, z0), P(xm, ridge, z0), P(xm, ridge, z1), mat, o); slope(g, hi, P(x0, eave, z0), P(x0, eave, z1), P(xm, ridge, z1), P(xm, ridge, z0), mat, o); }
}
function body(g: Geo, hi: boolean): void {
  roof(g, hi, XA - 0.1, NZ + 0.3, XB + 0.1, SZ - 0.2, EAVE, RIDGE, false); roof(g, hi, WX + 0.2, ZA - 0.1, EX - 0.3, ZB + 0.1, EAVE, RIDGE, true);
  g.use(STONE); for (const [f, y] of [[F(XB, ZA, XB, NZ), 0], [F(XA, NZ, XA, ZA), 0], [F(XA, ZA, WX, ZA), 5], [F(WX, ZB, XA, ZB), 7], [F(XA, ZB, XA, SZ), 7]] as const) sheet(g, f, rect(0, y, f.len, EAVE));
  // lantern over the crossing: a square room of windows under a flat lid
  { const h = 3.4, y0 = 12, y1 = 18.6; for (const f of Face.ring(RR(XM - h, ZM - h, XM + h, ZM + h))) { g.use(CH.slate); sheet(g, f, rect(0, y0, f.len, y1)); g.use(CH.stone); slab(g, f, -0.25, y1, f.len + 0.25, y1 + 0.4, 0, 0.25, 'lrt'); slab(g, f, 0, 16.6, f.len, 16.8, 0, 0.1); g.use(CH.amber); if (!hi) sheet(g, f, rect(0.3, 16.9, f.len - 0.3, y1 - 0.1), [], 0.05); else for (let i = 0; i < 5; i++) sheet(g, f, rect(0.25 + i * 1.28, 16.9, 1.43 + i * 1.28, y1 - 0.12), [], 0.04); } g.use(CH.lead); g.cap(RR(XM - h - 0.25, ZM - h - 0.25, XM + h + 0.25, ZM + h + 0.25), y1 + 0.4); }
  // bay between the northern gable and the tower: a pair of windows over a half-round one
  { const f = F(TX0, -2609.3, XB, -2609.3), L = f.len, c = L / 2; pierced(g, f, hi, T, rect(0, 0, L, 8.5), [...[-0.75, 0.75].map((x) => light(c + x, 0.95, 5.6, 7)), light(c, 2.9, 2.2, 2.7, { lights: 3, label: 0.32, bars: 0 })]); if (hi) { course(g, f, 0, L, 4.85); corbels(g, f, 0, L, 8.35, 0.5, TRIM, { h: 0.35, d: 0.16 }); plinth(g, f, 0, L, 1.3, STONE, 0.18); } slope(g, hi, P(XB - 0.2, 8.55, -2609.6), P(TX0, 8.55, -2609.6), P(TX0, 15.05, -2599.5), P(-1291.6, 15.05, -2599.5), CH.slate, { gutter: CH.tin }); }
  // stair hall at the south-east corner, a tent of red slate over it, and a lean-to in the corner behind
  const hx = -1281.2, W = 9.2, cx = (hx + EX) / 2, cz = (ZB + SZ) / 2; for (const f of Face.ring(RR(hx, ZB, EX, SZ))) {
    const L = f.len, c = L / 2, e = f.nx > 0.5, s = f.nz > 0.5; if (f.nz < -0.5) { g.use(STONE); sheet(g, f, rect(0, 8, L, W)); continue; } pierced(g, f, hi, T, rect(0, f.nx < -0.5 ? 8 : 0, L, W), e ? [door(c, 2, 3.3, { k: 0.5, sill: 1.15, orders: 2, head: 'glass', label: 0.36, door: M.wood, tread: 0.3 }), ...[-1.1, 0, 1.1].map((x) => light(c + x, 0.6, 6.4, 7.9))] : s ? [-1.4, 1.4].map((x) => light(c + x, 0.9, 5.4, 7.2)) : []);
    if (hi) { corbels(g, f, 0, L, W - 0.2, 0.6, CH.oak, { h: 0.5, d: 0.35 }); if (e || s) course(g, f, 0, L, 5.75); if (s) plinth(g, f, 0, L, 1.3, STONE, 0.18); }
  }
  { const o = 0.5, r = RR(hx - o, ZB - o, EX + o, SZ + o), t: V3 = P(cx, 18.6, cz); g.use(RED); RO.pyramid(g, r, W, t); if (hi) RO.hips(g, [0, 1, 2, 3].map((i): [V3, V3] => [[r[i * 2]!, W, r[i * 2 + 1]!], t]), 0.2); RO.spike(g, [t[0], t[1] - 0.2, t[2]], 1.3, 0.16); const c = P(EX, 0, SZ); RO.shaft(g, hi, c[0], c[2], 4.6, 10.4, 0.5, { foot: 1, cap: 2.4, segs: 10 }); }
  { const f = F(XB, SZ, hx, SZ); pierced(g, f, hi, T, rect(0, 0, f.len, 7.8), [light(f.len / 2, 1.1, 2.4, 4.6)]); slope(g, hi, P(hx, 7.8, SZ + 0.25), P(XB, 7.8, SZ + 0.25), P(-1291.2, 14.2, -2594.2), P(hx, 14.2, -2594.2), CH.slate, { gutter: CH.tin }); }
  // back of the southern arm and the flat corner beside it
  { const f = F(XA, SZ, XB, SZ), L = f.len; pierced(g, f, hi, T, gabled(0, L, 0, EAVE, RIDGE), [rose(L / 2, 9.6, 1.5, { spokes: 0, ring: 0.3 }), ...[-3, 0, 3].map((x) => light(L / 2 + x, 1.3, 3.2, 5.6))]); coping(g, f, -0.2, EAVE - 0.15, L / 2, RIDGE + 0.12, L + 0.2, TRIM, { w: 0.5, t: 0.24, caps: false }); }
  { const r = [-1310.8, -2591, -1310.8, -2580.4, -1305.1, -2580.4, -1305.1, -2583.6, XA + 0.05, -2583.6, XA + 0.05, -2591].map((v, i) => v - (i % 2 ? OZ : OX)); g.use(STONE); g.extrude(r, 0, 7.6, { bottom: false, topMat: CH.soot }); if (hi) for (const f of Face.ring(r)) if (f.nz > 0.5 || f.nx > 0.5) { course(g, f, 0, f.len, 7.35, 0.3, 0.12); if (f.nz > 0.5) { g.use(CH.blue); for (let u = 1.4; u < f.len - 0.6; u += 2.2) sheet(g, f, rect(u - 0.4, 2.2, u + 0.4, 4.4), [], 0.03); } } }
  { const f = F(WX, ZA, WX, ZB); g.use(STONE); sheet(g, f, gabled(0, f.len, 7, EAVE, RIDGE)); coping(g, f, -0.2, EAVE - 0.15, f.len / 2, RIDGE + 0.12, f.len + 0.2, TRIM, { w: 0.5, t: 0.24, caps: false }); }
}
/** West of the northern gable: porch, small tower, and the Sunday school with its aisle. */
function west(g: Geo, hi: boolean): void {
  { const f = F(XA, -2609.8, -1306.4, -2609.8), L = f.len; pierced(g, f, hi, T, rect(0, 0, L, 5.7), [door(L * 0.56, 1.9, 2.9, { k: 0.5, sill: 0.64, orders: 2, head: 'oak', label: 0.32, door: M.wood, tread: 0.3 }), light(1.35, 0.8, 1.9, 3.2)]); if (hi) { corbels(g, f, 0, L, 5.5, 0.55, TRIM, { h: 0.35, d: 0.16 }); } slope(g, hi, P(XA, 5.7, -2610), P(-1310.7, 5.7, -2610), P(-1310.7, 9.6, ZA + 0.5), P(XA, 9.6, ZA + 0.5), CH.slate, { gutter: CH.tin }); }
  const S0 = -1323.5, S1 = -1310.7, N = -2612.6, S = -2582, sm = (S0 + S1) / 2;
  { const f = F(S1 - 0.6, N, S0, N), L = f.len, m = L - (sm - S0), o: V2[] = [[0, 0], [L, 0], [L, 8.6], [m, 15.2], [0, 8.9]]; pierced(g, f, hi, T, o, [light(m, 3, 6.6, 9.2, { lights: 3, head: 'none', label: 0.36, depth: 0.4 }), ...[-3.6, 3.6].map((x) => light(m + x, 1.2, 5.6, 7.2)), ...[-3.4, -1.15, 1.15, 3.4].map((x) => light(m + x, 1.35, 2, 3.7, { label: 0.24 })), slit(m, 0.4, 12.2, 13.2)]); coping(g, f, -0.1, 8.7, m, 15.36, L + 0.2, TRIM, { w: 0.55, t: 0.24, d: 0.16, caps: hi }); if (hi) { course(g, f, 0, L, 4.95); plinth(g, f, 0, L, 1.3, STONE, 0.18); } }
  roof(g, hi, S0 - 0.15, N + 0.3, S1 + 0.1, S, 8.6, 15.2, false); { const f = F(S0, S, S1, S); g.use(STONE); sheet(g, f, gabled(0, f.len, 0, 8.6, 15.2)); const e = F(S1, -2610, S1, ZA); sheet(g, e, rect(0, 5, e.len, 8.7)); const b = F(S1, S, S1, -2591); sheet(g, b, rect(0, 0, b.len, 8.7)); const w = F(S0, N, S0, S); sheet(g, w, rect(0, 0, w.len, 8.6)); }
  // small tower
  { const r = RR(-1311.5, -2613.5, -1306.4, -2608.5), H = 12.2; for (const f of Face.ring(r)) { const L = f.len, c = L / 2, n = f.nz < -0.5; pierced(g, f, hi, T, rect(0, n ? 0 : f.nz > 0.5 ? 8 : 0, L, H), [...[-0.75, 0.75].map((x) => light(c + x, 0.85, 9, 10.6, { label: 0.18 })), ...(n ? [...[-0.75, 0.75].map((x) => light(c + x, 0.75, 5.8, 7.3)), light(c, 1.3, 2, 3.5)] : [])]); if (hi) { corbels(g, f, 0, L, H - 0.2, 0.6, TRIM, { h: 0.4, d: 0.2 }); course(g, f, 0, L, 8.4); if (n) { course(g, f, 0, L, 4.95); plinth(g, f, 0, L, 1.3, STONE, 0.18); } } } const c = P((-1311.5 - 1306.4) / 2, 17.8, (-2613.5 - 2608.5) / 2), e = 2.95; g.use(RED); RO.pyramid(g, ringRect(c[0] - e, c[2] - e, c[0] + e, c[2] + e), H, c); RO.spike(g, [c[0], c[1] - 0.2, c[2]], 1.2, 0.14); }
  // low aisle on the west side, its corners cut off
  { const r = [-1326.1, -2609.5, -1330.5, -2603.6, -1330.6, -2589.2, -1325.3, -2583.7, S0 + 0.02, -2583.7, S0 + 0.02, -2609.5].map((v, i) => v - (i % 2 ? OZ : OX)); for (const f of Face.ring(r)) { if (f.nx > 0.5) continue; const n = Math.max(1, Math.round(f.len / 3.4)); pierced(g, f, hi, T, rect(0, 0, f.len, 5.8), f.len > 2 ? Array.from({ length: n }, (_, i) => light(((i + 0.5) * f.len) / n, 1.15, 2, 3.6, { label: hi ? 0.2 : 0 })) : []); if (hi) course(g, f, 0, f.len, 5.55, 0.25, 0.16); g.use(CH.slate); facet(g, null, f.p(0, 5.8, 0.15), f.p(f.len, 5.8, 0.15), P(S0, 8.3, Math.max(-2606, Math.min(-2587, f.p(f.len, 0)[2] + OZ))), P(S0, 8.3, Math.max(-2606, Math.min(-2587, f.p(0, 0)[2] + OZ)))); } }
}
function build(hi: boolean): Geo { const g = new Geo(); north(g, hi); east(g, hi); tower(g, hi); body(g, hi); west(g, hi); return clean(g); }

export const trinityStPauls: LandmarkDef = {
  id: 'trinity-st-pauls', name: "Trinity-St. Paul's United Church", blurb: 'Built in 1889 as Trinity Methodist Church, of dark sandstone from the Credit Valley, by Langley and Burke. Its hall holds the congregation and the baroque orchestra Tafelmusik.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-1331, -2613.6, -1273, -2580.2)], view: lookFrom(-1264, -2632, -1282, -2606),
  build() {
    const n = F(TX1, TZ0, TX0, TZ0), e = F(TX1, TZ1, TX1, TZ0), s = F(EX, SZ, EX, ZB), lights: PropLight[] = [n.p(3.8, 5, 1), e.p(3.8, 5, 1), s.p(3.7, 5, 1)].map((pos) => ({ pos, color: [1, 0.8, 0.55], intensity: 12, range: 8 }));
    return { geo: build(true), far: build(false), lights, solid: [RR(-1310.8, -2609.8, EX, SZ), RR(XA, NZ, XB, -2609), RR(-1311.5, -2613.5, -1306.4, -2608.5), RR(-1323.5, -2612.6, -1310.6, -2582), RR(-1330.5, -2609.4, -1323.4, -2583.8), RR(-1310.8, -2583.8, -1305.1, -2580.4)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) };
  },
};
