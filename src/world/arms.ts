/**
 * Arms that reach for something the clips know nothing about: the hand of whoever walks alongside, or a parcel. The clip decides on everything else; here
 * shoulder and elbow are turned just so far that the palm arrives where it should be, and skin.wgsl applies that to the bones of the arm.
 */
import type * as pc from 'playcanvas';
import { poseAt, socketGrip, type PeopleAssets, type PeopleLod, type PersonModel } from './people-assets.ts';
import { storage, upload } from '../render/gpu.ts';
import { PARCELS } from '../sim/types.ts';

/** Arms at once, and vec4 per arm: three rows each for upper arm, forearm, hand, and the two halves of the fingers. */
const ARMS = 192, ROWS = 15;
/** Radians by which the fingers close around a hand, at the knuckles and in the middle. */ const CLOSE = [0.55, 0.85] as const;
/** Seconds to take a hand and to let go of it. */ const EASE = 0.4;
/** Metres (of the head from the camera) at which nobody can see whether hands touch, or hold a parcel. */ const FAR = 60, FAR_BOX = 110;
type V3 = [number, number, number];
/** How many parcels can be carried at once. */ export const BOXES = 14;
/** Seconds to lift one out of a hold. */ const LIFT = 1.55;
/** From 0 to 1, gently. */ const ease = (t: number): number => { const q = Math.max(0, Math.min(1, t)); return q * q * (3 - 2 * q); };
/** What the crowd knows about the person in a slot at this moment. */
export interface Poser { person(slot: number): PersonModel; /** Skinning matrix of a bone in the pose being shown, 3x4 by rows. */ pose(slot: number, bone: number, out: Float32Array): Float32Array; /** 16 numbers per slot: position, yaw at 0 to 3, scale at 8. */ readonly placed: Float32Array }
/** What people do with their hands, as in PedState. */
export interface Hands { id: Uint32Array; mate: Int16Array; load: Uint8Array; speed: Float32Array }

const put = (m: Float32Array, p: ArrayLike<number>, out: V3): V3 => { for (let r = 0; r < 3; r++) out[r] = m[r * 4]! * p[0]! + m[r * 4 + 1]! * p[1]! + m[r * 4 + 2]! * p[2]! + m[r * 4 + 3]!; return out; };
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, along = (a: V3, d: V3, t: number): V3 => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
/** Turn by an angle (as its sine and cosine) about a unit axis, 3x3 by rows. */
const spin = (a: V3, s: number, c: number): number[] => { const [x, y, z] = a, t = 1 - c; return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]; };
/** The shortest turn that takes direction a to direction b. */
const swing = (a: V3, b: V3): number[] => { const x: V3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], s = len(x); return s < 1e-6 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : spin([x[0] / s, x[1] / s, x[2] / s], s, dot(a, b)); };
const times = (a: number[], b: number[]): number[] => { const o: number[] = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[c + 3]! + a[r * 3 + 2]! * b[c + 6]!); return o; };
const apply = (m: number[], v: V3): V3 => [m[0]! * v[0] + m[1]! * v[1] + m[2]! * v[2], m[3]! * v[0] + m[4]! * v[1] + m[5]! * v[2], m[6]! * v[0] + m[7]! * v[1] + m[8]! * v[2]];

/** Where shoulder, elbow and palm are in the pose the mesh was made in, the knuckles of index and little finger, the joints in the middle of both, and which way they bend. */
interface Joints { shoulder: V3; elbow: V3; palm: ArrayLike<number>; knuckle: [V3, V3]; middle: [V3, V3]; bend: 1 | -1 }
interface Hold { /** 0 hangs … 1 holds. */ w: number; /** Aim of the palm in the space of the person. */ to: V3; side: 0 | 1; /** Turn of the hand about the forearm. */ twist: number; /** How far the fingers close, 0..1. */ close: number; frame: number; /** Where the palm really is, before the body bows, and which way the forearm points. */ at: V3; along: V3 }

