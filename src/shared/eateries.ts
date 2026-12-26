/**
 * Well-known places to eat whose line, counter and seats are played (sim/eateries.ts, app/platter.ts): where people queue, order, sit and stand, when the place is open and how full it is, in
 * world metres. The models take tables, stools and rails from here, too, so that nobody sits beside a chair.
 */
import { LANE as LOBLAWS_LANE } from '../models/landmarks/loblaws-plan.ts';
import { downtown } from './sheets.ts';
import { pintFloor } from './the-pint.ts';

export type XZ = readonly [x: number, z: number];
/** What is eaten there: a slice on a paper plate, a sandwich in paper, a cone, a bowl with chopsticks, a cup of coffee, a plate with a fork, baskets of dumplings. */
export const DISH = { None: 0, Slice: 1, Bun: 2, Cone: 3, Bowl: 4, Cup: 5, Plate: 6, Basket: 7, Eggs: 8 } as const;
export interface EatSeat {
  readonly kind: 'chair' | 'stool' | 'stand'; readonly x: number; /** Height of the floor there, over the road. */ readonly y: number; readonly z: number; readonly yaw: number;
  /** Way there from the counter, places in between. */ readonly way: readonly XZ[]; readonly out?: true; /** Seats in a yard: the way from there to the street. */ readonly home?: readonly XZ[]; /** Height of the table top over that floor; without one the food stays in the hand. */ readonly top?: number;
}
/** What somebody who works there does: takes orders and hands out (or shows people to their table), at the ovens, at the bench, or goes from table to table. */
export type CrewAct = 'serve' | 'oven' | 'bench' | 'wait';
export type Post = readonly [x: number, z: number, yaw: number];
export interface Eatery {
  readonly id: string; /** About the middle. */ readonly x: number; readonly z: number; readonly dish: number;
  /** Height of the floor inside; the line of the door, middle and the way out (unit vector): the steps are before it, so deep. */ readonly floor: number; readonly door: { readonly at: XZ; readonly out: XZ; readonly steps: number };
  /** The room, corners in x and z: whoever is in it stands on its floor. */ readonly room: readonly [x0: number, z0: number, x1: number, z1: number];
  /** Opening hours from Sunday on; past midnight as 25 and so on. */ readonly hours: readonly (readonly [from: number, to: number] | null)[];
  /** How full it is over the day (0..1), as corners [hour, share]; how many stand in line at most. */ readonly rush: readonly (readonly [number, number])[]; readonly most: number;
  /** The line from the one who orders out into the street. */ readonly line: readonly XZ[]; /** Ways on which people come from further off to the first place outside, the farthest point first. */ readonly from: readonly (readonly XZ[])[];
  /** Way out from the counter, and where everybody goes their own way again. */ readonly exit: readonly XZ[];
  readonly seats: readonly EatSeat[]; /** Who works there: place, which way they look, what they do. */ readonly crew: readonly (readonly [...Post, act: CrewAct, /** Where a waiter stops. */ rounds?: readonly Post[]])[];
  /** Where the food waits on the counter: middle and height of the top. */ readonly counter: readonly [x: number, y: number, z: number];
  /** Guests are shown to a table and the food is brought to them. */ readonly served?: true; /** So many sit there at once at most. */ readonly full?: number; /** The line is a matter of warm evenings: hardly anybody waits there in the cold. */ readonly mild?: true;
  /** The door stays closed: whoever sits inside is only seen through the glass, all others come and go outside. */ readonly shut?: true;
  /** On a terrace of its own: how many metres above the sidewalk one stands at a place (floors in the plan count as one sidewalk's height then), and the way from the street up to it. */ readonly up?: (x: number, z: number) => number; readonly climb?: readonly XZ[]; /** A pub: who abstains does not come. */ readonly bar?: true;
}

const between = (l: readonly (readonly [number, number])[], h: number): number => { for (let i = 1; i < l.length; i++) { const [a, p] = l[i - 1]!, [b, q] = l[i]!; if (h <= b) return h < a ? p : p + ((q - p) * (h - a)) / (b - a); } return l.at(-1)![1]; };
/** Is it open? Day of the week from Sunday on. */
export function isOpen(e: Eatery, day: number, hour: number): boolean { const a = e.hours[day], b = e.hours[(day + 6) % 7]; return (!!a && hour >= a[0] && hour < a[1]) || (!!b && hour + 24 < b[1]); }
/** Is x, z in the room? */
export const within = (e: Eatery, x: number, z: number): boolean => x > e.room[0] && x < e.room[2] && z > e.room[1] && z < e.room[3];
/** Share of the line and of the seats that is taken. */
export const fullness = (e: Eatery, hour: number): number => between(e.rush, hour);

