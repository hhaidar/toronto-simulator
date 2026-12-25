/**
 * The Great Hall of Union Station, a room one walks into through the gates at both ends of the porch. 75 m long, 26 m wide and 27 m high: a shallow vault of brown tiles in squares, high windows
 * under it, a giant arch with a window at each end, columns before the ticket counters, a ramp down to the trains, the desk, the clock and the board of departures. After photographs
 * (docs/credits/landmarks.md); trains, times and shops on the signs are invented or general words. Same frame as union-station.ts.
 *
 * Materials called `lm.in.` stay dry (src/world/mats.ts). `hallShell` belongs to the building and to the model that rays see: daylight comes in through real openings, nothing is painted on. `hallPieces` hang in it and are drawn only from nearby.
 */
import { defineMaterial } from '../../core/materials.ts';
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { Face, TAU, arch, archivolt, band, beam, circle, hands, lerp, rect, reveal, ringCircle, ringRect, sheet, slab, sweep } from './kit.ts';
import { order } from './classic.ts';
import { letters, lettersWidth } from './letters.ts';
import { lump, modillions } from './masonry.ts';
import { Emit, L } from './mats.ts';
import { hall as pane } from './halls.ts';
import { pane as clear } from './panes.ts';
import type { Piece, PropLight } from './types.ts';
import { U, opening, soffit } from './union-mats.ts';

/** Materials whose names begin with `lm.in.` stay dry and free of snow (src/world/mats.ts). */
const IN = {
  stone: defineMaterial('lm.in.stone', { color: [0.7, 0.592, 0.45], rough: 0.8, tex: 'plaster' }), trim: defineMaterial('lm.in.trim', { color: [0.725, 0.63, 0.495], rough: 0.75, tex: 'plaster' }), /** Polished, but not below 0.25: there the filter of the reflections (src/render/wgsl/denoise.wgsl) no longer gathers widely, and the lit counters lie on the floor in rags. */ floor: defineMaterial('lm.in.floor', { color: [0.55, 0.5, 0.45], rough: 0.31 }),
  band: defineMaterial('lm.in.band', { color: [0.3, 0.225, 0.185], rough: 0.2 }), marble: defineMaterial('lm.in.marble', { color: [0.66, 0.615, 0.56], rough: 0.28 }), tile: defineMaterial('lm.in.tile', { color: [0.6, 0.45, 0.29], rough: 0.7 }), weave: defineMaterial('lm.in.weave', { color: [0.42, 0.285, 0.17], rough: 0.8, tex: 'pavers_brick', texSize: 1.2 }),
  oak: defineMaterial('lm.in.oak', { color: [0.27, 0.155, 0.08], rough: 0.42 }), dark: defineMaterial('lm.in.dark', { color: [0.03, 0.03, 0.033], rough: 0.4 }), bronze: defineMaterial('lm.in.bronze', { color: [0.3, 0.21, 0.11], rough: 0.4, metal: 0.8 }), carve: defineMaterial('lm.in.carving', { color: [0.27, 0.21, 0.145], rough: 0.95 }), well: defineMaterial('lm.in.well', { color: [0.8, 0.79, 0.76], rough: 0.85 }),
  /** Frosted panes of the offices behind the ends. */ frost: defineMaterial('lm.in.frost', { color: [0.56, 0.58, 0.57], rough: 0.4, emissive: [1, 0.86, 0.66], emit: 0.1 }), glow: defineMaterial('lm.in.lamp', { color: [0.9, 0.84, 0.7], rough: 0.4, emissive: [1, 0.76, 0.44], emit: 9 }), cove: defineMaterial('lm.in.cove', { color: [0.8, 0.7, 0.5], rough: 0.6, emissive: [1, 0.72, 0.4], emit: 3 }),
  dial: defineMaterial('lm.in.dial', { color: [0.92, 0.92, 0.88], rough: 0.4, emissive: [1, 0.98, 0.9], emit: 2.2 }), amber: defineMaterial('lm.in.amber', { color: [0.5, 0.3, 0.05], rough: 0.5, emissive: [1, 0.62, 0.14], emit: 3.4 }), white: defineMaterial('lm.in.white', { color: [0.8, 0.8, 0.8], rough: 0.5, emissive: [1, 1, 1], emit: 2.4 }), blue: defineMaterial('lm.in.blue', { color: [0.03, 0.12, 0.3], rough: 0.4, emissive: [0.04, 0.2, 0.55], emit: 1 }),
  red: defineMaterial('lm.in.flag.red', { color: [0.6, 0.05, 0.07], rough: 0.9 }), pale: defineMaterial('lm.in.flag.white', { color: [0.82, 0.81, 0.78], rough: 0.9 }), navy: defineMaterial('lm.in.flag.blue', { color: [0.05, 0.13, 0.42], rough: 0.9 }), gold: defineMaterial('lm.in.flag.yellow', { color: [0.8, 0.6, 0.12], rough: 0.9 }), green: defineMaterial('lm.in.flag.green', { color: [0.06, 0.3, 0.16], rough: 0.9 }),
  case1: defineMaterial('lm.in.case.red', { color: [0.42, 0.04, 0.035], rough: 0.5 }), case2: defineMaterial('lm.in.case.blue', { color: [0.05, 0.09, 0.2], rough: 0.5 }),
} as const;

/** Half length, north and south wall, floor. `halled` in src/render/wgsl/sunshadow.wgsl knows the same rectangle, so that the sun falls on this floor: move both. */
export const HX = 37.6, ZN = -12.6, ZS = 13, FLOOR = 0.17;
const ZC = (ZN + ZS) / 2, HALF = (ZS - ZN) / 2, SPRING = 23.4, CROWN = 26.8, R = (HALF * HALF + (CROWN - SPRING) ** 2) / (2 * (CROWN - SPRING)), YC = CROWN - R, PHI = Math.asin(HALF / R), PORCH = -16.4;
/** Middle of the gates, left and right of the porch. */
export const GATE = 31.75;
/** High windows on both sides: from middle to middle, half width, foot, head. */
export const HIGH = { pitch: 8.36, half: 1.1, lo: 20.6, hi: 23.1 } as const;
/** Window at each end, seen from outside as well: half width, foot of the part that is glazed to the open air, spring. */
export const END = { half: 5.4, lo: 9.2, spring: 16.2, low: 5.2 } as const;
/** Shaft for light behind the east window, under the skylight of the wing. */
export const WELL = ringRect(39.95, -6.4, 44.2, 6.8);
/** Opening in the floor: ramps from both sides down to a landing before the way to the trains. */
export const DOWN = { x0: 3.2, x1: 16.2, z0: 8.6, z1: 13, low: -2 } as const;
const NICHE = { r: 8.4, spring: 13.9, deep: 2 } as const, RECESS = { x0: 16.5, x1: 33.5, top: 12.9, deep: 3.4 } as const, PORTAL = { half: 3.2, spring: 6.4, deep: 4 } as const;
const highs = Array.from({ length: 9 }, (_, i) => (i - 4) * HIGH.pitch);
export const downY = (x: number): number => { const a = Math.abs(x); return a <= DOWN.x0 ? DOWN.low : a >= DOWN.x1 ? FLOOR : lerp(DOWN.low, FLOOR, (a - DOWN.x0) / (DOWN.x1 - DOWN.x0)); };
/** Walls as one sees them from the middle of the room: u to the right. */
const N = (): Face => Face.from(-HX, ZN, HX, ZN), S = (): Face => Face.from(HX, ZS, -HX, ZS), W = (): Face => Face.from(-HX, ZS, -HX, ZN), E = (): Face => Face.from(HX, ZN, HX, ZS);

// ---------------------------------------------------------------- the room itself

