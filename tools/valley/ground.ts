/**
 * Bare ground of the Don Valley sheet in detail, a height every 5 m of the map projection (3.6 m on the ground): HRDEM Mosaic, laser scans of Natural Resources Canada (Open Government Licence – Canada),
 * read from data/raw/rise/valley.tif. It is never fetched on its own; `bun tools/valley/fetch.ts` does that once.
 * STANDIN=1 works without the file on a rough guess from the heights at which the buildings stand and the rivers: good enough to work on the tools, never to be published.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { toLatLon, WORLD } from '../../src/shared/geo-ref.ts';

export const TIFF = new URL('../../data/raw/rise/valley.tif', import.meta.url).pathname, STANDIN = !existsSync(TIFF);
if (STANDIN && process.env.STANDIN !== '1') throw new Error('no ground heights for the valley: run bun tools/valley/fetch.ts once, or set STANDIN=1 to work on a guess');
const R = 6378137, mx = (lon: number) => (lon * Math.PI * R) / 180, my = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * R;
/** What is asked for: south, west, north, east, and metres of the projection per point. */
export const BOX = [43.639, -79.402, 43.75, -79.288] as const, STEP = 5;
export const FRAME = { x0: Math.floor(mx(BOX[1]) / STEP) * STEP, y0: Math.floor(my(BOX[0]) / STEP) * STEP, x1: Math.ceil(mx(BOX[3]) / STEP) * STEP, y1: Math.ceil(my(BOX[2]) / STEP) * STEP };

interface Grid { w: number; h: number; at(x: number, z: number): number }
function fromTiff(): Grid {
  const buf = readFileSync(TIFF), d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength), le = d.getUint16(0) === 0x4949; if (d.getUint16(2, le) !== 42) throw new Error('not a TIFF');
  const tag = new Map<number, number[]>(), dir = d.getUint32(4, le);
  for (let i = 0, n = d.getUint16(dir, le); i < n; i++) { const o = dir + 2 + i * 12, type = d.getUint16(o + 2, le), k = d.getUint32(o + 4, le), size = type === 3 ? 2 : type === 4 ? 4 : 0; if (!size || k > 1e6) continue; const at = size * k > 4 ? d.getUint32(o + 8, le) : o + 8; tag.set(d.getUint16(o, le), Array.from({ length: k }, (_, q) => (size === 2 ? d.getUint16(at + q * 2, le) : d.getUint32(at + q * 4, le)))); }
  const one = (t: number, or: number) => tag.get(t)?.[0] ?? or, w = one(256, 0), h = one(257, 0), tw = one(322, w), th = one(323, one(278, h)), from = tag.get(324) ?? tag.get(273)!; if (one(258, 0) !== 32 || one(339, 1) !== 3 || one(259, 1) !== 1 || !from) throw new Error('not the kind of TIFF that was asked for');
  const m = new Float32Array(w * h), cols = Math.ceil(w / tw); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m[y * w + x] = d.getFloat32(from[Math.floor(y / th) * cols + Math.floor(x / tw)]! + ((y % th) * tw + (x % tw)) * 4, le);
  return { w, h, at(x, z) { const [lat, lon] = toLatLon(x, z), u = (mx(lon) - FRAME.x0) / STEP - 0.5, v = (FRAME.y1 - my(lat)) / STEP - 0.5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return NaN; const a = m[j * w + i]!, b = m[j * w + i + 1]!, c = m[j * w + w + i]!, e = m[j * w + w + i + 1]!; if (Math.min(a, b, c, e) < -100) return NaN; const p = u - i, q = v - j; return (a * (1 - p) + b * p) * (1 - q) + (c * (1 - p) + e * p) * q; } };
}

