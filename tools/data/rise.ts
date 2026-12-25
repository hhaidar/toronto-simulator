/**
 * The lie of the land: public/data/rise.json, read by src/shared/rise.ts.
 *
 *   bun tools/data/rise.ts [--show]            (after streets.ts; SHEET=midtown for another map)
 *
 * Source: bare ground from laser scans of 2023 and 2024, HRDEM Mosaic, Natural Resources Canada (Open Government Licence – Canada,
 * https://open.canada.ca/data/dataset/0fe65119-e96e-4a57-8bfe-9d9245fba06b). Fetched once, a point every 14 m, into data/raw/rise.
 * Cuttings, building pits and embankments are not wanted here, the city has models of its own for them: so every height of the grid is that of a plane laid through the
 * ground around it, from which holes and heaps are left out. Water lies level: whatever cell of the grid touches it stays at the height of the shore.
 */
import { existsSync, mkdirSync } from 'node:fs';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { toLatLon, WORLD, worldBBox } from '../../src/shared/geo-ref.ts';
import { LAND_CELL, LAND_COLS, LAND_ROWS, LAND_X0, LAND_Z0, type RiseFile } from '../../src/shared/rise.ts';
import { SHEET } from '../../src/shared/sheets.ts';
import { baked } from '../lib/where.ts';

/** Metres above the sea of the promenades along the harbour: the zero of our world. A map without a shore starts at its lowest place. */
const SHORE = 76.6;
/** Reach of a plane (metres), and the steepest slope that is let through: our houses lean with the land, and nobody should see it. */
const REACH = 130, STEEP = 0.03;

// ---- the ground: a big-endian or little-endian TIFF of 32-bit numbers, not packed, in tiles or strips
interface Ground { w: number; h: number; x: number; y: number; step: number; m: Float32Array }
const R = 6378137, mx = (lon: number) => (lon * Math.PI * R) / 180, my = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * R, STEP = 20;
function readTiff(buf: ArrayBuffer): { w: number; h: number; m: Float32Array } {
  const d = new DataView(buf), le = d.getUint16(0) === 0x4949; if (d.getUint16(2, le) !== 42) throw new Error('not a TIFF');
  const tag = new Map<number, number[]>(), dir = d.getUint32(4, le);
  for (let i = 0, n = d.getUint16(dir, le); i < n; i++) { const o = dir + 2 + i * 12, type = d.getUint16(o + 2, le), k = d.getUint32(o + 4, le), size = type === 3 ? 2 : type === 4 ? 4 : 0; if (!size || k > 1e6) continue; const at = size * k > 4 ? d.getUint32(o + 8, le) : o + 8; tag.set(d.getUint16(o, le), Array.from({ length: k }, (_, q) => (size === 2 ? d.getUint16(at + q * 2, le) : d.getUint32(at + q * 4, le)))); }
  const one = (t: number, or: number) => tag.get(t)?.[0] ?? or, w = one(256, 0), h = one(257, 0), tw = one(322, w), th = one(323, one(278, h)), from = tag.get(324) ?? tag.get(273)!; if (one(258, 0) !== 32 || one(339, 1) !== 3 || one(259, 1) !== 1 || !from) throw new Error('not the kind of TIFF that was asked for');
  const m = new Float32Array(w * h), cols = Math.ceil(w / tw); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = d.getFloat32(from[Math.floor(y / th) * cols + Math.floor(x / tw)]! + ((y % th) * tw + (x % tw)) * 4, le);
  return { w, h, m };
}
async function ground(): Promise<Ground> {
  const [s, w, n, e] = worldBBox(500), x0 = Math.floor(mx(w) / STEP) * STEP, y0 = Math.floor(my(s) / STEP) * STEP, x1 = Math.ceil(mx(e) / STEP) * STEP, y1 = Math.ceil(my(n) / STEP) * STEP, dir = new URL('../../data/raw/rise/', import.meta.url).pathname, file = `${dir}ground-${SHEET.id}-${x0}-${y0}-${x1}-${y1}.tif`;
  if (!existsSync(file)) {
    const ask = { service: 'WCS', version: '1.1.1', request: 'GetCoverage', identifier: 'dtm', format: 'image/geotiff', BoundingBox: `${x0},${y0},${x1},${y1},urn:ogc:def:crs:EPSG::3857`, GridBaseCRS: 'urn:ogc:def:crs:EPSG::3857', GridOffsets: `${STEP},-${STEP}` };
    const r = await fetch(`https://datacube.services.geo.ca/wrapper/ogc/elevation-hrdem-mosaic?${Object.entries(ask).map(([k, v]) => `${k}=${v}`).join('&')}`); if (!r.ok || !/tiff/.test(r.headers.get('content-type') ?? '')) throw new Error(`no ground heights: HTTP ${r.status}`);
    mkdirSync(dir, { recursive: true }); await Bun.write(file, await r.arrayBuffer());
  }
  return { ...readTiff(await Bun.file(file).arrayBuffer()), x: x0, y: y1, step: STEP };
}
const G = await ground();
/** Height of the ground, or NaN where nobody has measured it. */
function groundAt(x: number, z: number): number {
  const [lat, lon] = toLatLon(x, z), u = (mx(lon) - G.x) / G.step - 0.5, v = (G.y - my(lat)) / G.step - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= G.w - 1 || j >= G.h - 1) return NaN;
  const [a, b, c, d] = [0, 1, G.w, G.w + 1].map((k) => G.m[j * G.w + i + k]!) as [number, number, number, number]; if (Math.min(a, b, c, d) < -100) return NaN;
  const p = u - i, q = v - j; return (a * (1 - p) + b * p) * (1 - q) + (c * (1 - p) + d * p) * q;
}

