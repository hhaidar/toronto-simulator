/**
 * Ground floors under landmarks that keep the city's own shop fronts. The landmark models the walls above and the piers in between; every bay stays a
 * real unit with a modelled front and a room behind the glass, or a window into the hall of the building. The landmark reads the bays to leave room for
 * them, tools/data/buildings-landmarks.ts writes outlines and shops into buildings.json.
 */
import type { FacadeStyleId, RGB, ShopKind } from '../../shared/city-types.ts';
import { FacadeStyle } from '../../shared/city-types.ts';
import type { ShopType } from '../../shared/shops.ts';
import { ringRect, worldRing } from './kit.ts';
import { GROUND_BACK as LOBLAWS_BACK, GROUND_NORTH as LOBLAWS_NORTH, GROUND_RING as LOBLAWS_RING, NORTH_END, SOUTH_BAYS, V as LOBLAWS_V, WEST_BAYS } from './loblaws-plan.ts';
import { STATION_ROOFS, STATION_SHOPS } from './stations-plan.ts';
import { downtown } from '../../shared/sheets.ts';

/** One unit: edge of the ring, extent along it. Without a name the bay shows the hall. */
export interface Bay { e: number; u0: number; u1: number; name?: string; kind?: ShopKind; type?: ShopType }
/** Name, kind and, where the name says too little, the exact type of a shop. */
type Unit = [string, ShopKind, ShopType?];
export interface Ground {
  /** Landmark it belongs to. */ id: string;
  /** Which generic record becomes the ground floor: OpenStreetMap id, and a point inside the outline that record has before (of several over that point the smallest). */ osm: string; at: [number, number];
  /** World outline, counter-clockwise from above. */ ring: number[]; y1: number; groundH: number; /** Height of the floors above the ground floor, where the record is more than one storey. */ floorH?: number;
  style: FacadeStyleId; wall: RGB; trim: RGB; hall: string; bayW: number; frontage: number[]; bays: Bay[];
}

// ---- St. Lawrence Market South: 16 bays along each flank, 7 at the south end ---------------------------------------------------------------------
export const MARKET = { ox: 784.1, oz: 40.33, yaw: 0.0218, /** wall between the piers */ hx: 21, zs: 51.9, /** first pier, pitch, half width */ z0: -45.3, bay: 6.04, half: 0.675, /** top of the ground floor */ up: 3.85, /** piers of the south front */ south: [2.75, 8.6, 14.85] } as const;
const K = MARKET, pierZ = (i: number) => K.z0 + K.bay * i, W: Record<number, Unit> = {
  0: ["Domino's Fine Foods", 'grocery'], 2: ["Buster's Sea Cove", 'restaurant', 'counter'], 3: ["Churrasco's", 'fastfood'], 5: ['Carousel Bakery', 'bakery'], 6: ['Uno Mustachio', 'fastfood'], 7: ['St. Urbain Bagel', 'bakery'],
  8: ["Domenic's Fish Market", 'grocery'], 10: ["Rube's Rice", 'grocery'], 11: ['Lively Life Fine Foods', 'grocery'], 13: ["Phil's Place", 'grocery', 'market'], 14: ['Everyday Gourmet Coffee', 'cafe'],
}, E: Record<number, Unit> = {
  0: ["Luba's Gourmet Coffee & Tea", 'cafe', 'cafe'], 2: ['Future Bakery', 'bakery'], 3: ['European Delight', 'grocery'], 5: ['Olympic Cheese Mart', 'grocery'], 6: ['Whitehouse Meats', 'grocery', 'market'], 7: ["Kozlik's Mustard", 'grocery'],
  8: ["Scheffler's Deli & Cheese", 'grocery'], 10: ['Crepe It Up!', 'fastfood'], 11: ['Pasta Mia', 'grocery', 'market'], 13: ["Stack'd Deli Kitchen", 'restaurant', 'counter'], 14: ['Caviar Direct', 'grocery'],
};
const unit = (e: number, u0: number, u1: number, n?: Unit): Bay => ({ e, u0, u1, ...(n && { name: n[0], kind: n[1], ...(n[2] && { type: n[2] }) }) });
const market: Bay[] = [];
for (let i = 0; i < 16; i++) { const a = i ? pierZ(i) + K.half : -43.95, b = i < 15 ? pierZ(i + 1) - K.half : 50.2; market.push(unit(0, a + 44, b + 44, W[i]), unit(2, K.zs - b, K.zs - a, E[i])); }
market.push(unit(1, 21 - 7.85, 21 - 3, ["Yianni's Kitchen", 'restaurant', 'counter']), unit(1, 21 + 3, 21 + 7.85, ['Cruda Café', 'cafe']));

