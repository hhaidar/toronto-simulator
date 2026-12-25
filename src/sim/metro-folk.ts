/**
 * People below the street: they come down from the pavement and through the hall, wait where a station has room for them, get into the train when its doors open, sit and
 * stand in it, get out again and go up to the street.
 * Only around the visitor, a few dozen at most. No engine in here. Drawn by the crowd (world/crowd.ts), after everybody of the street.
 */
import { DECK, TRAIN, flightRun, flightY, metroLocal, metroWorld, type MetroFile, type MetroStation } from '../shared/metro.ts';
import { ACT, BELOW, WHO, type PedState } from './types.ts';
import type { MetroTrain, MetroTrains } from './metro-trains.ts';
import { Rand } from './util.ts';

/** A place to wait, in the world; `track` -1 = either. */
export interface FolkPerch { x: number; y: number; z: number; yaw: number; sit: boolean; lean: boolean; track: number }
/** A way through a hall, see world/metro-ways.ts: x, z and how far one can go aside. */ export interface FolkWay { street: number; stairs: number; out: boolean; pts: readonly (readonly [number, number, number])[] }
/** A place to stand about in a hall, see there as well. */ export interface FolkStay { x: number; z: number; yaw: number; pair: boolean; way: number; at: number }
const FOLK = BELOW, /** Riders and those who wait leave so many places free. */ SPARE = 4, /** So many ride at most while a station is near: trains that pass must not leave its hall empty. */ RIDERS = 34;
const IDS = 0x60000000, /** m/s */ PACE = 1.25, /** Those in a car farther than this are not made. */ SEEN = 62;
/** Where one sits and stands in a car: to the right of its middle, backwards along it, which way one looks. */
const SEATS: [number, number, number, boolean][] = [], STANDS: [number, number, number, boolean][] = [];
for (const s of [-1, 1]) for (let i = 1; i < TRAIN.doors.length; i++) { const a = TRAIN.doors[i - 1]! + TRAIN.door + 0.36, w = (TRAIN.doors[i]! - TRAIN.door - 0.36 - a) / 7; for (let k = 0; k < 7; k++) SEATS.push([s * 1.03, a + (k + 0.5) * w, (s * Math.PI) / 2, true]); }
for (const z of [-7.4, -5.2, -4.1, -1.5, 0.6, 1.6, 4.4, 5.6, 7.3]) for (const s of [-1, 1]) STANDS.push([s * (0.34 + 0.12 * Math.abs(Math.sin(z * 3))), z + s * 0.3, z * 2.1 + s, false]);

type Mode = 'stay' | 'wait' | 'come' | 'in' | 'ride' | 'out';
interface Soul {
  id: number; mode: Mode; x: number; y: number; z: number; yaw: number; speed: number; dist: number; look: number; who: number; act: number; perch: number; station: number; track: number; /** Seconds until they do what comes next. */ wait: number;
  /** Where they go, point by point: [x, y, z]. */ way: [number, number, number][]; train: MetroTrain | null; car: number; spot: readonly [number, number, number, boolean] | null; /** Already on their feet inside, in the frame of the car. */ lx: number; lz: number; held: number; /** How long the visitor has been in their way. */ stuck: number; /** So many points are left of the way once they are out of the train. */ out: number; /** So many are left where they stop for a moment, to look at the phone or at the map. */ rest: number;
}
interface Eye { x: number; y: number; z: number; yaw: number }

export class MetroFolk {
  readonly souls: Soul[] = []; private readonly rnd: Rand; private made = 0; private home = -1; private readonly known = new Map<number, Set<number>>(); private more = 0;
  constructor(private readonly file: MetroFile, private readonly trains: MetroTrains, private readonly perches: (station: number) => readonly FolkPerch[], private readonly ways: (station: number) => readonly FolkWay[] = () => [], private readonly stays: (station: number) => readonly FolkStay[] = () => [], seed = 5) { this.rnd = new Rand(seed); }
  clear(): void { this.souls.length = 0; this.known.clear(); this.home = -1; }

