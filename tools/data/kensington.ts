/**
 * The houses of Kensington Market as they look: colours, heights, roofs, how many houses share one outline. Compared one by one with photographs of 2017 to 2026
 * (docs/credits/kensington.md); where the City's model has nothing yet, the baked file shows glass blocks of four storeys, and in truth there are shops of two.
 *
 * Houses are found by a point inside their outline and by its size, never by number, so this works on any newer bake. It sets, it does not add: a second run changes nothing.
 *
 *   bun tools/data/kensington.ts [--dry]        after buildings.ts and extras.ts; carries buildings.json, and in extras.json what hung on walls that are lower now
 */
import { FacadeStyle as S, type BuildingRec, type BuildingsFile, type RGB } from '../../src/shared/city-types.ts';
import { RISE } from '../../src/world/rowroofs.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { baked } from '../lib/where.ts';
import { flags } from '../lib/browser.ts';

export const PAINT = {
  white: [232, 230, 222], bone: [218, 212, 196], cream: [226, 212, 180], straw: [226, 212, 142], sand: [204, 188, 160], khaki: [148, 132, 94], mist: [206, 212, 214], grey: [122, 126, 130], slate: [80, 86, 93], soot: [42, 42, 45], ink: [33, 34, 40],
  yellow: [250, 200, 14], gold: [238, 190, 60], ochre: [220, 158, 48], amber: [232, 140, 36], coral: [222, 98, 62], vermilion: [196, 62, 38], red: [186, 38, 34], rust: [160, 66, 46], wine: [110, 32, 46], rose: [196, 104, 104], pink: [232, 130, 164], magenta: [190, 54, 108], purple: [98, 62, 140], lilac: [178, 160, 200],
  navy: [40, 58, 104], blue: [44, 98, 172], sky: [92, 164, 206], turquoise: [36, 176, 174], teal: [22, 128, 130], petrol: [22, 82, 92], jade: [52, 138, 104], green: [48, 142, 76], pine: [28, 78, 58], forest: [36, 54, 44], sage: [132, 158, 118], mint: [160, 208, 182], lime: [160, 188, 72],
  /** bare brick */ brick: [132, 76, 61], clay: [150, 84, 62], ember: [166, 86, 56], claret: [150, 66, 68], oat: [178, 162, 128], umber: [112, 66, 54], honey: [160, 114, 80], char: [70, 72, 77], taupe: [146, 134, 121], /** blue-green paint gone dull */ haze: [106, 142, 150], /** paint that has half come off it */ worn: [208, 190, 178], /** canvas of a site shed */ canvas: [232, 234, 234], dun: [138, 116, 94], tan: [184, 136, 92], buff: [206, 164, 102], brown: [92, 64, 46],
} satisfies Record<string, RGB>;
const pcg = (v: number): number => { const s = (Math.imul(v, 747796405) + 2891336453) >>> 0, w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s) >>> 0, 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; };
/** hash1 of common.wgsl. */
const hash1 = (h: number, k: number): number => (pcg((h + Math.imul(k, 0x9e3779b9)) >>> 0) >>> 8) / 16777216;
/** Paint that has stood in the sun and the soot of the street for years: less colour, a little darker. */
const aged = (c: readonly number[]): RGB => { const l = 0.3 * c[0]! + 0.59 * c[1]! + 0.11 * c[2]!; return c.map((v) => Math.round((v + (l - v) * 0.3) * 0.94)) as RGB; };
type Paint = keyof typeof PAINT;
export interface Look {
  /** style, only if it changes */ st?: number; /** what covers the brick */ c?: BuildingRec['coat']; /** colours of the first, second and third house */ w: Paint; a?: Paint; b?: Paint; /** windows, sills, boards of the gables */ t: Paint;
  /** height of the eaves of a flat house, or half-way up the roof of the others, and of a storey; only if they change */ y?: number; f?: number;
  /** way the houses look, how many share the outline, which of them have a gable (one bit each) */ to?: 'N' | 'E' | 'S' | 'W'; n?: number; g?: number; /** flat roof */ flat?: 1; /** width of a window bay, height of the ground floor, depth of the house below the ridge */ bay?: number; low?: number; deep?: number; /** a roof of its own from the models: nothing is put on it */ bare?: 1; /** windows with arched heads (style BrickVictorian) */ arch?: 1;
}
export type House = [x: number, z: number, m2: number, what: string, look: Look];
/** Point inside, size in square metres, what is there. */
const HOUSES: House[] = [
  [-1401.0, -1238.6, 430, "Burdock, Via Mercanti, Carlos", { st: 10, c: 'paint', w: 'ink', t: 'red' }],
  [-1408.3, -1259.9, 240, "King's Café", { c: 'paint', w: 'cream', t: 'pine' }],
  [-1398.9, -1267.7, 59, "French Toast", { st: 10, c: 'paint', w: 'rust', t: 'white', y: 10.6, to: 'E', n: 1 }],
  [-1410.9, -1276.7, 248, "", { st: 10, c: 'render', w: 'sand', t: 'soot', y: 10.2, f: 3 }],
  [-1396.0, -1276.6, 32, "Greelz, Pancho y Emiliano", { st: 10, c: 'paint', w: 'ink', t: 'red' }],
  [-1412.6, -1285.2, 156, "Longboard Living", { st: 8, c: 'render', w: 'white', t: 'white' }],
  [-1401.9, -1293.2, 187, "", { st: 10, c: 'paint', w: 'white', t: 'soot', y: 9.6, to: 'E', n: 1 }],
  [-1391.9, -1296.0, 49, "Kensington Socials, Marry Me Mochi", { st: 10, c: 'boards', w: 'soot', t: 'gold' }],
  [-1429.7, -1307.6, 684, "Berry Mexican, Chicken Chipotle, Momo", { st: 10, c: 'paint', w: 'soot', a: 'red', b: 'teal', t: 'white', to: 'E', n: 3, flat: 1 }],
  [-1402.2, -1316.9, 54, "", { st: 10, c: 'boards', w: 'white', t: 'soot', y: 10, to: 'E', n: 1 }],
  [-1393.7, -1316.7, 46, "Ko'ox Hana", { st: 10, c: 'boards', w: 'red', t: 'gold' }],
  [-1415.3, -1326.8, 129, "Casa Luna Tacos", { st: 10, c: 'paint', w: 'white', t: 'soot', y: 8.8, f: 2.8, to: 'E', n: 1 }],
  [-1404.9, -1331.5, 131, "", { st: 10, c: 'boards', w: 'wine', t: 'gold' }],
  [-1395.1, -1338.9, 254, "Shoneys Clothing", { st: 10, c: 'paint', w: 'petrol', a: 'ochre', t: 'soot', to: 'E', n: 2, flat: 1 }],
  [-1393.0, -1347.5, 118, "work wear", { st: 10, c: 'boards', w: 'khaki', t: 'soot' }],
  [-1393.9, -1359.7, 111, "Eative Film Cafe", { st: 10, c: 'boards', w: 'forest', t: 'lime' }],
  [-1398.2, -1355.4, 136, "Ronnie's Local 069", { st: 10, c: 'boards', w: 'white', t: 'soot', y: 9, f: 2.7, to: 'N', n: 2 }],
  [-1391.4, -1387.9, 69, "Dolce Gelato, Ozzy's Burgers", { st: 10, c: 'boards', w: 'soot', t: 'brown', y: 4, flat: 1 }],
  [-1399.9, -1376.9, 42, "", { st: 10, c: 'boards', w: 'soot', t: 'brown', y: 4, flat: 1 }],
  [-1409.9, -1382.1, 96, "", { st: 10, c: 'paint', w: 'magenta', t: 'white', y: 9.2, f: 2.9, to: 'E', n: 1 }],
  [-1408.4, -1386.5, 62, "", { st: 10, w: 'brick', t: 'white', y: 9.2, f: 2.9, to: 'E', n: 1 }],
  [-1396.4, -1389.2, 42, "", { st: 10, c: 'paint', w: 'grey', t: 'white', y: 8.8, to: 'E', n: 1 }],
  [-1396.5, -1393.0, 80, "Nina's Brunch", { st: 10, c: 'paint', w: 'slate', t: 'white', y: 8.6, f: 2.9, to: 'E', n: 1 }],
  [-1397.5, -1400.2, 123, "Little Pebbles", { st: 7, w: 'umber', t: 'soot', y: 7.6, f: 3, flat: 1 }],
  [-1414.2, -1408.3, 155, "Bunner's", { c: 'paint', w: 'mint', t: 'white' }],
  [-1432.9, -1421.1, 840, "Public Butter", { st: 8, w: 'umber', t: 'navy', y: 14.2, f: 3.2 }],
  [-1374.7, -1378.3, 96, "The Organic Press", { st: 10, c: 'paint', w: 'straw', t: 'pine' }],
  [-1371.1, -1381.6, 76, "", { st: 10, c: 'paint', w: 'jade', t: 'white', y: 9.4, f: 2.8, to: 'W', n: 1 }],
  [-1371.4, -1387.6, 59, "", { st: 10, c: 'paint', w: 'petrol', t: 'white', y: 9.2, f: 2.8, to: 'W', n: 1 }],
  [-1365.3, -1392.4, 64, "", { st: 10, w: 'dun', t: 'white' }],
  [-1370.3, -1398.4, 78, "", { st: 10, c: 'paint', w: 'slate', t: 'white' }],
  [-1369.2, -1406.4, 168, "Birria Catrina", { st: 10, c: 'paint', w: 'white', a: 'slate', t: 'soot', to: 'W', n: 2, flat: 1 }],
  [-1362.7, -1414.3, 89, "The Burgernator", { st: 10, c: 'paint', w: 'slate', t: 'white' }],
  [-1362.7, -1421.5, 187, "Bungalow", { st: 10, c: 'paint', w: 'white', t: 'soot' }],
  [-1367.2, -1437.9, 281, "Orbital Arts, El Trompo", { st: 10, w: 'tan', t: 'white' }],
  [-1370.4, -1357.7, 423, "corner of Nassau Street", { st: 10, w: 'brick', t: 'soot', y: 8.6, f: 2.9, to: 'W', n: 2 }],
  [-1367.4, -1343.8, 127, "", { st: 10, c: 'render', w: 'sand', t: 'white', y: 9.6, f: 2.7 }],
  [-1363.1, -1335.4, 163, "Dolyang Momo", { st: 10, c: 'render', w: 'grey', t: 'white', y: 10.3, f: 2.8 }],
  [-1365.6, -1329.2, 113, "", { st: 10, c: 'paint', w: 'coral', t: 'white', y: 9.8, to: 'W', n: 1 }],
  [-1376.2, -1329.0, 23, "Jumbo Empanadas", { st: 10, c: 'paint', w: 'gold', t: 'red' }],
  [-1369.2, -1321.5, 122, "", { st: 10, c: 'paint', w: 'blue', t: 'white', y: 9.4, f: 2.8, to: 'W', n: 1 }],
  [-1376.4, -1319.5, 39, "", { st: 10, c: 'paint', w: 'navy', t: 'gold' }],
  [-1372.2, -1310.9, 339, "Ton of Juice, One Plant", { st: 10, c: 'paint', w: 'green', a: 'soot', t: 'white', to: 'W', n: 2, flat: 1 }],
  [-1363.3, -1300.3, 133, "Teow Tem Toh", { st: 10, c: 'paint', w: 'jade', t: 'gold' }],
  [-1367.1, -1294.7, 116, "Nomnom Fruit, Inky Dinky", { st: 10, c: 'paint', w: 'rust', a: 'ochre', b: 'brick', t: 'soot', y: 8.9, f: 2.8, to: 'S', n: 4 }],
  [-1374.4, -1293.8, 66, "Okay Maguey", { st: 10, c: 'boards', w: 'brown', t: 'red' }],
  [-1350.2, -1293.9, 54, "Latin Taste", { st: 10, c: 'paint', w: 'amber', t: 'red' }],
  [-1371.1, -1275.8, 96, "corner of Baldwin Street", { st: 10, c: 'paint', w: 'petrol', t: 'gold', y: 8.1, f: 3 }],
  [-1371.0, -1268.8, 94, "Augusta Coffee Bar", { st: 10, w: 'brick', t: 'cream', y: 9.1, f: 3, to: 'W', n: 1 }],
  [-1348.5, -1263.2, 117, "", { st: 10, c: 'paint', w: 'lime', t: 'white', y: 8.9, f: 3, to: 'W', n: 1 }],
  [-1376.7, -1264.5, 20, "Taco Gus", { st: 10, c: 'paint', w: 'coral', t: 'white', y: 4.6 }],
  [-1371.5, -1259.8, 137, "The Embassy", { st: 10, c: 'paint', w: 'ink', t: 'red', y: 10.4, f: 3, to: 'W', n: 1, flat: 1 }],
  [-1364.1, -1255.3, 154, "Tutti Frutti", { st: 10, c: 'paint', w: 'amber', t: 'pine', y: 9.2, f: 3, to: 'W', n: 1 }],
  [-1365.1, -1251.3, 104, "", { st: 10, w: 'brick', t: 'white', y: 8.8, f: 3, to: 'W', n: 1 }],
  [-1349.2, -1244.8, 278, "", { st: 10, c: 'paint', w: 'blue', a: 'cream', t: 'white', y: 9.2, f: 3, to: 'W', n: 2 }],
  [-1365.5, -1239.1, 115, "", { st: 10, c: 'paint', w: 'pink', t: 'white', y: 8.9, f: 3, to: 'W', n: 1 }],
  [-1346.1, -1228.7, 226, "", { st: 10, w: 'umber', t: 'cream', y: 8.2, f: 3 }],
  [-1371.9, -1221.8, 178, "Rikki Tikki", { st: 10, c: 'paint', w: 'teal', t: 'gold', y: 9.1, f: 3, to: 'W', n: 1 }],
  [-1361.4, -1212.9, 242, "Knockout Chicken", { st: 10, c: 'paint', w: 'red', t: 'white', y: 7.8, f: 3 }],
  [-1371.9, -1209.4, 66, "", { st: 10, c: 'paint', w: 'soot', t: 'white', y: 7.6, f: 3 }],
  [-1360.5, -1200.5, 388, "Fresco's, Grey Gardens", { st: 10, c: 'paint', w: 'blue', a: 'grey', t: 'white', to: 'W', n: 2, flat: 1 }],
  [-1367.7, -1186.8, 321, "", { st: 10, w: 'brick', t: 'white', to: 'W', n: 2 }],
  [-1371.8, -1177.2, 89, "", { st: 10, c: 'paint', w: 'jade', t: 'white', to: 'W', n: 1 }],
  [-1369.8, -1170.0, 135, "Baazigar", { st: 10, w: 'tan', t: 'pine', to: 'W', n: 2 }],
  [-1358.4, -1161.4, 231, "", { st: 10, c: 'paint', w: 'slate', a: 'cream', t: 'white', to: 'W', n: 2 }],
  [-1369.4, -1151.7, 227, "Sinaloa Factory", { st: 10, w: 'brick', a: 'umber', t: 'cream', to: 'W', n: 2 }],
  [-1356.0, -1144.4, 109, "", { st: 10, w: 'umber', t: 'white', to: 'W', n: 1 }],
  [-1355.0, -1139.4, 134, "", { st: 10, c: 'paint', w: 'wine', t: 'white', to: 'W', n: 1 }],
  [-1359.3, -1134.1, 92, "", { st: 10, w: 'brick', t: 'white', to: 'W', n: 1 }],
  [-1369.5, -1126.4, 309, "", { st: 10, w: 'brick', a: 'brick', t: 'cream', to: 'W', n: 2 }],
  [-1368.4, -1114.2, 515, "Kuya's Vape, San Cafe", { st: 10, w: 'umber', a: 'brick', t: 'white', to: 'W', n: 3 }],
  [-1338.2, -1292.4, 136, "Coral Sea", { st: 10, c: 'boards', w: 'straw', t: 'white', y: 9.4, to: 'S', n: 1 }],
  [-1329.7, -1309.2, 798, "Tom's Place", { st: 10, w: 'umber', t: 'soot', to: 'S', n: 5, g: 21 }],
  [-1301.3, -1298.5, 161, "6x8 Market", { st: 10, c: 'paint', w: 'white', t: 'jade', to: 'S', n: 1 }],
  [-1292.2, -1304.9, 379, "Cheese Magic, Coal And Curry, Tacos 101", { st: 10, c: 'paint', w: 'yellow', a: 'yellow', b: 'cream', t: 'white', to: 'S', n: 3 }],
  [-1279.0, -1299.0, 253, "Sanagan's Meat Locker", { st: 10, c: 'paint', w: 'bone', t: 'brown', y: 8.2, f: 3.2, flat: 1 }],
  [-1271.6, -1305.9, 133, "Aion Amor", { st: 10, w: 'brick', t: 'white', flat: 1 }],
  [-1265.6, -1298.9, 199, "Blackbird Baking Co", { st: 10, c: 'paint', w: 'ink', t: 'soot', flat: 1 }],
  [-1258.2, -1304.3, 188, "Heartbreak Chef", { st: 10, c: 'paint', w: 'grey', t: 'soot', y: 7.9, f: 3.2, flat: 1 }],
  [-1251.0, -1293.0, 128, "House of Moses", { st: 7, c: 'paint', w: 'yellow', t: 'yellow', flat: 1 }],
  [-1238.0, -1313.7, 2137, "", { st: 8, w: 'buff', t: 'white' }],
  [-1356.7, -1269.5, 122, "", { st: 10, c: 'paint', w: 'bone', t: 'soot', y: 7.8, f: 2.9 }],
  [-1350.3, -1267.3, 56, "Ugly Delicious", { st: 10, c: 'paint', w: 'red', t: 'soot' }],
  [-1346.9, -1272.7, 33, "", { st: 10, c: 'paint', w: 'white', t: 'soot' }],
  [-1343.3, -1267.6, 71, "Gallery 78", { st: 10, c: 'paint', w: 'ink', t: 'white', y: 7.7, f: 3 }],
  [-1338.7, -1258.5, 95, "Flaming Vintage", { st: 10, c: 'paint', w: 'white', t: 'soot', y: 8.7, f: 3.1, to: 'N', n: 1 }],
  [-1334.8, -1262.3, 104, "Vida", { st: 7, w: 'umber', t: 'soot', y: 8.4, f: 3 }],
  [-1330.8, -1268.6, 93, "Jimmy's Coffee", { st: 7, w: 'dun', t: 'umber', y: 8.7, f: 3 }],
  [-1328.2, -1264.0, 61, "", { st: 10, c: 'paint', w: 'teal', t: 'cream', y: 7.9, f: 3 }],
  [-1324.3, -1275.2, 105, "Kensington Art Gallery", { st: 10, c: 'paint', w: 'coral', t: 'white' }],
  [-1319.0, -1265.7, 97, "Sea Kings Fish Market", { st: 10, c: 'paint', w: 'blue', t: 'white' }],
  [-1311.0, -1275.4, 70, "Golden Patty", { st: 7, w: 'brick', t: 'soot', y: 8.4, f: 3 }],
  [-1307.5, -1267.4, 38, "", { st: 10, c: 'paint', w: 'grey', t: 'white', y: 7.7, f: 3 }],
  [-1304.0, -1275.8, 55, "Woof Dawg Hotdog", { st: 10, c: 'render', w: 'bone', t: 'white', y: 8.1, f: 3 }],
  [-1249.4, -1272.5, 207, "", { st: 10, w: 'brick', t: 'white' }],
  [-1243.3, -1268.9, 96, "", { st: 10, c: 'paint', w: 'jade', t: 'white' }],
  [-1238.8, -1267.6, 83, "Caribbean Corner", { st: 10, c: 'paint', w: 'yellow', t: 'pine' }],
  [-1167.2, -1293.3, 185, "", { st: 10, c: 'paint', w: 'grey', t: 'white' }],
  [-1287.6, -1272.1, 215, "Global Cheese, corner of Baldwin Street", { st: 7, w: 'tan', a: 'brick', t: 'sand', y: 7.8, f: 3.2, to: 'E', n: 2, flat: 1 }],
  [-1300.0, -1262.5, 42, "", { st: 10, c: 'paint', w: 'turquoise', t: 'white', y: 7.4 }],
  [-1290.0, -1264.3, 68, "", { st: 10, w: 'dun', t: 'white', y: 7.6 }],
  [-1290.5, -1260.4, 68, "", { st: 10, c: 'paint', w: 'pink', t: 'white', y: 7.2 }],
  [-1305.5, -1258.8, 52, "", { st: 10, c: 'paint', w: 'white', t: 'soot', y: 7.5, f: 2.8 }],
  [-1309.0, -1256.0, 121, "Tres Piggies", { st: 10, c: 'paint', w: 'ochre', t: 'brown', y: 7.5, f: 2.8 }],
  [-1285.1, -1251.7, 125, "", { st: 10, c: 'paint', w: 'sage', t: 'white', y: 8, f: 2.9 }],
  [-1307.8, -1246.5, 158, "Bazar", { st: 10, w: 'dun', t: 'soot', y: 7.4, f: 3 }],
  [-1302.6, -1240.3, 118, "Tutti Frutti", { st: 10, c: 'paint', w: 'soot', t: 'white', y: 7, f: 3 }],
  [-1305.1, -1237.0, 49, "Kensington Mall", { st: 10, c: 'render', w: 'ochre', t: 'red', y: 9.8, f: 3 }],
  [-1319.8, -1234.5, 416, "Kensington Mall", { st: 8, w: 'tan', t: 'brown', y: 10.6, f: 3 }],
  [-1308.3, -1226.0, 236, "", { st: 10, w: 'umber', t: 'white', y: 10.8, f: 3.1 }],
  [-1286.8, -1222.5, 31, "", { st: 10, w: 'umber', t: 'white', y: 12.4 }],
  [-1293.3, -1216.1, 210, "no spot. Vintage, Mystik Cafe", { st: 7, w: 'umber', t: 'soot', y: 13, f: 2.7 }],
  [-1310.5, -1200.7, 527, "Zhi Fong Trading Company, Fong on Foods, Eol Naturals", { st: 10, c: 'paint', w: 'red', a: 'cream', b: 'jade', t: 'white', y: 8.9, to: 'E', n: 3 }],
  [-1299.0, -1182.2, 179, "CrazyLoko Vintage", { st: 10, c: 'paint', w: 'brick', a: 'teal', t: 'white', to: 'E', n: 2 }],
  [-1303.0, -1172.9, 267, "Lola, Lost Boys Vintage", { st: 10, c: 'paint', w: 'coral', t: 'white', to: 'E', n: 1 }],
  [-1304.8, -1156.0, 452, "Space Vintage", { st: 10, c: 'paint', w: 'grey', a: 'red', b: 'turquoise', t: 'white', to: 'E', n: 4 }],
  [-1299.6, -1138.4, 296, "Fika Cafe, The Pearl", { st: 10, c: 'paint', w: 'sky', a: 'brick', t: 'white', to: 'E', n: 2, flat: 1 }],
  [-1293.8, -1123.8, 203, "Cocktail Emporium", { st: 10, c: 'paint', w: 'slate', a: 'sage', t: 'white', to: 'E', n: 2 }],
  [-1295.5, -1115.3, 173, "Sub Rosa Vintage", { st: 10, c: 'paint', w: 'ochre', a: 'brick', t: 'white', y: 8.8, to: 'E', n: 2 }],
  [-1296.1, -1105.4, 333, "Last Temptation, Courage My Love", { st: 10, c: 'paint', w: 'red', a: 'grey', t: 'white', to: 'E', n: 2 }],
  [-1295.9, -1091.8, 228, "Urban Catwalk", { st: 10, c: 'paint', w: 'teal', a: 'white', t: 'white', to: 'E', n: 2 }],
  [-1300.5, -1080.2, 279, "Hi", { st: 10, c: 'paint', w: 'amber', a: 'brick', t: 'white', to: 'E', n: 2 }],
  [-1302.5, -1070.2, 124, "Crows Nest", { st: 10, c: 'paint', w: 'wine', t: 'cream', to: 'E', n: 1 }],
  [-1265.2, -1043.1, 118, "", { st: 7, w: 'brick', t: 'cream', y: 11.4 }],
  [-1253.6, -1048.0, 108, "", { st: 10, c: 'render', w: 'cream', t: 'white', y: 10.8 }],
  [-1265.7, -1053.4, 104, "Dreamland Hair Salon", { st: 10, c: 'paint', w: 'petrol', t: 'white', y: 11 }],
  [-1253.1, -1058.6, 101, "", { st: 7, w: 'umber', t: 'cream', y: 11.6 }],
  [-1257.7, -1064.5, 91, "", { st: 10, c: 'paint', w: 'pink', t: 'white', y: 10 }],
  [-1248.8, -1069.6, 119, "Causa", { st: 10, c: 'paint', w: 'coral', t: 'white', y: 9.6, to: 'W', n: 1 }],
  [-1260.4, -1084.6, 324, "Kensington Studios", { st: 10, c: 'paint', w: 'brick', a: 'blue', b: 'bone', t: 'white', to: 'W', n: 3 }],
  [-1263.0, -1094.3, 135, "Placos Tacos", { st: 10, c: 'paint', w: 'brick', t: 'white', to: 'W', n: 1 }],
  [-1249.5, -1102.5, 289, "", { st: 10, c: 'paint', w: 'lime', a: 'cream', t: 'white', to: 'W', n: 2 }],
  [-1262.4, -1117.1, 432, "Uncle Vintage, Da Vintage Code", { st: 10, c: 'paint', w: 'brick', a: 'white', b: 'jade', t: 'white', to: 'W', n: 3 }],
  [-1265.6, -1135.9, 109, "Grant and Garbo", { st: 10, c: 'paint', w: 'yellow', t: 'white', to: 'W', n: 1 }],
  [-1251.7, -1140.8, 91, "Breathless Vintage", { st: 10, c: 'paint', w: 'lilac', t: 'white', to: 'W', n: 1 }],
  [-1260.9, -1150.5, 348, "", { st: 10, c: 'paint', w: 'brick', a: 'sky', b: 'ochre', t: 'white', y: 9.2, to: 'W', n: 4 }],
  [-1260.6, -1169.8, 176, "", { st: 10, c: 'paint', w: 'sage', a: 'rust', t: 'white', y: 9.2, to: 'W', n: 2 }],
  [-1266.2, -1187.2, 469, "Tibet Cafe, International Herbs", { st: 10, c: 'paint', w: 'ink', t: 'red' }],
  [-1260.5, -1182.6, 217, "", { st: 10, c: 'paint', w: 'rust', t: 'white', y: 9.4, to: 'W', n: 2 }],
  [-1264.7, -1216.2, 277, "corner of St Andrew Street: the red house with the striped awnings", { st: 10, c: 'paint', w: 'vermilion', t: 'cream', y: 8.7, f: 2.9, to: 'W', n: 2 }],
  [-1250.1, -1216.2, 270, "Moonbean, Sunday Cyclery", { st: 10, c: 'paint', w: 'vermilion', a: 'wine', t: 'cream', y: 9, f: 2.9, to: 'S', n: 3 }],
  [-1266.3, -1224.9, 45, "", { st: 10, c: 'paint', w: 'vermilion', t: 'cream', y: 7.4, f: 2.9 }],
  [-1264.6, -1233.5, 169, "Sleepy Pete's", { st: 10, c: 'boards', w: 'lilac', a: 'brick', b: 'cream', t: 'white', y: 8.8, f: 2.9, to: 'W', n: 3 }],
  [-1258.6, -1250.2, 153, "Tribal Eye", { st: 10, c: 'paint', w: 'yellow', a: 'ink', t: 'white', to: 'W', n: 2, flat: 1 }],
  [-1263.1, -1269.6, 337, "corner of Baldwin Street", { st: 12, w: 'mist', t: 'soot', y: 11.8 }],
  [-1178.9, -1214.7, 272, "Ka Chi, Saigon Lotus", { st: 10, c: 'paint', w: 'rose', a: 'white', t: 'white', y: 9.8, to: 'S', n: 2 }],
  [-1214.8, -1156.1, 354, "", { st: 10, w: 'brick', t: 'white', to: 'N', n: 2 }],
  [-1202.1, -1180.5, 263, "", { st: 10, w: 'umber', t: 'cream', to: 'N', n: 2 }],
  [-1202.5, -1217.8, 221, "", { st: 10, w: 'brick', t: 'white', y: 10.4, to: 'S', n: 1 }],
];

