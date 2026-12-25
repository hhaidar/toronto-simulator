/** City buses calling at their stops, and the occasional emergency call. Both are ordinary vehicles in Traffic with extra manners. */
import { CONN, F, LANE, type Net } from './lanes.ts';
import type { Ctx } from './ctx.ts';
import type { Traffic } from './traffic.ts';
import { VT } from './types.ts';
import { Rand, csr, hypot } from './util.ts';

const INF = 1e9;

export class Buses {
  /** Stops per lane as front bumper positions. */ private readonly start: Int32Array; private readonly at: Float32Array;
  readonly onEdge: Uint8Array;
  private readonly rnd: Rand; private nextCall: number; private callEnds = 0; private wail = 0;

  constructor(readonly net: Net, readonly ctx: Ctx, readonly tr: Traffic, seed: number) {
    const S = net.streets, rows: number[][] = Array.from({ length: net.n }, () => []); this.onEdge = new Uint8Array(S.edges.length); this.rnd = new Rand(seed ^ 0xb05); this.nextCall = 0;
    for (const q of S.stops) {
      if (q.kind !== 'bus') continue; let best = 7.5, el = -1, s = 0;
      for (let i = 0; i < net.nLanes; i++) {
        if (net.flag[i]! & (F.Bike | F.Rail | F.Elevated | F.Trap) || net.right[i]! >= 0 || net.len[i]! < 34 || hypot(net.cx[i]! - q.x, net.cz[i]! - q.z) > net.cr[i]! + 9) continue;
        for (let k = 1; k < net.pn[i]! - 1; k++) { const o = net.p0[i]! + k, dx = net.X[o + 1]! - net.X[o - 1]!, dz = net.Z[o + 1]! - net.Z[o - 1]!, l = hypot(dx, dz) || 1, ox = q.x - net.X[o]!, oz = q.z - net.Z[o]!, side = (-ox * dz + oz * dx) / l, d = hypot(ox, oz); if (side < 0.8 || d >= best) continue; best = d; el = i; s = k * net.ds[i]!; }
      }
      if (el < 0) continue; const f = Math.min(net.len[el]! - 1.2, Math.max(14, s + 1.4)); rows[el]!.push(f); this.onEdge[net.edge[el]!] = 1;
    }
    for (const r of rows) r.sort((a, b) => a - b);
    const c = csr(rows.map((r) => r.map((_, i) => i))); this.start = c.start; this.at = Float32Array.from(rows.flat()); tr.busEdge = this.onEdge;
  }
  /** Number of stops that were matched with a lane. */ get stops(): number { return this.at.length; }

  update(dt: number): void {
    const tr = this.tr, n = this.net, c = this.ctx;
    for (let v = 0; v < tr.hi; v++) {
      if (tr.type[v] !== VT.Bus || !tr.alive[v]) continue;
      const el = tr.el[v]!, s = tr.odo[v]! - tr.base[v]!;
      if (tr.dwell[v]! > 0) {
        tr.dwell[v] = tr.dwell[v]! - dt;
        if (tr.doors[v] === 0 && tr.dwell[v]! > 1.5) { tr.doors[v] = 1; this.near(v, 'door'); } else if (tr.doors[v] === 1 && tr.dwell[v]! < 1.2) { tr.doors[v] = 0; this.near(v, 'door'); }
        if (tr.dwell[v]! <= 0) { tr.dwell[v] = 0; tr.stopAt[v] = INF; }
        continue;
      }
      if (n.kind[el] === CONN) { tr.stopAt[v] = INF; continue; }
      // next stop on this lane that has not been served yet
      let to = INF; for (let k = this.start[el]!; k < this.start[el + 1]!; k++) { const d = this.at[k]! - s; if (d > -0.4 && tr.stopIdx[v] !== k) { if (d < 70 && ((tr.id[v]! * 7 + k * 13) % 10) < 9) { to = d; if (d < 0.9 && tr.vel[v]! < 0.05) { tr.dwell[v] = this.rnd.range(8, 15); tr.stopIdx[v] = k; } } break; } }
      tr.stopAt[v] = to < INF ? tr.odo[v]! + Math.max(0, to) : INF;
    }
    this.calls(dt);
  }
  private near(v: number, kind: 'door' | 'siren'): void { const c = this.ctx; if (hypot(this.tr.x[v]! - c.x, this.tr.z[v]! - c.z) < (kind === 'siren' ? 420 : 120)) c.emit(kind, this.tr.x[v]!, this.tr.z[v]!); }

  /** Now and then a patrol car, an ambulance or a fire engine nearby gets a call: beacon, siren, and right of way as far as others grant it (yield.ts). */
  private calls(dt: number): void {
    const tr = this.tr, c = this.ctx;
    if (this.nextCall === 0) this.nextCall = c.clock + this.rnd.range(70, 240);
    const u = tr.urgent;
    if (u >= 0) {
      if ((this.wail -= dt) <= 0) { this.wail = 2.4; this.near(u, 'siren'); }
      if (c.clock > this.callEnds && !tr.passing && tr.bias[u]! > -0.6) { tr.urgent = -1; tr.pace[u] = tr.pace[u]! / 1.3; this.nextCall = c.clock + this.rnd.range(200, 420); }
      return;
    }
    if (c.clock < this.nextCall) return; this.nextCall = c.clock + 3; let pick = -1, sum = 0; // most likely one that comes this way
    for (let v = 0; v < tr.hi; v++) if (tr.alive[v] && !tr.warn[v] && (tr.type[v] === VT.Police || tr.type[v] === VT.Ambulance || tr.type[v] === VT.FireEngine)) { const d = hypot(tr.x[v]! - c.x, tr.z[v]! - c.z); if (d < 70 || d > 330 || !(this.net.kind[tr.el[v]!] === LANE)) continue; const w = (tr.type[v] === VT.FireEngine ? 2 : 1) * (Math.sin(tr.yaw[v]!) * (tr.x[v]! - c.x) + Math.cos(tr.yaw[v]!) * (tr.z[v]! - c.z) > 0.6 * d ? 5 : 1); sum += w; if (this.rnd.next() * sum < w) pick = v; }
    if (pick >= 0) { tr.urgent = pick; tr.pace[pick] = tr.pace[pick]! * 1.3; this.callEnds = c.clock + this.rnd.range(35, 60); this.wail = 0; }
  }
}
