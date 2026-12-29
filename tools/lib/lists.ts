/**
 * Anything made of plain values and long lists of numbers, as a file: the values as text, each list beside it in the form in which it takes least room. Whoever writes it (only tools do) tries several for every
 * list; whoever reads it needs one short loop. Lists of whole numbers come back as they were. Those with a point do so too, unless `steps` says how many steps to one are enough for them. Single numbers
 * keep five places. Tables and sets are kept as what they are. Of anything else that is not a plain object only the values are in the file, so `bare` has to name those that somebody makes whole again (Mask.again).
 */
import { gzipSync } from 'node:zlib';
import { Crate, Row } from '../../src/shared/dense.ts';
import { type AnyList, kindOf, type ListStand } from '../../src/shared/lists.ts';

const by = (v: Float64Array, over: number, times: number): Float64Array => { let a = v; for (let k = 0; k < times; k++) { const b = a.slice(); for (let i = over; i < a.length; i++) b[i] = a[i]! - a[i - over]!; a = b; } return a; };
/** Never negative, small ones first: 0, -1, 1, -2 … */
const small = (v: ArrayLike<number>): Uint8Array => { const r = new Row(); for (let i = 0; i < v.length; i++) { const d = v[i]!; r.put((d >= 0 ? d * 2 : -d * 2 - 1) >>> 0); } return r.bytes; };
const planes = (v: AnyList): Uint8Array => { const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), size = v.BYTES_PER_ELEMENT, n = v.length, out = new Uint8Array(b.length); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[k * n + i] = b[i * size + k]!; return out; };
const room = (b: Uint8Array): number => gzipSync(b, { level: 6 }).length;

/** `steps`: how many to one, by the way that leads to the list (`net.X`); null = exactly. */
export function packLists(v: unknown, steps: (way: string) => number | null = () => null, told?: (way: string, from: number, to: number) => void, bare: readonly { prototype: object }[] = []): Uint8Array {
  const rows: Uint8Array[] = [], one = (l: AnyList, way: string): ListStand => {
    const $ = kindOf(l), n = l.length, q = l instanceof Float32Array || l instanceof Float64Array ? steps(way) : 1; let best: Uint8Array = planes(l), least = room(best), how: Partial<ListStand> = {};
    { const b = new Uint8Array(l.buffer, l.byteOffset, l.byteLength), r = room(b); if (r < least) { best = b; least = r; how = { b: 1 }; } }
    if (l instanceof Uint32Array) { const x = l.slice(); for (let i = n - 1; i > 0; i--) x[i] = l[i]! ^ l[i - 1]!; const b = planes(x), r = room(b); if (r < least) { best = b; least = r; how = { x: 1 }; } } // rows of bits, of which each is much like the one above
    if (q !== null) { const w = Float64Array.from(l as Float32Array, (e) => Math.round(e * q)); if (w.every((e) => Math.abs(e) < 2 ** 28)) for (const over of [1, 2]) for (const times of over === 1 ? [0, 1, 2, 3] : [1, 2]) { const d = by(w, over, times); if (!d.every((e) => Math.abs(e) < 2 ** 30)) continue; const b = small(d), r = room(b); if (r < least) { best = b; least = r; how = { d: times, ...(over > 1 ? { o: over } : {}), ...(q !== 1 ? { q } : {}) }; } } }
    rows.push(best); told?.(way, l.byteLength, least); return { $, n, ...how };
  }, stand = (q: unknown, way: string): unknown => {
    if (typeof q === 'number' && !Number.isInteger(q)) return Number.isFinite(q) ? Math.round(q * 1e5) / 1e5 : { odd: String(q) }; if (q === null || typeof q !== 'object') return q; if (ArrayBuffer.isView(q)) return one(q as AnyList, way); if (Array.isArray(q)) return q.map((e, i) => stand(e, `${way}.${i}`));
    if (q instanceof Map) return { map: [...q].map(([k, e]) => [stand(k, way), stand(e, `${way}.${String(k)}`)]) }; if (q instanceof Set) return { set: [...q].map((e) => stand(e, way)) }; const like = Object.getPrototypeOf(q) as object | null; if (like && like !== Object.prototype && !bare.some((k) => k.prototype === like)) throw new Error(`${way} is a ${q.constructor.name}: nobody has said yet how that is kept`);
    return Object.fromEntries(Object.entries(q).filter(([, e]) => e !== undefined).map(([k, e]) => [k, stand(e, way ? `${way}.${k}` : k)]));
  }, text = stand(v, ''); return new Crate().note(text).add(...rows).bytes;
}
