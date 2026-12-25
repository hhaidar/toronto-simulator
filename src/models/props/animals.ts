/** Birds and a dog. Skins are lofted along the spine; wings are separate parts so they can be moved. */
import { m4, v3, type V2, type V3 } from '../../core/geo.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;

/** Cross-section on the spine: height, position along z, half width, half height, sideways offset, lean of its top towards -X (radians). */
type Ring = [y: number, z: number, rx: number, ry: number, x?: number, lean?: number];
/** Elliptical rings joined into one smooth skin, given tail to head. `mat(ring, turn)` colours it, turn 0..1 starting at the right going over the top. */
function skin(k: Kit, all: Ring[], segs: number, mat: (i: number, a: number) => number): void {
  const keep = k.pick(1, 2, 3), ids = all.map((_, i) => i).filter((i) => i % keep === 0 || i === all.length - 1), R = ids.map((i) => all[i]!), n = k.pick(segs, Math.max(5, Math.ceil(segs * 0.6)), 4);
  const rows = R.map((r, i) => {
    const a = R[Math.max(0, i - 1)]!, b = R[Math.min(R.length - 1, i + 1)]!, ty = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(ty, tz) || 1, ny = -tz / l, nz = ty / l; // up vector of the section
    const L = r[5] ?? 0, cl = Math.cos(L), sl = Math.sin(L); return Array.from({ length: n }, (_, j): V3 => { const t = (j / n) * TAU, p = Math.cos(t) * r[2], q = Math.sin(t) * r[3], c = p * cl - q * sl, s = p * sl + q * cl; return [(r[4] ?? 0) + c, r[0] + ny * s, r[1] + nz * s]; });
  });
  k.g.loft(rows, { closed: true, flip: true, mat: (i, j) => mat(ids[Math.min(j + 1, ids.length - 1)]!, (i + 0.5) / n) });
}

interface Bird {
  body: Ring[]; coat: (i: number, a: number) => number;
  /** Folded wing: rings from shoulder to tip on the right side, and its colours. */ wing: Ring[]; wingMat: (i: number, a: number) => number; shoulder: V3;
  tail: { y: number; z: number; len: number; w: number; drop: number; mat: number; tip: number };
  hip: V3; foot: [x: number, z: number]; toe: number; legMat: number; legR: number;
  bill: { at: V3; to: V3; r: number; mat: number; mark?: number }; eye: { at: V3; r: number; mat: number };
}
function bird(k: Kit, b: Bird): void {
  skin(k, b.body, 8, b.coat);
  // tail fan, seen from both sides
  const t = b.tail; k.mat(t.mat); const ty = t.y - t.drop, e = 0.003, tail = (o: number, s: 1 | -1): void => { const p: V3[] = [[-t.w * 0.45, t.y + o, t.z], [t.w * 0.45, t.y + o, t.z], [t.w, ty + o, t.z + t.len * 0.94], [0, ty + o, t.z + t.len], [-t.w, ty + o, t.z + t.len * 0.94]]; const ix = p.map((q) => k.g.v(q, [0, s, 0.15], q[0], q[2])); for (const [i, j] of [[4, 3], [3, 2], [2, 1]] as const) if (s > 0) k.g.tri(ix[0]!, ix[i]!, ix[j]!); else k.g.tri(ix[0]!, ix[j]!, ix[i]!); };
  tail(e, 1); tail(-e, -1); if (k.near && t.tip !== t.mat) { k.mat(t.tip); for (const [o, s] of [[e + 0.0025, 1], [-e - 0.0025, -1]] as const) { const z0 = t.z + t.len * 0.72, w = t.w * 0.86, y0 = t.y - t.drop * 0.72, q: [V3, V3, V3, V3] = [[-w, y0 + o, z0], [-t.w, ty + o, t.z + t.len * 0.92], [t.w, ty + o, t.z + t.len * 0.92], [w, y0 + o, z0]]; if (s > 0) k.g.quad(...q); else k.g.quad(q[3], q[2], q[1], q[0]); } }
  // folded wings: left is part 1, right is part 2
  if (k.mid) for (const s of [-1, 1]) { k.g.beginPart({ kind: 'rigid', pivot: [s * b.shoulder[0], b.shoulder[1], b.shoulder[2]] }); skin(k, b.wing.map(([y, z, rx, ry, x, l]): Ring => [y, z, rx, ry, s * (x ?? 0), s * (l ?? 0)]), 5, (i, a) => b.wingMat(i, s > 0 ? a : (1.5 - a) % 1)); k.g.endPart(); }
  if (!k.mid) return;
  for (const s of [-1, 1]) {
    k.mat(b.legMat); const f: V3 = [s * b.foot[0], b.legR + 0.002, b.foot[1]], knee: V3 = [s * (b.hip[0] + b.foot[0]) * 0.5, b.hip[1] * 0.52, (b.hip[2] + b.foot[1]) / 2 + b.toe * 0.25];
    k.g.tube(k.near ? [[s * b.hip[0], b.hip[1], b.hip[2]], knee, f] : [[s * b.hip[0], b.hip[1], b.hip[2]], f], b.legR, 3, false);
    if (k.near) for (const [a, l] of [[-0.5, 1], [0, 1.15], [0.5, 1], [Math.PI, 0.5]] as V2[]) k.g.tube([f, [f[0] + Math.sin(a) * b.toe * l, b.legR * 0.8, f[2] - Math.cos(a) * b.toe * l]], (q) => b.legR * (0.9 - 0.5 * q), 3, false);
    if (k.near) k.mat(b.eye.mat).ball([s * b.eye.at[0], b.eye.at[1], b.eye.at[2]], b.eye.r, 5, 3);
  }
  const B = b.bill, d = (q: number): V3 => v3.lerp(B.at, B.to, q); k.mat(B.mat); k.g.tube([d(0), d(0.62), d(1)], (q) => B.r * (q > 0.9 ? 0.18 : q > 0.5 ? 0.8 : 1), k.pick(5, 3, 3), false); if (B.mark !== undefined && k.near) k.mat(B.mark).g.tube([d(0.68), d(0.8)], B.r * 0.86, 5, false);
}

