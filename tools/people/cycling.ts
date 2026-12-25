/**
 * Riding a bicycle: `ride`, one turn of the cranks, and `ride_stop`, waiting astride it. Both fit `bicycle` in src/models/vehicles/cyclist.ts.
 *
 * The library has no recording of either. Trunk and head come from somebody standing at ease and are leaned towards the bar; the legs are
 * solved from the hips down to the pedals, the arms from the shoulders to the grips. Everybody gets a fit of their own, so hands and feet
 * are where the bike wants them although legs differ by 6 cm. The origin is the bike's: on the ground between the wheels.
 */
import { N, type Pose, type Rig, clonePose, handFrame, joints } from './rig.ts';
import { type Body, type Side, SIDES, contacts, footDelta, mirror } from './motion.ts';
import { averagePose, fromAxes } from './shape.ts';
import { type Ctx, type Maker, HIPS, delta, handTo, loopOf, palmSize, reach, setHand, shape, surface } from './venue.ts';
import { type V3, add, clamp, cross, dot, len, lerp3, mad, mul, norm, qaxis, qinv, qmul, qrot, slerp, sub } from './math.ts';

const OUT = { L: -1, R: 1 } as const;

/** Measures of the bike, metres. */
export const BIKE = {
  bracket: [0, 0.28, 0.1] as V3, crank: 0.17, /** how far the right crank is behind straight down when a loop begins */ start: Math.atan2(0.34, 0.94),
  /** middle of a pedal, and its upper side above the axle */ pedal: 0.127, plate: 0.01, /** way per turn of the cranks: `stride` of `ride` */ turn: 2 * Math.PI * 0.34 * 2.6,
  grip: { inner: [0.19, 1.0315, -0.343] as V3, outer: [0.3, 1.035, -0.3] as V3, radius: 0.0165 },
  /** foremost point of the saddle */ nose: [0, 0.885, 0.128] as V3,
};
/** Angle of a crank, 0 = straight down, growing backwards, when the right one has turned by `a` since the start of the loop. */
const crankAt = (s: Side, a: number): number => BIKE.start + a + (s === 'L' ? Math.PI : 0);
/** Middle of the upper side of a pedal. */
export const pedalAt = (s: Side, a: number): V3 => { const t = crankAt(s, a); return [OUT[s] * BIKE.pedal, BIKE.bracket[1] - BIKE.crank * Math.cos(t) + BIKE.plate, BIKE.bracket[2] + BIKE.crank * Math.sin(t)]; };
const legLength = (rig: Rig) => len(rig.offset[N.calfL!]!) + len(rig.offset[N.footL!]!);
/** Bends a leg so that the ankle lies on `ankle` and the knee points along `pole`; like the elbows, knees turn about the z axis of their bones. Returns how much of the leg is used. */
function step(rig: Rig, p: Pose, s: Side, ankle: V3, pole: V3): number {
  const T = N[`thigh${s}`]!, C = N[`calf${s}`]!, H = joints(rig, p)[T]!, l1 = len(rig.offset[C]!), l2 = len(rig.offset[N[`foot${s}`]!]!), D = sub(ankle, H), d = Math.min(len(D), (l1 + l2) * 0.9995), u = norm(D), n = norm(mad(pole, u, -dot(pole, u)));
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), K = add(H, add(mul(u, x), mul(n, Math.sqrt(Math.max(0, l1 * l1 - x * x))))), z = norm(cross(u, n)), a = norm(sub(K, H)), b = norm(sub(mad(H, u, d), K));
  p.rot[T] = fromAxes(a, cross(z, a), z); p.rot[C] = fromAxes(b, cross(z, b), z); return len(D) / (l1 + l2);
}
/** Puts the ball of a shoe on `ball`, tipped by `pitch` (toes up), and the leg above it. The toes stay a little more level than the shoe. */
function tread(body: Body, p: Pose, s: Side, ball: V3, pitch: number, yaw: number, pole: V3): number {
  const rig = body.rig, F = N[`foot${s}`]!, foot = footDelta(body, s, -OUT[s] * yaw, pitch, 0), used = step(rig, p, s, sub(ball, qrot(foot, sub(body.soles[s].ball, rig.bindPos[F]!))), pole);
  p.rot[F] = qmul(foot, rig.bindRot[F]!); p.rot[N[`toe${s}`]!] = qmul(footDelta(body, s, -OUT[s] * yaw, pitch * 0.75, 0), rig.bindRot[N[`toe${s}`]!]!); return used;
}