export const inside = (r: number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length / 2 - 1; i < r.length / 2; j = i++) { const a = r[i * 2 + 1]!, b = r[j * 2 + 1]!; if (a > z !== b > z && x < ((r[j * 2]! - r[i * 2]!) * (z - a)) / (b - a) + r[i * 2]!) c = !c; } return c; };
export const size = (r: number[]): number => { let a = 0; for (let i = 0, n = r.length / 2; i < n; i++) { const k = (i + 1) % n; a += r[i * 2]! * r[k * 2 + 1]! - r[k * 2]! * r[i * 2 + 1]!; } return Math.abs(a) / 2; };
const WAY = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] } as const;
/** The longest wall that looks that way, one at the street before any other. */
function frontOf(b: BuildingRec, to: keyof typeof WAY): { e: number; L: number } | null {
  const r = b.outer, n = r.length / 2, [wx, wz] = WAY[to]; let best: { e: number; L: number } | null = null, most = 0;
  for (let e = 0; e < n; e++) { const j = (e + 1) % n, dx = r[j * 2]! - r[e * 2]!, dz = r[j * 2 + 1]! - r[e * 2 + 1]!, L = Math.hypot(dx, dz); if (L < 2.4 || (-dz * wx + dx * wz) / L < 0.92) continue; const v = L * (b.frontage.includes(e) ? 3 : 1); if (v > most) { most = v; best = { e, L }; } } return best;
}

