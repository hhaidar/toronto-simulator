/** Columns and tie rods under canopies, overhanging floors and bridges: the lists `pillars` and `rods` of streets.json. Written by tools/data/supports.ts, drawn by supports.ts. */

/** What a column is made of. Steel and concrete ones are round, stone and brick ones square. */
export const POST = { SteelWhite: 0, Steel: 1, SteelDark: 2, ConcretePale: 3, Concrete: 4, ConcreteDark: 5, Limestone: 6, Sandstone: 7, Granite: 8, BrickRed: 9, BrickBuff: 10, BrickDark: 11 } as const;

/** x, z, half its width, foot, head, POST kind, yaw. */
export type Pillar = [number, number, number, number, number, number, number];
/** From the outer edge of a canopy up to the wall: x0, y0, z0, x1, y1, z1. */
export type Rod = [number, number, number, number, number, number];
