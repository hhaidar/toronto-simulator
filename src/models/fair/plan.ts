/**
 * The Canadian National Exhibition as its own maps draw it, in the metres of this city (x east, z south), and where our fair puts it.
 *
 * Sources (all looked at in December 2026, nothing of them is in here but places and sizes):
 *   [M26] handout map 2026   theex.com/wp-content/uploads/2026/08/Daily-Handout-Map-2026-MASTER-FINAL-REVISED-AUG-11-2-1.pdf
 *   [M23] handout map 2023   theex.com/wp-content/uploads/2023/08/2023_Map.pdf          (the same arrangement; "midway layout subject to change")
 *   [A25] accessibility guide 2025, page 40   theex.com/wp-content/uploads/2025/08/2025-Accessibility-Guide-DIGITAL-FINAL.pdf
 *   [IM]  interactive map with coordinates   theex.com/map     [FAQ] theex.com/faq (hours)
 *   [NT]  nowtoronto.com/culture/cne-2026-thrill-rides-mega-drop-mach-3   [AV] amusementviews.blogspot.com, August 2023   [DT] destinationtoronto.com, amusement rides in Toronto
 *   [C]   photographs on Wikimedia Commons, see docs/credits/landmarks.md
 * `sure`: 2 = from coordinates of the fair itself, 1 = read off a drawn map (good to 10 or 15 m), 0 = our own guess.
 */
export interface Spot { what: string; x: number; z: number; sure: 0 | 1 | 2; from: string; note: string }
export const PLAN: readonly Spot[] = [
  // the big midway: the whole car park south of Princes' Boulevard, 440 by 150 m
  { what: 'great white wheel, 45.7 m, 36 closed cabins', x: -3286, z: 766, sure: 2, from: 'IM M26 C', note: 'ours 7 m further south; which way it looks is a guess (its flat side to the boulevard)' },
  { what: 'log flume', x: -3340, z: 740, sure: 1, from: 'M26', note: 'west of the wheel; ours at x -3366' },
  { what: 'swing tower', x: -3225, z: 740, sure: 1, from: 'M26 DT', note: 'green mast; ours 35 m high' },
  { what: 'game stands, pink and teal', x: -3205, z: 745, sure: 1, from: 'M26', note: '' },
  { what: 'washrooms', x: -3195, z: 750, sure: 1, from: 'M26 IM', note: 'on wheels, in the middle of the midway' },
  { what: 'music ride under a blue round tent', x: -3180, z: 740, sure: 1, from: 'M26 DT', note: 'hills, forwards and backwards' },
  { what: 'upright loop, 18 m', x: -3160, z: 790, sure: 1, from: 'M26 DT', note: '' },
  { what: 'giant wheel with yellow legs, open tubs', x: -3180, z: 715, sure: 1, from: 'M26 C', note: 'close to the boulevard' },
  { what: 'spider', x: -3115, z: 760, sure: 1, from: 'M26', note: 'ours at -3110, 732' },
  { what: 'star ride, green and orange', x: -3070, z: 740, sure: 1, from: 'M26', note: '' },
  { what: 'bumper cars, purple stripes', x: -3100, z: 790, sure: 1, from: 'M26', note: 'our city has a small building there; ours west and a little south of it, at -3124, 804' },
  { what: 'drop tower, 33.5 m, orange and yellow, a ball at the top', x: -3030, z: 725, sure: 1, from: 'M26 NT C', note: 'up in 52 seconds, down in 3' },
  { what: 'wild mouse coaster, yellow frame, red rails, name on top', x: -3130, z: 760, sure: 1, from: 'M23 AV C', note: 'in 2023 and 2024; ours between the wheel and the loop, at -3222, 779' },
  { what: 'pendulum, booster, hang gliders, wave swinger', x: 0, z: 0, sure: 0, from: 'NT DT AV', note: 'known to have been there, but not where: placed where there was room (claw, booster, glider and swinger in layout.ts)' },
  // the second midway: between the stadium and the Coliseum
  { what: 'wavy slide, orange', x: -3215, z: 520, sure: 1, from: 'M26', note: '' },
  { what: 'fun house', x: -3200, z: 540, sure: 1, from: 'M26', note: 'ours at -3167, 533' },
  { what: 'swing boat, yellow and blue', x: -3170, z: 545, sure: 1, from: 'M26', note: '' },
  { what: 'tall arm', x: -3140, z: 560, sure: 1, from: 'M26', note: 'ours is the booster' },
  { what: 'family coaster, pink rails', x: -3130, z: 620, sure: 1, from: 'M26', note: '' },
  { what: 'big top stage and circus bar', x: -3233, z: 556, sure: 2, from: 'IM M26', note: '' },
  { what: 'rows of small stands along the stadium', x: -3244, z: 546, sure: 2, from: 'IM', note: '' },
  // Princes' Boulevard, closed to cars
  { what: 'sky ride, about 450 m', x: -2975, z: 654, sure: 2, from: 'IM M26 C', note: 'its eastern station; from there west along the south side of the boulevard, chairs for two over the stands. Our line is straight, 363 m, and starts 45 m further west, because of trees and lamps' },
  { what: 'stands in the southern half of the roadway', x: -3200, z: 684, sure: 1, from: 'C IM', note: 'fronts to the north, the crowd walks on the northern half' },
  { what: 'midway stage and bar', x: -3021, z: 639, sure: 2, from: 'IM', note: 'before the main door of Enercare' },
  { what: 'food trucks and craft beer', x: -2738, z: 682, sure: 2, from: 'IM M26', note: 'ours on the roadway beside the pin' },
  { what: 'letters to take pictures with', x: -2586, z: 665, sure: 2, from: 'IM', note: '' },
  // for small children
  { what: 'kiddie midway', x: -3605, z: 461, sure: 2, from: 'IM M26', note: 'paved lot north of the old administration building: small white wheel in the northeast, castle, caterpillar, swings, bees, train' },
  { what: "kids' park and stage", x: -3744, z: 402, sure: 2, from: 'IM', note: '' },
  // buildings, all of which the city has anyway
  { what: 'shopping (halls A to C) and dogs (hall D) in Enercare', x: -2900, z: 580, sure: 2, from: 'A25 M26', note: '' },
  { what: 'Food Building', x: -3760, z: 550, sure: 2, from: 'M26', note: '' }, { what: 'farm and casino in the Better Living Centre', x: -3540, z: 690, sure: 2, from: 'IM', note: 'casino at the northeast corner' },
  { what: 'crafts in the Queen Elizabeth building', x: -3488, z: 552, sure: 2, from: 'IM', note: '' }, { what: 'ice and acrobatics in the Coliseum', x: -3000, z: 560, sure: 2, from: 'M26', note: 'indoors' }, { what: 'concerts at the bandshell', x: -3743, z: 716, sure: 2, from: 'IM', note: '' }, { what: 'fire and rescue at the old fire hall', x: -3552, z: 487, sure: 2, from: 'IM', note: '' },
  // ways in
  { what: "Princes' Gates", x: -2579, z: 605, sure: 2, from: 'IM', note: 'tickets, bags looked through' }, { what: 'Dufferin and Saskatchewan Road', x: -3835, z: 522, sure: 2, from: 'IM', note: '' }, { what: 'station gate (streetcars 509 and 511, GO trains)', x: -3326, z: 366, sure: 2, from: 'IM', note: '' }, { what: 'Lake Shore bridge', x: -3081, z: 859, sure: 2, from: 'IM', note: '' }, { what: 'Ontario Drive', x: -3440, z: 772, sure: 2, from: 'IM', note: '' },
];

