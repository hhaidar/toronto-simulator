/**
 * STACKT market in winter, from the middle of November to the beginning of March, as the market's own festival map has it: ice on the chequered court with discs to slide across it, a tunnel of
 * lights over the lane, huts with games and treats and a round bar on the south lawn, a tall fir beside the fires of the courtyard and small ones between. The rest of the year none of it is
 * there (`winter` of a piece, src/world/seasonal.ts).
 */
import { Geo, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { cellUV } from '../trees/atlas.ts';
import { beam, Face, rect, sheet, slab } from './kit.ts';
import { PLAIN } from './stackt-box.ts';
import { dice, Fit, IN, PAPER } from './stackt-goods.ts';
import { ARCHES, BAR, G, HUTS, ICE, TREES } from './stackt-plan.ts';
import { PALE, TUBE, WOOD } from './stackt-yard.ts';
import { name } from './signage.ts';
import type { Piece } from './types.ts';

const mat = (id: string, color: V3, rough: number, o: object = {}): number => defineMaterial(`lm.st.win.${id}`, { color, rough, ...o });
const FROZEN = mat('ice', [0.72, 0.79, 0.84], 0.08, { noSnow: true }), RINGS = [mat('ring0', [0.2, 0.33, 0.5], 0.1, { noSnow: true }), mat('ring1', [0.5, 0.18, 0.15], 0.1, { noSnow: true })], BLUE = mat('strip', [0.5, 0.6, 0.8], 0.4, { emissive: [0.16, 0.34, 1], emit: 6, channel: Emit.Night, noSnow: true }), PUCK = mat('puck', [0.62, 0.36, 0.12], 0.5, { noSnow: true });
const NEEDLE = mat('needle', [0.8, 0.8, 0.84], 0.85, { atlas: 'leaves' }), INNER = mat('inner', [0.06, 0.1, 0.055], 0.95), SPARK = mat('spark', [0.75, 0.66, 0.5], 0.3, { emissive: [1, 0.76, 0.44], emit: 11, channel: Emit.Night, noSnow: true }), CANVAS = mat('canvas', [0.36, 0.085, 0.075], 0.85), CREAM = mat('cream', [0.72, 0.68, 0.6], 0.9), WARM = mat('warm', [0.5, 0.4, 0.28], 0.6, { emissive: [1, 0.72, 0.4], emit: 1.1, channel: Emit.Night, noSnow: true }), LINED = mat('lined', [0.62, 0.5, 0.35], 0.8, { tex: 'wood_planks', emissive: [1, 0.72, 0.42], emit: 0.22, channel: Emit.Night, noSnow: true }), SOFT = [mat('soft0', [0.27, 0.17, 0.1], 1, { noSnow: true }), mat('soft1', [0.6, 0.5, 0.38], 1, { noSnow: true }), mat('soft2', [0.36, 0.36, 0.37], 1, { noSnow: true }), mat('soft3', [0.72, 0.69, 0.63], 1, { noSnow: true })], BALL = [mat('ball0', [0.5, 0.09, 0.08], 0.25), mat('ball1', [0.6, 0.47, 0.22], 0.25)];

const make = (f: (g: Geo) => void): Geo => { const g = new Geo(); f(g); return g; };
/** Small bulb: six sides, so that it is round to the eye. */
function spark(g: Geo, p: V3, r = 0.016): void { const n = 6, R: V3[] = Array.from({ length: n }, (_, k): V3 => [p[0] + Math.cos((k * 6.2832) / n) * r, p[1], p[2] - Math.sin((k * 6.2832) / n) * r]); for (let k = 0; k < n; k++) { const c = R[k]!, d = R[(k + 1) % n]!; g.face3(c, d, [p[0], p[1] + r * 1.1, p[2]]); g.face3(d, c, [p[0], p[1] - r * 1.1, p[2]]); } }
/** A shoot of spruce from `a` to `b`, a card that is lit as part of the round tree. */
function shoot(g: Geo, a: V3, b: V3, wide: number, roll: number, foot: V3): void {
  const [u0, v0, u1, v1] = cellUV('spruce_b'), d = v3.norm(v3.sub(b, a)), flat = v3.norm(v3.cross(d, [0, 1, 0])), up = v3.cross(flat, d), s = v3.add(v3.scale(flat, Math.cos(roll)), v3.scale(up, Math.sin(roll))), at = (p: V3, e: number, u: number): number => { const q = v3.add(p, v3.scale(s, (e * wide) / 2)); return g.v(q, v3.norm([q[0] - foot[0], 0.35 + 0.25 * e * Math.sin(roll), q[2] - foot[2]]), u, e < 0 ? v0 : v1); };
  const q = [at(a, -1, u0), at(b, -1, u1), at(b, 1, u1), at(a, 1, u0)] as const; g.tri(q[0], q[1], q[2]); g.tri(q[0], q[2], q[3]); g.tri(q[0], q[2], q[1]); g.tri(q[0], q[3], q[2]);
}
/** A fir `h` high and `r` wide at its foot, in `n` whorls, with bulbs wound round it. */
function fir(h: number, r: number, n: number, fine: boolean): Geo {
  return make((g) => {
    const y0 = 0.35, at = (t: number): number => r * (1 - t) ** 0.92 + 0.03; g.use(WOOD).cylinder([0, 0, 0], [0, h * 0.9, 0], 0.035 * h ** 0.6 + 0.03, 0.012, 7, false); g.use(INNER).lathe(0, 0, [[at(0) * 0.5, y0 + 0.05], [at(0.5) * 0.48, y0 + (h - y0) * 0.5], [0.01, h * 0.95]], fine ? 12 : 7);
    g.use(NEEDLE); for (let i = 0; i < n; i++) { const t = i / n, y = y0 + (h - y0) * t, R = at(t), m = Math.max(4, Math.round((fine ? 13 : 6) * (0.35 + R / r))), l = R * (0.62 + 0.16 * dice(i)); for (let k = 0; k < m; k++) { const a = ((k + 0.5 * (i % 2) + 0.4 * dice(i * 17 + k)) / m) * 6.2832, c = Math.cos(a), s = Math.sin(a), j = 0.88 + 0.2 * dice(i * 31 + k), p: V3 = [c * (R - l), y + 0.16 * l + 0.1, s * (R - l)], q: V3 = [c * R * j, y - 0.12 * l, s * R * j], w = Math.max(0.16, Math.min(0.5, (6.6 * R) / m)) * (fine ? 1 : 1.5); shoot(g, p, q, w, 0.35 * (dice(k + i * 7) - 0.5), [0, y, 0]); if (fine) shoot(g, p, q, w * 0.8, 1.25, [0, y, 0]); } }
    for (let k = 0; k < 3; k++) shoot(g, [0, h * 0.86, 0], [0.05 * Math.cos(k * 2.1), h + 0.05, 0.05 * Math.sin(k * 2.1)], 0.2, k * 1.05, [0, h * 0.8, 0]);
    const B = Math.round(h * h * (fine ? 5 : 2.2)); g.use(SPARK); for (let i = 0; i < B; i++) { const t = 1 - Math.sqrt(1 - (i + 0.5) / B), a = i * 2.39996; spark(g, [Math.cos(a) * at(t) * 1.01, y0 + (h - y0) * t, Math.sin(a) * at(t) * 1.01], fine ? 0.016 : 0.026); }
    if (fine && h > 3) for (let i = 0; i < 34; i++) { const t = 1 - Math.sqrt(1 - (i + 0.5) / 36), a = i * 2.39996 + 0.7, p: V3 = [Math.cos(a) * at(t) * 0.97, y0 + (h - y0) * t - 0.08, Math.sin(a) * at(t) * 0.97]; g.use(BALL[i % 3 ? 0 : 1]!).ellipsoid(p, [0.055, 0.058, 0.055], 9, 6); }
    if (h > 3) { g.use(SPARK); const f = (z: number): V3[] => Array.from({ length: 10 }, (_, i): V3 => { const a = (i / 10) * 6.2832 + 1.5708, q = i % 2 ? 0.07 : 0.17; return [Math.cos(a) * q, h + 0.14 + Math.sin(a) * q, z]; }); for (const z of [-0.02, 0.02]) { const P = f(z); for (let i = 0; i < 10; i++) { const a = P[i]!, b = P[(i + 1) % 10]!, c: V3 = [0, h + 0.14, z * 2.2]; if (z > 0) g.face3(a, b, c); else g.face3(b, a, c); } } }
  });
}

/** Ice in its frame of timber: rings to aim at, eight pegs, a strip of blue light along the edge. Middle of the court at the origin. */
const ice = make((g) => {
  const X = ICE.hx, Z = ICE.hz, y = 0.065, flat = (m: number, ring: number[], h: number): void => { g.use(m).cap(ring, h); }, circle = (r: number, q: number): number[] => { const o: number[] = []; for (let i = 0; i < 36; i++) { const a = -(i / 36) * 6.2832; o.push(Math.cos(a) * r, Math.sin(a) * r); } void q; return o; };
  g.use(FROZEN).box(0, y / 2, 0, 2 * X, y, 2 * Z, 'y'); flat(FROZEN, [-X, -Z, -X, Z, X, Z, X, -Z], y); [[4.6, 0], [4.52, -1], [3.1, 1], [3.02, -1], [1.6, 0], [1.52, -1], [0.3, 1]].forEach(([r, m], i) => flat(m! < 0 ? FROZEN : RINGS[m!]!, circle(r!, 0), y + 0.004 + i * 0.0015));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.2832 + 0.39; g.use(IN.steel).cylinder([Math.cos(a) * 1.56, y, Math.sin(a) * 1.56], [Math.cos(a) * 1.56, y + 0.12, Math.sin(a) * 1.56], 0.03, 0.03, 8, 'top'); }
  // (open to the south where the court is open in summer)
  const south: [number, number][] = [[-X, -3.3], [3.7, X]], z = Z - 0.06, x = X - 0.06; g.use(PALE); g.box(0, 0.2, -z, 2 * X, 0.4, 0.1, 'Y'); for (const s of [-1, 1]) g.box(s * x, 0.2, 0, 0.1, 0.4, 2 * z - 0.1, 'Y'); for (const [a, b] of south) g.box((a + b) / 2, 0.2, z, b - a, 0.4, 0.1, 'Y');
  g.use(BLUE); g.box(0, 0.33, 0.055 - z, 2 * X - 0.3, 0.025, 0.012); for (const s of [-1, 1]) g.box(s * (x - 0.055), 0.33, 0, 0.012, 0.025, 2 * z - 0.3); for (const [a, b] of south) g.box((a + b) / 2, 0.33, z - 0.055, b - a - 0.3, 0.025, 0.012);
});
/** Disc to slide: a dark tub with a painted lid and a handle of bent pipe. */
const disc = make((g) => { g.use(PLAIN.black).lathe(0, 0, [[0.15, 0], [0.2, 0.02], [0.23, 0.12], [0.24, 0.13], [0.24, 0.15]], 16); g.use(CREAM).lathe(0, 0, [[0.24, 0.15], [0.2, 0.156]], 16); g.use(PUCK).disc([0, 0.157, 0], [0, 1, 0], 0.2, 16); g.use(TUBE).tube([[-0.02, 0.157, 0], [-0.02, 0.23, 0], [0.02, 0.26, 0], [0.17, 0.26, 0]], 0.018, 7, true); });
/** One arch of the tunnel: two bent pipes with bulbs all along, a garland of fir at its foot. */
const arch = (fine: boolean): Geo => make((g) => { const N = fine ? 22 : 9, P = (t: number, r = 0): V3 => { const a = Math.PI * t; return [0, Math.sin(a) ** 0.72 * (2.78 + r), -Math.cos(a) * (1.62 + r)]; }, L = Array.from({ length: N + 1 }, (_, i) => P(i / N)); g.use(TUBE).tube(L, 0.024, fine ? 7 : 4, false); g.use(SPARK); const B = fine ? 44 : 18; for (let i = 0; i < B; i++) { const p = P((i + 0.5) / B, i % 2 ? -0.034 : 0.008); p[0] = i % 2 ? 0 : 0.034 * (i % 4 ? 1 : -1); spark(g, p, fine ? 0.0155 : 0.03); } });
/** Soft toy that somebody may win: sits with its back to the wall and looks towards −z. */
function bear(g: Geo, p: V3, r: number, m: number, yaw: number): void { const c = Math.cos(yaw), s = Math.sin(yaw), b = (k: number, x: number, y: number, z: number, a: number, h = a, t = a): void => { g.use(k).ellipsoid([p[0] + (x * c - z * s) * r, p[1] + y * r, p[2] + (x * s + z * c) * r], [a * r, h * r, t * r], a < 0.1 ? 4 : a < 0.3 ? 6 : 9, a < 0.1 ? 3 : a < 0.3 ? 4 : 6); }; b(m, 0, 0.62, 0, 0.55, 0.62, 0.48); b(m, 0, 1.48, -0.04, 0.44); for (const e of [-1, 1]) { b(m, e * 0.33, 1.84, 0, 0.16, 0.16, 0.09); b(m, e * 0.36, 0.2, -0.52, 0.2, 0.2, 0.4); b(m, e * 0.55, 0.78, -0.22, 0.17, 0.36, 0.2); b(IN.black, e * 0.15, 1.56, -0.44, 0.045); } b(SOFT[3]!, 0, 1.38, -0.42, 0.19, 0.15, 0.13); }
/** What the three huts have: jars, cups and cake; soft toys and tins to throw at; candles, parcels and knitted hats. */
function stock(g: Geo, kind: number, w: number, d: number): void {
  const f = new Fit(new Geo(), -w + 0.03, -d + 0.04, w - 0.03, d - 0.05, 0.12), back = f.s, wide = 2 * w - 0.2, X = f.fine, C = 0.91;
  for (const x of [-0.7, 0.7]) f.pendant(x, -0.1, 1.72, 0.11);
  if (kind === 0) {
    f.shelves(back, 0.1, wide, [0.86, 1.18, 1.5], 0.24, (u, v, q) => { const p = q.p(u, v, 0.13), r = f.r(); if (v > 1.4) for (let i = 0; i < 3; i++) f.jar([p[0], p[1] + i * 0.07, p[2]], 0.04, 0.066, IN.white); else f.jar(p, 0.055 + 0.015 * r, 0.13 + 0.06 * r, [IN.glassware, IN.amber, IN.cake, IN.white][Math.floor(r * 4)]!, r < 0.5 ? IN.steel : IN.oak); }, 0.17);
    f.pastry(-0.75, -0.72, C, 0.8, 0.34); X.use(IN.steel).cylinder([0.75, C + 0.12, -0.7], [0.75, C + 0.55, -0.7], 0.14, 0.14, 14, 'top'); X.cylinder([0.75, C + 0.55, -0.7], [0.75, C + 0.6, -0.7], 0.05, 0.02, 8, 'top'); for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) f.jar([0.15 + (i % 4) * 0.095, C + 0.12 + k * 0.03, -0.66 - (i > 3 ? 0.1 : 0)], 0.036, 0.085, SOFT[3]!);
  } else if (kind === 1) {
    f.shelves(back, 0.1, wide, [0.84, 1.36], 0.3, (u, v, q) => { const p = q.p(u, v, 0.15); bear(X, p, 0.17 + 0.03 * f.r(), SOFT[Math.floor(f.r() * 4)]!, 0.5 * (f.r() - 0.5)); }, 0.33);
    for (const x of [-0.62, 0.62]) for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) { const y = C + 0.12 + r * 0.115; X.use((i + r) % 2 ? IN.steel : IN.white).cylinder([x + (i - (3 - r) / 2) * 0.085, y, -0.66], [x + (i - (3 - r) / 2) * 0.085, y + 0.113, -0.66], 0.038, 0.038, 9, 'top'); } for (let i = 0; i < 5; i++) X.use(SOFT[i % 4]!).ellipsoid([-0.14 + i * 0.07, C + 0.155, -0.9], [0.034, 0.034, 0.034], 7, 5);
  } else {
    f.shelves(back, 0.1, wide, [0.78, 1.14, 1.5], 0.26, (u, v, q) => { const p = q.p(u, v, 0.14), r = f.r(), m = PAPER[Math.floor(f.r() * 8)]!; if (r < 0.4) { const h = 0.1 + 0.08 * f.r(); X.use(m).box(p[0], p[1] + h / 2, p[2], 0.17, h, 0.15); X.use(IN.oak).box(p[0], p[1] + h / 2 + 0.001, p[2], 0.02, h + 0.004, 0.154); X.box(p[0], p[1] + h / 2 + 0.001, p[2], 0.174, h + 0.004, 0.02); } else if (r < 0.75) f.jar(p, 0.042, 0.1, SOFT[3]!, IN.oak); else { X.use(f.cloth()).ellipsoid([p[0], p[1] + 0.055, p[2]], [0.09, 0.1, 0.09], 10, 6); X.use(SOFT[3]!).ellipsoid([p[0], p[1] + 0.165, p[2]], [0.028, 0.028, 0.028], 6, 4); } }, 0.24);
    for (let i = 0; i < 9; i++) { const x = -1.2 + i * 0.3, r = f.r(); if (r < 0.45) f.jar([x, C + 0.12, -0.72], 0.045, 0.09 + 0.05 * r, SOFT[3]!, IN.oak); else { X.use(f.cloth()).bevelBox(x, C + 0.15, -0.72, 0.2, 0.06, 0.24, 0.015); X.use(f.cloth()).bevelBox(x, C + 0.205, -0.72, 0.19, 0.05, 0.23, 0.015); } }
  }
  g.append(X);
}
/** Hut of boards with a gable roof, open in front (towards −z) over a counter; inside shelves with prizes and tins. */
const hut = (fine: boolean, kind: number): Geo => make((g) => {
  const w = 1.5, d = 1, h = 2.15, top = 2.85; g.use(WOOD); g.box(0, 0.06, 0, 2 * w, 0.12, 2 * d, 'Y'); const back = Face.from(w, d, -w, d), F = Face.from(-w, -d, w, -d).back(0); void F;
  const gable: V2[] = [[0, 0.12], [2 * w, 0.12], [2 * w, h], [w, top], [0, h]]; sheet(g, Face.from(-w, d, w, d), gable); sheet(g, Face.from(w, d, w, -d), rect(0, 0.12, 2 * d, h)); sheet(g, Face.from(-w, -d, -w, d), rect(0, 0.12, 2 * d, h)); void back;
  const f = Face.from(w, -d, -w, -d); sheet(g, f, gable, [rect(0.18, 1.02, 2 * w - 0.18, 2.06)]); g.use(IN.ply); slab(g, f, 0.1, 0.98, 2 * w - 0.1, 1.03, -0.35, 0.28);
  g.use(LINED); g.quad([w - 0.03, 0.12, d - 0.05], [-w + 0.03, 0.12, d - 0.05], [-w + 0.03, h, d - 0.05], [w - 0.03, h, d - 0.05]); for (const s of [-1, 1]) { const a: V3 = [s * (w - 0.03), 0.12, d - 0.05], b: V3 = [s * (w - 0.03), 0.12, -d + 0.04], c: V3 = [s * (w - 0.03), h, -d + 0.04], e: V3 = [s * (w - 0.03), h, d - 0.05]; if (s > 0) g.quad(b, a, e, c); else g.quad(a, b, c, e); } g.quad([-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]);
  g.use(CANVAS); for (const s of [-1, 1]) { const a: V3 = [0, top + 0.05, -d - 0.25], b: V3 = [0, top + 0.05, d + 0.15], c: V3 = [s * (w + 0.22), h - 0.05, d + 0.15], e: V3 = [s * (w + 0.22), h - 0.05, -d - 0.25]; if (s > 0) g.quad(a, b, c, e); else g.quad(b, a, e, c); if (s > 0) g.quad(e, c, b, a); else g.quad(c, e, a, b); }
  if (!fine) return; for (let i = 0; i < 12; i++) { g.use(i % 2 ? CREAM : CANVAS); const u0 = 0.1 + i * 0.2333, u1 = u0 + 0.2333, m = (u0 + u1) / 2; sheet(g, f, [[u0, 2.14], [u0, 1.94], [m, 1.88], [u1, 1.94], [u1, 2.14]], [], 0.06); }
  name(g, true, f, 'sans', ['SWEETS', 'GAMES', 'GIFTS'][kind]!, w, 2.3, 0.17, CREAM, { depth: 0.012, d: 0.012, center: true }); stock(g, kind, w, d);
  g.use(NEEDLE); for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const t = i / 16, x = s * (w + 0.2) * (1 - t), y = h - 0.04 + (top - h + 0.08) * t; shoot(g, [x, y, -d - 0.27], [x - s * 0.16, y + 0.05, -d - 0.3], 0.2, i, [x, y - 0.2, 0]); }
  g.use(SPARK); for (let i = 0; i < 24; i++) { const t = (i + 0.5) / 24, x = (w + 0.2) * (2 * t - 1), y = h - 0.06 + (top - h + 0.08) * (1 - Math.abs(2 * t - 1)); spark(g, [x, y, -d - 0.31], 0.016); }
});
/** Round bar under one cone of canvas: walls of cream and red, windows that glow, a door to the lane. */
const round = (fine: boolean): Geo => make((g) => {
  const r = BAR.r, n = 20, h = 2.35, top = 4.1, p = (i: number, q: number, y: number): V3 => { const a = (i / n) * 6.2832 + Math.PI / n; return [Math.sin(a) * q, y, -Math.cos(a) * q]; };
  for (let i = 0; i < n; i++) { const a = p(i, r, 0), b = p(i + 1, r, 0), f = Face.from(b[0], b[2], a[0], a[2]), door = i === n - 1, win = !door && i % 3 !== 1; g.use(i % 2 ? CANVAS : CREAM); const hole = door ? rect(0.06, 0, f.len - 0.06, 2.1) : rect(0.14, 1.0, f.len - 0.14, 1.95); sheet(g, f, rect(0, 0, f.len, h), door || win ? [hole] : []); if (door || win) { g.use(WARM); sheet(g, f, hole, [], -0.06); g.use(PLAIN.black); const u = f.len / 2; slab(g, f, u - 0.02, door ? 0 : 1, u + 0.02, door ? 2.1 : 1.95, -0.06, 0.01); if (door) for (const s of [-1, 1]) slab(g, f, u + s * 0.1 - 0.012, 0.9, u + s * 0.1 + 0.012, 1.3, -0.03, 0.05); else slab(g, f, 0.14, 1.46, f.len - 0.14, 1.49, -0.06, 0.01); } }
  g.use(CANVAS); for (let i = 0; i < n; i++) { const a = p(i, r + 0.3, h - 0.08), b = p(i + 1, r + 0.3, h - 0.08), c: V3 = [0, top, 0], e = p(i, r + 0.3, h - 0.32), f = p(i + 1, r + 0.3, h - 0.32); g.use(i % 2 ? CREAM : CANVAS); g.face3(b, a, c); g.face3(a, b, c); g.quad2(f, e, a, b); }
  g.use(PLAIN.black).cylinder([0, top - 0.05, 0], [0, top + 0.7, 0], 0.03, 0.02, 6, 'top'); g.use(SPARK); const m = fine ? 60 : 30; for (let i = 0; i < m; i++) { const a = (i / m) * 6.2832; spark(g, [Math.sin(a) * (r + 0.32), h - 0.1 - 0.05 * Math.abs(Math.sin(i * 0.5236)), -Math.cos(a) * (r + 0.32)], fine ? 0.017 : 0.032); }
});

