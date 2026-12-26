/**
 * The corner of Front and John Street, 277 Front Street West: where its steps, its landing and the terrace of The Pint lie. The street climbs along the house, the terrace is level, so heights here count from one
 * line for the whole corner. After the City's 3-D massing of 2026 and street pictures (docs/credits/places-food.md). World metres.
 */
import { landBase, riseAt } from './rise.ts';

/** Metres above the shore from which the heights of this corner count: about the sidewalk of Front Street. */
export const DATUM = 6.5;
/** Two flights of eight steps with a landing between them, from the sidewalk up to the terrace: x of both sides, z of the lowest and the highest riser of each flight, end of the terrace; heights over DATUM. */
export const STAIR = { west: -685.6, east: -679.2, foot: 157, head: 159.88, foot2: 168.2, head2: 171.08, south: 211, kerb: 0.21, landing: 1.57, terrace: 2.9, steps: 8 } as const;
const slope = (z: number, a: number, b: number, va: number, vb: number): number => va + (vb - va) * Math.min(1, Math.max(0, (z - a) / (b - a)));
/** Height of steps, landing and terrace over DATUM along the way south. */
export const wayUp = (z: number): number => (z < STAIR.foot2 ? slope(z, STAIR.foot, STAIR.head, STAIR.kerb, STAIR.landing) : slope(z, STAIR.foot2, STAIR.head2, STAIR.landing, STAIR.terrace));
/** Metres above the sidewalk (which follows the land) on which somebody stands at a place of the corner; `v` = height of the floor there over DATUM. */
export const overWalk = (x: number, z: number, v: number): number => (landBase() === null ? v : v + DATUM - riseAt(x, z)) - 0.15;
/** The same for whoever goes in and out of The Pint: on the steps, on the terrace and in the room. */
export const pintFloor = (x: number, z: number): number => (z < STAIR.foot || x < STAIR.west - 0.3 || z > STAIR.south ? 0 : overWalk(x, z, x > -680 ? STAIR.terrace : wayUp(z)));

/** The planted wall beside the steps: z from and to, height of its top over DATUM. The bed at its foot; the tubs before the way in on Front Street. */
export const PLANTED: readonly (readonly [z0: number, z1: number, v: number])[] = [[STAIR.foot - 0.5, STAIR.head, 1.2], [STAIR.head, STAIR.foot2, 2.4], [STAIR.foot2, 171.2, 3.7]];
export const BED = { x0: -688.32, x1: -686.4, z0: 156.75, z1: 169.65, y: 0.33 } as const, FRONT_TUBS: readonly (readonly [x: number, z: number])[] = Array.from({ length: 5 }, (_, i) => [-651 - i * 2.5, 156] as const), TUB_TOP = 0.84;
/** Kind of plant (models/plants/species.ts), place, height over the land, turn, size, height by width, colour of its flowers. */
export type PintPlant = readonly [kind: string, x: number, y: number, z: number, yaw: number, size: number, high: number, tint: number];
/** What grows there: clipped yews before the wall, green that hangs over its edge, flowers. For whoever knows the land already. */
export function pintGarden(): PintPlant[] {
  const o: PintPlant[] = [], r = (n: number): number => { const s = Math.sin(n * 91.7 + 4.1) * 43758.5453; return s - Math.floor(s); }, white = 0xeef2f4, green = 0x33785c, x = STAIR.west - 0.35; let k = 0;
  for (const [z0, z1, v] of PLANTED) for (let z = z0 + 0.25; z < z1 - 0.15; z += 0.46) { k++; const y = overWalk(x, z, v) + 0.12; o.push([k % 3 ? 'box' : 'carpet', x + 0.08, y, z, r(k) * 6.28, 0.62 + 0.2 * r(k + 9), 0.8, 0xffffff]); if (k % 2) o.push(['annual', x - 0.14, y, z + 0.2, r(k + 3) * 6.28, 0.7, 1, white]); o.push(['trail', STAIR.west - 0.66, y - 0.02, z + 0.1, Math.PI / 2, 0.75 + 0.35 * r(k + 5), 1 + 0.6 * r(k + 7), green]); }
  for (let i = 0; i < 7; i++) { const z = BED.z0 + 0.95 + i * 1.83; o.push(['yew', BED.x1 - 0.62, BED.y, z, r(i + 60) * 6.28, 0.68 + 0.08 * r(i + 70), 2.1 + 0.5 * r(i + 80), 0xffffff]); for (let j = 0; j < 4; j++) o.push([j % 2 ? 'annual' : r(i * 5 + j) > 0.5 ? 'spike' : 'box', BED.x0 + 0.42 + 0.16 * r(i * 9 + j), BED.y, z - 0.78 + j * 0.47, r(i + j * 3) * 6.28, 0.66 + 0.2 * r(i * 3 + j), 1, j % 2 ? white : 0xffffff]); o.push(['hydrangea', BED.x0 + 1.05, BED.y, z + 0.9, r(i + 90) * 6.28, 0.5, 1, white]); }
  for (const [i, [X, Z]] of FRONT_TUBS.entries()) { o.push(['fountain', X, TUB_TOP, Z, r(i) * 6.28, 0.6, 1.1, 0xffffff]); for (let j = 0; j < 6; j++) o.push(['annual', X - 0.72 + j * 0.29, TUB_TOP, Z + (j % 2 ? 0.13 : -0.13), r(i * 7 + j) * 6.28, 0.72, 1.1, [0x2636dc, white, 0x33c4f2][(i + j) % 3]!]); for (const s of [-1, 1]) o.push(['trail', X + s * 0.42, TUB_TOP - 0.02, Z - 0.34, Math.PI, 0.6, 0.9, green]); }
  return o;
}
