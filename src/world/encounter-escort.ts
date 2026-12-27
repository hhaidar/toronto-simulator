/**
 * Somebody known leaves a house, and a car waits at the kerb: guards at the door and by the car, a handful of people on the pavement. They come out, wave, shake
 * hands, somebody takes a picture with them, the guards walk along to the car, one opens the door in the back, they wave once more and get in, and the car goes back
 * into the traffic. The star of an evening and the premier of a day's appointment are the same scene with other people and another car. Where the simulation knows neither
 * the door nor the kerb they come down steps, a guard beside them, and the car has a drive of its own (encounter-steps.ts).
 */
import type { EncounterPlace } from '../shared/encounter-places.ts';
import { BOARD, DOOR, PROVINCE, SUV_SEAT, WAGON_SEAT } from '../shared/cab.ts';
import { cabinIndex, CABINS } from '../models/vehicles/kit/cabins.ts';
import { isOpen } from '../sim/doors.ts';
import { DO as KERB, type Kerb } from '../sim/kerb.ts';
import { PASS, type Room } from '../sim/peds.ts';
import { washed } from '../sim/rare.ts';
import { ACT, DIMS, SEATED, VFLAG, VT, WHO } from '../sim/types.ts';
import type { Rand } from '../sim/util.ts';
import { SHAKE } from './asks.ts';
import { Drive, Way } from './encounter-steps.ts';
import { Actor, Audience, CLOSE, DO, FAR, NEAR, toward, type Eye, type Look, type Motions, type Onlooker, type Scene, type Show, type Town, type V3 } from './encounter-people.ts';
import { hash1, hashU3 } from './passengers.ts';

interface Cast { /** whom it is about */ figure: Look; guards: readonly Look[]; /** the same at less than ten degrees */ cold?: readonly Look[]; car: number; cabin: 'police' | 'chauffeur'; /** VehicleState.tint: which of the paints */ tint: number; seat: typeof SUV_SEAT; /** seconds that they wait inside at the most, with nobody near */ patience: number }
const BLACK = 0x17171a;
const CASTS: Record<'star' | 'premier', Cast> = {
  /** a singer: cropped hair, a short beard, plain and dear clothes; broad men in black suits */
  star: { figure: { body: 'e1', top: 0xcdbfa4, legs: 0x1c1d20 }, guards: [{ body: 'g21', top: BLACK, legs: BLACK }, { body: 'g21', top: BLACK, legs: BLACK, hair: 0x15110f, skin: 5 }, { body: 'm02', top: BLACK, legs: BLACK }], car: VT.Chauffeur, cabin: 'chauffeur', tint: 0.5, seat: WAGON_SEAT, patience: 200 },
  /** the head of a government: cheerful, heavy, fair hair, a dark suit; officers of the province in uniform */
  premier: { figure: { body: 'g22', top: 0x161b27, legs: 0x161b27, hair: 0xe2cda0 }, guards: [{ tag: 'police', nth: 0 }, { tag: 'police', nth: 1 }, { tag: 'police', nth: 2 }], /* the women among them have short sleeves */ cold: [{ tag: 'police male', nth: 0 }, { tag: 'police male', nth: 1 }], car: VT.Police, cabin: 'police', tint: PROVINCE, seat: SUV_SEAT, patience: 200 },
};
/** What happens one after the other. */
export const PART = { Inside: 0, Out: 1, Hello: 2, Over: 3, Greets: 4, Bye: 5, Along: 6, Turns: 7, Up: 8, In: 9, Leaves: 10, Home: 11 } as const;
const NAMES = ['waits inside', 'comes out', 'waves at the door', 'walks over', 'shakes hands, pictures', 'waves', 'walks to the car', 'waves by the car', 'steps up to the door', 'gets in', 'drives off', 'the others go in'] as const;
/** The clip for getting into a car runs from the hand on the shut door to the seat. Whoever opens for somebody else plays it up to here, and that one goes on from here: where they stand then, from where it began (away from the car, to its back). */
const WIDE = BOARD.open + DOOR + 0.03, STEP = [-0.05, -0.25] as const;
const smooth = (a: number, b: number, t: number): number => { const q = Math.max(0, Math.min(1, (t - a) / (b - a))); return q * q * (3 - 2 * q); }, wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Where one stands who holds the open door: beyond its edge, from the middle of the car. */ const LEAF = [2.14, 0.4] as const;
/** Where the phone is held for a picture of oneself, as seen by whoever holds it. */ const PHONE: V3 = [0.13, 1.66, -0.5];

/** One of the cast: which clip they stand in, and what they do and look at. */
class Part extends Actor {
  act: number = ACT.Idle; does: number = DO.Look; see: V3 | null = null; clock = 0; /** see `beat` in asks.ts */ beat: number | undefined; /** for a guard: seconds until they look somewhere else, and where they are to stand */ t = 0; way: [number, number, number] | null = null; /** on steps: on the way there, or standing so high above the pavement */ stairs: Way | null = null; high = 0;
  move(t: Town, close: boolean, motions: Motions): void { if (this.i < 0) return; this.pose(t, this.act); if (this.see && close) motions(this.id, this.does, this.see, this.does === DO.Shake ? this.clock : this.beat); }
}
/** One of those who stand there meets them: comes up, shakes hands or takes a picture, and goes back. */ interface Visit { o: Onlooker; what: 'shake' | 'picture'; step: number; t: number; side: number }

