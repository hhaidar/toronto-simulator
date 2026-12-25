/**
 * The railway bridge over the parkway south of Lawrence Avenue: a high wall of concrete with three arches, one over each direction of the parkway and a small one over the ramp beside it. The two tracks on it are
 * `tracks` in streets.json. Its place and that of the roads after the map (© OpenStreetMap contributors, ODbL), its shape after photographs.
 */
import { defineMaterial } from '../core/materials.ts';
import type { V3 } from '../core/geo.ts';
import { BELLEVILLE as B } from '../shared/spans.ts';
import { Site, type Column, type Place } from './spans.ts';

const WALL = defineMaterial('arches.wall', { color: [0.56, 0.52, 0.43], rough: 0.92, tex: 'concrete_wall' });
/** Top of the deck below the ballast, of the parapets, and how thick those are. */
const DECK = -0.24, TOP = 0.78, THICK = 0.4;

export function railArches(at: Place, columns: Column[]): void {
  const s = new Site(B, at), [near, far] = B.sides, quad = (p: V3[]): void => { const [x, z] = s.xz(p.reduce((a, q) => a + q[0], 0) / 4, p.reduce((a, q) => a + q[2], 0) / 4), c = at(x, z), [a, b, d, e] = p.map(([t, y, o]): V3 => { const [X, Z] = s.xz(t, o); return [X - c.x, y, Z - c.z]; }); c.geo.use(WALL).quad(a!, b!, d!, e!); };
  /** The edge of an opening from its left foot over the crown to its right one, at the middle of the bridge. */
  const edges = B.arches.map(({ t, wide, foot, spring, crown }) => { const out: [number, number][] = [[t - wide / 2, foot]]; for (let k = 0; k <= 18; k++) { const a = Math.PI * (1 - k / 18); out.push([t + (Math.cos(a) * wide) / 2, spring + (crown - spring) * Math.sin(a)]); } out.push([t + wide / 2, foot]); return out; });
  const lean = (o: number, i: number): number => o * B.arches[i]!.skew, floor = (a: number, b: number, o: number): number => Math.min(...[0, 0.25, 0.5, 0.75, 1].map((f) => s.floor(a + (b - a) * f, o))) - 1.2;
  for (const o of B.sides) {
    const face = (t0: number, t1: number, y0: number, y1: number): void => { if (t1 - t0 < 0.01) return; const a: V3 = [t0, y0, o], b: V3 = [t1, y1, o], c: V3 = [t1, TOP, o], d: V3 = [t0, TOP, o]; quad(o === near ? [b, a, d, c] : [a, b, c, d]); };
    const solid = (a: number, b: number): void => { const n = Math.max(1, Math.ceil((b - a) / 7)); for (let i = 0; i < n; i++) { const p = a + ((b - a) * i) / n, q = a + ((b - a) * (i + 1)) / n, y = floor(p, q, o); face(p, q, y, y); } };
    let from = 0; edges.forEach((e, i) => { const l = lean(o, i); solid(from, e[0]![0] + l); for (let k = 1; k + 2 < e.length; k++) face(e[k]![0] + l, e[k + 1]![0] + l, e[k]![1], e[k + 1]![1]); from = e.at(-1)![0] + l; }); solid(from, s.L);
    // the inner side and the top of the parapet
    const i0 = o === near ? o + THICK : o - THICK; for (let t = 0; t < s.L; t += 9.5) { const e = Math.min(s.L, t + 9.5); quad(o === near ? [[t, DECK, i0], [e, DECK, i0], [e, TOP, i0], [t, TOP, i0]] : [[e, DECK, i0], [t, DECK, i0], [t, TOP, i0], [e, TOP, i0]]); const [a, b] = o === near ? [o, i0] : [i0, o]; quad([[t, TOP, b], [e, TOP, b], [e, TOP, a], [t, TOP, a]]); }
  }
  // the vaults, askew as the roads run below the tracks, and the deck
  edges.forEach((e, i) => { for (let k = 0; k + 1 < e.length; k++) { const [t0, y0] = e[k]!, [t1, y1] = e[k + 1]!; for (let j = 0; j < 2; j++) { const o0 = near + ((far - near) * j) / 2, o1 = near + ((far - near) * (j + 1)) / 2; quad([[t0 + lean(o0, i), y0, o0], [t1 + lean(o0, i), y1, o0], [t1 + lean(o1, i), y1, o1], [t0 + lean(o1, i), y0, o1]]); } } });
  for (let t = 0; t < s.L; t += 9.5) { const e = Math.min(s.L, t + 9.5); quad([[t, DECK, far], [e, DECK, far], [e, DECK, near], [t, DECK, near]]); }
  // nobody drives through the wall
  for (let o = near + 1.2; o < far; o += 2.2) { const ends = [0, ...edges.flatMap((e, i) => [e[0]![0] + lean(o, i), e.at(-1)![0] + lean(o, i)]), s.L]; for (let i = 0; i < ends.length; i += 2) { const a = ends[i]! + 1.25, b = ends[i + 1]! - 1.25, n = Math.max(1, Math.ceil((b - a) / 2)); for (let k = 0; k <= n; k++) { const t = a + ((b - a) * k) / n; if (s.floor(t, o) < -2.4) columns.push([...s.xz(t, o), 1.2]); } } }
}
