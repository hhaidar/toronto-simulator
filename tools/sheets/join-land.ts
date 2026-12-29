/**
 * The lie of the land of the joined map: public/data/city/land.json.
 *
 *   SHEET=city bun tools/sheets/join-land.ts        after tools/sheets/join.ts
 *
 * South of the seam it is that of downtown, square by square, with all buildings that stand level there. North of it the City's building models say how high the ground at the foot of each house
 * lies (3D Massing 2026, `baseelev`, Open Government Licence – Toronto): one height for every few hundred square metres, some thirty thousand in all. A height of the grid is that of a plane laid
 * through those around it, from which cellars, ramps and mistakes drop out. Where nobody builds, in the parks, the older and coarser land of the northern map helps out (its rise.json, laser scans).
 */
import { join } from 'node:path';
import { LAND } from '../../src/shared/land-box.ts';
import { joinSquares, LAND_CELL as CELL, LAND_COLS as NX, LAND_ROWS as NZ, type LandFile, planeAt, type RiseFile } from '../../src/shared/rise.ts';
import { SHEET, SHEETS } from '../../src/shared/sheets.ts';
import { north } from '../../src/shared/northern.ts';
import { baseElevations, models2026 } from '../data/buildings-source.ts';

if (SHEET.id !== 'city') throw new Error('run it with SHEET=city');
const DATA = join(import.meta.dir, '../../public/data'), was = (await Bun.file(join(DATA, 'land.json')).json()) as LandFile, coarse = (await Bun.file(join(DATA, 'queenspark/rise.json')).json()) as RiseFile;
const down = joinSquares(was), BLOCK = was.block, N = NX * NZ, more = NZ - was.rows, SEAM = SHEETS.downtown.minZ; if (was.cols !== NX || more % BLOCK || was.cell !== CELL) throw new Error('the grids do not fit onto each other');
/** Reach of a plane, metres; what a square may be off where it is made flat; from the seam to the north the land goes over from downtown's heights to these within so many metres; the steepest that is let through. */
const REACH = 65, TOL = 0.22, OVER = 160, STEEP = 0.075, FAR = REACH * 2.6;

// ---- what is known: x, z, height above the sea, weight
const known: [number, number, number, number][] = [], foot = baseElevations(); for (const m of models2026(200)) { const base = foot.get(m.key) ?? NaN; let x = 0, z = 0, n = 0; for (const f of m.faces) for (const r of f.rings.slice(0, 1)) for (let i = 0; i < r.length; i += 2) { x += r[i]!; z += r[i + 1]!; n++; } if (n && base > 60) known.push([x / n, z / n, base, 1]); }
/** The two sources count from the same zero, or nearly: checked against downtown's land, which comes from laser scans. */
const downAt = (x: number, z: number): number => planeAt(down, NX, was.rows, Math.min(Math.max((x - LAND.minX) / CELL, 0), NX - 1), Math.min(Math.max((z - SHEETS.downtown.minZ + 160) / CELL, 0), was.rows - 1)) + was.base;
const mid = (l: number[]): number => l.sort((a, b) => a - b)[l.length >> 1]!, off = known.filter((q) => q[1] > SEAM && q[1] < SEAM + 700 && q[0] > SHEET.minX && q[0] < SHEET.maxX).map((q) => q[2] - downAt(q[0], q[1])), shift = mid(off.slice()), spread = mid(off.map((v) => Math.abs(v - shift)));
console.log(`${known.length} houses with the height of their ground; beside downtown's land they lie ${shift.toFixed(2)} m higher, half of them within ${spread.toFixed(2)} m of that`); for (const q of known) q[2] -= shift;
const Q = SHEETS.queenspark; { const at = (i: number, j: number): number => coarse.cm[j * coarse.cols + i]! / 100 + coarse.base; const lifts: number[] = [], add: typeof known = []; for (let j = 0; j < (coarse.rows - 1) * 4; j++) for (let i = 0; i < (coarse.cols - 1) * 4; i++) { const u = i / 4, v = j / 4, h = planeAt(Array.from({ length: 4 }, (_, k) => at(Math.floor(u) + (k & 1), Math.floor(v) + (k >> 1))), 2, 2, u % 1, v % 1), [x, z] = north(Q.minX + u * coarse.cell, Q.minZ + v * coarse.cell); add.push([x, z, h, 0.12]); lifts.push(h); } known.push(...add); console.log(`${lifts.length} heights of the older land, ${Math.min(...lifts).toFixed(0)} to ${Math.max(...lifts).toFixed(0)} m`); }

