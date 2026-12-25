/**
 * Layout of public/textures/leaves.webp and leaves_autumn.webp (2048², one page, straight alpha).
 *
 * Shared by the painter (tools/leaves/build.ts) and by everything that maps a card onto the page. Pixel rows count from
 * the TOP of the image and so does v: uv = pixel / 2048, v = 0 is the top row.
 *
 * Rows 0-3: 4 × 512×408 px foliage cells, a dense clump (`<species>_a`) and a lighter single shoot (`<species>_b`) each.
 * Row 4: 8 × 256×408 px cells with bare winter twigs, birch bark and planting for street planters.
 * Shoots enter their cell at the middle of the left edge and grow to the right; row-4 plants grow from the bottom up.
 */
export const ATLAS_SIZE = 2048;
const W = 512, H = 408;

export interface AtlasCell {
  /** Pixel rectangle. */
  x: number; y: number; w: number; h: number;
  /** Real-world width of the whole cell in metres; height follows from the pixel aspect. */
  metres: number;
}

const big = (col: number, row: number, metres: number): AtlasCell => ({ x: col * W, y: row * H, w: W, h: H, metres });
const slim = (col: number, metres: number): AtlasCell => ({ x: col * 256, y: 4 * H, w: 256, h: H, metres });

/** Metres across a clump cell / shoot cell. Leaves are painted at true size, so cards should be used near these sizes. */
export const CLUMP_M = 1.1;
export const SHOOT_M = 0.64;

export const CELLS = {
  maple_a: big(0, 0, CLUMP_M), maple_b: big(1, 0, SHOOT_M),
  oak_a: big(2, 0, CLUMP_M), oak_b: big(3, 0, SHOOT_M),
  locust_a: big(0, 1, CLUMP_M), locust_b: big(1, 1, SHOOT_M),
  linden_a: big(2, 1, CLUMP_M), linden_b: big(3, 1, SHOOT_M),
  elm_a: big(0, 2, CLUMP_M), elm_b: big(1, 2, SHOOT_M),
  birch_a: big(2, 2, CLUMP_M), birch_b: big(3, 2, SHOOT_M),
  pine_a: big(0, 3, CLUMP_M), pine_b: big(1, 3, SHOOT_M),
  spruce_a: big(2, 3, CLUMP_M), spruce_b: big(3, 3, SHOOT_M),
  /** Bare shoots: opposite and stiff (maple, linden), alternate zig-zag (elm, oak, locust), fine and pendulous (birch). */
  twig_opposite: slim(0, 0.62), twig_alternate: slim(1, 0.62), twig_fine: slim(2, 0.62),
  /** Opaque, wraps left-right; mirror it vertically to tile. */
  birch_bark: slim(3, 0.36),
  /** Evergreen boxwood, a burgundy foliage plant and ornamental grass for planters. */
  boxwood: slim(4, 0.42), accent: slim(5, 0.42), grass: slim(6, 0.5),
  /** Trailing sweet-potato vine / ivy for planter rims and hanging baskets (hangs from the TOP edge). */
  trailing: slim(7, 0.36),
} satisfies Record<string, AtlasCell>;
export type CellName = keyof typeof CELLS;

/** uv rectangle [u0, vTop, u1, vBottom] of a cell, inset by `pad` pixels so filtering never reaches a neighbour. */
export function cellUV(name: CellName, pad = 2): [number, number, number, number] {
  const c = CELLS[name];
  return [(c.x + pad) / ATLAS_SIZE, (c.y + pad) / ATLAS_SIZE, (c.x + c.w - pad) / ATLAS_SIZE, (c.y + c.h - pad) / ATLAS_SIZE];
}

/** Middle of the dense spray of leaves of every species, in the order of TreeSpecies: seen from far enough away it has the colour of the whole crown. */
export const TREE_CUTS = (['maple_a', 'oak_a', 'locust_a', 'linden_a', 'elm_a', 'pine_a', 'spruce_a', 'birch_a'] as const).map((n): [number, number] => { const c = CELLS[n]; return [(c.x + c.w / 2) / ATLAS_SIZE, (c.y + c.h / 2) / ATLAS_SIZE]; });

/** Real size of a cell in metres. */
export const cellSize = (name: CellName): [number, number] => {
  const c = CELLS[name];
  return [c.metres, (c.metres * c.h) / c.w];
};
