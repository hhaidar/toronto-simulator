/** Shaping whole poses: averages, personal posture, sitting down, choosing the stretch of a recording that becomes a loop. */
import { N, NODES, type Pose, clonePose, joints } from './rig.ts';
import { type Body, type FootPlan, type Side, SIDES, applyFeet, centre, contacts, cutLoop, footDelta, lowest, readFoot, windows } from './motion.ts';
import { type Q4, type V3, add, mul, qaxis, qinv, qmean, qmul, qrot } from './math.ts';

export interface Loop { poses: Pose[]; start: number; gap: number; energy: number }
/** Picks one of the best windows at random and closes it into a loop; undefined if no stretch passes `ok`. */
export function window(src: Pose[], frames: number, lively: number, rand: () => number, fade = 24, ok?: boolean[]): Loop | undefined {
  const n = src.length - 1, all = windows(src, Math.min(frames, n), lively, fade, ok), c: typeof all = [];
  // the best few that are really different moments of the take
  for (const w of all) { if (c.length === 5 || w.score > all[0]!.score + 0.3) break; if (c.every((q) => Math.min(Math.abs(q.start - w.start), n - Math.abs(q.start - w.start)) > 24)) c.push(w); }
  const w = c[Math.floor(rand() * c.length)];
  return w && { poses: cutLoop(src, w.start, frames, fade), start: w.start, gap: w.gap, energy: w.energy };
}

export const averagePose = (ps: Pose[]): Pose => ({ root: mul(ps.reduce((a, p) => add(a, p.root), [0, 0, 0] as V3), 1 / ps.length), rot: ps[0]!.rot.map((_, i) => qmean(ps.map((p) => p.rot[i]!))) });

/** Small personal differences: torso lean, chin height and how far the arms hang from the body. Rotates whole chains in world space. */
export function stance(p: Pose, lean: number, chin: number, arms: number): Pose {
  const o = clonePose(p), up = ['spine', 'spine1', 'spine2'], turn = (names: string[], q: Q4) => { for (const n of names) o.rot[N[n]!] = qmul(q, o.rot[N[n]!]!); };
  const face = Math.atan2(-qrot(p.rot[0]!, [0, 0, -1])[0], -qrot(p.rot[0]!, [0, 0, -1])[2]) || 0, X = qrot(qaxis([0, 1, 0], 0 * face), [1, 0, 0]);
  const upper = NODES.slice(2).map((n) => n.name).filter((n) => !/^(thigh|calf|foot|toe)/.test(n));
  up.forEach((_, i) => turn(upper.filter((n) => !up.slice(0, i).includes(n)), qaxis(X, -lean / 3)));
  turn(['neck', 'head', 'jaw'], qaxis(X, lean * 0.7 + chin * 0.5)); turn(['head', 'jaw'], qaxis(X, chin * 0.5));
  for (const [s, a] of [['L', -1], ['R', 1]] as const) turn(NODES.map((n) => n.name).filter((n) => new RegExp(`^(upperArm|forearm|hand|thumb|thumbTip|index|indexTip|fingers|fingersTip)${s}$`).test(n)), qaxis([0, 0, 1], a * arms));
  return o;
}

export function fromAxes(x: V3, y: V3, z: V3): Q4 {
  const m = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]] as const, t = m[0] + m[4] + m[8];
  if (t > 0) { const k = Math.sqrt(t + 1) * 2; return [(m[7] - m[5]) / k, (m[2] - m[6]) / k, (m[3] - m[1]) / k, k / 4]; }
  if (m[0] > m[4] && m[0] > m[8]) { const k = Math.sqrt(1 + m[0] - m[4] - m[8]) * 2; return [k / 4, (m[1] + m[3]) / k, (m[2] + m[6]) / k, (m[7] - m[5]) / k]; }
  if (m[4] > m[8]) { const k = Math.sqrt(1 + m[4] - m[0] - m[8]) * 2; return [(m[1] + m[3]) / k, k / 4, (m[5] + m[7]) / k, (m[2] - m[6]) / k]; }
  const k = Math.sqrt(1 + m[8] - m[0] - m[4]) * 2; return [(m[2] + m[6]) / k, (m[5] + m[7]) / k, k / 4, (m[3] - m[1]) / k];
}

/**
 * Height of the seat that carries a body, in the space of its skinned points `q`: 200 cm² of what is seen from below within `radius` of the hips
 * press 13 mm or more into it. The edge of a hanging coat or skirt is too narrow from there to count.
 */
