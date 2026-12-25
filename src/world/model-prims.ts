/** Large models that stand in one place, as the rays see them. */
import { m4, type PartDef } from '../core/geo.ts';
import { materialTable } from '../core/materials.ts';
import { LOOKOUT } from '../models/landmarks/cn-tower.ts';
import { SHUT } from '../models/landmarks/stackt-box.ts';
import { primFlags, PrimKind, type PrimList } from '../render/bvh.ts';
import { rasterTri } from './city.ts';
import { isCutout } from './mats.ts';
import { SCREEN_MAT } from './screens.ts';

/** What rays need of a model; a Geo has it. */
export interface Bare { pos: Float64Array; uv: Float64Array; mat: Int32Array; part: Int32Array; idx: Int32Array; parts: readonly PartDef[] }

/** Triangles of a large model for rays and, if there is one, for the height field of the skyline. */
export function modelPrims(g: Bare, x: number, z: number, yaw: number, prims: PrimList, height: Float32Array | null): void {
  const m = m4.trs([x, 0, z], yaw), T = materialTable(), { pos } = g, p = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) p[i + k] = m[k]! * pos[i]! + m[4 + k]! * pos[i + 1]! + m[8 + k]! * pos[i + 2]! + m[12 + k]!; // m4.point, without an array for every vertex
  for (let i = 0; i < g.idx.length; i += 3) {
    const a = g.idx[i]! * 3, b = g.idx[i + 1]! * 3, c = g.idx[i + 2]! * 3, mat = g.mat[g.idx[i]!]!; if (isCutout(T[mat]!) || g.parts[g.part[g.idx[i]!]! - 1]?.kind === 'lift') continue;
    if (mat === SCREEN_MAT) { // a board: one quad with its picture, taken from the lower of its two triangles
      const [A, B, C] = [0, 1, 2].map((k) => g.idx[i + k]!).sort((s, t) => g.uv[s * 2 + 1]! - g.uv[t * 2 + 1]! || g.uv[s * 2]! - g.uv[t * 2]!) as [number, number, number]; if (g.uv[B * 2 + 1]! > 0.5) continue;
      const e = (s: number, t: number, k: number) => p[s * 3 + k]! - p[t * 3 + k]!, id = Math.floor(g.uv[A * 2]!), u0 = g.uv[A * 2]! - id, u1 = g.uv[B * 2]! - id, part = u0 < 0.001 && u1 > 0.999 ? 0 : (Math.round(u0 * 65535) | (Math.round(u1 * 65535) << 16)) >>> 0; // curved boards come in upright pieces
      prims.push(p[A * 3]!, p[A * 3 + 1]!, p[A * 3 + 2]!, e(B, A, 0), e(B, A, 1), e(B, A, 2), e(C, B, 0), e(C, B, 1), e(C, B, 2), primFlags(true, PrimKind.Screen, id), 0, part); continue;
    }
    prims.push(p[a]!, p[a + 1]!, p[a + 2]!, p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!, p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!, primFlags(false, PrimKind.Mesh, mat), 0, LOOKOUT.has(mat) || mat === SHUT ? 1 : 0);
    if (height) rasterTri(height, p[a]!, p[a + 1]!, p[a + 2]!, p[b]!, p[b + 1]!, p[b + 2]!, p[c]!, p[c + 1]!, p[c + 2]!);
  }
}
