/**
 * The former warehouse and head office of Loblaw Groceterias, Bathurst Street and Lake Shore Boulevard West (Sparling, Martin & Forbes, 1928): taken down brick by brick and put up again until 2020, with
 * the supermarket on its second floor, shops along both streets and offices on top, in glass storeys that stand back from the parapet. Facades, bays and heights after the architects' elevations of 2015 and
 * photographs of the old house in the City's heritage report; what is measured and what is guessed: docs/credits/places-loblaws.md. The ground floor with its shops is a record of the city (grounds.ts), the
 * rooms behind the other glass are in halls.ts. Names in plain letters, no emblems.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { hall, type HallName } from './halls.ts';
import { boss, clean, Face, lerp, lookFrom, rect, sheet, shift, slab } from './kit.ts';
import { ADD, DOCK, EAST, EAST_BAYS, EAST_PIERS, FOURTH, NORTH, NORTH_END, NORTH_FROM, NORTH_PIERS, NORTH_W, OX, OZ, RING, ROWS, SOUTH, SOUTH_BAYS, SOUTH_PIERS, STORE, V, WEST, WEST_BAYS, WEST_PIERS, type Bay } from './loblaws-plan.ts';
import { block, corner, cornerFace, glaze, jambs, lamps, lattice, ledge, pier, storeys, W } from './loblaws-walls.ts';
import { eastGround, YARD_LIGHTS, YARD_PIECES, YARD_SOLID } from './loblaws-dock.ts';
import { porch, PORCH_LIGHTS, PORCH_SOLID } from './loblaws-porch.ts';
import { roofs, TERRACE } from './loblaws-roof.ts';
import { canopy, line, names, SIGN_LIGHTS } from './loblaws-signs.ts';
import { LOOSE, STREET } from './loblaws-street.ts';
import { GL } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, Piece, PropLight } from './types.ts';

const HOUSE = shift([...RING], -OX, -OZ), WALLS = Face.ring(HOUSE), west = WALLS[WEST]!, south = WALLS[SOUTH]!, east = WALLS[EAST]!, north = WALLS[NORTH]!;

/** Glass and floor of the rooms behind the three brick storeys: two belong to the store, the third to the offices. */
const rooms = (store: HallName, desks: HallName) => (row: number): [number, number] => (row < 2 ? [hall(store), STORE[0]] : [hall(desks), FOURTH[0]]);
/** Blinds of the store: some are half down, the same ones every day. */
const blind = (salt: number) => (row: number, i: number): number => { const r = Math.abs(Math.sin(salt * 12.9 + row * 78.2 + i * 37.7) * 43758.5) % 1; return row === 2 ? (r < 0.3 ? 0.25 + r : 0) : row === 1 && r < 0.45 ? 0.35 + 0.5 * r : 0; };

