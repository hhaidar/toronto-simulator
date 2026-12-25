/**
 * Clips for bars, clubs, shops and queues.
 *
 * Nobody in the library leans on a wall, crosses their arms, smokes or sits on a bar stool. These clips start from the recording that
 * comes closest and are fitted to furniture, to a glass or to the person's own chest by moving hands and feet; dances are cut and
 * re-timed on their beat. Measures of the furniture they fit are in FURNITURE and in the header of src/world/people-assets.ts.
 */
import { N, type Pose, type Rig, clonePose, fromLocal, handFrame, joints, palette, toLocal } from './rig.ts';
import { type Body, type FootPlan, type Side, SIDES, angle, applyFeet, bakeGait, blendPose, centre, contacts, footDelta, lowest, plantStanding, plantSteps, sink, solveLimb } from './motion.ts';
import { averagePose, fromAxes, sitDown, stance, window } from './shape.ts';
import { type Mesh, skinMatrices, skinPoints } from './skin.ts';
import { type Q4, type V3, add, clamp, cross, dist, dot, len, lerp3, mad, mul, norm, qaxis, qbetween, qdot, qexp, qinv, qmul, qnorm, qrot, slerp, smooth, sub } from './math.ts';

/** Heights above the floor and distances from the origin (between the hips, or between the feet) in metres. */
export const FURNITURE = {
  /** plane behind a leaning person */ wall: 0.3,
  /** `edge`: how far in front of the hips the top may begin */ table: { top: 0.74, edge: 0.22 },
  stool: { seat: 0.75, ring: 0.3, /** where the soles cross it */ radius: 0.22 }, bar: { top: 1.05, edge: 0.22 }, counter: { top: 1.05, edge: 0.22 },
  /** height of the rim above the grip, and half its width */ glass: { rim: 0.07, radius: 0.033 },
};

/** One body with everything the clips need to know about it. */
export interface Ctx {
  body: Body; mesh: Mesh; /** middle of the lips in the bind pose */ mouth: V3; sex: 'f' | 'm'; rand: () => number;
  /** personal posture */ lean: number; chin: number; arms: number;
  /** a recording on this body, mirrored if the clip is mirrored for this person */ read: (name: string) => Promise<Pose[]>;
  /** height of the seat under a pose, of the given radius */ seat: (p: Pose, radius?: number) => number; seatHeight: number; /** see sitDown */ looks: number;
}
export interface Made { poses: Pose[]; source: string; note: string }
/** `takes` are recordings, `name` or `name@from-to`. Clips are made at 30 frames per second. */
export type Maker = (c: Ctx, frames: number, takes: string[]) => Promise<Made>;

// ---------------------------------------------------------------- cutting

interface Take { name: string; from: number; to: number }
export const parseTake = (t: string): Take => { const [name, r] = t.split('@') as [string, string?], [a, b] = (r ?? '0-').split('-'); return { name, from: Number(a), to: b ? Number(b) : Infinity }; };
const pick = <T>(list: T[], rand: () => number): T => list[Math.floor(rand() * list.length) % list.length]!;
const sample = (src: Pose[], t: number): Pose => { const i = clamp(Math.floor(t), 0, src.length - 2); return blendPose(src[i]!, src[i + 1]!, clamp(t - i, 0, 1)); };

/** Plays stretches of a recording one after another, each melting into the next and the last into the first, in `frames` frames. */
function splice(src: Pose[], cuts: [number, number][], frames: number, fade: number): Pose[] {
  const starts = [0]; for (const [a, b] of cuts) starts.push(starts.at(-1)! + b - a - fade);
  return Array.from({ length: frames }, (_, f) => {
    const t = (f * starts.at(-1)!) / frames, i = starts.findLastIndex((s, k) => s <= t && k < cuts.length), u = t - starts[i]!, last = cuts[(i + cuts.length - 1) % cuts.length]!, p = sample(src, cuts[i]![0] + u);
    return u < fade ? blendPose(sample(src, last[1] - fade + u), p, smooth(u / fade)) : p;
  });
}
/** Blends two stretches of equal length, weight 0 → 1 of the second. Joint by joint relative to its parent, so elbows stay hinges, and always the same way round, however far the two are apart. */
function crossfade(a: Pose[], b: Pose[], w: (k: number) => number): Pose[] {
  const A = a.map(toLocal), B = b.map(toLocal), keep = (list: Q4[][]) => { for (let k = 1; k < list.length; k++) list[k]!.forEach((q, i) => { if (qdot(q, list[k - 1]![i]!) < 0) list[k]![i] = q.map((v) => -v) as Q4; }); }; keep(A); keep(B);
  const same = A[0]!.map((_, i) => (A.reduce((v, q, k) => v + qdot(q[i]!, B[k]![i]!), 0) < 0 ? -1 : 1));
  return A.map((q, k) => {
    const t = w(k); return fromLocal(lerp3(a[k]!.root, b[k]!.root, t), q.map((x, i) => {
      const y = B[k]![i]!.map((v) => v * same[i]!) as Q4, d = clamp(qdot(x, y), -1, 1), h = Math.acos(d), n = Math.sin(h); if (n < 1e-3) return t < 0.5 ? x : y;
      const p = Math.sin((1 - t) * h) / n, r = Math.sin(t * h) / n; return qnorm([x[0] * p + y[0] * r, x[1] * p + y[1] * r, x[2] * p + y[2] * r, x[3] * p + y[3] * r]);
    }));
  });
}
/** The best closing stretch inside the allowed part of a recording; tries the recordings in turn, starting with this person's own. */
async function loopOf(c: Ctx, takes: string[], frames: number, lively: number, fade = 24): Promise<{ poses: Pose[]; source: string; note: string }> {
  const first = Math.floor(c.rand() * takes.length);
  for (let k = 0; k < takes.length; k++) {
    const t = parseTake(takes[(first + k) % takes.length]!), src = await c.read(t.name), w = window(src, frames, lively, c.rand, fade, src.map((_, f) => f >= t.from && f <= t.to));
    if (w) return { poses: w.poses, source: `${t.name} @${w.start}`, note: `gap ${w.gap.toFixed(2)}` };
  }
  throw new Error(`no ${frames} frames in ${takes.join(', ')}`);
}

// ---------------------------------------------------------------- surfaces

const bones = (...names: string[]) => new Set(names.map((n) => palette(N[n]!)));
const LIMB = (s: Side) => ['forearm', 'hand', 'thumb', 'thumbTip', 'index', 'indexTip', 'fingers', 'fingersTip'].map((n) => n + s);
const TORSO = bones('pelvis', 'spine', 'spine1', 'spine2', 'clavicleL', 'clavicleR'), HIPS = bones('pelvis', 'spine', 'spine1', 'spine2', 'clavicleL', 'clavicleR', 'thighL', 'thighR');

