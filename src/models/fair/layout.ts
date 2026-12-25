/**
 * Where everything stands at the Canadian National Exhibition. The arrangement follows the fair's own maps (plan.ts says which, and what is guessed): the big midway on the car park south of
 * Princes' Boulevard, a second one between the stadium and the Coliseum, stands along the boulevard under the sky ride, rides for small children north of the old administration building.
 * Lamps, trees and the little buildings of the car parks stay where they are, and everything keeps clear of them (tools/fair.ts checks it). World metres; yaw 0 looks to -z, as everywhere.
 */
import type { Geo } from '../../core/geo.ts';
import { alpine, booster, bumperHall, claw, dropTower, glider, loopRide, spider, starDancer, superWheel, swingTower } from './big.ts';
import { bees, bounceSlide, castle, kidsWheel, miniSwing, umbrella } from './kids.ts';
import { F } from './mats.ts';
import { DRAGON, FLUME, MOUSE, SLIDE, TRAIN, WORM, way, type Way } from './paths.ts';
import { SKY, curb } from './plan.ts';
import { carousel, giantWheel, pick, pirateShip, waveSwinger } from './rides.ts';
import { sweets, tower } from './islands.ts';
import { bazaar, beerGarden, bigTop, bins, cableRamp, gate, generator, letters, lightMast, pagoda, stage, washrooms } from './services.ts';
import { Kit } from '../props/kit.ts';
import { FOOD_TRUCKS } from '../props/food-trucks.ts';
import type { TruckId } from '../../shared/food-trucks.ts';
import { banner, foodStand, funHouse, gameBooth, lightString, picnic, ticketBox, tiltAWhirl, trailer } from './stalls.ts';
import { bumperCar, BUMPER } from './big.ts';
import { cable, chair, dragonCar, dragonTrack, flume, log, mast, mouseCar, mouseTrack, slider, terminal, trainCar, trainTrack, waveSlide, wormCar, wormTrack } from './tracks.ts';

export const EAST = -Math.PI / 2, WEST = Math.PI / 2, NORTH = 0, SOUTH = Math.PI;
export interface Lamp { at: [number, number, number]; range: number; rgb: [number, number, number]; k: number }
/** What nobody walks through, in model space: a circle x, z, r or a rectangle x0, z0, x1, z1. */ export type Solid = readonly [number, number, number] | readonly [number, number, number, number];
/** People who wait: along a line from x, z on, or in the lanes between barriers in front of a ride (middle x, length, lanes, the z where they begin). */
export interface Wait { line?: readonly [x: number, z: number, dx: number, dz: number, n: number]; pens?: readonly [x: number, len: number, lanes: number, z: number] }
type Spot = [x: number, z: number, yaw: number];
export interface Kind { id: string; build: (hi: boolean) => Geo; lod: number; max: number; shadow: number; solid: readonly Solid[]; lamps?: Lamp[]; at: Spot[]; wait?: Wait; /** metres above the ground, for what hangs */ up?: number; /** nose up, one for each place */ pitch?: number[] }

const WARM: [number, number, number] = [1, 0.74, 0.42], WHITE: [number, number, number] = [0.92, 0.95, 1];
/** How far the light of a food stand reaches, and by which it is known (world/fair.ts). */ export const STAND = 15;
const lamp = (x: number, y: number, z: number, range: number, rgb: [number, number, number], k: number): Lamp => ({ at: [x, y, z], range, rgb, k });
/** The barriers of a queue as `pens` in parts.ts puts them. */
const pens = (x: number, len: number, n: number, z: number): Solid[] => Array.from({ length: n + 1 }, (_, i) => { const q = z - i * 1.05, gap = i % 2 ? 1 : -1, open = i > 0 && i < n; return [x + (open && gap < 0 ? -len / 2 + 1.1 : -len / 2), q - 0.06, x + (open && gap > 0 ? len / 2 - 1.1 : len / 2), q + 0.06]; });

const BOOTHS = ['RING TOSS', 'BALLOON DARTS', 'WATER RACE', 'MILK BOTTLES', 'BASKETBALL', 'DUCK POND', 'HIGH STRIKER', 'WHACK A MOLE'] as const;
const FOOD: readonly [string, readonly string[], number, number, number][] = [
  ['MINI DONUTS', ['1 DOZEN', '2 DOZEN', 'CINNAMON', 'ICING SUGAR', 'COFFEE'], F.yellow, F.red, F.cRed], ['CORN DOGS', ['CORN DOG', 'HOT DOG', 'FRIES', 'NACHOS', 'COLD DRINKS'], F.red, F.yellow, F.cYellow], ['LEMONADE', ['LEMON', 'STRAWBERRY', 'ICED TEA', 'WATER'], F.white, F.yellow, F.cYellow], ['COTTON CANDY', ['PINK', 'BLUE', 'CANDY APPLE', 'POPCORN'], F.pink, F.blue, F.cBlue], ['FRESH CUT FRIES', ['SMALL', 'LARGE', 'POUTINE', 'GRAVY'], F.blue, F.red, F.cRed], ['ICE CREAM', ['VANILLA', 'CHOCOLATE', 'TWIST', 'WAFFLE'], F.cream, F.teal, F.cBlue],
  ['PIZZA BY THE SLICE', ['CHEESE', 'PEPPERONI', 'VEGGIE', 'POP', 'WATER'], F.green, F.red, F.cGreen], ['GIANT TURKEY LEGS', ['TURKEY LEG', 'RIBS', 'COLESLAW', 'CORN'], F.black, F.red, F.cOrange], ['SPIRAL POTATO', ['PLAIN', 'CHEDDAR', 'DILL', 'SPICY'], F.purple, F.yellow, F.cPurple], ['FUNNEL CAKES', ['STRAWBERRY', 'CHOCOLATE', 'ICE CREAM', 'MAPLE'], F.blue, F.pink, F.cPink], ['WOK NOODLES', ['CHICKEN', 'TOFU', 'SHRIMP', 'SPRING ROLL'], F.red, F.black, F.cRed], ['BACON ON A BUN', ['PEAMEAL', 'EGG', 'CHEESE', 'COFFEE'], F.white, F.green, F.cGreen], ['KETTLE CORN', ['SMALL', 'LARGE', 'CARAMEL', 'FUDGE'], F.cream, F.blue, F.cNavy], ['BUBBLE TEA', ['MILK TEA', 'MANGO', 'TARO', 'LYCHEE'], F.purple, F.teal, F.cTeal]];

