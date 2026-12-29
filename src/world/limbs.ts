/**
 * How a body coughs, yawns or scratches its head: trunk, head and arms are bent from the pose the clip gives them, so that a hand really arrives at this person's
 * mouth, brow or neck, whoever they are and however they stand or sit. Only numbers: gestures.ts brings them to the graphics chip, tools/people/gestures.ts draws and
 * measures them without one.
 */
import { poseAt, socketGrip, type PeopleAssets, type PeopleLod, type PersonModel } from './people-assets.ts';
import type { Poser } from './arms.ts';
import type { Eyes } from './eyes.ts';
import { BURSTS, bursts, HABIT, type Act } from '../sim/habits.ts';
import { ASK, type Asked, PERCH, SHAKE, SIP, sipAt } from './asks.ts';

type V = [number, number, number]; type Q = [number, number, number, number];
const add = (a: V, b: V, t = 1): V => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t], sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V): V => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], /** without its part along the unit vector n */ off = (a: V, n: V): V => add(a, n, -dot(a, n));
const mul = (a: Q, b: Q): Q => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], inv = (q: Q): Q => [-q[0], -q[1], -q[2], q[3]];
const turn = (q: Q, v: V): V => { const x = 2 * (q[1] * v[2] - q[2] * v[1]), y = 2 * (q[2] * v[0] - q[0] * v[2]), z = 2 * (q[0] * v[1] - q[1] * v[0]); return [v[0] + q[3] * x + q[1] * z - q[2] * y, v[1] + q[3] * y + q[2] * x - q[0] * z, v[2] + q[3] * z + q[0] * y - q[1] * x]; };
const about = (a: V, t: number): Q => { const s = Math.sin(t / 2); return [a[0] * s, a[1] * s, a[2] * s, Math.cos(t / 2)]; }, X: V = [1, 0, 0], Y: V = [0, 1, 0], Z: V = [0, 0, 1], ONE: Q = [0, 0, 0, 1];
const mix = (a: Q, b: Q, t: number): Q => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d *= s; let p = 1 - t, q = t; if (d < 0.9995) { const h = Math.acos(d), n = Math.sin(h); p = Math.sin(p * h) / n; q = Math.sin(q * h) / n; } q *= s; const o: Q = [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q, a[3] * p + b[3] * q], l = Math.hypot(...o); return [o[0] / l, o[1] / l, o[2] / l, o[3] / l]; };
/** The turn whose matrix has these nine numbers, by rows. */
const fromRows = (a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number): Q => { const t = a + e + i; let q: Q; if (t > 0) q = [h - f, c - g, d - b, 1 + t]; else if (a > e && a > i) q = [1 + a - e - i, b + d, c + g, h - f]; else if (e > i) q = [b + d, 1 + e - a - i, f + h, c - g]; else q = [c + g, f + h, 1 + i - a - e, d - b]; const l = Math.hypot(...q); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
/** The turn that takes the unit vector a to c and the half plane of b to that of d. */
const frame = (a: V, b: V, c: V, d: V): Q => { const p = unit(off(b, a)), q = cross(a, p), r = unit(off(d, c)), s = cross(c, r), e = (i: number, j: number): number => c[i]! * a[j]! + r[i]! * p[j]! + s[i]! * q[j]!; return fromRows(e(0, 0), e(0, 1), e(0, 2), e(1, 0), e(1, 1), e(1, 2), e(2, 0), e(2, 1), e(2, 2)); };
/** How far a turn goes about the unit axis a. */ const twist = (q: Q, a: V): number => { const t = 2 * Math.atan2(q[0] * a[0] + q[1] * a[1] + q[2] * a[2], q[3]); return t > Math.PI ? t - 2 * Math.PI : t < -Math.PI ? t + 2 * Math.PI : t; };
const soft = (a: number, b: number, t: number): number => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); }, /** up from a to b, down from c to d */ hill = (a: number, b: number, c: number, d: number, t: number): number => soft(a, b, t) * (1 - soft(c, d, t));

/** Where the joint between two bones of these lengths is, from s to e (as near as they reach), on the side of `pole`. */
const bent = (s: V, e: V, l1: number, l2: number, pole: V): V => { const to = sub(e, s), dir = unit(to), d = Math.max(Math.abs(l1 - l2) + 0.03, Math.min((l1 + l2) * 0.995, len(to))), g = (l1 * l1 - l2 * l2 + d * d) / (2 * d); return add(add(s, dir, g), unit(off(pole, dir)), Math.sqrt(Math.max(0, l1 * l1 - g * g))); };
/** Bones as tools/people lays them out: trunk, then ten of each arm from the collar bone to the fingers, legs, phone. */
const PELVIS = 0, LOIN = 1, BACK = 2, CHEST = 3, NECK = 4, HEAD = 5, JAW = 6, ARM = [7, 17] as const, LEGS = 27, PHONE = 35, PARENT = [-1, -1, 1, 2, 3, 4, 5, 3, 7, 8, 9, 10, 11, 10, 13, 10, 15, 3, 17, 18, 19, 20, 21, 20, 23, 20, 25, 0, 27, 28, 29, 0, 31, 32, 33, 20];