  private soul(o: Partial<Soul>): Soul { const r = this.rnd, h = this.hour, s: Soul = { id: IDS + this.made++, mode: 'wait', x: 0, y: 0, z: 0, yaw: 0, speed: 0, dist: 0, look: r.next(), who: h > 21 || h < 4 ? WHO.Late : r.next() < 0.45 ? WHO.Commuter : r.next() < 0.5 ? WHO.Leisure : WHO.Any, act: ACT.Idle, perch: -1, station: -1, track: 0, wait: 0, way: [], train: null, car: -1, spot: null, lx: 0, lz: 0, held: 0, stuck: 0, out: 0, rest: -1, ...o }; this.souls.push(s); return s; }
  private hour = 12;
  /** 0..1 by the hour: two rushes, quiet late at night. */
  private get busy(): number { const h = this.hour, hump = (m: number, w: number) => Math.exp(-(((h - m) / w) ** 2)); return h < 1.6 || h > 5.4 ? Math.min(1, 0.32 + 0.7 * hump(8.3, 1.3) + 0.75 * hump(17.2, 1.6) + 0.2 * hump(12.8, 2.5)) * (h < 5.4 || h > 23 ? 0.45 : 1) : 0; }

  update(dt: number, hour: number, eye: Eye, station: number): void {
    this.hour = hour; if (dt <= 0) return; const L = this.perches(station < 0 ? 0 : station), S = this.souls;
    if (station !== this.home) { // the platform fills before anybody can see it
      for (let i = S.length - 1; i >= 0; i--) if (S[i]!.mode !== 'ride' && S[i]!.mode !== 'in') S.splice(i, 1); this.home = -1; if (station >= 0 && L.length) { this.home = station; this.thin(eye); const n = this.wanted(L); for (let i = 0; i < n; i++) this.waiter(station, L, null); for (let i = 0; i < this.passing; i++) this.waiter(station, L, null, true); this.linger(station, null); this.more = 3; }
    } else if (station >= 0 && L.length) {
      // later ones come down the stairs
      if ((this.more -= dt) < 0) { this.more = 1.2 + 2.6 * this.rnd.next() / Math.max(0.2, this.busy); this.linger(station, eye); if (S.filter((s) => s.station === station && (s.mode === 'wait' || s.mode === 'come')).length < this.wanted(L) + this.passing) this.waiter(station, L, eye); }
    }
    this.crews(eye); for (let i = S.length - 1; i >= 0; i--) if (!this.live(S[i]!, dt, eye)) S.splice(i, 1);
  }
  private wanted(L: readonly FolkPerch[]): number { return Math.min(26, Math.round(Math.min(26, L.length * 0.4) * this.busy + 2)) * (this.busy ? 1 : 0); }

  /** So many are on their way through the hall. */ private get passing(): number { return this.home >= 0 && this.file.stations[this.home]!.passage !== null && this.busy ? Math.round(3 + 11 * this.busy) : 0; }

