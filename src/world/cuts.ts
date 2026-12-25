/**
 * Things that are baked into a larger model and still have to come loose from it: the signs of the streets, which lie in tiles with the signs of the shops, and the cones and barrels of a
 * construction site. Whoever puts the model together, in a worker, writes down which triangles belong to which thing (`Cutter`); when a car hits one, `Pieces` has these triangles taken out of the
 * larger model on the graphics chip and drawn by an instance of their own, from the same vertices, so that every letter and scratch stays what it was. Free of engine imports.
 */
import type { Geo } from '../core/geo.ts';
import { materialTable } from '../core/materials.ts';
import { isCutout } from './mats.ts';
import { ANCHORED, LOOSE, type Cuts } from './knocked.ts';

/** Numbers for every thing: which of the models, its foot, and four corners from there. */ const AT = 15;
/** Numbers for every thing and level: first index and count among the solid triangles, and the same among those with holes. */ const RANGE = 4;
/** `at`: AT numbers a thing; `ranges`: RANGE numbers for each of its `levels` levels. */
export interface CutList { at: Float32Array; ranges: Int32Array; levels: number }

export class Cutter<T extends { lods: readonly Geo[] }> {
  private readonly at: number[] = []; private readonly of: T[] = []; private readonly ranges: number[] = []; private readonly seen = new Map<Geo, { t: number; n: [number, number]; v: [number, number] }>(); private cut: boolean[] = [];
  constructor(private readonly levels: number) {}
  /** Counts the triangles that have been added to a model since the last time, those without holes and those with. */
  private count(g: Geo): { t: number; n: [number, number]; v: [number, number] } {
    let s = this.seen.get(g); if (!s) this.seen.set(g, (s = { t: 0, n: [0, 0], v: [-1, -1] })); const { idx, mat } = g; if (this.cut.length < materialTable().length) this.cut = materialTable().map(isCutout);
    for (; s.t < idx.length; s.t += 3) { const v = idx[s.t]!, k = this.cut[mat[v]!] ? 1 : 0; s.n[k]!++; s.v[k] = v; } return s;
  }
  /** The numbers of 16-bit indices are written in pairs, so every thing begins and ends at an even one: an empty triangle more where it would not. */
  private even(g: Geo): readonly [number, number] { let s = this.count(g); for (const k of [0, 1] as const) if (s.n[k] & 1) g.tri(s.v[k]!, s.v[k]!, s.v[k]!); s = this.count(g); return [s.n[0] * 3, s.n[1] * 3]; }
  /** `build` adds one thing to every level of `m`; it stands on (x, z), given from the middle of the model, and its flat side looks along `yaw`. */
  add(m: T, x: number, z: number, yaw: number, build: () => void): void {
    const g0 = m.lods[0]!, from = m.lods.map((g) => this.even(g)), v0 = g0.vertexCount; build(); m.lods.forEach((g, l) => { const a = from[l]!, b = this.even(g); this.ranges.push(a[0], b[0] - a[0], a[1], b[1] - a[1]); });
    const s = Math.sin(yaw), c = Math.cos(yaw), p = g0.pos; let u0 = Infinity, u1 = -Infinity, y0 = Infinity, y1 = -Infinity, w = 0, n = 0; for (let i = v0; i < g0.vertexCount; i++) { const dx = p[i * 3]! - x, y = p[i * 3 + 1]!, dz = p[i * 3 + 2]! - z, u = c * dx - s * dz; if (u < u0) u0 = u; if (u > u1) u1 = u; if (y < y0) y0 = y; if (y > y1) y1 = y; w += s * dx + c * dz; n++; }
    w /= n || 1; this.of.push(m); this.at.push(0, x, z); for (const [u, y] of [[u0, y0], [u1, y0], [u1, y1], [u0, y1]] as const) this.at.push(n ? c * u + s * w : 0, n ? y : 0, n ? -s * u + c * w : 0);
  }
  /** `models`: all of them in the order in which they are sent. */
  list(models: readonly T[]): CutList { const at = new Float32Array(this.at), where = new Map(models.map((m, i) => [m, i])); this.of.forEach((m, i) => { at[i * AT] = where.get(m) ?? -1; }); return { at, ranges: new Int32Array(this.ranges), levels: this.levels }; }
}