/** Points about `gap` apart on the skin and clothing that follow the given bones, for any pose. */
function surface(c: Ctx, part: Set<number>, gap = 0.014): (p: Pose) => Float32Array {
  const m = c.mesh, at = new Map<number, number>(), from: number[] = [], recipe: number[] = [], P = m.positions, own = (v: number) => part.has(m.joints[v * 4]!);
  const local = (v: number) => { let i = at.get(v); if (i === undefined) { at.set(v, (i = from.length)); from.push(v); } return i; };
  for (let t = 0; t < m.indices.length; t += 3) {
    const v = [m.indices[t]!, m.indices[t + 1]!, m.indices[t + 2]!] as const; if (!v.every(own)) continue;
    const l = v.map(local), e = Math.max(...[0, 1, 2].map((k) => Math.hypot(...[0, 1, 2].map((a) => P[v[k]! * 3 + a]! - P[v[(k + 1) % 3]! * 3 + a]!)))), n = clamp(Math.ceil(e / gap), 1, 12);
    for (let i = 0; i <= n; i++) for (let k = 0; k <= n - i; k++) recipe.push(l[0]!, l[1]!, l[2]!, i / n, k / n);
  }
  const sub = { positions: Float32Array.from(from.flatMap((v) => [P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!])), joints: Uint8Array.from(from.flatMap((v) => [...m.joints.subarray(v * 4, v * 4 + 4)])), weights: Uint8Array.from(from.flatMap((v) => [...m.weights.subarray(v * 4, v * 4 + 4)])) };
  return (p) => {
    const q = skinPoints(skinMatrices(c.body.rig, p), sub), out = new Float32Array((recipe.length / 5) * 3);
    for (let r = 0, o = 0; r < recipe.length; r += 5) { const u = recipe[r + 3]!, v = recipe[r + 4]!, w = 1 - u - v; for (let k = 0; k < 3; k++) out[o++] = q[recipe[r]! * 3 + k]! * u + q[recipe[r + 1]! * 3 + k]! * v + q[recipe[r + 2]! * 3 + k]! * w; }
    return out;
  };
}

/** The clothed body as a stack of 2 cm slices, each star-shaped around its middle. */
interface Hull { /** how deep a point is inside, negative outside */ depth: (p: V3) => number; /** level direction from the middle of the slice to the point */ out: (p: V3) => V3; /** foremost z near x, y */ front: (x: number, y: number) => number }
function hull(pts: Float32Array): Hull {
  const DY = 0.02, NA = 72, n = pts.length / 3; let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < n; i++) { y0 = Math.min(y0, pts[i * 3 + 1]!); y1 = Math.max(y1, pts[i * 3 + 1]!); }
  const ny = Math.ceil((y1 - y0) / DY) + 1, box = Array.from({ length: ny }, () => [Infinity, -Infinity, Infinity, -Infinity]), row = (y: number) => clamp(Math.floor((y - y0) / DY), 0, ny - 1);
  for (let i = 0; i < n; i++) { const b = box[row(pts[i * 3 + 1]!)]!, x = pts[i * 3]!, z = pts[i * 3 + 2]!; b[0] = Math.min(b[0]!, x); b[1] = Math.max(b[1]!, x); b[2] = Math.min(b[2]!, z); b[3] = Math.max(b[3]!, z); }
  const mid = box.map((b) => (b[0]! < b[1]! ? [(b[0]! + b[1]!) / 2, (b[2]! + b[3]!) / 2] : [0, 0])), r = new Float64Array(ny * NA), turn = (x: number, z: number) => ((Math.atan2(z, x) / (2 * Math.PI)) * NA + NA) % NA;
  for (let i = 0; i < n; i++) { const k = row(pts[i * 3 + 1]!), x = pts[i * 3]! - mid[k]![0]!, z = pts[i * 3 + 2]! - mid[k]![1]!, a = Math.floor(turn(x, z)) % NA; r[k * NA + a] = Math.max(r[k * NA + a]!, Math.hypot(x, z)); }
  for (let k = 0; k < ny; k++) { const line = r.slice(k * NA, (k + 1) * NA); if (!line.some((v) => v > 0)) continue; for (let a = 0; a < NA; a++) if (!line[a]) { let i = 1, j = 1; while (!line[(a - i + NA) % NA]) i++; while (!line[(a + j) % NA]) j++; r[k * NA + a] = (line[(a - i + NA) % NA]! * j + line[(a + j) % NA]! * i) / (i + j); } }
  const depth = (p: V3): number => { if (p[1] < y0 || p[1] > y1) return -1; const k = row(p[1]), x = p[0] - mid[k]![0]!, z = p[2] - mid[k]![1]!, t = turn(x, z) - 0.5, a = Math.floor(t), u = t - a; return r[k * NA + ((a + NA) % NA)]! * (1 - u) + r[k * NA + ((a + 1) % NA)]! * u - Math.hypot(x, z); };
  const out = (p: V3): V3 => { const m = mid[row(p[1])]!; return norm([p[0] - m[0]!, 0, p[2] - m[1]!]); };
  const front = (x: number, y: number): number => { let z = Infinity; for (let i = 0; i < n; i++) if (Math.abs(pts[i * 3]! - x) < 0.018 && Math.abs(pts[i * 3 + 1]! - y) < 0.02) z = Math.min(z, pts[i * 3 + 2]!); return z; };
  return { depth, out, front };
}

/** Largest value nearby, then smoothed: corrections come and go gently. The clip is a loop. */
function eased(need: number[], R = 6): number[] {
  const n = need.length, at = (a: number[], i: number) => a[((i % n) + n) % n]!, wide = need.map((_, f) => Math.max(...Array.from({ length: 2 * R + 1 }, (_, k) => at(need, f + k - R))));
  return wide.map((_, f) => { let a = 0, w = 0; for (let k = -R; k <= R; k++) { const g = Math.exp((-k * k) / (R * 1.5)); a += g * at(wide, f + k); w += g; } return a / w; });
}

/** Keeps forearms and hands out of the body and its clothes. Changes the poses. */
function clearBody(c: Ctx, poses: Pose[], sides: readonly Side[] = SIDES, margin = 0.006, part = HIPS): number {
  const torso = surface(c, part, 0.018), limb = { L: surface(c, bones(...LIMB('L')), 0.02), R: surface(c, bones(...LIMB('R')), 0.02) }; let worst = 0;
  for (let round = 0; round < 2; round++) {
    const hulls = poses.map((p) => hull(torso(p)));
    for (const s of sides) {
      const need: number[] = [], dir: V3[] = [];
      poses.forEach((p, f) => { const q = limb[s](p); let m = 0, d: V3 = [0, 0, 0]; for (let i = 0; i < q.length; i += 3) { const v: V3 = [q[i]!, q[i + 1]!, q[i + 2]!], e = hulls[f]!.depth(v) + margin; if (e > m) { m = e; d = hulls[f]!.out(v); } } need.push(m); dir.push(d); });
      const max = Math.max(...need); if (!round) worst = Math.max(worst, max); if (max < 0.001) continue;
      const n = poses.length, push = eased(need); poses.forEach((p, f) => {
        let d: V3 = [0, 0, 0]; for (let k = -8; k <= 8; k++) d = mad(d, dir[(f + k + n) % n]!, need[(f + k + n) % n]! + 1e-6); if (push[f]! < 1e-4 || len(d) < 1e-5) return;
        const j = joints(c.body.rig, p); solveLimb(c.body.rig, p, j, [`upperArm${s}`, `forearm${s}`, `hand${s}`], mad(j[N[`hand${s}`]!]!, norm(d), push[f]!));
      });
    }
  }
  return worst;
}

// ---------------------------------------------------------------- hands

const HAND = { L: LIMB('L').slice(1).map((n) => N[n]!), R: LIMB('R').slice(1).map((n) => N[n]!) };
const delta = (rig: Rig, p: Pose, n: string): Q4 => qmul(p.rot[N[n]!]!, qinv(rig.bindRot[N[n]!]!));
const turnHand = (p: Pose, s: Side, q: Q4): void => { for (const i of HAND[s]) p.rot[i] = qmul(q, p.rot[i]!); };

