/**
 * 831 Dundas Street West as it was while the bar Dundas Video was open (until December 2024): a front painted black with a long dark board, thin white letters over a triangle of copper
 * lines, two windows in white frames, worn red steps, beige ribbed metal with three deep windows above; west of it the plain house of cream brick on the same lot of the city's map.
 * After photographs of the front (docs/credits/places-dundas-831.md). The triangle is our own drawing; the back, the side and most of the brick house are guessed.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { hall, type HallName } from './halls.ts';
import { beam, clean, Face, lerp, lookFrom, rect, reveal, ringOffset, sheet, shift, slab, sweep } from './kit.ts';
import { letters, type Sheet } from './letters.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, Piece } from './types.ts';

const OX = -2047, OZ = -1131;
export const DUNDAS_831_RING = [-2062.48, -1139.35, -2062.78, -1123.49, -2031.65, -1122.96, -2031.5, -1138.76];
const RING = shift(DUNDAS_831_RING, -OX, -OZ), W = Face.ring(RING), front = W[3]!, east = W[2]!, END = 7.05;
/** Pavement, floor of the bar, sill and head of its windows, foot and head of the board, wall top, top of the brick house. */
const Y = { walk: 0.15, floor: 0.49, sill: 1.05, head: 2.72, board: 2.98, top: 3.98, eave: 7.0, brick: 7.35 } as const;
/** Along the front from the east corner: door to the flats, way in, two windows. */
const FLAT = [0.34, 1.26] as const, WAY = [1.36, 2.6] as const, BACK = -0.95, WINS = [[2.74, 4.72], [5.12, 6.62]] as const, GLASS = -0.1;

const PAINT = defineMaterial('lm.dv.paint', { color: [0.026, 0.027, 0.032], rough: 0.55, tex: 'brick_dark' }), INK = defineMaterial('lm.dv.black', { color: [0.02, 0.02, 0.023], rough: 0.42 }), DOOR = defineMaterial('lm.dv.door', { color: [0.075, 0.077, 0.086], rough: 0.5 }), BOARD = defineMaterial('lm.dv.board', { color: [0.028, 0.032, 0.048], rough: 0.33 });
const SIDING = defineMaterial('lm.dv.siding', { color: [0.66, 0.61, 0.52], rough: 0.6 }), WHITE = defineMaterial('lm.dv.white', { color: [0.78, 0.77, 0.73], rough: 0.5 }), RED = defineMaterial('lm.dv.steps', { color: [0.4, 0.095, 0.075], rough: 0.9, tex: 'concrete' }), WORN = defineMaterial('lm.dv.worn', { color: [0.4, 0.37, 0.33], rough: 0.95 });
const BRASS = defineMaterial('lm.dv.brass', { color: [0.62, 0.46, 0.2], rough: 0.3, metal: 0.9 }), CREAM = defineMaterial('lm.dv.brick', { color: [0.78, 0.725, 0.63], rough: 0.9, tex: 'brick_buff' }), ROOF = defineMaterial('lm.dv.roof', { color: [0.3, 0.3, 0.29], rough: 0.95, tex: 'roof_gravel' }), PIPE = defineMaterial('lm.dv.pipe', { color: [0.55, 0.53, 0.48], rough: 0.5 });
const NAME = defineMaterial('lm.dv.name', { color: [0.9, 0.9, 0.88], rough: 0.5, emissive: [1, 0.96, 0.9], emit: 0.5, channel: Emit.Night }), PAPER = defineMaterial('lm.dv.paper', { color: [0.09, 0.1, 0.14], rough: 0.6 }), CHALK = defineMaterial('lm.dv.chalk', { color: [0.78, 0.77, 0.73], rough: 0.9 }), WOOD = defineMaterial('lm.dv.wood', { color: [0.3, 0.2, 0.12], rough: 0.8, tex: 'wood_planks' });
/** The lines of the triangle go from pink at the top edge to copper at the tip. */
const LINES = [0, 1, 2].map((i) => defineMaterial(`lm.dv.line${i}`, { color: [[0.8, 0.36, 0.33], [0.8, 0.31, 0.2], [0.78, 0.26, 0.1]][i] as V3, rough: 0.45, metal: 0.25, emissive: [1, 0.4, 0.22], emit: 0.35, channel: Emit.Night }));