/** Closes a hand round its grip, elbow along `pole`. `slope` is how far the knuckles are below the wrist. */
function hold(c: Ctx, p: Pose, s: Side, pole: V3, slope: number): number {
  const rig = c.body.rig, o = OUT[s], G = BIKE.grip, side = (v: V3): V3 => [v[0] * o, v[1], v[2]], along = norm(sub(side(G.outer), side(G.inner))), F = handFrame(rig.bindPos, s), size = palmSize(rig, s);
  // the bar crosses the palm at a slant, so the hand points nearly straight ahead
  const fingers = norm([o * 0.1 * Math.cos(slope), -Math.sin(slope), -Math.cos(slope)]), m = cross(along, fingers), palm = norm(mul(m, m[1] < 0 ? 1 : -1)), wrist = mad(mad(lerp3(side(G.inner), side(G.outer), 0.5), fingers, -size * 0.86), palm, -(0.017 + G.radius));
  const S = joints(rig, p)[N[`upperArm${s}`]!]!, used = len(sub(wrist, S)) / (len(rig.offset[N[`forearm${s}`]!]!) + len(rig.offset[N[`hand${s}`]!]!));
  reach(rig, p, s, wrist, pole); setHand(p, s, handTo(rig, s, fingers, palm));
  // half of what the wrist would have to twist is done by the forearm
  const E = N[`forearm${s}`]!, H = N[`hand${s}`]!, axis = qrot(p.rot[E]!, [1, 0, 0]), rest = qmul(qmul(p.rot[E]!, qinv(rig.bindRot[E]!)), rig.bindRot[H]!), d = qmul(p.rot[H]!, qinv(rest)), twist = 2 * Math.atan2(dot([d[0], d[1], d[2]], axis), d[3]), t = twist > Math.PI ? twist - 2 * Math.PI : twist < -Math.PI ? twist + 2 * Math.PI : twist;
  p.rot[E] = qmul(qaxis(axis, t * 0.5), p.rot[E]!);
  // fingers over the bar and back under it, the thumb round the other side
  shape(rig, p, s, { index: [1.4], indexTip: [2.3], fingers: [1.35], fingersTip: [2.2], thumb: [0.75, 1.2, 0.9], thumbTip: [1.2, 1.7, 0.9] });
  return used;
}

/** Nodes of the trunk from the hips up with their share of a lean; everything on the chest goes with it. */
const TRUNK: [string, number][] = [['root', 0.45], ['pelvis', 0.45], ['spine', 0.8], ['spine1', 1.1], ['spine2', 1.25], ['neck', 0.8], ['head', 0], ['jaw', 0]];
const CHEST = Object.keys(N).filter((n) => /^(clavicle|upperArm|forearm|hand|thumb|index|fingers|phone)/.test(n));
/** Tips the trunk forward by about `by`, the back rounding a little and the head staying up. */
const bow = (p: Pose, by: number): Pose => { const o = clonePose(p); for (const [n, w] of [...TRUNK, ...CHEST.map((n): [string, number] => [n, 1.25])]) o.rot[N[n]!] = qmul(qaxis([1, 0, 0], -by * w), o.rot[N[n]!]!); return o; };
/** Angle between the line from hips to shoulders and upright, forward positive. */
const leanOf = (rig: Rig, p: Pose): number => { const j = joints(rig, p), v = sub(add(j[N.upperArmL!]!, j[N.upperArmR!]!), add(j[N.thighL!]!, j[N.thighR!]!)); return Math.atan2(-v[2], v[1]); };
/** Somebody standing at ease, left and right alike, hips over the origin. */
async function atEase(c: Ctx, take: string): Promise<Pose> { const a = averagePose(await c.read(take)), p = averagePose([a, mirror(c.body.rig, a)]); return { root: [0, 0, 0], rot: p.rot }; }

/** Height of the hip joints on the saddle. */
const HIPS_UP = 0.985;
/** Foot pitch over a turn: toes lowest on the way up behind, most level on the way down in front. */
const ankling = (t: number, mean: number): number => -(mean + 0.17 * Math.cos(t - 1.05));

/** One turn of the cranks in even steps. */
const ride: Maker = async (c, frames, takes) => {
  const rig = c.body.rig, ease = await atEase(c, takes[0]!);
  const at = (f: number, lean: number, seat: V3, dip: number): { p: Pose; leg: number; arm: number } => {
    const a = (2 * Math.PI * f) / frames, t = crankAt('R', a), p = bow(ease, lean), roll = -0.028 * Math.cos(t - 0.3), sway = -Math.sin(t);
    p.root = [seat[0] + 0.003 * sway, seat[1], seat[2]];
    for (const [n, w] of TRUNK) p.rot[N[n]!] = qmul(qaxis([0, 0, 1], n === 'root' || n === 'pelvis' ? roll : /head|jaw/.test(n) ? 0 : -0.012 * sway * w), p.rot[N[n]!]!);
    for (const n of CHEST) p.rot[N[n]!] = qmul(qaxis([0, 0, 1], -0.015 * sway), p.rot[N[n]!]!);
    let leg = 0, arm = 0; for (const s of SIDES) { leg = Math.max(leg, tread(c.body, p, s, mad(pedalAt(s, a), [0, 1, 0], 0.004), ankling(crankAt(s, a), dip), 0.05, [OUT[s] * 0.1, 0.15, -1])); arm = Math.max(arm, hold(c, p, s, [OUT[s] * 0.75, -0.45, 0.35], 0.42)); }
    return { p, leg, arm };
  };
  const worst = (g: 'leg' | 'arm', lean: number, seat: V3, dip: number) => Math.max(...[0, 1, 2, 3, 4, 5, 6, 7].map((q) => at((q * frames) / 8 + 0.8, lean, seat, dip)[g]));
  // short legs sit further forward and point their toes; then the trunk comes down until the elbows are a little bent
  let t = 0; const seat = (): V3 => [0, HIPS_UP, 0.285 - 0.03 * t], dip = () => 0.22 + 0.16 * t; while (t < 1 && worst('leg', 0.7, seat(), dip()) > 0.955) t += 0.1;
  let lean = 0.62; while (lean < 1.05 && worst('arm', lean, seat(), dip()) > 0.93) lean += 0.02;
  const all = Array.from({ length: frames }, (_, f) => at(f, lean, seat(), dip()).p);
  return { poses: all, source: takes[0]!, note: `leg ${worst('leg', lean, seat(), dip()).toFixed(3)} arm ${worst('arm', lean, seat(), dip()).toFixed(3)} trunk ${(leanOf(rig, all[0]!) * 57.3).toFixed(0)}° hips at ${seat()[2].toFixed(3)} toes ${(dip() * 57.3).toFixed(0)}°` };
};

