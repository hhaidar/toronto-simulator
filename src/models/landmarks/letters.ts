/**
 * Names on walls in real type: outlines of our open-licence typefaces (letters-data.ts), flat or as raised letters. `kit.text`
 * stays the cheap choice for plain capitals; this one is for serifs, for lower case and for signs people stop to read.
 */
import earcut from 'earcut';
import type { Geo, V2, V3 } from '../../core/geo.ts';
import { HAN } from './han-data.ts';
import { CUTS as LATIN, UNIT, type Cut, type CutName as Latin } from './letters-data.ts';
import { v3 } from './kit.ts';

const CUTS = { ...LATIN, han: HAN }; export type CutName = Latin | 'han';
/** Anything with a working plane: u to the reader's right, v up, d towards the reader. A `Face` is one. */
export interface Sheet { p(u: number, v: number, d?: number): V3 }

/** Outside of an upright drum (or inside, with a negative radius); u = 0 faces the bearing `a`, atan2(z, x) of the outward normal. */
export class Drum implements Sheet {
  constructor(readonly cx: number, readonly cz: number, readonly y: number, readonly r: number, readonly a: number) {}
  p(u: number, v: number, d = 0): V3 { const t = this.a - u / this.r, q = this.r + d; return [this.cx + Math.cos(t) * q, this.y + v, this.cz + Math.sin(t) * q]; }
}
/** Tilted plane through o: U to the reader's right, V up the page (both unit, square to each other). */
export class Plane implements Sheet {
  readonly n: V3;
  constructor(readonly o: V3, readonly U: V3, readonly V: V3) { this.n = v3.cross(U, V); }
  p(u: number, v: number, d = 0): V3 { return [0, 1, 2].map((i) => this.o[i]! + this.U[i]! * u + this.V[i]! * v + this.n[i]! * d) as V3; }
}

