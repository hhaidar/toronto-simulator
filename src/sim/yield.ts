/**
 * What a siren does to everybody else. Whoever is ahead of it steers to the right of the lane and stops there, those coming the other way do the same, and
 * nobody sets off across its path. The one on call passes to the left of them, partly on the other side of the road, but only where that has been measured
 * to be free. Boxed in for a while, it lets them drive on: that opens the road as well.
 */
import { CF, CONN, F, LANE, type Net } from './lanes.ts';
import type { Ctx } from './ctx.ts';
import { RT, type Traffic } from './traffic.ts';
import { VT } from './types.ts';
import { clamp } from './util.ts';

const INF = 1e9, /** metres ahead of the siren in which one pulls over */ AHEAD = 46, /** air between it and those who stand aside */ AIR = 0.4;

export class Yield {
  /** Until when everybody drives on, because there is no way past them. */ private free = -INF; private any = false;
  /** Where the one on call has to be to get past, seen from the middle of its lane; whether it is beside somebody; whether it was out there in the last step. */ private need = 0; private level = false; private out = false; /** How far to the left it may go. */ private room = 0;
  constructor(private readonly net: Net, private readonly ctx: Ctx, private readonly tr: Traffic) { tr.heeds = (v, c) => this.heeds(v, c); }

  update(): void {
    const tr = this.tr, u = tr.urgent, n = this.net; if (u < 0) { if (this.any) this.clear(); return; }
    this.out = tr.dodge < -0.4 || tr.lateral(u, tr.odo[u]!) < -0.6; this.clear(); this.need = 0; this.level = false; this.any = true; const V = tr.vel[u]!, s = tr.odo[u]! - tr.base[u]!, hw = tr.wid[u]! / 2, now = this.ctx.clock;
    if (tr.wait[u]! > 8 && now > this.free + 12) this.free = now + 11; const drive = now < this.free;
    // along its way: the lane it is in, and those behind the next junctions
    let d = -s, E = tr.el[u]!, room = INF; if (n.kind[E] === CONN && s < tr.len[u]! + 2) { const F = n.from[E]!, b = d - n.len[F]!; this.beside(u, F, b); if (n.left[F]! < 0) this.across(u, F, b, 0); } // its tail is still next to those at the line
    for (let k = -1; k < RT && d < AHEAD; k++) {
      if (k >= 0) E = tr.route[u * RT + k]!; if (E < 0) break;
      if (n.kind[E] === LANE && !(n.flag[E]! & F.Bike)) {
        const near = d < 14 + V * 4, own = Math.max(0, n.laneW[E]! / 2 - hw - 0.05), clear = n.left[E]! < 0, wide = clear ? this.most(u, E, own) : 0;
        for (let e = tr.elRear[E]!; e >= 0; e = tr.enAhead[e]!) {
          const w = tr.enV[e]!; if (w === u || tr.enGhost[e] || tr.el[w] !== E) continue; const f = d + tr.odo[w]! - tr.enBase[e]!, r = f - tr.len[w]!; if (f < -tr.len[u]! - 3) continue; if (r > AHEAD) break;
          if (clear && !drive && this.can(w)) this.aside(w, E, r, wide > hw + AIR + tr.wid[w]! - n.laneW[E]! / 2 + 0.1 ? 2 : 0);
          if (tr.give[w] && r < 14 + V * 4) this.need = Math.min(this.need, this.past(u, w));
        }
        this.beside(u, E, d); for (let R = n.right[E]!; R >= 0; R = n.right[R]!) this.slow(R, E, d);
        if (near) room = Math.min(room, clear ? this.across(u, E, d, own) : own);
      }
      d += n.len[E]!;
    }
    tr.dodge = this.need < -0.02 ? (this.level || -this.need <= room ? this.need : -Math.min(room, 0.25)) : INF; tr.passing = this.level;
  }
  private clear(): void { const tr = this.tr; tr.give.fill(0); tr.halt.fill(INF); tr.dodge = INF; tr.passing = false; this.any = false; }

