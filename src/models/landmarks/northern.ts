/** Landmarks of the northern map on a map in the metres of downtown: src/shared/northern.ts. A model moves as one, by what is right for its origin; so does everything it says in metres of the world. */
import type { V3 } from '../../core/geo.ts';
import type { BuildingRec } from '../../shared/city-types.ts';
import { north } from '../../shared/northern.ts';
import { SHEET } from '../../shared/sheets.ts';
import type { LandmarkBuild, LandmarkDef, WireRun } from './types.ts';

export function moved(d: LandmarkDef): LandmarkDef {
  if (SHEET.id === 'queenspark') return d; const [x, z] = north(d.x, d.z), dx = x - d.x, dz = z - d.z;
  const ring = (r: readonly number[]): number[] => r.map((v, i) => v + (i & 1 ? dz : dx)), rings = (l: number[][]): number[][] => l.map(ring), at = (p: V3): V3 => [p[0] + dx, p[1], p[2] + dz];
  const house = (b: BuildingRec): BuildingRec => { throw new Error(`${d.id} has houses of its own (${b.name ?? 'no name'}): teach landmarks/northern.ts to move them`); };
  const build = (b: LandmarkBuild): LandmarkBuild => ({
    ...b, solid: rings(b.solid), ...(b.pits && { pits: rings(b.pits) }), ...(b.buildings && { buildings: b.buildings.map(house) }), ...(b.loose && { loose: b.loose.map(([u, v, r]) => [u + dx, v + dz, r] as const) }),
    ...(b.shut && { shut: b.shut.map(([a, c, e, f, lo, hi]) => [a! + dx, c! + dz, e! + dx, f! + dz, lo!, hi!]) }), ...(b.wires && { wires: b.wires.map(([id, h, p, q]): WireRun => [id, h, at(p), at(q)]) }),
  });
  return { ...d, x, z, clear: rings(d.clear), ...(d.pits && { pits: rings(d.pits) }), ...(d.bare && { bare: rings(d.bare) }), view: { ...d.view, x: d.view.x + dx, z: d.view.z + dz }, build: () => build(d.build()) };
}
