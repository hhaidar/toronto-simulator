/**
 * What holds up everything that sticks out: canopies, upper floors over a sidewalk, bridges between buildings.
 *
 *   bun tools/data/supports.ts [--plan /abs/folder] [--list 40] [--dry]        after tram-room.ts, before extras.ts
 *
 * Writes into buildings.json and streets.json. First the walls: the city's 3-D model leaves out the lower walls of some buildings, so that whole
 * floors seem to float. Where nobody walks, drives or takes a train underneath, and the map shows a closed building or the gap is taller than any
 * arcade, the walls go down to whatever is below. The rest is open underneath in reality too. It may reach out a little on its own; further out it
 * gets rods from the wall above, or columns along its free edge and, under large ones, in rows. Columns keep off roads, tracks, doors, walking
 * lines and whatever stands there already. Before all that, bridges and buildings make way for the trains. Running it again keeps the walls and
 * sets the columns anew.
 */
import { cutFloor } from '../../src/shared/rail-bends.ts';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BuildingRec } from '../../src/shared/city-types.ts';
import { FacadeStyle } from '../../src/shared/city-types.ts';
import { CURB_H, worldGrid } from '../../src/shared/geo-ref.ts';
import { setLand, type RiseFile } from '../../src/shared/rise.ts';
import { VALLEY, valleyAt } from '../../src/shared/valley.ts';
import { inRing } from '../../src/world/rings.ts';
import { POST, type Pillar, type Rod } from '../../src/world/supports-types.ts';
import { flags } from '../lib/browser.ts';
import { asOuter, bounds, intersect, isSimple, openThin, shapeArea, subtract, unionShapes, type Shape } from './buildings-geom.ts';
import { tidy } from './buildings-massing.ts';
import { loadOsm } from './buildings-osm.ts';
import { OSM_PBF, RAW } from './buildings-source.ts';
import { lookFor, zoneOf } from './buildings-style.ts';
import { OsmIndex } from './buildings-tags.ts';
import { loadSite, type Site } from './extras/site.ts';
import { DIVE, VIADUCT_X, bedAt, diveAt, diving } from '../../src/shared/rail.ts';
import { Field } from './streets-geom.ts';
import { trainWalls } from './train-walls.ts';
import { baked } from '../lib/where.ts';

const { f } = flags(), t0 = performance.now(), site: Site = await loadSite({ pillars: false }), { streets, file, road, paths, walls } = site, all = [...site.own, ...site.brought], fixed = new Set(site.brought), index = (b: BuildingRec): number => file.buildings.indexOf(b);
const { cell: G, x0: X0, z0: Z0, w: W, h: H } = worldGrid(0.5, 120), px = (k: number) => X0 + ((k % W) + 0.5) * G, pz = (k: number) => Z0 + (Math.floor(k / W) + 0.5) * G, cell = (x: number, z: number) => Math.floor((z - Z0) / G) * W + Math.floor((x - X0) / G);
const rail = Field.lines(streets.rail), tram = Field.lines(streets.tram), r2 = (v: number): number => Math.round(v * 100) / 100, unit = (x: number, z: number): [number, number] => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };

function paint(b: { outer: number[]; holes?: number[][] }, fn: (k: number) => void): void {
  const r = b.outer; let z0 = Infinity, z1 = -Infinity; for (let k = 1; k < r.length; k += 2) { z0 = Math.min(z0, r[k]!); z1 = Math.max(z1, r[k]!); }
  for (let j = Math.max(0, Math.floor((z0 - Z0) / G)); j <= Math.min(H - 1, Math.ceil((z1 - Z0) / G)); j++) {
    const z = Z0 + (j + 0.5) * G, xs: number[] = [];
    for (const q of [r, ...(b.holes ?? [])]) for (let i = 0, n = q.length / 2, p = n - 1; i < n; p = i++) { const zi = q[i * 2 + 1]!, zp = q[p * 2 + 1]!; if (zi > z !== zp > z) xs.push(q[i * 2]! + ((q[p * 2]! - q[i * 2]!) * (z - zi)) / (zp - zi)); }
    xs.sort((a, c) => a - c); for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.max(0, Math.ceil((xs[k]! - X0) / G - 0.5)); i < Math.min(W, (xs[k + 1]! - X0) / G - 0.5); i++) fn(j * W + i);
  }
}
const mark = (lines: ArrayLike<number>[], half: number): Uint8Array => { const m = new Uint8Array(W * H); for (const l of lines) for (let i = 2; i < l.length; i += 2) { const ax = l[i - 2]!, az = l[i - 1]!, n = Math.ceil(Math.hypot(l[i]! - ax, l[i + 1]! - az) / 0.25) || 1; for (let q = 0; q <= n; q++) for (let dz = -half; dz <= half; dz += 0.5) for (let dx = -half; dx <= half; dx += 0.5) { const k = cell(ax + ((l[i]! - ax) * q) / n + dx, az + ((l[i + 1]! - az) * q) / n + dz); if (k >= 0 && k < m.length) m[k] = 1; } } return m; };

