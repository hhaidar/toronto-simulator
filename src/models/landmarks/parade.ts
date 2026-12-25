/**
 * Parade at Concord CityPlace (2012, Kohn Pedersen Fox with Page + Steele / IBI): a round and a square tower with balconies cut into their glass, and between them the
 * SkyBridge, a steel box of two high storeys raised overnight in June 2012. Trusses behind the glass on both long sides, an aluminium frame round each of them, black ends, five glass
 * openings in the floor, a terrace on top and after dark two blue lines along the glass and light in the residents' lounge.
 * Read off photographs (docs/credits/landmarks.md): balcony columns, storeys counted from the tops of the towers, the frame, 23 panes with an upright at every second one. The roof of the
 * bridge hangs level with the 13th balcony from the top of the round tower, its underside with the 16th. Five photographs put its top between 80.5 and 85.4 m, most at 82.6: good to about 2 m. Guessed: the rooms inside, the west side of the round tower.
 * The round tower keeps its ground floor in buildings.json (tools/data/parade.ts), because a restaurant is in it.
 */
import { Geo, type M4, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import type { RGB } from '../../shared/city-types.ts';
import type { Skin } from '../../shared/skin.ts';
import { FacadeStyle, rec, type BuildingRec } from './facade.ts';
import { beam, clean, lookFrom, rail, ringCircle, worldRing } from './kit.ts';
import { GL, L, M } from './mats.ts';
import { pane } from './panes.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

/** Middle of the bridge; its long sides run along x of the model, from the round tower (-x) to the square one. */
const OX = -1458.7, OZ = 342.63, YAW = 0.1087, C = Math.cos(YAW), S = Math.sin(YAW);
/** World to model. */ const HERE: M4 = [C, 0, S, 0, 0, 1, 0, 0, -S, 0, C, 0, -C * OX + S * OZ, 0, -S * OX - C * OZ, 1];
const HL = 21.88, HW = 4.125, Y0 = 73.3, Y1 = Y0 + 9.8;
/** Upper edge and lower edge of the glass, its joints, floor and ceilings. */ const G0 = Y0 + 1.2, G1 = Y0 + 8.3, J0 = Y0 + 4.45, J1 = Y0 + 5.05, FLOOR = Y0 + 1, BAND = [Y0 + 3.45, Y0 + 5] as const, CEIL = Y0 + 6.85;
const PANE = 1.63, SOUTH = [-18.95, 23] as const, NORTH = [-6.9, 14] as const;

const PALE = defineMaterial('lm.parade.pale', { color: [0.66, 0.8, 0.77], rough: 0.55 }), FLOORING = defineMaterial('lm.parade.floor', { color: [0.27, 0.19, 0.13], rough: 0.45, tex: 'wood_planks' }), SOFFIT = defineMaterial('lm.parade.soffit', { color: [0.66, 0.63, 0.585], rough: 0.6 }), JOINT = defineMaterial('lm.parade.joint', { color: [0.12, 0.125, 0.13], rough: 0.8 });
const BLUE = defineMaterial('lm.parade.blue', { color: [0.45, 0.55, 0.85], rough: 0.4, emissive: [0.03, 0.18, 1], emit: 8, channel: Emit.Night, noSnow: true });
const LOUNGE = defineMaterial('lm.parade.lounge', { color: [0.84, 0.8, 0.72], rough: 0.7, emissive: [1, 0.74, 0.46], emit: 3.4, channel: Emit.Interior, noSnow: true }), ROOM = defineMaterial('lm.parade.room', { color: [0.82, 0.77, 0.69], rough: 0.75, emissive: [1, 0.72, 0.44], emit: 1.3, channel: Emit.Interior, noSnow: true }), PORT = defineMaterial('lm.parade.port', { color: [0.07, 0.09, 0.1], rough: 0.05, glass: true, noSnow: true, emissive: [1, 0.8, 0.55], emit: 1.2, channel: Emit.Interior });
const GLAZE = pane({ size: [PANE, 3.25], joint: [0.018, 0.02], metal: [0.1, 0.13, 0.14], tint: [0.5, 0.82, 0.78], mirror: 0.17, clear: 0.66, tilt: 0.005, bulge: 0.004 });

// ---------------------------------------------------------------- the towers

const WALL: RGB = [138, 151, 151], TRIM: RGB = [112, 121, 123], GLASS: RGB = [90, 118, 140];
/** Grey-green panels and clear windows in columns; balconies only where the outline steps back. */
const skin = (walls: number[]): Skin => ({ bal: 'ring', walls, deep: 1.3, guard: 'clear', slab: 'tone', tone: [118, 124, 126], band: 0.4, share: 0.3, lay: 'columns', panel: 'wall', mull: 'normal', gloss: 3, crown: 'none', plant: 'none' });
const DEPTH = 1.25;
interface Plan { ring: number[]; backs: number[] }
const body = (p: Plan, y0: number, y1: number, seed: number, more: Partial<BuildingRec> = {}): BuildingRec => rec(p.ring, y0, y1, FacadeStyle.GlassCondo, { name: 'Parade', use: 1, wall: WALL, glass: GLASS, trim: TRIM, floorH: 2.9, groundH: 5, bayW: 2.45, balcony: 0.5, seed, tier: y0 > 1 ? 1 : 0, skin: skin(p.backs), ...more });

const CX = -1484.1, CZ = 331.1, R = 17.4;
/** What tools/data/parade.ts writes into buildings.json. `foot`: the round tower keeps its ground floor of 5 m and a storey, whose top is hidden inside the part from 7.935 m on. */
export const BRIDGE = { y0: Y0, y1: 83.1 } as const, ROUND = { x: CX, z: CZ, r: R, foot: 8.45 } as const;
/** Columns of balconies on the round tower, degrees from south over east to north; the last two are guessed. The first three slots on the south side run up through the storey of glass under the roof. */
const SLOTS: readonly (readonly [number, number])[] = [[-47, -35], [-15.5, -1], [1.2, 15.3], [40.5, 55.5], [73, 84.5], [101, 113], [128, 140], [160, 171], [197.5, 208.5], [228, 241], [270, 282]], HIGH = [0, 3, 4];
const at = (deg: number, r = R): [number, number] => { const a = (deg * Math.PI) / 180; return [CX + r * Math.sin(a), CZ + r * Math.cos(a)]; };
function round(slots: readonly (readonly [number, number])[]): Plan {
  const ring: number[] = [], backs: number[] = []; let from = slots[slots.length - 1]![1] - 360;
  for (const [a, b] of slots) { const n = Math.max(1, Math.round((a - from) / 8)); for (let i = 0; i < n; i++) ring.push(...at(from + ((a - from) * i) / n)); ring.push(...at(a)); backs.push(ring.length / 2); ring.push(...at(a, R - DEPTH), ...at(b, R - DEPTH)); from = b; }
  return { ring, backs };
}
const X0 = -1443.25, X1 = -1413.55, Z0 = 314.35, Z1 = 342.25;
/** The square tower: steps back on its west, south, east and north side, metres along each from its northern or western … end as one walks round it with the house on the left. */
function square(west: number[][], south: number[][], east: number[][], north: number[][]): Plan {
  const ring: number[] = [], backs: number[] = [], w = X1 - X0, d = Z1 - Z0; let cut = north[north.length - 1]![1]! >= w;
  for (const [x, z, ux, uz, len, steps] of [[X0, Z0, 0, 1, d, west], [X0, Z1, 1, 0, w, south], [X1, Z1, 0, -1, d, east], [X1, Z0, -1, 0, w, north]] as const) {
    const P = (u: number, k: number) => ring.push(x + ux * u + uz * k, z + uz * u - ux * k); if (!cut && steps[0]![0]! > 0) P(0, 0); cut = false;
    for (const [a, b] of steps as [number, number][]) { if (a > 0) P(a, 0); backs.push(ring.length / 2); P(a, DEPTH); P(b, DEPTH); if (b < len) P(b, 0); else cut = true; }
  }
  return { ring, backs };
}
const WS = [[13.95, 22.45]], ES = [[7.3, 16.7]];
/** At the height of the bridge the columns of balconies change places. */ const TURN = 74.31, STOREY = 2.935, CROWN = 5 + 40 * STOREY, CAP = 125.95, SHELF = 106.65;
const HIGH_UP = square(WS, [[2.9, 5.7], [9.7, 12.4], [18.6, 21.3], [25, 28.1]], ES, [[0, 2.6], [6.2, 8.9], [14.9, 18.1], [20.7, 23.5], [26.9, 29.7]]), LOW_DOWN = square(WS, [[2.9, 5.7], [12.9, 15.6], [16.2, 18.9], [25, 28.1]], ES, [[0, 2.6], [6.2, 8.9], [11.5, 14.9], [20.7, 23.5], [26.9, 29.7]]);
const TOP: Partial<BuildingRec> = { balcony: 0, use: 0, floorH: 3.8 };
const towers = (): BuildingRec[] => { const all = round(SLOTS), few = round(SLOTS.filter((_, i) => HIGH.includes(i))); return [
  body(all, 5 + STOREY, CROWN + 0.55, 23761, { floorH: STOREY }), body(all, CROWN + 0.55, CAP, 23762, { ...TOP, floorH: 3 }), body(few, CAP, 130.45, 23763, { ...TOP, floorH: 4 }),
  body(LOW_DOWN, 0, TURN, 28921), body(HIGH_UP, TURN, SHELF, 28922), body(HIGH_UP, SHELF, 114.2, 28923, TOP),
]; };

// ---------------------------------------------------------------- the bridge

/** Somebody standing or sitting in the lounge: seen from the park they are as high as a finger is wide. */
function guest(g: Geo, x: number, y: number, z: number, i: number, sits = false): void { const h = sits ? 0.45 : 0.86, c = [M.paintBlack, L.frameGreen, M.brickRed, L.frameWhite][i % 4]!; g.use(i % 3 ? M.paintBlack : L.slateRoof).ellipsoid([x, y + h / 2, z], [0.17, h / 2 + 0.05, 0.14], 7, 5); g.use(c).ellipsoid([x, y + h + 0.27, z], [0.23, 0.36, 0.15], 8, 5); g.use(M.sandstone).ellipsoid([x, y + h + 0.77, z], [0.1, 0.13, 0.11], 7, 5); }

function bridge(near: boolean): Geo {
  const g = new Geo(), q = (x0: number, x1: number, y0: number, y1: number, z: number, south: boolean) => (south ? g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]) : g.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]));
  // the body behind the frames: roof, underside, ends
  const IN = 0.6, zi = HW - IN; g.use(SOFFIT).box(0, Y0 + 0.15, 0, 2 * HL, 0.3, 2 * HW, 'YxXzZ'); g.use(M.concrete).box(0, Y1 - 0.45, 0, 2 * HL - 0.1, 0.3, 2 * HW - 0.1); g.use(JOINT).box(0, FLOOR - 0.36, 0, 2 * HL - 0.1, 0.7, 2 * zi, 'Yy'); g.use(FLOORING).quad([-HL, FLOOR, zi], [HL, FLOOR, zi], [HL, FLOOR, -zi], [-HL, FLOOR, -zi]);
  for (const s of [1, -1]) {
    const south = s > 0, [gx, n] = south ? SOUTH : NORTH, ge = gx + n * PANE, x1 = south ? HL : 17.5, x0 = south ? -HL : -12.4, zo = s * HW, za = s * zi, side = 0.78;
    // aluminium frame: bands above and below, posts at the ends, its inner faces
    g.use(L.panelGrey); q(x0, x1, Y1 - 1, Y1, zo, south); q(x0, x1, Y0, Y0 + 0.88, zo, south); if (south) { q(x0, x0 + side, Y0 + 0.88, Y1 - 1, zo, true); q(x1 - side, x1, Y0 + 0.88, Y1 - 1, zo, true); }
    const ia = south ? x0 + side : x0, ib = south ? x1 - side : x1, ya = Y0 + 0.88, yb = Y1 - 1; const inner = (a: V3, b: V3, c: V3, d: V3) => (south ? g.quad(a, b, c, d) : g.quad(b, a, d, c));
    inner([ia, ya, zo], [ib, ya, zo], [ib, ya, za], [ia, ya, za]); inner([ia, yb, za], [ib, yb, za], [ib, yb, zo], [ia, yb, zo]); if (south) { inner([ia, ya, zo], [ia, ya, za], [ia, yb, za], [ia, yb, zo]); inner([ib, ya, za], [ib, ya, zo], [ib, yb, zo], [ib, yb, za]); }
    if (south) for (const [x, k] of [[-HL, -1], [HL, 1]] as const) { const a: V3 = [x, Y0, k > 0 ? HW : 0], b: V3 = [x, Y0, k > 0 ? 0 : HW]; g.quad(a, b, [b[0], Y1, b[2]], [a[0], Y1, a[2]]); }
    // black panels round the glass
    g.use(GL.dark); q(ia, gx, ya, yb, za, south); q(ge, ib, ya, yb, za, south); q(gx, ge, G1, yb, za, south); q(gx, ge, ya, G0, za, south);
    // two blue lines
    g.use(BLUE); for (const y of [G0 - 0.16, G1 + 0.05]) q(gx, ge, y, y + 0.11, za + s * 0.03, south);
    if (near) { g.use(JOINT); for (let i = 0, m = Math.round((x1 - x0) / PANE); i <= m; i++) { const x = x0 + ((x1 - x0) * i) / m; for (const [a, b] of [[Y1 - 1, Y1], [Y0, Y0 + 0.88]] as const) q(x - 0.012, x + 0.012, a, b, zo + s * 0.006, south); } }
    // truss: chords, uprights at every second pane, diagonals that meet in the middle chord
    const zt = s * (zi - 0.55), N = Math.floor(n / 2), top = CEIL + 0.75, mid = Y0 + 4.7, low = FLOOR; g.use(PALE); const bar = (xa: number, y0: number, xb: number, y1: number, w: number) => (near ? beam(g, [xa, y0, zt], [xb, y1, zt], w, w, [0, 0, 1], false) : q(xa, xb, y0, y1, zt, south));
    for (let i = 0; i <= N; i++) { const x = gx + 2 * PANE * i; if (near) g.box(x, (low + top) / 2, zt, 0.34, top - low, 0.34, 'yY'); else q(x - 0.17, x + 0.17, low, top, zt, south);
      if (i === N) break; const xb = x + 2 * PANE, up = i % 2 === 0, [ha, hb] = up ? [mid, top] : [top, mid], [la, lb] = up ? [mid, low] : [low, mid];
      if (near) { bar(x + 0.1, ha, xb - 0.1, hb, 0.3); bar(x + 0.1, la, xb - 0.1, lb, 0.26); } else for (const [a, b, w] of [[ha, hb, 0.2], [la, lb, 0.17]] as const) { const p: [V3, V3, V3, V3] = [[x, a - w, zt], [xb, b - w, zt], [xb, b + w, zt], [x, a + w, zt]]; if (south) g.quad(...p); else g.quad(p[1], p[0], p[3], p[2]); } }
    // edge of the middle floor and of the ceiling
    const zb = s * (zi - 0.95); for (const [a, b] of [BAND, [CEIL, G1 + 0.2]] as const) q(-HL, south ? HL : 16, a, b, zb, south);
    // the parapet from behind
    g.use(L.panelGrey).box((x0 + x1) / 2, Y1 - 0.15, s * (HW - 0.2), x1 - x0, 0.3, 0.4, south ? 'yZ' : 'yz');
  }
  // middle floor, lit ceiling of the lounge, ceiling above, rooms of the two suites
  const zc = zi - 0.95; g.use(LOUNGE); g.quad([-HL, BAND[0], -zc], [HL, BAND[0], -zc], [HL, BAND[0], zc], [-HL, BAND[0], zc]); g.use(FLOORING).quad([-HL, BAND[1], zc], [HL, BAND[1], zc], [HL, BAND[1], -zc], [-HL, BAND[1], -zc]); g.use(LOUNGE).quad([-HL, CEIL, -zc], [HL, CEIL, -zc], [HL, CEIL, zc], [-HL, CEIL, zc]);
  g.use(ROOM); for (const [a, b] of [[-15, -8.6], [-7.2, 0.9], [1.1, 6.6], [8, 15.4]] as const) g.box((a + b) / 2, (BAND[1] + CEIL) / 2, 0.2, b - a, CEIL - BAND[1], 0.16, 'yY'); g.box(1, (BAND[1] + CEIL) / 2, 0, 0.16, CEIL - BAND[1], 2 * zc, 'yY');
  // the lounge: a bar in the middle, long sofas, tables for pool
  g.use(ROOM).box(-1.5, (FLOOR + BAND[0]) / 2, -0.6, 7.5, BAND[0] - FLOOR, 0.5, 'yY'); g.use(M.wood).box(-1.5, FLOOR + 0.55, 0.75, 6, 1.1, 0.6, 'y'); g.box(12.5, (FLOOR + BAND[0]) / 2, -0.4, 4.5, BAND[0] - FLOOR, 0.4, 'yY');
  if (near) {
    for (const [x, z] of [[-7.6, 1.2], [7.4, 1.3], [7.8, -1.6]] as const) { g.use(M.wood).box(x, FLOOR + 0.72, z, 2.6, 0.2, 1.45); g.use(L.frameGreen).box(x, FLOOR + 0.83, z, 2.3, 0.04, 1.15, 'y'); g.use(M.paintBlack); for (const i of [-1, 1]) for (const k of [-1, 1]) g.box(x + i * 1.1, FLOOR + 0.31, z + k * 0.55, 0.12, 0.62, 0.12, 'yY'); }
    g.use(L.slateRoof); for (const [x, z] of [[3.6, 2.3], [-11.5, 2.2], [4.2, -2.2], [-3.5, -2.3], [16.6, 2.5]] as const) { g.box(x, FLOOR + 0.24, z, 2.2, 0.42, 0.8, 'y'); g.box(x, FLOOR + 0.6, z - Math.sign(z) * 0.36, 2.2, 0.5, 0.18, 'y'); }
    [[-9.3, 1.9], [-6, 2.2], [-2.6, 1.7], [0.4, 1.8], [5.7, 1.8], [9.3, 1], [8.9, -2.1], [-1.2, -2.2], [13.8, 1.8]].forEach(([x, z], i) => guest(g, x!, FLOOR, z!, i)); guest(g, 3.2, FLOOR, 2.3, 1, true); guest(g, -11.9, FLOOR, 2.2, 2, true); guest(g, -8, BAND[1], -1.9, 3); guest(g, 10.2, BAND[1], 1.7, 5);
    // joints of the underside and its five openings
    g.use(JOINT); const y = Y0 - 0.006, u = (x0: number, x1: number, z0: number, z1: number) => g.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]); for (let i = 1, n = Math.round((2 * HL) / PANE); i < n; i++) { const x = -HL + (2 * HL * i) / n; u(x - 0.012, x + 0.012, -HW, HW); } for (let i = 1; i < 6; i++) { const z = -HW + (2 * HW * i) / 6; u(-HL, HL, z - 0.012, z + 0.012); }
  }
  for (const x of [15, 11.7, 8.3, -4.9, -8.3]) { g.use(PORT).quad([x - 0.72, Y0 - 0.014, -2.55], [x + 0.72, Y0 - 0.014, -2.55], [x + 0.72, Y0 - 0.014, -1.55], [x - 0.72, Y0 - 0.014, -1.55]); if (near) { g.use(JOINT); for (const [cx, cz, sx, sz] of [[x, -2.58, 1.56, 0.06], [x, -1.52, 1.56, 0.06], [x - 0.75, -2.05, 0.06, 1], [x + 0.75, -2.05, 0.06, 1]] as const) g.box(cx, Y0 - 0.02, cz, sx, 0.04, sz, 'Y'); } }
  // the wall of the round tower inside the bridge, and that of the square one behind the glass
  { const o = [C * (CX - OX) - S * (CZ - OZ), S * (CX - OX) + C * (CZ - OZ)] as const, n = near ? 10 : 4, r = R + 0.12; g.use(L.panelWhite); for (let i = 0; i < n; i++) { const [p, t] = [i, i + 1].map((k) => { const a = 1.448 + ((0.52 - 1.448) * k) / n; return [o[0] + r * Math.cos(a), o[1] + r * Math.sin(a)] as const; }) as [readonly [number, number], readonly [number, number]]; g.quad([p[0], FLOOR, p[1]], [t[0], FLOOR, t[1]], [t[0], G1 + 0.2, t[1]], [p[0], G1 + 0.2, p[1]]); } q(15.2, HL, FLOOR, G1 + 0.2, 1.42, true); g.quad([15.7, FLOOR, -zi], [15.2, FLOOR, 1.42], [15.2, G1 + 0.2, 1.42], [15.7, G1 + 0.2, -zi]); }
  // terrace: glass guard, plants in boxes, deck chairs, the arm of the window cleaners
  const Yt = Y1 - 0.3; g.use(M.wood).box(2.5, Yt + 0.02, 0, 22, 0.1, 5.4, 'y'); for (const s of [1, -1]) { const path: V3[] = [[s > 0 ? -20.5 : -11.5, Y1, s * (HW - 0.45)], [s > 0 ? 15 : 15.6, Y1, s * (HW - 0.45)]]; if (near) rail(g, s > 0 ? path : path.reverse(), 0.95, { every: PANE, glass: GL.rail, metal: L.alu }); else { g.use(GL.rail); const [a, b] = path as [V3, V3]; g.quad2([a[0], Y1, a[2]], [b[0], Y1, b[2]], [b[0], Y1 + 0.95, b[2]], [a[0], Y1 + 0.95, a[2]]); } }
  [[-7.4, -2.6], [-3, -2.7], [2.2, -2.6], [7.6, -2.7], [12.6, -2.6], [-9.6, 2.7], [5.2, 2.7], [11, 2.7]].forEach(([x, z], i) => { g.use(L.frameDark).box(x!, Yt + 0.35, z!, 1.7, 0.7, 0.6, 'y'); g.use(M.grass); for (let k = 0; k < (near ? 3 : 1); k++) g.ellipsoid([x! + (near ? (k - 1) * 0.5 : 0), Yt + 0.95 + 0.12 * ((i + k) % 3), z!], [near ? 0.36 : 0.8, 0.42, 0.34], near ? 7 : 5, near ? 5 : 3); });
  if (near) { g.use(L.frameWhite); for (const [x, z] of [[-5, 0.8], [-3.7, 0.8], [0.6, 0.6], [1.9, 0.6], [9, 0.9]] as const) { g.box(x, Yt + 0.3, z, 0.6, 0.08, 1.3); beam(g, [x, Yt + 0.32, z - 0.62], [x, Yt + 0.85, z - 1.05], 0.6, 0.07); } }
  g.use(L.frameWhite).cylinder([0.8, Yt, 3], [0.8, Y1 + 2.7, 3], 0.09, 0.07, near ? 10 : 5); beam(g, [0.8, Y1 + 2.65, 3], [-0.35, Y1 + 3.1, 3.2], 0.13, 0.13);
  return g;
}

