/**
 * Makes the suburbs of the Don Valley sheet look like suburbs: the houses of Don Mills and Flemingdon Park (suburb-homes.ts) and the plazas (suburb-plazas.ts). The survey knows no more of them than outlines and heights,
 * and streets.ts leaves pavement around every house. Runs after settle.ts, which has put the buildings on their ground: records of buildings.json are made anew, driveways are cut into the lawns
 * of streets.json, and whatever stands before the houses is handed to tools/data/extras.ts in a file of its own.
 *
 *   SHEET=valley bun tools/valley/suburbs.ts
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { FacadeStyle, type BuildingRec, type BuildingsFile, type StreetsFile } from '../../src/shared/city-types.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { DOORS, readDoors } from '../data/shops-merge.ts';
import { streetKey } from '../data/shops-source.ts';
import { buffer, diff, dropSmall, inter, offset, PointGrid, polySet, polysToSet, r2, setArea, tidy, toPolys, union, Field } from '../data/streets-geom.ts';
import { baked } from '../lib/where.ts';
import { PART } from '../../src/world/homes-types.ts';
import { OWN, SUBURBS, type SuburbFile } from './suburb-file.ts';
import { emptyPlan, planHomes } from './suburb-homes.ts';
import { planPlazas, pumps } from './suburb-plazas.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');

/** Numbers on doors, as the City lists them. */
export interface Address { key(name: string): string; near(x: number, z: number, r: number): { no: number; suf: string; street: string; x: number; z: number }[] }

/** The streets as the steps before this one left them: this one cuts into them, so it keeps a copy for the next time. */
const PLAIN = `${OWN}streets-plain.json`;
async function ground(): Promise<StreetsFile & { suburbs?: true }> {
  const text = await Bun.file(baked('streets.json')).text(), s = JSON.parse(text) as StreetsFile & { suburbs?: true }; mkdirSync(OWN, { recursive: true });
  if (s.suburbs) return (await Bun.file(PLAIN).json()) as StreetsFile; await Bun.write(PLAIN, text); return s;
}

