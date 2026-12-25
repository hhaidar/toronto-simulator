/**
 * City cyclist: steel-framed commuter bike with rack and mudguards, helmeted rider mid-stroke, bag on the back. The same bike also comes
 * without the rider, for people of the crowd: saddle, grips and pedals are where the riding clips expect them, and its pedals turn.
 */
import { Geo, m4, v3, type V2, type V3 } from '../../core/geo.ts';
import { pair } from './kit/body.ts';
import { VM } from './kit/mats.ts';
import { mix } from './kit/math.ts';
import { limb, pod, revolve, type Ring, text } from './kit/parts.ts';

export const R = 0.34, FRONT: V3 = [0, R, -0.53], REAR: V3 = [0, R, 0.52];
/** Bottom bracket, crank direction (right pedal down and slightly back), turns of a wheel for one turn of the pedals. The riding clips are made to these numbers. */
export const BB: V3 = [0, 0.28, 0.1]; const CRANK = 0.17, PEDAL: V2 = [-0.94, 0.34], GEAR = 2.6;
/** How much lower the saddle of the bike without rider is: the legs of our people are shorter than those of the rider that is modelled with it. */
export const DROP = 0.06;
const pedal = (s: number): V3 => [0.115 * s, BB[1] + CRANK * PEDAL[0] * s, BB[2] + CRANK * PEDAL[1] * s];

function bikeWheel(lod: number, round = false): Geo {
  const g = new Geo(), n = round ? [40, 18, 8][lod]! : [24, 13, 8][lod]!;
  g.use(VM.rubber);
  if (lod === 2) { for (const x of [0.012, -0.012]) revolve(g, x > 0 ? [[x, R], [x, 0.296]] : [[x, 0.296], [x, R]], n, false); return g; }
  revolve(g, lod ? [[-0.016, 0.32], [0, R], [0.016, 0.32]] : [[-0.015, 0.315], [-0.0095, R], [0.0095, R], [0.015, 0.315]], n);
  g.use(VM.alloy); revolve(g, [[0.013, lod ? 0.322 : 0.318], [0, 0.297], [-0.013, lod ? 0.322 : 0.318]], n, false);
  // spokes laced from alternate hub flanges
  g.use(VM.steel);
  const m = lod ? 7 : round ? 24 : 16, w = lod ? 0.0022 : 0.0016;
  for (let i = 0; i < m; i++) {
    const a = (i / m) * Math.PI * 2, b = a + (i % 4 < 2 ? 0.45 : -0.45), x = i % 2 ? 0.026 : -0.026, p: V3 = [x, Math.sin(b) * 0.022, Math.cos(b) * 0.022], q: V3 = [0, Math.sin(a) * 0.3, Math.cos(a) * 0.3];
    const d = v3.norm(v3.sub(q, p)), s = v3.scale(v3.norm(v3.cross(d, [1, 0, 0])), w);
    g.quad2(v3.sub(p, s), v3.add(p, s), v3.add(q, s), v3.sub(q, s));
  }
  g.cylinder([-0.045, 0, 0], [0.045, 0, 0], 0.013, 0.013, lod ? 4 : 6, false);
  if (!lod) for (const s of [1, -1]) g.disc([0.0275 * s, 0, 0], [s, 0, 0], 0.024, 8);
  return g;
}

