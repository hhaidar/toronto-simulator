/**
 * Planting beds that belong to landmarks: slopes and raised beds whose soil does not lie at street level. The landmark draws the soil,
 * src/world/planting.ts (which runs in a worker and must not load whole models) puts the plants on it. World coordinates.
 */
import { north, northern } from '../../shared/northern.ts';
import { STADIUM } from './campus-plan.ts';
import type { V3 } from '../../core/geo.ts';
import earcut from 'earcut';
import { BORDERS, BOXES, EARTH as LOW, ISLES, RINK_BEDS, stepped, TUBS as STAGE_TUBS } from '../../shared/bentway-ground.ts';
import { STATION_SHRUBS } from './stations-plan.ts';
import { QUEENS_BEDS } from './queens-park-plan.ts';
import { ROM_BEDS } from './rom-plan.ts';
import { CIRCLE_BEDS } from './uoft-circle-plan.ts';
import { downtown } from '../../shared/sheets.ts';

export interface Bed { /** Soil as flat pieces, corners [x, y, z]. */ soil: V3[][]; /** Which mixture of planting.ts. */ recipe: number; /** Share of places that carry a plant. */ full: number }

/** The survey's zero at the aquarium lies this much below our pavement's zero. */
export const AQ_UP = 0.2;
const aq = (...p: [number, number, number][]): V3[] => p.map(([x, y, z]) => [x, y + AQ_UP, z]);
/** Meadow beds between the brewery and the tracks of Roundhouse Park, where the wooden ramps cross. */
const meadow = (r: number[]): V3[] => { const o: V3[] = []; for (let i = 0; i < r.length; i += 2) o.push([r[i]!, 0.175, r[i + 1]!]); return o; };
export const PARK_BEDS: Bed[] = [
  { recipe: 3, full: 0.75, soil: [meadow([-527.5, 507.6, -533.8, 513.1, -510.2, 513.8, -510.3, 512.1])] }, { recipe: 6, full: 0.75, soil: [meadow([-541.4, 503.9, -547.7, 507, -546.2, 513, -539, 513.2, -531.4, 506.7])] },
  { recipe: 5, full: 0.75, soil: [meadow([-514, 496.4, -524.4, 505.2, -510.8, 508.7, -511.4, 503.5])] }, { recipe: 3, full: 0.75, soil: [meadow([-515.7, 491.8, -536.8, 501.7, -528.4, 504.3, -515, 493.2])] },
];
/** Between the CN Tower and the aquarium: two slopes up to the walkway, and the bank below the entrance terrace. */
export const AQUARIUM_BEDS: Bed[] = [
  { recipe: 4, full: 0.75, soil: [
    aq([-546.15, 5.35, 305], [-541.3, 5.35, 306.8], [-540.8, 1.7, 295.8], [-546.2, 1.85, 295.1], [-546.85, 3.4, 298.4]), aq([-541.3, 5.35, 306.8], [-536.5, 5.35, 308.6], [-535.6, 1.6, 296.5], [-540.8, 1.7, 295.8]),
    aq([-536.5, 5.35, 308.6], [-533.3, 5.45, 309.9], [-530.3, 1.5, 297.2], [-535.6, 1.6, 296.5]), aq([-533.3, 5.45, 309.9], [-524.6, 5.95, 309.1], [-525, 1.4, 297.9], [-530.3, 1.5, 297.2]), aq([-524.6, 5.95, 309.1], [-508.4, 6.75, 303], [-511.9, 5.2, 300.8], [-525, 1.4, 297.9])] },
  { recipe: 5, full: 0.7, soil: [
    aq([-553, 5.25, 306.7], [-547.2, 5.3, 308.7], [-555, 2.6, 312.8]), aq([-547.2, 5.3, 308.7], [-538.7, 5.35, 311.9], [-537.1, 5.35, 314.3], [-546, 4.75, 320.1]), aq([-547.2, 5.3, 308.7], [-546, 4.75, 320.1], [-555, 2.6, 312.8]),
    aq([-546, 4.75, 320.1], [-548.2, 4.65, 321.6], [-559.7, 4.05, 321.7], [-555, 2.6, 312.8]), aq([-555, 2.6, 312.8], [-559.7, 4.05, 321.7], [-563, 0.3, 313]), aq([-559.7, 4.05, 321.7], [-572.8, 3.3, 321.8], [-569.4, 0.35, 317.9], [-563, 0.3, 313])] },
  { recipe: 1, full: 1, soil: [
    aq([-590, 1.2, 402.2], [-578, 2.35, 402.2], [-577.5, 1.3, 404.9], [-589.4, 0.75, 404.9]), aq([-578, 2.35, 402.2], [-561, 1.35, 402.2], [-561.4, 0.6, 404.6], [-577.5, 1.3, 404.9])] },
];

