/**
 * Shop fronts: what kind of business it is, when it is open, which room lies behind the glass, where its door is.
 * One source for windows, lights, signs, and for the people in front of and behind the glass.
 */
import type { BuildingRec, ShopKind, ShopRec } from './city-types.ts';

/** The modelled rooms (tools/textures/interiors), in the order of their texture layers. */
export const ROOM_NAMES = [
  'cafe', 'restaurant', 'boutique', 'grocery', 'pharmacy', 'bank', 'electronics', 'bar',
  'roastery', 'tea', 'bakery', 'sweets', 'counter', 'pizza', 'diner',
  'trattoria', 'sushi', 'noodles', 'chinatown', 'pub', 'cocktail', 'club', 'theatre', 'hotel',
  'streetwear', 'shoes', 'jewelry', 'optician', 'cosmetics', 'furniture', 'florist', 'books', 'gifts', 'gallery',
  'convenience', 'greengrocer', 'liquor', 'cannabis', 'hair', 'barber', 'nails', 'clinic', 'cleaners', 'bureau', 'gym', 'reception',
] as const;
export type RoomName = (typeof ROOM_NAMES)[number];

interface TypeInfo {
  /** Rooms this kind of business may have; one is picked per shop. */ rooms: RoomName[];
  /** Usual hours. A closing time above 24 is after midnight. */ open: number; close: number;
  /** How busy it is, 0..1, in the morning, at noon, in the afternoon, in the evening and late at night. */ busy: [number, number, number, number, number];
  /** Two-leaf doors in the middle. */ grand?: boolean;
}
const day = (open: number, close: number, busy: TypeInfo['busy'], ...rooms: RoomName[]): TypeInfo => ({ rooms, open, close, busy });
const grand = (t: TypeInfo): TypeInfo => ({ ...t, grand: true });

