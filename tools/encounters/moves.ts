/**
 * Movements that no recording of the library has: push-ups, getting down and up, showing the arms, waving, clapping overhead. A puppet with few strings
 * (hips, trunk, head, wrists, balls of the feet) goes from key to key, arms and legs follow by two-bone IK, so that hands and boots stay where they are.
 * Standing and walking are recordings of the library.
 */
import { type Q4, type V3, add, clamp, cross, dot, lerp3, len, mad, mul, norm, qaxis, qinv, qmul, qrot, slerp, sub } from '../people/math.ts';
import { type Body, type Side, SIDES, bakeGait, centre, footDelta, plantStanding, takePoses } from '../people/motion.ts';
import { N, NODES, type Pose, joints, toLocal } from '../people/rig.ts';
import { averagePose, fromAxes, stance, window } from '../people/shape.ts';
import { handTo, reach, setHand, shape } from '../people/venue.ts';
import { loadClip } from '../people/fbx.ts';
import { rng } from '../../src/core/geo.ts';
import type { Figure } from './body.ts';

/** wrist, direction of the fingers, direction of the palm, where the elbow points, 0 = flat hand, 1 = fist */ export interface Arm { p: V3; f: V3; n: V3; e: V3; g: number }
/** ball of the foot, heel up in radians, turned outwards in radians, where the knee points */ export interface Leg { b: V3; up: number; out: number; k: V3 }
/** `hip`: middle between the hip joints; angles are pitch (forward is positive), yaw (to his left), roll; `bend` of the chest against the hips, `head` in the world; `sh` raises and pulls forward the shoulders */
export interface Puppet { hip: V3; pel: V3; bend: V3; head: V3; sh: V3; L: Arm; R: Arm; l: Leg; r: Leg }
export interface Clip { name: string; loop: boolean; stride: number; fps: number; poses: Pose[]; /** turns of the hat's two bones in the world, per frame */ hat: [Q4, Q4][] }
const other = <T extends Arm | Leg>(a: T): T => Object.fromEntries(Object.entries(a).map(([k, v]) => [k, Array.isArray(v) ? [-v[0]!, v[1], v[2]] : v])) as unknown as T;
const flat = (v: unknown, to: number[] = []): number[] => { if (typeof v === 'number') to.push(v); else for (const x of Object.values(v as object)) flat(x, to); return to; };
const fill = <T>(like: T, a: number[], at = { i: 0 }): T => (typeof like === 'number' ? a[at.i++] : Array.isArray(like) ? like.map((x) => fill(x, a, at)) : Object.fromEntries(Object.entries(like as object).map(([k, x]) => [k, fill(x, a, at)]))) as T;
type Part = Partial<Omit<Puppet, 'L' | 'R' | 'l' | 'r'>> & { L?: Partial<Arm>; R?: Partial<Arm>; l?: Partial<Leg>; r?: Partial<Leg>; /** both sides, given for the right one */ arms?: Partial<Arm>; legs?: Partial<Leg> };
const change = (a: Puppet, c: Part): Puppet => {
  const o: Puppet = { ...a, ...(c.hip && { hip: c.hip }), ...(c.pel && { pel: c.pel }), ...(c.bend && { bend: c.bend }), ...(c.head && { head: c.head }), ...(c.sh && { sh: c.sh }) };
  o.R = { ...a.R, ...c.arms, ...c.R }; o.L = { ...a.L, ...other((c.arms ?? {}) as Arm), ...c.L }; o.r = { ...a.r, ...c.legs, ...c.r }; o.l = { ...a.l, ...other((c.legs ?? {}) as Leg), ...c.l }; return o;
};
/** Every string runs smoothly through its keys and never past them. */
function play(keys: [number, Puppet][], frames: number, loop = false): Puppet[] {
  const K = keys.map(([t, p]) => [t, flat(p)] as const), n = K.length, m = K[0]![1].length, slope = K.map(() => new Float64Array(m));
  for (let i = 0; i < n; i++) for (let c = 0; c < m; c++) {
    const a = i ? K[i - 1]! : loop ? K[n - 2]! : null, b = i < n - 1 ? K[i + 1]! : loop ? K[1]! : null; if (!a || !b) continue; const ha = i ? K[i]![0] - a[0] : K[n - 1]![0] - a[0], hb = i < n - 1 ? b[0] - K[i]![0] : b[0] - K[0]![0], da = (K[i]![1][c]! - a[1][c]!) / ha, db = (b[1][c]! - K[i]![1][c]!) / hb;
    slope[i]![c] = da * db <= 0 ? 0 : (3 * (ha + hb)) / ((2 * hb + ha) / da + (hb + 2 * ha) / db);
  }
  return Array.from({ length: frames }, (_, f) => { let i = 0; while (i < n - 2 && K[i + 1]![0] <= f) i++; const h = K[i + 1]![0] - K[i]![0], t = clamp((f - K[i]![0]) / h, 0, 1), t2 = t * t, t3 = t2 * t; return fill(keys[0]![1], Array.from({ length: m }, (_, c) => (2 * t3 - 3 * t2 + 1) * K[i]![1][c]! + (t3 - 2 * t2 + t) * h * slope[i]![c]! + (3 * t2 - 2 * t3) * K[i + 1]![1][c]! + (t3 - t2) * h * slope[i + 1]![c]!)); });
}

