/**
 * Mocap → loops for one body.
 *
 * Gaits: one cycle is cut at the left heel strike, resampled to the slot's frame count and scaled along the travel direction so
 * that a loop covers exactly the slot's stride. Each stance is then rebuilt as a sole that rolls on the ground without slipping
 * (heel → ball → toe tip, whichever is lowest), the swings are blended between those stances and the legs follow by two-bone IK.
 * Standing clips: the best-closing window of a long take, cross-faded over its end, with both soles pinned.
 */
import type { RawClip } from './fbx.ts';
import { N, NODES, type Pose, type Rig, joints } from './rig.ts';
import { type Q4, type V3, add, clamp, cross, dist, dot, len, lerp3, mad, mul, norm, qaxis, qbetween, qexp, qinv, qlog, qmean, qmul, qrot, slerp, smooth, sub } from './math.ts';

export interface Sole { heel: V3; ball: V3; tip: V3; /** outline points that may touch the ground, and their share of the toe segment */ pts: { p: V3; toe: number }[] }
export interface Body { rig: Rig; soles: { L: Sole; R: Sole } }
const SIDES = ['L', 'R'] as const;
type Side = (typeof SIDES)[number];
const UP: V3 = [0, 1, 0];
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Raw world poses of a take on the crowd skeleton; translation scaled by r. */
export function takePoses(c: RawClip, r: number): Pose[] {
  const at = NODES.map((n) => n.from.map((b) => c.bones.indexOf(b))), root = c.bones.indexOf('Root');
  return c.rot.map((rot, f): Pose => ({ root: mul(c.pos[f]![root]!, r), rot: at.map((ix, i) => (ix.length ? qmean(ix.map((k) => rot[k]!)) : i ? rot[c.bones.indexOf('R_Hand')]! : rot[root]!)) }));
}

/** Left-right mirror image. Works on rotations away from the (symmetric) bind pose, so bone axes do not matter. */
export function mirror(rig: Rig, p: Pose): Pose {
  const rot: Q4[] = [];
  NODES.forEach((n, i) => {
    const m = /^(.*)([LR])$/.exec(n.name), k = m && N[m[1]! + (m[2] === 'L' ? 'R' : 'L')] !== undefined ? N[m[1]! + (m[2] === 'L' ? 'R' : 'L')]! : i;
    const d = qmul(p.rot[k]!, qinv(rig.bindRot[k]!)); rot[i] = qmul([d[0], -d[1], -d[2], d[3]], rig.bindRot[i]!);
  });
  return { root: [-p.root[0], p.root[1], p.root[2]], rot };
}

const blendPose = (a: Pose, b: Pose, t: number): Pose => ({ root: lerp3(a.root, b.root, t), rot: a.rot.map((q, i) => slerp(q, b.rot[i]!, t)) });

// ---------------------------------------------------------------- feet

interface FootFrame { /** ankle */ a: V3; /** yaw, pitch (+ = toes up), roll of the sole */ yaw: number; pitch: number; roll: number; /** pitch of the toe segment */ toe: number }
/** Sole directions in the bind pose: rotation taking -Z to heel → ball. */
const heading = (s: Sole): Q4 => { const d = sub(s.ball, s.heel); return qaxis(UP, Math.atan2(-d[0], -d[2])); };

function readFoot(body: Body, p: Pose, j: V3[], s: Side): FootFrame {
  const f = N[`foot${s}`]!, t = N[`toe${s}`]!, H = heading(body.soles[s]);
  const d = qmul(qmul(p.rot[f]!, qinv(body.rig.bindRot[f]!)), H), v = qrot(d, [0, 0, -1]);
  const yaw = Math.atan2(-v[0], -v[2]), pitch = Math.asin(clamp(v[1], -1, 1));
  const rest = qmul(qinv(qmul(qaxis(UP, yaw), qaxis([1, 0, 0], pitch))), d), x = qrot(rest, [1, 0, 0]);
  const tv = qrot(qmul(qmul(p.rot[t]!, qinv(body.rig.bindRot[t]!)), H), [0, 0, -1]);
  return { a: j[f]!, yaw, pitch, roll: Math.atan2(x[1], x[0]), toe: Math.asin(clamp(tv[1], -1, 1)) };
}
const footDelta = (body: Body, s: Side, yaw: number, pitch: number, roll: number): Q4 => qmul(qmul(qmul(qaxis(UP, yaw), qaxis([1, 0, 0], pitch)), qaxis([0, 0, 1], roll)), qinv(heading(body.soles[s])));