export class Arms {
  /** One vec4 per slot: number of the left and of the right arm, 0 for one that does as the clip says; how far somebody bows, in radians, and the height of their hips. After them the arms. */ readonly buffer: pc.StorageBuffer;
  private readonly data: Float32Array; private readonly known = new WeakMap<PeopleLod, [Joints, Joints]>(); /** By twice the id of the person, plus 1 for the right arm. */ private readonly holds = new Map<number, Hold>(); private frame = 0; private used = false;
  private readonly m = new Float32Array(12); private readonly S: V3 = [0, 0, 0]; private readonly E: V3 = [0, 0, 0]; private readonly P: V3 = [0, 0, 0]; private readonly reaches = new Float64Array(8);
  /** Parcels being carried now: whose, which kind, and place, yaw and pitch; and their colour, which app/parcels.ts knows. */ readonly boxes = { n: 0, id: new Uint32Array(BOXES), kind: new Uint8Array(BOXES), at: new Float32Array(BOXES * 5), tint: new Uint32Array(BOXES) };
  /** Tools in people's hands, filled anew before every frame (app/works.ts): how far their back is bent, radians, and where the palms of the left and the right hand belong in the world (NaN = that hand does as the clip says). */ readonly grips = new Map<number, { bow: number; at: Float64Array; twist: number }>();
  /** Where a parcel stands that somebody (by id) is about to take, its middle; false if nobody knows. */ stood: ((id: number, out: V3) => boolean) | null = null;
  /** Since when somebody has had theirs, seconds, and where it stood in their space. */ private readonly since = new Map<number, { t: number; frame: number; from: V3 }>(); private bows = 0;
  constructor(device: pc.GraphicsDevice, private readonly slots: number, private readonly assets: PeopleAssets, private readonly crowd: Poser) { this.data = new Float32Array((slots + (ARMS + 1) * ROWS) * 4); this.buffer = storage(device, this.data.byteLength); upload(this.buffer, this.data); }