const flat = (g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number): void => { g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); };
/** Glass with the room `h` behind it, whose front begins at `at` and stands on `floor`. */
const pane = (g: Geo, f: Face, h: HallName, at: number, floor: number, u0: number, v0: number, u1: number, v1: number, d: number): void => { g.use(hall(h)); g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d), [[u0 - at, v0 - floor], [u1 - at, v0 - floor], [u1 - at, v1 - floor], [u0 - at, v1 - floor]]); };
/** Frame round a rectangle, `t` wide, with an upright in the middle where asked. */
function frame(g: Geo, f: Face, m: number, [u0, v0, u1, v1]: readonly [number, number, number, number], t: number, d0: number, d1: number, mid: number[] = []): void {
  g.use(m); slab(g, f, u0, v0, u0 + t, v1, d0, d1, 'tb'); slab(g, f, u1 - t, v0, u1, v1, d0, d1, 'tb'); slab(g, f, u0 + t, v0, u1 - t, v0 + t, d0, d1, 'lr'); slab(g, f, u0 + t, v1 - t, u1 - t, v1, d0, d1, 'lr'); for (const u of mid) slab(g, f, u - t * 0.6, v0 + t, u + t * 0.6, v1 - t, d0, d1, 'tb');
}
/** A triangle on its tip, `w` wide and `h` high round (uc, v1) at the upper edge, of slanting lines side by side. */
export function triangle(g: Geo, f: Face, uc: number, v1: number, w: number, h: number, d: number, n = 9): void {
  const A: V2 = [uc - w / 2, v1], B: V2 = [uc + w / 2, v1], C: V2 = [uc, v1 - h], at = (a: V2, b: V2, t: number): V2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  for (let i = 0; i < n; i++) { const a = i / n, b = a + 0.62 / n; for (let k = 0; k < 3; k++) { const p = (t: number, s: number): V3 => { const q = at(at(A, B, t), at(C, B, t), s); return f.p(q[0], q[1], d); }; g.use(LINES[k]!); g.quad(p(a, (k + 1) / 3), p(b, (k + 1) / 3), p(b, k / 3), p(a, k / 3)); } }
}

