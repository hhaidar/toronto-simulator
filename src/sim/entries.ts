/**
 * Doors that stand open for somebody at the moment. A courier (deliver.ts), a hotel guest (fares.ts) or whoever goes shopping (visits.ts) walks up to the leaf, waits until
 * it has swung in, and goes through; it falls shut behind them.
 */
import { TWO, type Doors } from './doors.ts';
import { PASS, type Peds } from './peds.ts';

/** Doors in use at once. */
export const DOORS_IN_USE = 28; const MAX = DOORS_IN_USE;
/** Seconds that a door takes to open and to shut, stays open behind somebody, and is remembered after that. */ const OPEN = 0.85, SHUT = 1.5, HOLD = 0.25, KEEP = 3;
/** Metres from the leaf: where one waits for it outside, and inside, clear of its swing; and so far in that nobody sees one any more. */ const BEFORE = 0.5, BEHIND = 1.2, GONE = 2.3;
/** People who only have a single leaf between them keep to the side of its handle; where there are two each uses the right one. */ const ASIDE = 0.05;
/** How far a leaf has swung in, from how far it has come in time. */ export const gentle = (t: number): number => t * t * (3 - 2 * t);

export class Entries {
  n = 0; /** Place in Doors. */ readonly door = new Int32Array(MAX); /** How far the leaves have come, 0..1 and evenly in time: the left and the right one as seen from the street. A single one is the left one. */ readonly left = new Float32Array(MAX); readonly right = new Float32Array(MAX);
  /** Seconds that each leaf is still held open. */ private readonly holdL = new Float32Array(MAX); private readonly holdR = new Float32Array(MAX); /** Seconds since anybody wanted something from it, and which way they were going: 1 in, 2 out. */ private readonly idle = new Float32Array(MAX); private readonly way = new Uint8Array(MAX);
  /** How far behind the wall the leaf of each door hangs, metres; whoever draws the fronts knows that (world/doorways.ts). */ readonly deep: Float32Array;
  /** Who goes through a door just now: their ids and the doors. */ people = 0; readonly who = new Uint32Array(MAX); readonly at = new Int32Array(MAX); private next = 0; private readonly who1 = new Uint32Array(MAX); private readonly at1 = new Int32Array(MAX);
  /** Point on the ground, see place(). */ X = 0; Z = 0;
  constructor(readonly doors: Doors) { this.deep = new Float32Array(doors.n).fill(0.12); }

  private find(d: number): number { for (let k = 0; k < this.n; k++) if (this.door[k] === d) return k; return -1; }
  /** The entry for door d, a new one if there is room; else -1. */
  private entry(d: number): number { let k = this.find(d); if (k < 0 && this.n < MAX) { k = this.n++; this.door[k] = d; this.left[k] = this.right[k] = this.holdL[k] = this.holdR[k] = this.idle[k] = 0; this.way[k] = 0; } return k; }
  /** In front of door d, so many metres from the wall (behind it below zero), on the side where one goes in, or comes out. */
  place(d: number, m: number, out: boolean): void { const o = this.doors, w = o.wide[d]!, a = w > TWO ? (out ? -0.25 : 0.25) * w : ASIDE; this.X = o.x[d]! + o.nx[d]! * m + o.nz[d]! * a; this.Z = o.z[d]! + o.nz[d]! * m - o.nx[d]! * a; }
  /** Where somebody who comes out is to begin with, out of sight. */
  inside(d: number): void { this.place(d, -this.deep[d]! - GONE, true); }
  /** Nobody comes towards one in the doorway. */
  free(d: number, out: boolean): boolean { if (this.doors.wide[d]! > TWO) return true; const k = this.find(d); return k < 0 || this.idle[k]! > 0.6 || this.way[k] === (out ? 2 : 1); }
  /** Is anybody going through, or about to? */
  busy(d: number): boolean { const k = this.find(d); return k >= 0 && this.idle[k]! < 1; }
  /** Somebody wants to go through, and says so in every step until they are; `wide`: the leaf is in their way. Returns how far it has opened, 0..1. */
  private ask(d: number, out: boolean, wide: boolean): number {
    const k = this.entry(d); if (k < 0) return 1; this.idle[k] = 0; this.way[k] = out ? 2 : 1; const right = this.doors.wide[d]! > TWO && !out; if (wide) (right ? this.holdR : this.holdL)[k] = HOLD; return gentle((right ? this.right : this.left)[k]!);
  }
  /** Sends person i to the door: `lead` has to be called from now on. */
  start(F: Peds, i: number, d: number, out: boolean): void { this.ask(d, out, false); this.place(d, out ? -this.deep[d]! - BEHIND : BEFORE - this.deep[d]!, out); F.send(i, this.X, this.Z, PASS.Door | PASS.Blind | (out ? PASS.On : 0), F.pace[i]!); }
  /** Leads person i on. `stage` 0: up to the leaf, 1: through; 2: they are inside, or on the sidewalk so many metres from the wall. Returns the stage from now on. */
  lead(F: Peds, i: number, d: number, out: boolean, stage: number, far: number): number {
    const o = this.doors, deep = this.deep[d]!, left = F.left(i); if (stage > 1) return stage; if (this.next < MAX) { this.who1[this.next] = F.id[i]!; this.at1[this.next++] = d; }
    if (!stage) { const open = this.ask(d, out, left < 1); if (left > 0.35 || open < 0.62) { if (out && left < 0.3) F.pass[i] = F.pass[i]! & ~PASS.On; return 0; } this.place(d, out ? far : -deep - GONE, out); F.send(i, this.X, this.Z, PASS.Door | PASS.On | PASS.Blind, Math.min(F.pace[i]!, 1.25)); return 1; }
    const m = (F.x[i]! - o.x[d]!) * o.nx[d]! + (F.z[i]! - o.z[d]!) * o.nz[d]! + deep; this.ask(d, out, out ? m < 0.45 : m > -0.6); return left < 0.35 ? 2 : 1;
  }
  clear(): void { this.n = this.people = this.next = 0; }
  /** There is no such door in the city as it was built. */
  lose(d: number): void { const o = this.doors; o.open[d] = o.close[d] = 0; o.hotel[d] = 0; o.calls.fill(0, d * 24, d * 24 + 24); }
  /** At the end of a step, after everybody was led on. */
  update(dt: number): void {
    this.people = this.next; this.who.set(this.who1); this.at.set(this.at1); this.next = 0;
    for (let k = this.n - 1; k >= 0; k--) {
      for (const [leaf, hold] of [[this.left, this.holdL], [this.right, this.holdR]] as const) { hold[k] = hold[k]! - dt; leaf[k] = hold[k]! > 0 ? Math.min(1, leaf[k]! + dt / OPEN) : Math.max(0, leaf[k]! - dt / SHUT); }
      if ((this.idle[k] = this.idle[k]! + dt) < KEEP || this.left[k]! + this.right[k]! > 0) continue;
      const m = --this.n; for (const a of [this.door, this.left, this.right, this.holdL, this.holdR, this.idle, this.way]) a[k] = a[m]!;
    }
  }
}
