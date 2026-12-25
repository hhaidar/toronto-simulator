/**
 * North-west corner of Yonge and Dundas: two storeys of limestone with a ribbon of lamps round their eaves, the white front beside them,
 * behind it the tallest wall of lamps on the square on its steel scaffold, and the folded mirror glass of the Atrium (1984).
 * Shops at pavement level are part of the city data (square-plan.ts).
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { ScreenPanel } from '../../world/screens.ts';
import { D2R, Face, beam, boss, circle, clean, lookFrom, rail, rect, reveal, ringRect, sheet, shift, slab, sweep } from './kit.ts';
import { FacadeStyle, rec } from './facade.ts';
import { GL, L, M } from './mats.ts';
import { CASE, INK, box, fit, ledWall, name, wrapPanels } from './signage.ts';
import type { LandmarkDef } from './types.ts';

const OX = 280, OZ = -1010, W = (r: readonly number[]): number[] => shift([...r], -OX, -OZ), wall = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const STONE = defineMaterial('lm.at.stone', { color: [0.76, 0.71, 0.6], rough: 0.8, tex: 'limestone', texSize: 3 }), WORN = defineMaterial('lm.at.worn', { color: [0.52, 0.48, 0.4], rough: 0.85 }), BRONZE = defineMaterial('lm.at.bronze', { color: [0.16, 0.13, 0.09], rough: 0.5, metal: 0.4 });
const WHITE = defineMaterial('lm.at.white', { color: [0.78, 0.79, 0.785], rough: 0.45 }), JOINT = defineMaterial('lm.at.joint', { color: [0.42, 0.43, 0.44], rough: 0.7 }), STEEL = defineMaterial('lm.at.steel', { color: [0.6, 0.585, 0.545], rough: 0.55, metal: 0.1 }), MESH = defineMaterial('lm.at.mesh', { color: [0.5, 0.505, 0.51], rough: 0.6, metal: 0.35 });
const SAND = defineMaterial('lm.at.sand', { color: [0.56, 0.5, 0.39], rough: 0.7 }), SHOP = defineMaterial('lm.at.shop', { color: [0.05, 0.055, 0.06], rough: 0.08, metal: 0.05, emissive: [1, 0.86, 0.66], emit: 0.5, channel: Emit.Interior });

const arc = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): number[] => { const o: number[] = []; for (let i = 0; i <= n; i++) { const a = (a0 + ((a1 - a0) * i) / n) * D2R; o.push(cx + Math.cos(a) * r, cz + Math.sin(a) * r); } return o; };
const CORNER = (r: number, n: number): number[] => arc(292.4, -1002.9, r, 90, 0, n);
/** Ribbon round the eaves of the limestone building, and the tall board above it: x from–to at z, y from–to. */
const RIBBON = (n: number): number[] => [268.3, -1000.02, ...CORNER(2.88, n), 295.28, -1015.4], R0 = 9.85, R1 = 13.95, RIBBON_LIST = 21;
const TALL = { x0: 265.1, x1: 288.4, z: -1019.95, y0: 18.6, y1: 56.9, list: 9 }, BACK = -1026.8, EAST = 289.5, TOP = 57.3;

/** One side of the Atrium: a row of prows, each two sheets of glass that meet on a ridge `d` in front of the wall line. The end point is left out. */
function prows(ax: number, az: number, bx: number, bz: number, n: number, d: number): number[] { const l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, o: number[] = []; for (let i = 0; i < n; i++) { const t = i / n, m = (i + 0.5) / n; o.push(ax + (bx - ax) * t, az + (bz - az) * t, ax + (bx - ax) * m + nx * d, az + (bz - az) * m + nz * d); } return o; }
const block = (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number, d = 1.7): number[] => { const a = x0 + d, b = z0 + d, c = x1 - d, e = z1 - d; return [...prows(a, e, c, e, nx, d), ...prows(c, e, c, b, nz, d), ...prows(c, b, a, b, nx, d), ...prows(a, b, a, e, nz, d)]; };
/** Towers of the Atrium: outline and heights. */
const TOWERS: { ring: number[]; y0: number; y1: number }[] = [
  { ring: block(201.6, -1062.6, 249.6, -1001, 5, 7), y0: 9, y1: 54.8 }, { ring: block(149, -1062.6, 202, -1001.2, 6, 7), y0: 9, y1: 36.4 }, { ring: block(98.3, -1062.8, 146.2, -1001.4, 5, 7), y0: 9, y1: 51.2 }, { ring: block(86.4, -1062.8, 98.6, -1014, 1, 5), y0: 9, y1: 51.2 },
  { ring: block(271.2, -1062.2, 294.6, -1038.8, 3, 3, 1.3), y0: 9, y1: 18.5 }, { ring: block(264.4, -1062.2, 273.4, -1038.8, 1, 3, 1.2), y0: 9, y1: 29.2 },
];

