/**
 * J. Robert S. Prichard Alumni House, 21 King's College Circle: a front of brown rubble, five windows wide, between the college and the chapter house, under a steep roof of
 * green slate with three dormers. The name stands in bronze letters below the eaves, a wooden door opens on broad steps. Front after a photograph of 2015, the other sides are guessed.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { Face, clean, lookFrom, rect, ringRect, slab, steps, text } from './kit.ts';
import { GL, L } from './mats.ts';
import type { LandmarkDef } from './types.ts';
import { lights, row, type Light, type Skin } from './uoft-walls.ts';

const OX = -416, OZ = 650, m = defineMaterial, F = (ax: number, az: number, bx: number, bz: number): Face => Face.from(ax, az, bx, bz);
const C = {
  stone: m('lm.ax.stone', { color: [0.445, 0.4, 0.325], rough: 0.93, tex: 'limestone' }), cut: m('lm.ax.cut', { color: [0.56, 0.505, 0.41], rough: 0.88, tex: 'limestone' }), slate: m('lm.ax.slate', { color: [0.265, 0.32, 0.295], rough: 0.78, tex: 'brick_dark', texSize: 4.6 }),
  copper: m('lm.ax.copper', { color: [0.17, 0.225, 0.2], rough: 0.6 }), oak: m('lm.ax.oak', { color: [0.62, 0.305, 0.095], rough: 0.45, coat: 0.3, tex: 'wood_planks' }), flag: m('lm.ax.flag', { color: [0.47, 0.45, 0.41], rough: 0.92, tex: 'granite' }),
};
const S: Skin = { wall: C.stone, frame: L.frameDark, trim: C.cut, thick: 0.07 }, FLOOR = 0.75, STRING = FLOOR + 3.9, EAVE = FLOOR + 8.2, TOP = EAVE + 3.5, IN = 1.9;
const up = (u: number): Light => ({ u, w: 1.2, v: FLOOR + 4.95, t: FLOOR + 6.95, nx: 3, bars: [0.25, 0.5, 0.75], rim: 0.17 }), low = (u: number): Light => ({ u, w: 2.1, v: FLOOR + 0.45, t: FLOOR + 3.35, nx: 3, bars: [0.35, 0.68] });
/** Main block, and the strip at the side that stands two metres back. */
const X0 = -13.9, X1 = 15, Z0 = -10, Z1 = 8.4;