/** Places of the round game booths. */
const ROUND: [number, number][] = [
  [-3204, 727], [-3204, 738.4], [-3190, 768.5], [-3190, 779.8], [-3178.5, 768.5], [-3048, 774.5], [-3036.4, 774.5], [-3036.4, 786], [-3303, 748], [-3400, 727],
  [-3198.6, 549], [-3198.6, 560], [-3198.6, 571], [-3198.6, 582], [-3171, 587.4], [-3159, 587.4], [-3196, 606.5], [-3184.5, 606.5], [-3170, 606.5], [-3158.5, 606.5], [-3196, 636], [-3184.5, 636], [-3163, 636], [-3217.8, 611], [-3217.8, 623], [-3217.8, 635],
  [-3213.5, 727], [-3132, 727], [-3097.5, 727], [-3273.5, 740], [-3238, 740], [-3312.5, 769], [-3182, 560], [-3196, 616.5], [-3185.5, 616.5], [-3192, 626], [-3176, 631.5]];
/** A row of stands on the roadway along the southern curb of the boulevard, fronts to the north, with ways through. */
function kerbside(): Spot[] {
  const o: Spot[] = [], keep: [number, number][] = [[-3400, -3366], [-3361, -3353], [-3342, -3333], [-3301, -3293], [-3262, -3253], [-3221, -3213], [-3190, -3181], [-3163, -3154], [-3120, -3073]];
  for (let x = -3432; x < -3046; x += 8.2) { while (keep.some(([a, b]) => x + 3.8 > a && x - 3.8 < b)) x += 0.5; if (x > -3046) break; const [z, a] = curb(x); o.push([x + Math.sin(a) * 1.9, z - Math.cos(a) * 1.9, -a]); } return o;
}
/** Food stands: [x, z, yaw]. */
const STANDS: Spot[] = [...kerbside(),
  ...[-3246, -3237.5, -3229, -3211].map((x): Spot => [x, 706.6, SOUTH]), ...[-3152, -3143.5, -3135, -3116.5, -3108, -3100].map((x): Spot => [x, 706.4, SOUTH]), ...[-3062, -3053.5].map((x): Spot => [x, 706, SOUTH]),
  ...[-3385, -3376.5, -3368, -3359.5, -3351].map((x): Spot => [x, 748.4, SOUTH]), ...[-3290.5, -3282].map((x): Spot => [x, 746.6, SOUTH]), ...[-3114, -3105.5].map((x): Spot => [x, 747.4, SOUTH]),
  ...[543, 551.5].map((z): Spot => [-3112, z, WEST]), ...[594, 602.5].map((z): Spot => [-3111.6, z, WEST]), ...[602, 610.6, 619.2, 627.8, 636.4, 645].map((z): Spot => [-3230.2, z, EAST]), ...[-3205, -3196.4, -3187.8, -3177.5, -3160, -3139, -3129].map((x): Spot => [x, 655.6, NORTH]),
  ...[-3667, -3658.4, -3649.8].map((x): Spot => [x, 405.4, SOUTH]), [-3632, 487, NORTH], [-3623, 487, NORTH],
  // under the sky ride, backs to the row on the midway; the inner side of the midway; its south side; the east end
  ...[-3241, -3233, -3225, -3217, -3209, -3201, -3183, -3175, -3167, -3159, -3143, -3135, -3121, -3113, -3105, -3092].map((x): Spot => [x, 699, NORTH]),
  ...[-3333.5, -3313, -3257, -3248.5, -3230.5, -3222, -3205.5, -3197, -3184.5, -3176, -3167.5, -3152, -3143.5].map((x): Spot => [x, 748, SOUTH]),
  ...[-3388.5, -3367, -3327.5, -3268.5, -3248.5, -3201.5, -3117.5].map((x): Spot => [x, 765, NORTH]),
  ...[-3068, -3046, -3034, -3025.5].map((x): Spot => [x, 748, SOUTH]), ...[-3051.5, -3043.5, -3035.5, -3027.5, -3016.5].map((x): Spot => [x, 764, NORTH])];

