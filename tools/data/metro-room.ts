/**
 * Keeps the stairs to the subway free: the steps before this one know the holes in the pavement but not what is round them, and set a bike share station, sign posts and waste bags
 * against the walls or in front of the first step. Whatever cuts into an entrance, or leaves less than two people's width before it, is moved along the kerb with all that hangs on it;
 * what finds no place within a few metres is taken away. Lamps, signals and trees are never moved (wires, shadows and signs hang on their numbers): if one is too close, this ends with an
 * error. Changes streets.json, extras.json and roadsigns.json, and nothing the second time.
 *
 *   bun tools/data/metro-room.ts [--dry]        (after shuls-room.ts, before footholds.ts)
 */
import { EXTRA_SPECS } from '../../src/models/props/extras.ts';
import { buildProp } from '../../src/models/props/index.ts';
import { toModel } from '../../src/models/props/kit.ts';
import { footprint } from '../../src/models/metro/street.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import type { MetroFile, MetroFlight } from '../../src/shared/metro.ts';
import type { PropId } from '../../src/shared/prop-ids.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import type { RoadSignsFile } from '../../src/world/roadsigns-types.ts';
import { baked } from '../lib/where.ts';
import { loadSite } from './extras/site.ts';
import { r2, r3 } from './streets-geom.ts';

/** Metres before the first step that are looked after, how much of their width stays free, air round whatever is moved, how far it may go, and what stands higher than anybody's head. */
const WAY = 2.5, FREE = 1.6, AIR = 0.15, FAR = 8, ASIDE = 1.5, HEAD = 2.2;
/** Lies flat: nobody bumps into it, but it must not reach over the walls. */ const FLAT = /^subway_grate$|^manhole$/;
/** One row, whatever it is made of. */ const BIKES = /^bike_(share|ebike|dock|map|kiosk|smart)$/;

const read = async <T>(n: string): Promise<T> => (await Bun.file(baked(n)).json()) as T, streets = await read<StreetsFile>('streets.json'), extras = await read<ExtrasFile>('extras.json'), signs = await read<RoadSignsFile>('roadsigns.json'), metro = await read<MetroFile>('metro.json'), site = await loadSite({ patios: true });
interface Door { name: string; f: MetroFlight; w: number; /** end of the walls, down the stairs */ end: number; out: number; side: number }
const doors = metro.stations.flatMap((s) => s.entrances.map((e, i): Door => { const f = s.flights[e.flight]!, r = footprint({ width: f.width, open: f.open, name: '' }); return { name: `${s.id}.${i}`, f, w: f.width / 2, out: r[0]![1], side: r[2]![0], end: r[2]![1] }; }));
const local = (f: MetroFlight, x: number, z: number): [number, number] => [(x - f.x) * f.dx + (z - f.z) * f.dz, (z - f.z) * f.dx - (x - f.x) * f.dz];

