/**
 * Buffer stops at the ends of the sidings: bent rails that carry a plate at the height of the couplers, a beam in red and white above it and a red lamp, on the last sleepers and a heap of
 * ballast behind. Where they stand is in STOPS of src/shared/rail.ts; those that are near each other are one model.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { Emit, defineMaterial } from '../../core/materials.ts';
import { RAIL_TOP, STOPS, bedAt } from '../../shared/rail.ts';
import { beam, clean } from './kit.ts';
import { M } from './mats.ts';
import type { LandmarkDef } from './types.ts';

const m = (n: string, color: V3, rough: number, o: object = {}) => defineMaterial(`lm.bs.${n}`, { color, rough, ...o });
const RAIL = m('rail', [0.2, 0.15, 0.12], 0.7, { metal: 0.4 }), RED = m('red', [0.55, 0.05, 0.04], 0.55), WHITE = m('white', [0.82, 0.81, 0.77], 0.6), STONE = m('ballast', [0.33, 0.31, 0.29], 0.95), LAMP = m('lamp', [0.45, 0.03, 0.02], 0.3, { emissive: [1, 0.06, 0.03], emit: 7, channel: Emit.Always, noSnow: true });
const GAUGE = 0.7525;

function stop(g: Geo, [x, z, dx, dz]: (typeof STOPS)[number], ox: number, oz: number, hi: boolean): void {
  /** u = out over the end of the track, v = to the right of that. */ const y0 = bedAt(x, z), P = (u: number, v: number, y: number): V3 => [x + dx * u - dz * v - ox, y0 + y, z + dz * u + dx * v - oz], up: V3 = [0, 1, 0], T = 0.1;
  g.use(RAIL); for (const s of [-1, 1]) { const v = s * GAUGE; beam(g, P(-2.5, v, RAIL_TOP), P(-0.75, v, 1.3), T, T, up); beam(g, P(0.35, v, RAIL_TOP), P(-0.75, v, 1.3), T, T, up); beam(g, P(-0.75, v, RAIL_TOP - 0.05), P(-0.75, v, 1.32), T, T, [dx, 0, dz]); }
  beam(g, P(-0.72, -GAUGE, 0.45), P(-0.72, GAUGE, 0.45), T, T, up); g.use(M.concreteDark ?? RAIL); beam(g, P(-0.9, -0.32, 0.98), P(-0.9, 0.32, 0.98), 0.16, 0.5, up); // the plate that the coupler meets
  const n = 5, W = 1.35; for (let i = 0; i < n; i++) { g.use(i & 1 ? WHITE : RED); beam(g, P(-0.78, -W + (2 * W * i) / n, 1.42), P(-0.78, -W + (2 * W * (i + 1)) / n, 1.42), 0.12, 0.3, up); }
  g.use(RAIL); beam(g, P(-0.75, 0, 1.55), P(-0.75, 0, 1.92), 0.06, 0.06, [dx, 0, dz]); g.use(LAMP); beam(g, P(-0.88, 0, 1.98), P(-0.62, 0, 1.98), 0.2, 0.2, up);
  g.use(STONE); const a = P(0.45, -1.7, 0), b = P(0.45, 1.7, 0), c = P(3, 1.5, 0), d = P(3, -1.5, 0), e = P(1.1, -0.9, 0.75), f = P(1.1, 0.9, 0.75), h = P(2.1, 0.7, 0.7), k = P(2.1, -0.7, 0.7); if (!hi) { g.quad2(a, b, f, e); g.quad2(e, f, h, k); return; } for (const [p, q, r, s] of [[a, b, f, e], [b, c, h, f], [c, d, k, h], [d, a, e, k], [e, f, h, k]] as const) g.quad2(p, q, r, s);
}
const cluster = (id: string, at: string, list: readonly (typeof STOPS)[number][], view: LandmarkDef['view']): LandmarkDef => {
  const ox = list.reduce((s, q) => s + q[0], 0) / list.length, oz = list.reduce((s, q) => s + q[1], 0) / list.length, make = (hi: boolean): Geo => { const g = new Geo(); for (const q of list) stop(g, q, ox, oz, hi); return clean(g); };
  return { id, name: `Buffer stops ${at}`, blurb: 'Here the track ends: sidings and spare tracks stop at bent rails with a red and white beam.', x: ox, z: oz, yaw: 0, clear: [], view, late: true, build: () => ({ geo: make(true), far: make(false), solid: [] }) };
};
const near = (x: number, r: number) => STOPS.filter((q) => Math.abs(q[0] - x) < r);
export const BUFFER_STOPS: LandmarkDef[] = [
  cluster('buffers-bathurst', 'in the Bathurst North Yard', near(-1575, 80), { x: -1560, z: 183, yaw: Math.PI }), cluster('buffers-strachan', 'near Strachan Avenue', near(-2346, 20), { x: -2352, z: 40, yaw: Math.PI }),
  cluster('buffers-weston', 'on the Weston line', near(-2938, 20), { x: -2945, z: -165, yaw: Math.PI }), cluster('buffers-queen', 'at Queen Street West', near(-3126, 20), { x: -3120, z: -225, yaw: Math.PI }),
];