/** Tables in the food courts: middle, rows and columns. */
function tables(): Spot[] {
  const o: Spot[] = []; for (const [x0, z0, n, m] of [[-3154, 721, 4, 5], [-3135, 540, 4, 4], [-3180, 616, 5, 3], [-3177, 570, 4, 2], [-3066, 766, 3, 4], [-3690, 414, 4, 2]] as const) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = x0 + i * 5.4 + (j % 2) * 1.6, z = z0 + j * 5; if (pick(i * 5 + j + x0) < 0.12) continue; if (Math.hypot(x + 3177.4, z - 616.8) < 2.2 || Math.hypot(x + 3055.8, z - 764.6) < 2.2) continue; o.push([x, z, pick(i + j * 11 + z0) * 3]); } return o;
}
const TABLES = tables();
/** Homes on wheels of the showmen, on the paving behind the midway. */
const TRAILERS: Spot[] = [...Array.from({ length: 14 }, (_, i): Spot => [-3376 + i * 10.4, 806 + (i % 3) * 0.3, i % 4 === 1 ? NORTH : SOUTH]), ...Array.from({ length: 14 }, (_, i): Spot => [-3372 + i * 10.4, 821 + (i % 2) * 0.4, i % 3 ? NORTH : SOUTH]), ...Array.from({ length: 12 }, (_, i): Spot => [-3352 + i * 10.4, 837 + (i % 2) * 0.3, i % 4 ? SOUTH : NORTH])].filter(([x, z]) => ![[-3377.8, 793.8], [-3374.6, 834.2], [-3338.1, 847.7], [-3320, 798.4], [-3252.8, 799]].some(([a, b]) => Math.hypot(x - a!, z - b!) < 6));
/** Stands in the middle of the ways, open on all four sides. */
const TOWERS: readonly [name: string, over: string, look: number, body: number, ink: number, flags: readonly [number, number], at: readonly (readonly [number, number])[]][] = [
  ['CORN DOGS', 'HAND DIPPED', 1, F.yellow, F.red, [F.cYellow, F.cRed], [[-3239, 722], [-3087, 724], [-3142, 572], [-3189, 536], [-3014, 724]]], ['LEMONADE', 'FRESH SQUEEZED', 2, F.sky, F.white, [F.cBlue, F.cYellow], [[-3130, 750.5], [-3307, 722], [-3148, 539], [-3203.4, 616], [-3570, 410]]], ['FRENCH FRIES', 'FRESH CUT', 4, F.red, F.yellow, [F.cRed, F.cWhite], [[-3194, 722], [-3049, 721], [-3092, 750], [-3237, 750], [-3142, 641], [-3609, 478]]],
];
/** Food trucks along the boulevard towards the eastern gates. */
const TRUCKS: readonly TruckId[] = ['truck_souvlaki', 'truck_tacos', 'truck_platters', 'truck_icecream', 'truck_dumplings', 'truck_jerk', 'truck_poutine', 'truck_shawarma', 'truck_hotdogs'];
/** Traders' tents, generators, bins. */
const SHOPS: Spot[] = [...[-3035, -3028.4, -3012, -3005].map((x): Spot => [x, curb(x)[0] - 1.9, -curb(x)[1]]), ...[-2948, -2941.2, -2934.4, -2927.6, -2908, -2901.2, -2894.4].map((x): Spot => [x, curb(x)[0] - 1.9, -curb(x)[1]]), ...[-3412, -3405.2].map((x): Spot => [x, 748, SOUTH]), ...[540, 546.8].map((z): Spot => [-3221, z, EAST])];
const POWER: Spot[] = [[-3344.4, 752, NORTH], [-3303.6, 787, NORTH], [-3269, 785, NORTH], [-3243, 789, NORTH], [-3212, 747, NORTH], [-3166, 745, NORTH], [-3152, 789, WEST], [-3120, 789.5, NORTH], [-3043, 735, WEST], [-3040, 750, NORTH], [-3110, 572, WEST], [-3108.6, 625, WEST], [-3140, 664, NORTH], [-3185.6, 520.5, NORTH], [-3594, 468, NORTH], [-3650, 440, WEST]];
const BINS: Spot[] = [...[-3363, -3329, -3310, -3275, -3238, -3192, -3164, -3124, -3094, -3041].map((x): Spot => [x, 710.4, NORTH]), ...[-3394, -3333, -3318, -3254, -3146, -3090].map((x): Spot => [x, 764.6, NORTH]), ...[-3429, -3339, -3270, -3212.6, -3148].map((x): Spot => [x, curb(x)[0] + 1.3, SOUTH]), [-3214.6, 604, WEST], [-3214.6, 629, WEST], [-3155.4, 560, EAST], [-3155, 598, EAST], [-3154.6, 640, EAST], [-3154, 526, NORTH], [-3592, 449, NORTH], [-3656, 424, EAST]];
/** Tall banners along the ways. */
const BANNERS: Spot[] = [...[-3395, -3344, -3309, -3272, -3240, -3214, -3168, -3158, -3131, -3098, -3068].map((x): Spot => [x, 711.4, NORTH]), ...[-3398, -3340, -3312, -3264, -3244, -3172, -3150, -3122, -3094].map((x): Spot => [x, 763.2, NORTH]), ...[556, 578, 595, 614, 629, 646].map((z): Spot => [-3212.4, z, WEST]), ...[567, 597, 612, 624].map((z): Spot => [-3153.4, z, WEST])];
/** Strings of bulbs, 12 m each, along x from their first pole (turned by yaw). */
const STRINGS: Spot[] = [...[0, 1, 2, 3, 4, 5].map((i): Spot => [-3158 + i * 0 + (i % 2) * 12, 720 + (i >> 1) * 9.4, 0]), ...[0, 1, 2].map((i): Spot => [-3202 + i * 12, 601.2, 0]), ...[0, 1, 2].map((i): Spot => [-3200 + i * 12, 641.4, 0]), ...[0, 1, 2, 3].map((i): Spot => [-3203.6, 545 + i * 12, EAST]), ...[0, 1].map((i): Spot => [-3134 + i * 0, 538 + i * 9, 0])];

