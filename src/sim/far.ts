/**
 * Traffic beyond the streets around the camera, to the edges of the map. The detailed simulation (traffic.ts) looks after some two hundred
 * vehicles; all the others are kept here as a lane, a distance along it, a speed and an acceleration. Every lane is looked at four times a
 * second, a few lanes per frame: car-following, red lights, turns. In between the graphics chip moves the vehicles on by itself with the same
 * formula (`ahead` below, `farAt` in far.wgsl), so thousands of them cost the main thread a few hundredths of a millisecond.
 *
 * A lane belongs either to this simulation or to the detailed one. When it changes hands, everybody on it does: same place, speed, type and
 * colour. Whoever drives from a lane of the one into a lane of the other changes hands at the junction. So nobody appears or vanishes.
 */
import { CF, CONN, F, LANE, RULE, TURN, type Net } from './lanes.ts';
import { DENSE, TIGHT, creep } from './gridlock.ts';
import { AMBER, GREEN, type Signals } from './signals.ts';
import type { Ctx } from './ctx.ts';
import { RT, type Traffic } from './traffic.ts';
import { CAR_DENSITY, cars, homeward, onRoads, pickCar, taxiPlace } from './demand.ts';
import { older } from './older.ts';
import { EXOTIC, rare } from './rare.ts';
import { CAP } from './tops.ts';
import { DIMS, VT } from './types.ts';
import { Rand, clamp, hypot, looking, still } from './util.ts';

/** Seconds between two looks at a lane. */ const BEAT = 0.25;
/** Times are handed to the graphics chip in 1/1024 s, sixteen bits of them. */ export const TICK = 1024, WRAP = 64;
/** Metres from the camera within which a lane is always simulated in detail, and up to where it may be. */ const NEAR = 95, FAR = 470;
/** Gridlock begins or ends while everybody is out (surge.ts): so fast the wave runs outwards in which the streets fill up or empty, m/s, and so wide it is, metres: a lane is looked at twenty times in it. */ const WAVE = 700, SURF = 3500;
/** Streets a few hundred metres away carry this much less than those one stands in, and a jam draws so many fewer there: with all of it the lights no longer let everybody through, and the queues grow back to the camera. */ const CITY = 0.82, THIN = 0.3, CALM = 0.85;
/** Seconds that it takes to get over into the next lane; the same number stands in farplace.wgsl. */ export const SWAY = 2.4;
/** Gridlock: so many metres around the camera every street is full. */ const FULL = 800;
/** Seconds a street near the camera may stand full before those from further away stay out of it. */ const HELD = 25;
const CLS: Record<string, number> = { pedestrian: 0, service: 1, residential: 2, tertiary: 3, secondary: 4, primary: 5, motorway: 6 };
export const FLAG = { Brake: 1, Left: 2, Right: 4, /** taxi: free */ Sign: 8 } as const;
/** Slots that hold nobody. */ export const NOBODY = 0xffffffff;

/** A whole streetcar, five sections in one piece: from half a kilometre on nobody sees the joints. (The number belongs to a locomotive, which never drives on a street.) */
export const TRAM = VT.Loco; const TRAM_LEN = 30.2;
/** What the streetcars' timetable knows (trams.ts). `join`: one of ours, on piece k of line q, becomes a detailed one. */
interface Timetable { routes: readonly { x: Float32Array; z: Float32Array; n: number; rimStart: boolean; rimEnd: boolean }[]; stops: readonly Float64Array[]; spacing(q: number): number; join(q: number, k: number, s: number, v: number): boolean }

export class Far {
  readonly cap: number; /** Slots in use are below this index. */ hi = 0; count = 0;
  // --- vehicles
  readonly lane: Int32Array; /** The connector it came through and the one it will take, or -1. */ readonly prev: Int32Array; readonly conn: Int32Array;
  /** Front bumper, metres from the start of the lane, running on through the connector behind it; valid at time `t`. */ readonly s: Float64Array; readonly t: Float64Array; readonly v: Float32Array; readonly a: Float32Array;
  readonly len: Float32Array; readonly type: Uint8Array; readonly tint: Float32Array; readonly pace: Float32Array; readonly flags: Uint8Array; /** Seconds it has stood at the head of its lane. */ private readonly wait: Float32Array; /** Has the right of way through the junction. */ private readonly go: Uint8Array;
  private readonly ahead: Int32Array; readonly behind: Int32Array; private readonly free: Int32Array; private freeN: number;
  // --- lanes
  /** 0 no lane for cars, 1 ours, 2 the detailed simulation's. */ readonly owner: Uint8Array;
  readonly front: Int32Array; readonly rear: Int32Array; readonly n: Uint16Array; /** Cars that a lane carries at the busiest hour. */ readonly full: Float32Array; private readonly due: Float32Array;
  readonly lanes: Int32Array; private cursor = 0; private readonly taxis: Float32Array;
  /** Per connector: the lanes whose traffic somebody has to let pass who turns left, comes from a stop sign or up a ramp. */ private readonly giveS: Int32Array; private readonly give: Int32Array;
  /** Per connector: the others that lead into the same lane. */ private readonly mateS: Int32Array; private readonly mate: Int32Array;
  /** Junctions without lights: taken until then; who has waited longest there, for how long, and when that was found. */ private readonly busy: Float64Array; private readonly first: Int32Array; private readonly firstW: Float32Array; private readonly firstT: Float64Array;
  /** Set from outside: below 1 for a device that is to have fewer cars on the road. */ share = 1; /** Cars as a share of the busiest hour. */ level = 0; /** Up to this many metres lanes are simulated in detail: as far as the room for vehicles allows. */ reach = 260;
  /** For the graphics chip: four words per slot, see `put`. */ readonly words: Uint32Array; private readonly floats: Float32Array; /** Elements as the graphics chip numbers them. */ readonly gid: Int32Array; readonly elements: Int32Array;
  /** Slots written since the last upload. */ lo = 0; top = 0;
  /** Seconds, whole ticks. */ now = 0;
  private readonly rnd: Rand;
  /** Room for vehicles in the detailed simulation, and how many of those are bicycles. */ budget = 180; bikes = 0;
  /** Number of the next car, from which its rarer looks are drawn (rare.ts, older.ts). */ private serial = 1;
  /** Per lane: how many more cars than usual want to drive there: the tide of the day, a jam, a lane of shops. */ readonly mul: Float32Array; private readonly lean: Float32Array; /** Cars wanted on all lanes together. */ private all = 0; private sum = 0;
  /** Streetcars: their line, which piece of it the lane is, the next stop on this lane, how long they have stood there. */ private readonly line: Int16Array; private readonly piece: Int16Array; private readonly stopS: Float32Array; private readonly stood: Float32Array; private readonly rails: number[] = []; table: Timetable | null = null; private readonly nextCar: Float64Array;
  /** The lanes that the detailed simulation looks after now (flow.ts tops them up where nobody sees it). */ close: number[] = []; private nextClose: number[] = []; /** Per lane: how much of a jam's pull reaches it. */ private readonly calm: Float32Array; /** Share of the cars wanted there that are missing. */ closeLack = 0; private closeWant = 0; private closeHas = 0;
  /** Seconds that a lane near the camera has been standing full: as long as it does nobody from out here drives up to it (they wait, or go another way). */ private readonly stuck: Float32Array;
  /** Where a lane that is closed from `tr.shutAt` on is free again (works in the street, works.ts); index.ts sets it. */ dug: Float32Array | null = null;
  /** Is there room in the records for a change of lane that takes its time? (Elements have to fit into fourteen bits; on a larger map people change lanes at once.) */ readonly sways: boolean;
  /** The lane that somebody is still on the way over from, and since when. */ private readonly over: Int32Array; private readonly overT: Float64Array;
  /** Who was handed over last; per detailed vehicle the lane of ours, + 1, at the end of which it was. */ private handed = -1; private readonly gate: Int32Array;
  /** Those who have just gone over to the detailed simulation, if the city stands still or in gridlock: see CitySim.untangle, which empties the list once per picture. */ readonly arrived: number[] = []; private halt = false;
  /** Told about buses that change over. */ onBus: ((by: number) => void) | null = null;

  /** Gridlock: share of a full street that those further away get, because there is not room for everybody. */ private fit = 1; private packedNear = 0; private packedFar = 0;
  /** How far the wave has come in which it begins or ends, metres from the camera, 0 = there is none; and where it is over. */ private tide = 0; private shore = 0; /** Lanes on which nobody has to go any more: whoever drives onto one of them later belongs there. */ private readonly thinned: Uint8Array; /** The streets around the camera are still filling: for so long the detailed simulation takes over no others. */ brim = false;