/** Floor, walls, vault, with every opening light or people come through. The model for rays has the same openings and no reveals. */
export function hallShell(g: Geo, hi: boolean): void {
  const seg = hi ? 28 : 8, hole = (u: number): V2[] => rect(u - HIGH.half, HIGH.lo, u + HIGH.half, HIGH.hi);
  // ---- north: ways in from the gates
  { const f = N(), ways = [-GATE, GATE].map((x) => opening(x + HX, FLOOR - 0.02, 7, 2.6, hi, 20, 8)), win = highs.map((x) => hole(x + HX)); g.use(IN.stone); sheet(g, f, rect(0, FLOOR - 0.02, 2 * HX, SPRING), [...ways, ...win]);
    if (hi) { g.use(IN.trim); for (const l of win) reveal(g, f, l, 0, -1.62); for (const [i, l] of ways.entries()) soffit(g, f, l, 0, -0.3, HX + (i ? GATE : -GATE), 7); }
    // vestibules between the gate and the hall
    for (const x of [-GATE, GATE]) { const a = x - 3.1, b = x + 3.1, z0 = PORCH + 1, z1 = ZN - 0.3, h = 11.1; g.use(IN.stone); for (const q of [Face.from(a, z1, a, z0), Face.from(b, z0, b, z1)]) sheet(g, q, rect(0, FLOOR - 0.02, q.len, h)); sheet(g, Face.from(b, z1, a, z1), rect(0, FLOOR - 0.02, 6.2, h), [opening(3.1, FLOOR - 0.02, 7, 2.6, hi, 20, 8)]); g.use(IN.tile); g.cap(ringRect(a, z0, b, z1), h, false); } }
  // ---- south: columns before the counters on both sides, in the middle the way down
  { const f = S(), way = opening(HX, DOWN.low, PORTAL.spring, PORTAL.half, hi, 20, 8), rec = [-1, 1].map((s) => rect(HX - s * 25 - 8.5, FLOOR - 0.02, HX - s * 25 + 8.5, RECESS.top)), win = highs.map((x) => hole(HX - x)), foot: V2[] = [[0, FLOOR - 0.02], [HX - DOWN.x1, FLOOR - 0.02], [HX - DOWN.x0, DOWN.low], [HX + DOWN.x0, DOWN.low], [HX + DOWN.x1, FLOOR - 0.02], [2 * HX, FLOOR - 0.02], [2 * HX, SPRING], [0, SPRING]];
    g.use(IN.stone); sheet(g, f, foot, [way.map(([u, v]): V2 => [u, Math.max(v, DOWN.low + 0.01)]), ...rec.map((r) => r.map(([u, v]): V2 => [u, Math.max(v, FLOOR + 0.01)])), ...win]); if (hi) { g.use(IN.trim); for (const l of win) reveal(g, f, l, 0, -1.62); }
    for (const l of rec) { reveal(g, f, l, 0, -RECESS.deep, true); g.use(IN.stone); sheet(g, f, l, [], -RECESS.deep); g.use(IN.trim); }
    g.use(IN.stone); soffit(g, f, way, 0, -PORTAL.deep, HX, PORTAL.spring); sheet(g, f, way, [rect(HX - 3, DOWN.low + 0.02, HX + 3, 1.3)], -PORTAL.deep); g.use(pane('unionDown')); sheet(g, f, rect(HX - 3, DOWN.low + 0.02, HX + 3, 1.3), [], -PORTAL.deep); }
  // ---- both ends: a deep arch, in it the window
  for (const f of [W(), E()]) {
    const c = f.len / 2, big = opening(c, FLOOR - 0.02, NICHE.spring, NICHE.r, hi, 28, 10), gable: V2[] = [[0, FLOOR - 0.02], [f.len, FLOOR - 0.02], [f.len, SPRING], ...Array.from({ length: hi ? 15 : 7 }, (_, i): V2 => { const n = hi ? 16 : 8, q = PHI - ((i + 1) / n) * 2 * PHI; return [c + R * Math.sin(q), YC + R * Math.cos(q)]; }), [0, SPRING]];
    const win = opening(c, END.lo, END.spring, END.half, hi, 24, 8), low = rect(c - END.half, END.low, c + END.half, END.lo - 0.4); g.use(IN.stone); sheet(g, f, gable, [big]); sheet(g, f, big, [win, low], -NICHE.deep); g.use(IN.frost); sheet(g, f, low, [], -NICHE.deep - 0.35); g.use(IN.trim); soffit(g, f, big, 0, -NICHE.deep, c, NICHE.spring); if (hi) { reveal(g, f, win, -NICHE.deep, -NICHE.deep - 0.3); reveal(g, f, low, -NICHE.deep, -NICHE.deep - 0.36); }
  }
  // ---- light shaft of the east window
  g.use(IN.well); for (const q of Face.ring(WELL)) { const b = q.back(); if (Math.abs(q.p(0, 0)[0] - 39.95) < 0.1 && Math.abs(q.p(q.len, 0)[0] - 39.95) < 0.1) continue; sheet(g, b, rect(0, 9.1, b.len, 17.9)); } g.cap(WELL, 9.12);
  // ---- vault: the tiles hang below it, so the plain one behind is only for rays
  if (!hi) { g.use(IN.tile); for (let i = 0; i < 8; i++) { const P = (k: number, x: number): V3 => { const q = -PHI + (k / 8) * 2 * PHI; return [x, YC + R * Math.cos(q), ZC + R * Math.sin(q)]; }; g.quad(P(i, -HX), P(i, HX), P(i + 1, HX), P(i + 1, -HX)); } } else { g.use(IN.weave); const n = 24; for (let i = 0; i < n; i++) { const P = (k: number, x: number): V3 => { const q = -PHI + (k / n) * 2 * PHI, r = R + 0.34; return [x, YC + r * Math.cos(q), ZC + r * Math.sin(q)]; }; g.quad(P(i, -HX), P(i, HX), P(i + 1, HX), P(i + 1, -HX)); } }
  // ---- floor, ramps, landing
  g.use(IN.floor); g.cap(ringRect(-HX - NICHE.deep, ZN, HX + NICHE.deep, ZS + 0.01), FLOOR, true, [ringRect(-DOWN.x1, DOWN.z0, DOWN.x1, DOWN.z1)]); for (const s of [-1, 1]) { g.cap(ringRect(Math.min(s * RECESS.x0, s * RECESS.x1), ZS, Math.max(s * RECESS.x0, s * RECESS.x1), ZS + RECESS.deep), FLOOR); g.cap(ringRect(s * GATE - 3.1, PORCH + 0.2, s * GATE + 3.1, ZN), FLOOR); }
  for (const [a, b] of [[-DOWN.x1, -DOWN.x0], [-DOWN.x0, DOWN.x0], [DOWN.x0, DOWN.x1]] as const) g.quad([a, downY(a), DOWN.z1], [b, downY(b), DOWN.z1], [b, downY(b), DOWN.z0], [a, downY(a), DOWN.z0]); g.cap(ringRect(-PORTAL.half, ZS, PORTAL.half, ZS + PORTAL.deep), DOWN.low);
  g.use(IN.marble); const n = Face.from(-DOWN.x1, DOWN.z0, DOWN.x1, DOWN.z0); sheet(g, n, [[0, FLOOR - 0.01], [DOWN.x1 - DOWN.x0, DOWN.low], [DOWN.x1 + DOWN.x0, DOWN.low], [2 * DOWN.x1, FLOOR - 0.01], [2 * DOWN.x1, FLOOR], [0, FLOOR]]); g.box(0, FLOOR + 0.5, DOWN.z0 - 0.16, 2 * DOWN.x1, 1, 0.32, 'y');
  if (hi) for (const s of [-1, 1]) stand(g, s * 20, -9.4); // two kiosks
  g.use(IN.oak); g.extrude(ringCircle(0, -5.4, 1.75, hi ? 28 : 8), FLOOR, FLOOR + 1.02);
}

