/**
 * Rows of numbers, as dense as they get. Every number is written as its difference to the one before, small ones in a single byte, and numbers of one kind have a row of their own, so that gzip finds what
 * repeats: a shape takes a twentieth of the room it has in memory. tools/build.ts makes ready in this way what the page would otherwise have to work out on every visit (world/ready.ts).
 */
export class Row {
  private b = new Uint8Array(256); private n = 0; private last = 0;
  /** A whole number, 0 or more. */
  put(v: number): void { if (this.n + 6 > this.b.length) { const o = this.b; this.b = new Uint8Array(o.length * 2); this.b.set(o); } while (v > 127) { this.b[this.n++] = (v & 127) | 128; v >>>= 7; } this.b[this.n++] = v; }
  /** Any whole number, by its difference to the last one of the row. */
  step(v: number): void { const d = v - this.last; this.last = v; this.put(((d << 1) ^ (d >> 31)) >>> 0); }
  get bytes(): Uint8Array { return this.b.subarray(0, this.n); }
}

/** Several rows and a text in one file: how many there are, their lengths, then one after the other. Whoever opens it takes them in the same order. */
export class Crate {
  private readonly all: Uint8Array[] = [];
  add(...rows: (Row | Uint8Array)[]): this { for (const r of rows) this.all.push(r instanceof Row ? r.bytes : r); return this; }
  note(v: unknown): this { return this.add(new TextEncoder().encode(JSON.stringify(v))); }
  get bytes(): Uint8Array {
    const head = new Uint32Array([this.all.length, ...this.all.map((r) => r.length)]), out = new Uint8Array(head.byteLength + this.all.reduce((n, r) => n + r.length, 0)); out.set(new Uint8Array(head.buffer)); let o = head.byteLength; for (const r of this.all) { out.set(r, o); o += r.length; } return out;
  }
}
export class Opened {
  private readonly sizes: Uint32Array; private k = 0; private o: number;
  constructor(private readonly b: Uint8Array<ArrayBuffer>) { const n = new DataView(b.buffer, b.byteOffset).getUint32(0, true); this.sizes = new Uint32Array(b.slice(4, 4 + n * 4).buffer); this.o = 4 + n * 4; }
  get left(): number { return this.sizes.length - this.k; }
  next(): Uint8Array<ArrayBuffer> { const n = this.sizes[this.k++]; if (n === undefined) throw new Error('there is nothing more in this file'); const r = this.b.subarray(this.o, this.o + n); this.o += n; return r; }
  note<T>(): T { return JSON.parse(new TextDecoder().decode(this.next())) as T; }
}

/** The numbers of a row that was written with `step`. */
export function steps(b: Uint8Array, n: number): Int32Array<ArrayBuffer> {
  const out = new Int32Array(n); let v = 0, o = 0; for (let i = 0; i < n; i++) { let z = b[o++]!; if (z > 127) { z &= 127; for (let s = 7; ; s += 7) { const q = b[o++]!; z |= (q & 127) << s; if (q < 128) break; } } v += (z >>> 1) ^ -(z & 1); out[i] = v; } return out;
}
/** The numbers of a row that was written with `put`. */
export function plain(b: Uint8Array, n: number): Uint32Array<ArrayBuffer> {
  const out = new Uint32Array(n); let o = 0; for (let i = 0; i < n; i++) { let z = b[o++]!; if (z > 127) { z &= 127; for (let s = 7; ; s += 7) { const q = b[o++]!; z |= (q & 127) << s; if (q < 128) break; } } out[i] = z; } return out;
}

/** Corners of triangles: whoever comes for the first time is a 0, any other as the distance to the newest. So corners are numbered as they come, and `order` says which they are. */
export class Corners {
  readonly row = new Row(); /** in the order in which they came: their old numbers */ readonly order: number[] = []; private readonly now: Int32Array;
  constructor(of: number) { this.now = new Int32Array(of).fill(-1); }
  add(i: number): void { const k = this.now[i]!; if (k < 0) { this.now[i] = this.order.length; this.order.push(i); this.row.put(0); } else this.row.put(this.order.length - k); }
}
/** The same back: numbers of `n` corners, in new numbers. `out` may be any list of whole numbers; returns how many corners there are. */
export function corners(b: Uint8Array, out: Uint16Array | Uint32Array, from = 0, high = 0): { read: number; high: number } {
  let o = from; for (let i = 0; i < out.length; i++) { let z = b[o++]!; if (z > 127) { z &= 127; for (let s = 7; ; s += 7) { const q = b[o++]!; z |= (q & 127) << s; if (q < 128) break; } } out[i] = z ? high - z : high++; } return { read: o, high };
}

/** A sheet of numbers, each written as what a plane through its three neighbours before it does not say: `scale` steps to one. */
export function layers(v: ArrayLike<number>, w: number, scale: number): Uint8Array {
  const n = v.length, q = new Int32Array(n), out = new Uint8Array(n * 2); for (let i = 0; i < n; i++) q[i] = Math.round(v[i]! * scale);
  for (let i = 0; i < n; i++) { const x = i % w, a = x ? q[i - 1]! : 0, b = i >= w ? q[i - w]! : 0, c = x && i >= w ? q[i - w - 1]! : 0, d = q[i]! - (x && i >= w ? a + b - c : x ? a : b), z = (d << 1) ^ (d >> 31); if (z >>> 16) throw new Error(`a step of ${d / scale} is too high`); out[i] = z & 255; out[n + i] = z >>> 8; } return out;
}
export function sheet(b: Uint8Array, w: number, scale: number): Float32Array<ArrayBuffer> {
  const n = b.length / 2, q = new Int32Array(n), out = new Float32Array(n), up = 1 / scale;
  for (let i = 0; i < n; ) { let a = 0, c = 0; for (const e = Math.min(n, i + w), top = i < w; i < e; i++) { const z = b[i]! | (b[n + i]! << 8), d = (z >>> 1) ^ -(z & 1), o = top ? 0 : q[i - w]!; a = q[i] = d + (a + o - c); c = o; out[i] = a * up; } } return out;
}
/** A sheet of small numbers, each row as what differs from the one above. */
export function bands(v: Uint8Array, w: number): Uint8Array { const out = v.slice(); for (let i = v.length - 1; i >= w; i--) out[i] = v[i]! ^ v[i - w]!; return out; }
export function unbanded(v: Uint8Array<ArrayBuffer>, w: number): Uint8Array<ArrayBuffer> { const out = v.slice(); for (let i = w; i < out.length; i++) out[i] = out[i]! ^ out[i - w]!; return out; }
