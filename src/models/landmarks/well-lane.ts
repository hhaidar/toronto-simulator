/**
 * The covered lane of The Well with West Avenue: the sunken street and its shops, arcades and galleries on both sides, footbridges, stairs and escalators,
 * and the glass roof, a lattice of white steel that swells between the houses. Written in world metres after well-plan.ts.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { escalator } from './escalator.ts';
import { FacadeStyle, PANES, rec, type BuildingRec } from './facade.ts';
import { Face, beam, lerp, pathOffset, rect, ringOffset, sheet, slab } from './kit.ts';
import { INK, fit } from './signage.ts';
import type { PropLight } from './types.ts';
import { B, bays, bench, bridge, CLEAR_GLASS, downlights, facesOf, flight, guard, hedge, post, pylon, ribs, sconce, shopfront, strip, table, tub, turned, type Row } from './well-parts.ts';
import { BACK_C, BACK_E, BACK_W, CROSS, EDGE_E, EDGE_W, END, LV, NORTH_C, NORTH_E, NORTH_W, OVER, PIT_E, PIT_W, ROOF, SOUTH, WEST } from './well-plan.ts';

const { low, up, gallery, third, brick, soffit } = LV;
const BELOW: Row = { v0: low + 0.03, v1: -1.62, w: 0.76, deep: 0.6 }, WALK: Row = { v0: up, v1: 4.75, w: 0.74, deep: 0.9 }, TERRACE: Row = { v0: gallery, v1: 10.2, w: 0.74, deep: 0.9 }, WINDOW: Row = { v0: 12.1, v1: 14.7, w: 0.56, deep: 0.3, bars: 2 };
/** Forked columns at the north end of the roof. The planters on the pavement stand in streets.json. */
const TREES = [[-1345.4, 47], [-1331.4, 47]] as const;
/** House behind the bend of the lane, at the end of the yard on Wellington Street West. */
const STUMP = [-1222.6, 84, -1222.6, 85.6, -1217.4, 88, -1210.5, 91.9, -1210.5, 84];
/** Gallery on the south side: its edge, 3.9 m in front of the shops. */
const LEDGE = pathOffset(SOUTH.slice(2, 10), -3.9);

