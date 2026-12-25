/**
 * The raccoon in the garbage. Now and then, nearly always in the dark, one sits in a bin on the walker's way: it lifts the lid with its head, looks
 * left and right, watches whoever comes along, ducks when they get too close or a car goes by, and comes up again. Never more than one, and most
 * walks see none. wildlife.ts keeps a slot for it among the animals; src/world/den.ts shows its bin, the lid and what falls out.
 */
import { BEAST, DOES, LOOK, RIM, type WildState } from './beasts.ts';
import type { Ctx } from './ctx.ts';
import type { PedState, VehicleState } from './types.ts';
import { Rand, clamp, hypot, smooth, wrap, yawOf } from './util.ts';

/** Height of the edge that it looks over, how far that is before the middle of the bin and how far beside it, and whether there is a lid to lift (m): then `arm` is how far before the hinge its head touches it, and `gap` how much higher the lid is there than the edge when it is shut. */
export const BINS = { cart_black: { up: 0.8725, out: 0.277, side: 0, lid: true, arm: 0.353, gap: 0.0095 }, dumpster: { up: 1.185, out: 0.525, side: -0.4, lid: false, arm: 1, gap: 0 } } as const;
/** Kinds it may sit in: the black cart, not the green one, whose dial it cannot turn. In a dumpster it sits between two bags. */
export const ROOMY: readonly string[] = ['cart_black', 'dumpster'];
export interface Bin { x: number; y: number; z: number; yaw: number; kind: keyof typeof BINS }

const PHASE = { Deep: 0, /** eyes under the lid */ Peer: 1, Out: 2, /** at it, down there */ Rummage: 3 } as const;
/** Seconds of darkness until the first one and until another after somebody saw one, on average; how long one stays; how deep it ducks (m); how far its hands are before its feet (m). */
const FIRST = 280, AGAIN = 900, STAY = 170, DEEP = -0.26, HANDS = 0.172;
/** Papers that fall out of the bin at most. */ export const PAPERS = 2;

export class Den {
  /** Bins that it may choose, from World. */ bins: readonly Bin[] = [];
  /** The one it sits in, -1 = none; how far the lid is open (radians). */ at = -1; lid = 0;
  /** Papers: place, turn, and whether they are there. */ readonly paper = new Float32Array(PAPERS * 4); papers = 0;
  private readonly rnd: Rand; private due: number; private search = 0; private readonly last = new Int32Array(8).fill(-1); private next = 0;
  private phase = 0; private wait = 0; private left = 0; private lift = DEEP; private out = 0; private look = 0; private to = 0; private spin = 0; private frame = 0; private still = 0; private rush = false; private paperV = 0; private paperOut = 0; private seen = 0; private gone = 0;

  constructor(private readonly s: WildState, private readonly slot: number, private readonly c: Ctx, seed: number) { this.rnd = new Rand(seed ^ 0x7ac0); this.due = this.pause(FIRST); }

  /** Seconds until the next one in the best of nights, with this average. */
  private pause(mean: number): number { return clamp(-Math.log(1 - this.rnd.next()) * mean, 0.25 * mean, 3 * mean); }
  /** How much the hour and the weather suit it: from dusk to dawn, a little on a dark grey day. */
  private mood(): number { const c = this.c, dark = c.night > 0.35 ? 1 : c.dim > 0.4 ? 0.25 : 0; return dark * (1 - 0.5 * c.rain) * (1 - 0.65 * smooth(2, -8, c.temp)); }

  /** Off it goes. If nobody has seen it, another one tries its luck soon. */
  leave(): void { if (this.at < 0) return; this.at = -1; this.papers = 0; this.lid = 0; this.s.kind[this.slot] = BEAST.None; this.due = this.seen > 1.5 ? this.pause(AGAIN) : this.rnd.range(12, 40); }
  /** Is it at home within a stone's throw? Then no others come for the bins there. */
  near(x: number, z: number): boolean { const b = this.bins[this.at]; return !!b && hypot(b.x - x, b.z - z) < 50; }

  /** Moves into a bin near a place at once; for pictures and tests. */
  summon(x = this.c.px, z = this.c.pz): Bin | null { let best = -1, bd = 1e9; this.bins.forEach((b, i) => { const d = hypot(b.x - x, b.z - z); if (d < bd) { bd = d; best = i; } }); if (best < 0) return null; this.leave(); this.move(best); return this.bins[best]!; }

