/**
 * What dogs leave behind, and nobody picks up. Now and then a dog has to go (dogs.ts); its person stands and looks at the phone, or anywhere else, and then both walk on. Some of it lies there
 * already when you come by: which places those are is fixed for a third of a day. Only beside the way in streets where people live and in parks, never on the road, near a crossing, at a door or a patio.
 */
import type { Ctx } from './ctx.ts';
import type { Doors } from './doors.ts';
import type { Peds } from './peds.ts';
import { ACT } from './types.ts';
import { PULL } from './walk.ts';
import { hash2, hypot, looking } from './util.ts';

/** At once near the camera; so far away they are remembered; seconds that a fresh one stays. */ export const HEAPS = 12; const REACH = 48, KEEP = 900;
/** Metres of sidewalk per heap that lies there already, and how many of the dogs have to go while one could see it. */ const APART = 380, OFTEN = 0.4;

export class Heaps {
  /** `kind`: 0 = free. A new `id` means another one. */ readonly id = new Uint32Array(HEAPS); readonly x = new Float32Array(HEAPS); readonly z = new Float32Array(HEAPS); readonly yaw = new Float32Array(HEAPS); readonly size = new Float32Array(HEAPS); readonly age = new Float32Array(HEAPS);
  private readonly old: { e: number; x: number; z: number; yaw: number; size: number; id: number; ok: number }[] = []; private when = -1; private wait = 0; private next = 1; /** For tests. */ made = 0;
  private rails: readonly (readonly number[])[] = [];
  constructor(private readonly folk: Peds, private readonly doors: Doors | null, private readonly c: Ctx) {}
  /** Railings, planters and heaters of patios on the sidewalk, x, y, z and more of each: what lies between them and the wall is a patio. */ avoid(things: readonly (readonly number[])[]): void { this.rails = things; for (const q of this.old) q.ok = 0; }

