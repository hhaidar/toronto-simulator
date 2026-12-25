/**
 * What a streetcar of the TTC has written on it: the amber dot-matrix displays at the front, the rear and in the side windows, the number of the run low in
 * the windscreen, and the number of the car. All of it is drawn by the shader (src/render/wgsl/blinds.wgsl), so that every car can show its own without a
 * texture: which line comes in the colour of the instance (FACE_TINTS in src/shared/ttc.ts), the car and its run from its seed.
 */
import type { Geo, V2, V3 } from '../../../core/geo.ts';
import { v3 } from '../../../core/geo.ts';
import { defineMaterial, Emit } from '../../../core/materials.ts';
import { DOTS } from '../../../render/led.ts';
import { FACES } from '../../../shared/ttc.ts';

export const BLIND = {
  /** the panel of a display: black glass, and the dots that are lit */ led: defineMaterial('vehicle.sign.led', { color: [0.014, 0.014, 0.016], rough: 0.09, plate: true, emissive: [1, 0.52, 0.045], emit: 7, channel: Emit.Always, noSnow: true }),
  /** the number of the car on its red and on its white paint */ onRed: defineMaterial('vehicle.fleet.red', { color: [0.77, 0.055, 0.08], rough: 0.03, plate: true }), onWhite: defineMaterial('vehicle.fleet.white', { color: [0.86, 0.87, 0.87], rough: 0.03, plate: true }),
};
/** Size of the displays in dots, and of a dot in metres: at the ends, in the side windows, the number of the run. The shader has them from here. */
export const MATRIX = { end: [128, 22, 0.0115], side: [124, 12, 0.0075], run: [17, 16, 0.0115] } as const;
/** What a panel shows; 8 of them to a step of uv.x, below that are number plates. Numbers of cars at the rear say so, the shader has to know which section it is on. */
export const SHOW = { End: 1, Side: 2, Run: 3, Car: 4, CarRear: 5 } as const;
/** A flat or curved sheet on the skin of a body: `at` gives the place and the way out for metres to the right of its middle and up, for whoever reads it; `unit` is what uv counts in, see blinds.wgsl. */
export function sheet(g: Geo, at: (u: number, v: number) => { p: V3; n: V3 }, w: number, h: number, show: number, mat: number, up = 0.004, cols = 1, unit = 1): void {
  const P = (u: number, v: number): V3 => { const q = at(u, v); return v3.add(q.p, v3.scale(q.n, up)); };
  g.use(mat); for (let i = 0; i < cols; i++) { const a = (i / cols - 0.5) * w, b = ((i + 1) / cols - 0.5) * w, t = (u: number, v: number): V2 => [show * 8 + 4 + u / unit, v / unit]; g.quad(P(a, -h / 2), P(b, -h / 2), P(b, h / 2), P(a, h / 2), [t(a, -h / 2), t(b, -h / 2), t(b, h / 2), t(a, h / 2)]); }
}
/** Words set flat on a skin, as strokes; `at` as for a sheet. */
export function written(g: Geo, at: (u: number, v: number) => { p: V3; n: V3 }, quads: V2[][], mat: number, up = 0.005): void { g.use(mat); for (const q of quads) { const l = q.map(([u, v]) => { const h = at(u, v); return v3.add(h.p, v3.scale(h.n, up)); }); g.quad(l[0]!, l[1]!, l[2]!, l[3]!); } }
/** What the city's streetcars ask of the drivers behind them, in lines from corner to corner; one unit is the height of a capital. */
const ASK: Record<string, [width: number, ...lines: number[][]]> = {
  W: [0.92, [0.04, 1, 0.24, 0, 0.46, 0.9, 0.68, 0, 0.88, 1]], Y: [0.7, [0.04, 1, 0.35, 0.44, 0.66, 1], [0.35, 0.44, 0.35, 0]], e: [0.56, [0.06, 0.36, 0.5, 0.36, 0.47, 0.56, 0.28, 0.66, 0.09, 0.54, 0.05, 0.33, 0.1, 0.1, 0.28, 0, 0.48, 0.1]], s: [0.52, [0.46, 0.56, 0.26, 0.67, 0.08, 0.55, 0.12, 0.38, 0.4, 0.3, 0.46, 0.13, 0.27, 0, 0.05, 0.1]],
  t: [0.36, [0.16, 0.88, 0.16, 0.1, 0.32, 0.01], [0.02, 0.63, 0.32, 0.63]], o: [0.58, [0.29, 0.66, 0.08, 0.54, 0.05, 0.33, 0.08, 0.12, 0.29, 0, 0.5, 0.12, 0.53, 0.33, 0.5, 0.54, 0.29, 0.66]], p: [0.58, [0.07, 0.66, 0.07, -0.3], [0.07, 0.5, 0.29, 0.66, 0.5, 0.54, 0.53, 0.33, 0.5, 0.12, 0.29, 0, 0.07, 0.14]], u: [0.56, [0.07, 0.66, 0.07, 0.15, 0.24, 0, 0.48, 0.16], [0.48, 0.66, 0.48, 0]], '.': [0.28, [0.12, 0, 0.12, 0.05]], ' ': [0.3],
};
/** The same words as strokes for `written`, centred, `h` high. */
export function asked(s: string, h: number, stroke = 0.17): V2[][] {
  const out: V2[][] = [], gap = 0.1, w = [...s].reduce((q, c) => q + ASK[c]![0] + gap, -gap); const k = stroke / 2; let x = -w / 2;
  for (const c of s) { const [wide, ...lines] = ASK[c]!; for (const l of lines) for (let i = 0; i + 3 < l.length; i += 2) { const ax = l[i]!, ay = l[i + 1]!, bx = l[i + 2]!, by = l[i + 3]!, d = Math.hypot(bx - ax, by - ay) || 1, ex = ((bx - ax) / d) * k, ey = ((by - ay) / d) * k; out.push([[ax - ex + ey, ay - ey - ex], [bx + ex + ey, by + ey - ex], [bx + ex - ey, by + ey + ex], [ax - ex - ey, ay - ey + ex]].map(([u, v]) => [(x + u!) * h, (v! - 0.42) * h] as V2)); } x += wide + gap; }
  return out;
}
/** The board itself with a dark edge round its dots. */
export const board = (k: keyof typeof MATRIX): V2 => { const [w, h, d] = MATRIX[k]; return [(w + 3) * d, (h + 2) * d]; };