/** The door and the place at the kerb that belong to a place. */
function find(t: Town, p: EncounterPlace, type: number): { door: number; bay: number; car: V3; yaw: number; side: number } | null {
  const E = t.entries, K = t.kerb; if (!E || !K || !p.door || !p.car) return null; const D = E.doors, B = K.bays; let door = -1, bay = -1, best = 4, car: V3 = [0, 0, 0], yaw = 0; for (let d = 0; d < D.n; d++) { const q = Math.hypot(D.x[d]! - p.door[0], D.z[d]! - p.door[1]); if (q < best && D.close[d]! > 0) { best = q; door = d; } } // (doors move by a metre or three when the city is built anew)
  best = 4; for (let b = 0; b < B.n; b++) if (!B.taxis[b]) { K.tr.sample(B.el[b]!, B.s[b]! - DIMS[type]!.length / 2); const P = K.tr.P, off = K.off(b, type), x = P[0]! - P[4]! * off, z = P[2]! + P[3]! * off, q = Math.hypot(x - p.car[0], z - p.car[1]); if (q < best) { best = q; bay = b; car = [x, 0, z]; yaw = Math.atan2(-P[3]!, -P[4]!); } }
  return door < 0 || bay < 0 ? null : { door, bay, car, yaw, side: Math.sign(B.kerb[bay]!) };
}
const beside = (x: number, z: number, a: readonly [number, number], b: readonly [number, number]): number => { const dx = b[0] - a[0], dz = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(a[0] + dx * u - x, a[1] + dz * u - z); };
/** A number for the car with which nobody but the driver sits in it, see `cbWho` in cabin.wgsl. */
function alone(type: number, cabin: 'police' | 'chauffeur', next: () => number): number {
  const c = cabinIndex(cabin) - 1, odds = CABINS[cabin].odds; for (let k = 0; ; k++) { const id = next(), seed = Math.floor(Math.fround((washed(type, id) * 0.61803) % 1) * 16777216) >>> 0; if (k > 60 || [1, 2, 3].every((seat) => hash1(hashU3(seed, seat + 64 * c, 71), 1) >= odds[seat === 1 ? 2 : 3]!)) return id; }
}

export class Escort implements Scene {
  over = false; near = 999; readonly show: Show = { see: [0, 1.7, 0], along: 0, applaud: 0.02, photo: 0.4, wave: 0.05, beat: 9 }; readonly cast: [number, Look][] = [];
  /** PART, and for how long; since the beginning */ part: number = PART.Inside; time = 0; clock = 0; /** what began when, for whoever films it */ readonly log: [name: string, seconds: number][] = []; visit: Visit | null = null; /** who could not get through */ private readonly asked: number[] = []; private readonly todo: Visit['what'][]; private wait = 0; private stage = 0; private gaze = 0; private aboard = false; /** how near the walker has come */ private best = 1e9; private gone = -1; private place_ = -1; private room: Actor | null = null;
  /** The one who opens the door: 0 not yet, 1 on the way, 2 beside it, 3 opens, 4 goes round it, 5 shows the way in, 6 and 7 push it shut, 8 lets go, 9 has stepped back */ private opens = 0; private shove = 0; private pull = 0; private climb = 0; private low = 0;

  private constructor(readonly name: 'star' | 'premier', private readonly t: Town, private readonly r: Rand, readonly place: EncounterPlace, private readonly C: Cast, readonly guards: Part[], readonly crowd: Audience, private readonly door: number, private readonly out: number, private readonly front: readonly [number, number], private readonly car: { id: number; x: number; z: number; yaw: number; side: number }, /** seconds until they come out, or -1: when somebody is there to see it */ private start: number) { this.todo = start >= 0 || r.next() < 0.5 ? ['shake', 'shake', 'picture'] : ['shake', 'picture', 'shake', 'shake']; }
  figure: Part | null = null; /** the car, if it stands on a drive */ private own: Drive | null = null; private way: Way | null = null; private second = false;
  /** The car as the scene handles it. */ private get K(): Pick<Kerb, 'find'> & Record<'doing' | 'flags' | 'fare' | 't', { [i: number]: number }> { return this.own ?? this.t.kerb!; }