/** Contact candidates relative to the ankle for given orientations (rotations away from the bind pose). */
function contacts(body: Body, s: Side, foot: Q4, toe: Q4): V3[] {
  const A = body.rig.bindPos[N[`foot${s}`]!]!, T = body.rig.bindPos[N[`toe${s}`]!]!, tj = qrot(foot, sub(T, A));
  return body.soles[s].pts.map(({ p, toe: w }) => { const f = qrot(foot, sub(p, A)); return w < 0.01 ? f : lerp3(f, add(tj, qrot(toe, sub(p, T))), w); });
}
const lowest = (c: V3[]): number => c.reduce((m, p, i) => (p[1] < c[m]![1] ? i : m), 0);

/** Two-bone IK: bends a limb so its end joint lands on `target`; the middle joint keeps its side. Writes the upper two bones. */
export function solveLimb(rig: Rig, p: Pose, j: V3[], names: [string, string, string], target: V3): void {
  const [th, ca, ft] = names.map((n) => N[n]!) as [number, number, number];
  const H = j[th]!, K0 = j[ca]!, A0 = j[ft]!, l1 = len(rig.offset[ca]!), l2 = len(rig.offset[ft]!);
  let D = sub(target, H); const max = (l1 + l2) * 0.9995; let d = len(D);
  if (d > max) { D = mul(D, max / d); d = max; }
  const u = norm(D), u0 = norm(sub(A0, H));
  let pole = sub(sub(K0, H), mul(u0, dot(sub(K0, H), u0)));
  pole = qrot(qbetween(u0, u), pole);
  pole = sub(pole, mul(u, dot(pole, u)));
  if (len(pole) < 1e-5) pole = sub([0, 0, -1], mul(u, -u[2]));
  const n = norm(pole), x = (d * d + l1 * l1 - l2 * l2) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const K = add(H, add(mul(u, x), mul(n, h))), A = add(H, D);
  p.rot[th] = qmul(qbetween(norm(sub(K0, H)), norm(sub(K, H))), p.rot[th]!);
  p.rot[ca] = qmul(qbetween(norm(sub(A0, K0)), norm(sub(A, K))), p.rot[ca]!);
}
const solveLeg = (rig: Rig, p: Pose, j: V3[], s: Side, ankle: V3): void => solveLimb(rig, p, j, [`thigh${s}`, `calf${s}`, `foot${s}`], ankle);

interface FootPlan { ankle: V3[]; foot: Q4[]; toe: Q4[] }

/** How far the pelvis must sink (≥ 0) per frame so both legs can reach their ankles, eased in time. */
function sink(body: Body, poses: Pose[], plans: Record<Side, FootPlan>, reach: number, cyclic: boolean): number[] {
  const n = poses.length, need = poses.map((p, f) => {
    const j = joints(body.rig, p); let m = 0;
    for (const s of SIDES) {
      const H = j[N[`thigh${s}`]!]!, A = plans[s].ankle[f]!, L = (len(body.rig.offset[N[`calf${s}`]!]!) + len(body.rig.offset[N[`foot${s}`]!]!)) * reach;
      const hx = Math.hypot(H[0] - A[0], H[2] - A[2]), y = Math.sqrt(Math.max(0, L * L - hx * hx));
      m = Math.max(m, H[1] - A[1] - y);
    }
    return m;
  });
  const R = 4, wide = need.map((_, f) => { let m = 0; for (let k = -R; k <= R; k++) m = Math.max(m, need[cyclic ? mod(f + k, n) : clamp(f + k, 0, n - 1)]!); return m; });
  return wide.map((_, f) => { let a = 0, w = 0; for (let k = -R; k <= R; k++) { const g = Math.exp(-(k * k) / 6); a += g * wide[cyclic ? mod(f + k, n) : clamp(f + k, 0, n - 1)]!; w += g; } return a / w; });
}