// Drivetrain: chain ring, crank and pedal of one side (1 = right).
const ring = (g: Geo, near: boolean): Geo => g.use(VM.steel).cylinder([0.044, BB[1], BB[2]], [0.049, BB[1], BB[2]], 0.088, 0.088, near ? 14 : 7, near);
export const arm = (g: Geo, s: number, segs: number): Geo => { const p = pedal(s); return g.use(VM.alloy).tube([[0.062 * s, BB[1], BB[2]], [0.07 * s, p[1], p[2]]], 0.0095, segs, true); };
export const plate = (g: Geo, s: number): Geo => { const p = pedal(s); return g.use(VM.trim).box(p[0] + 0.012 * s, p[1], p[2], 0.09, 0.02, 0.075); };
/** Cranks that turn with the wheels, 1 : GEAR, as a wheel of a larger radius would; the pedals go round with them but stay level under the foot. */
export function pedals(g: Geo, lod: number): void {
  const near = !lod, turning = { kind: 'wheel', pivot: BB, radius: R * GEAR } as const;
  g.beginPart(turning); for (const s of [1, -1]) arm(g, s, [6, 4, 3][lod]!);
  if (lod < 2) ring(g, near);
  if (near) { g.use(VM.gap); for (let i = 0; i < 5; i++) { // openings of the chain ring
    const a = (i / 5) * Math.PI * 2, at = (r: number, t: number): V3 => [0.0535, BB[1] + Math.sin(a + t) * r, BB[2] + Math.cos(a + t) * r]; g.quad(at(0.036, 0.36), at(0.07, 0.46), at(0.07, -0.46), at(0.036, -0.36));
  } }
  g.endPart();
  for (const s of [1, -1]) { const p = pedal(s); g.beginPart({ ...turning, level: [0, p[1], p[2]] }); if (lod < 2) plate(g, s); else g.use(VM.trim).box(p[0] + 0.012 * s, p[1], p[2], 0.09, 0.02, 0.075, 'xXzZ'); g.endPart(); }
}

