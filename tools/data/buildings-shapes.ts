/**
 * Towers whose real shape is lost when a model is cut into upright blocks: walls that lean, tops that slope, curved plans, crowns. The City's own 3-D
 * models have all that; the outlines below were measured in them, to a decimetre or two.
 *
 * What stands on the ground keeps its walls, and with them its shops, up to `from`; above that the old blocks go and the pieces listed here take
 * their places in the list, so that everything that counts on the numbers still finds its building.
 */
import type { BuildingRec, BuildingsFile, RGB } from '../../src/shared/city-types.ts';
import { FacadeStyle as F } from '../../src/shared/city-types.ts';
import { AURA_E, AURA_W, CIBC2_LOW, CIBC2_TOP, CIBC_LOW, CIBC_TOP, flanked, PIER_E, PIER_W, SKY, SKY_CORNERS, swell, TEN_YORK, TERRACE, terraceSide, type Plan } from '../../src/shared/tower-plans.ts';
import type { Clothes } from './buildings-towers.ts';
import { downtown } from '../../src/shared/sheets.ts';

/** A corner of the plan and, where the wall over it leans or ends at a slope, the x, y, z where it ends. Order: north-west, south-west, south-east, north-east. */
type Corner = readonly [number, number] | readonly [number, number, number, number, number];
interface Piece extends Clothes { /** its own number where two towers of one house stand side by side: each wears its own lit crown */ seed?: number;
  ring: readonly Corner[]; y0: number; /** Pieces of one shaft share `y1`, or their storeys would not meet. */ y1: number;
  tier?: 1 | 2; /** nothing is scattered over its roof */ bare?: boolean;
}
interface Shape { name: string; osm: string; /** only the blocks whose middle lies within r of x, z */ at?: readonly [number, number, number]; from: number; pieces: readonly Piece[] }

const c = (r: number, g: number, b: number): RGB => [r, g, b], r2 = (v: number) => Math.round(v * 100) / 100;
const box = (x0: number, z0: number, x1: number, z1: number): Corner[] => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
/** Sheets of glass that stand upright along a line on the plan: x, z, height of the top (one that ends level is a plain block, on which a name can hang). */
const sheets = (y0: number, y1: number, clothes: Clothes, ...line: (readonly [x: number, z: number, top: number])[]): Piece[] => line.slice(1).map(([bx, bz, by], i): Piece => {
  const [ax, az, ay] = line[i]!, l = Math.hypot(bx - ax, bz - az) || 1, nx = ((bz - az) / l) * 0.5, nz = ((ax - bx) / l) * 0.5, q = (x: number, z: number, y: number): Corner => (ay === by ? [r2(x), r2(z)] : [r2(x), r2(z), r2(x), y, r2(z)]);
  return { ring: [q(ax, az, ay), q(bx, bz, by), q(bx + nx, bz + nz, by), q(ax + nx, az + nz, ay)], y0, y1: ay === by ? ay : y1, bare: true, ...clothes };
});
/** Such sheets above the edge of a roof: high at the corners, lower half-way between them. */
const teeth = (y0: number, high: number, low: number, clothes: Clothes, ...sides: (readonly [x0: number, z0: number, x1: number, z1: number])[]): Piece[] => sides.flatMap(([ax, az, bx, bz]) => sheets(y0, high, clothes, [ax, az, high], [(ax + bx) / 2, (az + bz) / 2, low], [bx, bz, high]));
const tapering = (plan: (y: number) => Plan, ...cuts: (readonly [y: number, clothes?: Clothes])[]): Piece[] => cuts.slice(1).map(([y1, clothes], i) => { const y0 = cuts[i]![0], top = plan(y1); return { ring: plan(y0).map(([x, z], k): Corner => [r2(x), r2(z), r2(top[k]![0]), y1, r2(top[k]![1])]), y0, y1, bare: i < cuts.length - 2, ...clothes }; });
/** ICE, York Street: two shafts with four swelling sides. Balconies run along the east and west up to a shoulder, along the north and south above it. */
const ICE_N = swell([-218.3, 501.4, 2], [-215.8, 531.9, 2.1], [-196.2, 534.1, 2.1], [-192.6, 506.1, 2.2]), ICE_S = swell([-263, 535.9, 2.3], [-263.3, 564.3, 2.6], [-240.1, 557.6, 1.1], [-238.1, 531.5, 2.7]);
const EW = [0, 1, 2, 3, 8, 9, 10, 11], NS = [4, 5, 6, 7, 12, 13, 14, 15];
const ice = (ring: Corner[], neck: number, top: number): Piece[] => [
  { ring, y0: 12.61, y1: 97.1, bare: true, look: { floorH: 3 }, skin: { bal: 'ring', walls: EW, deep: 1.8, plant: 'none', crown: 'none' } }, { ring, y0: 97.1, y1: neck, bare: true, look: { floorH: 3 }, skin: { bal: 'ring', walls: NS, deep: 1.7, plant: 'none', crown: 'none' } },
  { ring, y0: neck, y1: top, bare: true, look: { floorH: 3.4 }, skin: { bal: 'none', plant: 'none', share: 0, band: 0.16, mull: 'thin', crown: 'warm' } },
];

