/**
 * Handwriting for the street: letters as the way a hand goes, not as shapes of a font. A name becomes a few long strokes; a pen of some width
 * then follows them, a flat felt tip, a spray can or a dripping mop. All names are made up.
 */
import { rng } from '../../src/core/geo.ts';

type P = [number, number]; type R = () => number;
/** Strokes of each letter: a unit high, the foot at 0. */
const LETTERS: Record<string, P[][]> = {
  A: [[[-0.04, -0.06], [0.4, 1.04], [0.82, -0.1]], [[0.02, 0.32], [0.96, 0.4]]], B: [[[0.1, 1.02], [0.05, -0.02]], [[-0.06, 0.93], [0.52, 1.02], [0.58, 0.68], [0.12, 0.54], [0.74, 0.46], [0.66, 0.02], [-0.08, 0.0]]], C: [[[0.76, 0.82], [0.42, 1.04], [0.04, 0.6], [0.12, 0.08], [0.5, -0.04], [0.84, 0.2]]],
  D: [[[0.1, 1.02], [0.06, -0.02]], [[-0.1, 0.96], [0.56, 0.94], [0.8, 0.5], [0.54, 0.04], [-0.08, -0.02]]], E: [[[0.76, 0.92], [0.2, 1.02], [0.1, 0.62], [0.5, 0.54], [0.04, 0.44], [0.12, 0.0], [0.86, 0.06]]], F: [[[0.86, 1.0], [0.12, 0.94], [0.08, 0.5], [0.02, -0.18]], [[0.02, 0.5], [0.62, 0.56]]],
  G: [[[0.76, 0.82], [0.42, 1.04], [0.04, 0.58], [0.16, 0.02], [0.62, 0.02], [0.72, 0.42], [0.34, 0.42]]], H: [[[0.1, 1.08], [0.04, -0.08]], [[0.0, 0.44], [0.82, 0.56]], [[0.76, 1.1], [0.66, -0.14]]], I: [[[0.12, 1.04], [0.08, -0.06]]], J: [[[0.2, 0.98], [0.86, 1.04]], [[0.56, 1.0], [0.54, 0.12], [0.26, -0.14], [-0.02, 0.1]]],
  K: [[[0.1, 1.08], [0.05, -0.1]], [[0.8, 1.04], [0.1, 0.46], [0.42, 0.42], [0.9, -0.12]]], L: [[[0.14, 1.08], [0.04, 0.06], [0.8, -0.02]]], M: [[[-0.02, -0.1], [0.16, 1.02], [0.44, 0.32], [0.74, 1.04], [0.92, -0.12]]], N: [[[0.02, -0.1], [0.1, 1.0], [0.62, 0.0], [0.72, 1.12]]],
  O: [[[0.5, 0.96], [0.08, 0.84], [0.06, 0.18], [0.46, -0.02], [0.82, 0.3], [0.74, 0.86], [0.3, 1.06]]], P: [[[0.1, 1.02], [0.04, -0.2]], [[-0.08, 0.86], [0.48, 1.06], [0.74, 0.74], [0.08, 0.4]]], Q: [[[0.5, 0.96], [0.08, 0.84], [0.06, 0.18], [0.46, -0.02], [0.82, 0.3], [0.74, 0.86], [0.3, 1.06]], [[0.42, 0.3], [1.0, -0.2]]],
  R: [[[0.1, 1.02], [0.04, -0.1]], [[-0.08, 0.88], [0.48, 1.06], [0.68, 0.76], [0.1, 0.5], [0.46, 0.34], [0.9, -0.14]]], S: [[[0.78, 0.86], [0.38, 1.06], [0.06, 0.76], [0.68, 0.36], [0.5, -0.02], [-0.06, 0.12]]], T: [[[-0.06, 0.94], [0.92, 1.04]], [[0.46, 1.0], [0.38, -0.14]]], U: [[[0.04, 1.02], [0.04, 0.22], [0.36, -0.04], [0.66, 0.2], [0.74, 1.08]]],
  V: [[[-0.04, 1.04], [0.34, -0.08], [0.84, 1.12]]], W: [[[0, 1], [0.2, 0], [0.44, 0.7], [0.64, -0.02], [0.96, 1.06]]], X: [[[0.0, 1.0], [0.82, -0.1]], [[0.86, 1.1], [-0.08, -0.1]]], Y: [[[0.0, 1.02], [0.36, 0.48], [0.8, 1.08]], [[0.42, 0.56], [0.2, -0.22]]], Z: [[[-0.02, 0.92], [0.78, 1.02], [0.0, 0.04], [0.92, 0.0]]],
  '4': [[[0.5, 1.02], [-0.04, 0.34], [0.86, 0.4]], [[0.6, 0.72], [0.52, -0.12]]], '1': [[[0.06, 0.78], [0.3, 1.04], [0.24, -0.06]]], '6': [[[0.66, 1.04], [0.1, 0.56], [0.14, 0.04], [0.58, 0.04], [0.56, 0.44], [0.1, 0.4]]], '.': [[[0.1, 0.0], [0.16, 0.06]]],
  '*': [[[0.0, 0.62], [0.78, 0.66], [0.14, 0.12], [0.42, 1.0], [0.66, 0.08], [0.0, 0.62]]], '^': [[[0.0, 0.1], [0.06, 0.8], [0.3, 0.42], [0.46, 0.96], [0.62, 0.42], [0.88, 0.82], [0.92, 0.1], [0.0, 0.12]]], '>': [[[-0.1, 0.4], [1.1, 0.5]], [[0.76, 0.86], [1.14, 0.5], [0.72, 0.14]]],
};
const WIDE = (c: string): number => Math.max(0.12, ...LETTERS[c]!.flat().map((p) => p[0]));

