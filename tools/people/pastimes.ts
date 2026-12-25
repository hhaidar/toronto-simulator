/**
 * What people do in parks, on benches and on the pavement when they have time: reading, typing, taking pictures, sitting on the grass.
 *
 * The library has none of it. Like the clips of venue.ts these start from a recording that breathes and shifts its weight by itself; what is
 * worked out here is where arms, legs and eyes go. Things in the hand are drawn by src/app/pastimes.ts, which finds them by the hands.
 */
import { N, type Pose, type Rig, clonePose, handFrame, joints } from './rig.ts';
import { type Side, SIDES, contacts, lowest, readFoot } from './motion.ts';
import { type Q4, type V3, add, clamp, cross, dot, lerp3, mad, mul, norm, qaxis, qbetween, qinv, qmul, qrot, smooth, sub, len, slerp } from './math.ts';
import { averagePose, fromAxes, sitDown, stance } from './shape.ts';
import { type Ctx, type Made, type Maker, HANDS, TORSO, VENUE, clearAbove, clearBody, delta, handTo, lapOf, loopOf, palmSize, reach, setHand, shape, surface } from './venue.ts';

const sideOf = (s: Side) => (s === 'L' ? -1 : 1), LIMBS = SIDES.map((s) => ['thigh', 'calf', 'foot', 'toe'].map((n) => N[n + s]!)), UPPER = Object.values(N).filter((i) => !LIMBS.flat().includes(i));
/** Size of a body against the average one. */ const sizeOf = (rig: Rig) => rig.bindPos[N.head!]![1] / 1.55;
const eyesOf = (rig: Rig, p: Pose, j: V3[]): V3 => add(j[N.head!]!, qrot(delta(rig, p, 'head'), mul([0, 0.075, -0.09], sizeOf(rig))));

/** Turns neck and head towards something, at most `most` radians further than the recording does. */
function gaze(rig: Rig, poses: Pose[], at: (f: number) => V3, most = 0.85, share = 1): void {
  poses.forEach((p, f) => {
    for (const [names, k] of [[['neck', 'head', 'jaw'], 0.5], [['head', 'jaw'], 1]] as const) {
      const j = joints(rig, p), face = qrot(delta(rig, p, 'head'), [0, 0, -1]), want = norm(sub(at(f), eyesOf(rig, p, j))), q = qbetween(face, want), a = 2 * Math.acos(Math.min(1, Math.abs(q[3]))), t = slerp([0, 0, 0, 1], q, share * k * Math.min(1, most / Math.max(1e-3, a)));
      for (const n of names) p.rot[N[n]!] = qmul(t, p.rot[N[n]!]!);
    }
  });
}
/** Bends the trunk forwards by `a` radians, a third at each joint of the back; the head comes along. */
const bow = (poses: Pose[], a: number): Pose[] => poses.map((p) => { const o = clonePose(p); (['spine', 'spine1', 'spine2'] as const).forEach((_, i) => { const q = qaxis([1, 0, 0], -a / 3), from = ['spine', 'spine1', 'spine2'].slice(0, i).map((n) => N[n]!); for (const b of UPPER) if (b !== N.root && b !== N.pelvis && !from.includes(b)) o.rot[b] = qmul(q, o.rot[b]!); }); return o; });

