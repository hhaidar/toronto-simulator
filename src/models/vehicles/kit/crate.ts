/** Upright box with rounded corners whose walls are partitioned by drawn features: truck bodies, and far stand-ins for slab bodies. */
import { Geo, type V2, v3 } from '../../../core/geo.ts';
import { type Body, MX, type Side } from './body.ts';
import { VM } from './mats.ts';
import { mix } from './math.ts';
import { type EdgePt, type Hit, Patch } from './patch.ts';

/** What feature callbacks need to place outlines, shared by curved bodies and plain crates. */
export type View = Pick<Body, 'lod' | 'uB' | 'side' | 'front' | 'rear'>;
export interface CrateDef {
  half: number; z0: number; z1: number; y0: number; y1: number;
  /** Radius and segments of the upright corners, chamfer along the roof edge. */ r: number; n?: number; lip?: number;
  mat: number; roof?: number; /** Dark underside. */ floor?: boolean;
}

export function crate(g: Geo, lod: number, k: CrateDef, draw: (v: View, p: Patch, side: Side) => void): void {
  const { half: h, z0, z1, r } = k, n = k.n ?? 1, lip = k.lip ?? 0.03, yt = k.y1 - lip;
  // right half of the footprint from the front centre to the rear centre
  const foot: { p: V2; n: V2; u: number }[] = [{ p: [0, z0], n: [0, -1], u: 0 }];
  for (const e of [0, 1]) for (let i = 0; i <= n; i++) {
    const a = mix(-Math.PI / 2, Math.PI / 2, (e + i / n) / 2), c: V2 = [Math.cos(a), Math.sin(a)], q: V2 = [h - r + c[0] * r, (e ? z1 - r : z0 + r) + c[1] * r], l = foot[foot.length - 1]!;
    foot.push({ p: q, n: c, u: l.u + Math.hypot(q[0] - l.p[0], q[1] - l.p[1]) });
  }
  const end = foot[foot.length - 1]!, uB = end.u + end.p[0];
  foot.push({ p: [0, z1], n: [0, 1], u: uB });
  const map = (u: number, y: number): Hit => {
    let i = 0;
    while (i + 2 < foot.length && foot[i + 1]!.u < u) i++;
    const a = foot[i]!, b = foot[i + 1]!, t = (u - a.u) / (b.u - a.u);
    return { p: [mix(a.p[0], b.p[0], t), y, mix(a.p[1], b.p[1], t)], n: v3.norm([mix(a.n[0], b.n[0], t), 0, mix(a.n[1], b.n[1], t)]) };
  };
  const find = (v: number, c: 0 | 1, i0: number, i1: number) => {
    const s = Math.sign(foot[i1]!.p[c] - foot[i0]!.p[c]);
    let i = i0;
    while (i + 1 < i1 && (foot[i + 1]!.p[c] - v) * s < 0) i++;
    const a = foot[i]!, b = foot[i + 1]!;
    return mix(a.u, b.u, (v - a.p[c]) / (b.p[c] - a.p[c] || 1));
  };
  const m = n + 1, last = foot.length - 1;
  const view: View = {
    lod, uB,
    side: (l) => l.map(([z, y]) => [find(Math.max(z0 + 1e-4, Math.min(z1 - 1e-4, z)), 1, 1, last - 1), y]),
    front: (l) => l.map(([x, y]) => [x <= h - r ? x : find(Math.min(x, h - 1e-4), 0, 1, m), y]),
    rear: (l) => l.map(([x, y]) => [x <= h - r ? uB - x : find(Math.min(x, h - 1e-4), 0, last - m, last - 1), y]),
  };
  for (const side of [1, -1] as const) {
    const q = new Geo(), edge: EdgePt[] = [...foot.map((f) => ({ q: [f.u, k.y0] as V2 })), ...foot.map((f) => ({ q: [f.u, yt] as V2 })).reverse()], p = new Patch(map, edge);
    for (const f of foot.slice(1, -1)) p.line([[f.u, k.y0], [f.u, yt]]);
    draw(view, p, side);
    p.build(q, k.mat, 1e-3, 1);
    // rolled roof edge
    if (!lip) { g.append(q, side > 0 ? undefined : MX); continue; }
    q.use(k.roof ?? k.mat);
    const s = Math.SQRT1_2, id = foot.map((f): [number, number] => {
      const o = lip * 0.8;
      return [q.v([f.p[0], yt, f.p[1]], v3.norm([f.n[0], 0.35, f.n[1]])), q.v([Math.max(0, f.p[0] - f.n[0] * o), k.y1, f.p[1] - f.n[1] * o], v3.norm([f.n[0] * s, 1, f.n[1] * s]))];
    });
    for (let i = 0; i + 1 < id.length; i++) { const [a, b] = id[i]!, [c, d] = id[i + 1]!; q.tri(a, b, d).tri(a, d, c); }
    g.append(q, side > 0 ? undefined : MX);
  }
  const ring = (d: number): number[] => { const t = foot.slice(1, -1).map((f): V2 => [f.p[0] - f.n[0] * d, f.p[1] - f.n[1] * d]); return [...t, ...t.map(([x, z]): V2 => [-x, z]).reverse()].flat(); };
  g.use(k.roof ?? k.mat).cap(ring(lip * 0.8), k.y1);
  if (k.floor) g.use(VM.gap).cap(ring(0), k.y0, false);
}
