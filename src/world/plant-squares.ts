/**
 * What the gardener has planted (planting.ts), cut into squares of 240 metres, each in a file of its own: two million plants, and nobody sees farther than 215 metres. tools/ready-plants.ts writes the squares once for
 * everybody; as long as there are none, a worker does it on every visit. What is in a square: its plants, the outlines of its beds, and where its lawns end.
 */
import { Opened, plain, steps, unbanded } from '../shared/dense.ts';
import { worldGrid } from '../shared/geo-ref.ts';
import { hash2 } from '../sim/util.ts';
import { type Bed, type Sheet, sheets } from './soil.ts';

/** Metres along the side of a cell (flora.ts takes and leaves whole cells), cells in a row, rows, corner. */ export const { cell: CELL, w: COLS, h: ROWS, x0: CX, z0: CZ } = worldGrid(24, 12);
/** Cells along the side of a square, and metres. */ export const CELLS = 10, SIDE = CELLS * CELL;
/** Squares in a row, and rows. */ export const WIDE = Math.ceil(COLS / CELLS), DEEP = Math.ceil(ROWS / CELLS);
export const cornerOf = (k: number): [x: number, z: number] => [CX + (k % WIDE) * SIDE, CZ + Math.floor(k / WIDE) * SIDE];
/** Metres from a place to the nearest edge of a square, 0 inside. */ export const wayTo = (k: number, x: number, z: number): number => { const [a, b] = cornerOf(k); return Math.hypot(Math.max(a - x, 0, x - a - SIDE), Math.max(b - z, 0, z - b - SIDE)); };
/** All squares nearer than `reach`, the nearest first, whether anything grows there or not. */
export function squaresAround(x: number, z: number, reach: number): number[] {
  const out: [number, number][] = [], from = (v: number): number => Math.max(0, Math.floor(v / SIDE)), i1 = Math.min(WIDE - 1, Math.floor((x + reach - CX) / SIDE)), j1 = Math.min(DEEP - 1, Math.floor((z + reach - CZ) / SIDE));
  for (let j = from(z - reach - CZ); j <= j1; j++) for (let i = from(x - reach - CX); i <= i1; i++) { const k = j * WIDE + i, d = wayTo(k, x, z); if (d < reach) out.push([k, d]); } return out.sort((a, b) => a[1] - b[1]).map(([k]) => k);
}

/** Where the lawns of a square end, for blades that stand up (turf.ts): edges with the grass on their left, listed by blocks of 8 m, and a bit for every half metre that is mown. */
export interface Lawns { edges: Float32Array; starts: Uint32Array; items: Uint32Array; /** blocks in a row, rows, corner */ n: number; m: number; x0: number; z0: number; mown: Uint8Array }
export interface PlantSquare {
  /** How many; 32 bytes each: x, y, z, yaw, size, height by width, seed, flower colour with its turn in the plane of a wall in the highest byte (0 = none, 128 = upright); sorted by cell. Behind them one for each sheet of soil. */ n: number; plants: Float32Array<ArrayBuffer>;
  kinds: Uint8Array<ArrayBuffer>; /** by cell of 24 m */ starts: Uint32Array<ArrayBuffer>; soil: Sheet[]; lawns: Lawns | null; /** How the grass stands in the valley of the Don, two sheets of bits for every metre (`swardAt`). */ sward: Uint8Array<ArrayBuffer> | null;
}

/** Steps to a metre, to the size of a plant and to its height. */ export const FINE = 256, SIZES = 160, HIGHS = 96;
/** Along the side of a square: half metres of the lawn, and bytes of a row of them. */ export const HALF = SIDE * 2, BYTES = HALF / 8;
/** Bytes in a row of metres. */ export const THIN = SIDE / 8;
/** An edge of a lawn counts for a block of the blades (turf.ts) this far. */ export const NEAR = 0.8, BLOCK = 8;
export interface Note { n: number; tints: number[]; stones: number[]; beds: number; corners: number; edges: number; mown: boolean; sward?: boolean }

