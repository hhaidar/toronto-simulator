/**
 * What people on foot do when the visitor drives at them. They see where a car will be in the next second or so, bends included; whoever stands there needs a moment, then runs, the faster
 * the closer it is, out of its way and not into a wall. Then they stop, turn round, and if it was close they say what they think of it. A car on the road frightens nobody on the
 * sidewalk, however fast it is and whatever it does there, unless it is just about to come up and hit them; one that comes up onto the sidewalk clears it. Cars at a walking pace are left to `Owned.dodge`: people just step aside.
 */
import { going, type Own, type Owned } from './own.ts';
import { clamp, hypot } from './util.ts';

export const FEAR = { None: 0, /** sees it */ Start: 1, Run: 2, /** stands and looks after it */ Stare: 3, /** and is angry */ Scold: 4 } as const;
/** From this speed on (m/s) it is more than somebody parking. */ const QUICK = 2.4;
/** Seconds ahead: on the road, off it, and that much more with the horn. */ const AHEAD = 1.2, OFF = 1.5, HORN = 0.4;
/** Metres beside the car: on the road, off it. */ const ROOM = 0.45, WIDE = 0.8;
/** Whoever is on the sidewalk trusts a car that is on the road, until it is this many seconds away and would hit them; and metres beside it. */ const KERB = 0.55, SKIN = 0.2;
/** So close (m), and so fast (m/s), is an outrage. */ const CLOSE = 2.1, RUDE = 4;
/** Somebody who shakes a fist or throws up an arm: who, at what, for how long already, seconds. */ export interface Scolding { id: number; t: number; at: [number, number, number] }

interface Threat { o: Own; v: number; way: number; s: number; c: number; /** 1/m, positive to the left */ bend: number; off: boolean; /** Half its length and width, seen the way it goes. */ hl: number; hw: number; far: number; room: number }

export class Alarm {
  readonly mode: Uint8Array; /** Which way they run. */ readonly dx: Float32Array; readonly dz: Float32Array; /** How fast they want to, m/s. */ readonly pace: Float32Array;
  private readonly t: Float32Array; /** How near it came, metres. */ private readonly near: Float32Array; private readonly by: Int32Array;
  /** Anybody frightened, or a car that could frighten: otherwise nothing here costs anything. */ live = false; private many = 0; private readonly threats: Threat[] = []; private readonly was = new Map<number, { yaw: number; bend: number }>();
  /** Who is telling the driver off right now. */ readonly scolding: Scolding[] = [];
  /** The last one `see` found: how much time is left (0 none, 1 all), which side is nearer. */ private press = 0; private side = 1; /** Whether the one in question is on the road. */ private inRoad = false; private th: Threat | null = null;

  constructor(cap: number) { const f = (): Float32Array => new Float32Array(cap); this.mode = new Uint8Array(cap); this.dx = f(); this.dz = f(); this.pace = f(); this.t = f(); this.near = f(); this.by = new Int32Array(cap); }

  /** What belongs to somebody, for whoever keeps the people in order. */ get all(): (Float32Array | Int32Array | Uint8Array)[] { return [this.mode, this.dx, this.dz, this.pace, this.t, this.near, this.by]; }

