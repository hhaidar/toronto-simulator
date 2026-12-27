/**
 * The Union Building at 212 King Street West, 1908 by Darling and Pearson for Canadian General Electric, with the pub Elephant & Castle in the ground floor towards Simcoe Street: pale brick
 * over a floor of brick courses, white terracotta round the windows, a heavy cornice, a copper-green roof storey, the sandstone porch on King Street. Plan from the city's map, the two
 * corner blocks on Simcoe Street and all heights measured in a photograph of 2025 (docs/credits/places-king-212.md). Letters are our own; the figure on the pub's boards is left out.
 */
import { Geo, m4, rng, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { dentils, oval, swag } from './classic.ts';
import { hall, type HallName } from './halls.ts';
import { arch, archivolt, band, beam, boss, clean, D2R, Face, inset, lerp, lookFrom, PANEL, rect, reveal, ringOffset, sheet, shift, skirt, slab, sweep } from './kit.ts';
import { letters, lettersWidth, Plane, type CutName } from './letters.ts';
import { cellSize, cellUV, type CellName } from '../trees/atlas.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, Piece, PropLight } from './types.ts';

const OX = -401.42, OZ = -198;
/** Outline in the world: King Street is the edge from 5 to 6, Simcoe Street follows with a corner block, seven bays that stand back, and a second block. */
export const UNION_RING = [-417.67, -226.41, -417.67, -218.65, -412.76, -218.65, -412.76, -181.71, -414.29, -181.71, -414.29, -171.01, -388.56, -171.01, -388.56, -181.71, -389.16, -181.71, -389.16, -215.71, -388.56, -215.71, -388.56, -226.41];
const RING = shift(UNION_RING, -OX, -OZ), W = Face.ring(RING), KING = W[5]!, SOUTH = W[6]!, BAYS = W[8]!, NORTH = W[10]!, C = KING.len / 2, B = BAYS.len / 7, S = SOUTH.len / 2, bay = (i: number): number => B * (i + 0.5);
const from = (a: number, b: number): number[] => { const o: number[] = []; for (let i = a; i <= b; i++) o.push(RING[(i % 12) * 2]!, RING[(i % 12) * 2 + 1]!); return o; };

/** Pavement; floor of the porch and of the pub; stone foot, window sills, where the arches begin, ends of the ground floor, of the brick, of the walls and of the cornice; roof in the middle of King Street and over the rest. */
const Y = { walk: 0.15, porch: 1.8, pub: 1.95, foot: 2, sill: 2.9, arch: 5.1, ledge: 7.32, first: 8.36, belt: 20.26, attic: 21.03, wall: 23.1, eave: 25.58, low: 26.8, top: 28.9 } as const;
const ROWS = [[Y.first + 0.02, 10.95], [12.5, 15.2], [16.65, 19.55]] as const, UP = [21.4, 23] as const;

const BRICK = defineMaterial('lm.union.brick', { color: [0.8, 0.745, 0.645], rough: 0.88, tex: 'brick_buff' }), RIM = defineMaterial('lm.union.rim', { color: [0.74, 0.68, 0.565], rough: 0.85, tex: 'limestone' }), TERRA = defineMaterial('lm.union.terracotta', { color: [0.82, 0.79, 0.72], rough: 0.6 });
const SAND = defineMaterial('lm.union.sandstone', { color: [0.68, 0.605, 0.49], rough: 0.86, tex: 'limestone' }), WORN = defineMaterial('lm.union.worn', { color: [0.42, 0.36, 0.27], rough: 0.9 }), GREY = defineMaterial('lm.union.granite', { color: [0.52, 0.51, 0.49], rough: 0.75, tex: 'granite' }), BROWN = defineMaterial('lm.union.cornice', { color: [0.37, 0.33, 0.27], rough: 0.85 }), SOOT = defineMaterial('lm.union.joint', { color: [0.2, 0.17, 0.13], rough: 0.95 });
const MINT = defineMaterial('lm.union.roof', { color: [0.56, 0.74, 0.64], rough: 0.62 }), COPE = defineMaterial('lm.union.cope', { color: [0.24, 0.42, 0.35], rough: 0.6 }), LEAD = defineMaterial('lm.union.lead', { color: [0.15, 0.18, 0.16], rough: 0.75 }), GRAVEL = defineMaterial('lm.union.gravel', { color: [0.42, 0.41, 0.39], rough: 0.95, tex: 'roof_gravel' }), PANEL_BROWN = defineMaterial('lm.union.panel', { color: [0.23, 0.17, 0.115], rough: 0.5 }), BRONZE = defineMaterial('lm.union.frame', { color: [0.13, 0.11, 0.09], rough: 0.5 });
const RED = defineMaterial('lm.pub.red', { color: [0.6, 0.035, 0.065], rough: 0.35, coat: 0.4 }), CANVAS = defineMaterial('lm.pub.canvas', { color: [0.028, 0.028, 0.032], rough: 0.85 }), BLACK = defineMaterial('lm.pub.black', { color: [0.03, 0.03, 0.033], rough: 0.45 }), NAME = defineMaterial('lm.pub.name', { color: [0.93, 0.92, 0.88], rough: 0.45, emissive: [1, 0.95, 0.86], emit: 4.2, channel: Emit.Night, noSnow: true }), WHITE = defineMaterial('lm.pub.white', { color: [0.88, 0.87, 0.84], rough: 0.6 });
const FAN = defineMaterial('lm.pub.glass', { color: [0.62, 0.68, 0.62], rough: 0.22, emissive: [1, 0.86, 0.6], emit: 0.9, channel: Emit.Interior, noSnow: true }), LEAF = defineMaterial('lm.pub.leaf', { color: [0.04, 0.3, 0.2], rough: 0.22, emissive: [0.15, 0.8, 0.45], emit: 0.45, channel: Emit.Interior, noSnow: true }), GLOW = defineMaterial('lm.pub.lamp', { color: [0.95, 0.85, 0.65], rough: 0.4, emissive: [1, 0.7, 0.36], emit: 12, channel: Emit.Night, noSnow: true }), OPAL = defineMaterial('lm.pub.opal', { color: [0.9, 0.83, 0.6], rough: 0.4, emissive: [1, 0.87, 0.55], emit: 2.6, channel: Emit.Night, noSnow: true });
const WOOD = defineMaterial('lm.pub.boards', { color: [0.42, 0.27, 0.16], rough: 0.8, tex: 'wood_planks' }), LEAVES = defineMaterial('lm.pub.leaves', { color: [0.46, 0.5, 0.4], rough: 0.88, atlas: 'leaves', translucent: 0.08, wind: 0.02, noSnow: true }), BLOOM = defineMaterial('lm.pub.bloom', { color: [0.72, 0.09, 0.13], rough: 0.8, translucent: 0.3, noSnow: true }), PHONE = defineMaterial('lm.pub.phone', { color: [0.5, 0.02, 0.025], rough: 0.3, coat: 0.5 });

/** Something flat in the wall `f`, drawn just before it. */
const flat = (g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number): void => { g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d)); };
/** Window pane with the room `h` behind it; the front of that room begins at `u = at` of this wall. */
const pane = (g: Geo, f: Face, h: HallName, at: number, u0: number, v0: number, u1: number, v1: number, d: number): void => { g.use(hall(h)); g.quad(f.p(u0, v0, d), f.p(u1, v0, d), f.p(u1, v1, d), f.p(u0, v1, d), [[u0 - at, v0 - Y.pub], [u1 - at, v0 - Y.pub], [u1 - at, v1 - Y.pub], [u0 - at, v1 - Y.pub]]); };
/** A line of type along a circle round (uc, vc), read from outside, its middle at the top. `big` letters are taller by a quarter. */
function around(g: Geo, f: Face, cut: CutName, t: string, uc: number, vc: number, r: number, h: number, o: { track: number; big?: string; depth?: number; d: number; face: number; side?: number; tol?: number }): void {
  const size = (i: number): number => (o.big && (i === 0 || t[i - 1] === ' ') && o.big.includes(t[i]!) ? h * 1.25 : h), wide = [...t].map((c, i) => (c === ' ' ? h * 0.32 : lettersWidth(cut, c, size(i))) + o.track * h), all = wide.reduce((a, b) => a + b, 0) - o.track * h; let s = -all / 2;
  [...t].forEach((c, i) => { const m = (s + (wide[i]! - o.track * h) / 2) / r; s += wide[i]!; if (c === ' ') return; const q = f.p(uc + Math.sin(m) * r, vc + Math.cos(m) * r), U: V3 = [f.ux * Math.cos(m), -Math.sin(m), f.uz * Math.cos(m)], V: V3 = [f.ux * Math.sin(m), Math.cos(m), f.uz * Math.sin(m)]; letters(g, new Plane(q, U, V), cut, c, 0, 0, size(i), { center: true, d: o.d, depth: o.depth ?? 0, face: o.face, side: o.side, tol: o.tol ?? 0.02 }); });
}