/** The shortest turn that takes one unit vector to another. */
const onto = (a: V, b: V): Q => { const c = cross(a, b), w = 1 + dot(a, b), l = Math.hypot(c[0], c[1], c[2], w) || 1; return [c[0] / l, c[1] / l, c[2] / l, w / l]; };
/** What touches: the hollow of the hand, the fist, the finger tips, the tip of the index finger, the back of the wrist, the wrist itself, the phone in the hand. */ const enum On { Palm, Fist, Tips, Index, Back, Wrist, Phone }
/** Instead of a bone: upright in the space of the person, but where the chest is. */ const FREE = -1; /** Or just in the space of the person. */ const HERE = -2;
/** Where a hand goes, as if it were the right one: x to its own side. */
interface Reach { w: number; /** bone whose space the rest is in, in the pose of the mesh */ of: number; at: V; on: On; /** where the fingers point, where the palm looks (with a phone: its top, its screen), and to which side the elbow goes */ f: V; n: V; pole: V; /** how far the knuckles and the middle joints close, of the index finger and of the others */ curl: readonly [number, number, number, number] | null /* as they are */; /** the bend of the arm goes to `at` instead of the hand, which ends up at `n` in the space of the chest */ crook: boolean; /** with a palm: from its hollow (0) to the middle of the fist (1) */ grip: number; /** the hand is on its way to this place */ then: { w: number; /** in the space of the head */ at: V; /** and from there, */ off: V; /** by a detour half way */ arc: V } | null; /** the thumb lies across the closed fingers */ tuck: boolean; /** how far the thumb closes, minus: spread; null: as the fingers do */ thumb: number | null; /** so far (0..1) the fingers do what the clip says */ loose: number }
/** Radians, positive: forward, to the side of the acting hand. */
interface Shape { spine: number; side: number; round: number; nod: number; face: number; tip: number; jaw: number; shrug: [number, number]; fore: number; lids: number; sway: number; /** the head goes to this yaw and pitch, as far as `w` says */ gaze: { w: number; yaw: number; pitch: number }; /** both legs, left and right: knee and ankle in the space of the person */ leg: { on: boolean; knee: [V, V]; foot: [V, V] }; arm: [Reach, Reach] }
const NONE = [0, 0, 0, 0] as const; /** how each hand (left, right) lies on a thigh: how high above the bone, metres; how far turned inwards, tipped down towards the knee, rolled; knuckles and middle joints of the index, then of the others; the thumb */ const LIE = [[0.082, 0.162, 0.034, -0.032, 0.281, 0.015, 0.085, 0.193, -0.012], [0.074, 0.071, 0.162, 0.216, 0.122, 0.321, 0.141, 0.169, -0.037]] as const; /** the hand with the phone is held this much higher than in the clip, metres */ const LIFT = 0.03; /** and the phone lies this much further from the palm */ const SLIDE = 0.009;
const reach = (): Reach => ({ w: 0, of: HEAD, at: [0, 0, 0], on: On.Palm, f: [0, 1, 0], n: [0, 0, 1], pole: [1, -1, 0], curl: [0, 0, 0, 0], crook: false, grip: 0, then: null, tuck: false, thumb: null, loose: 0 });

/** Measures of one person in the pose of their mesh. */
export interface Hand { root: V; elbow: V; wrist: V; upper: V; lower: V; /** axis of the elbow */ hinge: V; f: V; n: V; /** along the knuckles, about which the fingers close */ line: V; palm: V; grip: V; tips: V; index: V; back: V; near: V; far: V }
interface Half { side: V; nape: V; hair: V[] }
export interface Body { bind: V[]; k: number; mouth: V; mid: V; eyes: Eyes; brow: V; bridge: V; /** Left and right, both as if they were the right: hair is not the same on both sides. The temple, the back of the neck, the way of a hand through the hair from the forehead to behind the ear. */ half: [Half, Half]; loin: number; /** where the small of the back ends */ back: number; /** as the hand sees it, in the pose of the mesh: how the phone is turned and where its middle is */ phone: { q: Q; at: V }; hand: [Hand, Hand] }

export class Limbs {
  private readonly bodies = new WeakMap<PeopleLod, Body | null>(); private readonly m = new Float32Array(12); private readonly q: Q[] = []; private readonly j: V[] = []; private readonly Q: Q[] = []; private readonly J: V[] = [];
  readonly shape: Shape = { spine: 0, side: 0, round: 0, nod: 0, face: 0, tip: 0, jaw: 0, shrug: [0, 0], fore: 0, lids: 0, sway: 0, gaze: { w: 0, yaw: 0, pitch: 0 }, leg: { on: false, knee: [[0, 0, 0], [0, 0, 0]], foot: [[0, 0, 0], [0, 0, 0]] }, arm: [reach(), reach()] };
  constructor(private readonly assets: PeopleAssets, private readonly crowd: Poser, /** where the eyes of each person are */ private readonly eyes: Map<PersonModel, Eyes>) {}