/** Gives the houses of a table their looks; tells which it touched, which it did not find and how many changed. */
export function dress(file: BuildingsFile, houses: readonly House[]): { touched: BuildingRec[]; lost: string[]; changed: number } {
  const touched: BuildingRec[] = [], lost: string[] = []; let changed = 0;
  for (const [x, z, m2, name, k] of houses) {
    const b = file.buildings.filter((q) => q.tier < 2 && q.y0 < 9 && inside(q.outer, x, z)).sort((p, q) => Math.abs(size(p.outer) - m2) - Math.abs(size(q.outer) - m2))[0]; if (!b || Math.abs(size(b.outer) - m2) > m2 * 0.25 + 4) { lost.push(`${name || 'house'} at ${x}, ${z}${b ? ` (${size(b.outer).toFixed(0)} m² instead of ${m2})` : ''}`); continue; }
    const was = JSON.stringify(b), modern = b.style === S.ModernPodium || b.style === S.StoneGrid; if (k.st !== undefined && k.st !== S.ModernPodium && k.st !== b.style && modern) { b.bayW = 2.5; b.balcony = 0; b.glass = [58, 66, 72]; } if (k.st !== undefined) b.style = k.st as BuildingRec['style'];
    const tone = (p: Paint): RGB => (k.c ? aged(PAINT[p]) : ([...PAINT[p]] as RGB)); b.wall = tone(k.w); b.trim = aged(PAINT[k.t]); if (k.y !== undefined) b.y1 = k.y; if (k.f !== undefined) b.floorH = k.f; if (k.low !== undefined) b.groundH = k.low; if (k.bay !== undefined) b.bayW = k.bay; if (k.bare) b.bare = true; if (k.arch) while (hash1(b.seed, 5) <= 0.36) b.seed = (b.seed + 1) & 65535; /* the seed decides it, see styleWin in facade.wgsl */ if (k.c) b.coat = k.c; else delete b.coat;
    b.roof = 0; let row: BuildingRec['row']; if (k.n && k.to) { const f = frontOf(b, k.to); if (!f) lost.push(`${name || 'house'} at ${x}, ${z} has no front to the ${k.to}`); else { const n = Math.max(1, Math.min(k.n, Math.round(f.L / 2.9))); row = { e: f.e, n, ...(k.g !== undefined ? { gables: k.g } : {}), ...(k.deep !== undefined ? { deep: k.deep } : {}) }; if (!k.flat) b.roof = 1; if (n > 1) b.skin = { ...b.skin, tone: tone(k.a ?? k.w), tone2: tone(k.b ?? k.a ?? k.w) }; } }
    if (row) b.row = row; else delete b.row; touched.push(b); if (JSON.stringify(b) !== was) changed++;
  }
  return { touched, lost, changed };
}