  /** `many`: there may be gridlock (gridlock.ts), so there has to be room for as many as possible. */
  constructor(readonly net: Net, readonly sig: Signals, readonly ctx: Ctx, readonly tr: Traffic, seed: number, many = false) {
    tr.tail = this.tail;
    const n = net, E = n.streets.edges; this.rnd = new Rand(seed ^ 0x2fa7c1);
    this.owner = new Uint8Array(n.n); this.front = new Int32Array(n.n).fill(-1); this.rear = new Int32Array(n.n).fill(-1); this.n = new Uint16Array(n.n); this.full = new Float32Array(n.n); this.due = new Float32Array(n.n); this.mul = new Float32Array(n.n).fill(1); this.lean = new Float32Array(n.n);
    this.taxis = Float32Array.from(E, (e) => taxiPlace(e.name)); const ids: number[] = [], el: number[] = []; let sum = 0;
    for (let i = 0; i < n.n; i++) {
      if (n.kind[i] !== LANE || n.flag[i]! & (F.Trap | F.Rail | F.Bike)) continue; const e = E[n.edge[i]!]!; this.owner[i] = 1; ids.push(i); el.push(i);
      this.full[i] = CAR_DENSITY[CLS[e.cls]!]! * streetPull(e.name) * (n.flag[i]! & F.Elevated && e.fwd + e.back === 1 ? 0.5 : 1) * n.len[i]!; sum += this.full[i]!; const h = n.heading(i, n.len[i]! / 2); this.lean[i] = homeward(e.name, n.cx[i]!, n.cz[i]!, h[0], h[1]);
    }
    for (let i = 0; i < n.n; i++) if (n.kind[i] === CONN && this.owner[n.from[i]!] && this.owner[n.to[i]!] && !(n.flag[i]! & (F.Rail | F.Bike))) el.push(i);
    for (const q of n.lines) for (const e of q.el) if (!el.includes(e)) el.push(e); this.nextCar = new Float64Array(n.lines.length); // the streetcars' own tracks
    this.lanes = Int32Array.from(ids); this.elements = Int32Array.from(el); this.gid = new Int32Array(n.n).fill(-1); el.forEach((e, k) => { this.gid[e] = k; });
    const rows: number[][] = Array.from({ length: n.n }, () => []);
    for (const c of el) {
      if (n.kind[c] !== CONN) continue; const rule = n.rule[n.from[c]!]!;
      if (rule !== RULE.Signal && rule !== RULE.Free) { for (let k = n.cfS[c]!; k < n.cfS[c + 1]!; k++) { const m = n.from[n.cfO[k]!]!; if (n.cfK[k] !== CF.Diverge && this.owner[m] && n.rule[m] === RULE.Free && !rows[c]!.includes(m)) rows[c]!.push(m); } continue; } // a stop sign, a ramp: whoever has the right of way there
      if (n.turn[c] !== TURN.Left || rule !== RULE.Signal) continue; const mine = sig.endPhase[n.leg[c]!];
      for (let k = n.cfS[c]!; k < n.cfS[c + 1]!; k++) { const o = n.cfO[k]!, m = n.from[o]!; if (n.cfK[k] === CF.Diverge || !this.owner[m] || n.turn[o] === TURN.Left || n.leg[o] === n.leg[c] || sig.endPhase[n.leg[o]!] !== mine || rows[c]!.includes(m)) continue; rows[c]!.push(m); }
    }
    this.giveS = new Int32Array(n.n + 1); for (let i = 0; i < n.n; i++) this.giveS[i + 1] = this.giveS[i]! + rows[i]!.length; this.give = Int32Array.from(rows.flat());
    const into: number[][] = Array.from({ length: n.n }, () => []), mates: number[] = []; this.mateS = new Int32Array(n.n + 1); for (const c of el) if (n.kind[c] === CONN) into[n.to[c]!]!.push(c); for (let c = 0; c < n.n; c++) { if (n.kind[c] === CONN && this.gid[c]! >= 0) for (const o of into[n.to[c]!]!) if (n.from[o] !== n.from[c]) mates.push(o); this.mateS[c + 1] = mates.length; } this.mate = Int32Array.from(mates);
    this.busy = new Float64Array(n.streets.nodes.length); this.stuck = new Float32Array(n.n); this.need = new Float32Array(n.n); this.seen = new Uint32Array(n.n); this.thinned = new Uint8Array(n.n); this.gate = new Int32Array(tr.cap); this.calm = new Float32Array(n.n).fill(1); this.first = new Int32Array(this.busy.length); this.firstW = new Float32Array(this.busy.length); this.firstT = new Float64Array(this.busy.length).fill(-1e9);
    const N = (this.cap = Math.min(16384, many ? 16384 : Math.ceil(sum * 1.25) + 256, Math.ceil(sum * 4) + 256)), i32 = () => new Int32Array(N).fill(-1), f32 = () => new Float32Array(N);
    this.lane = i32(); this.prev = i32(); this.conn = i32(); this.ahead = i32(); this.behind = i32(); this.s = new Float64Array(N); this.t = new Float64Array(N); this.v = f32(); this.a = f32(); this.len = f32(); this.stopS = f32(); this.stood = f32(); this.line = new Int16Array(N).fill(-1); this.piece = new Int16Array(N); this.tint = f32(); this.pace = f32(); this.wait = f32(); this.type = new Uint8Array(N); this.flags = new Uint8Array(N); this.go = new Uint8Array(N);
    this.free = new Int32Array(N); this.freeN = N; for (let i = 0; i < N; i++) this.free[i] = N - 1 - i;
    this.words = new Uint32Array(N * 4).fill(NOBODY); this.over = new Int32Array(N).fill(-1); this.overT = new Float64Array(N); this.sways = this.elements.length < 16384; this.floats = new Float32Array(this.words.buffer);
  }

  // ------------------------------------------------------------------------------------------------ who is where

  private link(i: number, l: number): void { // from the rear forward to the first one that is further along
    const s = this.s[i]!; let front = this.rear[l]!, back = -1; while (front >= 0 && this.s[front]! <= s) { back = front; front = this.ahead[front]!; }
    this.ahead[i] = front; this.behind[i] = back; if (front >= 0) this.behind[front] = i; else this.front[l] = i; if (back >= 0) this.ahead[back] = i; else this.rear[l] = i; this.n[l] = this.n[l]! + 1; this.lane[i] = l;
  }
  private unlink(i: number): void { const l = this.lane[i]!, a = this.ahead[i]!, b = this.behind[i]!; if (a >= 0) this.behind[a] = b; else this.front[l] = b; if (b >= 0) this.ahead[b] = a; else this.rear[l] = a; this.n[l] = this.n[l]! - 1; }
  /** Somebody new, front bumper at s. */
  add(l: number, s: number, v: number, type: number, tint: number, prev = -1, conn = -2): number {
    if (!this.freeN) return -1; const i = this.free[--this.freeN]!; if (i >= this.hi) this.hi = i + 1; this.count++;
    this.s[i] = s; this.v[i] = v; this.a[i] = 0; this.t[i] = this.now; this.type[i] = type; this.len[i] = type === TRAM ? TRAM_LEN : DIMS[type]!.length; this.line[i] = -1; this.tint[i] = tint; this.pace[i] = (type === VT.Bus || type === VT.BoxTruck ? 0.86 : 0.94) + 0.12 * ((tint * 37.7) % 1); this.flags[i] = 0; this.over[i] = -1; this.wait[i] = 0; this.go[i] = 0; this.prev[i] = prev;
    this.link(i, l); this.conn[i] = conn === -2 ? this.choose(l, type) : conn; this.put(i); return i;
  }
  remove(i: number): void { if (this.line[i]! >= 0) { this.rails.splice(this.rails.indexOf(i), 1); this.line[i] = -1; } this.unlink(i); this.lane[i] = -1; this.free[this.freeN++] = i; this.count--; this.words[i * 4] = NOBODY; this.touch(i); while (this.hi > 0 && this.lane[this.hi - 1]! < 0) this.hi--; }
  private touch(i: number): void { if (i < this.lo) this.lo = i; if (i >= this.top) this.top = i + 1; }
  /** After everything written so far has been uploaded. */
  sent(): void { this.lo = this.cap; this.top = 0; }

  /** Record for the graphics chip: element under the front bumper and the one before it (sixteen bits each); metres along the former; speed and acceleration as half floats; time in ticks, type (5 bits), colour (6), flags (4). */
  private put(i: number): void {
    const l = this.lane[i]!, L = this.net.len[l]!, c = this.conn[i]!, on = this.s[i]! > L && c >= 0, e1 = on ? c : l, e0 = on ? l : this.prev[i]!, o = i * 4, W = this.words; let left = 0;
    if (this.over[i]! >= 0 && this.sways) { left = Math.ceil((SWAY - (this.t[i]! - this.overT[i]!)) / SWAY * 15); if (left <= 0 || on) { this.over[i] = -1; left = 0; } } // (on its way over from another lane: four spare bits say how much of that is left, in fifteenths)
    W[o] = (this.gid[e1]! | ((left ? this.gid[this.over[i]!]! : e0 >= 0 ? this.gid[e0]! : this.gid[e1]!) << 16) | ((left & 3) << 14) | ((left >> 2) << 30)) >>> 0; this.floats[o + 1] = on ? this.s[i]! - L : this.s[i]!; W[o + 2] = (half(this.v[i]!) | (half(this.a[i]!) << 16)) >>> 0;
    W[o + 3] = ((Math.round(this.t[i]! * TICK) & 0xffff) | (this.type[i]! << 16) | (Math.min(63, Math.floor(this.tint[i]! * 64)) << 21) | (this.flags[i]! << 27)) >>> 0; this.touch(i);
  }

  // ------------------------------------------------------------------------------------------------ driving