/** Bends an arm so that the wrist lies on `wrist` and the elbow points along `pole`. Both bones get the roll of a natural hinge: in this skeleton x runs along the bone and elbows turn about z. */
function reach(rig: Rig, p: Pose, s: Side, wrist: V3, pole: V3): void {
  const U = N[`upperArm${s}`]!, F = N[`forearm${s}`]!, S = joints(rig, p)[U]!, l1 = len(rig.offset[F]!), l2 = len(rig.offset[N[`hand${s}`]!]!), D = sub(wrist, S), d = clamp(len(D), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.997), u = norm(D), n = norm(mad(pole, u, -dot(pole, u)));
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), K = add(S, add(mul(u, x), mul(n, Math.sqrt(Math.max(0, l1 * l1 - x * x))))), a = norm(sub(K, S)), b = norm(sub(mad(S, u, d), K)), y = norm(mad(n, a, -dot(n, a))), z = cross(a, y);
  p.rot[U] = fromAxes(a, y, z); p.rot[F] = fromAxes(b, cross(z, b), z);
}
/** World orientation of a hand whose fingers point along `fingers` while the palm faces `palm`. */
function handTo(rig: Rig, s: Side, fingers: V3, palm: V3): Q4 {
  const y = norm(fingers), z = norm(mad(palm, y, -dot(palm, y))); return qmul(qmul(fromAxes(cross(y, z), y, z), qinv(handFrame(rig.bindPos, s).rot)), rig.bindRot[N[`hand${s}`]!]!);
}
const setHand = (p: Pose, s: Side, to: Q4): void => turnHand(p, s, qmul(to, qinv(p.rot[N[`hand${s}`]!]!)));
/** Opens the fingers of a hand towards the flat hand of the bind pose, `t` = 1 is flat. */
function straighten(rig: Rig, p: Pose, s: Side, t: number): void { const d = delta(rig, p, `hand${s}`); for (const n of ['index', 'indexTip', 'fingers', 'fingersTip']) { const i = N[n + s]!; p.rot[i] = slerp(p.rot[i]!, qmul(d, rig.bindRot[i]!), t); } }
/**
 * Gives a hand a shape, whatever way it points: how far fingers bend away from the flat hand of the bind pose, in radians for the first
 * joint and in total for the tip. The thumb also turns about the line of the fingers and towards them.
 */
function shape(rig: Rig, p: Pose, s: Side, joint: Record<string, [bend: number, roll?: number, close?: number]>): void {
  const F = handFrame(rig.bindPos, s), D = delta(rig, p, `hand${s}`), x = cross(F.y, F.z), o = s === 'R' ? -1 : 1;
  for (const [n, [a, b = 0, e = 0]] of Object.entries(joint)) { const i = N[n + s]!; p.rot[i] = qmul(qmul(D, qexp(add(add(mul(x, a), mul(F.y, o * b)), mul(F.z, o * e)))), rig.bindRot[i]!); }
}
/** Wrist to knuckles. */
const palmSize = (rig: Rig, s: Side) => dist(rig.bindPos[N[`hand${s}`]!]!, mul(add(rig.bindPos[N[`index${s}`]!]!, rig.bindPos[N[`fingers${s}`]!]!), 0.5));
const lips = (c: Ctx, p: Pose, j: V3[]): V3 => add(j[N.head!]!, qrot(delta(c.body.rig, p, 'head'), sub(c.mouth, c.body.rig.bindPos[N.head!]!)));
const nudge = (rig: Rig, p: Pose, s: Side, by: V3): void => { const j = joints(rig, p); solveLimb(rig, p, j, [`upperArm${s}`, `forearm${s}`, `hand${s}`], add(j[N[`hand${s}`]!]!, by)); };

/** Direction of a handle held in the closed right hand, bind space of the hand. */
export function handleAxis(rig: Rig): V3 { const f = handFrame(rig.bindPos, 'R'); return norm(mul(cross(f.y, f.z), dot(cross(f.y, f.z), sub(rig.bindPos[N.indexR!]!, rig.bindPos[N.fingersR!]!)) > 0 ? 1 : -1)); }

/** Feet flat and still, personal posture, hips over the origin. `arms` spreads hanging arms. */
const stand = (c: Ctx, poses: Pose[], arms = c.arms * 0.6, chin = c.chin): Pose[] => centre(plantStanding(c.body, poses).map((p) => stance(p, c.lean, chin, arms)));

// ---------------------------------------------------------------- the clips

/** Standing about: queues and laughing company. */
const idle = (lively: number, fade: number): Maker => async (c, frames, takes) => {
  const l = await loopOf(c, takes, frames, lively, fade), poses = stand(c, l.poses), deep = clearBody(c, poses);
  return { poses, source: l.source, note: `${l.note} hands pushed ${(deep * 100).toFixed(1)} cm` };
};

// ---------------------------------------------------------------- dancing

/** Frames between two low points of the hips as danced, and how many beats that is. */
const TEMPO: Record<string, [frames: number, beats: 1 | 2]> = { f_dancing_neutral: [27.3, 2], f_dancing_affective: [32.5, 2], f_dancing_cool: [24.3, 2], m_dancing_neutral: [13.4, 1], m_dancing_cool: [27, 2], m_dancing_aggressive: [27, 2], m_dancing_sexy: [26.8, 2] };
const BEAT = 15; // frames, 120 beats per minute

/** The moments when the hips are lowest, about `period` frames apart: the chain of low points that is deepest and most regular. */
function bounces(height: number[], period: number): number[] {
  const n = height.length, blur = (s: number) => height.map((_, i) => { let a = 0, w = 0; for (let k = -Math.ceil(s * 3); k <= s * 3; k++) { const e = Math.exp((-k * k) / (2 * s * s)); a += e * height[clamp(i + k, 0, n - 1)]!; w += e; } return a / w; });
  const y = blur(1.5), slow = blur(period * 0.45), h = y.map((v, i) => v - slow[i]!), sd = Math.sqrt(h.reduce((a, v) => a + v * v, 0) / n), best = new Float64Array(n), prev = new Int32Array(n).fill(-1);
  for (let t = 0; t < n; t++) {
    let b = 0; for (let q = Math.max(0, Math.floor(t - 1.18 * period)); q <= t - 0.84 * period; q++) { const v = best[q]! - 16 * ((t - q) / period - 1) ** 2; if (v > b) { b = v; prev[t] = q; } }
    best[t] = b - h[t]! / sd;
  }
  let e = n - 1; for (let t = n - Math.ceil(period); t < n; t++) if (best[t]! > best[e]!) e = t;
  const out: number[] = []; for (let t = e; t >= 0; t = prev[t]!) out.push(t);
  return out.reverse().map((t) => { if (t < 1 || t > n - 2) return t; const d = y[t - 1]! - 2 * y[t]! + y[t + 1]!; return d > 1e-9 ? t + clamp((y[t - 1]! - y[t + 1]!) / (2 * d), -0.5, 0.5) : t; });
}