/** Points along a smooth way through some points. */
function flow(p: P[], round: number, step: number): P[] {
  const out: P[] = [], at = (i: number): P => p[Math.max(0, Math.min(p.length - 1, i))]!;
  for (let i = 0; i < p.length - 1; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step)); for (let k = 0; k < n; k++) { const t = k / n, q = [0, 1].map((j) => { const m0 = (c[j]! - a[j]!) * 0.5 * round, m1 = (d[j]! - b[j]!) * 0.5 * round, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[j]! + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[j]! + (t3 - t2) * m1; }) as P; out.push(q); } }
  out.push(at(p.length - 1)); return out;
}

export interface Hand { /** 0 corners … 1.3 loops */ round: number; slant: number; /** how far letters run into each other */ tight: number; /** the line rises */ rise: number; /** size of the first and the last letter against the others */ ends: number; /** a line below, an arrow, a ring around */ tail: 'none' | 'line' | 'swoosh' | 'arrow' | 'ring'; join: boolean; shake: number }

/** The way of the pen for a name, in units of the height of a letter. */
export function write(name: string, h: Hand, R: R): P[][] {
  const out: P[][] = []; let x = 0, last: P | null = null; const n = name.length;
  [...name].forEach((c, i) => {
    const big = i === 0 || i === n - 1 ? h.ends : 0.86 + 0.2 * R(), sx = big * (0.8 + 0.3 * R()), drop = (R() - 0.5) * 0.16 - (big - 1) * 0.35, w = WIDE(c) * sx, lean = h.slant + (R() - 0.5) * 0.1;
    const put = (p: P): P => { const y = p[1] * big + drop, jx = (R() - 0.5) * h.shake, jy = (R() - 0.5) * h.shake; return [x + p[0] * sx + y * lean + jx, y + h.rise * (x + p[0] * sx) + jy]; };
    LETTERS[c]!.forEach((s, k) => { const q = s.map(put); if (h.join && k === 0 && last && R() < 0.75) { const a = last, b = q[0]!; q.unshift(a, [(a[0] + b[0]) / 2 + 0.04, Math.min(a[1], b[1]) - 0.1 * R()]); } out.push(flow(q, h.round * (0.85 + 0.3 * R()), 0.03)); last = q.at(-1)!; });
    x += w + 0.24 - h.tight - 0.06 * R();
  });
  const W = x, y0 = -0.24, up = (q: number, y: number): P => [q, y + h.rise * q], L = last as P | null;
  if (h.tail === 'line') out.push(flow([up(W + 0.05, y0 - 0.06), up(W * 0.5, y0 - 0.1), up(-0.1, y0)], 1, 0.03)); if (h.tail === 'swoosh' && L) out.push(flow([L, up(W + 0.25, -0.1), up(W * 0.7, y0 - 0.14), up(W * 0.1, y0 - 0.02), up(-0.2, y0 - 0.2), up(W * 0.5, y0 - 0.26)], 1.1, 0.03));
  if (h.tail === 'arrow') { out.push(flow([up(-0.15, y0 - 0.02), up(W * 0.5, y0 - 0.1), up(W + 0.4, y0 + 0.08)], 1, 0.03)); out.push(flow([up(W + 0.14, y0 + 0.28), up(W + 0.42, y0 + 0.08), up(W + 0.12, y0 - 0.16)], 0, 0.03)); }
  if (h.tail === 'ring') { const cx = W / 2, rx = W / 2 + 0.36, ry = 0.98, a0 = 0.6 + R(), p: P[] = []; for (let k = 0; k <= 14; k++) { const a = a0 + (k / 14) * 6.5; p.push(up(cx + Math.cos(a) * rx * (1 + 0.012 * k), 0.48 + Math.sin(a) * ry)); } out.push(flow(p, 1, 0.03)); }
  return out;
}