  /** Somebody new at a free place; with `eye` they come from the street instead of standing there; `amid`: they are in the hall already, some of them on the way out. */
  private waiter(n: number, L: readonly FolkPerch[], eye: Eye | null, amid = false): void {
    if (this.souls.length >= FOLK - SPARE) return; const taken = new Set(this.souls.filter((s) => s.station === n && s.mode !== 'stay').map((s) => s.perch)); let k = -1; for (let t = 0; t < 12; t++) { const q = this.rnd.int(L.length); if (!taken.has(q)) { k = q; break; } } if (k < 0) return;
    const p = L[k]!, st = this.file.stations[n]!, s = this.soul({ perch: k, station: n, track: p.track < 0 ? this.rnd.int(2) : p.track, x: p.x, y: p.y, z: p.z, yaw: p.yaw, act: this.stance(p) }); if (!eye && !amid) return;
    const leave = amid && this.rnd.next() < 0.45; if (!this.route(s, st, p.x, p.y, p.z, leave)) { this.souls.pop(); return; } s.act = ACT.Walk; if (leave) { s.mode = 'out'; s.perch = -1; } else s.mode = 'come';
    if (amid) { const l = s.way, on = l.flatMap((q, i) => (i && q[1] === st.passage && l[i - 1]![1] === st.passage ? [i] : [])); if (!on.length) { this.souls.pop(); return; } const i = on[this.rnd.int(on.length)]!, a = l[i - 1]!, b = l[i]!, u = this.rnd.next(); s.x = a[0] + (b[0] - a[0]) * u; s.y = a[1]; s.z = a[2] + (b[2] - a[2]) * u; s.yaw = Math.atan2(a[0] - b[0], a[2] - b[2]); s.way = l.slice(i); s.out = leave ? s.way.length : 0; return; }
    [s.x, s.y, s.z] = s.way.shift()!; if (!this.hidden(s, eye!)) this.souls.pop();
  }
  /** Some stand about in the hall, alone at a wall or two and two. With `eye`: only where nobody sees them appear. */
  private linger(n: number, eye: Eye | null): void {
    const Q = this.stays(n), y = this.file.stations[n]!.passage; if (!Q.length || y === null || !this.busy) return; const taken = new Set(this.souls.filter((s) => s.mode === 'stay').map((s) => s.perch)); let left = Math.min(Q.length, Math.round(2 + 8 * this.busy)) - taken.size;
    for (let t = 0; t < 24 && left > 0 && this.souls.length < FOLK - SPARE; t++) {
      let k = this.rnd.int(Q.length); if (Q[k]!.pair) k--; const two = Q[k + 1]?.pair ? 2 : 1; if (taken.has(k) || taken.has(k + 1) && two > 1) continue; if (eye && !this.hidden({ x: Q[k]!.x, y, z: Q[k]!.z }, eye)) continue; const wait = 25 + 110 * this.rnd.next(), talk = this.rnd.int(2);
      for (let j = 0; j < two; j++) { const q = Q[k + j]!; taken.add(k + j); left--; this.soul({ mode: 'stay', perch: k + j, station: n, track: this.rnd.int(2), x: q.x, y, z: q.z, yaw: q.yaw, wait: wait + j * 0.8, act: two > 1 ? (j === talk ? ACT.Talk : ACT.Idle) : [ACT.Phone, ACT.Wait, ACT.Idle, ACT.Phone][this.rnd.int(4)]! }); }
    }
  }
  /** On to the platform, by the way that passes here. */
  private leaveHall(s: Soul): boolean {
    const st = this.file.stations[s.station]!, q = this.stays(s.station)[s.perch], w = q && this.ways(s.station)[q.way], L = this.perches(s.station); if (!w || !L.length) return false;
    for (let t = 0; t < 14; t++) { const k = this.rnd.int(L.length), p = L[k]!; if (this.souls.some((o) => o !== s && o.mode !== 'stay' && o.perch === k && o.station === s.station)) continue; const track = p.track < 0 ? this.rnd.int(2) : p.track, a = this.stairs(st, track, p.x, p.z); if (!a || a.flight !== w.stairs) continue; a.way.pop(); s.track = track; s.perch = k; s.mode = 'come'; s.act = ACT.Walk; s.rest = -1; s.way = [...w.pts.slice(q.at).map((v): [number, number, number] => [v[0], st.passage!, v[1]]), ...a.way.reverse(), [p.x, p.y, p.z]]; return true; }
    s.wait = 12; return true;
  }
  private stance(p: FolkPerch): number { return p.sit ? ACT.Sit : p.lean ? ACT.Lean : [ACT.Wait, ACT.Idle, ACT.Queue, ACT.Phone][this.rnd.int(4)]!; }
  private hidden(s: { x: number; y: number; z: number }, eye: Eye): boolean { if (Math.abs(s.y - eye.y + 1.6) > 2.4) return true; const dx = s.x - eye.x, dz = s.z - eye.z; return Math.hypot(dx, dz) > 34 || dx * -Math.sin(eye.yaw) + dz * -Math.cos(eye.yaw) < -1.5; }