const IN = 0.43, LEDGE = -3294.32, WEST = Math.PI / 2, WALK: readonly XZ[] = [[-3290.9, -884.35], [-3292.9, -884.9]], OUT: XZ = [-3295.35, -886.7];
/** Around Pizzeria Badiali: tables on Dovercourt with the rail before them, posts with belts at the corner. */
export const BADIALI_YARD = { tables: [[-3296.15, -883.75], [-3296.15, -881.85], [-3296.15, -879.95]] as readonly XZ[], posts: [[-3295.1, -889.1], [-3294.2, -890.2], [-3292.5, -890.75], [-3293.2, -887.8]] as readonly XZ[], rail: [[-3297.3, -885.1], [-3297.3, -878.9], [-3295.15, -878.9]] as readonly XZ[] };
export const BADIALI: Eatery = {
  id: 'badiali', x: -3292, z: -884, dish: DISH.Slice, floor: IN, door: { at: [-3294.2, -886.25], out: [-0.787, -0.616], steps: 0.72 }, room: [-3294.75, -886.95, -3286.8, -881.1],
  hours: [[11.5, 22], [11.5, 22], [11.5, 22], [11.5, 22], [11.5, 22], [11.5, 22], [11.5, 22]], rush: [[11.3, 0.3], [12.2, 0.9], [13.5, 1], [14.3, 0.55], [15.5, 0.3], [16.6, 0.45], [17.6, 0.95], [19.5, 1], [20.8, 0.8], [21.6, 0.35], [22, 0.1]], most: 17,
  line: [[-3290.5, -885.05], [-3292.6, -885.45], [-3293.66, -886.16], [-3294.6, -886.9], [-3294.35, -888.7], [-3293.3, -889.55], [-3292.1, -889.85], [-3291.1, -890.5], [-3283.4, -890.62]],
  from: [[[-3298.7, -842], [-3298.7, -886.5], [-3296.6, -889.4]], [[-3250, -891.2], [-3284, -891.6]]], exit: [...WALK, [-3293.72, -886.12], OUT, [-3297.6, -888.2]],
  seats: [
    ...[-884.6, -883.55, -882.5].map((z): EatSeat => ({ kind: 'stool', x: LEDGE + 0.42, y: IN, z, yaw: WEST, way: [[-3291.3, -884.3], [-3293.2, z]], top: 1.05 })), { kind: 'stand', x: -3292.35, y: IN, z: -886.2, yaw: 0, way: [[-3291.2, -885.9]], top: 1.05 },
    ...BADIALI_YARD.tables.flatMap(([x, z]): EatSeat[] => ([[-0.66, Math.PI], [0.66, 0]] as const).map(([d, yaw]) => ({ kind: 'chair', x, y: 0.15, z: z + d, yaw, way: [...WALK, [-3293.72, -886.12], OUT, [-3295.75, -885.4], [-3295.42, z + d]], out: true, top: 0.74 }))),
    ...[-889.3, -888.45].map((z): EatSeat => ({ kind: 'stand', x: -3291.4, y: 0.15, z, yaw: -WEST, way: [...WALK, [-3293.72, -886.12], [-3294.7, -887], [-3293.2, -888.6]], out: true, top: 0.92 })),
  ],
  crew: [[-3289.0, -885.15, WEST, 'serve'], [-3288.98, -883.6, WEST, 'serve'], [-3288.25, -883.85, -WEST, 'oven'], [-3287.95, -885.75, -WEST, 'bench']], counter: [-3289.68, 1.47, -884.85],
};

/**
 * The other places are written down in their own measure: `u` metres to the right along the front as one sees it from the street, `d` metres out from it, so that the room has d < 0; a yaw of 0 looks
 * into the room. `wall`: both ends of the front, left one first.
 */