/** Height of the railway's bed: on its embankment, on the slope west of the station, and down in the cut (below zero). 0 = no railway. */
const bed = new Float32Array(W * H); for (const d of streets.decks) if (d.kind === 'rail') paint(d.poly, (k) => { bed[k] = px(k) < VIADUCT_X ? bedAt(px(k), pz(k)) : d.top; }); else if (d.kind === 'cut') paint(d.poly, (k) => { bed[k] = bedAt(px(k), pz(k)) || 0.01; });
/** The highest piece of bed under these cells that a track lies on. */
const highest = (b: BuildingRec): { n: number; over: number; high: number; /** share that stands down in the cut, and how deep */ down: number; deep: number } => { let n = 0, over = 0, high = -99, m = 0, sum = 0; paint(b, (k) => { n++; if (bed[k]) { high = Math.max(high, bed[k]!); if (rails[k]) over++; if (bed[k]! < -0.5) { m++; sum += bed[k]!; } } }); return { n, over, high: over ? high : 0, down: m / (n || 1), deep: sum / (m || 1) }; };
/** Height of what stands there without a gap below, per half metre. Filled from the lowest part to the highest; landmarks hold themselves up. */
const top = new Float32Array(W * H), raise = (b: BuildingRec) => { for (const q of [b, ...(b.crest ? [{ outer: b.crest.filter((_, i) => i % 3 !== 1) }] : [])]) paint(q, (k) => { top[k] = Math.max(top[k]!, b.y1); }); }, bare = () => { top.set(bed); for (const ring of site.landmarkSolids) paint({ outer: ring }, (k) => { top[k] = Math.max(top[k]!, 30); }); }, onGround = (k: number): boolean => top[k]! < 0.5 || top[k] === bed[k]; bare();
const low = (p: BuildingRec, q: BuildingRec) => p.y0 - q.y0 || p.y1 - q.y1, freeCells = (b: BuildingRec): { cells: number[]; n: number } => { const cells: number[] = []; let n = 0; paint(b, (k) => { n++; if (top[k]! < b.y0 - 0.6) cells.push(k); }); return { cells, n }; };
/** How far every free spot is from the next hold (a wall or a part that it rests on), and how far this part may reach out on its own. */
function hold(b: BuildingRec, cells: number[]): { set: Set<number>; dist: Map<number, number>; far: number; reach: number } {
  const thick = b.y1 - b.y0, set = new Set(cells), rests = new Set<number>(), dist = new Map<number, number>(), heap: number[][] = Array.from({ length: 400 }, () => []); paint(b, (k) => { if (!set.has(k)) rests.add(k); });
  // held where it rests on something, or where a wall that goes on above its underside touches it
  const holds = (k: number): boolean => { for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) { const q = k + dz * W + dx; if (rests.has(q) || (!set.has(q) && top[q]! > b.y0 + Math.min(0.35, thick * 0.4))) return true; } return false; };
  for (const k of cells) if (holds(k)) { dist.set(k, 0.5); heap[1]!.push(k); }
  for (let d = 0; d < heap.length; d++) for (const k of heap[d]!) { if (Math.round(dist.get(k)! * 2) !== d) continue; for (const [s, c] of [[1, 0.5], [-1, 0.5], [W, 0.5], [-W, 0.5], [W + 1, 0.707], [W - 1, 0.707], [1 - W, 0.707], [-1 - W, 0.707]] as const) { const q = k + s; if (!set.has(q)) continue; const v = dist.get(k)! + c; if (v < (dist.get(q) ?? Infinity) - 1e-6) { dist.set(q, v); heap[Math.min(heap.length - 1, Math.round(v * 2))]!.push(q); } } }
  let far = 0; for (const k of cells) far = Math.max(far, dist.get(k) ?? 99); return { set, dist, far, reach: thick < 1.5 ? 1.7 : thick < 4.6 ? 3.2 : 4.3 };
}
const settle = (b: BuildingRec, free: number, n: number) => { if (b.crest) raise(b); else paint(b, (k) => { if (top[k]! >= b.y0 - 0.6 || free > n * 0.5) top[k] = Math.max(top[k]!, b.y1); }); }; // (a wall that leans out carries what stands on it)

// ---- walls that the model leaves out
const map = new OsmIndex(loadOsm(OSM_PBF, join(RAW, 'osm-crop.json'))), foot = mark(streets.walkEdges.map((e) => { const a = streets.walkNodes[e.a]!, b = streets.walkNodes[e.b]!; return [a.x, a.z, b.x, b.z]; }), 0), rails = mark(streets.rail, 1.5);

// ---- the trains have their way: 5.5 m from the embankment up, 2.3 m to each side of a track
const TRAIN = 5.5; let lifted = 0, opened = 0; trainWalls(all);
/** The tracks near `b` as strips. */
const strips = (b: BuildingRec): Shape[] => { const [x0, z0, x1, z1] = bounds(b.outer), out: Shape[] = []; for (const l of streets.rail) for (let i = 2; i < l.length; i += 2) { const ax = l[i - 2]!, az = l[i - 1]!, bx = l[i]!, bz = l[i + 1]!, L = Math.hypot(bx - ax, bz - az); if (L < 0.01 || Math.max(ax, bx) < x0 - 4 || Math.min(ax, bx) > x1 + 4 || Math.max(az, bz) < z0 - 4 || Math.min(az, bz) > z1 + 4) continue; const ux = (bx - ax) / L, uz = (bz - az) / L, e = 0.6, w = 2.3, P = (s: number, o: number) => [ax + ux * s - uz * o, az + uz * s + ux * o]; out.push({ outer: asOuter([...P(-e, -w), ...P(-e, w), ...P(L + e, w), ...P(L + e, -w)]), holes: [] }); } return out.length ? unionShapes(out) : []; };
/**
 * Huts between the tracks. The City's model counts the height of this one, above the western mouth of the fly-under, from the floor of the tracks that go in below it, which made a tower
 * of 12 m out of 4 m (its shadow in the air photos of 2023 is 3.5 m long).
 */
