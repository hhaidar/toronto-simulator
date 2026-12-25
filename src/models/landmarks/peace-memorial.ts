/**
 * Shrine Peace Memorial in the rose garden of Exhibition Place (Charles Keck, 1930): a bronze angel on a globe carried by sphinxes, holding up two palm branches, a curved seat of stone
 * behind her, all on a round island of three steps in a basin with a half circle of jets (garden and fountain of 1958). Places of island, basin and jets from OpenStreetMap, everything else from
 * eight photos on Wikimedia Commons (docs/credits/landmarks.md). The figures are baked: tools/landmarks/sculpt/peace.ts, statues.ts.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { ride } from '../ride.ts';
import { Face, lookFrom, text, textWidth, worldRing } from './kit.ts';
import type { StatueAt } from './statues.ts';
import type { LandmarkBuild, LandmarkDef, PropLight } from './types.ts';

const X = -3703.6, Z = 770.6, YAW = Math.PI, SIZE = 1.05, PLATE = 0.84, TOP = PLATE + 0.21, SOLE = TOP + 1.62 * SIZE;
const BRONZE = defineMaterial('carved.bronze', { color: [0.285, 0.3, 0.28], rough: 0.5, metal: 0.35 }), GREEN = defineMaterial('lm.pm.green', { color: [0.33, 0.52, 0.46], rough: 0.65, metal: 0.2 }), DARK = defineMaterial('lm.pm.dark', { color: [0.2, 0.225, 0.2], rough: 0.5, metal: 0.35 });
const STONE = defineMaterial('lm.pm.stone', { color: [0.66, 0.63, 0.55], rough: 0.88, tex: 'granite', texSize: 1.1 }), STEP = defineMaterial('lm.pm.step', { color: [0.54, 0.52, 0.47], rough: 0.9, tex: 'granite', texSize: 1.4 }), CUT = defineMaterial('lm.pm.letters', { color: [0.3, 0.28, 0.23], rough: 0.95 }), PEBBLE = defineMaterial('lm.pm.pebble', { color: [0.36, 0.33, 0.29], rough: 0.95, tex: 'granite', texSize: 0.25 }), RIM = defineMaterial('lm.pm.rim', { color: [0.5, 0.46, 0.4], rough: 0.92, tex: 'concrete' });
const JET = defineMaterial('lm.pm.jet', { color: [0.93, 0.95, 0.98], rough: 0.25, translucent: 0.12, emissive: [0.8, 0.92, 1], emit: 0.35, channel: Emit.Always, noSnow: true, atlas: 'spray' });

/** Falling and rising water, by day a little brighter than its surroundings. */
export const SPRAY = JET;
/** A profile of [radius, height] turned about the upright axis, from angle a0 to a1; radii may fall along it only at one height. */
export function turnedRing(g: Geo, prof: readonly (readonly [number, number])[], n: number, a0 = 0, a1 = Math.PI * 2, scale: (a: number, r: number) => number = (_, r) => r): void {
  for (let k = 0; k < n; k++) { const A = a0 + ((a1 - a0) * k) / n, B = a0 + ((a1 - a0) * (k + 1)) / n, P = (a: number, [r, y]: readonly [number, number]): V3 => { const q = scale(a, r); return [Math.sin(a) * q, y, Math.cos(a) * q]; };
    for (let i = 0; i + 1 < prof.length; i++) { const p = prof[i]!, q = prof[i + 1]!, a = P(A, p), b = P(B, p), c = P(B, q), d = P(A, q); if (p[0] < 0.001) g.face3(a, c, d); else if (q[0] < 0.001) g.face3(a, b, c); else g.quad(a, b, c, d); } }
}
/** One palm branch: a rib that bends over to the middle, on both sides leaflets like the barbs of a feather, folded along the middle. */
function palm(g: Geo, from: V3, side: number, hi: boolean, mat: number): void {
  const N = hi ? 26 : 9, rib = (t: number): V3 => { const e = 1 - t; return [from[0] + side * (0.1 * Math.sin(t * Math.PI) - 0.62 * t ** 2.1), from[1] - 0.12 + 1.42 * t - 0.1 * t * t, from[2] + 0.1 * t + 0.05 * Math.sin(t * 3) * e]; };
  g.use(mat); for (let i = 0; i < (hi ? 14 : 5); i++) { const n = hi ? 14 : 5; g.cylinder(rib(i / n), rib((i + 1) / n), 0.018 * (1 - 0.8 * (i / n)), 0.018 * (1 - 0.8 * ((i + 1) / n)), hi ? 6 : 3, false); }
  for (let i = 0; i < N; i++) { const t = 0.16 + (0.84 * i) / N, o = rib(t), q = rib(Math.min(1, t + 0.02)), d = [q[0] - rib(t - 0.02)[0], q[1] - rib(t - 0.02)[1], 0], l = Math.hypot(d[0]!, d[1]!) || 1, ux = d[0]! / l, uy = d[1]! / l, L = 0.33 * Math.sin(Math.PI * (0.2 + 0.72 * t)) ** 0.8, w = hi ? 0.014 : 0.03;
    for (const s of [-1, 1]) { const a = 0.62 + 0.1 * Math.sin(i * 2.3 + s), dx = ux * Math.cos(a) - s * uy * Math.sin(a), dy = uy * Math.cos(a) + s * ux * Math.sin(a), at = (u: number, v: number, n: number): V3 => [o[0] + dx * u - dy * v, o[1] + dy * u + dx * v, o[2] + n + 0.12 * u * u], tip = at(L, 0, 0), up = at(L * 0.45, w, 0.004), dn = at(L * 0.45, -w, 0.004), mid = at(L * 0.4, 0, -0.012), back = at(L * 0.4, 0, 0.014);
      for (const [p, r, m] of [[o, up, mid], [up, tip, mid], [tip, dn, mid], [dn, o, mid]] as const) g.face3(p, r, m); if (hi) for (const [p, r, m] of [[o, up, back], [up, tip, back], [tip, dn, back], [dn, o, back]] as const) g.face3(r, p, m); } }
}
/** The seat: round back with a rolled top, a bench, ends like the arms of a sofa. It opens to the front, -z. */
const SEAT = { half: 1.32, back: 3.66, y: 0.69 } as const;
function seat(g: Geo, hi: boolean): void {
  const n = hi ? 30 : 10, { half: H, back: R, y } = SEAT; g.use(STONE); // (angle 0 is the middle of the back, at +z)
  turnedRing(g, [[R, y], [R, y + 1.14], [R + 0.04, y + 1.18], [R + 0.03, y + 1.25], [R - 0.06, y + 1.28], [R - 0.17, y + 1.25], [R - 0.2, y + 1.17]].map(([a, b]) => [a!, b!] as const), n, -H, H);
  turnedRing(g, [[R - 0.2, y + 1.17], [R - 0.3, y + 0.52], [R - 0.3, y + 0.46], [R - 0.76, y + 0.46], [R - 0.8, y + 0.42], [R - 0.8, y + 0.36], [R - 0.7, y + 0.34], [R - 0.7, y]], n, -H, H);
  for (const s of [-1, 1]) { const f = new Geo(), arm: [number, number][] = [[-0.92, 0], [0.04, 0], [0.04, 1.16], [0, 1.27], [-0.12, 1.3], [-0.24, 1.22], [-0.34, 1.0], [-0.52, 0.82], [-0.76, 0.76], [-0.92, 0.68]], c = Math.cos(H), q = Math.sin(H), w = 0.16; // side view (from the axis outwards, up), drawn out along the circle
    const P = (u: number, v: number, t: number): V3 => [s * (q * (R + u) + c * t), y + v, c * (R + u) - q * t]; f.use(STONE); const tri = (a: V3, b: V3, d: V3): void => { if (s > 0) f.face3(a, b, d); else f.face3(a, d, b); };
    for (let i = 1; i + 1 < arm.length; i++) { const o: [number, number] = [-0.4, 0.3], p = arm[i]!, r = arm[i + 1]!; tri(P(o[0], o[1], w), P(r[0], r[1], w), P(p[0], p[1], w)); tri(P(o[0], o[1], -w), P(p[0], p[1], -w), P(r[0], r[1], -w)); } for (const [p, r] of [[arm[0]!, arm[1]!], [arm[9]!, arm[0]!]] as const) { tri(P(-0.4, 0.3, w), P(r[0], r[1], w), P(p[0], p[1], w)); tri(P(-0.4, 0.3, -w), P(p[0], p[1], -w), P(r[0], r[1], -w)); }
    for (let i = 0; i < arm.length; i++) { const p = arm[i]!, r = arm[(i + 1) % arm.length]!, a = P(p[0], p[1], -w), b = P(r[0], r[1], -w), d = P(r[0], r[1], w), e = P(p[0], p[1], w); tri(a, d, b); tri(a, e, d); } g.append(f); }
  if (!hi) return; g.use(CUT); const h = 0.17, slope = 0.1 / 0.65; // the words on the back, each on its own piece of the curve; U is cut as V
  for (const [words, a0] of [[['PEACE', 'BE', 'ON', 'YOV'], -1], [['ON', 'YOV', 'BE', 'THE', 'PEACE'], 1]] as const) { const rr = R - 0.24, W = words.map((w) => textWidth(w, h, 0.11, 0.2) / rr), gap = 0.055, all = W.reduce((s, w) => s + w, 0) + gap * (words.length - 1); let a = a0 < 0 ? 0.2 + all : -0.2;
    words.forEach((w, i) => { const m = a - W[i]! / 2, L = W[i]! * rr, cx = Math.sin(m) * rr, cz = Math.cos(m) * rr, ux = -Math.cos(m), uz = Math.sin(m), sag = rr * (1 - Math.cos(W[i]! / 2)), f = new Face([cx - (ux * L) / 2, y + 0.82, cz - (uz * L) / 2], ux, uz, L); text(g, f, w, 0, 0, h, { weight: 0.11, track: 0.2, d: sag + 0.02 + slope * 0.09, depth: 0.004 }); a -= W[i]! + gap; }); }
}
function make(hi: boolean): Geo {
  const g = new Geo(), n = hi ? 64 : 24;
  // the island: three steps, on the lowest a band of pebbles
  g.use(STEP); turnedRing(g, [[4.88, -0.3], [4.88, 0.4], [4.94, 0.42], [4.94, 0.53], [4.6, 0.54]], n); g.use(PEBBLE); turnedRing(g, [[4.6, 0.54], [4.05, 0.54]], n); g.use(STEP); turnedRing(g, [[4.05, 0.54], [3.98, 0.54], [3.98, 0.67], [3.95, SEAT.y], [3.3, SEAT.y], [3.3, 0.81], [3.27, PLATE], [0, PLATE]], n);
  // the wall round the basin
  g.use(RIM); turnedRing(g, [[14.3, 0], [14.3, 0.4], [14.34, 0.42], [14.34, 0.5], [13.72, 0.5], [13.72, 0.42], [13.8, 0.4], [13.8, 0]], hi ? 72 : 32);
  seat(g, hi);
  // under the globe: a round plate and the tablet between the sphinxes
  g.use(BRONZE); turnedRing(g, [[1.15, PLATE], [1.15, PLATE + 0.03], [1.12, PLATE + 0.05], [1.12, TOP - 0.02], [1.1, TOP], [0, TOP]], hi ? 48 : 16); g.box(0, TOP + 0.3, 0, 0.62, 0.6, 0.86);
  if (hi) { g.use(GREEN); const f = new Face([0.31, TOP + 0.55, -0.43], -1, 0, 0.62), T = ['PRESENTED AND', 'DEDICATED TO', 'THE CAUSE OF', 'UNIVERSAL PEACE', 'BY THE ANCIENT', 'ARABIC ORDER NOBLES', 'OF THE MYSTIC SHRINE', 'FOR NORTH AMERICA', 'JUNE 12 1930']; T.forEach((t, i) => text(g, f, t, 0.31, -i * 0.056, 0.03, { center: true, weight: 0.13, d: 0.004, depth: 0 })); }
  for (const [p, s, m] of [[[0.8, 3.9, -0.37], 1, GREEN], [[-0.92, 3.84, -0.46], -1, BRONZE]] as const) { const f = new Geo(); palm(f, [p[0], p[1], p[2]], s, hi, m === BRONZE ? DARK : m); const { pos } = f; for (let i = 0; i < pos.length; i += 3) { pos[i] = pos[i]! * SIZE; pos[i + 1] = pos[i + 1]! * SIZE + SOLE; pos[i + 2] = pos[i + 2]! * SIZE; } g.append(f); }
  // jets behind the seat, a little higher than the seat's back; none in the cold
  g.beginPart(ride({ how: 'warm', pivot: [0, 0, 0] })); g.use(JET); const J = hi ? 58 : 29; for (let k = 0; k < J; k++) { const a = -1.6 + (3.2 * k) / (J - 1), x = Math.sin(a) * 7.2, z = Math.cos(a) * 7.2, h = 2.25 + 0.14 * Math.sin(k * 2.4) + 0.09 * Math.sin(k * 5.1), w = hi ? 0.16 : 0.22, turn = k * 1.1;
    for (const q of hi ? [0, Math.PI / 2] : [0]) { const c = Math.cos(turn + q), s = Math.sin(turn + q); for (let i = 0; i < 3; i++) { const y0 = 0.16 + (h * i) / 3, y1 = 0.16 + (h * (i + 1)) / 3, w0 = w * [0.35, 0.6, 1][i]!, w1 = w * [0.6, 1, 0.75][i]!, v = 0.1 + 0.15 * i + (k % 7) * 0.03, P = (o: number, y: number): V3 => [x + c * o, y, z + s * o], uv = [[0, v], [1, v], [1, v + 0.15], [0, v + 0.15]] as [[number, number], [number, number], [number, number], [number, number]]; g.quad(P(-w0, y0), P(w0, y0), P(w1, y1), P(-w1, y1), uv); } } }
  g.endPart(); return g;
}
function build(): LandmarkBuild {
  const list: StatueAt[] = [{ item: 'angel', x: 0, y: SOLE, z: 0, yaw: 0, s: SIZE, mat: BRONZE }, { item: 'angelhead', x: 0, y: SOLE, z: 0, yaw: 0, s: SIZE, mat: BRONZE }, { item: 'orb', x: 0, y: SOLE, z: 0, yaw: 0, s: SIZE, mat: BRONZE }, ...[-1, 1, 3].map((k): StatueAt => ({ item: 'sphinx', x: 0, y: TOP, z: 0, yaw: (k * Math.PI) / 3, s: SIZE, mat: BRONZE }))];
  const ring = Array.from({ length: 24 }, (_, i) => { const a = (-i / 24) * 2 * Math.PI; return [Math.cos(a) * 14.34, Math.sin(a) * 14.34]; }).flat(), lights: PropLight[] = [-1, 1].map((s): PropLight => ({ pos: [s * 4.3, 0.75, -3.0], color: [1, 0.86, 0.66], intensity: 26, range: 12, dir: [-s * 0.62, 0.62, 0.45], cone: 0.5 }));
  return { geo: make(true), far: make(false), solid: [worldRing(X, Z, YAW)(ring)], lights, statues: { file: '/assets/peace.bin', list } };
}
export const peaceMemorial: LandmarkDef = {
  id: 'peace-memorial', name: 'Shrine Peace Memorial', blurb: 'A winged angel of bronze holds two palm branches over the globe. The Shriners gave her to Canada in 1930, in sign of a peace that has held since 1814; the garden and the fountain are from 1958.',
  x: X, z: Z, yaw: YAW, clear: [], view: lookFrom(-3700.5, 789, X, Z), build,
};