/** The black ground floor with the way in and the two windows. */
function bar(g: Geo, hi: boolean): void {
  const f = front, holes = [rect(FLAT[0], Y.walk - 0.05, WAY[1], Y.head + 0.02), ...WINS.map(([a, b]) => rect(a, Y.sill, b, Y.head))];
  g.use(PAINT); sheet(g, f, rect(0, 0, END, Y.top), holes); for (const h of holes.slice(1)) reveal(g, f, h, 0, GLASS - 0.02); slab(g, f, 0.01, 0, 0.3, Y.board, 0, 0.1, 'tb'); slab(g, f, 4.76, 0, 5.08, Y.board, 0, 0.035, 'tb'); slab(g, f, 6.68, 0, END, Y.board, 0, 0.035, 'tb');
  for (const [a, b] of WINS) { pane(g, f, 'videoBar', 0, Y.floor, a + 0.05, Y.sill + 0.05, b - 0.05, Y.head - 0.05, GLASS); frame(g, f, WHITE, [a, Y.sill, b, Y.head], 0.085, GLASS - 0.02, 0.03, [(a + b) / 2]); if (hi) { g.use(WHITE); slab(g, f, a - 0.04, Y.sill - 0.06, b + 0.04, Y.sill, 0, 0.07); for (const u of [a + 0.5 * (b - a)]) flat(g, f, u + 0.02, 1.75, u + 0.035, 1.87, 0.034); } }
  // door to the flats above, six panels, its number written by hand
  const [a, b] = FLAT, d = -0.12, foot = Y.floor - 0.02; g.use(PAINT); for (const [p, q, e] of [[a, b, d], [WAY[0], WAY[1], BACK]] as const) flat(g, f, p, 2.5, q, Y.head + 0.02, e); reveal(g, f, holes[0]!, 0, d, true);
  g.use(DOOR); flat(g, f, a, foot, b, 2.5, d); if (hi) { for (const [u0, u1] of [[a + 0.12, a + 0.41], [b - 0.41, b - 0.12]] as const) for (const [v0, v1] of [[0.66, 1.18], [1.3, 2.0], [2.12, 2.36]] as const) { slab(g, f, u0, v0, u1, v1, d, d + 0.012); g.use(BOARD); slab(g, f, u0 + 0.05, v0 + 0.05, u1 - 0.05, v1 - 0.05, d + 0.012, d + 0.02); g.use(DOOR); } letters(g, f, 'light', '831', (a + b) / 2 + 0.02, 2.02, 0.09, { center: true, track: 0.12, d: d + 0.024, face: CHALK, tol: 0.03 }); g.use(L.steelWhite); { const p = f.p(b - 0.07, 1.5, d + 0.05); g.ellipsoid(p, [0.028, 0.028, 0.028], 8, 6); } }
  // the way in stands back: brass on its edges, glass door with a light over it, a narrow pane beside it
  const [u0, u1] = WAY; g.use(INK); { const p = f.p(FLAT[1], foot, d), q = f.p(WAY[0] + 0.01, foot, BACK), h = Y.head + 0.02 - foot; g.quad2(p, q, [q[0], q[1] + h, q[2]], [p[0], p[1] + h, p[2]]); const r = f.p(u1, foot, BACK), s = f.p(u1, foot, d); g.quad2(r, s, [s[0], s[1] + h, s[2]], [r[0], r[1] + h, r[2]]); g.quad2(f.p(FLAT[1], Y.head + 0.02, d), f.p(u1, Y.head + 0.02, d), f.p(u1, Y.head + 0.02, BACK), f.p(FLAT[1], Y.head + 0.02, BACK)); }
  pane(g, f, 'videoBar', 0, Y.floor, u0, foot + 0.02, u1, 2.52, BACK + 0.01); frame(g, f, INK, [u0, foot, u0 + 0.92, 2.2], 0.075, BACK, BACK + 0.06); frame(g, f, INK, [u0 + 0.92, foot, u1, 2.2], 0.05, BACK, BACK + 0.06); g.use(INK); slab(g, f, u0, 2.2, u1, 2.26, BACK, BACK + 0.07, 'lr'); slab(g, f, u0 + 0.075, foot + 0.075, u0 + 0.845, foot + 0.32, BACK, BACK + 0.04, 'lr');
  g.use(BRASS); for (const [u, e] of [[u1 + 0.012, 0.012], [FLAT[1] + 0.02, d + 0.03], [u0 + 0.92, BACK + 0.075]] as const) slab(g, f, u - 0.02, foot, u + 0.02, Y.head + 0.02, e - 0.03, e, 'tb'); if (hi) { slab(g, f, u0 + 0.8, 1.45, u0 + 0.83, 1.85, BACK + 0.06, BACK + 0.11); }
  // red steps, worn at the edges: a landing in the recess, a lower one that runs on under the first window
  g.use(RED); { const p = f.p(FLAT[0], foot, 0), q = f.p(u1, foot, 0), r = f.p(u1, foot, BACK), s = f.p(FLAT[0], foot, BACK); g.quad(p, q, r, s); } slab(g, f, 0.32, 0, 3.0, foot, 0, 0.2, 'b'); slab(g, f, 0.32, 0, 4.72, 0.31, 0.2, 0.52, 'b'); slab(g, f, 3.0, 0, 4.72, 0.31, 0, 0.2, 'bl'); if (hi) { const r = rng(31); g.use(WORN); for (let i = 0; i < 22; i++) { const low = i % 3, u = low ? r() * 4.1 + 0.36 : r() * 2.4 + 0.36, w = 0.05 + r() * 0.2, h = 0.02 + r() * 0.07, v = low ? 0.31 : foot, e = low ? 0.528 : 0.208; g.quad(f.p(u, v - h, e), f.p(u + w, v - h * 0.7, e), f.p(u + w * 0.9, v + 0.001, e), f.p(u + w * 0.1, v + 0.001, e)); } }
}