/** The line of the sky ride in the plane of its cable: from its eastern station (0, 0) along -z. Heights of the cable at its supports, `d` metres from there. */
const [EX, EZ] = SKY.east, [WX, WZ] = SKY.west, LONG = Math.hypot(WX - EX, WZ - EZ), AIM = Math.atan2(EX - WX, EZ - WZ), HOLD: [number, number][] = [[0, SKY.low], ...SKY.masts.map((d): [number, number] => [d, SKY.high]), [LONG, SKY.low]];
const on = (d: number): [number, number] => [EX - Math.sin(AIM) * d, EZ - Math.cos(AIM) * d], sag = (l: number): number => 0.0022 * l * l * 0.28;
const spans = HOLD.slice(1).map(([d, y], i) => { const [e, h] = HOLD[i]!, l = Math.hypot(d - e, y - h); return { d: e, l, y: h, pitch: Math.atan2(y - h, d - e), id: Math.round(l) }; });
const aloft = (d: number): number => { let i = 0; while (i < HOLD.length - 2 && HOLD[i + 1]![0] < d) i++; const [a, h] = HOLD[i]!, [b, k] = HOLD[i + 1]!, t = (d - a) / (b - a); return h + (k - h) * t - 4 * sag(b - a) * t * (1 - t); };
/** Round the cable: out on one side, back on the other. x, height, z in the frame of the eastern station. */
export const CHAIRS: Way = way((() => { const o: [number, number, number][] = [], n = 60, r = SKY.apart; for (let i = 0; i <= n; i++) { const d = (LONG * i) / n; o.push([r, aloft(d), -d]); } for (let i = 1; i < 6; i++) { const a = (i / 6) * Math.PI; o.push([Math.cos(a) * r, SKY.low, -LONG - Math.sin(a) * r]); } for (let i = n; i >= 0; i--) { const d = (LONG * i) / n; o.push([-r, aloft(d), -d]); } for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; o.push([Math.cos(a) * r, SKY.low, -Math.sin(a) * r]); } return o; })(), 1, 0.95, true);

const booth = (i: number): Kind => ({ id: `booth${i}`, build: (hi) => gameBooth(i % 4, BOOTHS[i]!, hi), lod: 19, max: 420, shadow: 70, solid: [[0, 0, 3.6]], lamps: [lamp(0, 2.7, 0, 14, WARM, 32)], at: ROUND.flatMap(([x, z], k): Spot[] => (k % BOOTHS.length === i ? [[x, z, k % 3 ? NORTH : WEST]] : [])) });
const stand = ([name, wares, body, trim, stripe]: (typeof FOOD)[number], i: number): Kind => ({ id: `food${i}`, build: (hi) => foodStand(name, wares, body, trim, stripe, i, hi), lod: 20, max: 380, shadow: 60, solid: [[-3.05, -1.4, 3.05, 1.25], [3.45, 0.72, 0.32], [-3.4, 0, 0.4]], lamps: [lamp(0, 2.6, -2.2, STAND, [1, 0.88, 0.68], 34)], at: STANDS.filter((_, k) => (k * 5 + 3 * Math.floor(k / FOOD.length)) % FOOD.length === i) });

