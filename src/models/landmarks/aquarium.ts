/**
 * Ripley's Aquarium of Canada, 2013: a low box at the foot of the CN Tower under a folded shell of white and grey metal panels that lifts its
 * corner over the entrance. The model keeps to the corners of the City's survey. A broad flight of steps leads to the doors, a ramp runs along
 * the west side up to the walkway over the railway. On the white roof, for the people up in the tower: two sharks, the flag and the name.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { AQUARIUM_BEDS, AQ_UP } from './beds.ts';
import { Facet, clip, drop, field, fill, flight, glaze, panels, plate, run } from './facet.ts';
import { Face, beam, ccw, clean, doors, lerp, lookFrom, rail, rect, sheet, slab, v3 } from './kit.ts';
import { Plane, letters, lettersWidth, type Sheet } from './letters.ts';
import { Emit, GL, L, M } from './mats.ts';
import { hall } from './halls.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -545, OZ = 363;
/** Corner in world x and z, height as surveyed above the street. */
const at = (x: number, y: number, z: number): V3 => [x - OX, y + AQ_UP, z - OZ];
const flat = (...p: [number, number][]): number[] => p.flatMap(([x, z]) => [x - OX, z - OZ]);

const metal = (n: string, c: [number, number, number], m = 0.25, r = 0.42) => defineMaterial(`lm.aq.${n}`, { color: c, rough: r, metal: m });
const SKIN = [metal('white', [0.87, 0.875, 0.87], 0.1), metal('pale', [0.75, 0.765, 0.775]), metal('mid', [0.58, 0.605, 0.625]), metal('dark', [0.38, 0.405, 0.43]), metal('deep', [0.22, 0.245, 0.27])] as const;
const TRIM = metal('trim', [0.7, 0.715, 0.725], 0.4), BACK = metal('back', [0.1, 0.11, 0.12], 0, 0.8), SOFFIT = metal('soffit', [0.56, 0.58, 0.6], 0.1, 0.55), SEAM = metal('seam', [0.2, 0.215, 0.23], 0.2, 0.6);
const MEMBRANE = defineMaterial('lm.aq.roof', { color: [0.84, 0.845, 0.84], rough: 0.7 }), SCALE = [0.62, 0.56, 0.5].map((k, i) => defineMaterial(`lm.aq.scale${i}`, { color: [k, k * 1.01, k * 1.03], rough: 0.75 }));
const RED = defineMaterial('lm.aq.red', { color: [0.7, 0.045, 0.07], rough: 0.5 }), NAVY = defineMaterial('lm.aq.navy', { color: [0.04, 0.06, 0.17], rough: 0.5 });
const PAVER = defineMaterial('lm.aq.paver', { color: [0.56, 0.55, 0.53], rough: 0.88, tex: 'pavers_granite' }), RISER = defineMaterial('lm.aq.riser', { color: [0.52, 0.51, 0.495], rough: 0.9 }), WALL = defineMaterial('lm.aq.concrete', { color: [0.57, 0.565, 0.55], rough: 0.88, tex: 'concrete_wall' }), COPING = defineMaterial('lm.aq.coping', { color: [0.7, 0.69, 0.67], rough: 0.8, tex: 'concrete' });
/** Hall behind the doors: dark blue, polished floor, water that glows from above, lamps like jellyfish. */
const HALL = defineMaterial('lm.aq.hall', { color: [0.09, 0.15, 0.27], rough: 0.7, noSnow: true, emissive: [0.06, 0.2, 0.62], emit: 0.55, channel: Emit.Always }), CEIL = defineMaterial('lm.aq.ceiling', { color: [0.045, 0.06, 0.1], rough: 0.8, noSnow: true, emissive: [0.03, 0.08, 0.3], emit: 0.4, channel: Emit.Always }), FLOOR = defineMaterial('lm.aq.floor', { color: [0.3, 0.32, 0.35], rough: 0.2, noSnow: true });
const DEPTHS = [[0.5, 0.9, 1, 3.2], [0.2, 0.68, 1, 2.6], [0.09, 0.5, 0.95, 2.1], [0.045, 0.34, 0.82, 1.7], [0.025, 0.21, 0.62, 1.4], [0.015, 0.12, 0.42, 1.2]] as const, SEA = Array.from({ length: 16 }, (_, i) => { const t = i / 3.0001, a = DEPTHS[Math.floor(t)]!, b = DEPTHS[Math.floor(t) + 1]!, k = t % 1; return [0, 1, 2, 3].map((j) => lerp(a[j]!, b[j]!, k)) as [number, number, number, number]; }).map(([r, g, b, e], i) => defineMaterial(`lm.aq.sea${i}`, { color: [0.02, 0.05, 0.08], rough: 0.1, emissive: [r, g, b], emit: e, channel: Emit.Always, noSnow: true }));
const REEF = defineMaterial('lm.aq.reef', { color: [0.02, 0.035, 0.06], rough: 0.9, noSnow: true }), SILVER = defineMaterial('lm.aq.silver', { color: [0.72, 0.77, 0.82], rough: 0.25, metal: 0.7, noSnow: true }), GOLDFISH = defineMaterial('lm.aq.gold', { color: [0.9, 0.55, 0.08], rough: 0.5, emissive: [1, 0.6, 0.12], emit: 0.8, channel: Emit.Always, noSnow: true });
const JELLY = ([[0.95, 0.4, 0.9], [0.45, 0.6, 1], [0.3, 0.95, 0.95]] as const).map((c, i) => defineMaterial(`lm.aq.jelly${i}`, { color: [0.6, 0.6, 0.65], rough: 0.4, emissive: [c[0], c[1], c[2]], emit: 2.4, channel: Emit.Always, noSnow: true })), DESK = defineMaterial('lm.aq.desk', { color: [0.86, 0.87, 0.88], rough: 0.35, noSnow: true, emissive: [0.55, 0.75, 1], emit: 0.5, channel: Emit.Always }), GLOW = defineMaterial('lm.aq.glow', { color: [0.8, 0.85, 0.9], rough: 0.4, emissive: [0.7, 0.9, 1], emit: 3, channel: Emit.Always, noSnow: true });
/** Smaller rooms behind the other windows are lit like the tanks. */
const DEEP = defineMaterial('lm.aq.glass', { color: [0.035, 0.085, 0.12], rough: 0.045, glass: true, noSnow: true, emissive: [0.2, 0.56, 1], emit: 1.15, channel: Emit.Interior });
const BODY = [defineMaterial('lm.aq.shark.back', { color: [0.25, 0.315, 0.38], rough: 0.4, coat: 0.35 }), defineMaterial('lm.aq.shark.side', { color: [0.42, 0.48, 0.54], rough: 0.4, coat: 0.35 }), defineMaterial('lm.aq.shark.belly', { color: [0.84, 0.86, 0.87], rough: 0.4, coat: 0.35 })] as const, GUM = defineMaterial('lm.aq.shark.mouth', { color: [0.2, 0.045, 0.05], rough: 0.6 });

// ---- corners of the shell
const A = at(-569.4, 11.23, 330.13), B = at(-550.37, 12.04, 330.13), C = at(-531.82, 12.83, 330.06), C2 = at(-531.8, 12.83, 333.9), E = at(-511.74, 12.83, 333.82), F = at(-502.13, 12.83, 344.15), E2 = at(-500.91, 13.14, 362.65);
const H = at(-505.29, 11.39, 396.76), I = at(-561.28, 12.33, 395.38), J = at(-563.38, 12.73, 387.4), K = at(-571.83, 14.97, 378.16), LL = at(-581.82, 11.87, 367.22), MM = at(-585.89, 11.62, 365.04), P = at(-582.88, 5.98, 352.99);
const N2 = at(-574.1, 16.19, 398.8), N3 = at(-590.88, 15.71, 399.51), N4 = at(-600.99, 13.75, 379.57), N5 = at(-590.88, 14.22, 368.79), S3 = at(-589.28, 14.27, 399.38), S4 = at(-599.87, 12.22, 378.48), S5 = at(-589.21, 9.65, 367.29), S6 = at(-570.24, 12.43, 398.48);
const Q1 = at(-546.56, 8.07, 398.14), Q2 = at(-563.33, 5.7, 397.89), Q3 = at(-512.4, 8.07, 398.64), Q4 = at(-504.48, 8.03, 396.55), Q5 = at(-504.81, 9.38, 396.63), R1 = at(-500.59, 8.6, 367.87), R2 = at(-500.49, 7.26, 369.41), F8 = at(-502.13, 8.6, 344.15);
const LEG = [at(-582.88, 5.98, 352.99), at(-583.05, 1.4, 355.94), at(-584.96, 1.1, 361.4), S5], INNER = [at(-582.1, 5.93, 353.65), at(-582.26, 1.4, 356.58), at(-584.11, 1.1, 361.61), at(-588.24, 9.59, 367.47)];
const GA = at(-584.16, 13.51, 397.61), GB = at(-595.58, 11.63, 377.18), GC = at(-583.8, 9.31, 368.3), Ga = at(-580.88, 2.75, 397.6), Gb = at(-592.8, 2.75, 377.23), Gc = at(-584.76, 2.75, 370.8), GD = at(-570.05, 12.21, 397.58);
const A7 = at(-569.4, 7.2, 330.13), WB = at(-578.9, 5.85, 354.9), W8 = at(-583.35, 9.2, 366.47);
/** Point of the south front, whose line is not quite square to the grid. */
const front = (x: number, y: number, back = 0): V3 => at(x, y, 397.89 + (x + 563.33) * 0.01473 - back);
/** The slanting strip that carries the south front down to the terrace, and its underside. */
const strip = (x: number) => 1.71 + (x + 549.19) * 0.1413;

