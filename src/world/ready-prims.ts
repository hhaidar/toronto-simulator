/** Finished shapes as the rays see them: the same as modelPrims in model-prims.ts, which works on shapes that have just been built. Here nothing of the landmarks' own programs is needed. */
import { m4 } from '../core/geo.ts';
import type { Mat } from '../core/materials.ts';
import { primFlags, PrimKind, type PrimList } from '../render/bvh.ts';
import { rasterTri } from './city.ts';
import { isCutout } from './mats.ts';
import type { PackedGeo } from './pack.ts';

/** What rays do with each material, by its number: 0 nothing, 1 it is hit, 2 it lets light through from behind, 3 a board with a picture. */
export function rayKinds(mats: readonly Mat[], screen: number, open: readonly number[]): Uint8Array { const k = Uint8Array.from(mats, (m) => (isCutout(m) ? 0 : 1)); for (const i of open) if (k[i]) k[i] = 2; k[screen] = 3; return k; }

export function shapePrims(g: PackedGeo, x: number, z: number, yaw: number, kinds: Uint8Array, prims: PrimList, height: Float32Array | null): void {
  const m = m4.trs([x, 0, z], yaw), f = new Float32Array(g.buf), u = new Uint16Array(g.buf), n = g.n, p = new Float32Array(n * 3), lifts = new Set(g.parts.flatMap((q, i) => (q.kind === 'lift' ? [i + 1] : [])));
  for (let i = 0; i < n; i++) { const a = f[i * 7]!, b = f[i * 7 + 1]!, c = f[i * 7 + 2]!; for (let k = 0; k < 3; k++) p[i * 3 + k] = m[k]! * a + m[4 + k]! * b + m[8 + k]! * c + m[12 + k]!; }
  for (const idx of [g.opaque, g.cut]) if (idx) for (let i = 0; i < idx.length; i += 3) {
    const A = idx[i]!, B = idx[i + 1]!, C = idx[i + 2]!, mat = u[A * 14 + 12]!, kind = kinds[mat]!; if (!kind || (lifts.size && lifts.has(u[A * 14 + 13]!))) continue; const a = A * 3, b = B * 3, c = C * 3;
    if (kind === 3) { // one quad with its picture, taken from the lower of its two triangles
      const U = (k: number): number => f[k * 7 + 4]!, V = (k: number): number => f[k * 7 + 5]!, [o, s, t] = [A, B, C].sort((q, r) => V(q) - V(r) || U(q) - U(r)) as [number, number, number]; if (V(s) > 0.5) continue;
      const e = (q: number, r: number, k: number): number => p[q * 3 + k]! - p[r * 3 + k]!, id = Math.floor(U(o)), u0 = U(o) - id, u1 = U(s) - id, part = u0 < 0.001 && u1 > 0.999 ? 0 : (Math.round(u0 * 65535) | (Math.round(u1 * 65535) << 16)) >>> 0;
      prims.push(p[o * 3]!, p[o * 3 + 1]!, p[o * 3 + 2]!, e(s, o, 0), e(s, o, 1), e(s, o, 2), e(t, s, 0), e(t, s, 1), e(t, s, 2), primFlags(true, PrimKind.Screen, id), 0, part); continue;
    }
    prims.push(p[a]!, p[a + 1]!, p[a + 2]!, p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!, p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!, primFlags(false, PrimKind.Mesh, mat), 0, kind === 2 ? 1 : 0);
    if (height) rasterTri(height, p[a]!, p[a + 1]!, p[a + 2]!, p[b]!, p[b + 1]!, p[b + 2]!, p[c]!, p[c + 1]!, p[c + 2]!);
  }
}
