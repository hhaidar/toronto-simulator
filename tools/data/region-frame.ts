/** Where the pictures from above lie: the two maps of the ground beyond the modelled square, the satellite scenes and the air photos they are made of. */
import { GEO, framed, toLatLon, unframed, WORLD } from '../../src/shared/geo-ref.ts';
import { SHEETS } from '../../src/shared/sheets.ts';
import { FAR as SKYLINE, NEAR as AROUND, WOODED } from '../../src/render/water/regionmaps.ts';

export type Box = [number, number, number, number];
/** A picture in world axes: north-west corner, metres per pixel, size. */
export interface Frame { x0: number; z0: number; cell: number; w: number; h: number }
const frame = ([x0, z0, cell, w, h]: readonly [number, number, number, number, number]): Frame => ({ x0, z0, cell, w, h });
/** From x0, z0 to x1, z1. */
const between = (x0: number, z0: number, x1: number, z1: number, cell: number): Frame => ({ x0, z0, cell, w: Math.round((x1 - x0) / cell), h: Math.round((z1 - z0) / cell) });
/** Around the harbour and the inner city, and everything one can see from the CN Tower. */
export const NEAR = frame(AROUND), FAR = frame(SKYLINE);
/** The modelled part of the city with the strip in which its streets are complete. */
export const MODELLED = between(WORLD.minX - 60, WORLD.minZ - 60, WORLD.maxX + 60, WORLD.maxZ + 60, 1);
/** The colours of the year with the shares of trees and roofs, and what else belongs to a place: snow, street light, water. Both cover the same ground as FAR. */
export const YEAR: Frame = { ...FAR, cell: FAR.cell * 4, w: FAR.w / 4, h: FAR.h / 4 }, MAP: Frame = { ...FAR, cell: FAR.cell * 2, w: FAR.w / 2, h: FAR.h / 2 };
/** Where trees are worth a place in the list: as far from the square and the islands as they are drawn one by one. */
export const TREES = between(...WOODED, 1.25);

/** One clear day of Sentinel-2 in each season (tile 17TPJ). `snow`: a week of frost after a big snowfall, the harbour is frozen over. */
export const SCENES = {
  spring: { date: '2026-05-25', path: '2026/5/S2C_17TPJ_20260525_0_L2A' }, summer: { date: '2026-08-05', path: '2026/8/S2A_17TPJ_20260805_1_L2A' }, autumn: { date: '2026-10-24', path: '2026/10/S2A_17TPJ_20261024_1_L2A' },
  winter: { date: '2025-03-21', path: '2025/3/S2C_17TPJ_20250321_0_L2A' }, snow: { date: '2026-02-04', path: '2026/2/S2C_17TPJ_20260204_0_L2A' },
} as const;
export type Scene = keyof typeof SCENES; export const seasons = Object.keys(SCENES) as Scene[];

/**
 * Air photos are kept in squares of `side` metres of the world, `px` pixels per metre. They are counted from a corner that never moves, so that what was fetched once stays good
 * when the city grows; further west the numbers are negative. `square`: the modelled city, infrared, red and green in one picture.
 */