type Kind = 'skin' | 'top' | 'wall' | 'soffit' | 'name';
interface Piece { c: V3[]; to: V3; kind: Kind; /** Convex pieces if the outline is not. */ parts?: V3[][] }
const SHELL: Piece[] = [
  { c: [A, MM, P], to: [-1, 0.4, -0.5], kind: 'skin' }, { c: [A, P, A7], to: [-1, 0, -0.5], kind: 'skin' }, { c: [MM, N5, P], to: [0, 1, 0], kind: 'skin' }, { c: [N5, P, LEG[1]!, LEG[2]!, S5], to: [-1, 0, -0.4], kind: 'skin' }, { c: [LL, MM, N5, K], to: [0, 1, 0], kind: 'top' },
  { c: [N4, N5, S5, S4], to: [-1, 0, -0.7], kind: 'skin' }, { c: [N4, S4, S3, N3], to: [-1, 0, 0.5], kind: 'name' }, { c: [N3, S3, S6, N2], to: [0, 0, 1], kind: 'skin' }, { c: [Q1, N2, S6, Q2], to: [0, 0, 1], kind: 'skin' },
  { c: [Q1, N2, K, J, I], to: [0, 1, 0], kind: 'top' }, { c: [I, Q1, Q3, H], to: [0, 0.6, 1], kind: 'top' }, { c: [H, Q3, front(-512.4, 6.91), Q4, Q5], to: [0.2, 0, 1], kind: 'skin' }, { c: [E2, H, Q5, R1], to: [1, 0.3, 0], kind: 'top' }, { c: [R1, Q5, Q4, R2], to: [1, 0, 0], kind: 'skin' }, { c: [F, E2, R1, R2, F8], to: [1, 0, 0], kind: 'wall' },
  { c: [front(-563.33, 5.7), front(-520.95, 5.7), front(-512.4, 6.91), front(-512.4, 8.07), front(-546.56, 8.07)], to: [0, 0, 1], kind: 'skin' }, { c: [front(-534.87, 5.7), front(-534.76, 4.91), front(-534.76, 3.75), front(-520.95, 5.7)], to: [0, 0, 1], kind: 'skin' }, { c: [front(-534.76, 4.91), front(-548.73, 2.93), front(-550.1, 1.9), front(-549.19, 1.71), front(-534.76, 3.75)], to: [0, 0, 1], kind: 'skin' },
  // what shows from below
  { c: [A7, P, WB], to: [0, -1, 0], kind: 'soffit' }, { c: [WB, INNER[0]!, INNER[3]!, W8], to: [0, -1, 0], kind: 'soffit' }, { c: [P, INNER[0]!, WB], to: [0, -1, 0], kind: 'soffit' }, { c: [S5, S4, GB, GC], to: [0, -1, 0], kind: 'soffit' }, { c: [S4, S3, GA, GB], to: [0, -1, 0], kind: 'soffit' }, { c: [S3, S6, GD, GA], to: [0, -1, 0], kind: 'soffit' }, { c: [S5, GC, W8, INNER[3]!], to: [0, -1, 0], kind: 'soffit' },
  { c: [front(-563.33, 5.7), front(-534.87, 5.7), at(-526.2, 5.7, 396.9), at(-535.7, 5.7, 394.05), at(-560.4, 5.7, 394.05), at(-560.4, 5.7, 397.6)], to: [0, -1, 0], kind: 'soffit' },
  // the leg beside the ramp: inner face and its two edges
  { c: INNER, to: [1, 0.2, 0.4], kind: 'skin' }, { c: [P, INNER[0]!, INNER[1]!, LEG[1]!], to: [0, 0, -1], kind: 'skin' }, { c: [S5, LEG[2]!, INNER[2]!, INNER[3]!], to: [0, 0, 1], kind: 'skin' },
];
const under = (x: number, z: number): V3 => at(x, strip(x), z);
const STRIP_SOFFIT: V3[] = [under(-549.19, 398.1), under(-512.4, 398.64), under(-504.48, 396.55), under(-505.3, 394.6), under(-521.8, 397.95), under(-526.3, 396.9), under(-549.1, 396.95)], EAST_SOFFIT: V3[] = [F8, R2, Q4, at(-505.3, 7.9, 394.6), at(-502.6, 7.5, 380.3), at(-502, 7, 365.6)];

/** Upright walls: foot line, height of foot and head at both ends (surveyed heights). */
interface Wall { a: V2; b: V2; foot: [number, number]; head: [number, number] }
const w = (ax: number, az: number, bx: number, bz: number, foot: [number, number], head: [number, number]): Wall => ({ a: [ax, az], b: [bx, bz], foot, head });
const WALLS: Wall[] = [
  w(-531.82, 330.1, -569.4, 330.13, [5.2, 3.2], [12.83, 11.23]), w(-569.4, 330.13, -578.9, 354.9, [3.1, 1.7], [7.2, 5.85]), w(-578.9, 354.9, -583.35, 366.47, [1.7, 1.3], [5.85, 9.2]), w(-580.88, 397.6, -570.03, 397.58, [2.6, 2.6], [13.2, 12.21]), w(-560.4, 397.6, -560.4, 394.1, [2.6, 2.6], [5.75, 5.75]),
  w(-502.6, 380.3, -502, 365.6, [-0.3, -0.3], [7.5, 7]), w(-502, 365.6, -502.13, 344.15, [-0.3, -0.3], [7.05, 8.65]), w(-502.13, 344.15, -511.74, 333.82, [-0.3, -0.3], [12.83, 12.83]), w(-511.74, 333.85, -531.8, 333.9, [7.9, 7.9], [12.83, 12.83]), w(-531.8, 333.9, -531.82, 330.1, [7.9, 7.9], [12.83, 12.83]),
];
const face = (q: Wall): Face => Face.from(q.a[0] - OX, q.a[1] - OZ, q.b[0] - OX, q.b[1] - OZ, AQ_UP), shape = (q: Wall, f: Face): V2[] => [[0, q.foot[0]], [f.len, q.foot[1]], [f.len, q.head[1]], [0, q.head[0]]];
const asFacet = (f: Face, l: V2[]): Facet => new Facet(l.map(([u, v]) => f.p(u, v)), f.n, f.p(0, 0));

/** Terrace in front of the doors: line of the upper step, landing, lowest riser; from north to south. */
const STEP = { top: [at(-597, 2.81, 379.6), at(-595.2, 2.81, 392), at(-591.4, 2.81, 402)], mid: [at(-599.2, 1.37, 380.1), at(-597.8, 1.37, 392.4), at(-593.9, 1.37, 402)], lip: [at(-599.7, 1.37, 380.2), at(-599.3, 1.37, 392.8), at(-595.6, 1.37, 402)], foot: [at(-601.9, -0.05, 380.6), at(-601.7, -0.05, 393.4), at(-598.1, -0.05, 402)] };
const NORTH_EDGE = [at(-586.8, 2.81, 368.8), at(-588.2, 2.81, 370), at(-590.6, 2.81, 372), at(-592.9, 2.81, 374), at(-595.4, 2.81, 376.2), at(-597.2, 2.81, 379.4)];
const SOUTH_EDGE = [at(-591.4, 2.81, 402), at(-557, 2.81, 402), at(-551.3, 1.1, 402), at(-532.1, 1.1, 402), at(-530.3, -0.05, 402)];
/** Outer edge of ramp and walkway from the plaza to the slope below the tower, and the walls around the northern terrace. */
const RAMP_EDGE = [at(-573.6, 3.5, 322.1), at(-575.1, 3.5, 325.1), at(-593.9, 1.2, 366.9), at(-608.9, 0.52, 379.4), at(-608.9, 0, 391)];
const NORTH_WALL = [at(-490.9, 7.2, 304.95), at(-493.2, 7.2, 304.6), at(-505.5, 6.8, 301.9), at(-508.6, 6.8, 301.15), at(-525.1, 1.9, 297.6), at(-546.4, 1.95, 294.7), at(-546.8, 5.4, 298)], WEST_WALL = [at(-551.1, 5.4, 303), at(-553.2, 5.4, 306.5), at(-555.2, 2.9, 312.7), at(-563.1, 0.45, 312.8), at(-569.7, 0.5, 317.7), at(-573.6, 3.5, 322.1)];
const YARD_EDGE = [at(-532, 5.5, 320), at(-507.1, 6.75, 319.95), at(-504.8, 6.9, 320.4), at(-504.8, 6.85, 312.75), at(-498.4, 7.2, 315.8), at(-493.1, 7.2, 318.3), at(-490.9, 7.2, 318.3)];
/** Where the walkway turns onto the bridge to the tower: edge above the slope. */
const LANDING = [at(-546, 5.4, 304.96), at(-546.8, 5.4, 298)];
const PAVING: V3[][] = [
  // ramp
  [at(-608.9, 0, 391), at(-601.75, 0, 391), at(-601.95, 0.5, 380.4), at(-608.9, 0.52, 379.4)], [at(-608.9, 0.52, 379.4), at(-601.95, 0.5, 380.4), at(-597.2, 0.75, 379.4), at(-586.8, 1.3, 368.8), at(-593.9, 1.2, 366.9)], [at(-593.9, 1.2, 366.9), at(-586.8, 1.3, 368.8), at(-583, 1.75, 359.6), at(-588.2, 1.9, 354.2)], [at(-588.2, 1.9, 354.2), at(-583, 1.75, 359.6), at(-578.4, 1.95, 353.6), at(-569, 3.4, 330), at(-568.3, 3.5, 328.1), at(-575.1, 3.5, 325.1)],
  // walkway along the north wall, landing before the SkyWalk, branch to the tower
  [at(-575.1, 3.5, 325.1), at(-568.3, 3.5, 328.1), at(-568.3, 3.5, 322), at(-573.6, 3.5, 322.1)], [at(-568.3, 3.5, 322), at(-568.3, 3.5, 330.2), at(-548.2, 4.7, 330.2), at(-548.2, 4.7, 321.9)], [at(-548.2, 4.7, 321.8), at(-548.2, 4.7, 330.2), at(-539.4, 5.2, 330.2), at(-532, 5.55, 330.2), at(-532, 5.5, 320), at(-533.6, 5.4, 319.6)], [at(-548.2, 4.7, 321.8), at(-533.6, 5.4, 319.6), at(-537.1, 5.4, 314.3)],
  [at(-537.1, 5.4, 314.3), at(-533.6, 5.4, 319.6), at(-536.5, 5.4, 308.6), at(-551.1, 5.4, 303), at(-553.2, 5.4, 306.5), at(-538.7, 5.4, 311.9)], [at(-536.5, 5.4, 308.6), at(-533.6, 5.4, 319.6), at(-519.8, 6.1, 316), at(-524.6, 6, 309.1), at(-533.3, 5.5, 309.9)], [at(-533.6, 5.4, 319.6), at(-532, 5.5, 320), at(-507.1, 6.75, 319.95), at(-519.8, 6.1, 316)], [at(-524.6, 6, 309.1), at(-519.8, 6.1, 316), at(-506, 6.8, 312.3), at(-508.4, 6.8, 303)],
  [at(-519.8, 6.1, 316), at(-507.1, 6.75, 319.95), at(-504.8, 6.9, 320.4), at(-504.8, 6.85, 312.75), at(-506, 6.8, 312.3)], [at(-508.4, 6.8, 303), at(-506, 6.8, 312.3), at(-498.4, 7.2, 315.8), at(-493.2, 7.2, 304.6), at(-505.5, 6.8, 301.9), at(-508.6, 6.8, 301.15)], [at(-498.4, 7.2, 315.8), at(-493.1, 7.2, 318.3), at(-490.9, 7.2, 318.3), at(-490.9, 7.2, 304.95), at(-493.2, 7.2, 304.6)],
  [at(-551.1, 5.4, 303), at(-546, 5.4, 304.96), at(-546.8, 5.4, 298)],
  // terrace before the doors, landing of its steps, way out beside the shop
  [at(-597.2, 2.81, 379.4), at(-597, 2.81, 379.6), at(-595.2, 2.81, 392), at(-591.4, 2.81, 402), at(-557, 2.81, 402), at(-557, 2.81, 394), at(-560.4, 2.81, 394), at(-560.4, 2.81, 397.6), at(-580.9, 2.81, 397.6), at(-592.8, 2.81, 377.23), at(-584.76, 2.81, 370.8), at(-584, 2.81, 370.4), at(-586.8, 2.81, 368.8), at(-588.2, 2.81, 370), at(-590.6, 2.81, 372), at(-592.9, 2.81, 374), at(-595.4, 2.81, 376.2)],
  [STEP.mid[0]!, STEP.lip[0]!, STEP.lip[1]!, STEP.lip[2]!, STEP.mid[2]!, STEP.mid[1]!], [at(-557, 2.81, 394), at(-557, 2.81, 397.2), at(-548.4, 2.1, 397.2), at(-548.4, 2.1, 394)], [at(-548.4, 2.1, 394), at(-548.4, 2.1, 397.2), at(-537.7, 1.4, 397.2), at(-537.7, 1.4, 394)], [at(-537.7, 1.4, 394), at(-537.7, 1.4, 397.2), at(-532.1, 1.1, 397.2), at(-532.1, 1.1, 394.9), at(-535.8, 1.4, 394)], [at(-551.3, 1.1, 397.2), at(-551.3, 1.1, 402), at(-532.1, 1.1, 402), at(-532.1, 1.1, 397.2)],
];

