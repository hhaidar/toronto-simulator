/**
 * What Toronto puts into its tubs in November: cut spruce over the whole rim, twigs of red dogwood, birch poles, cones and berries. Placed by
 * src/workers/extras.ts wherever a tub stands. The needles are cut out of cards from the leaf atlas (spruce_b), as on the spruces of the streets.
 * Origin: middle of the tub, on its earth.
 */
import { rng, v3, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { cellUV } from '../trees/atlas.ts';
import type { Kit, PropSpec } from './kit.ts';

// not marked as leaves: those thin out right before the eyes, and people stand at these tubs
const SPRUCE = defineMaterial('tub.spruce', { color: [1, 1, 1], rough: 0.8, atlas: 'leaves' }), UNDER = defineMaterial('tub.under', { color: [0.13, 0.17, 0.11], rough: 0.95 }), DOGWOOD = defineMaterial('tub.dogwood', { color: [0.55, 0.1, 0.08], rough: 0.5 });
const BIRCH = defineMaterial('tub.birch', { color: [0.86, 0.84, 0.79], rough: 0.75 }), SCAR = defineMaterial('tub.scar', { color: [0.13, 0.11, 0.1], rough: 0.9 }), CONE = defineMaterial('tub.cone', { color: [0.36, 0.25, 0.16], rough: 0.9 }), BERRY = defineMaterial('tub.berry', { color: [0.7, 0.05, 0.05], rough: 0.3 });
const TAU = Math.PI * 2, GOLD = 2.39996;

/** A card bent along `path`, `wide` across at right angles to it and turned about it by `roll`; its upper side is lit as if it bulged. */
function bough(k: Kit, path: V3[], wide: number, roll: number): void {
  const [u0, v0, u1, v1] = cellUV('spruce_b'), g = k.g, n = path.length - 1; g.use(SPRUCE); let a = -1, b = -1;
  for (let i = 0; i <= n; i++) {
    const p = path[i]!, d = v3.norm(v3.sub(path[Math.min(n, i + 1)]!, path[Math.max(0, i - 1)]!)), flat = v3.norm(v3.cross(d, [0, 1, 0])), up = v3.cross(flat, d), side = v3.add(v3.scale(flat, Math.cos(roll)), v3.scale(up, Math.sin(roll))), top = v3.add(v3.scale(up, Math.cos(roll)), v3.scale(flat, -Math.sin(roll)));
    const u = u0 + ((u1 - u0) * i) / n, out = v3.norm([p[0], 0.02, p[2]]), at = (e: number): number => g.v(v3.add(p, v3.scale(side, (e * wide) / 2)), v3.norm(v3.add(v3.add(v3.scale(top, top[1] < 0 ? -0.5 : 0.5), v3.scale(side, e * 0.45)), v3.add(v3.scale(out, 0.45), [0, 0.3, 0]))), u, e < 0 ? v0 : v1), l = at(-1), r = at(1);
    if (i) { g.tri(a, b, r); g.tri(a, r, l); } a = l; b = r;
  }
}

/** `edge(a)`: from the middle to the rim in direction a. `hang`: how far the outer boughs come down. */
function filling(k: Kit, edge: (a: number) => number, hang: number, share: number, tall: number): void {
  const R = rng(29), few = (n: number, m: number, l: number): number => Math.round(k.pick(n, m, l) * share), seg = k.pick(4, 2, 1), curve = (a: number, r0: number, y0: number, r1: number, y1: number, lift: number, turn: number): V3[] => Array.from({ length: seg + 1 }, (_, i) => { const t = i / seg, r = r0 + (r1 - r0) * t, b = a + turn * t * t; return [Math.sin(b) * r, y0 + (y1 - y0) * t * t + lift * Math.sin(Math.PI * Math.min(1, t * 1.15)), Math.cos(b) * r]; });
  const N = k.pick(28, 16, 9), ring = Array.from({ length: N }, (_, i) => (i / N) * TAU); // dark green under it all, so that no earth shows
  k.mat(UNDER); { const top = k.g.v([0, 0.1, 0], [0, 1, 0], 0, 0), low = ring.map((a) => { const r = edge(a) * 0.99; return k.g.v([Math.sin(a) * r, 0.015, Math.cos(a) * r], v3.norm([Math.sin(a), 1.2, Math.cos(a)]), 0, 0); }); low.forEach((q, i) => k.g.tri(top, q, low[(i + 1) % N]!)); }
  const row = (n: number, f: (a: number, e: number, j: number) => [V3[], number]): void => { for (let i = 0; i < n; i++) { const a = ((i + 0.5 * R() + 0.2) / n) * TAU, [p, w] = f(a, edge(a), R()); for (const roll of k.pick([-0.35, 1.1], [0], [0])) bough(k, p, w, roll + (R() - 0.5) * 0.5); } }, big = k.pick(1, 1.3, 1.75);
  // the outermost lie over the rim, which stands 6 cm above the earth, and hang down outside
  const over = (a: number, e: number, j: number): V3[] => ([[0.55, 0.06, 0], [0.92, 0.135, 0.2], [1.12, 0.1, 0.5], [1.22 + 0.07 * j, -hang * (0.25 + 0.4 * j), 0.8], [1.25 + 0.1 * j, -hang * (0.7 + 0.8 * j), 1]] as const).filter((_, i) => k.near || i % 2 === 0 || (k.mid && i === 1)).map(([q, y, t]): V3 => { const b = a + 0.3 * (j - 0.5) * t; return [Math.sin(b) * e * q, y, Math.cos(b) * e * q]; });
  row(few(26, 21, 9), (a, e, j) => [over(a, e, j), (0.27 + 0.06 * j) * big]);
  row(few(20, 14, 6), (a, e, j) => [curve(a + 0.13, e * 0.3, 0.07, e * 0.98 + 0.05 * j, 0.125 - 0.02 * j, 0.06, 0.5 * (j - 0.5)), (0.26 + 0.05 * j) * big]);
  row(few(14, 6, 0), (a, e, j) => [curve(a, e * 0.1, 0.05, e * (0.5 + 0.2 * j), 0.2 + 0.1 * j, 0.03, 0.4 * (j - 0.5)), 0.24 * big]);
  // red twigs, fanning out
  for (let i = 0, n = few(20, 10, 5); i < n; i++) {
    const a = i * GOLD, r = 0.05 + 0.2 * Math.sqrt((i + 0.5) / n), h = tall * (0.62 + 0.38 * R()), at = (t: number): V3 => [Math.sin(a) * (r + 0.13 * t ** 1.5), 0.03 + h * t, Math.cos(a) * (r + 0.13 * t ** 1.5)], w = k.pick(1, 1.5, 2.4); k.mat(DOGWOOD).tube([at(0), at(0.5), at(1)], (t) => (0.0046 - 0.0026 * t) * w, 3);
    if (k.near) for (let j = 0; j < 3; j++) { const p = at(0.4 + 0.17 * j), b = a + (j & 1 ? 1.5 : -1.5), l = 0.2 - 0.03 * j; k.tube([p, v3.add(p, [Math.sin(b) * l * 0.42, l, Math.cos(b) * l * 0.42])], (t) => 0.0025 - 0.0012 * t, 3); }
  }
  // three birch poles that lean together
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4, h = tall * [0.98, 0.76, 0.6][i]!, r = 0.019 - 0.002 * i, foot: V3 = [Math.sin(a) * 0.1, 0, Math.cos(a) * 0.1], top: V3 = [Math.sin(a + 0.5) * 0.16, h, Math.cos(a + 0.5) * 0.16]; k.mat(BIRCH).cyl(foot, top, r, r * 0.92, 8, 'top'); if (!k.near) continue;
    const up = v3.norm(v3.sub(top, foot)); k.mat(SCAR); for (let j = 0; j < 7; j++) { const p = v3.lerp(foot, top, 0.24 + 0.1 * j), b = j * 2.3 + i, n: V3 = [Math.sin(b), 0, Math.cos(b)], s = v3.norm(v3.cross(up, n)), c = v3.add(p, v3.scale(n, r * 0.99 + 0.0008)), q = (x: number, y: number): V3 => v3.add(c, v3.add(v3.scale(s, x), v3.scale(up, y))), w = 0.006 + 0.004 * R(); k.g.quad(q(-w, -0.002), q(w, -0.002), q(w, 0.0025), q(-w, 0.0025)); }
  }
  if (!k.mid) return;
  for (let i = 0; i < few(6, 4, 0); i++) { const a = i * GOLD + 0.8, r = edge(a) * (0.62 + 0.2 * R()), p: V3 = [Math.sin(a) * r, 0.155, Math.cos(a) * r], d: V3 = [Math.sin(a * 3) * 0.045, 0.02, Math.cos(a * 3) * 0.045], q = [-1, -0.4, 0.3, 1].map((t) => v3.add(p, v3.scale(d, t))); k.mat(CONE).cyl(q[0]!, q[1]!, 0.012, 0.026, 7, 'bottom').cyl(q[1]!, q[2]!, 0.028, 0.024, 7, false).cyl(q[2]!, q[3]!, 0.022, 0.006, 7, 'top'); }
  k.mat(BERRY); for (let i = 0; i < few(24, 8, 0); i++) { const c = i % 4, a = c * 1.62 + 0.3, r = edge(a) * 0.72, b = i * GOLD; k.ball([Math.sin(a) * r + Math.sin(b) * 0.026, 0.165 + 0.02 * R(), Math.cos(a) * r + Math.cos(b) * 0.026], k.pick(0.0105, 0.016, 0), 6, 4); }
}

/** For the round black tubs of Front Street, 1.2 m wide; tall grass stands in their middle all year. */
export const tub_winter: PropSpec = { lodDist: [5.5, 19], maxDist: 140, solid: 0, build: (k) => filling(k, () => 0.58, 0.17, 1, 0.8) };
/** For the square concrete ones, 1.16 m wide. */
export const tub_winter_square: PropSpec = { lodDist: [5.5, 19], maxDist: 120, solid: 0, build: (k) => filling(k, (a) => Math.min(0.68, 0.53 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)))), 0.09, 0.85, 0.95) };