/** Eight beats of a dance, re-timed so that every low point falls on a beat (frames 0, 30, 60, 90 or every 15), closed over the last two beats. */
const dance: Maker = async (c, frames, takes) => {
  const t = parseTake(pick(takes, c.rand)), src = await c.read(t.name), rig = c.body.rig, [period, per] = TEMPO[t.name]!, low = bounces(src.map((p) => p.root[1]), period), K = frames / BEAT / per, ids = ['root', 'spine2', 'neck', 'head', 'upperArmL', 'forearmL', 'handL', 'upperArmR', 'forearmR', 'handR', 'thighL', 'calfL', 'thighR', 'calfR'].map((b) => N[b]!);
  // recorded time as a smooth function of the count of low points
  const slope = low.map((_, i) => (i && i < low.length - 1 ? (low[i + 1]! - low[i - 1]!) / 2 : period)), when = (u: number) => { const i = clamp(Math.floor(u), 0, low.length - 2), x = u - i, a = low[i]!, b = low[i + 1]!; return (2 * x ** 3 - 3 * x * x + 1) * a + (x ** 3 - 2 * x * x + x) * slope[i]! + (3 * x * x - 2 * x ** 3) * b + (x ** 3 - x * x) * slope[i + 1]!; };
  const at = (u: number) => sample(src, when(u)), feet = (p: Pose) => { const j = joints(rig, p); return ['footL', 'footR', 'toeL', 'toeR'].map((b) => j[N[b]!]!); };
  // starts from which eight beats lead back to nearly the same pose without much stretching; one of the best is this person's
  const starts: { i: number; cost: number; gap: number; step: number; stretch: number }[] = [];
  for (let i = 1; i + K < low.length; i++) if (low[i]! >= t.from - 1 && low[i + K]! <= t.to + 1) {
    let g = 0, step = 0; for (const u of [-0.75, -0.5, -0.25, 0]) { const a = at(i + u), b = at(i + K + u), move = feet(a).map((v, k) => sub(feet(b)[k]!, v)), m = mul(move.reduce(add), 1 / 4); g += ids.reduce((v, k) => v + angle(a.rot[k]!, b.rot[k]!) ** 2, 0); step = Math.max(step, ...move.map((v) => dist(v, m))); }
    const stretch = frames / (low[i + K]! - low[i]!), uneven = Math.max(...Array.from({ length: K }, (_, k) => Math.abs((BEAT * per) / (low[i + k + 1]! - low[i + k]!) - 1)));
    starts.push({ i, gap: Math.sqrt(g / 4), step, stretch, cost: Math.sqrt(g / 4) + step * 8 + Math.max(0, uneven - 0.1) * 4 + Math.max(0, Math.abs(stretch - 1) - 0.1) * 30 });
  }
  if (!starts.length) throw new Error(`${t.name}: no ${K} bounces from ${t.from} to ${t.to}`);
  starts.sort((a, b) => a.cost - b.cost); const { i: first, gap, step, stretch } = pick(starts.filter((v) => v.cost < starts[0]!.cost + 0.6), c.rand);
  // whatever the dancer has travelled in these beats is taken back evenly; the steps absorb it
  const A = feet(at(first)), B = feet(at(first + K)), drift = mul(A.reduce((v, a, i) => add(v, sub(B[i]!, a)), [0, 0, 0] as V3), 1 / 4), fade = 2 * BEAT, one = (f: number, back = 0): Pose => { const p = at(first + f / (BEAT * per) - back), u = f / frames - back / K; return { root: [p.root[0] - drift[0] * u, p.root[1], p.root[2] - drift[2] * u], rot: p.rot }; };
  const start = frames - fade, tail = Array.from({ length: fade }, (_, k) => start + k), loop = [...Array.from({ length: start }, (_, f) => one(f)), ...crossfade(tail.map((f) => one(f)), tail.map((f) => one(f, K)), (k) => smooth((k + 1) / (fade + 1)))], poses = centre(plantSteps(c.body, loop).map((p) => stance(p, c.lean * 0.5, c.chin * 0.5, 0))), deep = clearBody(c, poses, SIDES, 0.004);
  return { poses, source: `${t.name} @${low[first]!.toFixed(0)}-${low[first + K]!.toFixed(0)}`, note: `time ×${stretch.toFixed(2)} gap ${gap.toFixed(2)} feet ${(step * 100).toFixed(1)} cm hands pushed ${(deep * 100).toFixed(1)} cm` };
};

// ---------------------------------------------------------------- drinking and smoking

/** One sip each: reaching up, a short stay at the mouth, going down, a rest. The long pauses of the recordings are cut out. */
const SIPS: Record<string, [number, number][][]> = { f_drink_drinking: [[[5, 115], [195, 300]], [[22, 112], [198, 340]]], m_drink_drinking: [[[60, 165], [246, 345]], [[70, 160], [250, 372]]] };

/** A glass in the right hand, upright in front of the belly, once per loop to the lips. */
const drink: Maker = async (c, frames, takes) => {
  const name = pick(takes, c.rand), cuts = pick(SIPS[name]!, c.rand), rig = c.body.rig, G = FURNITURE.glass, shaft = handleAxis(rig), palm = sub(handFrame(rig.bindPos, 'R').palm, rig.bindPos[N.handR!]!), poses = stand(c, splice(await c.read(name), cuts, frames, 12), 0, c.chin * 0.5);
  clearBody(c, poses, ['R'], 0.03);
  for (const p of poses) {
    // the recorded glass is empty and tipped over; from a full one people sip at half the angle, and at rest it stands upright
    const was = qrot(delta(rig, p, 'handR'), shaft), tip = 0.85 * smooth((Math.acos(clamp(was[1], -1, 1)) - 0.25) / 1);
    for (let k = 0; k < 3; k++) {
      const j = joints(rig, p), m = lips(c, p, j), D = delta(rig, p, 'handR'), grip = add(j[N.handR!]!, qrot(D, palm)), h = norm([m[0] - grip[0], 0, m[2] - grip[2]]), up: V3 = [h[0] * Math.sin(tip), Math.cos(tip), h[2] * Math.sin(tip)], near: V3 = [h[0] * Math.cos(tip), -Math.sin(tip), h[2] * Math.cos(tip)];
      turnHand(p, 'R', qbetween(qrot(D, shaft), up));
      const held = add(j[N.handR!]!, qrot(delta(rig, p, 'handR'), palm)); nudge(rig, p, 'R', mul(sub(m, add(held, add(mul(up, G.rim), mul(near, G.radius)))), smooth((tip - 0.3) / 0.5)));
    }
  }
  return { poses, source: name, note: `cuts ${cuts.map((q) => q.join('-')).join(' + ')}` };
};

/** Takes out part of a sideways tilt of the head. */
function level(rig: Rig, p: Pose, t: number): Pose { const o = clonePose(p), u = qrot(delta(rig, p, 'head'), [0, 1, 0]), q = qbetween(u, norm([u[0] * (1 - t), u[1], u[2]])); for (const n of ['head', 'jaw']) o.rot[N[n]!] = qmul(q, o.rot[N[n]!]!); o.rot[N.neck!] = qmul(slerp([0, 0, 0, 1], q, 0.5), o.rot[N.neck!]!); return o; }

