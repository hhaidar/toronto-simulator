/**
 * Petrol stations: where they stand and what makes each of them different. stations.ts builds them all from the same parts, so a new one is a new entry here.
 * Roofs, shops and driveways after OpenStreetMap (ODbL) and the City's survey (Open Government Licence – Toronto), looks after photographs (docs/credits/landmarks.md).
 * World coordinates, but for what belongs to the roof: `rows`, `pumps`, `boards` and `link` are told in its own frame, which stands at (x, z) and is turned by `yaw`.
 * Kept free of models: grounds.ts, beds.ts and the tools read it too.
 */
import { WORLD } from '../../shared/geo-ref.ts';
import type { FacadeStyleId, RGB } from '../../shared/city-types.ts';
import { FacadeStyle, TreeSpecies } from '../../shared/city-types.ts';
import type { Bay, Ground } from './grounds.ts';

export type Brand = 'petro' | 'shell' | 'esso';
/** Side of a roof, counted as the edges of its ring: 0 west, 1 south, 2 east, 3 north in its own frame. */
export type Side = 0 | 1 | 2 | 3;
export type StationThing = 'lamp' | 'ice' | 'propane' | 'air' | /** advertisement on the pavement */ 'promo' | 'bin' | /** yellow post */ 'post' | /** jugs of washer fluid */ 'washer' | /** for paying at the pump */ 'cabinet' | 'board' | /** white pickets */ 'fence' | /** brown boards */ 'planks';
export interface StationShop {
  /** Which record of the city becomes the shop, see grounds.ts. */ osm: string; at: [number, number]; ring: number[]; y1: number; bays: Bay[];
  /** Lettering above the front: words, edge of the ring, middle along it, width. */ sign: [string, number, number, number][];
  /** The skin, where it is not the company's own (stations-shops.ts): plaster under a light box, or a brown mansard. */ look?: 'plaster' | 'mansard'; /** Where more than the shop belongs to the record: height of the shop, of the floors over it. */ ground?: number; floor?: number; wall?: RGB; trim?: RGB; style?: FacadeStyleId;
}
/** A kerbed island on which the roof stands: where it lies across the roof, first and last z, pumps and square columns along it. */
export interface Isle { x: number; z0: number; z1: number; pumps: number[]; posts: number[] }
/** Panels of a price sign between two posts, from the top. */
export type SignPanel = 'seven' | 'circle' | 'petro' | 'esso' | 'self' | 'fuel' | 'bank';
export interface Station {
  id: string; brand: Brand; name: string; blurb: string;
  /** Middle of the roof over the pumps, and how it is turned. */ x: number; z: number; yaw: number;
  /** Half its length along x and z, radius of the corners, underside and top. */ hx: number; hz: number; r: number; under: number; top: number;
  /** Rows of pumps: where they lie across the roof, and where the pumps stand along each. */ rows: number[]; pumps: number[];
  /** Instead of rows: islands told one by one, with the columns of the roof on them. */ isles?: Isle[]; /** Bins beside the columns; red wings with the name of the fuel over the pumps. */ bins?: true; wings?: true;
  /** Sides of the roof that end in a half-round tube; the others are flat, with raised letters. */ tubes?: Side[];
  /** Panels with the name on the edge of the roof: side, metres from its middle. */ boards: [Side, number][];
  /** Low roof over to the shop: x0, z0, x1, z1, underside. */ link?: [number, number, number, number, number];
  /** Price sign: place, direction, height; what a litre costs. */ sign: [number, number, number, number]; price: string; /** What hangs between its two posts, and half its width. */ panels?: SignPanel[]; wide?: number;
  /** Points inside generic buildings that this replaces (roofs that the City's model fills down to the ground). */ gone: [number, number][];
  shop?: StationShop;
  /** Asphalt or concrete the cars drive on: no tree, lamp or bench of the city stands there. */ yard?: number[]; /** All of it is concrete; otherwise only the floor under the roof. */ concrete?: true;
  /** Lowered kerbs: middle on the kerb line, direction of the road (yaw), width. */ ways?: [number, number, number, number][];
  /** Beds with a kerb round them: outline, what lies in them, shrubs [kind of planting.ts, x, z, turn, size]. */ beds?: { ring: number[]; soil: 'mulch' | 'gravel'; /** Height of the rim, where it is a low stone wall. */ wall?: number; shrubs: [string, number, number, number, number][] }[];
  /** White lines of the places to park: x0, z0, x1, z1. */ lines?: number[][]; /** They are yellow. */ yellow?: true;
  /** Trees that the city's inventory does not know, as in streets.json: x, z, height, radius of the crown, species. */ trees?: [number, number, number, number, number][];
  /** [what, x, z, direction, length] */ things?: [StationThing, number, number, number, number?][];
}