/** `x0`, `z0`: corner of the square. */
export function openPlants(bytes: Uint8Array<ArrayBuffer>, x0: number, z0: number): PlantSquare {
  const o = new Opened(bytes), q = o.note<Note>(), up = 1 / FINE, n = q.n, starts = new Uint32Array(CELLS * CELLS + 1), count = plain(o.next(), CELLS * CELLS); for (let c = 0; c < count.length; c++) starts[c + 1] = starts[c]! + count[c]!;
  const kinds = o.next().slice(), x = steps(o.next(), n), z = steps(o.next(), n), y = steps(o.next(), n), turn = o.next(), rest = o.next(), size = o.next(), high = o.next(), tint = o.next();
  const long = plain(o.next(), q.beds), stone = o.next(), bx = steps(o.next(), q.corners), bz = steps(o.next(), q.corners), beds: Bed[] = []; for (let b = 0, i = 0; b < q.beds; b++) { const ring: number[] = []; for (let e = 0; e < long[b]!; e++, i++) ring.push(x0 + bx[i]! * up, z0 + bz[i]! * up); const s = q.stones[stone[b]!]!; beds.push(s ? { ring, stone: s } : { ring }); }
  const { soil, plants } = bare(beds, x0, z0, n), tints = new Uint32Array(plants.buffer); for (let i = 0, e = 0; i < n; i++, e += 8) {
    const X = x0 + x[i]! * up, Y = y[i]! * up, Z = z0 + z[i]! * up; plants[e] = X; plants[e + 1] = Y; plants[e + 2] = Z; plants[e + 3] = ((turn[i]! * 16 + rest[i]!) / 4096) * 2 * Math.PI; plants[e + 4] = size[i]! / SIZES; plants[e + 5] = high[i]! / HIGHS; plants[e + 6] = hash2(X * 3.7 + Y, Z * 3.7 - Y) * 7; tints[e + 7] = q.tints[tint[i]!]!;
  }
  const walk = Array.from({ length: 4 }, () => plain(o.next(), q.edges)), mown = o.next(), edges = new Float32Array(q.edges * 4), back = (v: number): number => (v >>> 1) ^ -(v & 1); for (let e = 0, a = 0, b = 0; e < q.edges; e++) { const p = a + back(walk[0]![e]!), r = b + back(walk[1]![e]!); a = p + back(walk[2]![e]!); b = r + back(walk[3]![e]!); edges[e * 4] = x0 + p * up; edges[e * 4 + 1] = z0 + r * up; edges[e * 4 + 2] = x0 + a * up; edges[e * 4 + 3] = z0 + b * up; }
  return { n, plants, kinds, starts, soil, lawns: q.edges || q.mown ? { ...blocks(edges, x0, z0), mown: q.mown ? unbanded(mown, BYTES) : new Uint8Array(HALF * BYTES) } : null, sward: q.sward ? unbanded(o.next(), THIN) : null };
}
/** Beds in which nothing grows, with room for `n` plants before them. */
export function bare(beds: readonly Bed[], x0: number, z0: number, n = 0): PlantSquare { const soil = sheets(beds, x0 + SIDE / 2, z0 + SIDE / 2), plants = new Float32Array((n + soil.length) * 8); soil.forEach((s, i) => { plants.set([s.x, 0, s.z, 0, 1, 1, 1], (n + i) * 8); s.plant = n + i; }); return { n, plants, kinds: new Uint8Array(0), starts: new Uint32Array(CELLS * CELLS + 1), soil, lawns: null, sward: null }; }
/** What of it is handed over instead of copied. */ export const partsOf = (q: PlantSquare): Transferable[] => [q.plants.buffer, q.kinds.buffer, q.starts.buffer, ...q.soil.flatMap((s) => [s.mesh.data, s.mesh.idx.buffer]), ...(q.lawns ? [q.lawns.edges.buffer, q.lawns.starts.buffer, q.lawns.items.buffer, q.lawns.mown.buffer] : []), ...(q.sward ? [q.sward.buffer] : [])] as Transferable[];
/** Is this half metre mown? `x`, `z`: as seen from the corner of the square. */
export const mownAt = (l: Lawns, x: number, z: number): boolean => { const i = Math.floor(x * 2), j = Math.floor(z * 2); return i >= 0 && j >= 0 && i < HALF && j < HALF && ((l.mown[j * BYTES + (i >> 3)]! >> (i & 7)) & 1) === 1; };

/** How the grass stands on this metre, one of SWARD in shared/meadow.ts. `x`, `z`: as seen from the corner of the square. */
export const swardAt = (l: Uint8Array, x: number, z: number): number => { const i = Math.floor(x), j = Math.floor(z); if (i < 0 || j < 0 || i >= SIDE || j >= SIDE) return 0; const o = j * THIN + (i >> 3), s = i & 7; return ((l[o]! >> s) & 1) | (((l[SIDE * THIN + o]! >> s) & 1) << 1); };

/** Sorts edges into blocks of 8 m, each with all that come within 80 cm of it; also those blocks that lie only partly in the square. */
function blocks(edges: Float32Array, X: number, Z: number): Omit<Lawns, 'mown'> {
  const B = BLOCK, x0 = Math.floor(X / B) * B, z0 = Math.floor(Z / B) * B, n = Math.ceil((X + SIDE - x0) / B), m = Math.ceil((Z + SIDE - z0) / B), at: number[] = [], who: number[] = [], clamp = (v: number, most: number) => Math.max(0, Math.min(most - 1, v)); for (let e = 0; e < edges.length / 4; e++) {
    const ax = edges[e * 4]!, az = edges[e * 4 + 1]!, dx = edges[e * 4 + 2]! - ax, dz = edges[e * 4 + 3]! - az, l = dx * dx + dz * dz; if (l < 1e-6) continue; const i0 = clamp(Math.floor((Math.min(ax, ax + dx) - NEAR - x0) / B), n), i1 = clamp(Math.floor((Math.max(ax, ax + dx) + NEAR - x0) / B), n), j0 = clamp(Math.floor((Math.min(az, az + dz) - NEAR - z0) / B), m), j1 = clamp(Math.floor((Math.max(az, az + dz) + NEAR - z0) / B), m);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = x0 + (i + 0.5) * B - ax, z = z0 + (j + 0.5) * B - az, t = Math.max(0, Math.min(1, (x * dx + z * dz) / l)); if (Math.hypot(x - dx * t, z - dz * t) < 6.5) { at.push(j * n + i); who.push(e); } }
  }
  const starts = new Uint32Array(n * m + 1), items = new Uint32Array(at.length); for (const c of at) starts[c + 1]!++; for (let c = 0; c < n * m; c++) starts[c + 1]! += starts[c]!; const next = starts.slice(); at.forEach((c, k) => { items[next[c]!++] = who[k]!; }); return { edges, starts, items, n, m, x0, z0 };
}