/** The dark board over the whole front, its writing, the little flood lamp under it. */
function board(g: Geo, hi: boolean): void {
  const f = front, d0 = 0.26, d1 = 0.36, v0 = Y.board, v1 = Y.top, a = 0.02, b = END - 0.02, tilt = Math.hypot(v1 - v0, d1 - d0), face = { p: (u: number, v: number, e = 0): V3 => f.p(u, v0 + ((v1 - v0) * v) / tilt - (e * (d1 - d0)) / tilt, d0 + ((d1 - d0) * v) / tilt + (e * (v1 - v0)) / tilt) };
  g.use(BOARD); g.quad(face.p(a, 0), face.p(b, 0), face.p(b, tilt), face.p(a, tilt)); g.use(INK); g.quad2(f.p(a, v0, 0), f.p(b, v0, 0), f.p(b, v0, d0), f.p(a, v0, d0)); for (const u of [a, b]) g.quad2(f.p(u, v0, 0), f.p(u, v0, d0), f.p(u, v1, d1), f.p(u, v1, 0)); slab(g, f, a - 0.02, v1, b + 0.02, v1 + 0.05, 0, d1 + 0.03); slab(g, f, a - 0.02, v0 - 0.045, b + 0.02, v0, 0, d0 + 0.025); if (!hi) return;
  for (const u of [a, b - 0.05]) { g.quad(face.p(u, 0, 0.012), face.p(u + 0.05, 0, 0.012), face.p(u + 0.05, tilt, 0.012), face.p(u, tilt, 0.012)); }
  g.use(L.frameDark); const p = f.p(3.05, v0 - 0.15, 0.17); g.box(p[0], p[1], p[2], 0.2, 0.16, 0.16); beam(g, f.p(3.05, v0 - 0.12, 0), f.p(3.05, v0 - 0.12, 0.12), 0.04); g.use(L.panelGrey); flat(g, f, 2.97, v0 - 0.21, 3.13, v0 - 0.1, 0.252);
}
function writing(g: Geo): void {
  const f = front, d0 = 0.26, d1 = 0.36, t = Math.hypot(Y.top - Y.board, d1 - d0), plane = new Face(f.p(0, Y.board, d0), f.ux, f.uz, f.len), lean = (d1 - d0) / t, fit = { p: (u: number, v: number, e = 0): V3 => { const q = plane.p(u, v, 0); return [q[0] + f.nx * (lean * v + e), q[1], q[2] + f.nz * (lean * v + e)]; } } as unknown as Face;
  triangle(g, fit, 4.42, 0.86, 0.72, 0.66, 0.012); const o = { track: 0.62, d: 0.018, face: NAME, tol: 0.012 } as const; letters(g, fit, 'sans', 'DUNDAS', 3.3, 0.5, 0.13, o); letters(g, fit, 'light', 'VIDEO', 4.6, 0.5, 0.13, o);
}

