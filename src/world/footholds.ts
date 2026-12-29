/**
 * Where the landmarks carry somebody: steps, terraces, walkways, ramps, platforms, low walls. The ground there in squares of 10 cm that know between which heights there is something, so
 * one can walk on a deck and also under it. Everywhere else the smooth outlines of the landmarks (`solid`) stay in charge.
 *
 * All of it is worked out beforehand from the triangles of the landmarks: `bun tools/data/footholds.ts` writes public/data/footholds.bin and has to run again after a landmark has changed.
 * The file knows what it was made from. Around a landmark that is not the same any more the outlines stay in charge as well. Free of engine imports.
 */
import { HALVES } from '../shared/halves.ts';
import type { LandmarkBuild, LandmarkDef } from '../models/landmarks/types.ts';
import { fetchFile } from '../shared/at.ts';
import { builtOn, HILL_BOX } from '../shared/canoe-ground.ts';
import { CURB_H } from '../shared/geo-ref.ts';

/** Metres along a square, squares along a tile (a power of two). Both are counted from the origin of the world, whatever part of it is built. */
export const SQUARE = 0.1, BITS = 5, SIDE = 1 << BITS;
/** Centimetres: the pavement; a step; what one pulls oneself up onto. */
export const GROUND = Math.round(CURB_H * 100), STEP = 42, GRAB = 160;
/** Heights that stand for "from far below" and "without an end". */
export const DEEP = -3000, SKY = 30000;
/** Flags of a square: it decides itself what is in the way, not the outline of the landmark; the pavement is open here and does not carry. */
export const OPEN = 1, HOLE = 2;
/** What rises no faster than this in front of somebody is trodden on and does not stop: so steep may stairs be. */
export const SLOPE = 0.9;
/** How tall somebody is above a step, in metres; the part of a foot that a steep face stops. */
const BODY = 1.35, FOOT = 0.12;

/**
 * The file, unzipped: MAGIC and the length of a text as Uint32, the text (`Head` as JSON, filled up with spaces to an even length), then for all tiles their x, their z, how many bytes describe
 * them and which of `sets` they belong to, as Int16, and these bytes one tile after the other, see `unpack`.
 */
export const FILE = '/data/footholds.bin', MAGIC = 0x544f4f46;
export interface Head { tiles: number; /** the landmarks: id and mark */ marks: [string, number][]; /** numbers of the landmarks that draw something in a tile */ sets: number[][] }

/** What the page has to know of a landmark to see whether the file is about the same one. */
export interface Seen { id: string; mark: number; rings: number[][] }
/**
 * The mark is a sum over its place, its outlines and how many corners it has, so nobody needs the triangles. It is no hash, since sine and cosine differ in the last digit from browser to
 * browser. How many triangles there are does not count either: at edges that are almost straight that digit decides how a surface is cut up.
 */
export function seen(d: LandmarkDef, b: LandmarkBuild): Seen {
  let mark = b.corners ?? b.geo.pos.length, i = 0; for (const r of [[d.x, d.z, d.yaw], ...b.solid, ...(b.pits ?? [])]) for (const v of r) mark += v * (1 + (i++ % 97)); return { id: d.id, mark, rings: b.solid };
}

/** `square`: which kind each one is. Kind k has the heights `at[k]` to `at[k + 1]` in `span`: bottom and top of one thing after another, in centimetres; the top carries nobody if the bottom is odd. */
interface Tile { square: Uint16Array; at: Uint16Array; span: Int16Array; flag: Uint8Array; /** Centimetres that everything in a square lies higher than in the file: on terraces, which depend on the land. */ up: Int16Array | null }
const NONE = new Int16Array(0), keyOf = (x: number, z: number): number => x + z * 65536;

/** One file, the landmarks it is about as they stand on this map, and what to add to its x and z to get there (whole tiles). */ export interface FootFile { file: ArrayBuffer; now: readonly Seen[]; dx?: number; dz?: number }
/** The answers for somebody on foot, in metres. */
export class Footholds {
  /** Where the bytes of a tile begin, or the tile itself as soon as somebody has come near it. */ private readonly tiles = new Map<number, Tile | number>(); private readonly bytes: Uint8Array;
  /** The tile that was asked for last. */ private key = NaN; private tile: Tile | undefined;
  /** What `spans` found: first, end, flags, and how many centimetres to add to its heights. */ private a = 0; private b = 0; private flag = 0; private up = 0;

