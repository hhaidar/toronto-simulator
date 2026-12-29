/**
 * The lie of the land: downtown climbs some 25 metres from the lake to Bloor Street, gently and nearly evenly.
 *
 * Everything is laid out, moved, lit and traced on a flat world. Only on its way to the screen does every point go up by the height of the land under it (`onLand` in
 * render/frame.ts), and what is read back from the depth of the picture comes down again (`offLand`). So nothing floats and nothing sinks in, whatever it is made of:
 * a car, a sidewalk and a leaf at the same place go up by the same amount. New shaders have to use the two functions, nothing else needs to know about the land.
 *
 * The heights stand on a wide grid and run straight in between, on two triangles per cell. A large surface that is cut along the lines of that grid (`cutToLand`)
 * fits everything that stands on it exactly; small things can do without. On the fine grid of land.json most lines bend nothing, and only those that do are cut along.
 */
import { atOnce } from './breathe.ts';
import { setValley, VALLEY, valleyNow, type ValleyFile } from './valley.ts';
import type { Geo } from '../core/geo.ts';
import { LAND } from './land-box.ts';
import { cutRungs, frontBody, layLevel, type LevelFront, levelNear, levelled, levelSlope, type LevelBody, spliced, standsLevel } from './level.ts';
import { LAND_FINE, LAND_GRID } from './sheets.ts';

/** Metres between two heights: of land.json when the new land is on, else of rise.json. */
export const LAND_CELL = LAND_GRID ? 20 : 160;
/** Which of the two is read. */
export const LAND_PATH = LAND_FINE ? '/data/land.json' : '/data/rise.json';
/** The same for phones, in fewer and larger pieces. */
export const LAND_PHONE = LAND_FINE ? '/data/landphone.json' : LAND_PATH;
export const LAND_COLS = Math.ceil(LAND.sizeX / LAND_CELL) + 1, LAND_ROWS = Math.ceil(LAND.sizeZ / LAND_CELL) + 1;
/** Metres above the shore, row by row from the north-west corner; flat until `setLand`. A multiple of four, as shaders like it. */
export const landHeights = new Float32Array(Math.ceil((LAND_COLS * LAND_ROWS) / 4) * 4);

/** The same land as flat triangles, for the graphics chip: two of four numbers per cell, the one towards the south first: height of the cell's north-west corner, how much it rises over one cell to the east and to the south, and where the list of level buildings in this cell starts (level.ts). One look-up tells height and slope. */
export const landPlanes = new Float32Array((LAND_COLS - 1) * (LAND_ROWS - 1) * 8);

/** public/data/rise.json, made by tools/data/rise.ts. `cm`: centimetres above the shore. */
export interface RiseFile { cell: number; cols: number; rows: number; base: number; cm: ArrayLike<number>; /** The valley of the Don, where the map has it. */ valley?: ValleyFile; /** As in land.json, when it was put together from one (joined-land.ts). */ level?: LevelBody[]; fronts?: LevelFront[] }
/**
 * public/data/land.json, made by tools/data/land.ts. Squares of `block` cells, row by row, are cut in four wherever the land inside is not flat, again and again: `split` holds a bit for
 * each square of more than one cell (1 = cut), four to a letter. `step`: heights in centimetres of the corners of what is left, row by row, each as the difference to the one before.
 */
