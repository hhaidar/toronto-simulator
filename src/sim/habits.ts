/**
 * Small human things that people do while they walk, wait or sit: who does what, when and for how long. It lies over whatever somebody is doing and changes
 * nothing about it, so PedState.action keeps its numbers. world/gestures.ts moves the bodies, the graphics chip lets everybody blink by themselves (lids.wgsl).
 * Everything here happens for a few people near the camera; the many are only looked at twice a second.
 */
import { ACT, PFLAG, WHO, type PedState } from './types.ts';

/** What they do. `Shift` and `Look` go unnoticed and are frequent; the others are rare. */
export const HABIT = { None: 0, /** into the fist, into the bend of the arm */ Cough: 1, CoughArm: 2, Sneeze: 3, /** with a hand before the mouth */ Yawn: 4, /** the head, the back of the neck */ Scratch: 5, Nape: 6, Hair: 7, /** hands on the small of the back, chest out */ Stretch: 8, /** the time: on the wrist, on the phone */ Watch: 9, Phone: 10, /** the cold: hands, shoulders */ Rub: 11, Hunch: 12, /** the heat */ Brow: 13, Glasses: 14, /** the weight onto the other leg */ Shift: 15, /** round for something */ Look: 16 } as const;
export const HABIT_NAMES = ['', 'cough into the fist', 'cough into the elbow', 'sneeze', 'yawn', 'scratch the head', 'scratch the neck', 'fix the hair', 'stretch', 'look at the watch', 'look at the phone', 'rub the hands', 'hunch the shoulders', 'wipe the brow', 'push up the glasses', 'shift the weight', 'look around'];
/** Seconds from beginning to end. */
export const LONG = [0, 2.7, 2.9, 3.2, 4.9, 3.7, 3.4, 2.5, 4.4, 3.0, 5.5, 4.4, 3.6, 2.7, 2.2, 9, 3.2] as const;
/** When a cough or a sneeze is heard, seconds after the beginning (the last entries only happen to some, see `bursts`). */
export const BURSTS: Partial<Record<number, readonly number[]>> = { [HABIT.Cough]: [0.62, 1.02, 1.5], [HABIT.CoughArm]: [0.68, 1.1, 1.6], [HABIT.Sneeze]: [1.12] };
/** How many of its coughs somebody needs: two or three. */
export const bursts = (kind: number, seed: number): number => { const b = BURSTS[kind]?.length ?? 0; return b === 3 && seed < 0.6 ? 2 : b; };

/** What somebody's body allows, from the tags of their model. */
export const BODY = { Child: 1, /** cap, beanie, hijab */ Hat: 2, Glasses: 4, Female: 8 } as const;
/** How somebody stands there: hands taken or in a movement of their own, walking, standing, in a talk, on a bench. */
const NOT = 0, WALK = 1, STAND = 2, TALK = 4, SIT = 8;
/** For each habit in which of these it is possible. Nobody hides behind a phone in the middle of a talk, and the clip with the phone is made for somebody who stands or walks. */
const WHEN = [0, 15, 15, 15, 11, 15, 15, 11, 2, 11, 3, 3, 3, 11, 15, 6, 6];
/** How often each is chosen when nothing speaks for it. */
const SHARE = [0, 0.7, 0.7, 0.35, 0.9, 1, 0.7, 1.2, 0.7, 1.1, 1.3, 0, 0, 0, 1, 0, 0];

export interface Air { hour: number; rain: number; snow: number; wind: number; temperature: number }
/** Somebody in the middle of it. `w`: 1 while it goes on; it falls to 0 when something comes between, the hand of a friend for example. */
export interface Act { on: boolean; id: number; slot: number; kind: number; t: number; long: number; /** 1 with the right hand */ side: 0 | 1; seed: number; w: number; told: number; quit: boolean }
/** At once, and how many of them may be of the noticeable kind. */
export const ACTS = 10; const NOTICED = 4;
/** Metres from the camera within which any of it can be seen, and within which it is done at all. */ const NEAR = 16, FAR = 24;
/** Seconds in which somebody who has just done something does nothing else, and in which their neighbours do not do the same. */ const REST = 45, ECHO = 20;

/** Holds a hand, a parcel, an umbrella, a bag, a lead or a cigarette. */
export const handsTaken = (p: PedState, i: number): boolean => !!(p.mate[i] || p.load[i] || p.flags[i]! & (PFLAG.Umbrella | PFLAG.Bag | PFLAG.Dog | PFLAG.Smoke));
export function stance(p: PedState, i: number): number {
  const a = p.action[i]!; if (handsTaken(p, i)) return NOT;
  if (a === ACT.Walk) return (p.id[i]! % 9 === 4 && p.who[i] !== WHO.Courier) /* they walk with a phone, see `clipFor` */ || p.speed[i]! > 1.9 ? NOT : WALK;
  return a === ACT.Idle || a === ACT.Wait || a === ACT.Queue ? STAND : a === ACT.Talk ? TALK : a === ACT.Sit ? SIT : NOT;
}