// ------------------------------------------------------------------------------------------------ dots

/** Small letters, eight dots high like the capitals; the column of dots, top dot in the lowest bit. Y is a small capital, as on the cars. */
const SMALL: Record<string, string> = { a: '6494949478', d: '70888888ff', e: '70a8a8a8b0', f: '10fe1101', i: 'fa', l: 'ff', n: 'f8100808f0', o: '7088888870', r: 'f8100808', s: '90a8a8a848', t: '087f8880', u: '78808040f8', v: '3840804038', w: '7880608078', y: '1c20c0201c' };
/** The D of the cars is squarer than the one of the ticker. */
const CAPS: Record<string, string> = { ...DOTS, D: '7f4141413e' };
const columns = (hex: string): number[] => hex.match(/../g)!.map((q) => parseInt(q, 16));
/** Seven dots high to eight: the second row twice, it is upright strokes in every letter. */
const tall = (c: number): number => (c & 3) | ((c & 0x7e) << 1) & 0xfe & ~((c & 2) ? 0 : 4) | ((c & 2) << 1);
const thin = (c: string): number[] => { if (c === ' ') return [0, 0]; if (SMALL[c]) return columns(SMALL[c]!); const h = CAPS[c]; if (!h) throw new Error(`no dots for "${c}"`); return columns(h).map(tall); };
/** Twice as wide strokes, ten dots high: rows 1, 3 and 5 of seven are doubled. */
const bold = (c: string): number[] => { if (c === ' ') return [0, 0, 0]; const l = c === 'I' ? [0x7f] : columns(CAPS[c]!), high = l.map((v) => [0, 1, 1, 2, 3, 3, 4, 5, 5, 6].reduce((s, r, i) => s | (((v >> r) & 1) << i), 0)); return [...high, 0].map((v, i) => v | (high[i - 1] ?? 0)); };
const word = (s: string, font: (c: string) => number[]): number[] => [...s].flatMap((c, i) => (i ? [0, ...font(c)] : font(c)));
/** The big figures, 7 × 14, as rows: which pattern, how often. */
const ROW: Record<string, string> = { o: ' ##### ', x: '#######', b: '##   ##', r: '     ##', l: '##     ', m: '   ##  ', h: '  ###  ', q: ' ####  ', s: '    ## ', t: '  ##   ', u: ' ##    ', c: '###### ', d: ' ######', v: '  #### ' };
const BIG = ['oxbbbbbbbbbbxo', 'mhqmmmmmmmmmxx', 'oxbbrrsmtullxx', 'oxbrrsvvsrrbxo', 'bbbbbbbxxrrrrr', 'xxllllcxrrrbxo', 'oxbllllcxbbbxo', 'xxrrssmmtttttt', 'oxbbbboxobbbxo', 'oxbbbxdrrrrbxo'];
const big = (d: number): number[] => { const l = [...BIG[d]!].map((k) => ROW[k]!); if (l.length !== 14) throw new Error(`figure ${d}: ${l.length} rows`); return Array.from({ length: 7 }, (_, x) => l.reduce((s, r, y) => s | ((r[x] === '#' ? 1 : 0) << y), 0)); };