/** `alone`: without a rider, painted in the instance colour and with moving pedals. */
function bike(g: Geo, lod: number, alone = false): void {
  const far = lod === 2, near = !lod, low = alone ? DROP : 0, frame = alone ? VM.paint : VM.charcoal, k = [6, 4, 3][lod]!, tube = (p: V3[], r: number | ((t: number) => number), caps = false, segs = k) => g.tube(p, r, segs, caps);
  const seat: V3 = [0, 0.76, 0.225], crown: V3 = [0, 0.732, -0.366];
  for (const [c, kind] of [[FRONT, 'steer'], [REAR, 'wheel']] as const) { g.beginPart({ kind, pivot: c, radius: R }); g.append(bikeWheel(lod, alone), m4.translate(...c)); g.endPart(); }
  if (alone) pedals(g, lod);
  // frame
  g.use(frame);
  tube([BB, seat], 0.0155); tube([[0, 0.835, -0.33], [0, 0.735, 0.217]], 0.014); tube([crown, BB], 0.0175);
  if (far) { tube([[0, 0.99, -0.29], FRONT], 0.016); tube([seat, REAR], 0.012); }
  else {
    tube([[0, 0.875, -0.325], [0, 0.7, -0.382]], 0.021, true);
    for (const s of [1, -1]) {
      tube([[0.028 * s, 0.7, -0.385], [0.05 * s, 0.655, -0.4], [0.052 * s, 0.45, -0.475], [0.052 * s, R, -0.53]], (t) => mix(0.013, 0.008, t), false, near ? 5 : k);
      tube([[0.03 * s, 0.28, 0.13], [0.058 * s, 0.31, 0.3], [0.062 * s, R, 0.52]], 0.0085, false, 4);
      tube([[0.016 * s, 0.735, 0.225], [0.055 * s, 0.6, 0.31], [0.062 * s, R, 0.52]], 0.007, false, 4);
    }
    tube([[-0.05, 0.7, -0.385], [0.05, 0.7, -0.385]], 0.014, true);
  }
  // seat post, stem, swept bar with grips and levers
  g.use(VM.trim);
  if (!far) tube([seat, [0, 0.935 - low, 0.283 - low * 0.33]], 0.0125);
  const bar = (s: number): V3[] => [[0, 1.0, -0.375], [0.06 * s, 1.0, -0.375], [0.14 * s, 1.03, -0.362], [0.3 * s, 1.035, -0.3]];
  if (far) tube([[-0.3, 1.035, -0.3], [0.3, 1.035, -0.3]], 0.016);
  else {
    tube([[0, 0.87, -0.327], [0, 0.965, -0.297], [0, 1.0, -0.375]], 0.0135);
    pair(g, (q) => {
      q.use(VM.trim).tube(bar(1), 0.011, near ? 5 : k, false);
      q.use(VM.rubber).tube([[0.19, 1.0315, -0.343], [0.3, 1.035, -0.3]], 0.0165, k);
      if (near) q.use(VM.steel).tube([[0.16, 1.022, -0.36], [0.17, 1.016, -0.395], [0.25, 1.012, -0.38], [0.285, 1.012, -0.365]], 0.005, 3);
    });
  }
  if (far) { if (alone) g.use(VM.trim).box(0, 0.955 - low, 0.28, 0.13, 0.05, 0.25, 'yY'); return; }
  // saddle
  const sd = (z: number, y: number, w: number, h: number): Ring => ({ c: [0, y - low, z], r: [w, h], e: 2.6 });
  pod(g, near ? [sd(0.128, 0.945, 0.001, 0.001), sd(0.132, 0.945, 0.017, 0.014), sd(0.2, 0.952, 0.026, 0.018), sd(0.28, 0.955, 0.055, 0.021), sd(0.35, 0.963, 0.078, 0.025), sd(0.385, 0.965, 0.066, 0.02), sd(0.39, 0.965, 0.001, 0.001)] : [sd(0.13, 0.95, 0.001, 0.001), sd(0.2, 0.952, 0.026, 0.018), sd(0.35, 0.962, 0.075, 0.025), sd(0.39, 0.965, 0.001, 0.001)], 6);
  // mudguards, rack
  const guard = (c: V3, a0: number, a1: number) => {
    const n = near ? 9 : 5, at = (a: number, r: number, x: number): V3 => [x, c[1] + Math.sin(a) * r, c[2] + Math.cos(a) * r];
    g.use(VM.trim);
    for (let i = 0; i < n; i++) { const a = mix(a0, a1, i / n), b = mix(a0, a1, (i + 1) / n); g.quad2(at(a, 0.357, 0.024), at(b, 0.357, 0.024), at(b, 0.357, -0.024), at(a, 0.357, -0.024)); }
  };
  guard(FRONT, 0.25, 2.5); guard(REAR, 0.1, 2.35);
  g.use(VM.trim);
  for (const s of [1, -1]) {
    tube([[0.062 * s, 0.36, 0.52], [0.062 * s, 0.735, 0.6]], 0.0045, false, 4);
    tube([[0.03 * s, 0.735, 0.27], [0.062 * s, 0.738, 0.34], [0.062 * s, 0.738, 0.66]], 0.0055, false, 4);
  }
  for (const z of [0.36, 0.46, 0.56, 0.66]) tube([[-0.062, 0.738, z], [0.062, 0.738, z]], 0.0045, false, 4);
  // drivetrain on the right
  g.use(VM.steel);
  if (!alone) ring(g, near); g.cylinder([0.036, R, REAR[2]], [0.05, R, REAR[2]], 0.044, 0.03, near ? 8 : 5);
  g.use(VM.gap);
  for (const e of [1, -1]) { const a: V3 = [0.046, BB[1] + 0.088 * e, BB[2]], b: V3 = [0.044, R + 0.036 * e, REAR[2]], h = 0.004; g.quad2([a[0], a[1] - h, a[2]], [b[0], b[1] - h, b[2]], [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]]); }
  if (!alone) for (const s of [1, -1]) { arm(g, s, near ? 6 : 4); plate(g, s); }
  if (near) {
    g.use(VM.alloy).cylinder([-0.066, BB[1], BB[2]], [0.066, BB[1], BB[2]], 0.017, 0.017, 6, false);
    // brakes, cables, bell
    g.use(VM.trim);
    for (const s of [1, -1]) { g.box(0.03 * s, 0.675, -0.412, 0.012, 0.07, 0.022); g.box(0.034 * s, 0.655, 0.29, 0.012, 0.06, 0.022); }
    tube([[0.14, 1.02, -0.385], [0.05, 0.98, -0.45], [0.012, 0.85, -0.42], [0.01, 0.7, -0.42]], 0.0028, false, 3);
    tube([[-0.14, 1.02, -0.385], [-0.06, 0.97, -0.44], [-0.02, 0.84, -0.37], [-0.017, 0.8, -0.2]], 0.0028, false, 3);
    g.use(VM.chrome).ellipsoid([-0.12, 1.045, -0.37], [0.02, 0.016, 0.02], 6, 3);
    // bottle on the down tube
    g.use(VM.white).cylinder([0, 0.46, -0.13], [0, 0.6, -0.27], 0.034, 0.034, 7, false).cylinder([0, 0.6, -0.27], [0, 0.625, -0.295], 0.034, 0.014, 7, 'top');
  }
}