export const pigeon: PropSpec = {
  lodDist: [9, 26], maxDist: 90, solid: 0,
  build: (k) => bird(k, {
    body: [[0.093, 0.105, 0.012, 0.009], [0.098, 0.085, 0.026, 0.02], [0.107, 0.05, 0.043, 0.037], [0.115, 0.01, 0.053, 0.049], [0.123, -0.03, 0.054, 0.055], [0.138, -0.062, 0.046, 0.052], [0.162, -0.082, 0.032, 0.038], [0.187, -0.088, 0.022, 0.025], [0.205, -0.09, 0.0195, 0.021], [0.221, -0.098, 0.0195, 0.0195], [0.227, -0.112, 0.016, 0.0165], [0.2235, -0.126, 0.001, 0.001]],
    coat: (i, a) => (i <= 5 ? (a > 0.5 ? P.featherPale : P.featherGrey) : i === 6 ? P.featherPurple : i <= 8 ? P.featherNeck : P.featherSlate),
    wing: [[0.141, -0.066, 0.001, 0.001, 0.036, 0.5], [0.139, -0.04, 0.011, 0.031, 0.044, 0.5], [0.131, 0.0, 0.0135, 0.039, 0.046, 0.5], [0.121, 0.036, 0.012, 0.035, 0.041, 0.48], [0.1175, 0.05, 0.0115, 0.032, 0.038, 0.46], [0.112, 0.074, 0.01, 0.0245, 0.032, 0.42], [0.109, 0.088, 0.009, 0.02, 0.028, 0.38], [0.1, 0.135, 0.002, 0.005, 0.013, 0.2]], wingMat: (i) => (i === 4 || i >= 6 ? P.featherSlate : P.featherPale), shoulder: [0.038, 0.142, -0.05],
    tail: { y: 0.096, z: 0.085, len: 0.1, w: 0.03, drop: 0.022, mat: P.featherGrey, tip: P.featherSlate }, hip: [0.02, 0.08, 0.0], foot: [0.022, -0.012], toe: 0.028, legMat: P.birdLeg, legR: 0.0038,
    bill: { at: [0, 0.2225, -0.12], to: [0, 0.213, -0.146], r: 0.0052, mat: P.featherSlate }, eye: { at: [0.0158, 0.2275, -0.106], r: 0.0036, mat: P.orange },
  }),
};