export const KINDS: Kind[] = [
  // --- the big midway, row along the boulevard and first way, from the west
  { id: 'flume', build: flume, lod: 60, max: 900, shadow: 180, solid: [[-21.9, -7.6, 22, 9.3], [2.8, -8.4, 4.5, -7], ...pens(-5, 8, 2, -9.9)], lamps: [lamp(-4, 4.4, -6, 16, WHITE, 18), lamp(14, 6, 3, 18, WHITE, 20)], wait: { pens: [-5, 8, 2, -9.9] }, at: [[-3367, 736, NORTH]] },
  { id: 'swinger', build: waveSwinger, lod: 60, max: 800, shadow: 180, solid: [[0, 0, 11.5]], lamps: [lamp(0, 6.6, 3.6, 20, WARM, 26), lamp(3.2, 6.6, -2, 20, WARM, 26), lamp(-3.2, 6.6, -2, 20, WARM, 26)], wait: { line: [2.4, -12.4, -0.62, 0, 14] }, at: [[-3322, 736, NORTH]] },
  { id: 'claw', build: claw, lod: 70, max: 1200, shadow: 220, solid: [[-8.6, -5.7, 8.6, 5.7], [6.6, -7.3, 8.2, -5.9], ...pens(-4.6, 7, 2, -7.4)], lamps: [lamp(0, 8, -5, 24, [0.7, 1, 0.55], 34), lamp(-5, 3.4, -7.5, 10, WARM, 9)], wait: { pens: [-4.6, 7, 2, -7.4] }, at: [[-3291.5, 735, NORTH]] },
  { id: 'carousel', build: carousel, lod: 45, max: 500, shadow: 150, solid: [[0, 0, 7.4]], lamps: [lamp(4, 3.4, 3, 14, WARM, 12), lamp(-4, 3.4, 3, 14, WARM, 12), lamp(0, 3.4, -4.6, 14, WARM, 12)], wait: { line: [2.4, -8.4, -0.62, 0, 10] }, at: [[-3250, 737, NORTH]] },
  { id: 'soar', build: swingTower, lod: 80, max: 1500, shadow: 240, solid: [[0, 0, 7.45], [4.6, -4.9, 1]], lamps: [lamp(0, 14, -3, 26, [0.45, 0.95, 1], 40), lamp(0, 4, -5, 14, WARM, 12)], wait: { line: [1.8, -8.4, -0.62, 0, 13] }, at: [[-3224, 736, NORTH]] },
  { id: 'wheel', build: giantWheel, lod: 85, max: 1400, shadow: 220, solid: [[-8.8, -3.3, 8.8, 3.3]], lamps: [lamp(0, 17, -6, 34, [0.75, 0.85, 1], 95), lamp(0, 4, -5, 16, WARM, 16)], wait: { line: [4, 4.3, -0.62, 0, 13] }, at: [[-3178, 708.2, NORTH]] },
  { id: 'alpine', build: alpine, lod: 55, max: 700, shadow: 170, solid: [[0, 0, 9.7]], lamps: [lamp(5, 4.2, -5, 16, [0.7, 0.85, 1], 22), lamp(-5, 4.2, -5, 16, [0.7, 0.85, 1], 22)], wait: { line: [2, -10.9, -0.62, 0, 13] }, at: [[-3177, 731.6, NORTH]] },
  { id: 'spider', build: spider, lod: 55, max: 650, shadow: 160, solid: [[0, 0, 9.4]], lamps: [lamp(0, 5, -6, 18, [0.8, 0.5, 1], 22)], wait: { line: [1.6, -10.4, -0.62, 0, 12] }, at: [[-3110, 732, NORTH]] },
  { id: 'star', build: starDancer, lod: 55, max: 650, shadow: 160, solid: [[0, 0, 8.7]], lamps: [lamp(0, 5, -5, 18, [0.6, 1, 0.6], 22)], wait: { line: [1.6, -9.6, -0.62, 0, 12] }, at: [[-3056, 740, NORTH]] },
  { id: 'drop', build: dropTower, lod: 80, max: 1500, shadow: 240, solid: [[-5.3, -5.3, 5.3, 5.3], ...pens(2.6, 6.4, 2, -6.7)], lamps: [lamp(0, 12, -4, 26, [1, 0.75, 0.35], 40), lamp(2, 3.6, -7, 12, WARM, 10)], wait: { pens: [2.6, 6.4, 2, -6.7] }, at: [[-3031.5, 727, NORTH]] },
  // --- second way
  { id: 'glider', build: glider, lod: 60, max: 800, shadow: 180, solid: [[0, 0, 8.7]], lamps: [lamp(0, 5, -6, 18, [0.7, 0.85, 1], 22)], wait: { line: [1.6, -9.6, -0.62, 0, 12] }, at: [[-3352, 776, NORTH]] },
  { id: 'super', build: superWheel, lod: 110, max: 2600, shadow: 260, solid: [[-13.6, -7.8, 13.6, 7.8], ...pens(-8.6, 8.4, 3, -8.9)], lamps: [lamp(0, 22, -8, 46, [0.8, 0.9, 1], 130), lamp(-8, 4, -9, 16, WARM, 14), lamp(6, 4, -8, 14, WHITE, 12)], wait: { pens: [-8.6, 8.4, 3, -8.9] }, at: [[-3286, 773.5, NORTH]] },
  { id: 'mouse', build: mouseTrack, lod: 65, max: 900, shadow: 200, solid: [[-17.7, -8.7, 16.8, 7.3], ...pens(-4, 9, 3, -9.6)], lamps: [lamp(-2, 4.2, -6, 16, WARM, 20), lamp(8, 8, 0, 22, WARM, 26)], wait: { pens: [-4, 9, 3, -9.6] }, at: [[-3222, 779, NORTH]] },
  { id: 'loop', build: loopRide, lod: 65, max: 900, shadow: 200, solid: [[-7.6, -3.6, 7.6, 3.6], [4.6, -5.4, 6.2, -3.9], ...pens(-3.4, 7, 2, -4.3)], lamps: [lamp(0, 9, -3, 24, [1, 0.55, 0.45], 34), lamp(-3, 3.4, -5, 10, WARM, 9)], wait: { pens: [-3.4, 7, 2, -4.3] }, at: [[-3163, 786, NORTH]] },
  { id: 'tilt', build: tiltAWhirl, lod: 50, max: 500, shadow: 140, solid: [[0, 0, 8.6]], lamps: [lamp(0, 4.2, 0, 16, WARM, 20)], wait: { line: [2.4, -9.6, -0.62, 0, 12] }, at: [[-3134.5, 772, NORTH]] },
  { id: 'bumper', build: bumperHall, lod: 50, max: 500, shadow: 140, solid: [[-11.7, -7.2, 11.7, 7.2]], lamps: [lamp(-5, 3.4, 0, 14, [0.95, 0.75, 1], 20), lamp(5, 3.4, 0, 14, [0.95, 0.75, 1], 20)], wait: { line: [0.6, -8, -0.62, 0, 12] }, at: [[-3124, 803.6, NORTH]] },
  // --- between the stadium and the Coliseum
  { id: 'slide', build: waveSlide, lod: 55, max: 700, shadow: 170, solid: [[-14.1, -3.1, 13.6, 4.3]], lamps: [lamp(0, 7, -4, 20, WARM, 24)], wait: { line: [1.2, 5, 0.62, 0, 10] }, at: [[-3204, 519.6, NORTH]] },
  { id: 'funhouse', build: funHouse, lod: 50, max: 600, shadow: 150, solid: [[-7.6, -2.6, 7.6, 2.7], [-3.3, 3.6, -1.1, 4.8], [0.6, 3.1, 0.35]], lamps: [lamp(-4, 5, -4, 15, [1, 0.7, 0.6], 14), lamp(4, 5, -4, 15, [0.7, 0.9, 1], 14)], wait: { line: [2.4, -5, -0.62, 0, 10] }, at: [[-3167, 533, SOUTH]] },
  { id: 'ship', build: pirateShip, lod: 55, max: 700, shadow: 160, solid: [[-6.2, -3.3, 6.2, 3.3]], lamps: [lamp(0, 6, -5, 18, [0.85, 0.6, 1], 22)], wait: { line: [2.4, -4.4, -0.62, 0, 12] }, at: [[-3168, 553, NORTH]] },
  { id: 'booster', build: booster, lod: 80, max: 1500, shadow: 240, solid: [[-6.6, -4.6, 6.6, 4.6], [4.4, -6.3, 6, -4.9], ...pens(-4, 7, 2, -6.2)], lamps: [lamp(0, 10, -4, 26, [1, 0.6, 0.55], 38), lamp(-3, 3.4, -6.5, 10, WARM, 9)], wait: { pens: [-4, 7, 2, -6.2] }, at: [[-3124, 575, WEST]] },
  { id: 'dragon', build: dragonTrack, lod: 60, max: 800, shadow: 180, solid: [[-18.2, -9.7, 17.9, 8.1], ...pens(-5, 8, 2, -10.7)], lamps: [lamp(-3, 4.2, -7, 16, WARM, 18), lamp(6, 5, 2, 18, [0.7, 1, 0.75], 18)], wait: { pens: [-5, 8, 2, -10.7] }, at: [[-3120.6, 630.4, WEST]] },
  // --- for small children
  { id: 'kids.wheel', build: kidsWheel, lod: 45, max: 700, shadow: 140, solid: [[0, 0, 5.7]], lamps: [lamp(0, 6, -3, 16, WHITE, 18)], wait: { line: [1.4, -6.6, -0.6, 0, 7] }, at: [[-3585, 424, WEST]] },
  { id: 'kids.castle', build: castle, lod: 45, max: 450, shadow: 120, solid: [[-5.2, -4.8, 5.2, 4.6]], wait: { line: [1.4, -6.2, -0.6, 0, 6] }, at: [[-3604, 412, SOUTH]] },
  { id: 'kids.worm', build: wormTrack, lod: 45, max: 500, shadow: 130, solid: [[-9.1, -6.1, 9.1, 5.5]], lamps: [lamp(0, 4, -5, 14, WARM, 14)], wait: { line: [-3.4, -6.8, 0.6, 0, 8] }, at: [[-3626, 411, SOUTH]] },
  { id: 'kids.bees', build: bees, lod: 45, max: 450, shadow: 120, solid: [[0, 0, 6.1]], lamps: [lamp(0, 4, -4, 12, WARM, 12)], wait: { line: [1.4, -7, -0.6, 0, 7] }, at: [[-3604, 434.5, NORTH]] },
  { id: 'kids.swing', build: miniSwing, lod: 45, max: 450, shadow: 120, solid: [[0, 0, 5.7]], lamps: [lamp(0, 3.4, -3, 12, WARM, 12)], wait: { line: [1.4, -6.6, -0.6, 0, 7] }, at: [[-3634, 435, NORTH]] },
  { id: 'kids.road', build: umbrella, lod: 45, max: 450, shadow: 120, solid: [[0, 0, 5.9]], lamps: [lamp(0, 3, -3, 12, WARM, 12)], wait: { line: [1.4, -6.8, -0.6, 0, 7] }, at: [[-3610.5, 458, SOUTH]] },
  { id: 'kids.train', build: trainTrack, lod: 40, max: 400, shadow: 110, solid: [[-8.5, -5.5, 8.5, 5.5]], wait: { line: [1.4, -6.4, -0.6, 0, 7] }, at: [[-3638, 459, SOUTH]] },
  { id: 'kids.bounce', build: bounceSlide, lod: 45, max: 450, shadow: 120, solid: [[-2.6, -4.9, 2.6, 4.1]], wait: { line: [1.2, -5.8, -0.6, 0, 6] }, at: [[-3662, 430, SOUTH]] },
  // --- sky ride
  { id: 'sky.station', build: (hi) => terminal(SKY.low, SKY.apart, 2.3, hi), lod: 45, max: 700, shadow: 150, solid: [[-3.8, -3.3, 3.8, 4.7], [3.8, 2, 7.5, 3.8]], lamps: [lamp(0, 5, 0, 14, WARM, 16)], wait: { line: [8, 2.6, 0, -0.62, 9] }, at: [[EX, EZ, AIM], [WX, WZ, AIM + Math.PI]] },
  { id: 'sky.mast', build: (hi) => mast(SKY.high, SKY.apart, hi), lod: 40, max: 900, shadow: 150, solid: [[-0.8, -0.8, 0.8, 0.8]], at: SKY.masts.map((d): Spot => [...on(d), AIM]) },
  ...[...new Set(spans.map((s) => s.id))].map((id): Kind => { const own = spans.filter((s) => s.id === id); return { id: `sky.cable${id}`, build: (hi) => cable(own[0]!.l, SKY.apart, sag(own[0]!.l), hi), lod: 60, max: 500, shadow: 0, solid: [], at: own.map((s): Spot => [...on(s.d), AIM]), pitch: own.map((s) => s.pitch), up: own[0]!.y }; }),
  // --- stages, bars, tents, gates and what keeps it all running
  { id: 'stage', build: (hi) => stage('MIDWAY STAGE', 12, 7, F.cNavy, hi), lod: 45, max: 500, shadow: 140, solid: [[-7.4, -4.2, 7.4, 3.9]], lamps: [lamp(0, 5.4, -2, 18, [1, 0.6, 0.9], 30), lamp(-3, 5, -1, 14, [0.5, 0.7, 1], 24)], at: [[-3021, 640.4, SOUTH]] },
  { id: 'bigtop', build: (hi) => bigTop('CIRCUS BAR', hi), lod: 50, max: 600, shadow: 150, solid: [[-9.6, 2.2, 9.6, 8.2], [-11.2, 0.4, -9.4, 6], [9.4, 0.4, 11.2, 6], [-4.6, 1.1, 4.6, 2.3], [-4.4, 0, 0.2], [4.4, 0, 0.2]], lamps: [lamp(0, 4, 0, 16, WARM, 24)], at: [[-3225, 556, EAST]] },
  { id: 'beer', build: beerGarden, lod: 40, max: 400, shadow: 110, solid: [[-9.1, -5.6, -1.6, -5.4], [1.6, -5.6, 9.1, -5.4], [-9.1, -5.6, -8.9, 5.6], [8.9, -5.6, 9.1, 5.6], [-9.1, 5.4, 9.1, 5.6], [-6.6, 1, -2.2, 2], [2.2, 1, 6.6, 2]], lamps: [lamp(-4, 3.4, 0, 14, WARM, 18), lamp(4, 3.4, 0, 14, WARM, 18)], at: [[-3224.5, 582, EAST]] },
  { id: 'gate', build: (hi) => gate('WELCOME TO THE FAIR', hi), lod: 45, max: 450, shadow: 110, solid: [[-6.5, 0, 0.75], [6.5, 0, 0.75], ...Array.from({ length: 6 }, (_, i): Solid => [-5.76 + i * 2.28, 0.9, -5.64 + i * 2.28, 5.3]), ...Array.from({ length: 5 }, (_, i): Solid => [-5.7 + i * 2.28, 0.4, -4.75 + i * 2.28, 2])], lamps: [lamp(0, 4.6, 1, 14, WHITE, 18)], wait: { line: [-1.2, -1.1, 0.03, -0.72, 8] }, at: [[-2632, 639, EAST - 0.07], [-3282, 380, NORTH]] },
  { id: 'letters', build: letters, lod: 45, max: 500, shadow: 90, solid: [[-6, -0.7, 6, 0.7]], at: [[-2586.5, 664, EAST]] },
  ...(['FIRST AID', 'INFORMATION', 'LOST CHILDREN', 'FACE PAINTING'] as const).map((n, i): Kind => ({ id: `tent${i}`, build: (hi) => pagoda(n, i, hi), lod: 32, max: 350, shadow: 80, solid: [[-1.75, -1.75, 1.75, -1.2], [-2.6, -2.5, -2.45, 2.6], [2.45, -2.5, 2.6, 2.6], [-2.6, 2.45, 2.6, 2.6]], lamps: [lamp(0, 2.2, -1, 9, WHITE, 9)], at: ([[[-3110, 765, NORTH], [-3140, 519, SOUTH]], [[-3064, 720, WEST]], [[-3580, 447, WEST]], [[-3566, 420, WEST]]] as Spot[][])[i]! })),
  ...[0, 1, 2, 3, 4].map((i): Kind => ({ id: `shop${i}`, build: (hi) => bazaar(i, hi), lod: 28, max: 320, shadow: 70, solid: [[-2.85, -1.5, 2.85, -0.6], [-3.05, 1.3, 3.05, 1.55]], lamps: [lamp(0, 2.2, -1, 8, WHITE, 8)], at: SHOPS.filter((_, k) => k % 5 === i) })),
  ...TRUCKS.map((id, i): Kind => ({ id, build: (hi) => { const k = new Kit(hi ? 0 : 2); FOOD_TRUCKS[id].build(k); return k.g; }, lod: 30, max: 420, shadow: 90, solid: [[-4.6, -1.15, 4, 1.15]], lamps: [lamp(0, 2.4, -1.7, 9, WARM, 8)], wait: { line: [0.4, -2.2, 0.2, -0.66, 5] }, at: [-2786 + i * 13.2].map((x): Spot => [x, curb(x)[0] - 1.4, -curb(x)[1]]) })),
  ...TOWERS.map(([name, over, look, body, ink, flags, at], i): Kind => ({ id: `tower${i}`, build: (hi) => tower(name, over, look, body, ink, flags, hi), lod: 22, max: 480, shadow: 80, solid: [[-1.95, -1.95, 1.95, 1.95]], lamps: [lamp(0, 2.4, 0, 14, WARM, 34)], at: at.map(([x, z]): Spot => [x, z, 0]) })),
  { id: 'sweets', build: sweets, lod: 27, max: 500, shadow: 100, solid: [[-4.7, -2.2, 4.7, 2.2]], lamps: [lamp(0, 2.3, -1.9, 13, WHITE, 20), lamp(0, 2.3, 1.9, 13, WHITE, 14)], at: [[-3270, 726.5, NORTH], [-3376, 766.5, NORTH], [-3137, 594, WEST], [-3012, 745, WEST]] },
  { id: 'washrooms', build: washrooms, lod: 32, max: 350, shadow: 90, solid: [[-4.6, -1.3, 4.6, 1.3], [-3.7, -2.45, -2.3, -1.3], [2.2, -2.45, 3.6, -1.3]], lamps: [lamp(0, 3, -2, 9, WHITE, 9)], wait: { line: [-4.8, -1.9, -0.68, 0, 6] }, at: [[-3164, 768, NORTH], [-3183, 795.6, NORTH], [-3240.5, 668, NORTH], [-3069, 795, WEST], [-3658, 486, NORTH]] },
  ...[0, 1].map((i): Kind => ({ id: `power${i}`, build: (hi) => generator(i, hi), lod: 24, max: 260, shadow: 60, solid: [[-1.8, -0.75, 1.8, 0.75]], at: POWER.filter((_, k) => k % 2 === i) })),
  { id: 'lightmast', build: lightMast, lod: 30, max: 500, shadow: 70, solid: [[-1.1, -0.65, 1.1, 0.65]], lamps: [lamp(0, 7.8, -1, 44, [1, 0.9, 0.74], 170)], at: [[-3392, 789, 0.8], [-3300, 791, 0.3], [-3206, 791.6, -0.6], [-3103, 756, 0], [-3022, 763, 0.6], [-3216, 661.4, 0.4], [-3640, 494, 0.3]] },
  { id: 'ramp', build: (hi) => cableRamp(9, hi), lod: 20, max: 160, shadow: 0, solid: [], at: [[-3343, 756.5, EAST], [-3306, 756.6, EAST], [-3204, 716.4, EAST], [-3098, 716.6, EAST], [-3208.6, 590, NORTH], [-3149, 612, NORTH]] },
  { id: 'bins', build: bins, lod: 18, max: 160, shadow: 40, solid: [[-1.05, -0.32, 1.05, 0.4]], at: BINS },
  // --- between them
  ...BOOTHS.map((_, i) => booth(i)), ...FOOD.map(stand),
  { id: 'tickets', build: ticketBox, lod: 24, max: 300, shadow: 70, solid: [[-1, -1, 1, 1]], lamps: [lamp(0, 2.2, -1.4, 7, WARM, 6)], wait: { line: [0, -1.75, -0.7, -0.05, 5] }, at: [[-3216, 709.4, SOUTH], [-3353, 711, SOUTH], [-3307, 763, NORTH], [-3154.6, 763.4, NORTH], [-3069, 709.4, SOUTH], [-3214.6, 582, EAST], [-3139, 607, WEST], [-3180.5, 549, NORTH], [-3646, 425, SOUTH]] },
  ...[0, 1, 2, 3].map((i): Kind => ({ id: `picnic${i}`, build: (hi) => picnic(i, hi), lod: 20, max: 220, shadow: 60, solid: [[-0.9, -0.86, 0.9, 0.86]], at: TABLES.filter((_, k) => k % 4 === i) })),
  ...[0, 1].map((i): Kind => ({ id: `trailer${i}`, build: (hi) => trailer(i, hi), lod: 18, max: 400, shadow: 45, solid: [[-4.7, -1.3, 3.9, 1.3], [-0.35, -3.15, 0.1], [3.05, -3.15, 0.1]], at: TRAILERS.filter((_, k) => k % 2 === i) })),
  ...[0, 1, 2].map((i): Kind => ({ id: `banner${i}`, build: (hi) => banner(i, hi), lod: 25, max: 320, shadow: 60, solid: [[0, 0, 0.25]], at: BANNERS.filter((_, k) => k % 3 === i) })),
  { id: 'string', build: (hi) => lightString(12, hi, false), lod: 30, max: 400, shadow: 0, solid: [[0, 0, 0.12]], lamps: [lamp(6, 4.6, 0, 17, WARM, 34)], at: STRINGS },
];