  want(l: number): number { const n = this.net; return Math.min((this.ctx.grid ? n.len[l]! * DENSE[CLS[n.streets.edges[n.edge[l]!]!.cls]!]! : this.full[l]!) * this.level * this.mul[l]!, n.len[l]! / (this.ctx.grid ? TIGHT : 8)); }
  /** How many a lane near the camera may hold before those whom nobody sees take another street: more of them where a jam is meant to be. */
  most(l: number): number { const p = 1 + (this.tr.press[l]! - 1) * this.calm[l]!; return Math.min((this.want(l) * p) / (1 + 0.3 * (p - 1)), this.net.len[l]! / (this.ctx.grid ? TIGHT : 8)); }
  /** Is a lane near the camera so full of cars that stand that nobody should be sent there? */
  standing(l: number): boolean { const tr = this.tr; let still = 0; for (let e = tr.elRear[l]!; e >= 0; e = tr.enAhead[e]!) if (tr.vel[tr.enV[e]!]! < 0.5) still++; return still > 0 && still * 7.5 > this.net.len[l]! * (tr.press[l]! > 1.5 ? 0.85 : 0.55); }
  /** Is a lane of ours full to the end? */ private packed(l: number): boolean { return this.n[l]! > 2 && this.n[l]! * 7.5 > this.net.len[l]! * 0.8; }
  private choose(l: number, type: number): number {
    const n = this.net, r = this.rnd; let sum = 0, pick = -1;
    for (let k = n.outS[l]!; k < n.outS[l + 1]!; k++) {
      const c = n.outL[k]!, t = n.to[c]!; if (this.gid[c]! < 0 || !this.owner[t]) continue; /* (tracks of their own and loops: nobody would drive a car on from there) */ const turn = n.turn[c]!, lack = clamp((this.want(t) + 0.6) / (this.load(t) + 0.6), 0.15, 3), e = n.edge[t]!, big = type === VT.Bus ? (this.tr.busEdge[e] ? (turn === TURN.Straight ? 40 : 4) : 0.02) : this.tr.side.pull(e, type) * (turn === TURN.Left && n.flag[l]! & F.Tram && n.rule[l] === RULE.Signal && this.ctx.peak ? 0.2 : 1), w = (turn === TURN.Straight ? 1 : turn === TURN.Right ? 0.26 : 0.18) * (0.12 + this.full[t]! / n.len[t]! * 40) * lack * big * ((this.owner[t] === 2 ? this.stuck[t]! > (this.ctx.grid ? 1e9 : HELD) : this.packed(t)) ? 0.05 : 1) + 1e-6;
      sum += w; if (r.next() * sum < w) pick = c;
    }
    return pick;
  }
  /** Everybody on a lane, whoever looks after it. */ private load(l: number): number { return this.owner[l] === 2 ? this.tr.elN[l]! : this.n[l]!; }
  /** Rear bumper and speed of the last one on lane l, of either simulation, in `R`; false if it is empty. */ private readonly R = [0, 0];
  private last(l: number): boolean {
    const tr = this.tr, i = this.rear[l]!; let at = 1e9, v = 0;
    if (i >= 0) { const d = this.now - this.t[i]!, a = this.a[i]!, w = this.v[i]!, stop = a < 0 && w + a * d < 0; at = this.s[i]! + (stop ? (w * w) / (-2 * a) : (w + (a * d) / 2) * d) - this.len[i]!; v = stop ? 0 : w + a * d; }
    const e = tr.elRear[l]!; if (e >= 0) { const w = tr.enV[e]!, b = tr.odo[w]! - tr.enBase[e]! - tr.len[w]!; if (b < at) { at = b; v = tr.vel[w]!; } }
    this.R[0] = at; this.R[1] = v; return at < 1e9;
  }
  /** The last one of ours on a lane, for those of the detailed simulation who want to drive into it. */
  private readonly tail = (l: number): readonly number[] | null => this.owner[l] === 1 && this.rear[l]! >= 0 && this.last(l) ? this.R : null;
  /** Is anybody coming towards a left turn who has the right of way? */
  private oncoming(c: number, secs = 5): boolean {
    const n = this.net, tr = this.tr; for (let k = this.giveS[c]!; k < this.giveS[c + 1]!; k++) {
      const m = this.give[k]!, L = n.len[m]!; let i = this.front[m]!, q = 0; for (; i >= 0 && q < 3; i = this.behind[i]!, q++) { const o = this.conn[i]!; if (o >= 0 && n.turn[o] === TURN.Left && n.rule[m] === RULE.Signal) continue; const d = L - this.s[i]!; if (d < -14) continue; if (d < 0 || d / Math.max(this.v[i]!, this.a[i]! > 0.3 ? 5 : 0.1) < secs) return true; }
      let e = tr.elFront[m]!; for (q = 0; e >= 0 && q < 3; e = tr.enBehind[e]!, q++) { const w = tr.enV[e]!, d = L - (tr.odo[w]! - tr.enBase[e]!); if (d < 0 || d / Math.max(tr.vel[w]!, 0.1) < secs) return true; }
    }
    return false;
  }
  /** Gridlock: is there room on lane t for one more, next to everybody who is on their way there across the junction? */
  private fitsIn(t: number, len: number): boolean {
    const n = this.net; let free = Math.min(this.last(t) ? this.R[0]! : 1e9, Math.max(n.len[t]!, len + 3)); for (let k = n.inS[t]!; k < n.inS[t + 1]!; k++) { const c = n.inL[k]!, l = n.from[c]!; if (l >= 0) for (let i = this.front[l]!; i >= 0 && (this.s[i]! > n.len[l]! || this.go[i]); i = this.behind[i]!) if (this.conn[i] === c) free -= this.len[i]! + 2; } return free > len + 2;
  }
  /** May the first in line go on past the stop line, `d` metres ahead? */
  private clear(i: number, l: number, c: number, d: number, dt: number): boolean {
    const n = this.net, v = this.v[i]!, rule = n.rule[l]!, J = n.node[l]!;
    if (this.go[i]) return true; if (this.owner[n.to[c]!] === 2 && this.stuck[n.to[c]!]! > (this.ctx.grid ? 1e9 : HELD)) { if (d < 4 && this.wait[i]! > 5) { const o = this.choose(l, this.type[i]!); if (o >= 0) this.conn[i] = o; } return d > 12; }
    if (rule === RULE.Signal) {
      const g = this.sig.light(n.leg[l]!); if (g !== GREEN && !(g === AMBER && (v * v) / (2 * Math.max(d, 0.1)) > 3.2)) { if (g !== AMBER || n.turn[c] !== TURN.Left || d > 4 || this.wait[i]! < 3) return false; } // who has waited in the junction for a gap leaves it on amber
      else if (g === GREEN && n.turn[c] === TURN.Left && this.giveS[c + 1]! > this.giveS[c]! && !this.sig.arrow(n.leg[l]!) && this.oncoming(c)) return false;
      if (d > 12) return true;
    } else if (rule !== RULE.Free) {
      if (rule !== RULE.Yield && (v > 0.6 || d > 2.6 || this.wait[i]! < 0.8)) return false; if (d > 14) return true; if (J >= 0 && rule !== RULE.Yield) { const w = this.wait[i]!, k = this.first[J]!; if (k !== i && this.firstT[J]! > this.now - 0.6 && this.firstW[J]! > w) return false; this.first[J] = i; this.firstW[J] = w; this.firstT[J] = this.now; if (this.busy[J]! > this.now) return false; } if (this.giveS[c + 1]! > this.giveS[c]! && this.oncoming(c, rule === RULE.Yield ? 2.2 : 4 - 0.02 * Math.min(100, this.wait[i]!))) return false;
    } else return true;
    if (d > 6 + v) return true; const t = n.to[c]!; if (this.ctx.grid && !this.fitsIn(t, this.len[i]!)) return false; if (this.last(t) && this.R[0]! < this.len[i]! + 2.5 && this.R[1]! < 2.5) return false; // nobody stops in the middle of a junction
    if (d < 1 + v * BEAT * 1.5) { this.go[i] = 1; if (rule !== RULE.Signal && rule !== RULE.Yield && J >= 0) this.busy[J] = this.now + (n.len[c]! + 7) / 5.5; } void dt; return true;
  }