// ---------------------------------------------------------------- the house

/** Office window: bronze frame, brown panel above the glass, stone sill. */
function sash(g: Geo, hi: boolean, f: Face, loop: V2[], glass: number, wide: boolean, d: number, panel = 0.27): void {
  const [u0, v0] = loop[0]!, [u1, v1] = loop[2]!, deep = 0.26, k = lerp(v1, v0, panel);
  if (!hi) { g.use(glass); flat(g, f, u0, v0, u1, k, d + 0.02); if (panel) { g.use(PANEL_BROWN); flat(g, f, u0, k, u1, v1, d + 0.02); } return; }
  g.use(BRICK); reveal(g, f, loop, d, d - deep); g.use(glass); flat(g, f, u0, v0, u1, k, d - deep); g.use(PANEL_BROWN); if (panel) flat(g, f, u0, k, u1, v1, d - deep + 0.03);
  g.use(BRONZE); if (panel) slab(g, f, u0, k - 0.035, u1, k + 0.035, d - deep, d - deep + 0.07, 'lr'); if (wide) slab(g, f, (u0 + u1) / 2 - 0.035, v0, (u0 + u1) / 2 + 0.035, v1, d - deep, d - deep + 0.06, 'tb'); for (const [a, b] of [[u0, u0 + 0.05], [u1 - 0.05, u1]] as const) flat(g, f, a, v0, b, v1, d - deep + 0.045);
  g.use(TERRA); slab(g, f, u0 - 0.06, v0 - 0.14, u1 + 0.06, v0, d, d + 0.08);
}
type Col = readonly [c: number, half: number];
const KCOLS: Col[] = [[C - 8.74, 0.97], [C - 3.02, 0.46], [C, 1.12], [C + 3.02, 0.46], [C + 8.74, 0.97]], PCOLS: Col[] = [[S - 2.57, 0.42], [S, 1.02], [S + 2.57, 0.42]], RCOLS: Col[] = [0, 1, 2, 3, 4, 5, 6].map((i) => [bay(i), 0.98]);
const KTOP: Col[] = [[C - 8.74, 0.55], [C - 3.02, 0.46], [C, 1.1], [C + 3.02, 0.46], [C + 8.74, 0.55]], RTOP: Col[] = [0, 1, 2, 3, 4, 5, 6].flatMap((i): Col[] => [[bay(i) - 0.62, 0.42], [bay(i) + 0.62, 0.42]]);
/** White strips of terracotta that run up beside the windows through three floors, and where bunches of fruit hang between those of the attic. */
type Strip = readonly [u: number, w: number];
const KSTRIPS: Strip[] = [-8.74, 8.74].flatMap((q) => [-1.58, -1.32, 1.06, 1.36].map((k, i): Strip => [C + q + k, i % 3 ? 0.26 : 0.2])).concat([-4.2, -3.9, -2.48, -1.72, 1.2, 1.78, 3.52, 3.86].map((k, i): Strip => [C + k, [0.26, 0.34, 0.7, 0.5, 0.5, 0.7, 0.3, 0.3][i]!])), PSTRIPS = [-3.72, -3.42, -2.1, -1.52, 1.08, 1.6, 3.04, 3.5].map((k, i) => [S + k, [0.24, 0.38, 0.5, 0.44, 0.44, 0.5, 0.4, 0.24][i]!] as const);
const KFRUIT = [-9.66, -7.82, -3.85, -2.06, 2.06, 3.85, 7.82, 9.66].map((k) => C + k), PFRUIT = [-3.36, -1.56, 1.56, 3.36].map((k) => S + k), RFRUIT = Array.from({ length: 6 }, (_, i) => B * (i + 1));

function upper(g: Geo, hi: boolean, f: Face, cols: Col[], top: Col[], o: { strips?: readonly (readonly [number, number])[]; heads?: readonly (readonly [number, number])[]; fruit: number[]; piers?: boolean; seed: number }): void {
  const r = rng(o.seed), wins = ROWS.flatMap(([v0, v1]) => cols.map(([c, h]) => rect(c - h, v0, c + h, v1))), high = top.map(([c, h]) => rect(c - h, UP[0], c + h, UP[1])), d = o.piers ? -0.14 : 0;
  g.use(BRICK); if (o.piers) { sheet(g, f, rect(0, Y.first - 0.06, f.len, Y.belt + 0.05), hi ? wins : [], d); for (let i = 0; i <= 7; i++) { const a = i ? B * i - 1.14 : 0, b = i < 7 ? B * i + 1.14 : f.len; slab(g, f, a, Y.first - 0.06, b, Y.belt + 0.05, d, 0.04, i === 0 ? 'ltb' : i === 7 ? 'rtb' : 'tb'); } } else sheet(g, f, rect(0, Y.first - 0.06, f.len, Y.belt + 0.05), hi ? wins : []);
  if (o.piers) { g.use(TERRA); g.quad(f.p(0, Y.belt, d), f.p(f.len, Y.belt, d), f.p(f.len, Y.belt, 0), f.p(0, Y.belt, 0)); g.use(LEAD); g.quad(f.p(0, Y.first - 0.01, 0), f.p(f.len, Y.first - 0.01, 0), f.p(f.len, Y.first, d), f.p(0, Y.first, d)); }
  sheet(g, f, rect(0, Y.belt, f.len, Y.wall + 0.05), hi ? high : []);
  for (const w of wins) { const wide = w[1]![0] - w[0]![0] > 1.3; sash(g, hi, f, w, litGlass(r()), wide, d); }
  for (const w of high) sash(g, hi, f, w, litGlass(r()), w[1]![0] - w[0]![0] > 1.3, 0, 0);
  g.use(TERRA); for (const [u, w] of o.strips ?? []) slab(g, f, u, Y.first, u + w, 19.72, 0, 0.06, hi ? 'tb' : 'lrtb'); for (const [a, b] of o.heads ?? []) slab(g, f, a, 19.7, b, 19.98, 0, 0.09); if (!hi) return;
  // fields between the floors
  for (const [c, h] of cols) { for (const [v0, v1] of [[ROWS[0][1], ROWS[1][0]], [ROWS[1][1], ROWS[2][0]]] as const) { g.use(TERRA); slab(g, f, c - h, v0, c + h, v0 + 0.1, d, d + 0.05, 'lr'); g.use(BRICK); if (h > 0.9) slab(g, f, c - h + 0.12, v0 + 0.36, c + h - 0.12, v1 - 0.36, d, d + 0.045); } if (o.piers) { g.use(TERRA); slab(g, f, c - 1.1, 19.62, c + 1.1, 19.96, d, 0.02, 'lr'); g.use(WORN); for (let i = 0; i < 6; i++) { const u = c - 0.9 + i * 0.36; sheet(g, f, [[u - 0.13, 19.79], [u, 19.68], [u + 0.13, 19.79], [u, 19.9]], [], 0.028); } } }
  // attic: joints of the bands, carved fruit
  g.use(SOOT); const free: [number, number][] = []; { let u = 0; for (const [a, b] of [...top.map(([c, h]): [number, number] => [c - h - 0.05, c + h + 0.05]), ...o.fruit.map((q): [number, number] => [q - 0.26, q + 0.26])].sort((a, b) => a[0] - b[0])) { if (a - u > 0.1) free.push([u, a]); u = Math.max(u, b); } if (f.len - u > 0.1) free.push([u, f.len]); }
  for (const [a, b] of free) for (const v of [21.62, 22.34, 23.02]) flat(g, f, a, v - 0.02, b, v + 0.02, 0.006);
  for (const q of o.fruit) { g.use(TERRA); slab(g, f, q - 0.24, 21.1, q + 0.24, Y.wall, 0, 0.05, 'tb'); g.use(WORN); for (let i = 0; i < 4; i++) { const p = (x: number, y: number, d: number): V3 => f.p(q + x, 21.5 + i * 0.4 + y, 0.05 + d), k = 0.14, h = 0.19; g.face3(p(-k, 0, 0), p(0, -h, 0), p(0, 0, 0.12)).face3(p(0, -h, 0), p(k, 0, 0), p(0, 0, 0.12)).face3(p(k, 0, 0), p(0, h, 0), p(0, 0, 0.12)).face3(p(0, h, 0), p(-k, 0, 0), p(0, 0, 0.12)); } }
}