export function dressMarket(file: BuildingsFile, log: (s: string) => void = () => {}): BuildingRec[] {
  const { touched, lost, changed: n } = dress(file, HOUSES); let changed = n;
  // the Kiever Shul: between its towers the wall stands back, and what the City drew there as part of the house are the two flights of steps before it (src/models/props/shuls.ts)
  const shul = file.buildings.find((b) => b.y0 < 1 && inside(b.outer, -1479, -1233)); if (!shul || !/kiever/i.test(shul.name ?? '')) lost.push('the Kiever Shul'); else {
    const o = shul.outer; if (o.length === 16 && o[7]! > o[5]! + 1) { o[3] = o[5] = o[11] = o[13] = o[5]!; o[7] = o[9] = Math.round((o[5]! - 2.8) * 100) / 100; o[8] = o[10]!; o[6] = o[4]!; changed++; }
    shul.wall = [132, 76, 61]; shul.trim = [214, 206, 188]; shul.style = S.BrickHouse; shul.roof = 0; }
  const minsk = file.buildings.find((b) => b.y0 < 1 && /minsk/i.test(b.name ?? '')); if (minsk) { minsk.wall = [142, 115, 84]; minsk.style = S.BrickHouse; } else lost.push('Anshei Minsk');
  log(`Kensington: ${touched.length} of ${HOUSES.length} houses found, ${changed} changed${lost.length ? `; not found: ${lost.join('; ')}` : ''}`); return shul ? [...touched, shul] : touched;
}