/** Wooden body of a kiosk, open towards the hall above its counter, with room for somebody behind it: 4 m wide, 2.12 m high, 0.95 m from the front to the shelves on its back wall (BACK). The rest of it is a closed store. */
const BACK = 0.13;
function stand(g: Geo, x: number, z: number): void {
  const y = FLOOR; g.use(IN.oak); g.box(x, y + 1.25, z, 4.4, 2.5, 2.6, 'yZ'); sheet(g, Face.from(x - 2.2, z + 1.3, x + 2.2, z + 1.3), rect(0, y, 4.4, y + 2.5), [rect(0.2, y + 1.1, 4.2, y + 2.1)]);
  g.use(IN.tile); for (const q of [Face.from(x - 2, z + 1.3, x - 2, z + BACK), Face.from(x - 2, z + BACK, x + 2, z + BACK), Face.from(x + 2, z + BACK, x + 2, z + 1.3)]) sheet(g, q, rect(0, y, q.len, y + 2.12)); g.use(IN.well); g.cap(ringRect(x - 2, z + BACK, x + 2, z + 1.3), y + 2.12, false); g.use(IN.marble); g.box(x, y + 1.06, z + 1.15, 4, 0.08, 0.3, 'xXZ');
}

/** What keeps people out, in the frame of the station: walls, the opening of the ramps, desk, kiosks, closed leaves of the doors. */
export const HALL_SOLID: number[][] = [
  ringRect(-GATE + 3.1, PORCH, GATE - 3.1, ZN), ringRect(-DOWN.x1, DOWN.z0 - 0.32, DOWN.x1, ZS), ringRect(-1.8, -7.2, 1.8, -3.6), ...[-1, 1].map((s) => ringRect(s * 20 - 2.2, -10.7, s * 20 + 2.2, -8.1)),
  ...[-GATE, GATE].flatMap((x) => [-2, 0, 2].map((k) => ringRect(x + k * 1.24 - 0.62, PORCH + 0.95, x + k * 1.24 + 0.62, PORCH + 1.15))),
];
/** Opening in the ground under the ramps. */
export const HALL_PIT = [-DOWN.x1, DOWN.z0, DOWN.x1, DOWN.z0, DOWN.x1, ZS, PORTAL.half, ZS, PORTAL.half, ZS + PORTAL.deep, -PORTAL.half, ZS + PORTAL.deep, -PORTAL.half, ZS, -DOWN.x1, ZS]; // beyond the wall only as wide as the passage: there is no floor beside it
const BENCHES: readonly (readonly [number, number])[] = [3.2, -2.6].flatMap((z) => [-22, -16, -10, 10, 16, 22].map((x): [number, number] => [x, z]));
/** Benches and the posts of the board: circles to bump into. */
export const HALL_LOOSE: [number, number, number][] = [...BENCHES.flatMap(([x, z]) => [-1.1, -0.37, 0.37, 1.1].map((d): [number, number, number] => [x + d, z, 0.42])), [0, 0.1, 0.25], [0, 4.7, 0.25]];
/** Lamps of the evening: chandeliers, the ways in, the landing. */
export const hallLights = (): PropLight[] => [...[-30, -15, 0, 15, 30].map((x): PropLight => ({ pos: [x, 14.6, ZC], color: [1, 0.84, 0.62], intensity: 82, range: 30 })), ...[-GATE, GATE].map((x): PropLight => ({ pos: [x, 8.6, -14], color: [1, 0.78, 0.5], intensity: 10, range: 10 })), { pos: [0, 1.6, 12.4], color: [1, 0.86, 0.66], intensity: 9, range: 9 }];

/** Old window glass between the bars of the gates and of the windows at both ends, plate glass in the doors. The bars are the model's own, so the panes bring no joints. */
/** Front Street before the gates, from its left to its right end as one sees it from there: they mirror the hotel, not the open sky. */
const FRONT = [16.2, 171, -63.8, 170.3] as const;
const OLD = clear({ size: [0.6, 1.2], joint: [0, 0], metal: [0.2, 0.2, 0.2], tint: [0.8, 0.87, 0.84], mirror: 0.05, clear: 0.86, tilt: 0.008, bulge: 0.004 }), PLATE = clear({ size: [1.2, 2.6], joint: [0, 0], metal: [0.1, 0.1, 0.1], tint: [0.86, 0.9, 0.89], mirror: 0.045, clear: 0.9, street: FRONT }), GATES = clear({ size: [0.6, 1.2], joint: [0, 0], metal: [0.2, 0.2, 0.2], tint: [0.8, 0.87, 0.84], mirror: 0.045, clear: 0.86, tilt: 0.008, bulge: 0.004, street: FRONT });
export function hallPanes(): Geo {
  const g = new Geo(), put = (kind: number, f: Face, loop: V2[], d: number, u0: number, w: number, v0: number, h: number): void => { const k = g.vertexCount; g.use(kind); sheet(g, f, loop, [], d); for (let i = k; i < g.vertexCount; i++) { g.uv[i * 2] = (g.uv[i * 2]! - u0) / w + 64; g.uv[i * 2 + 1] = (g.uv[i * 2 + 1]! - v0) / h + 64; } };
  for (const x of [-GATE, GATE]) { const f = Face.from(x + 3.1, PORCH, x - 3.1, PORCH); put(GATES, f, arch(0, 4.4, 6.2, 7.6, 3.1, 24), -1.09, 0, 6.2 / 11, 5.82, 1.2); for (const k of [-2, 0, 2]) put(PLATE, f, rect(3.1 + k * 1.24 - 0.53, 1.2, 3.1 + k * 1.24 + 0.53, 2.75), -1.06, 0, 1.24, 0, 3); }
  for (const f of [W(), E()]) { const c = f.len / 2; put(OLD, f, arch(c - END.half, END.lo, c + END.half, END.spring, END.half, 24), -NICHE.deep - 0.13, c - END.half, END.half / 6, END.lo, 1.02); } return g;
}

// ---------------------------------------------------------------- what hangs and stands in it

