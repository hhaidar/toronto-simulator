/**
 * Words and pictograms on bins and carts, drawn as strokes and outlines in the local XY plane facing +Z. The lettering is narrow and upright and has
 * small letters, which lettering.ts lacks. All of it is our own drawing: no crest of the City and no name of a company.
 */
import type { V2 } from '../../core/geo.ts';
import type { Kit } from './kit.ts';

const TAU = Math.PI * 2;
/** How far on the next letter starts, then its strokes "x,y x,y …|…": a capital is 6 high, an x is 4. A path that ends where it begins is closed. */
const LETTERS: Record<string, [number, string]> = {
  A: [4.8, '0,0 1.7,6 3.4,0|0.6,2 2.8,2'], B: [4.7, '0,0 0,6 2.1,6 2.9,5.3 2.9,4 2.1,3.2 0,3.2|2.1,3.2 3.1,2.4 3.1,0.8 2.2,0 0,0'], C: [4.5, '3,4.7 2.2,6 0.8,6 0,5 0,1 0.8,0 2.2,0 3,1.3'], D: [4.6, '0,0 0,6 2,6 3,5 3,1 2,0 0,0'], E: [4.2, '2.8,6 0,6 0,0 2.8,0|0,3.1 2.4,3.1'],
  G: [4.7, '3,4.7 2.2,6 0.8,6 0,5 0,1 0.8,0 2.2,0 3,0.9 3,2.8 1.7,2.8'], I: [1.6, '0,0 0,6'], L: [4.1, '0,6 0,0 2.8,0'], M: [5.6, '0,0 0,6 2,1.8 4,6 4,0'], N: [4.8, '0,0 0,6 3.2,0 3.2,6'], O: [4.7, '0.8,0 0,1 0,5 0.8,6 2.3,6 3.1,5 3.1,1 2.3,0 0.8,0'],
  P: [4.4, '0,0 0,6 2.1,6 3,5.2 3,3.7 2.1,2.9 0,2.9'], R: [4.7, '0,0 0,6 2.1,6 3,5.2 3,3.9 2.1,3.1 0,3.1|1.6,3.1 3.2,0'], S: [4.4, '2.9,4.8 2.1,6 0.8,6 0.1,5.1 0.3,3.9 2.6,2.4 2.9,1.1 2.1,0 0.7,0 0,1.1'], T: [4.1, '-0.2,6 3,6|1.4,6 1.4,0'], U: [4.7, '0,6 0,1 0.8,0 2.2,0 3,1 3,6'],
  V: [4.6, '0,6 1.6,0 3.2,6'], W: [6, '0,6 1.1,0 2.2,5 3.3,0 4.4,6'], Y: [4.5, '0,6 1.6,2.8 3.2,6|1.6,2.8 1.6,0'],
  a: [4.1, '0.2,3.2 0.9,4 2,4 2.7,3.2 2.7,0|2.7,2.4 0.8,2.2 0,1.4 0,0.7 0.7,0 1.7,0 2.7,1'], c: [3.9, '2.7,3 2,4 0.8,4 0,3.1 0,0.9 0.8,0 2,0 2.7,1'], d: [4.3, '2.8,6 2.8,0|2.8,0.9 2,0 0.8,0 0,0.9 0,3.1 0.8,4 2,4 2.8,3.1'], e: [4.2, '0.1,2.1 2.9,2.1 2.9,3 2.1,4 0.8,4 0,3.1 0,0.9 0.8,0 2.2,0 2.9,0.8'],
  f: [2.9, '0.8,0 0.8,5 1.4,6 2.3,6|-0.1,4 2.1,4'], g: [4.3, '2.8,0.9 2,0 0.8,0 0,0.9 0,3.1 0.8,4 2,4 2.8,3.1|2.8,4 2.8,-1 2.1,-1.8 0.6,-1.8 0.1,-1.3'], h: [4.2, '0,0 0,6|0,2.9 0.9,4 2,4 2.7,3.2 2.7,0'], i: [1.6, '0,0 0,4|0,5.1 0,6'], l: [1.6, '0,0 0,6'], n: [4.2, '0,0 0,4|0,2.9 0.9,4 2,4 2.7,3.2 2.7,0'],
  o: [4.2, '0.8,0 0,0.9 0,3.1 0.8,4 2,4 2.8,3.1 2.8,0.9 2,0 0.8,0'], p: [4.2, '0,4 0,-1.8|0,3.1 0.8,4 2,4 2.8,3.1 2.8,0.9 2,0 0.8,0 0,0.9'], r: [2.8, '0,0 0,4|0,2.6 0.8,3.8 1.9,4'], s: [3.8, '2.5,3.1 1.9,4 0.7,4 0.1,3.2 0.4,2.4 2.2,1.6 2.6,0.8 1.9,0 0.6,0 0,0.9'], t: [2.9, '0.7,5.4 0.7,0.8 1.3,0 2.1,0|-0.3,4 2.1,4'],
  u: [4.2, '0,4 0,0.8 0.7,0 1.8,0 2.7,1.1|2.7,4 2.7,0'], y: [4, '0,4 1.4,0.3|2.8,4 1,-1.4 0.1,-1.7'],
};
const strokes = (c: string): V2[][] => (LETTERS[c]?.[1] ?? '').split('|').filter(Boolean).map((s) => s.split(' ').map((p) => p.split(',').map(Number) as V2));