  /** Move somebody on to this moment, by the formula that the graphics chip uses as well. */
  private step(i: number): void {
    const dt = this.now - this.t[i]!, v = this.v[i]!, a = this.a[i]!; this.t[i] = this.now;
    if (a < 0 && v + a * dt < 0) { this.s[i] = this.s[i]! + (v * v) / (-2 * a); this.v[i] = this.a[i] = 0; } else { this.s[i] = this.s[i]! + (v + (a * dt) / 2) * dt; this.v[i] = v + a * dt; }
  }
  /** Everybody on a lane: where they are now, and what they do until the next look. */
  private visit(l: number): void {
    const n = this.net, L = n.len[l]!, T = this.now, slick = this.ctx.slick, o = n.p0[l]!, m = n.pn[l]!, ds = n.ds[l]!, V = n.V, q = this.barrels(l); let lead = -1, next = -1;
    for (let i = this.front[l]!; i >= 0; i = next) {
      next = this.behind[i]!; if (this.line[i]! >= 0) { lead = i; continue; } const dt = T - this.t[i]!; this.step(i); let s = this.s[i]!, c = this.conn[i]!;
      if (s > L) {
        if (c < 0) { this.remove(i); continue; } const to = n.to[c]!, C = n.len[c]!;
        if (!this.owner[to]) { this.remove(i); continue; } if (this.owner[to] === 2) { this.hand(i, c, s - L); continue; } // (whoever was in the junction already when the street behind it became one of the others')
        if (s > L + C) { this.unlink(i); this.prev[i] = c; this.s[i] = s = s - L - C; this.go[i] = 0; this.wait[i] = 0; this.link(i, to); c = this.conn[i] = this.choose(to, this.type[i]!); this.drive(i, to, -1, slick, n.p0[to]!, n.pn[to]!, n.ds[to]!, V, dt); this.put(i); continue; }
      }
      if (this.wait[i]! > (c < 0 ? 5 : 170) && this.unseen(l, s)) { this.remove(i); continue; } // the end of a cul-de-sac, or a knot
      if (lead >= 0 && s > this.s[lead]! + 0.5 && this.conn[lead] === c) { this.unlink(i); this.link(i, l); lead = this.ahead[i]!; } // (whoever has got past somebody for once is ahead from now on, or both would wait for each other)
      if (q && s < q && this.getOver(i, l, q)) continue;
      // the first at the line, with a street of the detailed simulation behind the junction: from here on it decides, with everybody who walks across and whoever comes the other way
      if (c >= 0 && s <= L && L - s < 5 + 1.7 * this.v[i]! && L > 12 && this.owner[n.to[c]!] === 2 && (lead < 0 || this.s[lead]! > L) && this.stuck[n.to[c]!]! <= (this.ctx.grid ? 1e9 : HELD) && this.room4(l, s, this.len[i]!)) { this.handAt(i, l, s, c); continue; }
      this.drive(i, l, lead, slick, o, m, ds, V, dt); this.put(i); lead = i;
    }
  }
  // ------------------------------------------------------------------------------------------------ streetcars

  /** One more on piece k of line q, front bumper s metres along it. */
  /** Those out here have no numbers: of that make and paint the one that is closest to a place goes, if there is one within r. Somebody else has it now (app/backstage.ts). */
  withdraw(type: number, tint: number, x: number, z: number, r: number): void {
    const n = this.net; let hit = -1; for (let i = 0; i < this.hi; i++) { const l = this.lane[i]!; if (l < 0 || this.type[i] !== type || this.tint[i] !== tint || hypot(n.cx[l]! - x, n.cz[l]! - z) > n.cr[l]! + r) continue; const p = n.p0[l]! + clamp(Math.round(this.s[i]! / n.ds[l]!), 0, n.pn[l]! - 1), d = hypot(n.X[p]! - x, n.Z[p]! - z); if (d < r) { r = d; hit = i; } }
    if (hit >= 0) this.remove(hit);
  }
  /** Takes away the cars where a streetcar is about to stand, front at s. */ private vacate(e: number, s: number, room: number): void { for (let i = this.rear[e]!, up = -1; i >= 0; i = up) { up = this.ahead[i]!; if (this.line[i]! < 0 && this.s[i]! > s - TRAM_LEN - room && this.s[i]! - this.len[i]! < s + room) this.remove(i); } }
  addTram(q: number, k: number, s: number, v: number): void {
    const l = this.net.lines[q]!, e = l.el[k]!; this.vacate(e, s, 0.5); const i = this.add(e, s, v, TRAM, 0, k > 0 ? l.el[k - 1]! : -1, l.el[k + 1] ?? -1); if (i < 0) return; this.line[i] = q; this.piece[i] = k; this.rails.push(i); this.berth(i, s + 3);
  }
  /** The next stop on this lane that is not behind `from`. */
  private berth(i: number, from: number): void {
    const q = this.line[i]!, k = this.piece[i]!, l = this.net.lines[q]!, a = l.at[k]!, b = l.at[k + 1]!, L = this.net.len[l.el[k]!]!; this.stopS[i] = 1e9; this.stood[i] = 0;
    for (const at of this.table!.stops[q]!) { const s = ((at - a) / Math.max(1, b - a)) * L; if (s >= from && s <= L) { this.stopS[i] = s; return; } }
  }
  private tram(i: number): void {
    const n = this.net, dt = this.now - this.t[i]!, q = this.line[i]!, l = n.lines[q]!, r = this.table!.routes[q]!; this.step(i); let e = this.lane[i]!, s = this.s[i]!, c = this.conn[i]!, k = this.piece[i]!; const L = n.len[e]!;
    if (l.at[k]! + (Math.min(s, L) / L) * (l.at[k + 1]! - l.at[k]!) > r.n - (r.rimEnd ? 6 : 72) || (s > L && c < 0)) { this.remove(i); return; }
    if (s > L) { const C = n.len[c]!; if (s > L + C) { k += 2; if (l.again && k >= l.again[0]) k -= l.again[0] - l.again[1]; const to = l.el[k]; if (to === undefined) { this.remove(i); return; } this.unlink(i); this.prev[i] = c; this.piece[i] = k; this.s[i] = s = s - L - C; this.go[i] = 0; this.wait[i] = 0; this.link(i, to); e = to; this.conn[i] = c = l.el[k + 1] ?? -1; this.berth(i, 0); } }
    const p = n.p0[e]! + clamp(Math.round(s / n.ds[e]!), 0, n.pn[e]! - 1), d = hypot(n.X[p]! - this.ctx.cx, n.Z[p]! - this.ctx.cz); if (d < 530 && s <= n.len[e]! && (s > TRAM_LEN + 1 || d < 450) && this.table!.join(q, k, s, this.v[i]!)) { this.remove(i); return; } if (d < 300 && this.unseen(e, s)) { this.remove(i); return; }
    if (this.stopS[i]! - s < 1.2 && this.v[i]! < 0.2 && (this.stood[i] = this.stood[i]! + dt) > 17) this.berth(i, s + 5);
    this.drive(i, e, this.ahead[i]!, this.ctx.slick, n.p0[e]!, n.pn[e]!, n.ds[e]!, n.V, dt); this.put(i);
  }
  /** Is there a streetcar within `d` metres of this place that goes the same way? */
  private tramNear(e: number, s: number, d: number): boolean {
    const n = this.net, p = n.p0[e]! + clamp(Math.round(s / n.ds[e]!), 0, n.pn[e]! - 1), h = n.heading(e, s), x = n.X[p]!, z = n.Z[p]!; for (const i of this.rails) { const l = this.lane[i]!, q = n.p0[l]! + clamp(Math.round(this.s[i]! / n.ds[l]!), 0, n.pn[l]! - 1); if (hypot(n.X[q]! - x, n.Z[q]! - z) < d) { const g = n.heading(l, Math.min(this.s[i]!, n.len[l]!)); if (g[0] * h[0] + g[1] * h[1] > 0.6) return true; } }
    const tr = this.tr; for (let v = 0; v < tr.hi; v++) if (tr.alive[v] && tr.tram[v]! >= 0 && hypot(tr.x[v]! - x, tr.z[v]! - z) < d && -Math.sin(tr.yaw[v]!) * h[0] - Math.cos(tr.yaw[v]!) * h[1] > 0.6) return true; return false;
  }
  /** Puts one at `at` metres along line q if there is room. */
  private startTram(q: number, at: number, room: number): void {
    const n = this.net, l = n.lines[q]!; let k = 0; while (k < l.el.length - 1 && l.at[k + 1]! <= at) k++; if (k >= l.el.length) return; if (n.kind[l.el[k]!] === CONN) { k++; if (k >= l.el.length) return; at = l.at[k]!; } const e = l.el[k]!, L = n.len[e]!, s = clamp(((at - l.at[k]!) / Math.max(1, l.at[k + 1]! - l.at[k]!)) * L, Math.min(L - 1, TRAM_LEN + 1), L - 1); if (this.tramNear(e, s, room)) return;
    this.vacate(e, s, 3); this.addTram(q, k, s, 5);
  }
  /** All of them anew, spread along their lines as the hour has it. */
  private fillTrams(): void {
    const T = this.table; if (!T) return; while (this.rails.length) this.remove(this.rails[0]!); T.routes.forEach((r, q) => { const l = this.net.lines[q]; if (!l?.el.length) return; const D = T.spacing(q), [from, to] = l.again ? [l.at[l.again[1]]!, l.at[l.again[0]]!] : [r.rimStart ? 5 : 75, r.n - (r.rimEnd ? 40 : 110)]; for (let at = from + this.rnd.next() * D; at < to; at += D * this.rnd.range(0.85, 1.15)) this.startTram(q, at, 90); this.nextCar[q] = this.now + (this.rnd.next() * D) / 5; });
  }
  private runTrams(halt = false): void {
    const T = this.table; if (!T) return; for (let j = this.rails.length - 1; j >= 0; j--) { const i = this.rails[j]!; if (i !== undefined && (halt ? (j + this.trial) % 15 === 0 : this.now - this.t[i]! >= BEAT)) this.tram(i); }
    const q = this.trial++ % T.routes.length; if (halt) return; const l = this.net.lines[q]!; if (this.now > this.nextCar[q]! && l.el.length) { const D = T.spacing(q); this.nextCar[q] = this.now + (D / 5) * this.rnd.range(0.8, 1.2);
      // a line that goes round only gets one where some are missing, anywhere
      if (l.again) { const lo = l.at[l.again[1]]!, all = l.at[l.again[0]]! - lo, at = lo + this.rnd.next() * all, r = T.routes[q]!; let has = 0; for (const i of this.rails) if (this.line[i] === q) has++; for (let v = 0; v < this.tr.hi; v++) if (this.tr.alive[v] && this.tr.tram[v] === q) has++; if (has < (all / D) * 0.8 && hypot(r.x[Math.floor(at)]! - this.ctx.cx, r.z[Math.floor(at)]! - this.ctx.cz) > 620) this.startTram(q, at, 60); return; }
      const p = this.net.p0[l.el[0]!]!; if (hypot(this.net.X[p]! - this.ctx.cx, this.net.Z[p]! - this.ctx.cz) > 620) this.startTram(q, T.routes[q]!.rimStart ? 5 : 75, 60); }
  }
  private trial = 0;