/** Middle of University Avenue from Queen Street up to Armoury Street: lawns along the kerbs, planters between the two paths, a lawn before the war memorial. tools/data/streets-ground.ts lays the grass and the basin of the fountain south of Queen. */
export const MEDIAN_LAWNS: number[][] = [[-319.8, -603.4, -315.6, -603.4, -315.6, -689, -320, -689], [-307.2, -603.4, -303, -603.4, -304, -689, -307.6, -689], [-314.6, -585.4, -314.6, -559, -313, -556.5, -308.7, -556.5, -307, -559, -307, -585.4]];
export const MEDIAN_POOLS: number[][] = downtown([[-311.5, -485.2, -308.95, -485.2, -308.95, -475.6, -311.5, -475.6]]);
/** Outlines of the planters, a round one near Queen Street last; their earth lies RIM metres inside the outline. */
export const PLANTERS: number[][] = [[-313.3, -604.6, -309.5, -604.6, -309.5, -625.7, -313.3, -625.7], [-313.3, -628.1, -309.6, -628.1, -309.6, -648.5, -313.3, -648.5], [-313.4, -650.9, -309.7, -650.9, -309.7, -670.7, -313.4, -670.7], [-313.4, -673.1, -309.8, -673.1, -309.8, -688, -313.4, -688],
  Array.from({ length: 16 }, (_, i) => [-310.8 + Math.cos(-i * Math.PI / 8) * 2.5, -561.6 + Math.sin(-i * Math.PI / 8) * 2.5]).flat()];