  /** Measures somebody, once. */
  body(p: PersonModel): Body | null {
    let b = this.bodies.get(p.lods[0]!); if (b !== undefined) return b; const eyes = this.eyes.get(p); if (!eyes) { this.bodies.set(p.lods[0]!, null); return null; }
    const N = this.assets.bones, bind: V[] = Array.from({ length: N }, (_, i) => [p.bind[(i + 1) * 7]!, p.bind[(i + 1) * 7 + 1]!, p.bind[(i + 1) * 7 + 2]!]), l = p.lods[0]!, k = eyes.half / 0.03, mouthY = eyes.y - eyes.half * 2.28;
    // how far head and neck reach from c in the direction d, within a tube that is wide enough for some corners of the mesh
    const out = (c: V, d: V, r: number): number => { for (let q = r; ; q *= 1.4) { let best = 0, many = 0; for (let i = 0; i < l.vertexCount; i++) { const w = l.joints[i * 4]!; if (w < CHEST || w > JAW) continue; const v: V = [l.positions[i * 3]! - c[0], l.positions[i * 3 + 1]! - c[1], l.positions[i * 3 + 2]! - c[2]], t = dot(v, d); if (t > 0.02 && len(add(v, d, -t)) < q) { many++; best = Math.max(best, t); } } if (many > 3 || q > 0.05) return best; } };
    const from = (c: V, d: V, r: number): V => { const e = unit(d); return add(c, e, out(c, e, r)); }, z = eyes.z + 0.085 * k, mid: V = [0, eyes.y + 0.02 * k, z], front = (y: number): V => [0, y, from([0, y, z], [0, 0, -1], 0.014)[2]];
    const behind = (y: number): number => { let q = 0; for (let i = 0; i < l.vertexCount; i++) if (l.joints[i * 4]! <= CHEST && Math.abs(l.positions[i * 3 + 1]! - y) < 0.07 && Math.abs(Math.abs(l.positions[i * 3]!) - 0.09 * k) < 0.05) q = Math.max(q, l.positions[i * 3 + 2]!); return q; };
    const hand = (s: 0 | 1): Hand => {
      const a = ARM[s], root = bind[a + 1]!, elbow = bind[a + 2]!, wrist = bind[a + 3]!, near = bind[a + 6]!, far = bind[a + 8]!, upper = unit(sub(elbow, root)), lower = unit(sub(wrist, elbow)), knuckles = add(near, sub(far, near), 0.5), f = unit(sub(knuckles, wrist)), g = socketGrip(p, s ? 'rightHand' : 'leftHand')!, grip: V = [g[3]!, g[7]!, g[11]!], n = unit(off(sub(grip, wrist), f));
      let line = unit(off(sub(far, near), f)); if (dot(cross(line, f), n) < 0) line = [-line[0], -line[1], -line[2]]; n.splice(0, 3, ...unit(off(n, line)));
      // the axis of the elbow, out of every clip in which it bends
      const h: V = [0, 0, 0], clips = this.assets.clips, frames = p.clipOffset[clips.length - 1]! + clips[clips.length - 1]!.frames, M = p.motion, R = 1 / 32767; for (let t = 0; t < frames; t += 19) { const rot = (bone: number): Q => { const i = (t * N + bone) * 8; return [M[i]! * R, M[i + 1]! * R, M[i + 2]! * R, M[i + 3]! * R]; }, U = rot(a + 1), c = cross(turn(U, upper), turn(rot(a + 2), lower)); if (len(c) > 0.5) { const v = turn(inv(U), c); for (let q = 0; q < 3; q++) h[q]! += v[q]!; } }
      const tip = (b: number): V => add(bind[b + 1]!, unit(sub(bind[b + 1]!, bind[b]!)), 0.036 * k); return { root, elbow, wrist, upper, lower, hinge: unit(off(h, upper)), f, n, line, palm: add(add(wrist, f, len(sub(knuckles, wrist)) * 0.8), n, 0.012), grip, tips: tip(a + 8), index: tip(a + 6), back: add(add(wrist, f, 0.055), n, -0.018), near, far };
    };
    const half = (x: number): Half => { const to = (c: V, d: V, r: number): V => { const v = from(c, [d[0] * x, d[1], d[2]], r); return [v[0] * x, v[1], v[2]]; }; return { side: to(mid, [0.62, 0.72, 0.28], 0.022), nape: to([0, mouthY - 0.02 * k, bind[NECK]![2]], [0.6, 0, 0.8], 0.02), hair: [0, 0.25, 0.5, 0.75, 1].map((g) => to(mid, [0.72 + 0.32 * g, 0.42 - 0.5 * g, -0.6 + g], 0.022)) }; };
    // the phone is drawn along the fingers with its screen out of the palm; how the clip holds it, the clip says
    const right = hand(1), W = ARM[1] + 3, c = Math.max(0, this.assets.clips.findIndex((q) => q.name === 'phone_text')), m = this.m, at = (bone: number, v: V): [Q, V] => { poseAt(p.motion, (p.clipOffset[c]! + 40) * N + bone, m); return [fromRows(m[0]!, m[1]!, m[2]!, m[4]!, m[5]!, m[6]!, m[8]!, m[9]!, m[10]!), [m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2] + m[3]!, m[4]! * v[0] + m[5]! * v[1] + m[6]! * v[2] + m[7]!, m[8]! * v[0] + m[9]! * v[1] + m[10]! * v[2] + m[11]!]]; }, [hq, hv] = at(W, right.wrist), [pq, pv] = at(PHONE, add(right.grip, right.f, 0.022)), phone = { q: mul(inv(hq), pq), at: add(right.wrist, turn(inv(hq), sub(pv, hv))) };
    b = { bind, k, eyes, mid, mouth: front(mouthY), brow: front(eyes.y + 0.05 * k), bridge: front(eyes.y + 0.002), half: [half(-1), half(1)], loin: (bind[LOIN]![1] + bind[BACK]![1]) / 2, back: behind((bind[LOIN]![1] + bind[BACK]![1]) / 2), phone, hand: [hand(0), right] }; this.bodies.set(p.lods[0]!, b); return b;
  }
  private rest(): void { const s = this.shape; Object.assign(s, { spine: 0, side: 0, round: 0, nod: 0, face: 0, tip: 0, jaw: 0, fore: 0, lids: 0, sway: 0 }); s.gaze.w = s.shrug[0] = s.shrug[1] = 0; s.leg.on = false; for (const r of s.arm) { r.w = 0; r.crook = false; r.of = HEAD; r.grip = 0; r.then = null; } }
  /** What the body does at this moment. Everything is said for somebody who uses the right hand. */
  private act(a: Act, b: Body): void {
    const s = this.shape, { t, long, kind, seed } = a, R = s.arm[1], L = s.arm[0], k = b.k; this.rest();
    const to = (r: Reach, w: number, of: number, at: V, on: On, f: V, n: V, pole: V, curl: Reach['curl']): void => { r.w = w; r.of = of; r.at = at; r.on = on; r.f = f; r.n = n; r.pole = pole; r.curl = curl; r.tuck = false; r.thumb = null; r.loose = 0; }, rest = long - 0.75, shoulder = b.hand[1].root, head = b.half[a.side];
    /** Every cough bends the body for a moment: fast in, slower out. */ const jolt = (up: number, down: number): number => { let q = 0; const B = BURSTS[kind]!; for (let i = 0; i < bursts(kind, seed); i++) { const d = t - B[i]! + up; if (d > 0) q = Math.max(q, (d < up ? soft(0, up, d) : 1 - soft(up, up + down, d)) * (1 - 0.14 * i)); } return q; };
    if (kind === HABIT.Cough) {
      const w = hill(0, 0.55, long - 0.7, long, t), j = jolt(0.07, 0.3), i = hill(0.3, 0.55, 0.55, 0.7, t); s.spine = 0.05 * w + 0.1 * j - 0.03 * i; s.nod = 0.14 * w + 0.2 * j - 0.05 * i; s.face = 0.05 * w; s.shrug[0] = 0.05 * i + 0.08 * j; s.shrug[1] = 0.06 * w + 0.05 * i + 0.08 * j; s.jaw = 0.07 * j; s.lids = Math.max(0.95 * soft(0.15, 0.6, j), 0.3 * w);
      to(R, w, HEAD, add(b.mouth, [-0.022, 0.002 + 0.01 * s.jaw, -0.054 * k]), On.Fist, [-0.93, 0.34, -0.1], [0.05, -0.55, 0.83], [0.7, -1, -0.12], [1.35, 1.5, 1.45, 1.6]);
    } else if (kind === HABIT.CoughArm || kind === HABIT.Sneeze) {
      const sneeze = kind === HABIT.Sneeze, in_ = sneeze ? hill(0.1, 0.85, 0.98, 1.1, t) : hill(0.35, 0.6, 0.6, 0.75, t), w = sneeze ? hill(0.35, 1.05, long - 0.85, long - 0.05, t) : hill(0, 0.6, long - 0.75, long, t), j = jolt(sneeze ? 0.09 : 0.08, sneeze ? 0.5 : 0.3);
      s.spine = 0.1 * w + (sneeze ? 0.2 : 0.09) * j - (sneeze ? 0.09 : 0.03) * in_; s.nod = 0.3 * w + (sneeze ? 0.16 : 0.13) * j - (sneeze ? 0.3 : 0.06) * in_; s.face = 0.42 * w; s.side = 0.05 * w; s.round = -0.1 * w; s.jaw = sneeze ? 0.16 * in_ + 0.05 * j : 0.06 * j; s.shrug[1] = 0.34 * w + 0.05 * j; s.shrug[0] = 0.07 * j + 0.06 * in_; s.fore = 0.3 * w; s.lids = Math.max(sneeze ? 0.55 * in_ : 0, soft(0.1, 0.4, j), 0.35 * w);
      R.w = w; R.crook = true; R.at = add(b.mouth, [0.02, 0.022 * k, -0.053 * k]); R.n = [-shoulder[0] * 0.9, shoulder[1] + 0.06 * k, shoulder[2] - 0.16 * k]; R.curl = [0.35, 0.45, 0.45, 0.55];
    } else if (kind === HABIT.Yawn) {
      const o = hill(0.5, 1.7, 3.0, 3.7, t), w = hill(0.45, 1.25, long - 1.0, long, t); s.jaw = 0.28 * o; s.nod = -0.16 * o + 0.03 * w; s.spine = -0.05 * o; s.shrug[0] = s.shrug[1] = 0.12 * o; s.lids = 0.92 * soft(0.25, 0.8, o); s.tip = 0.05 * o;
      to(R, w, HEAD, add(b.mouth, [0.018, -0.032 - 0.008 * o, -0.026 * k - 0.008 * o]), On.Palm, [-0.5, 0.84, -0.2], [0.3, -0.05, 0.95], [0.62, -1, -0.2], [0.18, 0.2, 0.22, 0.25]);
    } else if (kind === HABIT.Scratch) {
      const w = hill(0, 0.75, long - 0.75, long, t), q = Math.sin((t - 0.8) * Math.PI * 2 * 3.4) * hill(0.75, 0.95, rest - 0.35, rest - 0.1, t), d = unit(sub(head.side, b.mid)); s.nod = 0.1 * w; s.tip = -0.09 * w; s.face = -0.06 * w; s.shrug[1] = 0.2 * w;
      to(R, w, HEAD, add(add(head.side, d, 0.004), [-0.35, 0.45, 0.8], 0.011 * q), On.Tips, [-0.42, 0.62, 0.66], [-d[0], -d[1] * 0.9, -d[2]], [1, -0.3, -0.45], [0.45 + 0.1 * q, 0.6 + 0.12 * q, 0.5 + 0.1 * q, 0.65 + 0.12 * q]);
    } else if (kind === HABIT.Nape) {
      const w = hill(0, 0.8, long - 0.8, long, t), q = Math.sin((t - 0.8) * Math.PI * 2 * 1.5) * hill(0.8, 1, rest - 0.4, rest - 0.1, t); s.nod = 0.2 * w; s.tip = -0.1 * w; s.face = 0.1 * w; s.shrug[1] = 0.2 * w;
      to(R, w, NECK, add(head.nape, [0.012 - 0.012 * q, 0.012 * q, 0.012 + 0.006 * q]), On.Tips, [-0.72, 0.25, 0.62], [-0.62, 0, -0.78], [0.85, 0.1, -0.75], [0.35, 0.5, 0.4, 0.55]);
    } else if (kind === HABIT.Hair) {
      const w = hill(0, 0.65, long - 0.7, long, t), g = soft(0.55, long - 0.7, t), h = Math.min(3, Math.floor(g * 4)), d: V = unit([0.72 + 0.32 * g, 0.42 - 0.5 * g, -0.6 + 1.0 * g]); s.nod = 0.08 * w; s.tip = -0.07 * w; s.face = -0.1 * w * (1 - g); s.shrug[1] = 0.12 * w;
      to(R, w, HEAD, add(add(head.hair[h]!, sub(head.hair[h + 1]!, head.hair[h]!), g * 4 - h), d, 0.002), On.Tips, unit([-0.5 + 0.1 * g, 0.5 - 0.25 * g, 0.55 + 0.35 * g]), [-d[0], -d[1], -d[2]], [1, -0.55, -0.5], [0.25, 0.3, 0.32, 0.4]);
    } else if (kind === HABIT.Stretch) {
      const w = hill(0, 0.9, long - 1.0, long, t), o = hill(0.7, 1.7, long - 1.5, long - 0.6, t); s.spine = -0.17 * o; s.nod = -0.2 * o; s.shrug[0] = s.shrug[1] = 0.05 * o; s.fore = -0.35 * w; s.lids = 0.75 * o;
      for (const r of [R, L]) to(r, w, LOIN, [0.1 * k, b.loin - 0.03 * k, b.back + 0.004], On.Palm, [-0.62, -0.78, 0.02], [-0.25, 0, -1], [0.55, -0.35, 1], [0.15, 0.2, 0.2, 0.25]);
    } else if (kind === HABIT.Watch) {
      const w = hill(0, 0.65, long - 0.7, long, t); s.nod = 0.42 * soft(0.15, 0.75, t) * (1 - soft(long - 0.85, long - 0.2, t)); s.face = -0.1 * w; s.spine = 0.03 * w; s.shrug[1] = 0.04 * w; s.lids = 0.18 * w;
      to(R, w, CHEST, [0.02, shoulder[1] - 0.125 * k, shoulder[2] - 0.27 * k], On.Wrist, [-0.95, 0.12, -0.2], [0.05, -0.82, -0.57], [0.8, -0.8, 0.1], [0.5, 0.6, 0.6, 0.7]);
    } else if (kind === HABIT.Rub) {
      const w = hill(0, 0.6, long - 0.7, long, t), q = Math.sin(t * Math.PI * 2 * 2.1) * hill(0.5, 0.8, rest - 0.2, rest, t); s.shrug[0] = s.shrug[1] = 0.17 * w + 0.01 * q; s.nod = 0.1 * w; s.spine = 0.04 * w;
      for (const [r, m] of [[R, 1], [L, -1]] as const) to(r, w, CHEST, [0.004, shoulder[1] - 0.235 * k + 0.012 * q * m, shoulder[2] - 0.29 * k - 0.024 * q * m], On.Palm, [-0.24, 0.46, -0.85], [-1, 0.02, 0.27], [0.75, -0.9, 0.35], [0.1, 0.15, 0.12, 0.16]);
    } else if (kind === HABIT.Hunch) {
      const w = hill(0, 0.6, long - 0.9, long, t); s.shrug[0] = s.shrug[1] = 0.27 * w + 0.012 * w * Math.sin(t * 57); s.fore = 0.14 * w; s.nod = 0.13 * w; s.spine = 0.06 * w; s.lids = 0.2 * w;
    } else if (kind === HABIT.Brow) {
      const w = hill(0, 0.7, long - 0.7, long, t), g = soft(0.65, long - 0.8, t); s.nod = 0.1 * w; s.tip = -0.04 * w; s.face = 0.06 * w; s.shrug[1] = 0.16 * w; s.lids = 0.6 * w;
      to(R, w, HEAD, add(b.brow, [-0.04 + 0.1 * g, 0.006, 0.02 * g * g - 0.012]), On.Back, [-0.97, 0.2, -0.05 + 0.15 * g], [0.05, -0.12, -1], [1, -0.25, -0.55], [0.45, 0.55, 0.5, 0.6]);
    } else if (kind === HABIT.Glasses) {
      const w = hill(0, 0.6, long - 0.7, long, t), q = hill(0.65, 0.85, 1.0, 1.25, t); s.nod = 0.06 * w; s.lids = 0.25 * w; s.shrug[1] = 0.05 * w;
      to(R, w, HEAD, add(b.bridge, [0.003, -0.004 + 0.006 * q, -0.014 + 0.005 * q]), On.Index, [-0.42, 0.86, 0.28], [-0.45, -0.1, 0.89], [0.65, -1, -0.2], [0.18, 0.25, 1.1, 1.3]);
    } else if (kind === HABIT.Shift) { const w = hill(0, 1.1, long - 1.1, long, t); s.sway = 0.036 * k * w; s.side = -0.045 * w; s.tip = 0.02 * w; }
    else if (kind === HABIT.Look) { const w = hill(0, 0.5, long - 0.75, long, t), f = 0.4 + 0.35 * seed; s.face = f * w; s.round = 0.14 * w; s.nod = (seed * 7 % 1 - 0.5) * 0.14 * w; }
  }

  /** Bends the pose of the clip into that shape: 3 rows of 4 numbers for every bone, laid over its matrix. */
  bend(a: Act, b: Body, out: Float32Array, at: number): void { this.act(a, b); this.lay(a, a.w * a.w * (3 - 2 * a.w), a.kind === HABIT.Hunch || a.kind === HABIT.Stretch, b, out, at); }
  /** The same for what others want of them. */
  asked(a: Asked, b: Body, out: Float32Array, at: number): void {
    this.rest(); const s = this.shape, [L, R] = s.arm, w = a.arms * a.arms * (3 - 2 * a.arms), h = a.head * a.head * (3 - 2 * a.head), H = b.hand[1], S = H.root, k = b.k, long = len(sub(H.elbow, S)) + len(sub(H.wrist, H.elbow)), eye: V = [0, b.eyes.y, b.eyes.z]; Object.assign(s.gaze, { w: h, yaw: a.yaw, pitch: a.pitch }); s.round = -0.12 * a.yaw * h;
    const to = (r: Reach, at: V, on: On, f: V, n: V, pole: V, curl: Reach['curl']): void => { r.w = w; r.of = FREE; r.at = at; r.on = on; r.f = f; r.n = n; r.pole = pole; r.curl = curl; r.tuck = false; r.thumb = null; r.loose = 0; }, lift = (t: V): void => to(R, t, On.Phone, [0, 1, 0], [0, 0, 1], [0.6, -1, 0.25], null);
    if (a.kind === ASK.Clap) { // the hands meet on the beat, or three to four times a second, everybody at their own pace
      const open = 0.17 * k * (a.beat === undefined ? Math.abs(Math.sin(Math.PI * (3 + a.seed) * (a.t + a.seed * 9))) : Math.sin(Math.min(1, Math.abs(a.beat) / 0.18) * Math.PI * 0.5)), y = S[1] - 0.25 * long; to(R, [open * 0.5, y, S[2] - 0.55 * long], On.Palm, [-0.12, 0.8, -0.6], [-1, 0, 0.12], [0.8, -1, 0.3], [0.08, 0.1, 0.1, 0.12]); to(L, [open * 0.5, y + 0.012, S[2] - 0.55 * long - 0.008], On.Palm, [-0.3, 0.68, -0.68], [-1, -0.05, 0.12], [0.8, -1, 0.3], [0.08, 0.1, 0.1, 0.12]);
    } else if (a.kind === ASK.PhoneUp) { // between the eyes and what they take a picture of
      const y = Math.max(-0.5, Math.min(0.5, a.yaw)), p = Math.max(-0.4, Math.min(0.55, a.pitch)), d: V = [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)], t = add(add(eye, d, 0.68 * long), [0.02, -0.07 * k, 0]); lift(t); R.n = [-d[0], -d[1], -d[2]]; R.f = unit(off([0, 1, 0], d));
    } else if (a.kind === ASK.Selfie) { const t = add(eye, [0.13 * k, 0.05 * k, -0.86 * long]), d = unit(sub(eye, t)); lift(t); R.n = d; R.f = unit(off([0, 1, 0], d)); Object.assign(s.gaze, { yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(-d[1]) }); s.tip = 0.06 * w; }
    else if (a.kind === ASK.Wave) { const q = Math.sin((a.t + a.seed) * Math.PI * 2 * 1.35); to(R, [S[0] + (0.13 + 0.065 * q) * k, b.eyes.y + 0.06 * k, S[2] - 0.2 * k], On.Wrist, [0.3 * q, 1, -0.12], [0, 0.1, -1], [1, -0.75, 0.15], [0.1, 0.15, 0.12, 0.18]); s.shrug[1] = 0.12 * w; }
    else if (a.kind === ASK.Usher) {
      const v = a.beat ?? 1, u = Math.min(1, Math.max(0, Math.abs(v) - 1)), A = v < 0 ? L : R, l = (p: V, q: V): V => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u]; s.spine = (0.05 + 0.06 * u) * w;
      to(A, l([S[0] + 0.33 * k, S[1] - 0.33 * long, S[2] - 0.42 * long], [0.06, S[1] - 0.18 * long, S[2] - 0.74 * long]), On.Palm, l([0.72, -0.12, -0.68], [-0.1, 0.92, -0.3]), l([-0.25, 0.9, -0.35], [0, 0.25, -1]), [0.6, -1, 0.3], [0.12, 0.16, 0.18, 0.22]);
    } else if (a.kind === ASK.Scold) {
      if (a.seed < 0.45) { // the fist, beside the head, three short shakes and a pause
        const c = (a.t + a.seed * 3) % 1.5, q = c < 0.95 ? Math.sin(c * Math.PI * 2 * 3.2) : 0; to(R, [S[0] + 0.1 * k, b.eyes.y - 0.03 * k + 0.035 * k * q, S[2] - (0.34 + 0.05 * q) * k], On.Wrist, [0.05, 0.93, -0.36 - 0.3 * q], [-0.95, 0.1, 0.1], [0.9, -1, 0.2], [1.25, 1.35, 1.4, 1.4]); R.tuck = true; s.spine = 0.07 * w; s.nod = 0.05 * w;
      } else { // what was that supposed to be: the arms fly open, palms up, drop a little and go up again
        const c = (a.t * 0.62 + a.seed) % 1, u = c < 0.18 ? c / 0.18 : c < 0.6 ? 1 : Math.max(0.35, 1 - (c - 0.6) / 0.25), y = S[1] - (0.36 - 0.2 * u) * long, x = (0.2 + 0.12 * u) * k, z = S[2] - (0.42 + 0.06 * u) * long; to(R, [S[0] + x, y, z], On.Palm, [0.45, 0.25, -0.85], [-0.2, 0.95, 0.2], [0.7, -1, 0.35], [0.1, 0.14, 0.16, 0.2]); to(L, [S[0] + x, y - 0.02 * k, z], On.Palm, [0.45, 0.2, -0.86], [-0.2, 0.95, 0.2], [0.7, -1, 0.35], [0.1, 0.14, 0.16, 0.2]); s.shrug[0] = s.shrug[1] = 0.1 * u * w; s.spine = 0.04 * w;
      }
    } else if (a.kind === ASK.Rest) { // the palms lie on the thighs, wherever these are; a slow breath goes through the back; the left hand may take a can, the right foot may stand on a step
      const { look, reach: go, near, shut, lift: high, tip, turn: spin, tilt } = sipAt(a.beat), low = go * (1 - high), /** a beat below 0: the hands have something else to do, by so much */ free = Math.min(1, Math.max(0, -(a.beat ?? 0))), shift = Math.sin(a.t * 0.37 + a.seed * 6);
      s.spine = (0.15 + 0.012 * Math.sin(a.t * Math.PI * 2 * 0.2) + 0.05 * low - 0.07 * tip) * w * (1 - free); s.side = (0.035 + 0.012 * shift - 0.2 * low) * w * (1 - free); s.round += 0.05 * w * (1 - free); s.gaze.yaw += 0.5 * look; s.gaze.pitch += 0.13 * tip - 0.5 * look; s.tip = 0.03 * w * (1 - go); s.jaw = 0.05 * tip * w; s.lids = (0.2 + 0.15 * tip + 0.15 * look) * w;
      const joint = (bone: number): V => { const p = b.bind[bone]!, m = this.crowd.pose(a.slot, bone, this.m); return [m[0]! * p[0] + m[1]! * p[1] + m[2]! * p[2] + m[3]!, m[4]! * p[0] + m[5]! * p[1] + m[6]! * p[2] + m[7]!, m[8]! * p[0] + m[9]! * p[1] + m[10]! * p[2] + m[11]!]; };
      for (const h of [0, 1] as const) { const o = LEGS + h * 4, T = joint(o), K = joint(o + 1), F = joint(o + 2), q = h * a.knee, over = Math.sin(Math.PI * Math.min(1, q)), z = Math.min(F[2], PERCH.clear) - (h ? 0 : 0.045), to: V = [F[0] * (h ? 1 - 0.1 * q : 1.3), F[1] + PERCH.sink + PERCH.rise * q + 0.07 * over, z + (PERCH.back - z) * q - 0.05 * over]; s.leg.on = true; s.leg.foot[h] = to; s.leg.knee[h] = bent(T, to, len(sub(K, T)), len(sub(F, K)), [(h ? 0.14 : -0.24), 0.35, -1]); }
      for (const [r, h] of [[L, 0], [R, 1]] as const) {
        const T = joint(LEGS + h * 4), K = s.leg.knee[h]!, on = add(T, sub(K, T), h ? 0.8 : 0.6); // along the thigh, whatever its slope, a little inwards, and flat on it: `d` and `down` as if it were the right one
          const e = sub(K, T), g = len(e), d: V = [(h ? e[0] : -e[0]) / g, e[1] / g, e[2] / g], down = unit([d[0] * d[1], d[1] * d[1] - 1, d[2] * d[1]]); const lie = LIE[h], bow = h * a.knee; /* (the raised thigh falls away under the fingers) */ to(r, add([Math.abs(on[0]), on[1], on[2]], down, -lie[0] * k), On.Palm, unit(add(add(d, [-1, 0, 0], lie[1]), down, lie[2])), unit(add(add(down, d, -lie[2]), [-1, 0, 0], lie[3])), [0.75, -0.6, 0.7], [lie[4] + 0.17 * bow, lie[5], lie[6] + 0.06 * bow, lie[7]]); r.thumb = lie[8]; r.of = HERE;
          if (h && free > 0) { // the phone is in his right hand: that goes where the clip has it, but clear of the thigh, and on the way there over the knee
            const H = b.hand[1], m = this.crowd.pose(a.slot, ARM[1] + 3, this.m), way = (v: V, p: number): V => [m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2] + m[3]! * p, m[4]! * v[0] + m[5]! * v[1] + m[6]! * v[2] + m[7]! * p, m[8]! * v[0] + m[9]! * v[1] + m[10]! * v[2] + m[11]! * p], palm = way(H.palm, 1), f = way(H.f, 0), n = way(H.n, 0), S = joint(ARM[1] + 1), W = joint(ARM[1] + 3), E = joint(ARM[1] + 2), out = unit(sub(E, add(S, sub(W, S), 0.5))), t = free * free * (3 - 2 * free), arc = Math.sin(Math.PI * t), mixed = (p: V, q: V): V => add(p, sub(q, p), t);
            r.at = mixed(r.at, [palm[0], palm[1] + LIFT * k, palm[2]]); r.at[1] += 0.075 * arc * k; r.f = unit(mixed(r.f, f)); r.n = unit(mixed(r.n, n)); r.pole = unit(mixed(unit(r.pole), out)); r.loose = t;
          }
          if (h || go <= 0) continue;
        // round the thigh to the can, onto it from outside, up before the chest and with its rim to the lips, about which it tips
        const l = (p: V, q: V, t: number): V => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t], z = this.crowd.placed[a.slot * 16 + 8]! || 1, C = Math.cos(tilt), Z = Math.sin(tilt), lean = (v: V): V => [v[0], v[1] * C - v[2] * Z, v[1] * Z + v[2] * C], up = lean([0, 1, 0]), rim = lean([0, 0, 1]), f = lean([-Math.sin(spin), -0.12, -Math.cos(spin)]), n = lean([-Math.cos(spin), 0, Math.sin(spin)]), top = SIP.tall - SIP.grip, gap = 0.055 * (1 - near), m = b.mouth;
        r.at = l(r.at, [SIP.at[0] / z - n[0] * gap, (SIP.at[1] + SIP.grip) / z + 0.25 * gap, SIP.at[2] / z - n[2] * gap], go); const over = Math.sin(Math.PI * go) * (1 - high); r.at[0] += 0.05 * over; r.at[1] += 0.075 * over; r.grip = go; r.then = { w: high, at: [0, m[1] - 0.005 * k, m[2] - 0.003 * k], off: [-(top * up[0] + SIP.lip * rim[0]) / z, -(top * up[1] + SIP.lip * rim[1]) / z, -(top * up[2] + SIP.lip * rim[2]) / z], arc: [0.045, 0.02, -0.13] };
        r.f = l(r.f, f, go); r.n = l(r.n, n, go); r.pole = l(l(r.pole, [1, -0.1, 0.55], go), [0.85, -1, 0.1], high); const c = r.curl as readonly [number, number, number, number], open = go * (1 - shut); r.curl = [0, 1, 2, 3].map((i) => c[i]! + (SIP.round[i]! - c[i]!) * shut) as [number, number, number, number]; r.thumb = SIP.round[4] * shut;
      }
    } else if (a.kind === ASK.Shake) { // both hands meet halfway, on the middle line of both, palm to palm; up and down three times
      const t = a.beat ?? 0, q = 0.028 * Math.sin((t - SHAKE.from) * Math.PI * 2 * 2.5) * hill(SHAKE.from, SHAKE.from + 0.12, SHAKE.till - 0.12, SHAKE.till, t); s.spine = 0.07 * w; s.shrug[1] = 0.03 * w;
      const z = this.crowd.placed[a.slot * 16 + 8]! || 1; /* not everybody is drawn equally large, and the hands have to meet */ to(R, [0.01 / z, (SHAKE.high + q) / z, -SHAKE.apart / 2 / z], On.Palm, [-0.08, 0.05 + 2 * q, -1], [-1, -0.04, 0.05], [0.45, -1, 0.35], [0.3, 0.4, 0.42, 0.5]);
    }
    this.lay({ slot: a.slot, side: 1 }, 1, false, b, out, at);
  }
  private lay(a: { slot: number; side: 0 | 1 }, w: number, both: boolean, b: Body, out: Float32Array, at: number): void {
    const s = this.shape, { q, j, Q, J, m } = this, flip = a.side ? 1 : -1, N = this.assets.bones;
    for (let i = 0; i < N; i++) { if (i >= LEGS && i !== PHONE && !s.leg.on) continue; this.crowd.pose(a.slot, i, m); const p = b.bind[i]!; q[i] = i === PHONE ? q[ARM[1] + 3]! : fromRows(m[0]!, m[1]!, m[2]!, m[4]!, m[5]!, m[6]!, m[8]!, m[9]!, m[10]!); j[i] = [m[0]! * p[0] + m[1]! * p[1] + m[2]! * p[2] + m[3]!, m[4]! * p[0] + m[5]! * p[1] + m[6]! * p[2] + m[7]!, m[8]! * p[0] + m[9]! * p[1] + m[10]! * p[2] + m[11]!]; }
    /** A bone goes where its parent takes it; `more` turns it further, in the space of the person, and `own` replaces its turn against the parent. */
    const set = (i: number, more: Q | null, own?: Q): void => { const p = PARENT[i]!; if (p < 0) { Q[i] = more ? mul(more, q[i]!) : q[i]!; J[i] = j[i]!; return; } const d = mul(Q[p]!, inv(q[p]!)); J[i] = add(J[p]!, turn(d, sub(j[i]!, j[p]!))); const o = own ? mul(Q[p]!, own) : mul(d, q[i]!); Q[i] = more ? mul(more, o) : o; };
    const lean = (forward: number, round: number, side: number): Q => mul(about(Y, -round * flip * w), mul(about(X, -forward * w), about(Z, -side * flip * w)));
    // whoever sits looks far round at times: the head comes back before a hand goes to it
    const R = s.arm[1], fz = turn(mul(inv(q[CHEST]!), q[HEAD]!), [0, 0, -1]), yaw = Math.atan2(-fz[0], -fz[2]), back = R.crook || R.of === HEAD || R.of === NECK ? about(Y, (Math.max(-0.2, Math.min(0.2, yaw)) - yaw) * 0.5 * R.w * w) : ONE;
    set(PELVIS, null); set(LOIN, lean(s.spine * 0.3, 0, s.side * 0.5)); set(BACK, lean(s.spine * 0.35, s.round * 0.5, s.side * 0.5)); set(CHEST, lean(s.spine * 0.35, s.round * 0.5, 0)); set(NECK, mul(lean(s.nod * 0.4, s.face * 0.4, s.tip * 0.4), back)); set(HEAD, mul(lean(s.nod * 0.6, s.face * 0.6, s.tip * 0.6), back));
    if (s.gaze.w > 0) { // from where the clip has the head to where it should look, the neck a part of the way
      const g = turn(mul(mul(Q[CHEST]!, inv(q[CHEST]!)), q[HEAD]!), [0, 0, -1]), y = Math.atan2(-g[0], -g[2]), p = Math.asin(Math.max(-1, Math.min(1, g[1]))), v = s.gaze.w, T = mul(mul(about(Y, y + (s.gaze.yaw - y) * v), about(X, p + (s.gaze.pitch - p) * v)), inv(mul(about(Y, y), about(X, p)))), N1 = mix(ONE, T, 0.4); set(NECK, N1); set(HEAD, mul(mul(about(Z, -s.tip * flip), T), inv(N1)));
    } set(JAW, lean(s.jaw, 0, 0));
    for (const h of [0, 1] as const) { // the hand that acts takes the first part; everything it was told is as if seen in a mirror when it is the left one
      const e = ARM[h], main = h === a.side, r = s.arm[main ? 1 : 0], c = main ? 1 : 0, x = h ? 1 : -1, H = b.hand[h], mir = (v: V): V => [v[0] * x, v[1], v[2]]; set(e, mul(about(Z, s.shrug[c] * x * w), about(Y, (main || both ? s.fore : 0) * x * w)));
      if (r.w * w < 1e-4) { set(e + 1, null, mul(inv(Q[e]!), mul(mul(Q[CHEST]!, inv(q[CHEST]!)), q[e + 1]!))); for (let i = 2; i < 10; i++) set(e + i, null); continue; } // an arm that does nothing hangs as before, whatever its shoulder does
      const C = r.curl ?? NONE, v = r.w * w, l1 = len(sub(H.elbow, H.root)), l2 = len(sub(H.wrist, H.elbow)), put = (of: number, p: V): V => (of === HERE ? p : of === FREE ? add(p, sub(J[CHEST]!, b.bind[CHEST]!)) : add(J[of]!, turn(Q[of]!, sub(p, b.bind[of]!)))); set(e + 1, null); const S = J[e + 1]!; let elbow: V, wrist: V, palm: Q | null = null;
      if (r.crook) { const E = put(r.of, mir(r.at)); elbow = add(S, unit(sub(E, S)), l1); wrist = add(elbow, unit(sub(put(CHEST, mir(r.n)), elbow)), l2); }
      else {
        const base = r.of === FREE || r.of === HERE ? ONE : r.of === HEAD || r.of === NECK ? Q[r.of]! : Q[CHEST]!, f = unit(turn(base, mir(r.f))), n = turn(base, mir(r.n)); palm = frame(H.f, H.n, f, n); let T: V;
        // where on the hand it touches: finger tips move as the fingers close
        const tip = (from: V, mid: V, end: V, c1: number, c2: number): V => { const A = about(H.line, c1), B = about(H.line, c1 + c2); return add(add(from, turn(A, sub(mid, from))), turn(B, sub(end, mid))); };
        if (r.on === On.Phone) { // it is drawn along the fingers with its screen out of the palm (tools/people), but the clip holds it in its own way
          palm = frame(turn(b.phone.q, H.f), turn(b.phone.q, H.n), f, n); T = b.phone.at;
        } else T = r.on === On.Palm ? add(add(H.palm, sub(H.grip, H.palm), r.grip), H.n, SIP.out * r.grip) : r.on === On.Fist ? H.grip : r.on === On.Back ? H.back : r.on === On.Wrist ? H.wrist : r.on === On.Index ? tip(H.near, b.bind[e + 7]!, H.index, C[0], C[1]) : tip(H.far, b.bind[e + 9]!, H.tips, C[2], C[3]);
        let goal = put(r.of, mir(r.at)); if (r.then) goal = add(add(goal, sub(add(put(HEAD, mir(r.then.at)), mir(r.then.off)), goal), r.then.w), mir(r.then.arc), Math.sin(Math.PI * r.then.w)); const W = add(goal, turn(palm, sub(T, H.wrist)), -1), to = sub(W, S), dir = unit(to), d = Math.max(Math.abs(l1 - l2) + 0.03, Math.min((l1 + l2) * 0.995, len(to))), g = (l1 * l1 - l2 * l2 + d * d) / (2 * d); wrist = add(S, dir, d); elbow = add(add(S, dir, g), unit(off(turn(Q[CHEST]!, mir(r.pole)), dir)), Math.sqrt(Math.max(0, l1 * l1 - g * g)));
      }
      // upper arm and forearm lie in one plane with the axis of the elbow across it; what the hand turns further, the forearm takes half of
      const u = unit(sub(elbow, S)), f = unit(sub(wrist, elbow)), axis = unit(cross(u, f)), U = frame(H.upper, H.hinge, u, axis), F0 = mul(about(axis, Math.acos(Math.max(-1, Math.min(1, dot(u, f)))) - Math.acos(Math.max(-1, Math.min(1, dot(H.upper, H.lower))))), U), more = palm ? twist(mul(palm, inv(F0)), f) : 0, F = mul(about(f, more * 0.55), F0), P = palm ?? F0;
      const local = (i: number): Q => mul(inv(q[PARENT[i]!]!), q[i]!), aim = (i: number, own: Q): void => set(i, null, mix(local(i), own, v)); aim(e + 1, mul(inv(Q[e]!), U)); aim(e + 2, mul(inv(U), F)); aim(e + 3, mul(inv(F), P));
      if (!r.curl) { for (let i = 4; i < 10; i++) set(e + i, null); continue; }
      for (const [i, c1, c2] of [[e + 6, C[0], C[1]], [e + 8, C[2], C[3]]] as const) { for (const [q, c] of [[i, c1], [i + 1, c2]] as const) set(q, null, mix(local(q), about(H.line, c), v * (1 - r.loose))); } const fist = r.thumb ?? Math.min(1, C[2] / 1.3);
      if (r.tuck) { // over the first two fingers instead of standing off
        const over = unit(sub(H.far, H.near)), d1 = unit(sub(b.bind[e + 5]!, b.bind[e + 4]!)), t1 = unit(add(add(add([0, 0, 0], H.f, 0.5), over, 0.45), H.n, 0.75)), t2 = unit(add(add(add([0, 0, 0], H.f, 0.1), over, 1), H.n, 0.12)), a = onto(d1, t1), c = onto(d1, turn(inv(a), t2)); set(e + 4, null, mix(local(e + 4), a, v)); set(e + 5, null, mix(local(e + 5), c, v)); continue;
      }
      set(e + 4, null, mix(local(e + 4), about(H.line, 0.45 * fist), v * 0.8 * (1 - r.loose))); set(e + 5, null, mix(local(e + 5), about(H.line, 1 * fist), v * 0.8 * (1 - r.loose)));
    }
    const sway = s.sway * flip * w, hip = b.bind[LEGS]![1];
    if (s.leg.on) for (const h of [0, 1] as const) { // thigh and shin turn the shortest way, the foot stays as level as it was
      const o = LEGS + h * 4, K = s.leg.knee[h], F = s.leg.foot[h]; Q[o] = mul(onto(unit(sub(j[o + 1]!, j[o]!)), unit(sub(K, j[o]!))), q[o]!); J[o] = j[o]!; Q[o + 1] = mul(onto(unit(sub(j[o + 2]!, j[o + 1]!)), unit(sub(F, K))), q[o + 1]!); J[o + 1] = K; Q[o + 2] = q[o + 2]!; J[o + 2] = F; Q[o + 3] = q[o + 3]!; J[o + 3] = add(F, sub(j[o + 3]!, j[o + 2]!));
    }
    for (let i = 0; i < N; i++) {
      const o = at + i * 12; if (i >= LEGS && i !== PHONE && !(s.leg.on && i < LEGS + 8)) { out.set(sway ? [1, sway / hip, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] : [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], o); continue; } // the feet stay, the hips go
      const g = i === PHONE ? ARM[1] + 3 : i, d = mul(Q[g]!, inv(q[g]!)), [x, y, z, c] = d, t = sub(J[g]!, turn(d, j[g]!)); const held = i === PHONE ? s.arm[a.side ? 1 : 0].loose : 0; if (held > 0) { const H = b.hand[1], e = turn(Q[g]!, [H.n[0] * SLIDE, H.n[1] * SLIDE, H.n[2] * SLIDE]); for (let c = 0; c < 3; c++) t[c]! += e[c]! * held; } out[o] = 1 - 2 * (y * y + z * z); out[o + 1] = 2 * (x * y - z * c); out[o + 2] = 2 * (x * z + y * c); out[o + 3] = t[0] + sway; out[o + 4] = 2 * (x * y + z * c); out[o + 5] = 1 - 2 * (x * x + z * z); out[o + 6] = 2 * (y * z - x * c); out[o + 7] = t[1]; out[o + 8] = 2 * (x * z - y * c); out[o + 9] = 2 * (y * z + x * c); out[o + 10] = 1 - 2 * (x * x + y * y); out[o + 11] = t[2];
    }
  }
}