export function restsOn(q: ArrayLike<number>, tris: ArrayLike<number>, hips: V3, radius: number): number {
  const S = 0.01, R = Math.ceil(radius / S), W = 2 * R, low = new Float64Array(W * W).fill(Infinity);
  for (let t = 0; t < tris.length; t += 3) {
    const c = [0, 1, 2].map((k) => { const i = tris[t + k]! * 3; return [(q[i]! - hips[0]) / S + R, q[i + 1]!, (q[i + 2]! - hips[2]) / S + R] as V3; }) as [V3, V3, V3], [A, B, C] = c, D = (B[0] - A[0]) * (C[2] - A[2]) - (C[0] - A[0]) * (B[2] - A[2]);
    if (Math.abs(D) < 1e-9 || Math.min(A[1], B[1], C[1]) > hips[1]) continue;
    const from = (k: 0 | 2) => Math.max(0, Math.floor(Math.min(A[k], B[k], C[k]))), to = (k: 0 | 2) => Math.min(W, Math.ceil(Math.max(A[k], B[k], C[k])));
    for (let z = from(2); z < to(2); z++) for (let x = from(0); x < to(0); x++) {
      const u = x + 0.5 - A[0], w = z + 0.5 - A[2], b = (u * (C[2] - A[2]) - (C[0] - A[0]) * w) / D, g = ((B[0] - A[0]) * w - u * (B[2] - A[2])) / D; if (b < 0 || g < 0 || b + g > 1) continue;
      const y = A[1] + (B[1] - A[1]) * b + (C[1] - A[1]) * g, i = z * W + x; if (y < low[i]!) low[i] = y;
    }
  }
  return [...low].filter((_, i) => Math.hypot((i % W) + 0.5 - R, Math.floor(i / W) + 0.5 - R) < radius / S).sort((a, b) => a - b)[200]! + 0.013;
}

/**
 * Sets the hips on a seat of the given height, over the origin, and the feet on the ground, unless they would have to go down further than `stretch`: then they dangle.
 * Unusually long or short legs press on the seat in another way once the feet stand on the ground: `looks` says how often that is measured again.
 */
export function sitDown(body: Body, src: Pose[], seat: (p: Pose) => number, height: number, stretch = 0.075, looks = 0, by = 0): Pose[] {
  const again = (out: Pose[]): Pose[] => { const off = looks ? seat(averagePose(out)) - height : 0; return Math.abs(off) < 0.001 ? out : sitDown(body, src, seat, height, stretch, looks - 1, by + off); };
  const mean = averagePose(src), low = seat(mean) + by, poses = centre(src).map((p): Pose => ({ root: [p.root[0], p.root[1] + height - low, p.root[2]], rot: p.rot }));
  const js = poses.map((p) => joints(body.rig, p)), plans = {} as Record<Side, FootPlan>; let reach = true;
  for (const s of SIDES) {
    const f = poses.map((p, i) => readFoot(body, p, js[i]!, s)), avg = (g: (q: (typeof f)[number]) => number) => f.reduce((a, q) => a + g(q), 0) / f.length;
    const yaw = avg((q) => q.yaw), pitch0 = avg((q) => q.pitch), pitch = Math.abs(pitch0) < 0.14 ? 0 : pitch0, foot = footDelta(body, s, yaw, pitch, 0), toe = footDelta(body, s, yaw, Math.max(0, pitch), 0);
    const a = f.reduce((q, x) => add(q, x.a), [0, 0, 0] as V3).map((v) => v / f.length) as V3, c = contacts(body, s, foot, toe), y = -c[lowest(c)]![1];
    if (a[1] - y > stretch) reach = false;
    const ankle: V3 = [a[0], y, a[2]];
    plans[s] = { ankle: poses.map(() => ankle), foot: poses.map(() => qmul(foot, body.rig.bindRot[N[`foot${s}`]!]!)), toe: poses.map(() => qmul(toe, body.rig.bindRot[N[`toe${s}`]!]!)) };
  }
  if (!reach) return again(poses.map((p) => {
    // short legs hang; the toes point down as far as the ground allows
    const o = clonePose(p), j = joints(body.rig, o), del = (n: string) => qmul(o.rot[N[n]!]!, qinv(body.rig.bindRot[N[n]!]!));
    for (const s of SIDES) for (let a = -0.4; ; a += 0.04) {
      const t = qaxis([1, 0, 0], a), c = contacts(body, s, qmul(t, del(`foot${s}`)), qmul(t, del(`toe${s}`)));
      if (a < 0 && j[N[`foot${s}`]!]![1] + c[lowest(c)]![1] < 0.004) continue;
      for (const b of ['foot', 'toe']) o.rot[N[b + s]!] = qmul(t, o.rot[N[b + s]!]!);
      break;
    }
    return o;
  }));
  return again(applyFeet(body, poses, plans, () => 0));
}