function limestone(g: Geo, hi: boolean): void {
  const r = W([268, -1015.5, 268, -1000.4, ...CORNER(2.5, hi ? 8 : 3), 294.9, -1015.5]), path = r.slice(2), S = wall(268, -1000.4, 292.4, -1000.4), E = wall(294.9, -1002.9, 294.9, -1015.5), sw = (m: number, prof: [number, number][]) => { g.use(m); sweep(g, path, false, prof, 0, true); };
  g.use(STONE); g.extrude(r, 5.1, 9.3, { top: true, bottom: true }); sw(STONE, [[0, 4.95], [0.16, 5.02], [0.16, 5.3], [0.05, 5.42], [0, 5.42]]); sw(WORN, [[0, 8.75], [0.1, 8.85], [0.34, 9.05], [0.38, 9.1], [0.38, 9.38], [0, 9.42]]);
  const holes: [Face, number][] = [[S, 2.4], [S, 6.6], [S, 10.8], [S, 15], [S, 19.2], [S, 23], [E, 2.2], [E, 6.4], [E, 10.6]]; for (const [f, u] of holes) { const a = u - 0.62, b = u + 0.62; if (!hi) { g.use(GL.dim); sheet(g, f, rect(a, 6.2, b, 7.75), [], 0.02); continue; }
    g.use(STONE); slab(g, f, a - 0.26, 5.94, b + 0.26, 6.12, 0, 0.12); for (const [u0, v0, u1, v1] of [[a - 0.2, 6.12, a - 0.05, 7.98], [b + 0.05, 6.12, b + 0.2, 7.98], [a - 0.05, 7.83, b + 0.05, 7.98]] as const) slab(g, f, u0, v0, u1, v1, 0, 0.08); g.use(BRONZE); slab(g, f, a - 0.05, 6.12, b + 0.05, 7.83, 0, 0.05); g.use(GL.dim); g.quad(f.p(a + 0.04, 6.2, 0.056), f.p(b - 0.04, 6.2, 0.056), f.p(b - 0.04, 7.75, 0.056), f.p(a + 0.04, 7.75, 0.056)); }
  // rolled stone hoods over the shop windows, a carved disc between them
  if (hi) for (const [f, us, d] of [[S, [0.9, 5.4, 9.9, 14.4, 18.9], 3.5], [E, [1, 5.2, 9.2], 3]] as const) for (const u of us) { g.use(WORN); const n = 6, q = (i: number, e: number): V3 => { const a = (i / n) * Math.PI; return f.p(e, 4.62 + Math.sin(a) * 0.17, 0.05 + 0.24 * (1 - Math.cos(a))); }; for (let i = 0; i < n; i++) g.quad(q(i + 1, u), q(i + 1, u + d), q(i, u + d), q(i, u)); g.quad2(f.p(u, 4.62, 0.05), f.p(u + d, 4.62, 0.05), f.p(u + d, 4.62, 0.53), f.p(u, 4.62, 0.53)); }
  if (hi) for (const [f, u] of [[S, 24], [E, 0.35]] as const) { g.use(STONE); boss(g, f, circle(u, 4.35, 0.5, 14), 0, 0.07, [circle(u, 4.35, 0.4, 14)]); }
  ledWall(g, hi, W(RIBBON(hi ? 8 : 3)), R0, R1, RIBBON_LIST, 0.42, 0.12);
  // struts that hold the ribbon, down to the roof
  g.use(STEEL); if (hi) for (const [x, z, dx, dz] of [...[269.5, 273, 276.5, 280, 283.5, 287, 290.5].map((x) => [x, -1000.5, 0, -1] as const), ...[-1004.6, -1008, -1011.4, -1014.6].map((z) => [294.8, z, -1, 0] as const)]) { beam(g, P(x, 13.6, z), P(x + dx * 3, 9.4, z + dz * 3), 0.1, 0.1, [0, 1, 0], false); beam(g, P(x, 9.4, z), P(x, 13.8, z), 0.1, 0.1, [0, 0, 1], false); }
  g.use(M.galvanised); g.box(-7, 10.1, 1.5, 3.2, 1.4, 2.4, 'y'); g.box(3, 9.9, -1.4, 2.2, 1, 1.8, 'y'); if (hi) { g.use(GL.cool); const c = [278.9 - OX, -1008.7 - OZ] as const, h = 2.7, T: V3 = [c[0], 11.3, c[1]], q: V3[] = [[c[0] - h, 9.9, c[1] + h], [c[0] + h, 9.9, c[1] + h], [c[0] + h, 9.9, c[1] - h], [c[0] - h, 9.9, c[1] - h]]; for (let i = 0; i < 4; i++) g.face3(q[i]!, q[(i + 1) % 4]!, T); g.use(L.alu); g.extrude(ringRect(c[0] - h - 0.1, c[1] - h - 0.1, c[0] + h + 0.1, c[1] + h + 0.1), 9.3, 9.92, { top: false }); }
}