/** Everything over the shop fronts of a bay: a dark board for the name and glass up to the frieze. */
function shopHead(g: Geo, x: Geo | null, f: Face, b: Bay, glass: HallName): [number, number] {
  const [a, c] = jambs(g, x, f, b); g.use(W.dark); slab(g, f, a, V.shop - 0.04, c, 3.82, 0, 0.12, 'lr'); glaze(g, f, hall(glass), 0.17, a, 3.82, c, V.open, 0.03); if (x) { x.use(W.sash); lattice(x, f, a, 3.82, c, V.open, 0.06, 4, 1, 0.03); } return [a, c];
}
/** A window over a wall of stone. */
function sill(g: Geo, x: Geo | null, f: Face, b: Bay, glass: HallName, foot = 2.15): void {
  const [a, c] = jambs(g, x, f, b); g.use(W.stone); slab(g, f, a, 0.05, c, foot - 0.14, 0, 0.16, 'lrb'); slab(g, f, a, foot - 0.14, c, foot, 0, 0.23, 'lr'); glaze(g, f, hall(glass), 0.17, a, foot, c, V.open, 0.03); if (x) { x.use(W.sash); lattice(x, f, a, foot, c, V.open, 0.06, 4, 2, 0.03); }
}
/** A steam engine coming up a hill, as a gilded relief as deep as a hand: ragged rock, round boiler with its bands, cab, funnel, wheels, smoke. `s` = the way it goes. */
function engine(x: Geo, f: Face, u: number, v: number, s: number): void {
  const D = 0.3, turn = (l: V2[]): V2[] => { const q = l.map(([a, b]): V2 => [u + s * a, v + b]); return s < 0 ? q.reverse() : q; }, oct = (a: number, b: number, r: number, n = 8): V2[] => turn(Array.from({ length: n }, (_, i): V2 => [a + Math.cos(((i + 0.5) * Math.PI * 2) / n) * r, b + Math.sin(((i + 0.5) * Math.PI * 2) / n) * r])); x.use(W.gold);
  // rock: peaks one behind the other
  for (const [l, d] of [[[[-0.46, -0.6], [0.42, -0.64], [0.48, -0.4], [0.44, -0.1], [0.2, -0.2], [-0.1, -0.24], [-0.42, -0.28], [-0.5, -0.45]], 0.04], [[[-0.44, -0.6], [-0.2, -0.62], [-0.24, -0.42], [-0.36, -0.34], [-0.46, -0.44]], 0.08], [[[-0.2, -0.62], [0.12, -0.63], [0.1, -0.44], [-0.02, -0.33], [-0.16, -0.4]], 0.07], [[[0.1, -0.63], [0.4, -0.63], [0.44, -0.4], [0.32, -0.24], [0.16, -0.36]], 0.09]] as [V2[], number][]) boss(x, f, turn(l), D, D + d);
  // boiler in three strips that make it round, bands, cab with its window and roof, funnel and dome
  const strip = (a0: number, a1: number, r0: number, r1: number, d0: number, d1: number): void => { const [p, q] = s > 0 ? [a0, a1] : [a1, a0], at = (a: number, r: number, d: number) => f.p(u + s * a, v + 0.1 + a * 0.17 + r, d); x.quad(at(p, r0, d0), at(q, r0, d0), at(q, r1, d1), at(p, r1, d1)); }; for (const [r0, r1, d0, d1] of [[-0.14, -0.06, 0.04, 0.13], [-0.06, 0.06, 0.13, 0.13], [0.06, 0.14, 0.13, 0.04]] as const) { strip(-0.14, 0.36, r0, r1, D + d0, D + d1); for (const a of [0.02, 0.18, 0.33]) strip(a - 0.015, a + 0.015, r0, r1, D + d0 + 0.012, D + d1 + 0.012); }
  boss(x, f, turn([[-0.42, -0.08], [-0.13, -0.05], [-0.13, 0.33], [-0.4, 0.3]]), D, D + 0.12); boss(x, f, turn([[-0.46, 0.29], [-0.08, 0.34], [-0.08, 0.38], [-0.46, 0.34]]), D, D + 0.15); boss(x, f, turn([[0.22, 0.24], [0.3, 0.25], [0.33, 0.42], [0.2, 0.41]]), D, D + 0.1); boss(x, f, turn([[0.02, 0.22], [0.11, 0.23], [0.1, 0.31], [0.03, 0.31]]), D, D + 0.09);
  for (const [a, b, r] of [[-0.29, -0.16, 0.1], [-0.04, -0.12, 0.1], [0.2, -0.07, 0.1]] as const) { x.use(W.gold); boss(x, f, oct(a, b, r), D, D + 0.14); x.use(W.bronze); sheet(x, f, oct(a, b, r * 0.72), [], D + 0.143); x.use(W.gold); sheet(x, f, oct(a, b, r * 0.3, 6), [], D + 0.146); } x.use(W.bronze); sheet(x, f, turn([[-0.34, 0.12], [-0.2, 0.14], [-0.2, 0.26], [-0.34, 0.24]]), [], D + 0.123); x.use(W.gold);
  // smoke that blows back
  for (const [a, b, r, d] of [[0.24, 0.5, 0.075, 0.07], [0.14, 0.6, 0.11, 0.06], [-0.03, 0.68, 0.14, 0.08], [-0.24, 0.73, 0.13, 0.05], [-0.4, 0.8, 0.09, 0.04]] as const) boss(x, f, oct(a, b, r, 7), D, D + d);
}
/** Twisted stone rope along a line: every strand rises to its middle and falls again. */
function rope(x: Geo, f: Face, u0: number, v0: number, u1: number, v1: number): void {
  const L = Math.hypot(u1 - u0, v1 - v0), n = Math.round(L / 0.15), a = [(u1 - u0) / L, (v1 - v0) / L] as const, s = L / n, r = 0.085, k = 0.09, at = (t: number, c: number, d: number) => f.p(u0 + a[0] * t + a[1] * c, v0 + a[1] * t - a[0] * c, d);
  for (let i = 0; i < n; i++) for (const [p, q, d, e] of [[0, 0.5, 0.33, 0.341], [0.5, 1, 0.341, 0.33]] as const) { const lo = (i + p) * s, hi = (i + q) * s; x.quad(at(lo + k, r, d), at(hi + k, r, e), at(hi - k, -r, e), at(lo - k, -r, d)); }
}
/** The old main doorway, fourth bay from Bathurst Street: a smooth wall of stone, a rope along the opening, a shield over it, the name of the firm in gilded letters, an engine on both sides; doors of brass under a tall grille. */
function portal(g: Geo, x: Geo | null, b: Bay): void {
  const f = south, m = (b.u0 + b.u1) / 2, h = 1.2, a = b.u0 + 0.13, c = b.u1 - 0.13, top = 4.12; g.use(W.stone); sheet(g, f, rect(a, 0.05, c, V.open), [rect(m - h, 0.05, m + h, top)], 0.3);
  for (const [u, s] of [[a, 0], [c, 1], [m - h, 1], [m + h, 0]] as const) { const p = f.p(u, 0.05, s ? 0.3 : 0), q = f.p(u, 0.05, s ? 0 : 0.3), v = u === a || u === c ? V.open : top; g.quad(p, q, [q[0], v, q[2]], [p[0], v, p[2]]); } g.quad(f.p(m - h, top, 0.3), f.p(m + h, top, 0.3), f.p(m + h, top, 0), f.p(m - h, top, 0));
  g.use(W.gold); slab(g, f, m - h, V.shop - 0.03, m + h, V.shop + 0.12, 0, 0.1, 'lr'); g.use(W.dark); slab(g, f, m - h, V.shop + 0.12, m + h, top, 0, 0.06, 'lrtb'); if (!x) return; x.use(GL.lobby); x.quad(f.p(m - h + 0.08, V.shop + 0.16, 0.075), f.p(m + h - 0.08, V.shop + 0.16, 0.075), f.p(m + h - 0.08, top - 0.06, 0.075), f.p(m - h + 0.08, top - 0.06, 0.075)); x.use(W.bronze); lattice(x, f, m - h + 0.04, V.shop + 0.12, m + h - 0.04, top, 0.09, 10, 2, 0.022, 0.05);
  x.use(W.stone); rope(x, f, m - h - 0.09, 0.7, m - h - 0.09, top + 0.09); rope(x, f, m - h - 0.09, top + 0.09, m + h + 0.09, top + 0.09); rope(x, f, m + h + 0.09, top + 0.09, m + h + 0.09, 0.7);
  { const y = 4.65; for (const [r, d] of [[1, 0.37], [0.7, 0.42]] as const) boss(x, f, Array.from({ length: 10 }, (_, i): V2 => { const t = (i * Math.PI) / 5; return [m + Math.cos(t) * 0.2 * r, y + Math.sin(t) * 0.3 * r]; }), 0.3, d); }
  line(x, f, 'roman', 'LOBLAWS', m, 5.03, 0.34, 3.5, W.gold, { d: 0.304, depth: 0.012, track: 0.5, tol: 0.03 }); for (const s of [-1, 1]) engine(x, f, m + s * 1.86, 3.05, -s);
  x.use(W.bronze); slab(x, f, m - h, V.shop - 0.03, m + h, V.shop + 0.12, 0.1, 0.106, 'lrtb'); line(x, f, 'sans', 'LOBLAW GROCETERIAS CO. LIMITED', m, V.shop + 0.005, 0.075, 1.9, W.gold, { d: 0.11, depth: 0, tol: 0.05 });
}