  /** The bones clavicle, upper arm, forearm and hand follow one another in the palette, then come the fingers. */
  private hand(side: 0 | 1): number { return this.assets.sockets[side ? 'rightHand' : 'leftHand']!; }
  /** A joint is the point that two neighbouring bones always agree on; a hinge leaves its place along the axis open, there the skin around it decides. */
  private joint(p: PersonModel, bone: number, parent = bone - 1): V3 {
    const l = p.lods[0]!, c: V3 = [0, 0, 0]; let n = 0; for (let i = 0; i < l.vertexCount; i++) { let a = 0, b = 0; for (let k = 0; k < 4; k++) { const j = l.joints[i * 4 + k]!, w = l.weights[i * 4 + k]!; if (j === bone) a += w; else if (j === parent) b += w; } if (Math.min(a, b) < 40) continue; for (let k = 0; k < 3; k++) c[k] = c[k]! + l.positions[i * 3 + k]!; n++; } if (n) for (let k = 0; k < 3; k++) c[k] = c[k]! / n;
    const B = this.assets.bones, clips = this.assets.clips, frames = p.clipOffset[clips.length - 1]! + clips[clips.length - 1]!.frames, A = new Float32Array(12), b = [0, 0, 0], H = [0, 0, 0, 0, 0, 0, 0, 0, 0]; let count = 0;
    for (let f = 0; f < frames; f += 37) { poseAt(p.motion, f * B + bone, A); const q = poseAt(p.motion, f * B + parent, this.m); for (let k = 0; k < 12; k++) A[k] = A[k]! - q[k]!; count++; for (let r = 0; r < 3; r++) for (let x = 0; x < 3; x++) { b[x] = b[x]! - A[r * 4 + x]! * A[r * 4 + 3]!; for (let y = 0; y < 3; y++) H[x * 3 + y] = H[x * 3 + y]! + A[r * 4 + x]! * A[r * 4 + y]!; } }
    const e = 0.004 * count; for (let x = 0; x < 3; x++) { H[x * 4] = H[x * 4]! + e; b[x] = b[x]! + e * c[x]!; }
    const [h0, h1, h2, h3, h4, h5, h6, h7, h8] = H as [number, number, number, number, number, number, number, number, number], D = h0 * (h4 * h8 - h5 * h7) - h1 * (h3 * h8 - h5 * h6) + h2 * (h3 * h7 - h4 * h6);
    return [(b[0]! * (h4 * h8 - h5 * h7) - h1 * (b[1]! * h8 - h5 * b[2]!) + h2 * (b[1]! * h7 - h4 * b[2]!)) / D, (h0 * (b[1]! * h8 - h5 * b[2]!) - b[0]! * (h3 * h8 - h5 * h6) + h2 * (h3 * b[2]! - b[1]! * h6)) / D, (h0 * (h4 * b[2]! - b[1]! * h7) - h1 * (h3 * b[2]! - b[1]! * h6) + b[0]! * (h3 * h7 - h4 * h6)) / D];
  }
  private joints(p: PersonModel): [Joints, Joints] {
    let j = this.known.get(p.lods[0]!); if (j) return j; const of = (side: 0 | 1): Joints => { const h = this.hand(side), g = socketGrip(p, side ? 'handR' : 'handL') ?? socketGrip(p, side ? 'rightHand' : 'leftHand')!; const palm: V3 = [g[3]!, g[7]!, g[11]!], knuckle: [V3, V3] = [this.joint(p, h + 3, h), this.joint(p, h + 5, h)], middle: [V3, V3] = [this.joint(p, h + 4), this.joint(p, h + 6)]; // (thumb, index, the others: two bones each)
      const a = unit(sub(knuckle[1], knuckle[0])), f = sub(middle[1], knuckle[1]), d = (s: number) => len(sub(along(knuckle[1], apply(spin(a, s * Math.SQRT1_2, Math.SQRT1_2), f), 1.6), palm)); return { shoulder: this.joint(p, h - 2), elbow: this.joint(p, h - 1), palm, knuckle, middle, bend: d(1) < d(-1) ? 1 : -1 }; };
    this.known.set(p.lods[0]!, (j = [of(0), of(1)])); return j;
  }
  private readonly gaps = new WeakMap<PeopleLod, Float32Array>();
  /** Where a cigarette sits in the right hand, between the first two fingers just past their middle joint, as a grip in the space of `gapBone`: -Z points out of the back of the hand, where it burns. */
  gap(p: PersonModel): Float32Array {
    let g = this.gaps.get(p.lods[0]!); if (g) return g; const j = this.joints(p)[1], a = unit(sub(j.knuckle[1], j.knuckle[0])), f = unit(sub(j.middle[0], j.knuckle[0])), n = unit([a[1] * f[2] - a[2] * f[1], a[2] * f[0] - a[0] * f[2], a[0] * f[1] - a[1] * f[0]]), c = along(along(j.middle[0], sub(j.middle[1], j.middle[0]), 0.25), f, 0.018), k = j.bend; // (the other three fingers are one bone, whose joint is that of the ring finger)
    this.gaps.set(p.lods[0]!, (g = Float32Array.of(a[0], f[0], k * n[0], c[0], a[1], f[1], k * n[1], c[1], a[2], f[2], k * n[2], c[2]))); return g;
  }
  get gapBone(): number { return this.hand(1) + 4; }
  /** Shoulder, elbow and palm as they are now. */
  private find(slot: number, side: 0 | 1): void { const j = this.joints(this.crowd.person(slot))[side], h = this.hand(side); put(this.crowd.pose(slot, h - 3, this.m), j.shoulder, this.S); put(this.crowd.pose(slot, h - 2, this.m), j.elbow, this.E); put(this.crowd.pose(slot, h, this.m), j.palm, this.P); }

