/**
 * Plan of The Well between Front Street West, Spadina Avenue, Wellington Street West and Draper Street, in world metres: levels, the edges of the covered
 * lane and of the sunken street in it, footprints at pavement level and the houses that rise over them. Outlines after OpenStreetMap, heights and
 * upper storeys after the City's 3D massing (docs/credits/buildings.md). The shops with their rooms are in halls.ts, all names that start with `well`.
 */
import type { RGB } from '../../shared/city-types.ts';
import type { Skin } from '../../shared/skin.ts';
import { FacadeStyle, rec, type BuildingRec } from './facade.ts';
import { ringRect } from './kit.ts';

/** Floors: sunken street, pavement, gallery, the storey over it; top of the brick fronts on the lane; underside of the office block that spans the lane. */
export const LV = { low: -5.45, up: 0.15, gallery: 5.75, third: 11.35, brick: 15.5, soffit: 12 } as const;

// ---- the lane -------------------------------------------------------------------------------------------------------------------------------------------
/** Front of the piers on the north side, west to east: West Avenue to East Avenue, East Avenue to the end of the brick, from there to the corner of Spadina Avenue. */
export const NORTH_W = [-1326.2, 70.2, -1283.4, 71], NORTH_E = [-1270.6, 72.85, -1254.1, 76.95, -1238.7, 82.65, -1224.2, 89.25], NORTH_C = [-1224.2, 89.25, -1219.2, 91.55, -1165, 121.85];
/** Fronts of the shops behind them. */
export const BACK_W = [-1325.6, 66.4, -1283.8, 67.6], BACK_E = [-1269.66, 69.07, -1252.95, 73.22, -1237.21, 79.04, -1222.58, 85.7], BACK_C = [-1222.58, 85.7, -1217.43, 88.07, -1165.5, 117.09];
/** Edge of the pavement over the sunken street on the south side, west to east. */
export const EDGE_W = [-1333.2, 78.7, -1283.4, 79.2], EDGE_E = [-1271.2, 83.9, -1257.3, 87.3, -1242.9, 92.7, -1228.8, 99.1, -1177.7, 126.8];
/** Shops on the south side under the office block, west to east. */
export const SOUTH = [-1270.4, 91.3, -1267.9, 90.3, -1252.8, 93.9, -1236.3, 99.7, -1167.2, 135.7];
/** West Avenue: the opening in the middle, its stairs at both ends. */
export const WEST = { x0: -1343.6, x1: -1333.2, z0: 48, z1: 122, stair: 13.4 } as const;
/** End of the lane's opening at the corner, where the escalators come up: north, south. */
export const END = [-1172.6, 117.6, -1177.7, 126.8];
/** The pavement has these holes; East Avenue crosses the sunken street between them. */
export const PIT_W = [WEST.x0, WEST.z0, WEST.x0, WEST.z1, WEST.x1, WEST.z1, ...EDGE_W, NORTH_W[2]!, NORTH_W[3]!, NORTH_W[0]!, NORTH_W[1]!, WEST.x1, 70.2, WEST.x1, WEST.z0];
export const PIT_E = [-1271.2, 72.78, ...EDGE_E, END[0]!, END[1]!, -1219.2, 91.55, -1224.2, 89.25, -1238.7, 82.65, -1254.1, 76.95];
/** Footbridges at pavement level: middle of each, where walkers cross. */
export const CROSS = { west: -1330, mid: [-1246.4, 79.85, -1250.2, 90.1] } as const;
/** Plan of the glass roof, and which of its sides lie on a building. */
export const ROOF = [-1350.4, 45, -1350.2, 104.9, -1351.2, 125.2, -1326.3, 125.4, -1325.75, 86, -1324.6, 83, -1321.9, 81.4, -1302.7, 81, -1286.6, 81.5, -1283.9, 82.6, -1282.8, 85.2, -1282.8, 91, -1270.4, 91.4, -1267.1, 91.75, -1229.4, 92.35, -1219.2, 91.55, -1224.2, 89.25, -1238.7, 82.65, -1254.1, 76.95, -1270.6, 72.85, -1270.6, 65.6, -1283.4, 65.4, -1283.4, 71, -1326.2, 70.2, -1326.2, 45.2];