export interface Tab { readonly k: 'two' | 'four' | 'round' | 'booth' | 'bar' | 'stand'; readonly u: number; readonly d: number; /** Guests sit left and right of it instead of before and behind it. */ readonly turn?: true; readonly out?: true; /** Seats at a round table or a bar; bars run along u, turned ones along d. */ readonly n?: number; /** Which way guests at a bar look. */ readonly yaw?: number }
export interface Plan extends Omit<Eatery, 'x' | 'z' | 'door' | 'room' | 'seats'> {
  readonly wall: readonly [number, number, number, number]; /** Middle of the door along the front, how far out its leaf is, depth of the steps. */ readonly door: { readonly at: XZ; readonly steps: number }; /** From, to, depth. */ readonly room: readonly [u0: number, u1: number, depth: number];
  readonly tabs: readonly Tab[]; /** The free way between the tables, and where one gets into it from the counter. */ readonly aisle: XZ;
  /** Seats in a yard: the free strips along the rows, the side on which one gets to them, the way out to the street. */ readonly yard?: { readonly rows: readonly number[]; readonly side: number; readonly gate: readonly XZ[] };
}
/** Half the size of a table along the line between two guests; how far hips are from its edge. */ const HALF = 0.35, HIPS = 0.31; export const ROUND = 0.6;
/** Seats around a table: place and yaw in the measure of the plan. */
export function around(t: Tab): Post[] {
  if (t.k === 'round') { const n = t.n ?? 6; return Array.from({ length: n }, (_, i): Post => { const a = ((i + 0.5) / n) * Math.PI * 2; return [t.u + Math.sin(a) * (ROUND + HIPS), t.d + Math.cos(a) * (ROUND + HIPS), a]; }); }
  if (t.k === 'bar' || t.k === 'stand') return Array.from({ length: t.n ?? 1 }, (_, i): Post => { const q = (i - ((t.n ?? 1) - 1) / 2) * 0.68; return [t.u + (t.turn ? 0 : q), t.d + (t.turn ? q : 0), t.yaw ?? 0]; });
  const o = HALF + HIPS, l: Post[] = []; for (const s of t.k === 'two' ? [0] : [-0.32, 0.32]) for (const k of [1, -1]) l.push(t.turn ? [t.u + k * o, t.d + s, (k * Math.PI) / 2] : [t.u + s, t.d + k * o, k > 0 ? 0 : Math.PI]); return l;
}
/** Which way a front looks, as the turn about y that brings +z there. */
export const facing = ([x0, z0, x1, z1]: Plan['wall']): number => Math.atan2(-(z1 - z0), x1 - x0);
/** The way from the counter to a seat, in the measure of the plan: down the aisle and in along the row; to a round table between it and the next one, and round the open door to the one at the window. */
function wayTo(p: Plan, t: Tab, [u, d]: Post): XZ[] {
  const { aisle, yard } = p; if (t.out && yard) { const row = rowOf(yard, t, d); return p.shut ? [p.line[0]!, [yard.side, p.line[0]![1]], [yard.side, row], [u, row]] : [...p.exit.slice(0, 3), [yard.side, p.exit[2]![1]], [yard.side, row], [u, row]]; }
  if (t.k !== 'round' || Math.abs(d - t.d) < 0.1 && (u > t.u) === (aisle[0] > t.u)) return [aisle, [aisle[0], d]];
  const k = d > t.d + 0.1 ? 1 : -1, m = Math.min(t.d + k * 1.5, -0.5), s = Math.sign(aisle[0] - t.u); return m > -1.5 ? [aisle, [aisle[0], -1.65], [t.u + s * 1.6, -1.65], [t.u + s * 1.2, m], [u, m]] : [aisle, [aisle[0], m], [u, m]];
}
/** The free strip of the yard behind a seat. */
const rowOf = (y: NonNullable<Plan['yard']>, t: Tab, d: number): number => { const want = d + Math.sign(d - t.d) * 0.3; return y.rows.reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)); };
/** Turns a plan into places in the world. */
export function eatery(p: Plan): Eatery {
  const { wall, tabs, aisle, yard, room, door, ...rest } = p, a = facing(wall), c = Math.cos(a), s = Math.sin(a), at = ([u, d]: XZ): XZ => [wall[0] + u * c + d * s, wall[1] - u * s + d * c], post = ([u, d, y]: Post): Post => [...at([u, d]), a + y] as unknown as Post, q = [at([room[0], -0.12]), at([room[1], -0.12]), at([room[1], -room[2]]), at([room[0], -room[2]])], X = q.map((v) => v[0]), Z = q.map((v) => v[1]), mid = at([(room[0] + room[1]) / 2, -2]);
  return {
    ...rest, x: mid[0], z: mid[1], door: { at: at(door.at), out: [s, c], steps: door.steps }, room: [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)], line: p.line.map(at), ...(p.climb && { climb: p.climb.map(at) }), from: p.from.map((l) => l.map(at)), exit: p.exit.map(at), counter: [...at([p.counter[0], p.counter[2]])].flatMap((v, i) => (i ? [p.counter[1], v] : [v])) as unknown as Eatery['counter'],
    seats: tabs.flatMap((t) => around(t).map(([u, d, y]): EatSeat => { const [x, z] = at([u, d]), way = wayTo(p, t, [u, d, y]), row = t.out && yard ? rowOf(yard, t, d) : 0; return { kind: t.k === 'bar' ? 'stool' : t.k === 'stand' ? 'stand' : 'chair', x, z, y: t.out ? 0.15 : p.floor, yaw: a + y, way: way.map(at), ...(t.out && { out: true as const }), ...(t.out && yard && { home: ([[u, row], [yard.side, row], ...yard.gate, p.exit.at(-1)!] as XZ[]).map(at) }), ...(t.k === 'bar' ? { top: 1.05 } : t.k !== 'stand' && { top: 0.74 }) }; })),
    crew: p.crew.map(([u, d, y, act, r]) => [...post([u, d, y]), act, ...(r ? [r.map(post)] : [])] as unknown as Eatery['crew'][number]),
  };
}
const daily = (a: number, b: number): (readonly [number, number])[] => Array.from({ length: 7 }, () => [a, b] as const), /** They come along the pavement from both sides, `l` and `r` metres away: no further than the next side street. */ BOTH = (out: number, u: number, l = 46, r = 46): Plan['from'] => [[[u - l, out], [u - Math.min(7, l / 2), out]], [[u + r, out], [u + Math.min(7, r / 2), out]]];

