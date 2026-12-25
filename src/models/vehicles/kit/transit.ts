/** Windows of passenger vehicles and their plug doors, with glass one can look through. */
import { type V2, v3 } from '../../../core/geo.ts';
import { type Body, shut } from './body.ts';
import { circle } from './features.ts';
import { VM } from './mats.ts';
import { rounded } from './math.ts';
import type { Patch } from './patch.ts';

export const box = (z0: number, z1: number, y0: number, y1: number): V2[] => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
export const softBox = (l: V2[], r: number, near: boolean) => (near ? rounded(l, r, 0.035) : l);

/** Lay a flat panel (convex outline in side view) on a straight flank, `up` metres in front of it. From further off this costs a fraction of an outline cut into the skin. */
export function lay(b: Body, l: V2[], mat: number, up = 0.004): void {
  const area = l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  b.late.push((g) => {
    g.use(mat);
    const id = (area > 0 ? [...l].reverse() : l).map(([z, y]) => { const h = b.s.flank(z, y); return g.v(v3.add(h.p, v3.scale(h.n, up)), h.n); });
    for (let i = 2; i < id.length; i++) g.tri(id[0]!, id[i - 1]!, id[i]!);
  });
}

/** Glass one can look through: the renderer traces the hall behind it (cabins.ts), at every distance, so that nothing changes when the detail does. */
export function clear(b: Body, p: Patch, z0: number, z1: number, y0: number, y1: number, hopper = 0): void {
  const near = b.lod === 0, l = box(z0, z1, y0, y1);
  p.region({ poly: b.side(near ? rounded(l, 0.05, 0.05) : l), mat: VM.glass });
  if (near && hopper) p.region({ poly: b.side(box(z0 - 0.01, z1 + 0.01, hopper, hopper + 0.025)), mat: VM.gloss });
}

export interface DoorOpts { leaves: number; /** glass heights: upper pane, lower pane */ up: V2; low?: V2; depth?: number }
/** Glazed plug door, one or two leaves, in a dark frame down to the step. */
export function door(b: Body, p: Patch, z0: number, z1: number, y0: number, y1: number, o: DoorOpts): void {
  const near = b.lod === 0, dp = o.depth ?? 0.02, S = (l: V2[], mat: number, inn = 0) => p.region({ poly: b.side(l), mat, inset: near ? inn : 0, wall: VM.gap });
  S(box(z0, z1, y0, y1), VM.gloss, dp);
  const e = 0.06, w = (z1 - z0 - e * (o.leaves + 1)) / o.leaves;
  for (let i = 0; i < o.leaves; i++) {
    const a = z0 + e + i * (w + e), c = a + w;
    S(softBox(box(a, c, o.up[0], o.up[1]), 0.03, near), VM.glass, dp);
    if (b.lod < 2 && o.low) S(softBox(box(a, c, o.low[0], o.low[1]), 0.03, near), VM.glass, dp);
    if (!near) continue;
    // notice, push button, emergency release
    const m = (a + c) / 2;
    S(box(m - 0.14, m + 0.14, y1 - 0.335, y1 - 0.235), VM.yellow, dp);
    S(box(m - 0.035, m + 0.035, 1.17, 1.25), VM.white, dp);
    S(circle(0, 0, 0.026, 7).map(([x, y]) => [m + 0.17 + x, 1.21 + y]), VM.red, dp);
    S(box(a, c, y0 + 0.06, y0 + 0.08), VM.steel, dp - 0.002);
  }
  if (near && o.leaves > 1) shut(p, b.side([[(z0 + z1) / 2, y0 + 0.005], [(z0 + z1) / 2, y1 - 0.005]]), 0.012);
}
/** From afar the destination box is two flat plates in front of the windscreen, dark and amber; cut into the nose they would cost ten times as much. */
export function signAfar(b: Body, side: number, dark: [x: number, y0: number, y1: number], amber: [x: number, y0: number, y1: number]): void {
  if (side > 0) b.late.push((g) => [dark, amber].forEach(([x, y0, y1], i) => { // (the other side is a mirror image of this one: draw it once)
    const z = (y: number) => b.s.face(0, y).p[2] - 0.01 - i * 0.01, a = z(y0), c = z(y1); g.use(i ? VM.amber : VM.gloss).quad([x, y0, a], [-x, y0, a], [-x, y1, c], [x, y1, c]);
  }));
}
/** Vertical panel joint. */
export const joint = (b: Body, p: Patch, z: number, y0: number, y1: number, w = 0.008) => shut(p, b.side([[z, y0], [z, y1]]), w);
