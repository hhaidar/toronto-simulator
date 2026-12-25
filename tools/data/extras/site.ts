/**
 * The finished map as somebody sees it who wants to put something down: what is road and what pavement, where walls and shop doors are, and
 * what stands there already. Reads only the published files, and numbers walls the way the running city does.
 */
import { layLand } from '../../lib/land.ts';
import type { PatiosFile } from '../../../src/shared/patios-types.ts';
import '../../lib/flat-canvas.ts';
import { resolve } from 'node:path';
import { rng } from '../../../src/core/geo.ts';
import { LANDMARKS } from '../../../src/models/landmarks/index.ts';
import { PrimList } from '../../../src/render/bvh.ts';
import type { BuildingRec, BuildingsFile, StreetsFile } from '../../../src/shared/city-types.ts';
import { WORLD } from '../../../src/shared/geo-ref.ts';
import { shopDoor, shopType, type ShopType } from '../../../src/shared/shops.ts';
import { buildCity, HF_H, HF_TEXEL, HF_W, WALL_WORDS } from '../../../src/world/city.ts';
import { buildGround } from '../../../src/world/ground.ts';
import { insideAny } from '../../../src/world/rings.ts';
import { grounded, type FencesFile } from '../../../src/world/fences-types.ts';
import { NameForm, type RoadSignsFile } from '../../../src/world/roadsigns-types.ts';
import { addYards, unpackYards, yardFile } from '../../../src/world/yards.ts';
import { Field, PointGrid, polysToSet, polySet, yawOf } from '../streets-geom.ts';
import { baked } from '../../lib/where.ts';

export const ROOT = resolve(import.meta.dir, '../../..');
export { yawOf };

/** One wall on the ground, seen from outside: it runs from (x0, z0) along (dx, dz), and (nx, nz) points into the open. */
export interface Wall { b: BuildingRec; x0: number; z0: number; dx: number; dz: number; nx: number; nz: number; L: number; front: boolean; /** what stands in the bays of its ground floor, for readFloor in src/world/backs.ts; 0 with shops */ word: number; shops: { u0: number; u1: number; door: [number, number]; kind: string; type: ShopType; name: string }[] }

/** How much room the furniture of streets.json takes (radius in metres). */
const ROOM: Record<string, number> = { play_tower: 2, play_swings: 2, patio_set: 1.1, patio_umbrella: 1.2, bike_share: 0.95, bike_ebike: 0.95, bike_dock: 0.6, bike_kiosk: 0.6, bike_map: 0.6, bike_smart: 0.6, bike_parked: 0.9, bike_ring: 0.75, transit_shelter: 2.3, hoarding: 1.3, scaffold: 1.5, bench: 0.95, planter: 0.95, hotdog_cart: 1.7, food_truck: 4, subway_entrance: 4, utility_box: 0.7, mailbox: 0.5, info_kiosk: 0.7, tower_crane: 3, umbrella_pink: 1.4, umbrella_yellow: 1.4, muskoka_chair: 0.7, sandwich_board: 0.6, picnic_table: 1.4, manhole: 0 };

const pcg = (v: number): number => { const s = (Math.imul(v, 747796405) + 2891336453) >>> 0, w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s) >>> 0, 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; };
/** hash1 of common.wgsl. */
export const hash1 = (h: number, k: number): number => (pcg((h + Math.imul(k, 0x9e3779b9)) >>> 0) >>> 8) / 16777216;