export class Habits {
  readonly acts: Act[] = Array.from({ length: ACTS }, () => ({ on: false, id: 0, slot: 0, kind: 0, t: 0, long: 1, side: 1, seed: 0, w: 0, told: 0, quit: false }));
  /** Coughs and sneezes of this step, for the ears: 0 man, 1 woman, 2 child. */ readonly heard: { kind: 'cough' | 'sneeze'; x: number; z: number; voice: number }[] = [];
  /** Whose body others have asked for something, see world/asks.ts. */ taken: ReadonlySet<number> | null = null; /** How often each happened. */ readonly counts = new Uint32Array(HABIT_NAMES.length);
  private wait = 0; private rare = 9; private small = 3; private readonly done = new Map<number, { t: number; kind: number; x: number; z: number }>(); private now = 0; private s: number;
  private readonly at = new Uint16Array(256); private readonly odds = new Float32Array(256); private readonly pick = new Float32Array(HABIT_NAMES.length);
  constructor(seed = 0x5eed) { this.s = seed | 1; }
  private rnd(): number { let s = this.s; s ^= s << 13; s ^= s >>> 17; s ^= s << 5; this.s = s; return (s >>> 0) / 4294967296; }

  /** `body` says what somebody is like (BODY). */
  update(p: PedState, n: number, dt: number, cam: { x: number; y: number; z: number; yaw?: number }, air: Air, body: (i: number) => number): void {
    this.heard.length = 0; if (!(dt > 0)) return; this.now += dt;
    for (const a of this.acts) {
      if (!a.on) continue; if (a.slot >= n || p.id[a.slot] !== a.id) { a.slot = this.find(p, n, a.id); if (a.slot < 0) { a.on = false; continue; } }
      if (!(stance(p, a.slot) & WHEN[a.kind]!) || this.taken?.has(a.id)) a.quit = true; a.t += dt; a.w = Math.max(0, Math.min(1, a.w + (a.quit ? -dt / 0.35 : dt / 0.1))); if (a.t >= a.long || (a.quit && a.w <= 0)) { a.on = false; continue; }
      const b = BURSTS[a.kind]; while (b && !a.quit && a.told < bursts(a.kind, a.seed) && a.t >= b[a.told]!) { a.told++; const q = body(a.slot); this.heard.push({ kind: a.kind === HABIT.Sneeze ? 'sneeze' : 'cough', x: p.x[a.slot]!, z: p.z[a.slot]!, voice: q & BODY.Child ? 2 : q & BODY.Female ? 1 : 0 }); }
    }
    this.rare -= dt; this.small -= dt; if ((this.wait -= dt) > 0) return; this.wait = 0.5; if (this.rare > 0 && this.small > 0) return;
    // who is there: mostly those one looks at
    const { at, odds } = this; let m = 0, near = 0, sum = 0, still = 0; const fx = -Math.sin(cam.yaw ?? 0), fz = -Math.cos(cam.yaw ?? 0);
    for (let i = 0; i < n && m < at.length; i++) {
      const dx = p.x[i]! - cam.x, dz = p.z[i]! - cam.z, d2 = dx * dx + dz * dz; if (d2 > FAR * FAR || Math.abs(p.y[i]! + 1.6 - cam.y) > 8) continue; const how = stance(p, i); if (!how || this.taken?.has(p.id[i]!)) continue; near++; if (d2 > NEAR * NEAR || d2 < 0.6) continue;
      const last = this.done.get(p.id[i]!); if ((last && this.now - last.t < REST) || this.acts.some((a) => a.on && a.id === p.id[i])) continue; const d = Math.sqrt(d2), ahead = (dx * fx + dz * fz) / d;
      at[m] = i; odds[m] = (ahead > 0.6 ? 5 : ahead > 0.2 ? 1.2 : 0.3) * (1.4 - d / NEAR); sum += odds[m]!; if (how & (STAND | TALK)) still++; m++;
    }
    if (this.rare <= 0) {
      if (!m || this.acts.filter((a) => a.on && a.kind < HABIT.Shift).length >= NOTICED) this.rare = 1;
      else { const i = at[this.draw(odds, m, sum)]!, kind = this.choose(p, i, air, body(i)); if (kind) this.start(p, i, kind); /* somebody does something every half minute where it is busy, every few minutes where hardly anybody is about */ this.rare = kind ? 5 + -Math.log(1 - this.rnd() * 0.97) * (60 / Math.min(2.1, 0.42 * Math.sqrt(near)) - 5) : 0.5; }
    }
    if (this.small <= 0) {
      this.small = still ? (2.5 + this.rnd() * 7) * Math.max(1, 3 / still) : 2; let s2 = 0; for (let k = 0; k < m; k++) { const i = at[k]!; if (!(stance(p, i) & (STAND | TALK)) || this.acts.some((a) => a.on && a.id === p.id[i])) odds[k] = 0; s2 += odds[k]!; }
      if (s2 > 0) { const i = at[this.draw(odds, m, s2)]!, kind = this.rnd() < 0.62 ? HABIT.Shift : HABIT.Look; if (!this.alike(p, i, kind, 3.5)) this.start(p, i, kind); }
    }
    if (this.done.size > 200) for (const [id, q] of this.done) if (this.now - q.t > REST) this.done.delete(id);
  }
  private find(p: PedState, n: number, id: number): number { for (let i = 0; i < n; i++) if (p.id[i] === id) return i; return -1; }
  private draw(w: Float32Array, m: number, sum: number): number { let r = this.rnd() * sum; for (let k = 0; k < m; k++) { r -= w[k]!; if (r <= 0 && w[k]! > 0) return k; } return m - 1; }
  /** Does anybody within d metres do the same right now, or have they just done it? */
  private alike(p: PedState, i: number, kind: number, d: number): boolean {
    const same = (k: number): boolean => k === kind || (k <= HABIT.CoughArm && kind <= HABIT.CoughArm), x = p.x[i]!, z = p.z[i]!;
    for (const a of this.acts) if (a.on && same(a.kind) && Math.hypot(p.x[a.slot]! - x, p.z[a.slot]! - z) < d) return true;
    if (kind < HABIT.Shift) for (const q of this.done.values()) if (same(q.kind) && this.now - q.t < ECHO && Math.hypot(q.x - x, q.z - z) < d) return true; return false;
  }
  private choose(p: PedState, i: number, air: Air, body: number): number {
    const how = stance(p, i), w = this.pick, child = (body & BODY.Child) !== 0, cold = air.temperature < 7, late = air.hour < 9 || air.hour > 21.5, day = air.hour > 9 && air.hour < 19; let sum = 0;
    for (let k = 1; k < HABIT.Shift; k++) {
      let q = WHEN[k]! & how ? SHARE[k]! : 0;
      if (k <= HABIT.CoughArm) q *= cold || air.rain > 0.2 ? 1.5 : 1; else if (k === HABIT.Yawn) q *= late ? 2.2 : 1; else if (k === HABIT.Scratch) q *= body & BODY.Hat ? 0 : 1; else if (k === HABIT.Hair) q *= body & BODY.Hat ? 0 : (body & BODY.Female ? 1.4 : 0.6) * (air.wind > 6 ? 1.8 : 1);
      else if (k === HABIT.Stretch || k === HABIT.Watch || k === HABIT.Phone) q *= child ? 0 : k === HABIT.Watch && !(how & WALK) ? 1.5 : 1; else if (k === HABIT.Rub || k === HABIT.Hunch) q = WHEN[k]! & how && cold ? 1.8 : 0; else if (k === HABIT.Brow) q = WHEN[k]! & how && day && air.temperature > 25 && air.rain < 0.1 && !(body & BODY.Hat) ? 2.2 : 0; else if (k === HABIT.Glasses) q *= body & BODY.Glasses ? 1.6 : 0;
      if (q > 0 && this.alike(p, i, k, 30)) q = 0; w[k] = q; sum += q;
    }
    let r = this.rnd() * sum; if (sum > 0) for (let k = 1; k < HABIT.Shift; k++) { r -= w[k]!; if (r <= 0 && w[k]! > 0) return k; } return 0;
  }
  /** Lets somebody do something now, for tests too. */
  start(p: PedState, i: number, kind: number, side: 0 | 1 = this.rnd() < (kind === HABIT.Watch ? 0.12 : 0.72) ? 1 : 0): Act | null {
    const a = this.acts.find((q) => !q.on); if (!a) return null; const seed = this.rnd(); Object.assign(a, { on: true, id: p.id[i]!, slot: i, kind, t: 0, long: LONG[kind]! * (kind === HABIT.Shift ? 0.7 + 0.9 * seed : 0.94 + 0.14 * seed), side, seed, w: 0, told: 0, quit: false });
    if (kind < HABIT.Shift) this.done.set(a.id, { t: this.now, kind, x: p.x[i]!, z: p.z[i]! }); this.counts[kind] = this.counts[kind]! + 1; return a;
  }
}