export interface LandFile { cell: number; cols: number; rows: number; base: number; block: number; split: string; step: number[]; /** Large buildings that stand level: level.ts. */ level?: LevelBody[]; /** Houses on steep streets, which do so as well. */ fronts?: LevelFront[] }
/** Height between the corners of a grid at (u, v), counted in cells. */
export function planeAt(h: ArrayLike<number>, cols: number, rows: number, gx: number, gz: number): number {
  const i = Math.min(Math.floor(gx), cols - 2), j = Math.min(Math.floor(gz), rows - 2), u = gx - i, v = gz - j, o = j * cols + i, a = h[o]!, d = h[o + cols + 1]!, m = u > v ? h[o + 1]! : h[o + cols]!;
  return u > v ? a + (m - a) * u + (d - m) * v : a + (m - a) * v + (d - m) * u;
}
/** All heights of a land.json, metres. Large squares first: what stands on the edge of one lies on its plane, so no gap opens beside smaller ones. */
export function joinSquares(f: LandFile): Float64Array {
  const n = f.cols, h = new Float64Array(n * f.rows), used = new Uint8Array(h.length), leaves: [number, number, number][] = []; let bit = 0;
  const read = (i: number, j: number, s: number): void => {
    if (s > 1) { const q = parseInt(f.split[bit >> 2]!, 16) >> (3 - (bit & 3)); bit++; if (q & 1) { const m = s / 2; read(i, j, m); read(i + m, j, m); read(i, j + m, m); read(i + m, j + m, m); return; } }
    leaves.push([i, j, s]); for (const [a, b] of [[0, 0], [s, 0], [0, s], [s, s]] as const) used[(j + b) * n + i + a] = 1;
  };
  for (let j = 0; j < f.rows - 1; j += f.block) for (let i = 0; i < n - 1; i += f.block) read(i, j, f.block);
  for (let o = 0, k = 0, y = 0; o < h.length; o++) if (used[o]) { y += f.step[k++]!; h[o] = y / 100; }
  leaves.sort((a, b) => b[2] - a[2]); for (const [i0, j0, s] of leaves) if (s > 1) { const c = [h[j0 * n + i0]!, h[j0 * n + i0 + s]!, h[(j0 + s) * n + i0]!, h[(j0 + s) * n + i0 + s]!]; for (let v = 0; v <= s; v++) for (let u = 0; u <= s; u++) h[(j0 + v) * n + i0 + u] = planeAt(c, 2, 2, u / s, v / s); }
  return h;
}
export function setLand(file: RiseFile | LandFile | null): void {
  landHeights.fill(0); landPlanes.fill(0); layLevel([], LAND_CELL, LAND_COLS - 1, LAND_ROWS - 1); steepest = 0; base = null; if (VALLEY) setValley((file && 'valley' in file && file.valley) || null); if (!file) return;
  if (file.cell !== LAND_CELL || file.cols !== LAND_COLS || file.rows !== LAND_ROWS) { console.warn('the heights of the land belong to another map: it stays flat'); return; }
  base = file.base; if ('split' in file) landHeights.set(joinSquares(file)); else for (let i = 0; i < file.cm.length; i++) landHeights[i] = file.cm[i]! / 100;
  const named = layLevel([...(file.level ?? []), ...(file.fronts ?? []).map(frontBody)], LAND_CELL, LAND_COLS - 1, LAND_ROWS - 1);
  const P = landPlanes; let most = 0;
  for (let j = 0, o = 0; j < LAND_ROWS - 1; j++) for (let i = 0; i < LAND_COLS - 1; i++, o += 8) {
    const k = j * LAND_COLS + i, a = landHeights[k]!, e = landHeights[k + 1]!, s = landHeights[k + LAND_COLS]!, d = landHeights[k + LAND_COLS + 1]!, x = d - s, z = s - a, u = e - a, v = d - e; P[o] = P[o + 4] = a; P[o + 1] = x; P[o + 2] = z; P[o + 5] = u; P[o + 6] = v; P[o + 3] = P[o + 7] = named[o >> 3]!;
    const m = Math.max(u * u + v * v, x * x + z * z); if (m > most) most = m;
  }
  findBends(); findWide(); seenX = NaN; steepest = Math.sqrt(most) / LAND_CELL;
}
/** The land as it lies now, for another thread. */
export const landNow = (): RiseFile => ({ cell: LAND_CELL, cols: LAND_COLS, rows: LAND_ROWS, base: base ?? 0, cm: landHeights.slice(0, LAND_COLS * LAND_ROWS).map((h) => h * 100), ...(VALLEY ? { valley: valleyNow() ?? undefined } : {}) });
let steepest = 0, base: number | null = null;
/** Metres above the sea of height 0 of the land, or null as long as there is none. */
export const landBase = (): number | null => base;
/** The steepest slope anywhere, metres per metre: two places that lie d metres apart differ by no more than d times this. */
export const landSlope = (): number => steepest;
/** Lowest, highest and steepest of squares of 80 m, for `slopeFrom`. */
const WIDE = 4, WC = Math.ceil((LAND_COLS - 1) / WIDE), WR = Math.ceil((LAND_ROWS - 1) / WIDE), wide = LAND_GRID ? new Float32Array(WC * WR * 3) : null;
function findWide(): void {
  if (!wide) return; for (let q = 0, o = 0; q < WR; q++) for (let p = 0; p < WC; p++, o += 3) {
    let lo = Infinity, hi = -Infinity, st = 0; for (let j = q * WIDE; j <= Math.min((q + 1) * WIDE, LAND_ROWS - 1); j++) for (let i = p * WIDE; i <= Math.min((p + 1) * WIDE, LAND_COLS - 1); i++) { const h = landHeights[j * LAND_COLS + i]!; lo = Math.min(lo, h); hi = Math.max(hi, h); if (i < (p + 1) * WIDE && j < (q + 1) * WIDE && i < LAND_COLS - 1 && j < LAND_ROWS - 1) { const c = (j * (LAND_COLS - 1) + i) * 8; st = Math.max(st, Math.hypot(landPlanes[c + 1]!, landPlanes[c + 2]!), Math.hypot(landPlanes[c + 5]!, landPlanes[c + 6]!)); } }
    wide[o] = lo; wide[o + 1] = hi; wide[o + 2] = st / LAND_CELL;
  }
}
let seenX = NaN, seenZ = NaN, seen = 0;
/** The same as seen from one place: no place lies further above or below it than its distance times this. One steep street does not count for the whole city. */
export function slopeFrom(x: number, z: number): number {
  if (!wide) return steepest; if (Math.abs(x - seenX) < 2 && Math.abs(z - seenZ) < 2) return seen; seenX = x; seenZ = z;
  const here = riseAt(x, z), size = LAND_CELL * WIDE, u = (Math.min(Math.max(x, LAND.minX), LAND.maxX) - LAND.minX) / size, v = (Math.min(Math.max(z, LAND.minZ), LAND.maxZ) - LAND.minZ) / size, p0 = Math.min(WC - 1, Math.floor(u)), q0 = Math.min(WR - 1, Math.floor(v)); let s = 0;
  for (let q = 0, o = 0; q < WR; q++) for (let p = 0; p < WC; p++, o += 3) { const near = Math.abs(p - p0) < 2 && Math.abs(q - q0) < 2, d = Math.hypot(Math.max(0, p - u, u - p - 1), Math.max(0, q - v, v - q - 1)) * size - 3; s = Math.max(s, near ? wide[o + 2]! : (Math.max(wide[o + 1]! - here, here - wide[o]!) + 0.3) / d); }
  return (seen = Math.max(s, levelSlope(x, z, here)));
}