/** Rol San, 388 and 390 Spadina Avenue: two houses, one kitchen, dim sum all day. u 0 to 4.32 is 388. */
export const ROL_SAN: Plan = {
  id: 'rol-san', dish: DISH.Basket, served: true, full: 26, wall: [-1144.5, -1315.63, -1144.42, -1324.86], floor: 0.2, door: { at: [5.5, -0.35], steps: 0.3 }, room: [0.2, 9.03, 11.6],
  hours: daily(10, 23.5), rush: [[10, 0.35], [11.5, 0.9], [13.5, 1], [15.5, 0.45], [17.5, 0.75], [19.5, 0.9], [21.5, 0.55], [23.5, 0.25]], most: 6,
  line: [[5.5, -1.7], [5.5, 0.55], [4.7, 0.75], [1.2, 0.75]], from: BOTH(2.4, 5, 35, 38), exit: [[5.5, -1.9], [5.5, -0.9], [5.5, 0.9], [6.6, 2.4]], aisle: [5.45, -2.2],
  tabs: [{ k: 'round', u: 1.75, d: -1.75, n: 6 }, { k: 'round', u: 1.75, d: -4.75, n: 6 }, { k: 'round', u: 1.75, d: -7.75, n: 6 }, { k: 'four', u: 7.9, d: -1.75 }, { k: 'four', u: 7.9, d: -4.0 }, { k: 'four', u: 7.9, d: -6.25 }, { k: 'four', u: 7.9, d: -8.5 }],
  crew: [[6.55, -2.12, Math.PI, 'serve'], [4.4, -10.2, Math.PI, 'bench'], [5.4, -4, 0, 'wait', [[5.9, -4.0, -Math.PI / 2], [3.5, -4.75, Math.PI / 2], [5.4, -9.3, 0], [5.9, -6.25, -Math.PI / 2], [3.5, -7.75, Math.PI / 2], [5.4, -9.3, 0]]]], counter: [6.55, 1.2, -1.7],
};
/** King's Noodle, 296 Spadina Avenue: soup is cooked in the window, roast duck hangs over it. The house begins at its neighbour's front, so u starts at 7.4. */
export const KINGS: Plan = {
  id: 'kings-noodle', dish: DISH.Bowl, served: true, full: 20, wall: [-1147.3, -1042.44, -1147.09, -1057.72], floor: 0.2, door: { at: [11.35, -0.4], steps: 0.3 }, room: [7.5, 15.1, 12.4],
  hours: daily(9, 20.5), rush: [[9, 0.3], [11.8, 0.9], [13.6, 1], [15, 0.4], [17.5, 0.75], [19, 0.85], [20.5, 0.3]], most: 4,
  line: [[11.35, -1.75], [11.35, 0.55], [12.2, 0.8], [14.6, 0.8]], from: BOTH(2.8, 11, 19), exit: [[11.35, -1.9], [11.35, -0.9], [11.35, 0.9], [10.4, 2.4]], aisle: [11.35, -4.0],
  tabs: [{ k: 'four', u: 13.8, d: -2.4 }, { k: 'four', u: 13.8, d: -4.7 }, { k: 'four', u: 13.8, d: -7.0 }, { k: 'four', u: 13.8, d: -9.3 }, { k: 'four', u: 8.9, d: -5.6 }, { k: 'four', u: 8.9, d: -7.9 }, { k: 'four', u: 8.9, d: -10.2 }],
  crew: [[12.3, -1.7, Math.PI / 2 + 0.6, 'serve'], [8.85, -1.75, Math.PI, 'bench'], [11.3, -6, 0, 'wait', [[12.3, -4.7, -Math.PI / 2], [10.4, -5.6, Math.PI / 2], [11.3, -11.3, 0], [12.3, -7.0, -Math.PI / 2], [10.4, -7.9, Math.PI / 2], [11.3, -11.3, 0]]]], counter: [8.85, 1.12, -1.1],
};
/** Global Cheese, 76 Kensington Avenue: a long case on the left, wheels and sticks of cheese behind it and over it. Nobody eats there. */
export const CHEESE: Plan = {
  id: 'global-cheese', dish: DISH.None, wall: [-1281.4, -1266.3, -1281.24, -1277.39], floor: 0.2, door: { at: [2.95, -0.35], steps: 0.3 }, room: [0.25, 5.65, 12.2],
  hours: daily(9, 19), rush: [[9, 0.2], [11, 0.6], [13, 0.8], [15, 0.8], [17, 0.7], [19, 0.3]], most: 6,
  line: [[2.55, -3.1], [2.75, -1.6], [2.95, 0.6], [3.8, 0.9], [5.4, 0.9]], from: BOTH(1.9, 3, 46, 11), exit: [[2.7, -3.0], [3.1, -1.5], [3.1, 0.8], [2.2, 2.0]], aisle: [3.2, -3],
  tabs: [], crew: [[0.8, -3.1, -Math.PI / 2, 'serve'], [0.8, -5.6, -Math.PI / 2, 'bench']], counter: [1.5, 1.32, -3.1],
};
/** Bang Bang, 93A Ossington Avenue: ice cream over a counter, no seats; on warm evenings the line goes down the street. Closed on Mondays. */
export const BANG_BANG: Plan = {
  id: 'bang-bang', dish: DISH.Cone, mild: true, wall: [-2995.26, -809.81, -2995.5, -803.44], floor: 0.3, door: { at: [1.9, -0.3], steps: 0.55 }, room: [0.2, 6.17, 9.4],
  hours: [[12, 22], null, [14, 22], [14, 22], [14, 22], [12, 22], [12, 22]], rush: [[12, 0.25], [14, 0.45], [16, 0.7], [18, 0.6], [19.5, 0.95], [21, 1], [22, 0.35]], most: 15,
  line: [[3.2, -3.0], [2.8, -1.9], [2.35, -0.95], [2.35, 0.75], [3.4, 1.0], [13.5, 1.0]], from: BOTH(2.2, 3, 40, 40), exit: [[2.6, -3.1], [1.5, -2.2], [1.45, -0.9], [1.45, 0.8], [0.2, 2.0]], aisle: [1.5, -2.2],
  tabs: [{ k: 'stand', u: -1.4, d: 0.75, n: 3, yaw: Math.PI, out: true }, { k: 'stand', u: -5.2, d: 0.75, n: 3, yaw: Math.PI, out: true }], crew: [[4.85, -3.0, Math.PI / 2, 'serve'], [4.85, -4.9, Math.PI / 2, 'bench']], counter: [4.05, 1.37, -3.0],
};
/** Terroni, 720 Queen Street West: a narrow house, tables on the left, the bar on the right. */
export const TERRONI: Plan = {
  id: 'terroni', dish: DISH.Plate, served: true, full: 15, wall: [-2201.21, -572.9, -2196.91, -572.73], floor: 0.25, door: { at: [1.45, -0.35], steps: 0.4 }, room: [0.15, 4.15, 14.6],
  hours: daily(11.5, 22), rush: [[11.5, 0.3], [12.6, 0.8], [14, 0.6], [15.5, 0.3], [18, 0.75], [19.5, 1], [21, 0.7], [22, 0.3]], most: 4,
  line: [[1.75, -1.7], [1.45, 0.6], [2.4, 0.8], [6.5, 0.8]], from: BOTH(2.0, 1.5, 30, 30), exit: [[1.5, -1.8], [1.45, -0.9], [1.45, 0.8], [0.6, 2.0]], aisle: [1.52, -2.2],
  tabs: [{ k: 'two', u: 0.6, d: -2.3 }, { k: 'two', u: 0.6, d: -4.25 }, { k: 'two', u: 0.6, d: -6.2 }, { k: 'two', u: 0.6, d: -8.15 }, { k: 'bar', u: 2.24, d: -4.9, n: 6, turn: true, yaw: -Math.PI / 2 }, { k: 'four', u: 3.05, d: -9.6 }, { k: 'four', u: 3.05, d: -11.7 }],
  crew: [[2.6, -1.5, Math.PI / 2 + 0.5, 'serve'], [3.4, -4.4, Math.PI / 2, 'bench'], [1.5, -5, 0, 'wait', [[1.4, -4.25, Math.PI / 2], [1.6, -9.6, -Math.PI / 2], [1.5, -13.2, 0], [1.4, -8.15, Math.PI / 2], [1.6, -11.7, -Math.PI / 2], [1.5, -13.2, 0]]]], counter: [2.8, 1.07, -3.2],
};
/** Banh Mi Boys, 392 Queen Street West, in the second of four fronts of one house: order at the back, eat at the ledges or take it along. u 6.91 to 11.92. */
export const BANH_MI: Plan = {
  id: 'banh-mi-boys', dish: DISH.Bun, wall: [-1188.11, -552.15, -1165.63, -551.78], floor: 0.2, door: { at: [9.75, -0.35], steps: 0.3 }, room: [7.05, 11.8, 9.8],
  hours: daily(11, 22), rush: [[11, 0.3], [12.3, 0.95], [13.5, 1], [15, 0.45], [17.5, 0.8], [19, 0.9], [20.5, 0.5], [22, 0.2]], most: 8,
  line: [[9.3, -5.0], [9.5, -2.6], [9.75, -0.9], [9.75, 0.7], [10.8, 0.9], [18, 0.9]], from: BOTH(2.0, 9.5, 24, 24), exit: [[9.8, -4.8], [10.1, -2.6], [9.45, -0.9], [9.45, 0.8], [8.4, 1.75]], aisle: [9.7, -3.4],
  tabs: [{ k: 'bar', u: 7.72, d: -2.4, n: 4, turn: true, yaw: Math.PI / 2 }, { k: 'bar', u: 11.12, d: -2.9, n: 4, turn: true, yaw: -Math.PI / 2 }], crew: [[9.3, -6.55, Math.PI, 'serve'], [8.2, -6.55, Math.PI, 'bench'], [10.5, -6.55, Math.PI, 'bench']], counter: [9.3, 1.22, -5.75],
};
/** Gusto 101, 101 Portland Street: a glass front set back behind a yard with long tables; to the left the brick house of Jimmy's Coffee and a tower of rusty steel. */
export const GUSTO: Plan = {
  id: 'gusto', dish: DISH.Plate, served: true, full: 28, wall: [-1538.18, -251.35, -1538.24, -244.42], floor: 0.2, door: { at: [1.85, -0.35], steps: 0.3 }, room: [0.2, 6.73, 11.6],
  hours: [[11, 22], [11.75, 23], [11.75, 23], [11.75, 23], [11.75, 23], [11.75, 23], [11, 23]], rush: [[11, 0.3], [12.6, 0.85], [14, 0.6], [16, 0.35], [18, 0.85], [19.5, 1], [21, 0.8], [23, 0.3]], most: 6,
  line: [[2.0, -1.75], [1.85, 0.75], [2.6, 0.95], [5.9, 0.95], [6.35, 1.6]], from: [[[-32, 8.4], [5.6, 8.4], [6.4, 6.9], [6.4, 3.2]], [[38, 8.4], [7.2, 8.4], [6.4, 6.9], [6.4, 3.2]]], exit: [[2.0, -1.9], [1.7, -0.9], [1.7, 1.3], [6.2, 1.35], [6.4, 4], [6.4, 7], [5, 8.6]], aisle: [2.0, -2.4], yard: { rows: [1.35, 3.62, 5.73], side: 5.2, gate: [[6.1, 4.9], [6.1, 7.4]] },
  tabs: [{ k: 'two', u: 0.75, d: -2.4 }, { k: 'two', u: 0.75, d: -4.4 }, { k: 'two', u: 0.75, d: -6.4 }, { k: 'four', u: 3.75, d: -2.4 }, { k: 'four', u: 5.4, d: -2.4 }, { k: 'four', u: 3.75, d: -4.6 }, { k: 'four', u: 5.4, d: -4.6 }, { k: 'four', u: 3.75, d: -6.8 }, { k: 'four', u: 5.4, d: -6.8 }, ...[2.55, 4.7].flatMap((d) => [1.55, 2.78, 4.01].map((u): Tab => ({ k: 'four', u, d, out: true })))],
  crew: [[1.0, -1.3, Math.PI - 0.5, 'serve'], [4.2, -10.0, Math.PI, 'bench'], [5.6, -10.0, Math.PI, 'oven'], [2.0, -5, 0, 'wait', [[2.6, -4.6, -Math.PI / 2], [1.7, -4.4, Math.PI / 2], [2.6, -8.7, -0.5], [2.6, -6.8, -Math.PI / 2], [1.7, -6.4, Math.PI / 2], [2.6, -8.7, -0.5]]]], counter: [4.2, 1.12, -9.5],
};
/** The Senator, 249 Victoria Street: the oldest diner in town, booths on the left, a counter with stools on the right. Brunch at the weekend, dinner from Tuesday to Saturday, closed on Mondays. */
export const SENATOR: Plan = {
  id: 'senator', dish: DISH.Eggs, served: true, full: 18, wall: [417.37, -886.47, 417.45, -881.4], floor: 0.2, door: { at: [2.38, -0.35], steps: 0.3 }, room: [0.2, 4.87, 14],
  hours: [[9.5, 14], null, [17, 20], [17, 20], [17, 20], [17, 20], [9.5, 20]], rush: [[9.5, 0.5], [11, 0.95], [12.5, 0.9], [14, 0.4], [15.5, 0.2], [17, 0.5], [18.3, 0.95], [20, 0.4]], most: 5,
  line: [[2.38, -1.6], [2.38, 0.6], [1.6, 0.85], [-2.6, 0.85]], from: BOTH(1.9, 2.4, 25, 30), exit: [[2.38, -1.7], [2.38, -0.9], [2.38, 0.8], [3.2, 2.2]], aisle: [2.12, -2.4],
  tabs: [{ k: 'booth', u: 0.86, d: -2.75 }, { k: 'booth', u: 0.86, d: -4.9 }, { k: 'booth', u: 0.86, d: -7.05 }, { k: 'booth', u: 0.86, d: -9.2 }, { k: 'bar', u: 2.95, d: -6.1, n: 7, turn: true, yaw: -Math.PI / 2 }],
  crew: [[3.0, -2.0, Math.PI / 2 + 0.7, 'serve'], [4.15, -5.2, Math.PI / 2, 'bench'], [2.1, -5, 0, 'wait', [[2.0, -4.9, Math.PI / 2], [2.1, -11.4, 0], [2.0, -7.05, Math.PI / 2], [2.1, -11.4, 0], [2.0, -2.75, Math.PI / 2], [2.1, -11.4, 0]]]], counter: [3.35, 1.12, -2.9],
};
/**
 * The Pint, 277 Front Street West: a pub for watching games, behind the long glass wall towards John Street, with tables on the terrace before it. u runs south from the middle of the block, d out over the terrace. Hours as on
 * its door, the lay-out of the room follows pictures only roughly.
 */