  /** Which way a lane runs along x. */ private hx(l: number): number { const n = this.net, o = n.p0[l]!; return Math.sign(n.X[o + n.pn[l]! - 1]! - n.X[o]!) || 1; }
  private drive(i: number, l: number, lead: number, slick: number, o: number, m: number, ds: number, V: Float32Array, dt: number): void {
    const n = this.net, s = this.s[i]!, v = this.v[i]!, L = n.len[l]!, c = this.conn[i]!, in_ = s > L && c >= 0, d = L - s; let vmax: number, gap = 1e9, u = 0, flags = 0, halt = 1e9;
    if (in_) { const k = Math.min(n.pn[c]! - 1, Math.max(0, Math.round((s - L) / n.ds[c]!))); vmax = V[n.p0[c]! + k]!; } else vmax = V[o + Math.min(m - 1, Math.max(0, Math.round(s / ds)))]!;
    vmax = Math.max(1.5, Math.min(Math.min(vmax, n.limit[in_ ? n.to[c]! : l]! * 1.12) * this.pace[i]!, CAP[this.type[i]!]!) * (1 - 0.3 * slick)); if (this.ctx.grid && n.limit[l]! > 15) vmax = Math.min(vmax, creep(s + n.cx[l]! * this.hx(l) - L / 2, this.now + 7 * n.idx[l]!)); if (this.tr.hush < vmax && this.line[i]! < 0) vmax = Math.max(1.5, this.tr.hush); const big = this.len[i]! > 7, amax = (big ? 1.05 : 1.75) * (1 - 0.45 * slick), s0 = 2.1;
    if (lead >= 0) { const w = this.s[lead]!; if (!(w - this.len[lead]! > L + 1 && this.conn[lead] !== c)) { gap = w - this.len[lead]! - s; u = this.v[lead]!; } } // (one that has turned off is no longer in the way)
    if (this.tr.elN[l]! && !in_) for (let e = this.tr.elRear[l]!; e >= 0; e = this.tr.enAhead[e]!) { const w = this.tr.enV[e]!, g = this.tr.odo[w]! - this.tr.enBase[e]! - s; if (g < 0) continue; const h = g - this.tr.len[w]!; if (h < gap) { gap = h; u = this.tr.vel[w]!; } break; } // streetcars
    if (!in_ && this.dug) { const q = this.barrels(l), h = q - 1.5 - s; if (q && h > -1 && h < 90) { halt = Math.max(0.02, h); if (h + s0 < gap) { gap = Math.max(0.2, h + s0); u = 0; } } }
    if (this.line[i]! >= 0 && !in_ && this.stopS[i]! >= s - 1) { const h = Math.max(0.02, this.stopS[i]! - s); if (h < 90) { halt = h; if (h + s0 - 0.7 < gap) { gap = Math.max(0.2, h + s0 - 0.7); u = 0; } } }
    if (lead < 0 || this.s[lead]! > L) { // the first in front of the line
      if (c >= 0) {
        if (!in_ && !this.clear(i, l, c, d, dt)) { halt = Math.min(halt, Math.max(0.02, d - 0.3)); if (d + s0 - 0.7 < gap) { gap = Math.max(0.2, d + s0 - 0.7); u = 0; } }
        else if (d < 90 && this.last(n.to[c]!)) { const g = d + n.len[c]! + this.R[0]!; if (g < gap) { gap = g; u = this.R[1]!; } }
      } else if (!(n.flag[l]! & F.Exit) && d + s0 < gap) { gap = d + s0 - 0.5; u = 0; }
    }
    let a = v > vmax ? Math.max(-2.2, (vmax - v) * 0.9) : amax * (1 - (v / vmax) ** 4);
    if (gap < 120) { const want = s0 + Math.max(0, v * (1.25 + 0.7 * slick) + (v * (v - u)) / (2 * Math.sqrt(amax * 2.1))), q = want / Math.max(gap, 0.3), b = amax * (1 - q * q); a = v > vmax ? Math.min(a, b) : a - amax * q * q; }
    if (c >= 0 && d < 70 && (lead < 0 || this.s[lead]! > L)) for (let k = this.mateS[c]!; k < this.mateS[c + 1]!; k++) { // two lanes become one: whoever is ahead by a nose goes first, the other falls in behind
      const e = this.mate[k]!, m2 = n.from[e]!; let w = this.front[m2]!; for (let q = 0; w >= 0 && q < 3; q++, w = this.behind[w]!) { if (this.conn[w] !== e || (this.s[w]! <= n.len[m2]! && !this.go[w] && n.rule[m2] !== RULE.Free && (n.rule[m2] !== RULE.Signal || this.v[w]! < 0.3 || this.sig.light(n.leg[m2]!) !== GREEN))) continue; const mine = d + n.len[c]!, his = n.len[m2]! + n.len[e]! - this.s[w]! - this.v[w]! * (this.now - this.t[w]!); if (his > mine || (his === mine && w > i)) continue; const g = Math.max(mine - his - this.len[w]!, 0.8), want = s0 + Math.max(0, v * 1.25 + (v * (v - this.v[w]!)) / (2 * Math.sqrt(amax * 2.1))), z = want / g; a = Math.min(a, Math.max(-3, amax * (1 - z * z))); }
    }
    if (halt < 40) a = Math.min(a, halt < 0.4 && v < 0.6 ? -v / BEAT : (v * v) / (2 * halt) > 1.6 ? -(v * v) / (2 * halt) : a); if (v < 0.02 && a <= 0) a = this.v[i] = 0; a = clamp(a, -8.5, amax); this.a[i] = a; this.wait[i] = v < 0.5 ? this.wait[i]! + dt : v > 3 ? 0 : this.wait[i]!;
    if (a < -0.55 || v < 0.3) flags |= FLAG.Brake; if (c >= 0 && (d < 42 || in_)) { const t = n.turn[c]!; if (t === TURN.Left) flags |= FLAG.Left; else if (t === TURN.Right) flags |= FLAG.Right; } if (this.type[i] === VT.Taxi && this.tint[i]! < 0.4) flags |= FLAG.Sign; if (this.over[i]! >= 0) flags = (flags & ~(FLAG.Left | FLAG.Right)) | (n.right[l] === this.over[i] ? FLAG.Left : FLAG.Right); this.flags[i] = flags;
  }

  // ------------------------------------------------------------------------------------------------ works in the street

  /** Metres along lane l at which it is dug up, 0 if it is not. (Somebody who only stands there for a while belongs to the detailed simulation, see `away`.) */
  private barrels(l: number): number { const at = this.tr.shutAt[l]!; return at > 0 && this.dug !== null && this.dug[l]! > at ? at : 0; }
  /** May somebody be put on lane l with the front bumper at s? */
  private open(l: number, s: number): boolean { const q = this.barrels(l); return !q || s < q - 12 || s > this.dug![l]! + 9; }
  /** Before the barrels one gets over into the lane beside it, sooner or later, as soon as there is a gap. */
  private getOver(i: number, l: number, q: number): boolean {
    const n = this.net, s = this.s[i]!, left = q - s; if (left < 4 || left > 30 + 80 * this.pace[i]! * ((this.tint[i]! * 7.3) % 1) || s < 6) return false;
    for (const m of [n.left[l]!, n.right[l]!]) { if (m < 0 || this.owner[m] !== 1 || this.barrels(m) || n.flag[m]! & F.Bike) continue; const at = (s * n.len[m]!) / n.len[l]!; if (!this.room(m, at)) continue; this.unlink(i); this.s[i] = at; this.prev[i] = -1; this.go[i] = 0; this.link(i, m); this.conn[i] = this.choose(m, this.type[i]!); this.over[i] = l; this.overT[i] = this.t[i]!; this.put(i); return true; }
    return false;
  }

  // ------------------------------------------------------------------------------------------------ changing hands