export const RIM = 0.42, EARTH = 0.5;
const inside = (r: number[], rim = RIM, y = EARTH): V3[] => { const n = r.length / 2; let x = 0, z = 0; for (let i = 0; i < n; i++) { x += r[i * 2]! / n; z += r[i * 2 + 1]! / n; } return Array.from({ length: n }, (_, i): V3 => { const X = r[i * 2]! - x, Z = r[i * 2 + 1]! - z; if (n > 4) { const k = 1 - rim / Math.hypot(X, Z); return [x + X * k, y, z + Z * k]; } return [x + X - Math.sign(X) * rim, y, z + Z - Math.sign(Z) * rim]; }); };
export const MEDIAN_BEDS: Bed[] = PLANTERS.map((r, i) => ({ recipe: [1, 3, 1, 0, 1][i]!, full: 1, soil: [inside(r)] }));
/** In front of the wings of the Canada Life Building. */
export const CANADA_BEDS: { ring: number[] }[] = [{ ring: [-345.5, -696.2, -345.5, -668.4, -343.3, -668.4, -343.3, -696.2] }, { ring: [-345.05, -631.4, -345.05, -612, -343.3, -612, -343.3, -631.4] }];
/** A planter in the middle of University Avenue: outline, height of its wall above the paving (KERBED = no more than a kerb), mixture of planting.ts. */
export interface Planter { ring: number[]; high: number; recipe: number }
export const KERBED = 0.15;
/** Along an island whose middle lies at x0, z0 and x1, z1: a place `d` metres east of that line. */
const line = (x0: number, z0: number, x1: number, z1: number) => (z: number, d: number): [number, number] => [x0 + ((x1 - x0) * (z - z0)) / (z1 - z0) + d, z];
/** Between Armoury and Dundas Street: a straight wall beside the road, towards the middle a point between every two of the eight-sided lawns. */
const comb = (at: ReturnType<typeof line>, side: number): number[] => { const S = -730.2, N = -782.9, p = (z: number, d: number) => at(z, side * d); return [p(S, 0), p(S + 1.7, 1.7), p(S + 0.45, 2.95), p(S - 0.85, 1.65), ...[-738.9, -747.8, -756.7, -765.5, -774.3].flatMap((z) => [p(z + 1.25, 1.65), p(z, 2.9), p(z - 1.25, 1.65)]), p(N + 0.85, 1.65), p(N - 0.45, 2.95), p(N - 1.7, 1.7), p(N, 0)].flat(); };
/** Four pairs of arms on a spine. */
const arms = (at: ReturnType<typeof line>, spine: number, arm: number, from: number, to: number, bars: [number, number][]): number[] => [at(from, spine), ...bars.flatMap(([a, b]) => [at(a, spine), at(a, arm), at(b, arm), at(b, spine)]), at(to, spine), at(to, -spine), ...bars.toReversed().flatMap(([a, b]) => [at(b, -spine), at(b, -arm), at(a, -arm), at(a, -spine)]), at(from, -spine)].flat();
/** A long bed beside the road: outside and inside at either end; taller boxes stand between its lengths. */
const trough = (x0: number, w0: number, x1: number, w1: number, side: number, from: number, to: number): Planter[] => { const n = 4, box = 2.1, len = (from - to - box * (n + 1)) / n, at = line(x0, from, x1, to), out: Planter[] = []; let z = from; for (let i = 0; i <= n * 2; i++) { const b = z - (i & 1 ? len : box), w = (q: number) => side * (w0 + ((w1 - w0) * (from - q)) / (from - to)); out.push({ ring: [at(z, 0), at(z, w(z)), at(b, w(b)), at(b, 0)].flat(), high: i & 1 ? 0.6 : 0.9, recipe: i & 1 ? 5 : 4 }); z = b; } return out; };
/** The kerbed beds of the long wedge north of Adelaide Street, all along its middle. */
const wedge = Array.from({ length: 5 }, (_, i): Planter => { const at = (z: number, d: number) => { const k = (-372.5 - z) / 61.5; return [-298.15 - 10.25 * k + 0.62 * Math.sin(k * 3) * -1 + d, z]; }, a = -372.5 - i * 12.74, b = a - 10.54; return { ring: [at(a, 1.2), at(a, -1.2), at(b, -1.2), at(b, 1.2)].flat(), high: KERBED, recipe: i & 1 ? 4 : 2 }; });
const walls = (rows: [number, number, ...number[]][]): Planter[] => rows.map(([high, recipe, ...ring]) => ({ ring, high, recipe }));
/**
 * The planters that Dunington-Grubb & Stensson drew for the islands in 1961 and 1962: outlines from OpenStreetMap, straightened and kept clear of the
 * kerb; heights from the City's sheets (University Avenue Cultural Heritage Landscape Study, 2025). tools/data/streets-ground.ts lays them as green
 * ground, src/world/planting.ts builds the walls and plants them. South to north.
 */
