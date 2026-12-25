/**
 * Chinatown as photographs show it, where the lists of the City say too little: the inventory knows the thickness of a trunk but not how tall a tree in a
 * pavement pit is, and nobody lists the green lamp poles of Spadina Avenue or the red columns on the platform. The entries stand in chinatown.json, found by their position.
 *
 *   bun tools/data/chinatown.ts    puts them into a city that is baked already (streets, extras and buildings.json in public/data); running it again changes nothing
 */
import { baked } from '../lib/where.ts';
import type { BuildingRec, BuildingsFile, FacadeStyleId, StreetsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import list from './chinatown.json';

export function chinatown(s: StreetsFile, log: (m: string) => void = () => {}): void {
  const key = (x: number, z: number) => `${x.toFixed(2)},${z.toFixed(2)}`, size = new Map(list.trees.map(([x, z, h, r]) => [key(x!, z!), [h!, r!] as const])), gone = new Set(list.gone.map(([x, z]) => key(x!, z!))); let small = 0, n = s.trees.length;
  s.trees = s.trees.filter((t) => !gone.has(key(t[0], t[1]))); n -= s.trees.length;
  for (const t of s.trees) { const q = size.get(key(t[0], t[1])); if (q) { t[2] = q[0]; t[3] = q[1]; small++; } }
  log(`Chinatown: ${small} trees with their real size, ${n} left out`);
}

/** The two red columns on the streetcar platform. */
export function gateway(x: ExtrasFile, log: (m: string) => void = () => {}): void { for (const [id, l] of Object.entries(list.things)) x.things[id] = l; log(`Chinatown: ${Object.keys(list.things).length} red columns`); }

const r2 = (v: number) => Math.round(v * 100) / 100;
type Rgb = [number, number, number]; interface Row { osm: string; at: number[]; edge: number; ground: number; houses: { u: number[]; y1: number; depth: number; style: number; wall: number[]; roof?: number }[] }
/**
 * The survey has one height for a whole row of houses, and the map often one outline. Here the shops keep the ground floor they have, so that nothing about
 * them and their signs changes, and the houses above become parts of their own at the end of the list. Parts of an earlier run go first.
 */
export function houses(f: BuildingsFile, x: ExtrasFile, log: (m: string) => void = () => {}): void {
  const rows = list.rows as Row[], own = (b: BuildingRec) => list.blocks.some((q) => q.osm === b.osm && q.outer[0] === b.outer[0] && q.outer[1] === b.outer[1]) || (b.tier === 1 && rows.some((q) => q.osm === b.osm && b.y0 === q.ground)); while (own(f.buildings.at(-1)!)) f.buildings.pop();
  const find = (osm: string, [x, z]: number[]) => { const b = f.buildings.find((q) => q.osm === osm && Math.hypot(q.outer[0]! - x!, q.outer[1]! - z!) < 0.05); if (!b) console.warn(`Chinatown: ${osm} is not where it was, left as it is`); return b; }; let n = 0;
  for (const { osm, at, ...q } of list.corner) { const b = find(osm, at); if (b) Object.assign(b, q); }
  for (const { osm, outer, y0, y1, style, wall } of list.blocks) { const p = f.buildings.find((q) => q.osm === osm); if (!p) continue; f.buildings.push({ osm, outer, y0, y1, style: style as FacadeStyleId, wall: wall as Rgb, glass: p.glass, trim: p.trim, floorH: 4, groundH: 4, bayW: 4, balcony: 0, roof: 0, tier: y0 > 0 ? 1 : 0, seed: (p.seed + 7) & 0xffff, use: p.use, frontage: [] }); n++; }
  for (const q of rows) {
    const b = find(q.osm, q.at); if (!b) continue; b.y1 = q.ground; b.roof = 0; const o = b.outer, i = q.edge * 2, j = ((q.edge + 1) % (o.length / 2)) * 2, x = o[i]!, z = o[i + 1]!, L = Math.hypot(o[j]! - x, o[j + 1]! - z), dx = (o[j]! - x) / L, dz = (o[j + 1]! - z) / L;
    for (const [k, h] of q.houses.entries()) {
      const at = (u: number, d: number) => [r2(x + dx * u + dz * d), r2(z + dz * u - dx * d)], [u0, u1] = [h.u[0]!, Math.min(L, h.u[1]!)], floors = Math.max(1, Math.round((h.y1 - q.ground) / 3.6)), wide = u1 - u0;
      f.buildings.push({ osm: q.osm, outer: [...at(u0, 0), ...at(u1, 0), ...at(u1, h.depth), ...at(u0, h.depth)], y0: q.ground, y1: h.y1, style: h.style as FacadeStyleId, wall: h.wall as Rgb, glass: b.glass, trim: [[214, 206, 190], [92, 84, 76], [58, 52, 48]][k % 3] as Rgb, floorH: r2((h.y1 - q.ground - 0.5) / floors), groundH: 2.8, bayW: r2(wide / Math.max(2, Math.round(wide / 1.9))), balcony: 0, roof: (h.roof ?? 0) as BuildingRec['roof'], tier: 1, seed: (b.seed + 101 * (k + 1)) & 0xffff, use: b.use, frontage: [] }); n++;
    }
  }
  // feeds of the back lanes that ended on the old, higher wall
  const off = (px: number, pz: number, r: readonly number[]) => { let best = 9; for (let i = 0, m = r.length; i < m; i += 2) { const j = (i + 2) % m, ax = r[i]!, az = r[i + 1]!, dx = r[j]! - ax, dz = r[j + 1]! - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(px - ax - dx * t, pz - az - dz * t)); } return best; };
  for (const d of x.drops) { const [, px, y, pz] = d as [number, number, number, number], on = f.buildings.filter((b) => rows.some((q) => q.osm === b.osm) && off(px, pz, b.outer) < 0.5); if (on.length) d[2] = Math.min(y, r2(Math.max(...on.map((b) => b.y1)) - 0.3)); }
  log(`Chinatown: ${list.corner.length} buildings corrected, ${n} narrow parts`);
}

