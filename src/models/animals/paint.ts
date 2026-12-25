/** Brushes for coats: noise, hairs and feathers. Used by tools/nature/coats.ts only; the browser loads the finished pictures. */
import type { Rgba } from './flesh.ts';

const hash = (x: number, y: number, k = 0): number => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(k | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Smooth noise 0..1, one bump per unit. */
export function noise(x: number, y: number, k = 0): number { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash(i, j, k) * (1 - u) + hash(i + 1, j, k) * u) * (1 - v) + (hash(i, j + 1, k) * (1 - u) + hash(i + 1, j + 1, k) * u) * v; }
export const cloudy = (x: number, y: number, k = 0): number => noise(x, y, k) * 0.55 + noise(x * 2.1 + 7, y * 2.1, k) * 0.28 + noise(x * 4.3, y * 4.3 + 3, k) * 0.17;
/** Lighter or darker: 1 leaves a colour as it is. */
export const shade = (c: Rgba, f: number): Rgba => [c[0] * f, c[1] * f, c[2] * f, c[3]];
/** Short strokes side by side, each column shifted against the next, so that nothing lines up like the grain of wood. */
function strokes(l: number, r: number, long: number, wide: number, k: number): number {
  const j = r / wide, j0 = Math.floor(j), g = j - j0, v = g * g * (3 - 2 * g), at = (q: number): number => { const i = l / long + hash(q, 91, k) * 7, i0 = Math.floor(i), f = i - i0, u = f * f * (3 - 2 * f); return hash(i0, q, k) * (1 - u) + hash(i0 + 1, q, k) * u; }; return at(j0) * (1 - v) + at(j0 + 1) * v;
}
/** Hairs lying along `l` (metres along and around the body): -1..1. `fine` 1 for a squirrel, less for longer hair. */
export const hairs = (l: number, r: number, fine = 1, k = 0): number => { const s = r + ((noise(l * 45 * fine, r * 70 * fine, k + 5) - 0.5) * 0.006) / fine; return (strokes(l, s, 0.0058 / fine, 0.0022 / fine, k) - 0.5) * 0.8 + (strokes(l, s, 0.0036 / fine, 0.0014 / fine, k + 1) - 0.5) * 1.0; };
/** Feathers in rows like tiles, `size` metres long: which one it is (0..1), how far down it (0 quill … 1 edge) and how close to its rim (1 = on it). */
export function feather(l: number, r: number, size: number, wide = 1, k = 0): { id: number; down: number; rim: number; mid: number } {
  const best = { id: 0, down: 0, rim: 0, mid: 0 }, step = size * 0.5, row0 = Math.floor(l / step), w = size * wide;
  for (let q = -1; q <= 0; q++) { // the row nearer the head lies on top
    const row = row0 + q, off = (row & 1) * 0.5, col = Math.floor(r / w + off), x = (r - (col + 0.5 - off) * w) / (w * 0.5), y = (l - row * step) / size, edge = y > 0.5 ? Math.hypot(x, (y - 0.5) / 0.5) : 0;
    if (edge <= 1 || q === 0) { best.id = hash(row, col, k); best.down = y; best.rim = edge; best.mid = Math.abs(x); break; }
  }
  return best;
}