/** Cables that ended on a wall which is lower now come down with it, and what hung there higher up goes. */
export function lower(x: ExtrasFile, houses: BuildingRec[], all: BuildingRec[], log: (s: string) => void): void {
  const near = (px: number, pz: number, reach = 0.45): BuildingRec | undefined => houses.find((b) => { const r = b.outer, n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(px - ax - dx * t, pz - az - dz * t) < reach) return true; } return false; });
  const eave = (b: BuildingRec): number => (b.roof && b.row ? b.y1 - RISE * 0.55 : b.y1); let cables = 0, gone = 0;
  for (const d of x.drops) { const b = near(d[1]!, d[3]!); if (b && d[2]! > eave(b) - 0.45) { d[2] = Math.round((eave(b) - 0.6) * 100) / 100; cables++; } }
  for (const set of [x.things, x.winter]) for (const id in set) { if (id.startsWith('kw_')) continue; /* roofs and gables that king-street.ts puts there */ const keep = set[id]!.filter(([px, y, pz]) => { if (y! < 3) return true; const b = near(px!, pz!); return !b || y! < eave(b) - 0.5; }); gone += set[id]!.length - keep.length; set[id] = keep; }
  const keep = x.papers.filter(([, , px, y, pz]) => { if (y! < 3) return true; const b = near(px!, pz!); return !b || y! < eave(b) - 0.5; }); gone += x.papers.length - keep.length; x.papers = keep;
  // pictures on a wall: they go when no house has that wall any more, or when it ends below their upper edge
  const owners = (w: number[]): BuildingRec[] => all.filter((b) => [b.outer, ...(b.holes ?? [])].some((r) => { const m = r.length; for (let i = 0; i < m; i += 2) if (Math.hypot(r[i]! - w[0]!, r[i + 1]! - w[1]!) < 0.1) for (const k of [(i + 2) % m, (i + m - 2) % m]) if (Math.cos(Math.atan2(r[k + 1]! - r[i + 1]!, r[k]! - r[i]!) - w[2]!) > 0.99) return true; return false; }));
  let bare = 0, high = 0; x.prints = x.prints.filter((p) => { const w = x.walls[p[1]!]!; if (!near(w[0]!, w[1]!, 3.5)) return true; const own = owners(w); if (!own.length) { bare++; return false; } if (own.every((b) => houses.includes(b) && p[3]! + p[5]! > eave(b) + 0.05)) { high++; return false; } return true; });
  log(`extras: ${bare} pictures taken down whose wall is gone, ${high} that hung above the new eaves, ${cables} cables lowered, ${gone} things that hung above the new eaves taken away`);
}

if (import.meta.main) {
  const { f } = flags(), dry = f.dry === 'true', path = baked('buildings.json'), file = (await Bun.file(path).json()) as BuildingsFile, houses = dressMarket(file, console.log), xp = baked('extras.json'), x = (await Bun.file(xp).json()) as ExtrasFile; lower(x, houses, file.buildings, console.log);
  if (!dry) { await Bun.write(path, JSON.stringify(file)); await Bun.write(xp, JSON.stringify(x)); }
}
