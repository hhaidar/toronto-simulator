/**
 * Parts the measured ground of the Don Valley sheet into two: the table land with its streets, which rises gently and evenly (public/data/valley/rise.json, as on every sheet), and the valley below it,
 * as metres under the streets (data/raw/rise/valley-relief.bin, a height every 5 m; streets.ts lays the low roads by it, mesh.ts makes the ground that is drawn).
 *
 *   SHEET=valley bun tools/valley/lie.ts [--show]            before tools/data/streets.ts, after tools/valley/fetch.ts
 *
 * The table land is laid through the streets, all but the few that run down into the valley (low.ts), and through whatever ground is not lower than the land on both sides of it, up to 1300 m apart. So a bridge lies level
 * with the streets that lead to it and has the valley at its real depth below. Beside a street that runs along a slope the ground stays up and falls off as a bank.
 */
import { WORLD } from '../../src/shared/geo-ref.ts';
import { LAND } from '../../src/shared/land-box.ts';
import { LAND_CELL, LAND_COLS, LAND_ROWS, type RiseFile } from '../../src/shared/rise.ts';
import { LOW_FREE, V_CELL, V_H, V_W } from '../../src/shared/valley.ts';
import { loadOsm, wayLine } from '../data/streets-osm.ts';
import { baked } from '../lib/where.ts';
import { groundAt } from './ground.ts';
import { VALLEY_ROADS } from './low.ts';
import { RELIEF } from './relief.ts';

const SHORE = 76.6, C = 20, M = 700, X0 = WORLD.minX - M, Z0 = WORLD.minZ - M, W = (WORLD.sizeX + 2 * M) / C + 1, H = (WORLD.sizeZ + 2 * M) / C + 1, STEEP = 0.03;
let g = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) g[j * W + i] = groundAt(X0 + i * C, Z0 + j * C);
for (let round = 0; round < 60 && g.some(Number.isNaN); round++) { const n = g.slice(); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (Number.isNaN(g[j * W + i]!)) { let s = 0, c = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const v = g[Math.max(0, Math.min(H - 1, j + b)) * W + Math.max(0, Math.min(W - 1, i + a))]!; if (!Number.isNaN(v)) { s += v; c++; } } if (c) n[j * W + i] = s / c; } g = n; } // (where nobody has measured: the lake)

/** Highest (or lowest) value within r cells along one axis, then the other. */
function reach(v: Float32Array, r: number, pick: (a: number, b: number) => number): Float32Array {
  const pass = (src: Float32Array, n: number, m: number, at: (p: number, q: number) => number): Float32Array => { const o = new Float32Array(src.length); for (let q = 0; q < m; q++) { const L = 2 * r + 1, pre = new Float32Array(n + 2 * r), suf = new Float32Array(n + 2 * r), get = (k: number) => src[at(Math.max(0, Math.min(n - 1, k - r)), q)]!; for (let k = 0; k < pre.length; k++) pre[k] = k % L ? pick(pre[k - 1]!, get(k)) : get(k); for (let k = pre.length - 1; k >= 0; k--) suf[k] = k === pre.length - 1 || (k + 1) % L === 0 ? get(k) : pick(suf[k + 1]!, get(k)); for (let k = 0; k < n; k++) o[at(k, q)] = pick(suf[k]!, pre[k + 2 * r]!); } return o; };
  return pass(pass(v, W, H, (p, q) => q * W + p), H, W, (p, q) => p * W + q);
}
const blur = (v: Float32Array, times: number): Float32Array => { for (let t = 0; t < times; t++) { const n = new Float32Array(v.length); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += v[Math.max(0, Math.min(H - 1, j + b)) * W + Math.max(0, Math.min(W - 1, i + a))]!; n[j * W + i] = s / 9; } v = n; } return v; };
const soft = blur(g, 4), top = blur(reach(reach(soft, 32, Math.max), 32, Math.min), 6), low = new Uint8Array(W * H); for (let o = 0; o < low.length; o++) low[o] = top[o]! - soft[o]! > 4 ? 1 : 0;

// streets of the table land, a point every 10 m
const osm = await loadOsm(), streets: [number, number, number][] = [];
for (const w of osm.ways) { if (!/^(trunk|primary|secondary|tertiary|residential|unclassified)$/.test(w.tags.highway ?? '') || w.tags.bridge || w.tags.tunnel || VALLEY_ROADS.test(w.tags.name ?? '')) continue; const l = wayLine(osm, w); for (let i = 2; i < l.length; i += 2) { const L = Math.hypot(l[i]! - l[i - 2]!, l[i + 1]! - l[i - 1]!), n = Math.max(1, Math.round(L / 10)); for (let k = 0; k < n; k++) { const x = l[i - 2]! + ((l[i]! - l[i - 2]!) * k) / n, z = l[i - 1]! + ((l[i + 1]! - l[i - 1]!) * k) / n; streets.push([x, z, /primary|secondary|trunk/.test(w.tags.highway!) ? 3 : 1]); } } }

