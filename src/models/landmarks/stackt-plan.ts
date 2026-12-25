/**
 * STACKT market, the plan: every container with its place, its storey and its paint, the cut-out fronts, the rooms one can walk into, the ground between them.
 * Laid out from photographs taken straight down, OpenStreetMap and the city's survey (docs/credits/landmarks.md). Metres in the frame of the market: x east, z south.
 */

export const OX = -1843.8, OZ = 163, YAW = -0.016;
const CY = Math.cos(YAW), SY = Math.sin(YAW);
/** The market's own plan to the world's (no import here: the simulation reads this file, too). */
export const W = (ring: readonly number[]): number[] => { const o: number[] = []; for (let i = 0; i < ring.length; i += 2) o.push(OX + ring[i]! * CY + ring[i + 1]! * SY, OZ - ring[i]! * SY + ring[i + 1]! * CY); return o; };
/** A steel box of the usual kind: width, height, lengths of a long and a short one. */
export const WIDE = 2.438, TALL = 2.896, LONG = 12.19, SHORT = 6.06;
/** Pavement, undersides of the three storeys (the upper two along Bathurst Street lie on steel beams), floor of the shops. */
export const G = 0.15, Y1 = 0.17, Y2 = 3.066, Y3 = 5.962, B2 = 3.174, B3 = 6.07, FLOOR = 0.235;
/** Head of the cut-out fronts, ceiling inside. */
export const HEAD = 2.52, CEIL = 2.78;

export type Paint = 'black' | 'yellow' | 'pink' | 'white' | 'green' | 'blue' | 'grey' | 'rust';
/** Sides seen along the direction of a box: `a` where it begins, `b` where it ends, `l` left, `r` right. */
export type Side = 'a' | 'b' | 'l' | 'r';
export interface Box {
  x: number; z: number; /** Underside. */ y: number; /** Unit vector along it. */ d: readonly [number, number]; len: number; h: number; w: number; paint: Paint;
  /** Side doors with their locking rods are seen at this end. */ rods?: Side; /** Painted differently on one side. */ mural?: Partial<Record<Side, number>>; /** Stands on its end. */ up?: true; /** Its roof is the grey-blue of the low ones. */ pale?: boolean; /** Code letters on the sides. */ code?: boolean;
  /** Hatches with a counter, from … to along that side. */ hatch?: Partial<Record<Side, readonly (readonly [number, number])[]>>;
}
const box = (x: number, z: number, y: number, d: readonly [number, number], len: number, o: Partial<Box> = {}): Box => ({ x, z, y, d, len, h: TALL, w: WIDE, paint: 'black', pale: y < 1, ...o });
const EAST = [1, 0] as const, SOUTH = [0, 1] as const;
/** East–west and north–south ones by their middle. */
const ew = (x: number, z: number, y = Y1, len = LONG, o: Partial<Box> = {}): Box => box(x, z, y, EAST, len, o), ns = (x: number, z: number, y = Y1, len = LONG, o: Partial<Box> = {}): Box => box(x, z, y, SOUTH, len, o);
/** Grid of boxes side by side. */ export const PITCH = 2.475;

/** Bathurst Street: twelve long ones side by side with their doors to the street, north to south. */
export const EB = { x0: 40.11, x1: 52.3, z0: -17.4 } as const;
export const bz = (i: number): number => EB.z0 + (i + 0.5) * PITCH;
/** Middle block, south: seven from west to east; middle block, north: eight; the short row on the north side of the courtyard: six. */
export const MS = { x0: 11.4, z0: -0.05, z1: 12.14 } as const, MN = { x0: 16.45, z0: -17.2, z1: -5.01 } as const, NR = { x0: -0.2, z0: -11.1, z1: -5.04 } as const;
export const mx = (i: number): number => MS.x0 + (i + 0.5) * PITCH, nx = (i: number): number => MN.x0 + (i + 0.5) * PITCH, rx = (i: number): number => NR.x0 + (i + 0.5) * PITCH;
/** West block: rows of long ones, 0 the northernmost, whose last column has eight. */
export const WB = { x1: -5.1, z0: -7.35 } as const;
export const wz = (i: number): number => WB.z0 + (i + 0.5) * PITCH;
/** Four side by side that make one hall, and the six at the west end. */
export const HALL = { x0: -27.3, x1: -17.4, z0: 0.05, z1: 12.24 } as const, FAR = { x0: -54.9, z0: 0.05, z1: 12.24 } as const;
export const hx = (i: number): number => HALL.x0 + (i + 0.5) * PITCH, fx = (i: number): number => FAR.x0 + (i + 0.5) * PITCH;