/** All of it as pieces of the winter; `bump`: circles that stop people while it stands there. */
export function wintry(): Piece[] {
  const y = G + 0.012, piece = (id: string, lods: Geo[], near: number, maxDist: number, at: Piece['at'], bump?: Piece['bump']): Piece => ({ id: `st-win-${id}`, lods, lodDist: [near], maxDist, at, winter: true, ...(bump ? { bump } : {}) }), T = TREES;
  return [piece('ice', [ice], 1e9, 300, [[ICE.x, y, ICE.z, 0]]), piece('disc', [disc], 1e9, 60, ICE.discs.map(([x, z], i) => [ICE.x + x, y + 0.065, ICE.z + z, i * 2.1])), piece('arch', [arch(true), arch(false)], 22, 260, ARCHES.map(([x, z]) => [x, y, z, 0])),
    ...HUTS.map(([x, z, a], i) => piece(`hut${i}`, [hut(true, i), hut(false, i)], 26, 260, [[x, y, z, a]], [[-1, 0, 1], [0, 0, 1], [1, 0, 1]])), piece('round', [round(true), round(false)], 40, 300, [[BAR.x, y, BAR.z, 0]], [[0, 0, BAR.r + 0.05]]), piece('fir', [fir(5.2, 1.2, 24, true), fir(5.2, 1.2, 10, false)], 30, 320, [[T.tall[0], y, T.tall[1], 0]], [[0, 0, 0.85]]), piece('small', [fir(1.9, 0.52, 8, true), fir(1.9, 0.52, 6, false)], 20, 160, T.small.map(([x, z], i) => [x, y, z, i * 1.3]), [[0, 0, 0.35]])];
}
