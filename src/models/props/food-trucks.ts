/**
 * Food trucks: nine that differ in body, paint and kitchen. Conventions in shared/food-trucks.ts: window towards −Z, cab towards −X, origin on the road
 * under the middle of the window. Everything on them is invented, in the manner of the trucks along Queen Street: two colours, a painted name with a shadow,
 * pictures of the food, a menu with prices, sauces on the shelf.
 */
import { defineMaterial, Emit } from '../../core/materials.ts';
import { PANE } from '../../shared/stands.ts';
import { m4, rng, v3, type V2, type V3 } from '../../core/geo.ts';
import { COUNTER, FLOOR, GAP, HALF, type TruckId } from '../../shared/food-trucks.ts';
import { letters, lettersWidth, type CutName, type Sheet } from '../landmarks/letters.ts';
import { area2, clipX, Kit, type PropSpec } from './kit.ts';
import { text } from './lettering.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2, H2 = Math.PI / 2;
const gloss = (n: string, c: [number, number, number], rough = 0.34): number => defineMaterial(`truck.${n}`, { color: c, rough, coat: 0.3 });
const T = {
  sun: gloss('sun', [0.97, 0.7, 0.06]), sky: gloss('sky', [0.05, 0.33, 0.62]), leaf: gloss('leaf', [0.02, 0.42, 0.2]), lime: gloss('lime', [0.5, 0.72, 0.13]), tomato: gloss('tomato', [0.8, 0.09, 0.06]), night: gloss('night', [0.07, 0.075, 0.1]),
  milk: gloss('milk', [0.94, 0.92, 0.86]), pink: gloss('pink', [0.96, 0.5, 0.62]), mint: gloss('mint', [0.55, 0.85, 0.76]), aqua: gloss('aqua', [0.04, 0.56, 0.62]), plum: gloss('plum', [0.34, 0.08, 0.22]), sea: gloss('sea', [0.06, 0.24, 0.6]), orange: gloss('orange', [0.94, 0.39, 0.05]), gold: gloss('gold', [0.86, 0.62, 0.2]),
  bun: gloss('bun', [0.79, 0.5, 0.2], 0.6), crust: gloss('crust', [0.5, 0.25, 0.09], 0.6), fry: gloss('fry', [0.98, 0.77, 0.28], 0.6), meat: gloss('meat', [0.42, 0.17, 0.09], 0.6),
  tile: defineMaterial('truck.tile', { color: [0.86, 0.85, 0.8], rough: 0.4, emissive: [1, 0.8, 0.55], emit: 1.5, channel: Emit.Interior, noSnow: true }), heat: defineMaterial('truck.heat', { color: [0.5, 0.12, 0.04], rough: 0.6, emissive: [1, 0.25, 0.04], emit: 6, channel: Emit.Always, noSnow: true }),
  ledRed: defineMaterial('truck.led.red', { color: [0.4, 0.03, 0.03], rough: 0.5, emissive: [1, 0.06, 0.03], emit: 5, channel: Emit.Always, noSnow: true }), ledGreen: defineMaterial('truck.led.green', { color: [0.03, 0.3, 0.1], rough: 0.5, emissive: [0.05, 1, 0.25], emit: 4, channel: Emit.Always, noSnow: true }),
};

// ---- drawing on a side -------------------------------------------------------------------------------------------------
type Rect = [x0: number, y0: number, x1: number, y1: number];
const flipY = (p: V2[]): V2[] => p.map(([x, y]) => [y, x]);
/** What of a convex shape lies inside a rectangle. */
const cut = (p: V2[], [x0, y0, x1, y1]: Rect): V2[] => flipY(clipX(clipX(flipY(clipX(clipX(p, x0, 1), x1, -1)), y0, 1), y1, -1));
const fillIn = (k: Kit, p: V2[], r: Rect, z: number): void => { const q = cut(p, r); if (q.length > 2 && Math.abs(area2(q)) > 1e-5) k.poly(q, z); };
/** Plain flat type with an optional shadow to the lower right, centred on x. */
function word(k: Kit, font: CutName, t: string, x: number, y: number, h: number, z: number, face: number, shade?: number, o: { sx?: number; track?: number; align?: 'c' | 'l' } = {}): number {
  const w = lettersWidth(font, t, h, o.track ?? 0, o.sx ?? 1), u = o.align === 'l' ? x : x - w / 2, tol = k.pick(0.012, 0.05, 0.12), at = (dx: number, dy: number, d: number): Sheet => ({ p: (a, b, e = 0): V3 => [a + dx, b + dy, z + d + e] });
  if (!k.mid) { k.mat(face).rect(u, y + h * 0.1, w, h * 0.8, z); return w; }
  if (shade !== undefined) letters(k.g, at(h * 0.055, -h * 0.055, 0), font, t, u, y, h, { d: 0, face: shade, sx: o.sx, track: o.track, tol }); letters(k.g, at(0, 0, shade === undefined ? 0 : 0.003), font, t, u, y, h, { d: 0, face, sx: o.sx, track: o.track, tol }); k.mat(face); return w;
}
/** حلال, written from right to left and joined: hah, lam with alef, lam. Lower left corner of the word at (x, y) with the base line at y, stems h high. */
export function halalWord(k: Kit, x: number, y: number, h: number, z: number, w = 0.13): number {
  const q = (l: V2[]): V2[] => l.map(([a, b]) => [x + a * h, y + b * h]);
  k.stroke(q([[1.79, 0.33], [1.88, 0.43], [2.02, 0.45], [2.2, 0.34], [2.34, 0.23], [2.52, 0.13]]), w * h, z).stroke(q([[2.53, 0.065], [1.62, 0.065], [1.5, 0.13], [1.45, 0.32], [1.42, 0.93]]), w * h, z); // hah, and along the line into the lam
  k.stroke(q([[1.42, 0.3], [1.32, 0.12], [1.14, 0], [0.76, -0.04]]), w * h * 0.92, z + 0.0008).stroke(q([[0.88, 0.7], [1.02, 0.62], [1.18, 0.38], [1.24, 0.12]]), w * h, z + 0.0004); // foot of the lam, the alef leaning into it
  k.stroke(q([[0.63, 1], [0.63, 0.02], [0.52, -0.15], [0.32, -0.23], [0.13, -0.15], [0.06, 0.04], [0.11, 0.26]]), w * h, z); return 2.53 * h; // the last lam with its bowl
}
/** The green badge: 100% HALAL round the Arabic word. */
export function badge(k: Kit, x: number, y: number, r: number, z: number): void {
  k.mat(P.white).dot(x, y, r, z, 32); if (!k.mid) { k.mat(T.leaf).dot(x, y, r * 0.9, z + 0.003, 32); return; }
  k.mat(T.leaf).ring(x, y, r * 0.86, r * 0.95, z + 0.003, 36).dot(x, y, r * 0.81, z + 0.003, 32); k.mat(P.white); halalWord(k, x - r * 0.62, y + r * 0.06, r * 0.49, z + 0.006, 0.15);
  word(k, 'black', 'HALAL', x, y - r * 0.44, r * 0.27, z + 0.006, P.white); if (k.near) word(k, 'black', '100', x - r * 0.07, y - r * 0.69, r * 0.17, z + 0.006, T.sun), percent(k, x + r * 0.2, y - r * 0.69, r * 0.17, z + 0.006);
}
const percent = (k: Kit, x: number, y: number, h: number, z: number): void => { k.ring(x + h * 0.2, y + h * 0.78, h * 0.09, h * 0.22, z, 10).ring(x + h * 0.72, y + h * 0.22, h * 0.09, h * 0.22, z, 10).stroke([[x + h * 0.18, y], [x + h * 0.74, y + h]], h * 0.13, z); };

