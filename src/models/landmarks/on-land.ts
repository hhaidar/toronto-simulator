/**
 * Landmarks that stand on terraces of their own (src/shared/canoe-ground.ts). They are built after the height of the land is known (`late` in types.ts): first as if everything were level, then
 * cut along the bends of the land, and every point goes up by what `up` says. Without the new land nothing changes.
 */
import type { Geo, V3 } from '../../core/geo.ts';
import { cutModelToLand, landBase } from '../../shared/rise.ts';
import { LAND_FINE } from '../../shared/sheets.ts';

/** Metres that a point of the world goes up; `y` is its height in the level model. */
export type Up = (x: number, y: number, z: number) => number;
/** `g` still lies in the world, not around the origin of its landmark. */
export function settle(g: Geo, up: Up): Geo {
  if (!LAND_FINE || landBase() === null) return g; cutModelToLand(g, 0, 0, 0); const p = g.pos; for (let i = 0; i < p.length; i += 3) p[i + 1] = p[i + 1]! + up(p[i]!, p[i + 1]!, p[i + 2]!); return g;
}
/** Steps in a row, `half` to either side of a line: `at` makes a point from metres along the way, height and metres to the side. A tread is [from, to, height at its beginning, at its end]; between two of them stands a riser. */
export function treads(g: Geo, at: (s: number, y: number, w: number) => V3, list: readonly (readonly [number, number, number, number])[], half: number, deep = 0.7): void {
  list.forEach(([a, b, ya, yb], i) => {
    g.quad2(at(a, ya, -half), at(b, yb, -half), at(b, yb, half), at(a, ya, half)); for (const w of [-half, half]) g.quad2(at(a, ya - deep, w), at(b, yb - deep, w), at(b, yb, w), at(a, ya, w));
    const before = i ? list[i - 1]![3] : ya > 0.2 ? 0.15 : null; if (before !== null && Math.abs(before - ya) > 0.01) g.quad2(at(a, Math.min(before, ya), -half), at(a, Math.min(before, ya), half), at(a, Math.max(before, ya), half), at(a, Math.max(before, ya), -half));
  });
}