  private unseen(l: number, s: number): boolean { const n = this.net, k = n.p0[l]! + clamp(Math.round(s / n.ds[l]!), 0, n.pn[l]! - 1); return this.ctx.hidden(n.X[k]!, n.Z[k]!, 60, 1500); }
  /** One of ours goes over to the detailed simulation, front bumper at s of element e. */
  private hand(i: number, e: number, s: number): boolean {
    const tr = this.tr; let type = this.type[i]!; if (EXOTIC.has(type) || type === VT.Fastback) for (let w = 0; w < tr.hi; w++) if (tr.alive[w] && tr.type[w] === type) { type = type === VT.Fastback ? VT.Crossover : VT.Sedan; break; } // never two of the rare ones close together
    const tint = this.tint[i]!, v = this.v[i]!, w = tr.spawn(type, e, s, v); this.remove(i); if (w < 0) return false; this.handed = w; if (this.halt || this.ctx.grid) this.arrived.push(w); this.gate[w] = 0; tr.came[w] = 1; tr.tint[w] = tint; tr.lampAt[w] = (((Math.floor(tint * 64) + 0.5) / 64) * 7.31) % 1; if (type === VT.Taxi) tr.hired[w] = tint < 0.4 ? 0 : tr.hired[w] || 1; if (type === VT.Bus) this.onBus?.(1); return true;
  }
  /** Nobody of the others (streetcars, mostly) is where somebody is to be put on lane l. */
  private room4(l: number, s: number, len: number): boolean { const tr = this.tr; for (let e = tr.elRear[l]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!, f = tr.odo[w]! - tr.enBase[e]!; if (f > s - len - 1 && f - tr.len[w]! < s + 1) return false; } return true; }
  /** The same while still on a lane of ours, on its way to connector c. */
  private handAt(i: number, l: number, s: number, c: number): void { if (!this.hand(i, l, s)) return; const tr = this.tr, w = this.handed; this.gate[w] = l + 1; tr.want[w] = -1; tr.laneT[w] = this.ctx.clock + 40; if (tr.route[w * 4] !== c) { tr.route.fill(-1, w * 4, w * 4 + 4); tr.route[w * 4] = c; tr.fillRoute(w, 1); } }
  /** One of theirs comes over to us. */
  private take(w: number, l: number, s: number, prev: number, conn: number): void { const tr = this.tr, type = tr.type[w]!, i = this.add(l, s, tr.vel[w]!, type, type === VT.Taxi ? (tr.hired[w] ? Math.max(tr.tint[w]!, 0.4) : tr.tint[w]! * 0.4) : tr.tint[w]!, prev, conn); if (i >= 0) { this.a[i] = clamp(tr.acc[w]!, -4, 2); this.put(i); } if (type === VT.Bus) this.onBus?.(-1); tr.kill(w); }
  /** Cars that somebody else still needs: streetcars, bicycles, one on an emergency call, one at the kerb or on its way there, those in a jam. */
  private bound(w: number): boolean { const tr = this.tr; return tr.tram[w]! >= 0 || tr.type[w] === VT.Cyclist || w === tr.urgent || tr.moor[w]! > 0 || tr.warn[w]! > 0; }

  /** Metres to a lane, with streets counted double that cannot be seen from here: that is how the room for detail is shared out. */
  private away(l: number): number {
    const n = this.net, c = this.ctx, tr = this.tr; let d = Math.max(0, hypot(n.cx[l]! - c.cx, n.cz[l]! - c.cz) - n.cr[l]!); if (tr.shutAt[l]! > 0 || (this.dug && tr.shuts && ((n.left[l]! >= 0 && this.barrels(n.left[l]!)) || (n.right[l]! >= 0 && this.barrels(n.right[l]!))))) return d < 600 ? 0 : d; if (tr.press[l]! > 1.05 && d < FAR) d *= 0.4; // (a jam is made by drivers who change lanes and let each other in: only the detailed ones can)
    if (d < NEAR || d > FAR || c.high >= 1) return d;
    const o = n.p0[l]!, m = n.pn[l]!; for (let k = 0; k < 3; k++) { const i = o + (((m - 1) * (k * 2 + 1)) / 6 | 0); if (c.inSight(n.X[i]!, n.Z[i]!)) return d; } return NEAR + (d - NEAR) * 2;
  }
  /** All lanes of a street in one direction change hands together, or a detailed driver would get over into a lane whose cars it does not see. */
  private *side(l: number): Generator<number> { const n = this.net; for (let m = this.kerb(l); m >= 0; m = n.left[m]!) if (this.owner[m]) yield m; }
  private kerb(l: number): number { const n = this.net; while (n.right[l]! >= 0) l = n.right[l]!; return l; }
  private settle(l: number, sudden: boolean): void {
    if (this.net.right[l]! >= 0 && this.owner[this.net.right[l]!]) { if (this.owner[l] !== this.owner[this.net.right[l]!] && this.owner[l] === 1) this.toNear(l); return; } // (whoever is nearest to the curb decides for all)
    let d = 1e9; for (const m of this.side(l)) d = Math.min(d, this.away(m)); const R = Math.max(NEAR, this.reach);
    if (this.owner[l] === 1) { if (d < R) for (const m of this.side(l)) if (this.owner[m] === 1) this.toNear(m); }
    else if (d > (sudden ? R : R * 1.12 + 25)) { for (const m of this.side(l)) if (this.held(m)) return; for (const m of this.side(l)) if (this.owner[m] === 2) this.toFar(m); }
  }
  /** Is there still somebody on lane l whom the detailed simulation needs? */
  private held(l: number): boolean { const tr = this.tr; for (let e = tr.elRear[l]!; e >= 0; e = tr.enAhead[e]!) if (!tr.enGhost[e] && tr.el[tr.enV[e]!] === l && this.bound(tr.enV[e]!) && tr.tram[tr.enV[e]!]! < 0) return true; return false; }
  private toNear(l: number): void {
    const L = this.net.len[l]!; if (this.tr.urgent >= 0 && this.tr.spared(l)) return; this.owner[l] = 2; let next = -1, rear = 1e9; for (let i = this.front[l]!; i >= 0; i = next) { next = this.behind[i]!; if (this.line[i]! >= 0) continue; this.step(i); const c = this.conn[i]!, s = this.s[i]!; if (this.ctx.grid && s <= L) { if (s > rear - 0.4) { this.remove(i); continue; } rear = s - this.len[i]!; } if (s > L && c >= 0) this.hand(i, c, s - L); else this.hand(i, l, Math.min(s, L)); }
  }
  private toFar(l: number): void {
    const tr = this.tr;
    this.owner[l] = 1; let next = -1; for (let e = tr.elRear[l]!; e >= 0; e = next) { next = tr.enAhead[e]!; const w = tr.enV[e]!; if (tr.enGhost[e] || tr.el[w] !== l || this.bound(w)) continue; const o = tr.enOlder[e]!, p = o >= 0 ? tr.enEl[o]! : -1, r = tr.route[w * 4]!; this.take(w, l, tr.odo[w]! - tr.enBase[e]!, p >= 0 && this.gid[p]! >= 0 && this.net.kind[p] === CONN ? p : -1, r >= 0 && this.net.kind[r] === CONN && this.gid[r]! >= 0 ? r : -2); }
  }

  // ------------------------------------------------------------------------------------------------ every frame

  /** Rare ones may be several on the whole map. */ private readonly lone = { nextId: 0, hi: 0, alive: new Uint8Array(1), type: new Uint8Array(1) };
  private newcomer(l: number, s: number, v: number): number {
    const n = this.net, c = this.ctx, r = this.rnd, e = n.edge[l]!; let type: number = pickCar(r.next(), c.hour, this.taxis[e]!); const id = this.serial++; if (n.len[l]! < 24 && (type === VT.BoxTruck || type === VT.FireEngine)) type = VT.Van; type = this.tr.side.kind(e, type, r.next());
    if (this.tr.busEdge[e] && n.right[l]! < 0 && r.next() < 0.05 * (c.hour > 5.5 && c.hour < 25 ? 1 : 0.2)) type = VT.Bus; if (n.flag[l]! & F.Elevated && (type === VT.Police || type === VT.Taxi) && r.next() < 0.6) type = VT.Suv;
    this.lone.nextId = id; type = rare(older(type, id), this.lone, c, n.streets.edges[e]!.name, n.cx[l]!, n.cz[l]!); return this.add(l, s, v, type, r.next());
  }
  /** Is there room on lane l for somebody whose front is at s? */
  private room(l: number, s: number): boolean { const near = this.ctx.grid ? 6.4 : 11, far = this.ctx.grid ? 1.6 : 5; for (let i = this.rear[l]!; i >= 0; i = this.ahead[i]!) { const f = this.s[i]!; if (f > s - near - this.v[i]! && f - this.len[i]! < s + far) return false; } return true; }
  /** Share of the cars wanted on the whole map that are missing; below 0 there are too many. */ private get short(): number { return 1 - (this.count - this.rails.length + this.tr.count - this.tr.trams - this.bikes) / Math.max(1, this.all); }
  /** Bring one lane closer to what the hour asks for, where nobody sees it. */
  private balance(l: number, dt: number, sudden: boolean): void {
    const n = this.net, r = this.rnd, want = this.want(l), L = n.len[l]!;
    if (n.flag[l]! & F.Entry && !sudden) { // the world begins here
      this.due[l] = Math.min(2, this.due[l]! + (want / L) * n.limit[l]! * 0.8 * dt * clamp(1 + 4 * this.short, 0, 1.4)); // (in town they drive more slowly than out here: as many come in as are missing)
      if (this.due[l]! >= 1 && this.room(l, 0)) { const gap = this.last(l) ? this.R[0]! - 3 : 1e9; if (gap > 4) { this.due[l] = this.due[l]! - 1; this.newcomer(l, 0.2, Math.min(n.limit[l]! * 0.75, Math.sqrt(this.R[1]! ** 2 + 5 * Math.min(gap, 500)))); } } return; // (no faster than one can brake gently for whoever stands there)
    }
    if (this.n[l]! > want + 2 && !sudden && r.next() < 0.12) this.aside(l);
    const lack = want - this.n[l]!; // (queues come and go with the lights: as long as there are enough on the map as a whole hardly anybody leaves a garage or drives into one)
    if (lack > 0.9 || (sudden && r.next() < lack)) { if (sudden || r.next() < 0.02 * lack * clamp(this.short * 12, 0.1, 1)) { const s = r.range(6, Math.max(7, L - 2)); if (s < L && this.room(l, s) && this.open(l, s) && (sudden || this.unseen(l, s))) this.newcomer(l, s, this.ctx.grid ? 0.5 : Math.min(n.limit[l]!, 9) * 0.7); } }
    else if (sudden ? r.next() < -lack : lack < -1.6 && r.next() < -0.012 * lack * clamp(this.short * -12, lack < -4 ? 0.3 : 0.02, 1)) { let i = this.rear[l]!; for (let k = r.int(Math.max(1, this.n[l]!)); k > 0 && this.ahead[i]! >= 0; k--) i = this.ahead[i]!; if (i >= 0 && this.line[i]! < 0 && (sudden || this.unseen(l, this.s[i]!))) this.remove(i); }
  }
  /** Gridlock: lane l anew, full from the line back, one bumper behind the other. */
  private stuff(l: number): void {
    const r = this.rnd, L = this.net.len[l]!, want = this.want(l), more = 2 * Math.max(0, L / Math.max(want, 0.1) - 6.9); for (let i = this.rear[l]!, up = -1; i >= 0; i = up) { up = this.ahead[i]!; if (this.line[i]! < 0) this.remove(i); }
    for (let s = L - 0.8 - 1.5 * r.next(), k = Math.floor(want + r.next()); k > 0 && s > 5; k--) { if (!this.open(l, s)) { s -= 6; continue; } const i = this.newcomer(l, s, 0); if (i < 0) return; if (s < this.len[i]!) { this.remove(i); return; } s -= this.len[i]! + 2 + more * r.next(); }
  }