export interface WordOpts { align?: 'l' | 'c' | 'r'; /** Width of the strokes in sixths of a capital. */ weight?: number; narrow?: number; z?: number; /** Drawn as letters at street distance too. */ keep?: boolean }
/** Writes with capitals of height h on the line y. Further away a word is a thin bar as light as its letters are together. */
export function word(k: Kit, s: string, x: number, y: number, h: number, o: WordOpts = {}): void {
  const u = h / 6, n = u * (o.narrow ?? 0.8), w = (o.weight ?? 1) * u, z = o.z ?? 0, W = ([...s].reduce((q, c) => q + (LETTERS[c]?.[0] ?? 2.3), 0) - 1.3) * n; let q = x - (o.align === 'c' ? W / 2 : o.align === 'r' ? W : 0);
  if (!k.near && !(o.keep && k.mid)) { if (k.mid) k.rect(q, y + h * 0.18, W, h * 0.32, z); return; }
  for (const c of s) { for (const p of strokes(c)) { const l = p.map(([a, b]): V2 => [q + a * n, y + b * u]), a = p[0]!, b = p.at(-1)!, closed = p.length > 3 && a[0] === b[0] && a[1] === b[1]; k.stroke(closed ? l.slice(0, -1) : l, w, z, closed); } q += (LETTERS[c]?.[0] ?? 2.3) * n; }
}

