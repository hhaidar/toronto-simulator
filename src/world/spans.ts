/**
 * What carries the two high bridges of the Don Valley: the steel arches of the Prince Edward Viaduct between its concrete piers, with the subway running through them and the veil of steel rods along its sidewalks,
 * and the trusses of the Leaside Bridge. The streets on top of them are streets like any other (ground.ts lays them and their parapets). Proportions after photographs, places after the map (src/shared/spans.ts).
 */
import { defineMaterial, M } from '../core/materials.ts';
import type { Geo, V3 } from '../core/geo.ts';
import { HIGH_BRIDGES, type HighBridge } from '../shared/spans.ts';
import { valleyAt } from '../shared/valley.ts';

const STEEL = defineMaterial('span.steel', { color: [0.13, 0.145, 0.175], rough: 0.62 }), GREEN = defineMaterial('span.green', { color: [0.3, 0.36, 0.33], rough: 0.66 }), STONE = defineMaterial('span.stone', { color: [0.66, 0.64, 0.58], rough: 0.9, tex: 'concrete_wall' });
/** Underside of the street, and the floor of the subway below it. */
const DECK = -1.5, TRACKS = -6.1;
export type Place = (x: number, z: number) => { x: number; z: number; geo: Geo };
/** Something round that nobody walks or drives through: x, z, radius; 1 = it stands on the street, not below it. */
export type Column = [x: number, z: number, r: number, top?: 1];

