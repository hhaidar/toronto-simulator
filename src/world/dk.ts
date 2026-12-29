/**
 * DK: somebody young with a short brown beard, in grey sweatpants, a black hoodie and a plain black ball cap, who sits at ease on the steps of 257 Adelaide Street West,
 * an energy drink beside him, and watches the street;
 * now and then he takes a sip, puts a foot up or looks at his phone. An invented character, nobody in particular. He is no part of the simulation: like the guests on the roofs he is written behind its people (Riders.others),
 * and only near the house. His steps: models/landmarks/adelaide-257.ts; his clothes: tools/people/dk.ts.
 */
import { defineMaterial } from '../core/materials.ts';
import { Geo, m4, v3, type V3 } from '../core/geo.ts';
import { SPARE } from '../sim/spare.ts';
import { ACT, WHO, type PedState } from '../sim/types.ts';
import { ASK, PERCH, SIP, sipAt } from './asks.ts';
import { LOOSE, pack } from './knocked.ts';
import type { Crowd } from './crowd.ts';
import type { Objects } from './objects.ts';
import { socketGrip } from './people-assets.ts';
import { put } from './roof-bars.ts';

/** His own number: nobody in the simulation, on the roofs, on the ice or in the tower has one that begins like it. */ const ID = 0x34000000, REACH = 110;
/** Pavement; the second step, where he sits; how far his place is out of the wall: hips over the front of the step, back short of the next one. */ const PAVE = 0.15, STEP = 0.48, SITS = -0.43;
/** Front edge of the stone portal at its left post, along the wall and out of it. */ const AT = [-607.62, -294.96] as const, ALONG = [-0.9997, -0.02435] as const, OUT = [0.02435, -0.9997] as const;
const spot = (along: number, out: number): [number, number] => [AT[0] + ALONG[0] * along + OUT[0] * out, AT[1] + ALONG[1] * along + OUT[1] * out], YAW = Math.atan2(-OUT[0], -OUT[1]);
const [X, Z] = spot(1, SITS), /** on the second tread, which reaches from 0.39 to 0.66 behind that edge, where his left hand finds it */ [CX, CZ] = spot(1 + SIP.at[0], SITS - SIP.at[2]), /** What he looks at, one after the other: across the street, up it, down it. */ VIEWS = ([[1.2, 11, 1.5], [7, 9, 1.4], [2.4, 11, 2.2], [-5, 9, 1.4]] as const).map(([a, o, y]) => [spot(a, o)[0], y, spot(a, o)[1]] as const);
/** Where he sits, and which way he looks. */ export const DK_AT = { x: X, z: Z, yaw: YAW } as const;
/** His round, seconds: when he takes a sip, from when to when a foot is up and how long that takes, when he has the phone out. */ const ROUND = { long: 92, sips: [14, 46], foot: [30, 56, 1.5], phone: [64, 84] } as const;
/** Where the name on the can looks while the hand is as it takes it. */ const LABEL = 0.55;
const soft = (a: number, b: number, t: number): number => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); };

const tin = defineMaterial('dk.tin', { color: [0.72, 0.73, 0.75], rough: 0.3, metal: 0.85, noSnow: true }), label = defineMaterial('dk.label', { color: [0.9, 0.905, 0.91], rough: 0.34, coat: 0.4, noSnow: true }), print = defineMaterial('dk.print', { color: [0.76, 0.77, 0.78], rough: 0.4, noSnow: true }), flake = defineMaterial('dk.flake', { color: [0.56, 0.575, 0.6], rough: 0.28, metal: 0.3, coat: 0.8, noSnow: true }), lid = defineMaterial('dk.lid', { color: [0.5, 0.51, 0.53], rough: 0.38, metal: 0.9, noSnow: true }), ink = defineMaterial('dk.ink', { color: [0.03, 0.06, 0.08], rough: 0.45, noSnow: true }), dew = defineMaterial('dk.dew', { color: [0.8, 0.83, 0.85], rough: 0.06, coat: 1, noSnow: true });
/** A tall can of an energy drink that does not exist: plain white with silver flakes strewn over it, no name and no sign. Used and cold: two small dents, drops on it, and all the small print a can has. Origin on what it stands on. */
const can = (): Geo[] => [24, 10].map((n) => {
  const g = new Geo(), R = 0.033, ring = (y0: number, y1: number, a: number, b: number, caps = false): void => { g.cylinder([0, y0, 0], [0, y1, 0], a, b, n, caps); }; g.use(tin); ring(0, 0.008, 0.026, R, true); ring(0.146, 0.156, R, 0.027); ring(0.156, 0.158, 0.027, 0.0265, true); const turn = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b)), rad = (a: number, y: number): number => R - 0.0016 * Math.exp(-((turn(a, 1.25) / 0.3) ** 2) - ((y - 0.062) / 0.013) ** 2) - 0.0011 * Math.exp(-((turn(a, -1.0) / 0.24) ** 2) - ((y - 0.112) / 0.009) ** 2);
  g.use(label); sheet(g, n > 10 ? 48 : 10, n > 10 ? 22 : 1, (u, v) => { const a = u * Math.PI * 2, y = 0.008 + 0.138 * v, q = rad(a, y); return [Math.sin(a) * q, y, -Math.cos(a) * q]; }, (q) => [q[0], 0, q[2]]); 
  if (n > 10) {
    // the lid: a raised rim, a sunken plate, the outline of the mouth, a ring to pull with its rivet
    const hoop = (y: number, rx: number, rz: number, cz: number, w: number): void => { g.tube(Array.from({ length: 21 }, (_, i): V3 => { const a = (i / 20) * Math.PI * 2; return [Math.sin(a) * rx, y, cz + Math.cos(a) * rz]; }), w, 5); };
    g.use(tin); hoop(0.158, 0.0262, 0.0262, 0, 0.0011); g.use(lid); g.cylinder([0, 0.158, 0], [0, 0.1583, 0], 0.0245, 0.0245, n, true); hoop(0.1583, 0.0085, 0.0105, -0.0115, 0.0005); g.use(tin); hoop(0.1594, 0.0068, 0.0082, 0.0085, 0.0011); g.box(0, 0.1589, 0.0005, 0.0085, 0.0013, 0.006); g.cylinder([0, 0.1583, -0.0005], [0, 0.1602, -0.0005], 0.0022, 0.0018, 8, true);
    // round the side: the ingredients in small lines, a barcode
    const patch = (a0: number, a1: number, y0: number, y1: number, d: number, nu = 8): void => sheet(g, nu, 1, (u, v) => { const a = a0 + (a1 - a0) * u, y = y0 + (y1 - y0) * v, q = rad(a, y) + d; return [Math.sin(a) * q, y, -Math.cos(a) * q]; }, (q) => [q[0], 0, q[2]]), wild = (i: number): number => { const h = Math.sin(i * 91.7) * 4375.85; return h - Math.floor(h); };
    g.use(print); patch(1.75, 2.65, 0.058, 0.126, 0.0004); patch(-2.45, -1.75, 0.062, 0.1, 0.0004); g.use(ink); patch(1.81, 2.35, 0.1205, 0.1235, 0.0005); for (let k = 0; k < 15; k++) patch(1.81, 2.59 - 0.3 * wild(k + 3), 0.0615 + k * 0.0038, 0.063 + k * 0.0038, 0.0005);
    for (let k = 0, a = -2.4; a < -1.81; k++) { const w = 0.008 + 0.022 * wild(k + 40); patch(a, Math.min(-1.8, a + w), 0.0675, 0.0975, 0.0005); a += w + 0.01 + 0.016 * wild(k + 70); } patch(-2.35, -1.85, 0.064, 0.0658, 0.0005);
    // cold: drops, more of them further down
    g.use(dew); for (let k = 0; k < 90; k++) { const a = wild(k * 3 + 1) * Math.PI * 2, y = 0.05 + 0.078 * wild(k * 3 + 2) ** 1.4, s = 0.0005 + 0.0011 * wild(k * 3 + 5) ** 2, q = rad(a, y), o: V3 = [Math.sin(a), 0, -Math.cos(a)], side: V3 = [Math.cos(a), 0, Math.sin(a)]; if (Math.abs(turn(a, 0)) < 0.36 || (a > 1.7 && a < 2.7) || (a > 3.8 && a < 4.6)) continue;
      const top = g.v([o[0] * (q + s * 0.7), y - s * 0.15, o[2] * (q + s * 0.7)], o, 0, 0), foot = Array.from({ length: 7 }, (_, i) => { const b = (i / 7) * Math.PI * 2, c = Math.cos(b) * s, e = Math.sin(b) * s * 1.25; return g.v([o[0] * q + side[0] * c, y + e, o[2] * q + side[2] * c], v3.norm([o[0] + side[0] * Math.cos(b) * 1.4, Math.sin(b) * 1.4, o[2] + side[2] * Math.cos(b) * 1.4]), 0, 0); }); for (let i = 0; i < 7; i++) { g.tri(top, foot[i]!, foot[(i + 1) % 7]!); g.tri(top, foot[(i + 1) % 7]!, foot[i]!); } }
    // silver flakes: small crooked pieces of foil, strewn evenly, none on the small print
    g.use(flake); for (let k = 0; k < 190; k++) { const a = ((k * 0.61803) % 1) * Math.PI * 2 + 0.2 * wild(k + 200), y = 0.014 + 0.126 * wild(k * 5 + 11), s = 0.001 + 0.0024 * wild(k * 7 + 4) ** 1.5, b0 = wild(k + 500) * 6.28, m = 4 + Math.floor(wild(k + 900) * 3), at = turn(a, 0); if ((at > 1.68 && at < 2.72 && y > 0.055 && y < 0.129) || (at > -2.52 && at < -1.68 && y > 0.059 && y < 0.103)) continue;
      const put = (x: number, h: number): number => { const e = a + x / R, q = rad(e, y + h) + 0.0003; return g.v([Math.sin(e) * q, y + h, -Math.cos(e) * q], [Math.sin(e), 0, -Math.cos(e)], 0, 0); }, mid = put(0, 0), edge = Array.from({ length: m }, (_, i) => { const b = b0 + (i / m) * Math.PI * 2, l = s * (0.65 + 0.7 * wild(k * 11 + i)); return put(Math.cos(b) * l, Math.sin(b) * l); }); for (let i = 0; i < m; i++) { g.tri(mid, edge[i]!, edge[(i + 1) % m]!); g.tri(mid, edge[(i + 1) % m]!, edge[i]!); } }
  } return g;
});