/** A clipped hedge, one plant a metre. */
const hedge = (x0: number, z0: number, x1: number, z1: number, size = 0.72): [string, number, number, number, number][] => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / size)); return Array.from({ length: n }, (_, i) => { const t = (i + 0.5) / n; return ['yew', x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, Math.atan2(-(z1 - z0), x1 - x0) + (i & 1 ? Math.PI : 0), size]; }); };

const ALL: Station[] = [
  {
    id: 'petro-spadina', brand: 'petro', name: 'Petro-Canada', blurb: 'Petrol station at Spadina and Clarence Square, one of the last of downtown.',
    x: -1102, z: -63, yaw: 0, hx: 9.8, hz: 5.3, r: 2.6, under: 4.3, top: 5.42, rows: [-5.2, 5.2], pumps: [2.7, -2.7], boards: [[1, -5.2], [0, 0]], link: [-4.35, -14.45, 4.65, -4.9, 3.3], sign: [-1112.5, -80.2, 0, 6.4], price: '158.9', gone: [],
    shop: { osm: 'w104946134', at: [-1100, -81], ring: [-1106.33, -83.88, -1106.33, -77.47, -1093.13, -77.47, -1093.13, -83.88], y1: 4.05, bays: [{ e: 1, u0: 0.55, u1: 8.75, name: 'Neighbours', kind: 'convenience', type: 'convenience' }, { e: 0, u0: 2.45, u1: 5.95, name: 'Neighbours', kind: 'convenience', type: 'convenience' }], sign: [['Neighbours', 1, 11.1, 2.7], ['Neighbours', 0, 4.2, 2.3]] },
    yard: [-1106.32, -45.34, -1106.67, -45.45, -1106.92, -45.77, -1106.84, -47.93, -1107.09, -48.54, -1107.5, -48.99, -1108.03, -49.29, -1112.52, -50.36, -1114.14, -51.12, -1116.17, -51.61, -1116.39, -51.95, -1116.24, -56.25, -1116.12, -56.62, -1115.79, -56.86, -1114.9, -57.25, -1112.4, -57.25, -1112.4, -67.45, -1114.9, -67.45, -1115.14, -67.53, -1115.5, -67.72, -1115.7, -68.07, -1115.32, -76.32, -1115.19, -76.67, -1114.87, -76.91, -1113.37, -76.6, -1106.25, -76.6, -1106.25, -77.4, -1093.05, -77.4, -1093.05, -77.18, -1089.04, -77.18, -1088.68, -77.06, -1088.42, -76.74, -1088.2, -50.73, -1088.3, -50.39, -1088.62, -50.13, -1094.98, -50.28, -1095.49, -50.11, -1095.9, -49.77, -1096.18, -49.31, -1096.29, -48.78, -1096.21, -48.24, -1095, -45.52, -1095.11, -45.12, -1095.42, -44.85],
    ways: [[-1118.14, -54.25, 1.5434, 5.6], [-1117.65, -72.6, 1.5434, 7.6], [-1100.9, -42.84, 3.122, 10.4]],
    beds: [
      { ring: [-1114.75, -67.35, -1114.75, -57.35, -1112.45, -57.35, -1112.45, -67.35], soil: 'mulch', shrubs: hedge(-1112.95, -66.9, -1112.95, -57.9) },
      { ring: [-1113.2, -50.1, -1113.2, -47.8, -1112.2, -46.8, -1107.35, -46.6, -1107.3, -47.9, -1107.6, -48.55, -1108.15, -48.85, -1112.4, -49.85], soil: 'mulch', shrubs: [['box', -1112.1, -48.9, 0.4, 1.25], ['box', -1111, -47.7, 1.9, 1.2], ['box', -1110.1, -48.5, 2.7, 1.3], ['box', -1109, -47.5, 0.9, 1.2], ['box', -1108.2, -48, 3.6, 1.25]] },
    ],
    things: [['lamp', -1111.6, -77.6, 0], ['lamp', -1112.1, -57.9, 3.14], ['fence', -1113.7, -84.3, 0, 7.2], ['fence', -1093.05, -79.4, 0, 4.7], ['ice', -1106.95, -82.65, 1.5708], ['propane', -1096.4, -76.9, 3.1416], ['washer', -1107.2, -58.95, 3.1416], ['air', -1088.9, -66, 1.5708]],
  },
  {
    id: 'shell-spadina', brand: 'shell', name: 'Shell', blurb: 'Petrol station at Spadina and Wellington, among the old warehouses of the garment district.',
    x: -1162.88, z: -30.29, yaw: -0.0243, hx: 6.39, hz: 3.79, r: 0, under: 4.39, top: 5.68, rows: [-3.5, 3.5], pumps: [2.15, -2.15], boards: [[1, 4.1]], sign: [-1152.3, -28.6, 0, 4.9], price: '157.9', gone: [[-1162.88, -30.29]],
    shop: { osm: 'w104945740', at: [-1176.5, -38], ring: [-1179.84, -47.88, -1179.85, -45.8, -1180.92, -45.81, -1181.06, -29.28, -1172.41, -29.21, -1172.25, -47.82], y1: 5.47, bays: [{ e: 4, u0: 2.1, u1: 12.1, name: 'Shell Select', kind: 'convenience', type: 'convenience' }], sign: [['Shell Select', 4, 7.1, 3.4]] },
    yard: [-1172.15, -47.9, -1172.31, -29.1, -1177.5, -29.14, -1177.67, -25.99, -1177.57, -20.3, -1181.1, -20.5, -1181.1, -10.85, -1168.96, -10.55, -1168.5, -11.1, -1168.48, -12.9, -1163.22, -12.91, -1163.22, -10.37, -1162.61, -9.94, -1150.87, -9.88, -1150.86, -8.14, -1150.51, -7.52, -1148.91, -7.43, -1148.33, -7.75, -1147.87, -8.97, -1147.91, -16.55, -1147.66, -17.48, -1147.64, -22.42, -1148.09, -23.08, -1149.3, -23.15, -1149.85, -23.41, -1151.68, -24.3, -1153.93, -25.99, -1154.74, -27.17, -1155.2, -28.9, -1155.5, -30.3, -1155.3, -31.9, -1154.54, -33.32, -1153.07, -34.65, -1149.58, -36.73, -1149.4, -37.1, -1149.35, -46.98, -1149.96, -47.42, -1170.94, -47.9], concrete: true,
    ways: [[-1146.96, -42.1, -1.5743, 9.4], [-1147.05, -15.8, -1.5743, 11.6], [-1157.2, -3.22, 3.1184, 10.6]],
    beds: [{ ring: [-1150.35, -36.1, -1153.0, -34.45, -1154.4, -33.15, -1155.1, -31.8, -1155.3, -30.3, -1155, -28.95, -1154.55, -27.3, -1153.75, -26.2, -1151.6, -24.6, -1150.35, -23.95], soil: 'gravel', shrubs: [['juniper', -1151.4, -25.6, 0.3, 0.8], ['tuft', -1153.4, -30.9, 1, 1.2], ['tuft', -1151.2, -27.6, 2, 1.1], ['spirea', -1152.6, -32.2, 1.1, 0.85], ['juniper', -1151.5, -34.4, 2.2, 0.85]] }, { ring: [-1168.4, -12.85, -1168.4, -10.5, -1163.3, -10.35, -1163.3, -12.85], soil: 'mulch', shrubs: [['juniper', -1167.6, -11.7, 0.4, 0.9], ['spirea', -1166.4, -12, 1.9, 0.85], ['juniper', -1163.95, -12.1, 2.7, 0.75]] }],
    lines: [-20.1, -17.6, -15.1, -12.6].map((z) => [-1180.9, z, -1175.9, z]),
    things: [['cabinet', -1159.3, -27.05, 3.1416], ['board', -1153.15, -27.05, 3.5], ['ice', -1174.4, -28.7, 3.1416], ['propane', -1171.75, -44.2, -1.5708], ['fence', -1184, -29.4, 0, 2.9], ['air', -1171.8, -46.6, -1.5708]],
  },
  {
    id: 'petro-jarvis', brand: 'petro', name: 'Petro-Canada', blurb: 'Petrol station at Jarvis and Richmond.',
    x: 848.7, z: -434.2, yaw: 0, hx: 5.9, hz: 15.3, r: 2.7, under: 4.4, top: 5.55, rows: [-3.2, 3.2], pumps: [6.7, -6.7], boards: [[0, 8.2], [1, 0]], link: [5.5, -2.6, 18.65, 6.7, 3.4], sign: [828.6, -449.3, 0, 6.4], price: '158.9', gone: [],
    shop: { osm: 'w184352644', at: [848.7, -430], ring: [867.33, -445, 867.33, -426.4, 879.6, -426.5, 879.4, -445.1], y1: 4.15, bays: [{ e: 0, u0: 7.75, u1: 16.35, name: 'Petro-Canada', kind: 'convenience', type: 'convenience' }], sign: [['Petro-Canada', 0, 3.9, 3.4]] },
    yard: [823.9, -439, 823.9, -447.85, 824.32, -448.45, 828.62, -448.47, 829.64, -449.33, 834.11, -449.61, 834.54, -450.5, 834.88, -450.73, 867.29, -450.4, 867.55, -450.09, 867.58, -446.59, 867.25, -445.1, 867.25, -426.3, 876.08, -426.05, 876.34, -425.74, 876.24, -412.94, 875.81, -412.33, 868.55, -412.34, 867.53, -411.76, 867.17, -411.03, 866.67, -409.64, 858.62, -409.5, 858.01, -409.92, 857.64, -413.12, 856.79, -414.36, 854.42, -415.44, 842.9, -415.95, 840.26, -416.75, 838.48, -417.88, 828.67, -426.06, 827.41, -427.74, 826.85, -429.2, 826.94, -435.47, 826.23, -437.87, 825.19, -438.54],
    ways: [[821.35, -443.6, 1.5593, 9], [862.6, -407.83, 3.1531, 8.6]],
    beds: [{ ring: [827.05, -435.6, 827, -429.25, 827.55, -427.85, 828.8, -426.2, 838.55, -418.05, 839.35, -418.95, 829.75, -426.95, 828.65, -428.4, 828.25, -429.5, 828.3, -435.6], soil: 'mulch', wall: 0.5, shrubs: [['yew', 827.6, -434.4, 1.57, 0.7], ['spirea', 827.65, -430.4, 0.4, 0.8], ['juniper', 830.6, -425.5, 0.7, 0.8], ['spirea', 833.2, -423.3, 2.1, 0.8], ['juniper', 836.6, -420.5, 1.2, 0.8]] }],
    trees: [[827.62, -433.1, 6.4, 1.9, TreeSpecies.HoneyLocust], [831.15, -425.05, 6.9, 2.1, TreeSpecies.HoneyLocust], [837.45, -419.75, 6.1, 1.9, TreeSpecies.HoneyLocust]],
    things: [['lamp', 833.2, -448.9, 0], ['lamp', 875.4, -414.6, 3.14], ['ice', 866.75, -441.6, 1.5708], ['propane', 866.8, -443.8, 1.5708], ['washer', 845.5, -425.95, 3.1416], ['planks', 835.4, -450.2, 0, 31]],
  },
  // ---- west of Bathurst Street: an island with a pump and a column each, after photographs --------------------------------------------------------------------------
  { // roof after the map and the air photograph, whose two crossbeams give the columns; pump beside its column as at Victoria Park & Danforth (guess)
    id: 'esso-lake-shore', brand: 'esso', name: 'Esso', blurb: 'Petrol station at Bathurst Street and Lake Shore Boulevard, by the way down to the island airport.',
    x: -1791.7, z: 718.9, yaw: -0.628, hx: 4.08, hz: 7.66, r: 0, under: 4.6, top: 5.65, rows: [], pumps: [], isles: [{ x: 0, z0: 2.55, z1: 6.75, pumps: [5.75], posts: [3.85] }, { x: 0, z0: -5.15, z1: -0.95, pumps: [-1.95], posts: [-3.85] }], bins: true, wings: true,
    boards: [[2, 1], [0, -1]], sign: [-1787, 709.9, -0.628, 5.6], panels: ['circle', 'esso', 'self', 'fuel'], price: '148.9', gone: [[-1791.7, 718.9]],
    ways: [[-1804.77, 702.56, 0.1411, 9], [-1776.02, 720.29, -1.068, 5.2]],
  },
  { // roof after the City's survey; islands, columns and pumps measured in a photograph
    id: 'petro-queen-walnut', brand: 'petro', name: 'Petro-Canada', blurb: 'Petrol station on Queen Street West at Walnut Avenue.',
    x: -2362.3, z: -548.08, yaw: -1.15, hx: 4.08, hz: 4.45, r: 0, under: 4.5, top: 5.85, rows: [], pumps: [], isles: [{ x: 0, z0: 2.1, z1: 4.75, pumps: [3.8], posts: [2.72] }, { x: 0, z0: -4.75, z1: -2.1, pumps: [-3.8], posts: [-2.72] }],
    tubes: [1, 3], boards: [[1, 0.35]], sign: [-2370.6, -552.6, 1.5708, 6.2], panels: ['seven', 'petro', 'self', 'bank'], price: '170.9', gone: [[-2362.3, -548.2]],
    shop: { osm: 'w112654729', at: [-2358, -531], ring: [-2368.24, -536.41, -2368.35, -526.69, -2360.05, -526.59, -2360.04, -527, -2347.59, -526.86, -2347.49, -536.18], y1: 9.97, ground: 4.95, floor: 5.02, style: FacadeStyle.BrickVictorian, wall: [122, 84, 66], trim: [70, 62, 58], look: 'plaster', bays: [{ e: 5, u0: 0.8, u1: 8.1, name: '7-Eleven', kind: 'convenience', type: 'convenience' }], sign: [] },
    yard: [-2371.1, -555.94, -2372.48, -554.42, -2372.97, -552.66, -2373.3, -530, -2368.4, -530, -2368.35, -536.5, -2347.4, -536.27, -2340.78, -536.2, -2340.4, -537, -2340.4, -539.3, -2341, -539.6, -2341.73, -555.17, -2342.36, -555.58],
    ways: [[-2374.66, -544, 1.5531, 8.6], [-2352.8, -559.05, -0.0094, 7]],
    things: [['promo', -2367.9, -541.6, 1.9], ['promo', -2371.4, -549.6, 1.45], ['promo', -2357.46, -550.24, 1.9], ['ice', -2362.85, -537.0, 0.0111], ['bin', -2355.9, -536.9, 0], ['bin', -2360.6, -537.0, 0], ['board', -2361.45, -537.1, 0.06]],
  },
  { // no roof over the cars: two columns carry a narrow beam along one island (photographs and air photograph)
    id: 'esso-dundas-claremont', brand: 'esso', name: 'Esso', blurb: 'Petrol station on Dundas Street West at Claremont Street.',
    x: -2206.6, z: -1138.8, yaw: Math.PI / 2, hx: 0.6, hz: 3.05, r: 0, under: 4.05, top: 4.68, rows: [], pumps: [], isles: [{ x: 0, z0: -3.75, z1: 3.75, pumps: [1.12, -1.12], posts: [2.4, -2.4] }],
    boards: [[0, 1], [2, -1]], sign: [-2218.6, -1139.8, 1.5708, 6.1], panels: ['seven', 'esso', 'self', 'fuel'], wide: 1.35, price: '148.9', gone: [[-2203.5, -1139.3]],
    shop: { osm: 'w284759736', at: [-2194, -1125], ring: [-2205.48, -1130.76, -2205.76, -1120.48, -2184, -1119.93, -2183.74, -1130.23], y1: 5.6, wall: [126, 84, 66], trim: [52, 38, 30], look: 'mansard', bays: [{ e: 3, u0: 0.35, u1: 14.7, name: '7-Eleven', kind: 'convenience', type: 'convenience' }], sign: [] },
    yard: [-2219.64, -1143.28, -2220.06, -1142.66, -2220.22, -1135.84, -2223.98, -1135.85, -2224.41, -1135.24, -2224.49, -1125.91, -2223.9, -1125.43, -2223.88, -1121.06, -2223.28, -1120.63, -2206.19, -1120.53, -2205.75, -1121.13, -2205.55, -1130.85, -2183.6, -1130.3, -2183.13, -1130.55, -2182.96, -1142.08, -2183.58, -1142.52, -2191.94, -1142.81],
    ways: [[-2226.13, -1130.2, 1.5629, 7.6], [-2212.4, -1146.05, -0.0239, 8], [-2189.2, -1145.5, -0.0239, 6]],
    lines: [-1132.6, -1135.3, -1138, -1140.7].map((z) => [-2188.6, z + 0.12, -2183.5, z]), yellow: true,
    things: [['washer', -2191.9, -1131.25, 0.0244], ['washer', -2193.1, -1131.28, 0.0244], ['post', -2206.6, -1132.3, 0], ['post', -2183.6, -1131.9, 0], ['bin', -2205.2, -1131.4, 0]],
  },
];