const GULL: Bird = {
  body: [[0.155, 0.15, 0.014, 0.011], [0.16, 0.12, 0.034, 0.026], [0.168, 0.075, 0.056, 0.047], [0.176, 0.02, 0.069, 0.063], [0.185, -0.04, 0.07, 0.071], [0.203, -0.09, 0.059, 0.066], [0.237, -0.122, 0.041, 0.047], [0.273, -0.134, 0.03, 0.032], [0.3, -0.139, 0.0285, 0.029], [0.321, -0.153, 0.0285, 0.0275], [0.325, -0.174, 0.0235, 0.022], [0.3185, -0.194, 0.001, 0.001]],
  coat: (i, a) => (i <= 4 && a > 0.12 && a < 0.38 ? P.gullWing : P.gullWhite),
  wing: [[0.216, -0.094, 0.001, 0.001, 0.046, 0.5], [0.21, -0.06, 0.013, 0.035, 0.058, 0.5], [0.199, 0.0, 0.017, 0.046, 0.062, 0.5], [0.186, 0.06, 0.0145, 0.039, 0.054, 0.48], [0.173, 0.12, 0.011, 0.025, 0.04, 0.4], [0.166, 0.175, 0.008, 0.014, 0.026, 0.3], [0.162, 0.228, 0.001, 0.002, 0.01, 0.1]], wingMat: (i) => (i >= 5 ? P.featherSlate : P.gullWing), shoulder: [0.05, 0.215, -0.075],
  tail: { y: 0.162, z: 0.125, len: 0.095, w: 0.036, drop: 0.012, mat: P.gullWhite, tip: P.gullWhite }, hip: [0.027, 0.125, 0.0], foot: [0.03, -0.018], toe: 0.036, legMat: P.yellow, legR: 0.0047,
  bill: { at: [0, 0.3185, -0.184], to: [0, 0.306, -0.232], r: 0.0078, mat: P.yellow, mark: P.featherSlate }, eye: { at: [0.0232, 0.3265, -0.167], r: 0.0042, mat: P.featherSlate },
};
/** Ring-billed gull, standing with wings folded. */
export const gull: PropSpec = { lodDist: [11, 32], maxDist: 130, solid: 0, build: (k) => bird(k, GULL) };

/** The same gull gliding towards -Z, body axis on the origin, 1.2 m span; parts[0] is the left (-X) wing, parts[1] the right, both hinged at the shoulder. */
export const gull_flying: PropSpec = {
  lodDist: [25, 80], maxDist: 420, solid: 0,
  build(k) {
    skin(k, [[0.0, 0.155, 0.012, 0.01], [0.002, 0.12, 0.031, 0.024], [0.0, 0.07, 0.048, 0.04], [0.0, 0.01, 0.057, 0.052], [0.002, -0.05, 0.057, 0.053], [0.008, -0.1, 0.045, 0.045], [0.018, -0.14, 0.033, 0.034], [0.025, -0.172, 0.029, 0.029], [0.023, -0.2, 0.022, 0.021], [0.017, -0.219, 0.001, 0.001]], 8, (i, a) => (i <= 5 && a > 0.12 && a < 0.38 ? P.gullWing : P.gullWhite));
    k.mat(P.yellow).g.tube([[0, 0.017, -0.214], [0, 0.006, -0.258]], (t) => 0.0085 - 0.006 * t, 4, false); k.mat(P.gullWhite).g.quad2([-0.022, 0.002, 0.13], [-0.062, 0.0, 0.235], [0.062, 0.0, 0.235], [0.022, 0.002, 0.13]);
    // span stations: distance out, leading edge z, trailing edge z, height
    const S = [[0.03, -0.085, 0.07, 0.028], [0.16, -0.125, 0.045, 0.062], [0.29, -0.15, 0.03, 0.078], [0.42, -0.11, 0.045, 0.066], [0.53, -0.05, 0.062, 0.045], [0.62, 0.035, 0.07, 0.022]] as const, use = S.filter((_, i) => k.mid || i % 2 === 0 || i === 5);
    for (const s of [-1, 1]) {
      k.g.beginPart({ kind: 'rigid', pivot: [s * 0.03, 0.03, -0.02] });
      for (let i = 0; i < use.length - 1; i++) { const [a, b] = [use[i]!, use[i + 1]!], tip = a[0] > 0.4, q = (p: readonly number[], t: number, o: number): V3 => [s * p[0]!, p[3]! + o + 0.018 * Math.sin(t * 2.4) * (1 - p[0]! / 0.7), p[1]! + (p[2]! - p[1]!) * t]; for (const [t0, t1] of (k.near ? [[0, 0.45], [0.45, 1]] : [[0, 1]]) as V2[]) for (const up of [1, -1]) { k.mat(up < 0 ? (tip ? P.featherSlate : P.gullWhite) : tip ? P.featherSlate : P.gullWing); const o = up * 0.004, c: [V3, V3, V3, V3] = [q(a, t1, o), q(b, t1, o), q(b, t0, o), q(a, t0, o)]; if (up * s > 0) k.g.quad(...c); else k.g.quad(c[3], c[2], c[1], c[0]); } }
      k.g.endPart();
    }
  },
};