export const SHOP_TYPES = {
  cafe: day(6.8, 19.5, [1, 0.8, 0.8, 0.4, 0], 'cafe', 'roastery'), tea: day(11, 22.8, [0.1, 0.6, 0.9, 1, 0.5], 'tea'), bakery: day(7, 19, [0.9, 0.7, 0.6, 0.3, 0], 'bakery'), sweets: day(10.5, 22.6, [0.2, 0.6, 0.9, 1, 0.4], 'sweets'),
  counter: day(10.2, 23.8, [0.2, 1, 0.5, 0.8, 0.6], 'counter'), pizza: day(10.8, 26.6, [0.1, 1, 0.5, 0.8, 1], 'pizza'), burger: day(10.8, 25, [0.2, 1, 0.5, 1, 0.7], 'diner', 'counter'), breakfast: day(7.5, 21, [1, 1, 0.5, 0.6, 0], 'diner'),
  bistro: day(11.4, 23.2, [0, 0.9, 0.4, 1, 0.5], 'restaurant', 'restaurant', 'trattoria'), italian: day(11.6, 23.2, [0, 0.8, 0.4, 1, 0.5], 'trattoria'), sushi: day(11.5, 22.6, [0, 0.9, 0.3, 1, 0.3], 'sushi'), noodles: day(11, 23.2, [0, 1, 0.5, 1, 0.5], 'noodles'), chinese: day(10.4, 24.4, [0.3, 1, 0.5, 1, 0.6], 'chinatown'),
  pub: day(11.4, 26.2, [0, 0.6, 0.6, 1, 1], 'pub', 'bar'), sportsbar: day(11, 26, [0, 0.8, 0.7, 1, 0.9], 'pub'), cocktail: day(16.6, 26.2, [0, 0, 0.3, 0.9, 1], 'cocktail', 'bar'), club: grand(day(21.8, 26.6, [0, 0, 0, 0.3, 1], 'club')),
  fashion: day(10, 20.2, [0.3, 0.8, 1, 0.6, 0], 'boutique', 'boutique', 'streetwear'), streetwear: day(11, 20.2, [0.2, 0.7, 1, 0.6, 0], 'streetwear'), shoes: day(10, 20.2, [0.3, 0.8, 1, 0.6, 0], 'shoes'), jewelry: day(10.4, 18.8, [0.2, 0.7, 0.8, 0.2, 0], 'jewelry'), optician: day(10, 19, [0.4, 0.7, 0.8, 0.3, 0], 'optician'), cosmetics: day(10, 20.4, [0.3, 0.8, 1, 0.6, 0], 'cosmetics'),
  furniture: day(10, 19, [0.3, 0.6, 0.8, 0.3, 0], 'furniture'), florist: day(8.8, 19, [0.6, 0.7, 0.8, 0.5, 0], 'florist'), books: day(10, 20.5, [0.3, 0.7, 0.9, 0.6, 0], 'books'), gifts: day(10, 20.5, [0.3, 0.7, 1, 0.6, 0], 'gifts'), gallery: day(10.8, 18.2, [0.3, 0.6, 0.8, 0.2, 0], 'gallery'),
  electronics: day(10, 20, [0.4, 0.8, 0.9, 0.5, 0], 'electronics'), grocery: grand(day(7.4, 22.8, [0.6, 0.8, 1, 0.9, 0.3], 'grocery')), market: day(8.4, 20.4, [0.7, 0.8, 1, 0.6, 0], 'greengrocer'), liquor: day(10, 21.8, [0.2, 0.5, 0.9, 1, 0.2], 'liquor'),
  convenience: day(6.6, 25.4, [0.6, 0.6, 0.7, 0.8, 0.7], 'convenience'), cannabis: day(9.6, 23, [0.3, 0.5, 0.8, 1, 0.5], 'cannabis'), pharmacy: grand(day(7.8, 23.9, [0.5, 0.8, 0.9, 0.7, 0.3], 'pharmacy')),
  hair: day(9.6, 19.8, [0.6, 0.8, 1, 0.6, 0], 'hair'), barber: day(9.4, 20, [0.6, 0.8, 1, 0.7, 0], 'barber'), spa: day(9.8, 20.2, [0.4, 0.8, 1, 0.7, 0], 'nails'), clinic: day(8.6, 18.2, [0.9, 0.7, 0.8, 0.2, 0], 'clinic'), cleaners: day(7.4, 19, [0.7, 0.4, 0.6, 0.5, 0], 'cleaners'),
  bank: grand(day(9.4, 17.4, [0.6, 1, 0.8, 0.1, 0], 'bank')), bureau: day(8.8, 18.4, [0.8, 0.8, 0.8, 0.2, 0], 'bureau', 'reception'), gym: day(5.8, 23, [1, 0.8, 0.7, 1, 0.3], 'gym'), hotel: grand(day(0, 24, [0.9, 0.7, 0.8, 0.9, 0.6], 'hotel')), theatre: grand(day(11.6, 23.8, [0, 0.4, 0.5, 1, 0.5], 'theatre')),
  /** Claw machines, racing seats, virtual reality. */ arcade: day(11.6, 23.6, [0, 0.5, 0.8, 1, 0.4], 'electronics'),
  /** Empty, with paper on the windows: never open, no name above the door. */ vacant: day(0, 0, [0, 0, 0, 0, 0], 'bureau'),
} satisfies Record<string, TypeInfo>;
export type ShopType = keyof typeof SHOP_TYPES;
/** Where people drink, and where they buy what they drink or smoke. */
export const BARS: ReadonlySet<ShopType> = new Set<ShopType>(['pub', 'sportsbar', 'cocktail', 'club']), LIQUOR: ReadonlySet<ShopType> = new Set<ShopType>(['liquor', 'cannabis']);