  /** Is this a way along which dogs are walked rather than shopped at? 0 no … 1 yes. */
  private homely(e: number): number { const w = this.folk.w; if (w.cross[e]! >= 0 || w.lane[e] || w.shut[e] || w.len[e]! < 9) return 0; return w.green[e] || w.pull[e] === PULL.Home ? 1 : w.pull[e] === PULL.Leisure ? 0.7 : w.dens[e]! < 0.1 ? 0.35 : 0; }
  /** Nothing of anybody's here: no road, no crossing, no door, no table, nobody who waits. */
  private may(x: number, z: number): boolean {
    const w = this.folk.w, r = w.net.road, P = this.folk.posts, D = this.doors; for (const [a, b] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]] as const) if (r.at(x + a, z + b)) return false; if (!w.stands(x, z, 0.24) || w.bump(x, z, 0.16)) return false;
    if (D) for (let d = 0; d < D.n; d++) if (Math.abs(D.x[d]! - x) < 2.4 && Math.abs(D.z[d]! - z) < 2.4) return false; for (let p = 0; p < P.x.length; p++) if (Math.abs(P.x[p]! - x) < 1.6 && Math.abs(P.z[p]! - z) < 1.6) return false;
    for (const q of this.rails) if (Math.abs(q[0]! - x) < 2.6 && Math.abs(q[2]! - z) < 2.6) return false;
    for (let e = 0; e < w.nE; e++) if (w.cross[e]! >= 0) { const a = w.A[e]!, dx = x - w.X[a]!, dz = z - w.Z[a]!, s = Math.max(0, Math.min(w.len[e]!, dx * w.ux[e]! + dz * w.uz[e]!)); if (hypot(dx - w.ux[e]! * s, dz - w.uz[e]! * s) < 2.6) return false; } return true;
  }

  /** Seconds until the dog of person `id` has to go, or for ever. */
  need(id: number): number { const q = hash2(id, 401); return q < OFTEN ? 4 + (q / OFTEN) * 34 : Infinity; }
  /** Person j (number `id`) stops for their dog, if this is a place for it: `out` gets where it goes, `h` the side of the lead. Returns how they wait, or 0. */
  stop(id: number, j: number, x: number, z: number, fx: number, fz: number, h: number, out: Float32Array): number {
    const F = this.folk, i = F.find(id, j); if (i < 0) return 0; const e = F.e[i]!; if (this.homely(e) < 0.3 || !F.halts(i)) return 0; const w = F.w, n = w.X, s = (x - n[w.A[e]!]!) * w.ux[e]! + (z - w.Z[w.A[e]!]!) * w.uz[e]!; if (s < 2 || s > w.len[e]! - 2) return 0;
    const phone = hash2(id, 402) < 0.62, side = phone ? -1 : h; for (const [u, v] of [[1.05, 0.5], [0.85, 0.35], [1.25, 0.2], [0.8, 0.75]] as const) { const X = x - fz * u * side + fx * v, Z = z + fx * u * side + fz * v; if (!this.may(X, Z) || !this.may(X - fx * 0.35, Z - fz * 0.35)) continue; out[0] = X; out[1] = Z; F.halt(i, 19, phone ? ACT.Phone : ACT.Idle, Math.atan2(-fx, -fz) + side * (0.5 + 0.9 * hash2(id, 403)) * (hash2(id, 404) < 0.8 ? 1 : -1)); return side; } return 0;
  }
  /** It is done, and nobody has seen anything. */
  walkOn(id: number, j: number, after: number): void { const i = this.folk.find(id, j); if (i >= 0) this.folk.halt(i, after, -1, 0); }
  drop(x: number, z: number, yaw: number, size: number): void { let k = -1, far = -1; for (let i = 0; i < HEAPS; i++) { const d = this.id[i] ? hypot(this.x[i]! - this.c.x, this.z[i]! - this.c.z) : 1e9; if (d > far) { far = d; k = i; } } this.set(k, 0x10000 + this.next++, x, z, yaw, size, 0); this.made++; }
  private set(k: number, id: number, x: number, z: number, yaw: number, size: number, age: number): void { this.id[k] = id; this.x[k] = x; this.z[k] = z; this.yaw[k] = yaw; this.size[k] = size; this.age[k] = age; }

  /** Those of this part of the day, all over town. */
  private lay(): void {
    const w = this.folk.w, l = this.old, t = this.when; l.length = 0; for (let e = 0; e < w.nE; e++) {
      const q = this.homely(e); if (!q || hash2(e, t) > (w.len[e]! / APART) * q) continue; const s = 2 + (w.len[e]! - 4) * hash2(e, t + 1), out = hash2(e, t + 2), side = hash2(e, t + 3) < 0.7 && w.kerb[e] ? w.kerb[e]! : out < 0.5 ? 1 : -1, lat = side > 0 ? w.hi[e]! - 0.05 + 0.5 * out : w.lo[e]! + 0.05 - 0.5 * out, a = w.A[e]!;
      l.push({ e, x: w.X[a]! + w.ux[e]! * s - w.uz[e]! * lat, z: w.Z[a]! + w.uz[e]! * s + w.ux[e]! * lat, yaw: out * 40, size: 0.6 + 0.4 * hash2(e, t + 4), id: e + 1, ok: 0 });
    }
  }
  update(dt: number): void {
    const c = this.c; for (let i = 0; i < HEAPS; i++) if (this.id[i]) this.age[i] = this.age[i]! + dt; if ((this.wait -= looking(dt)) > 0) return; this.wait = 0.5; const t = (c.date < 0 ? 0 : c.date) * 3 + Math.floor(c.hour / 8); if (t !== this.when) { this.when = t; this.lay(); }
    for (let i = 0; i < HEAPS; i++) if (this.id[i]) { const d = hypot(this.x[i]! - c.x, this.z[i]! - c.z), mine = this.id[i]! < 0x10000; if (d > REACH + 6 || (d > 25 && (mine ? !this.old.some((q) => q.id === this.id[i]) : this.age[i]! > KEEP))) this.id[i] = 0; }
    for (const q of this.old) { if (q.ok < 0) continue; const dx = q.x - c.x, dz = q.z - c.z; if (dx > REACH || dx < -REACH || dz > REACH || dz < -REACH || hypot(dx, dz) > REACH) continue; let k = -1, there = false; for (let i = 0; i < HEAPS; i++) if (this.id[i] === q.id) there = true; else if (!this.id[i] && k < 0) k = i; if (there || k < 0) continue; if (!q.ok) q.ok = this.may(q.x, q.z) ? 1 : -1; if (q.ok > 0) this.set(k, q.id, q.x, q.z, q.yaw, q.size, 400); }
  }
}