/** Street door or window of the ground floor: middle, half of its width, foot, and whether it ends in an arch. */
interface Gap { c: number; half: number; foot: number; round: boolean }
const gap = (q: Gap, seg: number): V2[] => (q.round ? arch(q.c - q.half, q.foot, q.c + q.half, Y.arch, q.half, seg) : rect(q.c - q.half, q.foot, q.c + q.half, Y.arch));
const DOOR: Gap = { c: C + 8.72, half: 1.28, foot: Y.pub, round: true }, WEST: Gap = { c: C - 8.72, half: 1.45, foot: Y.sill, round: true }, PUBWIN: Gap[] = [{ c: S, half: 1.08, foot: Y.sill, round: true }, { c: S - 2.65, half: 0.4, foot: Y.sill, round: false }, { c: S + 2.65, half: 0.4, foot: Y.sill, round: false }], ROW: Gap[] = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ c: bay(i), half: 0.95, foot: i === 6 ? 0.2 : Y.sill, round: true }));
/** Half of the porch, and of its floor. */ const PORCH = 5.62;
const RINGED = 0.54, COURSES = [2.86, 3.64, 4.41, 5.2, 6.0, 6.79] as const;

/** Brick courses of the ground floor from u0 to u1, with its openings, the arches of rubbed brick and their keystones. */
function ground(g: Geo, hi: boolean, f: Face, u0: number, u1: number, gaps: Gap[]): void {
  g.use(BRICK); sheet(g, f, rect(u0, Y.foot - 0.05, u1, Y.ledge + 0.05), gaps.map((q) => gap({ ...q, foot: Math.max(q.foot, Y.foot - 0.05) }, hi ? 12 : 5)));
  if (!hi) return;
  for (const v of COURSES) {
    const cut = gaps.flatMap((q): [number, number][] => { if (v < q.foot + 0.05) return []; const R = q.half + RINGED + 0.02, e = v - Y.arch; return e < 0 ? [[q.c - q.half, q.c + q.half]] : q.round && e < R ? [[q.c - Math.sqrt(R * R - e * e), q.c + Math.sqrt(R * R - e * e)]] : []; }).sort((a, b) => a[0] - b[0]);
    let u = u0 - (u0 ? 0 : 0.03); const end = u1 + (u1 > f.len - 0.01 ? 0.03 : 0); for (const [a, b] of [...cut, [end, end] as [number, number]]) { if (a - u > 0.04) { g.use(BRICK); slab(g, f, u, v - 0.035, a, v + 0.045, 0, 0.035, 'lr'); g.use(SOOT); flat(g, f, u, v - 0.1, a, v - 0.035, 0.005); } u = b; }
  }
  for (const q of gaps) {
    if (q.round) { g.use(RIM); archivolt(g, f, q.c, Y.arch, q.half, RINGED, 0.05, 12, Y.arch, true); const v0 = Y.arch + q.half - 0.03, v1 = Y.arch + q.half + RINGED + 0.12; boss(g, f, [[q.c - 0.13, v0], [q.c + 0.13, v0], [q.c + 0.23, v1], [q.c - 0.23, v1]], 0, 0.13); for (const s of [-1, 1]) { const a = q.c + s * q.half, b = q.c + s * (q.half + RINGED + 0.06); slab(g, f, Math.min(a, b), Y.arch - 0.2, Math.max(a, b), Y.arch, 0, 0.075); } g.use(SOOT); for (let i = 0; i < 15; i++) { const t = Math.PI * (i + 0.5) / 15, c = Math.cos(t), s = Math.sin(t), e = 0.012; if (Math.abs(c) < 0.09) continue; const p = (r: number, k: number): V3 => f.p(q.c + c * r - s * k, Y.arch + s * r + c * k, 0.062); g.quad(p(q.half, e), p(q.half, -e), p(q.half + RINGED, -e), p(q.half + RINGED, e)); } }
    if (q.foot > Y.foot) { g.use(RIM); slab(g, f, q.c - q.half - 0.12, q.foot - 0.2, q.c + q.half + 0.12, q.foot, 0, 0.13); }
  }
}
const DEEP = 0.36;
/** Red window or door of the pub: stained glass in the arch, clear panes with the pub behind them below. */
function redwork(g: Geo, hi: boolean, f: Face, q: Gap, room: HallName, at: number): void {
  const loop = gap(q, hi ? 12 : 5), d = -DEEP; g.use(BRICK); reveal(g, f, loop, 0, d, q === DOOR); pane(g, f, room, at, q.c - q.half, q.foot, q.c + q.half, Y.arch - 0.04, d);
  if (q.round) { g.use(FAN); sheet(g, f, arch(q.c - q.half, Y.arch - 0.04, q.c + q.half, Y.arch, q.half, hi ? 12 : 5), [], d); } g.use(RED); if (!hi) { flat(g, f, q.c - q.half, Y.arch - 0.12, q.c + q.half, Y.arch + 0.04, d + 0.05); return; }
  const inn = inset(loop, 0.1); band(g, f, loop, inn, d + 0.07); reveal(g, f, inn, d + 0.07, d); if (!q.round) { slab(g, f, q.c - q.half, 4.3, q.c + q.half, 4.36, d, d + 0.05, 'lr'); return; }
  slab(g, f, q.c - q.half, Y.arch - 0.14, q.c + q.half, Y.arch + 0.05, d, d + 0.1, 'lr'); slab(g, f, q.c - 0.05, q.foot, q.c + 0.05, Y.arch - 0.14, d, d + 0.08, 'tb');
  const R = q.half - 0.1, O = Y.arch + 0.05, at2 = (a: number, r: number): V2 => [q.c + Math.cos(a) * r, O + Math.sin(a) * r * 0.97];
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * Math.PI, w = 0.19; g.use(LEAF); sheet(g, f, [at2(a, R * 0.3), at2(a - w, R * 0.52), at2(a - w * 0.55, R * 0.66), at2(a, R * 0.6), at2(a + w * 0.55, R * 0.66), at2(a + w, R * 0.52)], [], d + 0.012); }
  g.use(RED); for (let i = 0; i < 5; i++) { const a = ((i + 1) / 6) * Math.PI, s = 0.018, x = -Math.sin(a) * s, y = Math.cos(a) * s, [p, r] = at2(a, 0.1), [k, l] = at2(a, R * 0.7); g.quad(f.p(p - x, r - y, d + 0.03), f.p(k - x, l - y, d + 0.03), f.p(k + x, l + y, d + 0.03), f.p(p + x, r + y, d + 0.03)); }
  { const n = 10, r0 = R * 0.7, r1 = r0 + 0.035; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, P = ([x, y]: V2): V3 => f.p(x, y, d + 0.032); g.quad(P(at2(a, r0)), P(at2(a, r1)), P(at2(b, r1)), P(at2(b, r0))); } sheet(g, f, Array.from({ length: 9 }, (_, i): V2 => at2((i / 8) * Math.PI, i % 2 ? 0.26 : 0.15)), [], d + 0.034); }
}
/** Black cloth over a window: slope, valance, cheeks. `bow`: rounded, as over the door. */
function awning(g: Geo, f: Face, c: number, w: number, v: number, drop: number, out: number, bow: boolean): void {
  const n = bow ? 5 : 1, e = 0.24, P = (i: number): V2 => { const t = i / n; return bow ? [Math.sin((t * Math.PI) / 2) * out, v - (1 - Math.cos((t * Math.PI) / 2)) * drop] : [t * out, v - t * drop]; }, a = c - w / 2, b = c + w / 2; g.use(CANVAS);
  for (let i = 0; i < n; i++) { const [d0, v0] = P(i), [d1, v1] = P(i + 1); g.quad2(f.p(a, v1, d1), f.p(b, v1, d1), f.p(b, v0, d0), f.p(a, v0, d0)); for (const u of [a, b]) g.quad2(f.p(u, v - drop, d0), f.p(u, v - drop, d1), f.p(u, v1, d1), f.p(u, v0, d0)); }
  g.quad2(f.p(a, v - drop - e, out), f.p(b, v - drop - e, out), f.p(b, v - drop, out), f.p(a, v - drop, out)); for (const u of [a, b]) g.quad2(f.p(u, v - drop - e, 0), f.p(u, v - drop - e, out), f.p(u, v - drop, out), f.p(u, v - drop, 0));
}
/** The telephone box: along King Street, out from the wall; free of the ledge behind it (0.32 m) and of the railing before it (LAND.in). */ const PHONE_AT = [24.62, 0.81] as const;
/** Middle of the wall lamps, boxes that throw light up and down. */
const LAMPS: readonly (readonly [Face, number])[] = [[SOUTH, 1.25], [SOUTH, SOUTH.len - 1.25], ...[1, 2, 3, 4, 5, 6].map((i) => [BAYS, B * i] as const), [NORTH, 1.25], [NORTH, NORTH.len - 1.25]];
/** Cards with plants off the page of leaves, `n` crossing each other at one place; those of `trailing` hang down. */
function sprig(g: Geo, m: number, cell: CellName, p: V3, h: number, n: number, yaw = 0, lean = 0.16): void {
  const [cw, ch] = cellSize(cell), w = (h * cw) / ch, [u0, v0, u1, v1] = cellUV(cell), down = cell === 'trailing', y = down ? p[1] - h : p[1]; g.use(m);
  for (let i = 0; i < n; i++) {
    const a = yaw + (i * Math.PI) / n, c = Math.cos(a), s = Math.sin(a), l = down ? 0 : lean * (i % 2 ? 1 : -1) * h, dx = c * w * 0.5, dz = s * w * 0.5;
    const q = ([[-1, 0, u0, v1], [1, 0, u1, v1], [1, 1, u1, v0], [-1, 1, u0, v0]] as const).map(([k, t, u, v]) => g.v([p[0] + dx * k - s * l * t, y + h * t, p[2] + dz * k + c * l * t], v3.norm([(dx * k) / w - s * l * t, 0.55 + t, (dz * k) / w + c * l * t]), u, v)); g.tri(q[0]!, q[1]!, q[2]!); g.tri(q[0]!, q[2]!, q[3]!);
  }
}
/** Planting along the wall direction of `f` round p, `w` metres long: evergreens, dark leaves, red flowers. */
function planting(g: Geo, f: Face, p: V3, w: number, tall: number, seed: number): void {
  const q = rng(seed), n = Math.max(3, Math.round(w / 0.16)); for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * w, at: V3 = [p[0] + f.ux * t, p[1], p[2] + f.uz * t]; sprig(g, LEAVES, (['boxwood', 'accent', 'boxwood'] as const)[(i + seed) % 3]!, at, tall * (0.95 + q() * 0.4), 3, q() * 3); }
  g.use(BLOOM); for (let i = 0; i < n * 4; i++) { const t = (q() - 0.5) * w, k = (q() - 0.5) * 0.22, y = p[1] + tall * (0.55 + q() * 0.6), c: V3 = [p[0] + f.ux * t + f.nx * k, y, p[2] + f.uz * t + f.nz * k], e = 0.026 + q() * 0.022; for (const [x, z] of [[e, 0], [0, e], [-e, 0], [0, -e]] as const) g.face3([c[0] + x, y, c[2] + z], [c[0] + z, y + 0.012, c[2] - x], [c[0], y + 0.03, c[2]]); }
}