/** What moves triangles from one model to another, see objects.ts. */
export interface Saw { readonly floats: Float32Array; readonly uints: Uint32Array; setDynamic(model: number, first: number, count: number): void; cutOut(from: number, into: number, ranges: readonly Int32Array[], levels: number): void; putBack(into: number): void }

export class Pieces implements Cuts {
  private readonly lists: { list: CutList; models: readonly number[]; x: Float32Array; z: Float32Array }[] = []; private readonly where = new Map<string, number[]>(); private readonly used: boolean[];
  /** `models` can each show one piece, in the slots from `first` on. */
  constructor(private readonly o: Saw, private readonly models: readonly number[], private readonly first: number) { this.used = models.map(() => false); }
  /** Things in `models`, whose middles are at (x, z). Returns the number of the first of them. `posts`: they hang on posts that are found by their place. */
  add(list: CutList, models: readonly number[], x: Float32Array, z: Float32Array, posts: boolean): number {
    const k = this.lists.push({ list, models, x, z }) - 1; if (posts) for (let i = 0; i < list.at.length / AT; i++) { const m = list.at[i * AT]!; if (m < 0) continue; const key = `${Math.round((x[m]! + list.at[i * AT + 1]!) * 4)},${Math.round((z[m]! + list.at[i * AT + 2]!) * 4)}`, l = this.where.get(key); if (l) l.push(k * 65536 + i); else this.where.set(key, [k * 65536 + i]); } return k * 65536;
  }
  private get(id: number): { q: Pieces['lists'][number]; i: number; m: number } { const q = this.lists[Math.floor(id / 65536)]!, i = id % 65536; return { q, i, m: q.list.at[i * AT]! }; }
  on(x: number, z: number): number[] | null {
    const out: number[] = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const id of this.where.get(`${Math.round(x * 4) + i},${Math.round(z * 4) + j}`) ?? []) { const { q, i: k, m } = this.get(id); if (Math.hypot(q.x[m]! + q.list.at[k * AT + 1]! - x, q.z[m]! + q.list.at[k * AT + 2]! - z) < 0.16) out.push(id); } return out.length ? out : null;
  }
  corners(list: readonly number[], x: number, y: number, z: number): number[] { return list.flatMap((id) => { const { q, i, m } = this.get(id), a = q.list.at, o = i * AT, out: number[] = []; for (let k = 3; k < AT; k += 3) out.push(q.x[m]! + a[o + 1]! + a[o + k]! - x, a[o + k + 1]! - y, q.z[m]! + a[o + 2]! + a[o + k + 2]! - z); return out; }); }
  take(list: readonly number[], x: number, z: number): { model: number; slot: number; x: number; z: number } | null {
    const { q, m } = this.get(list[0]!), free = this.used.indexOf(false), L = q.list.levels; if (free < 0 || m < 0 || !(q.models[m]! >= 0) || list.some((id) => this.get(id).q !== q || this.get(id).m !== m)) return null; this.used[free] = true;
    const model = this.models[free]!, slot = this.first + free, o = slot * 16, f = this.o.floats, u = this.o.uints, ax = Math.round((x - q.x[m]!) * 256), az = Math.round((z - q.z[m]!) * 256), X = q.x[m]! + ax / 256, Z = q.z[m]! + az / 256;
    f.fill(0, o, o + 16); f[o] = f[o + 4] = X; f[o + 2] = f[o + 6] = Z; f[o + 8] = f[o + 9] = 1; f[o + 14] = 0.5; u[o + 12] = ((ax & 0xffff) | ((az & 0xffff) << 16)) >>> 0; u[o + 13] = (LOOSE | ANCHORED) >>> 0;
    this.o.cutOut(q.models[m]!, model, list.map((id) => { const { i } = this.get(id); return q.list.ranges.subarray(i * L * RANGE, (i + 1) * L * RANGE); }), L); this.o.setDynamic(model, slot, 1); return { model, slot, x: X, z: Z };
  }
  back(slot: number): void { const k = slot - this.first; if (!this.used[k]) return; this.used[k] = false; this.o.setDynamic(this.models[k]!, slot, 0); this.o.putBack(this.models[k]!); }
}