export const PINT: Plan = {
  id: 'the-pint', dish: DISH.Plate, served: true, bar: true, full: 46, mild: true, wall: [-680, 186, -680, 210], floor: 0.15, up: pintFloor, door: { at: [1.5, -0.35], steps: 0.3 }, shut: true, room: [0.2, 23.8, 8],
  hours: [[11, 26], [11.5, 26], [11.5, 26], [11.5, 26], [11.5, 26], [11.5, 26.5], [11, 26.5]], rush: [[11, 0.2], [12.5, 0.6], [14, 0.4], [16.5, 0.5], [18.5, 0.95], [20.5, 1], [23, 0.9], [25, 0.6], [26.5, 0.2]], most: 4,
  line: [[1.5, 0.9], [0.5, 0.8], [-0.6, 0.85], [-1.7, 0.75]], from: [[[-31, 42], [-31.4, 9], [-30.6, 3.4]], [[-31.4, -34], [-31.4, -2.5], [-30.6, 2.6]]], climb: [[-28.6, 3], [-18, 3], [-14.6, 2.6]],
  exit: [[1.5, 0.9], [-3, 1.9], [-14.6, 2.6], [-18, 3], [-28.6, 3], [-31.6, 4.5]], aisle: [1.6, -3.35], yard: { rows: [0.42, 2.9, 5.3], side: 2.35, gate: [[1.6, 2.9], [-14.6, 2.6], [-18, 3], [-28.6, 3]] },
  tabs: [...[3.7, 6.5, 9.3, 12.1, 14.9, 17.7].map((u): Tab => ({ k: 'four', u, d: -1.7 })), { k: 'bar', u: 11.4, d: -4.35, n: 11, yaw: 0 }, ...[1.75, 4.1].flatMap((d) => [4.2, 6.6, 9, 11.4, 13.8, 16.2, 18.6].map((u): Tab => ({ k: 'four', u, d, out: true })))],
  crew: [[8.6, -6.05, Math.PI, 'serve'], [13.6, -6.05, Math.PI, 'bench'], [2.6, -3.4, 0, 'wait', [[3.9, -3.35, 0], [4.6, -5.6, -Math.PI / 2], [9.5, -3.35, 0], [14.7, -3.35, 0], [19.6, -3.35, Math.PI / 2], [6.7, -3.35, 0]]]], counter: [8.6, 1.25, -5.3],
};
/** A rectangle in the measure of a plan as a ring in the world. */
const about = (p: Plan, u0: number, u1: number, d0: number, d1: number): number[] => { const [x0, z0] = p.wall, a = facing(p.wall), c = Math.cos(a), s = Math.sin(a); return [[u0, d0], [u0, d1], [u1, d1], [u1, d0]].flatMap(([u, e]) => [x0 + u! * c + e! * s, z0 - u! * s + e! * c]); };
/** Before these fronts the loose things of the street (awnings of the market, cartons, a patio of the city's own) are left out, see world/extras.ts: rings in the world. */
export const OWN_FRONTS: readonly (readonly number[])[] = downtown([...([[ROL_SAN, 0, 9.2, 0.9], [KINGS, 7.2, 15.3, 1.6], [CHEESE, -0.6, 5.7, 1.6], [BANG_BANG, 0, 6.4, 2.5], [TERRONI, 0, 4.3, 1.2], [BANH_MI, 7, 11.9, 1.8], [GUSTO, -3.2, 7.6, 7.7], [SENATOR, 0, 5.1, 1.6], [PINT, -29, 25, 6.4]] as const).map(([p, u0, u1, d]) => about(p, u0, u1, -1, d)), LOBLAWS_LANE]);
/** Their houses as a whole: what the city had painted on those walls is gone, see world/prints.ts. */
export const OWN_HOUSES: readonly (readonly number[])[] = downtown(([[ROL_SAN, -0.5, 10, -30], [KINGS, -0.5, 15.8, -27], [CHEESE, -0.5, 11.6, -30], [BANG_BANG, -0.5, 7, -14], [TERRONI, -0.8, 4.8, -29], [BANH_MI, -0.5, 23.2, -17], [GUSTO, -21.7, 27, -28], [SENATOR, -0.5, 6, -32], [PINT, -31, 37, -45]] as const).map(([p, u0, u1, d]) => about(p, u0, u1, d, 7)));
/** Those places, each with its room in the world. */
export const EATERIES: readonly Eatery[] = downtown([BADIALI, ...[ROL_SAN, KINGS, CHEESE, BANG_BANG, TERRONI, BANH_MI, GUSTO, SENATOR, PINT].map(eatery)]);
