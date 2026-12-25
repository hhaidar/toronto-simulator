/**
 * The large files of the map as they travel: half the bytes of JSON that a host has compressed on its way.
 *
 * JSON writes every coordinate out in full, though it differs from the one before by a few centimetres. Here a file is a description of what is in it (which lists, which fields, how many
 * digits), and then one column of bytes for every kind of number, each written as the difference to the last one of its kind. tools/build.ts packs the files, `fetchLines` in lines.ts opens
 * them; what comes out is equal to the JSON, to the last bit; only the fields of a
 * record may come in another order. While developing there is only the JSON.
 */

/** What stands at one place of the file. num: a number with so many digits behind the point; ring: a long list of numbers in which every `p`th is alike, as in [x, z, x, z, …]; row: an entry for each place, and where
 * some are shorter (`from` = the shortest) their length; list: any number of the same; obj: fields, some of them not always there; map: names of things, all with the same behind them; word: one of a few texts and the like; any: left as JSON. */
type Kind = { t: 'num'; d: number } | { t: 'ring'; d: number; p: number } | { t: 'row'; of: Kind[]; from: number } | { t: 'list'; of: Kind } | { t: 'obj'; keys: string[]; may: boolean[]; of: Kind[] } | { t: 'map'; of: Kind } | { t: 'word'; all: unknown[] } | { t: 'any' };
interface Head { kind: Kind; /** Length of each column, bytes. */ sizes: number[]; rest: unknown[] }
/** Longer than this is a list, whatever its entries are. */ const ROW = 24;

const digits = (n: number): number => { for (let d = 0, p = 1; d < 8; d++, p *= 10) { const k = Math.round(n * p); if (Math.abs(k) < 2 ** 50 && k / p === n && !Object.is(k, -0)) return d; } return -1; };
const most = (l: number[]): number => { let d = 0; for (const v of l) { const k = digits(v); if (k < 0) return -1; d = Math.max(d, k); } return d; };
/** After how many numbers the next one of the same sort comes: whatever makes the differences smallest. */
function period(l: number[][], d: number): number {
  let best = 1, least = Infinity; for (let p = 1; p <= 6; p++) { let sum = 0, n = 0; for (const v of l) for (let i = p; i < v.length && i < 400; i++) { sum += Math.log2(1 + Math.abs(v[i]! - v[i - p]!) * 10 ** d); n++; } if (n && sum / n < least - 0.05) { least = sum / n; best = p; } } return best;
}
/** The fields of all, in the order of the most frequent record, each of the others behind the one it follows. Null if there are too many: then they are names of things. */
function fieldsOf(l: Record<string, unknown>[]): string[] | null {
  const often = new Map<string, number>(); for (const v of l) { const k = Object.keys(v); if (k.length > 60) return null; const q = k.join('\n'); often.set(q, (often.get(q) ?? 0) + 1); }
  const out: string[] = []; for (const [q] of [...often].sort((a, b) => b[1] - a[1])) { let at = 0; for (const k of q ? q.split('\n') : []) { const i = out.indexOf(k); if (i < 0) out.splice(at++, 0, k); else at = i + 1; } if (out.length > 60) return null; } return out;
}
/** The kind that fits all of these. */
function kindOf(some: unknown[]): Kind {
  const any: Kind = { t: 'any' }; if (!some.length) return any;
  if (some.every((v) => typeof v === 'number')) { const d = most(some as number[]); return d < 0 ? any : { t: 'num', d }; }
  if (some.every(Array.isArray)) {
    const l = some as unknown[][], long = l.reduce((n, v) => Math.max(n, v.length), 0), from = l.reduce((n, v) => Math.min(n, v.length), Infinity), flat = l.every((v) => v.every((q) => typeof q === 'number')); if (!long) return { t: 'list', of: any };
    const inRows = (): Kind => ({ t: 'row', from, of: Array.from({ length: long }, (_, i) => kindOf(l.filter((v) => v.length > i).map((v) => v[i]))) }), even = l.length > 1 && long <= ROW;
    if (flat && !(even && (from === long || long - from < 7))) { const d = most((l as number[][]).flat()); return d < 0 ? any : { t: 'ring', d, p: period(l as number[][], d) }; }
    if (even && (from === long || flat || l.some((v) => v.some((q) => typeof q !== typeof v[0])))) return inRows(); return { t: 'list', of: kindOf(l.flat()) };
  }
  if (some.every((v) => v && typeof v === 'object' && !Array.isArray(v))) {
    const l = some as Record<string, unknown>[], keys = fieldsOf(l); if (keys) return { t: 'obj', keys, may: keys.map((k) => l.some((v) => !(k in v))), of: keys.map((k) => kindOf(l.filter((v) => k in v).map((v) => v[k]))) };
    if (l.some((v) => Object.keys(v).some((k) => /^\d+$/.test(k)))) return any; const of = kindOf(l.flatMap((v) => Object.values(v))); return of.t === 'any' ? any : { t: 'map', of };
  }
  if (some.every((v) => v === null || typeof v !== 'object')) { const words = [...new Set(some)]; if (words.length < 4000 && words.length < Math.max(20, some.length / 3)) return { t: 'word', all: words }; } return any;
}