  /** Streetcars cannot, cyclists need not, and whoever is about to park, already in the junction or stands there because of a jam (jams.ts) stays as it is. */
  private can(w: number): boolean { const tr = this.tr; return tr.tram[w]! < 0 && tr.type[w] !== VT.Cyclist && !tr.moor[w] && !tr.warn[w] && tr.commit[w] === 0 && tr.dwell[w] === 0; }
  /** `stop` 2: over to the right, at walking pace until that is done or the siren is close, then stop; 1: only over and slowly; 0: that would not make room enough, so better drive on and let it follow. */
  private aside(w: number, E: number, d: number, stop = 2): void {
    const tr = this.tr, n = this.net, hw = tr.wid[w]! / 2, P = n.beside[E]!, R = n.right[E]!;
    if (!stop || (stop === 2 && R >= 0 && d > 10 && tr.vel[w]! > 2.5 && !(tr.shuts && tr.shutAt[R]!))) return; // with a lane to the right it changes over (traffic.ts, chased); only if it does not get in there does it make itself narrow
    const to = clamp(Math.min(n.laneW[E]! / 2 - hw - 0.1, P >= 0 ? n.besideGap[E]! - hw - 0.65 : INF, tr.aisle(w, E, 1)), 0, 0.8); tr.shift[w] = to;
    tr.give[w] = stop === 2 && (d < 15 || Math.abs(tr.bias[w]! - to) < 0.08) ? 2 : 1;
  }
  /** How far to the left of the middle of the lane u has to be next to w. */
  private past(u: number, w: number): number { const tr = this.tr; return tr.lateral(w, tr.odo[w]! - tr.len[w]! / 2) - tr.wid[w]! / 2 - AIR - tr.wid[u]! / 2; }
  /** Whoever is next to u in lane E, which begins d metres ahead: until its tail is past them it stays out. */
  private beside(u: number, E: number, d: number): void {
    const tr = this.tr; for (let e = tr.elRear[E]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!; if (w === u || tr.enGhost[e] || tr.el[w] !== E) continue; const f = d + tr.odo[w]! - tr.enBase[e]!; if (f < -tr.len[u]! - 0.5) continue; if (f - tr.len[w]! > 0.5) break; if (tr.lateral(w, tr.odo[w]!) - tr.lateral(u, tr.odo[u]!) < 0.9) continue; this.need = Math.min(this.need, this.past(u, w)); this.level = true; }
  }
  /** Those in a lane further right only slow down. */
  private slow(R: number, E: number, d: number): void {
    const tr = this.tr, n = this.net; for (let e = tr.elRear[R]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!; if (tr.enGhost[e] || tr.el[w] !== R) continue; const f = d + n.across(R, E, tr.odo[w]! - tr.enBase[e]!); if (f < -14) continue; if (f > 34) break; if (this.can(w)) this.aside(w, R, f, 1); }
  }
  /** How far to the left there could be room at best: over the middle of the road, if nobody comes. */
  private most(u: number, E: number, own: number): number { const tr = this.tr, n = this.net, o = n.opp[E]!; if (o < 0) return Math.max(own, Math.min(3, tr.aisle(u, E, -1))); return n.flag[E]! & F.Tram && !(n.flag[o]! & F.Tram) ? own : 3; }
  /** How far u may go over to the left where nobody else drives its way: room beside those who stand on the other half of the road. */
  private across(u: number, E: number, d: number, own: number): number {
    const tr = this.tr, n = this.net, o = n.opp[E]!; if (o < 0) return Math.max(own, Math.min(3, tr.aisle(u, E, -1)));
    const L = n.len[E]!, p = clamp(-d, 0, L), P = tr.P, at = n.len[o]! * (1 + d / Math.max(1, L)); tr.sample(E, p); const x = P[0]!, z = P[2]!; tr.sample(o, clamp(at, 0, n.len[o]!)); const gap = Math.abs((P[0]! - x) * P[4]! - (P[2]! - z) * P[3]!);
    this.room = Math.min(gap + 0.1, Math.max(own, tr.aisle(u, E, -1)));
    for (let e = tr.elRear[o]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!; if (!tr.enGhost[e] && tr.el[w] === o) this.meet(u, w, o, at - (tr.odo[w]! - tr.enBase[e]!), gap, own); }
    // and those who turn into that half of the road, or will in a moment
    for (let i = n.inS[o]!; i < n.inS[o + 1]!; i++) {
      const c = n.inL[i]!, f = n.from[c]!, q = at + n.len[c]!; for (let e = tr.elRear[c]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!; if (!tr.enGhost[e] && tr.el[w] === c) this.meet(u, w, -1, q - (tr.odo[w]! - tr.enBase[e]!), gap, own); }
      for (let e = tr.elFront[f]!; e >= 0; e = tr.enBehind[e]!) { const w = tr.enV[e]!, r = q + n.len[f]! - (tr.odo[w]! - tr.enBase[e]!); if (r > 110) break; if (tr.route[w * RT] === c && tr.el[w] === f && (tr.commit[w] || tr.vel[w]! > 1)) this.meet(u, w, -1, r, gap, own); }
    }
    return Math.max(0, this.room);
  }
  /** w comes the other way in lane o (-1: is only about to turn into it), its front q metres before that of u, the two paths `gap` apart. */
  private meet(u: number, w: number, o: number, q: number, gap: number, own: number): void {
    const tr = this.tr, V = tr.vel[u]!, vw = tr.vel[w]!, hw = tr.wid[u]! / 2, mine = Math.min(0, tr.lateral(u, tr.odo[u]!)); if (q < -tr.len[u]! - 1 - (o < 0 ? 0 : tr.len[w]!) || q > 30 + (V + vw) * 4.5) return;
    if (o >= 0 && q < AHEAD + (this.out ? 2 * (V + vw) : 0) && this.can(w)) this.aside(w, o, this.out ? 0 : Math.max(0, q));
    const side = gap + tr.lateral(w, tr.odo[w]!) - tr.wid[w]! / 2, still = vw < 0.3; if (!still || !tr.give[w]) this.room = Math.min(this.room, own); else if (q < 16 + V * 3) this.room = Math.min(this.room, side - hw - AIR);
    // u is on the other half already: both stop before they meet, each on its share of the way, unless it still gets back
    const lap = hw - mine + 0.3 - side; if (lap < 0 || q < -tr.len[u]!) return; const part = still ? 0 : vw / (V + vw), left = Math.max(0, q - 3.5);
    tr.halt[w] = Math.min(tr.halt[w]!, tr.odo[w]! + left * part); if (q > 0 && left * (1 - part) < 2 + lap / 0.36) tr.halt[u] = Math.min(tr.halt[u]!, tr.odo[u]! + left * (1 - part));
  }
  /** Is the one on call about to cross what v would drive on, connector c, or is it on the wrong half of the road that c leads to? Then v stays behind the line, green or not. */
  private heeds(v: number, c: number): boolean {
    const tr = this.tr, n = this.net, u = tr.urgent; if (u < 0 || v === u || tr.wait[u]! > 14) return false;
    const E = tr.el[u]!, on = n.kind[E] === CONN; if (this.out && (n.to[c] === n.opp[on ? n.to[E]! : E] || (on && n.to[c] === n.opp[n.from[E]!]))) return true;
    const q = on ? E : tr.route[u * RT]!; if (q < 0 || (!on && n.len[E]! - tr.odo[u]! + tr.base[u]! > 42)) return false;
    for (let k = n.cfS[q]!; k < n.cfS[q + 1]!; k++) if (n.cfO[k] === c) return n.cfK[k] !== CF.Diverge; return false;
  }
}