// ---- planes through it, every 40 m
const G = 80, cells = new Map<number, typeof known>(), key = (a: number, b: number): number => a * 4096 + b; for (const q of known) { const k = key(Math.floor((q[0] + 9000) / G), Math.floor((q[1] + 9000) / G)); (cells.get(k) ?? cells.set(k, []).get(k)!).push(q); }
function plane(x: number, z: number): number {
  const p: number[][] = [], a0 = Math.floor((x + 9000 - FAR) / G), a1 = Math.floor((x + 9000 + FAR) / G), b0 = Math.floor((z + 9000 - FAR) / G), b1 = Math.floor((z + 9000 + FAR) / G);
  for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (const q of cells.get(key(a, b)) ?? []) { const dx = q[0] - x, dz = q[1] - z, d = dx * dx + dz * dz; if (d < FAR * FAR) p.push([dx / 100, dz / 100, q[2], q[3] * Math.exp(-d / (2 * REACH * REACH))]); }
  if (p.length < 8) return NaN; let [c, sx, sz] = [mid(p.map((q) => q[2]!)), 0, 0];
  for (let round = 0; round < 10; round++) {
    const A = [[0.01, 0, 0, 0.01 * c], [0, 0.6, 0, 0], [0, 0, 0.6, 0]]; for (const [a, b, h, w0] of p as [number, number, number, number][]) { const o = h - c - sx * a - sz * b, w = w0 / (1 + (o / (round < 4 ? 2.5 : 0.9)) ** 2) ** 2, row = [1, a, b, h]; for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) A[i]![k]! += w * row[i]! * row[k]!; }
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) if (k !== i) { const f = A[k]![i]! / A[i]![i]!; for (let q = i; q < 4; q++) A[k]![q]! -= f * A[i]![q]!; } [c, sx, sz] = [A[0]![3]! / A[0]![0]!, A[1]![3]! / A[1]![1]!, A[2]![3]! / A[2]![2]!];
  } return c;
}
const row0 = Math.round((SEAM - LAND.minZ) / CELL), h = new Float64Array(N); for (let o = 0; o < down.length; o++) h[o + more * NX] = down[o]!;
const cols = Math.ceil((NX - 1) / 2) + 1, rows = Math.ceil(row0 / 2) + 1, wide = new Float64Array(cols * rows); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) wide[j * cols + i] = plane(LAND.minX + i * 2 * CELL, LAND.minZ + j * 2 * CELL);
for (let again = true; again; ) { again = false; const old = wide.slice(); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (Number.isNaN(old[j * cols + i]!)) { let s = 0, n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const p = i + a, q = j + b, v = p >= 0 && q >= 0 && p < cols && q < rows ? old[q * cols + p]! : NaN; if (!Number.isNaN(v)) { s += v; n++; } } if (n) { wide[j * cols + i] = s / n; again = true; } } }
let jump = 0; for (let j = 0; j < row0; j++) for (let i = 0; i < NX; i++) { const u = i / 2, v = j / 2, a = Math.min(cols - 2, Math.floor(u)), b = Math.min(rows - 2, Math.floor(v)), fu = u - a, fv = v - b, W = (p: number, q: number): number => wide[q * cols + p]!, y = (W(a, b) * (1 - fu) + W(a + 1, b) * fu) * (1 - fv) + (W(a, b + 1) * (1 - fu) + W(a + 1, b + 1) * fu) * fv - was.base; const t = Math.min(1, ((row0 - j) * CELL) / OVER), s = t * t * (3 - 2 * t), o = j * NX + i, own = j >= more ? h[o]! : h[more * NX + i]!; if (j === row0 - 1) jump = Math.max(jump, Math.abs(y - h[row0 * NX + i]!)); h[o] = own + (y - own) * s; }
for (let round = 0, moved = 1; round < 200 && moved > 1e-3; round++) { moved = 0; for (let j = 0; j < row0; j++) for (let i = 0; i < NX; i++) { let top = Infinity; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if ((a || b) && p >= 0 && q >= 0 && p < NX) top = Math.min(top, h[q * NX + p]! + STEEP * CELL * Math.hypot(a, b)); } const o = j * NX + i; if (h[o]! > top) { moved = Math.max(moved, h[o]! - top); h[o] = top; } } }