/** The other arm across the belly carries the elbow; the forearm swings from beside the face to the lips and back. */
const smoke: Maker = async (c, frames, takes) => {
  const t = parseTake(pick(takes, c.rand)), rig = c.body.rig, poses = stand(c, splice(await c.read(t.name), [[t.from, t.to]], frames, 24), 0, c.chin * 0.5).map((p) => level(rig, p, 0.6)), deep = clearBody(c, poses, SIDES, 0.004, TORSO);
  const A = averagePose(poses), j = joints(rig, A), S = j[N.upperArmR!]!, E = j[N.forearmR!]!, size = palmSize(rig, 'R'), l2 = len(rig.offset[N.handR!]!), arm = ['upperArmR', 'forearmR', ...LIMB('R').slice(1)].map((n) => N[n]!), chest = qinv(A.rot[N.spine2!]!);
  // two holds on the average body: smoke at the lips, palm to the face, and the hand dropped back beside it
  const near = clonePose(A), rest = clonePose(A), H = delta(rig, A, 'head'), fingers = qrot(H, norm([-0.66, 0.7, 0.2])), palm = qrot(H, norm([0.1, -0.25, 1])), wrist = (m: V3) => sub(sub(m, mul(fingers, size * 1.7)), mul(palm, 0.022));
  // a cigarette between the first two fingers
  shape(rig, near, 'R', { index: [0.12], indexTip: [0.32], fingers: [0.3], fingersTip: [0.8], thumb: [0.35, 0.3, 0.2], thumbTip: [0.55, 0.4, 0.3] });
  shape(rig, rest, 'R', { index: [0.35], indexTip: [0.8], fingers: [0.62], fingersTip: [1.4], thumb: [0.45, 0.45, 0.3], thumbTip: [0.75, 0.6, 0.4] });
  reach(rig, near, 'R', wrist(lips(c, A, j)), sub(E, S)); setHand(near, 'R', handTo(rig, 'R', fingers, palm));
  const up = norm([0.42, 0.82, -0.4]); reach(rig, rest, 'R', mad(E, up, l2), sub(E, S)); setHand(rest, 'R', handTo(rig, 'R', [0.3, 0.8, -0.05], [-0.8, 0.15, 0.5]));
  poses.forEach((p, f) => {
    const u = f / frames, s = smooth((u - 0.12) / 0.17) * (1 - smooth((u - 0.5) / 0.2)), d = qmul(p.rot[N.spine2!]!, chest); for (const i of arm) p.rot[i] = qmul(d, slerp(rest.rot[i]!, near.rot[i]!, s));
    // the head comes to meet the hand and lifts a little to breathe out
    const nod = qaxis([1, 0, 0], -0.07 * s + 0.09 * smooth((u - 0.62) / 0.1) * (1 - smooth((u - 0.8) / 0.15))); for (const n of ['head', 'jaw']) p.rot[N[n]!] = qmul(nod, p.rot[N[n]!]!);
    const q = joints(rig, p), h = delta(rig, p, 'handR'), at = q[N.handR!]!, tipOf = add(add(at, mul(qrot(h, qrot(qinv(delta(rig, near, 'handR')), fingers)), size * 1.7)), mul(qrot(h, qrot(qinv(delta(rig, near, 'handR')), palm)), 0.022)); nudge(rig, p, 'R', mul(sub(lips(c, p, q), tipOf), s * s));
  });
  return { poses, source: `${t.name} @${t.from}`, note: `hands pushed ${(deep * 100).toFixed(1)} cm` };
};

// ---------------------------------------------------------------- crossed arms

const ARM = (s: Side) => [`clavicle${s}`, `upperArm${s}`, ...LIMB(s)].map((n) => N[n]!);
/** How far a sleeve stands off its bone along most of its length. */
function girth(c: Ctx, bone: string, next: string): number {
  const B = c.body.rig.bindPos, P = c.mesh.positions, a = B[N[bone]!]!, d = sub(B[N[next]!]!, a), l = len(d), u = mul(d, 1 / l), r: number[] = [];
  for (let v = 0; v < P.length / 3; v++) if (c.mesh.joints[v * 4] === palette(N[bone]!)) { const p = sub([P[v * 3]!, P[v * 3 + 1]!, P[v * 3 + 2]!], a), t = dot(p, u); if (t > 0.3 * l && t < 0.95 * l) r.push(len(mad(p, u, -t))); }
  return r.sort((x, y) => x - y)[Math.floor(r.length * 0.65)] ?? 0.04;
}
/** Distance from a point to the line between a and b, and where on it. */
const toLine = (p: V3, a: V3, b: V3): [number, number] => { const d = sub(b, a), t = clamp(dot(sub(p, a), d) / dot(d, d), 0, 1); return [dist(p, mad(a, d, t)), t]; };

/** Crosses the arms of one pose: the inner forearm lies on the chest with its hand behind the other elbow, the outer one lies on it, palm on the upper arm. Twelve angles, found by trial. */
function fold(c: Ctx, A: Pose, inner: Side): { held: Pose; cost: number } {
  const rig = c.body.rig, outer: Side = inner === 'L' ? 'R' : 'L', held = clonePose(A), f = qrot(delta(rig, A, 'spine2'), [0, 0, -1]), yaw = qaxis([0, 1, 0], Math.atan2(-f[0], -f[2])), size = palmSize(rig, 'L');
  for (const s of SIDES) for (const i of ARM(s)) held.rot[i] = qmul(qaxis([0, 1, 0], s === 'L' ? -0.12 : 0.12), held.rot[i]!); // shoulders come forward
  const j = joints(rig, held), chest = hull(surface(c, TORSO, 0.012)(A)), gu = Math.min(0.07, girth(c, 'upperArmL', 'forearmL')), gf = Math.min(0.05, girth(c, 'forearmL', 'handL')), l1 = len(rig.offset[N.forearmL!]!), l2 = len(rig.offset[N.handL!]!);
  /** shoulder, elbow, wrist, knuckles, finger tips */
  const arm = (x: number[], s: Side): [V3, V3, V3, V3, V3] => {
    const o = s === 'L' ? -1 : 1, dir = (out: number, up: number, front: number) => qrot(yaw, [out * o, up, -front]), across = (a: number, b: number) => dir(-Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), S = j[N[`upperArm${s}`]!]!;
    const E = mad(S, dir(Math.sin(x[1]!), -Math.cos(x[0]!) * Math.cos(x[1]!), Math.sin(x[0]!) * Math.cos(x[1]!)), l1), W = mad(E, across(x[2]!, x[3]!), l2), h = across(x[4]!, x[5]!); return [S, E, W, mad(W, h, size), mad(W, h, size * 1.95)];
  };
  const cm = (d: number) => (d > 0 ? (d * 100) ** 2 : 0), touch = (d: number) => cm(d) + 0.15 * cm(-d), F = gf * 0.8, front = qrot(yaw, [0, 0, -1]); // d > 0: too deep; cloth gives a fifth
  const cost = (x: number[]): number => {
    const I = arm(x.slice(0, 6), inner), O = arm(x.slice(6), outer); let v = 0;
    for (const a of [I, O]) {
      for (const t of [0.5, 0.75, 1]) v += cm(chest.depth(lerp3(a[0], a[1], t)) + gu * 0.7);
      for (const t of [0.2, 0.4, 0.6, 0.8, 1]) { const d = chest.depth(lerp3(a[1], a[2], t)) + F * (1 - 0.2 * t); v += a === I && t > 0.5 ? touch(d) : cm(d); }
      v += (Math.max(0, Math.acos(clamp(dot(norm(sub(a[2], a[1])), norm(sub(a[3], a[2]))), -1, 1)) - 0.5) * 25) ** 2;
    }
    // the inner hand lies on the ribs and ends at the other upper arm, behind the outer forearm
    for (const p of [I[3], I[4]]) v += touch(chest.depth(p) + 0.014) + cm(F + 0.012 - toLine(p, O[1], O[2])[0]);
    const [tip, up] = toLine(I[4], O[0], O[1]); v += touch(gu * 0.7 - tip) + 0.3 * cm(Math.abs(up - 0.65) * l1);
    // the outer forearm rests on the inner one, its palm on the front of the inner arm
    let near = Infinity, order = 0; for (let k = 0; k <= 8; k++) { const p = lerp3(O[1], O[2], k / 8), [d, t] = toLine(p, I[1], I[2]); if (d < near) { near = d; order = dot(sub(p, lerp3(I[1], I[2], t)), front); } }
    v += touch(F * 2 - near) + 2 * cm(F * 1.4 - order); for (const p of [O[3], O[4]]) v += cm(chest.depth(p) + 0.016);
    const [k, at] = toLine(O[3], I[0], I[1]), side = norm(sub(O[3], lerp3(I[0], I[1], at))); v += 2 * cm(Math.abs(k - gu - 0.016)) + touch(gu + 0.008 - toLine(O[4], I[0], I[1])[0]) + 0.4 * cm(Math.abs(at - 0.62) * l1) + (Math.max(0, 0.75 - dot(side, front)) * 12) ** 2;
    for (const o of [0, 6]) v += ((x[o]! - 0.6) * 5) ** 2 + ((x[o + 1]! - 0.12) * 6) ** 2 + ((x[o + 3]! - 0.15) * 14) ** 2;
    return v;
  };
  let x: number[] = [], best = Infinity; const rand = c.rand, T = 5000;
  for (let go = 0; go < 3; go++) {
    let y = [0.6, 0.12, 0.3, 0.2, -0.2, 0.1, 0.6, 0.12, 0.6, 0.2, -0.6, 0.1].map((v) => v + (go ? (rand() - 0.5) * 0.5 : 0)), b = cost(y);
    for (let k = 0; k < T; k++) { const s = 0.4 * (1 - k / T) ** 2 + 0.003, z = y.map((v) => (rand() < 0.35 ? v + (rand() - 0.5) * 2 * s : v)), q = cost(z); if (q < b) { b = q; y = z; } }
    if (b < best) { best = b; x = y; }
  }
  const I = arm(x.slice(0, 6), inner), O = arm(x.slice(6), outer);
  for (const [s, a] of [[inner, I], [outer, O]] as const) reach(rig, held, s, a[2], sub(a[1], a[0]));
  straighten(rig, held, inner, 0.6); setHand(held, inner, handTo(rig, inner, sub(I[4], I[2]), mul(chest.out(I[3]), -1)));
  const [, at] = toLine(O[3], I[0], I[1]); setHand(held, outer, handTo(rig, outer, sub(O[4], O[2]), sub(lerp3(I[0], I[1], at), O[3])));
  return { held, cost: best };
}
/** Arms and shoulders of a held pose, carried by the chest. Changes the poses. */
const carry = (poses: Pose[], held: Pose, sides: readonly Side[] = SIDES): void => { const S = N.spine2!, back = qinv(held.rot[S]!); for (const p of poses) { const d = qmul(p.rot[S]!, back); for (const s of sides) for (const i of ARM(s)) p.rot[i] = qmul(d, held.rot[i]!); } };