/** Floor of the sunken yard, and the direction of what stands in it. */
export const LOW = -0.62; const K = [0.9833, 0.182] as const;
const D1 = [0.638, -0.77] as const, E1 = [0.77, 0.638] as const, D4 = [0.619, -0.785] as const;
const go = (x: number, z: number, d: readonly [number, number], s: number): [number, number] => [x + d[0] * s, z + d[1] * s];
const six = [0, 1, 2, 3, 4, 5] as const;

export const BOXES: readonly Box[] = [
  // Bathurst Street: the ground floor, and the row in front of it to the west, whose cut-out side looks on the lane of the middle
  ...Array.from({ length: 12 }, (_, i) => ew(46.205, bz(i))), ns(38.7, 6.15),
  // on their roof two rows from north to south, a short one at the south end, and the double row over the street, shifted against each other
  ns(43.72, -6.35, Y2), ns(41.45, 6.1, Y2, LONG, { mural: { r: 0 } }), ew(45.75, 10.95, Y2, SHORT, { mural: { r: 1 } }),
  ns(51.2, -9.5, B2, SHORT, { code: true }), ns(53.1, -3.25, B2, SHORT, { code: true }), ns(51.3, 2.95, B2, SHORT, { code: true }), ns(53.1, 9.12, B2, SHORT, { code: true, mural: { l: 6 } }),
  ns(52.85, -9.5, B3, SHORT, { code: true }), ns(51.5, -3.25, B3, SHORT, { code: true }), ns(53, 2.95, B3, SHORT, { code: true }), ns(51.75, 9.12, B3, SHORT, { code: true }),
  ew(48.3, -16.16, B2, SHORT), ew(48.3, -16.16, B3, SHORT, { rods: 'a' }),
  // the gate: one on its end carries the south end of a long one, the block the other
  ns(53.2, 17, B3, 9.6, { code: true }), { ...ew(53.2, 20.35, 0, WIDE, { up: true }), h: 6.06, w: 2.896 }, { ...ew(53.35, -16.5, 0, WIDE, { up: true }), h: 6.06, w: 2.438 },
  // middle, south and north; the short row
  ...[0, 1, 2, 3, 4, 5, 6].map((i) => ns(mx(i), 6.045)), { ...ns(9.95, 9.95, Y1, 4.2), w: 2.7 }, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ns(nx(i), -11.105)), ...six.map((i) => ns(rx(i), -8.07, Y1, SHORT)),
  // west block: three long rows, the last column down to the lane, the hall of four, the six at the end
  ...[-48.35, -35.95, -23.6, -11.2].flatMap((x, k) => [0, 1, 2].slice(k ? 0 : 1).map((r) => ew(x, wz(r)))), ew(-33.7, wz(3)), ...[3, 4, 5, 6, 7].map((r) => ew(-11.2, wz(r))),
  ...[0, 1, 2, 3].map((i) => ns(hx(i), 6.145)), ...six.map((i) => ns(fx(i), 6.145, Y1, LONG, i ? {} : { mural: { r: 2 } })),
  // on its roof the corner in the west
  ns(-53.68, 1.3, Y2, LONG), ew(-46.2, wz(1), Y2, LONG, { rods: 'b' }),
  // the zigzag: on the first roof in the west, over the courtyard on the third storey, down again in the east
  box(-18.45, 1.6, Y2, E1, LONG, { rods: 'a' }), box(-9.55, 2.51, Y2, D1, LONG), box(...go(-4.45, -3.72, D1, 0.4), Y3, D1, LONG, { mural: { r: 3, l: 8 } }),
  box(1.61, -8.21, Y3, E1, SHORT, { mural: { r: 4, l: 8, a: 8 } }), box(8.66, -2.36, Y3, E1, LONG, { mural: { r: 5 } }), box(14.68, 2.33, Y2, E1, SHORT, { mural: { r: 9 } }),
  box(...go(17.2, 5.93, D4, 3.03), Y2, D4, SHORT, { rods: 'a' }), box(...go(17.2, 5.93, D4, 12.17), Y2, D4, LONG), box(...go(17.2, 5.93, D4, 21.32), Y2, D4, SHORT),
  // the kitchens in the sunken yard, turned a little, with hatches to the north; stores and cold rooms behind the beer garden
  box(14, 23.29, LOW, K, LONG, { hatch: { l: [[1.2, 3.4], [4.6, 6.8], [8.2, 11]] }, mural: { l: 0 } }), box(21.5, 24.66, LOW, K, 2.99), box(13.52, 28.62, LOW, K, LONG, { hatch: { l: [[1.4, 4.4], [6.4, 9.4]] } }), box(21.02, 29.99, LOW, K, 2.99),
  ns(48.95, 21.75, LOW, 9.2, { hatch: { r: [[3.2, 6]] } }), ns(46.4, 33.1, LOW, 9.4, { hatch: { r: [[2.2, 5.4]] } }), ns(50.1, 34.2, LOW, 4.6, { paint: 'white' }), ns(26.8, 33.4, LOW, SHORT, { paint: 'black' }), box(5.1, 29.6, LOW, [0.93, -0.367], 4.4, { paint: 'yellow', hatch: { l: [[0.6, 2], [2.4, 3.8]] } }), box(18.2, 32.4, LOW, K, 3.6, { paint: 'grey', h: 2.3 }), box(11.2, 31.3, LOW, K, 3.6, { paint: 'grey', h: 2.3 }),
  // the west yard: tacos, a store, the painted ones along the fence in the north
  ew(-79, 17.4, G, SHORT, { paint: 'white', hatch: { l: [[0.5, 2.5], [3.5, 5.5]] } }), ew(-86.3, 17.7, G, SHORT), ew(-82, -14.6, G, LONG, { mural: { r: 8 } }), ew(-69, -14.6, G, LONG, { paint: 'blue' }),
  // a store beside the ball court
  ew(-9.6, -24.6, G, SHORT),
  ew(36.5, -13.55, Y2, LONG, { mural: { r: 1 } }), ew(-1.4, -6.1, Y2, LONG, { mural: { l: 7, a: 7 } }),
];

