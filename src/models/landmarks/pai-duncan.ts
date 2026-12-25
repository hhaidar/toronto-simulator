/**
 * 18 Duncan Street, the house of the restaurant Pai: three bays of yellow brick, arched windows under pale stepped stones, a dark cornice over the ground floor, black and white
 * boards on brackets, a small dark gable over the door at the north end. Front after two photographs of 2017 and 2026 (docs/credits/places-duncan.md); the back and the heights of
 * the floors are guessed. The ground floor with its room is a record of the city (grounds.ts). The name is written in plain letters, no emblem.
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { PAI_HOUSE as P } from './grounds.ts';
import { arch, beam, boss, clean, Face, lerp, lookFrom, rect, reveal, sheet, shift, slab, sweep, window } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = -577, OZ = -268, RING = shift([...P.ring], -OX, -OZ), WALLS = Face.ring(RING), front = WALLS[P.front]!;
const BRICK = defineMaterial('lm.pai.brick', { color: [0.6, 0.52, 0.4], rough: 0.92, tex: 'brick_buff' }), STONE = defineMaterial('lm.pai.stone', { color: [0.74, 0.69, 0.6], rough: 0.85, tex: 'limestone' });
const TRIM = defineMaterial('lm.pai.trim', { color: [0.085, 0.072, 0.066], rough: 0.55 }), LEAD = defineMaterial('lm.pai.lead', { color: [0.3, 0.33, 0.35], rough: 0.6, metal: 0.3 }), ROOF = defineMaterial('lm.pai.roof', { color: [0.4, 0.39, 0.37], rough: 0.95, tex: 'roof_gravel' });
const BLIND = defineMaterial('lm.pai.blind', { color: [0.5, 0.56, 0.52], rough: 0.25, coat: 0.6, noSnow: true }), INK = defineMaterial('lm.pai.ink', { color: [0.03, 0.03, 0.032], rough: 0.5 }), BOARD = defineMaterial('lm.pai.board', { color: [0.84, 0.84, 0.8], rough: 0.45, emissive: [1, 0.95, 0.86], emit: 0.35, channel: Emit.Night }), WHITE = defineMaterial('lm.pai.white', { color: [0.86, 0.86, 0.83], rough: 0.5, emissive: [1, 0.95, 0.86], emit: 0.5, channel: Emit.Night });

/** Middle of the bays, half an opening, head of the shop windows, sill, cornice over the ground floor, wall top. */
const BAYS = P.bays, HALF = P.half, HEAD = 3.18, SILL = 0.72, FASCIA = [3.18, 4.18] as const, LEDGE = 4.5, TOP = 12.5, DP = 0.24, DW = 0.1, DG = -0.12;
const SECOND = [5.35, 7.75] as const, THIRD = [8.95, 10.85] as const, RISE = 0.42, W2 = 1.22;

/** One word fitted to a width. */
const word = (g: Geo, f: Face, t: string, u: number, v: number, h: number, w: number, ink: number, d: number): void => { letters(g, f, 'black', t, u, v, h, { center: true, sx: w / lettersWidth('black', t, h), face: ink, side: ink, d, depth: 0.012 }); };
/** The town's name in Thai letters without loops, as strokes in a box one unit high. */
const THAI: V2[][] = [[[0, 0.8], [0.09, 0.8], [0.09, 0], [0.5, 0], [0.5, 1.12]], [[0.72, 0.66], [0.78, 0.8], [0.98, 0.8], [1.04, 0.68], [1.04, 0]], [[1.36, 0.8], [1.27, 0.8], [1.27, 0.52], [1.4, 0.44], [1.29, 0.32], [1.29, 0], [1.7, 0], [1.7, 0.8]]];
function thai(g: Geo, f: Face, u: number, v: number, h: number, d: number): void { g.use(INK); for (const s of THAI) for (let i = 0; i + 1 < s.length; i++) { const a = s[i]!, b = s[i + 1]!; beam(g, f.p(u + a[0] * h, v + a[1] * h, d), f.p(u + b[0] * h, v + b[1] * h, d), h * 0.13, 0.012); } }
/** Both sides of a board that stands out from the wall at `u`; its own measure runs from the wall outwards on the south side and back on the north side. */
function sides(u: number, thick: number, reach: number): [Face, Face] { const a = front.p(u - thick / 2, 0, 0), b = front.p(u + thick / 2, 0, reach); return [new Face(a, front.nx, front.nz, reach), new Face(b, -front.nx, -front.nz, reach)]; }
/** A board across the wall: outline in its own measure, seen from both sides. */
function blade(g: Geo, u: number, outline: V2[], thick: number, reach: number, mat: number): [Face, Face] { const [s, n] = sides(u, thick, reach); g.use(mat); sheet(g, s, outline); sheet(g, n, outline.map(([a, v]): V2 => [reach - a, v]).reverse()); reveal(g, s, [...outline].reverse(), 0, -thick); return [s, n]; }

