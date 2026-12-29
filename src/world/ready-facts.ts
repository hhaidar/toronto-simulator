/**
 * Whatever is known of a part of the city, as a file: plain values as text, shapes and long lists of numbers beside it, as dense as they get. Comes back as it went in, but for what no text can say: a value that
 * is `undefined` is not there.
 */
import { Crate, Opened, Row, steps } from '../shared/dense.ts';
import type { PackedGeo } from './pack.ts';
import { openShape, packShape } from './ready-shapes.ts';

type List = Float32Array | Float64Array | Int32Array | Uint32Array | Uint16Array | Uint8Array;
const KINDS = { f32: Float32Array, f64: Float64Array, i32: Int32Array, u32: Uint32Array, u16: Uint16Array, u8: Uint8Array } as const;
type Kind = keyof typeof KINDS;
/** What stands in the text where a shape or a list belongs. */ interface Stand { $: Kind | 'shape'; n: number }
const isShape = (v: object): v is PackedGeo => 'opaque' in v && 'buf' in v, kindOf = (v: ArrayBufferView): Kind => (Object.keys(KINDS) as Kind[]).find((k) => v instanceof KINDS[k])!;

/** Numbers with a point by the places of their bytes: first the lowest of all of them, and so on, so that gzip finds what repeats. */
function planes(v: Float32Array | Float64Array): Uint8Array { const b = new Uint8Array(v.buffer, v.byteOffset, v.byteLength), size = v.BYTES_PER_ELEMENT, n = v.length, out = new Uint8Array(b.length); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[k * n + i] = b[i * size + k]!; return out; }
function unplanes(b: Uint8Array, size: number): ArrayBuffer { const n = b.length / size, out = new Uint8Array(b.length); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = b[k * n + i]!; return out.buffer; }

/** `fine`: see packShape. */
export function packFacts(v: unknown, fine: (mat: number) => boolean, afar: (p: PackedGeo) => boolean = () => false): Uint8Array {
  const rows: (Row | Uint8Array)[] = [], stand = (q: unknown): unknown => {
    if (q === null || typeof q !== 'object') return q; if (q instanceof ArrayBuffer) throw new Error('a list without a kind'); if (Array.isArray(q)) return q.map(stand);
    if (isShape(q)) { const c = new Crate(); packShape(c, q, fine, afar(q)); rows.push(c.bytes); return { $: 'shape', n: q.n } satisfies Stand; }
    if (ArrayBuffer.isView(q)) { const l = q as List, $ = kindOf(l); if (l instanceof Float32Array || l instanceof Float64Array) rows.push(planes(l)); else { const r = new Row(); for (const e of l) r.step(e | 0); rows.push(r); } return { $, n: l.length } satisfies Stand; }
    return Object.fromEntries(Object.entries(q).filter(([, e]) => e !== undefined).map(([k, e]) => [k, stand(e)]));
  }, text = stand(v); return new Crate().note(text).add(...rows).bytes;
}
/** `sharp`, `ids`: see openShape. */
export function openFacts<T>(b: Uint8Array<ArrayBuffer>, sharp: Uint8Array, ids: Uint16Array | null = null): T {
  const o = new Opened(b), back = (q: unknown): unknown => {
    if (q === null || typeof q !== 'object') return q; if (Array.isArray(q)) { for (let i = 0; i < q.length; i++) if (typeof q[i] === 'object') q[i] = back(q[i]); return q; }
    if ('$' in q) { const { $, n } = q as Stand, r = o.next(); if ($ === 'shape') return openShape(new Opened(r), sharp, ids); if ($ === 'f32') return new Float32Array(unplanes(r, 4)); if ($ === 'f64') return new Float64Array(unplanes(r, 8)); const s = steps(r, n); return $ === 'i32' ? s : $ === 'u32' ? new Uint32Array(s.buffer) : KINDS[$].from(s); }
    const all = q as Record<string, unknown>; for (const k in all) if (typeof all[k] === 'object') all[k] = back(all[k]); return all;
  }; return back(o.note()) as T;
}