/** Black iron rail with upright bars from a to b, the feet at those points. */
function iron(g: Geo, a: V3, b: V3, h = 0.95, step = 0.13): void {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / step)), up = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]]; g.use(BLACK); beam(g, up(a, h), up(b, h), 0.05, 0.04, [0, 1, 0], false); beam(g, up(a, 0.1), up(b, 0.1), 0.03, 0.03, [0, 1, 0], false);
  for (let i = 0; i <= n; i++) { const t = i / n, w = i % 9 && i !== n ? 0.018 : 0.045; g.box(lerp(a[0], b[0], t), lerp(a[1], b[1], t) + h / 2, lerp(a[2], b[2], t), w, h, w, 'yY'); }
}

/** Stairs and landing at the pub's door: ends along King Street, how far they stand out, how wide the flight is; steps. */
const LAND = { u0: C + PORCH, u1: 22.95, u2: 25.56, out: 2.45, in: 1.33, n: 10 } as const, RISE = (Y.porch - Y.walk) / LAND.n;
/** The porch: how far the floor, the entablature and the steps reach out. */
const PLAN = { cheek: 2.95, beam: 2.62, floor: 0.75, tread: 0.29, gap: 3.3 } as const, COLUMNS = [-5.05, -3.95, 3.95, 5.05].map((k) => C + k);