const folded: Maker = async (c, frames, takes) => {
  const l = await loopOf(c, takes, frames, 0.2, 30), poses = stand(c, l.poses, 0), { held, cost } = fold(c, averagePose(poses), c.rand() < 0.6 ? 'L' : 'R'); carry(poses, held);
  return { poses, source: l.source, note: `${l.note} fit ${cost.toFixed(1)}` };
};

// ---------------------------------------------------------------- against a wall

const LEGS = SIDES.map((s) => ['thigh', 'calf', 'foot', 'toe'].map((n) => N[n + s]!)), UPPER = Object.values(N).filter((i) => !LEGS.flat().includes(i)), NAMES = Object.keys(N);
const legLength = (rig: Rig) => len(rig.offset[N.calfL!]!) + len(rig.offset[N.footL!]!);
/** Does cloth span the gap between the thighs (skirts, dresses, long coats)? */
const skirted = (c: Ctx): boolean => {
  const B = c.body.rig.bindPos, hip = B[N.thighL!]!, P = c.mesh.positions, I = c.mesh.indices, y0 = B[N.calfL!]![1], y1 = lerp3(hip, B[N.calfL!]!, 0.32)[1]; let n = 0;
  for (let t = 0; t < I.length; t += 3) { const v = [I[t]! * 3, I[t + 1]! * 3, I[t + 2]! * 3], x = v.map((i) => P[i]!); if (Math.min(...x) < 0 && Math.max(...x) > 0 && v.every((i) => P[i + 1]! > y0 && P[i + 1]! < y1)) n++; }
  return n > 2;
};

/** Seat and shoulder blades on the wall, one foot out in front carrying the weight, the other sole on the wall or, in long clothes and for some others, crossed over the ankle. */
const lean: Maker = async (c, frames, takes) => {
  const rig = c.body.rig, body = c.body, l = await loopOf(c, takes, frames, 0.1, 30), still = averagePose(l.poses), wall = FURNITURE.wall - 0.003, [s, w] = c.rand() < 0.5 ? (['L', 'R'] as const) : (['R', 'L'] as const), o = s === 'L' ? -1 : 1, L = legLength(rig), k = L / 0.85;
  const crossed = skirted(c) || c.rand() < 0.35, arms = c.rand() < 0.4, poses = l.poses.map((p) => stance(blendPose(still, p, 0.5), 0, c.chin, c.arms * 0.5)), back = surface(c, HIPS, 0.02);
  const rear = (q: Float32Array, lo: number, hi: number): V3 => { let b: V3 = [0, 0, -Infinity]; for (let i = 0; i < q.length; i += 3) if (q[i + 1]! > lo && q[i + 1]! < hi && q[i + 2]! > b[2]) b = [q[i]!, q[i + 1]!, q[i + 2]!]; return b; };
  // the trunk is turned until both places touch together
  const m = averagePose(poses), q = back(m), top = joints(rig, m)[N.upperArmL!]![1], a = rear(q, m.root[1] - 0.1, m.root[1] + 0.08), b = rear(q, top - 0.24, top), turn = qaxis([1, 0, 0], -Math.atan2(b[2] - a[2], b[1] - a[1]));
  for (const p of poses) for (const i of UPPER) p.rot[i] = qmul(turn, p.rot[i]!);
  // where the feet are
  const foot: Record<Side, Q4> = { L: footDelta(body, 'L', 0.14, 0, 0), R: footDelta(body, 'R', -0.14, 0, 0) }, ankle: Record<Side, V3> = { L: [0, 0, 0], R: [0, 0, 0] }, ends = (n: Side) => contacts(body, n, foot[n], foot[n]);
  foot[w] = crossed ? footDelta(body, w, o * 0.1, -0.85, 0) : footDelta(body, w, 0, -Math.PI / 2, 0);
  ankle[s] = [o * 0.07, -Math.min(...ends(s).map((v) => v[1])), -0.04]; ankle[w] = crossed ? [o * 0.175, -Math.min(...ends(w).map((v) => v[1])), -0.17 * k] : [-o * 0.1, 0.4 * k, wall - Math.max(...ends(w).map((v) => v[2]))];
  const base = poses.map(clonePose), stand = (f: number, z: number): Pose => {
    const p = clonePose(base[f]!); p.root = [o * 0.025, p.root[1], z]; const H = joints(rig, p)[N[`thigh${s}`]!]!, A = ankle[s]; p.root[1] += A[1] + Math.sqrt((L * 0.994) ** 2 - (H[0] - A[0]) ** 2 - (H[2] - A[2]) ** 2) - H[1];
    p.rot[N[`thigh${w}`]!] = qmul(qaxis([1, 0, 0], 0.5), p.rot[N[`thigh${w}`]!]!); p.rot[N[`calf${w}`]!] = qmul(qaxis([1, 0, 0], -0.5), p.rot[N[`calf${w}`]!]!);
    for (const n of SIDES) { solveLimb(rig, p, joints(rig, p), [`thigh${n}`, `calf${n}`, `foot${n}`], ankle[n]); for (const b of ['foot', 'toe']) p.rot[N[b + n]!] = qmul(foot[n], rig.bindRot[N[b + n]!]!); }
    return p;
  };
  let z = poses.map(() => 0.15); for (let round = 0; round < 3; round++) { const off = z.map((v, f) => { const p = stand(f, v); return v + wall - rear(back(p), p.root[1] - 0.1, 9)[2]; }); z = off; }
  z.forEach((v, f) => { poses[f] = stand(f, v); });
  // arms crossed, or hanging clear of the wall
  let deep = 0, note = '';
  if (arms) { const h = fold(c, averagePose(poses), c.rand() < 0.6 ? 'L' : 'R'); carry(poses, h.held); note = ` arms crossed, fit ${h.cost.toFixed(1)}`; }
  else {
    for (const n of SIDES) { const limb = surface(c, bones(...ARM(n).slice(1).map((i) => NAMES[i]!)), 0.02); for (let r = 0; r < 4; r++) { const x = Math.max(...poses.map((p) => rear(limb(p), 0, 9)[2])) - wall + 0.012; if (x < 0.001) break; for (const p of poses) for (const i of ARM(n).slice(1)) p.rot[i] = qmul(qaxis([1, 0, 0], x / 0.3), p.rot[i]!); } }
    deep = clearBody(c, poses, SIDES, 0.004); note = ` hands pushed ${(deep * 100).toFixed(1)} cm`;
  }
  return { poses, source: l.source, note: `${l.note} ${crossed ? 'feet crossed' : 'foot on the wall'}${note}` };
};

