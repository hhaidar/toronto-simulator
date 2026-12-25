/**
 * The trains of the subway: timetable, driving, doors, and what a car is to somebody on foot: a floor, walls with doorways, benches, and something that takes them along.
 * They exist only while somebody is near a station or below the street (`wake`), run in real time, and never touch anybody: they brake for a visitor on the track, and where that is
 * too late the visitor is put back onto the platform. No engine in here, so that tests can ride along.
 */
import { DECK, EDGE, TRACK_STEP, TRAIN, metroLocal, metroWorld, trackAt, trackLength, type MetroFile, type MetroStation, type TrackPoint } from '../shared/metro.ts';
import type { Carrier, Storey } from '../world/relief.ts';
import { Rand } from './util.ts';

/** m/s, m/s². */ const TOP = 15.2, GO = 0.9, BRAKE = 0.9, HARD = 1.8, /** sideways in a curve */ LEAN = 0.85;
/** Seconds: doors standing open, sliding, standing still before they open and after they closed. */ const DWELL = 21, SLIDE = 1.7, PAUSE = 0.9, CHIME = 2;
/** Half a train, and what it keeps clear in front of itself. */ const HALF = (TRAIN.cars * TRAIN.pitch) / 2, CLEAR = 9, FOLLOW = 28;
/** The service: no new trains between these hours. */ const LAST = 1.5, FIRST = 5.5;
/** Ids of the cars, above those of everything in the street. */ const ID = 0x50000000;
/** Middle of the wall of a car, half its thickness, height of a wall above the floor. */ const WALL = 1.5, THICK = 0.07, TALL = 2.4;

export type TrainState = 'run' | 'still' | 'opening' | 'open' | 'closing' | 'ready';
export interface MetroCar extends Carrier { yaw: number; pitch: number; /** Rise per metre ahead. */ grade: number }
export interface MetroTrain {
  readonly id: number; track: 0 | 1; /** Arc length of its middle, m/s. */ s: number; v: number; state: TrainState; /** Seconds in this state. */ t: number;
  /** Index of the station it stands in or goes to next, in the order of the file; -1 = to the end of the line. */ to: number;
  /** Doors on the left and right, 0 shut, 1 open. */ open: [number, number]; /** Seconds the doors stay open at least. */ stay: number; /** How often they hit somebody. */ tries: number;
  cars: MetroCar[]; /** For the pictures: place in the previous frame is known. */ fresh: boolean;
}
export type MetroEvent = { kind: 'arrive' | 'open' | 'chime' | 'close' | 'leave' | 'horn' | 'turn'; train: MetroTrain; station: number };
/** The visitor as the trains see them; the trains may move them. */
export interface Visitor { x: number; z: number; feet: number; /** Id of the car they are in. */ aboard: number; /** Somewhere else. */ put(x: number, feet: number, z: number): void; /** A little aside. */ nudge(x: number, z: number): void }

/** Walls of a car in its own frame: x0, z0, x1, z1; the doorways apart from them. */
type Seg = [number, number, number, number];
const SIDES: Seg[] = [], DOORS: { side: 0 | 1; seg: Seg; at: number }[] = [], CAB: Seg[] = [], JOINT: Seg[] = [];
{
  const E = TRAIN.pitch / 2, d = TRAIN.door, q = TRAIN.doors, edges = [-E, ...q.flatMap((z) => [z - d, z + d]), E];
  for (const x of [-WALL, WALL]) {
    for (let i = 0; i < edges.length; i += 2) SIDES.push([x, edges[i]!, x, edges[i + 1]!]); q.forEach((z) => DOORS.push({ side: x < 0 ? 0 : 1, seg: [x, z - d, x, z + d], at: z }));
    // benches along the walls, between glass screens beside the doorways
    const b = Math.sign(x) * 0.93; for (let i = 2; i < edges.length - 2; i += 2) { const a = edges[i]! + 0.36, c = edges[i + 1]! - 0.36; SIDES.push([b, a, b, c], [b, a, x, a], [b, c, x, c]); }
    // bellows between two cars
    for (const s of [-1, 1]) JOINT.push([Math.sign(x) * 0.72, s * (E - 0.45), Math.sign(x) * 0.72, s * (E + 0.02)], [Math.sign(x) * 0.72, s * (E - 0.45), x, s * (E - 0.45)]);
  }
  CAB.push([-WALL, -E + 1.75, WALL, -E + 1.75], [-WALL, -E - 0.1, WALL, -E - 0.1]);
}
export const METRO_CAB = 1.75;