// ---- St. Lawrence Hall: two shop fronts in each wing on King Street ---------------------------------------------------------------------------------
export const HALL = { ox: 782.92, oz: -134.4, /** half width, King Street wall, back wall of the wings */ hw: 21.19, zn: -9.92, zs: 12.4, /** half width and front of the middle */ cw: 6.355, zp: -11.39, up: 4.85, /** pier between the two shops of a wing */ mid: 13.5 } as const;
const H = HALL, hallRing = worldRing(H.ox, H.oz, 0), hall = (x: number, ring: number[], bays: Bay[]): Ground => ({ id: 'st-lawrence-hall', osm: 'w24626954', at: [x, -137], ring: hallRing(ring), y1: H.up, groundH: H.up, style: FacadeStyle.LimestoneClassic, wall: [168, 150, 118], trim: [30, 52, 92], hall: 'reception', bayW: 3, frontage: [3], bays });

// ---- St. Lawrence Market North: one glazed market floor set back behind the columns ---------------------------------------------------------------
export const NORTH = { ox: 783.2, oz: -80, yaw: 0.0092, /** half width of the upper floors, of the glazed street between the bars */ hx: 20.86, cx: 4.94, /** ends of the bars, ends of the street */ zn: -31.42, zs: 32.88, cn: -28.86, cs: 24.07, /** far end of the bridge to the Hall */ link: -33.45, up: 5.77 } as const;
const N = NORTH;

// ---- Canada Life Building: the whole south wing, eight floors over the café of the house -----------------------------------------------------------
export const CANADA = { ring: [-376.9, -622.8, -376.9, -603.1, -345.2, -603.3, -345.2, -623.2, -362.7, -623.2, -362.7, -626.1, -369.2, -626.1, -369.2, -622.8], up: 39.8, wall: [207, 197, 173] as RGB, trim: [211, 199, 179] as RGB };

// ---- Royal Alexandra Theatre: the bar in the low east wing ---------------------------------------------------------------------------------------------
export const ROYAL = { ring: [-488.8, -184.2, -488.8, -173.1, -484.8, -173.1, -484.8, -184.2], up: 4.75 };

// ---- TIFF Lightbox: the café at the corner, set back behind the columns of the arcade, and the glazed ground floor along John Street --------------------
export const TIFF = { /** where the glass of the lobby ends */ x0: -716.6, /** underside of the canopy */ up: 4.95, ring: [-716.6, -212.6, -716.6, -173.2, -701, -173.2, -701, -212.6] } as const;

// ---- Scotiabank Theatre: the shops under and beside it. Behind the entrance and the tube with the escalators the walls stand back; the corner on John Street is a shop of its own. South of it the ground floor is set back 70 cm from the line in the map, which is that of the storey leaning out over it -----------
export const SCOTIA = { /** height of the shops' roof */ y1: 14.2, /** corner building: west and east side, back, front */ x0: -704.6, x1: -695.9, z1: -432.7, z0: -441.6, /** glass of the shop under the tube, and where that shop ends */ zs: -440.3, xs: -720.6, /** west end of the entrance */ xw: -749, wall: [108, 77, 70] as RGB, trim: [84, 81, 77] as RGB,
  ring: [-749, -440.85, -789.56, -440.91, -789.85, -400.63, -789.83, -347.85, -764.42, -347.79, -764.37, -365.11, -702.14, -364.96, -702.13, -368.41, -702.33, -368.41, -702.26, -392.02, -700.95, -392.01, -697.1, -427.2, -697.1, -432.7, -695.9, -432.7, -695.9, -441.6, -704.6, -441.6, -704.6, -440.3, -720.6, -440.3, -720.6, -438, -749, -438] };