  /** A bin on the way, in the open, that nobody looks at closely just now. */
  private choose(): number {
    const c = this.c, s = this.s, R = this.rnd; let sum = 0, pick = -1;
    this.bins.forEach((b, i) => {
      const dx = b.x - c.px, dz = b.z - c.pz, d = hypot(dx, dz); if (d < 15 || d > 62 || (d < 27 && !c.hidden(b.x, b.z, 14, 62)) || this.last.includes(i) || !c.inSight(b.x, b.z)) return;
      const ahead = (dx * c.fx + dz * c.fz) / d, front = Math.cos(wrap(yawOf(-dx, -dz) - b.yaw)); if (front < -0.35) return; // (its back to whoever comes)
      const w = ahead > 0.35 && d < 50 && Math.abs(dx * c.fz - dz * c.fx) < 13 ? 1 : 0.02; sum += w; if (R.next() * sum < w) pick = i;
    });
    if (R.next() > sum) return -1; // (only out of the way: rather wait for a better one)
    if (pick >= 0) { const b = this.bins[pick]!; for (let i = 0; i < s.n; i++) if (s.kind[i] === BEAST.Raccoon && hypot(s.x[i]! - b.x, s.z[i]! - b.z) < 45) return -1; } return pick;
  }

  private move(i: number): void {
    const s = this.s, k = this.slot; this.at = i; this.last[this.next++ % this.last.length] = i; this.phase = PHASE.Deep; this.wait = this.rnd.range(1, 3); this.left = STAY * this.rnd.range(0.7, 1.3); this.lift = DEEP; this.out = this.look = this.to = this.lid = this.spin = this.still = 0; this.papers = 0; this.rush = false; this.seen = this.gone = 0;
    s.kind[k] = BEAST.Raccoon; s.id[k] = (s.id[k]! + 0x10000) >>> 0 || 1; s.size[k] = 1; s.coat[k] = 0; s.on[k] = 0; s.lead[k] = -1; s.pitch[k] = s.roll[k] = 0; s.age[k] = 0; s.does[k] = DOES.Duck; this.pose(0);
  }

  update(dt: number, peds: PedState, cars: VehicleState | null): void {
    const c = this.c; if (dt <= 0) return;
    if (this.at < 0) { if (!c.playerOn || !this.bins.length) return; this.due -= dt * this.mood(); if (this.due > 0 || (this.search -= dt) > 0) return; this.search = 1.4; const i = this.choose(); if (i >= 0) this.move(i); return; }
    const b = this.bins[this.at]!, R = this.rnd, d = c.playerOn ? hypot(b.x - c.px, b.z - c.pz) : 99; this.frame++; this.left -= dt; this.s.age[this.slot] = this.s.age[this.slot]! + dt;
    // enough for tonight, or everybody has gone: only when it is down, the lid is shut and nobody sees the bin change
    this.gone = d > 45 && c.hidden(b.x, b.z, 45, 85) ? this.gone + dt : 0; if (this.gone > 6) this.left = -1;
    if (this.left < 0 && this.phase === PHASE.Deep && this.lift < DEEP + 0.001 && this.lid === 0 && c.hidden(b.x, b.z, 16, 60)) { this.leave(); return; }
    if (this.frame % 4 === 0) this.rush = (cars !== null && this.passing(b, cars)) || this.stranger(b, peds);
    // somebody who stands and waits is less of a worry after a while
    this.still = d < 9 && Math.hypot(this.wasX - c.px, this.wasZ - c.pz) < 0.6 * dt ? this.still + dt : Math.max(0, this.still - 2 * dt); this.wasX = c.px; this.wasZ = c.pz;
    const wary = this.still > 7 ? 1.7 : 3.1, afraid = d < wary || this.rush; this.wait -= dt;
    if (afraid && this.phase !== PHASE.Deep) { this.down(R.range(2.4, 5.5)); } else if (afraid) this.wait = Math.max(this.wait, 1.2);
    else if (this.wait < 0) switch (this.phase) {
      case PHASE.Deep: if (this.left > 0 && d < 48) { this.phase = PHASE.Peer; this.wait = R.range(0.9, 2.2); } else this.wait = 1; break;
      case PHASE.Peer: this.phase = PHASE.Out; this.wait = R.range(6, 15); if (this.papers < PAPERS && R.next() < 0.3) this.drop(b); break;
      case PHASE.Out: if (R.next() < 0.55) { this.phase = PHASE.Rummage; this.wait = R.range(2.5, 6); c.emit('raccoon', b.x, b.z); } else this.down(R.range(1.5, 4)); break;
      default: this.phase = PHASE.Peer; this.wait = R.range(0.4, 1.2);
    }
    // where it looks: at the walker when they are in front, otherwise about
    if (this.phase === PHASE.Out) { if (d < 22 && (b.x - c.px) * c.fx + (b.z - c.pz) * c.fz > 0.55 * d && c.inSight(b.x, b.z)) this.seen += dt; const w = wrap(yawOf(c.px - b.x, c.pz - b.z) - b.yaw), sees = d < 24 && Math.abs(w) < LOOK + 0.5; if ((this.glance -= dt) < 0) { const at = sees && R.next() < 0.72; this.watch = at; this.to = (R.next() - 0.5) * 2 * LOOK; this.glance = at ? R.range(2, 5) : R.range(0.7, 2.4); } const to = this.watch && sees ? w : this.to; this.look += clamp(clamp(to, -LOOK, LOOK) - this.look, -4.2 * dt, 4.2 * dt) * Math.min(1, 0.25 + 3 * Math.abs(to - this.look)); }
    const deep = this.phase === PHASE.Rummage ? -0.13 + 0.035 * Math.sin(this.s.age[this.slot]! * 9) * Math.sin(this.s.age[this.slot]! * 2.3) : [DEEP, -0.075, 0][this.phase]!; this.lift += clamp(deep - this.lift, -2.2 * dt, (this.phase === PHASE.Peer ? 0.32 : 0.75) * dt);
    this.pose(dt); this.fall(dt, b);
  }
  private wasX = 0; private wasZ = 0; private glance = 0; private watch = false;
  private down(t: number): void { this.phase = PHASE.Deep; this.wait = t; }