// ---------------------------------------------------------------- tables, bars, counters

type Floor = (x: number, z: number) => number;
/** Lifts hands and forearms that dip into a surface; `floor` is its height at x, z. Changes the poses. */
function clearAbove(c: Ctx, poses: Pose[], floor: Floor, sides: readonly Side[] = SIDES, margin = 0.003): number {
  let worst = 0; for (const s of sides) {
    const limb = surface(c, bones(...LIMB(s)), 0.02);
    for (let round = 0; round < 3; round++) {
      const need = poses.map((p) => { const q = limb(p); let m = 0; for (let i = 0; i < q.length; i += 3) { const d = floor(q[i]!, q[i + 2]!) + margin - q[i + 1]!; if (d > m && d < 0.2) m = d; } return m; }), max = Math.max(...need);
      if (!round) worst = Math.max(worst, max); if (max < 5e-4) break; eased(need).forEach((d, f) => { if (d > 1e-5) nudge(c.body.rig, poses[f]!, s, [0, d, 0]); });
    }
  }
  return worst;
}
const topOf = (t: { top: number; edge: number }): Floor => (_, z) => (z < -t.edge ? t.top : -9);
/** Lays hands that rest beyond the edge of the recorded table on ours: shifts the whole movement by the usual height of the hand above it. */
function layOn(c: Ctx, poses: Pose[], t: { top: number; edge: number }, sides: readonly Side[] = SIDES): string {
  return sides.map((s) => {
    const limb = surface(c, bones(...LIMB(s)), 0.02), low = poses.map((p) => { const q = limb(p); let y = 9; for (let i = 0; i < q.length; i += 3) if (q[i + 2]! < -t.edge) y = Math.min(y, q[i + 1]!); return y; }).sort((a, b) => a - b), rest = low[Math.floor(low.length * 0.3)]!, by = t.top + 0.004 - rest;
    if (Math.abs(by) < 0.16) for (const p of poses) nudge(c.body.rig, p, s, [0, by, 0]); return `${s} ${Math.abs(by) < 0.16 ? (by * 100).toFixed(1) : '-'}`;
  }).join(' ');
}
/** Height of the lap: thighs and clothes of a sitting pose, seen from above in 2 cm squares. */
function lapOf(c: Ctx, p: Pose): Floor {
  const q = surface(c, bones('thighL', 'thighR', 'pelvis'), 0.01)(p), m = new Map<number, number>(), key = (x: number, z: number) => Math.floor(x / 0.02) * 4096 + Math.floor(z / 0.02);
  for (let i = 0; i < q.length; i += 3) { const k = key(q[i]!, q[i + 2]!); m.set(k, Math.max(m.get(k) ?? -9, q[i + 1]!)); }
  return (x, z) => m.get(key(x, z)) ?? -9;
}

const atTable: Maker = async (c, frames, takes) => {
  const l = await loopOf(c, takes, frames, 0.35), poses = sitDown(c.body, l.poses, c.seat, c.seatHeight, undefined, c.looks), T = FURNITURE.table, by = layOn(c, poses, T), deep = clearAbove(c, poses, topOf(T));
  return { poses, source: l.source, note: `${l.note} hands to the top ${by} cm, lifted ${(deep * 100).toFixed(1)} cm` };
};

/** Legs of somebody sitting still, trunk and gestures of somebody standing and talking: one hand talks, the other mostly rests in the lap. The head stays as level as it was. */
const sitTalk: Maker = async (c, frames, takes) => {
  const chair = await loopOf(c, takes.slice(0, 1), frames, 0), poses = sitDown(c.body, chair.poses, c.seat, c.seatHeight, undefined, c.looks), l = await loopOf(c, takes.slice(1), frames, 0.1), rig = c.body.rig, S = N.spine2!, seated = averagePose(poses), mean = averagePose(l.poses), busy = pick([...SIDES], c.rand);
  const f = qrot(delta(rig, mean, 'spine2'), [0, 0, -1]), face = qaxis([0, 1, 0], -Math.atan2(-f[0], -f[2]));
  poses.forEach((p, i) => {
    const t = l.poses[i]!, rest = qinv(p.rot[S]!); for (const n of ['spine', 'spine1', 'spine2']) { const k = N[n]!, d = qmul(qmul(face, qmul(t.rot[k]!, qinv(mean.rot[k]!))), qinv(face)); p.rot[k] = qmul(slerp([0, 0, 0, 1], d, 0.6), seated.rot[k]!); }
    const chest = qmul(p.rot[S]!, qinv(t.rot[S]!)), lap = qmul(p.rot[S]!, rest); for (const s of SIDES) for (const k of ARM(s)) p.rot[k] = slerp(qmul(lap, p.rot[k]!), qmul(chest, t.rot[k]!), s === busy ? 0.85 : 0.12);
    for (const [n, w] of [['neck', 0.5], ['head', 0.85], ['jaw', 0.85]] as const) { const k = N[n]!; p.rot[k] = slerp(qmul(chest, t.rot[k]!), qmul(face, t.rot[k]!), w); }
  });
  const lift = clearAbove(c, poses, lapOf(c, averagePose(poses)), SIDES, 0.006), deep = clearBody(c, poses, SIDES, 0.004, TORSO);
  return { poses, source: `${l.source} on ${chair.source}`, note: `${l.note} lifted ${(lift * 100).toFixed(1)} cm, pushed ${(deep * 100).toFixed(1)} cm` };
};

/** On a bar stool: feet on the ring, right forearm on the bar, left hand on the thigh. */
const sitHigh: Maker = async (c, frames, takes) => {
  const rig = c.body.rig, body = c.body, U = FURNITURE, l = await loopOf(c, takes, frames, 0.2), k = legLength(rig) / 0.85, poses = sitDown(body, l.poses, (p) => c.seat(p, 0.17), U.stool.seat);
  for (const s of SIDES) {
    // the arch of the shoe lies on the ring
    const o = s === 'L' ? -1 : 1, foot = footDelta(body, s, -o * 0.12, -0.12, 0), A = rig.bindPos[N[`foot${s}`]!]!, arch = qrot(foot, sub(mul(add(body.soles[s].heel, body.soles[s].ball), 0.5), A)), ankle: V3 = [o * 0.095 * k, U.stool.ring + 0.004 - arch[1], -U.stool.radius - arch[2]];
    for (const p of poses) { solveLimb(rig, p, joints(rig, p), [`thigh${s}`, `calf${s}`, `foot${s}`], ankle); for (const b of ['foot', 'toe']) p.rot[N[b + s]!] = qmul(foot, rig.bindRot[N[b + s]!]!); }
  }
  const by = layOn(c, poses, U.bar, ['R']), lift = clearAbove(c, poses, topOf(U.bar), ['R']);
  const m = averagePose(poses), j = joints(rig, m), H = j[N.thighL!]!, K = j[N.calfL!]!, lap = lapOf(c, m), at = lerp3(H, K, 0.6), along = norm(sub(K, H)), fingers = norm([along[0] + 0.35, along[1], along[2]]), on: V3 = [at[0], lap(at[0], at[2]) + 0.016, at[2]], palm: V3 = norm(mad([0, -1, 0], fingers, fingers[1])), wrist = mad(on, fingers, -palmSize(rig, 'L') * 0.9);
  for (const p of poses) { reach(rig, p, 'L', wrist, [-0.8, -0.2, 0.55]); setHand(p, 'L', handTo(rig, 'L', fingers, palm)); straighten(rig, p, 'L', 0.35); }
  return { poses, source: l.source, note: `${l.note} hand to the bar ${by} cm, lifted ${(lift * 100).toFixed(1)} cm` };
};