  /** The whole way between a place on a platform and the pavement, one way or the other, along the right-hand side of the hall. */
  private route(s: Soul, st: MetroStation, x: number, y: number, z: number, out: boolean): boolean {
    const a = this.stairs(st, s.track, x, z); if (!a) return false; const n = this.file.stations.indexOf(st), W = this.ways(n).filter((w) => w.stairs === a.flight && w.out === out), hall: [number, number, number][] = []; let up = a.flight; s.rest = -1; let rest: [number, number, number] | null = null;
    if (st.passage !== null) {
      if (!W.length) { s.way = out ? a.way : [...a.way].reverse(); if (!out) s.way.push([x, y, z]); return true; } // (a hall nobody has found a way through: they come from the head of the stairs, as before)
      const w = W[this.rnd.int(W.length)]!, L = w.pts, lane = 0.12 + 0.75 * this.rnd.next(), stop = this.rnd.next() < 0.3 ? 1 + this.rnd.int(Math.max(1, L.length - 2)) : -1; up = w.street; a.way.pop();
      L.forEach((p, i) => { const b = L[Math.max(0, i - 1)]!, c = L[Math.min(L.length - 1, i + 1)]!, l = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, still = i === stop && p[2] > 1, m = Math.min(p[2], still ? 1.7 : lane), q: [number, number, number] = [p[0] - ((c[1] - b[1]) / l) * m, st.passage!, p[1] + ((c[0] - b[0]) / l) * m]; hall.push(q); if (still) rest = q; });
    }
    // the stairs of the street, on the right as well, and some steps on the pavement
    const f = st.flights[up]!, run = flightRun(f), side = (out ? -1 : 1) * Math.min(0.55, f.width / 2 - 0.45), P = (d: number, y: number): [number, number, number] => [f.x + f.dx * d - f.dz * side, y, f.z + f.dz * d + f.dx * side], climb: [number, number, number][] = []; if (st.passage !== null) climb.push(P(run, flightY(f, run))); for (let i = f.profile.length - 2; i > 0; i--) climb.push(P(f.profile[i]![0], f.profile[i]![1])); climb.push(P(0, f.profile[0]![1]), P(-1.6 - 1.6 * this.rnd.next(), f.profile[0]![1])); if (st.passage === null) a.way.pop();
    s.way = out ? [...a.way, ...hall, ...climb] : [...climb.reverse(), ...hall, ...a.way.reverse(), [x, y, z]]; if (rest) s.rest = s.way.length - s.way.indexOf(rest) - 1; return true;
  }

  /** From a place on a platform to the nearest stairs and up them: points, the last one upstairs, and which stairs these are. */
  private stairs(st: MetroStation, track: number, x: number, z: number): { way: [number, number, number][]; flight: number } | null {
    const p = st.platforms[st.stops[track]!.platform]!, [s, t] = metroLocal(st, x, z), edge = st.stops[track]!.t, near = Math.abs(p.t0 - edge) < Math.abs(p.t1 - edge) ? p.t0 : p.t1, inward = near === p.t0 ? 1 : -1, lane = near + inward * (p.t1 - p.t0 < 7 && st.kind !== 'side' ? 0.78 : 1.35), on = st.stops[track]!.platform; let best: { d: number; s: number; t: number; f: MetroStation['flights'][number]; run: number } | null = null;
    for (const f of st.flights) { if (f.platform !== on || (st.passage === null ? f.kind !== 'street' : f.kind !== 'platform')) continue; const run = flightRun(f), [a, b] = metroLocal(st, f.x + f.dx * (run + 0.7), f.z + f.dz * (run + 0.7)), d = Math.abs(a - s); if (!best || d < best.d) best = { d, s: a, t: b, f, run }; } if (!best) return null;
    const { f, run } = best, at = (d: number): [number, number, number] => [f.x + f.dx * d, flightY(f, d), f.z + f.dz * d], P = (a: number, b: number): [number, number, number] => { const [X, Z] = metroWorld(st, a, b); return [X, st.platform, Z]; }, out: [number, number, number][] = [];
    // along the lane, clear of columns and benches; behind a wall the stairs open in a bay
    const turn = best.s + (Math.abs(best.t) > Math.abs(p.t0) && Math.abs(best.t) > Math.abs(p.t1) ? Math.sign(metroLocal(st, f.x + f.dx * (run + 1.9), f.z + f.dz * (run + 1.9))[0] - best.s) * 1.1 : 0); out.push(P(s, lane), P(turn, lane), P(turn, best.t)); if (Math.abs(turn - best.s) > 0.1) out.push(P(best.s, best.t));
    out.push(at(run)); for (let i = f.profile.length - 2; i > 0; i--) out.push(at(f.profile[i]![0])); out.push(at(st.passage === null ? run * 0.35 : 0)); if (st.passage !== null) out.push([f.x - f.dx * 2.6, st.passage, f.z - f.dz * 2.6]); return { way: out, flight: st.flights.indexOf(f) };
  }

