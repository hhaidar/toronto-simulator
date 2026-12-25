/**
 * Where everything stands at the Canadian National Exhibition: the car park between the stadium and the Coliseum, where the midway of the photographs was
 * (docs/credits/landmarks.md), a street all the way round, one across, booths and rides between them. The exact order of the stalls changes every year; this one keeps clear of lamps and trees.
 * World metres. yaw 0 looks to -z, as everywhere.
 */
import type { Geo } from '../../core/geo.ts';
import { F } from './mats.ts';
import { carousel, dropTower, giantWheel, pick, pirateShip, waveSwinger } from './rides.ts';
import { banner, foodStand, funHouse, gameBooth, lightString, picnic, ticketBox, tiltAWhirl, trailer } from './stalls.ts';

/** The ground of the fair: x0, z0, x1, z1. Nobody parks in here while it stands. */
export const GROUND = [-3242, 519, -3101, 665] as const;
export const EAST = -Math.PI / 2, WEST = Math.PI / 2, NORTH = 0, SOUTH = Math.PI;
export interface Lamp { at: [number, number, number]; range: number; rgb: [number, number, number]; k: number }
export interface Kind { id: string; build: (hi: boolean) => Geo; lod: number; max: number; shadow: number; /** Circles nobody walks through, in model space: x, z, r. */ solid: [number, number, number][]; lamps?: Lamp[]; at: [x: number, z: number, yaw: number][] }

const WARM: [number, number, number] = [1, 0.74, 0.42], WHITE: [number, number, number] = [0.92, 0.95, 1], around = (n: number, r: number, k: number): [number, number, number][] => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.2832) * r, Math.sin((i / n) * 6.2832) * r, k]);
const row = (hx: number, r: number, z = 0): [number, number, number][] => { const n = Math.ceil(hx / r) + 1; return Array.from({ length: n }, (_, i) => [-hx + r + ((2 * hx - 2 * r) * i) / Math.max(1, n - 1), z, r]); };
const BOOTHS = ['RING TOSS', 'BALLOON DARTS', 'WATER RACE', 'MILK BOTTLES', 'BASKETBALL', 'DUCK POND', 'HIGH STRIKER', 'WHACK A MOLE'] as const;
const FOOD: readonly [string, readonly string[], number, number, number][] = [
  ['MINI DONUTS', ['1 DOZEN', '2 DOZEN', 'CINNAMON', 'ICING SUGAR', 'COFFEE'], F.yellow, F.red, F.cRed], ['CORN DOGS', ['CORN DOG', 'HOT DOG', 'FRIES', 'NACHOS', 'COLD DRINKS'], F.red, F.yellow, F.cYellow], ['LEMONADE', ['LEMON', 'STRAWBERRY', 'ICED TEA', 'WATER'], F.white, F.yellow, F.cYellow], ['COTTON CANDY', ['PINK', 'BLUE', 'CANDY APPLE', 'POPCORN'], F.pink, F.blue, F.cBlue], ['FRESH CUT FRIES', ['SMALL', 'LARGE', 'POUTINE', 'GRAVY'], F.blue, F.red, F.cRed], ['ICE CREAM', ['VANILLA', 'CHOCOLATE', 'TWIST', 'WAFFLE'], F.cream, F.teal, F.cBlue]];
/** Round booths [x, z]. */
const ROUND: [number, number][] = [[-3198.6, 549], [-3198.6, 560], [-3198.6, 571], [-3198.6, 582], [-3171, 587.4], [-3159, 587.4], [-3196, 606.5], [-3184.5, 606.5], [-3170, 606.5], [-3158.5, 606.5], [-3134.5, 606.5], [-3196, 636], [-3184.5, 636], [-3163, 636], [-3139, 636]];
/** Food stands [x, z, yaw]. */
const STANDS: [number, number, number][] = [[-3112.2, 543, WEST], [-3112, 551, WEST], [-3111.8, 560, WEST], [-3111.6, 575, WEST], [-3111.4, 590, WEST], [-3111, 605, WEST], [-3111, 625, WEST], [-3111, 633.5, WEST], [-3177.5, 655, NORTH], [-3166, 655, NORTH], [-3139, 655.6, NORTH], [-3129, 655.6, NORTH], [-3147, 606, SOUTH]];