/** Mosaic: mostly white, greys in between, a few nearly black. */
const mosaic = (r: number): number => SKIN[r < 0.46 ? 0 : r < 0.7 ? 1 : r < 0.88 ? 2 : r < 0.965 ? 3 : 4]!, bright = (r: number): number => SKIN[r < 0.72 ? 0 : r < 0.95 ? 1 : 2]!, plain = (r: number): number => SKIN[r < 0.2 ? 0 : r < 0.72 ? 1 : 2]!, night = (r: number): number => SKIN[r < 0.8 ? 4 : 3]!;

function shell(g: Geo, hi: boolean): void {
  SHELL.forEach((q, i) => {
    const f = new Facet(q.c, q.to); if (!hi || q.kind === 'soffit') { g.use(q.kind === 'soffit' ? SOFFIT : q.kind === 'top' ? SKIN[0] : q.kind === 'name' ? SKIN[4] : SKIN[1]); fill(g, f); if (hi && q.kind === 'soffit') { g.use(SEAM); const us = f.pts.map((p) => p[0]), vs = f.pts.map((p) => p[1]), v0 = Math.min(...vs), v1 = Math.max(...vs); for (let u = Math.ceil(Math.min(...us) / 2.4) * 2.4; u < Math.max(...us); u += 2.4) { const l = clip([[u - 0.012, v0], [u + 0.012, v0], [u + 0.012, v1], [u - 0.012, v1]], f.pts); if (l.length > 2) fill(g, f, l, 0.006); } } return; }
    g.use(BACK); fill(g, f); const wall = q.kind === 'wall'; panels(g, f, { w: wall ? 1.15 : 2.1, h: wall ? 3.1 : q.kind === 'top' ? 1.5 : 1.05, stagger: wall ? 0 : 0.5, jitter: wall ? 0 : 0.75, seed: 40 + i, mat: wall ? plain : q.kind === 'top' ? bright : q.kind === 'name' ? night : mosaic });
  });
  g.use(SOFFIT); field(g, STRIP_SOFFIT, [], true); field(g, EAST_SOFFIT, [], true); fill(g, new Facet([GD, at(-563.33, 5.7, 397.6), Q2, S6], [1, 0.6, 0])); fill(g, new Facet([GD, at(-563.33, 5.7, 397.6), Q2, S6], [-1, -0.6, 0]));
  // the strip is a beam a metre thick: its back and its upper side
  g.use(SKIN[1]); fill(g, new Facet([front(-534.76, 5.69, 1.25), front(-534.76, 4.91, 1.25), front(-548.73, 2.93, 1.25), front(-550.1, 1.9, 1.25), front(-549.19, 1.71, 1.25), front(-526.3, 4.94, 1.25), front(-526.3, 5.69, 1.25)], [0, 0, -1])); fill(g, new Facet([front(-534.76, 4.91), front(-548.73, 2.93), front(-548.73, 2.93, 1.25), front(-534.76, 4.91, 1.25)], [0, 1, 0])); fill(g, new Facet([front(-548.73, 2.93), front(-550.1, 1.9), front(-550.1, 1.9, 1.25), front(-548.73, 2.93, 1.25)], [-1, 0.4, 0])); fill(g, new Facet([front(-550.1, 1.9), front(-549.19, 1.71), front(-549.19, 1.71, 1.25), front(-550.1, 1.9, 1.25)], [-1, -1, 0])); fill(g, new Facet([front(-534.87, 5.7), front(-534.76, 4.91), front(-534.76, 4.91, 1.25), front(-534.87, 5.7, 1.25)], [-1, 0, 0]));
  if (hi) { // folded metal along every ridge
    g.use(TRIM); const t = 0.13; for (const [a, b] of [[A, MM], [MM, P], [A, P], [A, A7], [A7, P], [MM, N5], [N5, P], [P, LEG[1]!], [LEG[2]!, S5], [N5, S5], [N4, N5], [N4, S4], [S4, S5], [N3, N4], [N3, S3], [S3, S4], [N2, N3], [S3, S6], [N2, Q1], [S6, Q2], [N2, K], [Q1, Q3], [Q1, I], [H, Q3], [I, H], [H, Q5], [Q5, Q4], [Q3, front(-512.4, 6.91)], [front(-512.4, 6.91), Q4], [front(-512.4, 6.91), front(-549.19, 1.71)], [front(-549.19, 1.71), front(-550.1, 1.9)], [front(-550.1, 1.9), front(-548.73, 2.93)], [front(-548.73, 2.93), front(-534.76, 4.91)], [front(-534.76, 4.91), front(-534.87, 5.7)], [Q2, front(-534.87, 5.7)], [E2, H], [E2, R1], [R1, Q5], [R1, R2], [R2, Q4], [F, E2], [F8, R2], [F, F8], [C, B], [B, A], [C2, C], [E, C2], [F, E], [K, LL], [K, J], [J, I], [LL, MM], [K, N5]] as [V3, V3][]) beam(g, a, b, t, t, [0, 1, 0], true);
  }
}