/** A quarter of the vault: seven squares long, ten across, each sunk in two steps. */
function vault(lod: number): Geo {
  const g = new Geo(), NX = 7, NS = 10, L = (2 * HX) / 4, p = L / NX, s = (2 * PHI * R) / NS;
  const P = (x: number, t: number, up: number): V3 => { const q = t / R, r = R + up; return [x, YC + r * Math.cos(q), ZC + r * Math.sin(q)]; }, face = (a: V3, b: V3, c: V3, d: V3): void => { g.quad(a, b, c, d); };
  const ring = (x: number, t: number, a: number, b: number, up: number): void => { for (const [x0, t0, x1, t1] of [[-a, -a, a, -b], [-a, b, a, a], [-a, -b, -b, b], [b, -b, a, b]] as const) face(P(x + x0, t + t0, up), P(x + x1, t + t0, up), P(x + x1, t + t1, up), P(x + x0, t + t1, up)); };
  const step = (x: number, t: number, a: number, u0: number, u1: number): void => { const c: V2[] = [[-a, -a], [a, -a], [a, a], [-a, a]]; for (let i = 0; i < 4; i++) { const m = c[i]!, n = c[(i + 1) % 4]!; face(P(x + m[0], t + m[1], u0), P(x + n[0], t + n[1], u0), P(x + n[0], t + n[1], u1), P(x + m[0], t + m[1], u1)); } };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NS; j++) {
    const x = -L / 2 + (i + 0.5) * p, t = -PHI * R + (j + 0.5) * s, a = p / 2, b = 0.9, c = 0.68; g.use(IN.tile);
    // the rib, as wide as the squares leave it
    for (const [x0, t0, x1, t1] of [[-a, -s / 2, a, -b], [-a, b, a, s / 2], [-a, -b, -b, b], [b, -b, a, b]] as const) face(P(x + x0, t + t0, 0), P(x + x1, t + t0, 0), P(x + x1, t + t1, 0), P(x + x0, t + t1, 0));
    if (lod) { g.use(IN.weave); face(P(x - b, t - b, 0.02), P(x + b, t - b, 0.02), P(x + b, t + b, 0.02), P(x - b, t + b, 0.02)); continue; } step(x, t, b, 0, 0.13); ring(x, t, b, c, 0.13); step(x, t, c, 0.13, 0.26); g.use(IN.weave); face(P(x - c, t - c, 0.26), P(x + c, t - c, 0.26), P(x + c, t + c, 0.26), P(x - c, t + c, 0.26));
  }
  return g;
}
/** Entablature along a side wall, returned round the corners as far as the arch of the ends; a line of light on top of it. */
const CORNICE: V2[] = [[0, 13.2], [0.12, 13.22], [0.12, 13.55], [0.17, 13.58], [0.17, 13.92], [0.26, 14], [0.12, 14.06], [0.12, 14.92], [0.2, 14.98], [0.3, 15.02], [0.34, 15.2], [0.78, 15.26], [0.78, 15.46], [0.86, 15.52], [0.95, 15.68], [0.95, 15.74], [0, 15.8]];
const CITIES = [['HALIFAX', 'QUEBEC', 'MONTREAL', 'OTTAWA', 'KINGSTON', 'NORTH BAY', 'WINNIPEG', 'REGINA'], ['CALGARY', 'EDMONTON', 'VANCOUVER', 'SUDBURY', 'LONDON', 'WINDSOR', 'HAMILTON', 'SAINT JOHN']];
function side(f: Face, back: boolean): Geo {
  const g = new Geo(), z = back ? ZS : ZN, c = 4.35, path = back ? [HX, ZS - c, HX, ZS, -HX, ZS, -HX, ZS - c] : [-HX, ZN + c, -HX, ZN, HX, ZN, HX, ZN + c]; g.use(IN.trim); sweep(g, path, false, CORNICE); modillions(g, back ? [HX, z, -HX, z] : [-HX, z, HX, z], false, 14.99, 0.3, 0.7, 0.24, 0.16, 0.42);
  g.use(IN.cove); slab(g, f, 1, 15.8, f.len - 1, 15.84, 0.2, 0.5, 'lr'); const o = { face: IN.carve, d: 0.128, center: true, tol: 0.015 }; for (const [i, w] of CITIES[back ? 1 : 0]!.entries()) letters(g, f, 'roman', w, (i + 0.5) * (f.len / 8), 14.26, 0.46, { ...o, track: 0.12 });
  // pilasters, foot of dark marble, frames and bars of the high windows
  const X = (x: number): number => (back ? HX - x : x + HX), pil = back ? [-35.6, -14.6, -5.2, 5.2, 14.6, 35.6] : [-35.6, -27.7, -20.9, -12.54, -4.18, 4.18, 12.54, 20.9, 27.7, 35.6]; for (const x of pil) { const u = X(x); if (back && Math.abs(x) < DOWN.x1) { g.use(IN.trim); slab(g, f, u - 0.6, FLOOR, u + 0.6, 12.3, 0, 0.3, 'tb'); } else { g.use(IN.band); slab(g, f, u - 0.72, FLOOR, u + 0.72, FLOOR + 0.55, 0, 0.46, 'b'); g.use(IN.trim); slab(g, f, u - 0.66, FLOOR + 0.55, u + 0.66, FLOOR + 0.85, 0, 0.4, 'b'); slab(g, f, u - 0.6, FLOOR + 0.85, u + 0.6, 12.3, 0, 0.32, 'tb'); } slab(g, f, u - 0.66, 12.3, u + 0.66, 12.45, 0, 0.38, ''); for (let k = 0; k < 5; k++) lump(g, f, u - 0.48 + k * 0.24, 12.72, 0.3, 0.13, 0.26, 0.12, 6); slab(g, f, u - 0.6, 12.45, u + 0.6, 12.95, 0, 0.3, 'tb'); slab(g, f, u - 0.74, 12.95, u + 0.74, 13.2, 0, 0.46, 't'); }
  for (const x of highs) { const u = X(x); g.use(IN.trim); slab(g, f, u - 1.45, HIGH.lo - 0.35, u + 1.45, HIGH.lo, 0, 0.22, ''); g.use(IN.bronze); for (let k = 0; k <= 4; k++) { const q = u + (k / 2 - 1) * (HIGH.half - 0.04); slab(g, f, q - 0.04, HIGH.lo, q + 0.04, HIGH.hi, -1.1, -1, 'tb'); } for (let k = 0; k <= 5; k++) { const v = lerp(HIGH.lo + 0.04, HIGH.hi - 0.04, k / 5); slab(g, f, u - HIGH.half, v - 0.03, u + HIGH.half, v + 0.03, -1.09, -1.01, 'lr'); } }
  if (!back) { g.use(IN.band); for (const [a, b] of [[-HX, -GATE - 2.7], [-GATE + 2.7, GATE - 2.7], [GATE + 2.7, HX]] as const) slab(g, f, X(a), FLOOR, X(b), FLOOR + 0.5, 0, 0.05, 'lrb'); g.use(IN.trim); for (const x of [-GATE, GATE]) archivolt(g, f, X(x), 7, 2.6, 0.6, 0.12, 20, FLOOR, true);
    // blind panels between the pilasters, a small one over each
    for (let k = -3; k <= 3; k++) { const u = X(k * HIGH.pitch); g.use(IN.trim); slab(g, f, u - 2.6, 2.3, u + 2.6, 2.42, 0, 0.1); slab(g, f, u - 2.6, 9.6, u + 2.6, 9.72, 0, 0.1); slab(g, f, u - 2.6, 2.42, u - 2.48, 9.6, 0, 0.1, 'tb'); slab(g, f, u + 2.48, 2.42, u + 2.6, 9.6, 0, 0.1, 'tb'); for (const [a, b, c, e] of [[-2.6, 10.3, 2.6, 10.4], [-2.6, 11.7, 2.6, 11.8], [-2.6, 10.4, -2.5, 11.7], [2.5, 10.4, 2.6, 11.7]] as const) slab(g, f, u + a, b, u + c, e, 0, 0.07); slab(g, f, u - 2.2, 10.7, u + 2.2, 11.4, 0, 0.05); } }
  else { // columns before the counters, the arch over the way down
    for (const s of [-1, 1]) for (const x of [18.6, 22.9, 27.1, 31.4]) { g.use(IN.trim); order(g, s * x, ZS + 0.75, FLOOR, RECESS.top, 0.62, { cap: 'corinthian', flutes: 0 }); }
    g.use(IN.trim); archivolt(g, f, HX, PORTAL.spring, PORTAL.half, 0.7, 0.14, 24, DOWN.low, true); for (const s of [-1, 1]) { const u = HX - s * 25, w = 7.6, d = -1.9; g.use(IN.marble); slab(g, f, u - w, FLOOR, u + w, FLOOR + 1.08, d - 1.4, d, 'b'); g.use(IN.oak); slab(g, f, u - w, 2.75, u + w, 3.5, d - 1.4, d + 0.06, ''); for (let i = 0; i <= 6; i++) { const q = lerp(u - w + 0.08, u + w - 0.08, i / 6); slab(g, f, q - 0.08, FLOOR + 1.08, q + 0.08, 2.75, d - 0.3, d, 'tb'); } g.use(IN.cove); slab(g, f, u - w + 0.2, 2.62, u + w - 0.2, 2.74, d - 1.2, d - 0.3); g.use(IN.trim); sheet(g, f, rect(u - w, FLOOR + 1.08, u + w, 2.75), [], d - 1.39); g.use(IN.marble); slab(g, f, u - w, FLOOR + 1.02, u + w, FLOOR + 1.1, d, d + 0.12); g.use(IN.band); slab(g, f, u - w, FLOOR, u + w, FLOOR + 0.14, d, d + 0.03, 'b');
      for (let i = 0; i < 6; i++) { const q = lerp(u - w + 0.08, u + w - 0.08, (i + 0.5) / 6); g.use(IN.trim); slab(g, f, q - 1.05, FLOOR + 0.28, q + 1.05, FLOOR + 0.9, d, d + 0.025); if (i === (s < 0 ? 1 : 4)) { g.use(IN.oak); sheet(g, f, rect(q - 1.17, FLOOR + 1.08, q + 1.17, 2.75), [], d - 0.21); for (let k = 0; k < 10; k++) slab(g, f, q - 1.17, FLOOR + 1.1 + k * 0.148, q + 1.17, FLOOR + 1.23 + k * 0.148, d - 0.2, d - 0.17 + 0.012 * (k % 2), 'lr'); letters(g, f, 'roman', 'CLOSED', q, 1.9, 0.17, { center: true, d: d - 0.15, tol: 0.012, face: IN.marble, track: 0.1 }); continue; }
        g.use(IN.oak); slab(g, f, q - 1.17, FLOOR + 1.08, q + 1.17, 1.62, d - 1.39, d - 1.34, 'lrb'); g.use(IN.dark); slab(g, f, q - 0.55, 1.78, q + 0.55, 2.4, d - 1.39, d - 1.32); slab(g, f, q + 0.25, FLOOR + 1.2, q + 0.75, FLOOR + 1.52, d - 0.62, d - 0.57); slab(g, f, q + 0.44, FLOOR + 1.08, q + 0.56, FLOOR + 1.2, d - 0.62, d - 0.58, 'tb'); g.use(IN.amber); for (let k = 0; k < 4; k++) slab(g, f, q - 0.45, 2.24 - k * 0.12, q - 0.1 + 0.13 * ((k * 5 + i) % 4), 2.275 - k * 0.12, d - 1.32, d - 1.315, 'lrtb'); } letters(g, f, 'roman', s < 0 ? 'TICKETS · BILLETS' : 'BAGGAGE · BAGAGES', u, 2.95, 0.36, { center: true, d: d + 0.068, tol: 0.012, face: IN.amber, track: 0.1 }); }
    letters(g, f, 'roman', 'ENTRANCE TO TRAINS', HX, 11.05, 0.5, { face: IN.carve, d: 0.006, center: true, tol: 0.015, track: 0.22 });
    g.use(IN.blue); slab(g, f, HX - 2.7, 1.55, HX + 2.7, 2.35, -PORTAL.deep, -PORTAL.deep + 0.12); letters(g, f, 'sans', 'TRAINS · SUBWAY', HX, 1.78, 0.34, { center: true, d: -PORTAL.deep + 0.128, tol: 0.012, face: IN.white });
  }
  return g;
}
/** End of the hall: moulding of the great arch, carved stars in it, bars of the window, bronze doors below. */
function end(): Geo {
  const g = new Geo(), f = E(), c = f.len / 2, d = -NICHE.deep; g.use(IN.trim); archivolt(g, f, c, NICHE.spring, NICHE.r, 0.55, 0.1, 40, NICHE.spring, true); archivolt(g, f, c, NICHE.spring, NICHE.r + 0.55, 0.2, 0.2, 40, NICHE.spring, true); for (const s of [-1, 1]) { const a = c + s * NICHE.r, b = c + s * f.len / 2; slab(g, f, Math.min(a, b) - (s < 0 ? 0 : 0.1), 13.5, Math.max(a, b) + (s < 0 ? 0.1 : 0), 13.95, 0, 0.22); }
  for (let i = 0; i < 17; i++) for (const k of [0.27, 0.73]) { const q = ((i + 0.5) / 17) * Math.PI, y = NICHE.spring + (NICHE.r - 0.03) * Math.sin(q), z = c - (NICHE.r - 0.03) * Math.cos(q), up: V3 = [0, -Math.sin(q), Math.cos(q)], M = f.p(z, y, d * k), rad = 0.42, at = (a: number, r: number, h: number): V3 => { const x = Math.cos(a) * r, t = Math.sin(a) * r; return [M[0] + x, M[1] + t * Math.cos(q) + up[1] * h, M[2] + t * Math.sin(q) + up[2] * h]; }; for (let j = 0; j < 8; j++) { const a = (j / 8) * TAU, b = ((j + 1) / 8) * TAU, m = (a + b) / 2; g.use(IN.trim); g.quad2(at(a, rad, 0.05), at(b, rad, 0.05), at(b, rad * 0.82, 0.05), at(a, rad * 0.82, 0.05)); g.quad2(at(a, 0.05, 0.09), at(a + 0.16, rad * 0.4, 0.05), at(m, rad * 0.72, 0.02), at(b - 0.16, rad * 0.4, 0.05)); } }
  g.use(IN.bronze); const t = (u: number): number => END.spring + Math.sqrt(Math.max(0, END.half ** 2 - u * u)); for (let k = 0; k <= 12; k++) { const u = lerp(-END.half + 0.05, END.half - 0.05, k / 12), wide = k === 4 || k === 8 ? 0.13 : 0.05; slab(g, f, c + u - wide, END.lo, c + u + wide, t(u), d - 0.28, d - (wide > 0.1 ? 0.02 : 0.14), 'tb'); slab(g, f, c + u - wide, END.low, c + u + wide, END.lo - 0.4, d - 0.33, d - 0.18, 'tb'); } for (let v = END.lo + 1; v < 21; v += 1.02) { const h = v < END.spring ? END.half : Math.sqrt(Math.max(0, END.half ** 2 - (v - END.spring) ** 2)), w = Math.round((v - END.lo) / 1.02) % 3 === 0 ? 0.12 : 0.035; slab(g, f, c - h, v - w, c + h, v + w, d - 0.26, d - (w > 0.1 ? 0.04 : 0.16), 'lr'); } for (const v of [6.2, 7.5]) slab(g, f, c - END.half, v - 0.04, c + END.half, v + 0.04, d - 0.32, d - 0.2, 'lr');
  g.use(IN.trim); slab(g, f, c - 5.7, END.low - 0.35, c + 5.7, END.low, d, d + 0.3); g.use(IN.band); slab(g, f, c - NICHE.r, FLOOR, c + NICHE.r, FLOOR + 0.5, d, d + 0.06, 'lrb'); for (const u of [-5, 0, 5]) { g.use(IN.trim); slab(g, f, c + u - 1.35, FLOOR, c + u - 1.05, 3.3, d, d + 0.14, 'b'); slab(g, f, c + u + 1.05, FLOOR, c + u + 1.35, 3.3, d, d + 0.14, 'b'); slab(g, f, c + u - 1.45, 3.3, c + u + 1.45, 3.65, d, d + 0.2); g.use(IN.bronze); for (const s of [-1, 1]) { slab(g, f, c + u + Math.min(0.01, s * 1.04), FLOOR, c + u + Math.max(-0.01, s * 1.04), 3.28, d, d + 0.05, 'b'); g.use(IN.dark); slab(g, f, c + u + s * 0.53 - 0.33, 1.2, c + u + s * 0.53 + 0.33, 2.9, d, d + 0.056); g.use(IN.bronze); } }
  return g;
}
/** Round desk of oak on a foot of marble, and over it a post with four clocks. The desk's drum itself is part of the building. */
function desk(lod: number): Geo {
  const g = new Geo(), n = lod ? 14 : 32; g.use(IN.band); g.lathe(0, 0, [[1.84, 0], [1.84, 0.16], [1.77, 0.18]], n); g.use(IN.marble); g.lathe(0, 0, [[1.75, 1.0], [1.9, 1.02], [1.9, 1.08], [1.2, 1.09]], n); if (!lod) { g.use(IN.bronze); for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; g.box(Math.cos(a) * 1.77, 0.6, Math.sin(a) * 1.77, 0.05, 0.8, 0.05, 'yY'); } }
  g.use(IN.bronze); g.lathe(0, 0, [[0.3, 1.08], [0.24, 1.2], [0.09, 1.3], [0.07, 2.9], [0.12, 3], [0.2, 3.06]], lod ? 6 : 14); g.bevelBox(0, 3.46, 0, 0.84, 0.8, 0.84, 0.05); g.lathe(0, 0, [[0.5, 3.86], [0.42, 3.94], [0.14, 4.06], [0.02, 4.26]], lod ? 6 : 12);
  for (const f of Face.ring(ringRect(-0.42, -0.42, 0.42, 0.42))) { g.use(IN.dial); sheet(g, f, circle(0.42, 3.46, 0.33, lod ? 12 : 26), [], 0.01); g.use(IN.dark); if (!lod) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, P = (r: number, q: number): V3 => f.p(0.42 + Math.cos(a) * r - Math.sin(a) * q, 3.46 + Math.sin(a) * r + Math.cos(a) * q, 0.015); g.quad(P(0.25, -0.008), P(0.3, -0.008), P(0.3, 0.008), P(0.25, 0.008)); } const bar = (r: number, q: number): void => { const P = (w: number, v: number): V3 => f.p(0.42 + w, 3.46 + v, q); g.quad(P(-0.011, -0.04), P(0.011, -0.04), P(0.007, r), P(-0.007, r)); }; hands(g, f, 0.42, 3.46, () => bar(0.17, 0.02), () => bar(0.26, 0.025)); }
  if (!lod) for (const f of [Face.from(-0.8, 1.8, 0.8, 1.8), Face.from(0.8, -1.8, -0.8, -1.8)]) { g.use(IN.dark); slab(g, f, 0, 0.4, 1.6, 0.92, -0.25, 0); for (const [i, w] of ['INFORMATION', 'RENSEIGNEMENTS'].entries()) letters(g, f, 'sans', w, 0.8, 0.71 - i * 0.2, 0.12, { center: true, d: 0.006, tol: 0.01, face: IN.white }); } return g;
}
const TRAINS = [['16:32', 'KINGSTON', '14', 'ON TIME'], ['16:55', 'NIAGARA FALLS', '6', 'ON TIME'], ['17:10', 'OTTAWA', '17', 'BOARDING'], ['17:25', 'LONDON', '11', 'ON TIME'], ['17:40', 'MONTREAL', '16', 'ON TIME'], ['18:05', 'BARRIE', '4', '18:12'], ['18:20', 'WINDSOR', '12', 'ON TIME']];
/** Board of departures across the hall, read from both ends, on two posts of brass; above it the round clock. */
function board(lod: number): Geo {
  const g = new Geo(), w = 3.8, lo = 4.3, hi = 6.7; g.use(IN.dark); g.box(0, (lo + hi) / 2, 0, 0.34, hi - lo, 2 * w); g.use(IN.bronze); for (const s of [-1, 1]) { g.cylinder([0, 0, s * 2.3], [0, lo, s * 2.3], 0.13, 0.13, lod ? 8 : 18, false); g.cylinder([0, 0, s * 2.3], [0, 0.2, s * 2.3], 0.24, 0.2, lod ? 8 : 18); } g.cylinder([0, hi, 0], [0, hi + 0.35, 0], 0.09, 0.09, 10); g.cylinder([-0.17, 7.95, 0], [0.17, 7.95, 0], 1.02, 1.02, lod ? 18 : 44, false);
  for (const s of [1, -1]) { const f = s > 0 ? Face.from(0.171, w, 0.171, -w) : Face.from(-0.171, -w, -0.171, w); g.use(IN.dial); sheet(g, f, circle(w, 7.95, 0.94, lod ? 18 : 44), [], 0.002); g.use(IN.bronze); band(g, f, circle(w, 7.95, 1.02, lod ? 18 : 44), circle(w, 7.95, 0.94, lod ? 18 : 44), 0.004); g.use(IN.dark); if (!lod) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, q = i % 3 ? 0.014 : 0.028, P = (r: number, t: number): V3 => f.p(w + Math.cos(a) * r - Math.sin(a) * t, 7.95 + Math.sin(a) * r + Math.cos(a) * t, 0.008); g.quad(P(0.76, -q), P(0.87, -q), P(0.87, q), P(0.76, q)); } const bar = (r: number, t: number, d: number): void => { const P = (x: number, y: number): V3 => f.p(w + x, 7.95 + y, d); g.quad(P(-t, -0.12), P(t, -0.12), P(t * 0.6, r), P(-t * 0.6, r)); }; hands(g, f, w, 7.95, () => bar(0.5, 0.04, 0.012), () => bar(0.76, 0.028, 0.018));
    g.use(IN.blue); sheet(g, f, rect(0.06, hi - 0.42, 2 * w - 0.06, hi - 0.06), [], 0.004); const o = { d: 0.01, tol: lod ? 0.03 : 0.012 }; if (lod) { g.use(IN.amber); for (let i = 0; i < 7; i++) for (const [a, b] of [[0.3, 1], [1.5, 3.6], [4.6, 4.9], [5.6, 6.9]] as const) { const v = hi - 0.72 - i * 0.24; g.quad(f.p(a, v, 0.01), f.p(b, v, 0.01), f.p(b, v + 0.1, 0.01), f.p(a, v + 0.1, 0.01)); } continue; }
    letters(g, f, 'sans', 'DEPARTURES', 0.3, hi - 0.33, 0.19, { ...o, face: IN.white }); letters(g, f, 'sans', 'DEPARTS', 2 * w - 0.3 - lettersWidth('sans', 'DEPARTS', 0.19), hi - 0.33, 0.19, { ...o, face: IN.white }); for (const [i, r] of TRAINS.entries()) for (const [k, u] of [0.3, 1.5, 4.6, 5.6].entries()) { const face = k === 3 && r[3] !== 'ON TIME' ? IN.white : IN.amber, v = hi - 0.72 - i * 0.24, [a, b] = r[k]!.split(':') as [string, string?]; letters(g, f, 'sans', a, u, v, 0.14, { ...o, face }); if (!b) continue; const q = u + lettersWidth('sans', a, 0.14) + 0.03; g.use(face); for (const y of [0.025, 0.085]) g.quad(f.p(q, v + y, 0.01), f.p(q + 0.024, v + y, 0.01), f.p(q + 0.024, v + y + 0.024, 0.01), f.p(q, v + y + 0.024, 0.01)); letters(g, f, 'sans', b, q + 0.05, v, 0.14, { ...o, face }); } }
  return g;
}
/** Double bench of oak, 3 m. */
function bench(lod: number): Geo { const g = new Geo(), w = 3; g.use(IN.oak); for (const s of [-1, 1]) { g.box(0, 0.43, s * 0.32, w, 0.05, 0.46); g.box(0, 0.22, s * 0.46, w - 0.16, 0.36, 0.03, 'yY'); const n = lod ? 1 : 7; for (let i = 0; i < n; i++) { const a = -w / 2 + (i * w) / n + 0.012, b = a + w / n - 0.024, p = (x: number, y: number, z: number): V3 => [x, y, z]; if (s > 0) g.quad(p(a, 0.46, 0.13), p(b, 0.46, 0.13), p(b, 1.12, 0.04), p(a, 1.12, 0.04)); else g.quad(p(b, 0.46, -0.13), p(a, 0.46, -0.13), p(a, 1.12, -0.04), p(b, 1.12, -0.04)); } } g.box(0, 0.78, 0, w - 0.04, 0.66, 0.05, 'xXyY'); g.box(0, 1.14, 0, w + 0.04, 0.05, 0.14); for (const x of [-1, 1]) { g.box(x * (w / 2 + 0.03), 0.6, 0, 0.06, 1.12, 0.3); for (const s of [-1, 1]) { g.box(x * (w / 2 + 0.03), 0.34, s * 0.36, 0.06, 0.68, 0.4); g.box(x * (w / 2 + 0.03), 0.7, s * 0.36, 0.09, 0.04, 0.46); } } return g; }
/** Chandelier of bronze with eight bells of light. */
function chandelier(lod: number): Geo {
  const g = new Geo(), n = lod ? 6 : 10; g.use(IN.bronze); g.cylinder([0, 1.4, 0], [0, CROWN - 14.9, 0], 0.03, 0.03, 5, false); g.lathe(0, 0, [[0.02, -0.75], [0.09, -0.6], [0.05, -0.45], [0.2, -0.2], [0.26, 0], [0.12, 0.2], [0.08, 0.6], [0.16, 0.8], [0.06, 1], [0.05, 1.4]], n); const K = 8; for (let i = 0; i < K; i++) { const a = (i / K) * TAU, c = Math.cos(a), s = Math.sin(a), P = (r: number, y: number): V3 => [c * r, y, s * r]; g.use(IN.bronze); g.tube([P(0.15, 0.1), P(0.6, -0.2), P(1.05, 0.02), P(1.2, 0.3)], 0.028, lod ? 4 : 7); g.cylinder(P(1.2, 0.02), P(1.2, 0.34), 0.02, 0.05, 5); g.use(IN.glow); g.lathe(c * 1.2, s * 1.2, [[0.03, 0.04], [0.09, 0], [0.13, -0.12], [0.15, -0.26], [0.01, -0.3]], lod ? 6 : 12); }
  const ring = lod ? 10 : 24; g.use(IN.bronze); for (let i = 0; i < ring; i++) { const A = (i / ring) * TAU, B = ((i + 1) / ring) * TAU; beam(g, [Math.cos(A) * 0.95, -0.05, Math.sin(A) * 0.95], [Math.cos(B) * 0.95, -0.05, Math.sin(B) * 0.95], 0.035, 0.08, [0, 1, 0], false); } return g;
}
/** Flags on slanting poles along the north wall, as in the photograph; plain fields, bars and crosses in the colours of the provinces, no arms on them. */
function flags(): Geo {
  const g = new Geo(), F: [number, [number, number, number, number, number][]][] = [ // field, then parts: material, from and to along the pole, from and to downwards
    [IN.pale, [[IN.red, 0, 0.25, 0, 1], [IN.red, 0.75, 1, 0, 1], [IN.red, 0.4, 0.6, 0.3, 0.62], [IN.red, 0.485, 0.515, 0.62, 0.76]]], [IN.navy, [[IN.pale, 0.42, 0.58, 0, 1], [IN.pale, 0, 1, 0.4, 0.6]]], [IN.gold, [[IN.green, 0, 0.5, 0, 1]]], [IN.navy, [[IN.gold, 0.38, 0.62, 0.3, 0.7]]], [IN.red, [[IN.navy, 0, 0.45, 0, 0.45], [IN.pale, 0.62, 0.84, 0.35, 0.75]]], [IN.pale, [[IN.navy, 0.44, 0.56, 0, 1], [IN.navy, 0, 1, 0.42, 0.58]]], [IN.gold, [[IN.red, 0, 1, 0, 0.3], [IN.navy, 0, 1, 0.55, 0.75]]], [IN.green, [[IN.gold, 0, 1, 0.5, 1]]], [IN.navy, [[IN.pale, 0.2, 0.8, 0.44, 0.56]]]];
  for (let i = 0; i < 9; i++) { const x = (i - 4) * HIGH.pitch * 0.5, A: V3 = [x, 10.55, ZN + 0.02], B: V3 = [x, 11.75, ZN + 2.1], [field, parts] = F[(i + 4) % 9]!, at = (u: number, v: number, o: number): V3 => { const q = 0.16 + u * 0.8; return [x + o + 0.05 * Math.sin(u * 7 + i) * v, lerp(A[1], B[1], q) - 0.03 - v * 1.05, lerp(A[2], B[2], q) - 0.16 * v]; };
    const patch = (m: number, u0: number, u1: number, v0: number, v1: number, o: number): void => { g.use(m); const n = Math.max(1, Math.round((u1 - u0) * 6)); for (let k = 0; k < n; k++) { const a = lerp(u0, u1, k / n), b = lerp(u0, u1, (k + 1) / n); for (const s of [-1, 1]) { const c = [at(a, v0, s * o), at(b, v0, s * o), at(b, v1, s * o), at(a, v1, s * o)] as const; if (s > 0) g.quad(c[0], c[1], c[2], c[3]); else g.quad(c[3], c[2], c[1], c[0]); } } };
    patch(field, 0, 1, 0, 1, 0.001); for (const [m, a, b, c, e] of parts) patch(m, a, b, c, e, 0.006); g.use(IN.bronze); g.cylinder(A, B, 0.022, 0.018, 6, true); g.ellipsoid([B[0], B[1] + 0.02, B[2] + 0.03], [0.04, 0.04, 0.05], 6, 4); }
  return g;
}
/** Kiosk: counter, awning, a word over it. The body is part of the building. */
function kiosk(word: string): Geo { const g = new Geo(), f = Face.from(-2.2, 1.3, 2.2, 1.3); const b = Face.from(-2, BACK, 2, BACK), tin = (m: number, x: number, y: number, z: number, r: number, h: number, top = r): void => { g.use(m); g.cylinder([x, y, z], [x, y + h, z], r, top, 9); };
  g.use(IN.cove); g.box(0, 2.07, 1.16, 3.9, 0.06, 0.1, 'xXY'); g.use(IN.marble); slab(g, f, 0, 1.02, 4.4, 1.1, 0, 0.36); g.use(IN.oak); for (const v of [1.2, 1.52, 1.84]) slab(g, b, 0.08, v - 0.03, 3.92, v, 0, 0.22, 'lr');
  if (word === 'COFFEE') { // jars and bags on the shelves; machine, stacks of cups and a case of pastry on the counter
    for (const [r, v] of [1.2, 1.52, 1.84].entries()) for (let i = 0; i < 17; i++) { const k = (i * 7 + r * 5) % 11, x = -1.78 + i * 0.222; if (k === 3) continue; if ((i >> 2) + r & 1) tin([IN.pale, IN.marble, IN.bronze][(i + r) % 3]!, x, v, BACK + 0.12, 0.05 + (k % 3) * 0.008, 0.13 + (k % 4) * 0.02); else { g.use([IN.band, IN.weave, IN.dark][(i >> 2) % 3]!); slab(g, b, x + 1.93, v, x + 2.07, v + 0.21, 0.06, 0.16, 'b'); } }
    g.use(IN.bronze); g.bevelBox(-1.4, 1.34, 1.12, 0.62, 0.42, 0.34, 0.03); g.use(IN.dark); g.box(-1.4, 1.27, 1.3, 0.46, 0.16, 0.02); for (const x of [-1.52, -1.28]) tin(IN.dark, x, 1.36, 1.35, 0.03, 0.05); for (const x of [-1.6, -1.45, -1.3]) tin(IN.pale, x, 1.55, 1.12, 0.04, 0.1, 0.045);
    for (const [i, x] of [-0.86, -0.74, -0.62].entries()) tin(IN.pale, x, 1.1, 1.45, 0.034, 0.2 + i * 0.07, 0.044); g.use(IN.oak); g.box(1.35, 1.115, 1.32, 0.9, 0.03, 0.34); for (const [i, x] of [1.02, 1.18, 1.34, 1.5, 1.66].entries()) for (const z of [1.24, 1.4]) tin(i % 2 ? IN.tile : IN.weave, x, 1.13, z, 0.055, 0.05, 0.04); g.use(IN.bronze); g.box(1.35, 1.36, 1.32, 0.92, 0.015, 0.36); for (const s of [-1, 1]) for (const z of [1.15, 1.49]) g.box(1.35 + s * 0.45, 1.24, z, 0.012, 0.23, 0.012);
  } else { // magazines on the shelves with their covers to the front, papers in piles and sweets on the counter
    const cover = [IN.red, IN.pale, IN.navy, IN.gold, IN.pale, IN.green, IN.case2, IN.marble, IN.case1];
    for (const [r, v] of [1.2, 1.52, 1.84].entries()) for (let i = 0; i < 16; i++) { const u = 0.13 + i * 0.236, m = cover[(i * 5 + r * 4) % 9]!; g.use(m); slab(g, b, u, v, u + 0.2, v + 0.265, 0.1, 0.125, 'b'); g.use(m === IN.pale || m === IN.marble ? IN.dark : IN.pale); sheet(g, b, rect(u + 0.02, v + 0.2, u + 0.18, v + 0.245), [], 0.13); g.use(cover[(i * 2 + r) % 9]!); sheet(g, b, rect(u + 0.035, v + 0.04, u + 0.165, v + 0.17), [], 0.13); }
    for (const [i, x] of [-1.7, -1.3, -0.9].entries()) { const h = 0.07 + (i * 2 % 3) * 0.035; g.use(IN.pale); g.box(x, 1.1 + h / 2, 1.44, 0.31, h, 0.36); g.use(IN.dark); g.box(x, 1.102 + h, 1.33, 0.26, 0.004, 0.05, 'y'); g.use(cover[i * 2]!); g.box(x - 0.05, 1.102 + h, 1.48, 0.16, 0.004, 0.16, 'y'); }
    for (const [i, x] of [1.0, 1.24, 1.48, 1.72].entries()) { g.use(IN.oak); g.box(x, 1.14, 1.42, 0.22, 0.08, 0.3); for (let k = 0; k < 3; k++) { g.use(cover[(i * 3 + k) % 9]!); g.box(x, 1.2, 1.32 + k * 0.095, 0.18, 0.05, 0.07); } }
  }
  g.use(IN.oak); slab(g, f, 0, 2.12, 4.4, 2.55, 0, 0.4); for (const q of [Face.from(2.2, 1.3, 2.2, -1.3), Face.from(2.2, -1.3, -2.2, -1.3), Face.from(-2.2, -1.3, -2.2, 1.3)]) { const n = Math.round(q.len / 1.1), p = q.len / n; g.use(IN.band); slab(g, q, 0, 0, q.len, 0.12, 0, 0.03, 'b'); g.use(IN.oak); for (let i = 0; i < n; i++) for (const [v0, v1] of [[0.22, 0.95], [1.08, 2.38]] as const) { const a = i * p + 0.1, b = (i + 1) * p - 0.1; slab(g, q, a, v0, b, v0 + 0.07, 0, 0.025); slab(g, q, a, v1 - 0.07, b, v1, 0, 0.025); slab(g, q, a, v0 + 0.07, a + 0.07, v1 - 0.07, 0, 0.025, 'tb'); slab(g, q, b - 0.07, v0 + 0.07, b, v1 - 0.07, 0, 0.025, 'tb'); } } g.box(0, 2.53, 0, 4.56, 0.1, 2.76); letters(g, f, 'roman', word, 2.2, 2.2, 0.26, { center: true, d: 0.406, tol: 0.01, face: IN.amber, track: 0.08 }); return g; }