/** Bends a leg so that the ankle lies on `ankle` and the knee points along `pole`; knees turn about the line across the leg, as in the bind pose. */
function leg(rig: Rig, p: Pose, s: Side, ankle: V3, pole: V3, foot: Q4): void {
  const T = N[`thigh${s}`]!, C = N[`calf${s}`]!, F = N[`foot${s}`]!, B = rig.bindPos, H = joints(rig, p)[T]!, l1 = len(rig.offset[C]!), l2 = len(rig.offset[F]!), D = sub(ankle, H), d = clamp(len(D), Math.abs(l1 - l2) + 0.03, (l1 + l2) * 0.998), u = norm(D), n = norm(mad(pole, u, -dot(pole, u)));
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), K = add(H, add(mul(u, x), mul(n, Math.sqrt(Math.max(0, l1 * l1 - x * x))))), a = norm(sub(K, H)), b = norm(sub(mad(H, u, d), K)), h = norm(cross(b, a));
  const turn = (from: V3, dir: V3): Q4 => { const y0 = mul(from, -1), x0 = norm(mad([1, 0, 0], y0, -y0[0])), y1 = mul(dir, -1), x1 = norm(mad(h, y1, -dot(h, y1))); return qmul(fromAxes(x1, y1, cross(x1, y1)), qinv(fromAxes(x0, y0, cross(x0, y0)))); };
  p.rot[T] = qmul(turn(norm(sub(B[C]!, B[T]!)), a), rig.bindRot[T]!); p.rot[C] = qmul(turn(norm(sub(B[F]!, B[C]!)), b), rig.bindRot[C]!); for (const k of ['foot', 'toe']) p.rot[N[k + s]!] = qmul(foot, rig.bindRot[N[k + s]!]!);
}
/** Turn of a foot from the bind pose: about the upright first, then toes up (positive), then on its outer edge. */
const footTo = (yaw: number, pitch: number, roll = 0): Q4 => qmul(qmul(qaxis([0, 1, 0], yaw), qaxis([1, 0, 0], pitch)), qaxis([0, 0, 1], roll));
/** Puts the palm of a hand on a point, fingers along `fingers`, the palm facing `palm`, the elbow towards `pole`. */
function palmOn(rig: Rig, p: Pose, s: Side, at: V3, fingers: V3, palm: V3, pole: V3): void {
  const to = handTo(rig, s, fingers, palm), d = qmul(to, qinv(rig.bindRot[N[`hand${s}`]!]!)), F = handFrame(rig.bindPos, s), off = qrot(d, sub(F.palm, rig.bindPos[N[`hand${s}`]!]!)); reach(rig, p, s, sub(at, off), pole); setHand(p, s, to);
}
const FLAT = { index: [0.12], indexTip: [0.2], fingers: [0.14], fingersTip: [0.24], thumb: [0.1, 0.2, 0.1], thumbTip: [0.15, 0.2, 0.1] } as Record<string, [number, number?, number?]>;
/** Fingers behind something flat, the thumb in front of it. */ const PINCH = { index: [0.3], indexTip: [0.62], fingers: [0.36], fingersTip: [0.75], thumb: [0.1, 0.55, 0.35], thumbTip: [0.3, 0.6, 0.45] } as Record<string, [number, number?, number?]>;
/** Around a stick or a bottle. */ const GRIP = { index: [0.75], indexTip: [1.6], fingers: [0.85], fingersTip: [1.8], thumb: [0.4, 0.5, 0.4], thumbTip: [0.7, 0.6, 0.5] } as Record<string, [number, number?, number?]>;

/** Holds a flat thing with both hands by its sides: its middle, how steep it stands (0 lies flat, pi/2 upright), half the distance of the palms, how far below the middle they are. It keeps its place against the chest. */
function sheet(rig: Rig, poses: Pose[], mid: V3, steep: number, half: number, low: number, shapeOf = PINCH): void {
  const A = averagePose(poses), up: V3 = [0, Math.sin(steep), -Math.cos(steep)], face: V3 = [0, Math.cos(steep), Math.sin(steep)], chest = joints(rig, A)[N.spine2!]!, back = qinv(delta(rig, A, 'spine2'));
  for (const p of poses) {
    const j = joints(rig, p), d = slerp([0, 0, 0, 1], qmul(delta(rig, p, 'spine2'), back), 0.6), move = (v: V3): V3 => add(qrot(d, sub(v, chest)), j[N.spine2!]!);
    for (const s of SIDES) { const o = sideOf(s), at = move(add(add(mid, [o * half, 0, 0]), add(mul(up, -low), mul(face, -0.012)))); palmOn(rig, p, s, at, norm(add(mul(up, 0.75), [-o * 0.62, 0, 0])), norm(add(face, [-o * 0.3, 0, 0])), [o * 0.45, -1, 0.35]); shape(rig, p, s, shapeOf); }
  }
}