function walls(g: Geo, hi: boolean): void {
  WALLS.forEach((q, i) => {
    const f = face(q), l = shape(q, f), t = asFacet(f, l); if (!hi) { g.use(SKIN[1]); fill(g, t); return; }
    g.use(BACK); fill(g, t); panels(g, t, { w: 1.15, h: 3.1, stagger: 0, jitter: 0, seed: 90 + i, mat: plain });
  });
  { const q = new Facet([at(-583.35, 1.2, 366.47), at(-584.76, 1.2, 370.8), Gc, GC, W8], [-1, 0, -0.3]); g.use(SKIN[1]); fill(g, q); }
  // south wall under the raised corner: it follows the edge of the shell
  { const f = Face.from(-580.88 - OX, 397.6 - OZ, -560.4 - OX, 397.6 - OZ, AQ_UP), l: V2[] = [[10.85, 2.6], [20.48, 2.6], [20.48, 5.7], [17.55, 5.7], [10.85, 12.21]], t = asFacet(f, l), s: V2[] = [[0, 2.6], [0, 13.23], [-3.28, 13.51]], side = asFacet(f, [[0, 2.6], [0, 13.23], [-3.28, 13.51]]); g.use(hi ? BACK : SKIN[1]); fill(g, t); fill(g, side); if (hi) { const o = { w: 1.15, h: 3.1, stagger: 0, jitter: 0, seed: 93, mat: plain }; panels(g, t, o, [[[10.85, 2.6], [20.48, 2.6], [20.48, 5.7], [10.85, 5.7]], [[10.85, 5.7], [17.55, 5.7], [10.85, 12.21]]]); panels(g, side, o, [[s[0]!, s[1]!, s[2]!]]); } }
  // leaning glass over the doors, open to the hall behind it
  const main = new Facet([GA, GB, Gb, Ga], [-1, 0, 0.6], Gb), side = new Facet([GB, GC, Gc, Gb], [-1, 0, -1], Gb);
  if (hi) for (const f of [main, side]) glaze(g, f, { bar: L.alu, du: 1.68, dv: 2.35, t: 0.07, v0: 0.05 });
  g.use(TRIM); beam(g, GB, Gb, 0.2, 0.2, [0, 0, 1], false); beam(g, GA, Ga, 0.2, 0.2, [0, 0, 1], false); beam(g, GC, Gc, 0.2, 0.2, [0, 0, 1], false);
  // the two recesses of the south front: shop and way out behind the strip, café corner under it
  const pane = (ax: number, az: number, bx: number, bz: number, foot: [number, number], base: [number, number], head: [number, number], glass: number, n: number) => {
    const f = Face.from(ax - OX, az - OZ, bx - OX, bz - OZ, AQ_UP); g.use(WALL); fill(g, asFacet(f, [[0, foot[0]], [f.len, foot[1]], [f.len, base[1]], [0, base[0]]]), undefined, 0.06); g.quad(f.p(0, base[0], 0.06), f.p(f.len, base[1], 0.06), f.p(f.len, base[1], -0.02), f.p(0, base[0], -0.02));
    const q = asFacet(f, [[0, base[0]], [f.len, base[1]], [f.len, head[1]], [0, head[0]]]); if (hi) glaze(g, q, { glass, bar: L.frameDark, du: f.len / n, dv: 2.4, t: 0.07, v0: 2.3 }); else { g.use(glass); fill(g, q); } return f;
  };
  pane(-560.4, 394.1, -535.7, 394.1, [2.6, 1.2], [3, 1.6], [5.7, 5.7], hall('aquariumFront'), 14); pane(-535.7, 394.1, -521.8, 397.95, [-0.3, -0.3], [1.5, 1.5], [5.7, 5.7], DEEP, 8); pane(-521.8, 397.95, -505.3, 394.6, [-0.3, -0.3], [1.5, 4], [strip(-521.8), strip(-505.3)], DEEP, 9); pane(-505.3, 394.6, -502.6, 380.3, [-0.3, -0.3], [4, 4], [7.9, 7.5], GL.dim, 8);
  if (hi) { const d = Face.from(-551.6 - OX, 394.1 - OZ, -547.2 - OX, 394.1 - OZ, 2.33 + AQ_UP); g.use(WALL); doors(g, d.sub(0, d.len, 0, 0.1), 0, d.len, 2.6, 4, { frame: L.alu, glass: hall('aquariumFront'), pull: M.steel }); }
  // windows in the wall beside the ramp
  const west = face(WALLS[1]!); for (let k = 0; k < 5; k++) { const u = 2.4 + k * 4.7, q = asFacet(west, [[u, 3.95 - k * 0.24], [u + 3.2, 3.95 - k * 0.24 - 0.16], [u + 3.6, 5.95 - k * 0.24], [u + 0.4, 6.2 - k * 0.24]]); if (hi) { g.use(TRIM); plate(g, q, q.pts, 0.02, 0.1); const s = asFacet(west, [[u + 0.12, 4.06 - k * 0.24], [u + 3.12, 3.92 - k * 0.24], [u + 3.44, 5.85 - k * 0.24], [u + 0.45, 6.08 - k * 0.24]]); g.use(DEEP); fill(g, s, undefined, 0.106); } else { g.use(DEEP); fill(g, q, undefined, 0.05); } }
  // yard side: roller doors for the lorries, a door beside them
  const yard = face(WALLS[6]!); for (const u of [3.2, 8.4]) { g.use(SKIN[3]); slab(g, yard, u, 0, u + 3.6, 4.1, 0, 0.07); if (hi) { g.use(SEAM); for (let v = 0.3; v < 4; v += 0.3) sheet(g, yard, rect(u + 0.1, v, u + 3.5, v + 0.02), [], 0.075); g.use(TRIM); slab(g, yard, u - 0.15, -0.2, u, 4.25, 0, 0.12); slab(g, yard, u + 3.6, -0.2, u + 3.75, 4.25, 0, 0.12); slab(g, yard, u - 0.15, 4.1, u + 3.75, 4.35, 0, 0.14); } }
  if (hi) { g.use(SKIN[4]); slab(g, yard, 14.4, 0, 15.5, 2.2, 0, 0.06); g.use(M.steel); slab(g, yard, 15.3, 1, 15.36, 1.15, 0.06, 0.12); g.use(M.lampWhite); for (const u of [5, 10.2, 14.95]) slab(g, yard, u - 0.2, 4.6, u + 0.2, 4.75, 0, 0.22); }
}

/** The hall behind the leaning glass: a wall of water with fish in it, the ticket desk, a shoal of silver fish and lamps like jellyfish under the ceiling. */
function lobby(g: Geo, hi: boolean, lights: PropLight[] | null): void {
  const E = -569.75, S = 397.45, y0 = 2.815, 
    // beside the fin the big roof lies lower than the ceiling of the hall: there it steps down
    K1 = at(-580.75, 9.58, 368.37), K2 = at(-571.8, 11.15, 378.2), K3 = at(E, 11.13, 378.8), LOW = 10, low = (p: V3): V3 => [p[0], Math.min(p[1], LOW + AQ_UP), p[2]], TOP = [GA, GB, GC, K1, K2, K3, at(E, 12.1, S)]; g.use(FLOOR); field(g, [at(-592.75, y0, 377.23), at(-580.9, y0, S), at(E, y0, S), at(E, y0, 370.8), at(-584.76, y0, 370.8)]); g.use(CEIL); field(g, TOP, [], true); field(g, [K1, low(K2), low(K3), at(E, LOW, 368.6)], [], true); fill(g, new Facet([K1, low(K2), K2], [-1, 0, 1])); fill(g, new Facet([low(K2), low(K3), K3, K2], [0, 0, 1]));
  g.use(HALL); fill(g, new Facet([at(-580.88, y0, S), [GA[0], GA[1], S - OZ], at(E, 12.1, S), at(E, y0, S)], [0, 0, -1])); fill(g, new Facet([at(-584.76, y0, 370.8), GC, K1, at(E, LOW, 368.6), at(E, y0, 370.8)], [0, 0, 1]));
  // the great window: rows from the bright surface down to the dark floor of the sea
  const wall = Face.from(E - OX, 370.8 - OZ, E - OX, S - OZ, AQ_UP), u0 = 5.6, u1 = 23.4, v0 = 4.5, v1 = 10.1, n = hi ? SEA.length : 2; fill(g, new Facet([at(E, y0, 370.8), at(E, y0, S), at(E, 12.1, S), K3, low(K3), at(E, LOW, 368.6)], [-1, 0, 0]));
  for (let i = 0; i < n; i++) { g.use(SEA[hi ? i : i * 7 + 4]!); const a = lerp(v1, v0, i / n), c = lerp(v1, v0, (i + 1) / n); g.quad(wall.p(u0, c, 0.02), wall.p(u1, c, 0.02), wall.p(u1, a, 0.02), wall.p(u0, a, 0.02)); }
  if (lights) lights.push({ pos: at(E - 1.2, 7.4, 386), color: [0.3, 0.62, 1], intensity: 26, range: 24, dir: [-1, -0.25, 0], cone: 1.45 }, { pos: at(-575, 7.6, 395), color: [1, 0.86, 0.7], intensity: 9, range: 10, dir: [0, -1, 0], cone: 1.2 });
  if (!hi) return;
  g.use(L.steelWhite); for (const [a, c, e, h] of [[u0 - 0.3, v0 - 0.3, u1 + 0.3, v0], [u0 - 0.3, v1, u1 + 0.3, v1 + 0.3], [u0 - 0.3, v0, u0, v1], [u1, v0, u1 + 0.3, v1]] as const) slab(g, wall, a, c, e, h, 0, 0.32); for (const u of [lerp(u0, u1, 1 / 3), lerp(u0, u1, 2 / 3)]) slab(g, wall, u - 0.07, v0, u + 0.07, v1, 0.02, 0.3);
  const r = rng(88), flatShape = (l: V2[], u: number, v: number, s: number, dir: number, d: number, m: number) => { const q = l.map(([x, y]): V2 => [u + x * s * dir, v + y * s]); g.use(m); const f = new Facet(q.map(([x, y]) => wall.p(x, y, d)), wall.n); fill(g, f); };
  const reef: V2[] = [[u0, v0]]; for (let u = u0; u <= u1 + 0.01; u += (u1 - u0) / 22) reef.push([Math.min(u, u1), v0 + 0.35 + r() * 0.75 + (Math.abs(u - (u0 + u1) / 2) / (u1 - u0)) * 1.2]); reef.push([u1, v0]); g.use(REEF); fill(g, new Facet(reef.map(([x, y]) => wall.p(x, y, 0.05)), wall.n));
  const FISH: V2[] = [[-0.5, 0], [-0.28, 0.14], [0.05, 0.19], [0.3, 0.06], [0.52, 0.2], [0.46, 0], [0.52, -0.2], [0.3, -0.06], [0.05, -0.19], [-0.28, -0.14]], SHARK: V2[] = [[-0.5, 0.01], [-0.36, 0.07], [-0.14, 0.1], [-0.04, 0.23], [0.02, 0.22], [0.03, 0.09], [0.3, 0.035], [0.42, 0.03], [0.53, 0.2], [0.55, 0.18], [0.48, 0], [0.53, -0.09], [0.5, -0.09], [0.42, -0.01], [0.2, -0.045], [0, -0.075], [0.03, -0.19], [-0.02, -0.18], [-0.14, -0.08], [-0.36, -0.055]], RAY: V2[] = [[-0.3, 0], [-0.12, 0.16], [0.02, 0.5], [0.1, 0.18], [0.24, 0.03], [0.75, 0.01], [0.24, -0.03], [0.1, -0.18], [0.02, -0.5], [-0.12, -0.16]];
  flatShape(SHARK, 13.4, 8.3, 4.6, 1, 0.1, REEF); flatShape(SHARK, 8.6, 9.1, 2.6, -1, 0.07, REEF); flatShape(RAY, 20.2, 7.6, 2.1, -1, 0.09, REEF); for (let i = 0; i < 26; i++) { const k = i % 5 === 0; flatShape(FISH, lerp(u0 + 0.7, u1 - 0.7, r()), lerp(v0 + 1.6, v1 - 0.5, r()), k ? 0.42 : 0.2 + r() * 0.26, r() < 0.7 ? 1 : -1, 0.06 + r() * 0.06, k ? GOLDFISH : i % 3 ? REEF : SILVER); }
  // desk with four places, prices above it, posts with a belt before it
  const d = Face.from(-571.2 - OX, 394.7 - OZ, -580 - OX, 394.7 - OZ, y0 + AQ_UP), s = Face.from(E - OX, S - OZ, -581 - OX, S - OZ, y0 + AQ_UP); g.use(DESK); slab(g, d, 0, 0.12, d.len, 1.02, -0.7, 0, 'b'); g.use(GLOW); slab(g, d, 0.1, 0.02, d.len - 0.1, 0.1, -0.6, -0.06, 'b'); g.use(L.stoneDark); slab(g, d, -0.08, 1.02, d.len + 0.08, 1.07, -0.76, 0.1); for (let k = 0; k < 4; k++) { const u = 1.1 + k * 2.2; g.use(L.frameDark); slab(g, d, u - 0.28, 1.2, u + 0.28, 1.56, -0.42, -0.38, ''); slab(g, d, u - 0.04, 1.07, u + 0.04, 1.2, -0.42, -0.38); g.use(GLOW); sheet(g, s, rect(1.5 + k * 2.3, 2.15, 3.3 + k * 2.3, 3.15), [], 0.07); g.use(L.frameDark); slab(g, s, 1.44 + k * 2.3, 2.09, 3.36 + k * 2.3, 3.21, 0, 0.06); g.use(NAVY); for (let j = 0; j < 4; j++) sheet(g, s, rect(1.64 + k * 2.3, 2.9 - j * 0.19, 1.64 + k * 2.3 + 0.7 + ((j * 7 + k * 3) % 5) * 0.18, 2.96 - j * 0.19), [], 0.076); }
  letters(g, s, 'geo', 'Tickets', 5.9, 3.55, 0.75, { center: true, depth: 0.06, face: L.letterWhite, side: L.panelGrey });
  g.use(M.steel); for (let k = 0; k < 6; k++) { const x = -572.4 - k * 1.5; for (const z of [392.6, 391.2]) { g.cylinder(at(x, y0, z), at(x, y0 + 0.95, z), 0.025, 0.025, 6, 'top'); g.cylinder(at(x, y0, z), at(x, y0 + 0.02, z), 0.16, 0.16, 8, 'top'); } } g.use(NAVY); for (const z of [392.6, 391.2]) for (const e of [1, -1]) { const p = [at(-572.4, y0 + 0.88, z + e * 0.004), at(-579.9, y0 + 0.88, z + e * 0.004), at(-579.9, y0 + 0.93, z + e * 0.004), at(-572.4, y0 + 0.93, z + e * 0.004)] as const; if (e < 0) g.quad(p[0], p[1], p[2], p[3]); else g.quad(p[1], p[0], p[3], p[2]); }
  // shoal of silver fish turning under the ceiling, each on a wire
  for (let i = 0; i < 44; i++) { const a = i * 0.36, R = 2.1 + (i % 3) * 0.5 + r() * 0.3, x = -577.5 + Math.cos(a) * R * 1.25, z = 383.5 + Math.sin(a) * R * 1.5, y = 6.1 + i * 0.055 + r() * 0.4, dx = -Math.sin(a), dz = Math.cos(a), q = 0.3 + r() * 0.12, P = (e: number, h: number, w2: number): V3 => at(x + dx * e * q - dz * w2 * q, y + h * q, z + dz * e * q + dx * w2 * q); g.use(SILVER); const N = P(1, 0.02, 0), T1 = P(-0.75, 0, 0), up = P(0.1, 0.34, 0), dn = P(0.1, -0.3, 0), l = P(0.15, 0, 0.2), rr = P(0.15, 0, -0.2); for (const [p, w3] of [[l, 1], [rr, -1]] as const) for (const [m, o] of [[up, 1], [dn, -1]] as const) for (const [e, z2] of [[N, 1], [T1, -1]] as const) { if (w3 * o * z2 > 0) g.face3(e, m, p); else g.face3(m, e, p); } const t1 = P(-1.2, 0.32, 0), t2 = P(-1.2, -0.32, 0); g.face3(T1, t1, t2); g.face3(T1, t2, t1); }
  // lamps like jellyfish
  ([[-586.6, 8.1, 382.6, 0.62], [-583.4, 8.9, 388.6, 0.75], [-580.6, 9.6, 393.2, 0.6], [-588.2, 7.6, 377.8, 0.5], [-576.2, 9.3, 376.6, 0.7], [-573.6, 9.5, 391.6, 0.55]] as const).forEach(([x, y, z, q], i) => { g.use(JELLY[i % 3]!); g.lathe(x - OX, z - OZ, [[q * 0.86, y - q * 0.12 + AQ_UP], [q, y + AQ_UP], [q * 0.86, y + q * 0.42 + AQ_UP], [q * 0.45, y + q * 0.7 + AQ_UP], [0.01, y + q * 0.78 + AQ_UP]], 12); for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.283, R = q * 0.6, X = x + Math.cos(a) * R, Z = z + Math.sin(a) * R, h = q * (1.6 + (k % 3) * 0.5); for (const e of [0, 1]) { const w2 = 0.022, dx = e ? 0 : w2, dz = e ? w2 : 0; const p1 = at(X - dx, y - h, Z - dz), p2 = at(X + dx, y - h, Z + dz), p3 = at(X + dx, y, Z + dz), p4 = at(X - dx, y, Z - dz); g.quad(p1, p2, p3, p4); g.quad(p2, p1, p4, p3); } } g.use(L.frameDark); g.cylinder(at(x, y + q * 0.76, z), at(x, y + 3, z), 0.012, 0.012, 4, false); });
}

