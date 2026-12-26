/**
 * The convention centre's front on Front Street: where its columns, planters and glass stand, for the model (models/landmarks/convention-front.ts) and for what grows in the planters (world/planting.ts).
 */
/** Middle of the front; columns stand every 8 m to either side of it. East and west end. */
export const MIDDLE = -541, EAST = -448.3, WEST = -636.1, COLUMNS: readonly number[] = Array.from({ length: 11 }, (_, i) => MIDDLE + (i - 5) * 8);
/** z of the glass along the sidewalk, of the columns before it, of the planters between them. */
export const GLASS_Z = 161, COLUMN_Z = 158.35, TUB_Z = 156.35, TUB = { w: 2.7, d: 1.1, h: 0.62 } as const;
export const TUBS: readonly number[] = COLUMNS.slice(0, -1).filter((_, i) => i !== 1 && i !== 8).map((x) => x + 4);
/** Kind of plant, place, height over the land, turn, size, height by width, colour. */
export function conventionGarden(): (readonly [kind: string, x: number, y: number, z: number, yaw: number, size: number, high: number, tint: number])[] {
  const o: (readonly [string, number, number, number, number, number, number, number])[] = [], r = (n: number): number => { const s = Math.sin(n * 57.3 + 2.9) * 43758.5453; return s - Math.floor(s); }, y = TUB.h + 0.13, tints = [0x33c4f2, 0x2636dc, 0xeef2f4, 0x8a4ad0] as const;
  TUBS.forEach((x, i) => { o.push(['fountain', x + (r(i) - 0.5) * 0.4, y, TUB_Z, r(i + 9) * 6.28, 1.15 + 0.2 * r(i + 3), 1.35, 0xffffff]); for (let j = 0; j < 18; j++) o.push(['annual', x - 1.14 + (j % 9) * 0.285, y, TUB_Z + (j < 9 ? -0.3 : 0.3) + (r(i * 20 + j) - 0.5) * 0.12, r(i * 7 + j) * 6.28, 0.8 + 0.25 * r(i * 31 + j), 1.1, tints[(i + j * 3 + (j > 9 ? 1 : 0)) % 4]!]); });
  return o;
}