const fleece = defineMaterial('dk.fleece', { color: [0.056, 0.053, 0.048], rough: 0.95, noSnow: true }), twill = defineMaterial('dk.twill', /* half a metal, so that the sky does not turn black into navy */ { color: [0.05, 0.048, 0.046], rough: 0.95, metal: 0.5, noSnow: true }), under = defineMaterial('dk.under', { color: [0.15, 0.148, 0.145], rough: 0.95, noSnow: true }), seam = defineMaterial('dk.seam', { color: [0.1, 0.098, 0.095], rough: 0.95, metal: 0.4, noSnow: true });
/** A smooth line through points [degrees from the front, value]. */
const through = (P: readonly (readonly [number, number])[], a: number): number => { const d = Math.min(180, Math.abs(a) * 180 / Math.PI), i = Math.max(0, P.findIndex((p, k) => k === P.length - 2 || d < P[k + 1]![0])); return P[i]![1] + (P[i + 1]![1] - P[i]![1]) * soft(P[i]![0], P[i + 1]![0], d); };
/** His cap by the angle from the front, metres from the middle of the head: height of the rim, low on the forehead, over the ears and down at the back (tools/people/dk.ts cuts the hair above it away); how far out it is, a finger's breadth from the head he has. */
export const rim = (a: number): number => through([[0, 0.009], [55, 0.013], [104, 0.027], [140, 0.005], [180, -0.024]], a);
const girth = (a: number): number => through([[0, 0.111], [35, 0.1045], [75, 0.0965], [104, 0.1025], [125, 0.1085], [150, 0.1165], [165, 0.121], [180, 0.1175]], a);
/** A ball cap, plain black: six panels with their seams, a button, a long curved peak. Origin in the middle of the head, front to -Z. */
const cap = (): Geo[] => [1, 0].map((fine) => {
  const g = new Geo(), H = 0.114, TAU = Math.PI * 2;
  const skin = (nu: number, nv: number, at: (u: number, v: number) => V3, out: (p: V3) => V3): void => { const id: number[] = [], P: V3[] = [], N: V3[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu, j / nv), n = v3.norm(out(p)); P.push(p); N.push(n); id.push(g.v(p, n, i / nu, j / nv)); }
    const tri = (a: number, b: number, c: number): void => { const n = v3.cross(v3.sub(P[b]!, P[a]!), v3.sub(P[c]!, P[a]!)); if (v3.len(n) < 1e-9) return; if (v3.dot(n, N[a]!) + v3.dot(n, N[c]!) < 0) g.tri(id[a]!, id[c]!, id[b]!); else g.tri(id[a]!, id[b]!, id[c]!); }; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; tri(a, a + 1, c + 1); tri(a, c + 1, c); } };
  // steep in front, close at the sides, round at the back
  const shell = (a: number, q: number, more = 0): V3 => { const c = -Math.cos(a), y0 = rim(a > Math.PI ? a - TAU : a), w = Math.sin(q) ** (0.86 + 0.1 * c - 0.02 * c * c) * (girth(a > Math.PI ? a - TAU : a) + more); return [Math.sin(a) * w, y0 + (H - y0) * Math.cos(q) + more * Math.cos(q), c * w]; };
  g.use(twill); skin(fine ? 48 : 16, fine ? 12 : 5, (u, v) => shell(u * TAU, v * Math.PI * 0.5), (p) => [p[0] / 0.0097, Math.max(0, p[1]) / (H * H), p[2] / 0.0125]);
  // the band inside, which one sees from below
  skin(fine ? 48 : 16, 1, (u, v) => { const a = u * TAU, p = shell(a, Math.PI / 2, -0.0015 - 0.002 * v); return [p[0], p[1] + 0.022 * v, p[2]]; }, (p) => [-p[0], 0, -p[2]]);
  // the peak grows out of the rim, as wide as the forehead, bent down at both sides, with an edge one can see
  const peak = (u: number, v: number, up: number): V3 => { const s = u * 2 - 1, a = s * 1.02, p = shell(a, Math.PI / 2), out = Math.max(0, 1 - Math.abs(s) ** 2.4) ** 0.6; return [p[0] * (1 + 0.05 * v * (1 - s * s)), p[1] + up * (0.25 + 0.75 * out) - v * out * (0.024 + 0.03 * s * s), p[2] - 0.092 * out * v]; }, n = fine ? 28 : 10;
  for (const s of [1, -1]) { g.use(s > 0 ? twill : under); skin(n, fine ? 6 : 2, (u, v) => peak(u, v, s > 0 ? 0.004 : 0), () => [0, s, -0.18 * s]); } g.use(twill); skin(n, 1, (u, v) => peak(u, 1, 0.004 * v), (p) => [p[0], 0, p[2]]);
  if (fine) { g.use(seam); for (let k = 0; k < 6; k++) g.tube(Array.from({ length: 9 }, (_, i): V3 => shell((k / 6) * TAU, 0.08 + (i / 8) * (Math.PI / 2 - 0.08), 0.0003)), 0.0009, 4); g.tube(Array.from({ length: 49 }, (_, i): V3 => shell((i / 48) * TAU, Math.PI / 2, -0.0004)), 0.0013, 4); for (const v of [0.45, 0.65, 0.85]) g.tube(Array.from({ length: 15 }, (_, i): V3 => peak(0.1 + (i / 14) * 0.8, v, 0.0045)), 0.0007, 4); g.use(twill); g.ellipsoid([0, H + 0.001, 0], [0.008, 0.005, 0.008], 10, 6); } return g;
});
/** Throat, shoulders and chest under the hood, millimetres from its axis: every 20 degrees from the front to the back, every 15 mm down from 35 mm above its origin. */
const CHESTS = [[104, 92, 89, 85, 79, 75, 78, 71, 68, 66], [101, 93, 91, 89, 99, 103, 101, 90, 83, 80], [99, 94, 95, 107, 129, 141, 131, 112, 98, 94], [95, 98, 109, 134, 173, 184, 160, 134, 115, 106], [97, 105, 132, 175, 224, 223, 183, 149, 128, 117], [107, 127, 150, 196, 238, 240, 199, 160, 137, 125], [134, 143, 166, 215, 250, 250, 220, 171, 146, 133], [143, 153, 181, 227, 250, 250, 231, 182, 155, 140], [152, 164, 192, 236, 250, 250, 234, 187, 158, 143], [162, 172, 199, 236, 250, 250, 239, 189, 161, 147]] as const;
const chest = (d: number, y: number): number => { const h = Math.max(0, Math.min(8.999, (0.035 - y) / 0.015)), k = Math.floor(h), e = Math.min(8.999, d / 20), i = Math.floor(e), q = (n: number): number => CHESTS[n]![i]! * (1 - e + i) + CHESTS[n]![i + 1]! * (e - i); return (q(k) * (1 - h + k) + q(k + 1) * (h - k)) / 1000; };
/** How high the shoulder is, that far out from the axis. */ const shoulder = (d: number, r: number): number => { let y = 0.035; while (y > -0.1 && chest(d, y) < r) y -= 0.002; return y; };
/** The hood, down: its rim lies round the neck and closes in front with a small notch, on the chest, the cloth folds over it and hangs behind the shoulders as a soft pouch. Origin at the foot of the neck, front to -Z. */
const hood = (): Geo[] => [1, 0].map((fine) => {
  const g = new Geo(), nu = fine ? 44 : 16, nv = fine ? 18 : 7, END = Math.PI - 0.02;
  const at = (u: number, v: number): V3 => {
    const a = (u * 2 - 1) * END, B = Math.cos(a / 2) ** 2, C = B * B * (3 - 2 * B), d = 180 - Math.abs(a) * 180 / Math.PI, ahead = 1 - soft(58, 96, d), top = 0.014 + 0.024 * C - 0.026 * Math.exp(-((d / 15) ** 2)), wide = 0.026 * (1 - C);
    // from the lining inside, over the fold, down the outside and in under it: distance from the neck and height
    const line: [number, number][] = [[0.066 + 0.012 * C, top - 0.05 - 0.012 * C], [0.071 + 0.018 * C, top - 0.02], [0.08 + 0.026 * C, top], [0.095 + 0.045 * C, top - 0.014 - 0.01 * C], [0.106 + 0.06 * C, top - 0.045 - 0.05 * C], [0.106 + 0.058 * C, top - 0.07 - 0.1 * C], [0.09 + 0.02 * C, top - 0.085 - 0.135 * C]];
    const s = v * (line.length - 1), k = Math.min(line.length - 2, Math.floor(s)), f = s - k, P = (q: number, c: 0 | 1): number => line[Math.max(0, Math.min(line.length - 1, q))]![c], bow = (c: 0 | 1): number => 0.5 * (2 * P(k, c) + (P(k + 1, c) - P(k - 1, c)) * f + (2 * P(k - 1, c) - 5 * P(k, c) + 4 * P(k + 1, c) - P(k + 2, c)) * f * f + (3 * P(k, c) - P(k - 1, c) - 3 * P(k + 1, c) + P(k + 2, c)) * f * f * f);
    const fall = Math.sin(Math.PI * Math.max(0, (v - 0.3) / 0.7)), y0 = bow(1) - 0.006 * Math.cos(a * 3) * fall * C, y = y0 + (top - y0) * 0.8 * (1 - soft(70, 125, d)) * soft(0.2, 0.55, v), own = bow(0) + wide + (0.0045 * Math.sin(a * 6.5) + 0.003 * Math.sin(a * 11 + 1)) * fall * (0.3 + C), on = chest(d, y) + 0.001 + 0.015 * Math.sin(Math.PI * Math.min(1, 0.06 + v * 0.94)) ** 0.7, r0 = own + (on - own) * ahead, r = r0 - Math.max(0, r0 - 0.112) * 0.9 * soft(32, 52, d) * (1 - soft(100, 128, d)), /* no corner out over the shoulder */ /* it lies on the shoulders and thins out towards its edge */ lies = shoulder(d, r * 1.05) + 0.024 * Math.sin(Math.PI * Math.min(1, 0.25 + v * 0.75)) - 0.01, Y = y + Math.max(0, lies - y) * soft(42, 66, d) * (1 - soft(130, 155, d)) * soft(0.25, 0.45, v); return [Math.sin(a) * r * 1.08, Y, 0.006 + Math.cos(a) * r];
  };
  const id: number[] = []; g.use(fleece); for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, e = 0.004, du = v3.sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), dv = v3.sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e))); id.push(g.v(at(u, v), v3.norm(v3.cross(dv, du)), u * 8, v * 2)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; g.tri(id[a]!, id[c]!, id[c + 1]!); g.tri(id[a]!, id[c + 1]!, id[a + 1]!); }
  // a ribbed collar inside it, close round the neck: the clean edge between skin and cloth
  const m = fine ? 40 : 14, edge = [[0.0005, -0.004], [0.003, 0.0005], [0.0055, -0.003], [0.006, -0.012], [0.0045, -0.026]] as const, ring: number[] = []; g.use(fleece); for (const [k, [off, down]] of edge.entries()) for (let i = 0; i <= m; i++) { const a = (i / m) * Math.PI * 2, d = 180 - Math.abs(180 - (i / m) * 360), y = 0.013 + 0.021 * soft(25, 90, d) + down, r = chest(d, y) + off, up = k < 1 ? 0.2 : k < 2 ? 1 : 0.15, o = k < 1 ? -1 : k < 2 ? 0.1 : 1; ring.push(g.v([Math.sin(a) * r, y, 0.006 - Math.cos(a) * r], v3.norm([Math.sin(a) * o, up, -Math.cos(a) * o]), i / 2, k)); }
  for (let k = 0; k + 1 < edge.length; k++) for (let i = 0; i < m; i++) { const a = k * (m + 1) + i, c = a + m + 1; g.tri(ring[a]!, ring[a + 1]!, ring[c + 1]!); g.tri(ring[a]!, ring[c + 1]!, ring[c]!); g.tri(ring[a]!, ring[c + 1]!, ring[a + 1]!); g.tri(ring[a]!, ring[c]!, ring[c + 1]!); }
  if (fine) { g.use(seam); g.tube(Array.from({ length: 33 }, (_, i) => { const q = at(i / 32, 0.42); return [q[0], q[1] + 0.0015, q[2]] as V3; }), 0.0011, 4); } return g;
});
const beards = [[0.2, 0.142, 0.1], [0.285, 0.202, 0.142], [0.39, 0.285, 0.2]].map((color, i) => defineMaterial(`dk.beard${i}`, { color: color as V3, rough: 0.92, noSnow: true }));
/** His face, millimetres from an upright axis 35 mm in front of the middle of the head: every 10 degrees from the front, every 12.5 mm down from 4 mm below that middle. */
const FACE = [[70, 71, 72, 73, 74, 72, 70, 70, 71, 79, 88], [75, 74, 75, 76, 78, 74, 72, 70, 71, 77, 85], [74, 68, 66, 72, 75, 75, 72, 70, 70, 74, 86], [79, 68, 65, 71, 74, 73, 72, 71, 71, 73, 76], [89, 75, 74, 75, 77, 74, 72, 71, 70, 71, 75], [98, 76, 77, 78, 77, 75, 71, 70, 70, 70, 75], [96, 80, 75, 76, 75, 73, 69, 68, 68, 70, 72], [81, 81, 75, 75, 72, 71, 68, 66, 67, 68, 69], [81, 79, 75, 73, 70, 69, 66, 64, 65, 65, 65], [81, 78, 74, 71, 68, 66, 63, 62, 62, 63, 62], [81, 77, 73, 69, 65, 61, 59, 58, 59, 59, 60], [81, 77, 72, 64, 59, 54, 50, 47, 48, 52, 55]] as const;
const face = (a: number, y: number): number => { const d = Math.min(9.999, Math.abs(a) * 18 / Math.PI), h = Math.max(0, Math.min(10.999, (-0.004 - y) / 0.0125)), i = Math.floor(d), k = Math.floor(h), f = d - i, e = h - k, r = (q: number): number => FACE[q]![i]! * (1 - f) + FACE[q]![i + 1]! * f; return (r(k) * (1 - e) + r(k + 1) * e) / 1000; };
/** A full beard: a soft body round jaw and chin that thins out up to the ears, a moustache that runs into it, and close by hundreds of tufts on both. Origin in the middle of the head like the cap. */
const beard = (): Geo[] => [1, 0].map((fine) => {
  const g = new Geo(), END = 1.68, deg = Math.PI / 180, rand = (i: number): number => { const h = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return h - Math.floor(h); };
  // u: from ear to ear; v: from the edge on the cheek over the jaw to the throat
  const jaw = (u: number, v: number): V3 => {
    const a = (u * 2 - 1) * END, d = Math.abs(a) / deg, top = through([[0, -0.1172], [9, -0.1178], [17, -0.1165], [30, -0.106], [60, -0.088], [82, -0.05], [97, -0.022], [180, -0.022]], a) + 0.0022 * Math.sin(a * 23) * soft(20, 34, d), low = through([[0, -0.166], [30, -0.162], [60, -0.153], [85, -0.128], [97, -0.1], [180, -0.1]], a), thick = through([[0, 0.0165], [25, 0.015], [55, 0.0105], [80, 0.006], [97, 0.0018], [180, 0.0018]], a);
    const s = Math.min(1, v / 0.72), y = top + (low - top) * s, full = Math.sin(Math.PI * Math.min(1, 0.06 + s * 0.62)) ** 0.8, lump = 1 + 0.13 * Math.sin(a * 17 + y * 190) + 0.09 * Math.sin(a * 31 - y * 260), under = Math.max(0, (v - 0.72) / 0.28), r = (face(a, y) - 0.0015 * (1 - s) + thick * full * lump * soft(0, 0.18, s)) * (1 - 0.5 * under); return [Math.sin(a) * r, y + 0.012 * under * under - 0.003 * under, -0.035 - Math.cos(a) * r];
  };
  const lip = (u: number, v: number): V3 => { const s = u * 2 - 1, a = s * 33 * deg, m = Math.abs(s), top = -0.0905 - 0.004 * m - 0.013 * m ** 3, low = -0.1083 - 0.0015 * Math.exp(-(((m - 0.3) / 0.2) ** 2)) - 0.024 * m ** 2.6, y = top + (low - top) * v, r = face(a, Math.min(y, -0.0915)) + 0.0066 * Math.sin(Math.PI * Math.min(1, 0.08 + 0.8 * v)) * (1 - 0.25 * m ** 4) * (1 - 0.35 * Math.exp(-((s / 0.07) ** 2))) - 0.001 * (1 - v); return [Math.sin(a) * r, y, -0.035 - Math.cos(a) * r]; };
  const normal = (at: (u: number, v: number) => V3, u: number, v: number): V3 => { const e = 0.01, p = at(u, v), n = v3.norm(v3.cross(v3.sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), v3.sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e))))); return n[0] * p[0] + n[2] * (p[2] + 0.02) < 0 ? [-n[0], -n[1], -n[2]] : n; };
  const cover = (at: (u: number, v: number) => V3, nu: number, nv: number): void => { g.use(beards[1]!); const id: number[] = [], P: V3[] = [], N: V3[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = at(i / nu, j / nv), n = normal(at, i / nu, j / nv); P.push(p); N.push(n); id.push(g.v(p, n, i / nu, j / nv)); }
    const tri = (a: number, b: number, c: number): void => { if (v3.dot(v3.cross(v3.sub(P[b]!, P[a]!), v3.sub(P[c]!, P[a]!)), N[a]!) < 0) g.tri(id[a]!, id[c]!, id[b]!); else g.tri(id[a]!, id[b]!, id[c]!); }; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; tri(a, a + 1, c + 1); tri(a, c + 1, c); } };
  cover(jaw, fine ? 56 : 18, fine ? 14 : 5); cover(lip, fine ? 28 : 8, fine ? 5 : 2); if (!fine) return g;
  // tufts: narrow blades that lie along the growth, down and a little out, seen from both sides
  const tufts = (at: (u: number, v: number) => V3, count: number, long: (u: number, v: number) => number, comb: (u: number) => V3, seed: number): void => { for (let i = 0; i < count; i++) {
    const u = 0.015 + 0.97 * rand(seed + i * 3), v = 0.02 + 0.9 * rand(seed + i * 3 + 1), k = rand(seed + i * 3 + 2), p = at(u, v), n = normal(at, u, v), c = comb(u), w = v3.norm(v3.cross(n, c)), L = long(u, v) * (0.65 + 0.7 * k), half = 0.0009 + 0.0007 * rand(i + 77), lift = 0.22 + 0.4 * rand(i + 31), bend = (rand(i + 9) - 0.5) * 0.5, tip: V3 = [0, 1, 2].map((q) => p[q]! + (c[q]! + n[q]! * lift + w[q]! * bend) * L) as V3, side = (s: number): V3 => [0, 1, 2].map((q) => p[q]! - n[q]! * 0.0012 + w[q]! * half * s) as V3;
    g.use(beards[k < 0.34 ? 0 : k < 0.8 ? 1 : 2]!); const m = v3.norm([n[0] + w[0] * bend, n[1] + 0.25, n[2] + w[2] * bend]), id = [side(-1), side(1), tip].map((q, e) => g.v(q, m, e / 2, 0)); g.tri(id[0]!, id[1]!, id[2]!); g.tri(id[0]!, id[2]!, id[1]!);
  } };
  tufts(jaw, 1500, (u, v) => { const d = Math.abs(u * 2 - 1); return (0.0125 - 0.0085 * d ** 1.6) * (0.55 + 0.75 * v); }, (u) => v3.norm([(u - 0.5) * 0.35, -1, -0.12]), 11);
  tufts(lip, 420, () => 0.0058, (u) => v3.norm([(u - 0.5) * 2.4, -1, -0.1]), 7001); return g;
});
/** Bones, as tools/people lays them out. */ const CHEST = 3, NECK = 4;