/** Open from ten to midnight, on Labour Day until nine; the rides start at eleven on weekdays [FAQ]. Fireworks: only one vague remark, so there are none. */
export const HOURS = { gate: 10, rides: 11, shut: 24 } as const;
/** First and last day in the year: 21 August to 7 September, Labour Day of 2026 [FAQ]. */ export const FAIR_DAYS = [233, 250] as const;

/** Ground of the fair as rectangles x0, z0, x1, z1: nobody parks there while it stands. Between Lake Shore Boulevard and the streetcars' Manitoba Drive, which both stay open. */
export const GROUNDS = { main: [-3437, 690, -2992, 846], north: [-3275, 495, -3095, 668], boulevard: [-3450, 634, -2612, 712], kids: [-3697, 380, -3556, 506] } as const satisfies Record<string, readonly [number, number, number, number]>;
/** Streets inside the grounds, by name, that carry no traffic meanwhile, and between which x. */
export const CLOSED: readonly (readonly [name: string, x0: number, x1: number])[] = [["Princes' Boulevard", -3660, -2590], ['Nunavut Road', -3300, -3080], ['Nova Scotia Avenue', -3300, -3260], ['Newfoundland Road', -2810, -2750], ['Ontario Drive', -3540, -3440], ['Canada Boulevard', -2630, -2600], ['Prince Edward Island Crescent', -3680, -3500], ['', -2796, -2766]];

/** Southern curb of Princes' Boulevard, west to east; the stands on the roadway have it behind them. */
const CURB: readonly (readonly [number, number])[] = [[-3440, 706.4], [-3410, 705.6], [-3380, 708.7], [-3360, 709.8], [-3340, 709.5], [-3320, 707.7], [-3300, 704.2], [-3280, 699.4], [-3260, 693.4], [-3240, 689.1], [-3220, 687.1], [-3180, 684.3], [-3150, 684.4], [-3130, 683.9], [-3100, 682.2], [-3050, 679.5], [-3000, 676.1], [-2950, 672.6], [-2900, 669.3], [-2850, 666], [-2815, 664], [-2800, 663], [-2770, 662.6], [-2740, 660.7], [-2700, 658.2], [-2660, 655.3], [-2620, 652.6]];
/** Height of the curb line at x, and the way it runs there: [z, angle]. */
export function curb(x: number): [number, number] { let i = 0; while (i < CURB.length - 2 && CURB[i + 1]![0] < x) i++; const a = CURB[i]!, b = CURB[i + 1]!, k = (b[1] - a[1]) / (b[0] - a[0]); return [a[1] + k * (x - a[0]), Math.atan(k)]; }
/** Line of the sky ride: its two stations, the height of the cable there and at the masts, the masts in metres from the eastern station. */
export const SKY = { east: [-3020, 695.4], west: [-3377.5, 705], low: 5.6, high: 10.6, apart: 2.2, masts: [25, 77, 128, 176, 226, 277, 337] } as const;
