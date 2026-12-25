/**
 * Myhal Centre (Montgomery Sisam with Feilden Clegg Bradley, 2018) on St. George Street: eight storeys between slender fins of pale concrete that change their rhythm from floor to
 * floor, buff brick where the walls are closed, a glazed ground floor set back under a dark soffit, oak doors. South front after photographs, the other sides in the same manner.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { panes, plain } from './campus-modern.ts';
import { Face, lerp, ringRect, shift, slab, sweep } from './kit.ts';
import { letters } from './letters.ts';
import { GL, litGlass } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const Y = {
  fin: defineMaterial('myhal.concrete', { color: [0.665, 0.635, 0.58], rough: 0.86, tex: 'concrete', texSize: 4 }),
  brick: defineMaterial('myhal.brick', { color: [0.64, 0.57, 0.43], rough: 0.9, tex: 'brick_buff', texSize: 2.8 }),
  soffit: defineMaterial('myhal.soffit', { color: [0.115, 0.115, 0.125], rough: 0.6 }),
  bar: defineMaterial('myhal.bar', { color: [0.05, 0.052, 0.056], rough: 0.4, metal: 0.4 }),
  oak: defineMaterial('myhal.oak', { color: [0.56, 0.35, 0.165], rough: 0.6, tex: 'wood_planks' }),
  stone: defineMaterial('myhal.bench', { color: [0.6, 0.585, 0.55], rough: 0.88, tex: 'concrete' }),
  letter: defineMaterial('myhal.letter', { color: [0.7, 0.7, 0.68], rough: 0.5 }),
} as const;
const X = -441.1, Z = 795, W = 22.2, N = -22.2, S = 20, G0 = 5.4, TOP = 38.4;
/** A front: rails of concrete at every second floor, fins between them, glass or brick behind. `shut` = the parts of the front that are brick, 0..1. */
function front(g: Geo, hi: boolean, f: Face, shut: readonly (readonly [number, number])[], seed: number): void {
  const rows = [G0 + 0.55, G0 + 3.6, G0 + 11.8, G0 + 20, G0 + 26.2, TOP - 0.9], n = Math.round(f.len / 1.55), w = f.len / n, closed = (u: number, k: number): boolean => k === 0 || shut.some(([a, b]) => u / f.len > a && u / f.len < b);
  g.use(Y.brick); plain(g, f, G0, TOP); if (!hi) { for (let k = 1; k + 1 < rows.length; k++) for (const [a, b] of [[0, shut[0]?.[0] ?? 1], [shut[0]?.[1] ?? 1, 1]] as const) if (b - a > 0.05) panes(g, false, f, a * f.len + 0.4, b * f.len - 0.4, rows[k]! + 0.3, rows[k + 1]! - 0.3, 0.05, Math.round((b - a) * n), Y.bar, seed + k); g.use(Y.fin); for (const v of [...rows, TOP - 0.2]) slab(g, f, 0, v - 0.2, f.len, v + 0.2, 0, 0.4, 'lr'); return; }
  for (let k = 0; k + 1 < rows.length; k++) { const v0 = rows[k]! + 0.2, v1 = rows[k + 1]! - 0.2, fl = Math.max(1, Math.round((v1 - v0) / 4.1)); for (let i = 0; i < n; i++) { const c = (i + 0.5) * w, s = Math.sin(seed * 9.1 + k * 23.7 + i * 57.3) * 43758.5, t = s - Math.floor(s); if (closed(c, k) && !(k === 0 && t > 0.45)) continue; if (t < 0.24) continue; for (let q = 0; q < fl; q++) { g.use(litGlass((t * 7.7 + q * 0.37) % 1)); plain(g, f, lerp(v0, v1, q / fl) + (q ? 0.35 : 0), lerp(v0, v1, (q + 1) / fl), c - w * 0.42, c + w * 0.3, 0.03); } g.use(Y.bar); plain(g, f, v0, v1, c + w * 0.3, c + w * 0.42, 0.035); if (fl > 1) plain(g, f, lerp(v0, v1, 0.5), lerp(v0, v1, 0.5) + 0.35, c - w * 0.42, c + w * 0.3, 0.036); }
    const step = k === 0 ? 4 : 1; g.use(Y.fin); for (let i = 0; i <= n; i += step) { const u = Math.min(f.len - 0.17, Math.max(0.17, i * w)), mid = closed(u - 0.1, k) && closed(u + 0.1, k) && k > 0; if (mid && i % 4) continue; slab(g, f, u - 0.17, v0, u + 0.17, v1, 0, 0.62, 'tb'); } }
  g.use(Y.fin); for (const v of rows) slab(g, f, -0.05, v - 0.2, f.len + 0.05, v + 0.2, 0, 0.7); slab(g, f, 0, TOP - 0.7, f.len, TOP + 0.3, 0, 0.3, 'b');
}
function model(hi: boolean): Geo {
  const g = new Geo(), r = ringRect(-W, N, W, S), F = Face.ring(r); front(g, hi, F[1]!, [[0.86, 1]], 11); front(g, hi, F[0]!, [[0.42, 0.62]], 12); front(g, hi, F[2]!, [[0.3, 0.68]], 13); front(g, hi, F[3]!, [[0, 0.16]], 14);
  g.use(M.concreteDark).cap(r, TOP - 0.3); g.use(Y.fin); sweep(g, r, true, [[0, TOP + 0.3], [-0.35, TOP + 0.3], [-0.35, TOP - 0.3]], 0, false); g.use(Y.soffit).quad([-W, G0, S], [-W, G0, N], [W, G0, N], [W, G0, S]); sweep(g, r, true, [[0, G0], [0.75, G0 + 0.05], [0.75, G0 + 0.35], [0, G0 + 0.35]], 0, false);
  { const p = ringRect(-W + 5, N + 5, W - 7, S - 7); g.use(Y.soffit); for (const f of Face.ring(p)) { plain(g, f, TOP - 0.3, 43.6); if (hi) for (let u = 1.2; u < f.len; u += 1.2) slab(g, f, u - 0.03, TOP, u + 0.03, 43.5, 0, 0.06, 'tb'); } g.use(M.concreteDark).cap(p, 43.6); }
  // the ground floor: dark glass to the south and west, brick at the back, the doors in a deep porch
  const q = ringRect(-W + 2.6, N + 0.6, W - 0.8, S - 2.2), Q = Face.ring(q), s = Q[1]!, a = 8.6; for (const i of [2, 3]) { g.use(Y.brick); plain(g, Q[i]!, 0, G0); if (hi) panes(g, true, Q[i]!, 4, 16, 1, 4.2, 0.04, 6, Y.bar, 30 + i, { w: 0.08 }); }
  panes(g, hi, Q[0]!, 0, Q[0]!.len, 0, G0, 0, 14, Y.bar, 40, { w: 0.07, cross: [0.55] }); panes(g, hi, s, 0, s.len - a, 0, G0, 0, 16, Y.bar, 41, { w: 0.07, cross: [0.55] }); g.use(Y.brick); plain(g, s, 0, G0, s.len - a + 5.2, s.len); const d = s.sub(s.len - a, s.len - a + 5.2, 0, -1.6); panes(g, hi, d, 0, 5.2, 0, G0, 0, 3, Y.bar, 42, { w: 0.12, cross: [0.62] }); g.use(Y.brick); g.quad(d.p(5.2, 0, 0), d.p(5.2, 0, 1.6), d.p(5.2, G0, 1.6), d.p(5.2, G0, 0)); g.use(GL.dim); g.quad(d.p(0, 0, 1.6), d.p(0, 0, 0), d.p(0, G0, 0), d.p(0, G0, 1.6));
  if (hi) { for (const u of [1, 2.62]) { g.use(Y.oak); slab(g, d, u, 0.03, u + 1.55, 3.1, 0.06, 0.14, 'b'); g.use(GL.lobby); for (const k of [0.3, 0.72, 1.12]) plain(g, d, 0.4, 2.8, u + k, u + k + 0.17, 0.145); } letters(g, d, 'geo', 'MYHAL CENTRE', 2.6, 3.6, 0.24, { center: true, depth: 0.02, d: 0.09, face: Y.letter, side: Y.letter }); g.use(Y.stone); slab(g, s, s.len - 3.2, 0, s.len - 0.2, 0.46, 0, 0.6, 'b'); g.box(-W + 6, 0.35, S + 4.4, 14, 0.7, 1.1, 'y'); g.use(Y.fin); for (const x of [-W + 0.6, W - 0.6]) g.box(x, G0 / 2, S - 0.6, 0.55, G0, 0.55, 'yY'); }
  return g;
}

export const myhal: LandmarkDef = {
  id: 'myhal-centre', name: 'Myhal Centre', blurb: 'Eight storeys of workshops and lecture rooms for the young engineers, opened in 2018.',
  x: X, z: Z, yaw: 0, clear: [shift([-22.9, -23, -22.9, 23.2, 22.6, 23.2, 22.6, -23], X, Z)], view: { x: -478, z: 826, yaw: -0.75 },
  build(): LandmarkBuild { return { geo: model(true), far: model(false), solid: [shift(ringRect(-W + 2.6, N + 0.6, W - 0.8, S - 2.2), X, Z), ...[-W + 0.6, W - 0.6].map((x) => shift(ringRect(x - 0.3, S - 0.9, x + 0.3, S - 0.3), X, Z)), shift(ringRect(-W - 1, S + 3.85, -W + 13, S + 4.95), X, Z)], lights: [{ pos: [15.6, 4.6, 19], color: [1, 0.92, 0.78], intensity: 9, range: 13 }] }; },
};