type Picture = 'fries' | 'dog' | 'taco' | 'dumpling' | 'skewer' | 'cone' | 'bowl' | 'wrap' | 'leg';
/** Food as sign painters draw it: a dark outline, flat colours, a highlight. s = height. */
export function food(k: Kit, what: Picture, x: number, y: number, s: number, z: number): void {
  const at = (a: number, b: number): V2 => [x + a * s, y + b * s], blob = (cx: number, cy: number, rx: number, ry: number, n = 20, a0 = 0, a1 = TAU): V2[] => { const m = k.pick(n, Math.ceil(n / 2), 6); return Array.from({ length: m + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / m; return at(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry); }); };
  let n = 0; const put = (m: number, p: V2[]): void => { k.mat(m).poly(p, z + 0.0012 * n++); }, line = (m: number, p: V2[], w: number): void => { k.mat(m).stroke(p, w * s, z + 0.0012 * n++); };
  if (what === 'fries') {
    const r = rng(5); for (let i = 0; i < k.pick(13, 8, 4); i++) { const u = -0.27 + (i % 7) * 0.09 + r() * 0.02, l = 0.24 + r() * 0.2, t = (u + 0.02) * 0.5; put(P.ink, [at(u - 0.05, 0.1), at(u + 0.05, 0.1), at(u + 0.05 + t, 0.14 + l), at(u - 0.05 + t, 0.14 + l)]); put(i % 3 ? T.fry : T.sun, [at(u - 0.036, 0.1), at(u + 0.036, 0.1), at(u + 0.036 + t, 0.125 + l), at(u - 0.036 + t, 0.125 + l)]); }
    put(P.ink, [at(-0.25, -0.5), at(0.25, -0.5), at(0.36, 0.17), at(0.16, 0.1), at(-0.16, 0.1), at(-0.36, 0.17)]); put(T.tomato, [at(-0.23, -0.48), at(0.23, -0.48), at(0.33, 0.13), at(0.15, 0.075), at(-0.15, 0.075), at(-0.33, 0.13)]); if (k.mid) for (const u of [-0.17, 0, 0.17]) put(P.white, [at(u - 0.035, -0.48), at(u + 0.035, -0.48), at(u * 1.3 + 0.045, 0.07), at(u * 1.3 - 0.045, 0.07)]);
  } else if (what === 'dog') {
    put(P.ink, blob(0, -0.02, 0.86, 0.33)); put(T.bun, blob(0, -0.02, 0.83, 0.3)); put(P.ink, blob(0, 0.07, 0.95, 0.17)); put(T.meat, blob(0, 0.07, 0.92, 0.14)); put(T.crust, blob(0, 0.1, 0.8, 0.05)); if (k.mid) line(T.sun, Array.from({ length: k.pick(22, 11, 0) }, (_, i): V2 => at(-0.72 + (i * 1.44) / (k.pick(22, 11, 2) - 1), 0.09 + Math.sin(i * k.pick(1.5, 3, 1)) * 0.055)), 0.05);
  } else if (what === 'taco') {
    put(P.ink, blob(0, -0.3, 0.72, 0.78, 22, 0, Math.PI)); [T.leaf, T.tomato, T.leaf, T.fry, T.lime, T.tomato, T.leaf].forEach((m, i) => put(m, blob(-0.5 + i * 0.165, 0.02 + 0.24 * Math.sin(((i + 0.6) / 7) * Math.PI), 0.14, 0.13, 12))); put(P.ink, blob(0.02, -0.32, 0.69, 0.62, 22, 0, Math.PI)); put(T.fry, blob(0.02, -0.3, 0.66, 0.58, 22, 0, Math.PI)); if (k.mid) for (const [u, v] of [[-0.3, -0.1], [0.05, 0.06], [0.3, -0.12], [-0.05, -0.17]] as const) put(T.bun, blob(u, v, 0.05, 0.035, 8));
  } else if (what === 'dumpling') {
    put(P.ink, blob(0, -0.27, 0.66, 0.25)); put(T.bun, blob(0, -0.27, 0.63, 0.22)); if (k.near) for (const v of [-0.4, -0.32]) line(T.crust, [at(-0.5, v), at(0.5, v)], 0.018); for (const [u, v] of [[-0.3, 0], [0.3, 0], [0, 0.1]] as const) { put(P.ink, blob(u, v, 0.27, 0.23)); put(P.cream, blob(u, v, 0.245, 0.205)); if (k.mid) for (const a of [-0.6, 0, 0.6]) line(T.bun, [at(u + a * 0.2, v + 0.06), at(u, v + 0.2)], 0.018); }
  } else if (what === 'skewer') {
    line(T.crust, [at(-0.95, -0.28), at(0.95, 0.28)], 0.04); for (let i = 0; i < 5; i++) { const u = -0.6 + i * 0.3, v = u * 0.295; put(P.ink, blob(u, v, 0.17, 0.2, 12)); put(i % 2 ? T.lime : T.meat, blob(u, v, 0.145, 0.175, 12)); if (k.near && !(i % 2)) line(T.crust, [at(u - 0.07, v + 0.08), at(u + 0.06, v - 0.1)], 0.03); }
  } else if (what === 'cone') {
    put(P.ink, [at(-0.24, 0.02), at(0.24, 0.02), at(0, -0.72)]); put(T.bun, [at(-0.21, 0), at(0.21, 0), at(0, -0.65)]); if (k.near) for (const u of [-0.1, 0.02]) line(T.crust, [at(u, 0), at(u + 0.1, -0.33)], 0.014); for (const [v, r] of [[0.06, 0.3], [0.23, 0.24], [0.38, 0.17], [0.5, 0.09]] as const) { put(P.ink, blob(0, v, r + 0.022, 0.135)); put(P.white, blob(0, v, r, 0.113)); } put(T.tomato, blob(0.02, 0.63, 0.06, 0.06, 10));
  } else if (what === 'bowl') {
    for (const [u, v, a, b, m] of [[-0.25, 0.08, 0.34, 0.2, T.sun], [0.2, 0.1, 0.36, 0.22, T.crust], [0.42, 0.02, 0.2, 0.14, T.leaf], [-0.5, 0, 0.16, 0.12, T.tomato]] as const) { put(P.ink, blob(u, v, a + 0.02, b + 0.02)); put(m, blob(u, v, a, b)); } if (k.mid) { for (let i = 0; i < 6; i++) put(T.bun, blob(0.02 + i * 0.08, 0.14 + (i % 2) * 0.05, 0.05, 0.035, 8)); line(P.white, [at(-0.4, 0.14), at(-0.2, 0.2), at(-0.05, 0.12), at(0.14, 0.24), at(0.36, 0.15)], 0.05); }
    put(P.ink, [at(-0.74, 0.02), at(0.74, 0.02), at(0.48, -0.48), at(-0.48, -0.48)]); put(P.greyLight, [at(-0.71, -0.01), at(0.71, -0.01), at(0.46, -0.45), at(-0.46, -0.45)]);
  } else if (what === 'wrap') {
    put(P.ink, [at(-0.27, -0.6), at(0.23, -0.6), at(0.36, 0.42), at(-0.36, 0.42)]); put(T.bun, [at(-0.25, -0.58), at(0.21, -0.58), at(0.33, 0.42), at(-0.33, 0.42)]); for (const [u, v, m] of [[-0.2, 0.42, T.leaf], [0.02, 0.48, T.meat], [0.2, 0.42, T.tomato], [-0.05, 0.38, T.fry]] as const) put(m, blob(u, v, 0.15, 0.11, 12)); put(P.white, [at(-0.27, -0.6), at(0.23, -0.6), at(0.29, -0.06), at(-0.31, 0.06)]); if (k.mid) for (const v of [-0.45, -0.3, -0.15]) line(T.tomato, [at(-0.27, v), at(0.25, v - 0.04)], 0.03);
  } else { put(P.ink, blob(-0.1, 0.06, 0.52, 0.36)); put(T.crust, blob(-0.1, 0.06, 0.49, 0.33)); put(T.meat, blob(-0.2, -0.04, 0.3, 0.18)); put(P.ink, [at(0.3, -0.02), at(0.8, -0.32), at(0.86, -0.2), at(0.36, 0.14)]); put(P.cream, [at(0.32, 0), at(0.79, -0.29), at(0.83, -0.21), at(0.36, 0.11)]); if (k.mid) for (const u of [-0.3, -0.1, 0.1]) line(P.ink, [at(u, 0.26), at(u + 0.1, 0.1)], 0.035); }
}

type Pattern = 'none' | 'rays' | 'waves' | 'checks' | 'zigzag' | 'stars' | 'scales' | 'key' | 'drips' | 'bands' | 'dots';
/** Own patterns for the wraps, inside a rectangle. */
function wrap(k: Kit, kind: Pattern, r: Rect, z: number, c: number[]): void {
  const [x0, y0, x1, y1] = r, w = x1 - x0, h = y1 - y0; if (kind === 'none' || w < 0.05 || h < 0.03) return; const C = (i: number): number => c[((i % c.length) + c.length) % c.length]!;
  if (kind === 'rays') { const o: V2 = [x0 + w * 0.5, y0 - h * 0.35], n = 26; for (let i = 0; i < n; i += 2) { const a = (i / n) * Math.PI, b = ((i + 1) / n) * Math.PI, R = w + h; k.mat(C(i / 2)); fillIn(k, [o, [o[0] + Math.cos(a) * R, o[1] + Math.sin(a) * R], [o[0] + Math.cos(b) * R, o[1] + Math.sin(b) * R]], r, z); } }
  else if (kind === 'waves') for (let j = 0; j < c.length; j++) { const m = Math.max(4, Math.round(w * k.pick(9, 4, 1.5))), top = (i: number): number => Math.min(y1, y0 + h * (1 - (j + 0.35) / c.length) + Math.sin((x0 + (w * i) / m) * 3.1 + j * 1.9) * h * 0.11); k.mat(C(j)); for (let i = 0; i < m; i++) { const a = x0 + (w * i) / m, b = x0 + (w * (i + 1)) / m; k.poly([[a, y0], [b, y0], [b, Math.max(y0 + 0.01, top(i + 1))], [a, Math.max(y0 + 0.01, top(i))]], z + j * 0.0012); } }
  else if (kind === 'checks') { const s = h / 2, n = Math.floor(w / s); if (!k.mid) { k.mat(C(0)).rect(x0, y0 + s * 0.5, w, s, z); return; } k.mat(C(0)); for (let i = 0; i < n; i++) k.rect(x0 + i * s, y0 + (i % 2) * s, s, s, z); }
  else if (kind === 'zigzag') { const n = Math.max(1, Math.round(w / (h * 0.9))), s = w / n, b = h / c.length; for (let j = 0; j < c.length; j++) { k.mat(C(j)); const y = y0 + b * (j + 0.2); if (!k.mid) { k.rect(x0, y, w, b * 0.5, z); continue; } for (let i = 0; i < n * 2; i++) { const a = x0 + (i * s) / 2, up = i % 2; k.poly([[a, y + (up ? b * 0.55 : 0)], [a + s / 2, y + (up ? 0 : b * 0.55)], [a + s / 2, y + (up ? 0 : b * 0.55) + b * 0.34], [a, y + (up ? b * 0.55 : 0) + b * 0.34]], z); } } }
  else if (kind === 'stars') { const s = h, n = Math.max(1, Math.floor(w / s)), g = w / n; if (!k.mid) { k.mat(C(0)).rect(x0, y0 + h * 0.3, w, h * 0.4, z); return; } for (let i = 0; i < n; i++) { const cx = x0 + (i + 0.5) * g, cy = y0 + h / 2, q = (R: number, f: number): V2[] => [0, 1, 2, 3].map((j): V2 => { const a = f + (j * Math.PI) / 2; return [cx + Math.cos(a) * R, cy + Math.sin(a) * R]; }); k.mat(C(0)).poly(q(h * 0.5, 0), z).poly(q(h * 0.5, Math.PI / 4), z + 0.0008); k.mat(C(1)).poly(q(h * 0.24, 0), z + 0.002).poly(q(h * 0.24, Math.PI / 4), z + 0.0028); if (i) { k.mat(C(1)); k.poly([[cx - g / 2, cy - h * 0.12], [cx - g / 2 + h * 0.12, cy], [cx - g / 2, cy + h * 0.12], [cx - g / 2 - h * 0.12, cy]], z); } } }
  else if (kind === 'scales') { const s = k.pick(0.34, 0.5, 1), n = Math.ceil(w / s) + 1, rows = Math.ceil(h / (s * 0.5)) + 1; for (let j = rows; j >= 0; j--) for (let i = 0; i <= n; i++) for (let q = 0; q < k.pick(3, 2, 1); q++) { const cx = x0 + (i + (j % 2) * 0.5) * s - s * 0.5, cy = y0 + (j - 1) * s * 0.5, R = s * 0.5 * (1 - q * 0.3), m = k.pick(10, 6, 4); k.mat(C(q)); fillIn(k, Array.from({ length: m + 1 }, (_, a): V2 => [cx + Math.cos((a / m) * Math.PI) * R, cy + Math.sin((a / m) * Math.PI) * R]), r, z + (rows - j) * 0.0007 + q * 0.0002); } }
  else if (kind === 'key') { const s = h, n = Math.max(1, Math.floor(w / (s * 1.25))), g = w / n, t = s * 0.15; k.mat(C(0)); if (!k.mid) { k.rect(x0, y0 + h * 0.3, w, h * 0.4, z); return; } for (let i = 0; i < n; i++) { const a = x0 + i * g + t / 2, q = (u: number, v: number): V2 => [a + u * g, y0 + t / 2 + v * (s - t)]; k.stroke([q(0, 0), q(0, 1), q(0.82, 1), q(0.82, 0.3), q(0.36, 0.3), q(0.36, 0.64), q(0.58, 0.64)], t, z).stroke([q(0, 0), q(1, 0)], t, z + 0.0006); } }
  else if (kind === 'drips') { const n = Math.max(2, Math.round(w / 0.36)), s = w / n, R = rng(9); k.mat(C(0)); for (let i = 0; i < n; i++) { const l = h * (0.35 + 0.6 * R()), cx = x0 + (i + 0.5) * s, m = k.pick(8, 4, 2), rad = s * 0.34; k.poly([[cx - s / 2, y1], [cx - s / 2, y1 - h * 0.22], [cx - rad, y1 - h * 0.34], ...Array.from({ length: m + 1 }, (_, a): V2 => { const t = Math.PI + (a / m) * Math.PI; return [cx + Math.cos(t) * rad, Math.min(y1 - h * 0.35, y1 - l + rad) + Math.sin(t) * rad]; }), [cx + rad, y1 - h * 0.34], [cx + s / 2, y1 - h * 0.22], [cx + s / 2, y1]], z); } }
  else if (kind === 'bands') { const s = h / c.length; c.forEach((m, i) => k.mat(m).rect(x0, y0 + i * s, w, s, z)); }
  else { const R = rng(17), n = Math.round(w * h * k.pick(16, 8, 3)); for (let i = 0; i < n; i++) { const q = 0.05 + R() * 0.13; k.mat(C(i)); const cx = x0 + q + R() * Math.max(0, w - 2 * q), cy = y0 + q + R() * Math.max(0, h - 2 * q); if (h > 2 * q) k.dot(cx, cy, q, z + i * 0.0002, 16); } }
}