const HUTS = [{ x: -1400, z: 256, tall: 3.8 }] as const;
const hut = (b: BuildingRec): void => { const h = HUTS.find((q) => Math.hypot(b.outer[0]! - q.x, b.outer[1]! - q.z) < 12); if (!h) return; b.y1 = r2(b.y0 + h.tall); b.floorH = b.groundH = h.tall; b.style = FacadeStyle.Blank; b.wall = [150, 145, 136]; b.trim = [120, 116, 110]; };
for (const b of [...all]) { // a building that they run into: low ones end below the rails, high ones open up around them
  if (b.y0 > 1 || b.y0 < -0.5 || fixed.has(b)) continue; /* (down there already) */ const { over, high, down, deep } = highest(b); if (down > 0.5) { b.y0 = r2(b.y0 + deep); b.y1 = r2(b.y1 + deep); hut(b); opened++; const free = shapeArea({ outer: b.outer, holes: [] }); if (subtract([{ outer: b.outer, holes: [] }], strips(b)).reduce((s, q) => s + shapeArea(q), 0) < free - 0.2) throw new Error(`a train runs into the shed at ${b.outer[0]}, ${b.outer[1]}`); continue; } /* a shed of the railway stands down there */ if (over < 12 || b.y1 < high + 0.01) continue;
  if (b.y1 < high + 1.3 || shapeArea({ outer: b.outer, holes: b.holes ?? [] }) < 60) { b.y1 = r2(high - 0.05); opened++; continue; } if (b.frontage.length || b.y1 < high + TRAIN + 2.5) { console.log(`tracks run through ${index(b)} ${b.name ?? ''}, left as it is`); continue; }
  const { hall: _, holes: __, ...rest } = b, cut = strips(b), base = tidy(openThin(subtract([{ outer: b.outer, holes: b.holes ?? [] }], cut), 0.35), 0.03, 4); b.y0 = r2(high + TRAIN); b.tier = 1; opened++;
  for (const q of base) { const r: BuildingRec = { ...rest, outer: q.outer.map(r2), ...(q.holes.length ? { holes: q.holes.map((h) => h.map(r2)) } : {}), y0: 0, y1: b.y0, tier: 0, frontage: [] }; file.buildings.push(r); all.push(r); }
}
for (const b of [...all]) { // a bridge or canopy that hangs too low goes up; it reaches the building at its end, or gets stairs
  if (b.y0 < 1 || b.y1 - b.y0 > 9 || fixed.has(b)) continue; const { n, over, high } = highest(b); if (over < n * 0.25 || b.y0 > high + TRAIN - 0.2) continue;
  const bridge = b.y0 < high + 3, up = high + TRAIN - b.y0, r = b.outer, m = r.length / 2; b.y0 = r2(b.y0 + up); b.y1 = r2(b.y1 + up); lifted++;
  const extend = (outer: number[], y0: number) => { const { hall: _, holes: __, ...rest } = b, q: BuildingRec = { ...rest, outer: outer.map(r2), y0: r2(y0), tier: y0 > 0 ? 1 : 0, frontage: [] }; file.buildings.push(q); all.push(q); };
  if (bridge) for (let i = 0; i < m; i++) {
    const j = (i + 1) % m, ax = r[i * 2]!, az = r[i * 2 + 1]!, bx = r[j * 2]!, bz = r[j * 2 + 1]!, L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L, at = (d: number): [number, number] => [(ax + bx) / 2 + nx * d, (az + bz) / 2 + nz * d], [X, Z] = at(1.5); if (L > 8 || L < 2 || bed[cell(X, Z)] || inRing(r, X, Z)) continue;
    const beyond = [0.5, 1.5, 2.5, 3.5, 4.5].map(at), there = all.filter((q) => q !== b && beyond.some(([x, z]) => inRing(q.outer, x, z))), end = there.filter((q) => q.y0 < b.y0 + 0.5 && q.y1 > b.y0 + 2); if (beyond.some(([x, z]) => site.landmarkSolids.some((q) => inRing(q, x, z)))) continue;
    const box = [bx, bz, ax, az, ax + nx * 4.6, az + nz * 4.6, bx + nx * 4.6, bz + nz * 4.6], strip = asOuter(box);
    if (end.length) for (const q of tidy(subtract([{ outer: strip, holes: [] }], end.map((e) => ({ outer: e.outer, holes: e.holes ?? [] }))), 0.02, 1)) extend(q.outer, b.y0); else extend(strip, there.reduce((h, q) => (q.y1 < b.y0 ? Math.max(h, q.y1) : h), 0));
  }
}
const OPEN = /^(roof|canopy|carport|bridge)$/, notes: string[] = [], walled: number[][] = []; let lowered = 0, added = 0;
/** What the map says about the free part of `b`, and what goes on beneath. Shares of its area; `path` in metres. */
function facts(b: BuildingRec, cells: number[]) {
  let closed = 0, open = 0, walk = 0, train = 0, cars = 0, ground = 0; const under: number[] = [], votes = new Map<string, number>();
  for (const [q, k] of cells.entries()) {
    const x = px(k), z = pz(k), i = map.at(x, z), t = i < 0 ? null : map.list[i]!; if (t) { votes.set(t.id, (votes.get(t.id) ?? 0) + 1); if (OPEN.test(t.tags.building ?? '') || Number(t.tags.min_height ?? 0) > 1 || Number(t.tags['building:min_level'] ?? 0) > 0) open++; else closed++; }
    if (foot[k]) walk++; if (rails[k]) train++; if (onGround(k)) ground++; under.push(top[k]!); if (q % 3 === 0 && road.inside(x, z)) cars += 3;
  }
  const n = cells.length, gap = b.y0 - under.sort((p, q) => p - q)[n >> 1]!; return { closed: closed / n, open: open / n, train: train / n, cars: cars / n, ground: ground / n, path: walk * G, gap, thin: b.y1 - b.y0 < 1.5, id: [...votes].sort((p, q) => q[1] - p[1])[0]?.[0] ?? '' };
}
/** The same building once more under the free part of `b`: down to the ground, or to the roofs below. */
function wallsUnder(b: BuildingRec): BuildingRec[] {
  const out: BuildingRec[] = [], [x0, z0, x1, z1] = bounds(b.outer), near = (r: number[]) => { const q = bounds(r); return q[0] < x1 && q[2] > x0 && q[1] < z1 && q[3] > z0; }, shape = (o: { outer: number[]; holes?: number[][] }): Shape[] => [{ outer: o.outer, holes: o.holes ?? [] }];
  const add = (s: Shape[], y0: number) => { for (const q of tidy(openThin(s, 0.35), 0.05, 4)) if ([q.outer, ...q.holes].every(isSimple)) { const { holes: _, frontage: __, hall: ___, crest: ____, foot: _____, ...rest } = b; out.push({ ...rest, outer: q.outer.map(r2), ...(q.holes.length ? { holes: q.holes.map((h) => h.map(r2)) } : {}), y0: r2(y0), y1: b.y0, tier: y0 > 0 ? b.tier : 0, frontage: [] }); } };
  let rest = subtract(shape(b), site.landmarkSolids.filter(near).map((outer) => ({ outer, holes: [] })));
  for (const o of all.filter((q) => q !== b && q.y0 < b.y0 - 0.6 && near(q.outer)).sort((p, q) => q.y1 - p.y1)) { if (!rest.length) break; const s = shape(o); if (o.y1 < b.y0 - 0.6) add(intersect(rest, s), o.y1); rest = subtract(rest, s); }
  add(rest, 0); return out;
}
/** A bare slab that turns out to be a whole building gets the face that such a building has here, the same one for all parts of it. */
const faces = new Map<string, ReturnType<typeof lookFor>>();
function dress(b: BuildingRec, id: string): void {
  if (b.style !== FacadeStyle.Blank && b.style !== FacadeStyle.Mechanical) return; const tags = map.list.find((q) => q.id === id)?.tags ?? {}, [x0, z0, x1, z1] = bounds(b.outer), w = x1 - x0, d = z1 - z0, x = (x0 + x1) / 2, z = (z0 + z1) / 2;
  const area = shapeArea({ outer: b.outer, holes: b.holes ?? [] }), site = { tags, part: {}, h: b.y1, area, x, z, zone: zoneOf(x, z), seed: b.seed, retail: false, slender: Math.max(w, d) / Math.max(1, Math.min(w, d)) }, l = lookFor(site), look = faces.get(id) ?? (l.style === FacadeStyle.Blank || l.style === FacadeStyle.Mechanical ? lookFor(site, 'podium') : l); if (id) faces.set(id, look);
  Object.assign(b, { ...look, bayW: r2(look.bayW), floorH: r2(look.floorH), groundH: r2(Math.min(look.groundH, b.y1 - 0.6)), balcony: 0 });
}
const closedIds = new Set<string>(), later: BuildingRec[] = [];
const close = (b: BuildingRec, cells: number[], id: string, why: string): void => {
  const area = shapeArea({ outer: b.outer, holes: b.holes ?? [] }), parts = wallsUnder(b); notes.push(`${String(index(b)).padStart(5)} ${(b.name ?? '-').slice(0, 30).padEnd(30)} y ${b.y0.toFixed(1)}–${b.y1.toFixed(1)}  ${(cells.length * G * G).toFixed(0).padStart(5)} m² at ${px(cells[cells.length >> 1]!).toFixed(0)}, ${pz(cells[cells.length >> 1]!).toFixed(0)}: ${why}`);
  if (parts.length === 1 && parts[0]!.y0 === 0 && shapeArea({ outer: parts[0]!.outer, holes: parts[0]!.holes ?? [] }) > area * 0.96) { b.y0 = 0; b.tier = 0; dress(b, id); walled.push(b.outer); lowered++; } else for (const p of parts) { added++; file.buildings.push(p); all.push(p); if (p.y0 < 2) walled.push(p.outer); raise(p); }
  raise(b);
};
for (const b of [...all].sort(low)) {
  if (b.y0 < 1) { raise(b); continue; }
  const { cells, n } = freeCells(b); if (cells.length < 14 || b.y0 < 2.1) { settle(b, cells.length, n); continue; } const own = hold(b, cells); if (own.far <= own.reach) { settle(b, cells.length, n); continue; }
  const q = facts(b, cells), busy = q.cars > 0.04 || q.train > 0.04 || q.path > 4 || q.open > 0.5, high = q.ground < 0.5 ? 3.2 : q.thin ? (q.closed > 0.6 ? 7.5 : Infinity) : 9;
  if (!busy && q.gap > high && !fixed.has(b)) { close(b, cells, q.id, `closed down to ${q.ground < 0.5 ? 'the roof' : 'the ground'}, ${q.gap.toFixed(1)} m`); if (q.closed > 0.6 && q.id) closedIds.add(q.id); continue; }
  if (!busy && q.closed > 0.6 && q.id) later.push(b); settle(b, cells.length, n);
}
for (const b of later) { const { cells } = freeCells(b); if (cells.length < 14 || fixed.has(b)) continue; const { id } = facts(b, cells); if (closedIds.has(id)) close(b, cells, id, 'closed like the rest of its building'); }