/** Samples in squares of a cell of the land, so that each height finds its own quickly. */
const near = new Map<number, [number, number, number, number][]>(), put = (x: number, z: number, h: number, w: number): void => { if (Number.isNaN(h)) return; const k = Math.floor((x - X0) / LAND_CELL) * 1000 + Math.floor((z - Z0) / LAND_CELL), l = near.get(k); if (l) l.push([x, z, h, w]); else near.set(k, [[x, z, h, w]]); };
for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) { const o = j * W + i; if (!low[o]) put(X0 + i * C, Z0 + j * C, soft[o]!, 0.4); } for (const [x, z, w] of streets) put(x, z, groundAt(x, z), w);
/** A plane through the table land around a place, with less and less weight for what lies off it; how much there was to go by. */
function plane(x: number, z: number): [number, number] {
  const p: number[][] = [], a0 = Math.floor((x - X0) / LAND_CELL), b0 = Math.floor((z - Z0) / LAND_CELL); let sum = 0;
  for (let a = a0 - 2; a <= a0 + 2; a++) for (let b = b0 - 2; b <= b0 + 2; b++) for (const [u, v, h, w] of near.get(a * 1000 + b) ?? []) { const q = w * Math.exp(-((u - x) ** 2 + (v - z) ** 2) / (2 * 110 ** 2)); if (q < 1e-3) continue; p.push([(u - x) / 100, (v - z) / 100, h, q]); sum += q; }
  if (p.length < 8 || sum < 6) return [NaN, 0]; let c = p.map((q) => q[2]!).sort((a, b) => a - b)[p.length >> 1]!, sx = 0, sz = 0;
  for (let round = 0; round < 12; round++) { const A = [[0, 0, 0, 0], [0, 0.15 * sum, 0, 0], [0, 0, 0.15 * sum, 0]]; for (const [a, b, h, w0] of p as [number, number, number, number][]) { const off = h - c - sx * a - sz * b, w = w0 / (1 + (off / (round < 4 ? 4 : 1.6)) ** 2) ** 2, row = [1, a, b, h]; for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) A[i]![k]! += w * row[i]! * row[k]!; } for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (k !== i) { const f = A[k]![i]! / A[i]![i]!; for (let q = i; q < 4; q++) A[k]![q]! -= f * A[i]![q]!; } [c, sx, sz] = [A[0]![3]! / A[0]![0]!, A[1]![3]! / A[1]![1]!, A[2]![3]! / A[2]![2]!]; }
  return [c, Math.min(1, sum / 40)];
}
const N = LAND_COLS * LAND_ROWS, X = (i: number) => LAND.minX + i * LAND_CELL, Z = (j: number) => LAND.minZ + j * LAND_CELL, want = new Float64Array(N), sure = new Float64Array(N); for (let j = 0; j < LAND_ROWS; j++) for (let i = 0; i < LAND_COLS; i++) { const [h, w] = plane(X(i), Z(j)), o = j * LAND_COLS + i; want[o] = Number.isNaN(h) ? 0 : Math.max(0, h - SHORE); sure[o] = Number.isNaN(h) ? 0 : w; }
// over the valley the land goes on from side to side as a taut sheet would; nowhere steeper than allowed
const lift = Float64Array.from(want, (h, o) => (sure[o] ? h : 0)); { let s = 0, c = 0; for (let o = 0; o < N; o++) if (sure[o]) { s += want[o]!; c++; } for (let o = 0; o < N; o++) if (!sure[o]) lift[o] = s / c; }
for (let round = 0; round < 3000; round++) for (let j = 0; j < LAND_ROWS; j++) for (let i = 0; i < LAND_COLS; i++) { const o = j * LAND_COLS + i; let s = 0, c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= LAND_COLS || q >= LAND_ROWS) continue; s += lift[q * LAND_COLS + p]!; c++; } const w = sure[o]! * 14; lift[o] = Math.max(0, (s / c + want[o]! * w) / (1 + w)); }
for (let round = 0, moved = 1; round < 2000 && moved > 1e-3; round++) { moved = 0; for (let j = 0; j < LAND_ROWS; j++) for (let i = 0; i < LAND_COLS; i++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) { const p = i + a, q = j + b; if (p >= LAND_COLS || q >= LAND_ROWS || q < 0) continue; const o = j * LAND_COLS + i, k = q * LAND_COLS + p, most = STEEP * LAND_CELL * Math.hypot(a, b), d = lift[k]! - lift[o]!; if (Math.abs(d) > most) { const e = ((Math.abs(d) - most) / 2) * Math.sign(d) * 0.9; lift[o]! += e; lift[k]! -= e; moved = Math.max(moved, Math.abs(e)); } } }
const file: RiseFile = { cell: LAND_CELL, cols: LAND_COLS, rows: LAND_ROWS, base: SHORE, cm: [...lift].map((h) => Math.round(h * 100)) }; await Bun.write(baked('rise.json'), JSON.stringify(file));
const { riseAt, setLand } = await import('../../src/shared/rise.ts'); setLand(file);