class Column { private b = new Uint8Array(1024); n = 0; last = 0;
  /** A whole number of any size, small ones in one byte. */
  put(v: number): void { let z = v < 0 ? -v * 2 - 1 : v * 2; if (this.n + 10 > this.b.length) { const o = this.b; this.b = new Uint8Array(o.length * 2); this.b.set(o); } while (z > 127) { this.b[this.n++] = (z % 128) | 128; z = Math.floor(z / 128); } this.b[this.n++] = z; }
  step(v: number): void { this.put(v - this.last); this.last = v; } get bytes(): Uint8Array { return this.b.subarray(0, this.n); } }

/** Columns of a kind, in the order in which both sides count them. */
const width = (k: Kind): number => (k.t === 'num' || k.t === 'word' ? 1 : k.t === 'any' ? 0 : k.t === 'ring' ? 1 + k.p : k.t === 'list' || k.t === 'map' ? 1 + width(k.of) : k.t === 'row' ? k.of.reduce((n, q) => n + width(q), k.from < k.of.length ? 1 : 0) : k.of.reduce((n, q, i) => n + width(q) + (k.may[i] ? 1 : 0), 0));

export function packColumns(value: unknown): Uint8Array {
  const kind = kindOf([value]), cols = Array.from({ length: width(kind) }, () => new Column()), rest: unknown[] = [];
  const write = (k: Kind, c: number): ((v: any) => void) => {
    if (k.t === 'num') { const p = 10 ** k.d, o = cols[c]!; return (v) => o.step(Math.round(v * p)); }
    if (k.t === 'ring') { const p = 10 ** k.d, n = cols[c]!, own = cols.slice(c + 1, c + 1 + k.p); return (v: number[]) => { n.put(v.length); v.forEach((q, i) => own[i % k.p]!.step(Math.round(q * p))); }; }
    if (k.t === 'word') { const o = cols[c]!, at = new Map(k.all.map((w, i) => [w, i])); return (v) => o.put(at.get(v)!); }
    if (k.t === 'any') return (v) => { rest.push(v); };
    if (k.t === 'list') { const n = cols[c]!, one = write(k.of, c + 1); return (v: unknown[]) => { n.put(v.length); v.forEach(one); }; }
    if (k.t === 'map') { const n = cols[c]!, one = write(k.of, c + 1); return (v: Record<string, unknown>) => { const names = Object.keys(v); n.put(names.length); for (const q of names) { rest.push(q); one(v[q]); } }; }
    if (k.t === 'row') { let at = c; const n = k.from < k.of.length ? cols[at++]! : null, all = k.of.map((q) => { const f = write(q, at); at += width(q); return f; }); return (v: unknown[]) => { n?.put(v.length); v.forEach((q, i) => all[i]!(q)); }; }
    let at = c; const all = k.of.map((q, i) => { const has = k.may[i] ? cols[at++]! : null, f = write(q, at), key = k.keys[i]!; at += width(q); return (v: Record<string, unknown>) => { const there = key in v; has?.put(there ? 1 : 0); if (there) f(v[key]); }; }); return (v) => { for (const f of all) f(v); };
  };
  write(kind, 0)(value); const head = new TextEncoder().encode(JSON.stringify({ kind, sizes: cols.map((c) => c.n), rest } satisfies Head)), out = new Uint8Array(4 + head.length + cols.reduce((n, c) => n + c.n, 0)); new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4);
  let at = 4 + head.length; for (const c of cols) { out.set(c.bytes, at); at += c.n; } return out;
}

