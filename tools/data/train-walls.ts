/**
 * Walls that the City's model sets a little into the way of a train. The survey of the tracks and the model of the buildings are two sources that differ by up to 2.5 m; a train that
 * brushes along a wall is seen at once, a wall that stands back a little is not. So the track stays and the corner of the building moves.
 *   bun tools/data/train-walls.ts      writes public/data/buildings.json; part of supports.ts as well
 */
import { readFileSync } from 'node:fs';
import type { BuildingRec, BuildingsFile } from '../../src/shared/city-types.ts';
import { baked } from '../lib/where.ts';

/** `osm`: the building, `from`: the corner as the model has it, `to`: where it goes. */
const WALLS = [
  // Convention Centre, north building: its long south wall met the track of the airport train at the eastern end and stood 1.6 m from its middle 130 m further west
  { osm: 'w32023077', from: [-463.9, 247.91], to: [-463.9, 245.45] },
] as const;

/** Moves the corners; how many it moved. Corners keep their number, so shops and signs stay on their walls. */
export function trainWalls(buildings: readonly BuildingRec[]): number {
  let n = 0; for (const w of WALLS) for (const b of buildings) { if (b.osm !== w.osm || b.y0 > 1) continue; for (let i = 0; i < b.outer.length; i += 2) if (Math.hypot(b.outer[i]! - w.from[0], b.outer[i + 1]! - w.from[1]) < 0.3) { b.outer[i] = w.to[0]; b.outer[i + 1] = w.to[1]; n++; } } return n;
}

if (import.meta.main) { const at = baked('buildings.json'), f = JSON.parse(readFileSync(at, 'utf8')) as BuildingsFile, n = trainWalls(f.buildings); if (n) await Bun.write(at, JSON.stringify(f)); console.log(`${n} corner(s) moved out of the way of a train`); }
