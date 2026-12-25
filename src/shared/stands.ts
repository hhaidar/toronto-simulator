/**
 * What the hot dog carts have in common, for the model, the people who work and buy there (sim/stalls.ts) and what they do with their hands (app/serving.ts).
 * Measures in metres from the middle of a cart, y from the pavement: customers stand towards −Z, the vendor behind it towards +Z, facing them. The right hand of
 * whoever stands behind the cart is towards +X.
 */
import type { TruckId } from './food-trucks.ts';
import { DOWNTOWN } from './sheets.ts';
type V3 = readonly [number, number, number];
/** Half the length of a cart and half its depth, top of the deck, top of the shelf in front. */
export const CART = { w: 0.75, d: 0.33, deck: 0.944, shelf: 0.889 } as const;
/** Where the feet are: the vendor, whoever is being served, whoever puts sauce on, and the open bin at the end of the cart. */
export const SPOT = { vendor: [0, 0.54], front: [-0.27, -0.74], side: [0.53, -0.8], bin: [1.1, -0.1] } as const;
/** Ways to stand in line, from the first place on: to the customers' right along the cart, straight back from it, to their left. */
export const LINES: readonly (readonly (readonly [number, number])[])[] = [
  [[-1.12, -1.12], [-1.92, -1.22], [-2.74, -1.14], [-3.52, -1.24], [-4.34, -1.16]],
  [[-0.34, -1.62], [-0.22, -2.42], [-0.4, -3.2], [-0.28, -4.0], [-0.42, -4.78]],
  [[0.42, -1.74], [1.2, -1.96], [2.0, -1.88], [2.8, -1.98], [3.6, -1.9]],
];
/** Where people eat standing up: a little apart, out of everybody's way. */
export const EATING: readonly (readonly [number, number])[] = [[1.75, -0.95], [1.5, -1.62], [2.45, -1.5], [-1.7, -2.25], [1.0, -2.9], [-1.0, -3.0]];

/** Sausages lie across the bars of the grill in two columns: the middle of each. */
export const GRILL: readonly V3[] = [[0.32, 1.006, 0.17], [0.52, 1.006, 0.17], [0.32, 1.006, 0.09], [0.52, 1.006, 0.09], [0.32, 1.006, 0.01], [0.52, 1.006, 0.01], [0.32, 1.006, -0.07], [0.52, 1.006, -0.07]];
/** Things on the deck: tongs, the vendor's own bottle, the bag with the buns, where everything is put together, the card reader, the cloth, the tin with the money. */
export const PUT = { tongs: [0.115, 0.966, 0.19], bottle: [0.04, 0.944, 0.05], buns: [-0.56, 1.035, 0.1], make: [-0.12, 1.075, 0.15], reader: [-0.36, 0.962, 0.2], cloth: [-0.3, 0.957, 0.0], tin: [-0.6, 1.02, -0.16] } as const satisfies Record<string, V3>;
/** Two bottles on the shelf in front that customers take: ketchup and mustard. */
export const SAUCES: readonly V3[] = [[0.3, 0.889, -0.43], [0.4, 0.889, -0.45]];
/** Where the hands of both sides meet over the counter. */ export const MEET: V3 = [-0.24, 1.2, -0.12];

/** Places where carts do business until the bars close: the Entertainment District and Dundas Square. */
const late = (x: number, z: number): boolean => DOWNTOWN && ((x > -1000 && x < -300 && z > -650 && z < 220) || (x > 240 && x < 470 && z > -1060 && z < -780));
export interface StandDay { day: number; hour: number; rain: number; snow: number; storm: number; temp: number }
const toss = (i: number, k: number): number => { const s = Math.sin((i + 1) * 57.31 + k * 17.77) * 43758.5453; return s - Math.floor(s); };
/** Is cart i out at the moment? From half past ten, longer where there are bars; in rain, snow and frost some stay at home, in a storm all of them. */
export function standHere(i: number, x: number, z: number, c: StandDay): boolean {
  if (c.storm > 0.55) return false; const h = (c.hour + 6) % 24, from = 16.2 + 0.9 * toss(i, 1), to = late(x, z) ? 7.6 + 0.9 * toss(i, 2) : 2.6 + 1.9 * toss(i, 2); // (hours after six in the evening, so that the night is one piece)
  if (h > to && h < from) return false; const day = Math.floor(c.day) - (c.hour < 6 ? 1 : 0), away = 0.06 + (c.rain > 0.25 || c.snow > 0.25 ? 0.38 : 0) + (c.temp < -4 ? 0.3 : 0) + (c.temp < -14 ? 0.3 : 0); return toss(i, 3 + day) > away;
}
/** How long the line would like to be, 0 to 1: noon, early evening, and late at night where the bars are. */
export const standRush = (x: number, z: number, hour: number): number => Math.min(1, 0.3 + 0.7 * Math.exp(-(((hour - 12.7) / 1.2) ** 2)) + 0.45 * Math.exp(-(((hour - 18.8) / 1.9) ** 2)) + (late(x, z) ? 0.6 * Math.exp(-((((hour + 12) % 24 - 12.7) / 1.9) ** 2)) : 0));
/** Colours of the umbrellas (sRGB, 0xBBGGRR); every cart keeps its own. */
export const SHADES = [0x1a22c8, 0x1896e6, 0x9a4a1c, 0x3a7a24, 0x2048d8, 0x1a1ab0] as const;
/** Which carts are out: written by sim/stalls.ts, drawn by app/stands.ts. `serial` goes up with every change. */
export const STANDS_NOW = { here: new Uint8Array(64), serial: 0 };