// ---- Liberty Village: the supermarket on Lynn Williams Street, its ground floor with everybody who has windows to the parking lot; edges 1, 3 and 5 are the front ------------
export const LIBERTY_METRO = { y1: 3.75, ring: [-3098.31, -143.34, -3116.63, -91.56, -3062.51, -72.41, -3063.47, -69.68, -3051.48, -65.43, -3050.51, -68.16, -3040.16, -64.5, -3021.83, -116.27, -3050.9, -126.56, -3047.59, -135.9, -3065.41, -142.2, -3068.71, -132.86],
  /** middles of the brick piers along edge 1 */ piers: [0.5, 14.2, 24.8, 35.4, 46, 56.6], /** fascias: along edge 1, `coffee` along edge 5 */ shops: { wine: [36, 40.6], beer: [40.7, 45.4], nature: [46.6, 50.95], pharmacy: [51.05, 56], coffee: [1.9, 10.2], plain: [[1.1, 13.6], [14.8, 24.2], [25.4, 34.8]] } } as const;
/** 85 Hanna Avenue, brick and four storeys, with slanting glass volumes on three sides. Who is where: plan of the landlord, December 2026. The gym has the whole second floor; its door is between coffee and waxing. */
const HANNA = { style: FacadeStyle.BrickWarehouse, wall: [158, 88, 66] as RGB, trim: [150, 147, 140] as RGB, hall: 'foyer' }, SLANT = { style: FacadeStyle.GlassCurtain, wall: [128, 134, 138] as RGB, trim: [150, 155, 158] as RGB, hall: 'foyer' };
/** 150 Dan Leckie Way, the community housing at Canoe Landing: the big shop at the corner of Fort York Boulevard fills the low building under the roof terrace from wall to wall, the piece north of it is the way in to the tower. */
const LECKIE = { osm: 'w300880288', style: FacadeStyle.ModernPodium, wall: [184, 189, 190] as RGB, trim: [56, 60, 64] as RGB, groundH: 5.2, hall: 'foyer' };
/** 18 Duncan Street: outline, the wall to the street, middle of its three bays along that wall, half a window. The shop is one room behind three windows; it ends so that its door stands in the north bay. */
export const PAI_HOUSE = { y1: 13.12, groundH: 4.5, front: 9, bays: [2.56, 7.69, 12.82], half: 1.45, ring: [-561.79, -275.8, -593.44, -275.8, -593.43, -269.43, -590.72, -269.44, -590.71, -258.62, -581.93, -258.63, -581.93, -261.32, -567.72, -261.33, -567.72, -260.41, -561.76, -260.42] } as const;
/** 414 Queen Street West: outline, and which walls look at the street, at the lower neighbour in the east and at the back. */
export const TO_NE_HOUSE = { y1: 15.85, groundH: 4.5, front: 4, east: 5, back: 0, ring: [-1245.18, -567.11, -1250.81, -567.1, -1250.73, -554.66, -1249.48, -554.69, -1249.46, -553.52, -1245.3, -553.62] } as const;

/** Shops of the Loblaws block: a unit for each bay that has glass down to the pavement; some run on behind the piers. The offices have their door at the back of the open porch. */
const LOBLAWS_BAYS: Bay[] = ((): Bay[] => { const S = SOUTH_BAYS, W = WEST_BAYS, a = 0.01, one = (e: number, b: { u0: number; u1: number }, c: { u0: number; u1: number }, n: Unit): Bay => unit(e, b.u0 + a, c.u1 - a, n), m = (S[3]!.u0 + S[3]!.u1) / 2;
  return [one(0, W[0]!, W[0]!, ['Loblaws', 'grocery', 'grocery']), one(0, W[2]!, W[3]!, ['Shoppers Drug Mart', 'pharmacy', 'pharmacy']), one(0, W[4]!, W[5]!, ['Joe Fresh', 'fashion', 'fashion']), one(1, S[0]!, S[2]!, ['Joe Fresh', 'fashion', 'fashion']), unit(1, m - 1.58, m + 1.58, ['Shoppers Drug Mart', 'pharmacy', 'pharmacy']), one(1, S[11]!, S[11]!, ['Sister Sister Mobile Cafe', 'cafe', 'cafe']), unit(LOBLAWS_BACK, 7.3, 11.9, ['Loblaw Digital', 'other', 'bureau']), unit(LOBLAWS_NORTH, 82, NORTH_END - 0.1, ['Loblaws', 'grocery', 'grocery'])]; })();

