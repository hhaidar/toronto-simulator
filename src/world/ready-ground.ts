/**
 * The finished ground as it travels: squares of TILE metres, each complete in itself, so that a visitor gets those around him and no others. tools/build.ts lays the ground once for everybody
 * (buildGround, layGround), cuts it along the borders of the squares (tools/lib/ground-tiles.ts) and packs them; a worker opens them here. Places come to a millimetre, heights to half of one.
 */
import { Corners, corners, Crate, Opened, plain, Row, steps } from '../shared/dense.ts';

/** Side of a square, metres. */
export const TILE = 480;
/** Squares of the coarse ground that lies under whatever has not come yet, to one side of a tile. */
export const COARSE = 32;
/** Steps to a metre: in the plane, upwards, and for the two numbers beside a corner. */ const FLAT = 1024, UP = 2048, BESIDE = 4096;
/** The words of a painted mark (`Mark` in render/wgsl/marks.wgsl) and how finely each is written; the eighth is a number of its own. */ const MARK = [FLAT, FLAT, 32768, 32768, FLAT, 4096, 8192, 0, 1024, 1024, 1024, 4096], KIND = 7;

/** A square of the ground, or everything of a part of the map that is seen from afar. */
export interface Laid { /** x y z, u v, kind */ v: Float32Array; idx: Uint32Array | Uint16Array; /** twelve words each */ marks: ArrayBuffer }

export function packLaid({ v, idx, marks }: Laid): Uint8Array {
  const at = new Corners(v.length / 6), rows = Array.from({ length: 7 }, () => new Row()), [X, Y, Z, U, V, kind, own] = rows as [Row, Row, Row, Row, Row, Row, Row]; for (const i of idx) at.add(i); let run = 0, same = true;
  for (const i of at.order) {
    const o = i * 6, x = v[o]!, z = v[o + 2]!, here = v[o + 3] === x && v[o + 4] === z; X.step(Math.round(x * FLAT)); Y.step(Math.round(v[o + 1]! * UP)); Z.step(Math.round(z * FLAT)); kind.step(Math.round(v[o + 5]! * 4));
    if (here !== same) { own.put(run); run = 0; same = here; } run++; if (!here) { U.step(Math.round(v[o + 3]! * BESIDE)); V.step(Math.round(v[o + 4]! * BESIDE)); }
  } own.put(run);
  const n = marks.byteLength / 48, f = new Float32Array(marks), u = new Uint32Array(marks), m = MARK.map(() => new Row()); for (let i = 0; i < n; i++) MARK.forEach((q, k) => m[k]!.step(k === KIND ? u[i * 12 + k]! | 0 : Math.round(f[i * 12 + k]! * q)));
  return new Crate().note({ corners: at.order.length, indices: idx.length, marks: n }).add(at.row, ...rows, ...m).bytes;
}
/** `dx`, `dz`: what is to be added to every place, whole metres. */
export function openLaid(b: Uint8Array<ArrayBuffer>, dx = 0, dz = 0): Laid & { v: Float32Array<ArrayBuffer>; idx: Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer>; min: [number, number, number]; max: [number, number, number] } {
  const o = new Opened(b), { corners: n, indices, marks: count } = o.note<{ corners: number; indices: number; marks: number }>(), idx = n < 65536 ? new Uint16Array(indices) : new Uint32Array(indices); corners(o.next(), idx); const v = new Float32Array(n * 6), min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  [FLAT, UP, FLAT].forEach((q, k) => { const r = steps(o.next(), n), by = k === 0 ? dx : k === 2 ? dz : 0; let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { const p = (v[i * 6 + k] = r[i]! / q + by); if (p < lo) lo = p; if (p > hi) hi = p; } min[k] = lo; max[k] = hi; });
  const beside = [o.next(), o.next()], kind = steps(o.next(), n), runs = o.next(); for (let i = 0; i < n; i++) v[i * 6 + 5] = kind[i]! / 4;
  // corners that name their own place (in the metres of the part, whose lists of kerbs and lines are in these), and others, by turns
  const lengths: number[] = []; let own = 0; { let r = 0; for (let sum = 0; sum < n || !lengths.length; ) { let z = 0; for (let s = 0; ; s += 7) { const q = runs[r++]!; z |= (q & 127) << s; if (q < 128) break; } lengths.push(z); sum += z; if (lengths.length & 1) own += z; } }
  const U = steps(beside[0]!, n - own), V = steps(beside[1]!, n - own); let i = 0, k = 0; lengths.forEach((l, t) => { for (const e = i + l; i < e; i++) if (t & 1) { v[i * 6 + 3] = U[k]! / BESIDE; v[i * 6 + 4] = V[k++]! / BESIDE; } else { v[i * 6 + 3] = v[i * 6]! - dx; v[i * 6 + 4] = v[i * 6 + 2]! - dz; } });
  const marks = new ArrayBuffer(count * 48), f = new Float32Array(marks), u = new Uint32Array(marks); MARK.forEach((q, k) => { const r = steps(o.next(), count), by = k === 0 ? dx : k === 1 ? dz : 0; if (k === KIND) for (let i = 0; i < count; i++) u[i * 12 + k] = r[i]!; else for (let i = 0; i < count; i++) f[i * 12 + k] = r[i]! / q + by; });
  return { v, idx, marks, min, max };
}