// ---- footprints at the pavement ------------------------------------------------------------------------------------------------------------------------------
export const CREAM = { x0: -1326.95, x1: -1282.75, r: 4.2, ring: [-1325.6, 81.3, -1326.95, 153.25, -1283.6, 150.65, -1282.75, 81.5] };
/** Shops of the cream house behind its arcades on West Avenue and on the lane. */
export const CREAM_IN = [-1321.8, 85.5, -1322.6, 146, -1326, 146.4, -1322.6, 152.5, -1287.7, 150.4, -1283.9, 146.5, -1283.1, 90, -1286.8, 85.5];
export const UMBER = [-1400.1, 99.4, -1402.4, 104, -1399, 154.2, -1397.1, 158.95, -1357, 156.7, -1353.2, 154.2, -1351.8, 151, -1351, 104.5, -1354.3, 100.7, -1354.2, 91.9, -1378.3, 91.9, -1378.5, 99.4];
export const UMBER_WEST = [-1400.1, 99.4, -1405.5, 101.8, -1401.9, 155.3, -1397.8, 158.7, -1399, 154.2, -1402.4, 104];
/** Brick bases on Wellington Street West: 455, 437, 425. The two last ones end behind the arcade. */
export const BASE_455 = [-1396.6, 21.8, -1397.8, 91.6, -1350.7, 91.8, -1350.3, 71.2, -1349.6, 22.5, -1366.6, 22.3, -1366.7, 25.1, -1379.6, 24.9, -1379.6, 22.1];
export const BASE_437 = [-1324.6, 22.9, -1325.4, 66.2, -1283.9, 67.4, -1283, 45.7, -1280.8, 36, -1280.5, 23.6, -1295.1, 23.4, -1295.2, 26.6, -1306.8, 26.4, -1306.8, 23.2];
export const BASE_425 = [-1270.6, 24, -1270.4, 68.7, -1269.7, 68.9, -1253, 73, -1237.3, 78.8, -1222.6, 85.5, -1221.7, 83.7, -1220.8, 24.8, -1243.6, 24.4, -1243.6, 27.6, -1254.6, 27.4, -1254.6, 24.2];
/** Ground floors of the office block, south and north of the lane. */
export const BLOCK_S = [-1270.4, 91.3, -1271.3, 95.5, -1272.4, 139.2, -1272.2, 146.7, -1270.5, 148.4, -1267.8, 148.9, -1243.1, 146.75, -1231.8, 146.1, -1168.8, 141.85, -1167.2, 141.6, -1166.1, 140.1, -1165.6, 138.5, -1166.2, 136.8, -1167.2, 135.7, -1236.3, 99.7, -1252.8, 93.9, -1267.9, 90.3];
export const BLOCK_N = [-1210.6, 84, -1210.5, 91.9, -1165.5, 117.09, -1163.6, 117.8, -1161, 117.8, -1159.7, 116.6, -1159.2, 75.2, -1159, 62, -1186.8, 62.4, -1193, 62.9, -1194.6, 68, -1194.7, 84];
/** The same block from the third floor up: it covers the lane. The front on Front Street, west to east, and the one on Spadina Avenue, south to north. */
export const FRONT = [-1272.2, 149.1, -1243.9, 149.6, -1229.8, 148.7, -1157.9, 144], SPADINA = [-1157.9, 144, -1157, 62.9];
export const OVER = [...FRONT, -1157, 62.9, -1192.9, 62.4, -1193, 83.7, -1208.7, 83.5, -1208.8, 92.7, -1230.1, 92.4, -1267.1, 91.8, -1270.1, 93.2, -1271.3, 95.9];
/** The three slabs: outline, underside, top, number of crossed bays on the narrow ends. */
export const SLABS = [
  { x0: -1209.5, x1: -1189.6, z0: 83.8, z1: 143, y0: 31.5, y1: 171, n: 8 }, { x0: -1189.6, x1: -1170.4, z0: 78, z1: 136, y0: 34.5, y1: 120.9, n: 5 }, { x0: -1170.4, x1: -1157.4, z0: 72.3, z1: 128.2, y0: 31.5, y1: 84.1, n: 3 },
] as const;