// ---- the valley: what lies lower than the table, joined to something large; it begins at nothing along its rim, and ends so at the edge of the sheet
const EDGE = 0.7, raw = new Float32Array(V_W * V_H); for (let j = 0; j < V_H; j++) for (let i = 0; i < V_W; i++) { const x = WORLD.minX + i * V_CELL, z = WORLD.minZ + j * V_CELL, h = groundAt(x, z); raw[j * V_W + i] = Number.isNaN(h) ? 0 : h - SHORE - riseAt(x, z); }
const V = new Float32Array(raw.length); { const n = raw.slice(); for (let j = 1; j < V_H - 1; j++) for (let i = 1; i < V_W - 1; i++) { let s = 0; const o = j * V_W + i; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += raw[o + b * V_W + a]! * (a && b ? 1 : a || b ? 2 : 4); n[o] = s / 16; } for (let o = 0; o < V.length; o++) V[o] = Math.min(0, n[o]! + EDGE); }
{ // how far it is to the next street, and from there on down no steeper than the steepest slopes of the real one
  const D = new Float32Array(V.length).fill(1e6); for (const [x, z] of streets) { const i = Math.round((x - WORLD.minX) / V_CELL), j = Math.round((z - WORLD.minZ) / V_CELL); if (i >= 0 && j >= 0 && i < V_W && j < V_H) D[j * V_W + i] = 0; }
  const by = (o: number, q: number, d: number): void => { if (D[q]! + d < D[o]!) D[o] = D[q]! + d; }, S = V_CELL, Q = V_CELL * Math.SQRT2;
  for (let j = 0; j < V_H; j++) for (let i = 0; i < V_W; i++) { const o = j * V_W + i; if (i) by(o, o - 1, S); if (j) { by(o, o - V_W, S); if (i) by(o, o - V_W - 1, Q); if (i < V_W - 1) by(o, o - V_W + 1, Q); } } for (let j = V_H - 1; j >= 0; j--) for (let i = V_W - 1; i >= 0; i--) { const o = j * V_W + i; if (i < V_W - 1) by(o, o + 1, S); if (j < V_H - 1) { by(o, o + V_W, S); if (i < V_W - 1) by(o, o + V_W + 1, Q); if (i) by(o, o + V_W - 1, Q); } }
  for (let o = 0; o < V.length; o++) V[o] = Math.min(0, Math.max(V[o]!, -Math.max(0, D[o]! - 13) * 0.95));
}
const seen = new Uint8Array(V.length); let kept = 0, dropped = 0;
for (let s = 0; s < V.length; s++) { if (seen[s] || !V[s]) continue; const all = [s]; seen[s] = 1; let deep = 0; for (let k = 0; k < all.length; k++) { const o = all[k]!, i = o % V_W; deep = Math.min(deep, V[o]!); for (const q of [i ? o - 1 : -1, i < V_W - 1 ? o + 1 : -1, o - V_W, o + V_W]) if (q >= 0 && q < V.length && V[q] && !seen[q]) { seen[q] = 1; all.push(q); } } if (all.length * V_CELL * V_CELL < 12000 || deep > -3.5) { for (const o of all) V[o] = 0; dropped++; } else kept++; }
for (let j = 0; j < V_H; j++) for (let i = 0; i < V_W; i++) V[j * V_W + i]! *= LOW_FREE(WORLD.minX + i * V_CELL, WORLD.minZ + j * V_CELL);
await Bun.write(RELIEF, V);

let area = 0, deep = 0; for (const v of V) if (v) { area += (V_CELL * V_CELL) / 1e6; deep = Math.min(deep, v); } const off = streets.filter(([x, z]) => x > WORLD.minX && x < WORLD.maxX && z > WORLD.minZ && z < WORLD.maxZ).map(([x, z]) => Math.abs(groundAt(x, z) - SHORE - riseAt(x, z))).sort((a, b) => a - b);
let steep = 0; for (let j = 0; j < LAND_ROWS; j++) for (let i = 1; i < LAND_COLS; i++) steep = Math.max(steep, Math.abs(lift[j * LAND_COLS + i]! - lift[j * LAND_COLS + i - 1]!) / LAND_CELL);
console.log(`table land 0 to ${Math.max(...lift).toFixed(1)} m over ${SHORE} m, steepest ${(steep * 100).toFixed(1)} %; streets off it by ${off[off.length >> 1]!.toFixed(2)} m (half of them), ${off[Math.floor(off.length * 0.9)]!.toFixed(2)} m (nine of ten)`);
console.log(`valley: ${area.toFixed(2)} km² in ${kept} pieces, ${dropped} small ones left out, down to ${deep.toFixed(1)} m`);
if (process.argv.includes('--show')) for (let z = WORLD.minZ; z <= WORLD.maxZ; z += 320) { let s = String(z).padStart(6); for (let x = WORLD.minX; x <= WORLD.maxX; x += 320) s += `${riseAt(x, z).toFixed(0)}`.padStart(5) + `${V[Math.round((z - WORLD.minZ) / V_CELL) * V_W + Math.round((x - WORLD.minX) / V_CELL)]!.toFixed(0)}`.padStart(4); console.log(s); }