/** What a thing takes from the ground: a box round all of it that is below a head, x and z of the model. */
type Box = [number, number, number, number]; const boxes = new Map<string, Box | null>(), own = EXTRA_SPECS as Record<string, Parameters<typeof toModel>[1]>;
const boxOf = (id: string): Box | null => {
  let b = boxes.get(id); if (b !== undefined) return b; let g: { pos: ArrayLike<number> } | null = null; try { g = (own[id] ? toModel(id, own[id]!) : buildProp(id as PropId)).lods[0]!; } catch { /* no model of its own */ }
  b = null; if (g) { const p = g.pos; for (let i = 0; i < p.length; i += 3) if (p[i + 1]! < HEAD) b = b ? [Math.min(b[0], p[i]!), Math.max(b[1], p[i]!), Math.min(b[2], p[i + 2]!), Math.max(b[3], p[i + 2]!)] : [p[i]!, p[i]!, p[i + 2]!, p[i + 2]!]; } boxes.set(id, b); return b;
};
type P = [number, number];
const corners = (b: Box, x: number, z: number, yaw: number, size: number, air = 0): P[] => { const c = Math.cos(yaw), s = Math.sin(yaw); return ([[b[0] - air, b[2] - air], [b[1] + air, b[2] - air], [b[1] + air, b[3] + air], [b[0] - air, b[3] + air]] as P[]).map(([u, v]) => [x + (u * c + v * s) * size, z + (v * c - u * s) * size]); };
/** Do two outlines with four corners overlap? */
const meet = (a: P[], b: P[]): boolean => { for (const r of [a, b]) for (let i = 0; i < 4; i++) { const [x0, z0] = r[i]!, [x1, z1] = r[(i + 1) % 4]!, nx = z1 - z0, nz = x0 - x1, on = (q: P[]) => q.map(([x, z]) => x * nx + z * nz), p = on(a), q = on(b); if (Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p)) return false; } return true; };
const at = (f: MetroFlight, d: number, c: number): P => [f.x + f.dx * d - f.dz * c, f.z + f.dz * d + f.dx * c], rect = (q: Door, d0: number, d1: number, c: number): P[] => [at(q.f, d0, -c), at(q.f, d0, c), at(q.f, d1, c), at(q.f, d1, -c)];
const walls = doors.map((q) => rect(q, q.out, q.end, q.side)), ways = doors.map((q) => rect(q, -WAY, q.out, q.w));

/** Everything that stands there: where its numbers are, so that it can be moved. `fixed`: it cannot. */
interface Item { id: string; x: number; z: number; yaw: number; size: number; row: (string | number)[]; ix: number; iz: number; fixed: boolean; drop?: () => void }
const items: Item[] = [], near = (x: number, z: number): boolean => doors.some((q) => Math.hypot(q.f.x - x, q.f.z - z) < 32);
const add = (id: string, row: (string | number)[], ix: number, iz: number, iy: number, fixed: boolean, size = 1, drop?: () => void): void => { const x = row[ix] as number, z = row[iz] as number; if (near(x, z) && boxOf(id)) items.push({ id, x, z, yaw: iy < 0 ? 0 : (row[iy] as number), size, row, ix, iz, fixed, drop }); };
for (const f of streets.furniture as unknown as (string | number)[][]) add(f[0] as string, f, 1, 2, 3, false, 1, () => { const l = streets.furniture as unknown as unknown[]; l.splice(l.indexOf(f), 1); });
for (const id in extras.things) { const l = extras.things[id]! as unknown as number[][]; for (const t of l) if (t[1]! < 2) add(id, t, 0, 2, 3, false, t[4] ?? 1, () => { l.splice(l.indexOf(t), 1); }); }
streets.lamps.forEach((l) => add(l[3] === 1 ? 'lamp_globe' : 'lamp_cobra', l as unknown as number[], 0, 1, 2, true)); streets.signals.forEach((l) => add('signal_pole', l as unknown as number[], 0, 1, 2, true));
const trunks = streets.trees.filter((t) => near(t[0], t[1])).map((t) => ({ x: t[0], z: t[1], r: 0.16 * Math.min(1.3, t[2] / 9) + 0.05 }));

const outline = (q: Item, dx = 0, dz = 0, air = 0): P[] => corners(boxOf(q.id)!, q.x + dx, q.z + dz, q.yaw, q.size, air), cuts = (o: P[]): number => walls.findIndex((w) => meet(o, w));
/** Free width before the stairs, given what stands there. */
const width = (q: Door, all: P[][]): number => { const l = all.map((o) => o.map(([x, z]) => local(q.f, x, z)[1])).map((c): P => [Math.min(...c), Math.max(...c)]).sort((a, b) => a[0] - b[0]); let from = -q.w, best = 0; for (const [a, b] of [...l, [q.w, q.w] as P]) { best = Math.max(best, a - from); from = Math.max(from, b); } return best; };
const inWay = (k: number): Item[] => items.filter((q) => !FLAT.test(q.id) && meet(outline(q), ways[k]!)), disc = (t: { x: number; z: number; r: number }): P[] => [[t.x - t.r, t.z - t.r], [t.x + t.r, t.z - t.r], [t.x + t.r, t.z + t.r], [t.x - t.r, t.z + t.r]];