/** What a front leads to: a room of ours by its name, or pictures of rooms (halls.ts). */
export interface Front { /** On the line x = at or z = at, seen from this side. */ on: 'e' | 'w' | 's' | 'n'; at: number; from: number; to: number; v0: number; v1: number; /** `duo` two leaves of a door between narrow lights, `lights` fixed ones, `gap` nothing but the frame. */ kind: 'duo' | 'lights' | 'gap'; room?: string; hall?: string; /** Lights beside each other. */ n?: number }
const duo = (on: Front['on'], at: number, mid: number, what: { room?: string; hall?: string }): Front => ({ on, at, from: mid - 1.06, to: mid + 1.06, v0: FLOOR - 0.02, v1: HEAD, kind: 'duo', ...what });
const lights = (on: Front['on'], at: number, from: number, to: number, n: number, what: { room?: string; hall?: string }): Front => ({ on, at, from, to, v0: FLOOR + 0.06, v1: HEAD, kind: 'lights', n, ...what });
const E = 52.3, S1 = MS.z1, WE = -11.2 + LONG / 2;
export const FRONTS: readonly Front[] = [
  // Bathurst Street, from the north
  ...[0, 1, 4, 7, 8, 9].map((i) => duo('e', E, bz(i), { hall: 'stacktStreet' })), ...[2, 3].map((i) => duo('e', E, bz(i), { room: 'sneakers' })), ...[5, 6].map((i) => duo('e', E, bz(i), { room: 'coffee' })), duo('e', E, bz(10), { room: 'flowers' }), duo('e', E, bz(11), { room: 'gifts' }),
  lights('s', bz(11) + WIDE / 2, 42.1, 50, 4, { room: 'gifts' }),
  // the lane in the middle: coats
  lights('w', 38.7 - WIDE / 2, 0.75, 3.1, 1, { room: 'coats' }), duo('w', 38.7 - WIDE / 2, 4.75, { room: 'coats' }), lights('w', 38.7 - WIDE / 2, 6.4, 11.5, 2, { room: 'coats' }),
  // middle block, south
  ...[0, 1].map((i) => duo('s', S1, mx(i), { room: 'bar' })), duo('w', mx(0) - WIDE / 2, 1.9, { room: 'bar' }), lights('w', mx(0) - WIDE / 2, 3.35, 7.5, 3, { room: 'bar' }),
  duo('s', S1, mx(2), { hall: 'stacktLane' }), duo('s', S1, mx(3), { room: 'scoops' }), duo('s', S1, mx(4), { hall: 'stacktLane' }), ...[5, 6].map((i) => duo('s', S1, mx(i), { room: 'records' })),
  // middle block, north
  ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => duo('s', MN.z1, nx(i), { hall: 'stacktNorth' })),
  // the short row
  ...[0, 1].map((i) => duo('s', NR.z1, rx(i), { room: 'vintage' })), duo('s', NR.z1, rx(2), { hall: 'stacktRow' }), duo('s', NR.z1, rx(3), { room: 'barber' }), duo('s', NR.z1, rx(4), { room: 'nails' }), duo('s', NR.z1, rx(5), { hall: 'stacktRow' }),
  // west block, on the courtyard, the hall, the end
  ...[1, 2, 3].map((i) => duo('e', WE, wz(i), { hall: 'stacktCourt' })), ...[4, 5].map((i) => duo('e', WE, wz(i), { room: 'gallery' })), duo('e', WE, wz(6), { room: 'clothes' }), duo('e', WE, wz(7), { hall: 'stacktCourt' }),
  ...[0, 1, 2, 3].map((i): Front => (i === 1 || i === 2 ? duo('s', HALL.z1, hx(i), { room: 'makers' }) : lights('s', HALL.z1, hx(i) - 1.06, hx(i) + 1.06, 2, { room: 'makers' }))), lights('w', HALL.x0 + (PITCH - WIDE) / 2, 2.9, 11.6, 6, { room: 'makers' }),
  ...six.map((i) => duo('s', FAR.z1, fx(i), { hall: 'stacktEnd' })),
];
/** Rooms one can walk into: inner faces of the walls, and where the boxes meet that were opened towards each other (beams across the ceiling, along x or z). */
export interface Room { id: string; x0: number; z0: number; x1: number; z1: number; seams?: ['x' | 'z', ...number[]]; floor: 'wood' | 'concrete' | 'white' | 'dark'; walls?: 'white' | 'dark' | 'green' | 'pink' }
const T = 0.09, long = { x0: 40.11 + T, x1: 52.3 - T }, deep = { x0: -17.295 + T, x1: WE - T };
export const ROOMS: readonly Room[] = [
  { id: 'sneakers', ...long, z0: bz(2) - 1.219 + T, z1: bz(3) + 1.219 - T, seams: ['z', bz(2) + PITCH / 2], floor: 'concrete' },
  { id: 'coffee', ...long, z0: bz(5) - 1.219 + T, z1: bz(6) + 1.219 - T, seams: ['z', bz(5) + PITCH / 2], floor: 'concrete' },
  { id: 'flowers', ...long, z0: bz(10) - 1.219 + T, z1: bz(10) + 1.219 - T, floor: 'concrete' }, { id: 'gifts', ...long, z0: bz(11) - 1.219 + T, z1: bz(11) + 1.219 - T, floor: 'wood' },
  { id: 'coats', x0: 38.7 - 1.219 + T, x1: 38.7 + 1.219 - T, z0: 0.055 + T, z1: 12.245 - T, floor: 'dark', walls: 'dark' },
  { id: 'bar', x0: mx(0) - 1.219 + T, x1: mx(1) + 1.219 - T, z0: MS.z0 + T, z1: MS.z1 - T, seams: ['x', mx(0) + PITCH / 2], floor: 'wood' },
  { id: 'scoops', x0: mx(3) - 1.219 + T, x1: mx(3) + 1.219 - T, z0: 4.4, z1: MS.z1 - T, floor: 'white', walls: 'pink' },
  { id: 'records', x0: mx(5) - 1.219 + T, x1: mx(6) + 1.219 - T, z0: MS.z0 + T, z1: MS.z1 - T, seams: ['x', mx(5) + PITCH / 2], floor: 'wood' },
  { id: 'vintage', x0: rx(0) - 1.219 + T, x1: rx(1) + 1.219 - T, z0: NR.z0 + T, z1: NR.z1 - T, seams: ['x', rx(0) + PITCH / 2], floor: 'wood' },
  { id: 'barber', x0: rx(3) - 1.219 + T, x1: rx(3) + 1.219 - T, z0: NR.z0 + T, z1: NR.z1 - T, floor: 'dark', walls: 'green' }, { id: 'nails', x0: rx(4) - 1.219 + T, x1: rx(4) + 1.219 - T, z0: NR.z0 + T, z1: NR.z1 - T, floor: 'white' },
  { id: 'gallery', ...deep, z0: wz(4) - 1.219 + T, z1: wz(5) + 1.219 - T, seams: ['z', wz(4) + PITCH / 2], floor: 'concrete' }, { id: 'clothes', ...deep, z0: wz(6) - 1.219 + T, z1: wz(6) + 1.219 - T, floor: 'wood' },
  { id: 'makers', x0: HALL.x0 + 0.02 + T, x1: HALL.x1 - 0.02 - T, z0: HALL.z0 + T, z1: HALL.z1 - T, seams: ['x', hx(0) + PITCH / 2, hx(1) + PITCH / 2, hx(2) + PITCH / 2], floor: 'concrete' },
];