if (import.meta.main) {
  const HERE = baked('buildings.json'), file = (await Bun.file(HERE).json()) as BuildingsFile & { settled?: true; suburbs?: true }; if (!file.settled || file.suburbs) throw new Error(`${HERE} has to come fresh from settle.ts: run tools/valley/settle.ts first`);
  const s = await ground(), list = file.buildings, grid = new PointGrid<{ no: number; suf: string; street: string }>(20); for (const [street, l] of readDoors(readFileSync(DOORS, 'utf8'))) for (const d of l) grid.add(d.x, d.z, { no: d.no, suf: d.suf, street });
  const doors: Address = { key: streetKey, near: (x, z, r) => [...grid.within(x, z, r)].map((q) => ({ ...q.v, x: q.x, z: q.z })) }, all = emptyPlan(), roofs = pumps(list, all), homes = planHomes(list, s, doors, console.log, all), plazas = planPlazas(list, file.shops, s, homes.plan, console.log), made = new Map([...homes.made, ...plazas.made, ...roofs]), gone = new Set([...homes.gone, ...plazas.gone]);

  // new records take the place of the old ones, further ones go to the end; a foundation wall below follows its house
  const place = new Int32Array(list.length).fill(-1), out: BuildingRec[] = [], more: BuildingRec[] = [], key = (b: BuildingRec): string => `${b.outer[0]} ${b.outer[1]} ${b.outer.length}`, moved = new Map<string, number[]>();
  for (const [i, recs] of made) moved.set(key(list[i]!), recs[0]!.outer);
  list.forEach((b, i) => { if (gone.has(i)) return; place[i] = out.length; const recs = made.get(i); if (recs) { out.push(recs[0]!); more.push(...recs.slice(1)); } else out.push(b.style === FacadeStyle.Blank && b.bare && !b.osm && moved.has(key(b)) ? { ...b, outer: moved.get(key(b))! } : b); });
  out.push(...more); file.shops = [...file.shops.flatMap((q) => (place[q.b]! < 0 || plazas.shops.has(q.b) ? [] : [{ ...q, b: place[q.b]! }])), ...[...plazas.shops].flatMap(([i, l]) => l.map((q) => ({ ...q, b: place[i]! })))]; file.buildings = out; file.suburbs = true;

  // the ground: lawns up to the walls, driveways of asphalt through them
  const plan = homes.plan, road = polysToSet(s.road), sidewalk = polysToSet(s.sidewalk), lot = polysToSet(s.lot), grass = polysToSet(s.grass), walks = buffer(s.walkEdges.filter((e) => e.kind !== 1).map((e) => { const a = s.walkNodes[e.a]!, b = s.walkNodes[e.b]!; return [a.x, a.z, b.x, b.z]; }), 1.15);
  // a real sidewalk goes on across a driveway, the line that people walk where there is none does not
  const drives = diff(plan.drives, offset(road, 0.02)), green = dropSmall(tidy(diff(inter(plan.lawns, sidewalk), walks, offset(road, 0.35), lot, drives), 0.05), 1.5, 1), keep = dropSmall(inter(inter(drives, walks), diff(sidewalk, plan.lawns, offset(road, 0.6))), 1.5, 0.5);
  const beds = plazas.lawn, tar = diff(plazas.asphalt, plazas.lawn, plazas.pave, grass, green), pave = diff(plazas.pave, offset(road, 0.02));
  s.grass = toPolys(diff(union(grass, green, beds), drives, pave)); s.sidewalk = toPolys(union(diff(sidewalk, green, drives, beds, tar), keep, inter(pave, union(sidewalk, lot, grass)))); s.lot = toPolys(diff(union(lot, diff(drives, keep), tar), pave, beds));
  const clear = new Field(union(plan.clear)), built = new Field(union(polySet([...made.values()].flat().filter((b) => b.y0 < 1).map((b) => [b.outer])))), trees = s.trees.length + plan.trees.length; s.trees = [...s.trees, ...(plan.trees as StreetsFile['trees'])].filter(([x, z]) => !clear.inside(x, z) && !built.inside(x, z) && built.near(x, z, 0.6).d === Infinity);
  (s.stalls ??= []).push(...plan.stalls);
  // bins, hedges and beds were placed house by house: whatever lies in the driveway or on the garden path of a later one goes
  const ways = new Field(union(drives, buffer(plan.parts.filter((p) => p[0] === PART.Path).map((p) => [p[1]!, p[3]!, p[1]! - Math.sin(p[4]!) * p[5]!, p[3]! - Math.cos(p[4]!) * p[5]!]), 0.55))), tarmac = new Field(drives), off = (x: number, z: number): boolean => !ways.inside(x, z); let less = 0; const keepIf = <T>(l: T[], f: (q: T) => boolean): T[] => { const o = l.filter(f); less += l.length - o.length; return o; };
  plan.hedges = keepIf(plan.hedges, ([, , x0, z0, x1, z1]) => [0, 0.2, 0.4, 0.6, 0.8, 1].every((t) => off(x0! + (x1! - x0!) * t, z0! + (z1! - z0!) * t))); plan.beds = keepIf(plan.beds, (b) => { let x = 0, z = 0; const n = (b.length - 2) / 2; for (let i = 2; i < b.length; i += 2) { x += b[i]! / n; z += b[i + 1]! / n; if (!off(b[i]!, b[i + 1]!)) return false; } return off(x, z); });
  for (const id in plan.things) plan.things[id] = keepIf(plan.things[id]!, ([x, , z]) => !tarmac.inside(x!, z!));
  s.suburbs = true; await Bun.write(HERE, JSON.stringify(file)); await Bun.write(baked('streets.json'), JSON.stringify(s)); const hand: SuburbFile = { parts: plan.parts, hedges: plan.hedges, beds: plan.beds, plants: plan.plants, yards: plan.yards, props: plan.props, things: plan.things, lots: plan.lots }; await Bun.write(SUBURBS, JSON.stringify(hand));
  console.log(`${plazas.made.size} plazas and stores of ${[...plazas.made.values()].reduce((n, l) => n + l.length, 0)} records, ${[...plazas.shops.values()].reduce((n, l) => n + l.length, 0)} shop fronts, ${(setArea(tar) / 1e4).toFixed(1)} ha more asphalt`);
  console.log(`${homes.made.size} houses of ${[...homes.made.values()].reduce((n, l) => n + l.length, 0)} records, ${homes.gone.size} records less; ${(setArea(green) / 1e4).toFixed(1)} ha more lawn, ${(setArea(drives) / 1e4).toFixed(1)} ha of driveways, ${trees - s.trees.length} trees in the way, ${less} things in a driveway, ${plan.parts.length} parts, ${r2(JSON.stringify(plan.parts).length / 1e6)} MB`);
}