const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1], euler = ([p, y, r]: V3): Q4 => qmul(qmul(qaxis(Y, y), qaxis(X, -p)), qaxis(Z, r));
const frame = (a: V3, pole: V3): Q4 => { const y = norm(mad(pole, a, -dot(pole, a))); return fromAxes(a, y, cross(a, y)); };

export function pose(body: Body, u: Puppet): Pose {
  const rig = body.rig, B = rig.bindPos, at = (n: string) => N[n]!, p: Pose = { root: [0, 0, 0], rot: rig.bindRot.map((q) => [...q] as Q4) }, turn = (n: string, d: Q4) => { p.rot[at(n)] = qmul(d, rig.bindRot[at(n)]!); };
  const P = euler(u.pel), mid = mul(add(B[at('thighL')]!, B[at('thighR')]!), 0.5); for (const n of ['root', 'pelvis']) turn(n, P); p.root = sub(u.hip, qrot(P, sub(mid, B[at('root')]!)));
  const bent = (t: number) => qmul(P, euler(mul(u.bend, t))), chest = bent(1); turn('spine', bent(0.3)); turn('spine1', bent(0.68)); turn('spine2', chest);
  const H = euler(u.head); turn('neck', slerp(chest, H, 0.45)); turn('head', H); turn('jaw', H);
  for (const s of SIDES) {
    const a = u[s], o = s === 'L' ? -1 : 1; turn(`clavicle${s}`, qmul(chest, qmul(qaxis(Z, o * u.sh[0]), qaxis(Y, o * u.sh[1])))); for (const n of NODES) if (new RegExp(`^(upperArm|forearm|hand|thumb|thumbTip|index|indexTip|fingers|fingersTip)${s}$`).test(n.name)) turn(n.name, chest);
    reach(rig, p, s, a.p, a.e); const F = at(`forearm${s}`), h = handTo(rig, s, a.f, a.n), j = joints(rig, p), ax = norm(sub(j[at(`hand${s}`)]!, j[F]!));
    // most of the hand's roll happens in the forearm
    const rest = qmul(qmul(p.rot[F]!, qinv(rig.bindRot[F]!)), rig.bindRot[at(`hand${s}`)]!), d = qmul(h, qinv(rest)), w = dot([d[0], d[1], d[2]], ax); let roll = 2 * Math.atan2(w, d[3]); if (roll > Math.PI) roll -= 2 * Math.PI; if (roll < -Math.PI) roll += 2 * Math.PI; p.rot[F] = qmul(qaxis(ax, clamp(roll, -2.2, 2.2) * 0.62), p.rot[F]!);
    setHand(p, s, h); const g = a.g; shape(rig, p, s, { index: [0.12 + 1.3 * g], indexTip: [0.2 + 2.3 * g], fingers: [0.1 + 1.42 * g], fingersTip: [0.18 + 2.5 * g], thumb: [0.1 + 0.5 * g, 0.9 * g, 0.65 * g], thumbTip: [0.15 + 0.9 * g, 1.2 * g, 0.7 * g] });
    const l = u[s === 'L' ? 'l' : 'r'], yaw = -o * l.out, foot = footDelta(body, s, yaw, -l.up, 0), toe = footDelta(body, s, yaw, Math.min(0, -(l.up - 1.15)), 0), T = at(`thigh${s}`), C = at(`calf${s}`), A = at(`foot${s}`), hip = joints(rig, p)[T]!, ankle = add(l.b, qrot(foot, sub(B[A]!, body.soles[s].ball)));
    const l1 = len(sub(B[C]!, B[T]!)), l2 = len(sub(B[A]!, B[C]!)); let D = sub(ankle, hip), e = len(D); if (e > (l1 + l2) * 0.9995) { D = mul(D, ((l1 + l2) * 0.9995) / e); e = len(D); } const v = norm(D), k = norm(mad(l.k, v, -dot(l.k, v))), x = (e * e + l1 * l1 - l2 * l2) / (2 * e), K = add(hip, add(mul(v, x), mul(k, Math.sqrt(Math.max(0, l1 * l1 - x * x)))));
    const as = (n: string, from: V3, to: V3, a1: V3) => turn(n, qmul(frame(a1, k), qinv(frame(norm(sub(to, from)), [0, 0, -1])))); as(`thigh${s}`, B[T]!, B[C]!, norm(sub(K, hip))); as(`calf${s}`, B[C]!, B[A]!, norm(sub(add(hip, D), K))); turn(`foot${s}`, foot); turn(`toe${s}`, toe);
  }
  p.rot[at('phone')] = p.rot[at('handR')]!; return p;
}