// ---- columns and rods under the rest
bare();
const columns: Pillar[] = [], rods: Rod[] = [], plans: { b: BuildingRec; free: number[]; posts: Pillar[]; rods: Rod[]; note: string }[] = [], inWalls = (x: number, z: number, r = 0): boolean => walled.some((q) => inRing(q, x, z) || (r > 0 && [0, 1, 2, 3].some((a) => inRing(q, x + Math.cos(a * 1.571) * r, z + Math.sin(a * 1.571) * r))));
const doors: [number, number][] = walls.flatMap((q) => q.shops.map((s): [number, number] => { const u = (s.door[0] + s.door[1]) / 2; return [q.x0 + q.dx * u + q.nx * 0.8, q.z0 + q.dz * u + q.nz * 0.8]; })), doorNear = (x: number, z: number, r: number): boolean => doors.some(([a, c]) => Math.abs(a - x) < r && Math.abs(c - z) < r && Math.hypot(a - x, c - z) < r);
/** May a column of radius r stand here, on something `floor` high? On a lower roof only other columns matter, on the embankment the tracks as well. */
function mayStand(x: number, z: number, r: number, floor: number): boolean {
  if (columns.some((q) => Math.abs(q[0] - x) < 4 && Math.hypot(q[0] - x, q[1] - z) < r + q[2] + 1.6)) return false; if (floor > 0.5) return floor !== bed[cell(x, z)] || rail.near(x, z, r + 1.95).d >= r + 1.95;
  if (road.inside(x, z) || road.near(x, z, r + 0.42).d < r + 0.42 || rail.near(x, z, r + 1.95).d < r + 1.95 || tram.near(x, z, r + 1.8).d < r + 1.8) return false;
  return paths.near(x, z, r + 0.5).d >= r + 0.5 && !doorNear(x, z, r + 1.05) && site.clear(x, z, r + 0.15);
}
const bright = (c: readonly number[]): number => c[0]! * 0.3 + c[1]! * 0.59 + c[2]! * 0.11, warm = (c: readonly number[]): number => c[0]! - c[2]!;
if (VALLEY) setLand((await Bun.file(baked('rise.json')).json()) as RiseFile);
/** Where a column that stands on the ground begins: at the sidewalk, or on this sheet where the valley lies deeper, a little below its lowest side. */
const stands = (x: number, z: number, r: number): number => { const y = VALLEY ? Math.min(...[[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].map(([a, c]) => valleyAt(x + a!, z + c!))) : 0; return y < 0 ? y - 0.3 : CURB_H; };
/** Material of the columns: steel in the colour of the window frames under thin roofs, otherwise what the building itself is made of. */
function material(b: BuildingRec, thin: boolean): number {
  const w = bright(b.wall), t = bright(b.trim); if (thin || b.style === FacadeStyle.SteelGridDark) return t > 165 ? POST.SteelWhite : t > 90 ? POST.Steel : POST.SteelDark;
  if (b.style === FacadeStyle.BrickWarehouse || b.style === FacadeStyle.BrickVictorian || b.style === FacadeStyle.BrickHouse) return w > 135 ? POST.BrickBuff : w > 75 ? POST.BrickRed : POST.BrickDark;
  if (b.style === FacadeStyle.LimestoneClassic || b.style === FacadeStyle.StoneGrid) return w < 105 ? POST.Granite : warm(b.wall) > 38 ? POST.Sandstone : POST.Limestone; return w > 185 ? POST.ConcretePale : w > 95 ? POST.Concrete : POST.ConcreteDark;
}

for (const b of all.sort(low)) {
  if (b.y0 < 1) { raise(b); continue; }
  const { cells, n } = freeCells(b), done = () => settle(b, cells.length, n); if (cells.length < 14 || b.y0 < 2.1 || b.y0 > 90) { done(); continue; }
  const thick = b.y1 - b.y0, thin = thick < 1.5, { set, dist, far, reach } = hold(b, cells), ground = cells.filter(onGround).length / cells.length, plan = { b, free: cells, posts: [] as Pillar[], rods: [] as Rod[], note: '' }; plans.push(plan);
  if (far <= reach) { plan.note = 'reaches out on its own'; done(); continue; }
  const hung = thin && far <= 3.6 ? rodsFor(b, cells, dist) : []; if (hung.length) { plan.rods = hung; rods.push(...hung); plan.note = `${hung.length} rods`; done(); continue; }

  const inset = Math.min(thin ? 0.55 : 0.85, far * 0.3), free = (x: number, z: number) => { const k = cell(x, z); return set.has(k) && (dist.get(k) ?? 99) > reach * 0.55; }, [ux, uz] = longest(b.outer), yaw = r2(Math.atan2(-uz, ux)), kind = material(b, thin);
  const R = thin ? (b.y0 > 7.5 || far > 9 ? 0.2 : b.y0 > 5 || far > 6 ? 0.15 : 0.11) : Math.min(0.72, 0.27 + 0.011 * Math.min(60, thick) + 0.012 * Math.min(12, b.y0)), step = thin ? (far > 6 ? 6.4 : 5.2) : thick > 25 ? 8.2 : 7;
  /** Where it should stand, or as near as possible: along the edge, then inwards. `gap`: least distance to the other columns of this part. */
  const add = (x: number, z: number, nx: number, nz: number, slide: number, tx: number, tz: number, gap: number): boolean => {
    for (const inw of [0, 0.6, 1.3, 2.1]) for (const s of [0, 0.6, -0.6, 1.3, -1.3, 2.1, -2.1]) { if (Math.abs(s) > slide) continue; const X = x + tx * s + nx * inw, Z = z + tz * s + nz * inw, k = cell(X, Z); if (!set.has(k) || plan.posts.some((q) => Math.hypot(q[0] - X, q[1] - Z) < gap) || !mayStand(X, Z, R, top[k]!)) continue; const c: Pillar = [r2(X), r2(Z), r2(R), top[k]! > 0.5 || top[k]! < -0.3 ? r2(top[k]!) : r2(stands(X, Z, R)), r2(b.y0), kind, yaw]; plan.posts.push(c); columns.push(c); return true; }
    return false;
  };
  // along the free edge: the corners first, then even steps between them
  const edges: { x: number; z: number; tx: number; tz: number; nx: number; nz: number; from: number; to: number }[] = [];
  for (const ring of [b.outer, ...(b.holes ?? [])]) {
    const pts = tidyRing(ring), m = pts.length, off = pts.map((p, k) => { const a = pts[(k + m - 1) % m]!, c = pts[(k + 1) % m]!, u = unit(p[0] - a[0], p[1] - a[1]), v = unit(c[0] - p[0], c[1] - p[1]), s = u[1] + v[1], t = -u[0] - v[0], l = Math.max(0.5, (s * s + t * t) / 2); return [p[0] + (s / l) * inset, p[1] + (t / l) * inset] as [number, number]; });
    for (let k = 0; k < m; k++) {
      const a = off[k]!, c = off[(k + 1) % m]!, L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.4) continue; const tx = (c[0] - a[0]) / L, tz = (c[1] - a[1]) / L; let from = -1;
      for (let s = 0; s <= L + 0.25; s += 0.25) { const here = s <= L && free(a[0] + tx * s, a[1] + tz * s); if (here && from < 0) from = s; if (here || from < 0) continue; const to = Math.min(L, s - 0.25); if (to - from > 1) edges.push({ x: a[0], z: a[1], tx, tz, nx: tz, nz: -tx, from, to }); from = -1; }
    }
  }
  for (const e of edges) for (const u of [e.from, e.to]) add(e.x + e.tx * u, e.z + e.tz * u, e.nx, e.nz, 1.4, e.tx, e.tz, step * 0.42);
  for (const e of edges) { const len = e.to - e.from, runs = Math.max(1, Math.round(len / step)); for (let q = 1; q < runs; q++) { const u = e.from + (len * q) / runs; add(e.x + e.tx * u, e.z + e.tz * u, e.nx, e.nz, 2.2, e.tx, e.tz, step * 0.55); } }
  // rows under the middle of large ones
  const base = plan.posts[0] ?? [px(cells[0]!), pz(cells[0]!)], held = (k: number): number => { const x = px(k), z = pz(k); let d = dist.get(k) ?? 99; for (const p of plan.posts) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return d; }, span = step * 0.82, need = cells.filter((k) => held(k) > span);
  if (need.length) {
    const seen = new Set<string>(), spots: [number, number, number][] = [];
    for (const k of need) { const a = Math.round(((px(k) - base[0]!) * ux + (pz(k) - base[1]!) * uz) / step), c = Math.round((-(px(k) - base[0]!) * uz + (pz(k) - base[1]!) * ux) / step), id = `${a},${c}`; if (seen.has(id)) continue; seen.add(id); const x = base[0]! + (a * ux - c * uz) * step, z = base[1]! + (a * uz + c * ux) * step, q = cell(x, z); if (set.has(q) && held(q) > step * 0.55) spots.push([x, z, held(q)]); }
    for (const [x, z] of spots.sort((p, q) => q[2] - p[2])) add(x, z, -uz, ux, 2.2, ux, uz, step * 0.62);
    for (let round = 0; round < 40; round++) { let worst = -1, wd = span * 1.12; for (const k of cells) { const d = held(k); if (d > wd) { wd = d; worst = k; } } if (worst < 0 || !add(px(worst), pz(worst), ux, uz, 2.2, -uz, ux, step * 0.55)) break; }
  }
  const worst = cells.reduce((m, k) => Math.max(m, held(k)), 0); plan.note = `${plan.posts.length} columns ${ground > 0.5 ? 'on the ground' : 'on a roof'}, at most ${worst.toFixed(1)} m from the next hold`; done();
}