// ---- upper storeys --------------------------------------------------------------------------------------------------------------------------------------------
type Upper = readonly [y0: number, y1: number, ring: readonly number[]];
/** From the City's massing: flats over the office block, plant rooms, the tower and the house on Front Street, the houses on Wellington Street West with their brick corners. */
const UPPER: Record<'home' | 'plant' | 'tower' | 'low' | 'white' | 'brick' | 'grey' | 'steel', readonly Upper[]> = {
  home: [
    [37.8, 160.5, [-1255.8, 92, -1269.1, 143.2, -1272.1, 142.8, -1272.1, 144.7, -1247, 143.1, -1233.8, 92.3]],
    [37.8, 69.9, [-1247, 143.1, -1272.1, 144.7, -1270.2, 150.1, -1248.4, 148.7]],
  ],
  plant: [
    [160.5, 168.1, [-1256.8, 121.1, -1260.3, 134.7, -1250.1, 137.3, -1249.2, 134.1, -1253.8, 132.8, -1252.8, 128.9, -1250.1, 129.6, -1248.5, 123.3]],
    [171, 175.9, [-1190.8, 71.6, -1193, 72.4, -1193.2, 83.6, -1208.5, 83.3, -1208.5, 85.2, -1204.4, 85.3, -1204.6, 97.5, -1197.9, 97.6, -1197.8, 94.3, -1192.8, 94.4, -1192.7, 88.3, -1188.6, 88.4, -1188.9, 72.4]],
    [171, 175.3, [-1194, 130.7, -1194.1, 132.2, -1198.6, 132.1, -1198.7, 139.9, -1189.5, 140, -1189.3, 130.8]],
    [144.7, 149.7, [-1305.3, 121.1, -1316, 122.6, -1314, 136.6, -1303.2, 135.1]],
    [84.3, 90.4, [-1370.6, 127.3, -1370.8, 135, -1362.6, 135.1, -1362.5, 127.5]],
    [51.5, 55.5, [-1387, 46.3, -1387.3, 66.4, -1363.4, 66.7, -1363.4, 63.7, -1350.2, 64, -1350, 53.4, -1356.6, 53.3, -1356.5, 46.8]],
    [56, 60.5, [-1325, 47.1, -1325.2, 61.9, -1315.8, 62, -1315.8, 64.3, -1293.4, 64.6, -1293.1, 47.6]],
    [56.4, 60.8, [-1270.9, 47.1, -1271.2, 63.8, -1258.9, 64, -1258.9, 66.2, -1238, 66.5, -1237.8, 47.7]],
  ],
  tower: [
    [36, 140.2, [-1325.9, 95, -1326.1, 110.1, -1323, 109.9, -1317.8, 147.1, -1294.5, 145.7, -1297.6, 124.2, -1297.1, 124.2, -1298.1, 95.5]],
    [140.2, 144.7, [-1325.9, 95, -1326.1, 110.1, -1323, 109.9, -1317.8, 147.1, -1294.5, 145.7, -1297.6, 124.2, -1297.1, 124.2, -1298.1, 95.5]],
  ],
  low: [
    [29.2, 84.3, [-1378.3, 91.3, -1379.3, 153.9, -1353.8, 152.2, -1353.2, 154.4, -1353, 154.4, -1351.8, 152.1, -1351, 104.5, -1354.3, 100.7, -1354.2, 91.6]],
    [84.3, 89.5, [-1378.3, 91.3, -1379.3, 153.9, -1351.8, 152.1, -1351, 104.5, -1354.3, 100.7, -1354.2, 91.6]],
  ],
  white: [
    [16.2, 31.9, [-1366.6, 22.3, -1366.9, 39.2, -1370.3, 39.2, -1370.4, 42.5, -1376.5, 42.4, -1376.4, 39.1, -1379.8, 39, -1379.7, 29, -1396.8, 28.7, -1397.4, 70.5, -1363.5, 71, -1363.4, 68, -1357.7, 68.1, -1357.8, 71.1, -1350.3, 71.2, -1349.6, 22.5]],
    [31.9, 37.9, [-1396.8, 28.7, -1397.4, 70.5, -1363.5, 71, -1363.4, 68, -1357.7, 68.1, -1357.8, 71.1, -1350.3, 71.2, -1349.7, 29.4, -1366.7, 29.2, -1367, 42.6, -1379.9, 42.4, -1379.7, 29]],
    [37.9, 41.1, [-1396.8, 28.7, -1397.3, 66.2, -1357.7, 66.8, -1357.8, 71.1, -1350.3, 71.2, -1349.7, 29.4, -1366.7, 29.2, -1367, 42.6, -1379.9, 42.4, -1379.7, 29]],
    [41.1, 47.8, [-1396.8, 35.4, -1397.3, 66.2, -1357.7, 66.8, -1357.8, 71.1, -1350.3, 71.2, -1349.8, 36.1, -1366.8, 35.9, -1367, 42.6, -1376.5, 42.4, -1376.3, 35.7]],
    [47.8, 51.5, [-1397, 42.1, -1397.3, 66.2, -1357.7, 66.8, -1357.8, 71.1, -1350.3, 71.2, -1349.9, 42.8]],
  ],
  brick: [
    [16.2, 28.6, [-1396.6, 21.8, -1396.8, 28.7, -1379.7, 29, -1379.6, 22.1]],
    [15.5, 30.7, [-1295.1, 23.4, -1295.3, 30.8, -1280.7, 31.1, -1280.5, 23.6]],
    [15.5, 28.1, [-1324.6, 22.9, -1324.7, 30.4, -1306.9, 30.7, -1306.8, 23.2]],
  ],
  grey: [
    [15.5, 39.8, [-1324.7, 30.4, -1325.3, 69.6, -1320.3, 69.4, -1320.4, 67.7, -1315.9, 67.5, -1315.8, 64.3, -1297.4, 64.6, -1297.5, 69.7, -1291.6, 70.2, -1291.5, 68.6, -1285.5, 69.1, -1285.4, 64.8, -1284.8, 64.8, -1284.8, 58.6, -1283.7, 52.1, -1283.2, 45.6, -1282.4, 39.9, -1280.8, 40, -1280.7, 31.1, -1295.3, 30.9, -1295.5, 43.8, -1307.1, 43.6, -1306.9, 30.7]],
    [39.8, 42.8, [-1324.7, 30.4, -1325.3, 69.6, -1315.9, 69.3, -1315.8, 64.3, -1297.4, 64.6, -1297.4, 68, -1285.5, 69.1, -1282.1, 37.5, -1295.4, 37.3, -1295.5, 43.8, -1307.1, 43.6, -1306.9, 30.7]],
    [42.8, 52, [-1324.8, 36.7, -1325.3, 69.6, -1315.9, 69.3, -1315.8, 64.3, -1297.4, 64.6, -1297.4, 68, -1285.5, 69.1, -1283.1, 44, -1307.1, 43.6, -1307, 37]],
    [52, 56, [-1324.9, 43.4, -1325.3, 69.6, -1315.9, 69.3, -1315.8, 64.3, -1297.4, 64.6, -1297.4, 68, -1285.5, 69.1, -1283.1, 44]],
  ],
  steel: [
    [15.8, 37.1, [-1270.7, 31.6, -1271.3, 69.7, -1259, 69.9, -1258.9, 66.2, -1240.4, 66.5, -1240.4, 67.9, -1227.8, 68.1, -1227.3, 32.3, -1243.7, 32.1, -1243.8, 40.7, -1254.8, 40.6, -1254.7, 31.8]],
    [15.8, 31, [-1243.6, 24.4, -1243.7, 32.1, -1227.3, 32.3, -1227.2, 24.7]],
    [15.8, 31, [-1240.4, 67.9, -1240.5, 73.2, -1227.9, 73.4, -1227.8, 68.1]],
    [15.8, 28.4, [-1270.6, 24, -1270.7, 31.6, -1254.7, 31.8, -1254.6, 24.2]],
    [37.1, 40, [-1270.7, 31.6, -1271.3, 69.7, -1259, 69.9, -1258.9, 66.2, -1240.4, 66.5, -1240.4, 67.9, -1227.8, 68.1, -1227.3, 36.1, -1243.7, 35.9, -1243.8, 40.7, -1254.8, 40.6, -1254.7, 31.8]],
    [40, 43, [-1270.8, 35.4, -1271.3, 69.7, -1259, 69.9, -1258.9, 66.2, -1227.8, 66.7, -1227.3, 36.1, -1243.7, 35.9, -1243.8, 40.7, -1254.8, 40.6, -1254.8, 35.7]],
    [43, 49.1, [-1270.8, 35.4, -1271.3, 69.7, -1259, 69.9, -1258.9, 66.2, -1227.8, 66.7, -1227.5, 46, -1235.2, 45.8, -1235.1, 40.9, -1254.8, 40.6, -1254.8, 35.7]],
    [49.1, 56.4, [-1255.3, 40.6, -1255.3, 42.4, -1270.9, 42.2, -1271.3, 69.7, -1259, 69.9, -1258.9, 66.2, -1227.8, 66.7, -1227.5, 46, -1235.2, 45.8, -1235.1, 40.9]],
  ],
};
const TEAL: RGB = [54, 104, 106], SILVER: RGB = [168, 174, 178], BRICK: RGB = [134, 88, 72], UMBER_C: RGB = [84, 56, 47];
/** Flats of the three towers: dark glass, white balconies that change sides from storey to storey on the long fronts, none on the narrow ones. */
const stagger = (beat: number[]): Skin => ({ bal: 'chequer', beat, sides: 'EW', guard: 'clear', slab: 'white', deep: 1.6, band: 0.3, share: 0.25, lay: 'columns', panel: 'black', mull: 'thin', gloss: 3 });
const LOOK: Record<keyof typeof UPPER, Partial<BuildingRec> & { style: number }> = {
  home: { style: FacadeStyle.GlassCondo, use: 1, wall: [84, 78, 74], glass: [58, 70, 80], trim: [58, 58, 60], floorH: 3, bayW: 3, seed: 51336, balcony: 0.55, skin: stagger([2, 4, 1]) }, plant: { style: FacadeStyle.Mechanical, use: 0, wall: [118, 122, 126], glass: [70, 80, 88], trim: [92, 94, 98], floorH: 4, bayW: 3, seed: 51337 },
  tower: { style: FacadeStyle.GlassCondo, use: 1, wall: [92, 88, 86], glass: [54, 66, 76], trim: [54, 55, 58], floorH: 2.95, bayW: 2.87, seed: 26079, balcony: 0.79, skin: stagger([2, 4, 1]) }, low: { style: FacadeStyle.GlassCondo, use: 1, wall: [88, 86, 86], glass: [56, 70, 80], trim: [60, 62, 66], floorH: 2.95, bayW: 3.13, seed: 26324, balcony: 0.68, skin: stagger([2, 3, 1]) },
  white: { style: FacadeStyle.GlassCondo, use: 1, wall: [228, 231, 230], glass: [90, 108, 118], trim: [218, 220, 217], floorH: 2.95, bayW: 3.14, seed: 26901, balcony: 0.5, skin: { bal: 'columns', beat: [2, 4], guard: 'clear', slab: 'white', share: 0.35, panel: 'wall', mull: 'normal' } }, brick: { style: FacadeStyle.BrickWarehouse, use: 1, wall: BRICK, glass: [70, 80, 82], trim: [74, 66, 62], floorH: 3.4, bayW: 4.6, seed: 63664 },
  grey: { style: FacadeStyle.GlassCondo, use: 1, wall: [208, 211, 212], glass: [84, 108, 112], trim: [220, 223, 221], floorH: 2.95, bayW: 2.81, seed: 63664, balcony: 0.55, skin: { bal: 'columns', beat: [2, 3], guard: 'clear', slab: 'white', share: 0.3, panel: 'wall', mull: 'normal' } }, steel: { style: FacadeStyle.GlassCondo, use: 1, wall: [187, 192, 196], glass: [80, 106, 110], trim: [68, 71, 76], floorH: 2.95, bayW: 3.11, seed: 27660, balcony: 0.4, skin: { bal: 'columns', beat: [2, 3], guard: 'grey', slab: 'raw', share: 0.35, panel: 'trim', mull: 'normal' } },
};
const upper = (...kinds: (keyof typeof UPPER)[]): BuildingRec[] => kinds.flatMap((k) => UPPER[k].map(([y0, y1, ring]) => { const { style, ...o } = LOOK[k]; return rec([...ring], y0, y1, style as BuildingRec['style'], { ...o, tier: 1 }); }));
const NAME = { name: 'The Well', trim: SILVER };
const glassy = (ring: number[], y0: number, y1: number, seed: number, more: Partial<BuildingRec> = {}): BuildingRec => rec(ring, y0, y1, FacadeStyle.GlassCurtain, { ...NAME, wall: [150, 158, 160], glass: TEAL, floorH: 4.36, bayW: 1.5, tier: 1, seed, skin: { mull: 'thin', gloss: 4, spandrel: 0.24 }, ...more });
const bricks = (ring: number[], y0: number, y1: number, wall: RGB, seed: number): BuildingRec => rec(ring, y0, y1, FacadeStyle.BrickWarehouse, { ...NAME, use: 1, wall, glass: [70, 80, 82], trim: [70, 62, 58], floorH: 5.3, groundH: 5.6, bayW: 5.2, seed });