// ---- the trucks ----------------------------------------------------------------------------------------------------------
type Body = 'step' | 'box' | 'trailer' | 'van' | 'bus';
type Gear = 'grill' | 'fryer' | 'spit' | 'steamer' | 'smoker' | 'freezer';
interface Truck {
  body: Body; /** front and back of the kitchen box, its roof, half its width */ box: [number, number, number, number]; /** window */ win: [number, number, number, number];
  up: number; low: number; /** where the two colours meet */ split: number; line: number; roof: number; cab: number; trim: number;
  name: [string, CutName, number, number, number?]; /** the second line below it */ sub: [string, number]; food: [Picture, Picture?]; pattern: [Pattern, number[]]; lowPattern?: [Pattern, number[], number];
  menu: [title: string, ...items: [string, string][]]; board: [number, number]; halal?: boolean; gear: Gear[]; awning: 'flap' | 'cloth' | 'roll'; cloth?: number[]; side: 'glass' | 'open'; roofFan: number; led?: string; chalk: string[]; gen: number; lamps: boolean;
}
const TRUCKS: Record<TruckId, Truck> = {
  truck_shawarma: {
    body: 'step', box: [-2.75, 2.75, 2.98, 1.08], win: [-1.05, 1.05, COUNTER, 2.24], up: T.sun, low: T.leaf, split: 1.18, line: P.white, roof: P.white, cab: T.sun, trim: P.charcoal,
    name: ['Shawarma Sultan', 'black', 0.36, T.tomato, P.white], sub: ['GYRO  FALAFEL  KEBAB', P.white], food: ['wrap', 'bowl'], pattern: ['none', []], lowPattern: ['stars', [T.sun, T.leaf], 0.3],
    menu: ['SHAWARMA', ['CHICKEN WRAP', '10'], ['BEEF WRAP', '11'], ['GYRO ON RICE', '14'], ['FALAFEL WRAP', '9'], ['MIX PLATE', '17'], ['GARLIC FRIES', '7'], ['CAN OF POP', '2']], board: [1.2, 0.92], halal: true, gear: ['spit', 'grill', 'fryer'], awning: 'cloth', cloth: [P.clothYellow, P.clothCream], side: 'open', roofFan: 1.2, led: 'HALAL', chalk: ['TODAY', 'CHICKEN', 'PLATE $13'], gen: P.red, lamps: true,
  },
  truck_platters: {
    body: 'box', box: [-2.3, 3.1, 3.16, 1.08], win: [-1.1, 1.2, COUNTER, 2.28], up: T.night, low: T.night, split: 1.1, line: T.gold, roof: P.greyLight, cab: T.night, trim: P.charcoal,
    name: ['Saffron & Smoke', 'black', 0.34, T.sun, T.tomato], sub: ['CHICKEN OVER RICE', P.white], food: ['bowl'], pattern: ['rays', [T.tomato, T.orange]], lowPattern: ['stars', [T.gold, T.night], 0.26],
    menu: ['OVER RICE', ['CHICKEN', '13'], ['BEEF GYRO', '14'], ['COMBO', '15'], ['LAMB', '17'], ['VEGGIE', '12'], ['EXTRA PITA', '1.50'], ['WHITE SAUCE', '1']], board: [1.36, 1.0], halal: true, gear: ['grill', 'spit', 'freezer'], awning: 'flap', side: 'open', roofFan: 0.6, led: 'OPEN', chalk: ['HOT', 'SAUCE', 'IS HOT'], gen: P.yellow, lamps: true,
  },
  truck_poutine: {
    body: 'trailer', box: [-3.5, 3.6, 2.86, 1.08], win: [-1.3, 1.3, COUNTER, 2.2], up: P.white, low: T.tomato, split: 1.12, line: P.white, roof: P.white, cab: T.tomato, trim: P.charcoal,
    name: ['Curd Mountain', 'black', 0.42, T.tomato, P.ink], sub: ['POUTINE  FRESH CUT FRIES', P.white], food: ['fries', 'bowl'], pattern: ['none', []], lowPattern: ['checks', [P.white], 0.24],
    menu: ['POUTINE', ['CLASSIC', '9'], ['LARGE', '12'], ['SMOKED MEAT', '15'], ['BUTTER CHICKEN', '15'], ['VEGGIE GRAVY', '10'], ['FRESH CUT FRIES', '6'], ['ONION RINGS', '7'], ['POP', '2']], board: [1.5, 0.98], gear: ['fryer', 'fryer', 'grill'], awning: 'cloth', cloth: [P.clothRed, P.clothCream], side: 'open', roofFan: 1.6, chalk: ['REAL', 'CHEESE', 'CURDS'], gen: P.red, lamps: true,
  },
  truck_dumplings: {
    body: 'van', box: [-1.55, 2.3, 2.66, 0.98], win: [-0.8, 0.95, COUNTER, 2.12], up: T.aqua, low: T.aqua, split: 1.05, line: P.white, roof: P.white, cab: T.aqua, trim: P.charcoal,
    name: ['Dumpling Moon', 'black', 0.27, P.white, T.night], sub: ['STEAMED  PAN FRIED', T.sun], food: ['dumpling'], pattern: ['scales', [P.white, T.aqua, P.white]],
    menu: ['DUMPLINGS', ['PORK & CHIVE', '9'], ['CHICKEN', '9'], ['SHRIMP', '11'], ['MUSHROOM', '9'], ['CHILI OIL', '1'], ['ICED TEA', '3']], board: [1.04, 0.8], gear: ['steamer', 'steamer'], awning: 'flap', side: 'open', roofFan: 1.5, chalk: ['12 FOR', '$15'], gen: P.yellow, lamps: true,
  },
  truck_jerk: {
    body: 'bus', box: [-3.0, 4.05, 2.92, 1.08], win: [-1.2, 1.2, COUNTER, 2.2], up: T.sun, low: T.leaf, split: 1.16, line: P.black, roof: T.leaf, cab: T.leaf, trim: P.charcoal,
    name: ['Kingston Smoke', 'black', 0.33, P.black, P.white], sub: ['JERK CHICKEN  PATTIES', T.sun], food: ['leg'], pattern: ['none', []], lowPattern: ['bands', [T.leaf, T.sun, P.black], 0.14],
    menu: ['JERK', ['QUARTER JERK', '11'], ['HALF CHICKEN', '16'], ['CURRY GOAT', '18'], ['OXTAIL', '20'], ['BEEF PATTY', '4'], ['RICE & PEAS', '5'], ['GINGER BEER', '4']], board: [1.36, 0.92], halal: true, gear: ['smoker', 'grill', 'freezer'], awning: 'roll', cloth: [P.clothCream], side: 'open', roofFan: 0.3, chalk: ['OXTAIL', 'TODAY', '$20'], gen: P.red, lamps: true,
  },
  truck_hotdogs: {
    body: 'step', box: [-2.1, 2.35, 2.84, 1.05], win: [-0.95, 0.75, COUNTER, 2.16], up: T.sun, low: T.sky, split: 1.22, line: P.white, roof: P.white, cab: T.sky, trim: T.sun,
    name: ["Gus's Fries & Dogs", 'black', 0.27, T.tomato, P.white], sub: ['SINCE 1987', P.white], food: ['dog', 'fries'], pattern: ['none', []],
    menu: ['HOT DOGS', ['ALL BEEF DOG', '6'], ['POLISH', '7'], ['ITALIAN', '7'], ['VEGGIE DOG', '6'], ['FRIES SM', '5'], ['FRIES LG', '8'], ['COLD POP', '2']], board: [0.94, 0.86], gear: ['grill', 'fryer'], awning: 'roll', cloth: [P.clothCream], side: 'glass', roofFan: 0.9, led: 'OPEN', chalk: ['DOG AND', 'POP $7'], gen: P.red, lamps: false,
  },
  truck_tacos: {
    body: 'trailer', box: [-2.2, 2.35, 2.7, 1.02], win: [-1.1, 1.0, COUNTER, 2.12], up: T.pink, low: T.pink, split: 1.0, line: P.white, roof: P.white, cab: T.pink, trim: P.white,
    name: ['El Farolito', 'black', 0.36, P.white, T.plum], sub: ['TACOS  AL PASTOR', T.sun], food: ['taco'], pattern: ['none', []], lowPattern: ['zigzag', [T.aqua, T.sun, T.tomato], 0.4],
    menu: ['TACOS', ['AL PASTOR', '5'], ['CARNITAS', '5'], ['BAJA FISH', '6'], ['MUSHROOM', '5'], ['THREE FOR', '14'], ['ELOTE', '6'], ['HORCHATA', '4']], board: [1.14, 0.86], gear: ['grill', 'spit'], awning: 'flap', side: 'open', roofFan: 1.1, chalk: ['TACO', 'TUESDAY', 'ALL WEEK'], gen: P.yellow, lamps: true,
  },
  truck_souvlaki: {
    body: 'box', box: [-1.9, 2.6, 3.0, 1.06], win: [-1.0, 1.0, COUNTER, 2.2], up: P.white, low: T.sea, split: 1.14, line: P.white, roof: P.white, cab: P.white, trim: P.charcoal,
    name: ["Yia Yia's Souvlaki", 'black', 0.27, T.sea, P.greyLight], sub: ['PORK  CHICKEN  LAMB', P.white], food: ['skewer'], pattern: ['none', []], lowPattern: ['key', [P.white], 0.24],
    menu: ['SOUVLAKI', ['PORK STICK', '5'], ['CHICKEN STICK', '6'], ['ON A PITA', '10'], ['GREEK SALAD', '9'], ['LEMON POTATO', '6'], ['TZATZIKI', '2'], ['WATER', '2']], board: [1.14, 0.92], gear: ['grill', 'fryer'], awning: 'cloth', cloth: [P.clothNavy, P.clothCream], side: 'open', roofFan: 0.8, chalk: ['PITA', 'WITH ALL', '$10'], gen: P.red, lamps: false,
  },
  truck_icecream: {
    body: 'step', box: [-1.9, 1.95, 2.72, 1.0], win: [-0.75, 0.75, COUNTER, 2.1], up: T.milk, low: T.pink, split: 1.16, line: T.mint, roof: T.milk, cab: T.milk, trim: T.mint,
    name: ['Mister Swirl', 'black', 0.3, T.tomato, T.sun], sub: ['SOFT ICE CREAM', T.tomato], food: ['cone'], pattern: ['drips', [T.pink]],
    menu: ['ICE CREAM', ['SMALL CONE', '4'], ['LARGE CONE', '6'], ['DIPPED', '7'], ['SUNDAE', '8'], ['MILKSHAKE', '8'], ['SPRINKLES', '1']], board: [0.92, 0.76], gear: ['freezer', 'freezer'], awning: 'roll', cloth: [P.clothCream], side: 'glass', roofFan: 9, chalk: ['VANILLA', 'OR TWIST'], gen: 0, lamps: false,
  },
};