// ---- the streets that cross the railway's cut: rows of columns between the tracks, where these leave room
const floorAt = cutFloor(streets), piers: Pillar[] = [], down = diving(streets), dive = Field.lines(streets.rail.filter((_, i) => down[i])), BESIDE = 0.42 + DIVE.half + 0.4; // (and none in the walls of the fly-under's trench)
/** Beside the roads that pass below as well: how much room is left between a place and their parapets. */
const sunkRoads = streets.edges.filter((e) => e.elev?.some((v) => v < -1)), beside = (x: number, z: number): number => { let d = 99; for (const e of sunkRoads) for (let i = 2; i < e.pts.length; i += 2) { const ax = e.pts[i - 2]!, az = e.pts[i - 1]!, dx = e.pts[i]! - ax, dz = e.pts[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t) - e.width / 2 - 0.65); } return d; };
for (const d of streets.decks) if (d.kind === 'bridge' && !VALLEY) { // (the bridges of the Don Valley have theirs from tools/valley/furnish.ts)
  const o = d.poly.outer, [ax, az, bx, bz] = bounds(o), cx = (ax + bx) / 2, cz = (az + bz) / 2, R = 0.42, need = R + 1.95; let ux = 1, uz = 0, best = Infinity;
  for (const l of streets.rail) for (let i = 2; i < l.length; i += 2) { const q = Math.hypot((l[i]! + l[i - 2]!) / 2 - cx, (l[i + 1]! + l[i - 1]!) / 2 - cz); if (q < best && Math.abs(l[i]! - l[i - 2]!) > 0.5) { best = q; [ux, uz] = unit(l[i]! - l[i - 2]!, l[i + 1]! - l[i - 1]!); if (ux < 0) { ux = -ux; uz = -uz; } } }
  const at = (s: number, v: number): [number, number] => [cx + ux * s - uz * v, cz + uz * s + ux * v], long = Math.hypot(bx - ax, bz - az) / 2, room = (s: number, v: number): boolean => { const [x, z] = at(s, v); return inRing(o, x, z) && rail.near(x, z, need).d >= need && beside(x, z) > R + 0.25 && (diveAt(x) < 0.05 || dive.near(x, z, BESIDE).d >= BESIDE); }; let last = -Infinity, rows = 0;
  for (let v = -long; v <= long; v += 0.1) { // a row where most of its columns find room, in the middle of the gap, and not sooner than 8 m after the last one
    const seat = (w: number): number[] => { const s: number[] = []; for (let q = -long; q <= long; q += 0.5) if ([-1.3, 0, 1.3].every((e) => inRing(o, ...at(q + e, w)))) s.push(q); return s; }, s = seat(v); if (v < last + 8 || s.length < 14) continue; const n = Math.max(2, Math.round((s.at(-1)! - s[0]!) / 6.4) + 1), spots = (w: number) => { const g = seat(w); return Array.from({ length: n }, (_, i) => g[0]! + ((g.at(-1)! - g[0]!) * i) / (n - 1)).filter((q) => room(q, w)); };
    if (spots(v).length < n * 0.7) continue; let wide = v; while (wide < v + 3 && seat(wide + 0.1).length && spots(wide + 0.1).length >= n * 0.7) wide += 0.1; const mid = (v + wide) / 2; for (const q of spots(mid)) { const [x, z] = at(q, mid); piers.push([r2(x), r2(z), R, r2(floorAt(x, z)), r2(-d.thickness), POST.Concrete, r2(Math.atan2(-uz, ux))]); } last = mid; rows++;
  }
  console.log(`bridge at ${cx.toFixed(0)}, ${cz.toFixed(0)}: ${rows} rows of columns between the tracks`);
}