/** Lines of glass with pictures of rooms behind them: where each begins and ends, seen with the building on the left. The rooms themselves: halls.ts. */
export const LINES = { stacktStreet: [52.3, 12.3, 52.3, -17.4], stacktLane: [11.4, 12.14, 28.725, 12.14], stacktNorth: [16.45, -5.01, 36.25, -5.01], stacktRow: [-0.2, -5.04, 14.65, -5.04], stacktCourt: [-5.105, 12.45, -5.105, -7.35], stacktEnd: [-54.9, 12.24, -40.05, 12.24] } as const;
/** Both ends of such a line in the world. */
export const lineEnds = (k: keyof typeof LINES): [[number, number], [number, number]] => { const [a, b, c, d] = W([...LINES[k]]) as [number, number, number, number]; return [[a, b], [c, d]]; };

/** The sunken yard: it falls gently from the west end to its floor; steps, twelve metres wide, lead down from the lane. */
export const PIT = [-3, 16.45, -3, 32.1, 11.5, 35.75, 25.2, 38.55, 49, 38.95, 51.9, 38, 51.9, 16.45] as const, STEPS = { x0: 23.6, x1: 36.5, n: 6, tread: 0.55 } as const, FALL = [-3, 13] as const;
export const low = (x: number): number => 0.176 + (LOW - 0.176) * Math.min(1, Math.max(0, (x - FALL[0]) / (FALL[1] - FALL[0])));
/** Concrete wall towards the railway, from the west. */
export const SOUTH_WALL = [-97, 18.6, -64.7, 21.9, -43.9, 24.1, -24.5, 27.7, -14.4, 29.5, -3.3, 32.3, 11.5, 36, 25.2, 38.8, 49, 39.2, 52.1, 38.2] as const;
/** Lawns of the west yard rise beside the path: how high they lie. */
export const terrace = (x: number): number => 0.176 + 0.52 * Math.min(1, Math.max(0, (-56 - x) / 10));
/** Hall of the clubhouse: outside, eaves, ridge; its porch lies in the east. */
export const CLUB = { x0: -129.5, x1: -95.8, z0: -11.2, z1: 7.5, eave: 3.7, ridge: 7.3, porch: 4.6 } as const;
/** What belongs to the market: no lawn, tree or parked car of the survey stays inside. */
export const SITE_RING = [-96, -15.8, -96, 18.6, -64.7, 21.9, -43.9, 24.1, -24.5, 27.7, -14.4, 29.5, -3.3, 32.3, 11.5, 36, 25.2, 38.8, 49, 39.2, 52.1, 38.2, 54.8, 21.9, 57, 16, 57, -18.4, 52.4, -27, -46.9, -27.1, -46.9, -11, -73, -11, -73, -15.8] as const;