  /** Those who ride farthest away make room; never in the car somebody stands in. */
  private thin(eye: Eye): void { const l = this.souls.filter((s) => s.mode === 'ride').sort((a, b) => Math.hypot(b.x - eye.x, b.z - eye.z) - Math.hypot(a.x - eye.x, a.z - eye.z)); for (const s of l.slice(0, Math.max(0, l.length - RIDERS))) if (Math.hypot(s.x - eye.x, s.z - eye.z) > 14 || Math.abs(s.y + 1.6 - eye.y) > 2.4) this.souls.splice(this.souls.indexOf(s), 1); }
  /** People in the cars near the eye; those of a car far away are forgotten. */
  private crews(eye: Eye): void {
    let left = (this.home >= 0 ? RIDERS : FOLK - 4) - this.souls.filter((s) => s.mode === 'ride').length;
    for (const t of this.trains.close) t.cars.forEach((c, i) => {
      const d = Math.hypot(c.x - eye.x, c.z - eye.z), k = this.known.get(t.id) ?? new Set<number>(); if (d > SEEN || k.has(i) || !this.busy) return; k.add(i); this.known.set(t.id, k); /* (a car that finds no more places stays empty: nobody may appear in it later, close by) */ let n = Math.round((1 + this.busy * (3 + 5 * this.rnd.next())) * (this.home >= 0 ? 0.6 : 1)); while (n-- > 0 && left-- > 0 && this.souls.length < FOLK - 4) { const spot = this.place(t, i, this.rnd.next() < 0.72, eye); if (!spot) break; const s = this.soul({ mode: 'ride', train: t, car: i, spot, lx: spot[0], lz: spot[1] }); this.seated(s); }
    });
    for (const id of this.known.keys()) if (!this.trains.list.some((t) => t.id === id)) this.known.delete(id);
  }
  private place(t: MetroTrain, car: number, sit: boolean, eye: Eye | null): (typeof SEATS)[number] | null {
    const c = t.cars[car]!, used = this.souls.filter((s) => s.train === t && s.car === car && s.spot).map((s) => s.spot!); const ex = eye ? c.c * (eye.x - c.x) - c.s * (eye.z - c.z) : 1e9, ez = eye ? c.s * (eye.x - c.x) + c.c * (eye.z - c.z) : 1e9;
    for (const L of sit ? [SEATS, STANDS] : [STANDS, SEATS]) for (let i = 0; i < 9; i++) { const q = L[this.rnd.int(L.length)]!; if (car === 0 && q[1] < -8 || car === t.cars.length - 1 && q[1] > 8) continue; if (used.some((u) => Math.hypot(u[0] - q[0], u[1] - q[1]) < 0.55) || Math.hypot(q[0] - ex, q[1] - ez) < 0.9) continue; return q; } return null;
  }
  private seated(s: Soul): void { s.mode = 'ride'; s.speed = 0; s.act = s.spot![3] ? ACT.Sit : [ACT.Idle, ACT.Phone, ACT.Wait][this.rnd.int(3)]!; s.station = -1; s.perch = -1; s.way = []; }
  private inCar(s: Soul, lx: number, lz: number, yaw: number): void { const c = s.train!.cars[s.car]!; s.x = c.x + c.c * lx + c.s * lz; s.z = c.z - c.s * lx + c.c * lz; s.y = c.y + DECK - lz * c.grade; s.yaw = c.yaw + yaw; }