// ---------------------------------------------------------------- on a bench

const seated = async (c: Ctx, frames: number, takes: string[], lively = 0.1): Promise<Made> => { const l = await loopOf(c, takes, frames, lively); return { poses: sitDown(c.body, l.poses, c.seat, c.seatHeight, undefined, c.looks), source: l.source, note: l.note }; };
/** Height of the lap where something wide would lie on it. */
const lapTop = (c: Ctx, p: Pose, half: number, z0: number, z1: number): number => { const lap = lapOf(c, p); let y = -9; for (let x = -half; x <= half; x += 0.02) for (let z = z0; z >= z1; z -= 0.02) y = Math.max(y, lap(x, z)); return y; };

/** A book in both hands above the lap; the eyes run along the lines. */
const sitRead: Maker = async (c, frames, takes) => {
  const m = await seated(c, frames, takes, 0), rig = c.body.rig, k = sizeOf(rig), poses = bow(m.poses, 0.1), lap = lapTop(c, averagePose(poses), 0.12, -0.14, -0.34), mid: V3 = [0.01, lap + 0.17 * k, -0.33 * k];
  sheet(rig, poses, mid, 0.86, 0.105, 0.05); gaze(rig, poses, (f) => [0.045 * Math.sin((f / frames) * Math.PI * 6), mid[1] + 0.02, mid[2]], 0.8); clearAbove(c, poses, lapOf(c, averagePose(poses)), SIDES, 0.004); return { ...m, poses, note: `${m.note} lap ${lap.toFixed(3)}` };
};
/** A small computer on the thighs, ten fingers at work. */
const sitType: Maker = async (c, frames, takes) => {
  const m = await seated(c, frames, takes, 0), rig = c.body.rig, k = sizeOf(rig), poses = bow(m.poses, 0.12), lap = lapTop(c, averagePose(poses), 0.13, -0.16, -0.36), top = lap + 0.02, tap = (f: number, a: number, b: number) => Math.max(0, Math.sin((f / frames) * Math.PI * 2 * a + b)) ** 2 * 0.22;
  poses.forEach((p, f) => { for (const s of SIDES) { const o = sideOf(s), b = o * 1.7; palmOn(rig, p, s, [o * 0.075, top + 0.045, -0.205 * k + 0.004 * Math.sin((f / frames) * Math.PI * 4 + b)], [-o * 0.28, -0.12, -1], [0, -1, 0.05], [o * 0.7, -0.6, 0.5]); shape(rig, p, s, { index: [0.34 + tap(f, 11, b)], indexTip: [0.8 + tap(f, 11, b)], fingers: [0.34 + tap(f, 13, b + 1)], fingersTip: [0.85 + tap(f, 13, b + 1)], thumb: [0.2, 0.3, 0.2], thumbTip: [0.3, 0.35, 0.25] }); } });
  gaze(rig, poses, (f) => [0.03 * Math.sin((f / frames) * Math.PI * 4), top + 0.13, -0.42 * k], 0.75); return { ...m, poses, note: `${m.note} lap ${lap.toFixed(3)}` };
};

// ---------------------------------------------------------------- standing

