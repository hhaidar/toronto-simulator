/**
 * What others want somebody to do: look at something, clap, hold up the phone, take a selfie, wave, shake hands. Whoever wants it says so in every frame while it should last, through
 * `Gestures.ask`; it eases in and, once nobody asks any more, out again. limbs.ts knows how a body does it. This part only keeps the time and works out where they look.
 */
import { handsTaken } from '../sim/habits.ts';
import type { PedState } from '../sim/types.ts';

export const ASK = { Look: 1, Clap: 2, /** the caller gives them ACT.Phone, so the phone is in the hand already */ PhoneUp: 3, Selfie: 4, Wave: 5, /** shake hands: two who face each other, SHAKE.apart from middle to middle; `beat` is how many seconds ago they began, the same for both, so that the hands stay together */ Shake: 6, /** hold a door for somebody: an open arm shows the way in, to the side and low; `beat`: 1 with the right arm, -1 with the left, and on to 2 or -2: the flat hand pushes the door in front of them */ Usher: 7, /** angry at whoever is over there: a fist that shakes, or both arms thrown open; everybody has their own way */ Scold: 8 } as const;
export type AskKind = (typeof ASK)[keyof typeof ASK];
/** Metres between two who shake hands, height of the hands, and seconds: when they begin to shake, when they stop, when the caller lets go. */
export const SHAKE = { apart: 0.88, high: 1.05, from: 0.55, till: 1.75, long: 2.1 } as const;
/** Somebody who is asked. `arms` and `head`: how far each has got, 0 to 1; `yaw` and `pitch`: where the head turns, in the space of the person (left and up are positive). */
export interface Asked { on: boolean; again: boolean; id: number; slot: number; kind: AskKind; want: AskKind; at: readonly [number, number, number] | null; /** seconds to the nearest beat */ beat: number | undefined; t: number; seed: number; arms: number; head: number; yaw: number; pitch: number; fresh: boolean }
/** At once, and how far from the camera (m). */
export const ASKS = 14; const FAR = 75;
/** Seconds to ease in or out. */ const EASE = 0.7;

export class Asks {
  readonly list: Asked[] = Array.from({ length: ASKS }, () => ({ on: false, again: false, id: 0, slot: 0, kind: ASK.Look, want: ASK.Look, at: null, beat: undefined, t: 0, seed: 0, arms: 0, head: 0, yaw: 0, pitch: 0, fresh: true }));
  /** Whose body is taken, so that no habit starts there. */ readonly ids = new Set<number>();
  ask(id: number, kind: AskKind, at: readonly [number, number, number] | null, beat: number | undefined): boolean {
    let a = this.list.find((q) => q.on && q.id === id); if (!a) { a = this.list.find((q) => !q.on); if (!a) return false; const s = Math.imul(id ^ (id >>> 7), 0x9e3779b1) >>> 0; Object.assign(a, { on: true, id, slot: 0, kind, t: 0, seed: s / 4294967296, arms: 0, head: 0, fresh: true }); this.ids.add(id); }
    a.again = true; a.want = kind; a.at = at; a.beat = beat; return true;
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