function oldWalls(g: Geo, x: Geo | null): void {
  const sides = [[south, SOUTH_PIERS, SOUTH_BAYS, 'lobStoreS', 'lobDeskS'], [west, WEST_PIERS, WEST_BAYS, 'lobStoreW', 'lobDeskW'], [east, EAST_PIERS.slice(0, 2), EAST_BAYS.slice(0, 1), 'lobStoreE', 'lobDeskE']] as const;
  sides.forEach(([f, piers, bays, store, desks], k) => { for (const p of piers) if (p.size !== 2) pier(g, x, f, p); bays.forEach((b, i) => { storeys(g, x, f, b, rooms(store, desks), k === 2 || i === 0 || i === bays.length - 1, blind(i + 20 * k)); ledge(g, x, f, b.u0, b.u1); }); });
  const [nw, sw, se] = [0, 1, 2].map((i): V2 => [HOUSE[i * 2]!, HOUSE[i * 2 + 1]!]) as [V2, V2, V2]; corner(g, x, sw, 1, -1, 1.9); corner(g, x, se, -1, -1, 1.9); corner(g, x, nw, 1, 1, 1.7);
  if (x) { cornerFace(g, west, west.len - 1.9, west.len); cornerFace(g, south, 0, 1.9); cornerFace(g, south, south.len - 1.9, south.len); cornerFace(g, east, 0, 1.9); cornerFace(g, west, 0, 1.7); cornerFace(g, north, north.len - 1.7, north.len); for (const [f, u] of [[west, 0.85], [west, west.len - 0.95], [south, 0.95], [south, south.len - 0.95], [east, 0.95], [north, north.len - 0.85]] as const) lamps(x, f, u); }
}