const upright = async (c: Ctx, frames: number, takes: string[], lively = 0.05): Promise<Made> => { const m = await VENUE.queue_1!(c, frames, takes); void lively; return m; };
/** Both hands at a phone in front of the face, for a picture. */
const photo: Maker = async (c, frames, takes) => {
  const m = await upright(c, frames, takes), rig = c.body.rig, k = sizeOf(rig), A = averagePose(m.poses), e = eyesOf(rig, A, joints(rig, A)), at: V3 = [0.02, e[1] - 0.07 * k, e[2] - 0.34 * k];
  for (const p of m.poses) { palmOn(rig, p, 'R', add(at, [0.035, -0.045, 0.004]), norm([-0.42, 0.88, -0.12]), norm([-0.35, 0, 0.9]), [0.75, -1, 0.1]); shape(rig, p, 'R', PINCH); palmOn(rig, p, 'L', add(at, [-0.05, -0.075, 0.004]), norm([0.5, 0.84, -0.12]), norm([0.35, 0, 0.9]), [-0.75, -1, 0.1]); shape(rig, p, 'L', PINCH); }
  gaze(rig, m.poses, () => at, 0.5); return m;
};
/** The phone at arm's length, a little above the eyes. */
const selfie: Maker = async (c, frames, takes) => {
  const m = await upright(c, frames, takes), rig = c.body.rig, k = sizeOf(rig), A = averagePose(m.poses), e = eyesOf(rig, A, joints(rig, A)), at: V3 = [e[0] + 0.16 * k, e[1] + 0.09 * k, e[2] - 0.5 * k];
  for (const p of m.poses) { palmOn(rig, p, 'R', at, norm([-0.45, 0.8, -0.3]), norm([-0.3, -0.1, 0.9]), [0.6, -1, 0]); shape(rig, p, 'R', PINCH); }
  gaze(rig, m.poses, () => at, 0.5); return m;
};
/** A map or a newspaper held open at the height of the chest. */
const open: Maker = async (c, frames, takes) => {
  const m = await upright(c, frames, takes), rig = c.body.rig, k = sizeOf(rig), chest = rig.bindPos[N.spine2!]![1], mid: V3 = [0, chest + 0.02 * k, -0.36 * k], up = (f: number) => smooth((f / frames - 0.62) / 0.07) * (1 - smooth((f / frames - 0.84) / 0.08)); // once a loop they look up to compare
  sheet(rig, m.poses, mid, 1.12, 0.185, 0.03); gaze(rig, m.poses, (f) => { const t = up(f), a: V3 = [0.09 * Math.sin((f / frames) * Math.PI * 4), mid[1], mid[2]]; return lerp3(a, [0.5, chest + 0.42 * k, -2], t); }, 0.8); return m;
};

/** A guitar on a strap: the left hand walks along the neck, the right one strums twice a second. */
const guitar: Maker = async (c, frames, takes) => {
  const m = await upright(c, frames, takes), rig = c.body.rig, k = sizeOf(rig), y = rig.bindPos[N.spine!]![1] + 0.1 * k, trunk = surface(c, TORSO, 0.02)(averagePose(m.poses)); let front = 0; for (let i = 0; i < trunk.length; i += 3) if (Math.abs(trunk[i + 1]! - y) < 0.12) front = Math.min(front, trunk[i + 2]!);
  m.poses.forEach((p, f) => {
    const t = f / frames, down = Math.sin(t * Math.PI * 2 * 8), chord = Math.floor(t * 4) % 2, slide = smooth(((t * 4) % 1) / 0.12), x = -0.43 + 0.05 * (chord ? slide : 1 - slide);
    palmOn(rig, p, 'R', [0.115 * k, y - 0.02 - 0.05 * down, front - 0.135], norm([-0.85, -0.42 - 0.2 * down, -0.1]), norm([-0.1, 0, 1]), [1, 0.1, 0.55]); shape(rig, p, 'R', { index: [0.35], indexTip: [0.8], fingers: [0.4], fingersTip: [0.9], thumb: [0.3, 0.4, 0.3], thumbTip: [0.4, 0.45, 0.35] });
    palmOn(rig, p, 'L', [x * k, y + 0.17 + (0.43 + x) * -0.35, front - 0.075], norm([0.25, 0.75, -0.62]), norm([0.3, 0.2, 0.93]), [-0.9, -1, 0.1]); shape(rig, p, 'L', GRIP);
  });
  gaze(rig, m.poses, (f) => [(-0.3 + 0.5 * smooth((f / frames - 0.5) / 0.1) * (1 - smooth((f / frames - 0.9) / 0.08))) * k, y + 0.5, front - 0.9], 0.45); return m;
};

// ---------------------------------------------------------------- runners and shoes

