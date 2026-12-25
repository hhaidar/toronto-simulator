/** The last look round: takes away what ended up before a shop door, in a walking line, at a crossing, on the road or inside a house. */
import { EXTRA_SPECS } from '../../../src/models/props/extras.ts';
import type { ExtrasFile } from '../../../src/world/extras-types.ts';
import { PointGrid } from '../streets-geom.ts';
import type { Site } from './site.ts';

/** Belongs to something else that would hang in the air without it, or lies flat on the ground. */
const KEEP = /^(tram_pole|wire_|rink_mat|subway_grate|dog_fountain)/;

export function sweep(site: Site, out: ExtrasFile): void {
  const { walls, paths, road, solid, crossing } = site, doors = new PointGrid<number>(8), gone: Record<string, number> = {};
  for (const w of walls) for (const s of w.shops) { const u = (s.door[0] + s.door[1]) / 2; doors.add(w.x0 + w.dx * u + w.nx * 0.6, w.z0 + w.dz * u + w.nz * 0.6, 1); }
  for (const set of [out.things, out.winter]) for (const id in set) {
    if (KEEP.test(id)) continue; const solidR = (EXTRA_SPECS as Record<string, { solid?: number }>)[id]?.solid ?? 0;
    set[id] = (set[id] as number[][]).filter(([x, y, z, yaw, size = 1]) => {
      if (y! > 1.5) return true; const r = solidR * size, inWall = solid.inside(x! - Math.sin(yaw!) * 0.3, z! - Math.cos(yaw!) * 0.3), onRoad = r > 0 && y! > 0.1 && road.inside(x!, z!);
      if (!inWall && !onRoad && (!r || (!doors.any(x!, z!, r + 0.45) && !crossing.any(x!, z!, r + 0.85) && paths.near(x!, z!, r + 0.23).d === Infinity))) return true; gone[id] = (gone[id] ?? 0) + 1; return false;
    }) as (typeof set)[string];
  }
  console.log(`sweep: taken away ${Object.entries(gone).map(([k, v]) => `${k} ${v}`).join(', ') || 'nothing'}`);
}