/** Middles of the two escalators along END, on the side without benches; the railing is open there and nowhere else. */
const RIDES = [1.9, 4], RAIL = [RIDES[0]! - 0.85, RIDES[1]! + 0.85] as const, onEnd = (u: number, d = 0): V2 => { const p = Face.from(END[0]!, END[1]!, END[2]!, END[3]!).p(u, 0, d); return [p[0], p[2]]; };
// ---- below the pavement ------------------------------------------------------------------------------------------------------------------------------------------
const wall = (g: Geo, f: Face, v0: number, v1: number, mat: number, u0 = 0, u1 = f.len): void => { g.use(mat); sheet(g, f, rect(u0, v0, u1, v1)); };
/** Dark brick wall of the sunken street with `n` shops between u0 and u1. */
function dark(g: Geo, hi: boolean, f: Face, u0 = 0, u1 = 0, n = 0): void {
  if (n) { bays(g, hi, f, n, low, up, B.dark, [BELOW], u0, u1); if (hi) for (let i = 0; i <= n; i++) sconce(g, f, Math.min(f.len - 0.12, Math.max(0.12, lerp(u0, u1, i / n))), -2.6); } else wall(g, f, low, up, B.dark);
  g.use(M.concrete); slab(g, f, 0, up - 0.32, f.len, up + 0.02, -0.34, 0.07, 'lr');
}
function sunken(g: Geo, hi: boolean): void {
  g.use(B.pave); for (const r of [PIT_W, PIT_E]) { g.cap(r, low); g.cap(ringOffset(r, 0.4), low - 0.012); } const deck = [-1283.4, 71, -1283.4, 79.2, -1271.2, 83.9, -1271.2, 72.78]; g.cap(deck, low); g.use(M.concreteDark); g.cap(deck, -0.75, false); // East Avenue on its deck
  for (const f of [Face.from(-1283.4, 71, -1283.4, 79.2), Face.from(-1271.2, 83.9, -1271.2, 72.78)]) { g.use(B.black); slab(g, f, 0, -0.75, f.len, up + 0.02, -0.3, 0.05, 'lr'); if (hi) { g.use(B.glow); slab(g, f, 0.3, -0.8, f.len - 0.3, -0.76, -0.02, 0.02, 'lrt'); } }
  dark(g, hi, Face.from(-1283.4, 71, -1270.45, 72.89)); dark(g, hi, Face.from(-1271.2, 83.9, -1283.4, 79.2));
  const { x0, x1, z0, z1, stair } = WEST; dark(g, hi, Face.from(x0, z1, x0, z0), 13.7, 60.3, 9); dark(g, hi, Face.from(x1, z0, x1, 70.2), 13.7, 21.9, 2); dark(g, hi, Face.from(x1, 78.7, x1, z1), 0.5, 29.6, 6); dark(g, hi, Face.from(x1, 70.2, -1326.2, 70.2));
  dark(g, hi, facesOf(turned(EDGE_W))[0]!, 0.6, 49.2, 9); const [e, ...es] = facesOf(turned(EDGE_E)) as [Face, ...Face[]]; dark(g, hi, e, 10.6, 58, 9); for (const f of es) dark(g, hi, f, 0.3, f.len - 0.3, 3); { const [a, b] = facesOf(NORTH_C) as [Face, Face]; dark(g, hi, a); dark(g, hi, b.sub(0, 53.4), 0.4, 42.8, 8); }
  for (const [id, names] of [['wellL1', ['MEN ZONE', 'STEEL N INK', null, null, null]], ['wellL2', []], ['wellL3', []], ['wellL4', []], ['wellL5', ['MUJI', null, null]], ['wellL6', [null, null, 'BHC CHICKEN']], ['wellL7', []], ['wellL8', ['WELLINGTON MARKET']], ['wellL9', ['WELLINGTON MARKET']], ['wellL10', ['WELLINGTON MARKET']], ['wellL11', ['SHOPPERS DRUG MART', null]], ['wellL12', []], ['wellL13', []]] as const) { shopfront(g, hi, id, -1.2); marquee(g, hi, id, names); }
  flight(g, hi, Face.from(x1, z1, x0, z1), low, up, stair, 5); flight(g, hi, Face.from(x0, z0, x1, z0), low, up, stair, 5);
  // escalators at the corner
  const f = Face.from(END[0]!, END[1]!, END[2]!, END[3]!); wall(g, f, low, up, B.dark); g.use(M.concrete); slab(g, f, 0, up - 0.32, f.len, up + 0.02, -0.34, 0.07, 'lr');
  for (const u of RIDES) escalator(g, hi, f, u, low, up + 0.02, { steel: B.silver, clad: M.steelDark, glass: CLEAR_GLASS });
}
/** Names over the shops of the sunken street stand out on the brick, not behind it. */
function marquee(g: Geo, hi: boolean, id: string, names: readonly (string | null)[]): void {
  names.forEach((t, i) => { const s = MARQUEE[id]?.[i]; if (!t || !s) return; const [f, u0, u1] = s; g.use(B.black); slab(g, f, u0, -1.5, u1, -0.72, 0, 0.12); fit(g, hi, f, 'sans', t, u0 + 0.25, u1 - 0.25, -1.33, 0.42, INK.white, { d: 0.13, depth: 0, tol: 0.02 }); });
}
const N1 = facesOf(NORTH_W)[0]!, SE = facesOf(turned(EDGE_E)), SW = facesOf(turned(EDGE_W))[0]!, WW = Face.from(WEST.x0, WEST.z1, WEST.x0, WEST.z0), NC = facesOf(NORTH_C)[1]!;
const MARQUEE: Record<string, [Face, number, number][]> = { wellL1: [[N1, 1.4, 6.8], [N1, 9.4, 14.8]], wellL5: [[NC, 9, 14]], wellL6: [[SW, 0, 0], [SW, 0, 0], [SW, 37.6, 43.6]], wellL8: [[SE[1]!, 4.4, 11.2]], wellL9: [[SE[2]!, 4.4, 11.2]], wellL10: [[SE[3]!, 3.8, 10.6]], wellL11: [[WW, 15, 22.6]] };