/** Ribbed metal above, three windows deep in it, the roof. */
function siding(g: Geo, hi: boolean): void {
  const f = front, wins = [0.98, 3.42, 5.86].map((u) => rect(u - 0.52, 4.35, u + 0.52, 6.05)); g.use(SIDING); sheet(g, f, rect(0, Y.top, END, Y.eave), wins); if (hi) for (let i = 0; i < 47; i++) { const u = 0.04 + i * 0.15; for (const [v0, v1] of wins.some((w) => u + 0.05 > w[0]![0] && u < w[1]![0]) ? [[Y.top + 0.05, 4.35], [6.05, Y.eave]] : [[Y.top + 0.05, Y.eave]]) slab(g, f, u, v0!, u + 0.05, v1!, 0, 0.03, v0! > 6 ? 't' : 'tb'); }
  wins.forEach((w, i) => { const [u0, v0] = w[0]!, [u1, v1] = w[2]!, d = -0.24, mid = v0 + 0.62; g.use(SIDING); reveal(g, f, w, 0, d); g.use([GL.dim, GL.dark, GL.warm][i]!); flat(g, f, u0, v0, u1, v1, d); frame(g, f, WHITE, [u0, v0, u1, v1], 0.06, d, d + 0.05); slab(g, f, u0 + 0.06, mid - 0.03, u1 - 0.06, mid + 0.03, d, d + 0.05, 'lr'); if (hi) slab(g, f, (u0 + u1) / 2 - 0.025, v0 + 0.06, (u0 + u1) / 2 + 0.025, mid - 0.03, d, d + 0.045, 'tb'); });
  g.use(PIPE); slab(g, f, -0.03, Y.eave, END + 0.02, Y.eave + 0.13, -0.3, 0.07); if (hi) { const p = f.p(0.15, 0, 0.15), q = f.p(0.15, 0, 0.09); g.cylinder([q[0], Y.board - 0.05, q[2]], [q[0], Y.eave, q[2]], 0.045, 0.045, 8); g.use(INK); g.cylinder([p[0], 0.2, p[2]], [p[0], Y.board - 0.05, p[2]], 0.045, 0.045, 8); }
}

/** The brick house beside it: large windows below, four pairs of dark ones above. */
function neighbour(g: Geo, hi: boolean): void {
  const f = front, a = END, b = f.len, n = 4, pitch = (b - a - 1.9) / n, mid = (i: number): number => a + 1.9 + pitch * (i + 0.5), door = rect(a + 0.4, 0.17, a + 1.5, 2.75), low = [...Array(n).keys()].map((i) => rect(mid(i) - 2.0, 0.85, mid(i) + 2.0, 3.05)), high = [...Array(n).keys()].flatMap((i) => [-1.15, 1.15].map((k) => rect(mid(i) + k - 0.62, 4.45, mid(i) + k + 0.62, 6.2)));
  g.use(CREAM); sheet(g, f, rect(a, 0, b, Y.brick), [door, ...low, ...high]); for (const h of [door, ...low, ...high]) reveal(g, f, h, 0, h === door ? -0.6 : -0.16, h === door);
  g.use(GL.dark); flat(g, f, door[0]![0], door[0]![1], door[1]![0], door[2]![1], -0.6); frame(g, f, L.frameDark, [door[0]![0], door[0]![1], door[1]![0], door[2]![1]], 0.07, -0.6, -0.55); { const p = f.p(a + 0.4, 0.17, 0), q = f.p(a + 1.5, 0.17, 0), r = f.p(a + 1.5, 0.17, -0.6), s = f.p(a + 0.4, 0.17, -0.6); g.use(WORN); g.quad(p, q, r, s); }
  low.forEach((h) => { const [u0, v0] = h[0]!, [u1, v1] = h[2]!; pane(g, f, 'dundasNext', a, 0.2, u0, v0, u1, v1, -0.16); frame(g, f, L.frameDark, [u0, v0, u1, v1], 0.07, -0.16, -0.1, [lerp(u0, u1, 1 / 3), lerp(u0, u1, 2 / 3)]); g.use(WORN); slab(g, f, u0 - 0.06, v0 - 0.1, u1 + 0.06, v0, 0, 0.06); });
  const r = rng(9); high.forEach((h) => { const [u0, v0] = h[0]!, [u1, v1] = h[2]!; g.use([GL.dark, GL.dim, GL.warm][Math.floor(r() * 3)]!); flat(g, f, u0, v0, u1, v1, -0.16); frame(g, f, L.frameDark, [u0, v0, u1, v1], 0.055, -0.16, -0.11); if (hi) { slab(g, f, u0 + 0.055, v0 + 0.8, u1 - 0.055, v0 + 0.85, -0.16, -0.11, 'lr'); g.use(WORN); slab(g, f, u0 - 0.05, v0 - 0.09, u1 + 0.05, v0, 0, 0.05); } });
  g.use(WORN); slab(g, f, a, Y.brick, b + 0.03, Y.brick + 0.14, -0.35, 0.05); { const p = f.p(a, Y.eave, 0), q = f.p(a, Y.eave, -15); g.use(CREAM); g.quad2(p, q, [q[0], Y.brick, q[2]], [p[0], Y.brick, p[2]]); }
}