/** What the towers have besides their walls: slabs along the tops, blank panels under the bridge, white fronts of the balconies on the west side. In world coordinates. */
function trims(near: boolean): Geo {
  const g = new Geo(), n = near ? 48 : 20; g.use(L.panelGrey).extrude(ringCircle(CX, CZ, R + 0.14, n), 130.35, 130.9, { bottom: true, holes: [[...ringCircle(CX, CZ, R - 1.9, n)].reduce<number[]>((o, _, i, a) => (i % 2 ? o : [a[i]!, a[i + 1]!, ...o]), [])] });
  g.extrude([X0 - 0.4, Z0 - 0.4, X0 - 0.4, Z1 + 0.4, X1 + 0.4, Z1 + 0.4, X1 + 0.4, Z0 - 0.4], 114.1, 114.65, { bottom: true, holes: [[X0 + 2, Z0 + 2, X1 - 2, Z0 + 2, X1 - 2, Z1 - 2, X0 + 2, Z1 - 2]] });
  // blank panels one storey high below the bridge
  const m = near ? 12 : 5, r = R + 0.07; for (let i = 0; i < m; i++) { const [a, b] = [i, i + 1].map((k) => at(15.6 + ((72.6 - 15.6) * k) / m, r)) as [[number, number], [number, number]]; g.quad([a[0], Y0 - 2.3, a[1]], [b[0], Y0 - 2.3, b[1]], [b[0], Y0 + 0.1, b[1]], [a[0], Y0 + 0.1, a[1]]); }
  g.quad([X0 - 0.07, Y0 - 2.3, 336.9], [X0 - 0.07, Y0 - 2.3, Z1 + 0.07], [X0 - 0.07, Y0 + 0.1, Z1 + 0.07], [X0 - 0.07, Y0 + 0.1, 336.9]); g.quad([X0 - 0.07, Y0 - 2.3, Z1 + 0.07], [X0 + 2.8, Y0 - 2.3, Z1 + 0.07], [X0 + 2.8, Y0 + 0.1, Z1 + 0.07], [X0 - 0.07, Y0 + 0.1, Z1 + 0.07]);
  g.use(L.panelWhite); for (let k = 9; k < 35; k++) { if (k === 24) continue; const y = k < 24 ? 5 + (k * (TURN - 5.55)) / 24 : TURN + ((k - 24) * (SHELF - TURN - 0.55)) / 11; if (near) g.box(X0 - 0.12, y + 0.4, 332.4, 0.1, 1.2, 6.4); else g.quad([X0 - 0.17, y - 0.2, 329.2], [X0 - 0.17, y - 0.2, 335.6], [X0 - 0.17, y + 1, 335.6], [X0 - 0.17, y + 1, 329.2]); }
  return g;
}