/** Moves the hips and sets both feet by hand; the trunk keeps its small movements. */
function placed(c: Ctx, poses: Pose[], hips: V3, feet: Record<Side, { at: V3; yaw: number; pitch: number; pole: V3; toe?: number }>): void {
  const rig = c.body.rig, A = averagePose(poses), k = sizeOf(rig), P = joints(rig, A)[N.pelvis!]!, off = sub(P, A.root);
  for (const p of poses) {
    const sway = mul(sub(p.root, A.root), 0.5); p.root = add(sub(mul(hips, k), off), sway);
    for (const s of SIDES) { const q = feet[s], F = footTo(q.yaw, q.pitch), c0 = contacts(c.body, s, F, F), y = -c0[lowest(c0)]![1]; leg(rig, p, s, [q.at[0] * k, y + q.at[1] * k, q.at[2] * k], q.pole, F); if (q.toe !== undefined) p.rot[N[`toe${s}`]!] = qmul(footTo(q.yaw, q.toe), rig.bindRot[N[`toe${s}`]!]!); }
  }
}
/** A long step, the back leg straight, hands on the hips: a runner who stretches a calf. */
const lunge: Maker = async (c, frames, takes) => {
  const m = await upright(c, frames, takes), rig = c.body.rig, k = sizeOf(rig), hip = rig.bindPos[N.pelvis!]![1] / k; placed(c, m.poses, [0, hip - 0.115, -0.02], { L: { at: [-0.1, 0, -0.42], yaw: 0.05, pitch: 0, pole: [-0.1, 0.1, -1] }, R: { at: [0.1, 0, 0.44], yaw: -0.12, pitch: -0.35, pole: [0.1, 0, -1], toe: 0 } });
  m.poses = bow(m.poses, 0.16); m.poses.forEach((p, f) => { const w = 0.012 * Math.sin((f / frames) * Math.PI * 4); p.root[1] += w; const P = joints(rig, p)[N.pelvis!]!; for (const s of SIDES) { const o = sideOf(s); palmOn(rig, p, s, [P[0] + o * 0.175 * k, P[1] + 0.07 * k, P[2] - 0.01], norm([-o * 0.25, -0.65, -0.75]), [-o, -0.05, 0], [o * 1, 0, 0.75]); shape(rig, p, s, FLAT); } });
  m.poses.forEach((p) => { for (const s of SIDES) { const o = sideOf(s), F = footTo(s === 'L' ? 0.05 : -0.12, s === 'L' ? 0 : -0.35), c0 = contacts(c.body, s, F, F), y = -c0[lowest(c0)]![1]; leg(rig, p, s, [o * 0.1 * k, y, (s === 'L' ? -0.42 : 0.44) * k], [o * 0.1, 0.1, -1], F); if (s === 'R') p.rot[N.toeR!] = qmul(footTo(-0.12, 0), rig.bindRot[N.toeR!]!); } });
  clearBody(c, m.poses, SIDES, 0.002, TORSO); return m;
};
/** Down on one knee over a shoe, both hands at the laces. */
const laces: Maker = async (c, frames, takes) => {
  const m = await upright(c, frames, takes), rig = c.body.rig, k = sizeOf(rig); placed(c, m.poses, [0, 0.46, 0.1], { L: { at: [-0.1, 0, -0.3], yaw: 0.06, pitch: 0, pole: [-0.12, 1, -0.7] }, R: { at: [0.11, 0.02, 0.48], yaw: -0.05, pitch: -1.15, pole: [0.1, -0.6, -1], toe: -0.3 } });
  m.poses = bow(m.poses, 0.95); const shoe: V3 = [-0.1 * k, 0.125 * k, -0.4 * k];
  m.poses.forEach((p, f) => { const t = (f / frames) * Math.PI * 2; for (const s of SIDES) { const o = sideOf(s), pull = 0.5 + 0.5 * Math.sin(t * 2); palmOn(rig, p, s, add(shoe, [o * (0.05 + 0.035 * pull), 0.035 + 0.03 * pull + 0.012 * Math.sin(t * 3 + o), 0.02 * Math.cos(t * 3 + o)]), norm([-o * 0.45, -0.7, -0.55]), norm([-o, -0.1, 0.25]), [o * 0.9, -0.2, 0.6]); shape(rig, p, s, { index: [0.5], indexTip: [1.1], fingers: [0.6], fingersTip: [1.3], thumb: [0.4, 0.6, 0.45], thumbTip: [0.6, 0.65, 0.5] }); } });
  gaze(rig, m.poses, () => shoe, 0.6); return m;
};