/** Numbers of 32 bits, `each` columns to one. */
const pack = (l: number[], each: number): number[] => Array.from({ length: Math.ceil(l.length / each) }, (_, i) => l.slice(i * each, i * each + each).reduce((s, v, k) => (s | (v << (k * (32 / each | 0)))) >>> 0, 0));
export function blindsWgsl(): string {
  const cols: number[] = [], where = new Map<string, number>(), put = (s: string, font: (c: string) => number[], k: string): number => { const key = `${k}|${s}`; let at = where.get(key); if (at === undefined) { const l = word(s, font); at = cols.length | (l.length << 16); where.set(key, at); cols.push(...l); } return at; };
  const faces = FACES.map((q) => { const n = String(q.line).padStart(3, '0'); return [q.line ? 1 | (Number(n[0]) << 4) | (Number(n[1]) << 8) | (Number(n[2]) << 12) | ((q.letter ? q.letter.charCodeAt(0) - 64 : 0) << 16) : 0, put(q.name, bold, 'b'), put(q.to, thin, 't'), 0]; }); // the last one: free
  const small = [...'0123456789AB'].flatMap((c) => { const l = thin(c); return [...l.length < 5 ? [0, ...l] : l, 0, 0].slice(0, 5); }), U = (l: number[]) => l.map((v) => `${v}u`).join(', '), arr = (n: string, l: number[]) => `const ${n} = array<u32, ${l.length}>(${U(l)});\n`, M = (k: keyof typeof MATRIX) => `vec3f(${MATRIX[k].map((v) => v.toFixed(4)).join(', ')})`;
  return `const BLIND_FACES: u32 = ${faces.length}u;\nconst BLIND_FACE = array<vec4u, ${faces.length}>(${faces.map((q) => `vec4u(${U(q)})`).join(', ')});\n${arr('BLIND_COLS', pack(cols, 3))}${arr('BLIND_BIG', pack(BIG.flatMap((_, d) => big(d)), 2))}${arr('BLIND_SMALL', pack(small, 4))}const BLIND_END = ${M('end')}; const BLIND_SIDE = ${M('side')}; const BLIND_RUN = ${M('run')};`;
}
/** The dots of a face as text, to look at them without a car. */
export function sketch(face: number): string {
  const q = FACES[face]!, W = MATRIX.end[0], out = Array.from({ length: MATRIX.end[1] }, () => Array<string>(W).fill('.')), draw = (l: number[], x: number, y: number) => l.forEach((c, i) => { for (let r = 0; r < 16; r++) if ((c >> r) & 1) out[y + r]![x + i] = '#'; });
  [...String(q.line)].forEach((d, i) => draw(big(Number(d)), 2 + i * 8, 1)); if (q.letter) draw(thin(q.letter), 26, 12); for (const [s, f, y] of [[q.name, bold, 1], [q.to, thin, 12]] as const) { const l = word(s, f); draw(l, Math.round(79 - l.length / 2), y); }
  return out.map((r) => r.join('')).join('\n');
}