/** Golden-brown medium dog with a red collar. */
export const dog: PropSpec = {
  lodDist: [14, 40], maxDist: 170, solid: 0.35,
  build(k) {
    const pale = (a: number): boolean => a > 0.6 && a < 0.9, C = (i: number, a: number): number => (i >= 3 && i <= 9 && pale(a) ? P.furPale : P.fur);
    skin(k, [[0.47, 0.335, 0.035, 0.05], [0.468, 0.3, 0.083, 0.092], [0.462, 0.22, 0.1, 0.108], [0.462, 0.13, 0.094, 0.1], [0.452, 0.03, 0.103, 0.118], [0.442, -0.07, 0.113, 0.136], [0.44, -0.16, 0.114, 0.146], [0.46, -0.235, 0.098, 0.136], [0.515, -0.287, 0.076, 0.103], [0.575, -0.32, 0.064, 0.082], [0.63, -0.352, 0.061, 0.071], [0.668, -0.392, 0.066, 0.065], [0.678, -0.432, 0.066, 0.06], [0.668, -0.47, 0.054, 0.05], [0.65, -0.5, 0.038, 0.037], [0.638, -0.54, 0.032, 0.031], [0.633, -0.578, 0.026, 0.025], [0.635, -0.595, 0.001, 0.001]], 10, C);
    // legs with shoulder and thigh mass
    const leg = (s: number, p: V3[], r: number[]): void => { k.mat(P.fur).g.tube(k.lod === 2 ? [p[0]!, p.at(-1)!] : p.filter((_, i) => k.near || i % 2 === 0 || i === p.length - 1).map(([x, y, z]): V3 => [x * s, y, z]), k.lod === 2 ? 0.03 : (t) => { const f = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(f)); return r[i]! + (r[i + 1]! - r[i]!) * (f - i); }, k.pick(7, 4, 3), false); };
    const front: V3[] = [[0.04, 0.505, -0.2], [0.064, 0.42, -0.2], [0.076, 0.33, -0.185], [0.077, 0.25, -0.178], [0.075, 0.15, -0.187], [0.074, 0.055, -0.195], [0.074, 0.022, -0.21]], hind: V3[] = [[0.035, 0.51, 0.225], [0.06, 0.44, 0.222], [0.078, 0.36, 0.2], [0.084, 0.27, 0.185], [0.08, 0.2, 0.25], [0.077, 0.15, 0.292], [0.075, 0.055, 0.272], [0.075, 0.022, 0.258]];
    for (const s of [-1, 1]) {
      const m = (p: V3[]): V3[] => (k.lod === 2 ? p.map(([x, y, z]): V3 => [x * s, y, z]) : p); leg(s, m(front), [0.045, 0.06, 0.054, 0.036, 0.026, 0.024, 0.026]); leg(s, m(hind), [0.05, 0.07, 0.08, 0.058, 0.036, 0.024, 0.023, 0.026]); if (!k.mid) continue;
      k.mat(P.furPale).ball([s * 0.074, 0.02, -0.226], [0.031, 0.02, 0.043], 7, 5).ball([s * 0.075, 0.02, 0.243], [0.031, 0.02, 0.043], 7, 5);
      // ear: soft flap hanging beside the skull
      k.mat(P.furDark); skin(k, [[0.722, -0.388, 0.006, 0.008, s * 0.05], [0.712, -0.386, 0.013, 0.03, s * 0.066], [0.682, -0.378, 0.013, 0.036, s * 0.078], [0.645, -0.38, 0.011, 0.031, s * 0.081], [0.615, -0.386, 0.005, 0.013, s * 0.079]].map((r) => r as Ring), 7, () => P.furDark);
      if (k.near) k.mat(P.featherSlate).ball([s * 0.043, 0.69, -0.472], 0.0098, 7, 5);
    }
    if (k.mid) { k.mat(P.featherSlate).ball([0, 0.648, -0.592], [0.017, 0.013, 0.012], 8, 6); skin(k, [[0.53, -0.295, 0.077, 0.104], [0.545, -0.303, 0.0755, 0.101], [0.56, -0.312, 0.073, 0.0965]], 12, () => P.red); if (k.near) k.mat(P.stainless).cyl([0, 0.478, -0.39], [0, 0.478, -0.395], 0.015, 0.015, 9); }
    k.mat(P.fur); const tail: Ring[] = [[0.5, 0.315, 0.026, 0.026], [0.525, 0.37, 0.026, 0.028], [0.565, 0.42, 0.027, 0.034], [0.615, 0.458, 0.025, 0.036], [0.665, 0.478, 0.018, 0.027], [0.7, 0.482, 0.005, 0.007]]; k.g.tube(k.path(5, (t): V3 => { const f = t * 5, i = Math.min(4, Math.floor(f)), a = tail[i]!, b = tail[i + 1]!; return [0, a[0] + (b[0] - a[0]) * (f - i), a[1] + (b[1] - a[1]) * (f - i)]; }), (t) => (t > 0.97 ? 0.006 : 0.024 + 0.012 * Math.sin(t * 3)), k.pick(7, 5, 3), false);
  },
};