function porch(g: Geo, hi: boolean): void {
  const f = KING, a = C - PORCH, b = C + PORCH, top = 6.5, frieze = 7.72, { cheek, beam: out, floor, tread, gap: q } = PLAN;
  // floor, cheeks with the columns on them, ten steps between them
  g.use(GREY); for (const [u0, u1] of [[a, C - q], [C + q, b]] as const) slab(g, f, u0, 0.05, u1, Y.porch, 0, cheek, 'b'); flat(g, f, C - q, Y.porch - 0.001, C + q, Y.porch, floor); g.quad(f.p(C - q, Y.porch, floor), f.p(C + q, Y.porch, floor), f.p(C + q, Y.porch, -1.6), f.p(C - q, Y.porch, -1.6));
  for (let i = 0; i < 10; i++) { const v = Y.walk + i * RISE, d = floor + (9 - i) * tread; flat(g, f, C - q, v, C + q, v + RISE, d); if (i < 9) g.quad(f.p(C - q, v + RISE, d), f.p(C + q, v + RISE, d), f.p(C + q, v + RISE, d - tread), f.p(C - q, v + RISE, d - tread)); }
  // wall behind: stone, tall dark windows, the deep way in
  const way: V2[] = rect(C - 1.5, Y.porch, C + 1.5, 5.95), side = [-1, 1].map((k) => rect(C + k * 2.62 - 0.45, 3.05, C + k * 2.62 + 0.45, 5.95)); g.use(SAND); sheet(g, f, [[a, Y.porch], [C - 1.5, Y.porch], [C - 1.5, 5.95], [C + 1.5, 5.95], [C + 1.5, Y.porch], [b, Y.porch], [b, Y.ledge], [a, Y.ledge]], side, 0.02); reveal(g, f, way, 0.02, -1.6, true); for (const w of side) { reveal(g, f, w, 0.02, -0.25); g.use(GL.dark); flat(g, f, w[0]![0], 3.05, w[1]![0], 5.95, -0.25); g.use(SAND); }
  pane(g, f, 'kingHall', C - 1.5, C - 1.5, Y.porch, C + 1.5, 5.95, -1.6); g.use(SAND);
  if (hi) { for (const u of COLUMNS) slab(g, f, u - 0.34, Y.porch, u + 0.34, top, 0.02, 0.2, 'tb'); boss(g, f, [[C - 1.85, Y.porch], [C - 1.5, Y.porch], [C - 1.5, 5.95], [C + 1.5, 5.95], [C + 1.5, Y.porch], [C + 1.85, Y.porch], [C + 1.85, 6.3], [C - 1.85, 6.3]], 0.02, 0.1); g.use(BRONZE); const d = -1.6; for (const u of [-1.46, -0.72, 0, 0.72, 1.46]) slab(g, f, C + u - 0.04, Y.porch, C + u + 0.04, 5.95, d, d + 0.07, 'tb'); for (const v of [Y.porch + 0.12, 4.15, 5.9]) slab(g, f, C - 1.5, v - 0.05, C + 1.5, v + 0.05, d, d + 0.08, 'lr'); g.use(L.brass); for (const u of [-0.12, 0.12]) slab(g, f, C + u - 0.015, 2.75, C + u + 0.015, 3.3, d + 0.1, d + 0.13); }
  // columns of smooth sandstone
  for (const u of COLUMNS) { const p = f.p(u, 0, 2.1), y = Y.porch, r = 0.4; g.use(SAND); if (hi) { g.box(p[0], y + 0.07, p[2], 1.02, 0.14, 1.02, 'y'); g.lathe(p[0], p[2], [[0.5, y + 0.14], [0.52, y + 0.2], [0.48, y + 0.27], [r + 0.02, y + 0.32], [r, y + 0.36], [r * 0.985, y + 1.7], [0.345, top - 0.42]], 20); g.lathe(p[0], p[2], [[0.37, top - 0.42], [0.37, top - 0.38], [0.34, top - 0.37], [0.34, top - 0.27], [0.4, top - 0.23], [0.47, top - 0.13]], 20); } else g.lathe(p[0], p[2], [[r, y], [0.35, top - 0.13]], 8); g.box(p[0], top - 0.065, p[2], 0.96, 0.13, 0.96); }
  // beam, frieze with the address, cornice, parapet
  g.use(SAND); slab(g, f, a, top, b, frieze, 0, out, 'b'); g.quad(f.p(a, top, 0), f.p(b, top, 0), f.p(b, top, out), f.p(a, top, out)); const path = [0, 1, 2, 3].flatMap((i) => { const p = f.p(i < 2 ? a : b, 0, i % 3 ? out : -0.03); return [p[0], p[2]]; });
  sweep(g, path, false, hi ? [[-0.04, frieze], [0.1, frieze], [0.16, frieze + 0.14], [0.5, frieze + 0.24], [0.5, frieze + 0.46], [0.6, frieze + 0.6]] : [[0, frieze], [0.55, frieze + 0.24], [0.6, frieze + 0.6]]); g.use(LEAD); sweep(g, path, false, [[0.55, frieze + 0.6], [0.63, frieze + 0.6], [0.63, frieze + 0.67], [-0.3, frieze + 0.82]]);
  g.use(SAND); const e = 0.28, v0 = 8.4, v1 = 9.62; slab(g, f, a + e, v0, b - e, v1, 0, out - e, 'b'); g.use(LEAD); slab(g, f, a + e - 0.1, v1, b - e + 0.1, v1 + 0.14, 0, out - e + 0.1); if (!hi) return;
  g.use(SAND); slab(g, f, a - 0.02, top + 0.42, b + 0.02, top + 0.5, 0, out + 0.05); for (const u of [a + e + 1.9, C - 1.5, C + 1.5, b - e - 1.9]) slab(g, f, u - 0.32, v0, u + 0.32, v1, out - e, out - e + 0.09, 'tb'); 
  for (const u of COLUMNS) for (const k of [-0.2, -0.06, 0.08]) slab(g, f, u + k, 7.08, u + k + 0.09, 7.6, out, out + 0.035, 't'); letters(g, f, 'roman', '212 KING ST. WEST', C, 7.1, 0.42, { center: true, track: 0.16, d: out, depth: 0.045, face: WORN, side: SOOT, tol: 0.02 });
  // coat of arms, much simplified: an oval shield in scrolls and leaves
  const s = new Face(f.p(0, 0, out - e), f.ux, f.uz, f.len); g.use(WORN); oval(g, s, C, 9.7, 1.05, 1.35, 0.12); swag(g, s, C - 1.15, C + 1.15, 9.6, 0.9, 0.24, 0.12, 9); for (const k of [-1, 1]) { for (let i = 0; i < 4; i++) g.ellipsoid(s.p(C + k * (0.72 + i * 0.3), 9.95 - i * 0.12 + (i % 2) * 0.1, 0.12), [0.24, 0.2, 0.14], 7, 5); g.cylinder(s.p(C + k * 0.55, 10.45, 0), s.p(C + k * 0.55, 10.45, 0.26), 0.2, 0.2, 9); } g.ellipsoid(s.p(C, 10.62, 0.12), [0.34, 0.26, 0.2], 9, 6); g.cylinder(s.p(C, 10.78, 0.1), s.p(C, 11, 0.1), 0.08, 0.03, 6);
  // lamp, rails, plate
  const lamp = f.p(C, 0, 1.5); g.use(BRONZE); beam(g, [lamp[0], 6.5, lamp[2]], [lamp[0], 6.05, lamp[2]], 0.03); g.use(OPAL); g.lathe(lamp[0], lamp[2], [[0, 5.78], [0.2, 5.81], [0.36, 5.92], [0.42, 6.05], [0, 6.05]], 14);
  for (const k of [-1.7, 1.7]) { const lo = f.p(C + k, Y.walk + RISE, floor + 8.6 * tread), hiP = f.p(C + k, Y.porch, floor + 0.05), u = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]]; g.use(BLACK); beam(g, u(lo, 0.9), u(hiP, 0.9), 0.05); beam(g, u(hiP, 0.9), u(f.p(C + k, Y.porch, 0.3), 0.9), 0.05); for (const p of [lo, v3mid(lo, hiP), hiP]) beam(g, p, u(p, 0.9), 0.04); }
  g.use(BLACK); slab(g, f, C - q - 1.5, 0.75, C - q - 0.75, 1.45, cheek, cheek + 0.03); g.use(L.brass); letters(g, f, 'roman', '212', C - q - 1.125, 1.08, 0.2, { center: true, d: cheek + 0.042, face: L.brass, tol: 0.03 }); letters(g, f, 'roman', 'KING ST. W', C - q - 1.125, 0.88, 0.075, { center: true, d: cheek + 0.042, face: L.brass, tol: 0.05 });
}
const v3mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** What belongs to the pub outside: landing and stairs, the letters round its arches, awnings, boards, lamps, tubs. */
function pub(g: Geo, hi: boolean): void {
  const f = KING, { u0, u1, u2, out, in: inn, n } = LAND, tread = (u2 - u1) / (n - 1); g.use(GREY); slab(g, f, u0, 0.05, u1, Y.porch, 0, out, 'lb');
  for (let i = 1; i < n; i++) { const a = u1 + (i - 1) * tread, v = Y.porch - i * RISE; { g.quad(f.p(a, v, inn), f.p(a, v, out), f.p(a + tread, v, out), f.p(a + tread, v, inn)); flat(g, f, a, 0.05, a + tread, v, out); const w = f.back(); g.quad(w.p(f.len - a - tread, 0.05, -inn), w.p(f.len - a, 0.05, -inn), w.p(f.len - a, v, -inn), w.p(f.len - a - tread, v, -inn)); g.quad(f.p(a, v, out), f.p(a, v, inn), f.p(a, v + RISE, inn), f.p(a, v + RISE, out)); } }
  g.quad(f.p(u2, 0.05, out), f.p(u2, 0.05, inn), f.p(u2, Y.walk + RISE, inn), f.p(u2, Y.walk + RISE, out)); g.use(GREY); slab(g, f, DOOR.c - DOOR.half, Y.porch, DOOR.c + DOOR.half, Y.pub, -DEEP, 0.32);
  awning(g, f, DOOR.c, 2.7, Y.arch + 0.02, 0.62, 1.15, true); awning(g, SOUTH, S, 2.3, Y.arch, 0.72, 1.0, false); for (let i = 0; i < 7; i++) awning(g, BAYS, bay(i), 2.05, Y.arch, 0.72, 0.95, false); awning(g, NORTH, NORTH.len / 2, 2.15, Y.arch, 0.72, 0.95, false);
  g.use(BLACK); for (const [w, u] of LAMPS) { const a = 0.17, b = 0.115, v0 = 4.75, v1 = 5.4, d = 0.24, p = (x: number, y: number, z: number): V3 => w.p(u + x, y, z); g.quad(p(-b, v0, d * 0.7), p(b, v0, d * 0.7), p(a, v1, d), p(-a, v1, d)); g.quad(p(-b, v0, 0), p(-b, v0, d * 0.7), p(-a, v1, d), p(-a, v1, 0)); g.quad(p(b, v0, d * 0.7), p(b, v0, 0), p(a, v1, 0), p(a, v1, d)); if (hi) { g.use(GLOW); g.quad(p(-a, v1, d), p(a, v1, d), p(a, v1, 0), p(-a, v1, 0)); g.quad(p(-b, v0, 0), p(b, v0, 0), p(b, v0, d * 0.7), p(-b, v0, d * 0.7)); g.use(BLACK); } }
  // telephone box behind the stairs: from afar a plain one
  if (!hi) { const [x, , z] = f.p(PHONE_AT[0], 0, PHONE_AT[1]); g.use(PHONE); g.box(x, 1.4, z, 0.9, 2.5, 0.9); return; }
  // door: two leaves, panes above them
  { const d = -DEEP, a = DOOR.c - DOOR.half + 0.1, b = DOOR.c + DOOR.half - 0.1; g.use(RED); slab(g, f, a, 4.2, b, 4.34, d, d + 0.1, 'lr'); for (const [p, q] of [[a, DOOR.c - 0.05], [DOOR.c + 0.05, b]] as const) { slab(g, f, p, Y.pub, p + 0.13, 4.2, d, d + 0.06, 'b'); slab(g, f, q - 0.13, Y.pub, q, 4.2, d, d + 0.06, 'b'); slab(g, f, p + 0.13, Y.pub, q - 0.13, Y.pub + 0.32, d, d + 0.06, 'lrb'); slab(g, f, p + 0.13, 4.07, q - 0.13, 4.2, d, d + 0.06, 'lrt'); } g.use(L.brass); for (const k of [-0.12, 0.12]) slab(g, f, DOOR.c + k - 0.014, 2.8, DOOR.c + k + 0.014, 3.35, d + 0.1, d + 0.125); }
}
/** The letters round the arches: the pub's, lit at night, and those of the room west of the porch. */
function names(g: Geo): void {
  const f = KING;
  for (const [w, c, r] of [[f, DOOR.c, 1.96], [SOUTH, S, 1.8]] as const) around(g, w, 'caslon', 'ELEPHANT & CASTLE', c, Y.arch - 0.02, r, 0.3, { track: 0.2, big: 'E&C', depth: 0.07, d: 0.1, face: NAME, side: BLACK });
  around(g, f, 'caslon', "CHARLOTTE'S ROOM", WEST.c, Y.arch - 0.02, 2.12, 0.27, { track: 0.26, depth: 0.05, d: 0.1, face: BLACK, side: BLACK });
}
/** What stands and hangs at the pavement, only drawn from nearby. */
function street(g: Geo): void {
  const f = KING, { u0, u1, u2, out, in: inn, n } = LAND, tread = (u2 - u1) / (n - 1); { const [x, , z] = f.p(PHONE_AT[0], 0, PHONE_AT[1]); phone(g, x, z); }
  // rails of the landing and the stairs
  const e = 0.06, k1 = f.p(u1, Y.porch, out - e), k0 = f.p(u0 + 0.05, Y.porch, out - e), foot = (d: number): V3 => f.p(u2 - tread * 0.6, Y.walk + RISE, d); iron(g, k0, k1); iron(g, k1, foot(out - e)); iron(g, f.p(u1, Y.porch, inn + e), foot(inn + e)); iron(g, f.p(u1, Y.porch, 0.12), f.p(u1, Y.porch, inn + e));
  // tubs on the landing, a basket at the door, boxes under the windows, tubs on Simcoe Street
  for (const [u, s] of [[u0 + 0.75, 3], [u0 + 1.85, 5]] as const) { g.use(BLACK); const p = f.p(u, Y.porch + 0.22, 1.95); g.box(p[0], p[1], p[2], 0.95, 0.44, 0.36, 'y'); planting(g, f, [p[0], Y.porch + 0.42, p[2]], 0.85, 0.42, s); } { const p = f.p(DOOR.c + 1.9, 3.75, 0.42); g.use(BLACK); beam(g, f.p(DOOR.c + 1.9, 4.35, 0), f.p(DOOR.c + 1.9, 4.35, 0.42), 0.025); beam(g, f.p(DOOR.c + 1.9, 4.35, 0.42), p, 0.012); g.lathe(p[0], p[2], [[0.02, p[1] - 0.16], [0.17, p[1] - 0.08], [0.2, p[1]], [0, p[1]]], 12); planting(g, f, [p[0], p[1] - 0.02, p[2]], 0.34, 0.34, 11); for (let i = 0; i < 3; i++) sprig(g, LEAVES, 'trailing', [p[0] + (i - 1) * 0.13, p[1] + 0.03, p[2]], 0.36, 2, i); }
  for (const [w, c] of [[SOUTH, S], ...[0, 1, 2, 3, 4, 5].map((i) => [BAYS, bay(i)] as const), [NORTH, NORTH.len / 2]] as const) { g.use(BLACK); slab(g, w, c - 0.8, Y.sill, c + 0.8, Y.sill + 0.16, -0.28, -0.02, 'b'); planting(g, w, w.p(c, Y.sill + 0.12, -0.14), 1.4, 0.24, Math.round(c * 7)); g.use(BLACK); slab(g, w, c - 0.42, 2.1, c + 0.42, 2.32, 0, 0.02); }
  // post with the pub's round-topped board, menu, tablet of 1929, carved arms
  { const p = f.p(u1 - 0.12, 0, out - 0.06); g.use(BLACK); g.box(p[0], 2.75, p[2], 0.05, 1.9, 0.05, 'yY'); for (const w of [new Face([p[0] - 0.42, 0, p[2] + 0.13], 1, 0, 0.84), new Face([p[0] + 0.42, 0, p[2] - 0.13], -1, 0, 0.84)]) { boss(g, w, arch(0, 3.6, 0.84, 4.32, 0.42, 10), -0.13, 0); g.use(WHITE); const o = (r: number): V2[] => Array.from({ length: 32 }, (_, i): V2 => [0.42 + Math.cos((i / 32) * 2 * Math.PI) * r * 0.86, 4.17 + Math.sin((i / 32) * 2 * Math.PI) * r]); band(g, w, o(0.4), o(0.38), 0.004); band(g, w, o(0.25), o(0.238), 0.004); around(g, w, 'caslon', 'ELEPHANT & CASTLE', 0.42, 4.17, 0.28, 0.062, { track: 0.18, d: 0.004, face: WHITE, tol: 0.06 }); letters(g, w, 'caslon', 'PUB', 0.42, 4.11, 0.13, { center: true, track: 0.1, d: 0.004, face: WHITE, tol: 0.05 }); g.use(BLACK); } }
  { const u = DOOR.c - DOOR.half - 0.55; g.use(BLACK); slab(g, f, u - 0.27, 3.0, u + 0.27, 3.78, 0, 0.07); g.use(OPAL); flat(g, f, u - 0.22, 3.05, u + 0.22, 3.73, 0.08); letters(g, f, 'caslon', 'MENU', u, 3.62, 0.055, { center: true, track: 0.2, d: 0.088, face: BLACK, tol: 0.06 }); g.use(SOOT); for (let i = 0; i < 9; i++) flat(g, f, u - 0.17, 3.12 + i * 0.05, u + (i % 3 ? 0.06 : 0.12), 3.135 + i * 0.05, 0.088); }
  g.use(L.bronze); slab(g, SOUTH, 0.95, 2.12, 1.6, 3.2, 0, 0.05); g.use(BLACK); flat(g, SOUTH, 1.0, 2.17, 1.55, 3.15, 0.06); g.use(L.brass); for (let i = 0; i < 9; i++) flat(g, SOUTH, 1.09 + (i % 3) * 0.02, 2.3 + i * 0.075, 1.46 - (i % 2) * 0.03, 2.325 + i * 0.075, 0.068); g.use(WORN); oval(g, f, 24.75, 3.9, 0.55, 0.78, 0.04, 12); for (const k of [-0.3, 0.3]) g.ellipsoid(f.p(24.75 + k, 3.85, 0.05), [0.14, 0.34, 0.07], 6, 5);
  // black board over the way in on Simcoe Street, written on both sides
  { const u = bay(6) + 1.5, d0 = 0.2, d1 = 1.45, v0 = 3.35, v1 = 4.55; g.use(BLACK); beam(g, BAYS.p(u, v1 + 0.12, 0), BAYS.p(u, v1 + 0.12, d1 + 0.05), 0.045); const at = (s: number): Face => { const p = BAYS.p(u + s * 0.03, 0, s < 0 ? d0 : d1); return new Face(p, BAYS.nx * -s, BAYS.nz * -s, d1 - d0); }; for (const s of [-1, 1]) { const w = at(s); g.use(BLACK); sheet(g, w, rect(0, v0, w.len, v1)); for (const [t, v, h] of [['ELEPHANT', 4.12, 0.17], ['& CASTLE', 3.86, 0.17], ['PUB', 3.5, 0.24]] as const) letters(g, w, 'caslon', t, w.len / 2, v, h, { center: true, track: 0.08, d: 0.006, face: WHITE, tol: 0.03 }); } reveal(g, at(-1), [...rect(0, v0, d1 - d0, v1)].reverse(), 0, -0.06); }
  // the wooden front of the terrace beside the porch
  { const d = 2.25, a = 0.25, b = C - PORCH - 0.35; g.use(WOOD); for (let i = 0; i < 5; i++) slab(g, f, a, 0.2 + i * 0.165, b, 0.345 + i * 0.165, d - 0.05, d); g.quad2(f.p(a, 0.15, d - 0.05), f.p(b, 0.15, d - 0.05), f.p(b, 1, d - 0.05), f.p(a, 1, d - 0.05)); g.use(BLACK); for (const u of [a, (a + b) / 2, b]) slab(g, f, u - 0.05, 0.15, u + 0.05, 1.12, d - 0.09, d + 0.03); beam(g, f.p(a, 1.12, d - 0.03), f.p(b, 1.12, d - 0.03), 0.09, 0.05); iron(g, f.p(a, Y.walk, 0.1), f.p(a, Y.walk, d - 0.05), 0.95); }
}
/** Red telephone box of 1936: windows of eight rows, a lit strip under the domed roof on every side. */
function phone(g: Geo, x: number, z: number): void {
  const h = 0.45, y0 = Y.walk; g.use(PHONE); g.box(x, y0 + 0.1, z, 0.93, 0.2, 0.93, 'y'); g.box(x, y0 + 2.13, z, 0.93, 0.26, 0.93, 'yY');
  for (let i = 0; i < 4; i++) {
    const a = i * 90 * D2R, nx = Math.sin(a), nz = Math.cos(a), f = new Face([x - nz * h + nx * h, y0, z + nx * h + nz * h], nz, -nx, 2 * h); g.use(GL.dark); flat(g, f, 0.1, 0.42, 0.8, 1.98, -0.05); g.use(PHONE); for (const [p, q] of [[0, 0.12], [0.78, 0.9]] as const) slab(g, f, p, 0.2, q, 2.0, -0.05, 0, 'tb'); slab(g, f, 0.12, 0.2, 0.78, 0.44, -0.05, -0.012, 'lrb'); for (const u of [0.26, 0.62]) slab(g, f, u, 0.44, u + 0.02, 1.98, -0.05, -0.025, 'tb'); for (let k = 1; k < 8; k++) flat(g, f, 0.12, 0.43 + k * 0.194, 0.78, 0.452 + k * 0.194, -0.028);
    g.use(OPAL); flat(g, f, 0.12, 2.05, 0.78, 2.2, 0.024); letters(g, f, 'sans', 'TELEPHONE', 0.45, 2.095, 0.062, { center: true, track: 0.12, d: 0.028, face: BLACK, tol: 0.08 }); g.use(PHONE); sheet(g, f, arch(-0.015, 2.26, 0.915, 2.3, 0.14, 8), [], 0.015);
  }
  const N = 8, row = (t: number): V3[] => Array.from({ length: N * 4 }, (_, i) => { const e = Math.floor(i / N), s = (i % N) / N, q = 0.465 * (1 - t * 0.98), [px, pz] = [[-q + 2 * q * s, q], [q, q - 2 * q * s], [q - 2 * q * s, -q], [-q, -q + 2 * q * s]][e]!; const m = 2 * s - 1, bow = 0.14 * (1 - m * m) * (1 - t) + 0.15 * Math.sin((t * Math.PI) / 2); return [x + px!, y0 + 2.3 + bow, z + pz!]; }); g.loft([row(0), row(0.35), row(0.7), row(1)], { closed: true });
}