/** TD Terrace, Front Street: a sail. All sides lean, out as far as the 23rd storey and back in above it; the top falls in one line from west to east with a round at either end. */
const terrace = (): Piece[] => {
  const n = (y: number) => terraceSide(y, false), s = (y: number) => terraceSide(y, true), foot = (i: number) => (i === 0 ? -367.9 : i === TERRACE.length - 1 ? -300.4 : TERRACE[i]![0]);
  return [{ ring: [[-364.9, 88.8, -367.9, 92, 88], [-364.9, 132, -367.9, 92, 132.7], [-303.2, 132, -300.4, 92, 132.7], [-303.2, 88.8, -300.4, 92, 88]], y0: 14, y1: 92.55, bare: true, skin: { crown: 'none' } },
    ...TERRACE.slice(1).map(([x1, y1], i): Piece => { const [x0, y0] = TERRACE[i]!, a = foot(i), b = foot(i + 1); return { ring: [[a, n(92), x0, y0, n(y0)], [a, s(92), x0, y0, s(y0)], [b, s(92), x1, y1, s(y1)], [b, n(92), x1, y1, n(y1)]], y0: 92, y1: 240.6, bare: true }; })];
};

/** SkyTower: a barrel, widest at two thirds of its height. Pairs of white ribs climb its four corners (src/models/landmarks/tower-tops.ts); the balconies lie between them and end at the 85th storey. */
const sky = (): Piece[] => {
  const bays = { skin: { bal: 'ring', walls: [0, 3, 4, 5, 8, 9, 10, 13, 14, 15, 18, 19], guard: 'white', deep: 1.5, grid: undefined, crown: 'none' } } as const, glass = { skin: { bal: 'none', mull: 'thin', gloss: 5, band: 0.24, share: 0, grid: undefined, crown: 'none' } } as const;
  return [...tapering((y) => flanked(SKY(y), SKY_CORNERS, 6.5), [26.4], [100, bays], [190, bays], [262, bays]), ...tapering(SKY, [262], [306, glass], [349.5, { skin: { ...glass.skin, crown: 'white' } }])];
};