/** Height of the land at a place. The same as `rise` in render/frame.ts; beyond the grid the heights of its edge go on. */
export function riseAt(x: number, z: number): number {
  const gx = Math.min(Math.max((x - LAND.minX) / LAND_CELL, 0), LAND_COLS - 1), gz = Math.min(Math.max((z - LAND.minZ) / LAND_CELL, 0), LAND_ROWS - 1), i = Math.min(Math.floor(gx), LAND_COLS - 2), j = Math.min(Math.floor(gz), LAND_ROWS - 2);
  const u = gx - i, v = gz - j, o = j * LAND_COLS + i, a = landHeights[o]!, d = landHeights[o + LAND_COLS + 1]!, m = u > v ? landHeights[o + 1]! : landHeights[o + LAND_COLS]!;
  return u > v ? a + (m - a) * u + (d - m) * v : a + (m - a) * v + (d - m) * u;
}

/** What a place y metres above the street is lifted by: the height of the land, or of a large building that stands level. The same as `raised` in render/frame.ts. */
export const liftAt = (x: number, y: number, z: number): number => levelled(x, y, z, riseAt(x, z));

/** The three families of lines along which the slope changes: across, along, and the diagonals. */
const LINES = [(x: number, _z: number) => x, (_x: number, z: number) => z, (x: number, z: number) => x - z] as const, LAST = [LAND_COLS - 1, LAND_ROWS - 1, 0] as const, NEAR = 2e-4;

