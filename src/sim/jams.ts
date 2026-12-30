/**
 * Traffic jams. The calendar says where: every day has its own bad streets, and every quarter of an hour of it its own mishaps, drawn from the date alone, so that a day can be played
 * again. What happens there is small: a van that delivers from the lane, a car that has broken down, two that have touched, or a queue at a ramp that hardly moves. The jam
 * itself is made by the drivers behind (traffic.ts): it grows against the direction of travel, and it dissolves from the front when the cause has gone, which it always does after a few minutes.
 */
import { fun, homeward, rush, tide } from './demand.ts';
import { weekdayOf } from '../shared/calendar.ts';
import type { Ctx } from './ctx.ts';
import type { Flow } from './flow.ts';
import { MISHAPS } from './gridlock.ts';
import { CLASS_ID, F, LANE, TURN, type Net } from './lanes.ts';
import type { Traffic } from './traffic.ts';
import { DIMS, LIGHT, VT } from './types.ts';
import { Rand, clamp, clamp01, hash2, hypot } from './util.ts';

export const JAM = { Van: 0, Stall: 1, Crash: 2, Queue: 3 } as const;
/** What a jam is doing: nothing, waiting for somebody who comes to a halt there, standing, dissolving. */
export const STATE = { Free: 0, Due: 1, On: 2, Ease: 3 } as const;
/** At once, on an ordinary day and in gridlock (gridlock.ts), vehicles that one can consist of, and lanes on which more people drive because of one. */
const USUAL = 4, MAX = 8, CARS = 3, LANES = 48;
/** Seconds after which new mishaps are drawn (a half hour of the city's clock takes 90 s), how near the camera they matter, and metres between two of them. */
const WINDOW = 95, SPAN = 90, NEAR = 470, GONE = 570, APART = 170;
/** Mishaps per block and draw on the worst hour of the week. */ const RATE = 0.018;
/** How far up the street more people are on their way than usual, metres. */ const REACH = 420;
/** Seconds in which a jam dissolves: those in it drive on, and fewer and fewer arrive. */ const EASE = 60;
const HAZARD = LIGHT.Left | LIGHT.Right, INF = 1e9;

/** A block of a street in one direction with more than one lane. */
export interface Spot {
  /** Its kerb lane, and where the front bumper of somebody who stands in the way may be (s1 < s0: nowhere). */ el: number; s0: number; s1: number;
  name: string; x: number; z: number; /** The same number for all blocks of a street in this direction. */ street: number; /** How much a street of its size attracts. */ size: number; /** See homeward. */ lean: number; /** Tracks in the inner lane; the expressway. */ tram: boolean; fast: boolean;
}

export class Jams {
  readonly spots: Spot[] = []; /** Works in the street, which close lanes for days: nothing else happens beside them. */ works: { close(): void; closed(el: number): boolean } | null = null;
  readonly state = new Uint8Array(MAX); readonly kind = new Uint8Array(MAX); readonly spot = new Int32Array(MAX); /** Lane that is closed. */ readonly el = new Int32Array(MAX).fill(-1);
  /** Seconds in this state, and how long the cause lasts. */ readonly age = new Float32Array(MAX); readonly hold = new Float32Array(MAX); /** It began in gridlock. */ private readonly extra = new Uint8Array(MAX);
  private readonly car = new Int32Array(MAX * CARS).fill(-1); private readonly carId = new Uint32Array(MAX * CARS);
  /** Lanes behind the spot, and how far each is up the street. */ private readonly lane = new Int32Array(MAX * LANES); private readonly far = new Float32Array(MAX * LANES); private readonly lanes = new Uint8Array(MAX);
  /** Half hour of the calendar, draws in it so far, seconds since the last one. */ private slot = -1; private turn = 0; private since = 0;
  private readonly done = new Float64Array(48); private doneN = 0; private wait = 0; private readonly rnd: Rand;