  private live(s: Soul, dt: number, eye: Eye): boolean {
    s.held = Math.max(0, s.held - dt); const T = this.trains; if (s.train && !T.list.includes(s.train)) return false;
    switch (s.mode) {
      case 'ride': {
        const t = s.train!, c = t.cars[s.car]!; if (Math.hypot(c.x - eye.x, c.z - eye.z) > SEEN + 30) { this.known.get(t.id)?.delete(s.car); return false; } this.inCar(s, s.lx, s.lz, s.spot![2]); s.speed = 0;
        // some get out: decided once at every stop
        if (t.state === 'open' && t.t < 0.2 && s.wait <= 0) { s.wait = 40; if (this.rnd.next() < 0.3 && t.to >= 0) { const st = this.file.stations[t.to]!, side = st.stops[t.track]!.side, door = this.door(s.lz); s.mode = 'out'; s.spot = null; s.station = t.to; s.track = t.track; s.held = 0.3 + 2.2 * this.rnd.next(); s.act = ACT.Idle; const X = (lx: number, lz: number): [number, number, number] => { const k = t.cars[s.car]!; return [k.x + k.c * lx + k.s * lz, st.platform, k.z - k.s * lx + k.c * lz]; }; const m = X(side * 2.35, door); s.way = []; this.route(s, st, m[0], m[1], m[2], true); s.way = [X(0, door), X(side * 1.6, door), m, ...s.way]; s.out = s.way.length - 3; } }
        s.wait -= dt; return true;
      }
      case 'stay': { if ((s.wait -= dt) > 0) return true; return this.leaveHall(s); }
      case 'wait': {
        if (!this.busy && !(s.wait > 0) && !T.at(s.station, s.track) && this.rnd.next() < dt / 12) { if (!this.route(s, this.file.stations[s.station]!, s.x, s.y, s.z, true)) return false; s.mode = 'out'; s.out = s.way.length; s.perch = -1; s.act = ACT.Walk; return true; } // the last train has gone
        const t = T.at(s.station, s.track); if (s.wait > 0) { if ((s.wait -= dt) <= 0) this.enter(s); return true; }
        if (t && t.state === 'open' && t.to === s.station && t.t > 1.2 && t.t < 1.2 + dt * 1.5 && this.rnd.next() < 0.8) s.wait = 0.4 + 5 * this.rnd.next(); return true;
      }
      default: {
        const walking = this.walk(s, dt, eye); if (walking) return true;
        if (s.mode === 'come') { const p = this.perches(s.station)[s.perch]; if (!p) return false; s.mode = 'wait'; s.speed = 0; s.act = this.stance(p); s.x = p.x; s.z = p.z; s.y = p.y; s.yaw = p.yaw; return true; }
        if (s.mode === 'in') { this.seated(s); s.lx = s.spot![0]; s.lz = s.spot![1]; return true; }
        // back in the street: gone as soon as nobody looks. Whoever is watched for long has met their friend and goes down again
        s.speed = 0; s.act = ACT.Phone; if (this.hidden(s, eye)) return false; if ((s.stuck += dt) < 14 + 30 * s.look || s.station < 0 || s.station !== this.home || !this.busy) return true;
        { const L = this.perches(s.station), k = L.length ? this.rnd.int(L.length) : -1, p = L[k]; s.stuck = 0; if (!p || this.souls.some((o) => o.mode !== 'stay' && o.perch === k && o.station === s.station)) return true; s.track = p.track < 0 ? this.rnd.int(2) : p.track; if (!this.route(s, this.file.stations[s.station]!, p.x, p.y, p.z, false)) return true; s.way.shift(); s.mode = 'come'; s.perch = k; s.train = null; s.out = 0; return true; }
      }
    }
  }
  private door(lz: number): number { return TRAIN.doors.reduce((a, d) => (Math.abs(d - lz) < Math.abs(a - lz) ? d : a), TRAIN.doors[0]! as number); }
  /** From the platform to the nearest door that is not crowded, and to a place inside. */
  private enter(s: Soul): void {
    const t = this.trains.at(s.station, s.track); if (!t || t.state !== 'open' || t.to !== s.station) return; const st = this.file.stations[s.station]!, side = st.stops[s.track]!.side; let best = 1e9, car = 0, door = 0;
    t.cars.forEach((c, i) => { const lz = c.s * (s.x - c.x) + c.c * (s.z - c.z); for (const d of TRAIN.doors) { const e = Math.abs(d - lz) + Math.abs(Math.sin(s.id * 1.7 + d)) * 1.5; if (e < best) { best = e; car = i; door = d; } } });
    const c = t.cars[car]!, X = (lx: number, lz: number): [number, number, number] => [c.x + c.c * lx + c.s * lz, st.platform, c.z - c.s * lx + c.c * lz], a = X(side * 2.45, door), far = Math.hypot(a[0] - s.x, a[2] - s.z) + 3; if (t.stay - t.t < far / PACE + 1) return; const spot = this.place(t, car, this.rnd.next() < 0.6, null); if (!spot) return;
    s.mode = 'in'; s.train = t; s.car = car; s.spot = spot; s.act = ACT.Walk; s.way = [a, X(side * 1.5, door), X(side * 0.1, door), X(spot[0] * 0.3, spot[1]), X(spot[0], spot[1])]; const k = this.known.get(t.id) ?? new Set<number>(); k.add(car); this.known.set(t.id, k); s.perch = -1;
  }
  /** One step on the way. False at its end. */
  private walk(s: Soul, dt: number, eye: Eye): boolean {
    if (s.held > 0) { s.speed = 0; s.act = s.rest === s.way.length ? ACT.Phone : ACT.Idle; if (s.mode === 'out' && s.train) this.stay(s); return true; }
    const t = s.train, moving = t && t.state !== 'open' && t.state !== 'opening' && t.state !== 'closing' && t.state !== 'still';
    if (s.mode === 'in' && moving && t) { const c = t.cars[s.car]!, lx = c.c * (s.x - c.x) - c.s * (s.z - c.z); if (Math.abs(lx) < TRAIN.half) { this.seated(s); s.lx = s.spot![0]; s.lz = s.spot![1]; return true; } s.train = null; s.spot = null; s.mode = 'wait'; s.act = ACT.Idle; s.speed = 0; return true; }
    const g = s.way[0]; if (!g) return false; const dx = g[0] - s.x, dy = g[1] - s.y, dz = g[2] - s.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, dy), step = PACE * (0.9 + 0.25 * s.look) * (Math.abs(dy) > 0.3 ? 0.62 : 1) * dt;
    // not into the visitor
    const ex = eye.x - s.x, ez = eye.z - s.z, e = Math.hypot(ex, ez); if (e < 0.85 && Math.abs(eye.y - 1.6 - s.y) < 1 && ex * dx + ez * dz > 0) { if ((s.stuck += dt) < 1.8) { s.speed = 0; s.act = ACT.Idle; return true; } } else if (e > 1.3) s.stuck = 0;
    s.act = ACT.Walk; s.speed = PACE; if (flat > 0.02) { const want = Math.atan2(-dx, -dz), a = ((((want - s.yaw + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; s.yaw += a * Math.min(1, dt * 8); }
    if (d <= step) { s.x = g[0]; s.y = g[1]; s.z = g[2]; s.way.shift(); if (s.mode === 'out' && s.way.length <= s.out) s.train = null; if (s.rest > 0 && s.way.length === s.rest) s.held = 5 + 16 * this.rnd.next(); } else { const k = step / d; s.x += dx * k; s.y += dy * k; s.z += dz * k; } s.dist += step; return true;
  }
  private stay(s: Soul): void { if (s.train!.state === 'run') { s.mode = 'ride'; s.spot = STANDS[0]!; s.lx = s.spot[0]; s.lz = s.spot[1]; } }

  /** Appends them to the people of the street; from farther away only those on the pavement and on the first steps, above `least`: they must not vanish when somebody walks off. */
  write(o: PedState, n: number, end: number, least = -Infinity): number {
    for (const s of this.souls) { if (n >= end) break; if (s.y < least) continue; o.id[n] = s.id; o.x[n] = s.x; o.y[n] = s.y; o.z[n] = s.z; o.yaw[n] = s.yaw; o.speed[n] = s.speed; o.action[n] = s.act; o.dist[n] = s.dist; o.look[n] = s.look; o.who[n] = s.who; o.flags[n] = 0; o.mate[n] = 0; o.load[n] = 0; o.done[n] = 0; n++; } return n;
  }
}