/** Scotia Plaza: a sawtooth plan, and two notches in its long sides that grow wider every other storey towards the top. */
const scotia = (half: number): Corner[] => { const w = 221.4, e = 241.1; return [
  [195.6, -269.8], [195.6, -265.4], [192, -265.4], [192, -261.7], [188.2, -261.7], [188.2, -257.4], [184.2, -257.4], [184.2, -253.4], [180.3, -253.4], [180.3, -249.3], [176.3, -249.3], [176.3, -245.2], [172.2, -245.2],
  ...(half ? ([[172.2, -w - half], [176.3, -w - half], [176.3, -w + half], [172.2, -w + half]] as const) : []), [172.2, -196], [176.4, -196], [176.4, -192.3], [187.2, -192.3], [187.2, -196], [191.3, -196], [191.3, -200.3], [195.1, -200.3], [195.1, -204.1], [199.2, -204.1], [199.2, -208], [203.3, -208],
  [203.3, -212.1], [207.2, -212.1], [207.2, -216.1], [211.2, -216.1], ...(half ? ([[211.2, -e + half], [207.3, -e + half], [207.3, -e - half], [211.2, -e - half]] as const) : []), [211.2, -265.5], [207.3, -265.5], [207.3, -269.8]]; };

/** TD Canada Trust Tower: the corners are cut back three times, then the shaft shrinks to a star with eight points, twice more. One quarter of the plan, from the middle of a side to the middle of the next, and how far those middles stand out. */
const crossed = (rib: number, ...q: (readonly [number, number])[]): Corner[] => {
  const at = (x: number, z: number): Corner => [r2(159.2 + x), r2(105.8 + z)], back = [...q].reverse(), [ax] = q[0]!, [, az] = back[0]!;
  return [at(-ax - rib, 0), ...q.map(([x, z]) => at(-x, z)), at(0, az + rib), ...back.map(([x, z]) => at(x, z)), at(ax + rib, 0), ...q.map(([x, z]) => at(x, -z)), at(0, -az - rib), ...back.map(([x, z]) => at(-x, -z))];
};
const cut = (k: number): Corner[] => crossed(-1.5, [26, 1.5], [26, k], [21.9, k + 4.1], [21.9, 18.7], [k + 7.2, 18.7], [k + 3.2, 22.9], [1.5, 22.9]), star = (half: number, point: number, tip: number): Corner[] => crossed(tip - half, [half, point], [half, half], [point, half]);