/** Lights last, so that they sit in front of everything else. */
function lights(g: Geo, lod: number, low = 0): void {
  const s = lod === 2 ? 4 : lod ? 6 : 8, y = 0.86 - low, z = -0.33 * low; // the tail lamp sits on the seat post
  if (!lod) g.use(VM.trim).cylinder([0, 1.035, -0.36], [0, 1.03, -0.418], 0.021, 0.025, s, 'bottom').box(0, y, 0.283 + z, 0.032, 0.056, 0.014, 'Z');
  g.use(VM.head).disc([0, 1.03, -0.419], v3.norm([0, -0.06, -1]), 0.0235, s);
  if (lod) g.use(VM.tail).box(0, y, 0.3 + z, 0.045, 0.065, 0.02, 'zyYxX'); else g.use(VM.tail).box(0, y, 0.297 + z, 0.034, 0.058, 0.02);
}

type S = [number, number, number, number, number];
/** Cloth: sections resampled along the limb with folds that bunch up around `at` (0..1). */
function cloth(l: S[], n: number, at: number[], amp: number): S[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * (l.length - 1), k = Math.min(l.length - 2, t | 0), f = t - k, q = l[k]!.map((v, j) => mix(v, l[k + 1]![j]!, f)) as S, u = i / (n - 1);
    const w = amp * (i % 2 ? 1 : -1) * Math.min(1, at.reduce((m, c) => m + Math.exp(-(((u - c) / 0.13) ** 2)), 0.25)) * (i && i < n - 1 ? 1 : 0);
    return [q[0], q[1], q[2], q[3] * (1 + w), q[4] * (1 + w * 1.2)];
  });
}
function rider(g: Geo, lod: number): void {
  const near = !lod, far = lod === 2, n = [9, 6, 3][lod]!, m = [8, 5, 3][lod]!;
  const thin = (l: S[], k: number, at: number[], amp: number): S[] => (near ? cloth(l, k, at, amp) : far ? [l[0]!, l[l.length >> 1]!, l[l.length - 1]!] : l.filter((_, i) => i === 0 || i === l.length - 1 || i % 2 === 0));
  for (const s of [1, -1] as const) {
    // the ball of the foot rests on the pedal; heel a little raised at the bottom of the stroke
    const p = pedal(s), lift = s > 0 ? 0.03 : 0.005, a: V3 = [0.108 * s, p[1] + 0.1 + lift, p[2] + 0.1], h: V3 = [0.088 * s, 1.0, 0.17], k: V3 = s > 0 ? [0.108, 0.61, 0.0] : [-0.118, 0.85, -0.17];
    const P = (u: V3, v: V3, t: number, r: V2): S => [...v3.lerp(u, v, t), ...r] as S;
    g.use(VM.denim);
    limb(g, thin([P(h, k, 0, [0.09, 0.098]), P(h, k, 0.3, [0.084, 0.092]), P(h, k, 0.65, [0.07, 0.077]), P(h, k, near ? 0.86 : 0.92, near ? [0.062, 0.068] : [0.06, 0.066]), [k[0], k[1] - 0.012, k[2] - 0.002, 0.058, 0.064], P(k, a, near ? 0.2 : 0.12, near ? [0.056, 0.062] : [0.055, 0.061]), P(k, a, 0.38, [0.056, 0.062]), P(k, a, 0.72, [0.048, 0.053]), P(k, a, 0.98, [0.045, 0.05])], 12, [0.5, 0.95], 0.045), near ? 8 : n, [1, 0, 0], 2, [false, near]);
    if (far) continue;
    const at = (z: number, y: number): V3 => [a[0], p[1] + 0.012 + y + (lift * (z + 0.085)) / 0.2, p[2] + z], sole: Ring[] = [], upper: Ring[] = [];
    const sec = (z: number, w: number, y0: number, y1: number): Ring => ({ c: at(z, (y0 + y1) / 2), r: [w, (y1 - y0) / 2], e: 3 });
    for (const [z, w, y] of [[-0.088, 0.001, 0.02], [-0.084, 0.024, 0.03], [-0.045, 0.043, 0.047], [0.0, 0.046, 0.058], [0.05, 0.039, 0.085], [0.1, 0.034, 0.105], [0.15, 0.033, 0.098], [0.166, 0.02, 0.08], [0.168, 0.001, 0.05]] as const) upper.push(w < 0.002 ? sec(z, w, y * 0.7, y * 0.7 + 0.002) : sec(z, w, 0.012, y));
    for (const [z, w] of [[-0.096, 0.001], [-0.09, 0.03], [-0.04, 0.05], [0.1, 0.038], [0.168, 0.036], [0.176, 0.001]] as const) sole.push(sec(z, w, 0, 0.022));
    g.use(VM.charcoal); pod(g, upper.filter((_, i) => (near ? i !== 3 : i % 2 === 0)), near ? 7 : 5);
    g.use(VM.white); if (near) pod(g, sole, 6);
  }
  // jacket: elastic hem, stretched back, collar
  const body: S[] = [[0, 0.975, 0.222, 0.15, 0.122], [0, 1.0, 0.21, 0.163, 0.13], [0, 1.09, 0.155, 0.162, 0.122], [0, 1.18, 0.092, 0.155, 0.117], [0, 1.28, 0.02, 0.17, 0.12], [0, 1.365, -0.05, 0.185, 0.116], [0, 1.425, -0.103, 0.165, 0.093], [0, 1.466, -0.138, 0.098, 0.07], [0, 1.492, -0.158, 0.067, 0.066], [0, 1.525, -0.176, 0.062, 0.062]];
  g.use(VM.jacket);
  limb(g, near ? body : thin(body, 0, [], 0), n + (near ? 4 : 0), [1, 0, 0], 2.3);
  for (const s of [1, -1] as const) {
    const sh: V3 = [0.182 * s, 1.385, -0.105], el: V3 = [0.29 * s, 1.18, -0.15], wr: V3 = [0.262 * s, 1.07, -0.285], P = (p: V3, q: V3, t: number, r: V2): S => [...v3.lerp(p, q, t), ...r] as S;
    g.use(VM.jacket);
    // the sleeve starts inside the chest so that the shoulder reads as one form
    limb(g, thin([[0.09 * s, 1.415, -0.09, 0.055, 0.066], [0.145 * s, 1.414, -0.096, 0.06, 0.069], P(sh, el, 0.05, [0.061, 0.069]), P(sh, el, 0.35, [0.054, 0.061]), P(sh, el, 0.75, [0.048, 0.053]), [el[0], el[1] - 0.004, el[2] + 0.002, 0.047, 0.05], P(el, wr, 0.25, [0.045, 0.048]), P(el, wr, 0.7, [0.039, 0.041]), P(el, wr, 0.97, [0.033, 0.035])], 12, [0.62], 0.05), m, [0, 0, 1], 2, [near, near]);
    if (far) continue;
    g.use(VM.trim);
    limb(g, near ? [[0.262 * s, 1.066, -0.29, 0.031, 0.027], [0.255 * s, 1.056, -0.322, 0.041, 0.028], [0.252 * s, 1.034, -0.352, 0.042, 0.022], [0.25 * s, 1.006, -0.352, 0.037, 0.016]] : [[0.258 * s, 1.06, -0.3, 0.036, 0.028], [0.25 * s, 1.015, -0.35, 0.04, 0.02]], near ? 7 : 5, [1, 0, 0], 2, [near, false]);
    if (near) limb(g, [[0.222 * s, 1.052, -0.315, 0.012, 0.013], [0.202 * s, 1.01, -0.318, 0.01, 0.01]], 5);
  }
  // head, a little forward of the collar
  const C: V3 = [0, 1.632, -0.2], ring = (y: number, z: number, w: number, d: number, e = 2.1): Ring => ({ c: [0, C[1] + y, C[2] + z], r: [w, d], a: [1, 0, 0], b: [0, -0.1, 0.995], e });
  g.use(VM.skin);
  if (!far) limb(g, [[0, 1.48, -0.15, 0.054, 0.056], [0, 1.555, -0.188, 0.052, 0.055]], near ? 9 : 5, [1, 0, 0], 2, [near, near]);
  pod(g, near ? [ring(-0.121, -0.058, 0.001, 0.001), ring(-0.117, -0.058, 0.018, 0.021), ring(-0.103, -0.042, 0.034, 0.047), ring(-0.078, -0.024, 0.049, 0.067, 1.9), ring(-0.045, -0.01, 0.06, 0.083, 1.95), ring(-0.01, -0.002, 0.069, 0.09), ring(0.03, 0.004, 0.073, 0.094), ring(0.06, 0.006, 0.001, 0.001)] : [ring(-0.118, -0.05, 0.001, 0.001), ring(-0.09, -0.03, 0.042, 0.057), ring(0, 0, 0.069, 0.092), ring(0.06, 0.006, 0.001, 0.001)], near ? 13 : far ? 4 : 7);
  if (near) {
    // nose, ears, hair at the nape, wrap-round glasses, mouth, chin strap
    pod(g, [ring(-0.05, -0.084, 0.001, 0.001), ring(-0.046, -0.095, 0.0135, 0.0125), ring(-0.03, -0.094, 0.011, 0.0105), ring(0.0, -0.084, 0.007, 0.007), ring(0.006, -0.082, 0.001, 0.001)], 7);
    for (const s of [1, -1]) pod(g, [ring(-0.036, 0.014, 0.001, 0.001), ring(-0.03, 0.014, 0.006, 0.01), ring(-0.004, 0.018, 0.008, 0.017), ring(0.02, 0.018, 0.001, 0.001)].map((q) => ({ ...q, c: [q.c[0] + 0.072 * s, q.c[1], q.c[2]] as V3 })), 5);
    g.use(VM.gap);
    pod(g, [ring(-0.075, 0.05, 0.001, 0.001), ring(-0.058, 0.05, 0.05, 0.036), ring(0, 0.04, 0.0685, 0.06), ring(0.04, 0.04, 0.001, 0.001)], 9);
    const front = (t: number, y: number, r: number): V3 => [Math.sin(t) * 0.076 * r, C[1] + y, C[2] - 0.002 - Math.cos(t) * 0.0985 * r];
    const N = 10, low = (t: number) => -0.019 * Math.min(1, Math.abs(t) * 4 + 0.35) + 0.012 * Math.max(0, Math.abs(t) - 0.55);
    g.use(VM.gloss);
    for (let i = 0; i < N; i++) { const p = mix(-1.0, 1.0, i / N), q = mix(-1.0, 1.0, (i + 1) / N); g.quad(front(p, 0.013, 1.045), front(q, 0.013, 1.045), front(q, low(q), 1.05), front(p, low(p), 1.05)); }
    g.use(VM.trim);
    for (const s of [1, -1]) { const p = front(1.0 * s, 0.008, 1.03), q: V3 = [0.076 * s, C[1] + 0.006, C[2] + 0.01]; const u: V3 = [0, 0.004, 0]; g.quad2(v3.sub(p, u), v3.add(p, u), v3.add(q, u), v3.sub(q, u)); }
    g.use(VM.red2);
    for (const [a, b] of [[-0.22, 0], [0, 0.22]] as const) { const M0 = (t: number, y: number): V3 => [Math.sin(t) * 0.052 * 1.03, C[1] - 0.0755 + y, C[2] - 0.0225 - Math.cos(t) * 0.0715]; g.quad(M0(a, 0.003), M0(b, 0.0035), M0(b, -0.0025), M0(a, -0.001)); }
    g.use(VM.trim);
    for (const s of [1, -1]) g.tube([[0.074 * s, C[1] + 0.045, C[2] + 0.02], [0.063 * s, C[1] - 0.045, C[2] - 0.005], [0.03 * s, C[1] - 0.115, C[2] - 0.035], [0, C[1] - 0.125, C[2] - 0.045]], 0.004, 3, false);
    // zip, and reflective piping across the shoulders
    g.use(VM.gap);
    const zip: V3[] = [[0, 1.515, -0.241], [0, 1.45, -0.213], [0, 1.4, -0.187], [0, 1.31, -0.103], [0, 1.2, 0.0]];
    for (let i = 0; i + 1 < zip.length; i++) { const p = zip[i]!, q = zip[i + 1]!; g.quad([-0.004, p[1], p[2]], [0.004, p[1], p[2]], [0.004, q[1], q[2]], [-0.004, q[1], q[2]]); }
  }
  // helmet with vents along its length
  const hr = (y: number, z: number, w: number, d: number): Ring => ring(y, z, w, d, 2.25);
  const H = near ? [hr(0.034, 0.012, 0.074, 0.1), hr(0.028, 0.012, 0.087, 0.12), hr(0.05, 0.012, 0.093, 0.128), hr(0.085, 0.012, 0.088, 0.122), hr(0.115, 0.014, 0.073, 0.102), hr(0.137, 0.016, 0.046, 0.068), hr(0.1471, 0.018, 0.001, 0.001)] : far ? [hr(0.028, 0.012, 0.09, 0.124), hr(0.095, 0.012, 0.084, 0.118), hr(0.15, 0.018, 0.001, 0.001)] : [hr(0.028, 0.012, 0.086, 0.118), hr(0.07, 0.012, 0.092, 0.128), hr(0.12, 0.014, 0.07, 0.1), hr(0.147, 0.018, 0.001, 0.001)];
  g.use(VM.white); pod(g, H, near ? 20 : far ? 4 : 9, near ? (i, j) => (j === 0 || ((j === 3 || j === 4) && [2, 4, 6, 8, 12, 14, 16, 18].includes(i)) ? VM.gap : VM.white) : undefined);
  // roll-top bag following the back
  const bag = new Geo().use(VM.charcoal);
  if (near) {
    const b = (y: number, w: number, d: number, z = 0): Ring => ({ c: [0, y, z], r: [w, d], a: [1, 0, 0], b: [0, 0, 1], e: 3.4 });
    pod(bag, [b(-0.215, 0.001, 0.001), b(-0.21, 0.11, 0.05), b(-0.175, 0.142, 0.072), b(0, 0.146, 0.078), b(0.14, 0.142, 0.066), b(0.19, 0.138, 0.036, -0.01), b(0.225, 0.137, 0.03, -0.012), b(0.255, 0.13, 0.022, -0.012), b(0.258, 0.001, 0.001, -0.012)], 10);
    bag.box(0, -0.085, 0.0755, 0.2, 0.17, 0.02, 'z');
    bag.use(VM.silver).box(0, 0.045, 0.0795, 0.23, 0.014, 0.004, 'z');
  } else if (far) bag.box(0, 0.01, 0, 0.26, 0.42, 0.11, 'zy');
  else bag.bevelBox(0, 0.01, 0, 0.28, 0.44, 0.14, 0.05);
  g.append(bag, m4.mul(m4.translate(0, 1.32, 0.178), m4.rotX(-0.66)));
  if (near) { g.use(VM.trim); for (const s of [1, -1]) g.tube([[0.1 * s, 1.475, -0.02], [0.112 * s, 1.487, -0.105], [0.125 * s, 1.41, -0.19], [0.14 * s, 1.27, -0.1], [0.15 * s, 1.15, 0.07]], 0.01, 4, false); }
}