  /** `start`: seconds until they come out; without it they wait until somebody is near. `force`: a van that stands there or is on its way has to go, whoever sees it. */
  static begin(t: Town, r: Rand, p: EncounterPlace, start = -1, force = false): Escort | null {
    const name = p.act as 'star' | 'premier', C = CASTS[name], st = p.steps, at = !st ? find(t, p, C.car) : p.car && p.drive ? { door: -1, bay: -1, car: [p.car[0], 0, p.car[1]] as V3, yaw: p.car[2], side: 1 } : null, F = t.folk, K = t.kerb, E = t.entries; if (!at || !K || !E || (!st && !force && (!isOpen(E.doors, at.door, t.ctx.hour) || !isOpen(E.doors, at.door, t.ctx.hour + 0.4))) || (!st && !K.on[at.bay])) return null; if (force && !st) Escort.clear(K, at.bay); if (!st && (K.count[at.bay] || K.from[at.bay]! >= 0)) return null;
    const D = E.doors, d = at.door, top = st?.out.at(-1), foot = st?.down.at(-1), X = foot ? foot[0] : D.x[d]!, Z = foot ? foot[1] : D.z[d]!, nx = foot ? Math.sign(Math.round(foot[0] - top![0])) : D.nx[d]!, nz = foot ? Math.sign(Math.round(foot[1] - top![1])) : D.nz[d]!, out = Math.atan2(-nx, -nz); if (!st) E.place(d, 1.7, true); const front: [number, number] = top ? [top[0], top[1]] : [E.X, E.Z], w = F.w, car = { id: 0, x: at.car[0], z: at.car[2], yaw: at.yaw, side: at.side }, by = Escort.by(car, C.seat.at[0] + 0.25, C.seat.at[1]), back = Escort.by(car, 1.7, 2.4);
    const taken = (x: number, z: number): boolean => beside(x, z, by, [p.x, p.z]) < 1.15 || Math.hypot(x - by[0], z - by[1]) < 1.9 || Math.hypot(x - back[0], z - back[1]) < 0.9 || beside(x, z, [p.x, p.z], front) < 1.05 || beside(x, z, front, [X, Z]) < 1.4, a = new Audience(t, r, p.x, p.z, p.yaw, 1.9, taken); if (a.prepare(6 + r.int(4)) < 6 || F.crowded(p.x, p.z, 0.9, F.n)) return null;
    const team = (t.ctx.temp < 10 && C.cold) || C.guards, me = new Escort(name, t, r, p, C, [], a, d, out, front, car, start), ok = (x: number, z: number): boolean => !w.net.road.at(x, z) && !w.noGo.at(x, z) && !w.bump(x, z, 0.3) && w.stands(x, z, 0.3);
    // one by the car, one at the door, one where they will stand and talk
    const post = (list: [number, number][], yaw: number, act: number): void => { for (const [x, z] of team[me.guards.length] ? list : []) { if (!ok(x, z) || me.guards.some((g) => Math.hypot(g.x - x, g.z - z) < 0.9)) continue; const g = me.hire(x, z, yaw, team[me.guards.length]!, act); if (g) { g.t = r.range(0, 3); me.guards.push(g); } return; } };
    post([[1.62, 2.35], [1.7, 1.9], [1.9, 2.6]].map(([a, b]) => Escort.by(car, a!, b!)), car.yaw - (car.side * Math.PI) / 2, ACT.Idle); if (!me.guards.length) return null; if (!st) post([1.5, -1.5, 2.1, -2.1].map((k) => [X + nx * 0.75 + nz * k, Z + nz * 0.75 - nx * k]), out, ACT.Idle); const s = Math.sin(p.yaw), c = Math.cos(p.yaw); post([[0.7, 1.35], [-0.7, 1.35], [1.4, 0.9], [-1.4, 0.9]].map(([a, b]) => [p.x + c * a! + s * b!, p.z - s * a! + c * b!]), p.yaw, ACT.Idle);
    a.fill(); me.show.see = st ? [front[0], 2.2, front[1]] : [X, 1.6, Z]; if (st) { car.id = alone(C.car, C.cabin, () => K.tr.nextId++); me.own = new Drive(t, car.id, C.car, C.tint, car.x, car.z, car.yaw, p.drive!); return me; }
    const v = K.one(at.bay, 0, C.car); K.count[at.bay] = Math.max(1, K.count[at.bay]!); K['tint'][v] = C.tint; K.id[v] = car.id = alone(C.car, C.cabin, () => K.tr.nextId++); car.x = K.x[v]!; car.z = K.z[v]!; car.yaw = K.yaw[v]!; return me;
  }
  /** What stands in the bay makes room, if the walker does not see it go: by day that is often a van, since deliveries begin close to the visitor (deliver.ts), and the scene would not be there. `fresh`: they have only just come by the map and have not seen anything yet; otherwise neither the van nor its driver may be in view. */
  static vacate(t: Town, p: EncounterPlace, fresh: boolean): void { const at = p.door ? find(t, p, CASTS[p.act as 'star' | 'premier'].car) : null; if (at && (fresh || Escort.unseen(t, at.bay))) Escort.clear(t.kerb!, at.bay); }
  private static unseen(t: Town, bay: number): boolean {
    const K = t.kerb!, L = t.loads, F = t.folk; for (let i = 0; i < K.n; i++) if (K.bay[i] === bay && !t.ctx.hidden(K.x[i]!, K.z[i]!, NEAR, FAR)) return false;
    if (L) for (let k = 0; k < L.bay.length; k++) if (L.out[k] && L.bay[k] === bay) { const i = F.find(L.man[k]!, 0); if (i >= 0 && !t.ctx.hidden(F.x[i]!, F.z[i]!, NEAR, FAR)) return false; } return true;
  }
  private static clear(K: Kerb, bay: number): void { const v = K.from[bay]!; if (v >= 0) { if (K.tr.alive[v]) K.tr.unmoor(v); K.from[bay] = -1; } for (let i = K.n - 1; i >= 0; i--) if (K.bay[i] === bay) K['drop'](i); }
  /** From the middle of the car, x to the side of the kerb and z to its back, to the ground. */
  private static by(c: { x: number; z: number; yaw: number; side: number }, x: number, z: number): [number, number] { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), q = x * c.side; return [c.x + k * q + s * z, c.z - s * q + k * z]; }
  private at(x: number, z: number): [number, number] { return Escort.by(this.car, x, z); }
  private hire(x: number, z: number, yaw: number, look: Look, act: number): Part | null { const F = this.t.folk; let i = F.hire(x, z, yaw, 0, 0, WHO.Late); for (let k = 0; k < 4 && i >= 0 && (F.id[i]! % 9 === 4 || F.id[i]! % 40 === 13); k++) { F.dismiss(i); i = F.hire(x, z, yaw, 0, 0, WHO.Late); } /* (these walk with a phone, see clipFor in crowd.ts) */ if (i < 0) return null; const q = new Part(F.id[i]!); q.at = q.i = i; q.x = x; q.z = z; q.yaw = yaw; q.act = act; this.cast.push([q.id, look]); return q; }
  private go(part: number, wait: number): void { this.part = part; this.clock = 0; this.wait = wait; this.log.push([NAMES[part]!, Math.round(this.time * 10) / 10]); }

  step(dt: number, eye: Eye, wet: boolean, motions: Motions): void {
    const { t, show: S } = this, f = this.figure; if (f && !f.find(t) && !this.aboard) { this.end(); return; }
    for (let k = this.guards.length - 1; k >= 0; k--) if (!this.guards[k]!.find(t)) this.guards.splice(k, 1); if (this.room) { if (this.room.find(t)) this.room.hide(t); else this.room = null; }
    this.own?.step(dt, t.vehicles, eye); const v = this.K.find(this.car.id); if (dt > 0) { this.time += dt; this.clock += dt; this.wait -= dt; this.act(dt, v, eye, wet); if (!this.over) this.watch(dt, v); } if (this.over) return;
    const m = this.figure && !this.aboard ? this.figure : null, [cx, cz] = this.at(0, 0.6); if (m) S.see = [m.x, m.y + 1.62, m.z]; else if (this.aboard) S.see = v >= 0 ? [cx, 1.4, cz] : this.away(cx, cz);
    this.near = Math.hypot((m ?? this.place).x - eye.x, (m ?? this.place).z - eye.z); const close = this.near < CLOSE; m?.move(t, close, motions); for (const g of this.guards) g.move(t, close, motions); this.keep();
    const P = this.part, hi = P === PART.Hello || P === PART.Bye || P === PART.Turns || (P === PART.Leaves && this.gone < 0); S.wave = hi ? 0.45 : P < PART.Hello ? 0 : 0.08; S.photo = P < PART.Out ? 0.08 : P >= PART.Home ? 0.05 : hi ? 0.35 : 0.5; S.applaud = P === PART.Hello ? 0.15 : 0.02;
  }
  /** Where the car is once it drives. */
  private away(x: number, z: number): V3 { const V = this.t.vehicles; return this.place_ >= 0 && V ? [V.x[this.place_]!, 1.2, V.z[this.place_]!] : [x, 1.4, z]; }
  /** Where the car is in the list of all, or -1. */
  private index(): number { const V = this.t.vehicles; if (!V) return -1; let i = this.place_; if (i < 0 || i >= V.count || V.id[i] !== this.car.id) { i = -1; for (let k = 0; k < V.count; k++) if (V.id[k] === this.car.id) { i = k; break; } this.place_ = i; } return i; }
  /** Who sits in the back stays there when the car is back in the traffic: the simulation only knows that of taxis. */
  private keep(): void { const V = this.t.vehicles, i = this.aboard ? this.index() : -1; if (V && i >= 0) V.flags[i] = V.flags[i]! | SEATED[this.car.side < 0 ? 3 : 2]!; }

  /** Nobody else brushes past whoever it is about, nor past the guards; whoever has been called may come close. */
  get rooms(): Room[] { const F = this.t.folk, f = this.figure && !this.aboard && this.figure.i >= 0 ? this.figure : null, all = f ? [f, ...this.guards] : this.guards, own = new Set(all.map((q) => q.id)); if (this.visit) own.add(this.visit.o.id); const list = all.filter((q) => q.i >= 0).map((q) => ({ x: F.x[q.i]!, z: F.z[q.i]!, r: q === f ? 0.72 : 0.5, own })); if (this.part === PART.Out) list.push({ x: this.front[0], z: this.front[1], r: 0.9, own }); /* and before the door, while they come out */ return list; }

  private send(p: Part, to: readonly [number, number], pass: number, pace: number): void { this.t.folk.send(p.i, to[0], to[1], pass, pace); }
  /** The last centimetres, while turning. True once they stand there. */
  private settle(p: { i: number }, x: number, z: number, yaw: number, dt: number): boolean { const F = this.t.folk, i = p.i, m = 0.45 * dt, dx = x - F.x[i]!, dz = z - F.z[i]!, l = Math.hypot(dx, dz); F.stand(i, yaw); if (l > 1e-4) { const k = Math.min(1, m / l); F.x[i] = F.x[i]! + dx * k; F.z[i] = F.z[i]! + dz * k; } return l < 0.012 && Math.abs(wrap(F.yaw[i]! - yaw)) < 0.06; }

  private act(dt: number, v: number, eye: Eye, wet: boolean): void {
    const { t, r } = this, F = t.folk, E = t.entries!, K = this.K, st = this.place.steps, f = this.figure, P = this.part; if ((P < PART.Leaves && v < 0) || (this.start < 0 && P !== PART.Home && Math.hypot(this.place.x - eye.x, this.place.z - eye.z) > FAR + 40)) { this.end(); return; } // the car is gone, or the walker is
    if (f) { f.act = ACT.Idle; f.does = DO.Look; if ((this.gaze -= dt) < 0) { this.gaze = r.range(1.4, 3.2); const l = this.crowd.all.filter((o) => o.here), o = l[r.int(Math.max(1, l.length))]; f.see = o ? [o.x, o.y + 1.62, o.z] : null; } }
    if (P === PART.Inside) {
      const q = Math.hypot(this.place.x - eye.x, this.place.z - eye.z), seen = t.ctx.inSight(this.place.x, this.place.z); this.best = Math.min(this.best, q); if (this.start < 0 && q > Math.max(75, this.best + 40) && !seen) { this.end(); return; } /* the walker has gone another way */ if (this.start >= 0 ? this.time < this.start : !((q < 60 && this.time > 6 && seen) || this.time > this.C.patience)) return; if ((!st && !E.free(this.door, true)) || (F.crowded(this.front[0], this.front[1], 0.5, F.n) && this.clock < 40)) return;
      if (st) { const g = this.enter(this.C.figure); if (!g) { if (this.clock > 60) this.end(); return; } this.figure = g; this.way = new Way(F, g.i, st.out, 1.15); this.go(PART.Out, 40); return; }
      E.inside(this.door); const g = this.hire(E.X, E.Z, this.out, this.C.figure, ACT.Idle); if (!g) { if (this.clock > 60) this.end(); return; } this.figure = g; this.stage = 0; E.start(F, g.i, this.door, true); this.go(PART.Out, 25);
    } else if (!f) return;
    else if (P === PART.Out && st) { f.see = null; if (this.way!.step(f.i) || this.wait < 0) { this.way = null; f.high = st.out.at(-1)![2]; F.stand(f.i, toward(f.x, f.z, this.place.x, this.place.z)); this.go(PART.Hello, 3.6); } }
    else if (P === PART.Out) { f.see = null; this.stage = E.lead(F, f.i, this.door, true, this.stage, 1.7); if (this.stage > 1 || this.wait < 0) { F.stand(f.i, toward(f.x, f.z, this.place.x, this.place.z)); this.go(PART.Hello, 2.8); } }
    else if (P === PART.Hello) { f.does = this.clock > 0.25 && this.wait > 0.45 ? DO.Wave : DO.Look; if (st) this.perch(f); if (this.wait < 0) { if (st) { f.high = 0; this.way = new Way(F, f.i, st.down, 1.05); this.go(PART.Over, 25); } else { this.send(f, [this.place.x, this.place.z], 0, 1.2); this.go(PART.Over, Math.max(14, 6 + Math.hypot(f.x - this.place.x, f.z - this.place.z))); } } }
    else if (P === PART.Over && this.way) { if (this.way.step(f.i) || this.wait < 0) { this.way = null; this.send(f, [this.place.x, this.place.z], 0, 1.2); this.wait = 12; } }
    else if (P === PART.Over) { if (F.left(f.i) < 0.3 || F.stuck[f.i]! > 1.5 || this.wait < 0) { F.stand(f.i, this.place.yaw); this.go(PART.Greets, 0.9); } }
    else if (P === PART.Greets) {
      if (this.visit) this.meet(this.visit, dt); else if (this.wait < 0) { const what = wet ? undefined : this.todo.shift(); if (!what || this.clock > 75) { F.stand(f.i, this.place.yaw); this.go(PART.Bye, 2.9); return; }
        const l = this.crowd.all.filter((o) => o.here && !o.going && !o.called && !this.asked.includes(o.id) && Math.hypot(o.x - f.x, o.z - f.z) < 4.6).sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)), o = l[r.int(Math.min(3, l.length))]; if (!o) { this.wait = 1.2; if (this.clock < 12) this.todo.unshift(what); return; }
        this.visit = { o, what, step: 0, t: 0, side: f.right(o.x, o.z) ? 1 : -1 }; o.called = true; o.here = false; o.does = DO.Look; o.stay += 25; }
    } else if (P === PART.Bye) {
      f.does = this.clock > 0.3 && this.wait > 0.5 ? DO.Wave : DO.Look; if (this.wait < 0) { const S = this.C.seat.at, q = this.at(S[0] + 0.75, S[1] + 0.55); this.send(f, q, 0, 1.25); this.go(PART.Along, 25); }
    } else if (P === PART.Along) { f.see = null; if (F.left(f.i) < 0.35 || F.stuck[f.i]! > 2 || this.wait < 0) { F.stand(f.i, toward(f.x, f.z, this.place.x, this.place.z)); this.go(PART.Turns, 2.9); } }
    else if (P === PART.Turns) { f.does = this.clock > 0.45 && this.wait > 0.4 ? DO.Wave : DO.Look; if (this.wait < 0 && (this.opens >= 5 || this.clock > 20)) { const [x, z] = this.step_(); this.send(f, [x, z], PASS.Road | PASS.High | PASS.Blind, 1.0); f.see = null; this.go(PART.Up, 9); } }
    else if (P === PART.Up) { f.see = null; if (F.left(f.i) < 0.2 || this.wait < 0 || this.climb > 0) { this.climb = 1; const [x, z] = this.step_(); if (this.settle(f, x, z, this.turn(), dt) || this.wait < -3) { const q = this.at(this.C.seat.at[0], this.C.seat.at[1]); F.hold(f.i, q[0], q[1], this.turn(), this.car.side < 0); this.low = F.y[f.i]!; this.climb = WIDE; F.done[f.i] = WIDE / BOARD.seconds; K.doing[v] = KERB.Fare; this.go(PART.In, 9); } } }
    else if (P === PART.In) {
      const was = this.climb, c = (this.climb += dt); f.see = null; f.act = ACT.Cab; F.done[f.i] = c < BOARD.shut + DOOR ? c / BOARD.seconds : 2; /* he will wave out of the window, see occupants.ts */ F.y[f.i] = this.low + this.C.seat.lift * smooth(1.95, 2.95, c); if (was <= BOARD.shut && c > BOARD.shut) this.leaf(v, false); if (was < BOARD.shut + DOOR && c >= BOARD.shut + DOOR) this.slam();
      if (c >= BOARD.seconds) { F.dismiss(f.i); f.i = -1; this.aboard = true; K.fare[v] = this.car.side < 0 ? 3 : 2; K.doing[v] = KERB.Go; K.t[v] = 2.2; this.go(PART.Leaves, 0); }
    } else if (P === PART.Leaves) { if (v < 0 && this.gone < 0) this.gone = this.clock; if (this.gone >= 0 && this.clock > this.gone + 6) { this.crowd.close(); this.go(PART.Home, st ? 120 : 60); } }
    else if (!this.own || this.own.gone ? !this.guards.length || this.wait < 0 : this.wait < -120) this.end();
  }
  /** Somebody in the house, where nobody sees them yet. */
  private enter(look: Look): Part | null { const [a, b] = this.place.steps!.out, g = this.hire(a![0], a![1], toward(a![0], a![1], b![0], b![1]), look, ACT.Idle); if (g) this.t.folk.floor(g.i, a![2]); return g; }
  /** Stands above the pavement and stays there. */
  private perch(p: Part): void { const F = this.t.folk; F.pass[p.i] = F.pass[p.i]! | PASS.Stairs; F.floor(p.i, p.high); }
  /** Which way one faces beside the door, and where one stands while it is wide open. */
  private turn(): number { return wrap(this.car.yaw + BOARD.turn * this.car.side); } private step_(): [number, number] { const S = this.C.seat.at; return this.at(S[0] + STEP[0], S[1] + STEP[1]); }
  private leaf(v: number, open: boolean): void { const K = this.K, bit = this.car.side < 0 ? VFLAG.DoorL : VFLAG.DoorR, F = this.t.folk; if (v >= 0) K.flags[v] = open ? K.flags[v]! | bit : K.flags[v]! & ~bit; if (open && !this.room) { const [x, z] = this.at(1.55, 0.6), i = F.hire(x, z, 0, 0, 0, WHO.Late); if (i >= 0) { this.room = new Actor(F.id[i]!); this.room.at = i; } } /* nobody walks into it: somebody unseen stands there */ else if (!open && this.room) { const i = F.find(this.room.id, this.room.at); if (i >= 0) F.dismiss(i); this.room = null; } }
  private slam(): void { const [x, z] = this.at(1, 0.7); this.t.ctx.emit('slam', x, z); }

  /** Two shake hands, or stand side by side for a picture; then the other one goes back. */
  private meet(V: Visit, dt: number): void {
    const { t, r } = this, f = this.figure!, F = t.folk, o = V.o, stop = (): void => { this.visit = null; this.wait = r.range(0.7, 1.5); this.crowd.back(o); }; V.t += dt; if (o.i < 0 || o.going || !this.crowd.all.includes(o)) { o.called = false; this.visit = null; this.wait = 0.8; return; } f.see = [o.x, o.y + 1.62, o.z]; this.gaze = 1;
    // whoever cannot get through between the others stays where they are, and somebody else is asked
    const held = V.t > 2.5 && F.speed[o.i]! < 0.1 && F.left(o.i) > 0.6, next = (): void => { stop(); if (this.asked.length < 3) { this.asked.push(o.id); this.todo.unshift(V.what); } };
    if (V.what === 'shake') {
      const yaw = toward(f.x, f.z, o.x, o.z); if (V.step < 2) F.stand(f.i, yaw);
      if (V.step === 0) { if (V.t > 0.35) { V.side = yaw; F.send(o.i, f.x - Math.sin(yaw) * SHAKE.apart, f.z - Math.cos(yaw) * SHAKE.apart, PASS.Blind, 1.1); V.step = 1; V.t = 0; } }
      else if (V.step === 1) { F.stand(f.i, V.side); if (F.left(o.i) < 0.3 || F.stuck[o.i]! > 0.7) { V.step = 2; V.t = 0; } else if (V.t > 7 || held) next(); }
      else if (V.step === 2) { const a = this.settle(o, f.x - Math.sin(V.side) * SHAKE.apart, f.z - Math.cos(V.side) * SHAKE.apart, wrap(V.side + Math.PI), dt), b = this.settle(f, f.x, f.z, V.side, dt); if (a && b) { V.step = 3; V.t = 0; o.here = true; } else if (V.t > 3) stop(); }
      else { const on = V.t < SHAKE.long; f.does = o.does = on ? DO.Shake : DO.Look; f.clock = o.clock = V.t; o.next = 9; if (V.t > SHAKE.long + 0.9) stop(); }
      return;
    }
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw);
    if (V.step === 0) { F.stand(f.i, this.place.yaw); if (V.t > 0.6 && Math.abs(wrap(f.yaw - this.place.yaw)) < 0.08) { V.side = f.right(o.x, o.z) ? 1 : -1; F.send(o.i, f.x + c * 0.6 * V.side - s * 0.05, f.z - s * 0.6 * V.side - c * 0.05, 0, 1.1); V.step = 1; V.t = 0; } }
    else if (V.step === 1) { const left = F.left(o.i); if (left < 0.22 || (left < 0.45 && F.stuck[o.i]! > 0.8)) { F.stand(o.i, f.yaw); o.here = true; V.step = 2; V.t = 0; } else if (V.t > 9 || F.stuck[o.i]! > 3 || held) next(); }
    else { const C = Math.cos(o.yaw), S = Math.sin(o.yaw), on = V.t > 0.5 && V.t < 4.2; o.next = 9; o.does = on ? DO.Selfie : DO.Look; f.see = [o.x + C * PHONE[0] + S * PHONE[2], o.y + PHONE[1], o.z - S * PHONE[0] + C * PHONE[2]]; if (V.t > 4.9) stop(); }
  }

  /** The guards: one opens the door of the car, one walks in front, one behind; in between they keep an eye on everything. When the car has left they go in. */
  private watch(dt: number, v: number): void {
    const { t, r, guards: G, part: P } = this, F = t.folk, f = this.figure, st = this.place.steps; if (st && P === PART.Out && !this.second && this.clock > 1.3) { this.second = true; const team = t.ctx.temp < 10 && this.C.cold ? this.C.cold : this.C.guards, g = team[G.length] ? this.enter(team[G.length]!) : null; if (g) { g.stairs = new Way(F, g.i, st.out, 1.2, -1.3, st.out.length - 1); G.splice(1, 0, g); } }
    const [a, b, c] = G, S = this.C.seat.at; if (a) this.opener(a, dt, v);
    const put = (g: Part | undefined, x: number, z: number, yaw: number): void => { if (g && g.i >= 0 && !g.stairs && (!g.way || Math.hypot(g.way[0] - x, g.way[1] - z) > 0.05)) { g.way = [x, z, yaw]; F.send(g.i, x, z, 0, 1.3); g.see = null; } };
    if (f && !this.aboard) {
      const s = Math.sin(this.place.yaw), k = Math.cos(this.place.yaw); if (st && b?.high && P === PART.Over && this.clock > 0.5) { b.high = 0; b.stairs = new Way(F, b.i, st.down, 1.15, -1.3); } if ((P === PART.Over || (st && P === PART.Greets)) && this.clock > 0.7) put(b, this.place.x + s * 1.5 - k * 0.8, this.place.z + k * 1.5 + s * 0.8, this.place.yaw);
      if (P === PART.Bye && this.clock > 0.8) { const q = this.at(1.75, -1.15); put(c, q[0], q[1], this.car.yaw - (this.car.side * Math.PI) / 2); } if (P === PART.Along && this.clock > 0.6) { const q = this.at(S[0] + 1.9, S[1] + 1.5); put(b, q[0], q[1], toward(q[0], q[1], this.place.x, this.place.z)); }
    }
    G.forEach((g, n) => {
      if (g.i < 0) return; if (P === PART.Home) { if (st) this.up(g, n, dt); else this.home(g, n, dt); return; } if (g.stairs) { if (g.stairs.step(g.i)) { g.stairs = null; if (P < PART.Over) g.high = st!.out.at(-1)![2]; F.stand(g.i, g.yaw); } return; } if (g.high) this.perch(g); if (g.way && F.left(g.i) < 0.4) { F.stand(g.i, g.way[2]); g.act = ACT.Idle; } else if (g.way && F.stuck[g.i]! > 2.5) F.stand(g.i, g.way[2]);
      if (n === 0 && this.opens) return; if (F.pass[g.i]! & PASS.Stay && (g.t -= dt) < 0) { g.t = r.range(1.6, 4.5); const e = (g.way?.[2] ?? g.yaw) + r.range(-1, 1); g.see = [g.x - Math.sin(e) * 6, g.y + 1.55, g.z - Math.cos(e) * 6]; }
    });
  }
  private opener(g: Part, dt: number, v: number): void {
    const F = this.t.folk, S = this.C.seat.at, P = this.part; if (g.i < 0) return;
    if (!this.opens) { if (P >= PART.Along && P < PART.In) { this.opens = 1; this.pull = 0; g.see = null; g.act = ACT.Idle; this.send(g, this.at(S[0], S[1]), PASS.Road | PASS.High | PASS.Blind, 1.0); g.t = 6; } return; }
    if (this.opens === 1) { if (F.left(g.i) < 0.25 || (g.t -= dt) < 0) { const q = this.at(S[0], S[1]); this.opens = 2; if (Math.hypot(q[0] - g.x, q[1] - g.z) > 1.2) this.opens = 1; } }
    if (this.opens === 2) { const q = this.at(S[0], S[1]); if (this.settle(g, q[0], q[1], this.turn(), dt)) { F.hold(g.i, q[0], q[1], this.turn(), this.car.side < 0); F.done[g.i] = 0; g.act = ACT.Cab; this.opens = 3; this.pull = 0; if (v >= 0) this.K.doing[v] = KERB.Fare; } return; }
    const side = this.car.side, m = this.figure, stand = (x: number, z: number, turn: number, pace: number): void => { const q = this.at(x, z); g.way = [q[0], q[1], wrap(this.car.yaw + side * turn)]; F.send(g.i, q[0], q[1], PASS.Road | PASS.Blind, pace); }; g.does = DO.Look; g.beat = undefined; if (m && m.i >= 0 && this.opens > 3) g.see = [m.x, m.y + 1.5, m.z];
    if (this.opens === 3) { // wide open: then round the leaf to its far side, and there with an open arm, half turned away from the car
      this.pull += dt; F.done[g.i] = Math.min(WIDE, this.pull) / BOARD.seconds; if (this.pull > BOARD.open) this.leaf(v, true); if (this.pull >= WIDE + 0.2) { const [x, z] = this.step_(); F.x[g.i] = x; F.z[g.i] = z; F.done[g.i] = 0; F.stand(g.i, g.yaw); g.act = ACT.Idle; stand(S[0] + 0.86, S[1] - 0.2, 2.2, 1.1); this.opens = 4; }
    } else if (this.opens === 4) { if (g.way && F.left(g.i) < 0.3) { stand(LEAF[0], LEAF[1], Math.PI + 0.5, 1); this.opens = 5; } }
    else if (this.opens === 5) { g.does = F.left(g.i) < 0.5 && Math.abs(wrap(g.yaw - (g.way?.[2] ?? g.yaw))) < 0.5 ? DO.Usher : DO.Look; g.beat = side; if (P === PART.In && this.climb > 2.9) { g.way = [g.x, g.z, wrap(this.car.yaw + side * 2.5)]; F.stand(g.i, g.way[2]); this.shove = 0; this.opens = 6; } }
    else if (this.opens === 6 || this.opens === 7) { // pushes it shut, one step after it
      this.shove = Math.min(1, this.shove + dt / 0.8); g.does = DO.Usher; g.beat = side * (1 + smooth(0, 1, this.shove)); if (this.opens === 6 && this.climb > BOARD.shut) { stand(S[0] + 0.42, S[1] - 0.38, 2.2, 0.95); this.opens = 7; } if (this.opens === 7 && (P !== PART.In || this.climb > BOARD.shut + DOOR + 0.15)) this.opens = 8;
    } else if (this.opens === 8 && P === PART.Leaves && this.clock > 0.15) { stand(S[0] + 1.15, S[1] - 0.3, Math.PI / 2, 1); this.opens = 9; }
  }
  /** Back through the door, one after the other. */
  private home(g: Part, n: number, dt: number): void { const F = this.t.folk, E = this.t.entries!; g.see = null; if (n) { return; } if (g.t !== -1) { if (!E.free(this.door, false)) return; E.start(F, g.i, this.door, false); g.t = -1; g.clock = 0; this.stage = 0; this.wait = 40; } g.clock += dt; this.stage = E.lead(F, g.i, this.door, false, this.stage, 0); if (this.stage > 1 || g.clock > 25) { F.dismiss(g.i); g.i = -1; this.guards.splice(0, 1); } }
  /** Up the steps and in, each a moment after the other. */
  private up(g: Part, n: number, dt: number): void { const F = this.t.folk, st = this.place.steps!; g.see = null; if (!g.stairs) { if (this.clock < 0.6 + n * 2.4) return; g.stairs = new Way(F, g.i, [...st.out, ...st.down].reverse(), 1.25); g.clock = 0; } if (g.stairs.step(g.i) || (g.clock += dt) > 60) { F.dismiss(g.i); g.i = -1; } }
  private end(): void {
    if (this.over) return; this.over = true; this.crowd.close(); const F = this.t.folk, K = this.K; for (const p of [this.figure, this.room, ...this.guards]) { const i = p && p.i >= 0 ? F.find(p.id, p.at) : -1; if (i >= 0) F.dismiss(i); } this.guards.length = 0;
    const v = K.find(this.car.id); if (v >= 0) { this.leaf(v, false); if (K.doing[v] !== KERB.Go) { K.doing[v] = KERB.Go; K.t[v] = 2; } }
  }
  /** The crowd draws them all. */ draw(): void {}
}