  constructor(...files: FootFile[]) {
    const bytes = files.map((f) => this.read(f)); if (bytes.length === 1) this.bytes = bytes[0]!; else { this.bytes = new Uint8Array(bytes.reduce((n, b) => n + b.length, 0)); let o = 0; for (const b of bytes) { this.bytes.set(b, o); o += b.length; } }
  }
  /** How many bytes of tiles have been read. */ private read_ = 0;
  /** Enters the tiles of a file, and returns the bytes that describe them. */
  private read({ file, now, dx = 0, dz = 0 }: FootFile): Uint8Array {
    const TILE = SIDE * SQUARE, tx = Math.round(dx / TILE), tz = Math.round(dz / TILE); if (Math.abs(tx * TILE - dx) + Math.abs(tz * TILE - dz) > 1e-6) throw new Error('a part of the map lies between two tiles');
    const [magic, size] = new Uint32Array(file, 0, 2) as unknown as [number, number]; if (magic !== MAGIC) throw new Error(`${FILE} is something else`);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 8, size))) as Head, n = head.tiles, list = new Int16Array(file, 8 + size, n * 4), bytes = new Uint8Array(file, 8 + size + n * 8), from = this.read_; this.read_ += bytes.length;
    const marks = new Map(head.marks), same = new Set(now.filter((s) => Math.abs(s.mark - (marks.get(s.id) ?? Infinity)) < 0.01).map((s) => s.id)), changed = now.filter((s) => !same.has(s.id)), stale = head.sets.map((l) => l.some((k) => !same.has(head.marks[k]![0])));
    for (let t = 0, o = 0; t < n; o += list[2 * n + t++]! & 0xffff) if (!stale[list[3 * n + t]!]) this.tiles.set(keyOf(list[t]! + tx, list[n + t]! + tz), from + o);
    if (!changed.length) return bytes; console.warn(`footholds: the outlines stay in charge around ${changed.map((s) => s.id).join(', ')}; run bun tools/data/footholds.ts`);
    for (const { rings } of changed) for (const r of rings) { const at = (k: number, f: (...v: number[]) => number) => Math.floor(f(...r.filter((_, i) => i % 2 === k)) / SQUARE) >> BITS; for (let z = at(1, Math.min); z <= at(1, Math.max); z++) for (let x = at(0, Math.min); x <= at(0, Math.max); x++) this.tiles.delete(keyOf(x, z)); }
    return bytes;
  }

  /**
   * Numbers of seven bits a byte. First the kinds: how many, and for each its flags + 4 × how many things, then their bottoms and tops, each less the one before. Then the squares, row by
   * row: 4 × (how many − 1) like the ones a row above, the same + 1 like the one before, or 4 × (kind − the one above) + 2. Below zero are the odd numbers.
   */
  private unpack(o: number, key: number): Tile {
    const b = this.bytes, num = (): number => { for (let v = 0, s = 0; ; s += 7) { const c = b[o++]!; v |= (c & 127) << s; if (c < 128) return v; } }, signed = (v: number): number => (v & 1 ? -(v + 1) / 2 : v / 2), n = num(), at = new Uint16Array(n + 1), flag = new Uint8Array(n), span: number[] = [], square = new Uint16Array(SIDE * SIDE);
    for (let k = 0; k < n; k++) { const h = num(); flag[k] = h & 3; for (let i = 0, y = 0; i < (h >> 2) * 2; i++) span.push((y += signed(num()))); at[k + 1] = span.length; }
    for (let i = 0; i < square.length; ) { const v = num(), m = v >> 2; if (v & 2) { square[i] = (square[i - SIDE] ?? 0) + signed(m); i++; } else for (const e = i + m + 1, back = v & 1 ? 1 : SIDE; i < e; i++) square[i] = square[i - back]!; }
    const j = Math.floor((key + 32768) / 65536), x0 = (key - j * 65536) * SIDE * SQUARE, z0 = j * SIDE * SQUARE, W = SIDE * SQUARE; let up: Int16Array | null = null;
    if (x0 + W > HILL_BOX[0] && x0 < HILL_BOX[2] && z0 + W > HILL_BOX[1] && z0 < HILL_BOX[3]) { up = new Int16Array(SIDE * SIDE); for (let i = 0; i < up.length; i++) { const x = x0 + ((i % SIDE) + 0.5) * SQUARE, z = z0 + ((i >> BITS) + 0.5) * SQUARE; up[i] = Math.round(builtOn(x, z) * 100); } }
    return { square, at, span: Int16Array.from(span), flag, up };
  }
  /** The things in a square: heights from `a` to `b` in what this returns. */
  private spans(i: number, j: number): Int16Array {
    const key = keyOf(i >> BITS, j >> BITS); if (key !== this.key) { let t = this.tiles.get(key); if (typeof t === 'number') this.tiles.set(key, (t = this.unpack(t, key))); this.key = key; this.tile = t; }
    const t = this.tile; if (!t) { this.a = this.b = this.flag = this.up = 0; return NONE; } const q = ((j & (SIDE - 1)) << BITS) | (i & (SIDE - 1)), k = t.square[q]!; this.up = t.up ? t.up[q]! : 0; this.a = t.at[k]!; this.b = t.at[k + 1]!; this.flag = t.flag[k]!; return t.span;
  }
  private under(x: number, z: number): Int16Array { return this.spans(Math.floor(x / SQUARE), Math.floor(z / SQUARE)); }

  /** Here the squares say what stands in the way, not the outline of the landmark. */ open(x: number, z: number): boolean { this.under(x, z); return (this.flag & OPEN) !== 0; }
  /** Here the pavement is open and does not carry. */ hole(x: number, z: number): boolean { this.under(x, z); return (this.flag & HOLE) !== 0; }
  /** Highest place under a foot of radius r that is not above `most` and has air above it; −∞ = there is none. */
  top(x: number, z: number, r: number, most: number): number {
    const u = x / SQUARE, v = z / SQUARE, q = r / SQUARE, cm = most * 100; let best = -Infinity;
    for (let j = Math.floor(v - q); j <= Math.floor(v + q); j++) for (let i = Math.floor(u - q); i <= Math.floor(u + q); i++) {
      const dx = u - Math.max(i, Math.min(i + 1, u)), dz = v - Math.max(j, Math.min(j + 1, v)); if (dx * dx + dz * dz >= q * q) continue; const span = this.spans(i, j), up = this.up;
      for (let s = this.a, e = this.b; s < e; s += 2) { const y = span[s + 1]! + up; if (y > cm) break; if (y > best && !(span[s]! & 1) && (s + 2 === e || span[s + 2]! + up - y >= 150)) best = y; }
    }
    return best / 100;
  }
  /** Is there no floor here for somebody whose step reaches up to `over`, or only one so far down that nobody climbs back? */
  sheer(x: number, z: number, over: number): boolean {
    const span = this.under(x, z), cm = over * 100 - this.up; if (!this.tile) return false; let floor = this.flag & HOLE || GROUND > cm ? -Infinity : GROUND;
    for (let s = this.a; s < this.b; s += 2) { const y = span[s + 1]!; if (y <= cm && y > floor && !(span[s]! & 1)) floor = y; } return cm - floor > STEP + GRAB + 10;
  }
  /** Something that stands on the ground or close above it and is higher than `reach`. */
  wall(x: number, z: number, feet: number, reach: number): boolean { const span = this.under(x, z), y = feet * 100 - this.up; for (let s = this.a; s < this.b; s += 2) if (span[s]! < y + 180 && span[s + 1]! > y + reach * 100) return true; return false; }
  /** The way (in `out`) for a disc of radius r out of whatever is higher than `over` and not above one's head. Steps ahead are in nobody's way. False = it touches nothing. */
  push(x: number, z: number, r: number, over: number, out: [number, number]): boolean {
    const u = x / SQUARE, v = z / SQUARE, q = r / SQUARE, cm = over * 100, head = cm + BODY * 100, i0 = Math.floor(u), j0 = Math.floor(v); let deep = 0, ex = 0, ez = 0;
    /** So close (in squares) somebody gets to what stands here: low things only stop who is about to tread on them, a steep face stops the foot. 0 = nothing in the way. */
    const rise = (i: number, j: number): number => { const span = this.spans(i, j), l = this.up; let far = 0; for (let s = this.a, e = this.b; s < e && span[s]! + l < head; s += 2) { const up = span[s + 1]! + l - cm; if (up > 0) far = Math.max(far, Math.min(q, up / 100 / SLOPE / SQUARE)); if (span[s]! & 1 && up > 12 - STEP) far = Math.max(far, Math.min(q, FOOT / SQUARE)); } return far; };
    if (rise(i0, j0) > 0) { // right in the middle of it: out on the nearest side
      let best = Infinity; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { let n = 1; while (n < 40 && rise(i0 + a * n, j0 + b * n) > 0) n++; if (n === 40) continue; const d = a > 0 ? i0 + n - u : a < 0 ? u - (i0 - n + 1) : b > 0 ? j0 + n - v : v - (j0 - n + 1); if (d < best) { best = d; ex = a * (d + 0.5); ez = b * (d + 0.5); } }
      if (best === Infinity) return false;
    } else {
      for (let j = Math.floor(v - q); j <= Math.floor(v + q); j++) for (let i = Math.floor(u - q); i <= Math.floor(u + q); i++) {
        const k = rise(i, j); if (k <= 0) continue; let a = u - Math.max(i, Math.min(i + 1, u)), b = v - Math.max(j, Math.min(j + 1, v)), d = Math.sqrt(a * a + b * b); if (d >= k || k - d <= deep) continue;
        deep = k - d; if (d < 1e-5) { a = u - i - 0.5; b = v - j - 0.5; const e = Math.abs(a) - Math.abs(b); if (e > 0.01) b = 0; else if (e < -0.01) a = 0; d = Math.hypot(a, b); } ex = (a / d) * deep; ez = (b / d) * deep; // on its very edge: straight away from it, at a corner aslant
      }
      if (!deep) return false;
    }
    out[0] = ex * SQUARE; out[1] = ez * SQUARE; return true;
  }
}

/** Fetches them, for some time after the city has opened. Null if that does not work: then the outlines stay in charge everywhere. */
/** `now`: the landmarks of each part of the map, see `HALVES`; every part has a file of its own. */
export async function fetchFootholds(now: readonly (readonly Seen[])[]): Promise<Footholds | null> {
  try { return new Footholds(...await Promise.all(HALVES.map(async ({ part, dx, dz }, k) => { const r = await fetchFile(FILE, part?.folder); if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}`); return { file: await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), now: now[k] ?? [], dx, dz }; }))); } catch (err) { console.warn('footholds: the outlines stay in charge everywhere:', err); return null; }
}