/** Two boxes that push through the glass and hold the doors. */
function portals(g: Geo, hi: boolean, lights: PropLight[] | null): void {
  for (const [ax, az, bx, bz] of [[-594.9, 381.4, -592.3, 385.9], [-588.6, 392.2, -585, 398.3]] as const) {
    const f = Face.from(ax - OX, az - OZ, bx - OX, bz - OZ, AQ_UP), W = f.len, y0 = 2.81, y1 = 5.75, D = -3.7, t = 0.42; g.use(SKIN[0]);
    slab(g, f, 0, y0, t, y1, D, 0, 'b'); slab(g, f, W - t, y0, W, y1, D, 0, 'b'); slab(g, f, t, y1 - t, W - t, y1, D, 0, 'lr'); g.use(SOFFIT); g.quad(f.p(t, y0 + 0.004, -2.9), f.p(t, y0 + 0.004, 0), f.p(t, y1 - t, 0), f.p(t, y1 - t, -2.9));
    const n = Math.round((W - 2 * t) / 1.05), d = f.sub(t, W - t, y0, -2.6); if (hi) doors(g, d, 0, W - 2 * t, y1 - t - y0, n, { frame: L.alu, glass: GL.lobby, pull: M.steel, transom: 0.35 }); else { g.use(GL.lobby); g.quad(d.p(0, 0), d.p(W - 2 * t, 0), d.p(W - 2 * t, y1 - t - y0), d.p(0, y1 - t - y0)); }
    if (hi) { g.use(M.lampWhite); for (let k = 0; k < 3; k++) { const u = t + ((W - 2 * t) * (k + 0.5)) / 3; g.quad(f.p(u - 0.16, y1 - t - 0.006, -1.5), f.p(u + 0.16, y1 - t - 0.006, -1.5), f.p(u + 0.16, y1 - t - 0.006, -1.2), f.p(u - 0.16, y1 - t - 0.006, -1.2)); } g.use(RED); slab(g, f, 0, y1, W, y1 + 0.08, -0.5, 0.02); g.use(L.frameDark); slab(g, f, t, y0 + 0.004, W - t, y0 + 0.02, -2.55, -0.6, 'b'); }
    if (lights) lights.push({ pos: f.p(W / 2, y1 - t - 0.2, -1.2), color: [1, 0.88, 0.7], intensity: 7, range: 9, dir: [0, -1, 0], cone: 1.2 }, { pos: f.p(W / 2, y1 + 0.35, -0.6), color: [0.35, 0.65, 1], intensity: 11, range: 13, dir: v3.norm([-f.nx * 0.5, 1, -f.nz * 0.5]), cone: 1 });
  }
}