/** Side outline of each body, (x, y); the part in front of the kitchen box is the cab. */
function outline(t: Truck, k: Kit): { line: V2[]; y0: number; wheels: number[]; r: number; glass: [V2, V2] | null; nose: number; door: V2[] | null } {
  const [a, b, top] = t.box, n = k.pick(8, 5, 2), arch = (x: number, r: number, y0: number, yc: number): V2[] => { const w = Math.sqrt(Math.max(0.01, r * r - (y0 - yc) ** 2)), s = Math.asin((y0 - yc) / r); return [[x + w, y0], ...Array.from({ length: n - 1 }, (_, i): V2 => { const q = s + ((Math.PI - 2 * s) * (i + 1)) / n; return [x + Math.cos(q) * r, yc + Math.sin(q) * r]; }), [x - w, y0]]; };
  if (t.body === 'trailer') { const y0 = 0.5, m = (a + b) / 2 + 0.55, w = b - a > 5 ? [m - 0.42, m + 0.42] : [m]; return { line: [[b, y0], [b, top - 0.13], [b - 0.13, top], [a + 0.13, top], [a, top - 0.13], [a, y0], ...[...w].reverse().map((x) => arch(x, 0.42, y0, 0.34)).reverse().flatMap((q) => [...q].reverse())], y0, wheels: w, r: 0.33, glass: null, nose: a, door: null }; }
  if (t.body === 'van') { const y0 = 0.34, f = a - 1.0, r = b - 0.75, g: [V2, V2] = [[a - 0.98, 1.3], [a - 0.36, 2.0]]; return { line: [[b, y0], [b, top - 0.1], [b - 0.1, top], [a + 0.42, top], [a + 0.12, top - 0.2], [a - 0.26, 2.06], [a - 1.02, 1.26], [a - 1.62, 1.0], [a - 1.74, 0.84], [a - 1.76, y0], ...[...arch(f, 0.42, y0, 0.34)].reverse(), ...[...arch(r, 0.42, y0, 0.34)].reverse()], y0, wheels: [f, r], r: 0.33, glass: g, nose: a - 1.76, door: [[a - 0.12, 1.24], [a - 0.86, 1.28], [a - 0.36, 1.92], [a - 0.12, 1.94]] }; }
  const bus = t.body === 'bus', y0 = 0.52, f = a - (bus ? 1.02 : 0.74), r = b - (bus ? 1.55 : 1.0), w = arch(r, 0.52, y0, 0.42);
  if (t.body === 'box') return { line: [[b, y0], [b, top - 0.06], [b - 0.06, top], [a + 0.06, top], [a, top - 0.06], [a, y0], ...[...w].reverse()], y0, wheels: [f, r], r: 0.41, glass: [[a - 0.86, 1.6], [a - 0.5, 2.36]], nose: a - 1.44, door: null };
  const g: [V2, V2] = bus ? [[a - 0.46, 1.6], [a - 0.2, 2.6]] : [[a - 0.86, 1.52], [a - 0.42, 2.66]], nose = a - (bus ? 1.78 : 1.36);
  return { line: [[b, y0], [b, top - 0.12], [b - 0.12, top], [a + 0.1, top], [g[1][0] + 0.12, top - 0.02], [g[1][0] - 0.02, top - 0.12], g[1], g[0], [nose + 0.12, bus ? 1.4 : 1.34], [nose, bus ? 1.22 : 1.18], [nose - 0.02, y0], ...[...arch(f, 0.52, y0, 0.42)].reverse(), ...[...w].reverse()], y0, wheels: [f, r], r: 0.41, glass: g, nose, door: bus ? [[a + 0.12, 1.5], [a - 0.36, 1.5], [a - 0.16, 2.44], [a + 0.12, 2.44]] : [[a - 0.06, 1.42], [a - 0.72, 1.46], [a - 0.36, 2.5], [a - 0.06, 2.52]] };
}
const small = (p: V2[], b: number): V2[] => { const q = area2(p) < 0 ? [...p].reverse() : p, n = q.length, E = q.map((a, i): V2 => { const c = q[(i + 1) % n]!, l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l]; }); return q.map((a, i) => { const e = E[(i + n - 1) % n]!, f = E[i]!, m = b / Math.max(0.35, 1 + e[0] * f[0] + e[1] * f[1]); return [a[0] - (e[0] + f[0]) * m, a[1] - (e[1] + f[1]) * m]; }); };
const mirror = (p: V2[]): V2[] => p.map(([x, y]) => [-x, y]);
const box2 = ([a, b, c, d]: Rect): V2[] => [[a, b], [c, b], [c, d], [a, d]];
/** Pressed body: rounded along its edges, closed at the sides, open where `hole` is on the side of the pavement. */
function shell(k: Kit, line: V2[], half: number, mat: number, hole?: Rect, bevel = 0.045, low?: [number, number]): void {
  const b = k.near ? bevel : 0, p = b ? small(line, b) : line; if (low) rim(k, line, half, b, mat, low); else k.mat(mat).prism('z', line, -half, half, { caps: false, bevel: b, crease: 32 });
  k.mat(mat); k.front(0, 0, -half, (q) => q.poly(mirror(p), 0, hole ? [mirror(box2(hole))] : [])); k.move(0, 0, half, (q) => q.poly(p));
}
/** The edge of a body in two colours: `up`, and below the height `split` the material `low`. */
function rim(k: Kit, line: V2[], half: number, b: number, up: number, [low, split]: [number, number]): void {
  const P = area2(line) < 0 ? [...line].reverse() : line, I = b ? small(P, b) : P, n = P.length, N = P.map((p, i): V2 => { const q = P[(i + 1) % n]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l]; });
  const mix = (i: number, j: number): V2 => { const p = N[i]!, q = N[(j + n) % n]!; if (p[0] * q[0] + p[1] * q[1] < 0.85) return p; const x = p[0] + q[0], y = p[1] + q[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const lerp = (p: V2, q: V2, t: number): V2 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t], rings: [V2[], number, number][] = b ? [[I, -half, -0.7], [P, -half + b, 0], [P, half - b, 0], [I, half, 0.7]] : [[P, -half, 0], [P, half, 0]];
  P.forEach((p, i) => { const j = (i + 1) % n, q = P[j]!; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) return; const na = mix(i, i - 1), nb = mix(i, i + 1), t = (split - p[1]) / (q[1] - p[1] || 1e-9), at = t > 0.001 && t < 0.999 ? [0, t, 1] : [0, 1];
    for (let a = 0; a + 1 < at.length; a++) { const f = at[a]!, g = at[a + 1]!; k.mat(p[1] + (q[1] - p[1]) * ((f + g) / 2) < split ? low : up); const base = k.g.vertexCount;
      for (const [R, z, e] of rings) for (const u of [f, g]) { const c = lerp(R[i]!, R[j]!, u), m = lerp(na, nb, u), h = e ? 0.7 : 1; k.g.v([c[0], c[1], z], v3.norm([m[0] * h, m[1] * h, e]), u, z); }
      for (let r = 0; r + 1 < rings.length; r++) { const o = base + r * 2; k.g.tri(o, o + 1, o + 3); k.g.tri(o, o + 3, o + 2); } } });
}
function wheel(k: Kit, x: number, r: number, z: number, hub: number): void {
  const s = Math.sign(z), w = 0.23; if (!k.mid) { k.mat(P.rubber).box(x, r, z - s * 0.1, r * 1.7, r * 1.9, 0.2, 0, 'yY'); return; }
  k.at(m4.mul(m4.translate(x, r, z), m4.rotY(-s * H2)), (q) => { q.mat(P.rubber).turnX([[r, -w], [r, -0.03], [r * 0.93, 0], [r * 0.64, 0]], 22); q.mat(hub).turnX([[r * 0.65, -0.012], [r * 0.56, -0.075], [r * 0.3, -0.07], [r * 0.24, 0], [0, 0.01]], 16); if (q.near) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; q.mat(P.castIron).g.disc([-0.066, Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42], [1, 0, 0], r * 0.045, 6); } });
}
const bottle = (k: Kit, x: number, y: number, z: number, c: number, s = 1): void => { k.mat(c); if (k.near) k.g.lathe(x, z, [[0.026 * s, y], [0.027 * s, y + 0.12 * s], [0.01 * s, y + 0.15 * s], [0.004 * s, y + 0.2 * s]], 7); else k.box(x, y + 0.08 * s, z, 0.045 * s, 0.16 * s, 0.045 * s, 0, 'y'); };
const propane = (k: Kit, x: number, z: number, y: number): void => { k.mat(P.white).turn(x, z, [[0.1, y], [0.145, y + 0.04], [0.145, y + 0.34], [0.1, y + 0.43], [0.04, y + 0.45], [0, y + 0.45]], 14); if (k.near) k.torus([x, y + 0.5, z], [0, 1, 0], 0.08, 0.009, 12, 4).mat(P.castIron).cyl([x, y + 0.44, z], [x, y + 0.52, z], 0.022, 0.018, 8); };

