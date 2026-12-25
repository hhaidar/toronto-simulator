/** Shared measuring tools for the headless tests. */
import type { Traffic } from '../traffic.ts';
import { CONN, F, LANE, RULE, TURN, type Net } from '../lanes.ts';
import { GREEN, RED, type Signals } from '../signals.ts';
import type { EnvState } from '../../shared/env.ts';
import { deriveEnv } from '../../shared/env.ts';

export function makeEnv(o: Partial<EnvState> = {}): EnvState {
  return deriveEnv({
    hour: 12, day: 172, season: 1, time: 0, cloud: 0.2, storm: 0, rain: 0, snow: 0, wet: 0, puddle: 0, snowCover: 0, fog: 0, wind: 3, windDir: 0, flash: 0, temperature: 20,
    sunDir: [0, 1, 0], moonDir: [0, -1, 0], moonPhase: 0.3, night: 0, ...o,
  });
}

/** Penetration depth of two oriented boxes (negative = clear), by separating axes. */
export function boxOverlap(ax: number, az: number, ay: number, al: number, aw: number, bx: number, bz: number, by: number, bl: number, bw: number): number {
  const dx = bx - ax, dz = bz - az; let depth = Infinity;
  const f = [[-Math.sin(ay), -Math.cos(ay)], [Math.cos(ay), -Math.sin(ay)], [-Math.sin(by), -Math.cos(by)], [Math.cos(by), -Math.sin(by)]] as const;
  for (const [ux, uz] of f) {
    const ra = (al / 2) * Math.abs(f[0][0] * ux + f[0][1] * uz) + (aw / 2) * Math.abs(f[1][0] * ux + f[1][1] * uz), rb = (bl / 2) * Math.abs(f[2][0] * ux + f[2][1] * uz) + (bw / 2) * Math.abs(f[3][0] * ux + f[3][1] * uz);
    depth = Math.min(depth, ra + rb - Math.abs(dx * ux + dz * uz));
  }
  return depth;
}