function applyFeet(body: Body, poses: Pose[], plans: Record<Side, FootPlan>, drop: (f: number) => number): Pose[] {
  return poses.map((src, f) => {
    const p: Pose = { root: [src.root[0], src.root[1] - drop(f), src.root[2]], rot: src.rot.map((q) => q) }, j = joints(body.rig, p);
    for (const s of SIDES) { solveLeg(body.rig, p, j, s, plans[s].ankle[f]!); p.rot[N[`foot${s}`]!] = plans[s].foot[f]!; p.rot[N[`toe${s}`]!] = plans[s].toe[f]!; }
    return p;
  });
}

// ---------------------------------------------------------------- gaits

export interface GaitReport { kx: number; stance: { L: number; R: number }; sink: number; lift: number }

/** One gait cycle of `frames` frames covering `stride` metres, in place, facing -Z, starting at the left heel strike. */
export function bakeGait(body: Body, take: Pose[], fps: number, frames: number, stride: number, opts: { contactSpeed?: number; /** both feet may be off the ground */ flight?: boolean } = {}): { poses: Pose[]; report: GaitReport } {
  const n = take.length - 1, rig = body.rig;
  const travel = take[0]!.root[2] - take[n]!.root[2];
  /** periodic sampling at a fractional source frame, with root travel */
  const sample = (t: number): Pose => {
    const c = Math.floor(t / n), u = t - c * n, i = Math.min(n - 1, Math.floor(u)), p = blendPose(take[i]!, take[i + 1]!, u - i);
    p.root = [p.root[0], p.root[1], p.root[2] - travel * c]; return p;
  };
  const contactRun = (get: (f: number) => Pose, count: number, dt: number, s: Side) => {
    const fr = Array.from({ length: count + 2 }, (_, k) => { const p = get(k - 1), j = joints(rig, p); return contacts(body, s, qmul(p.rot[N[`foot${s}`]!]!, qinv(rig.bindRot[N[`foot${s}`]!]!)), qmul(p.rot[N[`toe${s}`]!]!, qinv(rig.bindRot[N[`toe${s}`]!]!))).map((q) => add(q, j[N[`foot${s}`]!]!)); });
    const g = Math.min(...fr.flat().map((q) => q[1])), limit = opts.contactSpeed ?? 0.85;
    const on = Array.from({ length: count }, (_, f) => { const c = fr[f + 1]!, k = lowest(c), v = Math.hypot(fr[f + 2]![k]![0] - fr[f]![k]![0], fr[f + 2]![k]![2] - fr[f]![k]![2]) / (2 * dt); return c[k]![1] - g < 0.03 && v < limit; });
    for (let f = 0; f < count; f++) if (!on[f] && on[mod(f - 1, count)] && on[mod(f + 1, count)]) on[f] = true;
    // keep the longest run
    let best = [0, 0];
    for (let f = 0; f < count; f++) if (on[f] && !on[mod(f - 1, count)]) { let l = 0; while (l < count && on[mod(f + l, count)]) l++; if (l > best[1]!) best = [f, l]; }
    return { start: best[0]!, length: best[1]! };
  };
  const t0 = contactRun((f) => sample(f), n, 1 / fps, 'L').start;
  const T = n / fps, kz = stride / travel;
  const at = (f: number): Pose => { const p = sample(t0 + (f * n) / frames); p.root = [p.root[0], p.root[1], p.root[2]]; return p; };
  const src = Array.from({ length: frames }, (_, f) => at(f));
  const plans = {} as Record<Side, FootPlan>, runs = {} as Record<Side, { start: number; length: number }>;
  const lifts: number[] = [];
  for (const s of SIDES) runs[s] = contactRun(at, frames, T / frames, s);
  // walking has no flight phase: a foot stays down until two frames after the other one has landed
  if (!opts.flight) for (const [s, o] of [['L', 'R'], ['R', 'L']] as const) runs[s].length = Math.min(frames - 6, Math.max(runs[s].length, mod(runs[o].start - runs[s].start, frames) + 2));

  for (const s of SIDES) {
    const run = runs[s];
    const read = (f: number) => { const p = at(f), q = readFoot(body, p, joints(rig, p), s); return { ...q, a: [q.a[0], q.a[1], q.a[2] * kz] as V3 }; };
    const st = Array.from({ length: run.length }, (_, k) => read(run.start + k));
    // flat phase: smallest foot pitch in the first two thirds of the stance
    const flat = st.filter((q, k) => k < run.length * 0.7 && Math.abs(q.pitch) < 0.11), pick = flat.length ? flat : st;
    const mean = (g: (q: FootFrame) => number) => pick.reduce((a, q) => a + g(q), 0) / pick.length;
    const yaw0 = mean((q) => q.yaw), pitch0 = clamp(mean((q) => q.pitch), -0.06, 0.06), roll0 = mean((q) => q.roll), toe0 = clamp(mean((q) => q.toe), -0.08, 0.08);
    const dead = (v: number, z: number) => Math.sign(v) * Math.max(0, Math.abs(v) - z * smooth(1.5 - Math.abs(v) / (z * 4)));
    const pose = (q: FootFrame) => {
      const pitch = dead(q.pitch - pitch0, 0.035), w = smooth((Math.abs(pitch) - 0.12) / 0.5);
      const yaw = yaw0 + (q.yaw - yaw0) * w, roll = (q.roll - roll0) * w * 0.8;
      let toe = q.toe - toe0; toe = pitch > 0 ? clamp(toe, 0, pitch + 0.1) * smooth(pitch / 0.12) : toe < 0 ? Math.min(0, toe + 0.1) : 0;
      return { foot: footDelta(body, s, yaw, pitch, roll), toe: footDelta(body, s, yaw, Math.max(toe, pitch), roll * 0.5) };
    };
    // roll the sole over the ground with sub-steps
    const SUB = 10, rel: V3[] = [];
    let pos: V3 = [0, 0, 0], prev = st.map(pose);
    { const c = contacts(body, s, prev[0]!.foot, prev[0]!.toe); pos = [0, -c[lowest(c)]![1], 0]; rel.push(pos); }
    for (let k = 1; k < st.length; k++) {
      for (let u = 1; u <= SUB; u++) {
        const a = contacts(body, s, slerp(prev[k - 1]!.foot, prev[k]!.foot, (u - 1) / SUB), slerp(prev[k - 1]!.toe, prev[k]!.toe, (u - 1) / SUB));
        const b = contacts(body, s, slerp(prev[k - 1]!.foot, prev[k]!.foot, u / SUB), slerp(prev[k - 1]!.toe, prev[k]!.toe, u / SUB));
        const i = lowest(b); pos = [pos[0] - (b[i]![0] - a[i]![0]), -b[i]![1], pos[2] - (b[i]![2] - a[i]![2])];
      }
      rel.push(pos);
    }
    const c0 = rel.reduce((a, q, k) => add(a, sub(st[k]!.a, q)), [0, 0, 0] as V3).map((v) => v / rel.length) as V3;
    const lock = rel.map((q): V3 => [q[0] + c0[0], q[1], q[2] + c0[2]]);
    // corrections relative to the source, interpolated through the swing with matching slopes
    const corr = lock.map((q, k) => sub(q, st[k]!.a));
    const raw = (f: number) => { const p = at(f); return { foot: qmul(p.rot[N[`foot${s}`]!]!, qinv(rig.bindRot[N[`foot${s}`]!]!)), toe: qmul(p.rot[N[`toe${s}`]!]!, qinv(rig.bindRot[N[`toe${s}`]!]!)) }; };
    const cEnd = contacts(body, s, prev[st.length - 1]!.foot, prev[st.length - 1]!.toe), cStart = contacts(body, s, prev[0]!.foot, prev[0]!.toe);
    const L = run.length, S = frames - L + 1; // swing spans S intervals from the last stance frame to the next first one
    const cR = (k: number) => { const q = raw(run.start + k); return { foot: qlog(qmul(prev[k]!.foot, qinv(q.foot))), toe: qlog(qmul(prev[k]!.toe, qinv(q.toe))) }; };
    const e0 = cR(L - 1), e1 = cR(0), slope = (a: V3, b: V3) => mul(sub(b, a), clamp(0.012 / Math.max(1e-6, dist(a, b)), 0, 1));
    const m0 = L > 1 ? mul(slope(corr[L - 2]!, corr[L - 1]!), S * 0.5) : [0, 0, 0] as V3, m1 = L > 1 ? mul(slope(corr[0]!, corr[1]!), S * 0.5) : [0, 0, 0] as V3;
    const plan: FootPlan = { ankle: [], foot: [], toe: [] };
    for (let f = 0; f < frames; f++) {
      const k = mod(f - run.start, frames), cyc = Math.floor((f - run.start) / frames); // stance copies shift by whole strides
      if (k < L) { plan.ankle.push([lock[k]![0], lock[k]![1], lock[k]![2] - stride * cyc]); plan.foot.push(prev[k]!.foot); plan.toe.push(prev[k]!.toe); continue; }
      const u = (k - L + 1) / S, u2 = u * u, u3 = u2 * u, q = read(run.start + k), o = raw(run.start + k), w = smooth(u);
      const D = add(add(mul(corr[L - 1]!, 2 * u3 - 3 * u2 + 1), mul(m0, u3 - 2 * u2 + u)), add(mul(corr[0]!, -2 * u3 + 3 * u2), mul(m1, u3 - u2)));
      const foot = qmul(qexp(lerp3(e0.foot, e1.foot, w)), o.foot), toe = qmul(qexp(lerp3(e0.toe, e1.toe, w)), o.toe);
      const a = add(q.a, D), c = contacts(body, s, foot, toe); let up = 0;
      c.forEach((p, i) => {
        // a point may only come near the ground close to where it left it or will touch it again
        const here = add(a, p), off = add(lock[L - 1]!, cEnd[i]!), on = add([lock[0]![0], lock[0]![1], lock[0]![2] - stride], cStart[i]!), far = Math.min(Math.hypot(here[0] - off[0], here[2] - off[2]), Math.hypot(here[0] - on[0], here[2] - on[2]));
        up = Math.max(up, Math.min(0.016, far * 0.22) - here[1]);
      });
      if (up > 0) { lifts.push(up); a[1] += up; }
      plan.ankle.push([a[0], a[1], a[2] - stride * cyc]); plan.foot.push(foot); plan.toe.push(toe);
    }
    plan.foot = plan.foot.map((q) => qmul(q, rig.bindRot[N[`foot${s}`]!]!)); plan.toe = plan.toe.map((q) => qmul(q, rig.bindRot[N[`toe${s}`]!]!));
    plans[s] = plan;
  }

  // scale the root along the travel and settle it on the corrected ankles
  const poses = src.map((p): Pose => ({ root: [p.root[0], p.root[1], p.root[2] * kz], rot: p.rot }));
  let dy = 0, cnt = 0;
  src.forEach((p, f) => { const j = joints(rig, p); for (const s of SIDES) if (mod(f - runs[s].start, frames) < runs[s].length) { dy += j[N[`foot${s}`]!]![1] - plans[s].ankle[f]![1]; cnt++; } });
  dy /= cnt || 1;
  poses.forEach((p) => { p.root[1] -= dy; });
  const drop = sink(body, poses, plans, 0.9975, true);
  // in place: undo the forward travel, centre the hips over the origin
  const out = applyFeet(body, poses, plans, (f) => drop[f]!);
  const cx = out.reduce((a, p) => a + p.root[0], 0) / frames, z = (f: number) => (stride * f) / frames, cz = out.reduce((a, p, f) => a + p.root[2] + z(f), 0) / frames;
  out.forEach((p, f) => { p.root = [p.root[0] - cx, p.root[1], p.root[2] + z(f) - cz]; });
  return { poses: out, report: { kx: kz, stance: { L: runs.L.length / frames, R: runs.R.length / frames }, sink: Math.max(...drop), lift: Math.max(0, ...lifts) } };
}

