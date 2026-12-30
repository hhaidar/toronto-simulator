/**
 * The visitor in the CN Tower: calls a cabin to the foot, walks in, rides up behind the glass, walks about up there and comes down again.
 * The cabin is one of the six of the tower model, which run by a timetable (kind 'lift' in uber.wgsl). While somebody calls it or rides in it, it is held here; afterwards it goes to an end of
 * the shaft and falls in again where the timetable brings it by. The other one of the notch goes on by itself, and whoever finds it at a floor with its doors open may walk into that one, too. The rooms are built when somebody comes near, and drawn only for whoever is inside.
 * Nobody can fall: the ground up there is a plan (shared/cn-deck.ts), not a mesh, and it keeps everybody in, wherever they were put.
 */
import type { Geo } from '../core/geo.ts';
import { cabin, cabinLeaf, deck, frost, landingLeaf, lowerDeck, shaft, stroke, STROKE_R, STROKES } from '../models/landmarks/tower-top.ts';
import { AHEAD, AXIS, BODY, CABS, CEIL, DECK, EDGE, floorAt, FRONT, GATE, HIGH, LID, lifted, LOW, LOW_CEIL, OUTWARD, PAVE, RIDE, risen, SPEED, toRT, toXZ, waits, walkCab, walkFoot, walkTop, WALL_FOOT, WALL_TOP, WELL, WINDOW, type DeckState, type Zone, UNDERSIDE } from '../shared/cn-deck.ts';
import type { Objects } from '../world/objects.ts';
import type { Block, Carrier, Relief } from '../world/relief.ts';
import type { Collider, Footing, Ledge } from './collide.ts';
import type { Spot } from './places.ts';
import type { Player } from './player.ts';
import type { PedState } from '../sim/types.ts';
import type { MetroSound } from '../audio/under.ts';
import { TowerGuests, type Car } from './tower-guests.ts';