const streets = (await Bun.file(baked('streets.json')).json()) as StreetsFile;
const inside = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
const wet = (x: number, z: number): boolean => streets.lake.some((p) => inside(p.outer, x, z) && !(p.holes ?? []).some((h) => inside(h, x, z)));
const X = (i: number) => LAND_X0 + i * LAND_CELL, Z = (j: number) => LAND_Z0 + j * LAND_CELL, N = LAND_COLS * LAND_ROWS;

/** Cells that touch water. */
const water = new Uint8Array((LAND_COLS - 1) * (LAND_ROWS - 1));
for (let j = 0; j < LAND_ROWS - 1; j++) for (let i = 0; i < LAND_COLS - 1; i++) for (let k = 0; k < 256 && !water[j * (LAND_COLS - 1) + i]; k++) { const x = X(i) + ((k & 15) + 0.5) * 10, z = Z(j) + ((k >> 4) + 0.5) * 10; if (x < WORLD.maxX && z < WORLD.maxZ && wet(x, z)) water[j * (LAND_COLS - 1) + i] = 1; }

/** A plane through the ground around (x, z), asked again and again with less weight for what lies off it: its height there. */
function plane(x: number, z: number): number {
  const p: number[][] = []; for (let b = -17; b <= 17; b++) for (let a = -17; a <= 17; a++) { const dx = a * 20, dz = b * 20, h = groundAt(x + dx, z + dz); if (!Number.isNaN(h)) p.push([dx / 100, dz / 100, h, Math.exp(-(dx * dx + dz * dz) / (2 * REACH ** 2))]); }
  if (p.length < 60) return NaN; const s = p.map((q) => q[2]!).sort((a, b) => a - b); let [c, sx, sz] = [s[s.length >> 1]!, 0, 0];
  for (let round = 0; round < 14; round++) {
    const A = [[0, 0, 0, 0], [0, 4, 0, 0], [0, 0, 4, 0]]; // a little weight for level land, so that the plane does not tip over where one side is missing
    for (const [a, b, h, w0] of p as [number, number, number, number][]) { const off = h - c - sx * a - sz * b, w = w0 / (1 + (off / (round < 4 ? 3 : 1.2)) ** 2) ** 2, row = [1, a, b, h]; for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) A[i]![k]! += w * row[i]! * row[k]!; }
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (k !== i) { const f = A[k]![i]! / A[i]![i]!; for (let q = i; q < 4; q++) A[k]![q]! -= f * A[i]![q]!; }
    [c, sx, sz] = [A[0]![3]! / A[0]![0]!, A[1]![3]! / A[1]![1]!, A[2]![3]! / A[2]![2]!];
  }
  return c;
}
const high = new Float64Array(N); for (let j = 0; j < LAND_ROWS; j++) for (let i = 0; i < LAND_COLS; i++) high[j * LAND_COLS + i] = plane(X(i), Z(j));
const lowest = Math.min(...[...high].filter((h) => !Number.isNaN(h))), base = lowest < SHORE + 5 ? SHORE : Math.floor(lowest);
const rise = Float64Array.from(high, (h) => (Number.isNaN(h) ? 0 : Math.max(0, h - base)));
/** A pond up on the hill is no shore. */
const atLake = (p: number, q: number): boolean => [0, 1, LAND_COLS, LAND_COLS + 1].some((o) => !(high[q * LAND_COLS + p + o]! > SHORE + 4));
let shore = 0; for (let j = 0; j < LAND_ROWS; j++) for (let i = 0; i < LAND_COLS; i++) if ([[0, 0], [-1, 0], [0, -1], [-1, -1]].some(([a, b]) => { const p = i + a!, q = j + b!; return p >= 0 && q >= 0 && p < LAND_COLS - 1 && q < LAND_ROWS - 1 && water[q * (LAND_COLS - 1) + p] && atLake(p, q); })) { rise[j * LAND_COLS + i] = 0; shore++; }
// nothing steeper than allowed: a step is worn down from above, so that the shore stays where it is
for (let round = 0, moved = 1; round < 400 && moved > 1e-3; round++) { moved = 0; for (let j = 0; j < LAND_ROWS; j++) for (let i = 0; i < LAND_COLS; i++) { let top = Infinity; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if ((a || b) && p >= 0 && q >= 0 && p < LAND_COLS && q < LAND_ROWS) top = Math.min(top, rise[q * LAND_COLS + p]! + STEEP * LAND_CELL * Math.hypot(a, b)); } const o = j * LAND_COLS + i; if (rise[o]! > top) { moved = Math.max(moved, rise[o]! - top); rise[o] = top; } } }

