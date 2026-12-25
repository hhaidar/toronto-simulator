/** What flat roofs are covered with. From the CN Tower one looks down on a thousand of them, and no two neighbours are alike. */
import { ROOF_BARS } from '../shared/roof-bars.ts';
import { rng } from '../core/geo.ts';
import { FacadeStyle as F, type BuildingRec } from '../shared/city-types.ts';
import { downtown } from '../shared/sheets.ts';

/** Kept in bits 13 to 15 of `info` in the building record, painted in wgsl/city_mat.wgsl. Pavers mean a terrace that people use: src/world/rooftops.ts furnishes it. */
export const COVER = { Gravel: 0, White: 1, Tar: 2, Pebble: 3, Sedum: 4, Pavers: 5 } as const;
/** Shares of [gravel, white sheet, tar, pebbles, sedum, pavers]. Since 2009 a bylaw asks for green roofs on large new buildings. */
const SHARE: Record<string, readonly number[]> = {
  canopy: [0.2, 0.4, 0.4], plant: [0.35, 0.35, 0.3], house: [0.25, 0.05, 0.7], brick: [0.32, 0.08, 0.45, 0.15], office: [0.5, 0.2, 0.12, 0.18],
  tower: [0.45, 0.4, 0.15], low: [0.3, 0.36, 0.14, 0, 0.2], podium: [0.14, 0.12, 0, 0, 0.4, 0.34],
};
/** Places on roofs that anybody can look up: x, z, cover. Every part of a building below the point gets it; only the top one shows. */
const KNOWN: readonly (readonly [number, number, number])[] = downtown([
  [88, -112, COVER.Sedum], // the bank pavilion of the TD Centre
  [184, 343, COVER.Sedum], [234, 378, COVER.Sedum], [168, 293, COVER.Sedum], // CIBC Square and its park over the tracks
]);
/** Pools under the open sky, as the map has them or the house advertises them: x, z. */
export const POOLS: readonly (readonly [number, number])[] = downtown([
  [-869, -200], [410, 752], [-837, -268], [-125, -483], [-268, -388], [638, -362], [267, 630], [-69, 837], // hotels and condos on the map
  [-984, -222], [-140, 450], [-1048, -184], // King Charlotte, Maple Leaf Square, The Charlie (the Bisha has its own, see world/roof-bars.ts)
]);
const BRICK = new Set<number>([F.BrickVictorian, F.BrickWarehouse]), GLASS = new Set<number>([F.GlassCurtain, F.GlassCondo, F.ModernPodium]);

export const inRing = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const zi = r[i + 1]!, zj = r[j + 1]!; if (zi > z !== zj > z && x < ((r[j]! - r[i]!) * (z - zi)) / (zj - zi) + r[i]!) c = !c; } return c; };
/** Is the point on this building? Quick no for the thousands far away. */
export const covers = (b: BuildingRec, x: number, z: number): boolean => Math.abs(b.outer[0]! - x) < 260 && Math.abs(b.outer[1]! - z) < 260 && inRing(b.outer, x, z);

/** How high a building goes in all of its parts: `walls` without the plant rooms on top, `all` with them. Its lit crown sits on the first, its red lamps on the second. */
export function crests(list: readonly BuildingRec[]): { walls(b: BuildingRec): number; all(b: BuildingRec): number } {
  const who = (b: BuildingRec) => `${b.osm ?? ''}|${b.seed}`, walls = new Map<string, number>(), all = new Map<string, number>();
  for (const b of list) { const k = who(b); if (b.tier < 2) walls.set(k, Math.max(walls.get(k) ?? 0, b.y1)); all.set(k, Math.max(all.get(k) ?? 0, b.y1)); }
  return { walls: (b) => walls.get(who(b)) ?? NaN, all: (b) => all.get(who(b))! };
}

/** Is there one of the bars of shared/roof-bars.ts on this roof? */
export const barOn = (b: BuildingRec): boolean => b.tier !== 2 && ROOF_BARS.some((t) => Math.abs(b.y1 - t.y - 0.4) < 0.8 && covers(b, t.x, t.z));
/** `above`: how much higher the same building goes on beside this roof, in metres. */
export function coverOf(b: BuildingRec, above: number): number {
  if (barOn(b)) return COVER.Pavers;
  for (const [x, z, c] of KNOWN) if (b.y1 < 45 && covers(b, x, z)) return c; for (const [x, z] of POOLS) if (covers(b, x, z)) return COVER.Pavers;
  const lived = b.use === 1 || b.use === 2, kind = b.y1 - b.y0 < 2.6 ? 'canopy' : b.tier === 2 ? 'plant' : above > 22 && b.y1 > 7 && b.y1 < 52 && (lived || GLASS.has(b.style)) ? 'podium' : b.style === F.BrickHouse ? 'house' : BRICK.has(b.style) ? 'brick' : !GLASS.has(b.style) ? 'office' : b.y1 > 60 ? 'tower' : 'low';
  let r = rng(b.seed * 131 + Math.round(b.y1 * 10) * 7 + 5)(); const s = SHARE[kind]!; for (let i = 0; i < s.length; i++) if ((r -= s[i]!) < 0) return i; return COVER.Gravel;
}