// ---- arcades and galleries ------------------------------------------------------------------------------------------------------------------------------------------
/** One stretch of the brick side: piers from the sunken street to the third floor, arcade and gallery behind them. `gates`: bays where a footbridge lands, as wall:bay:floor. */
function brickSide(g: Geo, hi: boolean, front: number[], back: number[], counts: number[], halls: readonly (readonly [Parameters<typeof shopfront>[2], readonly (string | null)[]])[], ends: readonly [boolean, boolean], gates: readonly string[]): void {
  const ring = strip(front, back); g.use(M.wood); g.cap(ring, 4.8, false); g.cap(ring, 10.25, false); g.use(B.pave); g.cap(ring, gallery); g.cap(ring, up + 0.006); for (const [id, names] of halls) shopfront(g, hi, id, id[4] === 'T' ? 10.25 : 4.8, names);
  facesOf(front).forEach((f, i) => { const n = counts[i]!; bays(g, hi, f, n, low, brick, B.brick, [BELOW, WALK, TERRACE, WINDOW]); g.use(B.black); slab(g, f, 0, brick - 0.16, f.len, brick + 0.06, -0.4, 0.1, 'lr');
    for (let k = 0; k < n; k++) { const a = f.p(((k + 0.13) * f.len) / n, 0, -0.35), b = f.p(((k + 0.87) * f.len) / n, 0, -0.35); for (const [y, l] of [[up, 0], [gallery, 1]] as const) if (!gates.includes(`${i}:${k}:${l}`)) guard(g, hi, [a[0], a[2], b[0], b[2]], y); } if (hi) for (let k = 0; k <= n; k += 1) { const u = Math.min(f.len - 0.2, Math.max(0.2, (k * f.len) / n)); sconce(g, f, u, 3.4); sconce(g, f, u, -2.6); } });
  const m = front.length, side = (a: V2, b: V2): void => { const f = Face.from(a[0], a[1], b[0], b[1]); bays(g, hi, f, 1, up, brick, B.brick, [{ ...WALK, w: 0.6 }, { ...TERRACE, w: 0.6 }]); if (hi) guard(g, hi, [f.p(f.len * 0.2, 0, -0.35)[0], f.p(f.len * 0.2, 0, -0.35)[2], f.p(f.len * 0.8, 0, -0.35)[0], f.p(f.len * 0.8, 0, -0.35)[2]], gallery); };
  if (ends[0]) side([back[0]!, back[1]!], [front[0]!, front[1]!]); if (ends[1]) side([front[m - 2]!, front[m - 1]!], [back[back.length - 2]!, back[back.length - 1]!]);
  if (hi) { const mid = front.map((v, i) => (v + back[i]!) / 2); downlights(g, mid, 4.79, 2.6); downlights(g, mid, 10.24, 3.4); }
}
/** Under the office block: round concrete columns, steel edges and rust-red ribs. */
function officeSide(g: Geo, hi: boolean): void {
  const ring = strip(NORTH_C, BACK_C); g.use(M.wood); g.cap(ring, 4.9, false); g.use(B.pave); g.cap(ring, gallery); g.cap(ring, up + 0.006); shopfront(g, hi, 'wellN5', 4.9, ['Design Republic', 'Black Rooster Decor', null, 'De Mello Coffee']); shopfront(g, hi, 'wellT9', soffit, []);
  for (const [f, len] of facesOf(BACK_C).map((q, i) => [q, i ? 9.7 : q.len] as const)) { g.use(B.umber); sheet(g, f, rect(0, up, len, brick)); } g.use(B.grey); g.cap(STUMP, brick); g.use(B.umber); sheet(g, Face.from(-1210.5, 84, -1222.6, 84), rect(0, 0.1, 12.1, brick)); shopfront(g, hi, 'wellC3', 4.2, []); shopfront(g, hi, 'wellC4', 4.2, []); const front = NORTH_C.slice(2), f = facesOf(front)[0]!; ribs(g, hi, facesOf(NORTH_C)[0]!, 0, 5.5, 4.7, gallery, 0.6); ribs(g, hi, f, 0, f.len, 4.7, gallery, 0.6); guard(g, hi, pathOffset(NORTH_C, -0.2), gallery); guard(g, hi, pathOffset([NORTH_C[0]!, NORTH_C[1]!, NORTH_C[2]!, NORTH_C[3]!, END[0]!, END[1]!], -0.1), up); for (let i = 0; i <= 7; i++) { const p = f.p(1 + i * 8.55, 0, -0.75); post(g, hi, p[0], p[2], up, soffit, 0.42); }
  if (hi) { const m = NORTH_C.map((v, i) => (v + BACK_C[i]!) / 2); downlights(g, m, 4.89, 2.6); }
  // south side: shops, the gallery in front of them on columns, its curved edge of ribs
  shopfront(g, hi, 'wellS2', 4.9, ['adidas', null, null, null, 'SEPHORA']); shopfront(g, hi, 'wellS3', 4.9, [null, 'lululemon']); shopfront(g, hi, 'wellS4', 4.9, ['lululemon'], { ink: INK.red }); for (const id of ['wellT5', 'wellT6', 'wellT7'] as const) shopfront(g, hi, id, soffit, []);
  const back = SOUTH.slice(2, 10), r = [...turned(back), ...LEDGE]; g.use(M.wood); g.cap(r, 4.9, false); g.use(B.pave); g.cap(r, gallery); for (const q of facesOf(turned(LEDGE))) { ribs(g, hi, q, 0, q.len, 4.45, gallery + 0.02, 0.45); const n = Math.max(1, Math.round(q.len / 8.2)); for (let i = 0; i < n; i++) { const p = q.p(((i + 0.5) / n) * q.len, 0, -0.7); post(g, hi, p[0], p[2], up, soffit, 0.4); } } guard(g, hi, pathOffset(LEDGE, 0.15), gallery); { const a = LEDGE.slice(-2), b = back.slice(-2); guard(g, hi, [...a, ...b], gallery); }
  if (hi) downlights(g, LEDGE.map((v, i) => (v + back[i]!) / 2), 4.89, 2.6);
  // underside of the block over the lane, and its north front over the glass roof
  g.use(B.soffit); g.cap(OVER, soffit - 0.04, false); for (const q of facesOf([-1208.8, 92.7, -1230.1, 92.4, -1267.1, 91.8, -1270.1, 93.2, -1271.3, 95.9])) ribs(g, hi, q, 0, q.len, third - 0.4, brick + 0.4, 0.55, B.rust, 0.42);
  if (hi) for (const d of [-3, -8]) downlights(g, pathOffset(SOUTH.slice(4, 10), d), soffit - 0.05, 4.2, 0.16);
}

