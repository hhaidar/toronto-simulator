/** What somebody who has looked at photographs of a street puts right there. One file per district beside this one; tools/data/places.ts brings them into the city. */
import type { BuildingRec, ShopKind } from '../../../src/shared/city-types.ts';
import type { ShopType } from '../../../src/shared/shops.ts';
import type { Known } from '../shops-known.ts';

/** A house whose colours, material or height are wrong. */
export interface HouseFix {
  /** OpenStreetMap id as in buildings.json, and one corner of its outline there (x, z): together they find it, whatever its number is. */ osm: string; at: readonly [number, number];
  /** Height at which the part begins, if several stand on one another (default: the one on the ground). */ y0?: number;
  /** What the photograph shows, and which photograph. */ why: string;
  set: Partial<Pick<BuildingRec, 'name' | 'style' | 'wall' | 'glass' | 'trim' | 'floorH' | 'groundH' | 'bayW' | 'balcony' | 'roof' | 'y1' | 'hall' | 'use'>>;
}
/** One shop front changed in its place, or taken out: shops on walls that were laid out by hand (the houses round Dundas Square), and fronts whose measures a photograph gives. */
export interface FrontFix { /** its name now */ was: string; /** middle of its front, x, z, within 6 m */ at: readonly [number, number]; why: string; name?: string; kind?: ShopKind; type?: ShopType; gone?: true;
  /** from where to where on its wall, metres from its left end as seen from the street */ u?: readonly [number, number];
  /** where the door is, seen from the street: left, middle, right. The front then begins up to 40 cm further along, where the lot (shopDoor) puts it there. */ door?: 'l' | 'm' | 'r' }

export interface District {
  name: string;
  /** Shops as they are: same entries as in KNOWN of shops-known.ts. */ known: Known[];
  /** Closed, or not on the street: name, door ("280 adelaide st w"), street, "@x,z" (within 20 m) or "*", and why. */ gone: [string | RegExp, string, string][];
  /** Trades that the lists get wrong, so that the room behind the glass fits: kind, type, names with " · " between them. */ trades: [ShopKind, ShopType, string][];
  /** Names as they stand over the door: on the lists → on the sign. */ names: Record<string, string>;
  /** On the lists, but without a shop front. */ not: string[];
  houses: HouseFix[]; fronts: FrontFix[];
  /** Signs in the shorthand of tools/signs/brands.ts, one line per name. */ signs: string[];
}