/** Behind a counter, both hands busy on its top. The recorded workers bow over a low table: the trunk is straightened and the hands keep their movements at the new place. */
const counter: Maker = async (c, frames, takes) => {
  const rig = c.body.rig, T = FURNITURE.counter, l = await loopOf(c, takes, frames, 0.3), src = centre(plantStanding(c.body, l.poses)), u = qrot(delta(rig, averagePose(src), 'spine2'), [0, 1, 0]), bow = Math.atan2(-u[2], u[1]) - 0.16, poses = src.map((p) => stance(p, -bow, bow * 0.3 + c.chin * 0.5, 0));
  const at = src.map((p) => { const j = joints(rig, p); return SIDES.map((s) => j[N[`hand${s}`]!]!); }), limb = SIDES.map((s) => surface(c, bones(...LIMB(s).slice(1)), 0.02)), low = src.flatMap((p) => limb.map((q) => { const v = q(p); let y = 9; for (let i = 1; i < v.length; i += 3) y = Math.min(y, v[i]!); return y; })).sort((x, y) => x - y);
  const by: V3 = [0, T.top + 0.004 - low[Math.floor(low.length * 0.2)]!, -T.edge - 0.09 - at.flat().reduce((v, q) => v + q[2], 0) / (2 * frames)];
  // a big belly keeps its owner a little further back, the hands stay where they are
  const trunk = surface(c, TORSO, 0.02), belly = Math.max(...poses.map((p) => { const q = trunk(p); let z = 0; for (let i = 0; i < q.length; i += 3) if (q[i + 1]! > T.top - 0.3 && q[i + 1]! < T.top + 0.02) z = Math.max(z, -q[i + 2]!); return z; })), over = Math.max(0, belly - T.edge + 0.01); for (const p of poses) p.root[2] += over;
  poses.forEach((p, f) => SIDES.forEach((s, i) => { solveLimb(rig, p, joints(rig, p), [`upperArm${s}`, `forearm${s}`, `hand${s}`], add(at[f]![i]!, by)); const h = src[f]!.rot[N[`hand${s}`]!]!, e = N[`forearm${s}`]!; setHand(p, s, slerp(h, qmul(qmul(p.rot[e]!, qinv(src[f]!.rot[e]!)), h), 0.7)); }));
  const lift = clearAbove(c, poses, topOf(T)), deep = clearBody(c, poses, SIDES, 0.004);
  return { poses, source: l.source, note: `${l.note} straightened ${bow.toFixed(2)} rad, hands moved ${by.slice(1).map((v) => (v * 100).toFixed(0)).join('/')} cm, lifted ${(lift * 100).toFixed(1)}, pushed ${(deep * 100).toFixed(1)} cm` };
};

// ---------------------------------------------------------------- a drink too many

/** Metres per loop of `walk_tipsy`. */
export const TIPSY = 1.15;
/** A drunk walk calmed down with some of an ordinary one, both starting when the left foot is farthest in front. The hips swing out further and the trunk follows a little late. */
const tipsy: Maker = async (c, frames, takes) => {
  const rig = c.body.rig, sober = pick(takes.slice(1), c.rand), one = (src: Pose[]) => {
    const n = src.length - 1, cycles = Math.max(1, Math.round(n / 38)), P = n / cycles, v = (src[0]!.root[2] - src[n]!.root[2]) / n;
    /** the take as an endless loop, walking on the spot */
    const at = (t: number): Pose => { const u = ((t % n) + n) % n, p = sample(src, u); return { root: [p.root[0], p.root[1], p.root[2] + v * u], rot: p.rot }; };
    let t0 = 0, far = -Infinity; for (let t = 0; t < n; t += 0.5) { const p = at(t), d = p.root[2] - joints(rig, p)[N.footL!]![2]; if (d > far) { far = d; t0 = t; } }
    return { step: v * P, at: (u: number): Pose => (cycles > 1 && u > 0.6 ? blendPose(at(t0 + u * P), at(t0 + (u - 1) * P), smooth((u - 0.6) / 0.4)) : at(t0 + u * P)) };
  };
  const a = one(await c.read(takes[0]!)), b = one(await c.read(sober)), step = (a.step + b.step) / 2, mix = Array.from({ length: frames }, (_, f) => blendPose(b.at(f / frames), a.at(f / frames), 0.75)), way = mix.concat(mix[0]!).map((p, f): Pose => ({ root: [p.root[0], p.root[1], p.root[2] - (step * f) / frames], rot: p.rot }));
  // the body sways over feet that stay where they are: farthest left in the middle of the left foot's stance
  const g = bakeGait(c.body, way, 30, frames, TIPSY), js = g.poses.map((p) => joints(rig, p)), swing = (f: number) => -Math.sin(2 * Math.PI * (f / frames - 0.04)), plans = Object.fromEntries(SIDES.map((s) => [s, { ankle: js.map((j) => j[N[`foot${s}`]!]!), foot: g.poses.map((p) => p.rot[N[`foot${s}`]!]!), toe: g.poses.map((p) => p.rot[N[`toe${s}`]!]!) }])) as Record<Side, FootPlan>;
  const moved = g.poses.map((p, f): Pose => ({ root: [p.root[0] + 0.03 * swing(f), p.root[1], p.root[2]], rot: p.rot })), drop = sink(c.body, moved, plans, 0.9975, true), poses = applyFeet(c.body, moved, plans, (f) => drop[f]!).map((p) => stance(p, c.lean * 0.5, c.chin * 0.5, c.arms));
  const share: Record<string, number> = { root: 0, pelvis: 0, spine: 0.35, spine1: 0.7, neck: 0.7, head: 0.35, jaw: 0.35 }; poses.forEach((p, f) => { for (const i of UPPER) p.rot[i] = qmul(qaxis([0, 0, 1], -0.07 * swing(f - 4) * (share[NAMES[i]!] ?? 1)), p.rot[i]!); });
  return { poses, source: `${takes[0]} with ${sober}`, note: `k ${g.report.kx.toFixed(2)} stance ${g.report.stance.L.toFixed(2)}/${g.report.stance.R.toFixed(2)} sink ${(g.report.sink * 100).toFixed(1)} cm lift ${(g.report.lift * 100).toFixed(1)}` };
};

export const VENUE: Record<string, Maker> = {
  queue_1: idle(0.25, 30), queue_2: idle(0.25, 30), laugh: idle(0.7, 30),
  dance_1: dance, dance_2: dance, dance_3: dance, drink, smoke, arms_folded: folded, lean, sit_table: atTable, sit_talk: sitTalk, sit_high: sitHigh, work_counter: counter, walk_tipsy: tipsy,
};
export { HAND as HANDS, HIPS, TORSO, clearAbove, clearBody, delta, handTo, hull, lapOf, loopOf, palmSize, reach, setHand, shape, surface };