/** Big shark on the glass over the doors: our own simple shape, half a body in front of the wall on brackets. */
function shark(g: Geo, s: Sheet, u0: number, v0: number, len: number, turn: number, hi: boolean): void {
  const c = Math.cos(turn), q = Math.sin(turn), nT = hi ? 30 : 9, nA = hi ? 11 : 5, B0 = 0.34;
  // t along the body from the snout, r half its height, how deep it is, the bow of its spine
  const half = (t: number): number => len * 0.105 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, t * 0.985 + 0.004), 0.62)), 0.82) * (1 - 0.35 * t) + len * 0.006, bow = (t: number) => Math.sin(t * 4.4 + 0.5) * len * 0.03 - 0.0144 * len, P = (t: number, a: number, k = 1): V3 => { const r = half(t) * k, x = t * len, y = bow(t) + r * Math.sin(a) * (Math.sin(a) < 0 ? 0.86 : 1), d = B0 + r * 0.92 * Math.cos(a); return s.p(u0 + x * c - y * q, v0 + x * q + y * c, Math.max(0.05, d)); };
  const rows: V3[][] = []; for (let j = 0; j <= nT; j++) rows.push(Array.from({ length: nA + 1 }, (_, i) => P(j / nT, lerp(-1.72, 1.72, i / nA)))); g.loft(rows, { flip: true, mat: (i, j) => BODY[(i + 0.5) / nA > 0.66 + Math.sin(j * 1.3) * 0.02 ? 0 : (i + 0.5) / nA > 0.45 ? 1 : 2]! });
  // fins: flat blades with two faces and an edge, given in lengths along and across the body
  const fin = (pts: V2[], d0: number, d1: number, m: number, lean = 0) => { const at2 = ([x, y]: V2, e: number): V3 => { const X = x * len, Y = bow(Math.min(1, x)) + y * len; return s.p(u0 + X * c - Y * q, v0 + X * q + Y * c, Math.max(0.04, e + Math.abs(y) * len * lean)); }, a = area(pts) > 0 ? pts : pts.slice().reverse(); g.use(m); for (let k = 2; k < a.length; k++) { g.face3(at2(a[0]!, d1), at2(a[k - 1]!, d1), at2(a[k]!, d1)); if (d0 > 0.06) g.face3(at2(a[0]!, d0), at2(a[k]!, d0), at2(a[k - 1]!, d0)); } a.forEach((p, k) => { const r = a[(k + 1) % a.length]!; g.quad(at2(p, d0), at2(r, d0), at2(r, d1), at2(p, d1)); }); };
  const area = (l: V2[]) => l.reduce((n, p, k) => { const r = l[(k + 1) % l.length]!; return n + p[0] * r[1] - r[0] * p[1]; }, 0);
  fin([[0.37, 0.07], [0.52, 0.055], [0.545, 0.075], [0.53, 0.19], [0.505, 0.185]], 0.26, 0.42, BODY[0]); fin([[0.74, 0.03], [0.8, 0.02], [0.815, 0.055], [0.795, 0.053]], 0.28, 0.38, BODY[0]); fin([[0.93, 0], [1.0, 0.004], [1.045, 0.15], [1.085, 0.235], [1.05, 0.215], [0.985, 0.09]], 0.26, 0.42, BODY[0]); fin([[0.94, 0.006], [0.985, -0.045], [1.03, -0.135], [1.045, -0.125], [1.025, -0.02], [1.0, 0.004]], 0.27, 0.41, BODY[1]);
  fin([[0.27, -0.045], [0.41, -0.04], [0.47, -0.13], [0.5, -0.2], [0.465, -0.195], [0.36, -0.13]], half(0.33) * 0.55 + B0, half(0.33) * 0.55 + B0 + 0.14, BODY[1], 0.5); fin([[0.66, -0.035], [0.73, -0.03], [0.76, -0.085], [0.735, -0.083]], 0.42, 0.52, BODY[1], 0.4); fin([[0.33, 0.05], [0.42, 0.05], [0.42, 0.03], [0.33, 0.03]], 0.3, 0.4, BODY[0]);
  if (!hi) return;
  // gills, eye, mouth with teeth, nostril
  g.use(NAVY); for (let k = 0; k < 5; k++) { const t = 0.232 + k * 0.014, e = (a: number, w2: number) => { const p = P(t + w2 - Math.sin(a + 0.2) * 0.012, a, 1.012); return p; }; for (let a = -0.42; a < 0.4; a += 0.2) g.quad(e(a, 0), e(a, 0.0042), e(a + 0.2, 0.0042), e(a + 0.2, 0)); }
  { const e = P(0.105, 0.34, 1.0); g.use(M.paintBlack); g.ellipsoid(e, [0.13, 0.13, 0.13], 10, 6); g.use(L.panelWhite); const e2 = P(0.101, 0.42, 1.045); g.ellipsoid(e2, [0.03, 0.03, 0.03], 6, 4); }
  const lip = (k: number): { t: number; a: number } => ({ t: 0.045 + 0.115 * k, a: -0.62 - 0.36 * Math.sin(k * 2.6) }); g.use(GUM); for (let k = 0; k < 8; k++) { const p = lip(k / 8), r = lip((k + 1) / 8), h = (x: number) => 0.06 + 0.3 * Math.sin(Math.min(1, x) * Math.PI * 0.75); g.quad(P(p.t, p.a - h(k / 8), 1.008), P(r.t, r.a - h((k + 1) / 8), 1.008), P(r.t, r.a, 1.008), P(p.t, p.a, 1.008)); }
  g.use(L.panelWhite); for (let k = 1; k < 15; k++) { const p = lip(k / 15), r = lip((k + 0.8) / 15), m = lip((k + 0.4) / 15); g.face3(P(p.t, p.a, 1.016), P(m.t, m.a - 0.13, 1.02), P(r.t, r.a, 1.016)); g.face3(P(p.t, p.a, 1.016), P(r.t, r.a, 1.016), P(m.t, m.a - 0.13, 1.02)); }
  g.use(L.frameDark); for (const t of [0.24, 0.42, 0.6, 0.78]) { const x = t * len, y = bow(t); const a = s.p(u0 + x * c - y * q, v0 + x * q + y * c, 0), b = s.p(u0 + x * c - y * q, v0 + x * q + y * c, B0 + 0.1); beam(g, a, b, 0.22, 0.22); }
}

/** Seen from above: how far a point lies inside a shark of length 1 whose snout is at 0; the spine swings sideways. */
function inShark(x: number, y: number, bend: number): boolean {
  const s = y - bend * (Math.sin(x * 4.2 - 0.6) + 0.56) * 0.5 * x, k = Math.abs(s), prof: V2[] = [[0, 0.012], [0.03, 0.036], [0.1, 0.062], [0.22, 0.078], [0.38, 0.072], [0.55, 0.052], [0.7, 0.031], [0.84, 0.016], [0.94, 0.012], [1, 0.006]]; if (x < 0 || x > 1.03) return false;
  let r = 0; for (let i = 1; i < prof.length; i++) if (x <= prof[i]![0]) { const [a, b] = [prof[i - 1]!, prof[i]!]; r = lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0])); break; }
  const blade = (x0: number, x1: number, back: number, reach: number) => { const t = (k - 0.03) / reach; return t > 0 && t < 1 && x > x0 + back * t && x < lerp(x1, x0 + back + 0.03, t); };
  return k < r || blade(0.24, 0.39, 0.16, 0.165) || blade(0.6, 0.68, 0.09, 0.055) || (s > 0 ? blade(0.93, 0.98, 0.09, 0.1) : blade(0.94, 0.98, 0.05, 0.05));
}
const roofY = (x: number): number => 11.5 - Math.abs(x + OX + 538) * 0.028 + AQ_UP;

function roof(g: Geo, hi: boolean): void {
  const ring = ccw([A, B, C, C2, E, F, E2, H, I, J, K, LL, MM].flatMap((p) => [p[0], p[2]])), corner = new Map([A, B, C, C2, E, F, E2, H, I, J, K, LL, MM].map((p) => [`${p[0]},${p[2]}`, p[1]])); g.use(MEMBRANE); g.cap(ring, roofY);
  for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length, ax = ring[i]!, az = ring[i + 1]!, bx = ring[j]!, bz = ring[j + 1]!; g.quad([bx, roofY(bx), bz], [ax, roofY(ax), az], [ax, corner.get(`${ax},${az}`)!, az], [bx, corner.get(`${bx},${bz}`)!, bz]); } // inner side of the parapet
  // roof of the raised corner, a hand's breadth below its edges
  const low = (p: V3): V3 => [p[0], p[1] - 0.35, p[2]], V = [K, N2, N3, N4, N5]; field(g, V.map(low)); V.forEach((p, i) => { const q = V[(i + 1) % V.length]!; g.quad(low(p), low(q), q, p); g.quad(low(q), low(p), p, q); });
  // higher roof over the plant in the north-east corner with its four coolers
  const R = flat([-520.8, 334.3], [-520.7, 355.9], [-501.9, 355.8], [-502.7, 344.2], [-511.9, 334.3]), y1 = 12.5 + AQ_UP; g.extrude(R, 10.6, y1, { topMat: MEMBRANE });
  for (let k = 0; k < 4; k++) { const x = -504.2 - OX, z = 345.6 + k * 2.8 - OZ; g.use(SKIN[2]); g.box(x, y1 + 0.95, z, 3.6, 1.5, 2.3, 'y'); g.use(L.frameDark); g.box(x, y1 + 0.1, z, 3.2, 0.24, 1.9, 'yY'); if (hi) for (const e of [-0.85, 0.85]) { g.cylinder([x + e, y1 + 1.7, z], [x + e, y1 + 1.86, z], 0.72, 0.72, 14, false); g.use(BACK); g.disc([x + e, y1 + 1.78, z], [0, 1, 0], 0.7, 14); g.use(L.frameDark); } }
  // seams of the membrane
  if (hi) { g.use(SKIN[1]); for (let x = -568; x < -504; x += 4.6) { const X = x - OX, z0 = 331.2 - OZ, z1 = (x < -562 ? 366 : 394.6) - OZ; if (x > -533 && x < -500) { const s = 357 - OZ; g.quad([X, roofY(X) + 0.012, z1], [X + 0.12, roofY(X + 0.12) + 0.012, z1], [X + 0.12, roofY(X + 0.12) + 0.012, s], [X, roofY(X) + 0.012, s]); } else g.quad([X, roofY(X) + 0.012, z1], [X + 0.12, roofY(X + 0.12) + 0.012, z1], [X + 0.12, roofY(X + 0.12) + 0.012, z0], [X, roofY(X) + 0.012, z0]); } }
  // two sharks laid out in grey tiles
  const pick = rng(6213); for (const [sx, sz, tx, tz, bend] of [[-517.3, 364.6, -563.5, 334.8, 0.16], [-560.2, 385.8, -505.2, 381.6, -0.2]] as const) {
    const Ls = Math.hypot(tx - sx, tz - sz), ux = (tx - sx) / Ls, uz = (tz - sz) / Ls, dx = hi ? 1.05 : 2.6, dy = hi ? 0.5 : 1.1; for (let i = 0; i * dx < Ls * 1.03; i++) for (let j = -Math.ceil(11 / dy); j <= 11 / dy; j++) { const x = (i + (j & 1) * 0.5) * dx, y = j * dy; if (!inShark(x / Ls, y / Ls, bend)) continue; const c = (e: number, h: number): V3 => { const X = sx + ux * e - uz * h - OX, Z = sz + uz * e + ux * h - OZ; return [X, roofY(X) + 0.02, Z]; }, a = x - dx / 2 + 0.02, b = x + dx / 2 - 0.02, q = y - dy / 2 + 0.02, r = y + dy / 2 - 0.02; g.use(SCALE[Math.floor(pick() * 3)]!); g.quad(c(a, r), c(b, r), c(b, q), c(a, q)); }
  }
  // flag and name, to be read from the tower
  const U = v3.norm([-0.47, 0, 0.88]), T: V3 = [0.8821, 0, 0.4711], on = (x: number, z: number) => new Plane([x - OX, roofY(x - OX) + 0.07, z - OZ], U, T), fl = on(-556.6, 349.9), bar = (a: number, b: number) => { g.use(RED); g.quad(fl.p(a, 0), fl.p(b, 0), fl.p(b, 7), fl.p(a, 7)); }; bar(0, 3.5); bar(10.5, 14);
  const leaf: V2[] = [[0, -3], [0.12, -1.35], [1.45, -1.6], [1.2, -0.95], [2.55, 0.15], [2.1, 0.4], [2.35, 1.2], [1.55, 1.05], [1.4, 1.4], [0.75, 0.7], [1.05, 2.15], [0.55, 1.85], [0, 2.9]], whole = [...leaf, ...leaf.slice(1, -1).reverse().map(([x, y]): V2 => [-x, y])]; { const f = new Facet([fl.p(7, 0.5), fl.p(9, 0.5), fl.p(7, 3)], [0, 1, 0], fl.p(7, 3.5), U); g.use(RED); fill(g, f, whole.map(([x, y]): V2 => [x, y])); }
  const nm = on(-550.4, 353.2), text: [string, 'caslon' | 'black', number, number, number, number][] = [["RIPLEY'S", 'caslon', 3.6, 4.4, 1.7, RED], ['AQUARIUM', 'black', 0, 0.9, 2.55, NAVY], ['OF CANADA', 'caslon', 3.8, -1.7, 1.7, RED]]; if (hi) for (const [t, cut, u, v, h, m] of text) letters(g, nm, cut, t, u + 0.6, v, h, { d: 0, face: m }); else { g.use(NAVY); g.quad(nm.p(0.8, 1.1), nm.p(16.6, 1.1), nm.p(16.6, 3.1), nm.p(0.8, 3.1)); }
  if (hi) { const r = rng(77); for (let i = 0; i < 9; i++) { const x = lerp(-558, -512, r()) - OX, z = lerp(337, 392, r()) - OZ, y = roofY(x); g.use(SKIN[1]); if (i % 3) g.box(x, y + 0.3, z, 0.9, 0.6, 0.9, 'y'); else { g.cylinder([x, y, z], [x, y + 0.7, z], 0.32, 0.32, 10, false); g.cylinder([x, y + 0.7, z], [x, y + 1, z], 0.5, 0.42, 10); } } }
}