// ---------------------------------------------------------------- on the grass

/** Do the clothes stand in the way of crossed legs? */ const narrow = (c: Ctx): boolean => { const B = c.body.rig.bindPos, P = c.mesh.positions, I = c.mesh.indices, y0 = B[N.calfL!]![1], y1 = lerp3(B[N.thighL!]!, B[N.calfL!]!, 0.32)[1]; let n = 0; for (let t = 0; t < I.length; t += 3) { const v = [I[t]! * 3, I[t + 1]! * 3, I[t + 2]! * 3], x = v.map((i) => P[i]!); if (Math.min(...x) < 0 && Math.max(...x) > 0 && v.every((i) => P[i + 1]! > y0 && P[i + 1]! < y1)) n++; } return n > 2; };
/** Lowers everybody until the seat rests on the ground. */
const ground = (c: Ctx, poses: Pose[]): number => { const low = c.seat(averagePose(poses), 0.16); for (const p of poses) p.root = [p.root[0], p.root[1] - low + 0.004, p.root[2]]; return low; };
const HEEL = 0.075;
/** Legs of somebody on a blanket: crossed, or out in front with the ankles together. */
function onGrass(c: Ctx, poses: Pose[], how: 'crossed' | 'long' | 'bent'): void {
  const rig = c.body.rig, k = sizeOf(rig), L = (len(rig.offset[N.calfL!]!) + len(rig.offset[N.footL!]!)); ground(c, poses);
  for (let round = 0; round < 3; round++) {
    for (const p of poses) for (const s of SIDES) {
      const o = sideOf(s), H = joints(rig, p)[N[`thigh${s}`]!]!;
      if (how === 'crossed') leg(rig, p, s, [-o * 0.115 * k, (s === 'L' ? 0.075 : 0.105) * k, -0.3 * k - (s === 'L' ? 0.05 : 0)], [o * 1, 0.24, -0.42], footTo(o * -0.95, -0.55, o * 0.75));
      else if (how === 'long') leg(rig, p, s, [o * 0.075 * k, HEEL * k + (s === 'R' ? 0.045 : 0), H[2] - L * 0.985], [o * 0.15, 1, 0], footTo(-o * 0.16, 0.95));
      else leg(rig, p, s, s === 'L' ? [-0.13 * k, 0.085 * k, H[2] - L * 0.56] : [0.1 * k, HEEL * k, H[2] - L * 0.97], s === 'L' ? [-0.12, 1, -0.25] : [0.1, 1, 0], s === 'L' ? footTo(0.12, 0) : footTo(-0.2, 0.9));
    }
    ground(c, poses);
  }
}
/** Sitting on the grass and talking: trunk and hands of somebody on a chair. */
const grassSit: Maker = async (c, frames, takes) => {
  const m = await VENUE.sit_talk!(c, frames, takes), rig = c.body.rig, how = narrow(c) ? 'long' : c.rand() < 0.7 ? 'crossed' : 'bent'; m.poses = bow(m.poses, 0.1); onGrass(c, m.poses, how);
  const A = averagePose(m.poses), lap = lapOf(c, A), low = clearAbove(c, m.poses, (x, z) => Math.max(0.01, lap(x, z)), SIDES, 0.006); void rig; return { ...m, note: `${m.note} ${how} lifted ${(low * 100).toFixed(1)}` };
};
/** With a book on the grass. */
const grassRead: Maker = async (c, frames, takes) => {
  const m = await seated(c, frames, takes, 0), rig = c.body.rig, k = sizeOf(rig), how = narrow(c) ? 'long' : 'crossed', poses = bow(m.poses, 0.24); onGrass(c, poses, how); const A = averagePose(poses), chest = joints(rig, A)[N.spine2!]!, mid: V3 = [0, Math.max(0.27 * k, chest[1] - 0.2 * k), chest[2] - 0.31 * k];
  sheet(rig, poses, mid, 0.86, 0.105, 0.05); gaze(rig, poses, (f) => [0.045 * Math.sin((f / frames) * Math.PI * 6), mid[1] + 0.02, mid[2]], 0.8); return { ...m, poses, note: `${m.note} ${how}` };
};
/** Leaning back on both hands, legs out in front, face to the sun. */
const grassRest: Maker = async (c, frames, takes) => {
  const m = await seated(c, frames, takes, 0.1), rig = c.body.rig, k = sizeOf(rig), poses = bow(m.poses, -0.34), how = narrow(c) || c.rand() < 0.55 ? 'long' : 'bent'; onGrass(c, poses, how);
  for (const p of poses) for (const s of SIDES) { const o = sideOf(s), S = joints(rig, p)[N[`upperArm${s}`]!]!; palmOn(rig, p, s, [S[0] + o * 0.07 * k, 0.03, S[2] + 0.17 * k], norm([o * 0.55, -0.05, 0.85]), [0, -1, 0], [o * 0.2, 0, 1]); shape(rig, p, s, FLAT); }
  const A = averagePose(poses), e = eyesOf(rig, A, joints(rig, A)); gaze(rig, poses, (f) => [0.35 * Math.sin((f / frames) * Math.PI * 2), e[1] + 0.02, e[2] - 2], 0.4); return { ...m, poses, note: `${m.note} ${how}` };
};
/** On the back, hands under the head, one knee up. */
const grassLie: Maker = async (c, frames, takes) => {
  const m = await upright(c, frames, takes), rig = c.body.rig, k = sizeOf(rig), down = qaxis([1, 0, 0], Math.PI / 2), A = averagePose(m.poses), P = A.root, trunk = surface(c, TORSO, 0.02), L = len(rig.offset[N.calfL!]!) + len(rig.offset[N.footL!]!), knee = !narrow(c) && c.rand() < 0.6;
  const poses = m.poses.map((p) => { const o = clonePose(p), d = sub(p.root, P); o.root = [d[0] * 0.3, 0.15, 0]; for (let i = 0; i < o.rot.length; i++) o.rot[i] = qmul(down, slerp(A.rot[i]!, p.rot[i]!, 0.6)); return o; }), q = trunk(averagePose(poses)); let low = 9; for (let i = 1; i < q.length; i += 3) low = Math.min(low, q[i]!); for (const p of poses) p.root[1] += 0.004 - low;
  for (const p of poses) for (const n of ['neck', 'head', 'jaw']) p.rot[N[n]!] = qmul(qaxis([1, 0, 0], n === 'neck' ? -0.22 : -0.36), p.rot[N[n]!]!); // on the hands the head lies higher
  for (const p of poses) for (const s of SIDES) {
    const o = sideOf(s), j = joints(rig, p), H = j[N[`thigh${s}`]!]!, B = j[N.head!]!; if (knee && s === 'L') leg(rig, p, s, [-0.12 * k, 0.085 * k, H[2] - L * 0.6], [-0.05, 1, -0.2], footTo(0.05, 0)); else leg(rig, p, s, [o * 0.085 * k, HEEL * k, H[2] - L * 0.985], [o * 0.1, 1, 0], footTo(-o * 0.3, 1.2));
    palmOn(rig, p, s, [o * 0.05 * k, 0.035, B[2] + 0.1 * k], norm([-o * 0.9, 0.1, 0.25]), [0, 1, 0], [o * 1, 0.05, 0.35]); shape(rig, p, s, FLAT);
  }
  void HANDS; return { ...m, poses, note: `${m.note} ${knee ? 'knee up' : 'flat'}` };
};

export const PASTIMES: Record<string, Maker> = { sit_read: sitRead, sit_type: sitType, photo, selfie, read_map: open, guitar, lunge, laces, grass_sit: grassSit, grass_read: grassRead, grass_rest: grassRest, grass_lie: grassLie };