/** Variant of `wooden` in src/models/props/overhead.ts. */
const GREEN = 5;
/** Lamps of Spadina Avenue on their green poles. They go to the end of `wooden`; what counts the poles after it moves up. */
export function greenPoles(x: ExtrasFile, s: StreetsFile, log: (m: string) => void = () => {}): void {
  const want = new Set(list.lamps.map(([a, b]) => `${a!.toFixed(2)},${b!.toFixed(2)}`)), old = x.wooden.length, keep = x.wooden.filter((w) => w[1] !== GREEN), taken = new Set(keep.map((w) => w[0])), add = s.lamps.flatMap((l, i): [number, number][] => (want.has(`${l[0].toFixed(2)},${l[1].toFixed(2)}`) && !taken.has(i) ? [[i, GREEN]] : []));
  if (x.wooden.some((w, i) => w[1] === GREEN && i < keep.length)) throw new Error('green poles have to stand at the end of the list'); x.wooden = [...keep, ...add]; const by = x.wooden.length - old, move = (i: number): number => (i >= old ? i + by : i);
  for (const l of x.lines) { l[0] = move(l[0]); l[1] = move(l[1]); } for (const d of x.drops) d[0] = move(d[0]!); log(`Chinatown: ${add.length} green poles`);
}

if (import.meta.main) {
  const at = (n: string) => baked(`${n}.json`), s = (await Bun.file(at('streets')).json()) as StreetsFile, x = (await Bun.file(at('extras')).json()) as ExtrasFile, b = (await Bun.file(at('buildings')).json()) as BuildingsFile;
  chinatown(s, console.log); greenPoles(x, s, console.log); gateway(x, console.log); houses(b, x, console.log); await Bun.write(at('streets'), JSON.stringify(s)); await Bun.write(at('extras'), JSON.stringify(x)); await Bun.write(at('buildings'), JSON.stringify(b));
}