  constructor(readonly net: Net, readonly ctx: Ctx, readonly tr: Traffic, readonly flow: Flow, seed: number) {
    this.rnd = new Rand(seed ^ 0x6a4d); const E = net.streets.edges, streets = new Map<string, number>(), stops = net.streets.stops.filter((q) => q.kind !== 'subway');
    for (let i = 0; i < net.nLanes; i++) {
      if (net.kind[i] !== LANE || net.flag[i]! & (F.Bike | F.Rail | F.Trap) || net.idx[i] || net.cnt[i]! < 2 || net.len[i]! < 62) continue;
      const e = E[net.edge[i]!]!, cls = CLASS_ID[e.cls]; if (cls < CLASS_ID.residential) continue; const h = net.heading(i, net.len[i]! / 2), key = `${e.name || e.cls} ${Math.abs(h[0]) > Math.abs(h[1]) ? (h[0] > 0 ? 'E' : 'W') : h[1] > 0 ? 'S' : 'N'}`; if (!streets.has(key)) streets.set(key, streets.size);
      const fast = cls === CLASS_ID.motorway, len = net.len[i]!, s1 = fast ? len * 0.8 : len - 12, q = { el: i, s0: Math.max(44, fast ? len * 0.35 : len - 46), s1, name: e.name, x: net.cx[i]!, z: net.cz[i]!, street: streets.get(key)!, size: [0, 0, 0.25, 0.6, 1.1, 1.5, 1.7][cls]!, lean: homeward(e.name, net.cx[i]!, net.cz[i]!, h[0], h[1]), tram: net.lanesOf[net.edge[i]!]!.some((l) => (net.flag[l]! & F.Tram) !== 0), fast };
      // nobody stands on a crossing or where people get on and off
      for (let k = net.xhS[i]!; k < net.xhS[i + 1]!; k++) if (net.xh1[k]! + 1 > q.s0 - 19 && net.xh0[k]! - 1 < q.s1) q.s0 = net.xh1[k]! + 20;
      for (let s = q.s0; s <= q.s1; s += 4) { const o = net.p0[i]! + Math.min(net.pn[i]! - 1, Math.round(s / net.ds[i]!)); if (stops.some((p) => hypot(p.x - net.X[o]!, p.z - net.Z[o]!) < (p.kind === 'bus' ? 16 : 30))) q.s0 = s + 4; }
      this.spots.push(q);
    }
  }

  // ------------------------------------------------------------------------------------------------ the calendar

  private dice(slot: number, turn: number, i: number, q: number): number { return hash2(Math.floor(hash2(slot, turn * 31 + q) * 2147483647), i); }
  /** How likely something happens on block i in one draw of a half hour (days since 1970 × 48 + half hours). */
  chance(i: number, slot: number): number {
    const q = this.spots[i]!, date = Math.floor(slot / 48), w = weekdayOf(date), h = ((slot % 48) + 0.5) / 2, late = w === 0 || w === 6 || (w === 5 && h > 20), way = late ? fun(q.name, q.x, q.z, h) : clamp(1 + 0.9 * q.lean * tide(w, h), 0.1, 1.9);
    return RATE * (this.ctx.grid ? MISHAPS : rush(w, h)) * q.size * way * (0.25 + 2.6 * hash2(date, q.street + 4001) ** 2.5); // most streets have a good day, a few a very bad one
  }
  /** What is drawn for block i: its kind, the second of the window in which it begins, and how long the cause lasts; null for nothing. */
  drawn(i: number, slot: number, turn: number): { kind: number; at: number; hold: number } | null {
    if (this.dice(slot, turn, i, 0) >= this.chance(i, slot)) return null; const q = this.spots[i]!, r = this.dice(slot, turn, i, 1), t = this.dice(slot, turn, i, 3), ramp = !q.fast && !q.tram && Math.abs(q.lean) > 0.9;
    const queue = q.s1 < q.s0 ? 1 : q.fast ? 0.4 : ramp ? 0.45 : q.tram ? 0 : 0.2, rest = (r - queue) / Math.max(0.01, 1 - queue), kind = r < queue ? JAM.Queue : q.fast ? (rest < 0.6 ? JAM.Stall : JAM.Crash) : rest < 0.5 ? JAM.Van : rest < 0.82 ? JAM.Stall : JAM.Crash;
    return { kind, at: 60 * this.dice(slot, turn, i, 2), hold: (kind === JAM.Crash ? 170 + 130 * t : kind === JAM.Queue ? 150 + 130 * t : 110 + 100 * t) * (q.tram ? 0.8 : 1) };
  }
  /** Begin what is due near the camera. `fresh`: the streets are being filled, so it may have been going on for a while. */
  private look(fresh: boolean): void {
    const c = this.ctx; let on = 0; for (let k = 0; k < MAX; k++) if (this.state[k] === STATE.Due || this.state[k] === STATE.On) on++;
    for (let back = 0; back < (fresh ? 3 : 2); back++) {
      const turn = this.turn - back, slot = turn >= 0 ? this.slot : this.slot + turn, n = Math.max(0, turn), since = this.since + back * (turn >= 0 ? WINDOW : SPAN);
      for (let i = 0; i < this.spots.length && on < this.most; i++) {
        const q = this.spots[i]!; if (hypot(q.x - c.cx, q.z - c.cz) > NEAR || this.works?.closed(q.el)) continue; const d = this.drawn(i, slot, n); if (!d) continue; const age = since - d.at; if (age < 0 || age > d.hold * 0.75) continue;
        const id = (slot * 512 + n) * 4096 + i; if (this.done.includes(id)) continue; let near = false; for (let k = 0; k < MAX && !near; k++) if (this.state[k]) { const p = this.spots[this.spot[k]!]!; near = hypot(p.x - q.x, p.z - q.z) < APART; } if (near) continue;
        if (!fresh && age > 8 && !c.hidden(q.x, q.z, 60, 430)) continue; this.done[this.doneN++ % this.done.length] = id; this.begin(i, d.kind, d.hold - age, fresh); on++;
      }
    }
  }
  private tickWindow(dt: number): void {
    const c = this.ctx, slot = c.date * 48 + Math.floor(c.hour * 2); this.since += dt;
    if (slot !== this.slot) { this.slot = slot; this.turn = 0; this.since = 0; } else if (this.since > WINDOW) { this.turn = (this.turn + 1) % 500; this.since = 0; } // the clock stands still or goes slowly: the half hour is played in other ways
  }

