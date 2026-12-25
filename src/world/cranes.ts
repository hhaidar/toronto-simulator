/** Tower cranes at work: how far each of them may turn before its jib meets a wall that is higher, or another crane. What they do then depends on the clock, see `slewing` in uber.wgsl. */
import type { BuildingRec } from '../shared/city-types.ts';

/** The crane of construction.ts: end of the jib, end of the counter-jib, half their width with some air, height under the jib, the hook when it is all the way up and where it is drawn. */
const JIB = 51, BACK = 17, AIR = 3.5, UNDER = 53, HOOK = 47, LOW = 21, BINS = 72, STEP = (2 * Math.PI) / BINS;
export interface Swing { /** middle of the free sector */ yaw: number; /** half of it; 0 = it stays as it is */ arc: number; /** how far the hook may come down, before it is stretched */ drop: number; /** how much higher it is than the model */ sy: number }

interface Wall { outer: number[]; top: number; box: [number, number, number, number] }
const over = ({ outer: r, box: [a, c, d, e] }: Wall, x: number, z: number): boolean => { if (x < a || x > d || z < c || z > e) return false; let on = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) on = !on; return on; };

export class Cranes {
  private readonly near: Wall[] = [];
  constructor(buildings: readonly BuildingRec[], private readonly sites: readonly (readonly [number, number])[]) {
    for (const b of buildings) { // only what stands around a crane at all
      if (b.y1 < 12) continue; const o = b.outer; if (!sites.some(([x, z]) => Math.abs(o[0]! - x) < 160 && Math.abs(o[1]! - z) < 160)) continue; let a = 1e9, c = 1e9, d = -1e9, e = -1e9; for (let i = 0; i < o.length; i += 2) { a = Math.min(a, o[i]!); d = Math.max(d, o[i]!); c = Math.min(c, o[i + 1]!); e = Math.max(e, o[i + 1]!); }
      this.near.push({ outer: o, top: b.y1, box: [a, c, d, e] });
    }
  }
  /** `was` = where it looks if it cannot turn at all, `own` = its own number from 0 to 1. Where walls are in the way a higher crane is tried: that is how they are ordered, too. */
  swing(x: number, z: number, was: number, own: number): Swing {
    let best: Swing = { yaw: was, arc: 0, drop: 0, sy: 1 }; for (const sy of [0.86 + 0.3 * ((own * 7) % 1), 1.2, 1.35]) { const s = this.sector(x, z, own, sy); if (s && s.arc > best.arc) best = s; if (best.arc > 1.2) break; } return best;
  }
  private sector(x: number, z: number, own: number, sy: number): Swing | null {
    const l = this.near.filter(({ box: [a, c, d, e] }) => a < x + JIB && d > x - JIB && c < z + JIB && e > z - JIB), tall = l.filter((b) => b.top > UNDER * sy - 1), free: boolean[] = [];
    for (let k = 0; k < BINS; k++) {
      const t = k * STEP, fx = -Math.sin(t), fz = -Math.cos(t); let ok = true; for (const [sx, sz] of this.sites) { const d = Math.hypot(sx - x, sz - z); if (d > 0.5 && d < 2 * JIB && (fx * (sx - x) + fz * (sz - z)) / d > d / 2 / JIB - 0.08) { ok = false; break; } } // no jib gets past the middle between two of them
      for (let s = -BACK; s <= JIB && ok && tall.length; s += 2) for (const w of [-AIR, 0, AIR]) if (tall.some((b) => over(b, x + fx * s - fz * w, z + fz * s + fx * w))) { ok = false; break; } free.push(ok);
    }
    const all = !free.includes(false); let best = 0, from = 0; for (let k = 0; k < BINS && !all; k++) { if (!free[k] || free[(k + BINS - 1) % BINS]) continue; let n = 0; while (free[(k + n) % BINS]) n++; if (n > best) { best = n; from = k; } }
    const arc = all ? 2.6 : Math.min(2.6, ((best - 1) / 2) * STEP - STEP); if (arc < 0.2) return null;
    const yaw = all ? own * 2 * Math.PI : (from + (best - 1) / 2) * STEP; let low = LOW * sy; // well above every roof that it passes
    for (let k = -Math.ceil(arc / STEP); k <= Math.ceil(arc / STEP); k++) { const t = yaw + k * STEP, fx = -Math.sin(t), fz = -Math.cos(t); for (let s = 10; s < JIB; s += 4) for (const b of l) if (b.top + 5 > low && over(b, x + fx * s, z + fz * s)) low = b.top + 5; }
    return { yaw, arc, drop: Math.max(0, HOOK - low / sy), sy };
  }
}