/** A place to start from; `deck`: up here. */ export type HighSpot = Spot & { deck?: boolean };
/** Before the windows over downtown. */
/** No vehicle has this number. */ const CABIN = -7;
/** How close somebody has to be for a cabin to be sent, for its doors to open, for the words about it. */ const CALL = 80, OPEN = 24, TELL = 13;
/** Seconds the doors take, how long they wait for a last step; metres from either end within which the panes in the floor are milky. */ const DOORS = 2, PAUSE = 0.9, MILKY = 11;
/** The doors on the west side of the building at the foot, where the city lets people in: from there one is taken to the lift. */ const HALL = [-658, 311] as const;
const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Tower implements Footing {
  /** Where the visitor is; `null`: in the city. */ zone: Zone | null = null;
  /** What the picture shows for it: words, the name of the place, and what the key E does. */ prompt = ''; name = ''; deed: (() => void) | null = null;
  /** The rooms up there are in the picture; somebody is close to the doors at the foot. */ rooms = false; get foot(): boolean { return this.goal === 'foot' && this.zone !== 'top'; }
  /** Something has jumped: the renderer should forget the last picture. */ cut: () => void = () => {};
  on: Carrier | null = null; raised = false;
  private readonly state: DeckState = { y: PAVE, cab: 0, open: 0, at: null, level: 'top' };
  /** Both cabins of the notch; the one of `state` is the visitor's, or comes for them. */ private readonly cars: readonly [Car, Car] = [0, 1].map(() => ({ y: 0, was: 0, v: 0, held: false, swing: 0, open: 0, at: null })) as unknown as [Car, Car];
  private readonly guests: TowerGuests; private events: MetroSound['events'] = []; private shut = false;
  private get car(): Car { return this.cars[this.state.cab]!; } private get y(): number { return this.car.y; } private set y(v: number) { this.car.y = v; } private set was(v: number) { this.car.was = v; } private get v(): number { return this.car.v; } private set v(v: number) { this.car.v = v; } private get held(): boolean { return this.car.held; }
  /** The ride: which way, seconds so far. */ private trip: { up: boolean; s: number } | null = null; private been = 0; private goal: 'foot' | 'top' | null = null; private clock = 0;
  /** Whoever has just got out of the cabin gets in again on purpose. */ private fresh = false;
  private readonly id: { cabin: number; leaf: number[]; frost: number; shaft: number; deck: number; low: number; top: number[]; flat: number; tall: number; foot: number[] };
  private readonly slot: { cabin: number; leaf: number; frost: number; fixed: number; top: number; foot: number; stroke: number }; private readonly seen = new Map<number, number>();
  private built = 0; private relief: Relief = { reach: 0 } as unknown as Relief; private readonly block: Block;

  constructor(private readonly obj: Objects, /** the tower itself */ private readonly model: number, private readonly city: Collider) {
    this.guests = new TowerGuests(city);
    this.id = { foot: ([-1, 1] as const).map((s) => obj.addModel('cn.doors', [landingLeaf(s), landingLeaf(s, false)], { lodDist: [34], maxDist: 300, shadow: 0 })), cabin: obj.late('cn.cabin', 90), leaf: [0, 1].map(() => obj.late('cn.leaf', 60)), frost: obj.late('cn.frost', 12), shaft: obj.late('cn.shaft', 90), deck: obj.late('cn.deck', 90), low: obj.late('cn.low', 90), top: [0, 1].map(() => obj.late('cn.gate', 60)), flat: obj.late('cn.stroke', 12), tall: obj.late('cn.stroke', 12) };
    this.slot = { foot: obj.reserve(4), cabin: obj.reserve(2), leaf: obj.reserve(4), frost: obj.reserve(2), fixed: obj.reserve(1), top: obj.reserve(4), stroke: obj.reserve(STROKES.length) };
    this.block = { shape: this.relief, id: CABIN, x: AXIS.x, y: PAVE, z: AXIS.z, yaw: 0, c: 1, s: 0, size: 1 };
    this.gates('foot'); this.put(this.slot.fixed, 0, 0, 0);
  }

  // --- the pictures ---------------------------------------------------------------------------------------------------
  /** A thing at (R, T) from the axis, `y` over the ground, with where it was in the last frame. `key`: another one than then has just appeared there. */
  private put(slot: number, R: number, T: number, y: number, size = 1, key = 0): void {
    const { floats: f, uints: u } = this.obj, o = slot * 16, [x, z] = toXZ(R, T), known = this.seen.get(slot) === key; this.seen.set(slot, key);
    for (let k = 0; k < 4; k++) f[o + 4 + k] = f[o + k]!; f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = 0; if (!known) for (let k = 0; k < 4; k++) f[o + 4 + k] = f[o + k]!;
    f[o + 8] = f[o + 9] = size; f[o + 10] = f[o + 11] = f[o + 15] = 0; f[o + 14] = 0.5; u[o + 12] = 0xffffff; u[o + 13] = 0;
  }
  private show(model: number, slot: number, n: number, on: boolean): void { this.obj.setDynamic(model, slot, on ? n : 0); if (!on) for (let i = 0; i < n; i++) this.seen.delete(slot + i); }
  /** The doors at a floor: those of the cabin that is there stand open as far as its own. */
  private gates(at: 'foot' | 'top'): void {
    const s = this.slot[at], ids = this.id[at]; for (const e of [0, 1]) { for (const c of [0, 1]) this.put(s + e * 2 + c, 0, CABS[c]! + (e ? 1 : -1) * (this.cars[c]!.at === at ? this.cars[c]!.open : 0) * GATE * 0.98, at === 'foot' ? PAVE : DECK); this.obj.setDynamic(ids[e]!, s + e * 2, 2); }
  }
  /** What is not there yet, one piece in every frame; all at once for somebody who starts up there. */
  private build(all = false): boolean {
    const { id, obj } = this, steps: (() => [number, Geo])[] = [() => [id.cabin, cabin()], () => [id.leaf[0]!, cabinLeaf(-1)], () => [id.leaf[1]!, cabinLeaf(1)], () => [id.frost, frost()], () => [id.top[0]!, landingLeaf(-1)], () => [id.top[1]!, landingLeaf(1)], () => [id.flat, stroke(false)], () => [id.tall, stroke(true)], () => [id.shaft, shaft()], () => [id.deck, deck()], () => [id.low, lowerDeck()]];
    while (this.built < steps.length) { const [m, g] = steps[this.built++]!(); obj.fill(m, g); if (!all) break; } return this.built >= steps.length;
  }
  private draw(cam: { x: number; y: number; z: number }): void {
    const { obj, id, slot, state: s, cars } = this, ready = this.built >= 11, r = Math.hypot(cam.x - AXIS.x, cam.z - AXIS.z), up = ready && r < 21.9 && cam.y > LOW - 0.5 && cam.y < CEIL + 0.5, rides = this.zone === 'cab', low = r < 60 && cam.y < 12;
    // the finer cabins: that of the visitor, and whichever stands at a floor where one can see it
    const fine = cars.map((c, i) => ready && ((rides && i === s.cab) || (low && c.y < 6 && (c.open > 0 || (c.held && this.goal !== null))) || (up && c.open > 0))), n = fine.filter(Boolean).length; let k = 0, milk = 0;
    this.show(id.cabin, slot.cabin, 2, n > 0); this.show(id.leaf[0]!, slot.leaf, 2, n > 0); this.show(id.leaf[1]!, slot.leaf + 2, 2, n > 0); this.show(id.shaft, slot.fixed, 1, n > 0);
    if (n) { obj.setDynamic(id.cabin, slot.cabin, n); for (const e of [0, 1]) obj.setDynamic(id.leaf[e]!, slot.leaf + e * 2, n); }
    const top = (this.rooms = up || (n > 0 && cars.some((c, i) => fine[i] && c.y > HIGH - 14))); this.show(id.deck, slot.fixed, 1, top); this.show(id.low, slot.fixed, 1, top); if (top) this.gates('top'); else for (const e of [0, 1]) this.show(id.top[e]!, slot.top + e * 2, 2, false);
    this.put(slot.fixed, 0, 0, 0); this.gates('foot');
    cars.forEach((c, i) => {
      if (fine[i]) { const m = CABS[i]!, y = PAVE + c.y, key = i + 1; this.put(slot.cabin + k, 0, m, y, 1, key); for (const e of [0, 1]) this.put(slot.leaf + e * 2 + k, 0, m + (e ? 1 : -1) * c.open * GATE * 0.98, y, 1, key); if (c.y < MILKY || c.y > HIGH - MILKY * 2) this.put(slot.frost + milk++, 0, m, y, 1, key); k++; }
      // the coarse cabin of the tower itself, and what balances it
      const how = fine[i] ? 2 : c.held ? 1 : 0; if (how === 1 || c.held || how !== this.how[i]) { obj.lift(this.model, i, how === 2 ? 'gone' : how ? [c.y, c.was] : null); obj.lift(this.model, UNDERSIDE + 1 + i, c.held ? [HIGH - c.y, HIGH - c.was] : null); } this.how[i] = c.held ? -1 : how;
    });
    if (milk) obj.setDynamic(id.frost, slot.frost, milk); else this.show(id.frost, slot.frost, 2, false);
    // the height above the doors
    const own = fine[s.cab]!, flat = STROKES.filter((q) => !q.upright).length; this.show(id.flat, slot.stroke, flat, own); this.show(id.tall, slot.stroke + flat, STROKES.length - flat, own);
    if (own) { const n = Math.round(this.y), d = [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10]; STROKES.forEach((q, i) => this.put(slot.stroke + i, STROKE_R, CABS[s.cab]! + q.T, s.y + q.y, q.lit.includes(d[q.place]!) && !(q.place === 0 && n < 100) && !(q.place === 1 && n < 10) ? 1 : 0)); }
    const bare = up && this.zone === 'top' && s.level !== 'out'; if (bare !== this.bare) obj.lift(this.model, UNDERSIDE, (this.bare = bare) ? 'gone' : null); // brackets and ring of the pod would hide the city under the glass floor; indoors nobody sees them otherwise
    if (n > 0 !== this.lifted) obj.lift(this.model, LID, (this.lifted = n > 0) ? 'gone' : null);
  }
  /** Lamps in the cabin and over the deck, added to those of the vehicles; they burn by day, too. */
  burn(into: Float32Array, count: number, cam: { x: number; y: number; z: number }, night: number): number {
    const put = (x: number, y: number, z: number, range: number, k: number) => { if ((count + 1) * 12 > into.length) return; into.set([x, y, z, range, k, k * 0.9, k * 0.76, -1, 0, -1, 0, 0], count * 12); count++; };
    const day = Math.max(0, 1 - 1.6 * night); /* (turned down from dusk on) */ if (this.zone === 'cab' || (this.held && this.state.open > 0)) for (const R of [5.3, 6.3]) { const [x, z] = toXZ(R, CABS[this.state.cab]!); put(x, this.state.y + 2.2, z, 4.5, (this.y > 8 && this.y < HIGH - 1 ? 1.2 : 3) + 6 * day); }
    if (this.foot && cam.y < 30) for (const c of CABS) { const [x, z] = toXZ(8.7, c); put(x, PAVE + 2.8, z, 7, 5 + 9 * day); }
    if (cam.y > LOW && cam.y < DECK && Math.hypot(cam.x - AXIS.x, cam.z - AXIS.z) < 18.5) for (let k = 0; k < 7; k++) { const b = ((92 + k * 15) / 180) * Math.PI; put(AXIS.x + Math.cos(b) * 13.2, LOW_CEIL - 0.3, AXIS.z + Math.sin(b) * 13.2, 7, 0.45 + 6 * day); }
    if (this.state.level === 'out') { const a = Math.atan2(cam.z - AXIS.z, cam.x - AXIS.x), k0 = Math.round((a / Math.PI) * 9); for (let k = k0 - 3; k <= k0 + 3; k++) { const b = (k / 9) * Math.PI; put(AXIS.x + Math.cos(b) * 16.2, LOW_CEIL - 0.1, AXIS.z + Math.sin(b) * 16.2, 6, 0.3 + 8 * day); } }
    else if (cam.y > DECK && cam.y < CEIL && Math.hypot(cam.x - AXIS.x, cam.z - AXIS.z) < 22) { // the nearest nine of twenty-four
      const a = Math.atan2(cam.z - AXIS.z, cam.x - AXIS.x), k0 = Math.round((a / Math.PI) * 12); for (let k = k0 - 4; k <= k0 + 4; k++) { const b = (k / 12) * Math.PI, r = k & 1 ? 16.8 - 3 * night : 11.8; put(AXIS.x + Math.cos(b) * r, CEIL - 0.35, AXIS.z + Math.sin(b) * r, 8, 0.4 + 7.5 * day); }
    }
    return count;
  }

  // --- where one may go -----------------------------------------------------------------------------------------------
  free(x: number, z: number): [number, number] { if (this.zone !== 'top') return this.city.free(x, z); const p = toRT(x, z); walkTop(p, { ...this.state, open: 0 }); return toXZ(...p); }
  ground(x: number, z: number): number { return this.zone === 'top' ? floorAt(...toRT(x, z), this.state) : this.zone === 'cab' ? this.state.y : this.city.ground(x, z); }
  floor(x: number, z: number, feet: number, step: number): number {
    this.raised = false; if (this.zone === 'cab') { this.on = this.block; return this.state.y; } if (this.zone === 'top') { this.on = null; return floorAt(...toRT(x, z), this.state); }
    if (this.inDoor(x, z)) { this.on = null; return PAVE; } const y = this.city.floor(x, z, feet, step); this.on = this.city.on; this.raised = this.city.raised; return y;
  }
  ledge(x: number, z: number, dx: number, dz: number, feet: number, step: number, reach: number): Ledge | null { return this.zone === 'top' || this.zone === 'cab' || this.inDoor(x, z) ? null : this.city.ledge(x, z, dx, dz, feet, step, reach); }
  roof(x: number, z: number, r: number, feet: number): number { return this.zone === 'top' || this.zone === 'cab' ? Infinity : this.city.roof(x, z, r, feet); }
  mover(id: number): Carrier | undefined { return id === CABIN ? this.block : this.city.mover(id); }
  /** In the open doorway at the foot, where the outline of the tower does not count. */
  private inDoor(x: number, z: number): boolean { const s = this.state; if (s.at !== 'foot' || s.open < 0.55) return false; const [R, T] = toRT(x, z); return R > FRONT - 0.6 && R < WALL_FOOT + BODY + 0.25 && Math.abs(T - CABS[s.cab]!) < GATE; }
  move(x: number, z: number, dx: number, dz: number, r: number, over = 0.3, feet = over - 0.15): [number, number] {
    if (this.zone !== 'top' && this.zone !== 'cab' && !this.inDoor(x + dx, z + dz)) return this.city.move(x, z, dx, dz, r, over, feet);
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.12)); let p = toRT(x, z); const q = toRT(AXIS.x + dx, AXIS.z + dz);
    for (let i = 0; i < n; i++) { p = [p[0] + q[0] / n, p[1] + q[1] / n]; const z0 = this.zone ?? 'foot', to = z0 === 'top' ? walkTop(p, this.state) : z0 === 'cab' ? walkCab(p, this.state) : walkFoot(p, this.state); if (to !== z0) this.enter(to); } return toXZ(...p);
  }
  private enter(z: Zone): void { if (z === 'cab') this.been = 0; if (this.zone === 'cab' && z !== 'cab') { if (this.fresh) this.guests.leave(this.state.cab, z, true); /* the others get out, too */ } this.zone = z; }

  // --- being put somewhere --------------------------------------------------------------------------------------------
  /** Whether these feet are up there or in the cabin. */
  hosts(x: number, y: number, z: number): boolean { const [R, T] = toRT(x, z), r = Math.hypot(R, T); return (y > LOW - 0.4 && y < CEIL && r < (y > DECK - 0.4 ? 21.7 : EDGE)) || (y > 2 && y < LOW && r < 7.5); }
  /** Somebody arrives at a point: up there, or in the city. To be told before they are put there. */
  arrive(up: { x: number; y: number; z: number } | null): void { this.zone = up ? 'top' : null; this.state.level = !up || up.y > DECK - 0.4 || up.y < LOW - 0.4 ? 'top' : Math.hypot(up.x - AXIS.x, up.z - AXIS.z) > WINDOW ? 'out' : 'low'; this.trip = null; this.been = 0; this.fresh = false; if (up) { this.build(true); this.hold(0); this.set(HIGH); this.goal = 'top'; } else this.goal = null; this.sync(); }
  /** The visitor's cabin is somewhere else all of a sudden, its doors closed. */
  private set(y: number): void { const c = this.car; c.y = c.was = y; c.v = c.swing = c.open = 0; c.at = null; }
  private hold(cab: number): void { const c = this.cars[cab]!; if (!c.held) c.v = (lifted(HIGH, AHEAD[cab]!, this.clock - 0.05) - lifted(HIGH, AHEAD[cab]!, this.clock)) / 0.05; /* on its way as it was, from where it was */ if (!c.held) c.y = c.was; c.held = true; this.state.cab = cab; this.sync(); }
  private sync(): void { const c = this.car, s = this.state; s.open = c.open; s.at = c.at; s.y = this.block.y = PAVE + c.y; }
  /** Straight into the cabin, wherever it was, and off. */
  private board(p: Player, up: boolean): void {
    this.build(true); if (!this.held) this.hold(0); this.goal = up ? 'foot' : 'top'; this.set(up ? 0 : HIGH); this.sync(); this.zone = 'cab'; this.trip = { up, s: -PAUSE }; this.fresh = false; this.seen.clear();
    const [x, z] = toXZ(6.2, CABS[this.state.cab]! + 0.05); p.teleport(x, z, OUTWARD, 0, this.state.y); this.cut();
  }

  // --- the ride -------------------------------------------------------------------------------------------------------
  /** After the walker has moved and before anything is drawn. `planes`: the edges of the last picture, looking inwards. `folk`: seconds for everybody else, who stand still where the city does. */
  update(dt: number, time: number, p: Player, cam: { x: number; y: number; z: number }, touch: boolean, planes: Float32Array, folk = dt): void {
    const s = this.state, walks = p.mode === 'walk'; this.clock = time; if (!walks && this.zone) { if (this.trip) this.v = (this.trip.up ? -1 : 1) * this.pace; /* it goes on without them */ this.zone = null; this.trip = null; this.goal = null; this.pace = 0; }
    const [R, T] = toRT(p.x, p.z), low = walks && p.y < 3 && this.zone !== 'top' && this.zone !== 'cab', gone = Math.hypot(R, T), before = low && R > 7 && gone < CALL, hall = low && Math.hypot(p.x - HALL[0], p.z - HALL[1]) < 6; this.cars.forEach((c, i) => { c.was = c.y; if (!c.held) c.y = lifted(HIGH, AHEAD[i]!, time); }); this.prompt = ''; this.name = ''; this.deed = null; p.still = this.zone === 'cab'; p.tremble = 0;
    if ((before || hall) && !this.build()) { this.others(dt, time, false); this.draw(cam); return; }
    if (walks && this.zone !== 'cab') this.other(R, T, low);
    const near = low && R > 7 && Math.abs(T) < 7 && R < TELL, key = touch ? 'touch the button' : 'press E';
    if (this.zone === 'cab') this.inside(dt, p, key);
    else if (this.zone === 'top') {
      const d = Math.hypot(R - WALL_TOP, T - CABS[s.cab]!), on = s.level === 'top', close = on && R > 7 && d < 6.5; this.goal = 'top'; this.y = HIGH; this.doors(dt, 'top', close); this.name = on ? 'Observation level, 346 m' : s.level === 'out' ? 'Outdoor terrace, 342 m' : 'Glass floor, 342 m';
      if (on && R > 7 && d < 5 && !this.fresh) { this.prompt = `Elevator down: ${key}`; this.deed = () => this.board(p, false); } if (d > 5) this.fresh = false;
    } else {
      if (before && !this.held) { const y = this.cars.map((c) => c.y); this.hold(y[0]! <= y[1]! ? 0 : 1); this.goal = 'foot'; } else if (before) this.goal = 'foot';
      if (this.held && this.goal === 'foot') {
        if (this.y > 40 && !this.sees(planes, this.y) && !this.sees(planes, 40)) this.y = this.was = 40; // nobody has seen it
        this.sink(this.car, dt); this.doors(dt, 'foot', this.y === 0 && low && R > 7 && Math.abs(T) < OPEN * 0.6 && gone < OPEN); if (!before && s.open === 0 && this.y === 0) this.goal = null;
      }
      if ((low && gone < 45 && R > 7) || hall) this.name = 'CN Tower elevator'; if (gone > 16) this.fresh = false;
      if ((near && !this.fresh) || hall) { this.prompt = `CN Tower elevator: ${key}`; this.deed = () => this.board(p, true); }
    }
    const close = this.zone !== null || gone < 70; this.others(dt, time, close); this.sync();
    this.guests.update(folk, time, this.cars, p, close, (x, y, z) => inside(planes, x, y, z)); s.folk = this.guests.folk(s.cab, true); this.draw(cam);
  }
  /** Down to the street, soft at both ends. */
  private sink(c: Car, dt: number): void { if (c.v < 0) { c.v = Math.min(0, c.v + 1.35 * dt); c.y = Math.min(HIGH, c.y - c.v * dt); return; } const stop = c.v ** 2 / 2.4; c.v = c.y > stop + 0.05 ? Math.min(SPEED, c.v + 1.2 * dt) : Math.min(Math.sqrt(2.4 * Math.max(0, c.y)), 0.004 + 2.2 * c.y); c.y = Math.max(0, c.y - c.v * dt); if (c.y < 0.002) c.y = c.v = 0; }
  /** The cabins nobody rides in or waits for: on the timetable, with doors that open where it rests, or on the way back to it. */
  private others(dt: number, time: number, close: boolean): void {
    this.cars.forEach((c, i) => {
      if (i === this.state.cab && c.held && (this.zone !== null || this.goal !== null)) return; const t = lifted(HIGH, AHEAD[i]!, time); let at: 'foot' | 'top' | null = null;
      if (!c.held) { c.v = 0; at = close ? waits(AHEAD[i]!, time) : null; } else { if (c.y > 0 && c.y < HIGH) this.sink(c, dt); if (Math.abs(t - c.y) < 0.002 && (c.y === 0 || c.y === HIGH)) { c.held = false; c.y = t; } }
      this.swing(c, dt, c.at ?? at, at !== null && (c.at === null || c.at === at)); if (at && c.open > 0.92) this.guests.leave(i, at, false);
    });
  }
  /** Somebody stands before the open doors of the other cabin: then that is theirs. */
  private other(R: number, T: number, low: boolean): void {
    const i = 1 - this.state.cab, c = this.cars[i]!, top = this.zone === 'top'; if (c.open < 0.6 || c.at !== (top ? 'top' : 'foot') || (!top && !low) || Math.abs(T - CABS[i]!) > GATE + 0.1 || R < 7 || R > WALL_TOP + 1.3 || (top && this.state.level !== 'top')) return;
    this.hold(i); this.goal = top ? 'top' : 'foot'; this.fresh = false; this.v = 0;
  }
  /** Who rides, added to the figures of the crowd from `n` up to `end`. */
  people(o: PedState, n: number, end: number, eye: { x: number; y: number; z: number }, zoom: number): number { return this.guests.write(o, n, end, this.clock, this.cars, this.zone === 'cab' || (this.held && this.goal !== null) ? this.state.cab : -1, eye, zoom); }
  /** What one hears of it: in the cabin the motor, the wind and hardly anything of the city; the bell and the doors at a floor. */
  heard(me: { x: number; y: number; z: number }): MetroSound | null {
    const events = this.events; if (events.length) this.events = []; const c = this.car, shut = this.zone === 'cab' ? 1 - 0.75 * c.open : 0; if (!shut && !events.length) return null;
    return { deep: 0.82 * shut, ride: null, trains: [], hall: 0, events, lift: shut ? { v: this.trip ? Math.max(0, Math.min(1, this.pace / SPEED)) : 0, high: c.y / HIGH, shut, x: me.x, y: me.y, z: me.z } : undefined };
  }
  private pace = 0; private readonly how = [0, 0];
  private say(kind: string, i: number, at: 'foot' | 'top'): void { const [x, z] = toXZ(6.9, CABS[i]!); this.events.push({ kind, x, y: (at === 'top' ? DECK : PAVE) + 1.6, z, mine: this.zone === 'cab' && i === this.state.cab }); if (this.events.length > 8) this.events.shift(); }
  /** Whether the cabin would be in the picture at this height; whether something stands before it does not matter. */
  private sees(P: Float32Array, y: number): boolean { const [x, z] = toXZ(7.2, CABS[this.state.cab]!); for (let p = 0; p < 20; p += 4) if (P[p]! * x + P[p + 1]! * (y + 1.4) + P[p + 2]! * z + P[p + 3]! < -4) return false; return true; }
  private doors(dt: number, at: 'foot' | 'top', open: boolean): void { this.swing(this.car, dt, at, open); this.sync(); }
  private swing(c: Car, dt: number, at: 'foot' | 'top' | null, open: boolean): void {
    if (!at) { c.swing = c.open = 0; c.at = null; return; } const was = c.at === at ? c.swing : 0, k = (c.swing = Math.max(0, Math.min(1, was + (open ? dt : -dt) / DOORS))), i = c === this.cars[0] ? 0 : 1; c.at = k > 0 ? at : null; c.open = smooth(0, 1, k);
    if (!was && k > 0) { this.say('bell', i, at); this.say('liftopen', i, at); } else if (was === 1 && k < 1) this.say('liftclose', i, at);
  }
  private bare = false; /** The lid of the shafts is off. */ private lifted = false;
  private inside(dt: number, p: Player, key: string): void {
    const s = this.state, [R] = toRT(p.x, p.z); this.name = 'CN Tower elevator'; const end = this.y < 1 ? 'foot' : 'top';
    if (!this.trip) {
      // in, clear of the doors, and it goes; whoever has come with it is let out first
      const clear = R < FRONT - 0.34; this.been = clear ? this.been + dt : 0; const go = !this.fresh && this.been > PAUSE; this.doors(dt, end, !go); if (go && s.open === 0) this.trip = { up: end === 'foot', s: -0.5 };
      if (this.fresh) { this.prompt = end === 'top' ? `346 metres up. Down again: ${key}` : `Up again: ${key}`; this.deed = () => { this.fresh = false; this.been = PAUSE; }; } return;
    }
    const t = this.trip; t.s += dt; if (t.s > 0) { const y = risen(t.s); this.pace = dt > 0 ? (y - risen(t.s - dt)) / dt : this.pace; this.y = t.up ? y : HIGH - y; if (t.s < 9) this.prompt = `Skip the ride: ${key}`; if (t.s < RIDE - 3) this.deed = () => { t.s = RIDE - 2.4; const e = risen(t.s); this.y = this.was = t.up ? e : HIGH - e; this.seen.clear(); this.cut(); }; }
    p.tremble = smooth(0, 5, t.s) * smooth(0, 5, RIDE - t.s); if (t.s >= RIDE) { this.y = t.up ? HIGH : 0; this.trip = null; this.goal = t.up ? 'top' : 'foot'; this.fresh = true; this.been = 0; const c = this.car; c.swing = c.open = 0; c.at = null; this.pace = 0; }
  }
}
/** Whether a point is in the last picture. */
function inside(P: Float32Array, x: number, y: number, z: number): boolean { for (let p = 0; p < 20; p += 4) if (P[p]! * x + P[p + 1]! * y + P[p + 2]! * z + P[p + 3]! < -0.6) return false; return true; }