/** A sheet of nu x nv fields through the places at(u, v), its corners facing where `out` says. */
const sheet = (g: Geo, nu: number, nv: number, at: (u: number, v: number) => V3, out: (p: V3, u: number, v: number) => V3): void => {
  const id: number[] = [], P: V3[] = [], N: V3[] = [], e = 0.004; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = at(u, v), way = out(p, u, v); let n = v3.cross(v3.sub(at(Math.min(1, u + e), v), at(Math.max(0, u - e), v)), v3.sub(at(u, Math.min(1, v + e)), at(u, Math.max(0, v - e)))); n = v3.len(n) < 1e-12 ? v3.norm(way) : v3.norm(n); if (v3.dot(n, way) < 0) n = [-n[0], -n[1], -n[2]]; P.push(p); N.push(n); id.push(g.v(p, n, u, v)); }
  const tri = (a: number, b: number, c: number): void => { const n = v3.cross(v3.sub(P[b]!, P[a]!), v3.sub(P[c]!, P[a]!)); if (v3.len(n) < 1e-11) return; if (v3.dot(n, N[a]!) + v3.dot(n, N[b]!) + v3.dot(n, N[c]!) < 0) g.tri(id[a]!, id[c]!, id[b]!); else g.tri(id[a]!, id[b]!, id[c]!); }; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, c = a + nu + 1; tri(a, a + 1, c + 1); tri(a, c + 1, c); }
};
/** Values between points [place, value], places rising. */
const table = (P: readonly (readonly [number, number])[], x: number): number => { let i = 0; while (i < P.length - 2 && x > P[i + 1]![0]) i++; const [a, b] = [P[i]!, P[i + 1]!]; return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (x - a[0]) / (b[0] - a[0]))); };