/** First and last line of a family strictly between two values, inside the grid. */
const span = (f: number, lo: number, hi: number): [number, number] => { const k0 = Math.ceil(lo + NEAR), k1 = Math.floor(hi - NEAR); return f < 2 ? [Math.max(0, k0), Math.min(LAST[f]!, k1)] : [Math.max(1 - LAND_ROWS, k0), Math.min(LAND_COLS - 1, k1)]; };

/**
 * How much the land bends along each piece of each line, of the fine grid: metres that it is off one cell behind the line if it went on as before. Most lines lie in the middle of flat squares.
 * One list per family, row by row like the heights, with a cell more before the first: beyond the grid the heights of its edge go on, so its edge is a bend too.
 */
const BW = LAND_COLS + 1, bends = LAND_GRID ? [0, 1, 2].map(() => new Float32Array(BW * (LAND_ROWS + 1))) : null;
function findBends(): void {
  if (!bends) return; const h = landHeights, [A, B, C] = bends as [Float32Array, Float32Array, Float32Array], row = (j: number): number => Math.min(Math.max(j, 0), LAND_ROWS - 1) * LAND_COLS, last = LAND_COLS - 1;
  for (let j = -1, o = 0; j < LAND_ROWS; j++) for (let i = -1, up = row(j - 1), at = row(j), on = row(j + 1); i < LAND_COLS; i++, o++) { const p = i < 0 ? 0 : i > last ? last : i, q = i + 1 > last ? last : i + 1, a = h[at + p]!, d = h[on + q]!, e = h[at + q]!, s = h[on + p]!; A[o] = Math.abs(a + s - h[at + (i < 1 ? 0 : p === i ? i - 1 : last)]! - d); B[o] = Math.abs(a + e - h[up + p]! - d); C[o] = Math.abs(a + d - e - s); }
}
/** How far off the land a triangle may lie, metres, or a function that says so for its three corners: Infinity leaves it whole, for what has a height of its own in the world. */
export type Slack = number | ((a: number, b: number, c: number) => number);
/** A surface may lie so far off the land, metres, unless the caller allows more. Yards, lots and kerbs lie only 2 to 3 mm above the pavement: with 4 mm it shows through them at one place in 160. */
const OFF = 0.002;
/** Which bend counts between two places on line k of a family: the greatest on the way. `m` runs along the line, in cells: z, or x for the lines along x and the diagonals. */
function bendOn(f: number, k: number, m0: number, m1: number): number {
  const b = bends![f]!, lo = Math.floor(Math.min(m0, m1) - NEAR), hi = Math.floor(Math.max(m0, m1) + NEAR); let most = 0;
  for (let m = lo; m <= hi; m++) { const i = f === 0 ? k : m, j = f === 0 ? m : f === 1 ? k : m - k, v = b[(Math.min(Math.max(j, -1), LAND_ROWS - 1) + 1) * BW + Math.min(Math.max(i, -1), LAND_COLS - 1) + 1]!; if (v > most) most = v; } return most;
}
/** Can the land below a triangle, in cells, bend so far that it has to be cut? Asks for the greatest bend below its box at the worst place, which settles most triangles without taking them apart. */
function worth(x0: number, z0: number, x1: number, z1: number, x2: number, z2: number, may: number): boolean {
  const X0 = Math.min(x0, x1, x2), X1 = Math.max(x0, x1, x2), Z0 = Math.min(z0, z1, z2), Z1 = Math.max(z0, z1, z2), d0 = x0 - z0, d1 = x1 - z1, d2 = x2 - z2, D0 = Math.min(d0, d1, d2), D1 = Math.max(d0, d1, d2);
  for (let k = Math.ceil(X0 + NEAR), n = Math.floor(X1 - NEAR), w = (X1 - X0) / 4; k <= n; k++) if (bendOn(0, k, Z0, Z1) * w >= may) return true;
  for (let k = Math.ceil(Z0 + NEAR), n = Math.floor(Z1 - NEAR), w = (Z1 - Z0) / 4; k <= n; k++) if (bendOn(1, k, X0, X1) * w >= may) return true;
  for (let k = Math.ceil(D0 + NEAR), n = Math.floor(D1 - NEAR), w = (D1 - D0) / 4; k <= n; k++) if (bendOn(2, k, X0, X1) * w >= may) return true; return false;
}
/** How far the land is off a straight line that reaches p cells to one side of a bend and q to the other. */
const sag = (bend: number, p: number, q: number): number => (bend * p * q) / (p + q || 1);