const LOUVRE = { style: F.Mechanical, wall: c(120, 126, 130), balcony: 0 } as const, DARK = { style: F.Mechanical, wall: c(74, 80, 86), balcony: 0 } as const, FOLD = { fold: true, mull: 'flush', gloss: 5 } as const;
const SHAPES: readonly Shape[] = downtown([
  { name: 'ICE', osm: 'w943908287', from: 13, pieces: [...ice(ICE_N, 212.6, 227.2), ...ice(ICE_S, 183, 196.2)] },
  { name: 'TD Terrace', osm: 'w686163960', at: [-335, 111, 26], from: 14, pieces: terrace() },
  // The south front leans out by four metres on the way up; the glass roof climbs from it to a slot full of plant, and behind that a thin blade stands higher than all
  { name: 'The Ritz-Carlton', osm: 'w44076451', from: 30.45, pieces: [
    { ring: box(-547, 42.4, -501.3, 69.9), y0: 30.45, y1: 77 }, { ring: [[-547, 42.4], [-547, 62.7, -547, 188, 67.2], [-501.3, 62.7, -501.3, 188, 67.2], [-501.3, 42.4]], y0: 77, y1: 188, bare: true, skin: { crown: 'none' } },
    { ring: [[-547, 49.3, -547, 203, 50.3], [-547, 67.2, -547, 190.4, 67.3], [-501.3, 67.2, -501.3, 190.4, 67.3], [-501.3, 49.3, -501.3, 203, 50.3]], y0: 188, y1: 203.6, bare: true }, { ring: box(-535, 43.4, -513, 48.4), y0: 188, y1: 193.5, tier: 2, look: LOUVRE },
    { ring: box(-547, 39.5, -501.3, 42.4), y0: 30.45, y1: 209.5, bare: true },
  ] },
  { name: 'SkyTower', osm: 'w990612883', at: [351, 514, 14], from: 26.45, pieces: sky() },
  // a drum of pale glass on top of the zigzag bands
  { name: 'Prestige', osm: 'w990612883', at: [418, 524, 12], from: 203.85, pieces: [{ ring: [[403.3, 513.5], [401.8, 515], [404.6, 536.9], [408.2, 539.9], [411.1, 540.4], [428.1, 538.1], [431, 536.5], [433.1, 532.5], [430.9, 512.6], [428.6, 510.4]], y0: 203.81, y1: 213, bare: true, look: { style: F.GlassCurtain, floorH: 2.9, bayW: 1.6, glass: c(150, 172, 180), trim: c(206, 212, 214) }, skin: { bal: 'none', gloss: 3, mull: 'thin', spandrel: 0.75, crown: 'white' } }] },
  { name: 'Aura', osm: 'w261802899', from: 50, pieces: [
    { ring: [[238.6, -1382.1], [238.4, -1341.3], [247.6, -1341.3], [247.6, -1338.9], [259.3, -1338.9], [261.8, -1341.4], [269.6, -1341.2], [276.9, -1382.1], [261.4, -1382.1], [258.6, -1384.2], [252.5, -1384.2], [251, -1382.1]], y0: 50, y1: 143.5 },
    { ring: [[252.5, -1384.2], ...AURA_W, [247.6, -1343.5], [247.6, -1338.9], [259.3, -1338.9], [261.6, -1341.5], [269.6, -1341.2], [276.9, -1382.1], [258.6, -1382.1], [258.6, -1384.2]], y0: 143.5, y1: 176.5, skin: { walls: [10, 11, 12] } },
    { ring: [[252.5, -1384.2], ...AURA_W, [247.6, -1343.5], [247.6, -1338.9], [259.3, -1338.9], ...AURA_E, [258.6, -1380.9], [258.6, -1384.2]], y0: 176.5, y1: 252.2, bare: true, skin: { bal: 'none', crown: 'none' } },
    { ring: [[247.7, -1370], [247.7, -1339.4], [258.8, -1339.4], [262.6, -1343], [266.6, -1348.7], [269.3, -1354.9], [270.6, -1360.3], [270.9, -1368.2], [270.3, -1372.6], [267.5, -1380.4], [258.6, -1380.4], [258.5, -1370]], y0: 252.2, y1: 259.8, tier: 2, look: LOUVRE },
  ] },
  { name: 'The St. Regis', osm: 'w25108216', from: 30, pieces: [
    { ring: [[119.7, -293.6], [119.7, -263.3], [126, -263.3], [126, -260.9], [157.8, -260.9], [157.8, -269.8], [164.6, -269.8], [164.6, -293.8]], y0: 30, y1: 56 }, { ring: [[119.7, -293.6], [119.7, -263.4], [156, -263.4], [156, -272.7], [164.4, -272.7], [164.4, -293.6]], y0: 56, y1: 139 },
    { ring: [[120.1, -293.6], [120.1, -263.7], [155.8, -263.7], [155.8, -272.9], [157.3, -272.9], [158.8, -288.5], [154.2, -289], [154.2, -293.8]], y0: 139, y1: 219 }, { ring: [[120.1, -293.6], [120.1, -281.6], [124.4, -281.6], [124.4, -263.7], [155.8, -263.7], [155.8, -272.9], [157.3, -272.9], [158.8, -288.5], [132.2, -289.7], [132.2, -293.6]], y0: 219, y1: 229 },
    { ring: [[120.1, -293.6], [120.1, -281.6], [132.2, -281.6], [132.2, -293.6]], y0: 229, y1: 251.8, bare: true, look: { floorH: 5.4 }, skin: { crown: 'warm', plant: 'none' } }, { ring: [[127.2, -281.6], [127.2, -267.9], [154.3, -267.9], [154.3, -286.9], [132.2, -286.9], [132.2, -281.6]], y0: 229, y1: 236.5, tier: 2, look: LOUVRE },
    { ring: box(119, -294.9, 121.6, -291.3), y0: 30, y1: 256.5, bare: true, look: { style: F.Blank, wall: c(206, 208, 206), balcony: 0 } },
  ] },
  { name: 'CIBC Square (81 Bay)', osm: 'w680567507', at: [165, 377, 16], from: 23.95, pieces: [
    { ring: CIBC_LOW, y0: 23.83, y1: 210.5, skin: FOLD },
    { ring: [[151.1, 350.4], [151.1, 352.8], [145.9, 352.8], [145.9, 382.8], [148.1, 384.5], [148.1, 387.4], [184.3, 387.4], [184.3, 384.5], [186.4, 382.8], [186.4, 352.8], [181.2, 352.8], [181.2, 350.4]], y0: 210.5, y1: 220.5, skin: FOLD },
    { ring: CIBC_TOP, y0: 220.5, y1: 236.6, bare: true, skin: { ...FOLD, crown: 'white' } }, { ring: box(153.3, 357.7, 178.9, 377.4), y0: 236.5, y1: 239.6, tier: 2, look: LOUVRE },
    ...teeth(210.5, 223.6, 220.4, { skin: { ...FOLD, crown: 'none' } }, [145.9, 392, 145.9, 415.4], [145.9, 415.4, 186.6, 415.4], [186.6, 415.4, 186.4, 392]), ...teeth(236.6, 241.3, 238.6, { skin: { ...FOLD, crown: 'none' } }, [178.3, 350.4, 154.1, 350.4], [145.9, 355.7, 145.9, 380], [154.1, 385.2, 178.3, 385.2], [186.4, 380, 186.4, 355.7]),
  ] },
  { name: 'CIBC Square (141 Bay)', osm: 'w1551442415', at: [182, 231, 24], from: 14, pieces: [ // (the trains run through its foot: supports.ts opens it up to 11 m)
    { ring: CIBC2_LOW, y0: 14, y1: 220.5, skin: FOLD },
    { ring: CIBC2_TOP, y0: 220.5, y1: 241, bare: true, skin: { ...FOLD, crown: 'white' } }, ...teeth(241, 243.1, 241.3, { skin: { ...FOLD, crown: 'none' } }, [149, 211.7, 145.3, 241.7], [146.6, 246.9, 176.4, 250.8], [179.3, 246, 183.1, 216.2], [181.6, 210.9, 151.7, 207.2]),
  ] },
  { name: 'Scotia Plaza', osm: 'w366234303', at: [190, -232, 14], from: 24.5, pieces: [[24.5, 229.3, 0], [229.3, 237.3, 2.6], [237.3, 245.3, 5.5], [245.3, 253.3, 8.4], [253.3, 261.3, 11.4], [261.3, 269.3, 14.4], [269.3, 275, 17.8]].map(([y0, y1, half]): Piece => ({ ring: scotia(half!), y0: y0!, y1: y1!, bare: y1! < 275 })) },
  { name: 'TD Canada Trust Tower', osm: 'w34111207', at: [159, 106, 8], from: 28.4, pieces: ([[152.6, crossed(1.4, [26, 1.4], [26, 16.9], [24.1, 18.7], [21.9, 18.7], [21.9, 21], [20, 22.9], [1.4, 22.9])], [164.8, cut(12.5)], [177, cut(9.1)], [189.2, cut(5.6)], [201.3, star(15.15, 6.3, 21.4)], [213.5, star(12.55, 5.3, 17.8)], [225.7, star(10.15, 4.2, 14.4)]] as [number, Corner[]][]).map(([y1, ring], i, l) => ({ ring, y0: i ? l[i - 1]![0] : 28.4, y1, bare: true })) },
  { name: 'Shangri-La', osm: 'w25491342', at: [-333, -339, 8], from: 22, pieces: [
    { ring: [[-346.2, -358.9], [-350.3, -342.6], [-349.1, -342.6], [-350.6, -338], [-349.1, -333.4], [-350.3, -333.4], [-346.2, -317.1], [-345, -317.9], [-345, -315.7], [-320.4, -315.7], [-320.4, -317.9], [-317.7, -316.6], [-315.3, -333.3], [-316.5, -333.3], [-315, -338.4], [-316.4, -342.6], [-315.3, -342.6], [-317.6, -359.4], [-320.4, -358.1], [-320.4, -360.4], [-345, -360.4], [-345, -358.1]], y0: 22, y1: 186 },
    { ring: [[-346.2, -358.9], [-350.3, -342.3], [-346.9, -342.3], [-346.9, -333.7], [-350.3, -333.7], [-346.2, -317.1], [-345.9, -317.9], [-340.4, -317.9], [-340.4, -315.1], [-325.2, -315.1], [-325.2, -317.9], [-317.7, -317.9], [-317.7, -316.6], [-315.3, -333.7], [-318.6, -333.7], [-318.6, -342.3], [-315.3, -342.3], [-317.6, -359.4], [-317.7, -358.1], [-325.1, -358.1], [-325.1, -361], [-340.4, -361], [-340.4, -358.1], [-345.9, -358.1]], y0: 186, y1: 200.4 },
    { ring: [[-338.4, -356.8], [-338.4, -354.1], [-340.9, -354.1], [-343.9, -347.2], [-345.9, -347.2], [-345.9, -328.8], [-343.9, -328.8], [-340.9, -321.9], [-338.4, -321.9], [-338.4, -319.1], [-327.1, -319.1], [-327.1, -321.9], [-324.6, -321.9], [-321.6, -328.8], [-319.6, -328.8], [-319.5, -347.2], [-321.4, -347.2], [-324.4, -354.1], [-327.1, -354.1], [-327.1, -356.8]], y0: 200.4, y1: 208.4, bare: true, skin: { bal: 'none', crown: 'white' } },
    { ring: [[-337.6, -350.4], [-341.9, -338.2], [-337.8, -325.6], [-327.9, -331.8], [-327.9, -350.4]], y0: 208.4, y1: 214, tier: 2, look: LOUVRE },
  ] },
  // the glass of the east side goes on above the roof as a blade
  { name: 'RBC Centre', osm: 'w44076453', at: [-402, 34, 22], from: 170.4, pieces: [
    { ring: [[-434.9, 11.7], [-435.2, 72.1], [-402.1, 72.2], [-402.1, 69], [-398.3, 69], [-398.3, 15.1], [-401.8, 15.1], [-401.8, 11.7]], y0: 170.4, y1: 178.6 }, { ring: box(-398.3, 11.8, -392.3, 72.4), y0: 170.4, y1: 181, bare: true }, { ring: [[-397.3, 11.8, -396.3, 186.3, 11.8], [-397.3, 72.4, -396.3, 186.3, 72.4], [-392.3, 72.4, -395.7, 186.3, 72.4], [-392.3, 11.8, -395.7, 186.3, 11.8]], y0: 181, y1: 186.4, bare: true },
    { ring: box(-420.3, 40, -407, 55.6), y0: 178, y1: 181.4, tier: 2, look: LOUVRE },
  ] },
  { name: 'Harbour Plaza East', osm: 'w301418957', at: [-18, 590, 18], from: 36, pieces: [{ ring: [[-26.5, 581.4], [-28.3, 589.6], [-24.8, 610.3], [0.1, 606.3], [-5, 574.1]], y0: 36, y1: 227.8, bare: true, name: 'Harbour Plaza', skin: { crown: 'white' } }, { ring: [[-24.8, 582.1], [-26.5, 588.5], [-23.5, 608.4], [-1.7, 604.9], [-5.9, 579.1]], y0: 227, y1: 233.8, tier: 2, look: DARK }] },
  { name: 'Harbour Plaza West', osm: 'w301418957', at: [-57, 577, 18], from: 36, pieces: [{ ring: [[-74.5, 565.9], [-69.7, 596.2], [-48.6, 589.1], [-46.5, 580], [-50, 557.8]], y0: 36, y1: 218.2, bare: true, seed: 50711, name: 'Harbour Plaza', skin: { crown: 'white' } }, { ring: [[-72.7, 566.5], [-68.8, 591.5], [-50.2, 588.5], [-48.3, 579.9], [-51, 563]], y0: 217.4, y1: 224.9, tier: 2, seed: 50711, look: DARK }] },
  // a glass ship: a stack of white balconies in the bow, and along either side a white wall of ribs that stops short of the top
  { name: 'Ten York', osm: 'w301418954', from: 21.75, pieces: [
    { ring: TEN_YORK, y0: 21.7, y1: 216.4, bare: true, skin: { bal: 'bands', walls: [1, 7], deep: 1.8, guard: 'white', grid: undefined, share: 0.1, crown: 'none' } },
    ...([[[-225.2, 614.2], [-224.3, 618], [-196, 621], [-189.4, 615.2], [-192.3, 605.2], [-199.1, 607.1], [-199.9, 606]], [[-222.8, 628.4], [-222.9, 633.3], [-196.2, 635.4], [-195.8, 633.9], [-188.9, 634.3], [-187.9, 623.8]]] as Corner[][]).map((ring): Piece => ({ ring, y0: 21.7, y1: 213, bare: true, look: { style: F.StoneGrid, wall: c(236, 238, 238), trim: c(214, 218, 220), bayW: 2.1, floorH: 2.95, balcony: 0 }, skin: { bal: 'none', win: [0.4, 0.75], grid: undefined, crown: 'none' } })),
  ] },
  { name: 'First Canadian Place', osm: 'w27767627', from: 288.6, pieces: [{ ring: [[-20.8, -231.7], [-20.8, -227.4], [-25, -227.4], [-25.7, -182.4], [-20.6, -182.4], [-20.6, -175.3], [27.7, -175.3], [27.8, -181], [32, -181], [32.5, -227.2], [28.2, -227.2], [28.2, -231]], y0: 288.6, y1: 298, look: { style: F.Blank, wall: c(238, 239, 236) } }, { ring: box(-12.2, -217.9, 17.9, -190.2), y0: 297.2, y1: 303.6, tier: 2, look: LOUVRE }] },
  { name: 'Bay Adelaide Centre West Tower', osm: 'w25108215', from: 30.2, pieces: [
    { ring: [[121.9, -364], [121.9, -317.8], [126.2, -317.8], [126.2, -314.3], [166.2, -314.3], [166.2, -317.8], [170.4, -317.8], [170.4, -364], [166.1, -364], [166.1, -367.5], [126.1, -367.5], [126.1, -364]], y0: 30.2, y1: 209.2 },
    ...sheets(30.2, 214.7, { look: { floorH: 4 }, skin: { crown: 'white', plant: 'none' } }, [121.3, -365.8, 214.7], [121.3, -315.9, 214.7]), ...sheets(30.2, 214.7, { look: { floorH: 4 }, skin: { crown: 'white', plant: 'none' } }, [171, -315.9, 214.7], [171, -365.8, 214.7]), { ring: box(136.2, -349.8, 156, -332), y0: 208.4, y1: 213.5, tier: 2, look: LOUVRE },
  ] },
  { name: 'TELUS Harbour', osm: 'w34320500', from: 121.05, pieces: [{ ring: box(-125.5, 370, -88, 391), y0: 120.2, y1: 131.9, tier: 2, look: LOUVRE }] },
  // two storeys of glass laid across the tops of the houses like beams
  { name: 'Pier 27', osm: 'w943379292', from: 42.1, pieces: [{ ring: PIER_W, y0: 42.03, y1: 48.33, name: 'Pier 27', look: { style: F.GlassCondo, glass: c(120, 152, 154), wall: c(226, 230, 228), trim: c(196, 204, 204), floorH: 3.1, bayW: 2.6 }, skin: { bal: 'none', share: 0, band: 0.16, mull: 'thin', gloss: 4, grid: undefined, crown: 'none' } }] },
  { name: 'Pier 27', osm: 'w943379291', from: 42, pieces: [{ ring: PIER_E, y0: 41.93, y1: 49.93, name: 'Pier 27', look: { style: F.GlassCondo, glass: c(120, 152, 154), wall: c(226, 230, 228), trim: c(196, 204, 204), floorH: 3.7, bayW: 2.6 }, skin: { bal: 'none', share: 0, band: 0.16, mull: 'thin', gloss: 4, grid: undefined, crown: 'none' } }] },
]);

