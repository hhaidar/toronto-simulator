/**
 * Much is drawn by lot from the number of a house or a wall: which windows are lit, where the blinds hang, how a shop is fitted out. So that all others keep theirs when a house goes from the list of a map,
 * another one with as many walls takes its place there (join.ts, join-east.ts).
 */
import type { BuildingsFile, ShopRec } from '../../src/shared/city-types.ts';
import { shopSeed } from '../../src/shared/shops.ts';

export type House = BuildingsFile['buildings'][number];
const r2 = (v: number): number => Math.round(v * 100) / 100;
export const wallsOf = (b: House): string => String(b.outer.length / 2 + (b.holes?.reduce((n, h) => n + h.length / 2, 0) ?? 0));
/** May it change its place in the list? Parts of one house stay in their order, and so does what stands on another one. */
export const movable = (houses: readonly House[]): ((b: House) => boolean) => { const n = new Map<string, number>(); for (const b of houses) n.set(b.osm ?? '', (n.get(b.osm ?? '') ?? 0) + 1); return (b) => !b.crest && !b.foot && n.get(b.osm ?? '') === 1; };

/** Houses that wait for a place: `order` has their numbers, the best ones last. Every one is given away once. */
export class Waiting {
  private readonly l = new Map<string, number[]>();
  constructor(private readonly houses: House[], order: readonly number[], kind: (b: House) => string) { for (const i of order) { const k = kind(houses[i]!), l = this.l.get(k); if (l) l.push(i); else this.l.set(k, [i]); } }
  /** The number of one with as many walls; -1 if there is none. */
  like(kind: string): number { return this.l.get(kind)?.pop() ?? -1; }
  /** The number of one with almost as many, whose last wall is cut into pieces. */
  almost(walls: number, fits: (i: number) => boolean = () => true): number {
    for (let m = walls - 1; m > 3; m--) {
      const l = this.l.get(String(m)) ?? [], at = l.findIndex((k) => { const b = this.houses[k]!, r = b.outer, e = r.length / 2 - 1; return fits(k) && !b.holes?.length && !b.frontage.includes(e) && !b.row && Math.hypot(r[0]! - r[e * 2]!, r[1]! - r[e * 2 + 1]!) > (walls - m + 1) * 1.2; }); if (at < 0) continue;
      const k = l.splice(at, 1)[0]!, b = this.houses[k]!, r = b.outer, [x, z] = r.slice(-2) as [number, number], more = Array.from({ length: walls - m }, (_, i) => (i + 1) / (walls - m + 1)).flatMap((t) => [r2(x + (r[0]! - x) * t), r2(z + (r[1]! - z) * t)]); this.houses[k] = { ...b, outer: [...r, ...more] }; return k;
    }
    return -1;
  }
}
/** A shop under its new number, with the lot that it was fitted out with. */
export const drawn = ({ seed: _, ...s }: ShopRec, lot: number): ShopRec => (shopSeed(s) === lot ? s : { ...s, seed: lot });