  private hold(who: number, side: 0 | 1): Hold { const key = who * 2 + side; let h = this.holds.get(key); if (!h) this.holds.set(key, (h = { w: 0, to: [0, 0, 0], side, twist: 0, close: 0, frame: 0, at: [0, 0, 0], along: [0, 0, -1] })); h.frame = this.frame; return h; }
  /** Those who work with their hands (app/serving.ts): called in every frame while it is decided what all arms do; it answers with `ask` and `bend`. */ work: ((n: number, dt: number) => void) | null = null;
  /** The palm of that hand belongs at x, y, z, in the space of the person before they bow. */
  ask(id: number, side: 0 | 1, x: number, y: number, z: number, twist: number, close: number): void { const h = this.hold(id, side); h.to[0] = x; h.to[1] = y; h.to[2] = z; h.twist = twist; h.close = close; }
  /** Somebody bows by so many radians. */ bend(slot: number, bow: number): void { this.data[slot * 4 + 2] = bow; this.data[slot * 4 + 3] = this.hip(slot); if (bow) this.bows++; }
  hip(slot: number): number { return 0.535 * this.crowd.person(slot).height; }
  /** Shoulder of somebody as the clip has it, and how long the arm is down to the palm. */
  span(slot: number, side: 0 | 1, shoulder: V3): number { this.find(slot, side); const { S, E, P } = this; shoulder[0] = S[0]; shoulder[1] = S[1]; shoulder[2] = S[2]; return len(sub(E, S)) + len(sub(P, E)); }
  /** Where the palm has got to, in the same space as `ask`, and where the forearm points; false while the hand does as the clip says. */
  palm(id: number, side: 0 | 1, out: V3, dir?: V3): boolean { const h = this.holds.get(id * 2 + side); if (!h) return false; for (let k = 0; k < 3; k++) { out[k] = h.at[k]!; if (dir) dir[k] = h.along[k]!; } return true; }
  /** Whoever has a parcel carries it in front of the belly with a hand on either side. They bow to where it stood, get hold of it and rise with it. */
  private carry(p: Hands, n: number, dt: number, cam: { x: number; y: number; z: number }): void {
    const F = this.crowd.placed, D = this.data, B = this.boxes, S = this.S; B.n = this.bows = 0;
    for (let i = 0; i < n && B.n < BOXES; i++) {
      const q = p.load[i]!; if (!q) continue; const who = p.id[i]!, o = i * 16, k = F[o + 8]!, yaw = F[o + 3]!, s = Math.sin(yaw), c = Math.cos(yaw), [w, h, d] = PARCELS[q]!;
      let a = this.since.get(who); if (!a) { const P = this.P, on = p.speed[i]! < 0.3 && this.stood !== null && this.stood(who, P), dx = P[0] - F[o]!, dz = P[2] - F[o + 2]!; this.since.set(who, (a = { t: on ? 0 : LIFT, frame: 0, from: [(c * dx - s * dz) / k, (P[1] - F[o + 1]!) / k, (s * dx + c * dz) / k] })); }
      a.frame = this.frame; const t = Math.min(1, a.t / LIFT), hip = 0.535 * this.crowd.person(i).height, [x0, y0, z0] = a.from, bow = Math.max(0.06, Math.min(0.78, (1.42 - y0) * 1.2)) * (ease(t / 0.3) - ease((t - 0.42) / 0.5)), sn = Math.sin(-bow), cs = Math.cos(bow); a.t += dt;
      const near = Math.hypot(F[o]! - cam.x, F[o + 1]! + 1.2 - cam.y, F[o + 2]! - cam.z) < FAR_BOX; let mx = 0, my = 1.45, mz = 0; if (near) { this.find(i, 0); mx = S[0]; my = S[1]; mz = S[2]; this.find(i, 1); mx = (mx + S[0]) / 2; my = (my + S[1]) / 2; mz = (mz + S[2]) / 2; }
      // it waits for the hands, comes closer and up, against the body in the end (y, z before the body bows)
      const out = ease((t - 0.24) / 0.6), up = ease((t - 0.3) / 0.6), x = x0 + (mx * 0.6 - x0) * out, y = (hip + cs * (y0 - hip) + sn * z0) * (1 - up) + (my - 0.355 + 0.12 * h) * up, z = (cs * z0 - sn * (y0 - hip)) * (1 - out) + (Math.min(mz, 0.03) - 0.19 - d / 2) * out;
      if (near) for (const side of [0, 1] as const) { const g = this.hold(who, side); g.twist = 0; g.close = 0.35; g.to[0] = x + (side ? 1 : -1) * (w / 2 / k + 0.012); g.to[1] = y - 0.14 * h; g.to[2] = z + 0.1 * d; }
      const m = B.n++, b = m * 5, yy = hip + cs * (y - hip) - sn * z, zz = sn * (y - hip) + cs * z; B.id[m] = who; B.kind[m] = q; B.at[b] = F[o]! + (c * x + s * zz) * k; B.at[b + 1] = F[o + 1]! + yy * k; B.at[b + 2] = F[o + 2]! + (c * zz - s * x) * k; B.at[b + 3] = yaw; B.at[b + 4] = -bow * (1 - up) * 0.2; if (bow > 0.001) { D[i * 4 + 2] = bow; D[i * 4 + 3] = hip; this.bows++; }
    }
    for (const [who, a] of this.since) if (a.frame !== this.frame) this.since.delete(who);
  }
  /** Whoever has a tool: it moves by itself, back and hands go along with it. */
  private tools(p: Hands, n: number, cam: { x: number; y: number; z: number }): void {
    const F = this.crowd.placed, D = this.data; if (this.grips.size) for (let i = 0; i < n; i++) {
      const q = this.grips.get(p.id[i]!); if (!q) continue; const o = i * 16; if (Math.hypot(F[o]! - cam.x, F[o + 1]! + 1.2 - cam.y, F[o + 2]! - cam.z) > FAR_BOX) continue; const k = 1 / F[o + 8]!, s = Math.sin(F[o + 3]!), c = Math.cos(F[o + 3]!), hip = 0.535 * this.crowd.person(i).height, cb = Math.cos(q.bow), sb = Math.sin(q.bow); if (q.bow > 0.001) { D[i * 4 + 2] = q.bow; D[i * 4 + 3] = hip; this.bows++; }
      for (const side of [0, 1] as const) { const b = side * 3, x = q.at[b]! - F[o]!; if (x !== x) continue; const z = q.at[b + 2]! - F[o + 2]!, y = (q.at[b + 1]! - F[o + 1]!) * k - hip, d = (s * x + c * z) * k, h = this.hold(p.id[i]!, side); h.twist = side ? -q.twist : q.twist; h.close = 1; h.to[0] = (c * x - s * z) * k; h.to[1] = hip + cb * y - sb * d; h.to[2] = sb * y + cb * d; } // the hands reach before the back bends, so the aim is turned back
    }
    this.grips.clear();
  }

