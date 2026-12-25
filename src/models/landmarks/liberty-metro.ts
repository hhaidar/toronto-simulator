/**
 * The supermarket at 100 Lynn Williams Street in Liberty Village: brick piers under a dark ribbed band, a high white sign wall between lattice posts, a red canopy on four
 * rods over the doors in the middle. South front after two photographs of June 2025, plan and roof after the City's outline and an air photo of 2023 (docs/credits/places-liberty.md);
 * the other three sides are plain because nothing shows them. The ground floor with its shops is a record of the city (grounds.ts). Plain letters only, no emblem.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { LIBERTY_METRO as P } from './grounds.ts';
import { beam, clean, Face, lookFrom, rect, sheet, shift, slab, sweep } from './kit.ts';
import { letters, lettersWidth, type LetterOpts } from './letters.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const OX = -3070, OZ = -95, RING = shift([...P.ring], -OX, -OZ), WALLS = Face.ring(RING);
const BRICK = defineMaterial('lm.metro.brick', { color: [0.5, 0.31, 0.25], rough: 0.9, tex: 'brick_red' }), CAP = defineMaterial('lm.metro.cap', { color: [0.7, 0.62, 0.48], rough: 0.85, tex: 'concrete' });
const DARK = defineMaterial('lm.metro.band', { color: [0.25, 0.255, 0.27], rough: 0.6, metal: 0.3, tex: 'metal_corrugated' }), PALE = defineMaterial('lm.metro.ribs', { color: [0.66, 0.66, 0.63], rough: 0.65, tex: 'metal_corrugated' }), ROOF = defineMaterial('lm.metro.roof', { color: [0.42, 0.4, 0.37], rough: 0.95, tex: 'roof_gravel' });
const PANEL = defineMaterial('lm.metro.panel', { color: [0.8, 0.8, 0.77], rough: 0.5, emissive: [1, 0.96, 0.9], emit: 0.12, channel: Emit.Night }), JOINT = defineMaterial('lm.metro.joint', { color: [0.42, 0.42, 0.41], rough: 0.7 }), POST = defineMaterial('lm.metro.post', { color: [0.78, 0.78, 0.75], rough: 0.45 });
const RED = defineMaterial('lm.metro.red', { color: [0.66, 0.025, 0.05], rough: 0.4, coat: 0.2 }), LIT = defineMaterial('lm.metro.letters', { color: [0.76, 0.03, 0.06], rough: 0.4, emissive: [1, 0.05, 0.07], emit: 2.6, channel: Emit.Night }), INK = defineMaterial('lm.metro.ink', { color: [0.05, 0.05, 0.055], rough: 0.5 });
const WINE = defineMaterial('lm.metro.wine', { color: [0.27, 0.025, 0.07], rough: 0.45 }), BEER = defineMaterial('lm.metro.beer', { color: [0.78, 0.75, 0.4], rough: 0.5, emissive: [1, 0.95, 0.55], emit: 0.5, channel: Emit.Night }), BOARD = defineMaterial('lm.metro.board', { color: [0.86, 0.87, 0.86], rough: 0.45, emissive: [1, 1, 1], emit: 0.55, channel: Emit.Night }), TEAL = defineMaterial('lm.metro.teal', { color: [0.05, 0.38, 0.32], rough: 0.5 }), BLUE = defineMaterial('lm.metro.blue', { color: [0.04, 0.12, 0.42], rough: 0.5 }), GREEN = defineMaterial('lm.metro.green', { color: [0.0, 0.3, 0.19], rough: 0.4 });

/** Top of the shops' ground floor, foot of the dark band, top of the wall; brick and stone cap of the piers; sign wall; canopy. */
const G = 0.15, UP = P.y1, BAND = 5.1, TOP = 7.3, PIER = 5, STONE = 5.65, SIGN = [6.35, 10.95] as const, ROOFLET = [3.12, 3.78, 2.5] as const;
const west = WALLS[1]!, door = WALLS[3]!, east = WALLS[5]!;
/** Between the piers of the west part: the last bay has glass above the shops, the others pale ribbed panels. */
const PIERS = P.piers, half = 0.5;

/** One line of type, squeezed or stretched to the width `w`. */
function line(g: Geo, f: Face, cut: 'black' | 'sans' | 'geo', t: string, u: number, v: number, h: number, w: number, ink: number, o: LetterOpts = {}): void { letters(g, f, cut, t, u, v, h, { center: true, sx: w / lettersWidth(cut, t, h), face: ink, side: ink, ...o }); }
/** Glazing in three rows between two piers. */
function clerestory(g: Geo, f: Face, u0: number, u1: number, hi: boolean): void {
  g.use(GL.clear); sheet(g, f, rect(u0, UP, u1, BAND), [], 0.02); if (!hi) return; const n = Math.max(1, Math.round((u1 - u0) / 1.6)), h = (BAND - UP) / 3; g.use(L.alu);
  for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; slab(g, f, u - 0.03, UP, u + 0.03, BAND, 0.02, 0.08, 'tb'); } for (let i = 0; i <= 3; i++) slab(g, f, u0, UP + i * h - 0.03, u1, UP + i * h + 0.03, 0.02, 0.075, 'lr');
}
function pier(g: Geo, f: Face, u: number, w = half, d = 0.38): void { g.use(BRICK); slab(g, f, u - w, 0, u + w, PIER, -0.05, d, 'b'); g.use(CAP); slab(g, f, u - w - 0.05, PIER, u + w + 0.05, STONE, -0.05, d + 0.05); }
/** Fascia over a shop with its name. */
function fascia(g: Geo, f: Face, u0: number, u1: number, board: number): void { g.use(board); slab(g, f, u0, 2.86, u1, UP - 0.04, 0, 0.14); }