/** Leaves of the doors in a gate: three shut, two folded inwards. Clear glass is left out. */
function leaves(): Geo {
  const g = new Geo(), w = 1.24, h = 2.68; g.use(U.bronze); const leaf = (q: Face): void => { slab(g, q, 0.02, 0.02, 0.1, h, 0, 0.05); slab(g, q, w - 0.1, 0.02, w - 0.02, h, 0, 0.05); slab(g, q, 0.1, 0.02, w - 0.1, 0.26, 0, 0.05, 'lr'); slab(g, q, 0.1, h - 0.1, w - 0.1, h, 0, 0.05, 'lr'); slab(g, q, 0.1, 1, w - 0.1, 1.06, 0.02, 0.09); slab(g, q.back(0), 0.02, 0.02, w - 0.02, 0.26, 0, 0.004); };
  for (let k = -2; k <= 2; k++) { const x = k * w; if (k % 2 === 0) leaf(Face.from(x + w / 2, 0, x - w / 2, 0)); else { const s = k > 0 ? 1 : -1; leaf(s > 0 ? Face.from(x + w / 2 - 0.02, w, x + w / 2 - 0.02, 0) : Face.from(x - w / 2 + 0.02, 0, x - w / 2 + 0.02, w)); } g.box(x - w / 2, h / 2, 0, 0.07, h, 0.12, 'yY'); } g.box(2.5 * w, h / 2, 0, 0.07, h, 0.12, 'yY'); g.box(0, h + 0.05, 0, 5 * w + 0.07, 0.1, 0.14);
  // the ironwork of the arch as one sees it from the hall: the front has no backs
  const q = Face.from(-3.1, 0.07, 3.1, 0.07); g.use(U.verdigris); slab(g, q, 0, 2.86 - FLOOR, 6.2, 4.42 - FLOOR, -0.02, 0.1, 'lr'); slab(g, q, 0, 3.6 - FLOOR, 6.2, 3.72 - FLOOR, 0, 0.18, 'lr'); for (let i = 1; i < 11; i++) { const u = (i * 6.2) / 11, w2 = i === 3 || i === 8 ? 0.075 : 0.045; slab(g, q, u - w2, 4.35 - FLOOR, u + w2, 7.6 - FLOOR + Math.sqrt(Math.max(0, 3.1 ** 2 - (u - 3.1) ** 2)), -0.02, 0.05, 'tb'); } for (const v of [5.82, 7.02, 8.22, 9.4]) { const b = Math.sqrt(3.1 ** 2 - Math.max(0, v - 7.6) ** 2); slab(g, q, 3.1 - b, v - FLOOR - 0.075, 3.1 + b, v - FLOOR + 0.075, -0.02, 0.07, 'lr'); } return g;
}