/** Shops, windows and doors on the ground; their names stand on the canopy (loblaws-signs.ts). */
function shops(g: Geo, x: Geo | null, door: Geo | null): void {
  const S = SOUTH_BAYS, Q = WEST_BAYS;
  /** Glass down to the pavement where there is no shop of the city behind it. */
  const low = (f: Face, b: Bay, glass: HallName): void => { const a = b.u0 + 0.37, c = b.u1 - 0.37; g.use(W.dark); slab(g, f, a, 0.05, c, 0.4, 0, 0.08, 'lrb'); glaze(g, f, hall(glass), 0.17, a, 0.4, c, V.shop - 0.04, 0.03); if (x) { x.use(W.sash); lattice(x, f, a, 0.4, c, V.shop - 0.04, 0.06, 4, 1, 0.03); } }; low(west, Q[7]!, 'lobJoeW');
  S.forEach((b, i) => { if (b.foot === 'offices') return; if (b.foot === 'shop') shopHead(g, x, south, b, i < 3 ? 'lobJoeS' : 'lobCafe'); else if (b.foot === 'portal') portal(g, door, b); else sill(g, x, south, b, 'lobPharm', 2.5); });
  Q.forEach((b, i) => { if (b.foot === 'sill') sill(g, x, west, b, i === 1 ? 'lobLowW' : 'lobJoeW', 1.75); else shopHead(g, x, west, b, i < 4 ? 'lobLowW' : 'lobJoeW'); });
  if (x) { const b = S[11]!; line(x, south, 'sans', 'Sister Sister Mobile Cafe', (b.u0 + b.u1) / 2, V.shop + 0.24, 0.24, 4, W.sign, { d: 0.126, depth: 0 }); }
}

