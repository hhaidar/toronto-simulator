/**
 * STACKT market, paint on steel: murals and panels of our own, no work of any artist. A mural is a stack of bands whose edges run along the wall as curves, so that it can follow the ribs;
 * the numbers are those of `mural` in stackt-plan.ts.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { circle, Face, rect, sheet, slab } from './kit.ts';
import { name } from './signage.ts';
import { wallTuft } from './stackt-green.ts';

const paint = (id: string, r: number, g: number, b: number): number => defineMaterial(`lm.st.art.${id}`, { color: [r, g, b], rough: 0.7 });
export const ART = { night: paint('night', 0.09, 0.12, 0.2), sky: paint('sky', 0.32, 0.6, 0.72), sea: paint('sea', 0.06, 0.36, 0.42), cream: paint('cream', 0.86, 0.8, 0.68), coral: paint('coral', 0.82, 0.36, 0.26), sun: paint('sun', 0.9, 0.62, 0.16), pink: paint('pink', 0.8, 0.53, 0.55), lilac: paint('lilac', 0.56, 0.54, 0.76), leaf: paint('leaf', 0.32, 0.56, 0.16), moss: paint('moss', 0.1, 0.24, 0.12), chalk: paint('chalk', 0.82, 0.83, 0.81), coal: paint('coal', 0.06, 0.065, 0.07), clay: paint('clay', 0.5, 0.24, 0.15), yolk: paint('yolk', 0.8, 0.52, 0.1) };
type Look = { colours: readonly number[]; edge: (k: number, u: number) => number };
const S = Math.sin, tri = (x: number): number => Math.abs(((x % 2) + 2) % 2 - 1);
/** Swells of the size of a wall: half the height of an oval at u, nothing beside it. */
const oval = (u: number, c: number, r: number, h: number): number => { const q = (u - c) / r; return Math.abs(q) < 1 ? h * Math.sqrt(1 - q * q) : 0; };
/** Ovals in one row on plain ground: the edges below and above each. */
const spots = (ground: number, dots: readonly (readonly [c: number, mid: number, r: number, h: number, inner: number, col: number, core: number])[]): Look => {
  const at = (u: number): (typeof dots)[number] | undefined => dots.find((d) => Math.abs(u - d[0]) < d[2]);
  return { colours: [ground, -1, -2, -1, ground], edge: (k, u) => { const d = at(u); if (!d) { let q = dots[0]!; for (const e of dots) if (Math.abs(u - e[0]) < Math.abs(u - q[0])) q = e; return q[1]; } const o = oval(u, d[0], d[2], d[3]), i = oval(u, d[0], d[2] * d[4], d[3] * d[4]); return d[1] + [-o, -i, i, o][k - 1]!; } };
};
const DOTS: Record<number, readonly (readonly [number, number, number, number, number, number, number])[]> = {
  7: [[1.3, 1.2, 0.9, 0.75, 0.55, ART.sky, ART.cream], [3.5, 1.65, 1.1, 0.85, 0.6, ART.coral, ART.yolk], [6.1, 1.3, 1.25, 0.95, 0.5, ART.sea, ART.chalk], [8.7, 1.6, 1.05, 0.8, 0.62, ART.chalk, ART.lilac], [10.9, 1.25, 0.95, 0.7, 0.5, ART.clay, ART.pink]],
  8: [[1.4, 1.5, 1.05, 0.8, 0.6, ART.chalk, ART.sun], [4.1, 1.35, 1.3, 0.9, 0.55, ART.lilac, ART.cream], [7, 1.6, 1.2, 0.85, 0.6, ART.sun, ART.coral], [9.9, 1.3, 1.25, 0.9, 0.5, ART.sky, ART.chalk]],
};
const LOOKS: Record<number, Look> = {
  0: { colours: [ART.sea, ART.sky, ART.chalk, ART.coral, ART.cream, ART.sky], edge: (k, u) => 0.42 * k + (0.18 + 0.09 * k) * S(u * 0.72 + k * 1.1) + 0.12 * S(u * 1.9 + k * 2.3) },
  2: { colours: [ART.coal, ART.moss, ART.leaf, ART.chalk, ART.leaf, ART.coal], edge: (k, u) => 0.36 * k + (0.5 + 0.16 * k) * tri(u * (0.34 + 0.05 * k) + k * 0.7) + 0.2 * tri(u * 0.9 + k) },
  7: spots(ART.yolk, DOTS[7]!), 8: spots(ART.pink, DOTS[8]!),
};
/** The bands at a place of the wall: heights from bottom to top. */
function stack(m: number, u: number, h: number): number[] { const L = LOOKS[m]!, n = L.colours.length, y = [0]; for (let k = 1; k < n; k++) y.push(Math.min(h, Math.max(y[k - 1]!, L.edge(k, u)))); y.push(h); return y; }
const colour = (m: number, k: number, u: number): number => { const c = LOOKS[m]!.colours[k]!; if (c >= 0) return c; const d = DOTS[m]!.reduce((a, b) => (Math.abs(u - b[0]) < Math.abs(u - a[0]) ? b : a)); return c === -1 ? d[5] : d[6]; };
function strips(g: Geo, m: number, us: readonly V2[], h: number, y0: number, at: (u: number, v: number, d: number) => V3): void {
  for (let i = 0; i + 1 < us.length; i++) { const [a, da] = us[i]!, [b, db] = us[i + 1]!, p = stack(m, a, h), q = stack(m, b, h), c = (a + b) / 2; for (let k = 0; k + 1 < p.length; k++) { const lo = (v: number): number => Math.max(y0, v); if (p[k + 1]! - p[k]! < 0.004 && q[k + 1]! - q[k]! < 0.004) continue; if (lo(p[k + 1]!) <= y0 && lo(q[k + 1]!) <= y0) continue; g.use(colour(m, k, c)); g.quad(at(a, lo(p[k]!), da), at(b, lo(q[k]!), db), at(b, lo(q[k + 1]!), db), at(a, lo(p[k + 1]!), da)); } }
}
const even = (a: number, c: number, step: number, d: number): V2[] => { const n = Math.max(1, Math.round((c - a) / step)); return Array.from({ length: n + 1 }, (_, i): V2 => [a + ((c - a) * i) / n, d]); };