// ---- roof -----------------------------------------------------------------------------------------------------------------------------------------------------------
const OPEN = new Set([2, 11, 20, 24]), EDGES = ROOF.length / 2, corner = (i: number): V2 => [ROOF[(i % EDGES) * 2]!, ROOF[(i % EDGES) * 2 + 1]!];
const within = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ax = r[i]!, az = r[i + 1]!, bx = r[j]!, bz = r[j + 1]!; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; } return c; }, inside = (x: number, z: number): boolean => within(ROOF, x, z);
/** Height of the roof: level along the houses, a hump between them that rises and falls along the way, highest at the south end of West Avenue. */
function crown(x: number, z: number): number {
  let d = 99; for (let i = 0; i < EDGES; i++) { if (OPEN.has(i)) continue; const [ax, az] = corner(i), [bx, bz] = corner(i + 1), dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); }
  const k = 0.5 - 0.5 * Math.cos((Math.PI * Math.min(d, 12.2)) / 12.2); return brick + 0.25 + k * (2.9 + 0.55 * Math.cos((x + 1338.6) * 0.24) * Math.cos((z - 125.2) * 0.24));
}
function roof(g: Geo, hi: boolean): void {
  const s = hi ? 3.8 : 7.6, w = hi ? 0.14 : 0.3, at = (p: number, q: number): V2 => [((p + q) * s) / 2, ((p - q) * s) / 2], P = ([x, z]: V2): V3 => [x, crown(x, z), z], p0 = Math.floor(-1307 / s), p1 = Math.ceil(-1080 / s), q0 = Math.floor(-1480 / s), q1 = Math.ceil(-1295 / s);
  const cut = (a: V2, b: V2): V2 => { let l = 0, r = 1; for (let i = 0; i < 9; i++) { const m = (l + r) / 2; if (inside(lerp(a[0], b[0], m), lerp(a[1], b[1], m))) l = m; else r = m; } return [lerp(a[0], b[0], l), lerp(a[1], b[1], l)]; };
  const bar = (a: V2, b: V2, thin = !hi): void => { const A = P(a), C = P(b); if (Math.hypot(A[0] - C[0], A[2] - C[2]) < 0.2) return; if (!thin) beam(g, A, C, w, 0.24, [0, 1, 0], false); else { const dx = C[0] - A[0], dz = C[2] - A[2], l = Math.hypot(dx, dz), nx = (-dz / l) * w * 0.5, nz = (dx / l) * w * 0.5; g.quad2([A[0] - nx, A[1], A[2] - nz], [C[0] - nx, C[1], C[2] - nz], [C[0] + nx, C[1], C[2] + nz], [A[0] + nx, A[1], A[2] + nz]); } };
  for (let p = p0; p <= p1; p++) for (let q = q0; q <= q1; q++) {
    const a = at(p, q), ia = inside(...a); g.use(B.white); for (const b of [at(p + 1, q), at(p, q + 1)]) { const ib = inside(...b); if (ia && ib) bar(a, b); else if (ia) bar(a, cut(a, b)); else if (ib) bar(b, cut(b, a)); }
    // every second line of the lattice is a flat strip
    if (hi) for (const [c, d] of [[at(p, q + 0.5), at(p + 1, q + 0.5)], [at(p + 0.5, q), at(p + 0.5, q + 1)]] as const) { const ic = inside(...c), id = inside(...d); if (ic && id) bar(c, d, true); else if (ic) bar(c, cut(c, d), true); else if (id) bar(d, cut(d, c), true); }
    if (hi && ia) { const b = at(p + 1, q), c = at(p + 1, q + 1), d = at(p, q + 1); if (inside(...b) && inside(...c) && inside(...d)) { g.use(CLEAR_GLASS); const y = (v: V2): V3 => { const r = P(v); return [r[0], r[1] + 0.14, r[2]]; }; g.quad(y(a), y(d), y(c), y(b)); } }
  }
  g.use(B.white); for (let i = 0; i < EDGES; i++) { const a = corner(i), b = corner(i + 1), n = OPEN.has(i) ? (hi ? 12 : 4) : hi ? Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 14)) : 1; for (let k = 0; k < n; k++) beam(g, P([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)]), P([lerp(a[0], b[0], (k + 1) / n), lerp(a[1], b[1], (k + 1) / n)]), OPEN.has(i) ? 0.55 : 0.4, OPEN.has(i) ? 0.95 : 0.45, [0, 1, 0], false); }
  // forked struts from brackets on the walls, forked columns at the open ends
  if (hi) for (let i = 0; i < EDGES; i++) { if (OPEN.has(i) || i === 14) continue; const a = corner(i), b = corner(i + 1), f = Face.from(b[0], b[1], a[0], a[1]), n = Math.floor(f.len / 9.5), u0 = OPEN.has((i + 1) % EDGES) ? 2.1 : f.len / n / 2, u1 = f.len - (OPEN.has((i + EDGES - 1) % EDGES) ? 2.1 : f.len / n / 2); for (let k = 0; k < n; k++) { const u = n < 2 ? f.len / 2 : lerp(u0, u1, k / (n - 1)); g.use(B.white); slab(g, f.back(), f.len - u - 0.3, 11, f.len - u + 0.3, 11.7, 0, 0.01, 'lrtb'); slab(g, f, u - 0.28, 11, u + 0.28, 11.75, -0.02, 0.6); for (const e of [-1.7, 1.7]) { const t = f.p(u + e, 0, 1.6); beam(g, f.p(u + e * 0.08, 11.7, 0.36), [t[0], crown(t[0], t[2]) - 0.1, t[2]], 0.24, 0.36, [f.nx, 0, f.nz], false); } } }
  for (const [x, z] of TREES) { g.use(B.white); g.cylinder([x, up, z], [x, 9.6, z], 0.3, 0.24, hi ? 12 : 5, false); for (const [dx, dz] of [[-2.6, -1.4], [2.6, -1.4], [-2.6, 1.4], [2.6, 1.4]] as const) { const y = inside(x + dx, z + dz) ? crown(x + dx, z + dz) : crown(x, z); beam(g, [x, 9.4, z], [x + dx, y - 0.1, z + dz], 0.18, 0.26, [0, 0, 1], false); } }
}