function build(hi: boolean): Geo {
  const g = new Geo();
  // all round: panels over the ground floor, the dark band, the coping; roof
  WALLS.forEach((f, i) => { if (i !== 1 && i !== 3 && i !== 5) { g.use(PALE); sheet(g, f, rect(0, UP, f.len, BAND), [], 0.03); } g.use(DARK); sheet(g, f, rect(0, BAND, f.len, TOP), [], 0.08); });
  g.use(L.panelGrey); sweep(g, RING, true, [[0.08, TOP - 0.02], [0.14, TOP - 0.02], [0.14, TOP + 0.09], [-0.3, TOP + 0.09], [-0.3, 6.6]]); g.use(ROOF); g.cap([...RING], 6.75);
  // west part of the front
  for (let i = 0; i + 1 < PIERS.length; i++) { const u0 = PIERS[i]! + half, u1 = PIERS[i + 1]! - half; if (i === PIERS.length - 2) clerestory(g, west, u0, u1, hi); else { g.use(PALE); sheet(g, west, rect(u0, UP, u1, BAND), [], 0.04); } } for (const u of PIERS.slice(0, -1)) pier(g, west, u);
  // the shop east of the doors, glass above it
  clerestory(g, east, 1.6, east.len - 0.9, hi); pier(g, east, east.len - 0.45, 0.45);
  // the doors: piers on both sides, glass above, canopy
  clerestory(g, door, 0, door.len, hi); const a = -0.95, b = door.len + 0.95; for (const u of [a, b]) for (const s of [-0.62, 0.62]) pier(g, door, u + s, 0.5, s * (u < 0 ? 1 : -1) < 0 ? 0.1 : 0.32);
  g.use(RED); slab(g, door, a - 0.3, ROOFLET[0], b + 0.5, ROOFLET[1], 0.05, ROOFLET[2]); if (hi) { g.use(L.letterWhite); line(g, door, 'black', 'metro', b - 1.35, ROOFLET[0] + 0.17, 0.42, 1.5, L.letterWhite, { d: ROOFLET[2] + 0.01, depth: 0.02 }); g.use(L.alu); for (const u of [1.1, 4.7, 8.3, 11.8]) beam(g, door.p(u, BAND + 0.35, 0.1), door.p(u, ROOFLET[1] + 0.02, ROOFLET[2] - 0.35), 0.07); }
  // sign wall between two pairs of posts with crossed rods
  g.use(PANEL); slab(g, door, -0.3, SIGN[0], door.len + 0.3, SIGN[1], -0.3, 0.3); const mid = door.len / 2, w = 10.3, h = 3.05;
  for (const u of [a, b]) { g.use(POST); for (const s of [-0.62, 0.62]) slab(g, door, u + s - 0.17, STONE, u + s + 0.17, SIGN[1] + 0.35, -0.1, 0.24, 'b'); for (const v of [STONE + 0.9, 7.9, 9.5, SIGN[1] - 0.05]) slab(g, door, u - 0.46, v - 0.09, u + 0.46, v + 0.09, 0, 0.16, 'lr'); if (hi) { g.use(L.alu); for (const [v0, v1] of [[STONE + 1, 7.8], [8, 9.4], [9.6, SIGN[1] - 0.15]] as const) for (const k of [-1, 1]) beam(g, door.p(u - 0.45 * k, v0, 0.08), door.p(u + 0.45 * k, v1, 0.08 + 0.02 * k), 0.03); } }
  line(g, door, 'black', 'metro', mid, SIGN[0] + 1.42, h, w, LIT, { d: 0.32, depth: hi ? 0.2 : 0, tol: hi ? 0 : 0.03 });
  if (hi) { line(g, door, 'sans', 'Liberty Village', mid + 0.5, SIGN[0] + 0.55, 0.52, 3.9, INK, { d: 0.31, depth: 0.03 }); g.use(JOINT); for (let i = 1; i < 4; i++) { const u = -0.3 + ((door.len + 0.6) * i) / 4; slab(g, door, u - 0.012, SIGN[0], u + 0.012, SIGN[1], 0.3, 0.304); } for (const v of [SIGN[0] + 1.1, SIGN[0] + 3.3]) slab(g, door, -0.3, v - 0.012, door.len + 0.3, v + 0.012, 0.3, 0.304); }
  // fascias of the shops
  const S = P.shops; fascia(g, west, S.wine[0], S.beer[0] - 0.05, WINE); fascia(g, west, S.beer[0], S.beer[1], BEER); fascia(g, west, S.nature[0], S.pharmacy[0] - 0.05, BOARD); fascia(g, west, S.pharmacy[0], S.pharmacy[1], BOARD); fascia(g, east, S.coffee[0], S.coffee[1], BOARD); g.use(PALE); for (const [u0, u1] of S.plain) slab(g, west, u0, 2.95, u1, UP, 0, 0.09);
  if (hi) {
    const m = (q: readonly [number, number]): number => (q[0] + q[1]) / 2, o = { d: 0.15, depth: 0.025 };
    line(g, west, 'geo', 'The Wine Shop', m(S.wine), 3.12, 0.36, 2.9, L.letterWhite, o); line(g, west, 'black', 'BEER', m(S.beer), 3.09, 0.44, 1.7, INK, o); line(g, west, 'geo', "nature's signature", m(S.nature), 3.16, 0.3, 2.7, TEAL, o); line(g, west, 'black', 'pharmacy', m(S.pharmacy), 3.16, 0.36, 2.1, BLUE, o);
    line(g, east, 'sans', 'Starbucks', m(S.coffee) + 0.45, 3.17, 0.28, 1.5, GREEN, o); { const c = m(S.coffee) - 0.75; g.use(GREEN); const n = 20, at = (k: number, r: number, d: number): V3 => east.p(c + Math.cos((k / n) * Math.PI * 2) * r, 3.29 + Math.sin((k / n) * Math.PI * 2) * r, d); for (let k = 0; k < n; k++) g.quad2(at(k, 0, 0.17), at(k, 0.3, 0.17), at(k + 1, 0.3, 0.17), at(k + 1, 0, 0.17)); }
    // bollards along the kerb, plant and vents on the roof
    for (const [x, z] of BOLLARDS) { g.use(L.alu); g.cylinder([x - OX, G, z - OZ], [x - OX, G + 1.05, z - OZ], 0.07, 0.07, 10, 'top'); }
  }
  for (const [x, z, sx, sy, sz] of PLANT) { g.use(sy > 1 ? L.panelWhite : L.panelGrey).box(x - OX, 6.75 + sy / 2, z - OZ, sx, sy, sz, 'y'); }
  return clean(g);
}
/** On the roof as the air photo shows it: x, z, width, height, depth. */
const PLANT: readonly (readonly [number, number, number, number, number])[] = [[-3085.2, -122.6, 7, 1.6, 3], [-3073.6, -118.8, 2.4, 0.9, 7], [-3068.6, -118.9, 2.4, 0.9, 7], [-3063.6, -119.3, 2, 0.9, 4], [-3051.4, -112.4, 3, 1.3, 2.6], [-3057, -98.6, 2, 1.1, 2], [-3090.5, -94.6, 2.4, 1.2, 2.4], [-3105.4, -99.8, 1.8, 1, 1.8], [-3095.2, -130, 2.6, 1.2, 2.2], [-3046.8, -85, 1.6, 0.8, 1.6]];
const curb = (f: Face, u: number, d: number): V2 => { const p = f.p(u, 0, d); return [p[0] + OX, p[2] + OZ]; };
const BOLLARDS: V2[] = [...[28, 31, 34.2, 48, 50.5, 53].map((u) => curb(west, u, 3.6)), ...[-0.6, 1.2, 11.4, 13.2].map((u) => curb(door, u, 3.4)), ...[3.6, 6.2, 8.8].map((u) => curb(east, u, 3.9))];