/** Rods from the wall above down to the outer edge of a canopy, about every three metres; none where there is no wall to hold them. */
function rodsFor(b: BuildingRec, cells: number[], dist: Map<number, number>): Rod[] {
  const out: Rod[] = [], pts = tidyRing(b.outer), m = pts.length;
  for (let k = 0; k < m; k++) {
    const a = pts[k]!, c = pts[(k + 1) % m]!, L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 2.4) continue; const tx = (c[0] - a[0]) / L, tz = (c[1] - a[1]) / L, nx = tz, nz = -tx, n = Math.max(1, Math.round((L - 1.2) / 3.2)); // inwards = (nx, nz)
    for (let q = 0; q <= n; q++) {
      const s = 0.6 + ((L - 1.2) * q) / n, x = a[0] + tx * s + nx * 0.3, z = a[1] + tz * s + nz * 0.3, d = dist.get(cell(x, z)); if (d === undefined || d < 1.2) continue;
      for (let t = 0.5; t < 5; t += 0.25) { const X = x + nx * t, Z = z + nz * t, h = top[cell(X, Z)]!; if (h > b.y1 + 1.6) { out.push([r2(x), r2(b.y1 - 0.02), r2(z), r2(X), r2(Math.min(h - 0.5, b.y1 + Math.max(1.5, t * 0.8))), r2(Z)]); break; } }
    }
  }
  return cells.every((k) => (dist.get(k) ?? 99) <= 1.7 || out.some((r) => Math.hypot(r[0] - px(k), r[2] - pz(k)) < 4.4)) ? out : [];
}
/** Without points on a straight line and without steps shorter than half a metre. Outer rings run so that (dz, -dx) of an edge points inwards. */
function tidyRing(r: number[]): [number, number][] {
  const p = Array.from({ length: r.length / 2 }, (_, i): [number, number] => [r[i * 2]!, r[i * 2 + 1]!]);
  for (let again = true; again && p.length > 3; ) { again = false; for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length]!, b = p[i]!, c = p[(i + 1) % p.length]!, u = unit(b[0] - a[0], b[1] - a[1]), v = unit(c[0] - b[0], c[1] - b[1]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5 || Math.abs(u[0] * v[1] - u[1] * v[0]) < 0.05) { p.splice(i, 1); again = true; break; } } }
  return p;
}
function longest(r: number[]): [number, number] { let best = 0, u: [number, number] = [1, 0]; const p = tidyRing(r); p.forEach((a, i) => { const c = p[(i + 1) % p.length]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > best) { best = l; u = unit(c[0] - a[0], c[1] - a[1]); } }); return u; }

