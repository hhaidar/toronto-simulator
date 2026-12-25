/**
 * Two police officers on bicycles, one behind the other: a rare sight, by day and in the early evening. They ride at an easy pace along the bicycle
 * lanes, stop at the side for half a minute, look around and ride on. Nothing else ever happens. They come and go where nobody sees it.
 */
import { CONN, F, type Net } from './lanes.ts';
import type { Ctx } from './ctx.ts';
import { bikers } from './demand.ts';
import type { Flow } from './flow.ts';
import type { Traffic } from './traffic.ts';
import { VT } from './types.ts';
import { Rand, hypot } from './util.ts';

const FROM = 8, TO = 20.5, /** metres from bumper to bumper, so to speak */ BEHIND = 3.4, /** seconds without them after a pair has left */ PAUSE: [number, number] = [240, 600], INF = 1e9;

export class Patrol {
  /** Stretches of bicycle lane that are long enough. */ private readonly lanes: number[] = [];
  /** Which stretches lead into each one. */ private readonly into = new Map<number, number[]>();
  /** The one in front and the one behind, -1 for nobody. */ readonly pair = [-1, -1]; private readonly ids = [0, 0];
  private readonly rnd: Rand; private due = -1; /** when to stop next, and when to ride on */ private halt = INF; private on = INF; /** they have been near whoever is watching */ private met = false;

  constructor(private readonly net: Net, private readonly ctx: Ctx, private readonly tr: Traffic, private readonly flow: Flow, seed: number) {
    this.rnd = new Rand(seed ^ 0x9b1c); for (let l = 0; l < net.n; l++) if (net.kind[l] !== CONN && net.flag[l]! & F.Bike && !(net.flag[l]! & (F.Trap | F.Rail)) && net.len[l]! >= 45) this.lanes.push(l);
    for (let l = 0; l < net.n; l++) if (net.kind[l] !== CONN && net.flag[l]! & F.Bike) for (let k = net.outS[l]!; k < net.outS[l + 1]!; k++) { const t = net.to[net.outL[k]!]!, q = this.into.get(t); if (q) q.push(l); else this.into.set(t, [l]); }
  }

  /** Everything has been cleared: whoever was there is gone. */
  reset(): void { this.pair[0] = this.pair[1] = -1; this.met = false; this.tr.chose.clear(); this.due = this.ctx.clock + this.rnd.range(10, 240); }

  private there(k: number): boolean { const v = this.pair[k]!; return v >= 0 && this.tr.alive[v] === 1 && this.tr.id[v] === this.ids[k]; }

  update(): void {
    const c = this.ctx, tr = this.tr, now = c.clock; if (this.due < 0) this.due = now + this.rnd.range(10, 240);
    const a = this.there(0), b = this.there(1), out = c.hour >= FROM && c.hour < TO && bikers(c) > 0.3;
    if (!a && !b) { if (this.pair[0]! >= 0) { this.pair[0] = this.pair[1] = -1; this.met = false; tr.chose.clear(); this.due = now + this.rnd.range(...PAUSE); } else if (out && now > this.due && c.frame % 10 === 0) this.bring(); return; }
    // never one without the other; off duty, or too far away to be met
    const v = this.pair[a ? 0 : 1]!, x = tr.x[v]!, z = tr.z[v]!, d = hypot(x - c.cx, z - c.cz);
    if ((!a || !b || !out || d > 420) && c.frame % 15 === 0) { let seen = false; for (const k of [0, 1]) if (this.there(k)) seen ||= !c.hidden(tr.x[this.pair[k]!]!, tr.z[this.pair[k]!]!, 45, 430); if (!seen) { for (const k of [0, 1]) if (this.there(k)) this.flow.remove(this.pair[k]!); return; } }
    if (d < 45) this.met = true; if (this.met) tr.way.clear(); if (!a || !b) return;
    // whoever is held up at a light is waited for
    const w = this.pair[1]!, gap = hypot(x - tr.x[w]!, z - tr.z[w]!); tr.pace[v] = gap > 9 ? 0.2 : gap > 6.5 ? 0.32 : 0.4; this.pauses(v, d, gap, now);
  }

