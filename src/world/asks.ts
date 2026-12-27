/**
 * What others want somebody to do: look at something, clap, hold up the phone, take a selfie, wave, shake hands. Whoever wants it says so in every frame while it should last, through
 * `Gestures.ask`; it eases in and, once nobody asks any more, out again. limbs.ts knows how a body does it. This part only keeps the time and works out where they look.
 */
import { handsTaken } from '../sim/habits.ts';
import type { PedState } from '../sim/types.ts';

export const ASK = { Look: 1, Clap: 2, /** the caller gives them ACT.Phone, so the phone is in the hand already */ PhoneUp: 3, Selfie: 4, Wave: 5, /** shake hands: two who face each other, SHAKE.apart from middle to middle; `beat` is how many seconds ago they began, the same for both, so that the hands stay together */ Shake: 6, /** hold a door for somebody: an open arm shows the way in, to the side and low; `beat`: 1 with the right arm, -1 with the left, and on to 2 or -2: the flat hand pushes the door in front of them */ Usher: 7, /** angry at whoever is over there: a fist that shakes, or both arms thrown open; everybody has their own way */ Scold: 8, /** for somebody who sits: at ease, a hand on either thigh */ Rest: 9 } as const;
export type AskKind = (typeof ASK)[keyof typeof ASK];
/** Metres between two who shake hands, height of the hands, and seconds: when they begin to shake, when they stop, when the caller lets go. */
export const SHAKE = { apart: 0.88, high: 1.05, from: 0.55, till: 1.75, long: 2.1 } as const;
/** Somebody who is asked. `arms` and `head`: how far each has got, 0 to 1; `yaw` and `pitch`: where the head turns, in the space of the person (left and up are positive). */
export interface Asked { on: boolean; again: boolean; id: number; slot: number; kind: AskKind; want: AskKind; at: readonly [number, number, number] | null; /** seconds to the nearest beat */ beat: number | undefined; /** Rest: how far the right foot is up on the step, 0 to 1 */ knee: number; t: number; seed: number; arms: number; head: number; yaw: number; pitch: number; fresh: boolean }
/** Rest: a sip from a can that stands on the step to the left, `at` in the space of the person (left is positive here); seconds: how long it takes, when the hand has the can and when it lets go. `grip`: how high the hand holds it, `tall`: its height, `lip`: how far its rim is from its axis. */
export const SIP = { long: 7.9, has: 1.5, lets: 6.55, at: [0.335, 0.442, 0.04], grip: 0.085, tall: 0.158, lip: 0.026, /** a can is thicker than what a fist closes round: its middle is this much further from the palm, which looks that way in the pose of the mesh (left hand) */ out: 0.006, palm: [0.73, -0.68, 0.13], /** how the index finger, the others (knuckles, middle joints) and the thumb go round it */ round: [1.181, 0.844, 0.15, 0.738, -0.131] } as const;
const ease = (a: number, b: number, t: number): number => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); }, glide = (a: number, b: number, t: number): number => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * q * (q * (6 * q - 15) + 10); };
/** `t` seconds into a sip, from 0 to 1: he looks for the can, the hand is beside it instead of on the thigh, it has slid on, it is closed, the can is at the mouth, it is tipped up. Hand and can turn as one: by `turn` about the axis of the can (0: the fingers point ahead, more: across the chest), then by `tilt` towards the face. */
export const sipAt = (t: number | undefined): { look: number; reach: number; near: number; shut: number; lift: number; tip: number; turn: number; tilt: number } => {
  if (t === undefined || t < 0) return { look: 0, reach: 0, near: 0, shut: 0, lift: 0, tip: 0, turn: 0.2, tilt: 0 }; const { long, has, lets } = SIP, lift = glide(has + 0.06, 2.95, t) * (1 - glide(5.15, lets - 0.06, t)), tip = ease(2.8, 3.5, t) * (1 - ease(4.65, 5.3, t));
  return { look: Math.max(ease(0, 0.5, t) * (1 - ease(1.6, 2.3, t)), ease(5.3, 5.95, t) * (1 - ease(6.75, 7.4, t))), reach: glide(0.2, 1.2, t) * (1 - glide(6.85, long, t)), near: ease(1, 1.42, t) * (1 - ease(lets + 0.12, 7.05, t)), shut: ease(1.12, has, t) * (1 - ease(lets, lets + 0.32, t)), lift, tip, turn: 0.2 + 0.85 * lift, tilt: 0.1 * lift + tip * (0.8 + 0.045 * Math.sin((t - 3.5) * Math.PI * 2 * 1.35)) }; // (he swallows)
};
/** Rest is for somebody on a flight of steps, whose place is this much below the ground he has his feet on: the clip knows a chair, a step is lower. The feet come up again by as much, not nearer to the step than `clear`; one that is up stands `rise` higher and `back` from the hips. */ export const PERCH = { sink: 0.112, clear: -0.425, rise: 0.165, back: -0.155 } as const;
/** At once, and how far from the camera (m). */
export const ASKS = 14; const FAR = 75;
/** Seconds to ease in or out. */ const EASE = 0.7;