function signs(g: Geo): void {
  // an arrow that points up over a small black board with the name, at the first pier between the windows
  const u = (BAYS[0]! + BAYS[1]!) / 2, r = 1.5, c = 0.98, v = 2.12; g.use(TRIM); beam(g, front.p(u, 3.42, DP), front.p(u, 3.42, r), 0.05); beam(g, front.p(u, 3.42, c), front.p(u, 3.2, c), 0.025);
  blade(g, u, [[c - 0.13, v + 0.38], [c + 0.13, v + 0.38], [c + 0.13, v + 0.86], [c + 0.3, v + 0.86], [c, v + 1.2], [c - 0.3, v + 0.86], [c - 0.13, v + 0.86]], 0.05, r, TRIM);
  const [s, n] = blade(g, u, rect(c - 0.36, v, c + 0.36, v + 0.36), 0.07, r, INK); word(g, s, 'PAI', c, v + 0.08, 0.2, 0.48, WHITE, 0.002); word(g, n, 'PAI', r - c, v + 0.08, 0.2, 0.48, WHITE, 0.002);
  // the white board like a road sign, at the second pier: arrow, name, name in Thai
  const q = (BAYS[1]! + BAYS[2]!) / 2, R = 1.85, a = 0.42, b = 1.8, w0 = 2.1, w1 = 3.0; g.use(TRIM); beam(g, front.p(q, 3.42, DP), front.p(q, 3.42, R), 0.05); for (const d of [a + 0.15, b - 0.15]) beam(g, front.p(q, 3.42, d), front.p(q, w1 - 0.02, d), 0.025);
  for (const [f, k] of blade(g, q, rect(a, w0, b, w1), 0.06, R, BOARD).map((f, i) => [f, i ? R - b : a] as const)) {
    g.use(INK); slab(g, f, k + 0.2, w0 + 0.18, k + 0.245, w0 + 0.62, 0, 0.008); sheet(g, f, [[k + 0.11, w0 + 0.58], [k + 0.335, w0 + 0.58], [k + 0.222, w0 + 0.76]], [], 0.008); word(g, f, 'PAI', k + 0.66, w0 + 0.3, 0.3, 0.5, INK, 0.002); thai(g, f, k + 0.97, w0 + 0.32, 0.18, 0.006);
  }
  // dark gable over the door
  const m = BAYS[2]!, e = 1.32, y = 2.72, t = 3.42, out = 1.55; g.use(TRIM); for (const k of [-1, 1]) { const lo = front.p(m + k * e, y, DP), li = front.p(m + k * e, y, out), hi = front.p(m, t, out), hb = front.p(m, t, DP); if (k < 0) g.quad2(lo, li, hi, hb); else g.quad2(li, lo, hb, hi); }
  for (const d of [out - 0.02]) { beam(g, front.p(m - e, y, d), front.p(m, t, d), 0.06); beam(g, front.p(m, t, d), front.p(m + e, y, d), 0.06); beam(g, front.p(m - e, y, d), front.p(m + e, y, d), 0.05); } for (const k of [-1, 1]) beam(g, front.p(m + k * e, y, DP), front.p(m + k * e, y, out), 0.05);
}