function build(): LandmarkBuild {
  const make = (near: boolean): Geo => clean(bridge(near).append(trims(near), HERE)), panes = new Geo().use(GLAZE);
  for (const s of [1, -1]) { const [gx, n] = s > 0 ? SOUTH : NORTH, x1 = gx + n * PANE, z = s * (HW - 0.6); [G0, J0, J1].forEach((y, i) => { const t = [J0, J1, G1][i]!; if (s > 0) panes.quad([gx, y, z], [x1, y, z], [x1, t, z], [gx, t, z], [[0, i], [n, i], [n, i + 1], [0, i + 1]]); else panes.quad([x1, y, z], [gx, y, z], [gx, t, z], [x1, t, z], [[0, i], [n, i], [n, i + 1], [0, i + 1]]); }); }
  const lights: PropLight[] = [-10, 2.6, 11].map((x) => ({ pos: [x, BAND[0] - 0.15, 1.4] as V3, color: [1, 0.78, 0.5] as V3, intensity: 60, range: 10, dir: [0, -1, 0.1] as V3, cone: 1.2 }));
  return { geo: make(true), far: make(false), panes, buildings: towers(), solid: [], lights, aloft: true };
}

const place = worldRing(OX, OZ, YAW);
export const parade: LandmarkDef = {
  id: 'parade', name: 'Parade and the SkyBridge', blurb: 'A round and a square tower of 2012, joined high above the street by a bridge with rooms in it', x: OX, z: OZ, yaw: YAW,
  // the bridge as the map has it, the square tower, and the round one above its foot, whose middle lies five metres further south
  clear: [place([-14.5, -4, -14.5, 5, 13, 5, 13, -4]), [-1438, 317, -1438, 338, -1418, 338, -1418, 317], [CX - 1.5, CZ - 1.5, CX - 1.5, CZ + 1.5, CX + 1.5, CZ + 1.5, CX + 1.5, CZ - 1.5]], view: lookFrom(-1474, 428, -1458.7, 342.6), build,
};