/** The hat's end swings: two weights on strings, held off the head, over the whole clip; a loop runs three times so that it closes. */
function swing(f: Figure, poses: Pose[], loop: boolean): [Q4, Q4][] {
  const rig = f.body.rig, B = rig.bindPos[N.head!]!, l1 = len(sub(f.hat.end, f.hat.mid)), l2 = len(sub(f.hat.tip, f.hat.end)), d1 = norm(sub(f.hat.end, f.hat.mid)), d2 = norm(sub(f.hat.tip, f.hat.end)), n = poses.length, runs = loop ? 3 : 1, out: [Q4, Q4][] = [], between = (a: V3, b: V3): Q4 => { const c = cross(a, b), d = dot(a, b), l = Math.hypot(c[0], c[1], c[2], 1 + d) || 1; return [c[0] / l, c[1] / l, c[2] / l, (1 + d) / l]; };
  const head = poses.map((p) => { const h = joints(rig, p)[N.head!]!, q = qmul(p.rot[N.head!]!, qinv(rig.bindRot[N.head!]!)); return { q, at: (v: V3): V3 => add(h, qrot(q, sub(v, B))) }; });
  let a = head[0]!.at(f.hat.end), b = head[0]!.at(f.hat.tip), a0 = a, b0 = b; const S = 6, h = 1 / 30 / S;
  const off = (p: V3, q: Q4, c: V3, r: number): V3 => { const d = qrot(qinv(q), sub(p, c)), e = [f.skull.r[0] + r, f.skull.r[1] + r, f.skull.r[2] + r], k = Math.hypot(d[0] / e[0]!, d[1] / e[1]!, d[2] / e[2]!); return k < 1 ? add(c, qrot(q, mul(d, 1 / (k || 1)))) : p; };
  for (let r = -1; r < runs; r++) for (let i = 0; i < n; i++) { // the round before the first lets the hat come to rest in the first frame
    const A = head[r < 0 && !loop ? 0 : i]!, C = head[r < 0 && !loop ? 0 : i ? i - 1 : loop ? n - 1 : 0]!;
    for (let s = 1; s <= S; s++) {
      const t = s / S, q = slerp(C.q, A.q, t), top = lerp3(C.at(f.hat.mid), A.at(f.hat.mid), t), c = lerp3(C.at(f.skull.at), A.at(f.skull.at), t), fall: V3 = [0, -9.8 * h * h, 0], drag = 0.965, na = add(add(a, mul(sub(a, a0), drag)), fall), nb = add(add(b, mul(sub(b, b0), drag)), fall); a0 = a; b0 = b; a = na; b = nb;
      // cloth is stiff near the head
      const w1 = qrot(q, d1), w2 = qrot(q, d2); a = lerp3(a, add(top, mul(w1, l1)), 0.16); b = lerp3(b, add(a, mul(w2, l2)), 0.012);
      for (let k = 0; k < 3; k++) { a = add(top, mul(norm(sub(a, top)), l1)); a = off(a, q, c, 0.025); b = off(b, q, c, 0.034); b = add(a, mul(norm(sub(b, a)), l2)); }
    }
    if (r === runs - 1) { const top = A.at(f.hat.mid); out.push([qmul(between(qrot(A.q, d1), norm(sub(a, top))), A.q), qmul(between(qrot(A.q, d2), norm(sub(b, a))), A.q)]); }
  }
  return out;
}