/** Somebody drops something into a basket: litter. Stands on (x, y), h high, the person's middle a little to the right. */
export function tidy(k: Kit, x: number, y: number, h: number, z = 0): void {
  const p = (a: number, b: number): V2 => [x + a * h, y + b * h]; if (!k.near) { if (k.mid) k.rect(x + 0.03 * h, y, 0.2 * h, 0.9 * h, z).rect(x - 0.38 * h, y, 0.2 * h, 0.36 * h, z); return; }
  k.dot(...p(0.13, 0.905), 0.09 * h, z, 14).poly([p(0.035, 0.79), p(0.23, 0.79), p(0.285, 0.735), p(0.285, 0.41), p(0.24, 0.41), p(0.24, 0), p(0.15, 0), p(0.15, 0.4), p(0.115, 0.4), p(0.115, 0), p(0.025, 0), p(0.025, 0.62)], z);
  k.stroke([p(0.06, 0.755), p(-0.095, 0.6), p(-0.225, 0.64)], 0.07 * h, z).stroke([p(-0.44, 0.42), p(-0.36, 0.022), p(-0.13, 0.022), p(-0.06, 0.42)], 0.045 * h, z);
  for (const [a, b] of [[-0.27, 0.555], [-0.2, 0.46], [-0.29, 0.43]] as const) k.poly([p(a - 0.035, b), p(a, b - 0.035), p(a + 0.035, b), p(a, b + 0.035)], z);
}
/** Three arrows that run after each other. r = from the middle to a corner. */
export function arrows(k: Kit, x: number, y: number, r: number, z = 0): void {
  if (!k.near) { if (k.mid) k.ring(x, y, r * 0.42, r * 0.74, z, 9); return; }
  const c = [0, 1, 2].map((i): V2 => { const a = TAU / 4 - (i * TAU) / 3; return [x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86]; }), on = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (let i = 0; i < 3; i++) {
    const a = c[i]!, b = c[(i + 1) % 3]!, d = c[(i + 2) % 3]!, e = on(b, d, 0.36), t = on(b, d, 0.6), l = Math.hypot(d[0] - b[0], d[1] - b[1]), nx = (-(d[1] - b[1]) / l) * r * 0.36, ny = ((d[0] - b[0]) / l) * r * 0.36;
    k.stroke([on(a, b, 0.67), on(a, b, 0.86), on(b, d, 0.14), e], r * 0.36, z).poly([[e[0] + nx, e[1] + ny], [e[0] - nx, e[1] - ny], t], z);
  }
}
/** A tin with its ring and a bottle beside it. */
export function drinks(k: Kit, x: number, y: number, h: number, z = 0): void {
  const p = (a: number, b: number): V2 => [x + a * h, y + b * h]; if (!k.near) { if (k.mid) k.rect(x - 0.3 * h, y, 0.24 * h, 0.55 * h, z).rect(x + 0.05 * h, y, 0.2 * h, 0.7 * h, z); return; }
  k.poly([p(-0.34, 0), p(-0.06, 0), p(-0.06, 0.5), p(-0.1, 0.56), p(-0.3, 0.56), p(-0.34, 0.5)], z).stroke([p(-0.29, 0.6), p(-0.25, 0.68), p(-0.18, 0.61)], 0.035 * h, z);
  k.poly([p(0.03, 0), p(0.31, 0), p(0.31, 0.5), p(0.22, 0.68), p(0.22, 0.89), p(0.12, 0.89), p(0.12, 0.68), p(0.03, 0.5)], z).poly([p(0.11, 0.92), p(0.23, 0.92), p(0.23, 1), p(0.11, 1)], z);
}
/** Newspapers: a front page with a picture and lines on it, two more behind. */
export function papers(k: Kit, x: number, y: number, h: number, z = 0): void {
  const p = (a: number, b: number): V2 => [x + a * h, y + b * h], hole = (a: number, b: number, w: number, t: number): V2[] => [p(a, b), p(a, b + t), p(a + w, b + t), p(a + w, b)]; if (!k.near) { if (k.mid) k.rect(x - 0.36 * h, y + 0.1 * h, 0.7 * h, 0.55 * h, z); return; }
  k.poly([p(-0.42, 0.24), p(0.22, 0.24), p(0.22, 0.92), p(-0.42, 0.92)], z, [hole(-0.36, 0.76, 0.52, 0.09), hole(-0.36, 0.46, 0.26, 0.24), hole(-0.04, 0.62, 0.2, 0.06), hole(-0.04, 0.48, 0.2, 0.06), hole(-0.36, 0.33, 0.52, 0.06)]);
  k.stroke([p(-0.32, 0.155), p(0.31, 0.155), p(0.31, 0.82)], 0.06 * h, z).stroke([p(-0.22, 0.045), p(0.42, 0.045), p(0.42, 0.72)], 0.06 * h, z);
}
/** What is left of an apple, for the green bin. */
export function core(k: Kit, x: number, y: number, h: number, z = 0): void {
  const p = (a: number, b: number): V2 => [x + a * h, y + b * h]; if (!k.near) { if (k.mid) k.rect(x - 0.12 * h, y, 0.24 * h, 0.8 * h, z); return; }
  k.poly([p(-0.3, 0.72), p(-0.22, 0.82), p(-0.08, 0.84), p(0, 0.79), p(0.08, 0.84), p(0.22, 0.82), p(0.3, 0.72), p(0.14, 0.62), p(0.075, 0.44), p(0.14, 0.22), p(0.26, 0.1), p(0.16, 0.01), p(0.06, 0), p(0, 0.04), p(-0.06, 0), p(-0.16, 0.01), p(-0.26, 0.1), p(-0.14, 0.22), p(-0.075, 0.44), p(-0.14, 0.62)], z);
  k.stroke([p(0, 0.8), p(0.03, 0.92), p(0.1, 1)], 0.05 * h, z);
}
/** A tied bag, for what cannot be used again. */
export function sack(k: Kit, x: number, y: number, h: number, z = 0): void {
  const p = (a: number, b: number): V2 => [x + a * h, y + b * h]; if (!k.near) { if (k.mid) k.rect(x - 0.24 * h, y, 0.48 * h, 0.6 * h, z); return; }
  k.poly([p(-0.27, 0), p(0.27, 0), p(0.36, 0.13), p(0.34, 0.36), p(0.2, 0.6), p(0.08, 0.7), p(-0.08, 0.7), p(-0.2, 0.6), p(-0.34, 0.36), p(-0.36, 0.13)], z).poly([p(-0.05, 0.74), p(0.05, 0.74), p(0.2, 0.98), p(0.02, 0.88), p(-0.17, 0.98)], z);
}
/** A cup with its lid. */
export function cup(k: Kit, x: number, y: number, h: number, z = 0): void {
  const p = (a: number, b: number): V2 => [x + a * h, y + b * h]; if (!k.near) return;
  k.poly([p(-0.18, 0), p(0.18, 0), p(0.27, 0.74), p(-0.27, 0.74)], z).poly([p(-0.31, 0.78), p(0.31, 0.78), p(0.27, 0.94), p(-0.27, 0.94)], z);
}
