/**
 * The Toronto Experience: gridlock, as a mode of its own. Whatever the hour, everybody is out in their car at once. Whoever has green drives into the junction although there is no room on the
 * far side of it, and still stands there when the light changes; those who cross lean on the horn; more goes wrong in the streets (jams.ts), and the expressway stops and goes.
 *
 * It never locks up for good. Four blocked corners in a ring, each of which waits for the next, would: so where two streets meet only the more important one may stand in the junction (`bars`). That
 * order runs through the whole city, and nobody who follows it round a block ever comes back to where they began. Those who cross for whom it takes too long are left the gap, and whoever finds
 * no room in the street they want to turn into drives on and tries the next one.
 */
import { CF, CLASS_ID, CONN, F, LANE, RULE, TURN, type Net } from './lanes.ts';
import type { Traffic } from './traffic.ts';
import { VT } from './types.ts';

/** Cars per metre of lane, by street class id (lanes.ts): a car and the gap before it take a good seven metres, so a tenth is a street that is full. */ export const DENSE = [0, 0.003, 0.034, 0.1, 0.13, 0.132, 0.078] as const; /** Metres of lane that one car takes at least. */ export const TIGHT = 7.4;
/** One car in so many has an angry driver (temper.ts), and so many mishaps next to an ordinary rush hour (jams.ts). */ export const FURIOUS = 30, MISHAPS = 6;
/** Drivers more careful than this leave the junction free as they should, and more careful than that at least the crosswalk behind it. */ const POLITE = 0.88, FAIR = 0.35;
/** Seconds after which those who cross are left a gap, and after which somebody no longer waits for room in a side street. */ const LONG = 70, ENOUGH = 22;
/** How much longer than usual somebody waits before they push past whoever is in their way (see Traffic.conflicts). */ export const KNOT = 5;

/** How fast it goes on the expressway at a place and a moment, m/s: waves of stop and go run back through the column, against the way everybody drives. `at` = metres in that direction. */
export const creep = (at: number, clock: number): number => Math.max(0.3, 4.4 + 3.6 * Math.sin(at / 38 + clock / 8) + 1.5 * Math.sin(at / 17 + clock / 3.7));

/** A stretch of a lane that lies across the lanes of another street although there is no junction, and where on those lanes that is. */ interface Zone { from: number; to: number; across: { el: number; from: number; to: number }[] }
/** Metres between two such stretches in which nobody finds room. */ const APART = 9;

/** "King Street West" and "King Street East" are one street. */
const trunk = (n: string): string => n.replace(/ (East|West|North|South)$/, '');