function annex(g: Geo, hi: boolean): void {
  // lower wing on the north side, seen from the yard and from the walkway
  const ring = flat([-531.95, 320.05], [-531.95, 333.88], [-511.8, 333.88], [-511.8, 320.05]), y1 = 9 + AQ_UP; Face.ring(ring, AQ_UP).forEach((f, i) => { if (i === 1) return; const t = asFacet(f, rect(0, i === 2 ? -0.3 : 5, f.len, 9)); g.use(hi ? BACK : SKIN[1]); fill(g, t); if (hi) panels(g, t, { w: 1.15, h: 3.1, stagger: 0, jitter: 0, seed: 110 + i, mat: plain }); });
  g.use(TRIM); run(g, [at(-531.95, 9, 333.9), at(-531.95, 9, 320.05), at(-511.8, 9, 320.05), at(-511.8, 9, 333.9)].reverse(), [[0.05, -0.16], [0.05, 0.05], [-0.3, 0.05], [-0.3, -0.7]], false, false); g.use(MEMBRANE); g.cap(ring, y1 - 0.7);
  const dock = Face.from(-511.8 - OX, 333.88 - OZ, -511.8 - OX, 320.05 - OZ, AQ_UP); g.use(SKIN[3]); slab(g, dock, 4.2, 0, 8.4, 4.2, 0, 0.07); if (hi) { g.use(SEAM); for (let v = 0.3; v < 4.1; v += 0.3) sheet(g, dock, rect(4.3, v, 8.3, v + 0.02), [], 0.075); g.use(TRIM); slab(g, dock, 4.05, 4.2, 8.55, 4.4, 0, 0.16); g.use(M.lampWhite); slab(g, dock, 6.1, 4.7, 6.5, 4.85, 0, 0.22); }
}