export class TrafficProbe {
  frames = 0; speedSum = 0; stopSum = 0; n = 0; reds = 0; crossed = 0; nan = 0; maxYawRate = 0; maxSpeed = 0; maxDecel = 0;
  overlaps = new Map<string, { t: number; depth: number; frames: number; what: string; x: number; z: number }>();
  redList: string[] = []; yawList: string[] = [];
  private lastEl: Int32Array; private lastYaw: Float32Array; private lastId: Uint32Array;
  constructor(readonly tr: Traffic, readonly net: Net, readonly sig: Signals) { this.lastEl = new Int32Array(tr.cap).fill(-1); this.lastYaw = new Float32Array(tr.cap); this.lastId = new Uint32Array(tr.cap); }
  step(dt: number, clock: number, names: readonly string[]): void {
    const { tr, net, sig } = this; this.frames++;
    for (let v = 0; v < tr.hi; v++) {
      if (!tr.alive[v]) continue;
      const x = tr.x[v]!, z = tr.z[v]!, V = tr.vel[v]!, yaw = tr.yaw[v]!;
      if (!Number.isFinite(x + z + V + yaw + tr.y[v]! + tr.pitch[v]! + tr.steer[v]!)) this.nan++;
      this.n++; this.speedSum += V; if (V < 0.3) this.stopSum++; this.maxSpeed = Math.max(this.maxSpeed, V); this.maxDecel = Math.max(this.maxDecel, -tr.acc[v]!);
      if (this.lastId[v] === tr.id[v]) {
        let d = Math.abs(yaw - this.lastYaw[v]!); if (d > Math.PI) d = Math.PI * 2 - d;
        const rate = d / dt; if (rate > this.maxYawRate) this.maxYawRate = rate;
        if (rate > 1.6 && this.yawList.length < 12) this.yawList.push(`t=${clock.toFixed(1)} ${names[tr.type[v]!]} yawrate ${rate.toFixed(2)} v=${V.toFixed(1)} at ${x.toFixed(0)},${z.toFixed(0)}`);
        const was = this.lastEl[v]!, el = tr.el[v]!;
        if (was !== el && was >= 0 && net.kind[was] === LANE && net.kind[el] === CONN && net.rule[was] === RULE.Signal) {
          this.crossed++;
          if (sig.light(net.leg[was]!) === RED && !(net.turn[el] === TURN.Right && tr.halted[v])) { this.reds++; if (this.redList.length < 12) this.redList.push(`t=${clock.toFixed(1)} ${names[tr.type[v]!]}#${tr.id[v]} v=${V.toFixed(1)} turn=${net.turn[el]} at ${x.toFixed(0)},${z.toFixed(0)}`); }
        }
      }
      this.lastEl[v] = tr.el[v]!; this.lastYaw[v] = yaw; this.lastId[v] = tr.id[v]!;
    }
    if (this.frames % 6) return;
    for (let a = 0; a < tr.hi; a++) { if (!tr.alive[a]) continue; for (let b = a + 1; b < tr.hi; b++) {
      if (!tr.alive[b]) continue;
      const r = (tr.len[a]! + tr.len[b]!) / 2 + 1; if (Math.abs(tr.x[a]! - tr.x[b]!) > r || Math.abs(tr.z[a]! - tr.z[b]!) > r || Math.abs(tr.y[a]! - tr.y[b]!) > 3) continue;
      if (tr.tram[a]! >= 0 || tr.tram[b]! >= 0) continue;
      const depth = boxOverlap(tr.x[a]!, tr.z[a]!, tr.yaw[a]!, tr.len[a]!, tr.wid[a]!, tr.x[b]!, tr.z[b]!, tr.yaw[b]!, tr.len[b]!, tr.wid[b]!);
      if (depth > 0.12) { const k = `${tr.id[a]}-${tr.id[b]}`, o = this.overlaps.get(k); if (o) { o.frames++; o.depth = Math.max(o.depth, depth); } else this.overlaps.set(k, { t: clock, depth, frames: 1, what: `${names[tr.type[a]!]}(${where(net, tr, a)}) x ${names[tr.type[b]!]}(${where(net, tr, b)})`, x: tr.x[a]!, z: tr.z[a]! }); }
    } }
  }
  report(title: string): void {
    const o = [...this.overlaps.values()].sort((a, b) => b.depth - a.depth);
    console.log(`${title}: mean ${(this.speedSum / this.n * 3.6).toFixed(1)} km/h, stopped ${(100 * this.stopSum / this.n).toFixed(0)} %, max ${(this.maxSpeed * 3.6).toFixed(0)} km/h, junction entries ${this.crossed}, on red ${this.reds}, NaN ${this.nan}, max yaw rate ${this.maxYawRate.toFixed(2)}, max decel ${this.maxDecel.toFixed(1)}, overlaps ${o.length} (deep >0.4 m: ${o.filter((q) => q.depth > 0.4).length})`);
    for (const q of o.slice(0, 14)) console.log(`   overlap ${q.depth.toFixed(2)} m for ${(q.frames / 10).toFixed(1)} s at t=${q.t.toFixed(0)} ${q.what} @ ${q.x.toFixed(0)},${q.z.toFixed(0)}`);
    for (const q of this.redList) console.log('   red', q);
    for (const q of this.yawList) console.log('   yaw', q);
  }
}
const where = (n: Net, tr: Traffic, v: number): string => { const e = tr.el[v]!; return `${n.kind[e] === CONN ? `c${'SLR'[n.turn[e]!]}` : 'lane'}${n.flag[e]! & F.Bike ? 'b' : ''} s=${(tr.odo[v]! - tr.base[v]!).toFixed(0)}/${n.len[e]!.toFixed(0)} v=${tr.vel[v]!.toFixed(1)}${tr.commit[v] ? '!' : ''}${tr.latA[v] ? '~' : ''}`; };
void GREEN;
export const WHY = ['-', 'box:conflict', 'box:body', 'light/stop', 'not first', 'no room', 'start blocked', 'conflict'];
const who = (n: Net, tr: Traffic, w: number): string => (w < 0 || !tr.alive[w] ? ' with ?' : ` with #${tr.id[w]} ${where(n, tr, w)} wait ${tr.wait[w]!.toFixed(0)} why ${WHY[tr.why[w]!]}`);
/** Everybody who has been standing for longer than `t` seconds, with the reason. */
export function stuck(tr: Traffic, net: Net, names: readonly string[], t: number): string[] {
  const out: string[] = [];
  for (let v = 0; v < tr.hi; v++) if (tr.alive[v] && tr.wait[v]! > t) {
    const e = tr.el[v]!, a = tr.enAhead[tr.vNew[v]!]!, l = net.kind[e] === CONN ? net.from[e]! : e, c = net.kind[e] === CONN ? e : tr.route[v * 4]!;
    out.push(`${names[tr.type[v]!]}#${tr.id[v]} ${tr.wait[v]!.toFixed(0)} s @ ${tr.x[v]!.toFixed(0)},${tr.z[v]!.toFixed(0)} ${net.kind[e] === CONN ? 'in box' : 'lane'} ${net.streets.edges[net.edge[l]!]!.name} s=${(tr.odo[v]! - tr.base[v]!).toFixed(1)}/${net.len[e]!.toFixed(1)} turn ${c >= 0 ? 'SLR'[net.turn[c]!] : '?'} rule ${net.rule[e]} why ${WHY[tr.why[v]!]}${tr.why[v] === 1 || tr.why[v] === 2 || tr.why[v] === 7 ? who(net, tr, tr.whom[v]!) : ''} hold in ${(tr.hold[v]! - tr.odo[v]!).toFixed(1)}${a >= 0 ? ` behind #${tr.id[tr.enV[a]!]} gap ${(tr.odo[tr.enV[a]!]! - tr.enBase[a]! - tr.len[tr.enV[a]!]! - (tr.odo[v]! - tr.base[v]!)).toFixed(1)}` : ''}${tr.want[v]! >= 0 ? ' wants lane' : ''}${tr.sideLead[v]! >= 0 ? ' sideLead' : ''}`);
  }
  return out;
}