/** Whatever hangs on a thing or belongs to it, as places to be moved with it. */
const hangers = (q: Item): [(string | number)[], number, number][] => {
  const out: [(string | number)[], number, number][] = [], take = (rows: readonly unknown[] | undefined, ix: number, iz: number, r: number): void => { for (const v of (rows ?? []) as (string | number)[][]) if (Math.hypot((v[ix] as number) - q.x, (v[iz] as number) - q.z) < r) out.push([v, ix, iz]); };
  if (q.id === 'subway_grate') take(extras.vents, 0, 2, 1.7); else { take(signs.plates, 0, 2, 0.12); take(signs.names, 1, 3, 0.12); take(signs.transit, 1, 3, 0.12); take(extras.papers, 2, 4, 0.3); } return out;
};
const said: string[] = [];
/** Moves things together by the shortest way that ends well; without one they go. */
const move = (lot: Item[], why: string, along: readonly [number, number], row: boolean): void => {
  const was = new Set(lot.map((q) => `${r2(q.x)},${r2(q.z)}`)), tries: [number, number, number][] = []; for (let a = -FAR; a <= FAR; a += 0.25) for (let b = row ? 0 : -ASIDE; b <= (row ? 0 : ASIDE); b += 0.25) if (a || b) tries.push([a, b, Math.hypot(a, b * 1.5)]); tries.sort((p, q) => p[2] - q[2]);
  const road = (q: Item): number => { const e = site.road.near(q.x, q.z, 6); return e.d; }, path = (x: number, z: number): number => Math.min(3, site.paths.near(x, z, 3).d);
  const good = (dx: number, dz: number): boolean => lot.every((q) => {
    const o = outline(q, dx, dz, AIR), x = q.x + dx, z = q.z + dz, flat = FLAT.test(q.id); if (cuts(o) >= 0 || (!flat && ways.some((w) => meet(o, w)))) return false;
    for (const [px, pz] of [...outline(q, dx, dz), [x, z] as P]) if (!site.land.inside(px, pz) || site.road.inside(px, pz) || site.solid.inside(px, pz) || site.solid.near(px, pz, 0.1).d < Infinity || site.pool.inside(px, pz)) return false;
    if (path(x, z) < path(q.x, q.z) - 0.2 && path(x, z) < (row ? 0.25 : 0.9) && !flat) return false; /* (a row lies along the footpath, whose line comes in to the stairs at its end) */ if (Math.abs(road({ ...q, x, z }) - road(q)) > (row ? 0.3 : 3)) return false; // (a row keeps its distance from the kerb)
    for (const c of site.used.within(x, z, 6)) { if (was.has(`${r2(c.x)},${r2(c.z)}`)) continue; const [b0, b1, b2, b3] = boxOf(q.id)!, s = Math.sin(q.yaw), k = Math.cos(q.yaw), u = (c.x - x) * k - (c.z - z) * s, v = (c.x - x) * s + (c.z - z) * k; if (Math.hypot(Math.max(b0 - u, 0, u - b1), Math.max(b2 - v, 0, v - b3)) < (flat ? 0.1 : Math.min(c.v, 0.6))) return false; } return true;
  });
  const hit = tries.find(([a, b]) => good(along[0] * a - along[1] * b, along[1] * a + along[0] * b)), names = [...new Set(lot.map((q) => q.id))].join(', '), from = `${lot[0]!.x.toFixed(2)}, ${lot[0]!.z.toFixed(2)}`;
  if (!hit) { for (const q of lot) { for (const [v] of hangers(q)) for (const l of [signs.plates, signs.names, signs.transit, extras.papers, extras.vents] as unknown as unknown[][]) { const i = l?.indexOf(v) ?? -1; if (i >= 0) l.splice(i, 1); } q.drop?.(); items.splice(items.indexOf(q), 1); } said.push(`${why}: ${lot.length} (${names}) at ${from} taken away`); return; }
  const dx = along[0] * hit[0] - along[1] * hit[1], dz = along[1] * hit[0] + along[0] * hit[1]; let n = 0; for (const q of lot) { for (const [v, ix, iz] of hangers(q)) { v[ix] = r3((v[ix] as number) + dx); v[iz] = r3((v[iz] as number) + dz); n++; } const keep = q.id in own ? r2 : r3; q.row[q.ix] = keep(q.x + dx); q.row[q.iz] = keep(q.z + dz); q.x = q.row[q.ix] as number; q.z = q.row[q.iz] as number; }
  said.push(`${why}: ${lot.length} (${names}) from ${from} by ${dx.toFixed(2)}, ${dz.toFixed(2)} m${n ? `, with ${n} that hang there` : ''}`);
};
/** Everything of one bike share station. */
const station = (q: Item): Item[] => { const lot = [q]; for (const a of lot) for (const b of items) if (BIKES.test(b.id) && !lot.includes(b) && Math.hypot(a.x - b.x, a.z - b.z) < 1.7) lot.push(b); return lot; };
const shift = (q: Item, k: number, why: string): void => { const lot = BIKES.test(q.id) ? station(q) : [q], f = doors[k]!.f; if (lot.length < 3) return move(lot, why, [f.dx, f.dz], false); const a = lot.reduce((p, c) => (Math.hypot(c.x - q.x, c.z - q.z) > Math.hypot(p.x - q.x, p.z - q.z) ? c : p)), b = lot.reduce((p, c) => (Math.hypot(c.x - a.x, c.z - a.z) > Math.hypot(p.x - a.x, p.z - a.z) ? c : p)), L = Math.hypot(a.x - b.x, a.z - b.z); move(lot, why, [(a.x - b.x) / L, (a.z - b.z) / L], true); };