/** Picnic tables in the middle, between the rows of booths. */
function tables(): [number, number, number][] { const o: [number, number, number][] = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const x = -3192 + i * 7.2 + (j % 2) * 2.4, z = 616 + j * 5; if (Math.hypot(x + 3177.4, z - 616.8) < 2 || Math.hypot(x + 3142.8, z - 619.3) < 2 || pick(i * 5 + j) < 0.18) continue; o.push([x, z, pick(i + j * 11) * 3]); } return o; }
const TABLES = tables();
/** Homes on wheels of the showmen, in two rows along the north side (they fill the car park in the photographs). */
const TRAILERS: [number, number, number][] = [...[-3208, -3198, -3188, -3178, -3168, -3158.5, -3141, -3131, -3121].map((x, i): [number, number, number] => [x, 522.6 + (i % 3) * 0.3, i % 4 === 1 ? NORTH : SOUTH]), ...[-3203, -3193, -3183, -3173, -3136, -3126].map((x, i): [number, number, number] => [x, 528.6 + (i % 2) * 0.4, i % 3 ? NORTH : SOUTH])];
/** Tall banners along the streets. */
const BANNERS: [number, number, number][] = [...[546, 556, 578, 588, 612, 622, 648].map((z): [number, number, number] => [-3212.4, z, WEST]), ...[547, 555.5, 567, 582, 597, 612, 619, 639].map((z): [number, number, number] => [-3112.6, z, WEST]), ...[-3190, -3178, -3166, -3154, -3142, -3130].map((x): [number, number, number] => [x, 533, NORTH]), ...[-3184, -3171.8, -3160, -3145, -3134, -3123].map((x): [number, number, number] => [x, 652, NORTH])];
/** Strings of bulbs, 12 m each, along x from their first pole; along the streets they run on the side where the booths are. */
const STRINGS: [number, number, number][] = [...[0, 1, 2, 3, 4, 5].map((i): [number, number, number] => [-3202 + i * 12, 601.2, 0]), ...[0, 1, 2, 3, 4, 5].map((i): [number, number, number] => [-3200 + i * 12, 641.4, 0]), ...[0, 1, 2, 3].map((i): [number, number, number] => [-3203.6, 545 + i * 12, EAST]), ...[0, 1, 2].map((i): [number, number, number] => [-3123.8, 545 + i * 12, EAST])];

