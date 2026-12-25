/**
 * The lie of the land: downtown climbs some 25 metres from the lake to Bloor Street, gently and nearly evenly.
 *
 * Everything is laid out, moved, lit and traced on a flat world. Only on its way to the screen does every point go up by the height of the land under it (`onLand` in
 * render/frame.ts), and what is read back from the depth of the picture comes down again (`offLand`). So nothing floats and nothing sinks in, whatever it is made of:
 * a car, a sidewalk and a leaf at the same place go up by the same amount. New shaders have to use the two functions, nothing else needs to know about the land.
 *
 * The heights stand on a wide grid and run straight in between, on two triangles per cell. A large surface that is cut along the lines of that grid (`cutToLand`)
 * fits everything that stands on it exactly; small things can do without.
 */
import type { Geo } from '../core/geo.ts';
import { SHEET } from './sheets.ts';

/** Metres between two heights. */
export const LAND_CELL = 160;
/** The heights begin where the data of the sheet do; further out those of the edge go on. */ export const LAND_X0 = SHEET.minX, LAND_Z0 = SHEET.minZ;
export const LAND_COLS = Math.ceil((SHEET.maxX - SHEET.minX) / LAND_CELL) + 1, LAND_ROWS = Math.ceil((SHEET.maxZ - SHEET.minZ) / LAND_CELL) + 1;
/** Metres above the shore, row by row from the north-west corner; flat until `setLand`. A multiple of four, as shaders like it. */
export const landHeights = new Float32Array(Math.ceil((LAND_COLS * LAND_ROWS) / 4) * 4);

/** The same land as flat triangles, for the graphics chip: two of four numbers per cell, the one towards the south first: height of the cell's north-west corner, and how much it rises over one cell to the east and to the south. One look-up tells height and slope. */
export const landPlanes = new Float32Array((LAND_COLS - 1) * (LAND_ROWS - 1) * 8);

/** public/data/rise.json, made by tools/data/rise.ts. `cm`: centimetres above the shore. */
export interface RiseFile { cell: number; cols: number; rows: number; base: number; cm: number[] }
export function setLand(file: RiseFile | null): void {
  landHeights.fill(0); landPlanes.fill(0); if (!file) return;
  if (file.cell !== LAND_CELL || file.cols !== LAND_COLS || file.rows !== LAND_ROWS) { console.warn('rise.json belongs to another map: the land stays flat'); return; }
  for (let i = 0; i < file.cm.length; i++) landHeights[i] = file.cm[i]! / 100;
  for (let j = 0, o = 0; j < LAND_ROWS - 1; j++) for (let i = 0; i < LAND_COLS - 1; i++, o += 8) { const k = j * LAND_COLS + i, a = landHeights[k]!, e = landHeights[k + 1]!, s = landHeights[k + LAND_COLS]!, d = landHeights[k + LAND_COLS + 1]!; landPlanes.set([a, d - s, s - a, 0, a, e - a, d - e, 0], o); }
  steepest = 0; for (let j = 0; j < LAND_ROWS - 1; j++) for (let i = 0; i < LAND_COLS - 1; i++) { const [a, b, c, d] = [0, 1, LAND_COLS, LAND_COLS + 1].map((o) => landHeights[j * LAND_COLS + i + o]!) as [number, number, number, number]; steepest = Math.max(steepest, Math.hypot(b - a, d - b) / LAND_CELL, Math.hypot(d - c, c - a) / LAND_CELL); }
}
/** The land as it lies now, for another thread. */
export const landNow = (): RiseFile => ({ cell: LAND_CELL, cols: LAND_COLS, rows: LAND_ROWS, base: 0, cm: Array.from(landHeights.subarray(0, LAND_COLS * LAND_ROWS), (h) => h * 100) });
let steepest = 0;
/** The steepest slope anywhere, metres per metre: two places that lie d metres apart differ by no more than d times this. */
export const landSlope = (): number => steepest;

