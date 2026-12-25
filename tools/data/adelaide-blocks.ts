/**
 * The block round 420 Adelaide Street West and two neighbours of the fire station, after photographs (docs/credits/places-adelaide.md): colours, storeys and windows of 399, 410,
 * 422, 425 and 391, the white frame of Brant Park with its glazed top that stands back, and the pieces of src/models/props/adelaide-blocks.ts on their walls.
 *
 * Houses are found by their number in OpenStreetMap and a point inside, a second run changes nothing. The one new outline, the top of Brant Park, goes to the end of the list: no house
 * or shop gets another number, and ground floors with shops keep their height, so the signs stay as they are.
 *
 *   bun tools/data/adelaide-blocks.ts [--dry]        after adelaide-street.ts, any time before footholds.ts
 */
import { FacadeStyle as S, type BuildingRec, type BuildingsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { loadSite, yawOf, type Wall } from './extras/site.ts';
import { lower } from './kensington.ts';
import { r2 } from './streets-geom.ts';

type Look = Partial<Pick<BuildingRec, 'y1' | 'style' | 'wall' | 'trim' | 'glass' | 'floorH' | 'groundH' | 'bayW' | 'balcony' | 'skin' | 'bare'>>;
const HOUSES: [osm: string, m2: number, what: string, look: Look][] = [
  ['w468748876', 1644, '438, Brant Park', { y1: 29.15, style: S.GlassCondo, wall: [226, 224, 216], trim: [62, 64, 66], glass: [58, 68, 74], floorH: 3, bayW: 3.7, balcony: 0, bare: true, skin: { bal: 'none', grid: [1, 1], tone2: [226, 224, 216], slab: 'white', band: 0.24, share: 0, mull: 'normal', gloss: 2, plant: 'none' } }],
  ['w314654703', 1893, '399, the Lofts 399', { style: S.GlassCondo, wall: [168, 170, 170], trim: [120, 124, 126], glass: [70, 80, 86], floorH: 3, bayW: 3.5, balcony: 1, skin: { bal: 'bands', sides: 'NS', deep: 1.7, guard: 'clear', slab: 'raw', band: 0.24, share: 0.12, lay: 'columns', panel: 'wall', mull: 'normal', gloss: 2, plant: 'none' } }],
  ['w122204309', 1141, '410', { style: S.ConcreteSlab, wall: [134, 132, 128], trim: [196, 196, 194], floorH: 3.36, groundH: 4.3, bayW: 2.9, balcony: 0, skin: { bal: 'none', win: [1, 1.5] } }],
  ['w316750374', 195, '422', { y1: 8.2, style: S.BrickWarehouse, floorH: 3.6, bayW: 4.4, balcony: 0, skin: { win: [0.72, 0.9] } }],
  ['w115626114', 815, '425, Adelaide Brant Centre', { style: S.BrickHouse, wall: [152, 74, 54], trim: [128, 62, 46], glass: [66, 74, 78], floorH: 3.7, bayW: 2.2, balcony: 0, skin: { bal: 'none', win: [0.44, 0.15] } }],
  ['w115626113', 548, '391', { style: S.Blank, wall: [200, 178, 140], trim: [112, 50, 38] }],
  ['w997944496', 87, '266', { wall: [146, 62, 46], trim: [120, 104, 86] }],
  ['w952825620', 1125, '263 to 267', { wall: [116, 74, 60], trim: [204, 194, 172] }],
];
/** Glazed top of Brant Park behind the open frame: two storeys, back from the walls. */
const TOP = { osm: 'w468748876', y0: 29.15, y1: 35.35, back: [1.9, 1.9, 0.5, 1.6] as const };
/** Pieces on walls: what, model, a point on the wall. */
const PIECES: [string, string, number, number][] = [
  ['410 to Adelaide Street', 'ab_joints', -1224.6, -322.6], ['410, west side', 'ab_joints_side', -1247.25, -335.6], ['410, east side', 'ab_joints_side', -1201.3, -334.3], ['Brant Park, Adelaide Street', 'ab_frame', -1301.8, -323.6], ['Brant Park, Brant Street', 'ab_frame_side', -1338.6, -335.4], ['Brant Park, east wall', 'ab_blank', -1264.5, -333.1],
  ['Lofts 399, east wall', 'ab_end', -1247.5, -285.4], ['Lofts 399, front', 'ab_lofts', -1277.2, -300.8], ['391', 'ab_tiles', -1233.6, -301.5],
];

const size = (r: number[]): number => { let s = 0; for (let i = 0, n = r.length / 2; i < n; i++) { const j = (i + 1) % n; s += r[i * 2]! * r[j * 2 + 1]! - r[j * 2]! * r[i * 2 + 1]!; } return Math.abs(s / 2); };
/** Dresses the houses; gives those it changed, how many it found, and what it did not find. */
export function dressBlocks(f: BuildingsFile): { touched: BuildingRec[]; changed: number; lost: string[] } {
  const touched: BuildingRec[] = [], lost: string[] = []; let changed = 0;
  for (const [osm, m2, what, look] of HOUSES) {
    const b = f.buildings.find((q) => q.osm === osm && q.y0 < 1 && Math.abs(size(q.outer) - m2) < m2 * 0.1 + 4); if (!b) { lost.push(what); continue; }
    const was = JSON.stringify(b); Object.assign(b, structuredClone(look)); touched.push(b); if (JSON.stringify(b) !== was) changed++;
  }
  // the Lofts 399 in three steps: all of them look alike, and the lowest, which the City drew with its balconies, gets its wall where it stands behind them
  const lofts = f.buildings.filter((q) => q.osm === 'w314654703'); if (lofts.length !== 3) lost.push('the three steps of the Lofts 399');
  for (const q of lofts) { const was = JSON.stringify(q); if (q.y0 > 1) Object.assign(q, structuredClone(HOUSES[1]![3])); else q.outer = q.outer.map((v, i) => (i % 2 && v < -302 ? r2(v + 2.2) : v)); if (JSON.stringify(q) !== was) changed++; }
  const park = f.buildings.find((q) => q.osm === TOP.osm && q.y0 < 1 && size(q.outer) > 1000);
  if (park && !f.buildings.some((q) => q.osm === TOP.osm && q.tier === 1)) {
    const xs = park.outer.filter((_, i) => i % 2 === 0), zs = park.outer.filter((_, i) => i % 2 === 1), [n, s, e, w] = TOP.back, x0 = Math.min(...xs) + w + 0.4, x1 = Math.max(...xs) - e - 0.4, tilt = (x: number): number => ((x - x0) / (x1 - x0)) * 1.39, z0 = Math.min(...zs) + n, z1 = Math.min(...zs) + 22.2 - s;
    f.buildings.push({ ...structuredClone(park), outer: [x0, z0, x0, z1, x1, z1 + tilt(x1), x1, z0 + tilt(x1)].map(r2), y0: TOP.y0, y1: TOP.y1, tier: 1, floorH: 2.6, groundH: 2.6, frontage: [], seed: (park.seed * 31 + 977) & 65535, bare: undefined, name: undefined, skin: { bal: 'none', slab: 'white', band: 0.24, share: 0, mull: 'normal', gloss: 2, plant: 'none' } }); changed++;
  }
  return { touched, changed, lost };
}

if (import.meta.main) {
  const { f } = flags(), path = baked('buildings.json'), xp = baked('extras.json'), file = (await Bun.file(path).json()) as BuildingsFile, { touched, changed, lost } = dressBlocks(file), x = (await Bun.file(xp).json()) as ExtrasFile, dry = f.dry === 'true'; lower(x, touched, file.buildings, console.log); if (!dry) await Bun.write(path, JSON.stringify(file));
  // the one poster on the annex of the old fire station, which is a model now (src/models/landmarks/fire-332.ts)
  x.prints = x.prints.filter((p) => { const w = x.walls[p[1]!]!; return Math.hypot(w[0]! + 649.94, w[1]! + 361.15) > 0.3; });
  const site = await loadSite({ yards: true }), count: Record<string, number> = {}; for (const id of Object.keys(x.things)) if (id.startsWith('ab_')) delete x.things[id];
  const off = (w: Wall, px: number, pz: number): number => { const u = Math.max(0, Math.min(w.L, (px - w.x0) * w.dx + (pz - w.z0) * w.dz)); return Math.hypot(px - w.x0 - w.dx * u, pz - w.z0 - w.dz * u); };
  for (const [what, id, px, pz] of PIECES) { const w = site.walls.filter((q) => q.b.y0 < 1 && q.L > 8 && off(q, px, pz) < 1).sort((a, b) => off(a, px, pz) - off(b, px, pz))[0]; if (!w) { lost.push(what); continue; } (x.things[id] ??= []).push([r2(w.x0 + (w.dx * w.L) / 2 + w.nx * 0.005), 0, r2(w.z0 + (w.dz * w.L) / 2 + w.nz * 0.005), Math.round(yawOf(w.nx, w.nz) * 1e4) / 1e4 /* over 74 m a coarser angle would put one end into the wall */]); count[id] = (count[id] ?? 0) + 1; }
  console.log(`Adelaide Street round 420: ${touched.length} of ${HOUSES.length} houses found, ${changed} changed; ${Object.entries(count).map(([k, v]) => `${k} ${v}`).join(', ')}${lost.length ? `; NOT FOUND: ${lost.join('; ')}` : ''}`); if (!dry) await Bun.write(xp, JSON.stringify(x));
}
