/**
 * Shapes as they travel when tools/build.ts has made them: places to half a millimetre, turned faces as they are on the chip, and the place on a picture as finely as the surface needs it. Whoever opens one
 * gets a `PackedGeo` as `packGeo` makes it, only that its corners come in the order in which the triangles use them.
 */
import type { Mat } from '../core/materials.ts';
import { type Crate, Corners, corners, type Opened, Row, steps } from '../shared/dense.ts';
import type { PackedGeo } from './pack.ts';

/** Steps to a metre, and for shapes that are only seen from afar. */ const PLACE = 2048, AFAR = 256;
/** Steps to one of the two numbers beside a corner: metres along a surface, or a place on a sheet of pictures, where a thousandth is a letter. */ const LONG = 1024, FINE = 65536;
/** Surfaces for which these two numbers are something else than metres. */
export const isFine = (m: Mat): boolean => !!(m.atlas || m.optic || m.body || m.plate || m.wind || m.channel !== undefined || (m.glass && !m.tex));

/** What is known of a shape without its corners. */ export type Outline = Omit<PackedGeo, 'buf' | 'opaque' | 'cut'>;
export const outline = ({ buf: _b, opaque: _o, cut: _c, ...rest }: PackedGeo): Outline => rest;
/** Such a shape in memory, until its corners come. */ export const bare = (o: Outline): PackedGeo => ({ ...o, buf: new ArrayBuffer(0), opaque: null, cut: null });

/** `afar`: nobody comes near it, so places to four millimetres are enough. A shape without its corners still says how many it will have: whoever asks whether there is anything to it goes by that. */
export function packShape(c: Crate, p: PackedGeo, fine: (mat: number) => boolean, afar = false): void {
  const f = new Float32Array(p.buf), i8 = new Int8Array(p.buf), u16 = new Uint16Array(p.buf), at = new Corners(p.n), place = [0, 1, 2].map(() => new Row()), face = [0, 1, 2].map(() => new Row()), along = [0, 1, 2, 3].map(() => new Row()), mat = new Row(), part = new Row(), unit = afar ? AFAR : PLACE, along_ = afar ? LONG / 8 : LONG;
  for (const l of [p.opaque, p.cut]) if (l) for (const i of l) at.add(i);
  for (const i of at.order) {
    for (let k = 0; k < 3; k++) { place[k]!.step(Math.round(f[i * 7 + k]! * unit)); face[k]!.step(i8[i * 28 + 12 + k]!); } const m = u16[i * 14 + 12]!; mat.step(m); part.step(u16[i * 14 + 13]!);
    const sharp = fine(m), q = sharp ? FINE : along_; for (let k = 0; k < 2; k++) { const v = f[i * 7 + 4 + k]!; if (!(Math.abs(v * q) < 2 ** 30)) throw new Error(`a corner has ${v} beside it`); along[(sharp ? 2 : 0) + k]!.step(Math.round(v * q)); }
  }
  c.note({ unit, n: at.order.length, solid: p.opaque?.length ?? 0, cut: p.cut?.length ?? 0, rest: { ...outline(p), n: p.buf.byteLength ? at.order.length : p.n } }).add(at.row, ...place, ...face, mat, part, ...along);
}

/** `sharp`: which materials have fine numbers beside their corners. `ids`: what the materials are called here, if they were numbered elsewhere. */
export function openShape(o: Opened, sharp: Uint8Array, ids: Uint16Array | null): PackedGeo {
  const { unit, n, solid, cut, rest } = o.note<{ unit: number; n: number; solid: number; cut: number; rest: Outline }>(), make = (k: number): Uint16Array | Uint32Array | null => (k ? (n < 65536 ? new Uint16Array(k) : new Uint32Array(k)) : null), a = make(solid), b = make(cut), row = o.next(); const beside = unit === PLACE ? LONG : LONG / 8; let read = 0, high = 0; for (const l of [a, b]) if (l) ({ read, high } = corners(row, l, read, high));
  const buf = new ArrayBuffer(n * 28), f = new Float32Array(buf), i8 = new Int8Array(buf), u16 = new Uint16Array(buf); for (let k = 0; k < 3; k++) { const v = steps(o.next(), n); for (let i = 0; i < n; i++) f[i * 7 + k] = v[i]! / unit; }
  for (let k = 0; k < 3; k++) { const v = steps(o.next(), n); for (let i = 0; i < n; i++) i8[i * 28 + 12 + k] = v[i]!; } const mat = steps(o.next(), n), part = steps(o.next(), n), rows = [0, 1, 2, 3].map(() => o.next()); let exact = 0; for (let i = 0; i < n; i++) { const m = mat[i]!; if (sharp[m]) exact++; u16[i * 14 + 12] = ids ? ids[m]! : m; u16[i * 14 + 13] = part[i]!; }
  for (let k = 0; k < 2; k++) { const long = steps(rows[k]!, n - exact), close = steps(rows[2 + k]!, exact); for (let i = 0, a = 0, b = 0; i < n; i++) f[i * 7 + 4 + k] = sharp[mat[i]!] ? close[b++]! / FINE : long[a++]! / beside; }
  return { ...rest, buf, opaque: a, cut: b };
}