/** What happens between a vendor and a customer, one step after the other. */
export const STEP = { /** nobody there: other work, or none */ Free: 0, Order: 1, Pay: 2, Make: 3, /** the vendor's own mustard, not for everybody */ Dress: 4, Give: 5 } as const;
/** Work without a customer: hands on the rim, turning the sausages, wiping, arms folded, a look at the phone. */
export const CHORE = { Wait: 0, Turn: 1, Wipe: 2, Fold: 3, Phone: 4 } as const;
/** Seconds that each of them takes; turning the sausages takes as long as there are some to turn, see `turning`. */
export const STEP_T = [0, 4.4, 4.8, 5.6, 3.6, 2.9] as const, CHORE_T = [6, 0, 6.4, 11, 12] as const;
/** The tongs: seconds to take them, to fetch a raw sausage from the cooler and lay it down, to turn one, to put them back. */ export const TONGS = { take: 1.1, lay: 2.3, turn: 1.3, back: 1.2 } as const;
/** How long it takes to lay down `lay` sausages and to turn `n`. */ export const turning = (lay: number, n: number): number => TONGS.take + lay * TONGS.lay + n * TONGS.turn + TONGS.back;
/** In STEP.Make: the tongs close around the sausage, and it is in the bun. */ export const MAKE = { pick: 2.35, drop: 3.95 } as const;
/** In STEP.Give: when both hands are at MEET, and when the customer has it. */ export const GIVE = { meet: 1.15, let: 1.6 } as const;
/** In STEP.Pay: the reader or the banknote is there, and is taken back. */ export const PAY = { meet: 1.75, back: 3.3 } as const;
/** How somebody puts sauce on: seconds, and when the bottle is in the hand, over the hot dog, away from it, back in its place. */ export const SAUCE_T = 6.4, SAUCE = { grab: 1.5, over: 2.3, off: 4.3, back: 5.2 } as const;
/** Between two bites, and how long one takes, seconds; how many there are. */ export const BITE = { every: 5.2, long: 2.0, n: 8 } as const;
/** What somebody holds: nothing, a hot dog, half of one, a napkin. */ export const FOOD = { None: 0, Dog: 1, Half: 2, Napkin: 3, /** from the trucks: a paper tray that is eaten from with a fork, something rolled up in foil, a cone of ice cream */ Tray: 4, Wrap: 5, Cone: 6 } as const;