function make(): LandmarkBuild {
  const lights: PropLight[] = []; for (const u of [1.6, 5, 8.4, 11.6]) lights.push({ pos: door.p(u, ROOFLET[0] - 0.08, 1.5), color: [1, 0.93, 0.82], intensity: 30, range: 9, dir: [0, -1, 0], cone: 1.3 });
  for (const u of [2.5, mid2, door.len - 2.5]) lights.push({ pos: door.p(u, SIGN[1] + 0.5, 2.2), color: [1, 0.95, 0.88], intensity: 34, range: 9, dir: [-door.nx * 0.45, -0.89, -door.nz * 0.45], cone: 1.1 });
  const box = (f: Face, u0: number, u1: number, d: number): number[] => { const q = [f.p(u0, 0, -0.1), f.p(u1, 0, -0.1), f.p(u1, 0, d), f.p(u0, 0, d)]; return [3, 2, 1, 0].flatMap((i) => [q[i]![0] + OX, q[i]![2] + OZ]); };
  return { geo: build(true), far: build(false), lights, solid: [box(door, -2.1, 0.1, 0.35), box(door, door.len - 0.1, door.len + 2.1, 0.35), ...PIERS.slice(0, -1).map((u) => box(west, u - half, u + half, 0.4))], loose: BOLLARDS.map(([x, z]) => [x, z, 0.1] as const) };
}
const mid2 = door.len / 2;

export const libertyMetro: LandmarkDef = { id: 'liberty-metro', name: 'Metro, Liberty Village', blurb: 'The supermarket of Liberty Village behind its parking lot on Lynn Williams Street.', x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(-3078, -30, -3060, -68), build: make };