  // ------------------------------------------------------------------------------------------------ gridlock begins or ends while everybody is out

  /** Every street wants another number from now on. In those around the camera surge.ts sees to it; out here it runs outwards as a wave. */
  turn(): void {
    const c = this.ctx, n = this.net, count = (): void => { this.packedNear = this.packedFar = this.sum = 0; for (const l of this.lanes) this.pull(l); }; this.hourly(); count(); if (c.grid) { this.fits(); count(); }
    this.packedNear = this.packedFar = 0; this.all = this.sum; this.sum = 0; this.cursor = 0; this.nextClose.length = 0; this.closeWant = this.closeHas = 0; this.stuck.fill(0);
    if (c.grid) { // as many streets in detail as there will be room for once they are full; whoever drives on the others comes over to us
      const by = this.close.filter((l) => this.owner[l] === 2).map((l) => [this.away(l), l] as const).sort((a, b) => a[0] - b[0]); let sum = 0; this.reach = NEAR;
      for (const [d, l] of by) { if ((sum += this.most(l)) > this.budget * 0.85) break; this.reach = Math.max(NEAR, d); } for (const [d, l] of by) if (d > this.reach) this.settle(l, true);
    }
    this.close.length = 0; for (const l of this.lanes) if (this.owner[l] === 2) this.close.push(l);
    this.thinned.fill(0); this.tide = 1; this.shore = 0; for (const l of this.lanes) this.shore = Math.max(this.shore, hypot(n.cx[l]! - c.cx, n.cz[l]! - c.cz) + SURF);
  }
  /** It is over, wherever it is. Was it still on its way? */ settled(): boolean { const on = this.tide > 0; this.tide = 0; return on; }
  /** The city stands still, so nobody sees how fast somebody goes: from now on everybody almost stands, and leaves room for others. */
  slow(): void { for (let i = 0; i < this.hi; i++) if (this.lane[i]! >= 0) { this.step(i); this.v[i] = Math.min(this.v[i]!, 1); this.a[i] = 0; this.put(i); } }
  /** Metres that v, one of those in detail, needs at its speed so that it need not brake hard for whoever turns up in front of it; a streetcar all the more. */
  takes(v: number): number { const U = this.tr.vel[v]!; return this.tr.tram[v]! >= 0 ? 4 + 1.5 * U + (U * U) / 2.6 : 2.2 + 1.1 * U + (U * U) / 5.2; }
  /** Would somebody whose front is at s of a lane of ours stand in nobody's way there, of those in detail: streetcars, and whoever is about to leave it? */
  private vacant(l: number, s: number, len: number): boolean { const tr = this.tr; for (let e = tr.elRear[l]!; e >= 0; e = tr.enAhead[e]!) { const w = tr.enV[e]!, f = tr.odo[w]! - tr.enBase[e]!; if (s > f - tr.len[w]! - 2 && s - len < f + this.takes(w)) return false; } return true; }
  /** So much of it lies on a lane further along their way, by lane, and when that was looked up. */ private readonly need: Float32Array; private readonly seen: Uint32Array; private look = 0; private looked = -1;
  private along(): void { const tr = this.tr, n = this.net, now = ++this.look; for (let v = 0; v < tr.hi; v++) if (tr.alive[v]) { const q = this.takes(v); let d = n.len[tr.el[v]!]! - tr.odo[v]! + tr.base[v]!; for (let k = 0; k < RT && d < q; k++) { const R = tr.route[v * RT + k]!; if (R < 0) break; this.need[R] = this.seen[R] === now ? Math.max(this.need[R]!, q - d) : q - d; this.seen[R] = now; d += n.len[R]!; } } }
  /** Metres at the start of lane t that those need who are on their way there across a junction, or too fast to stop before it, whoever looks after them. */
  coming(t: number): number {
    const n = this.net, tr = this.tr; if (this.looked !== this.ctx.frame) { this.looked = this.ctx.frame; this.along(); } let sum = 0, most = this.seen[t] === this.look ? this.need[t]! : 0; for (let k = n.inS[t]!; k < n.inS[t + 1]!; k++) {
      const c = n.inL[k]!, l = n.from[c]!; if (l < 0) continue; const C = n.len[c]!, L = n.len[l]!;
      for (let i = this.front[l]!; i >= 0 && (this.s[i]! > L || this.go[i]); i = this.behind[i]!) if (this.conn[i] === c) { const v = this.v[i]!; sum += this.len[i]! + 2.2; most = Math.max(most, 2.2 + 0.9 * v + (v * v) / 6 - (L + C - this.s[i]!)); }
      for (const el of [c, l]) for (let e = tr.elFront[el]!, q = 0; e >= 0 && q < 4; e = tr.enBehind[e]!, q++) { const w = tr.enV[e]!; if (!tr.enGhost[e] && tr.el[w] === el && (el === c || (tr.commit[w] && tr.route[w * RT] === c))) sum += tr.len[w]! + 2.2; }
    }
    return Math.max(sum, most);
  }
  /** How many a lane that wants `want` has: one that wants half a car has one or none. */
  goal(l: number, want: number): number { return Math.floor(want + ((l * 0.61803) % 1)); }
  /** The wave passes over lane l: newcomers stand in line from its end back until it is full, or whoever is too many goes. */
  private flood(l: number): void {
    const n = this.net, c = this.ctx, r = this.rnd, d = hypot(n.cx[l]! - c.cx, n.cz[l]! - c.cz); if (d > this.tide || d < this.tide - SURF) return; const L = n.len[l]!, want = this.want(l), over = this.n[l]! - this.goal(l, want);
    if (!c.grid) { if (this.thinned[l]) return; if (over <= 0) this.thinned[l] = 1; for (let k = Math.min(over, 1 + (this.n[l]! >> 2)); k > 0; k--) { let i = this.rear[l]!; for (let q = r.int(Math.max(1, this.n[l]!)); q > 0 && this.ahead[i]! >= 0; q--) i = this.ahead[i]!; if (this.line[i]! < 0) this.remove(i); } return; }
    if (over >= 0) return; const more = 2 * Math.max(0, L / Math.max(want, 0.1) - 6.9), keep = this.coming(l); let k = Math.min(-over, 1 + Math.floor(L / 60)), at = L - 0.8 - 1.5 * r.next();
    for (let i = this.front[l]!; k > 0; i = this.behind[i]!) { // in every gap between whoever is ahead of it and whoever comes up behind and has to be able to stop
      if (i >= 0) this.step(i); const v = i < 0 ? 0 : this.v[i]!, from = i < 0 ? keep : this.s[i]! + 2.1 + 0.3 * v + (v * v) / (this.line[i]! < 0 ? 9 : 5);
      while (k > 0 && at - 4 > from) { if (!this.open(l, at) || !this.vacant(l, at, 5)) { at -= 3; continue; } const j = this.newcomer(l, at, 0); if (j < 0) return; const len = this.len[j]!; if (at - len < from || !this.vacant(l, at, len)) { this.remove(j); break; } at -= len + 2 + more * r.next(); k--; }
      if (i < 0) return; at = Math.min(at, this.s[i]! - this.len[i]! - 2 - 0.4 * v - more * r.next());
    }
  }

