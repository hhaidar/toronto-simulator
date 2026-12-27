/**
 * The valley of the Don as real ground below the level of the streets (part of public/data/valley/rise.json, made by tools/valley/lie.ts and tools/valley/mesh.ts). The table land around it is what rise.json
 * lifts, gently; the valley itself is far too steep for that, so it is a hollow in the flat world as the dog bowl is (land.ts): heights below zero, whatever stands there stands on them.
 *
 * Heights stand on a grid of 5 m. Large even parts are few large triangles: right-angled ones, halved again and again where the land needs it, so a triangle's corners always lie on the grid
 * and the longest side of one runs along that of its neighbour. The file says which are halved (a bit each, in the order of the walk) and the height of each corner in use.
 */
import { WORLD } from './geo-ref.ts';
import { SHEET } from './sheets.ts';

/** Only this sheet has one. */
export const VALLEY = SHEET.id === 'valley';
/** Metres between two heights, cells along the edge of the squares that the triangles are cut from, heights across and down. */
/** Where the Don leaves the grid of heights for the last 60 m of the streets' data: x and z of both corners. There its banks are drawn along the shore (src/world/valley-bank.ts). */
export const LAST_REACH = [-1735, WORLD.maxZ, -1535, WORLD.maxZ + 60] as const;
/** How far the rim of the bank stands back from the water there, and how wide the slope is: as the valley's own at the northern end, as the piled rock of the land beyond at the other. */
export const bankAt = (z: number): [back: number, wide: number] => { const t = Math.max(0, Math.min(1, (z - WORLD.maxZ) / 60)); return [8.6 * (1 - t), 15 - 8.2 * t]; };
export const V_CELL = 5, V_TILE = 128, V_W = WORLD.sizeX / V_CELL + 1, V_H = WORLD.sizeZ / V_CELL + 1;
/** North of this line no water is the lake: rivers and ponds have a height of their own. */
export const INLAND = 4560;
/** How much of its depth the valley has at a place: all of it, except towards the edge of the sheet, where it ends in the flat plan that surrounds it: soon in the east and west, where only a slope lies there, and slowly in the north, where the parkway comes in. */
const ends = (m: number, over: number): number => { const t = Math.max(0, Math.min(1, m / over)); return t * t * (3 - 2 * t); };
export const LOW_FREE = (x: number, z: number): number => ends(Math.min(x - WORLD.minX, WORLD.maxX - x) - 12, 88) * ends(z - WORLD.minZ - 15, 385) * ends(WORLD.maxZ - z - 15, 260);
/** Heights in metres, below zero nearly everywhere (roads climb a little above the streets here and there); empty until `setValley`. */
export let valley: Float32Array | null = null;
/** Corners of the triangles (numbers of the grid), three each, only those that reach below the streets. */
export let valleyTris: Uint32Array = new Uint32Array(0);

/** Walks all triangles, large ones first. `cut` is asked for each that can still be halved, `leaf` gets the others: right angle c, long side a to b. */
export function walkValley(cut: (mx: number, my: number, ax: number, ay: number, bx: number, by: number) => boolean, leaf: (ax: number, ay: number, bx: number, by: number, cx: number, cy: number) => void): void {
  const go = (ax: number, ay: number, bx: number, by: number, cx: number, cy: number): void => {
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1;
    if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && cut(mx, my, ax, ay, bx, by)) { go(cx, cy, ax, ay, mx, my); go(bx, by, cx, cy, mx, my); } else leaf(ax, ay, bx, by, cx, cy);
  };
  for (let y = 0; y + 1 < V_H; y += V_TILE) for (let x = 0; x + 1 < V_W; x += V_TILE) { const u = x + V_TILE, v = y + V_TILE; go(x, y, u, v, u, y); go(u, v, x, y, x, v); }
}