export const GROUNDS: readonly Ground[] = downtown([
  { id: 'st-lawrence-market', osm: 'w24626769', at: [784, 20], ring: worldRing(K.ox, K.oz, K.yaw)([-21, -44, -21, K.zs, 21, K.zs, 21, -44, 20.2, -44, 20.2, -51.3, -20.2, -51.3, -20.2, -44]), y1: K.up, groundH: K.up, style: FacadeStyle.BrickWarehouse, wall: [142, 88, 70], trim: [38, 82, 66], hall: 'market', bayW: K.bay, frontage: [0, 1, 2], bays: market },
  hall(769, ringRect(-H.hw + 0.35, H.zn + 0.2, -6.5, H.zs - 0.4), [unit(3, 0.55, 6.5, ['Biagio Ristorante', 'restaurant', 'italian']), unit(3, 7.5, 13.6)]),
  hall(796, ringRect(6.5, H.zn + 0.2, H.hw - 0.35, H.zs - 0.4), [unit(3, 0.75, 6.85, ['RBC Royal Bank', 'bank']), unit(3, 7.85, 13.8)]),
  { id: 'st-lawrence-market-north', osm: 'w1290813314', at: [783, -86], ring: worldRing(N.ox, N.oz, N.yaw)([-18.77, -31, -18.77, 29.63, -N.cx, 29.63, -N.cx, 27.07, N.cx, 27.07, N.cx, 29.63, 18.77, 29.63, 18.77, -31]), y1: N.up, groundH: N.up, style: FacadeStyle.ModernPodium, wall: [150, 146, 138], trim: [70, 74, 78], hall: 'market', bayW: 3, frontage: [0, 1, 2, 3, 4, 5, 6], bays: [] },
  { id: 'canada-life', osm: 'w34121572', at: [-364, -613], ring: CANADA.ring, y1: CANADA.up, groundH: 6, floorH: 4.1, style: FacadeStyle.LimestoneClassic, wall: CANADA.wall, trim: CANADA.trim, hall: 'foyer', bayW: 2.6, frontage: [1, 2], bays: [unit(2, 2.49, 7.46, ['Cafe 1847 Barista Bar', 'cafe'])] },
  { id: 'royal-alexandra', osm: 'w61429981', at: [-487, -182], ring: ROYAL.ring, y1: ROYAL.up, groundH: ROYAL.up, style: FacadeStyle.LimestoneClassic, wall: [201, 186, 158], trim: [58, 44, 34], hall: 'theatre', bayW: 3.4, frontage: [1], bays: [unit(1, 0.3, 3.7, ['Vintage Conservatory', 'bar', 'cocktail'])] },
  { id: 'tiff-lightbox', osm: 'w150431484', at: [-714, -175], ring: [...TIFF.ring], y1: TIFF.up + 0.35, groundH: TIFF.up, style: FacadeStyle.ModernPodium, wall: [62, 63, 68], trim: [40, 42, 46], hall: 'theatre', bayW: 3.2, frontage: [1, 2], bays: [unit(1, 0.4, 11.4, ['Varda', 'cafe', 'cafe'])] },
  { id: 'scotiabank-theatre', osm: 'w22252459', at: [-752, -403], ring: SCOTIA.ring, y1: SCOTIA.y1, groundH: 5, floorH: 4.6, style: FacadeStyle.ModernPodium, wall: SCOTIA.wall, trim: SCOTIA.trim, hall: 'theatre', bayW: 3.5, frontage: [0, 1, 2, 6, 10, 13, 14, 16], bays: [unit(0, 0.6, 14.6, ['No Frills', 'grocery']), unit(0, 22.15, 34.19, ['GoodLife Fitness', 'gym']), unit(6, 0.08, 3.37, ["Abey's Indian Chinese Hakka Fusion", 'restaurant', 'bistro']), unit(10, 0.3, 14.3, ['Vino Kabbana Bar + Grill', 'restaurant', 'pub']), unit(13, 1.5, 6.9, ['Michaels', 'home', 'gifts']), unit(14, 2.0, 7.2, ['Michaels', 'home', 'gifts']), unit(16, 0.4, 15.6, ['Michaels', 'home', 'gifts'])] },
  { id: 'liberty-metro', osm: 'w31812626', at: [-3070, -100], ring: [...LIBERTY_METRO.ring], y1: LIBERTY_METRO.y1, groundH: LIBERTY_METRO.y1, style: FacadeStyle.Blank, wall: [134, 86, 70], trim: [62, 66, 70], hall: 'market', bayW: 3.2, frontage: [1, 3, 5], bays: [unit(1, 1.1, 13.6, ['Metro', 'grocery', 'grocery']), unit(1, 14.8, 24.2, ['Metro', 'grocery', 'grocery']), unit(1, 25.4, 34.8, ['Metro', 'grocery', 'grocery']), unit(1, 36, 45.4, ['The Wine Shop', 'grocery', 'grocery']), unit(1, 46.6, 50.95, ["Nature's Signature", 'grocery', 'grocery']), unit(1, 51.05, 55.9, ['Metro Pharmacy', 'pharmacy', 'pharmacy']), unit(3, 0.4, 12.3, ['Metro', 'grocery', 'grocery']), unit(5, 1.9, 10, ['Starbucks', 'cafe', 'cafe'])] },
  { id: 'hanna-85', osm: 'w76559103', at: [-3220, -160], ring: [-3232.33, -190.72, -3237.92, -175.95, -3235.77, -175.53, -3236.7, -134.73, -3230.44, -134.59, -3223.74, -132.24, -3223.34, -134.43, -3202.99, -133.96, -3202.58, -152.23, -3200.23, -158.93, -3202.41, -159.33, -3201.74, -188.68, -3228.55, -189.29], y1: 19.03, groundH: 4.6, floorH: 4.81, ...HANNA, bayW: 4.57, frontage: [3, 6, 7, 8, 11], bays: [unit(3, 0.3, 5.9, ['LCBO', 'grocery', 'liquor']), unit(6, 14, 20, ['Starbucks', 'cafe', 'cafe']), unit(7, 0.4, 13.9, ['Starbucks', 'cafe', 'cafe']), unit(8, 0.35, 6.75, ['GoodLife Fitness', 'gym', 'gym']), unit(11, 3, 16.8, ["Mildred's Temple Kitchen", 'restaurant', 'bistro'])] },
  { id: 'hanna-85-south', osm: 'w76559103', at: [-3216, -131.5], ring: [-3223.34, -134.43, -3223.74, -132.24, -3211.92, -128.1, -3209.81, -134.12], y1: 13.43, groundH: 4.6, floorH: 4.41, ...SLANT, bayW: 1.6, frontage: [1, 2], bays: [unit(1, 0.3, 12.2, ['LCBO', 'grocery', 'liquor'])] },
  { id: 'hanna-85-east', osm: 'w76559103', at: [-3198, -170], ring: [-3201.96, -178.86, -3202.41, -159.33, -3200.23, -158.93, -3194.2, -176.14], y1: 13.43, groundH: 4.6, floorH: 4.41, ...SLANT, bayW: 1.6, frontage: [2, 3], bays: [unit(2, 0.5, 9.4, ['Waxon', 'beauty', 'spa'])] },
  { id: 'hanna-85-west', osm: 'w76559103', at: [-3239, -165], ring: [-3237.92, -175.95, -3244.32, -159.06, -3236.15, -158.87, -3235.77, -175.53], y1: 9.13, groundH: 4.6, floorH: 4.5, ...SLANT, bayW: 1.6, frontage: [0], bays: [unit(0, 11.2, 17.6, ['Bagels on Fire', 'bakery', 'bakery'])] },
  { id: 'leckie-150-corner', at: [-1582, 391], ring: [-1593.75, 386.88, -1594.31, 398.22, -1591.69, 398.13, -1573.81, 394.92, -1573.8, 387.14], y1: 10.37, floorH: 5.17, ...LECKIE, bayW: 3, frontage: [1, 2, 3], bays: [unit(2, 0.35, 17.8, ['Tim Hortons', 'cafe', 'cafe']), unit(3, 0.35, 7.4, ['Tim Hortons', 'cafe', 'cafe'])] },
  { id: 'leckie-150-lobby', at: [-1588, 380], ring: [-1590.42, 374.2, -1590.43, 386.92, -1573.8, 387.14, -1573.8, 384.39, -1585.77, 384.38, -1585.77, 376.42, -1585.61, 376.42, -1585.61, 374.23], y1: 9.77, floorH: 4.57, ...LECKIE, bayW: 2.6, frontage: [2], bays: [] },
  { id: 'pai-duncan', osm: 'w161832299', at: [-575, -268], ring: [...PAI_HOUSE.ring], y1: PAI_HOUSE.groundH, groundH: PAI_HOUSE.groundH, style: FacadeStyle.Blank, wall: [160, 122, 76], trim: [40, 36, 34], hall: 'foyer', bayW: 5.1, frontage: [PAI_HOUSE.front], bays: [unit(PAI_HOUSE.front, 1.12, 14.25, ['Pai', 'restaurant', 'bistro'])] },
  { id: 'to-ne-queen', osm: 'w122204948', at: [-1248, -560], ring: [...TO_NE_HOUSE.ring], y1: TO_NE_HOUSE.groundH, groundH: TO_NE_HOUSE.groundH, style: FacadeStyle.BrickHouse, wall: [104, 70, 56], trim: [186, 184, 176], hall: 'foyer', bayW: 4.1, frontage: [TO_NE_HOUSE.front], bays: [unit(TO_NE_HOUSE.front, 0.1, 4.06, ['to-ne Sushi', 'restaurant', 'sushi'])] },
  // Loblaws, 500 Lake Shore Boulevard West: the shops behind the stone piers; what lies between them is glass of the model (loblaws.ts). The way in to the store is at the north end of Bathurst Street and around the corner in the courtyard
  { id: 'loblaws', osm: 'w537274899', at: [-1717, 631], ring: [...LOBLAWS_RING], y1: LOBLAWS_V.open, groundH: LOBLAWS_V.open, style: FacadeStyle.Blank, wall: [186, 172, 147], trim: [40, 42, 44], hall: 'foyer', bayW: 6.1, frontage: [0, 1, LOBLAWS_BACK, LOBLAWS_NORTH], bays: LOBLAWS_BAYS },
  // the two low rows on the parking lot of the Metro: 75 and 61 Hanna Avenue, order and widths of the shops after the landlord's plan of December 2026
  { id: 'hanna-75', osm: 'w31812627', at: [-3155, -130], ring: [-3183.64, -150.43, -3189.68, -133.38, -3124.96, -110.47, -3121.83, -119.31, -3122.98, -119.72, -3120.07, -127.93], y1: 4.73, groundH: 4.1, ...HANNA, bayW: 4.3, frontage: [1], bays: [unit(1, 0.4, 13.9, ['Kitchen Stuff Plus', 'home', 'furniture']), unit(1, 13.9, 27.4, ['Kitchen Stuff Plus', 'home', 'furniture']), unit(1, 28.1, 34.1, ['Spotless Drycleaners', 'other', 'cleaners']), unit(1, 34.7, 41.3, ["Harvey's", 'fastfood', 'burger']), unit(1, 41.9, 59.7, ['Global Pet Foods', 'grocery', 'market']), unit(1, 60.3, 68.2, ['Convenience K', 'convenience', 'convenience'])] },
  { id: 'hanna-61', osm: 'w112648038', at: [-3162, -78], ring: [-3183.21, -98.97, -3189.01, -94.86, -3168.29, -64.21, -3154.83, -45.25, -3150.6, -48.24, -3154.06, -53.13, -3142.72, -84.45], y1: 5.93, groundH: 4.6, ...HANNA, bayW: 4.3, frontage: [5, 6], bays: [unit(5, 0.4, 6.3, ['Purpel', 'cafe', 'cafe']), unit(5, 19.5, 32.9, ['TD Canada Trust', 'bank', 'bank']), unit(6, 0.4, 17, ['TD Canada Trust', 'bank', 'bank']), unit(6, 17.6, 27.3, ["Pop's Cannabis", 'cannabis', 'cannabis']), unit(6, 27.9, 32.4, ['Rogers', 'electronics', 'electronics']), unit(6, 37.2, 42.6, ['Pi Co.', 'restaurant', 'pizza'])] },
  ...STATION_SHOPS,
]);

/** Canopies of landmarks that reach over the pavement, and the view of the news truck in the wall of 299 Queen Street West (world rings): street trees keep their crowns off them (tools/data/streets-place.ts). */
export const EAVES: readonly number[][] = downtown([ringRect(-505.1, -169.6, -488.9, -166.1), ringRect(-653.3, -169.5, -618.5, -167.2), ringRect(-757, -173.6, -697.5, -166.7), ringRect(-701.4, -212.7, -697.5, -166.7), ringRect(-636.6, -530.9, -631, -518), ringRect(-749.6, -443.4, -704, -437), ringRect(-707, -447, -692.6, -424.8), ...STATION_ROOFS]);