  /** A car that goes by close. */
  private passing(b: Bin, v: VehicleState): boolean { for (let i = 0; i < v.count; i++) if (v.speed[i]! > 3.5) { const dx = v.x[i]! - b.x, dz = v.z[i]! - b.z; if (dx * dx + dz * dz < 121) return true; } return false; }
  /** Somebody on foot right beside the bin. */
  private stranger(b: Bin, p: PedState): boolean { for (let i = 0; i < p.count; i++) { const dx = p.x[i]! - b.x, dz = p.z[i]! - b.z; if (dx * dx + dz * dz < 3.4) return true; } return false; }

  /** Writes the animal into its slot and lets the lid rest on its head, or fall. */
  private pose(dt: number): void {
    const s = this.s, k = this.slot, b = this.bins[this.at]!, q = BINS[b.kind], up = this.phase === PHASE.Out, sin = Math.sin(b.yaw), cos = Math.cos(b.yaw), lx = q.side, lz = HANDS - q.out;
    s.does[k] = up ? DOES.Peek : DOES.Duck; s.x[k] = b.x + cos * lx + sin * lz; s.z[k] = b.z - sin * lx + cos * lz; s.y[k] = b.y + q.up - RIM + this.lift; s.yaw[k] = b.yaw; s.dist[k] = clamp(0.5 + this.look / (2 * LOOK), 0, 0.957);
    if (!q.lid) return; this.out = clamp(this.out + (up ? dt : -dt) / 0.2, 0, 1); const e = this.out * this.out * (3 - 2 * this.out), top = 0.131 + 0.061 * e + this.lift - q.gap, hold = top > 0 ? Math.atan2(top, q.arm) + 0.012 : 0, was = this.lid;
    this.spin -= 19 * Math.cos(this.lid) * dt; this.lid += this.spin * dt; if (this.lid > hold) return;
    this.lid = hold; if (hold > 0) { this.spin = dt > 0 ? clamp((hold - was) / dt, 0, 2.4) : 0; return; } if (this.spin < -0.9) { this.spin *= -0.24; if (this.spin > 0.35 && was > 0.004) this.c.emit('raccoon', b.x, b.z); } else this.spin = 0;
  }

  /** A paper comes over the edge with its hands. */
  private drop(b: Bin): void { const q = BINS[b.kind], o = this.papers++ * 4, sin = Math.sin(b.yaw), cos = Math.cos(b.yaw), lx = q.side + this.rnd.range(-0.1, 0.1), lz = -q.out - 0.02, P = this.paper; P[o] = b.x + cos * lx + sin * lz; P[o + 1] = b.y + q.up + 0.03; P[o + 2] = b.z - sin * lx + cos * lz; P[o + 3] = this.rnd.range(-3, 3); this.paperV = 0.5; this.paperOut = this.rnd.range(0.35, 0.8); }
  /** The one that fell last: in a bow to the ground, where it stays. */
  private fall(dt: number, b: Bin): void { const o = (this.papers - 1) * 4, P = this.paper; if (o < 0 || P[o + 1]! <= b.y) return; this.paperV -= 6.5 * dt; P[o + 1] = Math.max(b.y, P[o + 1]! + this.paperV * dt); P[o] = P[o]! - Math.sin(b.yaw) * this.paperOut * dt; P[o + 2] = P[o + 2]! - Math.cos(b.yaw) * this.paperOut * dt; P[o + 3] = P[o + 3]! + 4 * dt; }
}