export class Gridlock {
  /** By number of the connector: 1 where whoever drives straight on may stand in the junction. */ readonly bars: Uint8Array;
  /** By lane, see `clear`. */ readonly zones: ReadonlyMap<number, Zone[]>;
  constructor(private readonly net: Net, private readonly tr: Traffic) {
    const n = net, E = n.streets.edges, street = (c: number): string => { const e = E[n.edge[n.from[c]!]!]!; return trunk(e.name) || `${n.edge[n.from[c]!]}`; }, rank = new Map<string, number>(); this.bars = new Uint8Array(n.n);
    for (const e of E) if (e.name) rank.set(trunk(e.name), Math.max(rank.get(trunk(e.name)) ?? 0, CLASS_ID[e.cls] + (e.fwd + e.back) / 10)); const above = (a: string, b: string): boolean => { const p = rank.get(a) ?? 0, q = rank.get(b) ?? 0; return p === q ? a < b : p > q; };
    for (let c = 0; c < n.n; c++) { if (n.kind[c] !== CONN || n.turn[c] !== TURN.Straight || n.rule[n.from[c]!] === RULE.Stop || n.rule[n.from[c]!] === RULE.AllWay || n.rule[n.from[c]!] === RULE.Yield) continue; const me = street(c); let ok = true; for (let k = n.cfS[c]!; k < n.cfS[c + 1]! && ok; k++) if (n.cfK[k] === CF.Cross) { const o = street(n.cfO[k]!); ok = o === me || above(me, o); } this.bars[c] = +ok; }
    this.zones = this.lieAcross();
  }
  /**
   * In a few places one street passes under another. The city is level, so there they lie across each other and no junction knows of it. As a rule nobody notices, but in gridlock they would
   * stand in each other: so nobody drives onto such a place who has no room behind it, or while somebody from the other street is on it. Where v, front at s, waits for that; or INF. `free` =
   * metres to whoever is ahead.
   */
  clear(v: number, el: number, s: number, free: number): number {
    const l = this.zones.get(el); if (!l) return Infinity; const tr = this.tr, V = tr.vel[v]!;
    for (const q of l) { const d = q.from - s; if (d < -0.3 || d > 5 + V + (V * V) / 3) continue; if (s + free < q.to + tr.len[v]! + 0.8) return q.from - 0.5; for (const o of q.across) for (let e = tr.elRear[o.el]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!, f = tr.odo[w]! - tr.enBase[e]!; if (f > o.from && f - tr.len[w]! < o.to) return q.from - 0.5; } } return Infinity;
  }
  private lieAcross(): Map<number, Zone[]> {
    const n = this.net, E = n.streets.edges, all = new Map<number, Zone[]>(), lanes = E.map((_, e) => Array.from(n.lanesOf[e]!).filter((l) => n.kind[l] === LANE && !(n.flag[l]! & (F.Rail | F.Bike | F.Elevated)))), at = (l: number, k: number): number => n.p0[l]! + Math.min(n.pn[l]! - 1, k), STEP = 6;
    const put = (l: number, el: number, s: number, t: number, half: number): void => { let z = all.get(l); if (!z) all.set(l, (z = [])); z.push({ from: s - half, to: s + half, across: [{ el, from: t - half, to: t + half }] }); };
    const box = lanes.map((l) => { const o = [Infinity, Infinity, -Infinity, -Infinity]; for (const m of l) for (let k = 0; ; k += STEP) { const i = at(m, k), x = n.X[i]!, z = n.Z[i]!; if (x < o[0]!) o[0] = x; if (z < o[1]!) o[1] = z; if (x > o[2]!) o[2] = x; if (z > o[3]!) o[3] = z; if (k >= n.pn[m]! - 1) break; } return o; }), order = E.map((_, e) => e).filter((e) => lanes[e]!.length).sort((a, b) => box[a]![0]! - box[b]![0]!);
    for (let g = 0; g < order.length; g++) for (let h = g + 1, A = box[order[g]!]!; h < order.length; h++) {
      const a = order[g]!, b = order[h]!, B = box[b]!; if (B[0]! > A[2]!) break; if (B[1]! > A[3]! || B[3]! < A[1]!) continue; const p = E[a]!, q = E[b]!, J = n.junction; if (J[p.a] === J[q.a] || J[p.a] === J[q.b] || J[p.b] === J[q.a] || J[p.b] === J[q.b]) continue;
      for (const l of lanes[a]!) for (const m of lanes[b]!) for (let i = 0; i < n.pn[l]! - 1; i += STEP) {
        const i0 = at(l, i), i1 = at(l, i + STEP), x = n.X[i0]!, z = n.Z[i0]!, ux = n.X[i1]! - x, uz = n.Z[i1]! - z;
        for (let j = 0; j < n.pn[m]! - 1; j += STEP) {
          const j0 = at(m, j), j1 = at(m, j + STEP), dx = n.X[j0]! - x, dz = n.Z[j0]! - z; if (dx * dx + dz * dz > 900) continue; const vx = n.X[j1]! - n.X[j0]!, vz = n.Z[j1]! - n.Z[j0]!, c = ux * vz - uz * vx, h = Math.hypot(ux, uz) * Math.hypot(vx, vz), sin = Math.abs(c) / (h || 1); if (sin < 0.35) continue;
          const s = (dx * vz - dz * vx) / c, t = (dx * uz - dz * ux) / c; if (s < 0 || s >= 1 || t < 0 || t >= 1 || Math.abs(n.Y[i0]! - n.Y[j0]!) > 2) continue; const half = 0.4 + (1.2 + 1.1 * Math.sqrt(Math.max(0, 1 - sin * sin))) / sin; put(l, m, (i0 - n.p0[l]! + s * (i1 - i0)) * n.ds[l]!, (j0 - n.p0[m]! + t * (j1 - j0)) * n.ds[m]!, half); put(m, l, (j0 - n.p0[m]! + t * (j1 - j0)) * n.ds[m]!, (i0 - n.p0[l]! + s * (i1 - i0)) * n.ds[l]!, half);
        }
      }
    }
    for (const z of all.values()) { z.sort((a, b) => a.from - b.from); for (let i = z.length - 1; i > 0; i--) if (z[i]!.from - z[i - 1]!.to < APART) { z[i - 1]!.to = Math.max(z[i - 1]!.to, z[i]!.to); z[i - 1]!.across.push(...z[i]!.across); z.splice(i, 1); } } return all;
  }
  /** v has green, but there is no room for it beyond junction c: does it drive in all the same? */
  barges(v: number, c: number): boolean {
    const n = this.net, tr = this.tr; if (!this.bars[c] || tr.tram[v]! >= 0 || tr.type[v] === VT.Cyclist || tr.type[v] === VT.Bus || tr.care[v]! > POLITE || v === tr.urgent) return false;
    for (let k = n.cfS[c]!; k < n.cfS[c + 1]!; k++) { if (n.cfK[k] !== CF.Cross) continue; const f = n.from[n.cfO[k]!]!; let e = tr.elFront[f]!; while (e >= 0 && tr.el[tr.enV[e]!] !== f) e = tr.enBehind[e]!; if (e >= 0 && tr.wait[tr.enV[e]!]! > LONG) return false; } return true;
  }
  /** v stands in junction c, front at s: where it stops so that people get across behind the junction, as long as it has no room beyond the crosswalk there; or INF. `free` = metres to whoever is ahead. */
  stopShort(v: number, c: number, s: number, free: number): number {
    const n = this.net, k = n.xhS[c + 1]! - 1; if (k < n.xhS[c]! || this.tr.care[v]! < FAIR) return Infinity; const from = n.xh0[k]!; return from < n.len[c]! * 0.5 || s > from - 0.3 || s + free > n.xh1[k]! + this.tr.len[v]! + 1.5 ? Infinity : from - 0.6;
  }
  /** The street that v wants to turn into has been full for long: another way out of its lane that has room, or -1. Never the tracks of the streetcars, a dead end or a lane that is closed, and a bus stays on its streets. */
  elsewhere(v: number, E: number, c: number, room: (c: number) => boolean): number {
    const n = this.net, tr = this.tr; if (n.turn[c] === TURN.Straight || tr.wait[v]! < ENOUGH + 20 * tr.care[v]!) return -1;
    for (let k = n.outS[E]!; k < n.outS[E + 1]!; k++) { const o = n.outL[k]!, t = n.to[o]!; if (o !== c && n.kind[t] === LANE && !((n.flag[o]! | n.flag[t]!) & (F.Rail | F.Trap)) && !tr.shutAt[t] && (tr.type[v] !== VT.Bus || tr.busEdge[n.edge[t]!]) && room(o)) return o; } return -1;
  }
}