// ---- things to look at ----------------------------------------------------------------------------------------------------------------------------------------------
function things(g: Geo, hi: boolean): void {
  const row = (path: readonly number[], every: number, y: number): void => { const f = facesOf(path); let k = 0; for (const q of f) { const n = Math.max(1, Math.round(q.len / every)); for (let i = 0; i < n; i++, k++) { const p = q.p(((i + 0.5) / n) * q.len, 0); if (k % 2) { if (hi) bench(g, p[0], y, p[2], q.ux, q.uz); } else tub(g, hi, p[0], y, p[2], 0.72, 0.75, 0.85); } } };
  row([-1338.4, 63, -1338.4, 107], 5, low); row([-1330, 73.6, -1285, 74], 5.4, low); row([-1268, 78.8, -1254.6, 82.4, -1240.4, 88.2, -1226.6, 94.8, -1186, 116.6], 5.6, low); if (hi) { hedge(g, [-1299.4, 75.9, -1323.6, 75.8], low); hedge(g, [11.2, 34].flatMap((u) => { const p = SE[0]!.p(u, 0, 2.95); return [p[0], p[2]]; }), low); for (let i = 0; i < 9; i++) table(g, -1322 + i * 2.6, low, 77.4, i * 0.9); for (let i = 0; i < 8; i++) { const p = SE[0]!.p(13 + i * 2.6, 0, 1.7); table(g, p[0], low, p[2], i * 1.1); } }
  pylon(g, hi, -1337, low, 72.6, 0, 1); pylon(g, hi, -1351.6 + 13.4, up, 156, 1, 0); pylon(g, hi, -1162.4, up, 132, 0.3, 0.95);
  if (hi) for (const [x, z, ux, uz] of [[-1349.2, 68, 0, 1], [-1349.3, 88, 0, 1], [-1327.5, 98, 0, 1], [-1277.4, 74.3, 1, 0.14], [-1277.4, 80.2, 1, 0.38], [-1334, 40, 1, 0]] as const) { const l = Math.hypot(ux, uz); bench(g, x, up, z, ux / l, uz / l); }
}
/** Rails round the openings, footbridges at both levels. */
function crossings(g: Geo, hi: boolean): void {
  const { x0, x1, z0, z1 } = WEST, w = CROSS.west; guard(g, hi, [x0 - 0.12, z0, x0 - 0.12, z1], up); guard(g, hi, [x1 + 0.12, z1, x1 + 0.12, 78.82, w - 2.4, 78.85], up); guard(g, hi, [w + 2.4, 78.85, -1283.3, 79.35, -1283.3, 70.9], up); guard(g, hi, [w - 2.4, 70.08, x1 + 0.12, 70.08, x1 + 0.12, z0], up); guard(g, hi, [w + 2.4, 70.08, -1326.3, 70.08], up);
  const [ax, az, bx, bz] = CROSS.mid, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), gap = (s: number): V2 => [bx + (dz / l) * s, bz - (dx / l) * s]; guard(g, hi, [-1271.1, 72.9, -1271.1, 84.02, -1257.35, 87.42, ...gap(-2)], up); guard(g, hi, [...gap(2), -1242.95, 92.82, -1228.85, 99.22, -1177.6, 126.95, ...onEnd(RAIL[1])], up); guard(g, hi, [END[0]!, END[1]!, ...onEnd(RAIL[0])], up);
  bridge(g, hi, [w, 69.9], [w, 79], up, 4.6); bridge(g, hi, [ax + 0.1, az - 0.3], [bx - 0.1, bz + 0.3], up, 3.9); bridge(g, hi, [-1318.2, 69.9], [-1319.3, 81.7], gallery, 3); bridge(g, hi, [ax + 0.1, az - 0.3], [bx - 0.2, bz + 0.6], gallery, 3); bridge(g, hi, [-1207, 98.4], [-1212.2, 107.8], gallery, 3);
  { const x = -1328.9, f = Face.from(x, 59.2, x, 70.2); g.use(B.black); slab(g, f, 0, gallery - 0.5, f.len, gallery - 0.02, -3.6, 0.05); g.use(M.wood); g.cap([x, 59.2, x, 70.2, -1325.3, 70.2, -1325.3, 59.2], gallery - 0.51, false); g.use(B.pave); g.cap([x, 59.2, x, 70.2, -1325.3, 70.2, -1325.3, 59.2], gallery + 0.004); guard(g, hi, [-1325.4, 59.25, x, 59.25], gallery); guard(g, hi, [x, 62.7, x, 70.2, -1326.2, 70.2], gallery); }
  for (const z of [61, 110.5]) bridge(g, hi, [-1350, z], [z < 70 ? -1328.9 : -1326.3, z], gallery, 3.2); bridge(g, hi, [-1283.6, 69.2], [-1270, 71], gallery, 3); bridge(g, hi, [-1283, 85.6], [-1270.6, 92.6], gallery, 3);
}
export function lane(g: Geo, hi: boolean): void {
  sunken(g, hi); brickSide(g, hi, NORTH_W, BACK_W, [8], [['wellN1', ['BMO', 'Accent & Co', 'Puppy Sphere']], ['wellT1', []]], [true, true], ['0:1:1']);
  brickSide(g, hi, NORTH_E, BACK_E, [3, 3, 3], [['wellN2', ['STRUCTUBE']], ['wellN3', []], ['wellN4', ['Kit and Ace']], ['wellT2', []], ['wellT3', []], ['wellT4', []]], [true, false], ['1:1:0', '1:1:1']); officeSide(g, hi); crossings(g, hi); roof(g, hi); things(g, hi);
}
/** Windows behind the brick of the third floor. */
export const LANE_BODIES = (): BuildingRec[] => { const o = { name: 'The Well', use: 3, wall: [138, 82, 62] as [number, number, number], glass: [60, 72, 78] as [number, number, number], trim: [60, 60, 62] as [number, number, number], floorH: 4.1, bayW: 2.4, tier: 1 as const, skin: PANES }; return [rec(strip(pathOffset(NORTH_W, -0.32), BACK_W), third, brick - 0.12, FacadeStyle.GlassCurtain, { ...o, seed: 81 }), rec(strip(pathOffset(NORTH_E, -0.32), BACK_E), third, brick - 0.12, FacadeStyle.GlassCurtain, { ...o, seed: 82 })]; };
/** Ceiling lamps of the arcades, lamps over the sunken street, light on the roof. */
export function laneLights(): PropLight[] {
  const down = (x: number, y: number, z: number, intensity: number, range: number, color: V3 = [1, 0.84, 0.62]): PropLight => ({ pos: [x, y, z], color, intensity, range, dir: [0, -1, 0], cone: 1.35 });
  return [...[60, 84, 104].map((z) => down(-1338.4, -0.4, z, 26, 13)), ...[[-1316, 74.6], [-1295, 74.9], [-1262, 80.8], [-1240, 88.6], [-1216, 100.4], [-1194, 112.4]].map(([x, z]) => down(x!, -0.5, z!, 26, 13)), ...[[-1315, 68.4], [-1294, 68.8], [-1261, 73.2], [-1231, 84], [-1205, 97.2], [-1183, 109.6]].map(([x, z]) => down(x!, 4.6, z!, 20, 10)), ...[[-1258, 89.6], [-1232, 99.4], [-1208, 112], [-1186, 123.4]].map(([x, z]) => down(x!, 4.7, z!, 18, 10)), down(-1163, 11.6, 131, 60, 20, [1, 0.88, 0.7])];
}
/** Openings nobody walks into: West Avenue and the lane up to the first footbridge, on to East Avenue, from there to the second, on to the escalators; those are open where somebody gets on and off. */
export const LANE_SOLID = (): number[][] => {
  const { x0, x1, z0, z1 } = WEST, w = CROSS.west, [ax, az, bx, bz] = CROSS.mid, dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), off = (x: number, z: number, s: number): V2 => [x + (dz / l) * s, z - (dx / l) * s];
  return [[x0 - 0.15, z0 - 0.1, x0 - 0.15, z1 + 0.1, x1 + 0.15, z1 + 0.1, x1 + 0.15, 78.8, w - 2.3, 78.8, w - 2.3, 70.1, x1 + 0.15, 70.1, x1 + 0.15, z0 - 0.1], [w + 2.3, 70.1, w + 2.3, 78.9, -1283.3, 79.4, -1283.3, 70.7, -1326.2, 70], [-1271.4, 72.7, -1271.4, 84.2, -1257.4, 87.5, ...off(bx, bz, -1.95), ...off(ax, az, -1.95), -1254.1, 76.9], [...off(ax, az, 1.95), ...off(bx, bz, 1.95), -1242.9, 92.9, -1228.8, 99.3, -1177.7, 127, ...onEnd(RAIL[1], -0.2), ...RIDES.toReversed().flatMap((u) => [[0.85, -1.45], [0.5, -1.45], [0.5, 0.1], [-0.5, 0.1], [-0.5, -1.45], [-0.85, -1.45]].flatMap(([s, d]) => onEnd(u + s!, d))), ...onEnd(RAIL[0], -0.2), -1172.4, 117.4, -1219.2, 91.5, -1224.2, 89.2, -1238.7, 82.6], STUMP];
};
/** Discs that fill a ring, so that nobody who comes down from the air is set down over the sunken street, between its railings. */
function fill(r: readonly number[]): [number, number, number][] {
  const xs = r.filter((_, i) => i % 2 === 0), zs = r.filter((_, i) => i % 2), all: [number, number, number][] = [], o: [number, number, number][] = [];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.8) for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.8) if (within(r, x, z)) { let d = 99; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, ax = r[i]!, az = r[i + 1]!, dx = r[j]! - ax, dz = r[j + 1]! - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z)); } if (d > 0.3) all.push([x, z, d]); }
  for (const q of all.sort((a, b) => b[2] - a[2])) if (!o.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < p[2])) o.push(q); return o;
}
/** Piers and columns in the way of whoever walks through the arcades. */
export const LANE_LOOSE = (): [number, number, number][] => [
  ...LANE_SOLID().flatMap(fill),
  ...([[NORTH_W, [8]], [NORTH_E, [3, 3, 3]]] as const).flatMap(([p, n]) => facesOf(p).flatMap((f, i) => Array.from({ length: n[i]! + 1 }, (_, k): [number, number, number] => { const q = f.p((k * f.len) / n[i]!, 0, -0.45); return [q[0], q[2], 0.68]; }))),
  ...Array.from({ length: 8 }, (_, i): [number, number, number] => { const q = NC.p(1 + i * 8.55, 0, -0.75); return [q[0], q[2], 0.45]; }), ...facesOf(turned(LEDGE)).flatMap((q) => { const n = Math.max(1, Math.round(q.len / 8.2)); return Array.from({ length: n }, (_, i): [number, number, number] => { const p = q.p(((i + 0.5) / n) * q.len, 0, -0.7); return [p[0], p[2], 0.42]; }); }),
  ...TREES.map(([x, z]): [number, number, number] => [x, z, 0.35]),
];