/**
 * Cuts triangles where the slope of the land changes. `at` says where each of the first `n` vertices lies in the world, `mix` makes a new vertex between two others and
 * returns its number, `whole` names vertices of triangles that must not be cut, `still` triangles that have a height of their own in the world. Returns the new list of indices, or null if there was nothing to cut. Two triangles that
 * share an edge get the same new corners on it.
 */
const cutAlong = (...a: Parameters<typeof cuttingAlong>): Uint32Array | null => atOnce(cuttingAlong(...a));
function* cuttingAlong(n: number, idx: ArrayLike<number>, at: (i: number, o: [number, number]) => void, mix: (a: number, b: number, t: number) => number, whole?: (i: number) => boolean, slack: Slack = OFF, still?: (a: number, b: number, c: number) => boolean): Generator<void, Uint32Array | null> {
  const P: [number, number] = [0, 0], G: Float64Array = new Float64Array(n * 2), more: number[] = [], made = [new Map<number, number>(), new Map<number, number>(), new Map<number, number>()];
  for (let i = 0; i < n; i++) { at(i, P); G[i * 2] = (P[0] - LAND.minX) / LAND_CELL; G[i * 2 + 1] = (P[1] - LAND.minZ) / LAND_CELL; }
  const value = (i: number, f: number): number => { const x = i < n ? G[i * 2]! : more[(i - n) * 2]!, z = i < n ? G[i * 2 + 1]! : more[(i - n) * 2 + 1]!; return f === 0 ? x : f === 1 ? z : x - z; };
  const crossed = (a: number, b: number, c: number): boolean => Math.ceil((a < b ? (a < c ? a : c) : b < c ? b : c) + NEAR) <= Math.floor((a > b ? (a > c ? a : c) : b > c ? b : c) - NEAR);
  const cuts: { t: number; into: number[] }[] = []; yield;
  for (let t = 0; t < idx.length; t += 3) {
    if (t % 3072 === 3069) yield;
    const i0 = idx[t]!, i1 = idx[t + 1]!, i2 = idx[t + 2]!, x0 = G[i0 * 2]!, z0 = G[i0 * 2 + 1]!, x1 = G[i1 * 2]!, z1 = G[i1 * 2 + 1]!, x2 = G[i2 * 2]!, z2 = G[i2 * 2 + 1]!;
    if (!(crossed(x0, x1, x2) || crossed(z0, z1, z2) || crossed(x0 - z0, x1 - z1, x2 - z2)) || whole?.(i0)) continue;
    const may = typeof slack === 'number' ? slack : slack(i0, i1, i2); if (may === Infinity || (bends && !worth(x0, z0, x1, z1, x2, z2, may)) || still?.(i0, i1, i2)) continue; // (the dearest question last)
    const all = [i0, i1, i2]; let polys: number[][] = [all];
    for (let f = 0; f < 3; f++) {
      const next: number[][] = [];
      for (let poly of polys) {
        const s = poly.map((i) => value(i, f)), [k0, k1] = span(f, Math.min(...s), Math.max(...s));
        for (let k = k0; k <= k1; k++) {
          if (bends) { // left whole where nothing worth seeing bends below it
            let m0 = Infinity, m1 = -Infinity, up = 0, down = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i]!, q = poly[(i + 1) % poly.length]!, a = value(p, f) - k, b = value(q, f) - k; if (a > up) up = a; if (-a > down) down = -a; if ((a < 0 && b < 0) || (a > 0 && b > 0)) continue; const g = f === 0 ? 1 : 0, u = a === b ? 0 : a / (a - b), m = value(p, g) + (value(q, g) - value(p, g)) * u; if (m < m0) m0 = m; if (m > m1) m1 = m; }
            if (!(m0 <= m1) || sag(bendOn(f, k, m0, m1), up, down) < may) continue;
          }
          const low: number[] = [], high: number[] = [], w = poly.map((i) => { const d = value(i, f) - k; return Math.abs(d) < NEAR ? 0 : d; });
          for (let i = 0; i < poly.length; i++) {
            const j = (i + 1) % poly.length, A = poly[i]!, B = poly[j]!, da = w[i]!, db = w[j]!; if (da <= 0) low.push(A); if (da >= 0) high.push(A); if (da * db >= 0) continue;
            const [p, q, dp, dq] = A < B ? [A, B, da, db] : [B, A, db, da], key = (p * 4194304 + q) * 512 + (k & 511); let m = made[f]!.get(key); // (no edge is longer than 512 cells, and no mesh has more than four million corners)
            if (m === undefined) { const u = dp / (dp - dq); m = mix(p, q, u); more.push(value(p, 0) + (value(q, 0) - value(p, 0)) * u, value(p, 1) + (value(q, 1) - value(p, 1)) * u); made[f]!.set(key, m); } low.push(m); high.push(m);
          }
          if (low.length > 2) next.push(low); poly = high;
        }
        if (poly.length > 2) next.push(poly);
      }
      polys = next;
    }
    if (polys.length === 1 && polys[0] === all) continue; const into: number[] = []; for (const p of polys) for (let i = 2; i < p.length; i++) into.push(p[0]!, p[i - 1]!, p[i]!); cuts.push({ t, into });
  }
  return spliced(idx, cuts);
}