/** Shoe shop: white panels, two tall windows on the first floor, black sign between them. */
function white(g: Geo, hi: boolean): void {
  const f = wall(294.5, -1015.5, 294.5, -1031.6), w0 = [1.4, 6.6], w1 = [10.9, 15], y0 = 6.3, y1 = 10.6; g.use(WHITE); g.extrude(W(ringRect(262, -1031.6, 294.5, -1015.5)), 5.1, 12.35, { top: true, bottom: true });
  g.use(WHITE); slab(g, f, -0.02, 11.9, f.len + 0.02, 12.5, -0.3, 0.1); for (const [a, b] of [w0, w1]) { const loop = rect(a!, y0, b!, y1); if (!hi) { g.use(GL.warm); sheet(g, f, loop, [], 0.02); continue; } g.use(WHITE); boss(g, f, rect(a! - 0.14, y0 - 0.14, b! + 0.14, y1 + 0.14), 0, 0.16, [loop]); reveal(g, f, loop, 0.16, 0.02); g.use(SHOP); sheet(g, f, loop, [], 0.02); g.use(L.frameWhite); for (const u of [(a! + b!) / 2]) slab(g, f, u - 0.03, y0, u + 0.03, y1, 0.02, 0.1, 'tb'); slab(g, f, a!, 8.75, b!, 8.8, 0.02, 0.08, 'lr'); }
  if (hi) { g.use(JOINT); for (const v of [5.6, 8.2, 11.2]) g.quad(f.p(0, v - 0.01, 0.005), f.p(f.len, v - 0.01, 0.005), f.p(f.len, v + 0.01, 0.005), f.p(0, v + 0.01, 0.005)); for (const u of [4, 7.9, 9.7, 12.95]) for (const [a, b] of [[5.1, 6.1], [10.8, 12.3]] as const) g.quad(f.p(u - 0.01, a, 0.005), f.p(u + 0.01, a, 0.005), f.p(u + 0.01, b, 0.005), f.p(u - 0.01, b, 0.005)); }
  box(g, hi, f, 6.95, 6.1, 10.55, 7.35, 0, 0.22, INK.black); fit(g, hi, f, 'black', 'Foot Locker', 7.15, 10.35, 6.5, 0.52, INK.white, { d: 0.19, depth: 0.05 });
}