// ---------------------------------------------------------------- standing and sitting

/** Bones whose motion says how alive a window is, and how well it closes. */
const MAJOR = ['root', 'spine2', 'neck', 'head', 'upperArmL', 'forearmL', 'handL', 'upperArmR', 'forearmR', 'handR', 'thighL', 'calfL', 'thighR', 'calfR'];
const angle = (a: Q4, b: Q4) => len(qlog(qmul(a, qinv(b))));

export interface Window { start: number; gap: number; energy: number; score: number }
/** Candidate windows of `frames` frames (plus the `fade` frames before them), best first: close to seamless, and lively if `lively` > 0. Only frames that pass `ok` may be used. */
export function windows(take: Pose[], frames: number, lively: number, fade = 0, ok?: boolean[]): Window[] {
  const n = take.length - 1, ids = MAJOR.map((b) => N[b]!), out: Window[] = [];
  const gapAt = (a: number, b: number) => ids.reduce((s, i) => s + angle(take[mod(a, n)]!.rot[i]!, take[mod(b, n)]!.rot[i]!) ** 2, 0);
  const speed = Array.from({ length: n }, (_, f) => ids.reduce((s, i) => s + angle(take[f]!.rot[i]!, take[mod(f + 1, n)]!.rot[i]!), 0));
  const bad = [0]; for (let f = 0; f < 2 * n; f++) bad.push(bad[f]! + (ok && !ok[f % n] ? 1 : 0)); // running count of unusable frames
  for (let s = 0; s < n; s += 3) {
    if (frames > n) break;
    const from = mod(s - fade, n); if (frames + fade <= n ? bad[from + frames + fade]! > bad[from]! : bad[n]! > 0) continue;
    const gap = Math.sqrt((gapAt(s, s + frames) + gapAt(s - 4, s + frames - 4) + gapAt(s + 4, s + frames + 4)) / 3);
    let e = 0; for (let f = 0; f < frames; f++) e += speed[mod(s + f, n)]!;
    out.push({ start: s, gap, energy: e / frames, score: 0 });
  }
  const em = Math.max(1e-6, ...out.map((w) => w.energy));
  for (const w of out) w.score = w.gap - (lively * w.energy) / em;
  return out.sort((a, b) => a.score - b.score);
}