/** Panels hung on the steel over the courtyard: wide, high, where they hang, what is on them. */
const PANELS: Record<number, readonly (readonly [u: number, w: number, h: number, what: number])[]> = { 3: [[4.7, 3.3, 2.62, 0], [8.9, 2.5, 2.5, 1]], 4: [[3.3, 2.3, 2.5, 2]], 5: [[2.0, 3, 2.62, 3], [7.4, 3.9, 2.62, 4]] };
function panel(g: Geo, f: Face, u: number, w: number, h: number, what: number): void {
  const v = 0.12, d0 = 0.03, on = (n: number): number => d0 + 0.03 + n * 0.004, R = rect(u - w / 2, v, u + w / 2, v + h), clip = (l: V2[]): V2[] => l.map(([x, y]): V2 => [Math.min(u + w / 2, Math.max(u - w / 2, x)), Math.min(v + h, Math.max(v, y))]);
  const base = [ART.sky, ART.cream, ART.coal, ART.pink, ART.sun][what]!; g.use(base); slab(g, f, u - w / 2, v, u + w / 2, v + h, 0, on(0)); const put = (n: number, m: number, l: V2[]): void => { g.use(m); sheet(g, f, clip(l), [], on(n)); }; void R;
  if (what === 0) { put(1, ART.cream, circle(u + 0.55, v + 1.75, 0.62, 18)); put(1, ART.sea, [[u - w / 2, v], [u + w / 2, v], [u + w / 2, v + 0.75], [u + 0.4, v + 0.95], [u - 0.7, v + 0.6], [u - w / 2, v + 0.9]]); put(2, ART.night, [[u - w / 2, v], [u + w / 2, v], [u + w / 2, v + 0.3], [u - 0.2, v + 0.5], [u - w / 2, v + 0.35]]); }
  else if (what === 1) for (const [a, b, r, m] of [[-0.5, 1.5, 0.55, ART.coral], [0.48, 1.62, 0.46, ART.leaf], [0, 0.75, 0.5, ART.sea]] as const) { put(1, m, circle(u + a, v + b, r, 16)); put(2, ART.cream, circle(u + a, v + b, r * 0.45, 12)); }
  else if (what === 2) for (let i = 0; i < 5; i++) put(1, i % 2 ? ART.chalk : ART.sun, rect(u - w / 2 + 0.22 + i * 0.4, v + 0.25, u - w / 2 + 0.45 + i * 0.4, v + 0.8 + 0.33 * ((i * 2) % 5)));
  else if (what === 3) { put(1, ART.coral, [[u - w / 2, v], [u + 0.2, v], [u - w / 2, v + 1.9]]); put(1, ART.night, [[u + w / 2, v + h], [u - 0.3, v + h], [u + w / 2, v + 0.8]]); put(1, ART.chalk, circle(u - 0.35, v + 1.55, 0.42, 16)); }
  else for (const [r, m, n] of [[1.12, ART.coral, 1], [0.82, ART.cream, 2], [0.5, ART.sea, 3]] as const) put(n, m, circle(u, v + h / 2, r, 20));
}
const DARK = (m: number): boolean => m === 1 || m === 3 || m === 4 || m === 5 || m === 6 || m === 9;