export class Asks {
  readonly list: Asked[] = Array.from({ length: ASKS }, () => ({ on: false, again: false, id: 0, slot: 0, kind: ASK.Look, want: ASK.Look, at: null, beat: undefined, knee: 0, t: 0, seed: 0, arms: 0, head: 0, yaw: 0, pitch: 0, fresh: true }));
  /** Whose body is taken, so that no habit starts there. */ readonly ids = new Set<number>();
  ask(id: number, kind: AskKind, at: readonly [number, number, number] | null, beat: number | undefined, knee = 0): boolean {
    let a = this.list.find((q) => q.on && q.id === id); if (!a) { a = this.list.find((q) => !q.on); if (!a) return false; const s = Math.imul(id ^ (id >>> 7), 0x9e3779b1) >>> 0; Object.assign(a, { on: true, id, slot: 0, kind, t: 0, seed: s / 4294967296, arms: 0, head: 0, fresh: true }); this.ids.add(id); }
    a.again = true; a.want = kind; a.at = at; a.beat = beat; a.knee = knee; return true;
  }
  /** `placed`: 16 numbers per slot, position and yaw first, the scale at 8. `eye`: height of somebody's eyes and how far in front of them they lie. `free`: is the body free yet, or does a habit still end there? */
  update(p: PedState, n: number, dt: number, cam: { x: number; z: number }, placed: Float32Array, eye: (slot: number) => { y: number; z: number } | undefined, free: (id: number) => boolean): void {
    for (const a of this.list) {
      if (!a.on) continue; if (a.slot >= n || p.id[a.slot] !== a.id) { a.slot = -1; for (let i = 0; i < n; i++) if (p.id[i] === a.id) { a.slot = i; break; } } const i = a.slot, wants = a.again; a.again = false; if (i < 0) { this.end(a); continue; }
      const o = i * 16, dx = placed[o]! - cam.x, dz = placed[o + 2]! - cam.z, go = wants && dx * dx + dz * dz < FAR * FAR && free(a.id), near = (v: number, to: number, s: number): number => (v < to ? Math.min(to, v + dt / s) : Math.max(to, v - dt / s)); a.t += dt;
      // whose hands are taken only looks; from one thing to the next the arms come down first
      const hands = go && a.want !== ASK.Look && !handsTaken(p, i); if (a.kind !== a.want && a.arms <= 0) a.kind = a.want; a.arms = near(a.arms, hands && a.kind === a.want ? 1 : 0, a.kind !== a.want ? EASE / 2 : EASE); a.head = near(a.head, go && (a.at || a.kind === ASK.Selfie) ? 1 : 0, EASE); if (!wants && a.arms <= 0 && a.head <= 0) { this.end(a); continue; }
      const e = eye(i); if (!e || !a.at) continue; const s = Math.sin(placed[o + 3]!), c = Math.cos(placed[o + 3]!), k = placed[o + 8] || 1, X = a.at[0] - placed[o]!, Z = a.at[2] - placed[o + 2]!, x = (c * X - s * Z) / k, y = (a.at[1] - placed[o + 1]!) / k - e.y, z = (s * X + c * Z) / k - e.z;
      const yaw = Math.max(-1.15, Math.min(1.15, Math.atan2(-x, -z))), pitch = Math.max(-0.75, Math.min(0.6, Math.atan2(y, Math.hypot(x, z)))), q = a.fresh ? 1 : 1 - Math.exp(-dt * 6); a.fresh = false; a.yaw += (yaw - a.yaw) * q; a.pitch += (pitch - a.pitch) * q; // eyes that follow something do not jump
    }
  }
  private end(a: Asked): void { a.on = false; this.ids.delete(a.id); }
}
