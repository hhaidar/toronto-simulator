/** Reads what tools/lib/lists.ts has written: plain values as text, and long lists of numbers beside it. */
import { Opened } from './dense.ts';

export type AnyList = Float32Array | Float64Array | Int32Array | Uint32Array | Int16Array | Uint16Array | Int8Array | Uint8Array;
export const KINDS = { f32: Float32Array, f64: Float64Array, i32: Int32Array, u32: Uint32Array, i16: Int16Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array } as const;
type Kind = keyof typeof KINDS;
export const kindOf = (v: ArrayBufferView): Kind => (Object.keys(KINDS) as Kind[]).find((k) => v instanceof KINDS[k])!;
/** What stands in the text where a list belongs. */
export interface ListStand { $: Kind; n: number; /** `d` times the difference to the number `o` places before (1), `q` steps to one; without it the bytes themselves */ d?: number; o?: number; q?: number; /** byte after byte as they lie in memory, not first the lowest of all of them, then the next */ b?: 1; /** each word as what differs from the one before */ x?: 1 }

function whole(b: Uint8Array, { $, n, b: lies, x }: ListStand): AnyList {
  if (lies) return new KINDS[$](b.slice().buffer as ArrayBuffer);   const size = KINDS[$].BYTES_PER_ELEMENT, out = new Uint8Array(n * size); for (let k = 0, o = 0; k < size; k++) for (let i = k; i < out.length; i += size) out[i] = b[o++]!;
  const l = new KINDS[$](out.buffer); if (x) for (let i = 1; i < n; i++) l[i] = l[i]! ^ l[i - 1]!; return l;
}
function summed(b: Uint8Array, { $, n, d = 0, o: over = 1, q = 1 }: ListStand): AnyList {
  const v = new Int32Array(n); let o = 0; for (let i = 0; i < n; i++) { let z = b[o++]!; if (z > 127) { z &= 127; for (let s = 7; ; s += 7) { const e = b[o++]!; z |= (e & 127) << s; if (e < 128) break; } } v[i] = (z >>> 1) ^ -(z & 1); }
  for (let k = 0; k < d; k++) for (let i = over; i < n; i++) v[i] = v[i]! + v[i - over]!;
  if ($ === 'i32') return v; const out = new KINDS[$](n); if (q === 1) { for (let i = 0; i < n; i++) out[i] = v[i]!; return out; } const f = 1 / q; for (let i = 0; i < n; i++) out[i] = v[i]! * f; return out;
}
export function openLists<T>(b: Uint8Array<ArrayBuffer>): T {
  const file = new Opened(b), back = (q: unknown): unknown => {
    if (q === null || typeof q !== 'object') return q; if (Array.isArray(q)) { for (let i = 0; i < q.length; i++) if (typeof q[i] === 'object') q[i] = back(q[i]); return q; }
    if ('$' in q) { const s = q as ListStand, r = file.next(); return s.d === undefined ? whole(r, s) : summed(r, s); }
    if ('odd' in q) return Number(q.odd); /* (no text of this kind can say NaN) */ if ('map' in q) return new Map(back(q.map) as [unknown, unknown][]); if ('set' in q) return new Set(back(q.set) as unknown[]);
    const all = q as Record<string, unknown>; for (const k in all) if (typeof all[k] === 'object') all[k] = back(all[k]); return all;
  }; return back(file.note()) as T;
}