/** Heavy cornice on brackets, and the storey behind it under sloping copper. */
function crown(g: Geo, hi: boolean): void {
  const path = from(4, 12), street = [KING, SOUTH, W[7]!, BAYS, W[9]!, NORTH];
  g.use(TERRA); sweep(g, path, false, [[0, Y.wall], [0.05, Y.wall], [0.05, 23.56], [0.1, 23.6]]); g.use(BROWN); sweep(g, path, false, hi ? [[0.1, 23.6], [0.1, 24], [0.3, 24.05], [0.35, 24.2], [0.3, 24.44], [0.22, 24.5], [0.22, 24.86], [1.34, 24.9], [1.34, 25.1], [1.48, 25.28], [1.55, 25.5]] : [[0.1, 23.6], [0.25, 24.1], [0.25, 24.88], [1.4, 24.9], [1.55, 25.5]]);
  g.use(MINT); sweep(g, path, false, [[1.55, 25.5], [1.58, 25.5], [1.58, 25.55], [0.9, Y.eave + 0.02]]);
  g.use(BRICK); sweep(g, from(0, 4), false, [[0, Y.wall], [0.12, Y.wall], [0.12, 24.6], [0.3, 24.7], [0.3, 25.5], [0, Y.eave]]);
  if (hi) for (const f of street) { if (f.len < 1) continue; g.use(TERRA); dentils(g, f, 0.1, f.len - 0.1, 23.68, 0.28, 0.26, 0.4); g.use(BROWN); const n = Math.round(f.len / 0.86); for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * f.len; slab(g, f, u - 0.14, 24.56, u + 0.14, 24.88, 0.22, 1.14, 't'); } }
  // belt of carved leaves over the third row of windows
  g.use(TERRA); sweep(g, path, false, [[0, Y.belt], [0.07, Y.belt], [0.07, 20.42], [0.2, 20.5], [0.3, 20.64], [0.33, 20.78], [0.26, 20.95], [0.1, Y.attic], [0, Y.attic]]); if (hi) for (const f of street) { if (f.len < 1) continue; const n = Math.round(f.len / 0.3); g.use(TERRA); for (let i = 0; i < n; i++) { const a = (i / n) * f.len, b = ((i + 0.9) / n) * f.len, m = a + 0.17; g.face3(f.p(a, 20.52, 0.24), f.p(m, 20.6, 0.4), f.p(m, 20.96, 0.36)); g.face3(f.p(m, 20.6, 0.4), f.p(b, 20.56, 0.27), f.p(m, 20.96, 0.36)); g.face3(f.p(a, 20.52, 0.24), f.p(b, 20.56, 0.27), f.p(m, 20.6, 0.4)); } }
  // roof: lower in the middle of King Street
  const n0 = 6.7, n1 = KING.len - n0, cut = [...RING.slice(0, 12), ...[[n0, 0], [n0, -8], [n1, -8], [n1, 0]].flatMap(([u, d]) => { const p = KING.p(u!, 0, d!); return [p[0], p[2]]; }), ...RING.slice(12)];
  g.use(MINT); skirt(g, ringOffset(RING, 1.02), Y.eave, ringOffset(RING, 0.74), Y.low); skirt(g, ringOffset(cut, 0.74), Y.low, ringOffset(cut, 0.2), Y.top); g.use(GRAVEL); g.cap(ringOffset(RING, 0.74), Y.low); g.cap(ringOffset(cut, 0.2), Y.top); g.use(COPE); sweep(g, ringOffset(cut, 0.2), true, [[0, Y.top - 0.05], [0.07, Y.top - 0.05], [0.07, Y.top + 0.1], [-0.3, Y.top + 0.1], [-0.3, Y.top]]); slab(g, KING, n0 + 0.6, Y.low, n1 - 0.6, Y.low + 0.12, 0.3, 0.78);
  g.use(L.panelGrey); for (const [x, z, w, h, d] of [[1, -8, 9, 2.6, 13], [-4, 10, 4, 1.7, 5], [5, 15, 3, 1.3, 3]] as const) g.box(x, Y.top + h / 2, z, w, h, d, 'y');
  // dormers: a window in a flat-topped box
  for (const [f, us] of [[KING, [4.1, KING.len - 4.1]], [SOUTH, [S]], [BAYS, RCOLS.map((q) => q[0])], [NORTH, [NORTH.len / 2]]] as const) for (const u of us) { g.use(MINT); slab(g, f, u - 0.8, 25.7, u + 0.8, 27.35, 0.3, 0.98, 'b'); g.use(GL.dark); flat(g, f, u - 0.6, 25.95, u + 0.6, 27.15, 0.985); if (hi) { g.use(BRONZE); slab(g, f, u - 0.03, 25.95, u + 0.03, 27.15, 0.985, 1.02, 'tb'); g.use(COPE); slab(g, f, u - 0.88, 27.35, u + 0.88, 27.43, 0.3, 1.08); } }
  if (!hi) return; g.use(MINT);
  for (const f of street) { if (f.len < 1) continue; const n = Math.round(f.len / 0.62); for (let i = 1; i < n; i++) { const u = (i / n) * f.len, low = f === KING && u > n0 - 0.2 && u < n1 + 0.2; for (const [v0, d0, v1, d1] of low ? [[Y.eave, 1.02, Y.low, 0.74]] : [[Y.eave, 1.02, Y.low, 0.74], [Y.low, 0.74, Y.top, 0.2]]) { const a = f.p(u, v0!, d0! + 0.045), b = f.p(u, v1!, d1! + 0.045); g.quad(f.p(u - 0.022, v0!, d0!), a, b, f.p(u - 0.022, v1!, d1!)); g.quad(a, f.p(u + 0.022, v0!, d0!), f.p(u + 0.022, v1!, d1!), b); } } }
  g.use(L.steelWhite); { const p = KING.p(C, 0, -0.6); g.cylinder([p[0], Y.low, p[2]], [p[0], 32.4, p[2]], 0.06, 0.035, 7); g.ellipsoid([p[0], 32.45, p[2]], [0.1, 0.1, 0.1], 7, 5); } for (const [x, z, h] of [[12.4, 25.6, 1.9], [11.6, 26.4, 1.5], [12.4, 19.4, 1.7]] as const) { g.box(x, Y.top + 0.9 + h / 2, z, 0.34, h, 0.24); g.box(x - 0.24, Y.top + 1, z, 0.07, 2, 0.07); }
}