/** Rounded ends close in a ring a millimetre wide: pull each into one point and drop the slivers this leaves. */
export function tips(g: Geo): void {
  const P = g.pos, first = new Map<string, number>(), at = (i: number): V3 => [P[i * 3]!, P[i * 3 + 1]!, P[i * 3 + 2]!];
  const to = Array.from(g.mat, (_, i) => { const k = `${at(i).join()},${g.part[i]}`, o = first.get(k); if (o === undefined) first.set(k, i); return o ?? i; });
  const root = (i: number): number => { while (to[i] !== i) i = to[i]!; return i; };
  for (let t = 0; t < g.idx.length; t++) { const i = g.idx[t]!, j = g.idx[t % 3 < 2 ? t + 1 : t - 2]!, a = root(i), b = root(j); if (a !== b && v3.len(v3.sub(at(i), at(j))) < 0.0021) to[a] = b; }
  const sum = new Map<number, [V3, number]>();
  for (const i of first.values()) { const r = root(i), s = sum.get(r) ?? [[0, 0, 0], 0]; sum.set(r, [v3.add(s[0], at(i)), s[1] + 1]); }
  to.forEach((_, i) => { const [s, n] = sum.get(root(i))!; if (n > 1) for (let k = 0; k < 3; k++) P[i * 3 + k] = s[k]! / n; });
  g.idx = g.idx.filter((_, t) => { const [a, b, c] = [0, 1, 2].map((k) => root(g.idx[t - (t % 3) + k]!)); return a !== b && b !== c && c !== a; });
}