/** What rise.json holds of it. `mesh`: number of bits, number of heights, the bits, then the heights in centimetres as differences, low bytes and high bytes apart, all of it in base 64. `spans`: outlines of the street bridges over it. */
export interface ValleyFile { mesh: string; spans: number[][]; /** Outlines of the woods and of the clearings in them, for the look of the ground (tools/valley/woods.ts). */ woods?: { in: number[][]; out: number[][] }; /** The river, piece by piece: x, z, height of the water, metres to the left and to the right of there (tools/valley/river.ts). */ river?: number[][]; /** The ponds: height of the water, then the outline (tools/valley/ponds.ts). */ ponds?: number[][]; /** Its outline for the plan of the city, holes turned the other way round (tools/valley/plan.ts). */ plan?: number[][]; /** Where streets lie over the ground (tools/valley/trim.ts): triangles that are not drawn, and what is drawn in their place: corners (x, z from the corner of the sheet and height, in centimetres) and which three make a triangle. Every number is the difference to the one before of its kind. */ trim?: { gone: number[]; at: number[]; of: number[] } }
let given: ValleyFile | null = null;
/** As it was given, for another thread. */
export const valleyNow = (): ValleyFile | null => given;
/** Called by `setLand` with every map: nobody else has to fetch it. */
export function setValley(from: ValleyFile | null): void {
  given = from; spans = (from?.spans ?? []).map((r) => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]!); x1 = Math.max(x1, r[i]!); z0 = Math.min(z0, r[i + 1]!); z1 = Math.max(z1, r[i + 1]!); } return { r, x0, z0, x1, z1 }; }); near.clear(); for (const s of spans) for (let j = Math.floor(s.z0 / BLOCK); j <= Math.floor(s.z1 / BLOCK); j++) for (let i = Math.floor(s.x0 / BLOCK); i <= Math.floor(s.x1 / BLOCK); i++) { const k = i * 4096 + j, l = near.get(k); if (l) l.push(s); else near.set(k, [s]); }
  if (!from) { valley = null; valleyTris = new Uint32Array(0); return; } const bin = atob(from.mesh), all = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) all[i] = bin.charCodeAt(i); const file = all.buffer;
  const [bits, count] = new Uint32Array(file, 0, 2) as unknown as [number, number], flags = new Uint8Array(file, 8, (bits + 7) >> 3), lo = new Uint8Array(file, 8 + flags.length, count), hi = new Uint8Array(file, 8 + flags.length + count, count), used = new Uint8Array(V_W * V_H), tri: number[] = []; let bit = 0;
  walkValley(() => { const on = (flags[bit >> 3]! >> (bit & 7)) & 1; bit++; return !!on; }, (ax, ay, bx, by, cx, cy) => { const a = ay * V_W + ax, b = by * V_W + bx, c = cy * V_W + cx; used[a] = used[b] = used[c] = 1; tri.push(a, b, c); });
  const h = new Float32Array(V_W * V_H); for (let o = 0, k = 0, y = 0; o < h.length; o++) if (used[o]) { y += ((lo[k]! | (hi[k]! << 8)) << 16) >> 16; k++; h[o] = y / 100; }
  // Where the bed of the river meets the open water of the harbour, one step from the bottom to the level of the street would be a dam: there the ground simply ends, below the water.
  const dam = (a: number, b: number, c: number): boolean => Math.min(a, b, c) > V_W * Math.floor((4690 - WORLD.minZ) / V_CELL) && (!h[a] || !h[b] || !h[c]) && Math.min(h[a]!, h[b]!, h[c]!) < -2.1;
  const keep: number[] = []; for (let t = 0; t < tri.length; t += 3) { const a = tri[t]!, b = tri[t + 1]!, c = tri[t + 2]!; if ((!h[a] && !h[b] && !h[c]) || dam(a, b, c)) continue; keep.push(a, b, c); flatten(h, a, b, c); }
  valley = h; valleyTris = Uint32Array.from(keep);
}
/** Gives the grid inside a large triangle the heights of its plane. */
function flatten(h: Float32Array, a: number, b: number, c: number): void {
  const ax = a % V_W, ay = (a / V_W) | 0, bx = b % V_W, by = (b / V_W) | 0, cx = c % V_W, cy = (c / V_W) | 0, d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(d) < 2) return;
  for (let y = Math.min(ay, by, cy); y <= Math.max(ay, by, cy); y++) for (let x = Math.min(ax, bx, cx); x <= Math.max(ax, bx, cx); x++) { const v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / d, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / d; if (v < -1e-9 || w < -1e-9 || v + w > 1 + 1e-9) continue; h[y * V_W + x] = h[a]! + (h[b]! - h[a]!) * v + (h[c]! - h[a]!) * w; }
}

interface Span { r: number[]; x0: number; z0: number; x1: number; z1: number }
let spans: Span[] = []; /** Which of them touch a block of so many metres. */ const near = new Map<number, Span[]>(), BLOCK = 64;
/** Does a street cross the valley here on a bridge? */
export const spanned = (x: number, z: number): boolean => !!near.get(Math.floor(x / BLOCK) * 4096 + Math.floor(z / BLOCK))?.some(({ r, x0, z0, x1, z1 }) => { if (x < x0 || x > x1 || z < z0 || z > z1) return false; let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; });
/** For whoever walks up there: the ground, or the bridge where there is one. */
export const footing = (x: number, z: number): number => { const y = valleyAt(x, z); return y && spanned(x, z) ? 0 : y; };
/** Height of the valley's ground at a place, zero where there is none: exactly that of the triangle there. */
export function valleyAt(x: number, z: number): number {
  if (!valley) return 0; const u = (x - WORLD.minX) / V_CELL, v = (z - WORLD.minZ) / V_CELL, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= V_W - 1 || j >= V_H - 1) return 0;
  const o = j * V_W + i, a = valley[o]!, b = valley[o + 1]!, c = valley[o + V_W]!, d = valley[o + V_W + 1]!; if (!a && !b && !c && !d) return 0; const p = u - i, q = v - j;
  // the smallest triangles lie on one diagonal of the cell or the other, in turns
  if ((i + j) & 1) return p + q < 1 ? a + (b - a) * p + (c - a) * q : d + (c - d) * (1 - p) + (b - d) * (1 - q);
  return p > q ? a + (b - a) * p + (d - b) * q : a + (c - a) * q + (d - c) * p;
}
