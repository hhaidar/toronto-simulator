/** Doors of shops: where they are, when they are open, and how many people come and go. Who goes through one, and how far it stands open for them: entries.ts. */
import type { BuildingsFile } from '../shared/city-types.ts';
import { BARS, busyness, frontOf, LIQUOR, shopHours, shopType, type ShopType } from '../shared/shops.ts';

/** How many people come or go per minute where a shop of this kind is as busy as it gets. */
const CALLS: Partial<Record<ShopType, number>> = {
  cafe: 1.6, tea: 1.1, bakery: 1.2, sweets: 1, counter: 1.6, pizza: 1.2, burger: 1.6, breakfast: 0.9, bistro: 0.7, italian: 0.6, sushi: 0.7, noodles: 0.9, chinese: 0.9, pub: 0.9, sportsbar: 1.1, cocktail: 0.6, /* clubs: nights.ts */
  fashion: 1, streetwear: 0.8, shoes: 0.7, jewelry: 0.15, optician: 0.2, cosmetics: 0.7, furniture: 0.25, florist: 0.4, books: 0.5, gifts: 0.6, gallery: 0.2, electronics: 0.9, grocery: 2.6, market: 1.1, liquor: 1.4, convenience: 1.6, cannabis: 0.9, pharmacy: 2,
  hair: 0.25, barber: 0.3, spa: 0.25, clinic: 0.45, cleaners: 0.5, bank: 1.3, bureau: 0.5, gym: 0.9, hotel: 1.6, theatre: 1.4, arcade: 0.7,
};
/** No children on their own in these. */ const GROWN = new Set<ShopType>(['pub', 'sportsbar', 'cocktail', 'club', 'liquor', 'cannabis', 'jewelry', 'bank', 'bureau', 'gym', 'gallery', 'hotel', 'theatre', 'bistro', 'italian']);

/** Every shop door on the ground floor. */
export interface Doors {
  n: number; /** Middle of the door, on the wall. */ x: Float32Array; z: Float32Array; /** Towards the street. */ nx: Float32Array; nz: Float32Array; /** Metres. Above TWO it has two leaves. */ wide: Float32Array;
  /** Hours; closing after midnight is above 24. */ open: Float32Array; close: Float32Array; /** A hotel: guests come and go by taxi. */ hotel: Uint8Array;
  /** Place of the shop in the city's list. */ shop: Int32Array; /** People per hour at each full hour, 24 per door. */ calls: Uint8Array; /** Only for grown-ups. */ grown: Uint8Array; /** 1 a bar or a club, 2 a shop for liquor or cannabis: nobody goes in there who abstains, see world/wardrobe.ts. */ bar: Uint8Array;
}
export const TWO = 1.4;
export function layDoors(b: BuildingsFile): Doors {
  const l = b.shops.flatMap((s, i) => { const q = b.buildings[s.b]; return q && q.y0 < 1 ? [{ s, i, f: frontOf(q, s), h: shopHours(s), t: shopType(s) }] : []; }), f = (get: (q: (typeof l)[0]) => number) => Float32Array.from(l, get);
  return {
    n: l.length, x: f((q) => q.f.door.x), z: f((q) => q.f.door.z), nx: f((q) => q.f.nx), nz: f((q) => q.f.nz), wide: f((q) => q.f.door.width), open: f((q) => q.h[0]), close: f((q) => q.h[1]), hotel: Uint8Array.from(l, (q) => (q.t === 'hotel' ? 1 : 0)),
    shop: Int32Array.from(l, (q) => q.i), calls: Uint8Array.from({ length: l.length * 24 }, (_, k) => { const q = l[Math.floor(k / 24)]!; return Math.round(60 * (CALLS[q.t] ?? 0) * busyness(q.s, k % 24)); }), grown: Uint8Array.from(l, (q) => (GROWN.has(q.t) ? 1 : 0)), bar: Uint8Array.from(l, (q) => (BARS.has(q.t) ? 1 : LIQUOR.has(q.t) ? 2 : 0)),
  };
}
export const isOpen = (o: Doors, d: number, hour: number): boolean => (hour >= o.open[d]! && hour < o.close[d]!) || hour + 24 < o.close[d]!;