function build(hi: boolean): Geo {
  const g = new Geo(); bar(g, hi); board(g, hi); siding(g, hi); neighbour(g, hi);
  // side to the alley, back, far side: guessed
  g.use(SIDING); sheet(g, east, rect(0, 0, east.len, Y.eave)); if (hi) for (let i = 1; i < 26; i++) { const v = 2.98 + i * 0.155; if (v < Y.eave - 0.05) slab(g, east, 0, v, east.len, v + 0.018, 0, 0.012, 'lr'); }
  g.use(CREAM); for (const i of [0, 1]) { const f = W[i]!, wins = i === 1 ? [3, 8, 13, 18, 24, 29].filter((u) => u < f.len - 1).flatMap((u) => [rect(u - 0.55, 4.4, u + 0.55, 6)]) : []; sheet(g, f, rect(0, 0, f.len, Y.brick), wins); for (const h of wins) { reveal(g, f, h, 0, -0.14); g.use(GL.dark); flat(g, f, h[0]![0], h[0]![1], h[2]![0], h[2]![1], -0.14); frame(g, f, WHITE, [h[0]![0], h[0]![1], h[2]![0], h[2]![1]], 0.05, -0.14, -0.09); g.use(CREAM); } }
  g.use(ROOF); g.cap(RING, Y.eave + 0.02); g.use(WORN); sweep(g, ringOffset(RING, 0), true, [[0, Y.eave - 0.1], [0.042, Y.eave - 0.1], [0.042, Y.brick + 0.1], [-0.25, Y.brick + 0.1], [-0.25, Y.eave]]);
  return clean(g);
}