/** Seamless loop of `frames` frames starting at source frame `start`; the last `fade` frames melt into what precedes the start. */
export function cutLoop(take: Pose[], start: number, frames: number, fade: number): Pose[] {
  const n = take.length - 1, at = (f: number) => take[mod(f, n)]!;
  return Array.from({ length: frames }, (_, f) => {
    const k = f - (frames - fade);
    return k < 0 ? blendPose(at(start + f), at(start + f), 0) : blendPose(at(start + f), at(start + f - frames), smooth((k + 1) / (fade + 1)));
  });
}

/** Pins both soles flat for the whole loop (feet of the takes already stand still to within millimetres). */
export function plantStanding(body: Body, poses: Pose[]): Pose[] {
  const plans = {} as Record<Side, FootPlan>, js = poses.map((p) => joints(body.rig, p));
  let dy = 0;
  for (const s of SIDES) {
    const f = poses.map((p, i) => readFoot(body, p, js[i]!, s)), yaw = f.reduce((a, q) => a + q.yaw, 0) / f.length;
    const a = f.reduce((q, x) => add(q, x.a), [0, 0, 0] as V3).map((v) => v / f.length) as V3, foot = footDelta(body, s, yaw, 0, 0), c = contacts(body, s, foot, foot);
    const ankle: V3 = [a[0], -c[lowest(c)]![1], a[2]];
    dy += (a[1] - ankle[1]) / 2;
    plans[s] = { ankle: poses.map(() => ankle), foot: poses.map(() => qmul(foot, body.rig.bindRot[N[`foot${s}`]!]!)), toe: poses.map(() => qmul(foot, body.rig.bindRot[N[`toe${s}`]!]!)) };
  }
  const moved = poses.map((p): Pose => ({ root: [p.root[0], p.root[1] - dy, p.root[2]], rot: p.rot })), drop = sink(body, moved, plans, 0.9985, true);
  return applyFeet(body, moved, plans, (f) => drop[f]!);
}