const frame = defineMaterial('dk.frame', { color: [0.045, 0.044, 0.043], rough: 0.42, metal: 0.4, noSnow: true }), lens = defineMaterial('dk.lens', { color: [0.09, 0.088, 0.085], rough: 0.24, metal: 0.95, noSnow: true });
/** Thick black sunglasses of his own: one straight brow over both eyes, lenses that get narrower and rounder downwards, broad arms, no mark on them. Origin in the middle of the head like the cap's, front to -Z. */
const shades = (): Geo[] => [1, 0].map((fine) => {
  const g = new Geo(), n = fine ? 36 : 14, EYE = -0.044, side = fine ? 7 : 4;
  /** a place on the curved front: beside the nose and out, up */ const on = (x: number, y: number, more = 0): V3 => [x, EYE + y + 0.075 * Math.max(0, Math.abs(x) - 0.03), -0.123 + 7.2 * x * x - 0.1 * y - more];
  /** a flat bar, `h` high and `w` thick, along a line */ const bar = (path: readonly V3[], h: (t: number) => number, w: number): void => { for (const f of [0, 1, 2, 3]) sheet(g, path.length - 1, 1, (u, v) => { const k = Math.min(path.length - 2, Math.floor(u * (path.length - 1))), q = u * (path.length - 1) - k, a = path[k]!, b = path[k + 1]!, c = [0, 1, 2].map((r) => a[r]! + (b[r]! - a[r]!) * q) as V3, s = v3.norm([b[2] - a[2], 0, a[0] - b[0]]), H = h(u) / 2, W = w / 2, [y, z] = [[H, (v * 2 - 1) * W], [-H, (v * 2 - 1) * W], [(v * 2 - 1) * H, W], [(v * 2 - 1) * H, -W]][f]! as [number, number]; return [c[0] + s[0] * z, c[1] + y, c[2] + s[2] * z]; }, (_, u) => { const k = Math.min(path.length - 2, Math.floor(u * (path.length - 1))), a = path[k]!, b = path[k + 1]!, s = v3.norm([b[2] - a[2], 0, a[0] - b[0]]); return f === 0 ? [0, 1, 0] : f === 1 ? [0, -1, 0] : f === 2 ? s : [-s[0], 0, -s[2]]; }); };
  for (const s of [1, -1]) {
    const line = Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), y = Math.sign(q) * Math.abs(q) ** (q > 0 ? 0.42 : 0.8) * (q > 0 ? 0.017 : 0.0215), down = Math.max(0, -y) / 0.0215; return on(s * (0.0378 + 0.0012 * down + Math.sign(c) * Math.abs(c) ** 0.55 * (0.0272 - 0.0062 * down)), y); });
    g.use(lens); for (const f of [1, -1]) { const N: V3 = [s * 0.4 * f, 0.08 * f, -0.9 * f], mid = g.v(on(s * 0.0378, -0.002, 0.0008 * f), v3.norm(N), 0.5, 0.5), id = line.map((p, i) => g.v(p, v3.norm([N[0] + (p[0] - s * 0.0378) * 9 * f, N[1] + (p[1] - EYE) * 7 * f, N[2]]), i / n, 0)); for (let i = 0; i < n; i++) if ((s > 0) === (f > 0)) g.tri(mid, id[i + 1]!, id[i]!); else g.tri(mid, id[i]!, id[i + 1]!); }
    g.use(frame); g.tube(line, 0.0034, side);
    const top = Array.from({ length: 9 }, (_, i): V3 => on(s * (0.0105 + (i / 8) * 0.0585), 0.0178, 0.001)); bar(top, (t) => 0.0035 + 0.0035 * soft(0, 0.3, t) + 0.0034 * soft(0.55, 1, t), 0.0062);
    bar([on(s * 0.0682, 0.0168, 0), [s * 0.0752, EYE + 0.0175, -0.078], [s * 0.0795, EYE + 0.016, -0.055], [s * 0.084, EYE + 0.0135, -0.03], [s * 0.0895, EYE + 0.0095, -0.006], [s * 0.0905, EYE + 0.003, 0.012], [s * 0.084, EYE - 0.008, 0.026]], (t) => 0.0112 - 0.0052 * t, 0.0038);
  }
  g.use(frame); g.tube([-0.0125, -0.0085, -0.0035, 0.0035, 0.0085, 0.0125].map((x) => on(x, 0.0095 - 42 * x * x, 0.0012)), 0.0036, side); return g;
});