/** The tall board on its scaffold, stairs up its west side, a platform with the owner's name towards Yonge Street. */
function scaffold(g: Geo, hi: boolean): void {
  const { x0, x1, z, y0, y1, list } = TALL, B = (a: V3, b: V3, w = 0.26) => beam(g, a, b, w, w, [0, 1, 0], false), xs = [265.3, 270.1, 274.9, 279.7, 284.5, EAST - 0.2], ys = [12.3, 18.2, 23.1, 28, 32.9, 37.8, 42.7, 47.6, 52.5, TOP], rows = [z - 0.75, BACK]; ledWall(g, hi, [x0 - OX, z - OZ, x1 - OX, z - OZ], y0, y1, list, 0.6, 0.18);
  const E = wall(EAST, z - 0.5, EAST, BACK); g.use(MESH); slab(g, E, 0, 15.2, E.len, TOP, -0.08, 0.02); g.use(CASE); sheet(g, wall(EAST, z - 0.75, 265, z - 0.75), rect(0, 18.4, EAST - 265, TOP), [], 0); g.use(MESH); slab(g, wall(x1 + 0.2, z - 0.1, EAST + 0.02, z - 0.5), 0, 15.2, 1.1, TOP, -0.06, 0);
  if (!hi) { g.use(STEEL); g.box((x0 + x1) / 2 - OX, 15.4, z - 3.4 - OZ, x1 - x0, 5.6, 0.5, ''); g.box((265 + EAST) / 2 - OX, (12.4 + TOP) / 2, BACK - OZ, EAST - 265, TOP - 12.4, 0.3); g.box(292.6 - OX, 19.8, -1025.2 - OZ, 6.2, 0.9, 6.4); return; }
  g.use(JOINT); for (let v = 17.7; v < TOP; v += 2.45) g.quad(E.p(0, v - 0.02, 0.027), E.p(E.len, v - 0.02, 0.027), E.p(E.len, v + 0.02, 0.027), E.p(0, v + 0.02, 0.027)); for (const u of [E.len / 3, (2 * E.len) / 3]) g.quad(E.p(u - 0.02, 15.2, 0.027), E.p(u + 0.02, 15.2, 0.027), E.p(u + 0.02, TOP, 0.027), E.p(u - 0.02, TOP, 0.027));
  g.use(STEEL); for (const x of xs) for (const r of rows) beam(g, P(x, 12.3, r), P(x, TOP, r), 0.34, 0.34, [0, 0, 1], false); for (const [k, y] of ys.entries()) { if (!k) continue; B(P(xs[0]!, y, BACK), P(xs[5]!, y, BACK)); if (k === 1 || k === 9) B(P(xs[0]!, y, rows[0]!), P(xs[5]!, y, rows[0]!)); for (const x of [xs[0]!, xs[2]!, xs[5]!]) B(P(x, y, rows[0]!), P(x, y, BACK)); }
  for (let i = 0; i < 5; i++) { const a = xs[i]!, b = xs[i + 1]!, m = (a + b) / 2; for (let k = 1; k < 9; k++) { const up = (i + k) % 2, p = up ? a : b, q = up ? b : a; B(P(p, ys[k]!, BACK), P(q, ys[k + 1]!, BACK), 0.18); } for (const r of rows) { B(P(a, 12.3, r), P(m, 18.2, r), 0.2); B(P(m, 18.2, r), P(b, 12.3, r), 0.2); } } for (let k = 0; k < 9; k++) B(P(xs[0]!, ys[k]!, k % 2 ? BACK : rows[0]!), P(xs[0]!, ys[k + 1]!, k % 2 ? rows[0]! : BACK), 0.18);
  rail(g, [P(xs[0]!, TOP, BACK), P(xs[5]!, TOP, BACK), P(xs[5]!, TOP, rows[0]!)], 1.1, { every: 2.4, metal: STEEL }); g.use(M.galvanised); g.box((265 + EAST) / 2 - OX, TOP + 0.05, (z - 0.75 + BACK) / 2 - OZ, EAST - 265, 0.06, 6, ''); g.box(287 - OX, TOP + 0.9, BACK + 1.6 - OZ, 1.5, 1.7, 1.4);
  // stairs: a flight between two landings in every storey
  const sx = 260.3, lo = 9.1; for (const [x, r] of [[sx, -1021.4], [sx + 3.6, -1021.4], [sx, -1026.4], [sx + 3.6, -1026.4]] as const) { g.use(STEEL); beam(g, P(x, x < 262 ? lo : 12.3, r), P(x, TOP, r), 0.2, 0.2, [0, 0, 1], false); }
  for (let k = 0; k + 1 < ys.length; k++) { const a = ys[k]!, b = ys[k + 1]!, w = k % 2 ? -1 : 1, z0 = -1023.9 - w * 1.7, z1 = -1023.9 + w * 1.7, x = sx + (k % 2 ? 0.55 : 2.35); g.use(M.galvanised); g.box(sx + 1.8 - OX, b, z1 + w * 0.45 - OZ, 3.6, 0.08, 1.2); g.quad2(P(x, a, z0), P(x + 1.1, a, z0), P(x + 1.1, b, z1), P(x, b, z1)); g.use(STEEL); for (const e of [x, x + 1.1]) { beam(g, P(e, a, z0), P(e, b, z1), 0.07, 0.26, [0, 1, 0], false); beam(g, P(e, a + 1.05, z0), P(e, b + 1.05, z1), 0.05, 0.05, [0, 1, 0], false); } beam(g, P(sx, b, z1 + w), P(sx + 3.6, b, z1 + w), 0.14, 0.2, [0, 1, 0], false); beam(g, P(sx, b + 1.05, z1 + w), P(sx + 3.6, b + 1.05, z1 + w), 0.05, 0.05, [0, 1, 0], false); beam(g, P(sx, b, z1), P(xs[0]!, b, z1), 0.12, 0.16, [0, 1, 0], false); }
  // platform over the pavement's edge with the name of the people who run the boards
  const Q = wall(289.6, -1022, 295.7, -1022); g.use(MESH); g.box(292.65 - OX, 19.6, -1025.2 - OZ, 6.1, 0.16, 6.4); g.use(STEEL); for (const r of [-1022.2, -1028.2]) { B(P(289.6, 19.4, r), P(295.6, 19.4, r), 0.24); B(P(295.3, 19.3, r), P(289.5, 13.6, r > -1025 ? -1021.6 : -1026.6), 0.16); B(P(292.6, 19.3, r), P(289.5, 13.6, r > -1025 ? -1021.6 : -1026.6), 0.12); } rail(g, [P(295.6, 19.68, -1022.2), P(295.6, 19.68, -1028.2), P(289.8, 19.68, -1028.2)], 1.05, { every: 1.5, metal: STEEL });
  box(g, hi, Q, 0.1, 19.35, 6, 20.45, 0, 0.2, INK.black); const w = name(g, hi, Q, 'geo', 'branded', 0.4, 19.68, 0.55, INK.orange, { d: 0.17, depth: 0.03 }); name(g, hi, Q, 'geo', 'cities', 0.44 + w, 19.68, 0.55, INK.white, { d: 0.17, depth: 0.03 });
}