// ---- inside the food trucks, in their own measures (shared/food-trucks.ts): x along the truck, y from the road, the window towards −Z --------------
export type Gear = 'grill' | 'fryer' | 'spit' | 'steamer' | 'smoker' | 'freezer';
/** Front and back of the kitchen box, both ends of the window, half the width of the body, what stands at the back wall, what is sold; as in models/props/food-trucks.ts. */
interface Kitchen { box: readonly [number, number]; win: readonly [number, number]; half: number; gear: readonly Gear[]; food: number; /** its window has a sliding pane, pushed towards +x */ pane?: boolean }
/** So wide is that pane; one serves beside it. */ export const PANE = 0.48;
export const KITCHENS: Record<TruckId, Kitchen> = {
  truck_shawarma: { box: [-2.75, 2.75], win: [-1.05, 1.05], half: 1.08, gear: ['spit', 'grill', 'fryer'], food: FOOD.Wrap }, truck_platters: { box: [-2.3, 3.1], win: [-1.1, 1.2], half: 1.08, gear: ['grill', 'spit', 'freezer'], food: FOOD.Tray },
  truck_poutine: { box: [-3.5, 3.6], win: [-1.3, 1.3], half: 1.08, gear: ['fryer', 'fryer', 'grill'], food: FOOD.Tray }, truck_dumplings: { box: [-1.55, 2.3], win: [-0.8, 0.95], half: 0.98, gear: ['steamer', 'steamer'], food: FOOD.Tray },
  truck_jerk: { box: [-3.0, 4.05], win: [-1.2, 1.2], half: 1.08, gear: ['smoker', 'grill', 'freezer'], food: FOOD.Tray }, truck_hotdogs: { box: [-2.1, 2.35], win: [-0.95, 0.75], half: 1.05, gear: ['grill', 'fryer'], food: FOOD.Dog, pane: true },
  truck_tacos: { box: [-2.2, 2.35], win: [-1.1, 1.0], half: 1.02, gear: ['grill', 'spit'], food: FOOD.Tray }, truck_souvlaki: { box: [-1.9, 2.6], win: [-1.0, 1.0], half: 1.06, gear: ['grill', 'fryer'], food: FOOD.Wrap },
  truck_icecream: { box: [-1.9, 1.95], win: [-0.75, 0.75], half: 1.0, gear: ['freezer', 'freezer'], food: FOOD.Cone, pane: true },
};
/** The middle of every appliance along the back wall, and how wide one is. */
export function stations(id: TruckId): { x: number; gear: Gear; w: number }[] { const q = KITCHENS[id], a = Math.max(q.box[0] + 0.06, q.win[0] - 0.5), b = Math.min(q.box[1] - 0.06, q.win[1] + 0.5), n = q.gear.length, g = (b - a - 0.08) / n; return q.gear.map((gear, i) => ({ x: a + 0.04 + (i + 0.5) * g, gear, w: g })); }
/** Height of the work top at the back wall. */ export const WORKTOP = 1.48;
/** Where people inside have their feet (the counter hides them), how far the cook is from the back wall and whoever serves from the outside of the window. */ export const INSIDE = { y: 0.52, back: 0.99, front: 0.5, pass: 0.96 } as const;
/** From the middle of the window: where one orders, where one gets the food, where a tray waits on the counter inside; the same for whoever serves. */ export const AT = { order: -0.36, pick: 0.42, pass: 0.52, serveOrder: -0.2, servePick: 0.4 } as const;
/** Customers stand so far from the middle line of the truck. */ export const OUTSIDE = 1.6;
/** Ways to stand in line, to wait for the food and to eat it, from the middle of the window. */
export const VAN_LINES: readonly (readonly (readonly [number, number])[])[] = [[[-1.16, -2.0], [-1.92, -2.12], [-2.7, -2.02], [-3.46, -2.14], [-4.24, -2.04], [-5.0, -2.14]], [[-0.62, -2.45], [-0.5, -3.25], [-0.66, -4.02], [-0.54, -4.8], [-0.68, -5.6]]];
export const VAN_WAIT: readonly (readonly [number, number])[] = [[0.98, -2.45], [1.78, -2.2], [1.45, -3.05], [2.5, -2.6]], VAN_EAT: readonly (readonly [number, number])[] = [[2.6, -1.75], [3.4, -2.3], [2.5, -3.6], [0.9, -3.9], [3.5, -1.72], [3.4, -3.3], [-2.0, -3.6]];
/** What a cook is doing: at one of the appliances, or bringing something to the counter. */ export const TASK = { Work: 0, Pass: 1 } as const;
/** In TASK.Pass: seconds until the food is on the counter, and until the cook is back. */ export const PASS_T = { down: 1.75, back: 3.3 } as const;
/** Whoever serves needs so long to fetch it from there, seconds; ice cream is made in front of the machine first. */ export const FETCH = { take: 0.95, ready: 1.9, cone: 5.4 } as const;
/** Half the measures of the head that caps are made for: to the side, up, to the front. */
export const HEAD: readonly [number, number, number] = [0.092, 0.112, 0.118];
/** How high the rim of a cap is above the middle of the head; z: -1 in front, 1 at the back. */ export const capRim = (z: number): number => 0.012 - 0.021 * (1 + z);
/** Where the carts stand: as in the city data, but pushed along the kerb a little where one of the City's litter bins would touch it. */
export function cartPlaces(furniture: readonly (readonly [string, number, number, number, ...unknown[]])[]): [string, number, number, number][] {
  return furniture.filter((f) => f[0] === 'hotdog_cart').map(([id, x, z, yaw]) => { const c = Math.cos(yaw), s = Math.sin(yaw); let by = 0; for (const f of furniture) if (f[0] === 'bin') { const a = f[1] - x, b = f[2] - z, u = a * c - b * s, v = a * s + b * c; if (Math.abs(v) < 1 && Math.abs(u) < 1.62) by = u < 0 ? u + 1.62 : u - 1.62; } return [id, x + by * c, z - by * s, yaw]; });
}