  // ------------------------------------------------------------------------------------------------ one jam

  /** At once. */ private get most(): number { return this.ctx.grid ? MAX : USUAL; }
  /** Gridlock is over: those that came with it go one after the other, and time runs four times as fast for them (`tend`). */
  fewer(): void { for (let k = 0, q = 0; k < MAX; k++) if (this.extra[k]) { if (this.state[k] === STATE.Due) this.state[k] = STATE.Free; else if (this.state[k] === STATE.On) this.hold[k] = Math.min(this.hold[k]!, this.age[k]! + 8 + 12 * q++); } }
  /** Called with the lane where one begins (far.ts). */ onLane: ((l: number) => void) | null = null;
  /** Starts one at block i, whatever the calendar says. */
  begin(i: number, kind: number, hold: number, fresh = false): number {
    let k = 0; while (k < this.most && this.state[k]) k++; if (k === this.most) return -1; const q = this.spots[i]!, n = this.net; if (q.s1 < q.s0) kind = JAM.Queue;
    this.kind[k] = kind; this.spot[k] = i; this.hold[k] = hold; this.age[k] = 0; this.extra[k] = this.ctx.grid ? 1 : 0; this.car.fill(-1, k * CARS, (k + 1) * CARS); this.upstream(k);
    // beside tracks it is the kerb lane, so that the streetcars get by; elsewhere sometimes the other one
    let el = q.el; if (kind !== JAM.Van && !q.tram && this.rnd.next() < 0.3 && n.left[el]! >= 0) { el = n.left[el]!; while (q.fast && n.left[el]! >= 0) el = n.left[el]!; } this.el[k] = el; this.onLane?.(el); if (n.right[el]! >= 0) this.onLane?.(n.right[el]!); if (n.left[el]! >= 0) this.onLane?.(n.left[el]!);
    this.state[k] = STATE.On; if (kind !== JAM.Queue && !this.put(k, fresh)) this.state[k] = STATE.Due; return k;
  }
  /** All lanes of this direction behind the spot, straight back along the street. */
  private upstream(k: number): void {
    const n = this.net, E = n.streets.edges, name = this.spots[this.spot[k]!]!.name, reach = this.spots[this.spot[k]!]!.fast ? REACH * 1.7 : REACH, o = k * LANES; let m = 0, el = this.spots[this.spot[k]!]!.el, far = 0; const seen = new Set<number>();
    while (el >= 0 && far < reach && !seen.has(n.edge[el]!)) {
      seen.add(n.edge[el]!); const row: number[] = []; for (const l of n.lanesOf[n.edge[el]!]!) if (n.dir[l] === n.dir[el] && !(n.flag[l]! & (F.Bike | F.Rail)) && m < LANES) { this.lane[o + m] = l; this.far[o + m++] = far; row.push(l); }
      far += n.len[el]! + 15; let next = -1, best = 0;
      for (const l of row) for (let q = n.inS[l]!; q < n.inS[l + 1]!; q++) { const c = n.inL[q]!, a = n.from[c]!; if (n.flag[c]! & (F.Bike | F.Rail) || n.flag[a]! & F.Rail) continue; const w = (n.turn[c] === TURN.Straight ? 2 : 0.5) + (E[n.edge[a]!]!.name === name ? 3 : 0) + n.cnt[a]! * 0.1; if (w > best) { best = w; next = a; } }
      el = next;
    }
    this.lanes[k] = m;
  }
  /** Those who stand in the way have been there for a while. Only where nobody sees them appear. */
  private put(k: number, fresh: boolean): boolean {
    const n = this.net, tr = this.tr, c = this.ctx, R = this.rnd, q = this.spots[this.spot[k]!]!, el = this.el[k]!, crash = this.kind[k] === JAM.Crash, type = this.kind[k] === JAM.Van ? (R.next() < 0.45 ? VT.BoxTruck : VT.Van) : this.anyCar(), second = this.anyCar();
    const s = Math.min(n.len[el]! - 10, q.s0 + (q.s1 - q.s0) * (crash ? 0.6 + 0.4 * R.next() : R.next())), room = DIMS[type]!.length + (crash ? 0.3 + DIMS[second]!.length + 3.4 + DIMS[VT.Police]!.length : 0), P = tr.P;
    if (!fresh) for (const at of [s, s - room]) { tr.sample(el, at); if (!c.hidden(P[0]!, P[2]!, 45, 430)) return false; }
    for (let e = tr.elRear[el]!; e >= 0;) { const v = tr.enV[e]!, f = tr.odo[v]! - tr.enBase[e]!; e = tr.enAhead[e]!; if (f < s - room - 14 || f - tr.len[v]! > s + 2) continue; if (tr.tram[v]! >= 0 || tr.warn[v] || (!fresh && !c.hidden(tr.x[v]!, tr.z[v]!, 45, 430))) return false; this.flow.remove(v); }
    const a = this.stand(k, 0, type, s, HAZARD, -0.35); if (a < 0) return false; let rear = s - DIMS[type]!.length;
    if (crash) { // the one behind has run into the one in front, both a little askew, and the police keeps the lane closed
      const b = this.stand(k, 1, second, rear - 0.3, HAZARD, -0.1); if (b >= 0) { rear -= 0.3 + DIMS[second]!.length; this.askew(a, 0.16); this.askew(b, -0.24); const p = this.stand(k, 2, VT.Police, rear - 3.4, LIGHT.Beacon | LIGHT.Head, -0.3); if (p >= 0) rear -= 3.4 + DIMS[VT.Police]!.length; }
    }
    this.shut(k, rear); return true;
  }
  private anyCar(): number { const r = this.rnd.next(); return r < 0.4 ? VT.Sedan : r < 0.6 ? VT.Hatch : r < 0.92 ? VT.Suv : VT.Pickup; }
  private stand(k: number, j: number, type: number, s: number, lamps: number, side: number): number {
    const tr = this.tr, v = tr.spawn(type, this.el[k]!, s, 0); if (v < 0) return v; tr.bias[v] = tr.biasT[v] = side; tr.settle(v); this.claim(k, j, v, lamps, 0); return v;
  }
  /** v belongs to jam k from now on: it stops within `d` metres and stays. */
  private claim(k: number, j: number, v: number, lamps: number, d: number): void { const tr = this.tr; tr.warn[v] = lamps; tr.stopAt[v] = tr.odo[v]! + d; tr.want[v] = -1; this.car[k * CARS + j] = v; this.carId[k * CARS + j] = tr.id[v]!; }
  private askew(v: number, m: number): void { const tr = this.tr, dx = Math.sin(tr.yaw[v]!), dz = Math.cos(tr.yaw[v]!); tr.rx[v] = tr.rx[v]! + dz * m; tr.rz[v] = tr.rz[v]! - dx * m; tr.pose(v, 0); }
  private shut(k: number, rear: number): void { this.tr.shut(this.el[k]!, rear); }
  /** Somebody of the right kind who drives up to the place and has room to stop, with nobody close behind: that is the one. */
  private catch(k: number): boolean {
    const n = this.net, tr = this.tr, q = this.spots[this.spot[k]!]!, el = this.el[k]!, van = this.kind[k] === JAM.Van;
    for (let e = tr.elFront[el]!; e >= 0; e = tr.enBehind[e]!) {
      const v = tr.enV[e]!, t = tr.type[v]!; if (tr.enGhost[e] || tr.el[v] !== el || tr.tram[v]! >= 0 || tr.latA[v] !== 0 || tr.moor[v] || tr.warn[v] || tr.guest[v]! >= 0 || (van ? t !== VT.Van && t !== VT.BoxTruck : t !== VT.Sedan && t !== VT.Hatch && t !== VT.Suv && t !== VT.Pickup)) continue;
      const f = tr.odo[v]! - tr.enBase[e]!, V = tr.vel[v]!, d = (V * V) / 2.6 + 2, s = Math.max(f + d, q.s0); if (s > Math.min(q.s1, n.len[el]! - 9)) continue;
      const b = tr.enBehind[e]!; if (b >= 0 && f - tr.len[v]! - (tr.odo[tr.enV[b]!]! - tr.enBase[b]!) < 7 + V * 0.9) continue;
      this.claim(k, 0, v, HAZARD, s - f); tr.biasT[v] = -0.35; this.shut(k, s - tr.len[v]!); return true;
    }
    return false;
  }
  /** The cause has gone: everybody drives on, the first one first. */
  private release(k: number): void {
    const tr = this.tr, el = this.el[k]!; let held = false;
    for (let j = k * CARS; j < (k + 1) * CARS; j++) { const v = this.car[j]!; this.car[j] = -1; if (v < 0) continue; held = true; if (tr.alive[v] && tr.id[v] === this.carId[j]) { tr.warn[v] = 0; tr.stopAt[v] = INF; tr.wait[v] = 0; } }
    if (held) tr.reopen(el); this.state[k] = STATE.Ease; this.age[k] = 0;
  }
  private step(k: number, dt: number): void {
    const tr = this.tr, c = this.ctx, q = this.spots[this.spot[k]!]!, age = (this.age[k] = this.age[k]! + (this.extra[k] && !c.grid ? 4 * dt : dt)), away = hypot(q.x - c.cx, q.z - c.cz) > GONE;
    if (this.state[k] === STATE.Due) { if (away || age > 45) { this.state[k] = STATE.Free; return; } if (this.catch(k) || (age > 12 && this.put(k, false))) { if (this.kind[k] === JAM.Crash && this.car[k * CARS + 1]! < 0) this.kind[k] = JAM.Stall; this.state[k] = STATE.On; this.age[k] = 0; } return; }
    if (this.state[k] === STATE.On && (this.kind[k] === JAM.Van || this.kind[k] === JAM.Queue) && this.siren(k)) this.hold[k] = Math.min(this.hold[k]!, age + 8); // whoever delivers makes room for a siren
    if (this.state[k] === STATE.On) { const v = this.car[k * CARS]!, lost = this.kind[k] !== JAM.Queue && !(tr.alive[v] && tr.id[v] === this.carId[k * CARS]); if (away || lost || age > this.hold[k]!) this.release(k); return; }
    if (away || age >= EASE) this.state[k] = STATE.Free;
  }
  /** Somebody with lights and siren is on the way up to jam k. */
  private siren(k: number): boolean { const tr = this.tr; if (tr.urgent < 0) return false; for (let j = k * LANES; j < k * LANES + this.lanes[k]!; j++) if (this.lane[j] === tr.el[tr.urgent]) return true; return false; }
  /** Tell everybody: more people on the way there, and how fast it goes where a queue hardly moves. */
  private spread(): void {
    const tr = this.tr, n = this.net, c = this.ctx; for (let k = 0; k < MAX; k++) for (let j = k * LANES; j < k * LANES + this.lanes[k]!; j++) { const l = this.lane[j]!; tr.press[l] = 1; tr.crawl[l] = INF; } tr.crawls = 0;
    for (let k = 0; k < MAX; k++) {
      if (!this.state[k]) { this.lanes[k] = 0; continue; } const q = this.spots[this.spot[k]!]!, reach = q.fast ? REACH * 1.7 : REACH, more = (q.tram ? 1.3 : 3) * (this.state[k] === STATE.Ease ? 1 - this.age[k]! / EASE : clamp01(0.35 + (this.state[k] === STATE.On ? this.age[k]! / 40 : 0)));
      const siren = this.siren(k);
      for (let j = k * LANES; j < k * LANES + this.lanes[k]!; j++) { const l = this.lane[j]!; tr.press[l] = Math.max(tr.press[l]!, 1 + more * (1 - 0.6 * Math.min(1, this.far[j]! / reach))); if (this.far[j]! > 0 || this.state[k] !== STATE.On || siren || (q.tram && this.kind[k] !== JAM.Queue)) continue; // (with a siren behind them people drive on, and so they do on the tracks)
        // now nothing moves, now it goes on for a few metres; and past somebody who stands in the way everybody drives slowly, and has a look. Both let through less than arrives, or there would be no queue
        const t = c.clock + this.spot[k]! * 7, len = n.len[l]!, el = this.el[k]!, wave = 1.25 * Math.sin(t / 4.3) + 0.6 * Math.sin(t / 1.9); if (this.kind[k] !== JAM.Queue && (l === el || !tr.shutAt[el])) continue; tr.crawls++;
        if (this.kind[k] === JAM.Queue) { tr.crawl[l] = clamp(1.15 + wave, 0.3, 2.9) * (q.fast ? 1.9 : 1); tr.crawl1[l] = q.fast ? len * 0.8 : len; tr.crawl0[l] = tr.crawl1[l]! - Math.min(65, len * 0.6); }
        else { tr.crawl[l] = clamp(this.kind[k] === JAM.Crash ? 1.7 + 0.6 * wave : 2.2 + 0.6 * wave, 1, 3.2) * (q.fast ? 2.2 : 1); tr.crawl1[l] = Math.min(len, tr.shutAt[el]! + 9); tr.crawl0[l] = Math.max(0, tr.shutAt[el]! - 12); } }
    }
  }