const foam = defineMaterial('dk.foam', { color: [0.86, 0.86, 0.85], rough: 0.72, noSnow: true }), knit = defineMaterial('dk.knit', { color: [0.085, 0.084, 0.082], rough: 0.88, noSnow: true }), jersey = defineMaterial('dk.jersey', { color: [0.5, 0.507, 0.523], rough: 0.9, noSnow: true });
/** A running shoe of his own, black and white, no mark on it: one piece of knit, a high white sole of foam that is taller at the heel and turns up at the toe, a black tread. For one foot (`s` 1: right). Origin on the ground below the ankle, toe to -Z. */
const runner = (s: number): Geo[] => [1, 0].map((fine) => {
  const g = new Geo(), HEEL = 0.08, LONG = 0.28, z = (t: number): number => HEEL - LONG * t;
  /** by the way from heel to toe: half the width, how far the middle lies inwards, ground, upper edge of the sole, top of the shoe */
  const wide = (t: number): number => { const e = Math.min(1, t / 0.1), f = Math.min(1, (1 - t) / 0.2); return table([[0, 0.0355], [0.2, 0.0355], [0.4, 0.0355], [0.58, 0.0425], [0.72, 0.0465], [0.86, 0.045], [1, 0.042]], t) * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2)) * Math.max(0, 1 - (1 - f) ** 2.6) ** 0.45; }, mid = (t: number): number => -s * 0.008 * soft(0.55, 1, t), ground = (t: number): number => 0.022 * soft(0.7, 1.02, t) + 0.013 * (1 - soft(0, 0.15, t)), edge = (t: number): number => table([[0, 0.053], [0.12, 0.047], [0.3, 0.041], [0.5, 0.0365], [0.75, 0.0335], [0.9, 0.035], [1, 0.041]], t) + 0.0018 * Math.sin(t * 11), high = (t: number): number => table([[0, 0.082], [0.03, 0.1], [0.08, 0.11], [0.18, 0.107], [0.32, 0.111], [0.44, 0.102], [0.6, 0.0845], [0.74, 0.0695], [0.86, 0.0615], [0.94, 0.0545], [1, 0.043]], t);
  /** once round the shoe, u from the heel over the outside to the toe and back */ const round = (u: number, more: number, y: (t: number) => number): V3 => { const a = u * Math.PI * 2, t = (1 - Math.cos(a)) / 2, w = wide(t), o = Math.sin(a) >= 0 ? 1 : -1; return [mid(t) + s * o * (w + more * Math.min(1, w / 0.02)), y(t), z(t) + more * Math.cos(a) * (a < 1.2 || a > 5.08 ? 0.45 : 1)]; };
  const nu = fine ? 72 : 24, off = (p: V3): V3 => [p[0], 0, p[2] + 0.04 < 0 ? Math.min(0, p[2] + 0.13) : Math.max(0, p[2] - 0.035)];
  // the sole swells out below the upper, with a shallow groove along it
  g.use(foam); sheet(g, nu, fine ? 9 : 3, (u, v) => round(u, 0.0025 + 0.007 * Math.sin(Math.PI * Math.min(1, 0.14 + v * 0.74)) - 0.003 * Math.exp(-(((v - 0.55) / 0.07) ** 2)), (t) => ground(t) + 0.005 + (edge(t) - ground(t) - 0.005) * v), off);
  sheet(g, nu, 1, (u, v) => round(u, 0.0052 - 0.012 * v, (t) => edge(t) + 0.0015 * v), () => [0, 1, 0]);
  g.use(knit); sheet(g, nu, 1, (u, v) => round(u, -0.001 + 0.006 * v, (t) => ground(t) + 0.0055 * v), off); sheet(g, fine ? 30 : 12, 2, (u, v) => [mid(u) + (v * 2 - 1) * wide(u), ground(u), z(u)], () => [0, -1, 0]);
  // the upper, from one edge of the sole over the foot to the other: full at the sides, narrow above
  const skin = (t: number, v: number, more = 0): V3 => { const q = v * Math.PI, c = -Math.cos(q), w = wide(t), full = 0.62 + 0.25 * soft(0.5, 0.95, t), y0 = edge(t) - 0.004, up = Math.sin(q) ** full, slim = 1 - (0.3 - 0.16 * soft(0.55, 0.9, t)) * up; return [mid(t) + (w - 0.0015 + more) * Math.sign(c) * Math.abs(c) ** 0.8 * slim, y0 + (high(t) - y0) * up + more * up, z(t) + - 0.013 * up * (1 - soft(0, 0.22, t))]; };
  g.use(knit); sheet(g, fine ? 44 : 14, fine ? 22 : 8, (u, v) => skin(0.006 + 0.988 * (u * u * (3 - 2 * u) * 0.5 + u * 0.5), v), (p, u) => [p[0], p[1] - 0.045, u < 0.12 ? 0.045 : u > 0.9 ? -0.05 : 0]);
  // a firm panel round the heel and one round the toe, in dark grey, like the strips that hold the laces
  g.use(under); const patch = (t0: (v: number) => number, t1: (v: number) => number, v0: number, v1: number, nu: number, nv: number): void => sheet(g, nu, nv, (u, v) => { const w = v0 + (v1 - v0) * v, e = Math.min(1, 8 * Math.min(u, 1 - u), 8 * Math.min(v, 1 - v)); return skin(t0(w) + (t1(w) - t0(w)) * u, w, -0.0006 + 0.0018 * e); }, (p, u) => [p[0], p[1] - 0.045, p[2] > 0.035 ? 0.045 : p[2] < -0.17 ? -0.05 : 0]);
  const side = (v: number): number => Math.abs(v - 0.5) * 2; for (const o of [0, 1]) patch(() => 0.006, (v) => 0.1 + 0.17 * soft(0.5, 1, side(v)), o ? 0.62 : 0.02, o ? 0.98 : 0.38, fine ? 14 : 6, fine ? 10 : 4); patch((v) => 0.965 - 0.12 * soft(0.45, 1, side(v)), () => 0.994, 0.02, 0.98, fine ? 8 : 4, fine ? 26 : 8);
  for (const o of [1, -1]) patch(() => 0.46, () => 0.74, 0.5 + o * 0.125, 0.5 + o * 0.215, fine ? 14 : 5, fine ? 4 : 2);
  if (!fine) return g;
  // laces, a bow, a loop at the heel and rows of small openings in the knit
  g.use(foam); for (let k = 0; k < 6; k++) { const t = 0.475 + k * 0.043, half = 0.155 + 0.004 * k; for (const o of [1, -1]) g.tube(Array.from({ length: 7 }, (_, i): V3 => { const q = i / 6; return skin(t + o * (q - 0.5) * 0.026, 0.5 + (q * 2 - 1) * half, 0.0022 + 0.0012 * Math.sin(Math.PI * q)); }), 0.0021, 5); }
  for (const o of [1, -1]) { const p = skin(0.465, 0.5, 0.004); g.tube([p, [p[0] + o * 0.012, p[1] + 0.004, p[2] - 0.004], [p[0] + o * 0.024, p[1] - 0.004, p[2] - 0.012], [p[0] + o * 0.02, p[1] - 0.007, p[2] - 0.02], [p[0] + o * 0.008, p[1] - 0.002, p[2] - 0.012], p], 0.0018, 5); g.tube([p, [p[0] + o * 0.012, p[1] - 0.003, p[2] - 0.016], [p[0] + o * 0.021, p[1] - 0.014, p[2] - 0.026]], 0.0016, 5); }
  g.use(under); for (let r = 0; r < 4; r++) for (let k = 0; k < 7 - r; k++) for (const o of [1, -1]) { const t = 0.77 + r * 0.032 + (k % 2) * 0.012, v = 0.5 + o * (0.05 + k * 0.045), a = skin(t, v, 0.0004), b = skin(t + 0.012, v, 0.0004); g.tube([a, b], 0.0009, 4); }
  const top = skin(0.05, 0.5, 0.0005), low = skin(0.012, 0.5, 0.0005); g.tube([top, [0, top[1] + 0.009, top[2] + 0.007], [0, top[1] + 0.003, top[2] + 0.014], low], 0.0026, 5); return g;
});
/** The cuffs of his sweatpants by the angle, every 30 degrees from the front round the outside: millimetres from the middle of the shin, over the end of the trouser leg and, above, just inside it. */
const CUFF = [[43, 47.5, 46.5, 42, 39.5, 41.5, 46, 48.5, 46.5, 42, 38.5, 39.5], [33.5, 38, 39.5, 33.5, 32, 36, 41.5, 43, 41, 37, 33, 32.5]] as const, SHIN = [0.1155, 0.11, 0.005] as const;
/** The ribbed cuff that closes a leg of the sweatpants and falls over the edge of the shoe (`s` 1: right). Origin in the middle of the ankle. */
const ribbed = (s: number): Geo[] => [1, 0].map((fine) => {
  const g = new Geo(), wide = (k: 0 | 1, a: number): number => { const q = ((a / (Math.PI * 2)) * 12 + 12) % 12, i = Math.floor(q), f = q - i, P = (n: number): number => CUFF[k][(i + n + 12) % 12]!; return (0.5 * (2 * P(0) + (P(1) - P(-1)) * f + (2 * P(-1) - 5 * P(0) + 4 * P(1) - P(2)) * f * f + (3 * P(0) - P(-1) - 3 * P(1) + P(2)) * f * f * f)) / 1000; }; g.use(jersey);
  /** height above the ground, how much of the upper measure, how far in or out */ const line = [[0.1, 0, -0.005], [0.0945, 0, -0.0025], [0.0935, 0, 0], [0.097, 0, 0.0016], [0.105, 0, 0.0014], [0.114, 0, 0.0008], [0.123, 0.05, 0.0008], [0.131, 0.3, 0.0012], [0.1365, 0.65, 0.0008], [0.1405, 1, 0], [0.145, 1, -0.003]] as const, n = line.length - 1;
  sheet(g, fine ? 160 : 20, fine ? n * 2 : n, (u, v) => { const a = u * Math.PI * 2, q = v * n, i = Math.min(n - 1, Math.floor(q)), f = q - i, m = (k: 0 | 1 | 2): number => line[i]![k] + (line[i + 1]![k] - line[i]![k]) * f, up = m(1), o = wide(0, a) * (1 - up) + wide(1, a) * up + m(2) + (fine ? 0.0008 * Math.sin(a * 40) * (1 - 0.5 * up) : 0); return [s * Math.sin(a) * o, m(0) - SHIN[1], -Math.cos(a) * o]; }, (q, _, v) => (v < 0.12 ? [-q[0], -0.02, -q[2]] : [q[0], 0, q[2]])); return g;
});
/** What goes with his legs: model, bone, its place in the pose the body was made in, how far it points outwards. */
const STEPS = [1, -1].flatMap((s) => [{ id: s > 0 ? 'dk.shoeR' : 'dk.shoeL', geo: () => runner(s), bone: s > 0 ? 33 : 29, at: [s * 0.119, 0, 0], out: s * 0.125 }, { id: s > 0 ? 'dk.cuffR' : 'dk.cuffL', geo: () => ribbed(s), bone: s > 0 ? 32 : 28, at: [s * SHIN[0], SHIN[1], SHIN[2]], out: 0 }] as const);
export class DK {
  /** Place in assets.people, -1 = there is none; -2 = not looked up yet. */ private body = -2;
  private slot = -1; /** Seconds into his round; `?dk=17` in the address holds it there, for pictures. `?dk=here`: he is there and moves, `?dk=off`: he is not. */ private clock = 0; private last = 0; private readonly held = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('dk'); /** He is there on every other visit, settled when the page opens, or because somebody has asked for him (app/backstage.ts). */ here = this.held !== null ? this.held !== 'off' : Math.random() < 0.5; private sip: number | undefined; private can = { model: -1, first: 0, was: null as number[] | null };
  private worn: { model: number; first: number; was: number[] | null }[] = []; private shoes: { model: number; first: number; was: number[] | null }[] = [];
  /** Call among the other moving things. */
  reserve(obj: Objects): void { this.can = { model: obj.addModel('dk.can', can(), { lodDist: [6], maxDist: 45, shadow: 20 }), first: obj.reserve(1), was: null }; this.worn = [['dk.cap', cap()], ['dk.hood', hood()], ['dk.beard', beard()], ['dk.shades', shades()]].map(([id, l]) => ({ model: obj.addModel(id as string, l as Geo[], { lodDist: [9], maxDist: 95, shadow: 50 }), first: obj.reserve(1), was: null })); this.shoes = STEPS.map((q) => ({ model: obj.addModel(q.id, q.geo(), { lodDist: [7], maxDist: 125, shadow: 40 }), first: obj.reserve(1), was: null })); }
  /** Cap, beard, sunglasses and hood go where head and chest are now. Call after Crowd.update. */
  dress(obj: Objects, o: PedState, crowd: Crowd): void {
    this.drink(obj, o, crowd); this.shoe(obj, o, crowd);
    const i = this.slot, there = i >= 0 && i < o.count && o.id[i] === ID; for (const [k, w] of this.worn.entries()) {
      const p = there ? crowd.assets.people[this.body]! : null, chest = k === 1, his = p?.id === 'dk', g = p && socketGrip(p, 'helmet'), fit = !p || (k >= 2 && !his) ? null : k || his ? [1, 1] as const : crowd.hatFit(i); if (!p || !fit || (!chest && !g)) { w.was = null; obj.setDynamic(w.model, w.first, 0); continue; } // (beard and sunglasses are made for his own face)
      const at: V3 = [0, 0, 0], look: V3 = [0, 0, -1], b = (NECK + 1) * 7; crowd.worn(i, chest ? CHEST : crowd.assets.sockets.helmet!, chest ? [p.bind[b]!, p.bind[b + 1]!, p.bind[b + 2]!] : [g![3]!, g![7]!, g![11]!], at, look);
      const f = obj.floats, q = w.first * 16, now = [...at, Math.atan2(-look[0], -look[2])]; f.set(now, q); f.set(w.was ?? now, q + 4); w.was = now; f[q + 8] = fit[0]; f[q + 9] = fit[1]; f[q + 10] = Math.asin(Math.max(-1, Math.min(1, look[1]))); f[q + 11] = 0; obj.uints[q + 12] = 0xffffff; obj.uints[q + 13] = 0; f[q + 14] = 0.5; f[q + 15] = 0; obj.setDynamic(w.model, w.first, 1);
    }
  }
  /** His shoes and the cuffs above them are models of their own (tools/people/dk.ts takes away what the body has there): they go where feet and shins are. */
  private shoe(obj: Objects, o: PedState, crowd: Crowd): void {
    const i = this.slot, there = i >= 0 && i < o.count && o.id[i] === ID && crowd.assets.people[this.body]!.id === 'dk'; for (const [k, w] of this.shoes.entries()) {
      if (!there) { w.was = null; obj.setDynamic(w.model, w.first, 0); continue; } const part = STEPS[k]!, at: V3 = [0, 0, 0], look: V3 = [0, 0, -1]; crowd.worn(i, part.bone, part.at, at, look);
      const f = obj.floats, q = w.first * 16, now = [...at, Math.atan2(-look[0], -look[2]) - part.out]; f.set(now, q); f.set(w.was ?? now, q + 4); w.was = now; f[q + 8] = f[q + 9] = 1; f[q + 10] = Math.asin(Math.max(-1, Math.min(1, look[1]))); f[q + 11] = 0; obj.uints[q + 12] = 0xffffff; obj.uints[q + 13] = 0; f[q + 14] = 0.5; f[q + 15] = 0; obj.setDynamic(w.model, w.first, 1);
    }
  }
  /** The can stands on the step, or is where his left hand is. */
  drink(obj: Objects, o: PedState, crowd: Crowd): void {
    const i = this.slot, k = this.can, c0 = k.first; if (!(i >= 0 && i < o.count && o.id[i] === ID)) { k.was = null; obj.setDynamic(k.model, c0, 0); return; }
    // in his hand it turns with the hand: `turn` about its own axis, `tilt` towards the face, then the way he sits; the shader wants the same as turns about z, x and the vertical
    const t = this.sip, g = socketGrip(crowd.assets.people[this.body]!, 'leftHand'), held = t !== undefined && g ? soft(SIP.has - 0.12, SIP.has, t) * (1 - soft(SIP.lets, SIP.lets + 0.12, t)) : 0, now = sipAt(t), own = LABEL - now.turn, s = Math.sin(own), c = Math.cos(own), S = Math.sin(now.tilt), C = Math.cos(now.tilt), yaw = YAW + Math.atan2(s, C * c), pitch = Math.asin(S * c), roll = Math.atan2(S * s, C), at: V3 = [CX, STEP, CZ];
    if (held > 0) { const p: V3 = [0, 0, 0]; const far = SIP.out; crowd.worn(i, crowd.assets.sockets.leftHand!, [g![3]! + SIP.palm[0] * far, g![7]! + SIP.palm[1] * far, g![11]! + SIP.palm[2] * far], p, [0, 0, 0]); const back = S * SIP.grip; p[0] -= Math.sin(YAW) * back; p[1] -= C * SIP.grip; p[2] -= Math.cos(YAW) * back; for (let q = 0; q < 3; q++) at[q]! += (p[q]! - at[q]!) * held; }
    const f = obj.floats, u = obj.uints, q = c0 * 16, was = k.was ?? [...at, yaw, pitch, roll]; f.set([...at, yaw], q); f.set(was.slice(0, 4), q + 4); f[q + 8] = f[q + 9] = 1; f[q + 10] = pitch; u[q + 11] = pack(was[4]!, was[5]!); u[q + 12] = 0xffffff; u[q + 13] = LOOSE; f[q + 14] = 0.5; f[q + 15] = roll; k.was = [...at, yaw, pitch, roll]; obj.setDynamic(k.model, c0, 1);
  }
  /** Writes him behind the others at `n`, if he can be seen; returns how many there are then. */
  people(o: PedState, n: number, end: number, cam: { x: number; y: number; z: number }, lodScale: number, crowd: Crowd | null): number {
    this.slot = -1;
    if (!this.here || !crowd || n >= end || cam.y < -1 || Math.hypot(X - cam.x, Z - cam.z) > REACH / lodScale) return n;
    if (this.body === -2) { const P = crowd.assets.people, own = P.findIndex((p) => p.id === 'dk'); this.body = own >= 0 ? own : P.findIndex((p) => p.tags.includes('male') && p.tags.includes('casual') && !p.tags.includes('child')); /* phones have only a few bodies */ } if (this.body < 0) return n;
    if (crowd.twin(ID)?.person !== this.body) crowd.dress(ID, this.body, { top: 0x1a1a1c, legs: 0x86888c, hair: 0x5c3d26, skin: 0 });
const now = performance.now() / 1000; this.clock = this.held && Number.isFinite(+this.held) ? +this.held : (this.clock + Math.min(0.1, now - this.last)) % ROUND.long; this.last = now;
    const c = this.clock, begun = ROUND.sips.find((q) => c >= q && c < q + SIP.long), [up, down, takes] = ROUND.foot, phone = c >= ROUND.phone[0] && c < ROUND.phone[1], busy = soft(ROUND.phone[0] - 0.4, ROUND.phone[0] + 0.7, c) * (1 - soft(ROUND.phone[1] - 0.7, ROUND.phone[1] + 0.4, c)); this.sip = begun === undefined ? undefined : c - begun;
    this.slot = n; put(o, n, ID, X, PAVE - PERCH.sink, Z, YAW, phone ? SPARE.SitPhone : ACT.Sit, WHO.Late, 0.37); /* with the phone out only his legs are asked for, the hands are taken */ crowd.gestures.ask(ID, ASK.Rest, phone ? null : VIEWS[Math.floor(c / 7.5) % VIEWS.length]!, busy > 0 ? -busy : this.sip, soft(up, up + takes, c) * (1 - soft(down, down + takes, c))); return n + 1;
  }
}