  /** Whoever carries something, and whoever walks hand in hand. `hangs`: the clip already holds the hand out. */
  update(p: Hands, n: number, dt: number, cam: { x: number; y: number; z: number }, hangs: boolean): void {
    const F = this.crowd.placed, S = this.S, P = this.P, { mate, id } = p; this.frame++; this.data.fill(0, 0, n * 4); this.carry(p, n, dt, cam); this.work?.(n, dt); this.tools(p, n, cam);
    for (let i = 0; i < n; i++) {
      const j = -mate[i]! - 1; if (j < 0 || j >= n) continue; const a = i * 16, b = j * 16; if (Math.hypot(F[a]! - cam.x, F[a + 1]! + 1.5 - cam.y, F[a + 2]! - cam.z) > FAR) continue;
      const yaw = F[a + 3]!, fx = -Math.sin(yaw), fz = -Math.cos(yaw), dx = F[b]! - F[a]!, dz = F[b + 2]! - F[a + 2]!, left = dx * fz - dz * fx, ahead = dx * fx + dz * fz, turned = Math.cos(F[b + 3]! - yaw), near = Math.hypot(dx, dz) < (this.holds.has(id[i]! * 2) ? 1.02 : 0.88) && left > 0.36 && Math.abs(ahead) < 0.42 && turned > 0.5;
      if (!near) continue;
      // in the middle between both shoulders, swinging half as far as the free hands would, and as low as the shorter reach allows
      const R = this.reaches; let x = 0, y = 0, z = 0, sway = 0; for (const [slot, side] of [[i, 0], [j, 1]] as const) { this.find(slot, side); const o = slot * 16, k = F[o + 8]!, s = Math.sin(F[o + 3]!), c = Math.cos(F[o + 3]!), q = side * 4; x += (R[q] = F[o]! + (c * S[0] + s * S[2]) * k) / 2; z += (R[q + 2] = F[o + 2]! + (c * S[2] - s * S[0]) * k) / 2; R[q + 1] = F[o + 1]! + S[1] * k; R[q + 3] = (len(sub(this.E, S)) + len(sub(P, this.E))) * k * 0.975; sway += (S[2] - P[2]) / 2; }
      const f = 0.03 + sway * 0.5; x += fx * f; z += fz * f; for (let q = 0; q < 8; q += 4) y = Math.max(y, R[q + 1]! - Math.sqrt(Math.max(0.09, R[q + 3]! ** 2 - (x - R[q]!) ** 2 - (z - R[q + 2]!) ** 2)));
      for (const [slot, side] of [[i, 0], [j, 1]] as const) { // the palms touch, one hand a little in front of the other
        const o = slot * 16, k = 1 / F[o + 8]!, s = Math.sin(F[o + 3]!), c = Math.cos(F[o + 3]!), out = side ? 0.011 : -0.011, px = x + fx * out - F[o]! + fz * -out, pz = z + fz * out - F[o + 2]! - fx * -out;
        const h = this.hold(id[slot]!, side); h.twist = hangs ? 0 : side ? -1.15 : 1.15; h.close = hangs ? 0 : 1; h.to[0] = (c * px - s * pz) * k; h.to[1] = (y - F[o + 1]!) * k; h.to[2] = (s * px + c * pz) * k;
      }
    }
    if (!this.holds.size && !this.used && !this.bows) return; const D = this.data; let arm = 0;
    for (let i = 0; i < n; i++) for (let side = 0; side < 2; side++) { const key = id[i]! * 2 + side, h = this.holds.get(key); if (!h) continue; const on = h.frame === this.frame; h.w = Math.max(0, Math.min(1, h.w + (on ? dt : -dt) / EASE)); if (!on && !h.w) { this.holds.delete(key); continue; } if (arm >= ARMS) continue; this.reach(i, h, ++arm); D[i * 4 + side] = arm; }
    if (this.holds.size > ARMS) this.holds.clear(); this.used = arm > 0 || this.bows > 0; if (n) upload(this.buffer, D, 0, n * 4); if (arm) upload(this.buffer, D.subarray(this.slots * 4, (this.slots + (arm + 1) * ROWS) * 4), this.slots * 16);
  }