  // ------------------------------------------------------------------------------------------------ frame

  /** The streets have been emptied: what is going on at this hour of this day is put there before everybody else. */
  fill(): void {
    const c = this.ctx, tr = this.tr; this.spread(); this.state.fill(0); this.car.fill(-1); this.done.fill(0); this.spread(); tr.shutAt.fill(0); tr.shutTo.fill(0); tr.shuts = 0; this.works?.close(); this.wait = 1; if (c.date < 0) return;
    this.slot = c.date * 48 + Math.floor(c.hour * 2); this.turn = 0; this.since = (c.hour * 2 - Math.floor(c.hour * 2)) * SPAN; this.look(true); for (let k = 0; k < MAX; k++) if (this.state[k] === STATE.On) this.age[k] = 0; this.spread();
  }
  update(dt: number): void {
    if (this.ctx.date >= 0) this.tickWindow(dt); if ((this.wait -= dt) > 0) return; this.wait += 0.5; let any = false; for (let k = 0; k < MAX; k++) if (this.state[k]) { any = true; this.step(k, 0.5); }
    if (any) { this.spread(); for (let k = 0; k < MAX; k++) if ((this.state[k] === STATE.On || this.state[k] === STATE.Due) && !this.siren(k)) for (let q = 0, m = this.lanes[k]!, in2 = 0; q < 6 && in2 < 2; q++) if (this.flow.feed(this.lane[k * LANES + Math.floor(m * this.rnd.next() ** 1.4)]!)) in2++; } if (this.ctx.date >= 0 && this.ctx.frame % 4 === 0) this.look(false);
  }
}