// ---- nothing stands inside the new walls
const before = streets.trees.length + streets.furniture.length + streets.lamps.length; if (walled.length) { streets.trees = streets.trees.filter(([x, z]) => !inWalls(x, z, 0.5)); streets.furniture = streets.furniture.filter(([, x, z]) => !inWalls(x, z, 0.3)); streets.lamps = streets.lamps.filter(([x, z]) => !inWalls(x, z, 0.2)); }
const gone = before - streets.trees.length - streets.furniture.length - streets.lamps.length; streets.pillars = columns; streets.piers = piers; streets.rods = rods;
if (!f.dry) { await Bun.write(baked('buildings.json'), JSON.stringify(file)); await Bun.write(baked('streets.json'), JSON.stringify(streets)); }
const big = plans.filter((p) => p.posts.length || p.rods.length || p.note !== 'reaches out on its own').sort((a, c) => c.free.length - a.free.length), none = big.filter((p) => !p.posts.length && !p.rods.length);
if (lifted + opened) console.log(`tracks: ${lifted} bridges and canopies lifted, ${opened} buildings opened or lowered`);
console.log(`walls: ${lowered} parts reach the ground now, ${added} pieces added below others, ${gone} things inside them taken away`); for (const n of notes) console.log(`  ${n}`);
console.log(`${columns.length} columns and ${rods.length} rods under ${big.length - none.length} of ${plans.length} overhangs, ${none.length} without a place for a column, ${((performance.now() - t0) / 1000).toFixed(1)} s`);
for (const p of [...none, ...big.filter((q) => !none.includes(q)).slice(0, Number(f.list ?? 0))]) console.log(`${String(index(p.b)).padStart(5)} ${(p.b.name ?? '-').slice(0, 30).padEnd(30)} y ${p.b.y0.toFixed(1)}–${p.b.y1.toFixed(1)} ${(p.free.length * G * G).toFixed(0).padStart(5)} m² at ${px(p.free[p.free.length >> 1]!).toFixed(0)}, ${pz(p.free[p.free.length >> 1]!).toFixed(0)}: ${p.note}`);