/** A triangle on the ground in pieces between all lines of the grid: x, z of the corners of each piece, which is convex. For whatever does not follow the land and has to know its height at every place where that may bend. */
export function landPieces(tri: readonly number[], emit: (piece: number[]) => void): void {
  let polys: number[][] = [[...tri]]; const pick = [(x: number, _z: number) => x - LAND.minX, (_x: number, z: number) => z - LAND.minZ, (x: number, z: number) => x - LAND.minX - z + LAND.minZ] as const;
  for (const f of pick) {
    const next: number[][] = []; for (let p of polys) {
      let lo = Infinity, hi = -Infinity; for (let i = 0; i < p.length; i += 2) { const v = f(p[i]!, p[i + 1]!) / LAND_CELL; if (v < lo) lo = v; if (v > hi) hi = v; }
      for (let k = Math.ceil(lo + NEAR); k <= Math.floor(hi - NEAR); k++) {
        const low: number[] = [], high: number[] = [], n = p.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = p[i * 2]!, az = p[i * 2 + 1]!, bx = p[j * 2]!, bz = p[j * 2 + 1]!, a = f(ax, az) / LAND_CELL - k, b = f(bx, bz) / LAND_CELL - k; if (a <= NEAR) low.push(ax, az); if (a >= -NEAR) high.push(ax, az); if ((a > NEAR && b < -NEAR) || (a < -NEAR && b > NEAR)) { const back = ax > bx || (ax === bx && az > bz), t = back ? b / (b - a) : a / (a - b), x = back ? bx + (ax - bx) * t : ax + (bx - ax) * t, z = back ? bz + (az - bz) * t : az + (bz - az) * t; low.push(x, z); high.push(x, z); } }
        if (low.length > 5) next.push(low); p = high; if (p.length < 6) break;
      }
      if (p.length > 5) next.push(p);
    } polys = next;
  }
  for (const p of polys) emit(p);
}

/** Where a straight line on the ground crosses the lines of the grid: shares of its length, in order, without the ends. */
export function landStops(x0: number, z0: number, x1: number, z1: number): number[] {
  const out: number[] = [], a = [(x0 - LAND.minX) / LAND_CELL, (z0 - LAND.minZ) / LAND_CELL] as const, b = [(x1 - LAND.minX) / LAND_CELL, (z1 - LAND.minZ) / LAND_CELL] as const;
  if (steepest) LINES.forEach((g, f) => { const p = g(a[0], a[1]), q = g(b[0], b[1]), [k0, k1] = span(f, Math.min(p, q), Math.max(p, q)); for (let k = k0; k <= k1; k++) { const t = (k - p) / (q - p); if (bends) { const g = f === 0 ? 1 : 0, m = a[g] + (b[g] - a[g]) * t; if (sag(bendOn(f, k, m, m), Math.abs(k - p), Math.abs(q - k)) < OFF) continue; } out.push(t); } });
  return out.sort((p, q) => p - q);
}

