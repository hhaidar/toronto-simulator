/** STACKT market, pictures on the walls of its rooms: seven ways to fill a sheet, each with fixed dice and a small set of colours. All of them are ours. */
import type { Geo, V2 } from '../../core/geo.ts';
import { circle, type Face, rect, sheet, slab } from './kit.ts';
import { ART } from './stackt-art.ts';

const A = ART, SETS: readonly (readonly number[])[] = [[A.cream, A.clay, A.sea, A.night, A.sun], [A.chalk, A.coal, A.clay, A.cream, A.night], [A.cream, A.night, A.sky, A.coral, A.sea], [A.chalk, A.moss, A.sun, A.clay, A.sea], [A.cream, A.pink, A.night, A.clay, A.lilac]];
/** Fills the sheet u0 … u1, v0 … v1 on the wall `f`; `d` is its distance from the wall. */
export function print(g: Geo, f: Face, u0: number, v0: number, u1: number, v1: number, d: number, k: number): void {
  const w = u1 - u0, h = v1 - v0, P = SETS[(k * 3 + 1) % SETS.length]!, r = (i: number): number => { const v = Math.sin(i * 91.7 + k * 37.3 + 4.1) * 15731.7; return v - Math.floor(v); }, c = (i: number): number => P[i % P.length]!;
  const put = (n: number, m: number, l: V2[]): void => { const q = l.map(([x, y]): V2 => [u0 + w * Math.min(1, Math.max(0, x)), v0 + h * Math.min(1, Math.max(0, y))]); g.use(m); sheet(g, f, q, [], d + 0.004 * n); }, round = (x: number, y: number, q: number, seg = 26): V2[] => circle(0, 0, q, seg).map(([a, b]): V2 => [x + a / w, y + b / h]), s = Math.min(w, h);
  put(0, c(0), rect(0, 0, 1, 1)); const way = k % 7;
  if (way === 0) { // hills behind one another, a sun between them
    put(1, c(3), rect(0, 0.72, 1, 1)); put(2, c(4), round(0.3 + 0.4 * r(1), 0.7, 0.13 * s)); for (let i = 0; i < 4; i++) { const y = 0.62 - i * 0.15, l: V2[] = [[0, 0], [1, 0]]; for (let j = 20; j >= 0; j--) { const x = j / 20; l.push([x, y + 0.07 * Math.sin(x * (3.2 + r(i)) + r(i + 5) * 6) + 0.025 * Math.sin(x * 11 + i * 2)]); } put(3 + i, [c(2), c(1), c(3), A.coal][i]!, l); }
  } else if (way === 1) { // half rounds one inside the other, on a line
    const x = 0.36 + 0.28 * r(2); for (let i = 0; i < 6; i++) { const q = (0.43 - i * 0.072) * w, l: V2[] = Array.from({ length: 25 }, (_, j): V2 => { const a = (j / 24) * Math.PI; return [x + (Math.cos(a) * q) / w, 0.24 + (Math.sin(a) * q) / h]; }); put(1 + i, i % 2 ? c(0) : c(1 + (i >> 1)), l); } put(1, c(3), rect(0, 0.13, 1, 0.155)); put(1, c(4), round(0.84, 0.82, 0.06 * s));
  } else if (way === 2) { // squares with quarters, halves and rounds in them
    const n = 5, m = Math.max(3, Math.round((n * h) / w)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = (i + 0.06) / n, b = (j + 0.06) / m, e = (i + 0.94) / n, q = (j + 0.94) / m, t = Math.floor(r(i * 7 + j) * 4), o = c(1 + Math.floor(r(i + j * 5 + 3) * 4)); if (t === 3) { put(1, o, rect(a, b, e, q)); continue; } const l: V2[] = Array.from({ length: 11 }, (_, y): V2 => { const z = (y / 10) * 1.5708; return t === 0 ? [a + (e - a) * Math.cos(z), b + (q - b) * Math.sin(z)] : [e - (e - a) * Math.sin(z), b + (q - b) * Math.cos(z)]; }); put(1, o, [...l, t === 0 ? [a, b] : [e, b]]); }
  } else if (way === 3) { // one line after the other gives way to something that is not there
    for (let i = 0; i < 26; i++) { const y = 0.08 + i * 0.0335, l: V2[] = [], back: V2[] = []; for (let j = 0; j <= 28; j++) { const x = 0.07 + (0.86 * j) / 28, z = Math.exp(-(((x - 0.5 - 0.12 * Math.sin(i * 0.4 + k)) / 0.15) ** 2)) * 0.085 * Math.sin((i / 26) * Math.PI); l.push([x, y + z]); back.unshift([x, y + z + 0.0065 + 0.004 * r(i)]); } put(1, c(1) === A.clay ? A.coal : c(1), [...l, ...back]); }
  } else if (way === 4) { // broad strokes, frayed where the brush was lifted
    for (let i = 0; i < 7; i++) { const x = 0.1 + 0.55 * r(i), y = 0.1 + 0.68 * r(i + 9), a = 0.2 + 0.32 * r(i + 20), b = 0.09 + 0.11 * r(i + 30), t = (r(i + 40) - 0.5) * 0.25, l: V2[] = []; for (let j = 0; j <= 7; j++) l.push([x + (a * j) / 7, y + t * (j / 7) + 0.006 * r(i * 9 + j)]); for (let j = 0; j <= 9; j++) l.push([x + a + (j % 2 ? 0.05 : 0.012) * (0.4 + r(i * 5 + j)), y + t + (b * (j + 0.5)) / 10]); for (let j = 7; j >= 0; j--) l.push([x + (a * j) / 7, y + b + t * (j / 7) + 0.008 * r(i * 3 + j)]); put(1 + i, c(1 + i), l); }
  } else if (way === 5) { // bands of cloth, sewn side by side and moved against each other
    let x = 0; for (let i = 0; x < 1; i++) { const q = 0.03 + 0.11 * r(i), y = 0.18 + 0.55 * r(i + 13), z = y + 0.08 + 0.16 * r(i + 5); put(1, c(i), rect(x, 0, x + q, y)); put(1, c(i + 2), rect(x, y, x + q, z)); put(1, c(i + 1), rect(x, z, x + q, 1)); x += q; }
  } else { // a branch with leaves
    const X = (t: number): number => 0.3 + 0.38 * t + 0.1 * Math.sin(t * 3 + k), Y = (t: number): number => 0.08 + 0.82 * t, l: V2[] = [], back: V2[] = []; for (let j = 0; j <= 14; j++) { l.push([X(j / 14) + 0.006 / w, Y(j / 14)]); back.unshift([X(j / 14) - 0.006 / w, Y(j / 14)]); } put(2, A.coal, [...l, ...back]);
    for (let i = 0; i < 13; i++) { const t = 0.12 + i * 0.068, side = i % 2 ? 1 : -1, a = 1.05 - side * (0.75 + 0.25 * r(i)), L = (0.3 - 0.13 * t) * s, W = L * 0.24, o: V2[] = []; for (let j = 0; j < 14; j++) { const q = (j / 14) * 6.2832, p = L * (0.5 - 0.5 * Math.cos(q)), z = W * Math.sin(q) * (1.15 - p / L) * 1.3; o.push([X(t) + (Math.cos(a) * p - Math.sin(a) * z) / w, Y(t) + (Math.sin(a) * p + Math.cos(a) * z) / h]); } put(1 + (i % 2) * 2, i % 5 === 4 ? c(4) : i % 2 ? A.moss : c(2), o); }
  }
}
/** The same in a narrow frame, with a white margin when `margin` is there. */
export function framed(g: Geo, f: Face, u: number, v: number, w: number, h: number, k: number, frame: number, margin = 0): void {
  const a = u - w / 2, b = u + w / 2, t = 0.022; g.use(frame); slab(g, f, a, v, b, v + t, 0, 0.038); slab(g, f, a, v + h - t, b, v + h, 0, 0.038); slab(g, f, a, v + t, a + t, v + h - t, 0, 0.038, 'tb'); slab(g, f, b - t, v + t, b, v + h - t, 0, 0.038, 'tb');
  if (margin) { g.use(ART.chalk); sheet(g, f, rect(a + t, v + t, b - t, v + h - t), [], 0.012); } print(g, f, a + t + margin, v + t + margin, b - t - margin, v + h - t - margin, margin ? 0.016 : 0.012, k);
}
