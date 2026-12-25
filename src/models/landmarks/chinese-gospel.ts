/**
 * Chinese Gospel Church on Dundas Street West: a plain block of brown brick, a tall white cross on its blank front, a slit of windows with a round head beside it, along the side street a band of
 * pale concrete over the brick. Outline and levels follow OpenStreetMap and the City's survey of 2026, the front a small photograph on the church's own page; the side is a guess from what that
 * picture shows of it, the back a plain guess (docs/credits/churches-west.md).
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { CH, lancet } from './church-kit.ts';
import { Face, clean, lookFrom, rect, reveal, ringRect, sheet, slab, text } from './kit.ts';
import type { LandmarkDef, Piece } from './types.ts';

const OX = -946, OZ = -1057, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax - OX, az - OZ, bx - OX, bz - OZ), RR = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - OX, z0 - OZ, x1 - OX, z1 - OZ);
const RED = CH.red, H = 12.9, X0 = -957.5, X1 = -945, XE = -933.2, Z0 = -1079.3, ZM = -1060, Z1 = -1035.95, HB = 9.6;
function letters(): Geo { const g = new Geo(), f = F(X0, Z1, X1, Z1), o = { center: true, face: CH.iron, weight: 0.17, d: 0.1, depth: 0 }; text(g, f, 'CHINESE GOSPEL', 2.8, 2.42, 0.22, o); text(g, f, 'CHURCH', 2.8, 2.02, 0.22, o); return clean(g); }
const LETTERS = (): Piece => ({ id: 'chinese-gospel-letters', lods: [letters()], maxDist: 75, at: [[0, 0, 0, 0]] });

function build(hi: boolean): Geo {
  const g = new Geo(), f = F(X0, Z1, X1, Z1), L = f.len, c = 6.2, strip = lancet(c, 1, 0.9, 10.35, 0.5, hi ? 5 : 2), gate = rect(8.95, 0, 12.2, 3.5), D = hi ? -0.18 : 0; g.use(RED); sheet(g, f, rect(0, 0, L, H), hi ? [strip, gate] : [gate]); if (hi) reveal(g, f, strip, 0, D);
  // slit: glass, dark panels between
  const s = f.sub(0, L, 0, D + (hi ? 0 : 0.02)); g.use(CH.oak); sheet(g, s, strip); g.use(CH.blue); sheet(g, s, lancet(c, 0.94, 9.4, 10.32, 0.5, hi ? 5 : 2), [], 0.02); for (const [a, b] of [[5.75, 7.2], [1.9, 3.6]] as const) { sheet(g, s, rect(c - 0.47, a, c + 0.47, b), [], 0.02); if (hi) { g.use(CH.soot); for (const v of [a, b]) slab(g, s, c - 0.5, v - 0.05, c + 0.5, v + 0.05, 0, 0.06, 'lr'); g.use(CH.blue); } }
  // cross, lamps, name board
  g.use(CH.stone); slab(g, f, 2.84 - 0.13, 5.4, 2.84 + 0.13, 11.7, 0.12, 0.34, ''); slab(g, f, 1.3, 9.92, 4.4, 10.18, 0.13, 0.33, ''); slab(g, f, 1.4, 1.7, 4.2, 2.95, 0, 0.09); if (hi) { g.use(CH.iron); for (const u of [1.35, 2.84, 4.3]) { slab(g, f, u - 0.03, 4.25, u + 0.03, 4.31, 0, 0.5); slab(g, f, u - 0.09, 4.15, u + 0.09, 4.35, 0.42, 0.62); } g.use(CH.lead); for (const v of [H - 0.12]) slab(g, f, -0.03, v, L + 0.03, v + 0.16, 0, 0.05); }
  // entrance set back at the right
  { const [a, b] = [8.95, 12.2], q = f.sub(0, L, 0, -1.6); g.use(RED); g.quad(f.p(a, 0, 0), f.p(a, 0, -1.6), f.p(a, 3.5, -1.6), f.p(a, 3.5, 0)); g.quad(f.p(b, 0, -1.6), f.p(b, 0, 0), f.p(b, 3.5, 0), f.p(b, 3.5, -1.6)); g.use(CH.stone); g.quad(f.p(a, 3.5, 0), f.p(a, 3.5, -1.6), f.p(b, 3.5, -1.6), f.p(b, 3.5, 0)); g.quad(f.p(a, 0.17, 0), f.p(b, 0.17, 0), f.p(b, 0.17, -1.6), f.p(a, 0.17, -1.6)); g.use(CH.amber); sheet(g, q, rect(a, 0, b, 3.5)); if (hi) { g.use(CH.soot); for (const u of [a + 0.06, a + 0.75, (a + b) / 2, b - 0.75, b - 0.06]) slab(g, q, u - 0.05, 0.17, u + 0.05, 3.5, 0, 0.09, 'tb'); for (const v of [2.45, 3.42]) slab(g, q, a, v - 0.05, b, v + 0.05, 0, 0.09, 'lr'); g.use(CH.iron); for (const u of [(a + b) / 2 - 0.12, (a + b) / 2 + 0.12]) slab(g, q, u - 0.015, 0.95, u + 0.015, 1.45, 0.1, 0.13, ''); } }
  // side street: brick bay with a slit at the corner, further back concrete over brick
  const w = F(X0, Z0, X0, Z1), n = w.len, m = Z1 - ZM, edge = n - 3.8, BH = 7.4; g.use(RED); sheet(g, w, [[0, 0], [n, 0], [n, H], [edge, H], [edge, BH], [0, BH]] as V2[]); g.use(CH.stone); sheet(g, w, [[n - m, BH], [edge, BH], [edge, H], [n - m, H]]); sheet(g, w, rect(0, BH, n - m, HB)); const wins = (u: number, a: number, b: number, W: number): void => { g.use(CH.blue); sheet(g, w, rect(u - W / 2, a, u + W / 2, b), [], 0.015); if (hi) { g.use(CH.soot); for (const x of [u - W / 2, u + W / 2]) slab(g, w, x - 0.04, a, x + 0.04, b, 0, 0.05, 'b'); for (const v of [a, b]) slab(g, w, u - W / 2, v - 0.04, u + W / 2, v + 0.04, 0, 0.05, 'lr'); } }; wins(n - 2.9, 1.2, 11.4, 0.7); for (let u = edge - 2.4; u > n - m + 1; u -= 4.4) { wins(u, 9, 10.9, 0.8); wins(u, 2.6, 4.4, 0.8); } for (let u = n - m - 2.4; u > 1; u -= 4.4) wins(u, 2.6, 4.4, 0.8); if (hi) { g.use(CH.lead); slab(g, w, n - m, BH - 0.06, edge, BH + 0.06, 0, 0.05); slab(g, w, n - m, H - 0.12, n, H + 0.04, 0, 0.05); }
  // the other walls, roofs, a hut on the roof
  g.use(RED); for (const [a, h] of [[F(X1, Z1, X1, ZM), H], [F(X1, ZM, X0, ZM), H], [F(X1, ZM, XE, ZM), HB], [F(XE, ZM, XE, Z0), HB], [F(XE, Z0, X0, Z0), HB]] as const) sheet(g, a, rect(0, h === H && a.nz < -0.5 ? HB - 0.1 : 0, a.len, h)); g.use(CH.lead); g.cap(RR(X0, ZM, X1, Z1), H); g.cap(RR(X0, Z0, XE, ZM), HB); g.use(CH.soot); g.box(-951 - OX, H + 1, -1050 - OZ, 3.4, 2, 4, ''); g.box(-944 - OX, HB + 0.6, -1070 - OZ, 2.2, 1.2, 1.6, '');
  return clean(g);
}

export const chineseGospel: LandmarkDef = {
  id: 'chinese-gospel', name: 'Chinese Gospel Church', blurb: 'A tall white cross on a wall of plain brick shows the way to this Chinese congregation on Dundas Street West.', x: OX, z: OZ, yaw: 0,
  clear: [ringRect(-958, -1079.8, -932.8, -1059.9), ringRect(-958, -1062, -944.6, -1035.5)], view: lookFrom(-968, -1012, -951, -1037),
  build() { const f = F(X0, Z1, X1, Z1); return { geo: build(true), far: build(false), pieces: [LETTERS()], lights: [{ pos: f.p(2.84, 4.4, 0.7), color: [1, 0.86, 0.66], intensity: 12, range: 9 }, { pos: f.p(10.6, 3.1, -0.7), color: [1, 0.86, 0.66], intensity: 9, range: 6 }], solid: [RR(X0, ZM, X1, Z1 - 1.6), RR(X0, Z1 - 1.6, X0 + 8.95, Z1), RR(X0, Z0, XE, ZM)].map((r) => r.map((v, i) => v + (i % 2 ? OZ : OX))) }; },
};