// ---- what stands in the open and carries, seats or stops people: models and simulation read it here ----
export type At = [x: number, y: number, z: number, yaw: number];
/** Deck of scaffolding over the two kitchens, and the lookout in the horseshoe. */
export const DECK = { y: LOW + 3.12, x0: 9.6, x1: 13.1, z0: 21.6, z1: 29.9, stair: { x0: 4.4, x1: 9.6, z0: 25.55, z1: 26.6 } } as const;
export const LOOK = { x0: -36.4, x1: -31.6, z0: 6.1, z1: 9.7, y: 1.14 } as const;
/** Orange stand on the edge of the courtyard: roof, counter all round. Its middle and half its size. */
export const KIOSK = { x: 3.3, z: 11.1, hx: 1.6, hz: 1.15 } as const;
const H = Math.PI / 2, y0 = G + 0.02, at = (y: number, ...l: [number, number, number][]): At[] => l.map(([x, z, r]) => [x, y, z, r]);
/** Tables of the beer garden: under the sails, in rows as the frames stand. */
export const GARDEN: At[] = ([[38.9, 20.3], [41.7, 20.8], [44.5, 21.3], [38.4, 23.3], [41.2, 23.8], [44, 24.3], [33.3, 30.5], [36.1, 31.1], [38.9, 31.7], [41.7, 32.3], [32.8, 33.4], [35.6, 34], [38.4, 34.6], [41.2, 35.2]] as const).map(([x, z]) => [x, LOW, z, -0.18]);
/** Picnic tables elsewhere, high tables, chairs to lie in, benches, fires. */
export const LAWN: At[] = [...at(low(8), [6.2, 18, 0.05]), ...at(LOW, [15.5, 18.2, 0], [20.2, 18.1, 0.03]), ...([[-59.6, -4.8], [-59.4, 0.2], [-59.7, 5.2], [-64.2, -5], [-64, 0], [-64.3, 5], [-68.4, -2.4], [-68.3, 2.8]] as const).map(([x, z]): At => [x, terrace(x) + 0.004, z, H])];
export const LANE_TABLES: At[] = at(y0, [33.3, 3.4, H], [33.2, 8.2, H], [6.4, 0.55, 0], [-0.1, 8, H]);
export const HIGH: At[] = [...at(y0, [0.2, 0.55, 0], [6.4, 8, 0], [-88.4, 13.2, 0], [-85.6, 14.4, 0], [-83, 14.9, 0], [-92.8, 4, 0], [-92.6, -1, 0], [-93, -5.4, 0]), ...at(LOW, [26.8, 27, 0], [28.8, 28.6, 0], [22.8, 34.6, 0])];
export const CHAIRS: At[] = at(y0, [8.6, 1.4, 1.2], [8.9, 4.2, 1.7], [8.2, 5.6, 2.1], [-21.4, 19.3, 1], [-20, 20.4, 2.4], [-22.1, 21, -0.4], [-9.6, 19, 0.6], [-8.3, 19.9, 2], [-10.1, 20.6, -0.8], [-34.8, 3.9, 0], [-33.2, 3.9, 0]);
export const BENCHES: At[] = at(y0, [3.1, 6.1, 0], [15.4, -1.6, H], [36.55, -7.5, H], [36.55, -12.5, H], [1.6, -11.5, 0], [6.9, 11.9, 0], [54.2, -10.5, H], [54.2, 6.5, H], [20.6, -17.55, 0], [27, -17.55, 0], [33.4, -17.55, 0]);
export const FIRES: At[] = at(y0, [3.1, 1.2, 0], [3.1, 8.4, 0]), HEATERS: At[] = [...at(y0, [8.2, 2.9, 0], [-1.3, 4.25, 0]), ...at(LOW, [36.6, 25.55, 0], [44.3, 28.9, 0], [31.4, 32.3, 0])];