interface Shape { adv: number; loops: V2[][]; /** One entry per filled area: its points and triangles. */ fill: { pts: V2[]; tri: number[] }[] }
const cache = new Map<string, Shape>();
const area = (l: V2[]) => { let s = 0; l.forEach((p, i) => { const q = l[(i + 1) % l.length]!; s += p[0] * q[1] - q[0] * p[1]; }); return s / 2; };
const inside = (l: V2[], p: V2) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i]![1] > p[1] !== l[j]![1] > p[1] && p[0] < ((l[j]![0] - l[i]![0]) * (p[1] - l[i]![1])) / (l[j]![1] - l[i]![1]) + l[i]![0]) c = !c; return c; };
/** Leaves out the points of an outline that lie within `tol` of the line between those that stay. */
function thin(l: V2[], tol: number): V2[] {
  const n = l.length, d2 = (i: number) => (l[i]![0] - l[0]![0]) ** 2 + (l[i]![1] - l[0]![1]) ** 2; if (!tol || n < 9) return l; let far = 1; for (let i = 2; i < n; i++) if (d2(i) > d2(far)) far = i; const keep = new Set([0, far]);
  const walk = (a: number, b: number): void => { const A = l[a]!, B = l[b % n]!, x = B[0] - A[0], y = B[1] - A[1], L = Math.hypot(x, y) || 1; let m = -1, worst = tol; for (let k = a + 1; k < b; k++) { const e = Math.abs((l[k]![0] - A[0]) * y - (l[k]![1] - A[1]) * x) / L; if (e > worst) { worst = e; m = k; } } if (m > 0) { keep.add(m); walk(a, m); walk(m, b); } }; walk(0, far); walk(far, n);
  return keep.size < 3 ? l : l.filter((_, i) => keep.has(i));
}
function shape(cut: CutName, ch: string, tol = 0): Shape | null {
  const key = `${cut}${tol}${ch}`, hit = cache.get(key); if (hit) return hit; const raw = (CUTS[cut] as Cut).g[ch]; if (!raw) return null;
  // filled = counter-clockwise, holes = clockwise. TrueType should have it the other way round, but not every face keeps to that: the biggest outline of a letter is always a filled one
  const loops = raw[1].split('|').map((l) => l.split(' ').map((p) => p.split(',').map((v) => Number(v) / UNIT) as V2)).map((l) => thin(l, tol)); if (area(loops.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a))) < 0) loops.forEach((l) => l.reverse()); const fill: Shape['fill'] = [], holes = loops.filter((l) => area(l) < 0);
  for (const l of loops) { if (area(l) < 0) continue; const mine = holes.filter((h) => inside(l, h[0]!)), pts = [...l], at: number[] = []; for (const h of mine) { at.push(pts.length); pts.push(...h); } fill.push({ pts, tri: earcut(pts.flat(), at, 2) }); }
  const s = { adv: raw[0] / UNIT, loops, fill }; cache.set(key, s); return s;
}
export interface LetterOpts {
  /** Thickness of the letters; 0 = painted. */ depth?: number;
  /** Distance of their back from the sheet. */ d?: number;
  /** u is the middle of the line. */ center?: boolean;
  /** Extra space between letters, in cap heights. */ track?: number;
  /** Material of the edges. */ side?: number; face?: number;
  /** Squeeze (< 1) or stretch. */ sx?: number;
  /** How far curves may stray from the drawing, in cap heights: 0.02 halves the triangles of small letters. */ tol?: number;
}
export function lettersWidth(cut: CutName, t: string, h: number, track = 0, sx = 1): number {
  const c = CUTS[cut] as Cut; let w = 0; [...t].forEach((ch, i) => { w += ch === ' ' ? c.space / UNIT + track : ((c.g[ch]?.[0] ?? 0) + (c.k[ch + (t[i + 1] ?? '')] ?? 0)) / UNIT + track; }); return (w - track) * h * sx;
}
/** Sets a line of type; (u, v) = left end (or middle) on the base line, h = height of the capitals. */
export function letters(g: Geo, f: Sheet, cut: CutName, t: string, u: number, v: number, h: number, o: LetterOpts = {}): Geo {
  const { depth = 0, d = 0.01, center = false, track = 0, side, face, sx = 1, tol = 0 } = o, c = CUTS[cut] as Cut; let x = center ? u - lettersWidth(cut, t, h, track, sx) / 2 : u;
  [...t].forEach((ch, i) => {
    if (ch === ' ') { x += (c.space / UNIT + track) * h * sx; return; }
    const s = shape(cut, ch, tol); if (!s) return; const at = (p: V2, e: number): V3 => f.p(x + p[0] * h * sx, v + p[1] * h, e), mid: V2 = [s.adv / 2, 0.5], n = v3.norm(v3.sub(at(mid, d + 1), at(mid, d)));
    if (face !== undefined) g.use(face);
    for (const a of s.fill) { const b = g.vertexCount; for (const p of a.pts) g.v(at(p, d + depth), n, p[0] * h, p[1] * h); for (let j = 0; j < a.tri.length; j += 3) { const [p, q, r] = [a.tri[j]!, a.tri[j + 1]!, a.tri[j + 2]!], A = a.pts[p]!, B = a.pts[q]!, C = a.pts[r]!; if ((B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]) > 0) g.tri(b + p, b + q, b + r); else g.tri(b + p, b + r, b + q); } }
    if (depth > 0) { if (side !== undefined) g.use(side); for (const l of s.loops) l.forEach((p, j) => { const q = l[(j + 1) % l.length]!; g.quad(at(p, d), at(q, d), at(q, d + depth), at(p, d + depth)); }); }
    x += ((s.adv * UNIT + (c.k[ch + (t[i + 1] ?? '')] ?? 0)) / UNIT + track) * h * sx;
  });
  return g;
}
/** Two peaks over a bar, for the bank's red disc; coordinates −1..1. */
export function peaks(g: Geo, ink: number, at: (x: number, y: number) => V3): void {
  g.use(ink); const q = (a: number, b: number, c: number, d: number, e: number, f: number, h: number, i: number) => g.quad(at(a, b), at(c, d), at(e, f), at(h, i));
  q(-0.52, -0.42, 0.52, -0.42, 0.52, -0.26, -0.52, -0.26); q(-0.52, -0.16, -0.3, -0.16, -0.3, 0.38, -0.52, 0.38); q(-0.3, 0.1, 0, -0.14, 0, 0.12, -0.3, 0.38); q(0, -0.14, 0.3, 0.1, 0.3, 0.38, 0, 0.12); q(0.3, -0.16, 0.52, -0.16, 0.52, 0.38, 0.3, 0.38);
}