/**
 * Waiting astride the bike, off the saddle: cranks as at the start of `ride`, right foot on the low pedal, left foot flat on the ground, both
 * hands on the bar. Head and chest move as in a recording of somebody looking about.
 */
const stop: Maker = async (c, frames, takes) => {
  const rig = c.body.rig, body = c.body, ease = await atEase(c, takes[0]!), l = await loopOf(c, takes.slice(1), frames, 0.35, 30), mean = averagePose(l.poses), back = surface(c, HIPS, 0.012), L = legLength(rig), k = L / 0.78;
  const f = qrot(delta(rig, mean, 'spine2'), [0, 0, -1]), face = qaxis([0, 1, 0], -Math.atan2(-f[0], -f[2])), base = bow(ease, 0.09 + c.lean);
  // the lowest point of the left shoe touches the ground
  const sole = footDelta(body, 'L', 0.16, 0, 0), ball = qrot(sole, sub(body.soles.L.ball, rig.bindPos[N.footL!]!)), ankle: V3 = sub([-0.255 * k, 0, -0.05], [ball[0], Math.min(...contacts(body, 'L', sole, sole).map((q) => q[1])), ball[2]]), ground = add(ankle, ball);
  const at = (i: number, z: number): { p: Pose; arm: number } => {
    const p = clonePose(base), t = l.poses[i]!; for (const [n, w] of TRUNK) if (!/root|pelvis/.test(n)) p.rot[N[n]!] = qmul(slerp([0, 0, 0, 1], qmul(qmul(face, qmul(t.rot[N[n]!]!, qinv(mean.rot[N[n]!]!))), qinv(face)), /neck|head|jaw/.test(n) ? 0.85 : 0.5 * w), p.rot[N[n]!]!);
    const chest = qmul(p.rot[N.spine2!]!, qinv(base.rot[N.spine2!]!)); for (const n of CHEST) p.rot[N[n]!] = qmul(chest, p.rot[N[n]!]!);
    // the left leg carries, almost straight; whatever the hips sway comes out of its ankle
    p.root = [-0.02 + (t.root[0] - mean.root[0]) * 0.4, 0, z]; const H = joints(rig, p)[N.thighL!]!; p.root[1] = ankle[1] + Math.sqrt((L * 0.985) ** 2 - (H[0] - ankle[0]) ** 2 - (H[2] - ankle[2]) ** 2) - H[1];
    tread(body, p, 'L', ground, 0, 0.16, [-0.25, 0, -1]); tread(body, p, 'R', mad(pedalAt('R', 0), [0, 1, 0], 0.004), -0.22, 0.08, [0.2, 0.1, -1]);
    return { p, arm: Math.max(...SIDES.map((s) => hold(c, p, s, [OUT[s] * 0.6, -0.5, 0.6], 0.2))) };
  };
  // as far back as the tip of the saddle allows
  let z = 0; for (let n = 0; n < 3; n++) { const q = back(at(0, z).p); let r = -9; for (let i = 0; i < q.length; i += 3) if (Math.abs(q[i]!) < 0.03 && Math.abs(q[i + 1]! - BIKE.nose[1]) < 0.03) r = Math.max(r, q[i + 2]!); z = clamp(z + BIKE.nose[2] + 0.012 - r, -0.06, 0.05); }
  const all = Array.from({ length: frames }, (_, i) => at(i, z));
  return { poses: all.map((q) => q.p), source: `${takes[0]} with ${l.source}`, note: `${l.note} arm ${Math.max(...all.map((q) => q.arm)).toFixed(2)} hips ${all[0]!.p.root[1].toFixed(3)} at ${z.toFixed(3)}` };
};

export const CYCLING: Record<string, Maker> = { ride, ride_stop: stop };