// ---- winter, see stackt-winter.ts -------------------------------------------------------------------------------------------------------------------------------------------------
/** From the middle of November to the beginning of March, by the day of the year. */
export const wintertime = (day: number): boolean => day >= 317 || day <= 62;
/** The ice lies on the chequered court. */
export const ICE = { x: -80.7, z: 0.6, hx: 8.5, hz: 7.5, discs: [[-6.4, -2.2], [-6.9, -1.4], [-6.2, -0.6], [-7, 0.5], [1.9, 0.9], [-0.7, 1.4], [0.6, -2.4], [6.6, 5.9], [7.1, 5.3], [3.2, -3.4]] as readonly (readonly [number, number])[] } as const;
/** Tunnel of lights over the lane, before the pink row; huts with their backs to the wall; the round bar; firs. */
export const ARCHES: readonly (readonly [number, number])[] = Array.from({ length: 16 }, (_, i) => [-52 + i * 1.5, 15.1] as const);
export const HUTS: readonly (readonly [number, number, number])[] = [[-53.3, 21.65, -0.105], [-49, 22.1, -0.105], [-44.7, 22.55, -0.105]];
export const BAR = { x: -37.4, z: 21.5, r: 2.5 } as const;
export const TREES = { tall: [-1.3, 3], small: [[-56.6, 22.6], [-41.3, 20.4], [-33.6, 20.6], [-31.2, 23.6], [-28, 21.6], [-94.7, -7.6], [-94.6, 7.4], [-3.9, -3.2]] } as const satisfies { tall: readonly [number, number]; small: readonly (readonly [number, number])[] };
