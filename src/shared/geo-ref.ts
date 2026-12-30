/**
 * World coordinate frame.
 *
 *   metres, Y up, right-handed.
 *   +X = grid east  (downtown: towards Jarvis)
 *   -Z = grid north (up Yonge / Bay)
 *   +Z = grid south (towards Lake Ontario)
 *
 * The street grid of Toronto is rotated ~16.7 degrees anticlockwise from true north. The world is
 * rotated by the same amount so streets run along X/Z, which keeps bounding boxes tight for ray tracing.
 */
import { EAST, EAST_X, PART, SHEET, type Sheet, SHEETS } from './sheets.ts';

export const GEO = {
  lat0: SHEET.lat0,
  lon0: SHEET.lon0,
  /** Bearing of world -Z, in degrees clockwise from true north. */
  gridNorthBearing: SHEET.bearing,
} as const;

/** Downtown is two squares of the same size side by side; where they meet, just past Spadina Avenue. Each has its own share of walls. */
export const SEAM_X = -1380;
const BOUNDS = { minX: SHEET.minX, maxX: SHEET.maxX, minZ: SHEET.minZ - (SHEET.north ?? 0), maxZ: SHEET.maxZ };
/** The rectangle of city that is fully modelled. Everything outside is lake, islands or horizon dressing. Shaders get the same numbers from `#include "world"`. */
export const WORLD = { ...BOUNDS, sizeX: BOUNDS.maxX - BOUNDS.minX, sizeZ: BOUNDS.maxZ - BOUNDS.minZ } as const;
/** The streets, tracks and viaducts of the world go on for so long beyond its edge (streets.json); from there on the lines of ways.json take over. */
export const WAYS_END = { west: WORLD.minX - 240, east: (EAST ? SHEETS.city.maxX : WORLD.maxX) + 240 } as const;
/** Square cells over the whole world, `rim` metres more in the west and north and `far` in the east and south: `w` columns, `h` rows from the corner (x0, z0). Whatever is looked up by place is laid out like this; streets need a rim, they go on to WAYS_END. */
export interface WorldGrid { cell: number; x0: number; z0: number; w: number; h: number }
export const worldGrid = (cell: number, rim = 0, far = rim): WorldGrid => ({ cell, x0: WORLD.minX - rim, z0: WORLD.minZ - rim, w: Math.ceil((WORLD.sizeX + rim + far) / cell), h: Math.ceil((WORLD.sizeZ + rim + far) / cell) });

/** Street level is y = 0 on the carriageway. */
export const CURB_H = 0.15;
/** Mean lake surface. */
export const LAKE_Y = -1.6;

const D2R = Math.PI / 180;
const mPerLat = 111132.92 - 559.82 * Math.cos(2 * GEO.lat0 * D2R) + 1.175 * Math.cos(4 * GEO.lat0 * D2R);
const mPerLon = 111412.84 * Math.cos(GEO.lat0 * D2R) - 93.5 * Math.cos(3 * GEO.lat0 * D2R);
const S = Math.sin(GEO.gridNorthBearing * D2R);
const C = Math.cos(GEO.gridNorthBearing * D2R);

/**
 * The valley with the town before it (`east` in sheets.ts) is only ever seen joined to downtown, which counts its metres from elsewhere, and a degree is not equally long there: moved by the whole number of metres
 * between the two maps the valley's streets would lie two metres too far east and one too far north at the seam. So everything is laid out where downtown has it there, and gets back to the valley's own metres
 * over the next `FADE`. What the valley's tables name by hand lies farther away, but for the expressway, which was laid out for the seam from the start (tools/valley/align.ts).
 */
const FITS = SHEET === SHEETS.east || PART?.of === 'east', FADE = 400;
export function fit(x: number, z: number): [number, number] {
  const { dx, dz } = SHEETS.toronto.parts[1], t = FITS ? Math.min(1, 1 - (x + dx - EAST_X) / FADE) : 0; if (t <= 0) return [x, z];
  const k = t * t * (3 - 2 * t), [a, b] = framed(SHEETS.downtown, ...unframed(SHEETS.valley, x, z)); return [x + (a - dx - x) * k, z + (b - dz - z) * k];
}

/** WGS84 lat/lon (degrees) to world [x, z] (metres). */
export function toWorld(lat: number, lon: number): [number, number] {
  const e = (lon - GEO.lon0) * mPerLon;
  const n = (lat - GEO.lat0) * mPerLat;
  // unit grid-north in (e,n) is (S,C); unit grid-east is (C,-S)
  return fit(e * C - n * S, -(e * S + n * C));
}

/** World [x, z] (metres) to WGS84 [lat, lon] (degrees). */
export function toLatLon(x: number, z: number): [number, number] {
  if (FITS) { let u = x, v = z; for (let i = 0; i < 4; i++) { const [a, b] = fit(u, v); u += x - a; v += z - b; } [x, z] = [u, v]; }
  const gn = -z;
  const e = x * C + gn * S;
  const n = -x * S + gn * C;
  return [GEO.lat0 + n / mPerLat, GEO.lon0 + e / mPerLon];
}

/** Compass bearing (degrees clockwise from TRUE north) to a world-space yaw-direction [x, z]. */
export function bearingToWorldDir(bearingDeg: number): [number, number] {
  const a = (bearingDeg - GEO.gridNorthBearing) * D2R;
  return [Math.sin(a), -Math.cos(a)];
}

/** Handy lat/lon bounding box of WORLD with a margin, for cropping source data: [south, west, north, east]. */
export function worldBBox(margin = 60): [number, number, number, number] {
  let s = 90, w = 180, n = -90, e = -180;
  for (const x of [WORLD.minX - margin, WORLD.maxX + margin])
    for (const z of [WORLD.minZ - margin, WORLD.maxZ + margin]) {
      const [la, lo] = toLatLon(x, z);
      s = Math.min(s, la); n = Math.max(n, la); w = Math.min(w, lo); e = Math.max(e, lo);
    }
  return [s, w, n, e];
}

/** The same spot in the metres of another sheet. The two scales differ by a few parts in ten thousand, so this is not a plain shift: half a metre over the width of a sheet. */
export function onOther(x: number, z: number, to: Sheet): [number, number] { return framed(to, ...toLatLon(x, z)); }
/** As `toWorld`, on any sheet. */
export function framed(s: Sheet, lat: number, lon: number): [number, number] {
  const a = s.lat0 * D2R, b = s.bearing * D2R, e = (lon - s.lon0) * (111412.84 * Math.cos(a) - 93.5 * Math.cos(3 * a)), n = (lat - s.lat0) * (111132.92 - 559.82 * Math.cos(2 * a) + 1.175 * Math.cos(4 * a)); return [e * Math.cos(b) - n * Math.sin(b), -(e * Math.sin(b) + n * Math.cos(b))];
}
/** As `toLatLon`, on any sheet. */
export function unframed(s: Sheet, x: number, z: number): [number, number] {
  const a = s.lat0 * D2R, b = s.bearing * D2R, e = x * Math.cos(b) - z * Math.sin(b), n = -x * Math.sin(b) - z * Math.cos(b); return [s.lat0 + n / (111132.92 - 559.82 * Math.cos(2 * a) + 1.175 * Math.cos(4 * a)), s.lon0 + e / (111412.84 * Math.cos(a) - 93.5 * Math.cos(3 * a))];
}