function build(hi: boolean): Geo {
  const g = new Geo(), a = C - PORCH, b = C + PORCH;
  // foot: grey granite, a round moulding of stone; it stops at the porch, the landing and the way in on Simcoe Street
  const door = BAYS.p(bay(6) - 0.95, 0), after = BAYS.p(bay(6) + 0.95, 0), at = (u: number): number[] => { const p = KING.p(u, 0); return [p[0], p[2]]; };
  for (const p of [[...from(4, 5), ...at(a)], [...at(b), ...from(6, 8), door[0], door[2]], [after[0], after[2], ...from(9, 12)]]) { g.use(GREY); sweep(g, p, false, [[0.2, 0], [0.2, 0.98], [0.17, 1]]); g.use(RIM); sweep(g, p, false, hi ? [[0.17, 1], [0.17, 1.34], [0.26, 1.38], [0.32, 1.5], [0.32, 1.6], [0.24, 1.7], [0.12, 1.75], [0.07, 1.84], [0.07, Y.foot], [0, Y.foot + 0.03]] : [[0.17, 1], [0.3, 1.5], [0.07, 1.84], [0, Y.foot]]); }
  // ledge over the ground floor, broken by the porch
  for (const p of [[...from(4, 5), ...at(a + 0.1)], [...at(b - 0.1), ...from(6, 12)]]) { g.use(SAND); sweep(g, p, false, hi ? [[0, Y.ledge], [0.08, Y.ledge], [0.13, 7.48], [0.38, 7.6], [0.44, 7.64], [0.44, 7.9], [0.5, 8]] : [[0, Y.ledge], [0.44, 7.62], [0.5, 8]]); g.use(LEAD); sweep(g, p, false, [[0.5, 8], [0.53, 8], [0.53, 8.07], [0, Y.first]]); }
  ground(g, hi, KING, 0, a, [WEST]); ground(g, hi, KING, b, KING.len, [DOOR]); ground(g, hi, SOUTH, 0, SOUTH.len, PUBWIN); ground(g, hi, BAYS, 0, BAYS.len, ROW); ground(g, hi, NORTH, 0, NORTH.len, PUBWIN);
  redwork(g, hi, KING, DOOR, 'pubKing', DOOR.c - 3.4); for (const q of PUBWIN) { redwork(g, hi, SOUTH, q, 'pubSimcoe', 0); redwork(g, hi, NORTH, q, 'pubSimcoe', -(SOUTH.len + BAYS.len)); } for (const q of ROW) redwork(g, hi, BAYS, q, 'pubSimcoe', -SOUTH.len);
  { const q = WEST, loop = gap(q, hi ? 12 : 5), d = -DEEP; g.use(BRICK); reveal(g, KING, loop, 0, d); g.use(hall('kingRoom')); sheet(g, KING, loop, [], d, [-(q.c - 3.9), -Y.pub]); g.use(BRONZE); if (hi) { const inn = inset(loop, 0.09); band(g, KING, loop, inn, d + 0.06); for (const u of [-0.5, 0.5]) slab(g, KING, q.c + u - 0.035, q.foot, q.c + u + 0.035, Y.arch, d, d + 0.06, 'tb'); slab(g, KING, q.c - q.half, Y.arch - 0.06, q.c + q.half, Y.arch + 0.06, d, d + 0.08, 'lr'); for (let i = 1; i < 6; i++) { const t = (i / 6) * Math.PI; beam(g, KING.p(q.c + Math.cos(t) * 0.3, Y.arch + Math.sin(t) * 0.3, d + 0.02), KING.p(q.c + Math.cos(t) * 1.4, Y.arch + Math.sin(t) * 1.4, d + 0.02), 0.04, 0.03, [0, 1, 0], false); } } }
  g.use(BRICK); for (const f of [W[7]!, W[9]!]) sheet(g, f, rect(0, Y.foot - 0.05, f.len, Y.wall + 0.05));
  upper(g, hi, KING, KCOLS, KTOP, { strips: KSTRIPS, heads: [[C - 10.36, C - 7.12], [C - 4.24, C + 4.24], [C + 7.12, C + 10.36]], fruit: KFRUIT, seed: 212 }); upper(g, hi, SOUTH, PCOLS, PCOLS, { strips: PSTRIPS, heads: [[S - 3.76, S + 3.76]], fruit: PFRUIT, seed: 213 }); upper(g, hi, BAYS, RCOLS, RTOP, { fruit: RFRUIT, piers: true, seed: 214 }); upper(g, hi, NORTH, PCOLS, PCOLS, { strips: PSTRIPS, heads: [[S - 3.76, S + 3.76]], fruit: PFRUIT, seed: 215 });
  // the walls to the neighbours and to Pearl Street: plain brick, plain windows
  const r = rng(77); for (const i of [0, 1, 2, 3, 4, 11]) { const f = W[i]!, n = f.len < 5 ? 0 : Math.floor(f.len / 4.6), wins: V2[][] = []; for (let k = 0; k < n; k++) { const u = ((k + 0.5) / n) * f.len; for (const [v0, v1] of [[2.6, 5.4], ...ROWS.map(([p, q]) => [p + 0.3, q]), UP] as number[][]) wins.push(rect(u - 0.75, v0!, u + 0.75, v1!)); } g.use(BRICK); sheet(g, f, rect(0, 0, f.len, Y.wall + 0.05), hi ? wins : []); for (const w of wins) { const glass = litGlass(r()); if (!hi) { g.use(glass); flat(g, f, w[0]![0], w[0]![1], w[2]![0], w[2]![1], 0.02); continue; } reveal(g, f, w, 0, -0.18); g.use(glass); flat(g, f, w[0]![0], w[0]![1], w[2]![0], w[2]![1], -0.18); g.use(BRONZE); slab(g, f, (w[0]![0] + w[1]![0]) / 2 - 0.03, w[0]![1], (w[0]![0] + w[1]![0]) / 2 + 0.03, w[2]![1], -0.18, -0.13, 'tb'); g.use(RIM); slab(g, f, w[0]![0] - 0.08, w[0]![1] - 0.14, w[1]![0] + 0.08, w[0]![1], 0, 0.07); } }
  crown(g, hi); porch(g, hi); pub(g, hi); return clean(g);
}