/** Puts things together along one bridge: t metres along it, y up, o to its right. */
export class Site {
  readonly L: number; private readonly ux: number; private readonly uz: number;
  constructor(private readonly b: Pick<HighBridge, 'from' | 'to'>, private readonly at: Place) { const dx = b.to[0] - b.from[0], dz = b.to[1] - b.from[1]; this.L = Math.hypot(dx, dz); this.ux = dx / this.L; this.uz = dz / this.L; }
  xz(t: number, o: number): [number, number] { return [this.b.from[0] + this.ux * t - this.uz * o, this.b.from[1] + this.uz * t + this.ux * o]; }
  floor(t: number, o: number): number { const [x, z] = this.xz(t, o); return valleyAt(x, z); }
  /** A bar from one place to another, w wide and h high; its ends stay open. `up`: h is measured upright, else along the bridge. */
  bar(m: number, a: V3, b: V3, w: number, h: number): void {
    const [x, z] = this.xz((a[0] + b[0]) / 2, (a[2] + b[2]) / 2), c = this.at(x, z), g = c.geo.use(m), P = (p: V3, u: V3, v: V3, i: number, j: number): V3 => { const t = p[0] + u[0] * i + v[0] * j, y = p[1] + u[1] * i + v[1] * j, [X, Z] = this.xz(t, p[2] + u[2] * i + v[2] * j); return [X - c.x, y, Z - c.z]; };
    const d: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, e: V3 = [d[0] / l, d[1] / l, d[2] / l], side: V3 = Math.abs(e[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], k = side[0] * e[0] + side[2] * e[2], u0: V3 = [side[0] - e[0] * k, -e[1] * k, side[2] - e[2] * k], ul = Math.hypot(...u0), u: V3 = [u0[0] / ul, u0[1] / ul, u0[2] / ul], v: V3 = [e[1] * u[2] - e[2] * u[1], e[2] * u[0] - e[0] * u[2], e[0] * u[1] - e[1] * u[0]];
    const q = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as const; for (let i = 0; i < 4; i++) { const [i0, j0] = q[i]!, [i1, j1] = q[(i + 1) % 4]!; g.quad(P(a, u, v, i0, j0), P(a, u, v, i1, j1), P(b, u, v, i1, j1), P(b, u, v, i0, j0)); }
  }
  /** An upright block with as many corners as `ring` has (t, o around a middle), closed on top. */
  block(m: number, t: number, o: number, ring: readonly (readonly [number, number])[], y0: number, y1: number, shrink = 1): void {
    const [x, z] = this.xz(t, o), c = this.at(x, z), g = c.geo.use(m), p = (i: number, y: number, k: number): V3 => { const r = ring[i % ring.length]!, [X, Z] = this.xz(t + r[0] * k, o + r[1] * k); return [X - c.x, y, Z - c.z]; };
    for (let i = 0; i < ring.length; i++) g.quad(p(i + 1, y0, 1), p(i, y0, 1), p(i, y1, shrink), p(i + 1, y1, shrink)); for (let i = 1; i + 1 < ring.length; i++) g.face3(p(0, y1, shrink), p(i + 1, y1, shrink), p(i, y1, shrink));
  }
}
const rect = (a: number, b: number): [number, number][] => [[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]];
const eight = (a: number, b: number, c = 0.29): [number, number][] => [[-a / 2 + a * c, -b / 2], [a / 2 - a * c, -b / 2], [a / 2, -b / 2 + b * c], [a / 2, b / 2 - b * c], [a / 2 - a * c, b / 2], [-a / 2 + a * c, b / 2], [-a / 2, b / 2 - b * c], [-a / 2, -b / 2 + b * c]];

/** `columns` takes what nobody walks or drives through down there: x, z and how far around. */
export function highBridges(at: Place, columns: Column[]): void {
  for (const b of HIGH_BRIDGES) {
    const s = new Site(b, at), ends = [0, ...b.piers.map((p) => p[0]), s.L], thick = [0, ...b.piers.map((p) => p[1]), 0], foot = (t: number, o: number, r: number): number => Math.min(...[[-r, -r], [r, -r], [r, r], [-r, r], [0, 0]].map(([a, c]) => s.floor(t + a!, o + c!))) - 0.8;
    const stand = (t: number, o: number, w: number, d: number): void => { if (s.floor(t, o) > -1.2) return; const n = Math.max(1, Math.round(d / w)); for (let i = 0; i < n; i++) columns.push([...s.xz(t, o + d * ((i + 0.5) / n - 0.5)), (w / 2) * 1.08]); };
    if (b.kind === 'arches') {
      const RIBS = [-9.3, -3.4, 2.6, 9.3], springs = (a: number, c: number): number => -7.4 - Math.min(22, (c - a) * 0.255);
      for (let i = 0; i + 1 < ends.length; i++) {
        const a = ends[i]! + thick[i]! / 2, c = ends[i + 1]! - thick[i + 1]! / 2, W = c - a, low = springs(a, c), n = Math.max(6, Math.round(W / 5.6 / 2) * 2);
        if (W < 40) { for (const o of [-9, -3, 3, 9]) s.bar(STEEL, [a, -2.6, o], [c, -2.6, o], 0.5, 2.2); } else {
          const u = (k: number) => (2 * k) / n - 1, bow = (k: number) => 1 - u(k) ** 2, lo = (k: number): V3 => [a + (W * k) / n, low + (-7.4 - low) * bow(k), 0], hi = (k: number): V3 => [a + (W * k) / n, low + 2.1 + (-2.5 - low - 2.1) * bow(k), 0], put = (p: V3, o: number): V3 => [p[0], p[1], o];
          for (const o of RIBS) for (let k = 0; k <= n; k++) {
            if (k < n) { s.bar(STEEL, put(lo(k), o), put(lo(k + 1), o), 0.62, 0.62); s.bar(STEEL, put(hi(k), o), put(hi(k + 1), o), 0.62, 0.56); const up = k < n / 2; s.bar(STEEL, put(up ? hi(k) : lo(k), o), put(up ? lo(k + 1) : hi(k + 1), o), 0.3, 0.3); }
            s.bar(STEEL, put(lo(k), o), put(hi(k), o), 0.34, 0.34); const top = hi(k); if (DECK - 0.8 - top[1] > 0.6) s.bar(STEEL, put(top, o), [top[0], DECK - 0.6, o], 0.42, 0.42);
          }
          for (let k = 0; k <= n; k++) { const p = lo(k), q = hi(k); s.bar(STEEL, put(p, RIBS[0]!), put(p, RIBS[3]!), 0.3, 0.34); if (k & 1) { s.bar(STEEL, put(p, RIBS[0]!), put(q, RIBS[1]!), 0.2, 0.2); s.bar(STEEL, put(p, RIBS[3]!), put(q, RIBS[2]!), 0.2, 0.2); } if (k < n) { const e = lo(k + 1); s.bar(STEEL, put(p, RIBS[k & 1 ? 0 : 1]!), put(e, RIBS[k & 1 ? 1 : 0]!), 0.2, 0.2); s.bar(STEEL, put(p, RIBS[k & 1 ? 2 : 3]!), put(e, RIBS[k & 1 ? 3 : 2]!), 0.2, 0.2); } }
        }
        for (const o of RIBS) s.bar(STEEL, [a, DECK - 0.45, o], [c, DECK - 0.45, o], 0.45, 0.9);
      }
      for (let t = 3; t < s.L; t += 5.6) s.bar(STEEL, [t, DECK - 0.3, -b.half + 0.5], [t, DECK - 0.3, b.half - 0.5], 0.34, 0.6);
      // the subway: a floor on beams, a walkway with a railing on both sides
      const from = 12, to = s.L - 6; for (let t = from; t < to; t += 24) {
        const e = Math.min(to, t + 24); s.bar(M.concreteDark, [t, TRACKS, -1.7], [e, TRACKS, -1.7], 13.2, 0.42); for (const o of [-8, -5.2, -1.7, 1.8, 4.6]) s.bar(STEEL, [t, TRACKS - 0.65, o], [e, TRACKS - 0.65, o], 0.3, 0.9);
        for (const o of [-8.2, 4.8]) { for (const y of [0.55, 0.85, 1.25]) s.bar(STEEL, [t, TRACKS + 0.2 + y, o], [e, TRACKS + 0.2 + y, o], 0.05, 0.06); for (let q = t; q < e; q += 2.4) s.bar(STEEL, [q, TRACKS + 0.2, o], [q, TRACKS + 1.5, o], 0.07, 0.07); }
        for (const o of [-5.2, 1.8]) for (const r of [-0.75, 0.75]) s.bar(M.galvanised, [t, TRACKS + 0.32, o + r], [e, TRACKS + 0.32, o + r], 0.08, 0.16);
      }
      b.piers.forEach(([t, w], i) => {
        const spring = Math.max(Math.min(springs(ends[i]! + thick[i]! / 2, t - w / 2), springs(t + w / 2, ends[i + 2]! - thick[i + 2]! / 2)), -40) - 1.2;
        for (const side of [-1, 1]) { const o = side * (b.half - 1.1), base = foot(t, o, 4); s.block(STONE, t, o, eight(w, 5.6), Math.min(base, spring), -4.2, 0.97); s.block(STONE, t, o, eight(w + 0.7, 6.2), -4.4, -3.7); s.block(STONE, t, o, eight(w - 0.5, 5.1), -3.7, 1.35); s.block(STONE, t, o, eight(w + 0.3, 5.7), 1.2, 1.55); if (base < spring) s.block(STONE, t, o * 0.98, rect(w + 2.2, 8.2), base, spring + 0.8, 0.93); stand(t, o, w + 2.2, 8.2); }
        // the wall between the two shafts, open where the trains pass and in an arch below them
        const y0 = foot(t, 0, 4), wide = b.half * 2 - 6; if (y0 < spring) s.block(STONE, t, 0, rect(w + 1.6, wide + 1), y0, spring + 0.8); if (spring > y0) stand(t, 0, w + 1.6, wide);
        s.block(STONE, t, 0, rect(w - 1.6, wide + 1), TRACKS - 3.4, TRACKS - 1.15); s.block(STONE, t, 0, rect(w - 1.6, wide + 1), DECK - 0.9, DECK); for (const o of [-wide / 2 + 1.6, wide / 2 - 1.6]) s.block(STONE, t, o, rect(w - 1.6, 4), spring + 0.6, TRACKS - 3.3);
      });
      // the veil: masts that lean outwards, a beam along their heads, rods from there down to the parapet
      for (const side of [-1, 1]) { const o0 = side * (b.half + 1.35), o1 = side * (b.half + 2.35), from2 = 8, n = Math.floor((s.L - 14) / 6.1); for (let k = 0; k <= n; k++) { const t = from2 + k * 6.1; s.bar(M.galvanised, [t, -1.1, o0], [t, 5.4, o1], 0.16, 0.26); s.bar(M.galvanised, [t, 3.5, o1 - side * 1.15], [t, 4.5, o1 + side * 0.75], 0.09, 0.12); if (k === n) continue; s.bar(M.galvanised, [t, 4.0, o1 - side * 0.9], [t + 6.1, 4.0, o1 - side * 0.9], 0.26, 0.3); for (let q = 0.2; q < 6.1; q += 0.38) s.bar(M.galvanised, [t + q, 0.9, o0 - side * 0.35], [t + q, 3.9, o1 - side * 0.9], 0.016, 0.016); } }
    } else {
      const RIBS = [-8.6, 0, 8.6], DEEP = 7.6;
      for (let i = 0; i + 1 < ends.length; i++) {
        const a = ends[i]!, c = ends[i + 1]!, n = Math.max(4, Math.round((c - a) / 7.2 / 2) * 2), P = (k: number, up: boolean, o: number): V3 => { const t = a + ((c - a) * k) / n, end = (i === 0 && k === 0) || (i + 2 === ends.length && k === n); return [t, up ? DECK - 0.7 : end ? DECK - 1.6 : DECK - 0.7 - DEEP, o]; };
        for (const o of RIBS) for (let k = 0; k <= n; k++) { if (k < n) { s.bar(GREEN, P(k, true, o), P(k + 1, true, o), 0.6, 0.6); s.bar(GREEN, P(k, false, o), P(k + 1, false, o), 0.6, 0.6); s.bar(GREEN, P(k, !!(k & 1), o), P(k + 1, !(k & 1), o), 0.42, 0.42); } s.bar(GREEN, P(k, false, o), P(k, true, o), 0.32, 0.32); }
        for (let k = 0; k <= n; k++) { s.bar(GREEN, P(k, false, RIBS[0]!), P(k, false, RIBS[2]!), 0.28, 0.32); s.bar(GREEN, P(k, true, -b.half + 0.6), P(k, true, b.half - 0.6), 0.34, 0.6); if (k < n) { s.bar(GREEN, P(k, false, RIBS[k & 1 ? 0 : 1]!), P(k + 1, false, RIBS[k & 1 ? 1 : 0]!), 0.2, 0.2); s.bar(GREEN, P(k, false, RIBS[k & 1 ? 2 : 1]!), P(k + 1, false, RIBS[k & 1 ? 1 : 2]!), 0.2, 0.2); } }
      }
      for (const [t, w] of b.piers) {
        const top = DECK - 0.9 - DEEP; for (const o of [-8.2, 8.2]) { const base = foot(t, o, 3); if (base > top - 2) continue; s.block(STONE, t, o, rect(w + 1, 5.2), base, top - 1.6, Math.max(0.62, 1 - (top - base) * 0.012)); stand(t, o, w + 1, 5.2); } const y0 = foot(t, 0, 3);
        s.block(STONE, t, 0, rect(w - 0.4, 21.5), top - 1.7, top); if (top - y0 > 14) s.block(STONE, t, 0, rect(w - 1.1, 14), (top + y0) / 2 - 1.2, (top + y0) / 2 + 1);
      }
    }
  }
}