/** Office block: glass over the lane in steps, a dark storey, the three slabs with the round stair tower on their north side. */
export const OFFICE_BODIES = (): BuildingRec[] => [
  glassy([-1267.1, 91.8, -1270.1, 93.2, -1271.3, 95.9, -1272.2, 149, -1243.9, 149.5, -1229.8, 148.6, -1229.2, 144.9, -1228.4, 96.2, -1230.1, 92.4], LV.soffit, 37.75, 61), glassy([-1228.5, 99.3, -1229, 132.4, -1220.8, 135.6, -1213.7, 133.1, -1213.2, 103.5, -1208.8, 103.5, -1208.8, 99.7], LV.soffit, 33.45, 62), glassy([-1213.2, 103.5, -1213.7, 133.1, -1220.8, 135.6, -1229, 132.4, -1229.2, 141.3, -1209.5, 141.6, -1208.8, 103.5], LV.soffit, 30.95, 63),
  glassy([-1230.1, 92.4, -1228.4, 96.2, -1228.5, 99.3, -1208.8, 99.7, -1208.7, 92.8], LV.soffit, 26.4, 64), glassy([-1229.2, 141.3, -1230.8, 146.5, -1229.8, 148.6, -1209.6, 147.2, -1209.5, 141.6], LV.soffit, 26.05, 65), glassy([-1193, 77.4, -1193.2, 83.7, -1208.7, 83.5, -1209.6, 147.2, -1158, 143.9, -1157.1, 77.5], LV.soffit, 26.05, 66), glassy([-1192.9, 62.5, -1193, 77.4, -1157.1, 77.5, -1157.1, 63], LV.soffit, 21.5, 67, { glass: [70, 60, 58] }),
  glassy([-1207.6, 85.4, -1207.6, 141, -1191.4, 141, -1191.4, 134.2, -1172.2, 134.2, -1172.2, 126.4, -1159.2, 126.4, -1159.2, 74.1, -1172.2, 74.1, -1172.2, 79.8, -1187.4, 79.8, -1187.4, 85.4], 26.05, 34.5, 68, { wall: [40, 42, 44], glass: [30, 36, 40], floorH: 4.2 }), rec([-1193.2, 72.6, -1193.2, 83.7, -1188.8, 83.7, -1188.8, 72.6, -1189.5, 71.4, -1191, 70.9, -1192.5, 71.4], 26.05, 158, FacadeStyle.GlassCurtain, { ...NAME, wall: [226, 228, 228], glass: [70, 84, 92], floorH: 4.36, bayW: 1.4, tier: 1, seed: 69, skin: { mull: 'flush', gloss: 2, spandrel: 0.55 } }),
  ...SLABS.map((s, i) => glassy(ringRect(s.x0 + (i ? 0.02 : 0), s.z0, s.x1 - 0.02, s.z1), s.y0, s.y1, 70 + i, { bayW: 1.52, skin: { mull: 'thin', gloss: 5, spandrel: 0.2 } })), ...upper('home', 'plant'),
];
/** Everything west of East Avenue and north of the lane. `PANES` behind the modelled walls are added where the walls are. */
export const WEST_BODIES = (): BuildingRec[] => [bricks(BASE_455, 0, 16.25, BRICK, 71), bricks(BASE_437, 0, 15.45, BRICK, 72), bricks(BASE_425, 0, 15.75, BRICK, 73), bricks(UMBER_WEST, 0, 13.9, UMBER_C, 74), ...upper('tower', 'low', 'white', 'brick', 'grey', 'steel')];

/** Rings round the middles of the records this model replaces: the six addresses of The Well, not the old house at 24 Spadina Avenue. */
export const CLEAR = [ringRect(-1406, 15, -1224, 165), ringRect(-1224, 84, -1150, 155), ringRect(-1190, 63.5, -1150, 84)];