/** Height of the land at a place. The same as `rise` in render/frame.ts; beyond the grid the heights of its edge go on. */
export function riseAt(x: number, z: number): number {
  const gx = Math.min(Math.max((x - LAND_X0) / LAND_CELL, 0), LAND_COLS - 1), gz = Math.min(Math.max((z - LAND_Z0) / LAND_CELL, 0), LAND_ROWS - 1), i = Math.min(Math.floor(gx), LAND_COLS - 2), j = Math.min(Math.floor(gz), LAND_ROWS - 2);
  const u = gx - i, v = gz - j, o = j * LAND_COLS + i, a = landHeights[o]!, d = landHeights[o + LAND_COLS + 1]!, m = u > v ? landHeights[o + 1]! : landHeights[o + LAND_COLS]!;
  return u > v ? a + (m - a) * u + (d - m) * v : a + (m - a) * v + (d - m) * u;
}

/** The three families of lines along which the slope changes: across, along, and the diagonals. */
const LINES = [(x: number, _z: number) => x, (_x: number, z: number) => z, (x: number, z: number) => x - z] as const, LAST = [LAND_COLS - 1, LAND_ROWS - 1, 0] as const, NEAR = 2e-4;

/** First and last line of a family strictly between two values, inside the grid. */
const span = (f: number, lo: number, hi: number): [number, number] => { const k0 = Math.ceil(lo + NEAR), k1 = Math.floor(hi - NEAR); return f < 2 ? [Math.max(0, k0), Math.min(LAST[f]!, k1)] : [Math.max(1 - LAND_ROWS, k0), Math.min(LAND_COLS - 1, k1)]; };

/**
 * Cuts triangles where the slope of the land changes. `at` says where each of the first `n` vertices lies in the world, `mix` makes a new vertex between two others and
 * returns its number, `whole` names vertices of triangles that must not be cut. Returns the new list of indices, or null if there was nothing to cut. Two triangles that
 * share an edge get the same new corners on it.
 */
function cutAlong(n: number, idx: ArrayLike<number>, at: (i: number, o: [number, number]) => void, mix: (a: number, b: number, t: number) => number, whole?: (i: number) => boolean): number[] | null {
  const P: [number, number] = [0, 0], G: Float64Array = new Float64Array(n * 2), more: number[] = [], made = new Map<string, number>();
  for (let i = 0; i < n; i++) { at(i, P); G[i * 2] = (P[0] - LAND_X0) / LAND_CELL; G[i * 2 + 1] = (P[1] - LAND_Z0) / LAND_CELL; }
  const value = (i: number, f: number): number => { const x = i < n ? G[i * 2]! : more[(i - n) * 2]!, z = i < n ? G[i * 2 + 1]! : more[(i - n) * 2 + 1]!; return f === 0 ? x : f === 1 ? z : x - z; };
  const crossed = (a: number, b: number, c: number): boolean => Math.ceil((a < b ? (a < c ? a : c) : b < c ? b : c) + NEAR) <= Math.floor((a > b ? (a > c ? a : c) : b > c ? b : c) - NEAR);
  let out: number[] | null = null;
  for (let t = 0; t < idx.length; t += 3) {
    const i0 = idx[t]!, i1 = idx[t + 1]!, i2 = idx[t + 2]!, x0 = G[i0 * 2]!, z0 = G[i0 * 2 + 1]!, x1 = G[i1 * 2]!, z1 = G[i1 * 2 + 1]!, x2 = G[i2 * 2]!, z2 = G[i2 * 2 + 1]!;
    if (!(crossed(x0, x1, x2) || crossed(z0, z1, z2) || crossed(x0 - z0, x1 - z1, x2 - z2)) || whole?.(i0)) { if (out) out.push(i0, i1, i2); continue; }
    if (!out) { out = []; for (let q = 0; q < t; q++) out.push(idx[q]!); }
    let polys: number[][] = [[i0, i1, i2]];
    for (let f = 0; f < 3; f++) {
      const next: number[][] = [];
      for (let poly of polys) {
        const s = poly.map((i) => value(i, f)), [k0, k1] = span(f, Math.min(...s), Math.max(...s));
        for (let k = k0; k <= k1; k++) {
          const low: number[] = [], high: number[] = [], w = poly.map((i) => { const d = value(i, f) - k; return Math.abs(d) < NEAR ? 0 : d; });
          for (let i = 0; i < poly.length; i++) {
            const j = (i + 1) % poly.length, A = poly[i]!, B = poly[j]!, da = w[i]!, db = w[j]!; if (da <= 0) low.push(A); if (da >= 0) high.push(A); if (da * db >= 0) continue;
            const [p, q, dp, dq] = A < B ? [A, B, da, db] : [B, A, db, da], key = `${p},${q},${f},${k}`; let m = made.get(key);
            if (m === undefined) { const u = dp / (dp - dq); m = mix(p, q, u); more.push(value(p, 0) + (value(q, 0) - value(p, 0)) * u, value(p, 1) + (value(q, 1) - value(p, 1)) * u); made.set(key, m); } low.push(m); high.push(m);
          }
          if (low.length > 2) next.push(low); poly = high;
        }
        if (poly.length > 2) next.push(poly);
      }
      polys = next;
    }
    for (const p of polys) for (let i = 2; i < p.length; i++) out.push(p[0]!, p[i - 1]!, p[i]!);
  }
  return out;
}