/** One appliance on the line at the back wall: x = middle, y = top of the line, z = front of the wall. */
/** `free`: the right basket of the first fryer is in somebody's hand now and then (app/galley.ts). */
function cook(k: Kit, g: Gear, x: number, y: number, z: number, w: number, free = false): void {
  const r = rng(Math.round(x * 100) + 7);
  if (g === 'grill') { k.mat(P.castIron).box(x, y + 0.025, z - 0.28, w * 0.92, 0.05, 0.5, 0.006); for (let i = 0; i < k.pick(8, 4, 0); i++) { const cx = x - w * 0.36 + (i % 4) * w * 0.24, cz = z - 0.4 + Math.floor(i / 4) * 0.2; k.mat(i % 3 ? T.meat : T.crust).turn(cx, cz, [[0.055, y + 0.05], [0.055, y + 0.07], [0, y + 0.074]], 10); } }
  else if (g === 'fryer') { k.mat(P.stainless).box(x, y + 0.05, z - 0.28, w * 0.9, 0.1, 0.5, 0.008); for (const s of [-1, 1]) { if (free && k.near && s > 0) { k.mat(T.gold).box(x + s * w * 0.21, y + 0.1, z - 0.26, w * 0.32, 0.012, 0.32, 0); continue; } k.mat(T.fry).box(x + s * w * 0.21, y + 0.12, z - 0.26, w * 0.32, 0.05, 0.3, 0.004); if (k.near) { k.mat(P.castIron).tube([[x + s * w * 0.21, y + 0.15, z - 0.4], [x + s * w * 0.21, y + 0.24, z - 0.58]], 0.01, 5).torus([x + s * w * 0.21, y + 0.14, z - 0.26], [0, 1, 0], w * 0.16, 0.006, 12, 4); k.mat(T.sun); for (let i = 0; i < 10; i++) k.box(x + s * w * 0.21 + (r() - 0.5) * w * 0.26, y + 0.15 + r() * 0.02, z - 0.26 + (r() - 0.5) * 0.24, 0.07, 0.012, 0.012, 0); } } }
  else if (g === 'spit') { // the cone of meat before glowing bars
    k.mat(P.stainless).box(x, y + 0.02, z - 0.28, w * 0.9, 0.04, 0.5, 0.006).box(x, y + 0.4, z - 0.05, w * 0.72, 0.76, 0.06, 0.006); k.mat(T.heat); for (const s of [-1, 0, 1]) k.box(x + s * w * 0.2, y + 0.4, z - 0.085, w * 0.1, 0.62, 0.02, 0); k.mat(P.stainless).cyl([x, y + 0.04, z - 0.3], [x, y + 0.84, z - 0.3], 0.012, 0.012, 6);
    k.mat(T.meat).turn(x, z - 0.3, [[0, y + 0.1], [0.085, y + 0.1], [0.11, y + 0.18], [0.125, y + 0.3], [0.15, y + 0.42], [0.165, y + 0.56], [0.17, y + 0.66], [0.13, y + 0.71], [0, y + 0.73]], 16); if (k.near) { k.mat(T.crust); for (let i = 0; i < 9; i++) k.torus([x, y + 0.15 + i * 0.06, z - 0.3], [0, 1, 0], 0.098 + i * 0.0085, 0.008, 14, 4); k.mat(T.tomato).ball([x, y + 0.77, z - 0.3], 0.05, 9, 6); }
  } else if (g === 'steamer') { for (let i = 0; i < k.pick(4, 4, 0); i++) { const R = Math.min(0.24, w * 0.36); k.mat(i % 2 ? T.bun : T.crust).turn(x, z - 0.28, [[R, y + i * 0.115], [R, y + 0.09 + i * 0.115], [R * 0.97, y + 0.112 + i * 0.115], [i === 3 ? 0 : R * 0.9, y + (i === 3 ? 0.13 : 0.112) + i * 0.115]], 18); } k.mat(P.stainless).cyl([x, y - 0.02, z - 0.28], [x, y + 0.004, z - 0.28], Math.min(0.26, w * 0.4), Math.min(0.26, w * 0.4), 16); }
  else if (g === 'smoker') { k.mat(P.castIron).at(m4.mul(m4.translate(x, y + 0.2, z - 0.28), m4.rotZ(H2)), (q) => q.cyl([0, -w * 0.44, 0], [0, w * 0.44, 0], 0.22, 0.22, 16)); k.mat(P.chrome).box(x, y + 0.24, z - 0.515, w * 0.4, 0.025, 0.03, 0.004); }
  else { k.mat(P.stainless).box(x, y + 0.36, z - 0.24, w * 0.8, 0.72, 0.42, 0.015); k.mat(P.charcoal).box(x, y + 0.5, z - 0.455, w * 0.66, 0.16, 0.02, 0.004); if (k.near) for (const s of [-1, 0, 1]) { k.mat(P.black).cyl([x + s * w * 0.2, y + 0.36, z - 0.49], [x + s * w * 0.2, y + 0.24, z - 0.49], 0.022, 0.016, 8); k.mat(T.tomato).box(x + s * w * 0.2, y + 0.42, z - 0.5, 0.025, 0.1, 0.03, 0.004); } }
}
function kitchen(k: Kit, t: Truck): void {
  const [w0, w1, s0, s1] = t.win, D = t.box[3], a = Math.max(t.box[0] + 0.06, w0 - 0.5), b = Math.min(t.box[1] - 0.06, w1 + 0.5), f = -D + 0.05, z = D - 0.1, top = s1 + 0.12, y = FLOOR; if (!k.mid) { k.mat(P.glow).g.quad([w1, s0, f + 0.35], [w0, s0, f + 0.35], [w0, s1, f + 0.35], [w1, s1, f + 0.35]); return; }
  k.mat(T.tile).g.quad([b, y, z], [a, y, z], [a, top, z], [b, top, z]).quad([a, y, z], [a, y, f], [a, top, f], [a, top, z]).quad([b, y, f], [b, y, z], [b, top, z], [b, top, f]).quad([a, top, f], [b, top, f], [b, top, z], [a, top, z]); k.mat(P.charcoal).g.quad([a, y, z], [b, y, z], [b, y, f], [a, y, f]);
  k.mat(P.greyLight); const o = -D; k.g.quad([w0, s0, o], [w0, s0, f], [w0, s1, f], [w0, s1, o]).quad([w1, s0, f], [w1, s0, o], [w1, s1, o], [w1, s1, f]).quad([w1, s1, f], [w1, s1, o], [w0, s1, o], [w0, s1, f]); k.mat(T.tile).g.quad([a, top, f], [a, s1, f], [b, s1, f], [b, top, f]).quad([a, s0, f], [a, y, f], [b, y, f], [b, s0, f]).quad([a, s1, f], [a, s0, f], [w0, s0, f], [w0, s1, f]).quad([w1, s1, f], [w1, s0, f], [b, s0, f], [b, s1, f]);
  const line = y + 0.86, n = t.gear.length, g = (b - a - 0.08) / n; k.mat(P.stainless).box((a + b) / 2, (y + line) / 2, z - 0.27, b - a - 0.04, line - y, 0.52, 0.008, 'yZ'); t.gear.forEach((q, i) => cook(k, q, a + 0.04 + (i + 0.5) * g, line, z, g, i === t.gear.indexOf('fryer')));
  k.mat(P.stainless).prism('x', [[z, top - 0.02], [z - 0.62, top - 0.02], [z - 0.62, top - 0.1], [z - 0.45, top - 0.24], [z, top - 0.24]], a + 0.05, b - 0.05).mat(P.led).box((a + b) / 2, top - 0.012, -0.32, (b - a) * 0.8, 0.02, 0.07, 0, 'Y'); // hood, lamp
  k.mat(P.stainless).box((w0 + w1) / 2, s0 - 0.02, f + 0.17, b - a - 0.02, 0.035, 0.34, 0.006); // counter inside
  if (!k.near) return; const cans = [P.red, P.white, T.sun, T.leaf, P.paper, T.tomato, P.white, T.lime, T.orange]; for (let i = 0; i < 6; i++) k.mat(cans[(i + n) % 9]!).cyl([a + 0.1 + i * 0.09, s0, f + 0.27], [a + 0.1 + i * 0.09, s0 + 0.12 + (i % 3) * 0.03, f + 0.27], 0.035, 0.035, 9, 'top');
  k.mat(P.paper).box(b - 0.2, s0 + 0.09, f + 0.22, 0.2, 0.18, 0.2, 0.004).box(b - 0.45, s0 + 0.04, f + 0.2, 0.22, 0.08, 0.16, 0.004); k.mat(P.charcoal).box(w0 + 0.62, s0 + 0.1, f + 0.12, 0.2, 0.17, 0.03, 0.006); k.mat(P.stainless).box((w0 + w1) / 2, top - 0.11, z - 0.63, (w1 - w0) * 0.6, 0.03, 0.02, 0.003); k.mat(P.white); for (let i = 0; i < 4; i++) k.box((w0 + w1) / 2 - 0.3 + i * 0.13 + 0.04 * (i % 2), top - 0.16 - 0.012 * (i % 2), z - 0.642, 0.075, 0.09 + 0.024 * (i % 2), 0.002, 0); // orders, clipped to the edge of the hood
  t.gear.forEach((q, i) => { // over whatever is low: a shelf with jars and trays, below it a rail with ladle, turner and whisk
    if (q !== 'grill' && q !== 'fryer') return; const x = a + 0.04 + (i + 0.5) * g, h = line + 0.36, w = g * 0.84; k.mat(P.stainless).box(x, h, z - 0.075, w, 0.012, 0.15, 0.002).box(x, h - 0.07, z - 0.03, w * 0.9, 0.01, 0.01, 0.002);
    const row = Math.floor(w / 0.095); for (let j = 0; j < row; j++) { const u = x - w / 2 + 0.05 + j * 0.095, m = (i * 5 + j * 3) % 9; if (m === 4) k.mat(P.paper).box(u, h + 0.05, z - 0.08, 0.085, 0.085, 0.11, 0.003); else if (m === 7) continue; else k.mat(cans[m]!).cyl([u, h + 0.006, z - 0.08], [u, h + 0.075 + 0.016 * (j % 3), z - 0.08], 0.031, 0.031, 9, 'top').mat(j % 2 ? P.black : P.stainless).cyl([u, h + 0.075 + 0.016 * (j % 3), z - 0.08], [u, h + 0.093 + 0.016 * (j % 3), z - 0.08], 0.032, 0.03, 9, 'top'); }
    for (let j = 0; j < 3; j++) { const u = x - w * 0.3 + j * w * 0.3, e = h - 0.075; k.mat(P.stainless).cyl([u, e, z - 0.04], [u, e - 0.15, z - 0.04], 0.004, 0.004, 5); if (j === 0) k.ball([u, e - 0.175, z - 0.045], [0.036, 0.026, 0.036], 8, 5); else if (j === 1) k.box(u, e - 0.19, z - 0.04, 0.07, 0.09, 0.003, 0.001); else k.ball([u, e - 0.185, z - 0.045], [0.022, 0.04, 0.022], 7, 5); }
  });
  { const x = b - 0.02, y0 = s0 + 0.32; k.mat(P.stainless).box(x, y0, 0.1, 0.02, 0.02, 0.34, 0.003).mat(P.paper).cyl([x - 0.07, y0 - 0.02, 0.0], [x - 0.07, y0 - 0.02, 0.24], 0.06, 0.06, 12); } // kitchen roll on the end wall
}
/** Board with the menu, lower right corner for the reader at (x, y): title, dishes, prices. */
function menu(k: Kit, t: Truck, x: number, y: number, w: number, h: number): void {
  const [title, ...rows] = t.menu as [string, ...[string, string][]], z = 0.026; k.mat(P.stainless).box(x + w / 2, y + h / 2, 0.01, w + 0.03, h + 0.03, 0.02, 0.004, 'Z'); k.mat(P.ink).rect(x, y, w, h, 0.022); if (!k.mid) return;
  const p = Math.min(0.128, (h - 0.24) / rows.length), c = Math.min(p * 0.56, (w - 0.1) / 15.5 / 0.82 * 1.12); k.mat(t.halal ? T.leaf : T.tomato).rect(x, y + h - 0.17, w, 0.17, 0.024); k.mat(P.white); text(k, title, x + w / 2, y + h - 0.135, Math.min(0.1, (w - 0.1) / title.length * 1.15), { z, align: 'c', weight: 1.3, keep: true });
  rows.forEach(([a, b], i) => { const v = y + h - 0.2 - (i + 0.82) * p; k.mat(P.cream); text(k, a, x + 0.05, v, c, { z, weight: 1.1, narrow: 0.7 }); k.mat(T.sun); text(k, `$${b.replace('.', '-')}`.replace('-50', ''), x + w - 0.05 - (b.includes('.') ? c * 0.95 : 0), v, c, { z, align: 'r', weight: 1.2, narrow: 0.7 }); if (b.includes('.') && k.near) text(k, '50', x + w - 0.045, v + c * 0.45, c * 0.55, { z, align: 'r', weight: 1.2, narrow: 0.7 }); });
}
function awning(k: Kit, t: Truck): void {
  const [w0, w1, , s1] = t.win, D = t.box[3], m = (w0 + w1) / 2, L = w1 - w0, c = t.cloth ?? [P.clothCream];
  if (t.awning === 'flap') k.at(m4.mul(m4.translate(m, s1 + 0.03, -D - 0.012), m4.rotX(0.2)), (q) => { q.mat(t.up).box(0, 0, -0.46, L + 0.06, 0.035, 0.92, 0.01); if (!q.mid) return; q.mat(P.stainless); for (const s of [-1, 1]) q.tube([[s * (L / 2 - 0.04), -0.02, -0.66], [s * (L / 2 - 0.02), -0.56, -0.13]], 0.012, 6); q.mat(P.led).box(0, -0.024, -0.5, L * 0.7, 0.012, 0.05, 0, 'Y'); if (t.box[2] - s1 < 0.7) q.at(m4.mul(m4.translate(0, 0.11, -0.93), m4.rotX(-0.2)), (f) => { f.mat(t.low).box(0, 0, 0, L, 0.2, 0.025, 0.004); f.front(0, 0, -0.0165, (c) => { c.mat(t.sub[1]); text(c, t.sub[0], 0, -0.05, Math.min(0.12, (L - 0.2) / t.sub[0].length * 1.2), { align: 'c', weight: 1.3, keep: true }); }); }); });
  else if (t.awning === 'cloth') { // stripes with a scalloped edge on two arms
    const n = k.pick(Math.round(L / 0.24), Math.round(L / 0.24), 4), g = (L + 0.08) / n, y0 = s1 + 0.34, y1 = s1 - 0.02, z0 = -D - 0.012, z1 = -D - 1.05; for (let i = 0; i < n; i++) { const a = m - L / 2 - 0.04 + i * g, b = a + g, up: V3 = [0, 0.945, -0.327]; k.mat(c[i % c.length]!); for (const s of [1, -1]) { const e = s > 0 ? 0 : -0.006, v = ([[a, y0 + e, z0], [b, y0 + e, z0], [b, y1 + e, z1], [a, y1 + e, z1]] as V3[]).map((p, j) => k.g.v(p, [up[0] * s, up[1] * s, up[2] * s], j % 2, j > 1 ? 1 : 0)); if (s > 0) { k.g.tri(v[0]!, v[1]!, v[2]!); k.g.tri(v[0]!, v[2]!, v[3]!); } else { k.g.tri(v[0]!, v[2]!, v[1]!); k.g.tri(v[0]!, v[3]!, v[2]!); } } k.front((a + b) / 2, y1, z1, (q) => { const l: V2[] = [[-g / 2, 0], [-g / 2, -0.1], ...(q.mid ? [[-g * 0.25, -0.16], [0, -0.18], [g * 0.25, -0.16]] as V2[] : []), [g / 2, -0.1], [g / 2, 0]]; q.poly(l); }); }
    k.mat(P.stainless).cyl([m - L / 2 - 0.04, y1, z1 + 0.01], [m + L / 2 + 0.04, y1, z1 + 0.01], 0.014, 0.014, 6); if (k.mid) for (const s of [-1, 1]) k.tube([[m + s * (L / 2 + 0.055), s1 - 0.5, -D], [m + s * (L / 2 + 0.02), y1 - 0.015, z1 + 0.02]], 0.012, 5);
  } else { const y = t.box[2] - 0.2; k.mat(P.white).box(m, y, -D - 0.07, L + 0.7, 0.12, 0.13, 0.03); if (k.near) { k.mat(c[0]!).cyl([m - L / 2 - 0.3, y - 0.03, -D - 0.15], [m + L / 2 + 0.3, y - 0.03, -D - 0.15], 0.045, 0.045, 10); k.mat(P.charcoal); for (const s of [-1, 1]) k.box(m + s * (L / 2 + 0.36), y, -D - 0.08, 0.03, 0.15, 0.16, 0.006); } }
  if (t.lamps && k.mid) { const n = k.pick(11, 6, 0), out = t.awning === 'cloth' ? -D - 1.06 : t.awning === 'roll' ? -D - 0.07 : -D - 0.92, y = t.awning === 'cloth' ? s1 - 0.22 : t.awning === 'roll' ? t.box[2] - 0.27 : s1 + 0.16, at = (u: number): V3 => [w0 + L * u, y - 0.07 * Math.abs(Math.sin(u * Math.PI * 4)), out]; if (k.near) k.mat(P.black).tube(k.path(24, at), 0.005, 3); k.mat(P.globe); for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n); k.ball([p[0], p[1] - 0.035, p[2]], 0.032, 6, 4); } }
}
function truck(k: Kit, id: TruckId, shut = false): void {
  const t = TRUCKS[id], [a, b, top, D] = t.box, [w0, w1, s0, s1] = t.win, o = outline(t, k), hole: Rect = [w0, s0, w1, s1], own = t.body === 'step' || t.body === 'bus' || t.body === 'van', E = 0.004;
  const body = own ? clipX(o.line, a, 1) : o.line, cab: V2[] = own ? clipX(o.line, a, -1) : [], below = flipY(clipX(flipY(small(body, k.near ? 0.045 : 0)), t.split, -1)); shell(k, body, D, t.up, shut ? undefined : hole, 0.045, [t.low, t.split]);
  // cab
  if (own) shell(k, cab, D, t.cab); else if (t.body === 'box') { const f = o.wheels[0]!, g: [V2, V2] = [[a - 0.84, 1.52], [a - 0.4, 2.3]], n = o.nose, l: V2[] = [[a - 0.03, 0.52], [a - 0.03, 2.42], [a - 0.32, 2.42], g[1], g[0], [n + 0.12, 1.34], [n, 1.18], [n - 0.02, 0.52], ...[...archOf(f, k)].reverse()]; shell(k, l, 0.96, t.cab); o.glass = g; o.door = [[a - 0.14, 1.42], [a - 0.72, 1.46], [a - 0.36, 2.22], [a - 0.14, 2.24]]; }
  const half = own ? D : 0.96, n = o.nose;
  if (o.glass) { const [p, q] = o.glass, dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy), G = (u: number, z: number): V3 => [p[0] + dx * u - (dy / l) * 0.006, p[1] + dy * u + (dx / l) * 0.006, z]; k.mat(P.glass); for (const s of [-1, 1]) { const i = s < 0 ? -half + 0.12 : 0.03, j = s < 0 ? -0.03 : half - 0.12; k.g.quad(G(0.08, i), G(0.08, j), G(0.92, j), G(0.92, i)); } if (k.near) { k.mat(P.black); for (const s of [-1, 1]) k.tube([G(0.05, s * 0.42), G(0.5, s * 0.2)], 0.008, 4); } }
  if (o.door) { const d = o.door; k.mat(P.glass); k.front(0, 0, -half - E, (q) => q.poly(mirror(d))); k.move(0, 0, half + E, (q) => q.poly(d)); if (k.near) { k.mat(P.black); const sill = Math.min(...d.map((v) => v[1])) - 0.9; for (const s of [-1, 1]) k.box(d[0]![0] - 0.02, sill + 0.72, s * (half + 0.012), 0.12, 0.03, 0.02, 0.004); } }
  if (t.body !== 'trailer') { // face
    const van = t.body === 'van', y = van ? 0.72 : 0.96, bx = n - (van ? 0.03 : 0.02); k.at(m4.mul(m4.translate(bx, y, 0), m4.rotY(-H2)), (q) => { q.mat(P.black).poly(q.rr(half * 1.05, van ? 0.16 : 0.34, 0.04, 3), 0.004); if (q.mid) { q.mat(P.chrome); for (let i = 0; i < q.pick(5, 3, 0); i++) q.rect(-half * 0.5, -(van ? 0.055 : 0.13) + i * q.pick(van ? 0.028 : 0.065, van ? 0.05 : 0.12, 1), half, 0.012, 0.008); } for (const s of [-1, 1]) { q.mat(P.chrome).dot(s * (half - 0.22), 0.02, van ? 0.1 : 0.13, 0.006, 16); q.mat(P.boxWhite).dot(s * (half - 0.22), 0.02, van ? 0.08 : 0.1, 0.011, 16); q.mat(P.hazard).rect(s * (half - 0.22) - 0.07, van ? -0.16 : -0.23, 0.14, 0.055, 0.008); } });
    k.mat(t.trim).box(n - 0.07, van ? 0.44 : 0.6, 0, 0.13, 0.18, half * 2 + 0.02, 0.03); if (k.near) { k.at(m4.mul(m4.translate(n - 0.138, van ? 0.44 : 0.6, 0), m4.rotY(-H2)), (q) => { q.mat(P.white).rect(-0.155, -0.075, 0.31, 0.15, 0); q.mat(P.blue); text(q, `V${15 + (id.length % 3)}-${200 + id.length * 7}`, 0, -0.045, 0.075, { z: 0.003, align: 'c' }); }); }
    if (k.mid) for (const s of [-1, 1]) { const mx = o.glass![0][0] + 0.08, my = o.glass![0][1] + 0.42; k.mat(P.charcoal).tube([[mx + 0.12, my - 0.3, s * half], [mx, my - 0.22, s * (half + 0.12)], [mx, my + 0.12, s * (half + 0.12)]], 0.012, 5).box(mx, my, s * (half + 0.13), 0.05, 0.3, 0.17, 0.015); }
    if (own && !van && k.mid) { k.mat(P.hazard); for (let i = 0; i < 5; i++) k.box(o.glass![1][0] + 0.05, top - 0.07, (i - 2) * 0.34, 0.05, 0.035, 0.09, 0.006); }
  }
  // running gear
  k.mat(P.charcoal).box((n + b) / 2, o.y0 - 0.02, 0, b - n - 0.2, 0.12, D * 1.35, 0); for (const x of o.wheels) for (const s of [-1, 1]) wheel(k, x, o.r, s * ((x < a && !own ? 0.96 : D) - 0.03), t.trim === P.charcoal ? P.greyLight : t.trim);
  if (t.body === 'trailer') { k.mat(P.charcoal); const f = a - 1.25; k.prism('y', [[a, -0.6], [a, -0.5], [f + 0.1, 0.05], [f, 0.05], [f, -0.05], [f + 0.02, -0.05]], 0.44, 0.52).prism('y', [[a, 0.6], [f + 0.02, 0.05], [f, 0.05], [f, -0.05], [f + 0.1, -0.05], [a, 0.5]], 0.45, 0.53).cyl([f + 0.22, 0, 0], [f + 0.22, 0.8, 0], 0.03, 0.03, 8).box(f - 0.04, 0.54, 0, 0.2, 0.1, 0.12, 0.02); propane(k, a - 0.3, -0.17, 0.53); propane(k, a - 0.3, 0.17, 0.53); for (const s of [-1, 1]) k.mat(P.castIron).cyl([b - 0.25, 0, s * 0.8], [b - 0.25, 0.5, s * 0.8], 0.025, 0.025, 6); }
  // roof: cap, fan, vents
  const r0 = own ? a - 0.1 : a; k.mat(t.roof).prism('x', [[-D + 0.07, top - 0.03], [-D + 0.07, top + 0.018], [-D + 0.16, top + 0.04], [0, top + 0.06], [D - 0.16, top + 0.04], [D - 0.07, top + 0.018], [D - 0.07, top - 0.03]], r0 + 0.07, b - 0.07, { crease: 50 });
  if (t.roofFan < 5) { k.mat(P.galv).turn(t.roofFan, 0.35, [[0.17, top + 0.02], [0.17, top + 0.24], [0.3, top + 0.27], [0.31, top + 0.36], [0.2, top + 0.44], [0, top + 0.46]], 14); if (k.mid) { k.mat(P.white).box(t.roofFan - 1.15, top + 0.15, 0, 0.72, 0.24, 0.72, 0.04); k.mat(P.galv).cyl([t.roofFan + 0.7, top, 0.1], [t.roofFan + 0.7, top + 0.34, 0.1], 0.05, 0.05, 8).cyl([t.roofFan + 0.7, top + 0.36, 0.1], [t.roofFan + 0.7, top + 0.4, 0.1], 0.1, 0.03, 8); } }
  else { const x = -0.3, y = top + 0.05; k.mat(T.bun).turn(x, 0, [[0.03, y], [0.24, y + 0.62], [0.27, y + 0.63], [0.27, y + 0.7], [0.2, y + 0.7]], 16); k.mat(P.white).turn(x, 0, [[0.27, y + 0.7], [0.32, y + 0.78], [0.28, y + 0.87], [0.25, y + 0.88], [0.27, y + 0.95], [0.2, y + 1.03], [0.17, y + 1.03], [0.18, y + 1.09], [0.08, y + 1.18], [0, y + 1.26]], 18); k.mat(T.tomato).ball([x + 0.04, y + 1.2, 0], 0.07, 10, 7); }
  // rear: door, lamps, bumper with gas and generator
  k.at(m4.mul(m4.translate(b, 0, 0), m4.rotY(H2)), (q) => { q.mat(t.low).rect(-D + 0.05, o.y0 + 0.04, 2 * D - 0.1, t.split - o.y0 - 0.04, E); q.mat(P.greyLight).box(0.25, 1.62, 0.014, 0.8, 1.82, 0.02, 0.004); if (q.mid) { q.mat(P.glass).rect(0.02, 1.95, 0.46, 0.36, 0.027); q.mat(P.charcoal).box(-0.09, 1.5, 0.035, 0.04, 0.16, 0.03, 0.006); for (const s of [-1, 1]) { q.mat(P.boxRed).box(s * (D - 0.13), 1.0, 0.012, 0.1, 0.22, 0.02, 0.004); q.mat(P.hazard).rect(s * (D - 0.13) - 0.05, 1.15, 0.1, 0.07, 0.01); } q.mat(P.white).rect(-0.72, 0.84, 0.31, 0.15, 0.01); } });
  if (t.body !== 'trailer') { k.mat(P.charcoal).box(b + 0.22, 0.52, 0, 0.44, 0.06, 1.9, 0.01); if (k.mid) { propane(k, b + 0.24, 0.72, 0.55); if (t.body !== 'van') propane(k, b + 0.24, 0.4, 0.55); } if (t.gen) generator(k, b + 0.23, 0.55, -0.42, t.gen); } else if (t.gen) generator(k, a - 0.75, 0.53, 0, t.gen);
  // paint on the side of the pavement
  k.front(0, 0, -D, (q) => {
    q.mat(t.low).poly(mirror(below), E); if (q.mid) q.mat(t.line).rect(-b + 0.05, t.split, b - a - 0.05, 0.035, E * 1.5); const low: Rect = [-b + 0.06, o.y0 + 0.05, -a - 0.06, t.split - 0.02];
    // the name stands between the wheels, as large as it fits
    const [nm, font, big, face, shade] = t.name, free = spans(low, o.wheels), [f0, f1] = free.reduce((p, c) => (c[1] - c[0] > p[1] - p[0] ? c : p)), wide = lettersWidth(font, nm, 1), h = Math.min(big, ((f1 - f0 - 0.16) / wide) * 1.12), sx = Math.min(1, (f1 - f0 - 0.16) / (wide * h)), pat = t.lowPattern, ph = pat && pat[0] !== 'stars' ? pat[2] : 0, ny = Math.max(low[1] + 0.05, (low[1] + t.split - 0.03 - h) / 2 + (pat?.[0] === 'bands' ? 0.05 : 0)), white = t.name[4] === undefined || [T.leaf, T.tomato, T.sea, T.sky, T.aqua, T.pink].includes(t.low);
    if (pat && q.mid) for (const [i, j] of free) if (pat[0] === 'bands') wrap(q, 'bands', [i, low[1], j, low[1] + ph], E * 2, pat[1]); else if (j - i < f1 - f0) { const m = (low[1] + t.split) / 2; wrap(q, pat[0], [i + 0.05, m - pat[2] / 2, j - 0.05, m + pat[2] / 2], E * 2, pat[1]); }
    word(q, font, nm, (f0 + f1) / 2, ny, h, E * 3.5, white ? P.white : face, white ? (face === T.tomato && t.low !== T.tomato ? T.tomato : P.black) : shade, { sx });
    // above the window
    const [sub, sc] = t.sub; if (top - s1 > 0.5 && !(t.awning === 'flap' && !shut && top - s1 < 0.7)) { q.mat(sc === P.white && (t.up === P.white || t.up === T.sun) ? t.low : sc); const roll = t.awning === 'roll', sh = Math.min(roll ? 0.14 : 0.17, (b - a - 1) / sub.length * 1.15); text(q, sub, -(w0 + w1) / 2, roll ? s1 + 0.13 : top - 0.3, sh, { z: E, align: 'c', weight: 1.35, keep: true }); }
    if (t.pattern[0] === 'drips') wrap(q, 'drips', [-b + 0.06, top - 0.36, -a - 0.03, top - 0.06], E, t.pattern[1]); else if (t.pattern[0] !== 'none') { wrap(q, t.pattern[0], [-w0 + 0.12, t.split + 0.05, -a - 0.05, top - 0.12], E, t.pattern[1]); }
    // between cab and window: what there is, and the green badge
    const cx = -(a + w0) / 2, cw = w0 - a; q.mat(P.white); if (t.halal) { badge(q, cx, 1.98, Math.min(0.4, cw * 0.36), E * 4); if (q.mid && s1 - 1.3 > 0.7) food(q, t.food[0], cx, 1.42, 0.3, E * 4); } else food(q, t.food[0], cx - 0.04, 1.75, Math.min(0.62, cw * (t.food[0] === 'dog' ? 0.46 : 0.58)), E * 4);
    const x0 = -w1 - (t.awning === 'cloth' ? 0.3 : 0.14) - t.board[1]; menu(q, t, x0, 1.2, t.board[1], 1.12); const rest = -x0; if (b - rest > 0.55 && t.food[1]) food(q, t.food[1], -(rest + b) / 2, 1.72, Math.min(0.55, (b - rest) * 0.55), E * 4);
    if (!q.mid) return; if (q.near) { q.mat(P.white).rect(-w0 + 0.03, 1.62, 0.12, 0.16, E * 6); q.mat(T.leaf).rect(-w0 + 0.035, 1.685, 0.11, 0.055, E * 7); q.mat(P.white); text(q, 'PASS', -w0 + 0.09, 1.698, 0.026, { z: E * 8, align: 'c', weight: 1.2 }); }
    q.mat(P.stainless); for (const [u, v, w, h2] of [[-(w0 + w1) / 2, s1 + 0.015, w1 - w0 + 0.08, 0.04], [-w0 + 0.02, (s0 + s1) / 2, 0.04, s1 - s0], [-w1 - 0.02, (s0 + s1) / 2, 0.04, s1 - s0]] as const) q.box(u, v, 0.012, w, h2, 0.03, 0.004);
    if (t.side === 'glass' && !shut) { const g = PANE; q.mat(P.stainless).stroke([[-w1 + 0.01, s0 + 0.02], [-w1 + g, s0 + 0.02], [-w1 + g, s1 - 0.02], [-w1 + 0.01, s1 - 0.02]], 0.035, -0.01, true); q.mat(P.glass).rect(-w1 + 0.03, s0 + 0.04, g - 0.06, s1 - s0 - 0.08, -0.014); }
    if (shut) { const flap = t.awning === 'flap'; q.mat(flap ? t.up : P.greyLight).box(-(w0 + w1) / 2, (s0 + s1) / 2, 0.012, w1 - w0, s1 - s0, 0.024, 0.004); if (q.near && !flap) { q.mat(P.grey); for (let y = s0 + 0.06; y < s1 - 0.03; y += 0.075) q.rect(-w1 + 0.02, y, w1 - w0 - 0.04, 0.012, 0.026); } if (q.near) q.mat(P.charcoal).box(-(w0 + w1) / 2, s0 + 0.05, 0.035, 0.14, 0.035, 0.02, 0.004); }
    if (t.led && q.mid && !shut) { const lw = 0.13 * t.led.length + 0.06; q.mat(P.black).box(-w1 + lw / 2 + 0.06, s1 - 0.13, -0.03, lw, 0.17, 0.03, 0.004); q.mat(t.led === 'HALAL' ? T.ledGreen : T.ledRed); text(q, t.led, -w1 + lw / 2 + 0.06, s1 - 0.175, 0.095, { z: -0.012, align: 'c', weight: 1.1, keep: true }); }
  });
  // side of the street: the name large, pictures left and right of it
  k.move(0, 0, D, (q) => {
    q.mat(t.low).poly(below, E); if (q.mid) q.mat(t.line).rect(a + 0.05, t.split, b - a - 0.05, 0.035, E * 1.5); if (t.lowPattern && q.mid) for (const s of spans([-b + 0.06, 0, -a - 0.06, 0], o.wheels)) wrap(q, t.lowPattern[0], [-s[1], t.split - 0.08 - t.lowPattern[2], -s[0], t.split - 0.08], E * 2, t.lowPattern[1]);
    const L = b - a, [nm, font, , face, shade] = t.name, pic = Math.min(0.78, L * 0.17), tx = a + 0.25 + pic * 1.5, room = b - tx - 0.2, h = Math.min(0.62, room / lettersWidth(font, nm, 1)); if (t.pattern[0] === 'drips') wrap(q, 'drips', [a + 0.03, top - 0.5, b - 0.06, top - 0.06], E, t.pattern[1]); else if (t.pattern[0] !== 'none') wrap(q, t.pattern[0], [a + 0.05, t.split + 0.05, tx - 0.12, top - 0.12], E, t.pattern[1]);
    food(q, t.food[0], a + 0.16 + pic * 0.72, (t.split + top) / 2, pic, E * 4); word(q, font, nm, (tx + b - 0.2) / 2, (t.split + top) / 2 - h * 0.15, h, E * 3, face, shade); q.mat(t.up === P.white || t.up === T.sun ? t.low : t.sub[1]); text(q, t.sub[0], (tx + b - 0.2) / 2, (t.split + top) / 2 - h * 0.15 - 0.3, Math.min(0.16, room / t.sub[0].length * 1.1), { z: E, align: 'c', weight: 1.3, keep: true }); if (t.halal) badge(q, b - 0.42, t.split + 0.38, 0.3, E * 5); if (q.mid) { const vx = spans([-b, 0, -a, 0], o.wheels).map(([i, j]) => -(i + j) / 2)[0] ?? 0; q.mat(P.plastic).box(vx, o.y0 + 0.26, 0.012, 0.56, 0.28, 0.016, 0.003); if (q.near) { q.mat(P.grey); for (let i = 0; i < 6; i++) q.rect(vx - 0.25, o.y0 + 0.15 + i * 0.04, 0.5, 0.018, 0.022); } }
  });
  if (shut) { if (t.awning === 'roll') awning(k, { ...t, lamps: false }); return; }
  kitchen(k, t); awning(k, t);
  // shelf with sauces and napkins outside
  k.mat(P.stainless).box((w0 + w1) / 2, s0 - 0.03, -D - 0.13, w1 - w0 + 0.12, 0.025, 0.26, 0.006); if (!k.mid) return; if (k.near) for (const x of [w0 + 0.12, w1 - 0.12]) k.tube([[x, s0 - 0.05, -D - 0.22], [x, s0 - 0.24, -D - 0.005]], 0.008, 5);
  const sauce = t.halal ? [P.white, P.white, T.tomato, T.leaf] : t.gear.includes('freezer') && id === 'truck_icecream' ? [T.crust, T.tomato] : [T.tomato, T.sun, P.white, T.leaf]; sauce.forEach((c, i) => bottle(k, w1 - 0.16 - i * 0.085, s0 - 0.017, -D - 0.16, c, 1.15)); k.mat(P.charcoal).box(w0 + 0.2, s0 + 0.045, -D - 0.13, 0.14, 0.12, 0.13, 0.012); if (k.near) { k.mat(P.paper).box(w0 + 0.2, s0 + 0.05, -D - 0.2, 0.09, 0.06, 0.02, 0.004); k.mat(P.frost).cyl([w0 + 0.4, s0 - 0.017, -D - 0.15], [w0 + 0.4, s0 + 0.1, -D - 0.15], 0.05, 0.055, 10, false); k.mat(P.white); for (let i = 0; i < 5; i++) k.cyl([w0 + 0.38 + (i % 3) * 0.018, s0 - 0.01, -D - 0.16 + (i % 2) * 0.02], [w0 + 0.375 + (i % 3) * 0.025, s0 + 0.15, -D - 0.165 + (i % 2) * 0.03], 0.004, 0.006, 4, false); }
  // on the pavement: a bin, and today's word in chalk
  const kerb = 0.15, pz = -HALF - GAP; k.mat(P.greyGreen).turn(a - 0.25, pz - 0.36, [[0.21, kerb], [0.24, kerb + 0.78], [0.255, kerb + 0.79], [0.255, kerb + 0.83], [0.17, kerb + 0.85]], 16); k.mat(P.black).turn(a - 0.25, pz - 0.36, [[0.235, kerb + 0.7], [0, kerb + 0.7]], 12);
  k.move(b + 0.3, kerb, pz - 0.55, (q) => { for (const s of [0, Math.PI]) q.at(m4.mul(m4.mul(m4.translate(0, 0, 0), m4.rotY(s)), m4.mul(m4.translate(0, 0, -0.2), m4.rotX(0.2))), (c) => { c.mat(P.slat).box(0, 0.47, 0, 0.56, 0.94, 0.024, 0.004); c.mat(P.ink).box(0, 0.5, -0.012, 0.48, 0.8, 0.008, 0); c.front(0, 0.5, -0.0175, (f) => { t.chalk.forEach((w, i) => { f.mat([P.white, T.sun, T.pink][i % 3]!); text(f, w, 0, 0.2 - i * 0.2, Math.min(0.11, 0.44 / w.length * 1.2), { align: 'c', weight: 0.8, keep: true }); }); if (f.near) f.mat(P.white).stroke([[-0.18, 0.345], [0, 0.352], [0.18, 0.343]], 0.007).stroke([[-0.12, -0.34], [0.02, -0.334], [0.13, -0.342]], 0.007); }); }); }, 0.25);
}
const archOf = (x: number, k: Kit): V2[] => { const n = k.pick(8, 5, 2), r = 0.52, y0 = 0.52, yc = 0.42, w = Math.sqrt(r * r - 0.01), s = Math.asin(0.1 / r); return [[x + w, y0], ...Array.from({ length: n - 1 }, (_, i): V2 => { const q = s + ((Math.PI - 2 * s) * (i + 1)) / n; return [x + Math.cos(q) * r, yc + Math.sin(q) * r]; }), [x - w, y0]]; };
/** Stretches of the lower band that no wheel arch cuts into, seen from the pavement (−x). */
function spans([a, , b]: Rect, wheels: number[]): [number, number][] { const w = wheels.map((x) => -x).sort((p, q) => p - q), out: [number, number][] = []; let at = a; for (const x of w) { if (x - 0.58 > at + 0.3) out.push([at, Math.min(b, x - 0.58)]); at = Math.max(at, x + 0.58); } if (b > at + 0.3) out.push([at, b]); return out.filter(([p, q]) => q - p > 0.3); }
function generator(k: Kit, x: number, y: number, z: number, c: number): void { k.mat(c).box(x, y + 0.24, z, 0.36, 0.34, 0.56, 0.03); if (!k.mid) return; k.mat(P.charcoal).box(x, y + 0.04, z, 0.38, 0.06, 0.6, 0.01).box(x + 0.185, y + 0.24, z, 0.012, 0.22, 0.4, 0.002); if (k.near) for (const s of [-1, 1]) k.tube(k.fillet([[x - 0.19, y + 0.04, z + s * 0.29], [x - 0.19, y + 0.47, z + s * 0.29], [x + 0.19, y + 0.47, z + s * 0.29], [x + 0.19, y + 0.04, z + s * 0.29]], 0.05, 2), 0.014, 5); }