/** Fits ways into a box of w x h dots with a margin; y runs downwards then. */
export function fit(ways: P[][], w: number, h: number, margin: number): { ways: P[][]; unit: number } {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const s of ways) for (const [x, y] of s) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min((w - 2 * margin) / (x1 - x0), (h - 2 * margin) / (y1 - y0)), ox = (w - (x1 - x0) * k) / 2, oy = (h - (y1 - y0) * k) / 2; return { ways: ways.map((s) => s.map(([x, y]): P => [ox + (x - x0) * k, h - oy - (y - y0) * k])), unit: k };
}

const f1 = (v: number): string => v.toFixed(2);
/** A flat felt tip held at an angle: thick one way, thin the other. */
export function nib(ways: P[][], wide: number, angle: number, thin: number): string {
  const nx = (Math.cos(angle) * wide) / 2, ny = (-Math.sin(angle) * wide) / 2, out: string[] = [];
  for (const s of ways) { let d = ''; for (let i = 1; i < s.length; i++) { const [ax, ay] = s[i - 1]!, [bx, by] = s[i]!; d += `M${f1(ax - nx)} ${f1(ay - ny)}L${f1(ax + nx)} ${f1(ay + ny)}L${f1(bx + nx)} ${f1(by + ny)}L${f1(bx - nx)} ${f1(by - ny)}Z`; } out.push(`<path d="${d}" fill="#fff" stroke="#fff" stroke-width="${f1(thin)}" stroke-linejoin="round"/>`); }
  return out.join('');
}
/** A round line of one width. */
export const line = (ways: P[][], wide: number, colour = '#fff'): string => ways.map((s) => `<path d="M${s.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L')}" fill="none" stroke="${colour}" stroke-width="${f1(wide)}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
/** Paint that ran down from where the hand was slow. */
export function drips(ways: P[][], n: number, wide: number, long: number, R: R): string {
  let o = ''; for (let i = 0; i < n; i++) { const s = ways[Math.floor(R() * ways.length)]!, [x, y] = s[R() < 0.6 ? s.length - 1 : Math.floor(R() * s.length)]!, l = long * (0.25 + R() * R() * 1.4), w = wide * (0.5 + 0.5 * R()); o += `<path d="M${f1(x)} ${f1(y)}V${f1(y + l)}" stroke="#fff" stroke-width="${f1(w)}" stroke-linecap="round"/><circle cx="${f1(x)}" cy="${f1(y + l)}" r="${f1(w * 0.72)}" fill="#fff"/>`; } return o;
}
/** Fine dots beside a sprayed line. */
export function mist(ways: P[][], n: number, reach: number, R: R): string { let o = ''; for (let i = 0; i < n; i++) { const s = ways[Math.floor(R() * ways.length)]!, [x, y] = s[Math.floor(R() * s.length)]!, a = R() * 6.283, d = reach * (0.35 + R() * R() * 1.2); o += `<circle cx="${f1(x + Math.cos(a) * d)}" cy="${f1(y + Math.sin(a) * d)}" r="${f1(0.35 + R() * R() * 0.9)}" fill="#fff" fill-opacity="${f1(0.35 + 0.5 * R())}"/>`; } return o; }

/** Fat letters for a throw-up, each on top of the one before: ways in one unit, already fitted, letter by letter. */
export function bubble(name: string, w: number, h: number, margin: number, R: R): P[][][] {
  const per: P[][][] = []; let x = 0; const arch = (R() - 0.5) * 0.3;
  [...name].forEach((c, i) => { const sx = 0.86 + 0.26 * R(), sy = 0.8 + 0.25 * R(), turn = (R() - 0.5) * 0.3, drop = (R() - 0.5) * 0.14 + arch * Math.abs(i - (name.length - 1) / 2), q = LETTERS[c]!.map((s) => flow(s.map(([a, b]): P => { const X = a * sx, Y = b * sy; return [x + X * Math.cos(turn) - Y * Math.sin(turn), drop + X * Math.sin(turn) + Y * Math.cos(turn)]; }), 0.9, 0.04)); per.push(q); x += WIDE(c) * sx * 0.8 + 0.1; });
  const f = fit(per.flat(), w, h, margin); let k = 0; return per.map((l) => l.map(() => f.ways[k++]!));
}
export { rng };