export function hallPieces(): Piece[] {
  const far = 44;
  return [
    { id: 'union.hall.vault', lods: [vault(0), vault(1)], lodDist: [42], maxDist: 64, at: [-1.5, -0.5, 0.5, 1.5].map((k) => [k * (HX / 2), 0, 0, 0]) }, { id: 'union.hall.north', lods: [side(N(), false)], maxDist: far, at: [[0, 0, 0, 0]] }, { id: 'union.hall.south', lods: [side(S(), true)], maxDist: far, at: [[0, 0, 0, 0]] },
    { id: 'union.hall.end', lods: [end()], maxDist: 64, at: [[0, 0, 0, 0], [0, 0, 2 * ZC, Math.PI]] }, { id: 'union.hall.desk', lods: [desk(0), desk(1)], lodDist: [12], maxDist: far, at: [[0, FLOOR, -5.4, 0]] }, { id: 'union.hall.board', lods: [board(0), board(1)], lodDist: [26], maxDist: far, at: [[0, FLOOR, 2.4, 0]] },
    { id: 'union.hall.bench', lods: [bench(0), bench(1)], lodDist: [12], maxDist: far, at: BENCHES.map(([x, z]) => [x, FLOOR, z, 0]) }, { id: 'union.hall.chandelier', lods: [chandelier(0), chandelier(1)], lodDist: [22], maxDist: 50, at: [-30, -15, 0, 15, 30].map((x) => [x, 14.9, ZC, 0]) },
    { id: 'union.hall.coffee', lods: [kiosk('COFFEE')], maxDist: far, at: [[-20, FLOOR, -9.4, 0]] }, { id: 'union.hall.news', lods: [kiosk('NEWS · GIFTS')], maxDist: far, at: [[20, FLOOR, -9.4, 0]] }, 
    { id: 'union.gate.doors', lods: [leaves()], maxDist: 75, at: [-GATE, GATE].map((x) => [x, FLOOR - 0.02, PORCH + 1.05, 0]) }, { id: 'union.hall.flags', lods: [flags()], maxDist: far, at: [[0, 0, 0, 0]] }, { id: 'union.hall.rail', lods: [rail()], maxDist: far, at: [[0, 0, 0, 0]] },
  ];
}
/** Cap of the parapet round the ramps, its posts, hand rails and bands in the floor. */
function rail(): Geo {
  const g = new Geo(); g.use(IN.marble); g.box(0, FLOOR + 1.04, DOWN.z0 - 0.16, 2 * DOWN.x1 + 0.1, 0.1, 0.46); for (const x of [-DOWN.x1, DOWN.x1]) { g.bevelBox(x, FLOOR + 0.6, DOWN.z0 - 0.16, 0.6, 1.2, 0.6, 0.03); g.box(x, FLOOR + 1.24, DOWN.z0 - 0.16, 0.72, 0.1, 0.72); } g.use(L.brass); for (const s of [-1, 1]) for (const z of [DOWN.z0 + 0.1, DOWN.z1 - 0.1]) g.tube([[s * (DOWN.x1 - 0.2), downY(DOWN.x1 - 0.2) + 0.95, z], [s * DOWN.x0, DOWN.low + 0.95, z], ...(z < 10 ? [[0, DOWN.low + 0.95, z] as V3] : [])], 0.025, 7);
  const y = FLOOR + 0.005; g.use(IN.band); const q = (x0: number, z0: number, x1: number, z1: number): void => { g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]); }; q(-HX, ZN + 1.4, HX, ZN + 1.9); q(-HX, 7.2, HX, 7.7); for (let k = -4.5; k <= 4.5; k++) q(k * HIGH.pitch - 0.25, ZN + 1.9, k * HIGH.pitch + 0.25, 7.2); return g;
}