  /** The one in front looks for a good place, the other comes to rest behind. */
  private pauses(v: number, d: number, gap: number, now: number): void {
    const tr = this.tr, n = this.net, E = tr.el[v]!, s = tr.odo[v]! - tr.base[v]!, V = tr.vel[v]!;
    if (tr.stopAt[v]! < INF) {
      if (V > 0.05 || gap > 6) return; if (this.on === INF) this.on = now + this.rnd.range(18, 42);
      for (let e = tr.elRear[E]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!; if (w !== v && w !== this.pair[1] && tr.odo[w]! - tr.enBase[e]! < s && tr.vel[w]! < 1) this.on = Math.min(this.on, now + 2.5); } // somebody wants to get past
      if (now > this.on) { tr.stopAt[v] = INF; this.on = INF; this.halt = now + this.rnd.range(50, 130); } return;
    }
    if (n.kind[E] === CONN || (tr.shuts && !(n.flag[E]! & F.Bike)) /* on their way round works, among the cars */ || (now < this.halt - (d < 40 ? 25 : 0) && gap < 16) || V < 1.5) return; const at = s + 9 + V * 1.6; if (s < 9 || at > n.len[E]! - 12) return;
    for (let e = tr.elRear[E]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!; if (w !== v && w !== this.pair[1]) return; } tr.stopAt[v] = tr.odo[v]! + at - s; this.on = INF;
  }

  /** Metres to go from every stretch to the one that passes closest to whoever is watching: their round leads past there. */
  private lead(): void {
    const c = this.ctx, n = this.net, way = this.tr.way; way.clear(); let goal = -1, least = 110;
    for (const l of this.lanes) { if (hypot(n.cx[l]! - c.cx, n.cz[l]! - c.cz) - n.cr[l]! > least) continue; for (let i = n.p0[l]!, e = i + n.pn[l]!; i < e; i += 4) { const d = hypot(n.X[i]! - c.cx, n.Z[i]! - c.cz); if (d < least) { least = d; goal = l; } } }
    if (goal < 0) return; way.set(goal, 0); for (const todo = [goal]; todo.length; ) { const l = todo.shift()!, d = way.get(l)!; if (d > 700) continue; for (const f of this.into.get(l) ?? []) { const w = d + n.len[f]!; if (w < (way.get(f) ?? INF)) { way.set(f, w); todo.push(f); } } }
  }
  /** Both of them on an empty stretch of bicycle lane out of sight: the one from which it is the shortest way here. */
  private bring(): void {
    const c = this.ctx, tr = this.tr, n = this.net, r = this.rnd; let lane = -1, at = 0; this.lead();
    const near = this.lanes.filter((l) => { const d = hypot(n.cx[l]! - c.cx, n.cz[l]! - c.cz); return tr.elN[l] === 0 && d > 55 && d < 330; }).map((l) => [tr.way.get(l) ?? 2000 + r.range(0, 500), l] as const).sort((a, b) => a[0] - b[0]);
    for (const [, l] of near.slice(0, 60)) { const s = r.range(14, n.len[l]! - 24); let seen = false; for (const k of [s, s - BEHIND - 1.8]) { tr.sample(l, k); seen ||= !c.hidden(tr.P[0]!, tr.P[2]!, 45, 430); } if (!seen) { lane = l; at = s; break; } }
    if (lane < 0) { this.due = c.clock + 3; return; } tr.chose.clear(); const front = tr.spawn(VT.Cyclist, lane, at, 3.4, 0, -1, 0, 1); if (front < 0) return; const back = tr.spawn(VT.Cyclist, lane, at - BEHIND, 3.4, 0, -1, 0, 2); this.flow.bikes++; if (back < 0) { this.flow.remove(front); return; } this.flow.bikes++;
    this.pair[0] = front; this.pair[1] = back; this.ids[0] = tr.id[front]!; this.ids[1] = tr.id[back]!; this.met = false; this.on = INF; this.halt = c.clock + r.range(30, 90);
  }
}
