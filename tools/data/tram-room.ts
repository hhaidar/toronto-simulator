/**
 * Makes room for the streetcars in the finished streets.json: moves, prunes or takes away whatever reaches into the way of a car or its pantograph: trees, shelters, sign posts, signals and the arms of signals.
 *
 *   bun tools/data/tram-room.ts [--out /abs/streets.json]     after streets.ts and buildings.ts, before supports.ts and extras.ts. Running it again changes nothing.
 *
 * tram-clear.ts checks the result, together with everything that is not in streets.json.
 */
import { join } from 'node:path';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { tramRoutes } from '../../src/sim/tracks.ts';
import { flags } from '../lib/browser.ts';
import { Corridor } from './extras/corridor.ts';
import { ARMS, loadScene } from './extras/scene.ts';
import { loadSite } from './extras/site.ts';
import { PointGrid, r2 } from './streets-geom.ts';
import { baked } from '../lib/where.ts';

/** Air beside the body and beside the pantograph (m). Trees get more: they bend and grow. */
const AIR = 0.3, SWAY = 0.15, LEAF_AIR = 0.45, LEAF_SWAY = 0.35;

const { f } = flags(), path = baked('streets.json'), streets = (await Bun.file(path).json()) as StreetsFile;

const site = await loadSite(), routes = tramRoutes(streets), way = new Corridor(routes, LEAF_AIR, LEAF_SWAY), scene = await loadScene(streets), axis = new PointGrid<number>(4);
for (const r of routes) for (let i = 0; i < r.n; i++) axis.add(r.x[i]!, r.z[i]!, 0);
/** Away from the nearest track, as a unit vector. */
const away = (x: number, z: number): [number, number] => { let b = 99, o: [number, number] = [0, 0]; for (const q of axis.within(x, z, 12)) if (q.d < b) { b = q.d; o = [(x - q.x) / (q.d || 1), (z - q.z) / (q.d || 1)]; } return o; };
const near = (x: number, z: number, r: number): boolean => way.body.near(x - r, z - r, x + r, z + r), moved: string[] = [];

// ---- signals: a small step aside, or a shorter arm
let short = 0, bare = 0; streets.signals.forEach((q, i) => {
  const [x, z, yaw] = q; if (!near(x, z, 6)) return; const [ax, az] = away(x, z), was = q[5] ?? 2;
  for (let step = 0; step <= 1.2; step += 0.1) for (let arm = was; arm >= 0; arm--) {
    const px = r2(x + ax * step), pz = r2(z + az * step); if (!scene.furnished(ARMS[arm]!, '', px, pz, yaw).every((t) => way.clear(t, [], AIR, SWAY))) continue;
    if (step) moved.push(`signal ${i} by ${step.toFixed(1)} m`); if (arm < was) { if (arm) short++; else bare++; } q[0] = px; q[1] = pz; if (arm < 2) q[5] = arm; return;
  }
  console.log(`  no room for signal ${i} at (${x}, ${z})`);
});

// ---- posts and shelters step aside
const gone = new Set<number>(); streets.furniture.forEach((q, i) => {
  const [id, x, z, yaw] = q; if (id === 'manhole' || !near(x, z, 4)) return; const [ax, az] = away(x, z);
  for (let step = 0; step <= 1.5; step += 0.05) { const px = r2(x + ax * step), pz = r2(z + az * step); if (!scene.furnished(id, '', px, pz, yaw).every((t) => way.clear(t, [], AIR, SWAY))) continue; if (step) moved.push(`${id} ${i} by ${step.toFixed(2)} m`); q[1] = px; q[2] = pz; return; }
  gone.add(i); moved.push(`${id} ${i} taken away`);
});
streets.furniture = streets.furniture.filter((_, i) => !gone.has(i));

// ---- trees: the smallest change that helps, out of steps aside and younger trees
type Tree = StreetsFile['trees'][number];
const fine = (t: Tree): boolean => scene.planted(t, '').every((q) => way.clear(q, [], LEAF_AIR, LEAF_SWAY)), bad = streets.trees.flatMap((t, i) => (near(t[0], t[1], 9) && !fine(t) ? [i] : [])), others = new PointGrid<number>(5);
streets.trees.forEach((t, i) => { if (!bad.includes(i)) others.add(t[0], t[1], 3.2); }); for (const [x, z] of streets.lamps) others.add(x, z, 1.1); for (const [x, z] of streets.signals) others.add(x, z, 1.1); for (const [id, x, z] of streets.furniture) if (id !== 'manhole') others.add(x, z, id === 'transit_shelter' ? 2.9 : 1);
const ground = (x: number, z: number): boolean => x > WORLD.minX && x < WORLD.maxX && z > WORLD.minZ && z < WORLD.maxZ && site.land.inside(x, z) && !site.road.inside(x, z) && site.road.near(x, z, 0.5).d === Infinity && !site.solid.inside(x, z) && site.solid.near(x, z, 1).d === Infinity && !site.pool.inside(x, z) && site.paths.near(x, z, 0.55).d === Infinity;
const free = (x: number, z: number): boolean => { for (const q of others.within(x, z, 3.2)) if (q.d < q.v) return false; return true; };
const TRIES: { out: number; side: number; size: number; cost: number }[] = []; for (const size of [1, 0.88, 0.76, 0.64, 0.52]) for (let out = 0; out <= 4.01; out += 0.25) for (const side of [0, 0.8, -0.8, 1.6, -1.6]) TRIES.push({ out, side, size, cost: out + Math.abs(side) * 0.5 + (1 - size) * 6 }); TRIES.sort((a, b) => a.cost - b.cost);
const felled = new Set<number>(); let stepped = 0, pruned = 0;
for (const i of bad) {
  const t = streets.trees[i]!, [x, z, h, crown, kind] = t, [ax, az] = away(x, z); let done = false;
  for (const q of TRIES) {
    const px = r2(x + ax * q.out - az * q.side), pz = r2(z + az * q.out + ax * q.side), here = !q.out && !q.side, n = [px, pz, Math.max(3.2, Math.round(h * q.size * 10) / 10), Math.max(0.8, Math.round(crown * q.size * 10) / 10), kind] as Tree; if ((!here && (!ground(px, pz) || !free(px, pz))) || !fine(n)) continue;
    streets.trees[i] = n; others.add(px, pz, 3.2); if (!here) stepped++; if (q.size < 1) pruned++; done = true; break;
  }
  if (!done) felled.add(i);
}
streets.trees = streets.trees.filter((_, i) => !felled.has(i));

const out = f.out ?? path; await Bun.write(out, JSON.stringify(streets));
console.log(`${out}: signals: ${short} with a short arm, ${bare} without; ${moved.length} things moved${moved.length ? ` (${moved.slice(0, 12).join(', ')}${moved.length > 12 ? ', …' : ''})` : ''}; trees in the way: ${bad.length}, of which ${stepped} moved, ${pruned} smaller, ${felled.size} taken away`);