let bad = 0; doors.forEach((q, k) => {
  for (const t of [...items]) if (items.includes(t) && meet(outline(t), walls[k]!)) { if (t.fixed) { bad++; said.push(`${q.name}: ${t.id} at ${t.x}, ${t.z} stands in the wall and cannot be moved`); } else shift(t, k, `${q.name}, in the wall`); }
  const stands = trunks.filter((t) => meet(disc(t), ways[k]!)).map(disc); for (const t of trunks) if (meet(disc(t), walls[k]!)) { bad++; said.push(`${q.name}: a tree at ${t.x}, ${t.z} stands in the wall`); }
  for (let turn = 0; turn < 9; turn++) { const l = inWay(k), w = width(q, [...stands, ...l.map((t) => outline(t))]); if (w >= FREE) break; const t = l.filter((a) => !a.fixed).sort((a, b) => Math.abs(local(q.f, a.x, a.z)[1]) - Math.abs(local(q.f, b.x, b.z)[1]))[0]; if (!t) { bad++; said.push(`${q.name}: only ${w.toFixed(2)} m free before the first step, between things that cannot be moved`); break; } shift(t, k, `${q.name}, before the first step`); }
  console.log(`${q.name.padEnd(12)} ${width(q, [...stands, ...inWay(k).map((t) => outline(t))]).toFixed(2)} of ${(2 * q.w).toFixed(2)} m free before the first step${[...inWay(k).map((t) => t.id), ...stands.map(() => 'tree')].map((t) => `, ${t} at the edge`).join('')}`);
});
console.log(said.length ? said.join('\n') : 'nothing to do'); if (said.length > bad && !process.argv.includes('--dry')) for (const [n, v] of [['streets.json', streets], ['extras.json', extras], ['roadsigns.json', signs]] as const) await Bun.write(baked(n), JSON.stringify(v)); process.exit(bad ? 1 : 0);