export function cyclist(lod: number): Geo {
  const g = new Geo();
  bike(g, lod); rider(g, lod); if (lod < 2) tips(g);
  lights(g, lod);
  return g;
}
export const cyclistLods = () => [0, 1, 2].map(cyclist);
/** The bike of a police officer, without them: a black bag on the rack with the plain word on both sides. */
export function patrolBike(lod: number): Geo {
  const g = bicycle(lod), x = 0.088, y0 = 0.752, y1 = 0.9, z0 = 0.4, z1 = 0.7; g.use(VM.trim);
  if (lod) g.box(0, (y0 + y1) / 2, (z0 + z1) / 2, 2 * x, y1 - y0, z1 - z0, lod > 1 ? 'yY' : 'Y'); else pod(g, ([[z0, 0.05, 0.03], [z0 + 0.012, 0.078, 0.064], [z0 + 0.05, x, 0.074], [z1 - 0.05, x, 0.074], [z1 - 0.012, 0.078, 0.064], [z1, 0.05, 0.03]] as const).flatMap(([z, w, h], i, l) => { const q: Ring = { c: [0, (y0 + y1) / 2, z], r: [w, h], e: 5 }, end: Ring = { ...q, r: [0.001, 0.001] }; return i === 0 ? [end, q] : i === l.length - 1 ? [q, end] : [q]; }), 16);
  if (lod < 2) for (const s of [1, -1]) text(g.use(VM.white), 'POLICE', [(x + 0.005) * s, (y0 + y1) / 2, (z0 + z1) / 2], [0, 0, -s], [0, 1, 0], 0.052, 0.18);
  return g;
}
/** The bike without its rider. */
export function bicycle(lod: number): Geo {
  const g = new Geo();
  bike(g, lod, true); if (lod < 2) tips(g);
  lights(g, lod, DROP);
  return g;
}