function build(hi: boolean): Geo {
  const g = new Geo(), len = front.len;
  // the other walls above the ground floor: brick, plain windows at the back
  WALLS.forEach((f, i) => { if (i === P.front) return; const n = i === 0 || f.len < 5 ? 0 : Math.floor(f.len / 3.4), holes: V2[][] = []; for (let k = 0; k < n; k++) { const u = (f.len * (k + 0.5)) / n; for (const v of [5.5, 9.1]) holes.push(rect(u - 0.55, v, u + 0.55, v + 1.9)); } g.use(BRICK); sheet(g, f, rect(0, LEDGE - 0.05, f.len, TOP + 0.2), holes); for (const h of holes) window(g, f, h, { glass: GL.dark, frame: L.frameDark, depth: 0.16, transoms: [0.5] }, BRICK, !hi); });
  // front, ground floor: brick between and under the windows, dark board and ledge above
  const edge = [-0.02, ...BAYS.flatMap((c) => [c - HALF, c + HALF]), len + 0.02]; g.use(BRICK); for (let i = 0; i < edge.length; i += 2) slab(g, front, edge[i]!, 0.05, edge[i + 1]!, HEAD, -0.02, DP, 'bt');
  for (const c of BAYS.slice(0, 2)) { g.use(BRICK); slab(g, front, c - HALF, 0.05, c + HALF, SILL - 0.12, 0, DP - 0.04, 'blr'); g.use(STONE); slab(g, front, c - HALF - 0.06, SILL - 0.12, c + HALF + 0.06, SILL, 0, DP + 0.07); if (hi) { g.use(GL.dark); slab(g, front, c - 0.62, 0.16, c + 0.62, 0.46, DP - 0.05, DP - 0.03); g.use(TRIM); slab(g, front, c - 0.02, 0.16, c + 0.02, 0.46, DP - 0.04, DP); } }
  g.use(TRIM); slab(g, front, -0.05, FASCIA[0], len + 0.05, FASCIA[1], -0.05, DP + 0.05); slab(g, front, -0.08, FASCIA[0] + 0.12, len + 0.08, FASCIA[0] + 0.2, 0, DP + 0.09); slab(g, front, -0.12, FASCIA[1], len + 0.12, FASCIA[1] + 0.12, -0.05, DP + 0.16); slab(g, front, -0.2, FASCIA[1] + 0.12, len + 0.2, LEDGE - 0.04, -0.05, DP + 0.3); g.use(LEAD); slab(g, front, -0.2, LEDGE - 0.04, len + 0.2, LEDGE, -0.05, DP + 0.32);
  // front, upper floors: piers stand before the bays; the bays end under the cornice
  const loops = BAYS.flatMap((c) => [rect(c - W2, SECOND[0], c + W2, SECOND[1]), arch(c - W2, THIRD[0], c + W2, THIRD[1], RISE, hi ? 10 : 4)]), bays = BAYS.map((c) => rect(c - 1.75, LEDGE, c + 1.75, 11.95)); g.use(BRICK); sheet(g, front, rect(0, LEDGE, len, TOP), bays, DP); for (const b of bays) reveal(g, front, b, DP, DW, true); for (const c of BAYS) sheet(g, front, rect(c - 1.75, LEDGE, c + 1.75, 11.95), loops.filter((l) => l[0]![0] === c - W2), DW);
  for (const [u, a] of [[0, 1], [len, 0]] as const) { const p = front.p(u, LEDGE, a ? 0 : DP), q = front.p(u, LEDGE, a ? DP : 0), h = TOP - LEDGE; g.quad(p, q, [q[0], q[1] + h, q[2]], [p[0], p[1] + h, p[2]]); }
  loops.forEach((l, i) => { const c = BAYS[i >> 1]!, v0 = l[0]![1], up = i % 2 === 1, v1 = up ? THIRD[1] + RISE : SECOND[1]; g.use(BRICK); reveal(g, front, l, DW, DG); g.use(GL.dark); sheet(g, front, l, [], DG); g.use(STONE); slab(g, front, c - W2 - 0.14, v0 - 0.2, c + W2 + 0.14, v0, 0, DW + 0.13); if (!hi) return;
    if (!up) { g.use(BLIND); slab(g, front, c - W2 + 0.05, lerp(v0, v1, [0.5, 0.42, 0.55][i >> 1]!), c + W2 - 0.05, v1 - 0.05, DG, DG + 0.012, 'lrtb'); } g.use(L.frameDark); for (const k of [-1, 1]) slab(g, front, c + k * (W2 - 0.03) - 0.03, v0, c + k * (W2 - 0.03) + 0.03, up ? THIRD[1] : v1, DG, DG + 0.06, 'tb'); slab(g, front, c - 0.03, v0, c + 0.03, v1 - (up ? 0.03 : 0), DG, DG + 0.06, 'tb'); slab(g, front, c - W2, v0, c + W2, v0 + 0.06, DG, DG + 0.06, 'lr'); if (!up) slab(g, front, c - W2, v1 - 0.06, c + W2, v1, DG, DG + 0.06, 'lr');
  });
  // stepped stones over the arches: long and short by turns
  { const R = (W2 * W2 + RISE * RISE) / (2 * RISE), cy = THIRD[1] + RISE - R, A = Math.asin(W2 / R), n = 9; g.use(STONE); for (const c of BAYS) for (let k = 0; k < n; k++) { const a0 = lerp(-A * 1.06, A * 1.06, k / n) + 0.006, a1 = lerp(-A * 1.06, A * 1.06, (k + 1) / n) - 0.006, o = R + (k % 2 ? 0.3 : 0.52), at = (a: number, r: number): V2 => [c + Math.sin(a) * r, cy + Math.cos(a) * r]; boss(g, front, [at(a0, R), at(a1, R), at(a1, o), at(a0, o)], DW, DP + 0.03); } }
  // cornice and roof
  g.use(LEAD); sweep(g, RING, true, [[0, TOP - 0.05], [0.12, TOP - 0.05], [0.14, TOP + 0.2], [-0.3, TOP + 0.2], [-0.3, TOP - 0.1]]); g.use(TRIM); slab(g, front, -0.1, TOP - 0.3, len + 0.1, TOP - 0.02, 0, DP + 0.2); g.use(LEAD); slab(g, front, -0.3, TOP - 0.02, len + 0.3, P.y1, -0.3, DP + 0.5); g.use(ROOF); g.cap([...RING], TOP); g.use(L.panelGrey).box(-8, TOP + 0.7, 3, 3, 1.4, 2.2, 'y').box(-1, TOP + 0.5, -2, 2, 1, 2, 'y');
  if (hi) { signs(g); g.use(INK); for (const u of LAMPS) slab(g, front, u - 0.11, LEDGE + 0.04, u + 0.11, LEDGE + 0.2, DP, DP + 0.24); }
  return clean(g);
}
/** Small lamps on the ledge that light the brick, as in the photograph. */
const LAMPS = [0.4, (BAYS[0]! + BAYS[1]!) / 2, (BAYS[1]! + BAYS[2]!) / 2, front.len - 0.4];

function make(): LandmarkBuild {
  const lights: PropLight[] = LAMPS.map((u) => ({ pos: front.p(u, LEDGE + 0.25, DP + 0.3), color: [1, 0.86, 0.66], intensity: 20, range: 8, dir: [-front.nx * 0.12, 0.99, -front.nz * 0.12], cone: 0.8 })); lights.push({ pos: front.p(BAYS[2]!, 2.62, 1), color: [1, 0.82, 0.6], intensity: 16, range: 6, dir: [0, -1, 0], cone: 1.2 }, { pos: front.p((BAYS[1]! + BAYS[2]!) / 2 - 1, 3.3, 1.1), color: [1, 0.78, 0.5], intensity: 12, range: 5, dir: [0, -1, 0], cone: 1.3 });
  return { geo: build(true), far: build(false), lights, solid: [] }; // no solids: the outline of the house holds walkers, and the tables stand close to the wall
}

export const paiDuncan: LandmarkDef = { id: 'pai-duncan', name: 'Pai, 18 Duncan Street', blurb: 'A yellow brick house of the old garment district; the Thai restaurant Pai opened here in 2014.', x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(-547, -281, -562, -268), build: make };