function build(hi: boolean): Geo {
  const g = new Geo(), f = F(X1, Z1, X1, Z0), W = f.len, c = W / 2, k = W / 17.7;
  lights(g, hi, f, rect(0, 0, W, EAVE), [...[2.9, 6.35, 8.85, 11.35, 14.8].map((u) => up(u * k)), low(2.85 * k), low(14.85 * k)], S, [rect(c - 3.05, FLOOR, c + 3.05, FLOOR + 3.55)]);
  for (const [a, b] of [[0, c - 3.1], [c + 3.1, W]] as const) { g.use(C.cut); slab(g, f, a, STRING - 0.12, b, STRING + 0.1, 0, 0.08); slab(g, f, a, 0, b, FLOOR - 0.05, 0, 0.1, 'b'); } g.use(C.cut); slab(g, f, 0, EAVE - 0.62, W, EAVE - 0.02, 0, 0.03, ''); 
  // the way in: a frame of cut stone, glass at both sides of a pair of wooden doors, a sheet of glass above them
  if (hi) { const q = f.sub(0, W, 0, -0.45), v = FLOOR; g.use(C.cut); for (const u of [-3, -1.42, 1.42, 3]) slab(g, f, c + u - (Math.abs(u) > 2 ? 0.4 : 0.3), v, c + u + (Math.abs(u) > 2 ? 0.4 : 0.3), v + 3.45, -0.45, 0.14, 'tb'); slab(g, f, c - 3.4, v + 3.4, c + 3.4, v + 4.05, -0.45, 0.16); slab(g, f, c - 3.5, v + 4.05, c + 3.5, v + 4.18, 0, 0.24); for (const s of [-1, 1]) { g.use(GL.lobby); g.quad(q.p(c + s * 2.16 - 0.5, v), q.p(c + s * 2.16 + 0.5, v), q.p(c + s * 2.16 + 0.5, v + 3.4), q.p(c + s * 2.16 - 0.5, v + 3.4)); g.use(L.frameDark); slab(g, q, c + s * 2.16 - 0.5, v + 2.3, c + s * 2.16 + 0.5, v + 2.4, 0, 0.05); slab(g, q, c + s * 2.16 - 0.5, v, c + s * 2.16 + 0.5, v + 0.12, 0, 0.05); }
    g.use(GL.lobby); g.quad(q.p(c - 1.12, v + 2.6), q.p(c + 1.12, v + 2.6), q.p(c + 1.12, v + 3.4), q.p(c - 1.12, v + 3.4)); g.use(C.oak); g.quad(q.p(c - 1.12, v, 0.004), q.p(c + 1.12, v, 0.004), q.p(c + 1.12, v + 2.42, 0.004), q.p(c - 1.12, v + 2.42, 0.004)); slab(g, q, c - 1.12, v + 2.42, c + 1.12, v + 2.62, 0, 0.12); for (const s of [-1, 1]) { const a = c + (s < 0 ? -1.12 : 0.02), b = a + 1.1; for (const [u0, v0, u1, v1] of [[a, v, a + 0.24, v + 2.42], [b - 0.24, v, b, v + 2.42], [a + 0.24, v, b - 0.24, v + 0.32], [a + 0.24, v + 2.16, b - 0.24, v + 2.42]] as const) slab(g, q, u0, v0, u1, v1, 0, 0.07, 'lrtb'); g.use(GL.dim); g.quad(q.p(a + 0.24, v + 0.32, 0.02), q.p(b - 0.24, v + 0.32, 0.02), q.p(b - 0.24, v + 2.16, 0.02), q.p(a + 0.24, v + 2.16, 0.02)); g.use(L.frameDark); const h = c + s * 0.12; g.tube([q.p(h, v + 0.95, 0.13), q.p(h, v + 1.35, 0.13)], 0.016, 6); g.use(C.oak); }
    g.use(GL.rail); slab(g, f, c - 1.55, v + 2.62, c + 1.55, v + 2.66, 0.14, 1.05, ''); g.use(L.frameDark); slab(g, f, c - 1.55, v + 2.56, c + 1.55, v + 2.62, 0.95, 1.02); for (const s of [-1, 1]) g.tube([f.p(c + s * 1.35, v + 2.6, 1), f.p(c + s * 1.35, v + 3.3, 0.16)], 0.014, 5);
    g.use(L.brass); text(g, f, 'J. ROBERT S. PRICHARD ALUMNI HOUSE', c, EAVE - 0.47, 0.32, { center: true, depth: 0.045, d: 0.045, track: 0.34 }); text(g, f, '21', c, FLOOR + 3.58, 0.32, { center: true, depth: 0.04, d: 0.19 }); }
  else { g.use(C.cut); slab(g, f, c - 3.4, FLOOR, c + 3.4, FLOOR + 4.1, 0, 0.15, 'b'); g.use(GL.lobby); g.quad(f.p(c - 2.7, FLOOR, 0.17), f.p(c + 2.7, FLOOR, 0.17), f.p(c + 2.7, FLOOR + 3.3, 0.17), f.p(c - 2.7, FLOOR + 3.3, 0.17)); }
  // the other sides
  for (const [q, n] of [[F(X1, Z0, X0, Z0), 7], [F(X0, Z0, X0, Z1), 5], [F(X0, 10.7, 11.9, 10.7), 6]] as const) { lights(g, hi, q, rect(0, 0, q.len, EAVE - (q.nz > 0.5 ? 0.9 : 0)), row(0.6, q.len - 0.6, n, { w: 1.2, v: FLOOR + 4.95, t: FLOOR + 6.95, nx: 3, bars: [0.5], rim: 0.17 }).concat(row(0.6, q.len - 0.6, n, { w: 1.2, v: FLOOR + 1.1, t: FLOOR + 3.1, nx: 3, bars: [0.5], rim: 0.17 })), S); } g.use(C.stone); for (const q of [F(X0, Z1, X0, 10.7), F(11.9, 10.7, 11.9, Z1), F(11.9, Z1, X1, Z1)]) { g.use(C.stone); slab(g, q, 0, 0, q.len, Math.abs(q.nx) > 0.5 ? EAVE - 0.9 : EAVE, -0.05, 0, 'b'); }
  g.use(HARD.lead); g.cap(ringRect(X0, Z1 - 0.1, 11.9, 10.7), EAVE - 0.9); { const q = F(X0, Z1, 11.9, Z1); g.use(C.stone); g.quad(q.p(0, EAVE - 0.9), q.p(q.len, EAVE - 0.9), q.p(q.len, EAVE), q.p(0, EAVE)); }
  // steep slate, flat on top
  const a = ringRect(X0 - 0.12, Z0 - 0.12, X1 + 0.12, Z1 + 0.12), t = ringRect(X0 + IN, Z0 + IN, X1 - IN, Z1 - IN); g.use(HARD.lead); for (const q of Face.ring(ringRect(X0, Z0, X1, Z1))) slab(g, q, -0.12, EAVE - 0.02, q.len + 0.12, EAVE + 0.12, -0.3, 0.12); g.use(C.slate); for (const q of Face.ring(a)) { const u = q.len; g.quad(q.p(0, EAVE + 0.12), q.p(u, EAVE + 0.12), q.p(u - IN - 0.12, TOP, -IN - 0.12), q.p(IN + 0.12, TOP, -IN - 0.12)); } g.use(HARD.lead); g.cap(t, TOP); for (const q of Face.ring(t)) slab(g, q, -0.08, TOP - 0.05, q.len + 0.08, TOP + 0.1, -0.2, 0.08);
  const dormer = (q: Face, u: number): void => { const v = EAVE + 0.15, h = 2.15, w = 0.82, back = (y: number): number => -((y - EAVE) / (TOP - EAVE)) * (IN + 0.12) - 0.2; g.use(C.copper); slab(g, q, u - w, v, u - w + 0.16, v + h, back(v + h), -0.12, 't'); slab(g, q, u + w - 0.16, v, u + w, v + h, back(v + h), -0.12, 't'); slab(g, q, u - w - 0.14, v + h, u + w + 0.14, v + h + 0.14, back(v + h + 0.2), 0.02); slab(g, q, u - w, v, u + w, v + 0.1, -0.6, -0.12); g.use(hi ? GL.dim : GL.dark); g.quad(q.p(u - w + 0.16, v + 0.1, -0.24), q.p(u + w - 0.16, v + 0.1, -0.24), q.p(u + w - 0.16, v + h, -0.24), q.p(u - w + 0.16, v + h, -0.24)); if (hi) { g.use(L.frameDark); for (const e of [-0.22, 0.22]) slab(g, q, u + e - 0.02, v + 0.1, u + e + 0.02, v + h, -0.24, -0.2, 'tb'); for (const e of [0.3, 0.52, 0.76]) slab(g, q, u - w + 0.16, v + h * e - 0.025, u + w - 0.16, v + h * e + 0.025, -0.24, -0.19, 'lr'); } };
  for (const u of [6.35, 8.85, 11.35]) dormer(f, u * k); { const q = F(X0, Z0, X0, Z1); for (const u of [4, 9, 14]) dormer(q, u); }
  // a terrace before the door, five broad steps across the whole front
  g.use(C.flag); g.box(X1 + 1.6, FLOOR / 2, (Z0 + Z1) / 2, 3.2, FLOOR, W - 0.4, 'y'); steps(g, f, 0.4, W - 0.4, 0.15, 4, (FLOOR - 0.15) / 4, 0.36, 3.2); for (const u of [0, W]) slab(g, f, u - 0.4, 0, u + 0.4, FLOOR + 0.2, 0, 4.4, 'b');
  if (hi) { g.use(L.frameDark); for (const u of [c - 1.9, c + 1.9]) g.tube([f.p(u, FLOOR, 3.05), f.p(u, FLOOR + 0.92, 3.05), f.p(u, 1.07, 4.5), f.p(u, 0.15, 4.5)], 0.022, 6); for (const s of [-1, 1]) { const u = c + s * (c - 0.9), p = f.p(u, 0, 2.6); g.box(p[0], FLOOR + 1.4, p[2], 0.1, 2.8, 0.1, ''); g.box(p[0], FLOOR + 3.2, p[2], 0.42, 0.1, 0.42, ''); g.use(GL.lobby); g.box(p[0], FLOOR + 2.98, p[2], 0.3, 0.36, 0.3, ''); g.use(L.frameDark); } }
  return clean(g);
}
const HARD = { lead: m('lm.ax.lead', { color: [0.13, 0.125, 0.115], rough: 0.6, metal: 0.2 }) };

const w = (r: readonly number[]): number[] => r.map((v, i) => v + (i % 2 ? OZ : OX));
export const alumniHouse: LandmarkDef = {
  id: 'uoft-alumni', name: 'J. Robert S. Prichard Alumni House', blurb: 'Where graduates of the university come back to, on the circle beside Knox College.', x: OX, z: OZ, yaw: 0, clear: [w(ringRect(-15, -11, 16, 12))], view: lookFrom(-380, 652, -402, 655),
  build: () => ({ geo: build(true), far: build(false), solid: [w(ringRect(X0, Z0, X1, Z1)), w(ringRect(X0, Z1, 11.9, 10.7))] }),
};