if (f.plan) { // seen from above: grey = stands on the ground, yellow = open underneath, green = columns, light blue = rods, red = roads, blue = tracks, white = walking lines
  const sharp = (await import('sharp')).default; mkdirSync(f.plan, { recursive: true });
  for (const [no, p] of big.entries()) {
    const [a, c, d, e] = bounds(p.b.outer), x0 = a - 8, z0 = c - 8, x1 = d + 8, z1 = e + 8, s = Math.min(16, 760 / Math.max(x1 - x0, z1 - z0)), w = Math.ceil((x1 - x0) * s), h = Math.ceil((z1 - z0) * s), P = (x: number, z: number) => `${((x - x0) * s).toFixed(1)},${((z - z0) * s).toFixed(1)}`, line = (q: ArrayLike<number>) => Array.from({ length: q.length / 2 }, (_, i) => P(q[i * 2]!, q[i * 2 + 1]!)).join(' '), near = (q: number[]) => { const r = bounds(q); return r[2] > x0 && r[0] < x1 && r[3] > z0 && r[1] < z1; }, poly = (q: number[], st: string) => `<polygon points="${line(q)}" ${st}/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#2b2f33"/>${streets.road.filter((q) => near(q.outer)).map((q) => poly(q.outer, 'fill="#5a3434"')).join('')}${all.filter((q) => q.y0 < 1 && near(q.outer)).map((q) => poly(q.outer, 'fill="#8b8f94" stroke="#222"')).join('')}${site.landmarkSolids.filter(near).map((q) => poly(q, 'fill="#a04a9a"')).join('')}${poly(p.b.outer, 'fill="#e8c020" fill-opacity="0.35" stroke="#e8c020" stroke-width="2"')}${[...streets.rail, ...streets.tram].filter(near).map((l) => `<polyline points="${line(l)}" fill="none" stroke="#4a8fe0" stroke-width="1.5"/>`).join('')}${streets.walkEdges.map((q) => { const m = streets.walkNodes[q.a]!, o = streets.walkNodes[q.b]!; return near([m.x, m.z, o.x, o.z, m.x, o.z]) ? `<polyline points="${P(m.x, m.z)} ${P(o.x, o.z)}" stroke="#fff" stroke-opacity="0.6"/>` : ''; }).join('')}${p.rods.map((q) => `<polyline points="${P(q[0], q[2])} ${P(q[3], q[5])}" stroke="#5fe0ff" stroke-width="3"/>`).join('')}${p.posts.map((q) => `<circle cx="${P(q[0], q[1]).split(',')[0]}" cy="${P(q[0], q[1]).split(',')[1]}" r="${Math.max(3, q[2] * s)}" fill="#38ff7a" stroke="#000"/>`).join('')}</svg>`;
    await sharp(Buffer.from(svg)).png().toFile(join(f.plan, `${String(no).padStart(3, '0')}-${index(p.b)}.png`));
  }
}