export const PHOTO = { near: { x0: -5120, z0: -5000, side: 1600, px: 0.62 }, far: { x0: -14950, z0: -15500, side: 3700, px: 0.22 }, square: { x0: -1450, z0: -1470, side: 340, px: 2.5 } } as const;
/** Web mercator to pixels of the coarse photo (`near`) that shows it. Its squares are counted in downtown's metres, whichever sheet is baked. */
export function nearPhoto(e: number, m: number): { i: number; j: number; u: number; v: number } {
  const d = SHEETS.downtown, la = (Math.atan(Math.exp(m / R)) * 2 - Math.PI / 2) / D, [x, z] = framed(d, la, e / R / D), { side, px, x0, z0 } = PHOTO.near, i = Math.floor((x - x0) / side), j = Math.floor((z - z0) / side);
  const at = (X: number, Z: number): [number, number] => { const [p, q] = unframed(d, X, Z); return [R * q * D, R * Math.log(Math.tan(Math.PI / 4 + (p * D) / 2))]; }, X = x0 + i * side, Z = z0 + j * side, c = [at(X, Z), at(X + side, Z), at(X + side, Z + side), at(X, Z + side)], pad = 8 / px;
  const w0 = Math.min(...c.map((p) => p[0])) - pad, h1 = Math.max(...c.map((p) => p[1])) + pad, k = px * Math.cos(d.lat0 * D); return { i, j, u: (e - w0) * k, v: (h1 - m) * k };
}
/** Column and row of all squares that cover a frame. */
export function squares(kind: keyof typeof PHOTO, f: Frame): [number, number][] {
  const { side, x0, z0 } = PHOTO[kind], out: [number, number][] = [];
  for (let j = Math.floor((f.z0 - z0) / side); z0 + j * side < f.z0 + f.h * f.cell; j++) for (let i = Math.floor((f.x0 - x0) / side); x0 + i * side < f.x0 + f.w * f.cell; i++) out.push([i, j]);
  return out;
}
const R = 6378137, D = Math.PI / 180;
/** World metres to web mercator. */
export const mercator = (x: number, z: number): [number, number] => { const [la, lo] = toLatLon(x, z); return [R * lo * D, R * Math.log(Math.tan(Math.PI / 4 + (la * D) / 2))]; };
/** Where the photos show what lies at a place of ours: 1.2 m farther north and 0.15 m farther west than the City's maps have it (measured on 4,200 kerbs and 2,500 walls), about as much as the reference systems NAD 83 and WGS 84 differ by in Toronto. */
export const onPhoto = (x: number, z: number): [number, number] => mercator(x - 0.15, z - 1.2);
/** The piece of web mercator that covers one square of photos, and the size of its picture. */
export function photoBox(kind: keyof typeof PHOTO, i: number, j: number): { box: Box; w: number; h: number } {
  const { side, px, x0, z0 } = PHOTO[kind], x = x0 + i * side, z = z0 + j * side, c = [mercator(x, z), mercator(x + side, z), mercator(x + side, z + side), mercator(x, z + side)], pad = 8 / px;
  const box: Box = [Math.min(...c.map((p) => p[0])) - pad, Math.min(...c.map((p) => p[1])) - pad, Math.max(...c.map((p) => p[0])) + pad, Math.max(...c.map((p) => p[1])) + pad], k = px * Math.cos(GEO.lat0 * D); return { box, w: Math.round((box[2] - box[0]) * k), h: Math.round((box[3] - box[1]) * k) };
}

// transverse Mercator (Krüger's series to the third order, good to a millimetre)
const A = 6378137, FL = 1 / 298.257223563, N = FL / (2 - FL), AA = (A / (1 + N)) * (1 + N ** 2 / 4 + N ** 4 / 64), AL = [N / 2 - (2 * N ** 2) / 3 + (5 * N ** 3) / 16, (13 * N ** 2) / 48 - (3 * N ** 3) / 5, (61 * N ** 3) / 240], C2 = (2 * Math.sqrt(N)) / (1 + N);
/** `lon0`: middle of the zone, `k0`: scale there, `e0`: its easting. */
export function transverse(lat: number, lon: number, lon0: number, k0: number, e0: number): [number, number] {
  const p = lat * D, l = (lon - lon0) * D, s = Math.sin(p), t = Math.sinh(Math.atanh(s) - C2 * Math.atanh(C2 * s)), xi = Math.atan2(t, Math.cos(l)), et = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t)); let e = et, n = xi;
  AL.forEach((a, i) => { const k = 2 * (i + 1); e += a * Math.cos(k * xi) * Math.sinh(k * et); n += a * Math.sin(k * xi) * Math.cosh(k * et); }); return [e0 + k0 * AA * e, k0 * AA * n];
}
/** World metres to UTM 17 north, the grid of the satellite pictures. */
export const utm = (x: number, z: number): [number, number] => { const [la, lo] = toLatLon(x, z); return transverse(la, lo, -81, 0.9996, 500000); };