/** For plain lists of vertices: `stride` numbers each, the first three are the place in the world. */
export const cutToLand = (v: Float32Array, stride: number, idx: Uint32Array, slack: Slack = OFF): Cut => atOnce(cuttingToLand(v, stride, idx, slack));
interface Cut { v: Float32Array; idx: Uint32Array }
/** The same bit by bit, for the page. */
export function* cuttingToLand(v: Float32Array, stride: number, idx: Uint32Array, slack: Slack = OFF): Generator<void, Cut> {
  if (!steepest) return { v, idx }; const more: number[] = [], n = v.length / stride, get = (i: number, k: number): number => (i < n ? v[i * stride + k]! : more[(i - n) * stride + k]!);
  const mix = (a: number, b: number, t: number): number => { const m = n + more.length / stride; for (let k = 0; k < stride; k++) { const p = get(a, k), q = get(b, k); more.push(p + (q - p) * t); } return m; };
  const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], p = (i: number, o: number[]): number[] => { o[0] = get(i, 0); o[1] = get(i, 1); o[2] = get(i, 2); return o; }, still = (a: number, b: number, c: number): boolean => standsLevel(p(a, A), p(b, B), p(c, C));
  // (first where houses begin to stand level: what lies over that needs no other cut)
  const first = cutRungs(riseAt, idx, (i, o) => { o[0] = get(i, 0); o[1] = get(i, 1); o[2] = get(i, 2); }, (i) => get(i, 1), mix) ?? idx; yield;
  const cut = (yield* cuttingAlong(n + more.length / stride, first, (i, o) => { o[0] = get(i, 0); o[1] = get(i, 2); }, mix, undefined, slack, still)) ?? (first === idx ? null : first);
  if (!cut) return { v, idx }; const all = new Float32Array(v.length + more.length); all.set(v); all.set(more, v.length); return { v: all, idx: new Uint32Array(cut) };
}

/** For a model that stands at (x, z), turned by `yaw`: changes it in place. Its moving parts stay whole. */
export function cutModelToLand(g: Geo, x: number, z: number, yaw: number): void {
  if (!steepest) return; const c = Math.cos(yaw), s = Math.sin(yaw), between = (q: ArrayLike<number>, a: number, b: number, t: number): number => q[a]! + (q[b]! - q[a]!) * t;
  const place = (i: number, o: number[], k: 1 | 2): void => { const px = g.pos[i * 3]!, pz = g.pos[i * 3 + 2]!; o[0] = x + c * px + s * pz; o[k] = z - s * px + c * pz; }, mix = (a: number, b: number, t: number): number => {
    const p = [0, 1, 2].map((k) => between(g.pos, a * 3 + k, b * 3 + k, t)) as [number, number, number], n = [0, 1, 2].map((k) => between(g.nrm, a * 3 + k, b * 3 + k, t)), l = Math.hypot(n[0]!, n[1]!, n[2]!);
    return g.use(g.mat[a]!).v(p, [0, 1, 2].map((k) => (l > 1e-3 ? n[k]! / l : g.nrm[a * 3 + k]!)) as [number, number, number], between(g.uv, a * 2, b * 2, t), between(g.uv, a * 2 + 1, b * 2 + 1, t));
  }, whole = (i: number): boolean => !!g.part[i];
  const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], spot = (i: number, o: number[]): number[] => { o[1] = g.pos[i * 3 + 1]!; place(i, o, 2); return o; }, still = (a: number, b: number, c: number): boolean => standsLevel(spot(a, A), spot(b, B), spot(c, C));
  let far = 0; for (let i = 0; i < g.pos.length; i += 3) { const d = g.pos[i]! ** 2 + g.pos[i + 2]! ** 2; if (d > far) far = d; }
  const near = levelNear(x, z, Math.sqrt(far)); if (near) { const cut = cutRungs(riseAt, g.idx, (i, o) => { place(i, o, 2); o[1] = g.pos[i * 3 + 1]!; }, (i) => g.pos[i * 3 + 1]!, mix, whole); if (cut) g.idx = cut; }
  const bent = cutAlong(g.vertexCount, g.idx, (i, o) => place(i, o, 1), mix, whole, OFF, near ? still : undefined); if (bent) g.idx = bent;
}