const spec = (id: TruckId): PropSpec => { const t = TRUCKS[id]; return { lodDist: [18, 60], maxDist: 420, solid: 1.35, lights: [{ pos: [(t.win[0] + t.win[1]) / 2, 2.0, -t.box[3] - 0.55], color: [1, 0.82, 0.58], intensity: 5, range: 9 }], build: (k) => truck(k, id) }; };
export const FOOD_TRUCKS = Object.fromEntries((Object.keys(TRUCKS) as TruckId[]).map((id) => [id, spec(id)])) as Record<TruckId, PropSpec>;
/** With the shutter down, awning, lamps and board put away. */
export const shutTruck = (id: TruckId) => ([0, 1, 2] as const).map((l) => { const k = new Kit(l); truck(k, id, true); return k.g; });
/** What stops a walker, and carries one: the body without the awning, under which people stand. */
export const solidTruck = (id: TruckId) => { const k = new Kit(1), t = TRUCKS[id]; truck(k, id, true); k.mat(P.stainless).box((t.win[0] + t.win[1]) / 2, COUNTER - 0.03, -t.box[3] - 0.13, t.win[1] - t.win[0], 0.03, 0.26, 0); k.box(t.box[0] - 0.25, 0.5, -HALF - GAP - 0.36, 0.4, 1, 0.4, 0).box(t.box[1] + 0.3, 0.55, -HALF - GAP - 0.55, 0.5, 1.1, 0.5, 0); return k.g; };
/** The fan on the roof, or for the ice cream van, which has none, a place far below the road. */
export const roofFan = (id: TruckId): V3 => { const t = TRUCKS[id]; return t.roofFan < 5 ? [t.roofFan, t.box[2] + 0.5, 0.35] : [0, -30, 0]; };
/** For previews: `bun tools/preview.ts src/models/props/food-trucks.ts previewTruck --args '["truck_jerk"]'`. */
export const previewTruck = (id: TruckId, lod: 0 | 1 | 2 = 0, shut = false) => { const k = new Kit(lod); truck(k, id, shut); return k.g; };