const file: RiseFile = { cell: LAND_CELL, cols: LAND_COLS, rows: LAND_ROWS, base, cm: [...rise].map((h) => Math.round(h * 100)) }, out = baked('rise.json');
await Bun.write(out, JSON.stringify(file));
let steep = 0; for (let j = 0; j < LAND_ROWS; j++) for (let i = 0; i < LAND_COLS; i++) { const o = j * LAND_COLS + i; if (i) steep = Math.max(steep, Math.abs(rise[o]! - rise[o - 1]!) / LAND_CELL); if (j) steep = Math.max(steep, Math.abs(rise[o]! - rise[o - LAND_COLS]!) / LAND_CELL); }
const lowered = [...high].filter((h, o) => h - base - rise[o]! > 0.5).length;
console.log(`${out}: ${LAND_COLS} x ${LAND_ROWS} heights over ${base} m, 0 to ${Math.max(...rise).toFixed(1)} m, steepest ${(steep * 100).toFixed(1)} %; ${shore} heights lie at the water, ${lowered} are lower than measured by more than half a metre`);
if (process.argv.includes('--show')) for (const [name, q] of [['measured', high.map((h) => h - base)], ['kept', rise]] as const) { console.log(name); for (let j = 0; j < LAND_ROWS; j++) console.log(String(Math.round(Z(j))).padStart(6), Array.from({ length: LAND_COLS }, (_, i) => q[j * LAND_COLS + i]!.toFixed(0).padStart(4)).join('')); }