/** Where a straight line on the ground crosses the lines of the grid: shares of its length, in order, without the ends. */
export function landStops(x0: number, z0: number, x1: number, z1: number): number[] {
  const out: number[] = [], a = [(x0 - LAND_X0) / LAND_CELL, (z0 - LAND_Z0) / LAND_CELL] as const, b = [(x1 - LAND_X0) / LAND_CELL, (z1 - LAND_Z0) / LAND_CELL] as const;
  if (steepest) LINES.forEach((g, f) => { const p = g(a[0], a[1]), q = g(b[0], b[1]), [k0, k1] = span(f, Math.min(p, q), Math.max(p, q)); for (let k = k0; k <= k1; k++) out.push((k - p) / (q - p)); });
  return out.sort((p, q) => p - q);
}

/** For plain lists of vertices: `stride` numbers each, the first three are the place in the world. */
export function cutToLand(v: Float32Array, stride: number, idx: Uint32Array): { v: Float32Array; idx: Uint32Array } {
  if (!steepest) return { v, idx }; const more: number[] = [], n = v.length / stride, get = (i: number, k: number): number => (i < n ? v[i * stride + k]! : more[(i - n) * stride + k]!);
  const cut = cutAlong(n, idx, (i, o) => { o[0] = v[i * stride]!; o[1] = v[i * stride + 2]!; }, (a, b, t) => { const m = n + more.length / stride; for (let k = 0; k < stride; k++) { const p = get(a, k), q = get(b, k); more.push(p + (q - p) * t); } return m; });
  if (!cut) return { v, idx }; const all = new Float32Array(v.length + more.length); all.set(v); all.set(more, v.length); return { v: all, idx: new Uint32Array(cut) };
}

/** For a model that stands at (x, z), turned by `yaw`: changes it in place. Its moving parts stay whole. */
export function cutModelToLand(g: Geo, x: number, z: number, yaw: number): void {
  if (!steepest) return; const c = Math.cos(yaw), s = Math.sin(yaw), between = (q: ArrayLike<number>, a: number, b: number, t: number): number => q[a]! + (q[b]! - q[a]!) * t;
  const cut = cutAlong(g.vertexCount, g.idx, (i, o) => { const px = g.pos[i * 3]!, pz = g.pos[i * 3 + 2]!; o[0] = x + c * px + s * pz; o[1] = z - s * px + c * pz; }, (a, b, t) => {
    const p = [0, 1, 2].map((k) => between(g.pos, a * 3 + k, b * 3 + k, t)) as [number, number, number], n = [0, 1, 2].map((k) => between(g.nrm, a * 3 + k, b * 3 + k, t)), l = Math.hypot(n[0]!, n[1]!, n[2]!);
    return g.use(g.mat[a]!).v(p, [0, 1, 2].map((k) => (l > 1e-3 ? n[k]! / l : g.nrm[a * 3 + k]!)) as [number, number, number], between(g.uv, a * 2, b * 2, t), between(g.uv, a * 2 + 1, b * 2 + 1, t));
  }, (i) => !!g.part[i]);
  if (cut) g.idx = cut;
}
