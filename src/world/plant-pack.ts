/** Cuts what the gardener has planted into squares, each of them bytes for a file (plant-squares.ts tells what is in them). For tools/ready-plants.ts, and for a worker as long as nothing lies ready. */
import { bands, Crate, Row } from '../shared/dense.ts';
import type { Sward } from '../shared/meadow.ts';
import type { Mask } from '../sim/util.ts';
import { PLANTS } from '../models/plants/species.ts';
import { BLOCK, BYTES, CELL, CELLS, COLS, cornerOf, CX, CZ, DEEP, FINE, HALF, HIGHS, NEAR, type Note, ROWS, SIDE, SIZES, THIN, WIDE } from './plant-squares.ts';
import type { Planted } from './planting.ts';
import type { Bed } from './soil.ts';

/** Those that stand along a wall or in a row; how the others are turned nobody can tell. */ const EXACT = new Set(PLANTS.flatMap((p, i) => (/^(ivy|yew|privet|box|trail|basket)/.test(p.id) ? [i] : [])));

const spread = (v: number): number => { let q = v & 1023; q = (q | (q << 8)) & 0x0300f00f; q = (q | (q << 4)) & 0x030c30c3; return (q | (q << 2)) & 0x09249249; };
export function packPlants({ f, tint, kinds, soil, lines, mown }: Planted, sward: Sward | null = null): Map<number, Uint8Array> {
  const n = kinds.length, at = (v: number, most: number): number => Math.max(0, Math.min(most - 1, v)), own = Array.from({ length: WIDE * DEEP }, () => ({ plants: [] as number[], beds: [] as Bed[], edges: [] as number[] })), squareAt = (x: number, z: number): number => at(Math.floor((x - CX) / SIDE), WIDE) + WIDE * at(Math.floor((z - CZ) / SIDE), DEEP);
  // in the order of cells, kinds, and then of their places, so that neighbours come one after the other
  const cell = new Uint32Array(n), key = new Float64Array(n); for (let i = 0; i < n; i++) { const x = f[i * 7]!, z = f[i * 7 + 2]!, a = at(Math.floor((x - CX) / CELL), COLS), b = at(Math.floor((z - CZ) / CELL), ROWS); cell[i] = (b % CELLS) * CELLS + (a % CELLS); key[i] = (cell[i]! * 256 + kinds[i]!) * 2 ** 24 + (spread(Math.floor((x - CX - a * CELL) * 32)) | (spread(Math.floor((z - CZ - b * CELL) * 32)) << 1)); own[Math.floor(b / CELLS) * WIDE + Math.floor(a / CELLS)]!.plants.push(i); }
  for (const b of soil) own[squareAt(b.ring[0]!, b.ring[1]!)]!.beds.push(b);
  for (let e = 0; e < lines.length; e += 4) { const R = NEAR + BLOCK, i0 = Math.floor((Math.min(lines[e]!, lines[e + 2]!) - R - CX) / SIDE), i1 = Math.floor((Math.max(lines[e]!, lines[e + 2]!) + R - CX) / SIDE), j0 = Math.floor((Math.min(lines[e + 1]!, lines[e + 3]!) - R - CZ) / SIDE), j1 = Math.floor((Math.max(lines[e + 1]!, lines[e + 3]!) + R - CZ) / SIDE); for (let j = at(j0, DEEP); j <= at(j1, DEEP); j++) for (let i = at(i0, WIDE); i <= at(i1, WIDE); i++) own[j * WIDE + i]!.edges.push(e); }
  const out = new Map<number, Uint8Array>(); own.forEach((q, k) => {
    const [x0, z0] = cornerOf(k), bits = mown && bitsOf(mown, x0, z0), wild = sward && swardOf(sward, x0, z0); if (!q.plants.length && !q.beds.length && !q.edges.length && !bits && !wild) return; const P = q.plants.sort((a, b) => key[a]! - key[b]!), m = P.length, tints = [...new Set(P.map((i) => tint[i]!))].sort((a, b) => a - b), stones = [...new Set(q.beds.map((b) => b.stone ?? 0))], count = new Uint32Array(CELLS * CELLS); for (const i of P) count[cell[i]!]!++;
    if (tints.length > 256) throw new Error(`${tints.length} colours of flowers in one square`); const byte = (f: (i: number) => number): Uint8Array => Uint8Array.from(P, (i) => { const v = Math.round(f(i)); if (!(v >= 0 && v < 256)) throw new Error(`a plant that is too large: ${v}`); return v; }), place = (l: ArrayLike<number>, of: readonly number[], by: number, o: number, from: number): Row => { const r = new Row(); for (const i of of) r.step(Math.round((l[i * by + o]! - from) * FINE)); return r; };
    const turn = Uint16Array.from(P, (i) => { const t = ((f[i * 7 + 3]! / (2 * Math.PI)) % 1 + 1) % 1; return EXACT.has(kinds[i]!) ? Math.round(t * 4096) % 4096 : (Math.round(t * 256) % 256) * 16; }), cells = new Row(), size = new Row(), points = q.beds.flatMap((b) => b.ring), xs = new Row(), zs = new Row(), walk = Array.from({ length: 4 }, () => new Row()); for (const c of count) cells.put(c); for (const b of q.beds) size.put(b.ring.length / 2); for (let i = 0; i < points.length; i += 2) { xs.step(Math.round((points[i]! - x0) * FINE)); zs.step(Math.round((points[i + 1]! - z0) * FINE)); }
    // edges of one outline follow each other: where one begins is mostly where the last one ended
    let ex = 0, ez = 0; for (const e of q.edges) { const v = [0, 1, 2, 3].map((i) => Math.round((lines[e + i]! - (i & 1 ? z0 : x0)) * FINE)), sign = (d: number): number => ((d << 1) ^ (d >> 31)) >>> 0; [v[0]! - ex, v[1]! - ez, v[2]! - v[0]!, v[3]! - v[1]!].forEach((d, i) => walk[i]!.put(sign(d))); ex = v[2]!; ez = v[3]!; }
    out.set(k, new Crate().note({ n: m, tints, stones, beds: q.beds.length, corners: points.length / 2, edges: q.edges.length, mown: !!bits, ...(wild ? { sward: true } : {}) } satisfies Note).add(cells, byte((i) => kinds[i]!), place(f, P, 7, 0, x0), place(f, P, 7, 2, z0), place(f, P, 7, 1, 0), Uint8Array.from(turn, (t) => t >> 4), Uint8Array.from(turn, (t) => t & 15), byte((i) => f[i * 7 + 4]! * SIZES), byte((i) => f[i * 7 + 5]! * HIGHS), byte((i) => tints.indexOf(tint[i]!)))
      .add(size, byteOf(q.beds.map((b) => stones.indexOf(b.stone ?? 0))), xs, zs, ...walk, bits ? bands(bits, BYTES) : new Uint8Array(0), ...(wild ? [bands(wild, THIN)] : [])).bytes);
  }); return out;
}
const byteOf = (l: number[]): Uint8Array => Uint8Array.from(l);
/** Every metre of a square in two sheets of bits, or null outside the valley. */
function swardOf(at: Sward, x0: number, z0: number): Uint8Array | null { const b = new Uint8Array(SIDE * THIN * 2); let any = false; for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const v = at(x0 + i + 0.5, z0 + j + 0.5); if (!v) continue; any = true; const o = j * THIN + (i >> 3), s = i & 7; b[o]! |= (v & 1) << s; b[SIDE * THIN + o]! |= (v >> 1) << s; } return any ? b : null; }
/** Every half metre of a square, or null where nothing is mown. */
function bitsOf(mown: Mask, x0: number, z0: number): Uint8Array | null { const b = new Uint8Array(HALF * BYTES); let any = false; for (let j = 0; j < HALF; j++) for (let i = 0; i < HALF; i++) if (mown.at(x0 + i / 2 + 0.25, z0 + j / 2 + 0.25)) { b[j * BYTES + (i >> 3)]! |= 1 << (i & 7); any = true; } return any ? b : null; }