function newWalls(g: Geo, x: Geo | null): void {
  // east side: broad piers, strips of windows; the first two bays have the old divided panes
  EAST_PIERS.slice(2).forEach((p) => { g.use(W.fresh); slab(g, east, p.u - p.w / 2, p.u > DOCK.u0 && p.u < DOCK.u1 ? V.open : 0.05, p.u + p.w / 2, V.top + 0.25, 0, 0.2, 'b'); });
  EAST_BAYS.slice(1).forEach((b, i) => {
    const a = b.u0 + 0.12, c = b.u1 - 0.12, holes = ROWS.map(([v0, v1]) => rect(a, v0, c, v1)); g.use(W.fresh); sheet(g, east, rect(b.u0, V.open - 0.05, b.u1, V.wall), x ? holes : []);
    ROWS.forEach(([v0, v1], r) => { const [m, fl] = rooms('lobStoreE', 'lobDeskE')(r), shut = r === 1 && (i === 2 || i === 3); if (shut) { g.use(W.dark); sheet(g, east, rect(a, v0, c, v1), [], x ? -0.12 : 0.03); } else glaze(g, east, m, fl, a, v0, c, v1, x ? -0.18 : 0.03); if (!x) return; g.use(W.fresh); const D = -0.18; for (const [x, y, z, e] of [[a, v0, a, v1], [c, v1, c, v0], [c, v0, a, v0], [a, v1, c, v1]] as const) g.quad(east.p(x, y, D), east.p(z, e, D), east.p(z, e, 0), east.p(x, y, 0)); x.use(W.sash); if (!shut) lattice(x, east, a, v0, c, v1, D + 0.03, i < 2 ? 12 : 4, i < 2 ? 5 : 1); });
    g.use(W.dark); block(g, east, b.u0, V.wall, b.u1, V.wall + 0.2, -0.3, 0.06);
  });
  // north side: from the tower to the corner, glass between plain piers, all glass below
  const n0 = NORTH_FROM, n1 = NORTH_END, P = NORTH_PIERS, D = -0.2; g.use(W.fresh); for (const u of P) block(g, north, u, V.open, u + NORTH_W, V.top + 0.25, -0.25, 0.3, '');
  sheet(g, north, rect(n0, 17.55, n1, V.wall)); if (P[0]! > n0) sheet(g, north, rect(n0, V.open - 0.05, P[0]!, 17.55)); slab(g, north, n1, V.open - 0.05, n1 + 0.2, 17.55, -0.2, 0.02, 'b'); g.use(W.dark); slab(g, north, n0, V.open - 0.08, n1, 6.62, -0.2, 0.12, 'lr'); block(g, north, n0, V.wall, n1, V.wall + 0.2, -0.3, 0.06);
  P.forEach((u, i) => {
    const a = u + NORTH_W, c = P[i + 1] ?? n1; glaze(g, north, hall('lobStoreN'), STORE[0], a, 6.62, c, 13.1, D); glaze(g, north, hall('lobDeskN'), FOURTH[0], a, 13.62, c, 17.55, D); g.use(W.sash); slab(g, north, a, 13.1, c, 13.62, D, D + 0.06, 'lr'); if (!x) return;
    for (let k = 0; k <= 4; k++) { const q = lerp(a + 0.04, c - 0.04, k / 4); slab(g, north, q - 0.04, 6.62, q + 0.04, 17.55, D, D + 0.1, 'tb'); } for (const v of [9.6, 15.9]) slab(g, north, a, v - 0.03, c, v + 0.03, D, D + 0.08, 'lr'); g.use(W.fresh); g.quad(north.p(a, 17.55, D), north.p(c, 17.55, D), north.p(c, 17.55, 0), north.p(a, 17.55, 0));
  });
}