  private reach(slot: number, h: Hold, arm: number): void {
    this.find(slot, h.side); const { S, E, P } = this, w = h.w * h.w * (3 - 2 * h.w), l1 = len(sub(E, S)), l2 = len(sub(P, E)), want: V3 = [P[0] + (h.to[0] - P[0]) * w, P[1] + (h.to[1] - P[1]) * w, P[2] + (h.to[2] - P[2]) * w];
    const q = sub(want, S), dir = unit(q), d = Math.max(Math.abs(l1 - l2) + 0.02, Math.min((l1 + l2) * 0.997, len(q))), T = along(S, dir, d);
    // a held arm hangs with the elbow behind it, whatever the clip swings it to
    const e = sub(E, S), b0 = along(e, dir, -dot(e, dir)); for (let k = 0; k < 3; k++) b0[k] = b0[k]! * (1 - 0.85 * w); b0[2] += 0.08 * w; b0[0] += (h.side ? -0.03 : 0.03) * w; const bend = unit(along(b0, dir, -dot(b0, dir))), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), knee = along(along(S, dir, a), bend, Math.sqrt(Math.max(0, l1 * l1 - a * a)));
    const R1 = swing(unit(e), unit(sub(knee, S))), P1 = sub(along(S, apply(R1, sub(P, S)), 1), knee), axis = unit(sub(T, knee)), R2 = times(swing(unit(P1), axis), R1), t = h.twist * w, fore = times(spin(axis, Math.sin(t * 0.45), Math.cos(t * 0.45)), R2), palm = times(spin(axis, Math.sin(t), Math.cos(t)), R2);
    // x -> to + R (x - from)
    h.at = T; h.along = axis; const D = this.data, o = (this.slots + arm * ROWS) * 4, row = (at: number, R: number[], from: V3, to: V3) => { const m = apply(R, from); for (let r = 0; r < 3; r++) { D[o + at + r * 4] = R[r * 3]!; D[o + at + r * 4 + 1] = R[r * 3 + 1]!; D[o + at + r * 4 + 2] = R[r * 3 + 2]!; D[o + at + r * 4 + 3] = to[r]! - m[r]!; } };
    row(0, R1, S, S); row(12, fore, E, knee); row(24, palm, P, T);
    // the fingers close about the line through the knuckles, and again about the one through their middles
    const j = this.joints(this.crowd.person(slot))[h.side], hand = this.hand(h.side), on = (v: V3): V3 => along(T, apply(palm, sub(v, P)), 1), k0 = put(this.crowd.pose(slot, hand, this.m), j.knuckle[0], [0, 0, 0]), k1 = put(this.m, j.knuckle[1], [0, 0, 0]), m0 = put(this.crowd.pose(slot, hand + 3, this.m), j.middle[0], [0, 0, 0]);
    const a0 = on(k0), line = unit(sub(on(k1), a0)), c = j.bend * h.close * w, F1 = times(spin(line, Math.sin(CLOSE[0] * c), Math.cos(CLOSE[0] * c)), palm), F2 = times(spin(line, Math.sin(CLOSE[1] * c), Math.cos(CLOSE[1] * c)), F1); row(36, F1, k0, a0); row(48, F2, m0, along(a0, apply(F1, sub(m0, k0)), 1));
  }
}