function terraces(g: Geo, hi: boolean): void {
  g.use(PAVER); for (const p of PAVING) field(g, p); g.use(M.soil); for (const b of AQUARIUM_BEDS) for (const f of b.soil) field(g, f.map(([x, y, z]): V3 => [x - OX, y, z - OZ]));
  // steps up to the doors, steps down to the lower terrace and to the street
  const o = hi ? { nosing: L.frameDark, stone: COPING, riser: RISER } : { stone: COPING, riser: RISER }; flight(g, STEP.top, STEP.mid, 9, o); flight(g, STEP.lip, STEP.foot, 9, o); flight(g, [at(-557, 2.81, 402), at(-557, 2.81, 397.2)], [at(-551.3, 1.1, 402), at(-551.3, 1.1, 397.2)], 10, o); flight(g, [at(-532.1, 1.1, 402), at(-532.1, 1.1, 397.6)], [at(-530.3, -0.05, 402), at(-530.3, -0.05, 397.6)], 7, o);
  // retaining walls with their copings; -0.3 is below the pavement
  const kerb = (p: V3[], foot = -0.1, up = 0.18) => { const q = p.map(([x, y, z]): V3 => [x, y + up, z]); g.use(WALL); drop(g, q, foot); if (hi) drop(g, q.slice().reverse(), foot, false, 0.28); g.use(COPING); run(g, q, [[0.04, -0.12], [0.04, 0.02], [-0.32, 0.02], [-0.32, -up - 0.02]]); };
  kerb(RAMP_EDGE); kerb(NORTH_EDGE, 0.4); kerb(SOUTH_EDGE.slice(0, 2)); kerb(SOUTH_EDGE.slice(2, 4)); kerb(NORTH_WALL, -0.1, 0.35); kerb(LANDING, 1); g.use(WALL); drop(g, [at(-546.8, 5.74, 298), at(-546.48, 5.74, 298)], 1); kerb(WEST_WALL, -0.1, 0.25); kerb([at(-551.3, 2.45, 397.2), at(-548.4, 2.1, 397.2), at(-537.7, 1.4, 397.2)], 1);
  kerb([at(-590, 1.35, 402.1), at(-589.6, 0.85, 405), at(-577.5, 1.4, 405), at(-561.2, 0.7, 404.7), at(-560.8, 1.3, 402.1)], -0.1, 0.1);
  // cheeks beside the flights
  const cheek = (l: [number, number][], z: number, t: number) => { const f = new Facet(l.map(([x, y]) => at(x, y, z)), [0, 0, 1], at(l[0]![0], 0, z)), b = new Facet(l.map(([x, y]) => at(x, y, z - t)), [0, 0, -1]); g.use(WALL); plate(g, f, f.pts, -t, 0); fill(g, b); g.use(COPING); for (let i = 0; i + 1 < l.length; i++) { const [x0, y0] = l[i]!, [x1, y1] = l[i + 1]!; if (Math.abs(x1 - x0) > 0.01 && (y0 + y1) / 2 > 0.1) { const [a, c] = x0 < x1 ? [l[i]!, l[i + 1]!] : [l[i + 1]!, l[i]!]; g.quad(at(a[0], a[1] + 0.03, z + 0.03), at(c[0], c[1] + 0.03, z + 0.03), at(c[0], c[1] + 0.03, z - t - 0.03), at(a[0], a[1] + 0.03, z - t - 0.03)); g.quad(at(a[0], a[1] - 0.09, z + 0.03), at(c[0], c[1] - 0.09, z + 0.03), at(c[0], c[1] + 0.03, z + 0.03), at(a[0], a[1] + 0.03, z + 0.03)); } } };
  cheek([[-591.4, 3.15], [-593.9, 1.75], [-595.6, 1.75], [-598.5, 0.2], [-598.5, -0.3], [-591.4, -0.3]].reverse() as [number, number][], 402.32, 0.34); cheek([[-557.05, 3], [-551.25, 1.3], [-551.25, -0.3], [-557.05, -0.3]].reverse() as [number, number][], 402.32, 0.34); cheek([[-532.15, 1.3], [-530.1, 0.15], [-530.1, -0.3], [-532.15, -0.3]].reverse() as [number, number][], 402.32, 0.34); cheek([[-532.15, 1.3], [-530.1, 0.15], [-530.1, -0.3], [-532.15, -0.3]].reverse() as [number, number][], 397.6, 0.34);
  { const n: V3[] = [at(-597.1, 2.99, 379.45), at(-599.2, 1.7, 379.85), at(-599.8, 1.7, 379.95), at(-602.1, 0.2, 380.35)]; g.use(WALL); drop(g, n, -0.1); drop(g, n.map(([x, y, z]): V3 => [x, y, z + 0.32]).reverse(), -0.1); g.use(COPING); for (let i = 0; i < 3; i++) { const a = n[i]!, b = n[i + 1]!; g.quad([a[0], a[1], a[2] + 0.32], [a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1], b[2] + 0.32]); g.quad([a[0], a[1], a[2]], [a[0], a[1], a[2] + 0.32], [b[0], b[1], b[2] + 0.32], [b[0], b[1], b[2]]); } }
  // yard side of the walkway: wall, and the landing before the SkyWalk as a deck on columns over the drive
  g.use(WALL); drop(g, YARD_EDGE.slice(1, 4), -0.1); const deck = [at(-504.8, 6.85, 312.75), at(-498.4, 7.2, 315.8), at(-493.1, 7.2, 318.3), at(-490.9, 7.2, 318.3)]; drop(g, deck, (x) => (x < 0 ? 5.9 : 5.9) + AQ_UP); const low = [at(-504.8, 5.9, 312.75), at(-498.4, 5.9, 315.8), at(-493.1, 5.9, 318.3), at(-490.9, 5.9, 318.3), at(-490.9, 5.9, 304.95), at(-504.8, 5.9, 302)]; g.cap(ccw(low.flatMap((p) => [p[0], p[2]])), 5.9 + AQ_UP, false); drop(g, [at(-504.85, 5.95, 302), at(-504.85, 5.95, 312.8)], -0.1); drop(g, [at(-504.6, 5.95, 312.9), at(-504.6, 5.95, 302)], -0.1);
  for (const [x, z] of [[-493.6, 316.9], [-493.6, 311.2], [-493.6, 305.8]] as V2[]) g.cylinder(at(x, -0.1, z), at(x, 5.92, z), 0.32, 0.32, hi ? 14 : 6, false);
  // bridge to the tower's entrance hall
  const br = [at(-551.1, 5.4, 303), at(-560.5, 4.9, 298.6), at(-557.9, 4.9, 294.1), at(-546.8, 5.4, 298)]; g.use(PAVER); field(g, br); g.use(WALL); drop(g, br.slice().reverse(), (x) => lerp(4.4, 4.9, (x + 15.5) / 13) + AQ_UP); drop(g, [br[3]!, br[0]!], -0.1); { const s = new Facet(br.map(([x, y, z]): V3 => [x, y - 0.5, z]), [0, -1, 0]); fill(g, s); }
  const hall = Face.from(-560.9 - OX, 299.25 - OZ, -557.55 - OX, 293.5 - OZ, 4.92 + AQ_UP); g.use(L.panelWhite); slab(g, hall, 1.4, 0, 5.2, 2.16, 0, 0.16); sheet(g, hall.back(0), rect(hall.len - 5.2, 0, hall.len - 1.4, 2.16)); if (hi) doors(g, hall.sub(1.6, 5, 0, 0.17), 0, 3.4, 2.05, 4, { frame: L.alu, glass: GL.lobby, pull: M.steel });
  if (!hi) return;
  // railings
  const up = (p: V3[], y: number) => p.map(([a, b, c]): V3 => [a, b + y, c]), inn = (p: V3[], d: number): V3[] => { const c = p.map((q) => q); return c.map((q, i) => { const a = c[Math.max(0, i - 1)]!, b = c[Math.min(c.length - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1; return [q[0] + ((b[2] - a[2]) / l) * d, q[1], q[2] - ((b[0] - a[0]) / l) * d]; }); }, R = { every: 1.6, r: 0.02, bars: 3, metal: M.steel };
  rail(g, inn(up(RAMP_EDGE.slice(0, 4), 0.2), 0.15), 0.9, R); rail(g, inn(up(NORTH_EDGE, 0.2), 0.15), 0.9, R); rail(g, inn(up(LANDING, 0.2), 0.15), 0.9, R); rail(g, inn(up(SOUTH_EDGE.slice(0, 2), 0.2), 0.15), 0.9, R); rail(g, inn(up(SOUTH_EDGE.slice(2, 4), 0.2), 0.15), 0.9, R); rail(g, inn(up(NORTH_WALL.slice(0, 4), 0.37), 0.15), 0.8, { ...R, glass: GL.rail }); /* along the whole southern edge from the corner of the lower wing to the SkyWalk, and back to its wall: Commons, West Entrance to Skywalk, May 13 2026 */ rail(g, inn(up([at(-511.75, 6.52, 319.96), ...YARD_EDGE.slice(1), at(-490.9, 7.2, 315.1)], 0), 0.15), 1.1, { ...R, glass: GL.rail }); rail(g, up([br[0]!, br[1]!], 0), 1.1, R); rail(g, up([br[2]!, br[3]!], 0), 1.1, R); rail(g, [at(-551.3, 2.63, 397.12), at(-537.7, 1.58, 397.12)], 0.9, R);
  for (const k of [0.34, 0.67, 1]) for (const [a, b] of [[STEP.top, STEP.mid], [STEP.lip, STEP.foot]] as [V3[], V3[]][]) { const on = (l: V3[]): V3 => { const t = k * 2, i = Math.min(1, Math.floor(t)); return v3.lerp(l[i]!, l[i + 1]!, t - i - (k === 1 ? 0.04 : 0)); }; rail(g, [on(a), on(b)], 0.92, { every: 2.4, r: 0.022, bars: 0, metal: M.steel }); }
  // bollards with a chain keep the foot of the ramp for people who arrive on foot, and stand in its whole width
  g.use(M.steel); for (let i = 0; i <= 5; i++) { const x = lerp(-608.6, -602, i / 5); g.cylinder(at(x, -0.06, 390.7), at(x, 0.86, 390.7), 0.055, 0.055, 10, 'top'); if (i) { const x0 = lerp(-608.6, -602, (i - 1) / 5); g.tube(Array.from({ length: 7 }, (_, k) => at(lerp(x0, x, k / 6), 0.78 - Math.sin((k / 6) * Math.PI) * 0.2, 390.7)), 0.012, 4, false); } }
}

/** Glazed hall under the existing roof slab between the landing and the convention centre. Roof and pillars belong to the city's own model. */
function skywalk(g: Geo, hi: boolean): void {
  const x0 = -490.6 - OX, x1 = -445.3 - OX, z0 = 305.72 - OZ, z1 = 315.1 - OZ, y0 = 7.2 + AQ_UP, y1 = 13.27; g.use(WALL); g.box((x0 + x1) / 2, y0 - 0.32, (z0 + z1) / 2, x1 - x0, 0.64, z1 - z0);
  const N = Face.from(x1, z0, x0, z0, 0), Wf = Face.from(x0, z0, x0, z1, 0), S = Face.from(x0, z1, x0 + 21, z1, 0); const pane = (f: Face, v0: number, n: number, glass: number) => { const q = asFacet(f, rect(0, v0, f.len, y1)); if (hi) glaze(g, q, { glass, bar: L.steelWhite, du: f.len / n, dv: 2.03, v0: y0 + 0.1, t: 0.09, out: 0.12 }); else { g.use(glass); fill(g, q); } };
  pane(N, y0, 14, GL.clear); pane(Wf, y0, 5, GL.clear); pane(S, 9.6, 7, GL.clear); g.use(L.steelWhite); slab(g, N, 0, y0 - 0.66, N.len, y0 + 0.12, 0, 0.16); if (hi) { doors(g, Wf.sub(1.9, 7.5, y0, 0.14), 0, 5.6, 2.5, 6, { frame: L.alu, glass: GL.lobby, pull: M.steel }); g.use(L.steelWhite); slab(g, Wf, 1.6, y0 + 2.5, 7.8, y0 + 2.72, 0, 1.3); const s = Wf.sub(0, Wf.len, y0 + 2.86, 0.2); letters(g, s, 'geo', 'SkyWalk', Wf.len / 2, 0, 0.62, { center: true, depth: 0.05, face: L.letterWhite, side: L.panelGrey }); }
}

/** Name on the raised corner and on the south wall. */
function names(g: Geo): void {
  const f = new Facet([N4, S4, S3, N3], [-1, 0, 0.5], N4), mid = (a: V3, b: V3) => v3.lerp(a, b, 0.5), c0 = f.uv(mid(N4, S4)), c1 = f.uv(mid(N3, S3)), L0 = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]), ux = (c1[0] - c0[0]) / L0, uy = (c1[1] - c0[1]) / L0; const s: Sheet = { p: (u, v, d = 0) => f.p(c0[0] + ux * u - uy * v, c0[1] + uy * u + ux * v, d) };
  const t = "RIPLEY'S AQUARIUM OF CANADA", h = 0.74; letters(g, s, 'black', t, L0 / 2 - lettersWidth('black', t, h, 0.06) / 2, -h / 2, h, { d: 0.09, depth: 0.1, track: 0.06, face: L.letterWhite, side: SKIN[3] });
  const q = Face.from(-580.88 - OX, 397.6 - OZ, -560.4 - OX, 397.6 - OZ, AQ_UP); for (const [line, cut, v, hh, m] of [["RIPLEY'S", 'caslon', 9.5, 1.05, RED], ['AQUARIUM', 'black', 7.85, 1.25, NAVY], ['OF CANADA', 'caslon', 6.45, 1, RED]] as const) letters(g, q, cut, line, 6.4, v, hh, { center: true, d: 0.08, depth: 0.09, face: m, side: SKIN[4] });
}

function build(hi: boolean, lights: PropLight[] | null = null): Geo {
  const g = new Geo(); shell(g, hi); walls(g, hi); lobby(g, hi, lights); portals(g, hi, lights); roof(g, hi); annex(g, hi); terraces(g, hi); skywalk(g, hi);
  const glass = new Facet([GA, GB, Gb, Ga], [-1, 0, 0.6], Gb); shark(g, glass, 3.2, 5.0, 16.2, 0.2, hi); if (hi) names(g); return clean(g);
}

/** Outline of everything people cannot walk through: ramp, terraces, building. */
const OUTLINE: number[] = [-608.95, 379.35, -608.95, 390.95, -601.7, 390.95, -601.75, 393.45, -598.5, 402.35, -590.2, 402.35, -589.6, 405, -561.3, 404.75, -560.9, 402.35, -530.2, 402.35, -530.2, 397.3, -522.3, 398.15, -504.4, 396.65, -502.55, 380.3, -501.95, 365.6, -502.08, 344.1, -511.7, 333.8, -511.75, 320.45, -504.75, 320.45, -504.75, 301.6, -525.1, 297.45, -546.5, 294.55, -546.95, 297.95, -551.3, 303.1, -553.35, 306.5, -555.3, 312.55, -563.2, 312.6, -570, 317.55, -573.9, 322, -575.35, 325, -594.05, 366.75];

export const aquarium: LandmarkDef = {
  id: 'aquarium', name: "Ripley's Aquarium of Canada",
  blurb: 'Opened in 2013 at the foot of the CN Tower. Under its folded metal shell, sharks swim over the heads of the visitors in a tunnel almost a hundred metres long.',
  x: OX, z: OZ, yaw: 0,
  // the five parts of the generic building and nothing of the tower or the convention centre
  clear: [[-589, 330.5, -601.5, 379.5, -591, 400, -500, 400, -499.5, 330.5], [-554, 299, -554, 330.4, -500, 330.4, -500, 299], [-509, 300, -506, 312.5, -492.9, 318.5, -492.9, 304]],
  view: lookFrom(-622, 398, -588, 388),
  build() { const lights: PropLight[] = [{ pos: at(-594.5, 12, 388), color: [1, 0.9, 0.75], intensity: 12, range: 16, dir: [0, -1, 0], cone: 1.1 }]; return { geo: build(true, lights), far: build(false), lights, solid: [OUTLINE, ...[[-493.6, 316.9], [-493.6, 311.2], [-493.6, 305.8]].map(([x, z]) => Array.from({ length: 8 }, (_, i) => (i & 1 ? z! : x!) + 0.34 * [-1, -1, -1, 1, 1, 1, 1, -1][i]!))] }; },
};
