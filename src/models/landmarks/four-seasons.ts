/**
 * Four Seasons Centre for the Performing Arts, 145 Queen Street West: the opera house of 2006 by Diamond Schmitt. Dark brick on three
 * sides, stepped up over hall and fly tower, and towards University Avenue the City Room: four storeys of foyer behind low-iron glass that
 * hangs from the roof on thin steel rods. Its floors, stairs, slatted walls and visitors are drawn by the hall program (halls.ts).
 */
import { Geo, rng, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { beam, clean, Face, lerp, lookFrom, rect, sheet, shift, slab, sweep, text } from './kit.ts';
import { banner, bill, block, DARK as COPE, leaves, pane, ROOF, row, STEEL, type Ink } from './playhouse.ts';
import { letters } from './letters.ts';
import { L } from './mats.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -250, OZ = -495, R = (...r: number[]): number[] => shift(r, -OX, -OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ);
const BRICK = defineMaterial('lm.fsc.brick', { color: [0.215, 0.18, 0.168], rough: 0.8, tex: 'brick_dark' }), LINE = defineMaterial('lm.fsc.joint', { color: [0.075, 0.065, 0.06], rough: 0.9 }), WALLS = { wall: BRICK, seam: LINE };
const SLAB = defineMaterial('lm.fsc.slab', { color: [0.78, 0.785, 0.78], rough: 0.45 }), FIR = defineMaterial('lm.fsc.soffit', { color: [0.5, 0.34, 0.21], rough: 0.6, tex: 'wood_planks' }), SPOT = defineMaterial('lm.fsc.spot', { color: [0.9, 0.88, 0.82], rough: 0.4, emissive: [1, 0.85, 0.64], emit: 10, channel: Emit.Night, noSnow: true });

/** Glass corner points of the City Room and of the hall along Queen Street; heights from the City's survey. */
const W = -281.15, E = -269.05, N = -514.25, S = -462.25, QN = -528, QE = -225.5, ROOM = 17.2, QUEEN = 12.9, FLOOR = 0.15;

function cityRoom(g: Geo, hi: boolean): void {
  const west = F(W, N, W - 0.05, S), north = F(E, N, W, N), south = F(W - 0.05, S, E, S + 0.05), queen = F(QE, QN + 0.25, E, QN), door = F(E, QN, E, N);
  pane(g, west, 'fourSeasons', 0, FLOOR, west.len, ROOM); pane(g, north, 'fourSeasons', 0, FLOOR, north.len, ROOM); pane(g, south, 'fourSeasons', 0, FLOOR, south.len, ROOM); pane(g, queen, 'fourSeasonsQueen', 0, FLOOR, queen.len, QUEEN - 0.3); pane(g, door, 'fourSeasonsDoor', 0, FLOOR, door.len, QUEEN - 0.3);
  // stone kerb under the glass, steel edge over it; the roof everything hangs from
  g.use(M.granite); const foot = R(E, QN, E, N, W, N, W - 0.05, S, E, S + 0.05), kerb = R(QE, QN + 0.25, E, QN); sweep(g, [...kerb, ...foot.slice(2)], false, [[0.05, 0.08], [0.05, FLOOR + 0.02], [0, FLOOR + 0.02]]); const o = 0.95, roof = R(W - o, N - o, W - o, S + 0.4, E + 0.6, S + 0.4, E + 0.6, N - o);
  g.use(SLAB); sweep(g, roof, true, [[0, ROOM + 0.02], [0, ROOM + 0.42], [-0.35, ROOM + 0.46]]); g.use(ROOF); g.cap(roof, ROOM + 0.44); g.use(FIR); g.cap(roof, ROOM + 0.02, false); g.use(SLAB); sweep(g, kerb, false, [[0.006, QUEEN - 0.32], [0.3, QUEEN - 0.32], [0.3, QUEEN], [-0.3, QUEEN]]); sweep(g, R(E, QN, E, N), false, [[0.006, QUEEN - 0.32], [0.3, QUEEN - 0.32], [0.3, QUEEN], [-0.3, QUEEN]]); if (!hi) return;
  // steel pads where four panes meet
  g.use(STEEL); for (const [f, w, h, top] of [[west, 2.6, 4.15, ROOM], [north, 2.42, 4.15, ROOM], [south, 2.42, 4.15, ROOM], [queen, 2.55, 4.15, QUEEN], [door, 2.31, 4.15, QUEEN]] as [Face, number, number, number][]) for (let u = w; u < f.len - 0.5; u += w) for (let v = FLOOR + h; v < top - 0.6; v += h) slab(g, f, u - 0.07, v - 0.07, u + 0.07, v + 0.07, 0, 0.035);
  for (const [x, z] of [[W, N], [W - 0.05, S], [E, QN]] as const) { const p = P(x, 0, z); g.box(p[0], x === E ? QUEEN / 2 : ROOM / 2, p[2], 0.07, x === E ? QUEEN : ROOM, 0.07, 'yY'); }
  leaves(g, door, 1.6, 4); leaves(g, door, 6.4, 4); leaves(g, door, 11.55, 2); leaves(g, queen, queen.len - 8.2, 4); leaves(g, queen, 6, 2); leaves(g, west, 41.8, 2);
  // canopy over the doors at the corner, hung from the wall on four rods
  const a = 0.9, b = door.len - 0.5, y = 3.55, D = 2.6; g.use(SLAB); slab(g, door, a, y, b, y + 0.2, 0, D, ''); g.use(SPOT); for (let i = 0; i < 6; i++) { const u = lerp(a, b, (i + 0.5) / 6); g.quad(door.p(u - 0.09, y - 0.006, 1.2), door.p(u + 0.09, y - 0.006, 1.2), door.p(u + 0.09, y - 0.006, 1.38), door.p(u - 0.09, y - 0.006, 1.38)); }
  g.use(COPE); for (const u of [a + 0.6, lerp(a, b, 0.36), lerp(a, b, 0.64), b - 0.6]) { beam(g, door.p(u, y + 0.2, D - 0.35), door.p(u, y + 2.5, 0.03), 0.045, 0.045, [0, 1, 0], false); slab(g, door, u - 0.09, y + 2.36, u + 0.09, y + 2.64, 0, 0.05); }
  const edge = door.sub(0, door.len, 0, D - 0.12); letters(g, edge, 'roman', 'FOUR SEASONS CENTRE', (a + b) / 2, y + 0.24, 0.66, { center: true, depth: 0.06, d: 0.03, face: L.letterWhite, side: COPE, tol: 0.022, track: 0.05 });
  letters(g, queen, 'roman', 'FOUR SEASONS CENTRE FOR THE PERFORMING ARTS', queen.len / 2, QUEEN - 0.27, 0.21, { center: true, d: 0.312, face: COPE, tol: 0.03, track: 0.14 }); text(g, door, 'OSGOODE STATION', 12.55, 2.83, 0.16, { center: true, face: L.letterWhite, d: 0.1, weight: 0.15 });
}

/** Outline of the auditorium, from the map. */
const DRUM = [-222.7, -501.3, -225.5, -501.4, -231.4, -503.2, -238.8, -504.4, -245.6, -505, -252.6, -504.8, -256.2, -504.2, -258.7, -502.9, -260.5, -500.4, -262.2, -495.9, -262.9, -489.2, -262.4, -484.2, -261, -478.3, -259.1, -475.2, -255.6, -473.3, -250, -472.5, -241.4, -472.7, -232.9, -473.5, -225.6, -475.2, -222.7, -475.3];
const QH = [E, QN, E, -509, QE, -509, QE, QN + 0.25], NE = [QE, -525.9, QE, -509, -204.3, -509, -204.3, -525.7], EAST = [-204.3, -525.7, -204.3, -461.8, -188.9, -461.5, -188.9, -492.1, -177.4, -492.1, -177.4, -525.5], MAIN = [E, -509, E, -462.2, -261.6, -462.1, -261.5, -468.4, -222.8, -468.2, -222.8, -509], FLY = [-222.8, -509, -222.8, -468.2, -204.6, -468.1, -204.3, -509], SOUTH = [-261.5, -468.4, -261.6, -462.1, -204.6, -461.8, -204.6, -468.1], YARD = [-188.9, -492.1, -188.9, -461.5, -177.4, -461.5, -177.4, -492.1];

function build(hi: boolean): Geo {
  const g = new Geo(); cityRoom(g, hi);
  const box = (ring: number[], y0: number, y1: number, seed: number, skip: number[] = [], open = {}): void => block(g, hi, R(...ring), y0, y1, WALLS, { skip, seed, open });
  box(QH, 0.1, QUEEN, 1, [0, 1, 3]); box(NE, 0.1, 16.7, 3, [1]); box(MAIN, 0.1, 22.8, 4, [0, 5]); box(DRUM, 22, 28.3, 5); box(FLY, 12, 38, 6); g.use(BRICK); for (const f of [F(E, -509, E, -462.2), F(-222.8, -509, E, -509)]) sheet(g, f, rect(0, 12, f.len, 22.8));
  // Richmond Street: dressing-room windows; York Street and the yard: long strips
  box(SOUTH, 0.1, 16.7, 7, [0, 3], { 1: [4.7, 8.6, 12.5].flatMap((v) => row(15, 1.5, v, 1.7, 1.5, 55)) }); box(EAST, 0.1, QUEEN, 8, [0], { 1: row(4, 1.5, 8.6, 1.7, 0, 15.4), 2: row(3, 7.6, 8.4, 1.5, 0, 30.6), 4: [4.3, 8.4].flatMap((v) => row(3, 8.6, v, 1.5, 0, 33.4)), 5: row(2, 9.4, 8.4, 1.5, 1.5, 25.4) });
  const yard = R(-188.9, -461.5, -177.4, -461.5, -177.4, -492.1); g.use(BRICK); for (const [i, f] of [F(-188.9, -461.5, -177.4, -461.5), F(-177.4, -461.5, -177.4, -492.1)].entries()) { const gate: [number, number][] = i ? [[11, 19]] : []; let u = 0; for (const [p, q] of [...gate, [f.len, f.len] as [number, number]]) { if (p > u) { g.use(BRICK); slab(g, f, u, 0.1, p, 3.3, -0.3, 0, 't'); slab(g, f.back(-0.3), f.len - p, 0.1, f.len - u, 3.3, -0.01, 0, 'lrtb'); } u = q; } }
  g.use(COPE); sweep(g, yard.slice(0, 4), false, [[0.04, 3.3], [0.04, 3.4], [-0.34, 3.4], [-0.34, 3.3]]); for (const [p, q] of [[0, 11], [19, 30.6]] as const) { const f = F(-177.4, -461.5, -177.4, -492.1); slab(g, f, p, 3.3, q, 3.4, -0.34, 0.04, ''); } g.use(M.concrete); g.cap(R(...YARD), 0.12);
  if (!hi) return clean(g);
  const queen = F(-204.3, -525.7, QE, -525.9), qe = F(-177.4, -525.5, -204.3, -525.7), york = F(-177.4, -492.1, -177.4, -525.5), rich = F(-261.6, -462.1, -204.6, -461.8), dock = F(-188.9, -461.5, -188.9, -492.1), gate = F(-177.4, -461.5, -177.4, -492.1);
  banner(g, queen, 2.2, 5.2, 3.2, 9.6, 'red', 'paper', 'paper', ['CANADIAN', 'OPERA', 'COMPANY'], 0.36, 'SEASON 26-27'); banner(g, queen, 8.9, 5.2, 3.2, 9.6, 'ink', 'ochre', 'paper', ['THE NATIONAL', 'BALLET', 'OF CANADA'], 0.28, 'SEASON 26-27'); banner(g, queen, 15.6, 5.2, 3.2, 9.6, 'plum', 'ochre', 'paper', ['OPERA', 'AND', 'DANCE'], 0.4, 'SEASON 26-27');
  // lit show cases at eye level on both sides of the brick front
  const shows: [Face, number, Ink, Ink, string[]][] = [[queen, 2.6, 'sea', 'ochre', ['SWAN', 'LAKE']], [queen, 5.6, 'red', 'ink', ['CARMEN']], [queen, 8.6, 'ochre', 'red', ['THE MAGIC', 'FLUTE']], [queen, 11.6, 'ink', 'paper', ['GISELLE']], [queen, 14.6, 'plum', 'red', ['LA', 'BOHEME']], [queen, 17.6, 'paper', 'sea', ['THE', 'NUTCRACKER']], [qe, 3, 'red', 'ochre', ['TOSCA']], [qe, 6, 'sea', 'paper', ['FREE', 'CONCERTS']], [qe, 9, 'ink', 'red', ['DON', 'GIOVANNI']]];
  for (const [f, u, field, moon, t] of shows) bill(g, f, u, 0.95, field, moon, t);
  // back of the house: stage door, exits, loading doors
  const exit = (f: Face, u: number, n = 2): void => { g.use(COPE); slab(g, f, u - 0.08, 0.1, u + n + 0.08, 2.4, 0, 0.05, 'b'); g.use(M.steelDark); for (let i = 0; i < n; i++) sheet(g, f, rect(u + i + 0.03, 0.16, u + i + 0.97, 2.32), [], 0.058); g.use(STEEL); for (let i = 0; i < n; i++) slab(g, f, u + i + (i % 2 ? 0.12 : 0.68), 1.05, u + i + (i % 2 ? 0.32 : 0.88), 1.09, 0.058, 0.12, ''); };
  exit(rich, 9); exit(rich, 30); exit(rich, 46); exit(qe, 14); exit(york, 24, 1); g.use(SLAB); slab(g, york, 23.4, 2.75, 25.6, 2.87, 0, 1.2, ''); text(g, york, 'STAGE DOOR', 24.5, 2.98, 0.24, { center: true, face: L.letterWhite, d: 0.03, weight: 0.15 }); g.use(STEEL); for (const u of [23.6, 25.4]) beam(g, york.p(u, 2.87, 1.05), york.p(u, 3.75, 0.02), 0.03, 0.03, [0, 1, 0], false);
  for (const u of [3, 9.5, 16]) { g.use(COPE); slab(g, dock, u - 0.12, 0.1, u + 4.52, 4.95, 0, 0.08, 'b'); g.use(M.galvanised); for (let i = 0; i < 12; i++) slab(g, dock, u, 0.12 + i * 0.4, u + 4.4, 0.12 + i * 0.4 + 0.385, 0.08, 0.105, 'lr'); g.use(M.rubber); for (const q of [u + 0.3, u + 3.8]) slab(g, dock, q, 0.3, q + 0.3, 1.1, 0.105, 0.24); } text(g, dock, 'RECEIVING', 12, 5.25, 0.4, { center: true, face: L.letterWhite, d: 0.02 });
  { const q = gate.sub(11, 19); g.use(M.steelDark); for (const v of [0.35, 1.6, 2.9]) slab(g, q, 0.04, v, q.len - 0.04, v + 0.08, -0.18, -0.1, ''); for (let i = 0; i <= 40; i++) { const u = lerp(0.06, q.len - 0.06, i / 40); g.box(...q.p(u, 1.65, -0.14), 0.035, 2.9, 0.035, 'yY'); } }
  // machinery on the roofs
  const rnd = rng(145); g.use(M.galvanised); for (const [x, z, y, w, h, d] of [[-240, -516, QUEEN - 0.6, 5, 1.8, 2.6], [-231, -515, QUEEN - 0.6, 3.2, 1.5, 2.2], [-197, -515, QUEEN - 0.6, 6, 2, 3], [-196, -480, QUEEN - 0.6, 4, 1.7, 2.4], [-214, -517, 16.1, 4.4, 1.9, 2.6], [-240, -465.2, 16.1, 6, 1.5, 2], [-213.5, -499, 37.4, 4, 1.4, 3], [-213.5, -478, 37.4, 3, 1.2, 2.4]] as const) { const p = P(x, y + h / 2, z); g.box(p[0], p[1], p[2], w, h, d, 'y'); g.cylinder([p[0] - w * 0.2, y + h, p[2]], [p[0] - w * 0.2, y + h + 0.3 + rnd() * 0.2, p[2]], 0.5, 0.5, 10, 'top'); }
  return clean(g);
}

export const fourSeasons: LandmarkDef = {
  id: 'four-seasons', name: 'Four Seasons Centre', blurb: 'Home of the Canadian Opera Company and the National Ballet of Canada since 2006. The hall itself stands on rubber pads, so that the subway under the avenue cannot be heard.', x: OX, z: OZ, yaw: 0,
  clear: [[-275, -497, -275, -494, -272, -494, -272, -497], [-253, -519.5, -253, -489, -250, -489, -250, -519.5], [-238.5, -490, -238.5, -462, -232.5, -462, -232.5, -490], [-216.5, -518.5, -216.5, -485.5, -213.5, -485.5, -213.5, -518.5], [-192.5, -492, -192.5, -477, -184, -477, -184, -492]], view: lookFrom(-296, -540, -274, -505),
  build() {
    const lights: PropLight[] = [-508, -495, -482, -469].map((z) => ({ pos: P(W - 0.35, 6.2, z), color: [1, 0.84, 0.62], intensity: 46, range: 17, dir: [-0.45, -0.9, 0], cone: 1.25 }));
    lights.push({ pos: P(-271, 3.4, -524.5), color: [1, 0.86, 0.66], intensity: 20, range: 11, dir: [0, -1, 0], cone: 1.35 }, { pos: P(-271, 3.4, -518), color: [1, 0.86, 0.66], intensity: 20, range: 11, dir: [0, -1, 0], cone: 1.35 }); for (const x of [-258, -240]) lights.push({ pos: P(x, 5.4, QN - 0.4), color: [1, 0.84, 0.62], intensity: 26, range: 13, dir: [0, -0.92, -0.4], cone: 1.25 }); for (const x of [-220.5, -209.5]) lights.push({ pos: P(x, 4.2, -528.2), color: [1, 0.92, 0.8], intensity: 60, range: 14, dir: [0, 0.86, 0.5], cone: 0.95 });
    return { geo: build(true), far: build(false), lights, solid: [[E, QN, E, N, W, N, W - 0.05, S, -188.9, -461.5, -177.4, -461.5, -177.4, -525.5, QE, -525.9, QE, QN + 0.25]] };
  },
};