const middle = (o: readonly number[]): [number, number] => { let x = 0, z = 0; const n = o.length / 2; for (let i = 0; i < n; i++) { x += o[i * 2]! / n; z += o[i * 2 + 1]! / n; } return [x, z]; };

/** Puts the shapes into the file. Blocks that nothing replaces leave the list, and the shops move up with their buildings. */
export function reshape(file: BuildingsFile, keys: string[], log: (s: string) => void = () => {}): void {
  const B = file.buildings, gone = new Set<number>(); let made = 0;
  for (const s of SHAPES) {
    const mine = B.flatMap((b, i) => { if (b.osm !== s.osm || b.y1 <= s.from + 0.1 || gone.has(i)) return []; const [x, z] = middle(b.outer); return !s.at || Math.hypot(x - s.at[0], z - s.at[1]) < s.at[2] ? [i] : []; }); if (!mine.length) { log(`!! shapes: nothing left of ${s.name} (${s.osm})`); continue; }
    const like = { ...B[mine.reduce((a, i) => (B[i]!.tier < 2 && (B[a]!.tier === 2 || B[i]!.y1 > B[a]!.y1) ? i : a))]! }, free: number[] = [];
    for (const i of mine) { const b = B[i]!; if (b.y0 < 0.5) { b.y1 = s.from; b.roof = 0; } else free.push(i); }
    for (const p of s.pieces) {
      const lean = p.ring.some((q) => q.length > 2), tier = p.tier ?? 1, look = { style: like.style, wall: like.wall, glass: like.glass, trim: like.trim, floorH: like.floorH, bayW: like.bayW, use: like.use, balcony: p.skin?.bal === 'none' ? 0 : Math.max(like.balcony, p.skin?.bal ? 1 : 0), ...p.look }, skin = { ...like.skin, ...p.skin };
      const r: BuildingRec = { ...(tier < 2 && (p.name ?? like.name) ? { name: p.name ?? like.name! } : {}), osm: s.osm, outer: p.ring.flatMap((q) => [r2(q[0]), r2(q[1])]), y0: p.y0, y1: p.y1, ...look, groundH: 4, roof: 0, tier, seed: p.seed ?? like.seed, frontage: [], ...(Object.keys(skin).length && tier < 2 ? { skin } : {}), ...(lean ? { crest: p.ring.flatMap((q) => (q.length > 2 ? [r2(q[2]!), r2(q[3]!), r2(q[4]!)] : [r2(q[0]), p.y1, r2(q[1])])) } : {}), ...(p.bare ? { bare: true as const } : {}) };
      const at = free.shift(); if (at === undefined) { B.push(r); keys.push(`${keys[mine[0]!]}+shape${made}`); } else B[at] = r; made++;
    }
    for (const i of free) gone.add(i);
  }
  if (gone.size) { const to = new Int32Array(B.length); let n = 0; for (let i = 0; i < B.length; i++) { to[i] = gone.has(i) ? -1 : n; if (!gone.has(i)) { B[n] = B[i]!; keys[n] = keys[i]!; n++; } } B.length = n; keys.length = n; for (const q of file.shops) { q.b = to[q.b]!; if (q.b < 0) throw new Error(`a shop stood on a block that is gone: ${q.name}`); } }
  log(`shapes: ${SHAPES.length} towers in ${made} pieces, ${gone.size} old blocks gone`);
}