/** The lowest part of the river, for the guess: metres to it. */
const COURSE = [-1840, 2880, -1850, 3032, -1865, 3259, -1882, 3486, -1893, 3629, -1900, 3719, -1900, 3805, -1856, 3916, -1772, 4103, -1682, 4322, -1667, 4425, -1596, 4692, -1592, 4781, -1590, 4896];
const course = (x: number, z: number): number => { let d = 1e9; for (let i = 2; i < COURSE.length; i += 2) { const ax = COURSE[i - 2]!, az = COURSE[i - 1]!, dx = COURSE[i]! - ax, dz = COURSE[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; };

/** The guess: table land from the heights at which buildings stand, a valley along the rivers. Made once, in data/raw/rise. */
async function guess(): Promise<Grid> {
  const file = new URL('../../data/raw/rise/valley-guess.json', import.meta.url).pathname, C = 40, X0 = WORLD.minX - 800, Z0 = WORLD.minZ - 800, w = Math.ceil((WORLD.sizeX + 1600) / C) + 1, h = Math.ceil((WORLD.sizeZ + 1600) / C) + 1; let g: number[];
  if (existsSync(file)) g = JSON.parse(readFileSync(file, 'utf8')) as number[]; else {
    const { farParts } = await import('../data/buildings-source.ts'), { readOsm } = await import('../data/harbour-osm.ts'), { ground: found } = farParts(3000), ground = found.filter(([x, z, e]) => { const l = found.filter((q) => Math.abs(q[0] - x) < 520 && Math.abs(q[1] - z) < 520).map((q) => q[2]).sort((a, b) => a - b); return Math.abs(e - l[l.length >> 1]!) < 7; }), osm = readOsm(new URL('../../data/raw/osm/Toronto.osm.pbf', import.meta.url).pathname, [X0, Z0, X0 + w * C, Z0 + h * C], (t, k) => k === 'w' && (t.waterway === 'river' || t.waterway === 'stream') && /Don|Creek/.test(t.name ?? ''));
    const pts = osm.ways.flatMap((q) => { const o: [number, number][] = []; for (let i = 2; i < q.pts.length; i += 2) { const L = Math.hypot(q.pts[i]! - q.pts[i - 2]!, q.pts[i + 1]! - q.pts[i - 1]!), n = Math.max(1, Math.round(L / 30)); for (let k = 0; k < n; k++) o.push([q.pts[i - 2]! + ((q.pts[i]! - q.pts[i - 2]!) * k) / n, q.pts[i - 1]! + ((q.pts[i + 1]! - q.pts[i - 1]!) * k) / n]); } return o; });
    const floor = (z: number): number => { const k = [[4400, 75.2], [1760, 77.5], [0, 86], [-1000, 92], [-2500, 101], [-4400, 118], [-6000, 124]]; for (let i = 1; i < k.length; i++) if (z > k[i]![0]!) { const t = Math.max(0, Math.min(1, (k[i - 1]![0]! - z) / (k[i - 1]![0]! - k[i]![0]!))); return k[i - 1]![1]! + (k[i]![1]! - k[i - 1]![1]!) * t; } return 124; };
    g = []; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = X0 + i * C, z = Z0 + j * C; let river = 1e9; for (const [a, b] of pts) river = Math.min(river, Math.hypot(a - x, b - z)); let s = 0, c = 0; for (const [a, b, e] of ground) { const d2 = (a - x) ** 2 + (b - z) ** 2; if (e < floor(b) + 9 && z < 2600) continue; const q = 1 / (d2 + 6000) ** 1.6; s += e * q; c += q; } const top = s / c, low = floor(z), t = Math.max(0, Math.min(1, (river - 130) / 110)); g.push(Math.round((low + (top - low) * t * t * (3 - 2 * t)) * 100) / 100); }
    writeFileSync(file, JSON.stringify(g));
  }
  /** Down by the lake the guess knows too little: there the river lies as high as the lake, and the streets on both sides of it some metres higher. */
  const lower = (x: number, z: number, was: number): number => { const k = Math.max(0, Math.min(1, (z - 2900) / 250)); if (!k) return was; const t = Math.max(0, Math.min(1, (course(x, z) - 14) / 95)), top = 84 - 6.2 * Math.max(0, Math.min(1, (z - 4050) / 400)), river = 74.9 + 1.5 * Math.max(0, 3500 - z) / 600, y = river + (top - river) * t * t * (3 - 2 * t); return was + (y - was) * k * k * (3 - 2 * k); };
  return { w, h, at(x, z) { const u = (x - X0) / C, v = (z - Z0) / C, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return NaN; const p = u - i, q = v - j, o = j * w + i; return lower(x, z, (g[o]! * (1 - p) + g[o + 1]! * p) * (1 - q) + (g[o + w]! * (1 - p) + g[o + w + 1]! * p) * q); } };
}
const G = STANDIN ? await guess() : fromTiff();
/** Height of the bare ground above the sea, or NaN where nobody has measured it. */
export const groundAt = G.at;