/** White writing on the awnings, only drawn from nearby. */
function writing(): Piece {
  const g = new Geo(), t = 'ELEPHANT & CASTLE'; letters(g, PANEL, 'caslon', t, 0, -0.065, 0.115, { center: true, track: 0.06, d: 0.006, face: WHITE, tol: 0.012 }); const at: [number, number, number, number][] = [], put = (f: Face, u: number, v: number, out: number): void => { const p = f.p(u, v, out); at.push([p[0], p[1], p[2], Math.atan2(f.nx, f.nz)]); }, v = Y.arch - 0.72 - 0.12;
  put(KING, DOOR.c, Y.arch + 0.02 - 0.62 - 0.12, 1.15); put(SOUTH, S, v, 1.0); for (let i = 0; i < 7; i++) put(BAYS, bay(i), v, 0.95); put(NORTH, NORTH.len / 2, v, 0.95); return { id: 'union-awnings', lods: [g], maxDist: 55, at };
}
/** Something at the corner of King and Simcoe Street, measured from there, that is only drawn from so near. */
function near(id: string, draw: (g: Geo) => void, maxDist: number): Piece { const g = new Geo(), at = KING.p(KING.len - 3, 0), o = new Geo(); draw(g); o.append(g, m4.translate(-at[0], 0, -at[2])); return { id, lods: [clean(o)], maxDist, at: [[at[0], 0, at[2], 0]] }; }

const box = (f: Face, u0: number, u1: number, d: number): number[] => [[u0, 0], [u0, d], [u1, d], [u1, 0]].flatMap(([u, e]) => { const p = f.p(u!, 0, e!); return [p[0] + OX, p[2] + OZ]; });
function make(): LandmarkBuild {
  const warm: V3 = [1, 0.74, 0.44], lights: PropLight[] = LAMPS.map(([f, u]) => ({ pos: f.p(u, 5.08, 0.42), color: warm, intensity: 9, range: 5 }));
  lights.push({ pos: KING.p(C, 5.6, 1.5), color: [1, 0.86, 0.66], intensity: 42, range: 10, dir: [0, -1, 0], cone: 1.3 }, { pos: KING.p(DOOR.c, 4.2, 0.8), color: warm, intensity: 14, range: 6, dir: [0, -1, 0], cone: 1.25 }, { pos: BAYS.p(bay(6), 3.9, 0.7), color: warm, intensity: 12, range: 5, dir: [0, -1, 0], cone: 1.25 });
  return { geo: build(true), far: build(false), pieces: [writing(), near('union-names', names, 190), near('union-street', street, 95)], lights, solid: [[...UNION_RING], box(KING, C - PORCH, C + PORCH, PLAN.floor + 9 * PLAN.tread + 0.05), box(KING, LAND.u0, LAND.u2, LAND.out), box(KING, 0, C - PORCH, 2.3)] };
}

export const unionBuilding: LandmarkDef = {
  id: 'union-building', name: 'Elephant & Castle, 212 King Street West', x: OX, z: OZ, yaw: 0, clear: [[-416, -225, -416, -172, -390, -172, -390, -225]],
  blurb: 'A pub in the ground floor of the Union Building of 1908. Its red door is on King Street, its long row of red windows on Simcoe Street.', view: lookFrom(-379.5, -157.5, -392.5, -172), build: make,
};
