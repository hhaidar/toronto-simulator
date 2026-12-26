/**
 * Meridian Hall at Front and Yonge: where its canopy, bowls and beds stand, for the model (models/landmarks/meridian-hall.ts) and for what grows in them (world/planting.ts).
 * The front runs along Front Street, which is not square to the world: `s` counts metres along it from the western end of the canopy towards the east, `t` from the edge of the canopy towards the house.
 */
const O = [334, 125.73] as const, E = [0.951, -0.3087] as const, N = [0.3087, 0.951] as const;
export const mhAt = (s: number, t: number): [x: number, z: number] => [O[0] + s * E[0] + t * N[0], O[1] + s * E[1] + t * N[1]];
/** Flat bowls of concrete with flowers: x, z. */
export const BOWLS: readonly (readonly [number, number])[] = [mhAt(8.4, -3.4), mhAt(13.4, -4.4), mhAt(5.6, 2.2)], BOWL = { r: 1.25, h: 0.72, soil: 0.62 } as const;
/** Long bed along the west side, whose wall stays level while Yonge Street falls: x and z from, to; `v` of its edge over the hall's zero. */
export const BED = { x0: 330.9, x1: 333.7, z0: 133, z1: 154.4, v: 1.75 } as const;
/** Metres above the sea level of the map at which the City's model of the hall has its zero. */
export const ZERO = 1.66;
/** Kind of plant, place, height over the land, turn, size, height by width, colour. `rise` = height of the land there over the map's zero. */
export function meridianGarden(rise: (x: number, z: number) => number, level: boolean): (readonly [kind: string, x: number, y: number, z: number, yaw: number, size: number, high: number, tint: number])[] {
  const o: (readonly [string, number, number, number, number, number, number, number])[] = [], r = (n: number): number => { const q = Math.sin(n * 41.7 + 5.3) * 43758.5453; return q - Math.floor(q); }, tints = [0xeef2f4, 0x33c4f2, 0x2636dc, 0x9a4ad8] as const;
  BOWLS.forEach(([x, z], i) => { const y = 0.155 + BOWL.soil; o.push(['fountain', x, y, z, r(i) * 6.28, 1.05, 1.25, 0xffffff]); for (let j = 0; j < 20; j++) { const a = j * 2.4, q = 0.3 + 0.75 * Math.sqrt((j + 1) / 20); o.push(['annual', x + Math.cos(a) * q, y, z + Math.sin(a) * q, r(i * 23 + j) * 6.28, 0.8 + 0.25 * r(i * 29 + j), 1.05, tints[(i + j) % 4]!]); } });
  const n = 26; for (let i = 0; i < n; i++) for (const k of [0, 1]) { const x = BED.x0 + 0.75 + k * 1.3 + (r(i * 3 + k) - 0.5) * 0.3, z = BED.z0 + 0.7 + ((i + k * 0.5) * (BED.z1 - BED.z0 - 1.4)) / n, y = level ? BED.v - 0.12 - 1.3 : BED.v - 0.12 + ZERO - rise(x, z); o.push([(i + k) % 3 ? 'annual' : 'fountain', x, y, z, r(i * 7 + k) * 6.28, 1 + 0.5 * r(i * 11 + k), 1.15, (i + k) % 3 ? tints[(i * 5 + k) % 4]! : 0xffffff]); }
  return o;
}
