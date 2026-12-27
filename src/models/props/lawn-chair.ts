/** The folding chair that comes down from a balcony (world/encounter-chair.ts): aluminium tubes and a sling of cloth, as they stand on half the balconies of the city. Whole, and as it is after 130 metres. */
import { type Geo, m4, type V3 } from '../../core/geo.ts';
import type { Objects } from '../../world/objects.ts';
import type { Knocked } from '../../world/knocked.ts';
import { packGeo } from '../../world/pack.ts';
import { toModel, type Kit } from './kit.ts';
import { P } from './mats.ts';

/** Facing -Z, 0.56 wide, the seat 0.43 high, 0.87 to the top of the back. */
function lawnChair(k: Kit): void {
  const W = 0.27, r = 0.0125, across = (y: number, z: number, w = W): void => { k.tube([[-w, y, z], [w, y, z]], r, 7); }; k.mat(P.greyLight);
  for (const s of [-1, 1]) {
    const a = s * W, b = s * (W - 0.03); k.tube(k.fillet([[a, 0.012, 0.25], [a, 0.42, -0.19], [a, 0.63, -0.2], [a, 0.64, 0.2]] as V3[], 0.05, 3), r, 7); // the rear foot runs up to the front of the seat and on into the arm rest
    k.tube(k.fillet([[b, 0.012, -0.25], [b, 0.42, 0.16], [b, 0.87, 0.3]] as V3[], 0.06, 3), r, 7); if (k.near) k.mat(P.plastic).box(a, 0.652, 0.01, 0.034, 0.02, 0.3, 0.006).cyl([a, 0.012, 0.25], [a, 0, 0.25], 0.017, 0.017, 8).cyl([b, 0.012, -0.25], [b, 0, -0.25], 0.017, 0.017, 8).mat(P.greyLight);
  }
  across(0.012, 0.25); across(0.012, -0.25, W - 0.03); across(0.42, -0.19); across(0.42, 0.16, W - 0.03); across(0.87, 0.3, W - 0.03);
  k.mat(P.clothNavy).box(0, 0.418, -0.015, 0.47, 0.012, 0.35, 0.003).at(m4.mul(m4.translate(0, 0.65, 0.231), m4.rotX(0.3)), (q) => q.box(0, 0, 0, 0.46, 0.42, 0.012, 0.003)); if (k.near) k.mat(P.clothCream).box(0, 0.4255, -0.015, 0.09, 0.002, 0.35, 0);
}
/** What the pavement makes of it: the back folded down over one arm rest, the frame out of square, a foot splayed. Every point moves, so nothing comes apart. */
function bend(g: Geo): void {
  const p = g.pos, n = g.nrm, turn = (l: Float64Array, i: number, a: number, y0: number, z0: number): void => { const y = l[i + 1]! - y0, z = l[i + 2]! - z0, c = Math.cos(a), s = Math.sin(a); l[i + 1] = y0 + y * c - z * s; l[i + 2] = z0 + y * s + z * c; };
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!, back = Math.max(0, Math.min(1, (y - 0.42) / 0.12)) * Math.max(0, Math.min(1, (z - 0.12) / 0.05)), a = -(1.0 + 1.3 * x) * back; if (a) { turn(p, i, a, 0.42, 0.16); turn(n, i, a, 0, 0); }
    p[i] = p[i]! + 0.26 * (p[i + 1]! - 0.2) * (0.6 + z); if (x > 0 && z < 0 && y < 0.4) { p[i] = p[i]! + 0.3 * (0.4 - y); p[i + 1] = p[i + 1]! + 0.22 * (0.4 - y); } p[i + 1] = p[i + 1]! + 0.05 * Math.sin(x * 9 + z * 5) * Math.min(1, y * 4);
  }
}
/** The two as pieces that wait out of sight. Among the things that move, before Objects.finish(). */ export const LAWN = { whole: 'piece.lawn.chair', broken: 'piece.bent.chair' } as const;
/** `whole` and `broken`, for the page and for tests. */
export const lawnChairs = (): { whole: ReturnType<typeof toModel>; broken: ReturnType<typeof toModel> } => { const o = { lodDist: [9, 30], maxDist: 340, solid: 0 }; return { whole: toModel('lawn.whole', { ...o, build: lawnChair }), broken: toModel('lawn.bent', { ...o, build: (k) => { lawnChair(k); bend(k.g); } }) }; };
export function lawnSlots(obj: Objects, knocked: Knocked): void {
  const m = lawnChairs(); for (const [kind, q] of [['piece.lawn', m.whole], ['piece.bent', m.broken]] as const) { const first = obj.reserve(1), id = obj.addModel(q.id, q.lods, { lodDist: q.lodDist, maxDist: q.maxDist, shadow: 160 }); obj.floats[first * 16 + 1] = -100; obj.setDynamic(id, first, 0); knocked.pool(kind, 'chair', id, first, 1, packGeo(q.lods[1]!)); }
}