  /** Once a frame, before anybody moves. */
  look(own: Owned | null, road: { at(x: number, z: number): boolean | number }, dt: number): void {
    const T = this.threats; T.length = 0; this.scolding.length = 0; this.cars = own;
    if (own) for (const o of own.list) {
      if ((!o.driven && !o.loose) || Math.abs(o.y) > 2.5) continue; const v = hypot(o.vx, o.vz), w = this.was.get(o.id) ?? { yaw: o.yaw, bend: 0 }; let turn = o.yaw - w.yaw; turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI;
      const way = !o.loose && o.speed < -0.2 ? -1 : 1; if (dt > 0) { const b = v > 1.5 && !o.loose ? clamp((turn / dt / v) * way, -0.2, 0.2) : 0; w.bend += (b - w.bend) * Math.min(1, dt * 8); } w.yaw = o.yaw; this.was.set(o.id, w); if (v < QUICK) continue;
      const G = going(o, v), s = G.s, c = G.c, nose = G.hl * way, off = !road.at(o.x - s * nose, o.z - c * nose); T.push({ o, v, way, s, c, bend: w.bend, off, hl: G.hl, hw: G.hw, far: G.hl + 0.6 + v * ((off ? OFF : AHEAD) + (o.wants > 4 ? HORN : 0)), room: G.hw + (off ? WIDE : ROOM) });
    }
    if (this.was.size > 8) for (const k of this.was.keys()) if (!own?.list.some((o) => o.id === k)) this.was.delete(k); this.live = T.length > 0 || this.many > 0; this.many = 0;
  }
  /** Worth a closer look? */ around(x: number, z: number): boolean { for (const h of this.threats) { const X = x - h.o.x, Z = z - h.o.z; if (X * X + Z * Z < (h.far + 3) ** 2) return true; } return false; }
  /** Is somebody at x, z, who moves with (vx, vz), in the way of one of them? */
  private see(x: number, z: number, vx: number, vz: number): boolean {
    for (const h of this.threats) {
      const o = h.o, X = x - o.x, Z = z - o.z; if (X * X + Z * Z > (h.far + 3) ** 2) continue; const f = (-h.s * X - h.c * Z) * h.way; if (f < -h.hl * 0.5 || f > h.far) continue; const safe = !h.off && !this.inRoad; if (safe && f > h.hl + h.v * KERB) continue;
      const g = Math.max(0, f - h.hl), r = (h.c * X - h.s * Z) + 0.5 * h.bend * f * f, wide = safe ? h.hw + SKIN : h.room + (h.off ? 0.03 * g : 0); if (Math.abs(r) > wide) continue;
      const soon = g / h.v, q = r + (h.c * vx - h.s * vz) * Math.min(0.7, soon); this.press = 1 - clamp(g / Math.max(1, h.far - h.hl), 0, 1); this.side = q < 0 ? -1 : 1; this.th = h; return true;
    }
    return false;
  }
  /**
   * Somebody's fright goes on by dt; true while it, and not their way through the city, moves them. `free`: metres of clear way from where they are in a direction, at most 1.45. `slow`: 0..1,
   * how much less quick on their feet than others. `face`: gets the heading they want.
   */
  step(i: number, id: number, x: number, z: number, vx: number, vz: number, dt: number, slow: number, inRoad: boolean, free: (cx: number, cz: number) => number, face: (yaw: number) => void): boolean {
    this.inRoad = inRoad; let m = this.mode[i]!; const lot = ((Math.imul(id, 0x9e3779b1) >>> 8) & 1023) / 1023, seen = m !== FEAR.Start && this.threats.length > 0 && this.see(x, z, vx, vz);
    if (!m && !seen) return false; this.many++;
    if (seen && m !== FEAR.Run) { this.mode[i] = m = FEAR.Start; this.t[i] = (0.08 + 0.34 * lot) * (1 - 0.8 * this.press) * (this.th!.o.wants > 4 ? 0.6 : 1); this.near[i] = 99; this.by[i] = this.th!.o.id; }
    const o = this.threats.find((h) => h.o.id === this.by[i])?.o; if (o) { const d = Math.max(0, hypot(x - o.x, z - o.z) - o.hl * 0.7 - o.hw * 0.3); if (d < this.near[i]!) this.near[i] = d; }
    if (m === FEAR.Start) { if (o) face(Math.atan2(x - o.x, z - o.z)); if ((this.t[i] = this.t[i]! - dt) > 0) { this.pace[i] = 0; return true; } this.mode[i] = m = FEAR.Run; this.t[i] = 0.55 + 0.35 * lot; if (this.see(x, z, vx, vz)) this.steer(i, free, slow); else { this.stop(i, lot, inRoad); return this.mode[i] !== 0; } }
    if (m === FEAR.Run) {
      if (seen) this.steer(i, free, slow);
      if (!seen && (this.t[i] = this.t[i]! - dt) <= 0) { this.stop(i, lot, inRoad); return this.mode[i] !== 0; } if (seen) this.t[i] = 0.3 + 0.35 * lot;
      if (free(this.dx[i]!, this.dz[i]!) < 0.4) this.along(i, free); face(Math.atan2(-this.dx[i]!, -this.dz[i]!)); return true;
    }
    // it has gone past: they look after it
    this.pace[i] = 0; const far = this.last(i); if (far) face(Math.atan2(x - far.x, z - far.z)); if (m === FEAR.Scold && far && this.scolding.length < 8) this.scolding.push({ id, t: this.t[i]!, at: [far.x, far.y + 1.1, far.z] });
    if ((this.t[i] = this.t[i]! - dt) <= 0) { this.mode[i] = 0; return false; } return true;
  }
  private last(i: number): Own | null { const id = this.by[i]!; return this.cars?.list.find((o) => o.id === id) ?? null; } private cars: Owned | null = null;
  /** Out of the way at the nearer side, and a little ahead of it, unless there is a wall: then the other side, or away along the street. */
  private steer(i: number, free: (cx: number, cz: number) => number, slow: number): void {
    const h = this.th!, fx = -h.s * h.way, fz = -h.c * h.way, sx = h.c * this.side, sz = -h.s * this.side, k = h.off ? 0.55 * (1 - this.press) : 0.12, l = Math.hypot(1, k); let cx = (sx + fx * k) / l, cz = (sz + fz * k) / l;
    // whoever runs already keeps to their side
    if ((this.dx[i] || this.dz[i]) && this.dx[i]! * sx + this.dz[i]! * sz < 0 && free(this.dx[i]!, this.dz[i]!) > 0.8) { cx = this.dx[i]!; cz = this.dz[i]!; }
    else if (free(cx, cz) < 0.8) { const ox = (-sx + fx * k) / l, oz = (-sz + fz * k) / l, a = free(ox, oz), wx = sx * 0.45 + fx * 0.89, wz = sz * 0.45 + fz * 0.89; if (a > 1.2 && this.press < 0.6) { cx = ox; cz = oz; } else if (free(wx, wz) > 0.8) { cx = wx; cz = wz; } else { cx = fx; cz = fz; } }
    this.dx[i] = cx; this.dz[i] = cz; this.pace[i] = (2.5 + 2.3 * this.press) * (1 - 0.45 * slow);
  }
  /** Something is in the way: round it. */
  private along(i: number, free: (cx: number, cz: number) => number): void { const x = this.dx[i]!, z = this.dz[i]!; let best = 0.4; for (const a of [0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(a), s = Math.sin(a), X = x * c + z * s, Z = z * c - x * s, d = free(X, Z); if (d > best) { best = d; this.dx[i] = X; this.dz[i] = Z; } } }
  /** Out of danger. Nobody stands about in the road; the others look after the car, some of them longer. */
  private stop(i: number, lot: number, inRoad: boolean): void {
    this.dx[i] = this.dz[i] = this.pace[i] = 0; const o = this.last(i), v = o ? hypot(o.vx, o.vz) : 0, close = this.near[i]! < CLOSE && v > RUDE; if (inRoad) { this.mode[i] = 0; return; }
    this.mode[i] = close ? FEAR.Scold : FEAR.Stare; this.t[i] = close ? 2.6 + 2.2 * lot : 0.7 + 1.5 * lot;
  }
}