export async function moves(f: Figure, raw: string): Promise<Clip[]> {
  const body = f.body, rig = body.rig, take = async (n: string) => loadClip(`${raw}anim/${n}.fbx`), leg = len(rig.offset[N.calfL!]!) + len(rig.offset[N.footL!]!), out: Clip[] = [], add1 = (name: string, poses: Pose[], loop = false, stride = 0) => out.push({ name, loop, stride, fps: 30, poses, hat: swing(f, poses, loop) });
  // --- recordings
  const idle = await take('m_idle_breathe_01'), rand = rng(71), src = takePoses(idle, leg / 0.796), w = window(src, 180, 0.4, rand, 24) ?? window(src, 150, 0.4, rand, 24)!, still = centre(plantStanding(body, w.poses).map((p) => stance(p, -0.045, -0.02, 0.17))); add1('stand', still, true);
  const go = await take('m_walk_neutral_01'), g = bakeGait(body, takePoses(go, leg / 0.796), go.fps, 36, 1.42); add1('walk', g.poses.map((p) => stance(p, -0.03, 0, 0.13)), true, 1.42);

  // --- the puppet standing as he does in the recording
  const m = averagePose(still), J = joints(rig, m), hand = (s: Side): Arm => { const o = s === 'L' ? -1 : 1, q = J[N[`hand${s}`]!]!; return { p: q, f: [o * 0.05, -1, -0.22], n: [-o, -0.05, 0.12], e: [o * 0.35, 0, 1], g: 0.32 }; };
  const foot = (s: Side): Leg => { const o = s === 'L' ? -1 : 1, t = J[N[`toe${s}`]!]!; return { b: [o * Math.max(0.15, Math.abs(t[0])), 0, t[2]], up: 0, out: 0.26, k: [o * 0.3, 0, -1] }; };
  const sy = (v: number) => v * 1.03, hipY = mul(add(J[N.thighL!]!, J[N.thighR!]!), 0.5), S: Puppet = { hip: [0, hipY[1] - 0.004, hipY[2]], pel: [0.02, 0, 0], bend: [-0.05, 0, 0], head: [0.03, 0, 0], sh: [0, 0, 0], L: hand('L'), R: hand('R'), l: foot('L'), r: foot('R') };
  const run = (name: string, frames: number, keys: [number, Part][], loop = false, from = S) => { let p = from; const list = keys.map(([t, c]): [number, Puppet] => [t, (p = change(p, c))]); if (list[0]![0] > 0) list.unshift([0, from]); add1(name, play(list, frames, loop).map((u) => pose(body, u)), loop); return p; };

  // --- push-ups: hands and boots are fixed, the body is one straight line between boots and shoulders
  const WR = 0.066, HX = sy(0.305), HZ = -0.4, BALL: V3 = [sy(0.115), 0.006, 0.9], B = rig.bindPos, shoulder = B[N.upperArmR!]!, ankle = B[N.footR!]!, hipM = mul(add(B[N.thighL!]!, B[N.thighR!]!), 0.5), rise = (up: number): V3 => qrot(qaxis(X, -up), [0, ankle[1] - body.soles.R.ball[1], ankle[2] - body.soles.R.ball[2]]);
  const down: Partial<Arm> = { p: [HX, WR, HZ], f: [0.16, -0.04, -1], n: [0, -1, 0], e: [0.75, 0.25, 0.62], g: 0 };
  const plank = (h: number, o: { up?: number; sag?: number; head?: number; roll?: number } = {}): Part => {
    const up = o.up ?? 1.12, a = add(BALL, rise(up)), L = shoulder[1] - ankle[1], th = Math.asin(clamp((h - a[1]) / L, -1, 1)), dir: V3 = [0, Math.sin(th), -Math.cos(th)], hip = mad(a, dir, hipM[1] - ankle[1] - 0.006), pitch = Math.PI / 2 - th;
    return { hip: [0, hip[1] - (o.sag ?? 0), hip[2]], pel: [pitch + (o.sag ?? 0) * 1.1, 0, o.roll ?? 0], bend: [-(o.sag ?? 0) * 2.4, 0, 0], head: [o.head ?? 0.72, 0, 0], sh: [-0.02, 0.1, 0], arms: down, legs: { b: BALL, up, out: 0.02, k: [0.06, -1, -0.2] } };
  };
  const TOP = sy(0.6), LOW = sy(0.222), top = plank(TOP);
  const crouch: Part = { hip: [0, 0.46, 0.12], pel: [1.02, 0, 0], bend: [0.32, 0, 0], head: [0.62, 0, 0], sh: [0.02, 0.22, 0], arms: { ...down, e: [0.7, 0.2, 0.7] }, legs: { b: [0.19, 0, -0.04], up: 0.62, out: 0.34, k: [0.62, 0.25, -1] } };
  const last = run('down', 78, [[0, {}], [14, { hip: [0, 0.8, 0.07], pel: [0.52, 0, 0], bend: [0.2, 0, 0], head: [0.36, 0, 0], arms: { p: [0.3, 0.72, -0.3], f: [0.1, -0.9, -0.5], n: [-0.4, -0.3, 0.6], e: [0.6, 0.1, 0.8], g: 0.15 } }], [28, { ...crouch, arms: { ...down, p: [HX, WR + 0.045, HZ], e: [0.7, 0.2, 0.7] } }], [33, crouch], [38, { ...crouch, hip: [0, 0.5, 0.06], pel: [1.15, 0, 0], legs: { ...crouch.legs, up: 0.85 } }],
    [45, { hip: [0, 0.5, 0.2], pel: [1.36, 0, 0], bend: [0.12, 0, 0], head: [0.66, 0, 0], legs: { b: [0.15, 0.09, 0.42], up: 1.25, out: 0.12, k: [0.3, -0.3, -1] } }], [51, { ...plank(TOP - 0.01), legs: { b: [BALL[0], 0.015, BALL[2] - 0.05], up: 1.2, out: 0.02, k: [0.06, -1, -0.2] } }], [55, plank(TOP - 0.05, { sag: 0.035 })], [66, plank(TOP + 0.004, { sag: -0.004 })], [77, top]]);
  // four of them, no two alike; the last lowers slowly
  const reps: [number, number, number, number][] = [[14, 4, 13, LOW], [13, 3, 12, LOW + 0.004], [13, 3, 13, LOW - 0.004], [24, 7, 15, LOW]], keys: [number, Part][] = [[0, top]]; let t = 0;
  reps.forEach(([a, hold, b, low], i) => { const tilt = [0.012, -0.01, 0.008, -0.014][i]!; keys.push([t + a, plank(low, { up: 1.04, head: 0.86, roll: tilt })], [t + a + hold, plank(low + 0.005, { up: 1.04, head: 0.82, roll: tilt })], [t + a + hold + b, plank(TOP - 0.004, { head: 0.7 })], [t + a + hold + b + 5, i === 3 ? top : plank(TOP, { head: 0.72 })]); t += a + hold + b + 5; });
  run('press', t, keys, true, last);
  run('up', 72, [[0, top], [6, plank(TOP - 0.03, { sag: 0.02 })], [15, { hip: [0, 0.56, 0.22], pel: [1.34, 0, 0], bend: [0.16, 0, 0], legs: { b: [0.16, 0.08, 0.44], up: 1.2, out: 0.16, k: [0.35, -0.2, -1] } }], [22, crouch], [28, { ...crouch, hip: [0, 0.47, 0.14] }], [42, { hip: [0, 0.78, 0.09], pel: [0.6, 0, 0], bend: [0.18, 0, 0], head: [0.3, 0, 0], sh: [0, 0, 0], arms: { p: [0.33, 0.7, -0.24], f: [0.05, -1, -0.3], n: [-0.8, -0.1, 0.4], e: [0.5, 0, 1], g: 0.25 }, legs: { b: [0.17, 0, -0.06], up: 0.1, out: 0.3, k: [0.45, 0, -1] } }], [58, { ...S, hip: [0, S.hip[1] + 0.004, S.hip[2]], pel: [-0.02, 0, 0], bend: [-0.09, 0, 0], head: [-0.04, 0, 0] }], [71, { ...S }]], false, last);

  // --- between the rounds
  const shY = shoulder[1], both: Part = { hip: [0, S.hip[1] - 0.012, S.hip[2]], pel: [-0.05, 0, 0], bend: [-0.1, 0, 0], head: [0.02, 0, 0], sh: [0.24, 0, 0] };
  const curl = (x = 0, y = 0): Partial<Arm> => ({ p: [0.405 + x, shY + 0.262 + y, -0.075], f: [-0.62, 0.78, -0.05], n: [-0.78, -0.62, 0.05], e: [1, -0.42 + y * 4, 0.1], g: 1 });
  const turned = (yaw: number, extra: Part = {}): Part => { const q = qaxis(Y, yaw), s = (a: Partial<Arm>): Partial<Arm> => ({ ...a, p: add(qrot(q, sub(a.p!, S.hip)), S.hip), f: qrot(q, a.f!), n: qrot(q, a.n!), e: qrot(q, a.e!) }), R = { ...curl(), ...extra.R }, L = { ...other(curl() as Arm), ...extra.L }; return { ...both, pel: [-0.05, yaw * 0.45, 0], bend: [-0.1, yaw * 0.55, 0], head: [0, yaw * 1.5, 0], ...extra, R: s(R), L: s(L) }; };
  run('flex', 168, [[0, {}], [12, { hip: [0, S.hip[1] - 0.03, S.hip[2]], pel: [0.05, 0, 0], arms: { p: [0.62, shY - 0.18, -0.14], f: [0.85, -0.25, -0.4], n: [0, -0.5, -0.8], e: [0.3, -0.6, 0.8], g: 0.5 } }], [27, { ...both, ...turned(0) }], [34, turned(0, { R: curl(-0.045, 0.012), L: other(curl(-0.045, 0.012) as Arm) })], [41, turned(0)], [56, turned(0.36)], [63, turned(0.36, { R: curl(-0.045, 0.012), L: other(curl(-0.045, 0.012) as Arm) })], [71, turned(0.36)], [93, turned(-0.4)], [100, turned(-0.4, { R: curl(-0.045, 0.012), L: other(curl(-0.045, 0.012) as Arm) })], [109, turned(-0.4)], [124, turned(0)], [134, { arms: { p: [0.56, shY - 0.05, -0.2], f: [0.6, 0.2, -0.6], n: [0, -0.6, -0.8], e: [0.6, -0.5, 0.5], g: 0.4 } }], [152, { ...S, hip: [0, S.hip[1], S.hip[2]] }], [167, { ...S }]]);
  const hi = (x: number, y = 0): Partial<Arm> => ({ p: [0.36 + x, shY + 0.36 + y, -0.12], f: [x * 2.2, 1, -0.05], n: [0.05, 0.05, -1], e: [0.9, -0.5, 0.2], g: 0 });
  run('wave', 108, [[0, {}], [16, { R: hi(0), sh: [0.1, 0, 0], bend: [-0.06, -0.08, 0.03], head: [-0.02, -0.25, 0.04] }], [23, { R: hi(0.12) }], [31, { R: hi(-0.1), head: [-0.02, 0.1, 0.02] }], [39, { R: hi(0.13) }], [47, { R: hi(-0.1), head: [-0.02, 0.4, 0] }], [55, { R: hi(0.13) }], [63, { R: hi(-0.09), head: [-0.02, 0.35, 0] }], [71, { R: hi(0.1) }], [78, { R: hi(0), head: [0.02, 0.1, 0] }], [94, { ...S }], [107, { ...S }]]);
  const wide: Partial<Arm> = { p: [0.5, shY + 0.32, -0.12], f: [0.45, 1, -0.1], n: [-1, 0.2, -0.1], e: [1, -0.5, 0.25], g: 0 }, shut: Partial<Arm> = { p: [0.035, shY + 0.45, -0.17], f: [0.02, 1, -0.12], n: [-1, 0, 0], e: [1, -0.35, 0.1], g: 0 }, clap: [number, Part][] = [[0, {}], [14, { arms: wide, sh: [0.2, 0, 0], bend: [-0.08, 0, 0], head: [-0.06, 0, 0] }]];
  for (let k = 0; k < 7; k++) { const q = 21 + k * 15; clap.push([q, { arms: shut, hip: [0, S.hip[1] + 0.004, S.hip[2]], head: [-0.08, (k - 3) * 0.12, 0] }], [q + 2, { arms: shut }], [q + 8, { arms: k < 6 ? wide : { ...wide, p: [0.5, shY + 0.1, -0.2] }, hip: [0, S.hip[1] - 0.014, S.hip[2]] }]); } clap.push([134, { ...S }], [143, { ...S }]); run('clap', 144, clap);
  run('thanks', 90, [[0, {}], [18, { R: { p: [0.045, shY - 0.13, -0.265], f: [-1, 0.22, 0.05], n: [0.05, 0, 1], e: [0.9, -0.55, -0.1], g: 0.05 }, head: [0.05, 0, 0] }], [28, {}], [42, { pel: [0.16, 0, 0], bend: [0.12, 0, 0], head: [0.42, 0, 0], hip: [0, S.hip[1] - 0.006, S.hip[2] + 0.04], R: { p: [0.045, shY - 0.19, -0.37], f: [-1, 0.2, 0.05], n: [0.05, -0.2, 1], e: [0.9, -0.55, -0.1], g: 0.05 } }], [56, { pel: [0, 0, 0], bend: [-0.05, 0, 0], head: [0, 0, 0], hip: S.hip, R: { p: [0.045, shY - 0.13, -0.265], f: [-1, 0.22, 0.05], n: [0.05, 0, 1], e: [0.9, -0.55, -0.1], g: 0.05 } }], [76, { ...S }], [89, { ...S }]]);
  // hands on the hips, out of breath
  const rest = (d: number, yaw: number): Part => ({ hip: [0, S.hip[1] - 0.004, S.hip[2]], pel: [0.01, 0, 0.02], bend: [-0.06 - d * 0.045, yaw * 0.2, -0.02], head: [0.04 - d * 0.03, yaw, 0], sh: [0.03 + d * 0.075, 0, 0], arms: { p: [0.265, S.hip[1] + 0.1, 0.0], f: [-0.5, -0.45, -0.72], n: [-0.8, 0.1, 0.5], e: [1, 0.1, 0.62], g: 0.16 } });
  run('rest', 150, [[0, rest(0, 0)], [14, rest(1, 0.05)], [30, rest(0, 0.25)], [44, rest(1, 0.3)], [60, rest(0, 0.12)], [75, rest(1, -0.1)], [90, rest(0, -0.32)], [105, rest(1, -0.35)], [120, rest(0, -0.2)], [135, rest(0.9, -0.05)], [150, rest(0, 0)]], true);
  return out;
}

/** Rotations against the parent, hat included, as the file wants them. */
export const locals = (c: Clip): Q4[][] => c.poses.map((p, i) => { const [m, e] = c.hat[i]!, h = p.rot[N.head!]!; return [...toLocal(p), qmul(qinv(h), m), qmul(qinv(m), e)]; });