/** Triangles for rays, twelve words each (PrimList): three corners, of which many are shared, to a centimetre, what they are, and one more number. */
export function packPrims(f: Float32Array, n: number): Uint8Array {
  const u = new Uint32Array(f.buffer, f.byteOffset, n * 12), known = new Map<string, number>(), idx = new Row(), place = [new Row(), new Row(), new Row()], flags = new Row(), id = new Row(), aux = new Row(); let high = 0;
  for (let k = 0; k < n; k++) {
    const o = k * 12, a = [f[o]!, f[o + 1]!, f[o + 2]!]; for (const e of [null, 4, 8]) { const q = a.map((v, i) => Math.round((v + (e === null ? 0 : f[o + e + i]!)) * 128)), key = q.join(), at = known.get(key); if (at === undefined) { known.set(key, high++); idx.put(0); q.forEach((v, i) => place[i]!.step(v)); } else idx.put(high - at); }
    flags.step(u[o + 3]!); id.step(u[o + 7]!); aux.step(u[o + 11]!);
  }
  return new Crate().note({ n, corners: high }).add(idx, ...place, flags, id, aux).bytes;
}
export function openPrims(b: Uint8Array<ArrayBuffer>, room: (n: number) => { f: Float32Array; u: Uint32Array; from: number }): void {
  const o = new Opened(b), { n, corners: c } = o.note<{ n: number; corners: number }>(), idx = new Uint32Array(n * 3); corners(o.next(), idx); const p = [0, 1, 2].map(() => steps(o.next(), c)), flags = steps(o.next(), n), id = steps(o.next(), n), aux = steps(o.next(), n), { f, u, from } = room(n);
  for (let k = 0; k < n; k++) { const q = from + k * 12, A = idx[k * 3]!, B = idx[k * 3 + 1]!, C = idx[k * 3 + 2]!; for (let i = 0; i < 3; i++) { const r = p[i]!, a = r[A]!; f[q + i] = a / 128; f[q + 4 + i] = (r[B]! - a) / 128; f[q + 8 + i] = (r[C]! - a) / 128; } u[q + 3] = flags[k]!; u[q + 7] = id[k]!; u[q + 11] = aux[k]!; }
}

/** Middle lines of the roads (`segs` in ground.ts, eight words each), and which of them pass which cell of 16 m. */
export interface Lines { segs: ArrayBuffer; segCells: Uint32Array; segIdx: Uint32Array }
export function packLines({ segs, segCells, segIdx }: Lines): Uint8Array {
  const f = new Float32Array(segs), u = new Uint32Array(segs), n = f.length / 8, words = Array.from({ length: 8 }, () => new Row()), many = new Row(), which = new Row(); for (let i = 0; i < f.length; i++) { const w = i & 7, v = Math.round(f[i]! * FLAT); words[w]!.step(w === 6 ? u[i]! | 0 : w === 2 || w === 3 ? v - Math.round((f[i + 6] ?? 0) * FLAT) : v); } // (where one ends the next begins, as a rule)
  for (let i = 1; i < segCells.length; i += 2) many.put(segCells[i]!); for (const k of segIdx) which.step(k); return new Crate().note([n, segCells.length / 2, segIdx.length]).add(...words, many, which).bytes;
}
export function openLines(b: Uint8Array<ArrayBuffer>): Lines {
  const o = new Opened(b), [n, cells, k] = o.note<[number, number, number]>(), segs = new ArrayBuffer(n * 32), f = new Float32Array(segs), u = new Uint32Array(segs), segCells = new Uint32Array(cells * 2); for (let w = 0; w < 8; w++) { const r = steps(o.next(), n); for (let i = 0; i < n; i++) if (w === 6) u[i * 8 + w] = r[i]!; else f[i * 8 + w] = r[i]! / FLAT; } for (let i = 0; i < n; i++) for (const w of [2, 3]) f[i * 8 + w] = f[i * 8 + w]! + (f[i * 8 + 6 + w] ?? 0);
  const many = plain(o.next(), cells); let from = 0; for (let i = 0; i < cells; i++) { segCells[i * 2] = from; segCells[i * 2 + 1] = many[i]!; from += many[i]!; } return { segs, segCells, segIdx: new Uint32Array(steps(o.next(), k).buffer) };
}