/** Opens such a file, with a stop now and then for whoever must not be held up. */
export function* openColumns<T>(b: Uint8Array): Generator<undefined, T> {
  const long = new DataView(b.buffer, b.byteOffset).getUint32(0, true), { kind, sizes, rest } = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + long))) as Head; let next = 0, from = 4 + long; const at = new Int32Array(sizes.length), last = new Float64Array(sizes.length); sizes.forEach((n, i) => { at[i] = from; from += n; });
  const get = (c: number): number => { let i = at[c]!, v = b[i++]!; if (v > 127) { v &= 127; let m = 128; for (;;) { const q = b[i++]!; v += (q & 127) * m; if (q < 128) break; m *= 128; } } at[c] = i; return v % 2 ? -(v + 1) / 2 : v / 2; };
  const read = (k: Kind, c: number): (() => unknown) => {
    if (k.t === 'num') { const p = 10 ** k.d; return () => (last[c]! += get(c)) / p; }
    if (k.t === 'ring') { const p = 10 ** k.d, from = c + 1, to = from + k.p; return () => { const n = get(c), o: number[] = new Array(n); for (let i = 0, q = from; i < n; i++) { o[i] = (last[q]! += get(q)) / p; if (++q === to) q = from; } return o; }; }
    if (k.t === 'word') return () => k.all[get(c)]; if (k.t === 'any') return () => rest[next++];
    if (k.t === 'list') { const one = read(k.of, c + 1); return () => { const n = get(c), o: unknown[] = new Array(n); for (let i = 0; i < n; i++) o[i] = one(); return o; }; }
    if (k.t === 'map') { const one = read(k.of, c + 1); return () => { const o: Record<string, unknown> = {}; for (let n = get(c); n > 0; n--) { const q = rest[next++] as string; o[q] = one(); } return o; }; }
    let to = c; if (k.t === 'row') { const size = k.from < k.of.length ? to++ : -1, all = k.of.map((q) => { const f = read(q, to); to += width(q); return f; }); return () => { const n = size < 0 ? all.length : get(size), o: unknown[] = new Array(n); for (let i = 0; i < n; i++) o[i] = all[i]!(); return o; }; }
    const all = k.of.map((q, i) => { const has = k.may[i] ? to++ : -1, f = read(q, to); to += width(q); return { key: k.keys[i]!, has, f }; }); return () => { const o: Record<string, unknown> = {}; for (const { key, has, f } of all) if (has < 0 || get(has)) o[key] = f(); return o; };
  };
  if (kind.t !== 'obj') return read(kind, 0)() as T;
  // the outermost object field by field, and its lists in stretches
  const out: Record<string, unknown> = {}; let c = 0; for (const [i, q] of kind.of.entries()) {
    if (q.t === 'list') { const one = read(q.of, c + 1), n = get(c), o: unknown[] = []; for (let j = 0; j < n; j++) { o.push(one()); if ((j & 255) === 255) yield; } out[kind.keys[i]!] = o; } else out[kind.keys[i]!] = read(q, c)(); c += width(q); yield;
  }
  return out as T;
}
