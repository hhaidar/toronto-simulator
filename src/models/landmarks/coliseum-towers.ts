/**
 * The two brick towers of 1922 at the back of the Coliseum, towards the railway and the Gardiner, with their domes of green copper. The shafts are drawn by the facade shader and end at the cornice
 * (tools/data/exhibition-buildings.ts); plain brick is laid over them here, as they have no windows but the arched ones. Between them the north entrance (coliseum-north.ts). Outline and height of 30.2 m from the City's massing model, the shape after a photo on Wikimedia Commons (docs/credits/landmarks.md).
 */
import { Geo, m4, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { BRICK, D, DEEP as BACK, M, northEntrance } from './coliseum-north.ts';
import { Face, lookFrom, sheet, rect, sweep } from './kit.ts';
import { turnedRing } from './peace-memorial.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

/** Middles of the towers, half their width (8 cm more than the outline, so that the brick lies over the wall of the facade shader), height of the cornice and of the tip. */
const AT = [[-2960.65, 361.05], [-3027.65, 365.9]] as const, H = 3.68, CORNICE = 24.2, YAW = 0.0705, X = -2994, Z = 363.5;
const COPPER = defineMaterial('lm.ct.copper', { color: [0.33, 0.56, 0.46], rough: 0.7, tex: 'copper_patina' }), DEEP = defineMaterial('lm.ct.deep', { color: [0.17, 0.33, 0.28], rough: 0.8 }), STONE = defineMaterial('lm.ct.stone', { color: [0.62, 0.52, 0.36], rough: 0.85 }), DARK = defineMaterial('lm.ct.dark', { color: [0.03, 0.035, 0.035], rough: 0.6 }), PALE = defineMaterial('lm.ct.trim', { color: [0.7, 0.62, 0.46], rough: 0.85 });
const sq = (h: number): number[] => [-h, -h, -h, h, h, h, h, -h];
function tower(hi: boolean): Geo {
  const g = new Geo(), y = CORNICE; g.use(BRICK); for (const f of Face.ring(sq(H))) sheet(g, f, rect(0, 0, f.len, y)); g.use(STONE); sweep(g, sq(H), true, [[0.02, -3.0], [0.14, -2.95], [0.14, -2.7], [0.02, -2.65]], y); g.use(COPPER); sweep(g, sq(H), true, [[0.02, -0.5], [0.25, -0.42], [0.55, -0.15], [0.62, 0.05], [0.62, 0.18], [-0.2, 0.3]], y); g.cap(sq(H - 0.18), y + 0.3);
  // tall arched window on every side, blind above
  for (let k = 0; k < 4; k++) { const c = Math.cos((k * Math.PI) / 2), s = Math.sin((k * Math.PI) / 2), P = (u: number, v: number, d: number): V3 => [c * u + s * (H + d), y - 12 + v, -s * u + c * (H + d)], n = hi ? 12 : 4, arc = (r: number, i: number, d: number): V3 => { const a = (Math.PI * i) / n; return P(Math.cos(a) * r, 7.4 + Math.sin(a) * r, d); }; g.use(DARK); g.quad(P(-0.85, 0, 0.04), P(0.85, 0, 0.04), P(0.85, 7.4, 0.04), P(-0.85, 7.4, 0.04)); for (let i = 0; i < n; i++) g.face3(P(0, 7.4, 0.04), arc(0.85, i, 0.04), arc(0.85, i + 1, 0.04));
    g.use(PALE); for (let i = 0; i < n; i++) g.quad(arc(0.85, i, 0.1), arc(1.2, i, 0.1), arc(1.2, i + 1, 0.1), arc(0.85, i + 1, 0.1)); for (const e of [-1, 1]) { const a = e < 0 ? -1.2 : 0.85, b = e < 0 ? -0.85 : 1.2; g.quad(P(a, 0, 0.1), P(b, 0, 0.1), P(b, 7.4, 0.1), P(a, 7.4, 0.1)); } if (hi) { g.use(COPPER); for (const v of [2.4, 4.9, 7.4]) g.box(...P(0, v, 0.05), k % 2 ? 0.06 : 1.7, 0.08, k % 2 ? 1.7 : 0.06, ''); g.box(...P(0, 3.9, 0.05), 0.07, 7.8, 0.07, ''); } }
  // corner urns, drum with openings, ribbed dome
  g.use(COPPER); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.box(a * 3.0, y + 0.85, b * 3.0, 0.8, 1.1, 0.8); if (hi) { const u = new Geo(); u.use(COPPER); turnedRing(u, [[0.3, 0], [0.16, 0.12], [0.36, 0.42], [0.3, 0.62], [0.06, 0.8], [0, 1]], 10); g.append(u, m4.translate(a * 3.0, y + 1.4, b * 3.0)); } } for (const s of [-1, 1]) { g.box(0, y + 0.6, s * 3.05, 5.2, 0.6, 0.25); g.box(s * 3.05, y + 0.6, 0, 0.25, 0.6, 5.2); }
  const D = new Geo(), n = hi ? 32 : 12; D.use(COPPER); turnedRing(D, [[2.75, 0.2], [2.75, 0.45], [2.55, 0.5], [2.55, 1.75], [2.75, 1.82], [2.8, 2.0], [2.5, 2.08]], n); turnedRing(D, Array.from({ length: 9 }, (_, i): [number, number] => { const a = (i / 8) * (Math.PI / 2); return [Math.cos(a) * 2.45 + (i === 8 ? 0 : 0), 2.08 + Math.sin(a) * 3.2]; }), n); D.use(DEEP); for (let k = 0; k < 8; k++) { const a = (k / 8) * 2 * Math.PI + Math.PI / 8, c = Math.cos(a), s = Math.sin(a), q = (u: number, v: number): V3 => [s * 2.58 + c * u, v, c * 2.58 - s * u]; D.quad(q(-0.5, 0.7), q(0.5, 0.7), q(0.5, 1.55), q(-0.5, 1.55)); }
  if (hi) { D.use(COPPER); for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * Math.PI, pt = (i: number): V3 => { const e = (i / 7) * 1.42; return [Math.sin(a) * Math.cos(e) * 2.48, 2.08 + Math.sin(e) * 3.23, Math.cos(a) * Math.cos(e) * 2.48]; }; for (let i = 0; i < 7; i++) D.cylinder(pt(i), pt(i + 1), 0.075, 0.075, 5, false); } } D.use(COPPER); D.cylinder([0, 5.2, 0], [0, 5.55, 0], 0.34, 0.22, 10); D.cylinder([0, 5.5, 0], [0, 6.0, 0], 0.09, 0.03, 6); return g.append(D, m4.translate(0, y, 0));
}
/** Wall of the hall between the towers, its middle at the origin of the panel. */
const WALL = new Face([-2994.25 - X, 0, 361.95 - Z], -0.9973, 0.0735, 1);
const make = (hi: boolean): Geo => { const g = new Geo(), t = tower(hi); for (const [x, z] of AT) g.append(t, m4.trs([x - X, 0, z - Z], YAW)); return g.append(northEntrance(hi), WALL.m()); };
const solid = [[-M, -BACK], [M, -BACK], [M, D + 0.6], [11.8, D + 0.6], [11.8, D + 2], [-11.8, D + 2], [-11.8, D + 0.6], [-M, D + 0.6]].reverse().flatMap(([u, d]) => { const p = WALL.p(u!, 0, d); return [p[0] + X, p[2] + Z]; });
export const coliseumTowers: LandmarkDef = {
  id: 'coliseum-towers', name: 'Coliseum', blurb: 'Hall of the Royal Winter Fair since 1922, today also an ice rink. Its two towers with copper domes greet everybody who comes in on the train or on the Gardiner.',
  x: X, z: Z, yaw: 0, clear: [], view: lookFrom(-2985, 325, -2992, 363), build: (): LandmarkBuild => ({ geo: make(true), far: make(false), solid: [solid], lights: [-6.8, 0, 6.8].map((u) => { const p = WALL.p(u, 3.6, D + 1.6); return { pos: p, color: [1, 0.86, 0.62] as [number, number, number], intensity: 14, range: 9 }; }) }),
};
