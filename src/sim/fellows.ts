/**
 * Those who drive beside somebody who goes on into the next map (app/onward.ts). Both maps have the same lanes there, and both go on with them for 240 m beyond their edge (WAYS_END): so whoever is near comes along
 * with the visitor, in the same lane, at the same speed and with the same looks, and those whom the other city had sent there itself make room for them.
 */
import { F, LANE } from './lanes.ts';
import type { Traffic } from './traffic.ts';
import { VT } from './types.ts';

/** Only numbers: whatever pointed into the old city would keep all of it in memory. */
export interface Fellow { type: number; id: number; tint: number; x: number; y: number; z: number; yaw: number; v: number; care: number; pace: number; lamp: number; hired: number; dist: number; length: number }
/** As far around the visitor as this, metres. */ const REACH = 225;
/** A lane counts as theirs if they are no farther beside its middle, above or below it than this; and they have to be no closer to one another than this. */ const BESIDE = 1.9, ABOVE = 1.2, APART = 1.2;

const near = (t: Traffic, v: number, x: number, z: number): boolean => !!t.alive[v] && t.tram[v]! < 0 && Math.hypot(t.x[v]! - x, t.z[v]! - z) < REACH;
/** Everybody around a place. `own`: the vehicle of the visitor, which comes along by itself. */
export function company(t: Traffic, x: number, z: number): Fellow[] {
  const l: Fellow[] = []; for (let v = 0; v < t.hi; v++) if (near(t, v, x, z)) l.push({ type: t.type[v]!, id: t.id[v]!, tint: t.tint[v]!, x: t.x[v]! - x, y: t.y[v]!, z: t.z[v]! - z, yaw: t.yaw[v]!, v: t.vel[v]!, care: t.care[v]!, pace: t.pace[v]!, lamp: t.lampAt[v]!, hired: t.hired[v]!, dist: t.dist[v]!, length: t.len[v]! }); return l;
}
/** They arrive around x, z. Returns how many found their lane. */
export function welcome(t: Traffic, l: readonly Fellow[], x: number, z: number): number {
  if (!l.length) return 0; const n = t.net, P = t.P; for (let v = t.hi - 1; v >= 0; v--) if (near(t, v, x, z)) t.kill(v);
  /** The lanes around, each with a point every few metres. */ const at: number[] = []; for (let e = 0; e < n.n; e++) { if (n.flag[e]! & F.Rail) continue; for (let s = 0; s <= n.len[e]!; s += 6) { t.sample(e, s); if (Math.hypot(P[0]! - x, P[2]! - z) < REACH + 12 && (n.kind[e] === LANE || Math.abs(P[1]!) > 1.5)) /* (at a junction of streets one has to have come in by its rules) */ at.push(e, s, P[0]!, P[1]!, P[2]!); } }
  let came = 0; const taken = new Map<number, [number, number][]>();
  for (const f of [...l].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) { // (whoever is nearest finds a place first)
    const X = x + f.x, Z = z + f.z, hx = -Math.sin(f.yaw), hz = -Math.cos(f.yaw), bike = f.type === VT.Cyclist, nose = f.length / 2, fx = X + hx * nose, fz = Z + hz * nose; /** Far away, where the two maps are not quite the same any more, the nearest lane will do: nobody sees a car there move aside. */ const far = Math.hypot(f.x, f.z), more = Math.max(0, Math.min(14, (far - 70) * 0.12)); let best = BESIDE + more, el = -1, S = 0, off = 0;
    for (let i = 0; i < at.length; i += 5) {
      if (Math.abs(at[i + 2]! - fx) > 9 + more || Math.abs(at[i + 4]! - fz) > 9 + more || Math.abs(at[i + 3]! - f.y) > ABOVE + more * 0.12 || !!(n.flag[at[i]!]! & F.Bike) !== bike) continue;
      let s = at[i + 1]!; for (let k = 0; k < 2; k++) { t.sample(at[i]!, s); s += (fx - P[0]!) * P[3]! + (fz - P[2]!) * P[4]!; } if (s < 0.5 || s > n.len[at[i]!]! - 0.5) continue; t.sample(at[i]!, s); if (P[3]! * hx + P[4]! * hz < (more ? 0.85 : 0.94)) continue;
      const d = -(fx - P[0]!) * P[4]! + (fz - P[2]!) * P[3]!; if (Math.abs(d) < best) { best = Math.abs(d); el = at[i]!; S = s; off = d; }
    }
    if (el < 0) continue; const mine = taken.get(el) ?? []; if (mine.some(([a, b]) => S > a - APART && S - f.length < b + APART)) continue;
    const id = t.nextId; t.nextId = f.id; const v = t.spawn(f.type, el, S, f.v, f.length); t.nextId = Math.max(id, f.id + 1); if (v < 0) continue; mine.push([S - f.length, S]); taken.set(el, mine); came++;
    t.tint[v] = f.tint; t.care[v] = f.care; t.pace[v] = f.pace; t.lampAt[v] = f.lamp; t.hired[v] = f.hired; t.dist[v] = f.dist; t.came[v] = 1; t.latA[v] = Math.abs(off) > BESIDE ? 0 : off - t.bias[v]!; t.latS[v] = t.odo[v]! - t.oh[v]!; t.latD[v] = 25; t.settle(v);
  }
  return came;
}