/** What runs about by itself: cars, boats, chairs, people on mats. `ride`: the kind on whose place it moves. src/world/fair.ts moves them. */
export interface Mover { id: string; looks: ((hi: boolean) => Geo)[]; lod: number; max: number; shadow: number; ride: string | Spot; n: number; how: { way: Way; /** seconds from one train to the next, and metres between its cars */ every: number; cars: number; apart: number } | 'slide' | 'bump' }
const looks = (n: number, f: (look: number, hi: boolean) => Geo): ((hi: boolean) => Geo)[] => Array.from({ length: n }, (_, i) => (hi: boolean) => f(i, hi));
export const MOVERS: Mover[] = [
  { id: 'mouse.car', looks: looks(4, mouseCar), lod: 40, max: 420, shadow: 90, ride: 'mouse', n: 6, how: { way: MOUSE, every: MOUSE.time / 6, cars: 1, apart: 0 } },
  { id: 'dragon.car', looks: [(hi) => dragonCar('head', hi), (hi) => dragonCar('body', hi), (hi) => dragonCar('body', hi), (hi) => dragonCar('body', hi), (hi) => dragonCar('tail', hi)], lod: 40, max: 420, shadow: 90, ride: 'dragon', n: 5, how: { way: DRAGON, every: DRAGON.time, cars: 5, apart: 2.2 } },
  { id: 'log', looks: looks(3, log), lod: 40, max: 420, shadow: 90, ride: 'flume', n: 9, how: { way: FLUME, every: FLUME.time / 9, cars: 1, apart: 0 } },
  { id: 'train.car', looks: [(hi) => trainCar(true, 0, hi), ...looks(3, (l, hi) => trainCar(false, l, hi))], lod: 30, max: 260, shadow: 60, ride: 'kids.train', n: 4, how: { way: TRAIN, every: TRAIN.time, cars: 4, apart: 1.75 } },
  { id: 'worm.car', looks: [(hi) => wormCar(true, 0, hi), ...looks(4, (l, hi) => wormCar(false, l + 1, hi))], lod: 30, max: 260, shadow: 60, ride: 'kids.worm', n: 5, how: { way: WORM, every: WORM.time, cars: 5, apart: 1.35 } },
  { id: 'chair', looks: looks(6, chair), lod: 45, max: 600, shadow: 110, ride: [EX, EZ, AIM], n: 60, how: { way: CHAIRS, every: CHAIRS.time / 60, cars: 1, apart: 0 } },
  { id: 'slider', looks: looks(3, slider), lod: 30, max: 260, shadow: 50, ride: 'slide', n: 9, how: 'slide' },
  { id: 'bumper.car', looks: looks(5, bumperCar), lod: 30, max: 260, shadow: 0, ride: 'bumper', n: 12, how: 'bump' },
];
export { BUMPER, SLIDE };