/** What only counts nearby: the writing, papers in the windows, the bench, two boards with chalk on the pavement. */
function street(g: Geo): void {
  const f = front; writing(g);
  for (const [u, v] of [[3.42, 1.16], [4.8 - 0.62, 1.16], [5.2, 1.24]] as const) { g.use(PAPER); flat(g, f, u, v, u + 0.24, v + 0.4, GLASS + 0.006); triangle(g, f, u + 0.12, v + 0.17, 0.1, 0.09, GLASS + 0.009, 4); letters(g, f, 'sans', 'DUNDAS', u + 0.12, v + 0.31, 0.03, { center: true, track: 0.2, d: GLASS + 0.009, face: NAME, tol: 0.08 }); g.use(CHALK); for (const k of [0.26, 0.225]) flat(g, f, u + 0.05, v + k, u + 0.19, v + k + 0.012, GLASS + 0.009); }
  // bench of dark boards before the second window
  g.use(WOOD); for (let i = 0; i < 4; i++) slab(g, f, 5.25, 0.56, 6.75, 0.6, 0.14 + i * 0.11, 0.24 + i * 0.11); for (let i = 0; i < 2; i++) slab(g, f, 5.25, 0.76 + i * 0.13, 6.75, 0.86 + i * 0.13, 0.07, 0.1); g.use(INK); for (const u of [5.4, 6.55]) { slab(g, f, u, Y.walk, u + 0.05, 0.56, 0.15, 0.2, 'b'); slab(g, f, u, Y.walk, u + 0.05, 0.56, 0.5, 0.55, 'b'); slab(g, f, u, 0.52, u + 0.05, 0.56, 0.2, 0.5); slab(g, f, u, 0.56, u + 0.05, 1.0, 0.05, 0.08); }
  // boards that stand on the pavement
  for (const [u, d, w] of [[3.75, 0.95, 0.5], [6.9, 1.0, 0.56]] as const) for (const s of [1, -1]) { const h = 0.92, z = 0.2, p = (x: number, v: number, e = 0): V3 => f.p(u + x, Y.walk + v, d + s * (z * (1 - v / h) + 0.012 + e)), q = (x0: number, v0: number, x1: number, v1: number, e: number): void => { const c = [p(x0, v0, e), p(x1, v0, e), p(x1, v1, e), p(x0, v1, e)] as const; if (s > 0) g.quad(c[0], c[1], c[2], c[3]); else g.quad(c[1], c[0], c[3], c[2]); }; g.use(WOOD); q(-w / 2, 0, w / 2, h, 0); { const c = [p(-w / 2, 0, -0.014), p(w / 2, 0, -0.014), p(w / 2, h, -0.014), p(-w / 2, h, -0.014)] as const; if (s > 0) g.quad(c[1], c[0], c[3], c[2]); else g.quad(c[0], c[1], c[2], c[3]); } g.use(INK); q(-w / 2 + 0.04, 0.12, w / 2 - 0.04, h - 0.04, 0.006); const face: Sheet = { p: (x, v, e = 0) => p(x * s, v, 0.013 + e) }, says: [string, number, number][] = u < 5 ? [['TONIGHT', 0.72, 0.055], ['OLD GAMES', 0.58, 0.04], ['MOVIES', 0.48, 0.04], ['COLD DRINKS', 0.38, 0.036], ['UNTIL 2', 0.24, 0.05]] : [['OPEN', 0.71, 0.08], ['FILM NIGHT', 0.55, 0.052], ['BRING FRIENDS', 0.44, 0.034], ['COME IN', 0.26, 0.064]];
    for (const [t, v, h] of says) letters(g, face, 'light', t, 0, v, h, { center: true, track: 0.12, face: CHALK, tol: 0.03 }); }
}
const near = (): Piece => { const g = new Geo(), at = front.p(3.5, 0), o = new Geo(); street(g); o.append(g, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -at[0], 0, -at[2], 1]); return { id: 'dundas-831-street', lods: [clean(o)], maxDist: 80, at: [[at[0], 0, at[2], 0]] }; };

const box = (u0: number, u1: number, d: number): number[] => [[u0, 0], [u0, d], [u1, d], [u1, 0]].flatMap(([u, e]) => { const p = front.p(u!, 0, e!); return [p[0] + OX, p[2] + OZ]; });
const make = (): LandmarkBuild => ({
  geo: build(true), far: build(false), pieces: [near()], solid: [[...DUNDAS_831_RING], box(0.3, 4.74, 0.54), box(5.2, 6.8, 0.6)],
  lights: [{ pos: front.p(3.05, 2.7, 0.32), color: [1, 0.9, 0.78], intensity: 10, range: 6, dir: [0, -1, 0], cone: 1.2 }, { pos: front.p(1.98, 2.6, -0.5), color: [1, 0.35, 0.6], intensity: 3, range: 4, dir: [0, -1, 0], cone: 1.25 }],
});

export const dundasVideo: LandmarkDef = {
  id: 'dundas-video', name: 'Dundas Video, 831 Dundas Street West', x: OX, z: OZ, yaw: 0, clear: [[-2061.5, -1138, -2061.5, -1124.5, -2032.5, -1124.5, -2032.5, -1138]],
  blurb: 'A bar with old game consoles and a wall of video tapes. It closed in December 2024 and is shown here as it was.', view: lookFrom(-2031, -1147.5, -2036, -1139), build: make,
};
