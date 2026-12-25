/** Geometry below ground as rays see it. Free of engine imports, so workers can use it. */
import { m4, type Geo } from '../core/geo.ts';
import { PrimKind, PrimList, primFlags } from '../render/bvh.ts';
import { isLamp } from './metro-surfaces.ts';

export interface Spot { x: number; y: number; z: number; yaw: number }
/** Adds a Geo to a list for buildBvh. Two triangles that make a parallelogram count as one. `ids`: material numbers of the main thread, where this runs in a worker. */
export function raysOf(g: Geo, at: Spot, list = new PrimList(), ids?: ArrayLike<number>): PrimList {
  const m = m4.trs([at.x, at.y, at.z], at.yaw), n = g.pos.length / 3, p = new Float64Array(n * 3), { idx, mat } = g;
  for (let i = 0; i < n; i++) p.set(m4.point(m, [g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!]), i * 3);
  const d = (a: number, b: number, k: number) => p[a * 3 + k]! - p[b * 3 + k]!;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]!, b = idx[t + 1]!, c = idx[t + 2]!, id = mat[a]!; let quad = false, e = c;
    if (t + 5 < idx.length && idx[t + 3] === a && idx[t + 4] === c) { const q = idx[t + 5]!; if ([0, 1, 2].every((k) => Math.abs(d(b, a, k) - d(c, q, k)) < 2e-3)) { quad = true; e = q; t += 3; } }
    list.push(p[a * 3]!, p[a * 3 + 1]!, p[a * 3 + 2]!, d(b, a, 0), d(b, a, 1), d(b, a, 2), d(e, a, 0), d(e, a, 1), d(e, a, 2), primFlags(quad, PrimKind.Mesh, ids ? ids[id]! : id), 0, isLamp(id) ? 1 : 0);
  }
  return list;
}
