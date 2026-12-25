/**
 * Ground floors drawn by hand. Where a model of ours stands over real shops, its own plan (src/models/landmarks/{square,yonge}-plan.ts) takes the place
 * of what the City's 3-D model and the map have there: the old parts go with their shops, the new ground floor comes with the shops in their
 * real order. The model brings everything above.
 */
import type { BuildingRec, BuildingsFile } from '../../src/shared/city-types.ts';
import { CUT, GROUND_FLOORS, REPLACED, type Gone } from '../../src/models/landmarks/square-plan.ts';
import { YONGE_FLOORS, YONGE_GONE } from '../../src/models/landmarks/yonge-plan.ts';
import { hash32, inRing } from './buildings-geom.ts';
import { giveHalls } from './buildings-halls.ts';
import { baked } from '../lib/where.ts';

const FLOORS = [...GROUND_FLOORS, ...YONGE_FLOORS], GONE: Gone[] = [...REPLACED, ...YONGE_GONE];
const middle = (r: number[]): [number, number] => { let x = 0, z = 0; const n = r.length / 2; for (let i = 0; i < n; i++) { x += r[i * 2]! / n; z += r[i * 2 + 1]! / n; } return [x, z]; };

export function drawnByHand(file: BuildingsFile, keys: string[], log: (s: string) => void = () => {}): void {
  const mine = (b: BuildingRec, q: Gone): boolean => q.osm === b.osm && (!q.ring || inRing(...middle(b.outer), q.ring)) && (!q.y || (b.y0 >= q.y[0] && b.y0 <= q.y[1])), low = (b: BuildingRec): number | undefined => CUT.find((q) => mine(b, q))?.y1;
  const goes = (b: BuildingRec): boolean => GONE.some((q) => mine(b, q)) || b.y0 >= (low(b) ?? 1e9) - 0.05, at = new Int32Array(file.buildings.length).fill(-1), left: BuildingRec[] = [], names: string[] = []; let gone = 0;
  file.buildings.forEach((b, i) => { if (goes(b)) { gone++; return; } at[i] = left.length; const h = low(b); left.push(h !== undefined && b.y1 > h ? { ...b, y1: h, roof: 0 } : b); names.push(keys[i] ?? ''); });
  const shops = file.shops.filter((s) => at[s.b]! >= 0).map((s) => ({ ...s, b: at[s.b]! }));
  for (const f of FLOORS) {
    const b = left.length, { shops: list, y1, ...rest } = f; left.push({ name: rest.name, osm: rest.osm, outer: rest.outer, y0: 0, y1, style: rest.style, wall: rest.wall, glass: rest.glass, trim: rest.trim, floorH: 3.9, groundH: rest.groundH, bayW: rest.bayW, balcony: 0, roof: 0, tier: 0, seed: hash32(rest.outer[0]!, rest.outer[1]!) & 0xffff, use: rest.use, frontage: rest.frontage }); names.push(rest.osm);
    for (const s of [...list].sort((a, c) => a.e - c.e || a.u0 - c.u0)) shops.push({ name: s.name, kind: s.kind, b, e: s.e, u0: s.u0, u1: s.u1, real: s.real !== false, ...(s.type ? { type: s.type } : {}) });
  }
  giveHalls(left.slice(-FLOORS.length)); file.buildings = left; file.shops = shops; keys.splice(0, keys.length, ...names); log(`drawn by hand: ${FLOORS.length} ground floors in place of ${gone} parts`);
}

/** Puts them into a city that is baked already, for work on the models: bun tools/data/buildings-hand.ts */
if (import.meta.main) {
  const path = baked('buildings.json'), file = (await Bun.file(path).json()) as BuildingsFile; drawnByHand(file, [], console.log); await Bun.write(path, JSON.stringify(file)); console.log(`${file.buildings.length} buildings, ${file.shops.length} shops`);
}