/** The painted wall between a and c, as a flat picture `D` behind the outer face of the steel; what hangs on it stands in front. */
export function mural(g: Geo, f: Face, m: number, a: number, c: number, h: number, D: number, hi: boolean, steel: number): void {
  if (!DARK(m)) { strips(g, m, even(a, c, hi ? 0.41 : 1.6, D), h, 0, (u, v, d) => f.p(u, v, d)); return; }
  g.use(steel); sheet(g, f, rect(a, 0, c, h), [], D);
  for (const p of PANELS[m] ?? []) panel(g, f, ...p);
  if (m === 6) { g.use(ART.chalk); slab(g, f, 0.35, 0.3, 5.7, 2.62, 0, 0.05); if (hi) { const q = (n: number, k: number, l: V2[]): void => { g.use(k); sheet(g, f, l, [], 0.05 + 0.004 * n); }; q(1, ART.lilac, [[1.7, 0.45], [3.1, 0.45], [2.4, 1.7]]); q(1, ART.leaf, [[3.4, 1.5], [4.2, 1.5], [3.8, 2.2]]); q(1, ART.coal, [[3.6, 0.45], [5.5, 0.45], [5.5, 1.2], [4.4, 1.35]]); name(g, true, f, 'sans', 'MAKERS', 0.6, 1.78, 0.5, ART.coal, { depth: 0.004, d: 0.055 }); name(g, true, f, 'sans', 'MARKET', 0.6, 1.2, 0.5, ART.coal, { depth: 0.004, d: 0.062 }); name(g, true, f, 'sans', 'STACKT', 4.45, 2.28, 0.2, ART.coal, { depth: 0.004, d: 0.055 }); } }
  if (m === 1 && hi) { g.use(ART.chalk); const mid = (a + c) / 2; for (let i = 0; i < 9; i++) { const u = mid - 1.8 + i * 0.45, t = 0.5 + 1.7 * Math.abs(S(i * 0.95)); slab(g, f, u - 0.03, 0.4, u + 0.03, 0.4 + t, 0, 0.012); } } // bars of a line drawing
  if (m === 9) { const N = hi ? 120 : 16; for (let i = 0; i < N; i++) { const t = (i * 0.618034) % 1, u = 0.35 + 5.35 * t, top = 0.55 + 1.75 * Math.abs(t - 0.42) ** 0.8 * 1.5, v = Math.min(2.72, top + (2.74 - top) * ((i * 0.377 + 0.1) % 1)); wallTuft(g, f, u, v, hi ? 0.5 + 0.22 * ((i * 0.29) % 1) : 1.25, i, hi ? 3 : 2); } } // plants in a net, thickest under the roof
}
/** The same with real ribs, for whoever stands before it: middle of its foot at the origin, the wall along x. */
export function muralPiece(m: number, len: number, h: number, rib: readonly V2[], steel: number): Geo {
  const g = new Geo(), step = 0.278, n = Math.floor((len - 0.28) / step), a = (len - n * step) / 2, us: V2[] = []; for (let i = 0; i < n; i++) for (const [x, d] of rib) us.push([a + i * step + x, d]); us.push([a + n * step, rib[0]![1]]);
  if (!DARK(m)) strips(g, m, us, h - 0.075, 0.17, (u, v, d) => [u - len / 2, v, d]); else { g.use(steel); for (let i = 0; i + 1 < us.length; i++) { const [u, d] = us[i]!, [w, e] = us[i + 1]!; g.quad([u - len / 2, 0.17, d], [w - len / 2, 0.17, e], [w - len / 2, h - 0.075, e], [u - len / 2, h - 0.075, d]); } }
  return g;
}