/** Sandstone-coloured strips in the folds of the glass, and the coping. */
function atrium(g: Geo, hi: boolean): void {
  for (const [i, t] of TOWERS.entries()) { const r = W(t.ring), n = r.length / 2; if (!hi && i > 0) continue; g.use(SAND); for (let k = 0; k < n; k += hi ? 2 : 4) { const a = (k + n - 1) % n, b = (k + 1) % n, x = r[k * 2]!, z = r[k * 2 + 1]!, d1 = Math.hypot(r[a * 2]! - x, r[a * 2 + 1]! - z), d2 = Math.hypot(r[b * 2]! - x, r[b * 2 + 1]! - z), s = 0.75, A = [x + ((r[a * 2]! - x) / d1) * s, z + ((r[a * 2 + 1]! - z) / d1) * s], B = [x + ((r[b * 2]! - x) / d2) * s, z + ((r[b * 2 + 1]! - z) / d2) * s], nx = -(B[1]! - A[1]!), nz = B[0]! - A[0]!, q = 0.12 / Math.hypot(nx, nz), C = [A[0]! + nx * q, A[1]! + nz * q], D = [B[0]! + nx * q, B[1]! + nz * q]; for (const [e, f] of [[A, C], [C, D], [D, B]] as const) g.quad([e[0]!, t.y0, e[1]!], [f[0]!, t.y0, f[1]!], [f[0]!, t.y1, f[1]!], [e[0]!, t.y1, e[1]!]); }
    if (hi) { g.use(BRONZE); sweep(g, r, true, [[0, t.y1 - 0.2], [0.1, t.y1 - 0.2], [0.1, t.y1 + 0.15], [-0.5, t.y1 + 0.15], [-0.5, t.y1]]); } }
}

const PANELS: ScreenPanel[] = [...wrapPanels(RIBBON(3), R0, R1, RIBBON_LIST, 4), ...wrapPanels([TALL.x0, TALL.z, TALL.x1, TALL.z], TALL.y0, TALL.y1, TALL.list, 1)];
export const ATRIUM_PANELS = PANELS;
function build() {
  const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[hi, true], [lo, false]] as const) { limestone(g, h); white(g, h); scaffold(g, h); atrium(g, h); }
  return { geo: clean(hi), far: clean(lo), solid: [], buildings: TOWERS.map((t, i) => rec(t.ring, t.y0, t.y1, FacadeStyle.GlassCurtain, { wall: [96, 106, 114], glass: [204, 220, 232], trim: [150, 140, 118], floorH: 3.85, bayW: 1.5, tier: 1, seed: 40 + i, skin: { mull: 'thin', gloss: 7, spandrel: 0.35 } })) };
}
export const atriumCorner: LandmarkDef = {
  id: 'atrium-corner', name: 'Atrium and 302 Yonge Street', blurb: 'The north-west corner of Yonge and Dundas: a limestone front under a ribbon of lamps, a board as tall as twelve storeys, and the folded mirror glass of the Atrium from 1984.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(338, -942, 282, -1010), build,
};