/** `pillars: false` leaves out what stands under overhangs, `signs: false` the posts of the street names, `fences: false` the fences, each for whoever puts them there. `yards: true` lays the ground between the houses into the streets, for the steps that run after yards.ts and write no streets.json: the others would see the yards of an earlier bake, and whoever writes the streets back would put everything there twice. */
export async function loadSite(o: { pillars?: boolean; signs?: boolean; fences?: boolean; patios?: boolean; yards?: boolean } = {}) {
  await layLand();
  const streets = (await Bun.file(baked('streets.json')).json()) as StreetsFile, file = (await Bun.file(baked('buildings.json')).json()) as BuildingsFile;
  // the ground between the houses, from yards.ts: one file for each square of the map
  for (let n = 0; o.yards; n++) { const f = Bun.file(baked(yardFile(n).replace(/^\/?data\//, ''))); if (!(await f.exists())) break; addYards(streets, unpackYards(await f.arrayBuffer())); }
  // parking garages that src/world/parking.ts draws as open decks have no walls in the running city
  const lots = Bun.file(baked('parking.json')), decks = new Set((await lots.exists()) ? ((await lots.json()) as { garages: { osm: string }[] }).garages.map((g) => g.osm) : []);
  const taken = LANDMARKS.flatMap((d) => d.clear), marks = LANDMARKS.flatMap((d) => { const b = d.build(); return [{ d, b }]; });
  const prims = new PrimList(), height = new Float32Array(HF_W * HF_H), ground = buildGround(streets, prims, height), city = buildCity(file, prims, { height, skip: (b) => insideAny(taken, b.outer) || !!(b.osm && decks.has(b.osm)), extra: marks.flatMap((m) => m.b.buildings ?? []) });
  const heightAt = (x: number, z: number): number => { const i = Math.floor((x - WORLD.minX) / HF_TEXEL), j = Math.floor((z - WORLD.minZ) / HF_TEXEL); return i < 0 || j < 0 || i >= HF_W || j >= HF_H ? 0 : height[j * HF_W + i]!; };

  // walls that stand on the ground, with their shops and doors
  const walls: Wall[] = [], wf = new Float32Array(city.walls), wu = new Uint32Array(city.walls); let w = 0;
  for (const b of city.buildings) for (const [ri, ring] of [b.outer, ...(b.holes ?? [])].entries()) for (let e = 0; e < ring.length / 2; e++, w++) {
    if (b.y0 > 1 || ri > 0) continue; const o = w * WALL_WORDS, L = wf[o + 4]!; if (L < 0.4) continue; const dx = wf[o + 2]!, dz = wf[o + 3]!, n = wu[o + 7]! & 63, at = (wu[o + 7]! >>> 6) & 0x3ffff;
    const shops = city.shops.slice(at, at + n).map(({ s }) => { const d = shopDoor(s); return { u0: s.u0, u1: s.u1, door: [d.u - d.w / 2, d.u + d.w / 2] as [number, number], kind: s.kind as string, type: shopType(s), name: s.name }; });
    walls.push({ b, x0: wf[o]!, z0: wf[o + 1]!, dx, dz, nx: -dz, nz: dx, L, front: (wu[o + 6]! & 1) === 1, word: n ? 0 : wu[o + 7]! & 0xffffff, shops });
  }
  const road = new Field(polysToSet(streets.road)), grass = new Field(polysToSet([...streets.grass, ...(streets.yards?.grass ?? [])])), land = new Field(polysToSet([...streets.sidewalk, ...streets.plaza, ...streets.lot, ...streets.boardwalk, ...streets.grass]));
  const solidRings = [...city.buildings.filter((b) => b.y0 < 2.1 && b.y1 > 0.6).map((b) => b.outer), ...marks.flatMap(({ b }) => b.solid), ...ground.solids], solid = new Field(polySet(solidRings.map((r) => [r]))), pool = new Field(polysToSet(streets.pool));
  const wallGrid = new PointGrid<number>(16); walls.forEach((q, i) => { for (let u = Math.min(4, q.L / 2); u < q.L; u += 8) wallGrid.add(q.x0 + q.dx * u, q.z0 + q.dz * u, i); });
  const paths = Field.lines(streets.walkEdges.map((e) => { const a = streets.walkNodes[e.a]!, b = streets.walkNodes[e.b]!; return [a.x, a.z, b.x, b.z]; })), crossing = new PointGrid<number>(6);
  for (const e of streets.walkEdges) if (e.kind === 1) for (const i of [e.a, e.b]) { const q = streets.walkNodes[i]!; crossing.add(q.x, q.z, 1); }

  const used = new PointGrid<number>(5), claim = (x: number, z: number, r: number): void => used.add(x, z, r);
  for (const [x, z] of streets.lamps) claim(x, z, 0.3); for (const [x, z, yaw] of streets.yards?.stalls ?? []) for (const d of [-1.7, 0, 1.7]) claim(x - Math.sin(yaw) * d, z - Math.cos(yaw) * d, 1.1); for (const [x, z] of streets.signals) claim(x, z, 0.35); for (const [x, z] of streets.trees) claim(x, z, 0.45); for (const [id, x, z] of streets.furniture) { const r = ROOM[id] ?? 0.4; if (r && (o.signs !== false || !['street_sign_pole', 'traffic_post', 'subway_pole'].includes(id))) claim(x, z, r); }
  // names of the streets: nothing tall stands under a plate, and nothing else is strapped to a lamp that carries them
  const roadFile = Bun.file(baked('roadsigns.json')), hung = o.signs !== false && (await roadFile.exists()) ? ((await roadFile.json()) as RoadSignsFile) : null, named: ReadonlySet<number> = new Set(hung?.lamps ?? []);
  for (const [form, x, , z, yaw, r, w] of hung?.names ?? []) if (form !== NameForm.Arm) for (let u = 0.35; u < r + w; u += 0.3) claim(x - Math.sin(yaw) * u, z - Math.cos(yaw) * u, 0.12);
  const fenceFile = Bun.file(baked('fences.json')), fenced = o.fences !== false && (await fenceFile.exists()) ? ((await fenceFile.json()) as FencesFile) : null;
  for (const [x0, z0, x1, z1] of [...(fenced?.runs ?? []).filter(grounded).map((q) => [q[2]!, q[4]!, q[5]!, q[7]!] as const), ...(fenced?.solids ?? []).map((q) => [q[2]!, q[3]!, q[4]!, q[5]!] as const)]) { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(L / 0.3)); for (let i = 0; i <= n; i++) claim(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, 0.12); }
  if (o.pillars !== false) for (const [x, z, r, y0] of streets.pillars ?? []) if (y0 < 1) claim(x, z, r + 0.1);
  for (const q of walls) for (const s of q.shops) { const u = (s.door[0] + s.door[1]) / 2; claim(q.x0 + q.dx * u + q.nx * 0.7, q.z0 + q.dz * u + q.nz * 0.7, 0.85); } // nobody blocks a shop door
  // the terraces of tools/data/patios.ts
  const patios = Bun.file(baked('patios.json'));
  if (o.patios !== false && (await patios.exists())) { const p = (await patios.json()) as PatiosFile; for (const q of p.seats) claim(q.x, q.z, 0.7); for (const list of Object.values(p.things)) for (const [x, , z] of list) claim(x!, z!, 0.55); }
  const clear = (x: number, z: number, r: number): boolean => { for (const q of used.within(x, z, r + 4.2)) if (q.d < r + q.v) return false; return true; };
  /** Is there room for something of radius r on the pavement, away from walking lines, walls and crossings? */
  const fits = (x: number, z: number, r: number, o: { lane?: number; wall?: number; kerb?: number } = {}): boolean => {
    const { lane = 0.3, wall = 0.1, kerb = 0.12 } = o;
    return x > WORLD.minX + 1 && x < WORLD.maxX - 1 && z > WORLD.minZ + 1 && z < WORLD.maxZ - 1 && land.inside(x, z) && !road.inside(x, z) && road.near(x, z, r + kerb).d === Infinity && !solid.inside(x, z) && solid.near(x, z, r + wall).d === Infinity && !pool.inside(x, z) && (lane < 0 || paths.near(x, z, r + lane).d === Infinity) && !crossing.any(x, z, r + 1.3) && clear(x, z, r);
  };
  /** First wall that a ray meets, at least `tall` metres high. */
  const wallBeyond = (x: number, z: number, dx: number, dz: number, max: number, tall = 0): { d: number; w: Wall; u: number } | null => {
    let best: { d: number; w: Wall; u: number } | null = null; const seen = new Set<number>();
    for (let t = 0; t <= max + 8; t += 8) for (const q of wallGrid.within(x + dx * t, z + dz * t, 14)) {
      if (seen.has(q.v)) continue; seen.add(q.v); const a = walls[q.v]!, den = dx * a.nx + dz * a.nz; if (den > -0.25) continue;
      const d = ((a.x0 - x) * a.nx + (a.z0 - z) * a.nz) / den, u = (x + dx * d - a.x0) * a.dx + (z + dz * d - a.z0) * a.dz; if (d < 0.2 || d > max || u < 0.3 || u > a.L - 0.3) continue;
      if (!best || d < best.d) best = { d, w: a, u };
    }
    return best && best.w.b.y1 >= tall ? best : null;
  };
  return { streets, file, buildings: city.buildings, /** the records of the file itself, without those that landmarks replace, and what landmarks bring along */ own: file.buildings.filter((b) => !insideAny(taken, b.outer)), brought: marks.flatMap((m) => m.b.buildings ?? []), walls, wallGrid, road, grass, land, solid, landmarkSolids: marks.flatMap(({ b }) => b.solid), pool, paths, crossing, used, claim, clear, fits, wallBeyond, heightAt, /** lamps that carry the names of streets */ named, manholes: ground.vents, R: rng(20261222) };
}
export type Site = Awaited<ReturnType<typeof loadSite>>;