// ---- in squares: downtown's as they were, the others cut where they bend
const cm = Int32Array.from(h, (v) => Math.round(v * 100)), split: string[] = [], used = new Uint8Array(N), sizes = new Map<number, number>(); let bit = 0;
const leaf = (i: number, j: number, s: number): void => { sizes.set(s, (sizes.get(s) ?? 0) + 1); for (const [a, b] of [[0, 0], [s, 0], [0, s], [s, s]] as const) used[(j + b) * NX + i + a] = 1; };
const cut = (i: number, j: number, s: number): void => {
  let worst = 0; if (s > 1) { const c = [cm[j * NX + i]!, cm[j * NX + i + s]!, cm[(j + s) * NX + i]!, cm[(j + s) * NX + i + s]!]; for (let v = 0; v <= s; v++) for (let u = 0; u <= s; u++) worst = Math.max(worst, Math.abs(h[(j + v) * NX + i + u]! - planeAt(c, 2, 2, u / s, v / s) / 100)); }
  if (s === 1 || worst < TOL) { if (s > 1) split.push('0'); leaf(i, j, s); return; } split.push('1'); const m = s / 2; cut(i, j, m); cut(i + m, j, m); cut(i, j + m, m); cut(i + m, j + m, m);
};
const copy = (i: number, j: number, s: number, keep: boolean): void => { if (s > 1) { const q = (parseInt(was.split[bit >> 2]!, 16) >> (3 - (bit & 3))) & 1; bit++; if (keep) split.push(String(q)); if (q) { const m = s / 2; copy(i, j, m, keep); copy(i + m, j, m, keep); copy(i, j + m, m, keep); copy(i + m, j + m, m, keep); return; } } if (keep) leaf(i, j, s); };
for (let j = 0; j < row0; j += BLOCK) for (let i = 0; i < NX - 1; i += BLOCK) cut(i, j, BLOCK); for (let j = more; j < NZ - 1; j += BLOCK) for (let i = 0; i < NX - 1; i += BLOCK) copy(i, j, BLOCK, j >= row0);
const step: number[] = []; let last = 0; for (let o = 0; o < N; o++) if (used[o]) { step.push(cm[o]! - last); last = cm[o]!; } let bits = split.join(''); while (bits.length % 4) bits += '0';
const file: LandFile = { cell: CELL, cols: NX, rows: NZ, base: was.base, block: BLOCK, split: (bits.match(/..../g) ?? []).map((q) => parseInt(q, 2).toString(16)).join(''), step, ...(was.level ? { level: was.level } : {}), ...(was.fronts ? { fronts: was.fronts } : {}) };
await Bun.write(join(DATA, 'city/land.json'), JSON.stringify(file));

// ---- does it fit?
const now = joinSquares(file); let south = 0, steepest = 0; for (let j = row0; j < NZ; j++) for (let i = 0; i < NX; i++) south = Math.max(south, Math.abs(now[j * NX + i]! - down[(j - more) * NX + i]!)); for (let j = 0; j < row0; j++) for (let i = 0; i < NX - 1; i++) steepest = Math.max(steepest, Math.abs(now[j * NX + i]! - now[j * NX + i + 1]!) / CELL, Math.abs(now[j * NX + i]! - now[(j + 1) * NX + i]!) / CELL);
const errs = known.filter((q) => q[3] === 1 && q[1] < SEAM && q[1] > SHEET.minZ && q[0] > SHEET.minX && q[0] < SHEET.maxX).map((q) => Math.abs(planeAt(now, NX, NZ, (q[0] - LAND.minX) / CELL, (q[1] - LAND.minZ) / CELL) + was.base - q[2]));
console.log(`south of the seam nothing is off by more than ${south.toFixed(3)} m; at the seam the two sources differ by up to ${jump.toFixed(2)} m; steepest in the north ${(steepest * 100).toFixed(1)} %`);
console.log(`${errs.length} houses in the north: ${[0.3, 0.5, 1, 2].map((m) => `${((errs.filter((e) => e < m).length / errs.length) * 100).toFixed(0)} % within ${m}`).join(', ')} m; squares: ${[...sizes].sort((a, b) => b[0] - a[0]).map(([s, n]) => `${n} of ${s * CELL} m`).join(', ')}`);
if (process.argv.includes('--show')) for (let j = 0; j < NZ; j += 8) console.log(String(LAND.minZ + j * CELL).padStart(6), Array.from({ length: Math.ceil(NX / 12) }, (_, i) => (now[j * NX + i * 12]! + was.base).toFixed(0).padStart(4)).join(''));