export const AVENUE: Planter[] = downtown<Planter>([
  ...wedge,
  // Richmond to Queen: kerbed beds under the trees on both sides of the court
  ...walls([[KERBED, 3, -313.35, -464.9, -314.95, -464.9, -315.85, -478.5, -313.5, -478.5], [KERBED, 1, -313.55, -481.5, -315.9, -481.5, -316.15, -499.5, -313.9, -499.5], [KERBED, 3, -314.75, -504, -316.2, -504, -316.3, -518.6, -314.75, -518.6], [KERBED, 1, -303.95, -464.9, -306.3, -464.9, -306.4, -478.5, -304.05, -478.5], [KERBED, 3, -304.05, -481.5, -306.4, -481.5, -306.6, -499.5, -304.15, -499.5], [KERBED, 1, -304.2, -504, -306, -504, -306, -522, -304.3, -522]]),
  { ring: comb(line(-306.32, -730.2, -306.84, -782.9), -1), high: 0.45, recipe: 3 }, { ring: comb(line(-318.6, -730.2, -318.86, -782.9), 1), high: 0.65, recipe: 5 },
  // Dundas to Elm: twelve wedges, open to the lawns between them
  ...walls([[0.6, 3, -307.3, -823.7, -308.95, -823.35, -311.3, -836.15, -310.6, -837.3, -307.5, -837.95], [0.9, 5, -307.55, -842.45, -309.3, -842.3, -311.55, -855.8, -310.95, -856.7, -307.8, -857.25], [0.6, 4, -307.85, -861.5, -309.7, -861.4, -311.65, -875.1, -310.85, -876, -308.1, -876.4], [0.9, 3, -308.1, -880.9, -310, -880.6, -312.25, -893.8, -311.6, -895.1, -308.35, -895.65], [0.6, 5, -308.75, -900.05, -310.25, -899.75, -312.4, -912.8, -311.6, -914.35, -308.75, -915], [0.9, 4, -309.2, -931.9, -310.6, -931.65, -313.05, -944.5, -312.2, -946.3, -309.55, -946.75]]),
  ...[[-319.5, -823.4], [-319.7, -842.7], [-319.8, -861.6], [-319.85, -880.9], [-319.95, -900.7], [-320.1, -932.4]].map(([x, z], i): Planter => ({ ring: [0, 0, 3.1, -0.7, 3.75, -2, 1.3, -15, 0, -15].map((v, k) => (k & 1 ? z! : x!) + v), high: i & 1 ? 0.6 : 0.9, recipe: [5, 3, 1, 4, 3, 5][i]! })),
  // Elm to Edward: a trough on either side
  ...walls([[0.6, 4, -310.4, -1019.9, -312.2, -1019.9, -312.7, -1059.6, -310.9, -1059.6], [0.6, 5, -319.15, -1021, -320.9, -1021, -321.1, -1059.3, -319.35, -1059.3]]),
  // to Gerrard: the great cross, and a round one with benches
  { ring: arms(line(-316.55, -1104.6, -317.09, -1151.7), 1.36, 4.15, -1104.6, -1151.7, [[-1108.5, -1110.7], [-1120.3, -1122.5], [-1132.3, -1134.5], [-1144, -1146.2]]), high: 0.6, recipe: 4 }, { ring: Array.from({ length: 20 }, (_, i) => [-316.6 + Math.cos((i * Math.PI) / 10) * 1.6, -1098.8 - Math.sin((i * Math.PI) / 10) * 1.6]).flat(), high: 0.45, recipe: 1 },
  // to Orde: long troughs with taller boxes
  ...trough(-312.8, 1.8, -314.35, 1.5, -1, -1196.4, -1302.5), ...trough(-322.2, 1.75, -322.85, 1.75, 1, -1196.4, -1302.5),
  // to College: six bent ones around the lawns
  ...walls([[0.45, 3, -314.85, -1339.5, -315.9, -1339.5, -316.9, -1346.7, -315.9, -1354.75, -315.05, -1354.75], [0.9, 5, -315.1, -1358.4, -316.1, -1358.4, -317.4, -1366.4, -316.4, -1373.5, -315.3, -1373.5], [0.45, 0, -315.4, -1377, -316.55, -1377, -317.65, -1383.35, -317.8, -1384.6, -317.3, -1385.7, -316.5, -1386.05, -315.7, -1385.8, -315.45, -1385.2], [0.9, 3, -320.2, -1337.6, -320.65, -1336.6, -321.4, -1336.2, -322.15, -1336.6, -322.5, -1337.5, -322.6, -1345.2, -321.4, -1345.2], [0.45, 5, -321.3, -1348.8, -322.5, -1348.8, -322.6, -1364, -321.4, -1364, -320.3, -1357], [0.9, 0, -321.6, -1367.6, -322.7, -1367.6, -322.8, -1382.8, -321.6, -1382.8, -320.6, -1375.3]]),
]);
const holds = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
const reach = (r: readonly number[], x: number, z: number): number => { let b = 1e9; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n, ax = r[i]!, az = r[i + 1]!, dx = r[j]! - ax, dz = r[j + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return b; };
/** The planter at a place, or null. */
export const planterAt = (x: number, z: number): Planter | null => (x < -324 || x > -296 || z > -370 || z < -1390 ? null : (AVENUE.find((p) => holds(p.ring, x, z)) ?? null));
/** Where a tree grows that the map puts into a planter or against its wall: with earth all round its trunk. null = it has nothing to do with one. */
export function bedded(x: number, z: number): [number, number] | null {
  const own = planterAt(x, z) ?? AVENUE.find((p) => reach(p.ring, x, z) < 0.6); if (!own) return null;
  for (const room of [0.7, 0.55]) for (let d = 0; d < 2.4; d += 0.1) for (let k = 0; k < (d ? 24 : 1); k++) { const px = x + Math.cos((k * Math.PI) / 12) * d, pz = z + Math.sin((k * Math.PI) / 12) * d; if (holds(own.ring, px, pz) && reach(own.ring, px, pz) >= room) return [Math.round(px * 100) / 100, Math.round(pz * 100) / 100]; }
  return null;
}
/** Lawns beside them that the map draws as one with the planters or leaves out. */
export const AVENUE_LAWNS: number[][] = [[-311.2, -474.6, -308.7, -474.6, -308.6, -466.4, -311, -466.4], [-316.6, -1019.9, -318.7, -1019.9, -318.85, -1037.9, -316.7, -1037.9], [-312.95, -1041.3, -315.2, -1041.3, -315.4, -1059.5, -313.15, -1059.5]];
/** Ground on the islands of the avenue that is taken: the gardener's own raised beds keep off. */
export const TAKEN: number[][] = [...downtown([...PLANTERS, ...AVENUE.map((p) => p.ring), [-316.4, -599.6, -305.6, -599.6, -305.6, -588.6, -316.4, -588.6]]), ...STADIUM];
/** Turntable of the roundhouse: pivot, radius of the hole in the ground, half the width of the bridge, its direction in degrees from east over south. */
export const TURNTABLE = { x: -571, z: 518.5, r: 20.2, half: 2.1, turn: 97.9 } as const;
/** Tubs of summer flowers in the roundhouse yard: [distance from the pivot, degrees from east over south]. */
export const TUB_H = 0.9, TUBS: [number, number][] = [[23, 30], [23, 38.7], [23, 41.3], [23, 49.6], [22.7, 153], [22.7, 178.6], [22.7, 182.4], [22.7, 210], [35.1, 108.6], [35.1, 114.4]].map(([r, a]) => [TURNTABLE.x + Math.cos((a! * Math.PI) / 180) * r!, TURNTABLE.z + Math.sin((a! * Math.PI) / 180) * r!]);
const TUB_BEDS: Bed[] = TUBS.map(([x, z]) => ({ recipe: 1, full: 1, soil: [[[x - 0.52, TUB_H, z - 0.52], [x - 0.52, TUB_H, z + 0.52], [x + 0.52, TUB_H, z + 0.52], [x + 0.52, TUB_H, z - 0.52]]] }));
/** Two small planters before the doors of the CN Tower: outline of the earth, and its pieces. */
export const SQUARE_BEDS: (Bed & { ring: number[] })[] = [
  { ring: [-653, 321.7, -655.6, 321.1, -656.6, 321.7, -657.4, 322.7, -658.4, 326.2, -658.1, 327.4, -657, 328.5, -654.4, 327.6], recipe: 4, full: 1, soil: [[[-653, 0.44, 321.7], [-655.6, 0.44, 321.1], [-656.6, 0.44, 321.7], [-657.4, 0.44, 322.7], [-658.4, 0.44, 326.2], [-658.1, 0.44, 327.4], [-657, 0.44, 328.5], [-654.4, 0.44, 327.6]]] },
  { ring: [-653.7, 330.3, -654.7, 330.4, -656, 331.4, -655.5, 332.4, -654.5, 332.6], recipe: 1, full: 1, soil: [[[-653.7, 0.44, 330.3], [-654.7, 0.44, 330.4], [-656, 0.44, 331.4], [-655.5, 0.44, 332.4], [-654.5, 0.44, 332.6]]] },
];
export const BEDS: Bed[] = [...downtown<Bed>([...AQUARIUM_BEDS, ...SQUARE_BEDS, ...MEDIAN_BEDS, ...CANADA_BEDS.map((b) => ({ recipe: 1, full: 1, soil: [inside(b.ring, 0.24, 0.47)] })), ...PARK_BEDS, ...TUB_BEDS]), ...northern([...QUEENS_BEDS, ...ROM_BEDS, ...CIRCLE_BEDS], (b) => ({ ...b, soil: b.soil.map((f) => f.map(([x, y, z]): V3 => { const [u, v] = north(x, z); return [u, y, v]; })) }))];

/** A bed of any outline: cut into triangles, level. */
const level = (ring: readonly number[], y: number, recipe: number, full: number): Bed => { const t = earcut(ring as number[]), at = (i: number): V3 => [ring[i * 2]!, y, ring[i * 2 + 1]!]; return { recipe, full, soil: Array.from({ length: t.length / 3 }, (_, i) => [at(t[i * 3]!), at(t[i * 3 + 1]!), at(t[i * 3 + 2]!)]) }; };
/** Below the Gardiner (src/shared/bentway-ground.ts): beside the walk, in the square, on both islands of the skate trail, in the tubs of the Staging Grounds. */
export const BENTWAY_BEDS: Bed[] = [...[...BORDERS, ...RINK_BEDS].map((b) => level(b.ring, 0.15 + LOW, b.recipe, b.full)), level(ISLES[0]!.ring, 0.22, 0, 0.6), level(stepped(ISLES[1]!.ring, -0.3).filter((_, i) => (i >> 1) % 2 === 0), 0.61, 5, 0.8),
  ...STAGE_TUBS.map(([x, z, r, h]) => level(Array.from({ length: 12 }, (_, i) => [x + Math.cos((-i * Math.PI) / 6) * (r - 0.03), z + Math.sin((-i * Math.PI) / 6) * (r - 0.03)]).flat(), 0.15 + h - 0.1, 0, 1))];
/** Red twigs in the boxes beside the ice. */
export const BENTWAY_SHRUBS: readonly [string, number, number, number, number, number][] = BOXES.flatMap(([x, z, yaw], i) => [-0.45, 0, 0.45].map((s, k): [string, number, number, number, number, number] => ['dogwood', x + Math.cos(yaw) * s, 0.755, z - Math.sin(yaw) * s, i * 1.7 + k * 2.1, 0.55 + 0.08 * ((i + k) % 3)]));

/** Shrubs set one by one: kind (models/plants/species.ts), x, y, z, turn, size. */
export const SHRUBS: readonly [string, number, number, number, number, number][] = downtown(STATION_SHRUBS);

/** Height of the soil at a place, or null beside the bed. */
export function soilAt(b: Bed, x: number, z: number): number | null {
  for (const f of b.soil) for (let k = 2; k < f.length; k++) {
    const [p, q, r] = [f[0]!, f[k - 1]!, f[k]!], d = (q[0] - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (q[2] - p[2]), s = ((x - p[0]) * (r[2] - p[2]) - (r[0] - p[0]) * (z - p[2])) / d, t = ((q[0] - p[0]) * (z - p[2]) - (x - p[0]) * (q[2] - p[2])) / d;
    if (s >= 0 && t >= 0 && s + t <= 1) return p[1] + (q[1] - p[1]) * s + (r[1] - p[1]) * t;
  }
  return null;
}
/** How far a point of the bed is from its rim. */
export function depthIn(b: Bed): (x: number, z: number) => number {
  const key = (p: V3) => `${p[0].toFixed(1)},${p[2].toFixed(1)}`, all = b.soil.flatMap((f) => f.map((p, i): [V3, V3] => [p, f[(i + 1) % f.length]!])), seen = new Map<string, number>(); for (const [p, q] of all) { const k = [key(p), key(q)].sort().join(' '); seen.set(k, (seen.get(k) ?? 0) + 1); }
  const rim = all.filter(([p, q]) => seen.get([key(p), key(q)].sort().join(' ')) === 1); return (x, z) => { let d = 99; for (const [p, q] of rim) { const dx = q[0] - p[0], dz = q[2] - p[2], t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[2]) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(p[0] + dx * t - x, p[2] + dz * t - z)); } return d; };
}