/** Those that stand on the ground we have. */
export const STATIONS: readonly Station[] = ALL.filter((s) => s.x > WORLD.minX + 30 && s.x < WORLD.maxX - 30 && s.z > WORLD.minZ + 30 && s.z < WORLD.maxZ - 30);

/** From the frame of a station into the world, and back. */
export const toWorld = (s: Station, x: number, z: number): [number, number] => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + x * c + z * n, s.z - x * n + z * c]; };
export const toOwn = (s: Station, x: number, z: number): [number, number] => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), a = x - s.x, b = z - s.z; return [a * c - b * n, a * n + b * c]; };
export const ownRing = (s: Station, r: readonly number[]): number[] => { const o: number[] = []; for (let i = 0; i < r.length; i += 2) o.push(...toOwn(s, r[i]!, r[i + 1]!)); return o; };

const WHITE: RGB = [226, 226, 221], TRIM: Record<Brand, RGB> = { petro: [186, 22, 34], shell: [240, 190, 20], esso: [205, 24, 22] };
/** The shops, as ground floors of the city (grounds.ts): their records keep their place in the list. */
export const STATION_SHOPS: Ground[] = STATIONS.flatMap((s) => (s.shop ? [{ id: s.id, osm: s.shop.osm, at: s.shop.at, ring: s.shop.ring, y1: s.shop.y1, groundH: s.shop.ground ?? s.shop.y1, ...(s.shop.floor && { floorH: s.shop.floor }), style: s.shop.style ?? FacadeStyle.ModernPodium, wall: s.shop.wall ?? WHITE, trim: s.shop.trim ?? TRIM[s.brand], hall: 'convenience', bayW: 3, frontage: [...new Set(s.shop.bays.map((b) => b.e))].sort((a, b) => a - b), bays: s.shop.bays }] : []));
/** Outlines of these shops: their names are part of the model, the sign maker leaves them alone. */
export const STATION_FRONTS: number[][] = STATIONS.flatMap((s) => (s.shop ? [s.shop.ring] : []));
/** The roofs, for the crowns of street trees. */
export const STATION_ROOFS: number[][] = STATIONS.map((s) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].flatMap(([a, b]) => toWorld(s, a! * s.hx, b! * s.hz)));
/** Top of the rim of a bed; the soil lies 5 cm lower. */
export const rimOf = (b: { wall?: number }): number => b.wall ?? 0.29;
/** Outlines of the beds: no lawn or asphalt of tools/data/yards.ts lies in them. */
export const STATION_BEDS: readonly number[][] = STATIONS.flatMap((s) => (s.beds ?? []).map((b) => b.ring));
/** Their own trees. */
export const STATION_TREES = STATIONS.flatMap((s) => s.trees ?? []);
/** What grows in the beds: kind, x, y, z, turn, size. */
export const STATION_SHRUBS: [string, number, number, number, number, number][] = STATIONS.flatMap((s) => (s.beds ?? []).flatMap((b) => b.shrubs.map(([k, x, z, turn, size]): [string, number, number, number, number, number] => [k, x, rimOf(b) - 0.05, z, turn, size])));