export class MetroTrains implements Storey {
  readonly list: MetroTrain[] = []; readonly climb = false; on: Carrier | null = null; /** Somebody is near: the trains run. */ awake = false;
  readonly events: MetroEvent[] = [];
  /** Those close enough to the visitor to matter to them, or to be seen; only their cars are kept where they belong. */ readonly close: MetroTrain[] = [];
  private readonly len: number[]; private readonly limit: Float32Array[] = []; /** Seconds from the start of the line to a place, stops included. */ private readonly due: Float32Array[] = []; private readonly arrival: number[][] = [];
  private readonly since = [0, 0]; private readonly gap = [0, 0]; private made = 0; private readonly rnd: Rand; private readonly P: TrackPoint = { x: 0, y: 0, z: 0, dx: 1, dz: 0, grade: 0 }; private readonly Q: TrackPoint = { x: 0, y: 0, z: 0, dx: 1, dz: 0, grade: 0 };
  /** Seconds the visitor has been standing between the rails. */ private down = 0; private hour = 12;

  constructor(readonly file: MetroFile, seed = 1) {
    this.rnd = new Rand(seed ^ 0x3e7); this.len = file.tracks.map(trackLength);
    file.tracks.forEach((t, k) => {
      const n = t.p.length / 3, own = new Float32Array(n), lim = new Float32Array(n), due = new Float32Array(n), w = Math.ceil(HALF / TRACK_STEP), a = { ...this.P }, b = { ...this.P };
      for (let i = 0; i < n; i++) { trackAt(t, Math.max(0, i - 5) * TRACK_STEP, a); trackAt(t, Math.min(n - 1, i + 5) * TRACK_STEP - 0.01, b); const turn = Math.abs(a.dx * b.dz - a.dz * b.dx) / 20; own[i] = Math.min(TOP, turn > 1e-5 ? Math.sqrt(LEAN / turn) : TOP); }
      for (let i = 0; i < n; i++) { let m = TOP; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) m = Math.min(m, own[j]!); lim[i] = m; }
      for (let i = n - 2; i >= 0; i--) lim[i] = Math.min(lim[i]!, Math.sqrt(lim[i + 1]! ** 2 + 2 * BRAKE * TRACK_STEP)); this.limit.push(lim);
      // one train after the timetable, to know how long everything takes
      const stops = this.order(k).map((i) => this.file.stations[i]!.stops[k]!.at), arr: number[] = []; let s = HALF, v = TOP, time = 0, j = 0; due.fill(Infinity); const until = () => { for (; j <= s / TRACK_STEP && j < n; j++) due[j] = time; };
      while (s < this.len[k]! - HALF) { const d = arr.length < stops.length ? stops[arr.length]! - s : Infinity; v = Math.min(v + GO * 0.05, lim[Math.floor(s / TRACK_STEP)]!, d < Infinity ? Math.max(0.15, Math.sqrt(2 * BRAKE * Math.max(0, d))) : TOP); time += 0.05; if (d <= v * 0.05) { s = stops[arr.length]!; until(); arr.push(time); time += PAUSE * 2 + SLIDE * 2 + DWELL; v = 0; } else { s += v * 0.05; until(); } }
      s = this.len[k]!; until(); this.due.push(due); this.arrival.push(arr);
    });
  }
  /** Stations in the order in which track k passes them. */
  private order(k: number): number[] { const l = this.file.stations.map((_, i) => i); return k ? l.reverse() : l; }
  /** Seconds between two trains. (The clock of the city runs faster than the trains: they come more often than the real ones, so that nobody waits for minutes.) */
  private headway(): number { const h = this.hour; return h > 6.5 && h < 9.7 || h > 15 && h < 19 ? 95 : h > 22 || h < 6.5 ? 170 : 130; }
  get closed(): boolean { return this.hour >= LAST && this.hour < FIRST; }

  // ---------------------------------------------------------------- timetable
  /** Somebody comes near a station: trains stand and run all along the line as if they had always done so, and the next ones reach this station soon. */
  wake(station: number, hour: number): void {
    if (this.awake) return; this.awake = true; this.hour = hour; this.list.length = 0; this.down = 0; if (this.closed) { this.since[0] = this.since[1] = 0; return; }
    const first = this.rnd.range(42, 58), H = this.headway();
    for (const k of [0, 1] as const) {
      const at = this.arrival[k]![this.order(k).indexOf(station)]!, eta = k === (station & 1) ? first : first + this.rnd.range(28, 50), all = this.due[k]!, end = all[Math.floor((this.len[k]! - HALF) / TRACK_STEP) - 1]!; let youngest = Infinity;
      for (let n = -12; n <= 12; n++) { const t = at - eta + n * H; if (t < 1 || t > end) continue; youngest = Math.min(youngest, t); this.add(k, t); }
      this.since[k] = youngest === Infinity ? H : youngest; this.gap[k] = H;
    }
  }
  sleep(): void { this.awake = false; this.list.length = 0; this.close.length = 0; this.events.length = 0; }
  /** A train that left the start of the line `t` seconds ago. */
  private add(k: 0 | 1, t: number): MetroTrain {
    const due = this.due[k]!, arr = this.arrival[k]!, ord = this.order(k); let lo = Math.floor(HALF / TRACK_STEP), hi = due.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (due[m]! <= t) lo = m; else hi = m; }
    const next = arr.findIndex((a) => a > t), here = arr.findIndex((a) => t >= a && t < a + PAUSE * 2 + SLIDE * 2 + DWELL), tr: MetroTrain = { id: ++this.made, track: k, s: Math.max(HALF, lo * TRACK_STEP), v: 0, state: 'run', t: 0, to: next < 0 ? -1 : ord[next]!, open: [0, 0], stay: DWELL, tries: 0, cars: Array.from({ length: TRAIN.cars }, (_, i) => ({ id: ID + (this.made % 0xffff) * 8 + i, x: 0, y: 0, z: 0, c: 1, s: 0, yaw: 0, pitch: 0, grade: 0 })), fresh: true };
    if (here >= 0) { const st = this.file.stations[ord[here]!]!, u = t - arr[here]! - PAUSE - SLIDE; tr.to = ord[here]!; tr.s = st.stops[k]!.at; if (u < 0) tr.state = 'still'; else if (u < DWELL) { tr.state = 'open'; tr.t = u; tr.open[st.stops[k]!.side < 0 ? 0 : 1] = 1; } else tr.state = 'ready'; } else tr.v = this.limit[k]![lo]! * 0.8;
    this.place(tr); this.list.push(tr); return tr;
  }
  /** Seconds until the next train stops at a station, 0 while one stands there, Infinity if none comes. */
  next(station: number, track: number): number {
    let best = Infinity; const at = this.arrival[track]![this.order(track).indexOf(station)]!;
    for (const t of this.list) if (t.track === track) { if (t.to === station && t.state !== 'run') { if (t.state !== 'ready' && t.state !== 'closing') return 0; continue; } const j = t.to < 0 ? 99 : this.order(track).indexOf(t.to), here = t.state === 'run' ? this.due[track]![Math.min(this.due[track]!.length - 1, Math.floor(t.s / TRACK_STEP))]! : this.arrival[track]![j]! + PAUSE + SLIDE + Math.min(t.t, DWELL), d = at - here; if (d > 0 && d < best) best = d; }
    if (best === Infinity && this.awake && !this.closed) best = Math.max(0, this.gap[track]! - this.since[track]!) + at; return best;
  }
  /** The train that stands in a station on that track, or runs in or out. */
  at(station: number, track: number): MetroTrain | null { const m = this.file.stations[station]!.stops[track]!.at; for (const t of this.list) if (t.track === track && Math.abs(t.s - m) < HALF * 2 + 4) return t; return null; }
  /** The train a car belongs to. */
  of(id: number): MetroTrain | null { if (id < ID) return null; for (const t of this.list) if (t.cars.some((c) => c.id === id)) return t; return null; }

  // ---------------------------------------------------------------- driving
  update(dt: number, hour: number, who: Visitor | null): void {
    this.events.length = 0; if (!this.awake || dt <= 0) return; this.hour = hour; const mine = who ? this.of(who.aboard) : null, foe = who && !mine ? this.between(who) : null; this.down = foe ? this.down + dt : 0;
    for (const k of [0, 1] as const) {
      this.since[k] = this.since[k]! + dt; const back = mine && mine.track !== k && mine.s > this.len[mine.track]! - 900; // somebody is coming round the end of the other track
      if (this.since[k]! >= this.gap[k]! && !this.closed && !back && !this.list.some((t) => t.track === k && t.s < HALF * 3 + FOLLOW)) { const t = this.add(k, 0); t.v = this.limit[k]![Math.floor(HALF / TRACK_STEP)]!; this.since[k] = 0; this.gap[k] = this.headway() * this.rnd.range(0.88, 1.15); }
    }
    for (let i = this.list.length - 1; i >= 0; i--) { const t = this.list[i]!; this.drive(t, dt, who, t === mine, foe); if (t.s > this.len[t.track]! - HALF - 1) { if (t === mine) this.turn(t); else { this.list.splice(i, 1); continue; } } }
    this.close.length = 0; for (const t of this.list) { if (who) { const p = trackAt(this.file.tracks[t.track]!, t.s, this.P); if (t !== mine && Math.abs(p.x - who.x) + Math.abs(p.z - who.z) > 420) continue; } this.place(t); this.close.push(t); }
  }
  /** At the end of the line, far out in the dark, a train with somebody aboard goes on as the one that comes back: nobody inside can tell. */
  private turn(t: MetroTrain): void { t.track = t.track ? 0 : 1; t.s = HALF + 2; t.to = this.order(t.track)[0]!; t.fresh = true; this.since[t.track] = 0; this.gap[t.track] = this.headway(); this.events.push({ kind: 'turn', train: t, station: -1 }); }
  /** On which track the visitor stands, and where. */
  private between(who: Visitor): { track: number; s: number; station: number; t: number } | null {
    for (let n = 0; n < this.file.stations.length; n++) {
      const st = this.file.stations[n]!; if (Math.abs(who.x - st.x) + Math.abs(who.z - st.z) > 140 || who.feet > st.platform - 0.5) continue; const [s, t] = metroLocal(st, who.x, who.z);
      for (const q of st.stops) if (Math.abs(t - q.t) < TRAIN.half + 0.36) { const p = trackAt(this.file.tracks[q.track]!, q.at, this.P); return { track: q.track, s: q.at + s * Math.sign(p.dx * st.hx + p.dz * st.hz), station: n, t }; }
    }
    return null;
  }
  private say(kind: MetroEvent['kind'], train: MetroTrain): void { this.events.push({ kind, train, station: train.to }); }
  private drive(t: MetroTrain, dt: number, who: Visitor | null, mine: boolean, foe: { track: number; s: number; station: number; t: number } | null): void {
    const k = t.track, st = t.to < 0 ? null : this.file.stations[t.to]!, stop = st?.stops[k], front = t.s + HALF; t.t += dt; t.fresh = false; let free = Infinity; // metres it may still go
    for (const o of this.list) if (o !== t && o.track === k && o.s > t.s) free = Math.min(free, o.s - HALF - FOLLOW - front);
    if (foe && foe.track === k && foe.s > t.s - HALF) {
      const d = foe.s - front; if (d < CLEAR * 0.6 && t.v > 0.2 || d > 0 && t.v ** 2 / (2 * HARD) > d - 2.5 || this.down > 40 && d < 160) { if (who) this.rescue(who, foe.station, foe.track, foe.t); this.say('horn', t); } else { if (this.down < dt * 1.5 && d < 260 && t.v > 1) this.say('horn', t); free = Math.min(free, d - CLEAR); }
    }
    const side = stop ? (stop.side < 0 ? 0 : 1) : 0;
    switch (t.state) {
      case 'run': {
        const to = stop ? stop.at - t.s : Infinity, need = Math.min(to, free), cap = this.limit[k]![Math.min(this.limit[k]!.length - 1, Math.floor(t.s / TRACK_STEP))]!, soft = need < Infinity ? Math.sqrt(2 * BRAKE * Math.max(0, need)) : TOP;
        const want = Math.min(cap, soft < 0.2 && to === need && to > 0 ? 0.2 : soft); t.v = t.v > want ? Math.max(want, t.v - (free < to ? HARD * 1.5 : BRAKE * 1.6) * dt) : Math.min(want, t.v + GO * dt * Math.min(1, 0.25 + t.t * 0.5));
        if (stop && to < 95 && to + t.v * dt >= 95 && to > 0) this.say('arrive', t);
        if (stop && to <= Math.max(0.004, t.v * dt)) { t.s = stop.at; t.v = 0; t.state = 'still'; t.t = 0; } else t.s += t.v * dt;
        if (t.v < 0.05 && need > 1) t.t = Math.max(t.t, 0.2); break;
      }
      case 'still': if (t.t > PAUSE) { t.state = 'opening'; t.t = 0; t.stay = DWELL; t.tries = 0; this.say('open', t); } break;
      case 'opening': t.open[side] = Math.min(1, t.open[side] + dt / (SLIDE * 0.8)); if (t.open[side] >= 1) { t.state = 'open'; t.t = 0; } break;
      case 'open': {
        // after the last train of the night it waits for its passenger to get out; and nobody drives off over somebody
        const hold = (mine && this.closed) || free < 4; if (t.t > t.stay - CHIME && t.t - dt <= t.stay - CHIME && !hold) this.say('chime', t); if (t.t > t.stay) { if (hold) { t.t = t.stay - CHIME - 0.5; break; } t.state = 'closing'; t.t = 0; } break;
      }
      case 'closing': {
        const o = t.open[side] - dt / SLIDE, door = who && o > 0.02 && o < 0.95 ? this.doorway(t, side, who) : null;
        if (door) {
          if (t.tries < 3) { t.tries++; t.state = 'opening'; t.stay = 2.6; this.say('open', t); break; }
          // the fourth time they push gently towards the nearer side
          const in_ = Math.abs(door.x) < TRAIN.half - 0.02 ? -1 : 1, x = door.x + Math.sign(door.x) * in_ * 1.1 * dt, c = door.car; who!.nudge(c.x + c.c * x + c.s * door.z, c.z - c.s * x + c.c * door.z); break;
        }
        t.open[side] = Math.max(0, o); if (t.open[side] <= 0) { t.open[side] = 0; t.state = 'ready'; t.t = 0; this.say('close', t); } break;
      }
      case 'ready': if (t.t > PAUSE && free > 3) { t.state = 'run'; t.t = 0; const o = this.order(k), n = o.indexOf(t.to); this.say('leave', t); t.to = o[n + 1] ?? -1; } break;
    }
  }
  /** Somebody is where the leaves of a door close. */
  private doorway(t: MetroTrain, side: number, who: Visitor): { car: MetroCar; x: number; z: number } | null {
    for (const c of t.cars) { const x = c.c * (who.x - c.x) - c.s * (who.z - c.z), z = c.s * (who.x - c.x) + c.c * (who.z - c.z); if (Math.abs(z) > TRAIN.pitch / 2 || (side ? x : -x) < WALL - 0.42 || (side ? x : -x) > WALL + 0.42 || Math.abs(who.feet - c.y - DECK) > 0.7) continue; if (TRAIN.doors.some((d) => Math.abs(z - d) < TRAIN.door + 0.2)) return { car: c, x, z }; }
    return null;
  }
  /** Back onto the platform, a good step from its edge. */
  private rescue(who: Visitor, station: number, track: number, from: number): void {
    const st = this.file.stations[station]!, q = st.stops[track]!, p = st.platforms[q.platform]!, near = Math.abs(p.t0 - q.t) < Math.abs(p.t1 - q.t) ? p.t0 + 1.25 : p.t1 - 1.25; void from; let [s] = metroLocal(st, who.x, who.z); s = Math.max(p.s0 + 2, Math.min(p.s1 - 2, s)); const [x, z] = metroWorld(st, s, near); who.put(x, st.platform, z); this.down = 0;
  }
  /** Every car stands on its two bogies. */
  private place(t: MetroTrain): void {
    const l = this.file.tracks[t.track]!, P = this.P, Q = this.Q; for (let i = 0; i < t.cars.length; i++) { const m = t.s + ((t.cars.length - 1) / 2 - i) * TRAIN.pitch, c = t.cars[i]!; trackAt(l, m + TRAIN.bogie, P); trackAt(l, m - TRAIN.bogie, Q); const dx = P.x - Q.x, dz = P.z - Q.z, d = Math.hypot(dx, dz); c.x = (P.x + Q.x) / 2; c.y = (P.y + Q.y) / 2; c.z = (P.z + Q.z) / 2; c.yaw = Math.atan2(-dx, -dz); c.c = Math.cos(c.yaw); c.s = Math.sin(c.yaw); c.grade = (P.y - Q.y) / d; c.pitch = Math.atan(c.grade); }
  }

  // ---------------------------------------------------------------- what a car is to somebody on foot
  mover(id: number): Carrier | undefined { if (id >= ID) for (const t of this.close) for (const c of t.cars) if (c.id === id) return c; return undefined; }
  floor(x: number, z: number, most: number): number {
    this.on = null; let g = -Infinity; if (most > 0) return g;
    for (const t of this.close) for (const c of t.cars) {
      const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 170) continue; const lx = c.c * dx - c.s * dz, lz = c.s * dx + c.c * dz, w = Math.abs(lx); if (Math.abs(lz) > TRAIN.pitch / 2 + 0.03) continue;
      if (w > WALL && !(w < EDGE + 0.12 && t.open[lx < 0 ? 0 : 1] > 0.3 && TRAIN.doors.some((d) => Math.abs(lz - d) < TRAIN.door + 0.02))) continue; // (the sill bridges the gap to the platform)
      const y = c.y + DECK - lz * c.grade; if (y <= most && y > g + 0.004) { g = y; this.on = c; }
    }
    return g;
  }
  holds(x: number, z: number, feet: number): boolean {
    if (feet > 0) return false; for (const t of this.close) for (const c of t.cars) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 140) continue; if (Math.abs(c.c * dx - c.s * dz) < WALL && Math.abs(c.s * dx + c.c * dz) < TRAIN.pitch / 2 + 0.03 && Math.abs(feet - c.y - DECK) < 1.4) return true; } return false;
  }
  push(x: number, z: number, r: number, feet: number, _over: number, out: [number, number]): boolean {
    let hit = false; out[0] = x; out[1] = z; if (feet > 0) return false;
    for (const t of this.close) for (let i = 0; i < t.cars.length; i++) {
      const c = t.cars[i]!, dx = out[0] - c.x, dz = out[1] - c.z; if (dx * dx + dz * dz > 190 || feet > c.y + DECK + TALL || feet < c.y - 2) continue; let lx = c.c * dx - c.s * dz, lz = c.s * dx + c.c * dz, moved = false; const R = r + THICK;
      const wall = (q: Seg, turn = 1) => { const ax = q[0], az = q[1] * turn, ex = q[2] - ax, ez = q[3] * turn - az, u = Math.max(0, Math.min(1, ((lx - ax) * ex + (lz - az) * ez) / (ex * ex + ez * ez || 1))), px = lx - ax - ex * u, pz = lz - az - ez * u, d = Math.hypot(px, pz); if (d < R && d > 1e-6) { lx += (px / d) * (R - d); lz += (pz / d) * (R - d); moved = true; } };
      for (const q of SIDES) wall(q); for (const q of DOORS) if (t.open[q.side] < 0.62) wall(q.seg); if (i === 0) for (const q of CAB) wall(q); if (i === t.cars.length - 1) for (const q of CAB) wall(q, -1);
      for (const q of JOINT) if ((q[1] < 0 ? i > 0 : i < t.cars.length - 1)) wall(q);
      if (moved) { out[0] = c.x + c.c * lx + c.s * lz; out[1] = c.z - c.s * lx + c.c * lz; hit = true; }
    }
    return hit;
  }
}
/** Which station somebody is in, by where they are on the map; for places without walls, such as a moving train. */
export function nearest(stations: readonly MetroStation[], x: number, z: number): number { let b = 0, d = Infinity; stations.forEach((s, i) => { const e = (s.x - x) ** 2 + (s.z - z) ** 2; if (e < d) { d = e; b = i; } }); return b; }