/** Glass storeys on the roof. */
function addition(g: Geo, x: Geo | null): void {
  const at = (r: readonly number[]): Face[] => { const [x0, z0, x1, z1] = [r[0]! - OX, r[1]! - OZ, r[2]! - OX, r[3]! - OZ]; return Face.ring([x0, z0, x0, z1, x1, z1, x1, z0]); }, ringOf = (r: readonly number[], o = 0): number[] => [r[0]! - OX - o, r[1]! - OZ - o, r[0]! - OX - o, r[3]! - OZ + o, r[2]! - OX + o, r[3]! - OZ + o, r[2]! - OX + o, r[1]! - OZ - o], id = ['W', 'S', 'E', 'N'] as const;
  const storey = (r: readonly number[], v0: number, v1: number, k: 5 | 8): void => at(r).forEach((f, i) => { glaze(g, f, hall(`lob${k}${id[i]!}`), v0 + 0.1, 0, v0, f.len, v1, 0); if (!x) return; const n = Math.round(f.len / 2.95); x.use(W.dark); for (let j = 0; j <= n; j++) { const u = (f.len * j) / n; slab(x, f, u - 0.04, v0, u + 0.04, v1, 0, 0.05, 'lrtb'); } slab(x, f, 0, v0, f.len, v0 + 0.16, 0, 0.07, 'lrb'); });
  g.use(W.roof); g.cap([...HOUSE], 17.35); storey(ADD.low.r, ADD.low.v[0], ADD.low.v[1], 5); storey(ADD.high.r, ADD.high.v[0], ADD.high.v[1], 8);
  // the box: floor and roof as thin plates, the glass behind their edge, a fin at every bar but none at the corners, a dark band where the floor between the two storeys is
  const B = ADD.box, [v0, v1] = B.v, i0 = B.inset, e = B.edge, inner = [B.r[0] + i0, B.r[1] + i0, B.r[2] - i0, B.r[3] - i0]; g.use(W.fin); for (const [a, b, up] of [[v0, v0 + e, false], [v1 - e, v1, true]] as const) g.extrude(ringOf(B.r), a, b, { top: true, bottom: up }); g.use(W.soffit); g.cap(ringOf(B.r), v0, false);
  at(inner).forEach((f, i) => {
    glaze(g, f, hall(`lob6${id[i]!}`), v0 + e, 0, v0 + e, f.len, B.mid[0], 0); glaze(g, f, hall(`lob7${id[i]!}`), B.mid[1], 0, B.mid[1], f.len, v1 - e, 0); g.use(W.band); g.quad(f.p(0, B.mid[0], 0), f.p(f.len, B.mid[0], 0), f.p(f.len, B.mid[1], 0), f.p(0, B.mid[1], 0)); if (x) { x.use(W.dark); for (const v of [23, ...B.mid, 30.35]) x.quad(f.p(0, v - 0.05, 0.02), f.p(f.len, v - 0.05, 0.02), f.p(f.len, v + 0.05, 0.02), f.p(0, v + 0.05, 0.02)); }
    const n = Math.round(f.len / 1.485); g.use(W.fin); for (let j = 1; j < n; j++) { if (!x && j % 2) continue; const u = (f.len * j) / n; slab(g, f, u - 0.1, v0 + e, u + 0.1, v1 - e, 0, i0 - 0.03, 'tb'); }
  });
  // roof of the box, the storey above it, machines behind louvres
  g.use(W.roof); g.cap(ringOf(B.r, -0.3), v1 + 0.02);
  const H = ADD.high, plate = ringOf(H.r, 0.35); g.use(W.dark); g.extrude(plate, H.v[1], H.v[1] + 0.35, { top: false, bottom: true }); g.use(W.roof); g.cap(plate, H.v[1] + 0.33); g.use(W.louvre); for (const r of [ADD.plant.r, ADD.plant.r2]) g.extrude(ringOf(r), H.v[1] + 0.3, ADD.plant.v[1], { top: true, topMat: W.roof });
}