  /** Somebody on a full lane changes to the emptier one beside it, where nobody sees that it happens all at once. */
  private aside(l: number): void {
    const n = this.net, L = n.len[l]!; let to = -1, best = this.n[l]! - this.want(l) - 2; for (const m of [n.left[l]!, n.right[l]!]) if (m >= 0 && this.owner[m] === 1 && this.n[m]! - this.want(m) < best) { best = this.n[m]! - this.want(m); to = m; } if (to < 0) return;
    let i = this.rear[l]!; for (let k = this.rnd.int(Math.max(1, this.n[l]!)); k > 0 && this.ahead[i]! >= 0; k--) i = this.ahead[i]!; if (this.line[i]! >= 0) return; this.step(i); const s = this.s[i]!, q = (s * n.len[to]!) / L; if (s < 15 || s > L - 12 || !this.room(to, q) || !this.open(to, q)) return;
    const k = n.p0[l]! + clamp(Math.round(s / n.ds[l]!), 0, n.pn[l]! - 1), c = this.ctx; if (hypot(n.X[k]! - c.cx, n.Z[k]! - c.cz) < 900 && !this.unseen(l, s)) return; const before = this.conn[i]!; this.unlink(i); this.s[i] = q; this.prev[i] = -1; this.go[i] = 0; this.link(i, to); this.conn[i] = this.choose(to, this.type[i]!); if (this.conn[i]! < 0) this.conn[i] = before >= 0 && n.from[before] === to ? before : -1; if (L - s > 30) { this.over[i] = l; this.overT[i] = this.t[i]!; } this.put(i);
  }
  private hourly(): void { this.level = cars(this.ctx) * onRoads(this.ctx) * this.share * this.ctx.busy; if (this.ctx.grid) this.level = Math.min(1, this.level); /* (fuller than full a street does not get) */ this.now = Math.floor(this.ctx.clock * TICK) / TICK; }

  /** Theirs that have driven onto our lanes. */
  private strays(): void { const tr = this.tr, n = this.net; for (let w = 0; w < tr.hi; w++) { if (!tr.alive[w]) continue; const l = tr.el[w]!; if (this.owner[l] !== 1 || this.bound(w)) continue; if (this.gate[w]! === l + 1 && n.len[l]! - tr.odo[w]! + tr.base[w]! < 45) continue; this.gate[w] = 0; const e = tr.vNew[w]!, o = tr.enOlder[e]!, p = o >= 0 ? tr.enEl[o]! : -1, r = tr.route[w * 4]!; this.take(w, l, tr.odo[w]! - tr.enBase[e]!, p >= 0 && this.gid[p]! >= 0 && n.kind[p] === CONN ? p : -1, r >= 0 && n.kind[r] === CONN && this.gid[r]! >= 0 ? r : -2); } }
  /** How many want to drive on lane l now, next to the hour. */
  private pull(l: number): void {
    const tr = this.tr, n = this.net, c = this.ctx, u = clamp((hypot(n.cx[l]! - c.cx, n.cz[l]! - c.cz) - n.cr[l]! - 90) / 260, 0, 1), f = u * u * (3 - 2 * u); this.calm[l] = 1 - CALM * f;
    if (c.grid) { const w = n.len[l]! * DENSE[CLS[n.streets.edges[n.edge[l]!]!.cls]!]! * tr.side.share(n.edge[l]!), g = clamp((hypot(n.cx[l]! - c.cx, n.cz[l]! - c.cz) - n.cr[l]! - FULL) / 500, 0, 1); this.packedNear += w * (1 - g); this.packedFar += w * g; this.mul[l] = (1 + 0.15 * (tr.press[l]! - 1)) * tr.side.share(n.edge[l]!) * (1 - g * (1 - this.fit)); this.sum += this.want(l); return; }
    this.mul[l] = (n.limit[l]! < 20 && !(n.flag[l]! & F.Elevated) ? CITY * (1 - THIN * f) : 1) * clamp(1 + 0.5 * this.lean[l]! * c.tide, 0.4, 1.6) * (1 + 0.3 * (tr.press[l]! - 1) * this.calm[l]!) * tr.side.share(n.edge[l]!); this.sum += this.want(l);
  }
  private fits(): void { if (this.ctx.grid) this.fit = clamp((this.cap * 0.94 / Math.max(0.1, this.level) - this.packedNear) / Math.max(1, this.packedFar), 0.05, 1); this.packedNear = this.packedFar = 0; }
  /** Lane l is needed in detail at once, whoever drives on it: a jam begins there. */
  call(l: number): void { for (const m of this.side(l)) if (this.owner[m] === 1) this.toNear(m); }
  /** Where the city stands still nobody moves, comes or goes, but whoever goes on in it must not get to streets that are still ours: they change hands as quickly as ever. */
  update(dt: number): void {
    const halt = (this.halt = dt > 0 && still(dt)), beat = halt ? 0 : BEAT; this.hourly(); const N = this.lanes.length, tr = this.tr, many = Math.min(N, Math.ceil((N * looking(dt)) / BEAT)); this.strays(); this.runTrams(halt); if (this.tide && (this.tide += WAVE * this.ctx.real) > this.shore) this.tide = 0; // (it runs on however slowly time goes)
    for (let q = 0; q < many; q++) {
      const l = this.lanes[this.cursor]!; if (++this.cursor >= N) { this.cursor = 0; const old = this.close; this.close = this.nextClose; this.nextClose = old; old.length = 0; this.closeLack = 1 - this.closeHas / Math.max(1, this.closeWant); this.closeWant = this.closeHas = 0; this.all = this.sum; this.sum = 0; this.fits(); const near = tr.count - tr.trams - this.bikes, room = this.budget - this.bikes * 0.6; this.reach = clamp(this.reach + (near > room ? -9 : near < room * 0.88 && !this.brim ? 4 : 0), NEAR, FAR); }
      this.pull(l); this.settle(l, false); if (this.owner[l] !== 1) { this.nextClose.push(l); this.closeWant += this.most(l); this.closeHas += tr.elN[l]!; this.stuck[l] = this.standing(l) ? this.stuck[l]! + beat : Math.max(0, this.stuck[l]! - 4 * beat); tr.need[l] = clamp((this.want(l) + 0.6) / (tr.elN[l]! + 0.6), 0.3, 3); continue; }
      if (this.tide) this.flood(l); tr.need[l] = this.packed(l) ? 0.08 : clamp((this.want(l) + 0.6) / (this.n[l]! + 0.6), 0.2, 3); if (halt) continue; this.balance(l, BEAT, false); if (this.front[l]! >= 0) this.visit(l);
    }
    this.halt = false;
  }
  /** The clock was set to another hour, or the world begins: the right number everywhere at once, then `seconds` of driving so that queues and platoons are there. Says `yield` where it can stop for a moment. */
  *filling(seconds = 60, beat = 0.5): Generator<undefined, void> {
    this.hourly(); const first = this.count === 0; if (this.ctx.grid) { for (const l of this.lanes) this.pull(l); this.fits(); } this.sum = 0; for (const l of this.lanes) this.pull(l); this.all = this.sum; this.sum = 0; this.cursor = 0; for (const [i, l] of this.lanes.entries()) { if (!(i & 255)) yield; if (this.owner[l] !== 1) continue; if (this.ctx.grid) { this.stuff(l); continue; } for (let k = Math.ceil(Math.abs(this.want(l) - this.n[l]!)) * (first ? 2 : 1); k > 0; k--) this.balance(l, 0, true); }
    yield; this.fillTrams(); const end = this.ctx.clock; this.shift(-seconds); for (let q = 0; q < this.nextCar.length; q++) this.nextCar[q] = end + 5 * q; for (let t = -seconds; t < 0; t += beat) { this.now = Math.floor((end + t) * TICK) / TICK; this.sig.tick(end + t); yield; for (const l of this.lanes) if (this.owner[l] === 1) { this.balance(l, beat, false); if (this.front[l]! >= 0) this.visit(l); } this.runTrams(); } this.now = Math.floor(end * TICK) / TICK; this.sig.tick(end);
  }
  /** The clock jumps by so many seconds: everybody stays where they are. */
  shift(by: number): void { const q = Math.round(by * TICK) / TICK; for (let i = 0; i < this.hi; i++) if (this.lane[i]! >= 0) { this.t[i] = this.t[i]! + q; this.overT[i] = this.overT[i]! + q; } for (let k = 0; k < this.busy.length; k++) this.busy[k] = 0; for (let q = 0; q < this.nextCar.length; q++) this.nextCar[q] = this.nextCar[q]! + by; this.now += q; }
  /** Before the detailed simulation starts afresh: everybody in it comes over to us. */
  gather(): void { this.hourly(); for (const l of this.lanes) if (this.owner[l] === 2) this.toFar(l); this.strays(); }
  /** After a jump of the camera: the lanes around it go to the detailed simulation, as many as it has room for. */
  resettle(): void {
    this.hourly(); const tr = this.tr;
    const by = Array.from(this.lanes, (l) => [this.away(l), l] as const).filter((q) => q[0] < FAR).sort((a, b) => a[0] - b[0]), room = this.budget * 0.85; for (const [d, l] of by) { if (d > NEAR && tr.count - tr.trams + this.n[l]! > room) break; this.reach = Math.max(NEAR, d); this.call(l); }
  }
}

const F32 = new Float32Array(1), U32 = new Uint32Array(F32.buffer);
/** Half precision, as unpack2x16float reads it. */
export function half(v: number): number { F32[0] = v; const x = U32[0]!, s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 255) - 112; if (e <= 0) return s; if (e >= 31) return s | 0x7bff; return s | (e << 10) | ((x >>> 13) & 0x3ff); }
/** Streets that are fuller or emptier than their class suggests. */
export function streetPull(name: string): number {
  if (/^King Street|^King St/.test(name)) return 0.42; // transit priority corridor
  if (/^(University|Lake Shore|Spadina|Adelaide|Richmond|Front|Lower Jarvis|Jarvis|York|Lower Simcoe)/.test(name)) return 1.15;
  if (/^Yonge/.test(name)) return 0.85;
  return 1;
}