type Tags = Record<string, string | undefined>;
/** Original map tags that settle the matter. */
const BY_TAG: [(t: Tags) => string | undefined, RegExp, ShopType][] = [
  [(t) => t.amenity, /^(nightclub|stripclub)/, 'club'], [(t) => t.amenity, /^(pub|brewery)/, 'pub'], [(t) => t.amenity, /^(hookah_lounge|karaoke_box)/, 'cocktail'], [(t) => t.amenity, /^ice_cream/, 'sweets'], [(t) => t.amenity, /^(dentist|doctors|clinic|veterinary|chiropractor)/, 'clinic'], [(t) => t.amenity, /^(post_office|bureau_de_change|money_transfer)/, 'bureau'], [(t) => t.amenity, /^library/, 'books'], [(t) => t.amenity, /^cleaners/, 'cleaners'], [(t) => t.amenity, /^spa/, 'spa'],
  [(t) => t.cuisine, /bubble_tea/, 'tea'], [(t) => t.cuisine, /ice_cream|donut|dessert|juice|popcorn|crepe|waffle|frozen/, 'sweets'], [(t) => t.cuisine, /pizza/, 'pizza'], [(t) => t.cuisine, /italian|pasta/, 'italian'], [(t) => t.cuisine, /sushi|japanese/, 'sushi'], [(t) => t.cuisine, /ramen|noodle|vietnamese|korean|thai|asian|udon/, 'noodles'], [(t) => t.cuisine, /chinese|hotpot|dim_sum|taiwan/, 'chinese'], [(t) => t.cuisine, /burger|chicken|hot_dog|fries|wings/, 'burger'], [(t) => t.cuisine, /breakfast|diner|american|brunch/, 'breakfast'], [(t) => t.cuisine, /sandwich|shawarma|pita|kebab|mexican|tex-mex|burrito|salad|greek|indian|mediterranean|caribbean|poke|falafel/, 'counter'], [(t) => t.cuisine, /steak|french|seafood|grill|european|regional|international/, 'bistro'],
  [(t) => t.shop, /^shoes/, 'shoes'], [(t) => t.shop, /^(second_hand|sports|outdoor|skate|bicycle)/, 'streetwear'], [(t) => t.shop, /^(cosmetics|perfumery)/, 'cosmetics'], [(t) => t.shop, /^(massage|tattoo|beauty|nail)/, 'spa'], [(t) => t.shop, /^(greengrocer|butcher|seafood|cheese|spices|herbalist|health_food|deli|farm)/, 'market'], [(t) => t.shop, /^(alcohol|wine|beverages)/, 'liquor'], [(t) => t.shop, /^(chocolate|confectionery)/, 'sweets'], [(t) => t.shop, /^(florist|garden_centre)/, 'florist'], [(t) => t.shop, /^(gift|toys|games|collector|pet|craft|hobby|antiques|houseware|hardware|party)/, 'gifts'], [(t) => t.shop, /^(optician|hearing_aids)/, 'optician'], [(t) => t.shop, /^(dry_cleaning|laundry|tailor|sewing)/, 'cleaners'], [(t) => t.shop, /^(copyshop|printing|travel_agency|money_lender|mortgage|estate_agent|outpost|ticket)/, 'bureau'], [(t) => t.shop, /^tea$/, 'tea'],
];
/** What a name gives away, tried in order. */
const BY_NAME: [RegExp, ShopType, ShopKind[]?][] = [
  [/\b(night ?club|ballroom|disco|rebel|uniun|toybox)\b/i, 'club', ['bar', 'theatre']], [/\b(cocktail|lounge|wine|martini|vodka|speakeasy|rooftop|shisha|ktv|karaoke|bar [A-ZÉ])/i, 'cocktail', ['bar']], [/\b(pub|public house|tavern|taproom|beer|brew|ale|arms|fiddle)\b/i, 'pub', ['bar', 'restaurant']],
  [/\b(boba|bubble|tea bar|tea|chatime|gong cha|coco|alley|chat ?ime)\b/i, 'tea', ['cafe', 'fastfood']], [/\b(gelato|ice cream|donuts?|doughnuts?|waffle|crepes?|juice|smoothie|sweets?|chocolat\w*|dessert|yogurt|cookies?|crumbl|booster|jugo|cinnabon|creamery|soft serve)\b/i, 'sweets', ['cafe', 'fastfood', 'bakery', 'restaurant']],
  [/\b(pizza|pizzeria|slice|pizzaiolo|domino)/i, 'pizza', ['fastfood']], [/\b(pizz\w+|trattoria|osteria|ristorante|pasta|terroni|nonna|bellavita|vecchia|sole mio|piccolo|terrazza|amarena|stella rossa|cantina verde|mercato)\b/i, 'italian', ['restaurant']],
  [/\b(sushi|izakaya|kyoto|edo|sakura|tokyo|bento|omakase|sashimi)\b/i, 'sushi', ['restaurant', 'fastfood', 'bar']], [/\b(ramen|pho|noodles?|udon|banh mi|korean?|bibim\w*|thai|bao|congee|vietnam\w*|seoul|kimchi|bangkok|rice)\b/i, 'noodles', ['restaurant', 'fastfood']], [/\b(dim sum|bbq|dumplings?|hot ?pot|seafood|skewers|szechuan|chongqing|china|chinese|dragon|kowloon|beijing|lanzhou|xi'?an|mandarin)\b/i, 'chinese', ['restaurant', 'fastfood']],
  [/\b(burger\w*|chicken|wings?|poutine|a&w|mcdonald|wendy|five guys|popeyes|kfc|hot ?dogs?|fries|smash)\b/i, 'burger', ['fastfood', 'restaurant']], [/\b(breakfast|diner|pancake|flipper|egg|brunch|eggspectation|sunset|fran's)\b/i, 'breakfast', ['restaurant', 'fastfood', 'cafe']], [/\b(bakery|patisserie|boulangerie|bagel)\b/i, 'bakery', ['cafe']],
  [/\b(vintage|outfitters|supply|denim|sneaker|sport\w*|running|hockey|bikes?|cycles?|cyclery|skate|jeans|livestock|surplus|threads)\b/i, 'streetwear', ['fashion', 'other']], [/\b(shoes?|boots?|footwear|martens|aldo|foot ?locker|crocs|birkenstock)\b/i, 'shoes', ['fashion', 'other']],
  [/barber|\b(mens? cuts?|shave|man stop)\b/i, 'barber', ['beauty']], [/\b(nails?|spa|foot|massage|tattoos?|wax\w*|piercing|lash|brow)\b/i, 'spa', ['beauty']], [/\b(hair|salon|coiffure|blow ?dry|cuts)\b/i, 'hair', ['beauty']], [/\b(perfume|cosmetics?|sephora|mac|lush|body shop|skin|makeup|beauty)\b/i, 'cosmetics', ['beauty']],
  [/\b(florist|flowers?|floral|fleur\w*|blooms?|plants?)\b/i, 'florist', ['home', 'other']], [/\b(gifts?|souvenirs?|toys?|games?|comics?|puzzle|cards?|kitchenware|housewares|hobby|beads|pet|paws?)\b/i, 'gifts', ['home', 'books', 'other', 'convenience']],
  [/\b(optical|optician|eye\w*|vision|lens\w*|glasses|spectacles?)\b/i, 'optician', ['other', 'fashion']], [/\b(cleaners?|laundry|laundromat|tailors?|alterations?|wash)\b/i, 'cleaners', ['other', 'fashion']], [/\b(dental|dentist|clinic|medical|health|physio\w*|animal hospital|vet\w*|chiro\w*|wellness|dr\.)\b/i, 'clinic', ['other', 'office', 'beauty']],
  [/\b(lcbo|wine rack|beer store|liquor|wines?|spirits)\b/i, 'liquor', ['grocery', 'convenience']], [/\b(fish|meat|butcher|cheese|fruit|greens|deli|herbs|nuts?|spices?|farm|trading|organic|fine foods|pantry)\b/i, 'market', ['grocery', 'other']],
];
const BY_KIND: Record<ShopKind, ShopType[]> = {
  cafe: ['cafe'], restaurant: ['bistro', 'bistro', 'italian', 'noodles'], fastfood: ['counter', 'counter', 'burger'], bar: ['pub', 'pub', 'cocktail'], fashion: ['fashion', 'fashion', 'streetwear'], grocery: ['grocery', 'market'], convenience: ['convenience'], pharmacy: ['pharmacy'], bank: ['bank'], beauty: ['hair', 'spa', 'spa', 'cosmetics'],
  electronics: ['electronics'], books: ['books'], jewelry: ['jewelry'], home: ['furniture'], bakery: ['bakery'], gym: ['gym'], hotel: ['hotel'], office: ['bureau'], theatre: ['theatre'], cannabis: ['cannabis'], gallery: ['gallery'], other: ['bureau', 'gifts', 'clinic'],
};

/** FNV-1a. */
const fnv = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const mixed = (h: number): number => { h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); return (h ^ (h >>> 16)) >>> 0; };
/** Steady random number of a shop; the same wherever it is asked for. */
export const shopSeed = (s: ShopRec): number => s.seed ?? mixed(fnv(s.name) ^ Math.imul((s.own ?? s.b) + 1, 73856093) ^ Math.imul(s.e + 1, 19349663) ^ Math.imul(Math.round(s.u0 * 10) + 1, 83492791));
/** 0..1, a different one for every `salt`. */
export const shopRand = (seed: number, salt: number): number => mixed(seed + Math.imul(salt + 1, 0x9e3779b9)) / 4294967296;

/** Works the type out from the map tags, the name and the coarse kind, for a shop without one. The city's shops bring theirs along (`tools/data/shops-trades.ts`). */
export function typeOf(name: string, kind: ShopKind, tags: Tags = {}): ShopType {
  for (const [get, re, t] of BY_TAG) { const v = get(tags); if (v && re.test(v)) return t === 'pizza' && kind === 'restaurant' ? 'italian' : t === 'counter' && kind === 'restaurant' ? 'bistro' : t; }
  for (const [re, t, kinds] of BY_NAME) if ((!kinds || kinds.includes(kind)) && re.test(name)) return t;
  const l = BY_KIND[kind]; return l[mixed(fnv(name)) % l.length]!;
}
export const shopType = (s: ShopRec): ShopType => (s.type as ShopType | undefined) ?? typeOf(s.name, s.kind);
/** Coffee chains sell over a counter with pastries; nobody roasts beans there. */
const CHAIN_COFFEE = /^(tim hortons|starbucks|second cup|coffee time|country style|mccaf|timothy)/i;
export const shopRoom = (s: ShopRec): RoomName => { const l = SHOP_TYPES[shopType(s)].rooms as RoomName[], r = l[Math.floor(shopRand(shopSeed(s), 1) * l.length)]!; return r === 'roastery' && CHAIN_COFFEE.test(s.name) ? 'cafe' : r; };

/** Open day and night. */
const ALWAYS = /\b(tim hortons|7-eleven|rabba|hasty market|a&w|mcdonald)/i;
/** Opening and closing time of this shop, in hours; closing after midnight is above 24. */
export function shopHours(s: ShopRec): [number, number] {
  const t = SHOP_TYPES[shopType(s)]; if (t.close - t.open >= 24 || ALWAYS.test(s.name)) return [0, 24]; if (t.close <= t.open) return [0, 0];
  const q = shopSeed(s), half = (v: number) => Math.round(v * 2) / 2; return [half(t.open + (shopRand(q, 2) - 0.5) * 1.5), half(t.close + (shopRand(q, 3) - 0.5) * 1.8)];
}
export function isOpen(s: ShopRec, hour: number): boolean { const [a, b] = shopHours(s); return (hour >= a && hour < b) || hour + 24 < b; }
/** How many people it attracts now, 0..1. */
export const busyness = (s: ShopRec, hour: number): number => (isOpen(s, hour) ? busyAt(SHOP_TYPES[shopType(s)].busy, hour) : 0);
/** Between the five numbers for morning, noon, afternoon, evening and late night. */
export function busyAt(b: readonly [number, number, number, number, number], hour: number): number {
  const at = [8.5, 12.8, 16, 20, 24.3], h = hour < 4.5 ? hour + 24 : hour;
  if (h <= at[0]!) return b[0]; for (let i = 1; i < at.length; i++) if (h < at[i]!) { const k = (h - at[i - 1]!) / (at[i]! - at[i - 1]!); return b[i - 1]! + (b[i]! - b[i - 1]!) * k; } return b[4];
}

/** Width of the masonry left on both sides of a shop front, metres. */
export const pierOf = (s: ShopRec): number => Math.min(0.22 + 0.12 * shopRand(shopSeed(s), 4), (s.u1 - s.u0) * 0.1);
/** The door: middle, measured along the wall from its first corner, and width, metres. */
export function shopDoor(s: ShopRec): { u: number; w: number } {
  const w = s.u1 - s.u0, q = shopSeed(s), t = SHOP_TYPES[shopType(s)] as TypeInfo, two = (t.grand ?? false) || w > 8.6, dw = Math.min(two ? 1.9 : 1.05, w * 0.45), side = shopRand(q, 5), p = pierOf(s) + 0.08 + dw / 2;
  return { u: s.u0 + (t.grand || side < 0.3 ? w / 2 : side < 0.65 ? p : w - p), w: dw };
}

export interface Front { /** Middle of the front at pavement level. */ x: number; z: number; /** Unit vector to the street. */ nx: number; nz: number; /** Along the front, left to right seen from the street. */ tx: number; tz: number; width: number; /** Middle of the door, on the wall. */ door: { x: number; z: number; width: number } }
/** Where a shop front is in the world. `b` = the building it belongs to. */
export function frontOf(b: BuildingRec, s: ShopRec): Front {
  const r = b.outer, n = r.length / 2, j = (s.e + 1) % n, x0 = r[s.e * 2]!, z0 = r[s.e * 2 + 1]!, dx = r[j * 2]! - x0, dz = r[j * 2 + 1]! - z0, l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, m = (s.u0 + s.u1) / 2, d = shopDoor(s);
  return { x: x0 + tx * m, z: z0 + tz * m, nx: -tz, nz: tx, tx, tz, width: s.u1 - s.u0, door: { x: x0 + tx * d.u, z: z0 + tz * d.u, width: d.w } };
}