/** Glass on the ground along the courtyard. */
function courtyard(g: Geo, x: Geo | null): void {
  const n0 = NORTH_FROM, n1 = NORTH_END - 0.1; g.use(W.dark); slab(g, north, n0, 0.05, n1, 0.2, 0, 0.1, 'lrb');
  // (the doors beside the corner are a shop front of the city, see grounds.ts)
  const shop = 81.95; glaze(g, north, hall('lobLowN'), 0.17, n0, 0.2, shop, V.open - 0.08, 0.05); glaze(g, north, hall('lobLowN'), 0.17, shop, 3.8, n1, V.open - 0.08, 0.05); g.use(W.dark); slab(g, north, shop, V.shop - 0.04, n1, 3.82, 0, 0.12, 'l'); for (const u of [shop, n1 - 0.4]) slab(g, north, u, 0.05, u + 0.4, V.shop - 0.04, 0, 0.12, 'tb');
  if (x) { const k = Math.round((n1 - n0) / 1.55); for (let i = 0; i <= k; i++) { const u = lerp(n0, n1, i / k); slab(g, north, u - 0.035, u > shop - 0.1 ? 3.82 : 0.2, u + 0.035, V.open - 0.08, 0.05, 0.13, 'tb'); } for (const [v, e] of [[2.75, shop], [4.3, n1]] as const) slab(g, north, n0, v - 0.03, e, v + 0.03, 0.05, 0.12, 'lr'); }
}

/** Small parts of one place as a piece of its own, so that they are only drawn there. */
function near(id: string, g: Geo, x: number, z: number, maxDist: number): Piece { const q = clean(g); for (let i = 0; i < q.pos.length; i += 3) { q.pos[i]! -= x; q.pos[i + 2]! -= z; } return { id, lods: [q], maxDist, at: [[x, 0, z, 0]] }; }
function build(x: Geo | null, door: Geo | null = null, yard: Geo | null = null): Geo { const g = new Geo(); oldWalls(g, x); shops(g, x, door); eastGround(g, x && yard); newWalls(g, x); addition(g, x); roofs(g, x); courtyard(g, x); porch(g, x); canopy(g, x); names(g, x); return clean(g); }

/** The tubes on the piers: they light the stone of the ground storey and the caps, and the brick under both. */
function lights(): PropLight[] {
  const at = (f: Face, u: number, v: number, d: number, intensity: number, range: number): PropLight => ({ pos: f.p(u, v, d), color: [1, 0.84, 0.62], intensity, range });
  return ([[south, SOUTH_PIERS], [west, WEST_PIERS]] as const).flatMap(([f, l]) => l.flatMap((p) => [at(f, p.u, 17, 0.75, 5, 5.5), at(f, p.u, 5.3, 0.95, 4, 5)]));
}

export const loblaws: LandmarkDef = {
  id: 'loblaws', name: 'Loblaws, 500 Lake Shore Boulevard West', blurb: 'Warehouse and head office of the Loblaw Groceterias of 1928, taken apart and rebuilt by 2020: a supermarket behind the old windows, the offices of Loblaw Digital under the glass roof storeys.',
  x: OX, z: OZ, yaw: 0, clear: [[-1716.41, 634.76], [-1702.36, 637.18]].map(([x, z]) => [x! - 0.4, z! - 0.4, x! - 0.4, z! + 0.4, x! + 0.4, z! + 0.4, x! + 0.4, z! - 0.4]), view: lookFrom(-1790, 684, -1748, 640),
  build(): LandmarkBuild { const fine = new Geo(), door = new Geo(), yard = new Geo(), geo = build(fine, door, yard), d = south.p((SOUTH_BAYS[3]!.u0 + SOUTH_BAYS[3]!.u1) / 2, 0), y = east.p((DOCK.u0 + DOCK.u1) / 2, 0); return { geo, far: build(null), pieces: [{ id: 'loblaws.fine', lods: [clean(fine)], maxDist: 150, at: [[0, 0, 0, 0]] }, near('loblaws.door', door, d[0], d[2], 55), near('loblaws.yard', yard, y[0], y[2], 75), TERRACE(), ...YARD_PIECES(), ...STREET()], lights: [...lights(), ...SIGN_LIGHTS(), ...PORCH_LIGHTS(), ...YARD_LIGHTS()], solid: [...YARD_SOLID(), ...PORCH_SOLID()], loose: LOOSE() }; }, // (the outline of the ground floor holds walkers)
};