/**
 * Feet of a dance on the spot, for a closed loop: wherever the recording keeps the ball of a foot still on the ground it is nailed there,
 * while heel and heading move as recorded; steps travel smoothly from one such place to the next.
 */
export function plantSteps(body: Body, poses: Pose[], fps = 30): Pose[] {
  const n = poses.length, rig = body.rig, js = poses.map((p) => joints(rig, p)), plans = {} as Record<Side, FootPlan>, median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0;
  let dy = 0, cnt = 0;
  for (const s of SIDES) {
    const F = N[`foot${s}`]!, off = sub(body.soles[s].ball, rig.bindPos[F]!), fr = poses.map((p, i) => readFoot(body, p, js[i]!, s));
    const ball = poses.map((p, i) => add(js[i]![F]!, qrot(qmul(p.rot[F]!, qinv(rig.bindRot[F]!)), off))), ground = [...ball].sort((a, b) => a[1] - b[1])[Math.floor(n * 0.05)]![1];
    const on = ball.map((b, f) => { const a = ball[mod(f - 1, n)]!, d = ball[mod(f + 1, n)]!; return b[1] - ground < 0.022 && (Math.hypot(d[0] - a[0], d[2] - a[2]) * fps) / 2 < 0.13; });
    for (const [gap, to] of [[2, true], [4, false]] as const) for (let f = 0; f < n; f++) if (on[f] !== to && on[mod(f - 1, n)] === to) { let l = 0; while (l < n && on[mod(f + l, n)] !== to) l++; if (l <= gap) for (let k = 0; k < l; k++) on[mod(f + k, n)] = to; }
    if (!on.some(Boolean)) on.fill(true);
    const level = fr.filter((q, f) => on[f] && Math.abs(q.pitch) < 0.1), pitch0 = clamp(median(level.map((q) => q.pitch)), -0.06, 0.06), roll0 = median(level.map((q) => q.roll)), toe0 = clamp(median(level.map((q) => q.toe)), -0.08, 0.08);
    const pose = fr.map((q, f) => {
      const d = q.pitch - pitch0, pitch = Math.sign(d) * Math.max(0, Math.abs(d) - 0.035 * smooth(1.5 - Math.abs(d) / 0.14)), roll = (q.roll - roll0) * smooth((Math.abs(pitch) - 0.08) / 0.3) * 0.8;
      return { foot: footDelta(body, s, q.yaw, pitch, roll), toe: footDelta(body, s, q.yaw, on[f] ? Math.max(0, pitch) : Math.max(q.toe - toe0, pitch), on[f] ? 0 : roll * 0.5) };
    });
    const low = pose.map((q) => { const c = contacts(body, s, q.foot, q.toe); return -c[lowest(c)]![1]; }), at = pose.map((q, f) => add(js[f]![F]!, qrot(q.foot, off)));
    // where each standing phase is nailed, and how far that is from the recording
    const fix: V3[] = new Array(n), runs: [number, number][] = [];
    for (let f = 0; f < n; f++) if (on[f] && (!on[mod(f - 1, n)] || (f === 0 && on.every(Boolean)))) { let l = 0; while (l < n && on[mod(f + l, n)]) l++; runs.push([f, l]); }
    for (const [a, l] of runs) { const ks = Array.from({ length: l }, (_, k) => mod(a + k, n)), m = mul(ks.reduce((v, k) => add(v, at[k]!), [0, 0, 0] as V3), 1 / l); for (const k of ks) { fix[k] = [m[0] - at[k]![0], low[k]! - js[k]![F]![1], m[2] - at[k]![2]]; dy -= fix[k]![1]; cnt++; } }
    runs.forEach(([a, l], i) => { const b = runs[(i + 1) % runs.length]![0], e = mod(a + l - 1, n), gap = mod(b - e - 1, n) + 1; for (let k = 1; k < gap; k++) fix[mod(e + k, n)] = lerp3(fix[e]!, fix[b]!, smooth(k / gap)); });
    const ankle = fix.map((d, f): V3 => { const a = add(js[f]![F]!, d); return [a[0], Math.max(a[1], low[f]!), a[2]]; });
    plans[s] = { ankle, foot: pose.map((q) => qmul(q.foot, rig.bindRot[F]!)), toe: pose.map((q) => qmul(q.toe, rig.bindRot[N[`toe${s}`]!]!)) };
  }
  const moved = poses.map((p): Pose => ({ root: [p.root[0], p.root[1] - dy / Math.max(1, cnt), p.root[2]], rot: p.rot })), drop = sink(body, moved, plans, 0.9985, true);
  return applyFeet(body, moved, plans, (f) => drop[f]!);
}

/** Centres a standing or sitting loop: mean hip position over the origin (sitting: exactly under the hips). */
export function centre(poses: Pose[], at: V3 = [0, 0, 0]): Pose[] {
  const m = poses.reduce((a, p) => add(a, p.root), [0, 0, 0] as V3).map((v) => v / poses.length) as V3;
  return poses.map((p) => ({ root: [p.root[0] - m[0] + at[0], p.root[1], p.root[2] - m[2] + at[2]], rot: p.rot }));
}

export { angle, blendPose, contacts, footDelta, lowest, readFoot, applyFeet, sink, mad, cross, SIDES };
export type { FootPlan, Side };