export const KINDS: Kind[] = [
  { id: 'wheel', build: giantWheel, lod: 85, max: 1400, shadow: 220, solid: [...row(8.6, 3.2)], lamps: [{ at: [0, 17, -6], range: 34, rgb: [0.75, 0.85, 1], k: 95 }, { at: [0, 4, -5], range: 16, rgb: WARM, k: 16 }], at: [[-3224.5, 600, EAST]] },
  { id: 'swinger', build: waveSwinger, lod: 60, max: 800, shadow: 180, solid: around(26, 11.4, 1.4), lamps: [{ at: [0, 6.6, 3.6], range: 20, rgb: WARM, k: 26 }, { at: [3.2, 6.6, -2], range: 20, rgb: WARM, k: 26 }, { at: [-3.2, 6.6, -2], range: 20, rgb: WARM, k: 26 }], at: [[-3166.5, 563, NORTH]] },
  { id: 'carousel', build: carousel, lod: 45, max: 500, shadow: 150, solid: [[0, 0, 7.5]], lamps: [{ at: [4, 3.4, 3], range: 14, rgb: WARM, k: 12 }, { at: [-4, 3.4, 3], range: 14, rgb: WARM, k: 12 }, { at: [0, 3.4, -4.6], range: 14, rgb: WARM, k: 12 }], at: [[-3134.5, 553, EAST]] },
  { id: 'drop', build: dropTower, lod: 70, max: 1400, shadow: 220, solid: around(18, 7.4, 1.3), lamps: [{ at: [0, 9, -4], range: 22, rgb: [0.8, 1, 0.5], k: 30 }, { at: [0, 4.5, -8], range: 12, rgb: [1, 0.5, 0.7], k: 12 }], at: [[-3224.5, 563, EAST]] },
  { id: 'ship', build: pirateShip, lod: 55, max: 700, shadow: 160, solid: row(7, 3.2), lamps: [{ at: [0, 6, -5], range: 18, rgb: [0.85, 0.6, 1], k: 22 }], at: [[-3225, 636, EAST]] },
  { id: 'tilt', build: tiltAWhirl, lod: 50, max: 500, shadow: 140, solid: [[0, 0, 8.6]], lamps: [{ at: [0, 4.2, 0], range: 16, rgb: WARM, k: 20 }], at: [[-3133.6, 577, SOUTH]] },
  { id: 'funhouse', build: funHouse, lod: 50, max: 600, shadow: 150, solid: [...row(7.5, 2.6), [-2.7, 4.25, 0.6], [-1.7, 4.25, 0.6], [0.6, 3.1, 0.35]], lamps: [{ at: [-4, 5, -4], range: 15, rgb: [1, 0.7, 0.6], k: 14 }, { at: [4, 5, -4], range: 15, rgb: [0.7, 0.9, 1], k: 14 }], at: [[-3196, 656.5, NORTH]] },
  ...BOOTHS.map((name, i): Kind => ({ id: `booth${i}`, build: (hi) => gameBooth(i % 4, name, hi), lod: 26, max: 420, shadow: 90, solid: [[0, 0, 3.6]], lamps: [{ at: [0, 2.6, 0], range: 12, rgb: WARM, k: 17 }], at: ROUND.flatMap(([x, z], k): [number, number, number][] => (k % BOOTHS.length === i ? [[x, z, z > 594 && z < 610 ? NORTH : x < -3190 && z < 590 ? WEST : x > -3115 ? WEST : SOUTH]] : [])) })),
  ...FOOD.map(([name, wares, body, trim, stripe], i): Kind => ({ id: `food${i}`, build: (hi) => foodStand(name, wares, body, trim, stripe, i, hi), lod: 28, max: 420, shadow: 90, solid: [...row(3.1, 1.35), [3.45, 0.72, 0.32], [-3.4, 0, 0.4]], lamps: [{ at: [0, 2.5, -1.6], range: 10, rgb: WHITE, k: 11 }], at: STANDS.filter((_, k) => k % FOOD.length === i) })),
  { id: 'tickets', build: ticketBox, lod: 24, max: 300, shadow: 70, solid: [[0, 0, 1.2]], lamps: [{ at: [0, 2.2, -1.4], range: 7, rgb: WARM, k: 6 }], at: [[-3146.5, 594, SOUTH], [-3214.6, 582, EAST], [-3150, 635, SOUTH]] },
  ...[0, 1, 2, 3].map((i): Kind => ({ id: `picnic${i}`, build: (hi) => picnic(i, hi), lod: 20, max: 220, shadow: 60, solid: [[-0.5, 0, 0.8], [0.5, 0, 0.8]], at: TABLES.filter((_, k) => k % 4 === i) })),
  ...[0, 1].map((i): Kind => ({ id: `trailer${i}`, build: (hi) => trailer(i, hi), lod: 30, max: 450, shadow: 80, solid: row(3.9, 1.3), at: TRAILERS.filter((_, k) => k % 2 === i) })),
  ...[0, 1, 2].map((i): Kind => ({ id: `banner${i}`, build: (hi) => banner(i, hi), lod: 25, max: 320, shadow: 60, solid: [[0, 0, 0.25]], at: BANNERS.filter((_, k) => k % 3 === i) })),
  { id: 'string', build: (hi) => lightString(12, hi, false), lod: 30, max: 400, shadow: 0, solid: [[0, 0, 0.12]], lamps: [{ at: [6, 4.6, 0], range: 14, rgb: WARM, k: 17 }], at: STRINGS },
];
