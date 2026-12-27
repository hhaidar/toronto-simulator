/**
 * Small human things: a cough, a yawn, a hand through the hair. sim/habits.ts decides who does what and when, limbs.ts how a body does it; here the result goes to
 * the graphics chip, where a small kernel lays it over the pose that skin.wgsl has just written. While nobody does anything, next to nothing runs.
 */
import type * as pc from 'playcanvas';
import type { PeopleAssets, PersonModel } from './people-assets.ts';
import type { Poser } from './arms.ts';
import type { Eyes } from './eyes.ts';
import { Limbs } from './limbs.ts';
import { Kernel, kernelOf, storage, upload } from '../render/gpu.ts';
import { ASKS, Asks, type AskKind } from './asks.ts';
import { ACTS, BODY, HABIT, Habits, type Air } from '../sim/habits.ts';
import type { PedState } from '../sim/types.ts';
import src from '../render/wgsl/gestures.wgsl' with { type: 'text' };

/** What the tags of a model say about somebody, for sim/habits.ts. */
export const natureOf = (t: readonly string[]): number => (t.includes('child') ? BODY.Child : 0) | (['cap', 'beanie', 'hijab', 'worker', 'chef', 'hoodie', 'sikh'].some((h) => t.includes(h)) ? BODY.Hat : 0) | (t.includes('glasses') ? BODY.Glasses : 0) | (t.includes('female') ? BODY.Female : 0);

/** Bodies in a movement at once. */ const ROOM = ACTS + ASKS;

export class Gestures {
  readonly habits = new Habits((Math.random() * 1e9) | 0); /** What the weather is like; world.ts keeps it current. */ air: Air = { hour: 12, rain: 0, snow: 0, wind: 0, temperature: 18 };
  readonly asks = new Asks(); readonly kernel: Kernel; private readonly buffer: pc.StorageBuffer; private readonly data: Float32Array; private readonly limbs: Limbs; private live = 0;
  private readonly eye = (i: number): Eyes | undefined => this.eyesOf.get(this.crowd.person(i)); private readonly free = (id: number): boolean => !this.habits.acts.some((a) => a.on && a.id === id);
  private readonly nature = (i: number): number => natureOf(this.crowd.person(i).tags);
  constructor(device: pc.GraphicsDevice, private readonly assets: PeopleAssets, private readonly crowd: Poser, private readonly eyesOf: Map<PersonModel, Eyes>) {
    this.limbs = new Limbs(assets, crowd, eyesOf); this.data = new Float32Array(ROOM * (1 + assets.bones * 3) * 4); this.buffer = storage(device, this.data.byteLength); this.kernel = kernelOf(device, 'Gestures', src).set({ turns: this.buffer }); this.habits.taken = this.asks.ids;
  }
  /**
   * For anybody who wants a person to do something: call it before `Crowd.update` in every frame while it should last. It eases in and out by itself and wins over their habits.
   * `at`: a point of the town they look at; `beat`: seconds to the nearest beat (below 0: just gone) for those who clap in time. False: there are already too many (14).
   */
  ask(id: number, kind: AskKind, at: readonly [number, number, number] | null = null, beat?: number, knee?: number): boolean { return this.asks.ask(id, kind, at, beat, knee); }
  /** For the kernel: the palette of this frame, and how much there is to do. */
  prepare(palette: pc.StorageBuffer): void { const B = this.assets.bones; this.kernel.set({ palette, cfg: [B, this.live, ROOM, 0] }).threads(Math.max(1, this.live * B)) /* with nobody there it returns at once; none at all is worth a warning to the browser */; }
  /** What a gesture does to a bone of somebody in this frame: three rows of four, in the space of the person; null if they do nothing. */
  turned(slot: number, bone: number): Float32Array | null { for (let k = 0; k < this.live; k++) if (this.data[k * 4] === slot) { const o = (ROOM + k * this.assets.bones * 3) * 4 + bone * 12; return this.data.subarray(o, o + 12); } return null; }
  /** Does this person look at the time on their phone? The clips with a phone do that. */
  phone(id: number): boolean { for (const a of this.habits.acts) if (a.on && a.kind === HABIT.Phone && a.id === id) return !a.quit && a.t < a.long - 0.3; return false; }

  /** Whoever does something. `u`: what the crowd is about to send to the graphics chip, 16 numbers per slot; bits 24 to 29 of number 14 say how far the lids are shut. */
  update(p: PedState, n: number, dt: number, cam: { x: number; y: number; z: number; yaw?: number }, u: Uint32Array): void {
    this.habits.update(p, n, dt, cam, this.air, this.nature); this.live = 0; const B = this.assets.bones, D = this.data, lids = (slot: number, w: number): void => { const q = Math.round(63 * Math.min(1, this.limbs.shape.lids * w)), o = slot * 16 + 14; if (q) u[o] = ((u[o]! & 0xc0ffffff) | (q << 24)) >>> 0; };
    for (const a of this.habits.acts) {
      if (!a.on || a.slot >= n || a.kind === HABIT.Phone || p.id[a.slot] !== a.id) continue; const body = this.limbs.body(this.crowd.person(a.slot)); if (!body) continue;
      D[this.live * 4] = a.slot; this.limbs.bend(a, body, D, (ROOM + this.live * B * 3) * 4); this.live++; lids(a.slot, a.w);
    }
    this.asks.update(p, n, dt, cam, this.crowd.placed, this.eye, this.free);
    for (const a of this.asks.list) { if (!a.on || a.slot >= n || (a.arms <= 0 && a.head <= 0)) continue; const body = this.limbs.body(this.crowd.person(a.slot)); if (!body) continue; D[this.live * 4] = a.slot; this.limbs.asked(a, body, D, (ROOM + this.live * B * 3) * 4); this.live++; lids(a.slot, 1); }
    if (this.live) { upload(this.buffer, D, 0, this.live * 4); upload(this.buffer, D.subarray(ROOM * 4, (ROOM + this.live * B * 3) * 4), ROOM * 16); }
  }
}
