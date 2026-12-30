/**
 * The visitor at the wheel. On foot it looks which car or bike of the bike share is within reach; once somebody has got in, it takes their hands and feet, lets the vehicle move
 * (motion.ts), keeps it out of walls, trees, water and other vehicles, and puts the camera in the driver's seat or behind the vehicle.
 *
 * Nobody gets hurt: people and cyclists step out of the way (sim/own.ts), and whatever the driver does, the vehicle stops before it reaches them.
 */
import * as pc from 'playcanvas';
import type { Din } from '../audio/clatter.ts';
import type { Collider } from '../app/collide.ts';
import type { Damage } from '../app/damage.ts';
import type { Player } from '../app/player.ts';
import { CABINS, type Cabin, type CabinKind } from '../models/vehicles/kit/cabins.ts';
import { VEHICLE_IDS } from '../models/vehicles/index.ts';
import { WORLD } from '../shared/geo-ref.ts';
import type { EnvState } from '../shared/env.ts';
import { outside } from '../shared/core.ts';
import { inValley } from '../shared/valley.ts';
import type { Ridden } from '../ui/api.ts';
import { DIMS, LIGHT, VFLAG, VT, type PedState, type VehicleState } from '../sim/types.ts';
import type { Own, Owned } from '../sim/own.ts';
import { isPurrari } from '../sim/rare.ts';
import { BACK } from '../sim/takeover.ts';
import { K } from '../world/ground.ts';
import type { Knocked } from '../world/knocked.ts';
import { WIRE_Y } from '../world/wire-height.ts';
import { Bike, Car, type Hands, type Under } from './motion.ts';
import { BIKES, CARS, type BikeKind, ROOF } from './specs.ts';
import { type Interior, onBody } from './interior.ts';
import { type Break, type Hurt, unhurt } from './hurt.ts';
import { ELSEWHERE, extent, Shove } from './shove.ts';

/** So high the camera rides at most by itself, m. */ const UNDER_WIRE = WIRE_Y - 0.45;
/** Metres between the visitor and a bike, and a car, that they can take; whoever has been waved at may stand a little farther away. Seconds that getting in and out take. */ const REACH = 1.25, NEAR = 2.6, CALLED = 6.5, IN = 0.95, OUT = 0.6;
/** How hard a driver brakes who is waved at, m/s². */ const BRAKES = 5.2;
/** How far a driver looks down onto the road, radians. */ const GAZE = -0.085; /** On a bike the handlebar belongs into the picture. */ const GAZE_BIKE = -0.27;
/** Steps of the vehicle a second. */ const RATE = 240;
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const ease = (t: number): number => t * t * (3 - 2 * t);
const turn = (a: number): number => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** A bike of the bike share in its dock: which kind, and how to take the one that stands there away and bring it back. */
/** So many looks (every 0.12 s) at the same vehicle, and one seems to want it. */ const LINGER = 5;
/** Nothing is broken. */ const UNHURT = unhurt();
export interface Docked { x: number; z: number; yaw: number; kind: BikeKind; /** Somebody is riding it. */ out?: boolean; away(on: boolean): void }
/** What driving needs of the city. */
export interface Streets {
  readonly collider: Collider; readonly docked: readonly Docked[]; /** What is around the driver. */ readonly interior: Interior | null; /** The shape of their vehicle, see app/finest.ts. */ readonly finest?: { want(type: number, id: number, tint: number): void } | null;
  readonly sim: { readonly own: Owned; readonly vehicles: VehicleState; readonly peds: PedState; readonly parked: { readonly n: number; readonly shown: Int32Array; readonly x: Float32Array; readonly z: Float32Array; readonly yaw: Float32Array; readonly type: Uint8Array }; relieve(id: number): Own | null; /** Whoever is waved at stops (sim/takeover.ts). */ readonly takeover: { can(id: number): boolean; hail(id: number): boolean; calls(id: number): boolean; loosen(id: number): Own | null; forget(): void }; /** Somebody's car has been run into. */ offend(id: number): void } | null;
  cut(share?: number): void; /** What gives way when it is driven into. */ readonly loose?: Knocked | null; /** What breaks. */ readonly damage?: Damage | null;
}
/** For the instruments and the ears. */
/** Vehicles with a light bar: it flashes, without the siren, for as long as somebody drives them. */ const BARS: ReadonlySet<number> = new Set([VT.Police, VT.Ambulance, VT.FireEngine]);
export interface Dash { name: string; bike: boolean; kmh: number; gear: string; rpm: number; red: number; load: number; slide: number; /** Of the tyres and brakes, as in Motion. */ strain: number; skid: number; brake: number; /** kg. */ mass: number; /** How uneven the ground is, as in Under. */ rough: number; hand: boolean; seat: boolean; voice: 'engine' | 'diesel' | 'supercar' | 'electric' | 'none'; pitch: number; level: number; inside: number; horn: boolean; /** Which vehicle, VT; how far the pedal is down, 0..1 (`load` is what the engine makes of it); a gear is being changed; the limiter holds it at its top speed. */ type: number; gas: number; shifting: boolean; limited: boolean; /** What is wrong with it. */ hurt: Hurt; /** What there was to hear once, until somebody has heard it. */ knocks: Knock[] }
/** Something to hear once: how hard, 0..1. */
export interface Knock { kind: 'door' | 'bump' | 'crash' | 'bell' | Break | Din; hard: number; /** Where, if it was not the visitor's own vehicle. */ x?: number; z?: number }
type Target = { name: string; bike: boolean; take: () => Own | null; kind?: BikeKind; /** of a car: which */ type?: number; id?: number; tint?: number; /** It is on its way and has to stop first: its number. */ stop?: number; /** Somebody else is at the wheel. */ theirs?: boolean; /** The key works, but nothing is written about it: one might only be passing by. */ still?: boolean };
const carName = (type: number, tint: number): string => isPurrari(type, tint) ? 'Purrari' : CARS[type]!.name;
const inside = (type: number): CabinKind => { const id = VEHICLE_IDS[type] as CabinKind; return id in CABINS ? id : 'sedan'; };

/** Where a vehicle is, in Motion and in what is made from it. */ const PLACE = new Set(['x', 'y', 'z', 'yaw', 'yF', 'yR']);

export class Driving {
  own: Own | null = null; motion: Car | Bike | null = null; /** Eyes in the driver's seat, or behind the vehicle, where everybody begins. */ seat = false;
  /** What can be done here, for whoever is on foot. */ prompt = ''; deed: (() => void) | null = null; near: 'car' | 'bike' | null = null;
  readonly knocks: Knock[] = []; readonly dash: Dash = { name: '', bike: false, kmh: 0, gear: 'P', rpm: 0, red: 1, load: 0, slide: 0, strain: 0, skid: 0, brake: 0, mass: 1500, rough: 0, hand: false, seat: false, voice: 'none', pitch: 1, level: 1, inside: 0.5, horn: false, type: 0, gas: 0, shifting: false, limited: false, hurt: unhurt(), knocks: this.knocks };
  /** Whom the visitor has waved at. */ private called = 0;
  private wait = 0; private stopping = false; private lifted = true; private cab: Cabin | null = null; private discs: number[] = []; private r = 0.5; private readonly hands: Hands = { gas: 0, brake: 0, steer: 0, hand: false, soft: false }; private readonly under: Under = { grip: 1, drag: 0, front: 0, rear: 0, tilt: 0, rough: 0 };
  /** The way from where the eyes were to where they are going: seconds left, of how many. */ private left = 0; private whole = 1; private readonly fromP = new pc.Vec3(); private readonly fromQ = new pc.Quat(); private readonly P = new pc.Vec3(); private readonly Q = new pc.Quat(); private readonly q = new pc.Quat();
  /** The vehicle somebody is just stepping out of. */ private behindMe: Own | null = null; /** km/h at the end of the dial */ private scale = 200; private wasYaw = 0; private far = 6; private door = 0; private quiet = 0; private headX = 0; private headZ = 0; private headY = 0; private clock = 0;
  /** Others that it pushes out of the way. */ readonly shove: Shove;
  constructor(private readonly city: Streets, private readonly me: Player) { this.shove = new Shove(city, (speed, hard) => this.bang(speed, hard), this.knocks); if (city.damage) city.damage.knocks = this.knocks; }
  get on(): boolean { return this.own !== null; }
  /** One knock at a time, unless a harder one comes: a crash is heard even right after a curb. */ private loud = 0; private bang(speed: number, hard: number): void { if (this.quiet < 0.5 || hard > this.loud + 0.25) { this.quiet = 0.8; this.loud = hard; this.knocks.push({ kind: speed > 2.2 ? 'crash' : 'bump', hard }); } }

  // ------------------------------------------------------------------------------------------------ getting in
  /** On foot: what is within reach? A few times a second is enough. */
  look(dt: number): void {
    if ((this.wait -= dt) > 0) return; this.wait = 0.12; const p = this.me, s = this.city.sim; let best: Target | null = null, bd = 9; if (!s || p.mode !== 'walk' || p.frozen || (!this.city.collider.sky?.up(p.x, p.z, p.feet) && (p.feet > 2 || p.feet < -0.6)) || p.aboard >= 0) { this.called = 0; this.offer(null); return; }
    const box = (x: number, z: number, yaw: number, type: number): number => { const d = DIMS[type]!, sn = Math.sin(yaw), c = Math.cos(yaw), dx = p.x - x, dz = p.z - z; return Math.hypot(Math.max(0, Math.abs(-sn * dx - c * dz) - d.length / 2), Math.max(0, Math.abs(c * dx - sn * dz) - d.width / 2)); };
    const ahead = (x: number, z: number): number => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1; return 0.35 * (1 - (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d); }; // of two, the one that one looks at
    const shy = (d: number, x: number, z: number): boolean => d > REACH && ahead(x, z) > 0.03; // farther away one has to look at it
    const try_ = (d: number, t: () => Target): void => { if (d < bd) { bd = d; best = t(); } };
    for (let k = 0; k < s.parked.n; k++) { const i = s.parked.shown[k]!, x = s.parked.x[i]!, z = s.parked.z[i]!, type = s.parked.type[i]!; if (Math.abs(x - p.x) > 9 || Math.abs(z - p.z) > 9 || Math.abs(p.feet) > 2.5 || !CARS[type]) continue; const d = box(x, z, s.parked.yaw[i]!, type); if (d < NEAR) try_(d + ahead(x, z) * 1.2, () => ({ name: CARS[type]!.name, bike: false, type, id: (0x80000000 | i) >>> 0, still: shy(d, x, z), take: () => s.own.take(i) })); }
    for (const o of s.own.list) if (!o.driven && !o.loose && Math.abs(o.y - p.feet) < 2) { const bike = o.type === VT.Cyclist, d = box(o.x, o.z, o.yaw, o.type); if (d < (bike ? REACH : NEAR)) try_(d, () => ({ name: bike ? (o.tint < 0.5 ? BIKES.share.name : BIKES.ebike.name) : carName(o.type, o.tint), bike, type: o.type, id: o.id, tint: o.tint, kind: o.tint < 0.5 ? 'share' : 'ebike', take: () => s.relieve(o.id) })); }
    // whoever is on their way: it counts where they would come to a stop. On the road, or looking straight at them, it is also written on the screen
    const v = s.vehicles, street = this.city.collider.surface(p.x, p.z) === K.Road || Math.abs(p.feet) > 2.5; if (this.called && !s.takeover.calls(this.called)) this.called = 0;
    for (let i = 0; i < v.count; i++) {
      const id = v.id[i]!, type = v.type[i]!, x = v.x[i]!, z = v.z[i]!, V = v.speed[i]!; if (id >= 0x80000000 || !CARS[type] || Math.abs(x - p.x) > 34 || Math.abs(z - p.z) > 34 || Math.abs(v.y[i]! - p.feet) > 2 || v.flags[i]! & (VFLAG.Siren | VFLAG.Empty)) continue;
      const yaw = v.yaw[i]!, moves = Math.abs(V) > 0.15, on = (V * Math.abs(V)) / (2 * BRAKES) + V * 0.25, d = moves ? box(x - Math.sin(yaw) * on, z - Math.cos(yaw) * on, yaw, type) : box(x, z, yaw, type);
      if (this.called === id) { if (!moves && d < CALLED) { this.called = 0; this.enter({ name: carName(type, v.tint[i]!), bike: false, type, take: () => s.relieve(id) }); return; } continue; }
      if (d > (moves ? NEAR + 1.2 : NEAR) || !s.takeover.can(id)) continue; const w = ahead(x, z);
      try_(d + 0.25 + w * 1.2, () => ({ name: carName(type, v.tint[i]!), bike: false, type, id, tint: v.tint[i]!, theirs: true, still: moves ? !street && !(w < 0.02 && V < 6) : !street && shy(d, x, z), ...(moves ? { stop: id } : {}), take: () => s.relieve(id) }));
    }
    for (const b of this.city.docked) if (!b.out && Math.abs(b.x - p.x) < 2 && Math.abs(b.z - p.z) < 2) { const d = Math.hypot(b.x - p.x, b.z - p.z) - 0.5; if (d < REACH) try_(d + ahead(b.x, b.z), () => ({ name: BIKES[b.kind].name, bike: true, kind: b.kind, take: () => this.undock(b) })); }
    this.offer(best);
  }
  private offer(t: Target | null): void { this.near = t ? (t.bike ? 'bike' : 'car') : null; this.prompt = t && !t.still ? `${t.bike ? 'Ride' : t.theirs ? 'Take' : 'Drive'} the ${t.name}: press E` : ''; this.deed = t ? () => (t.stop ? this.wave(t.stop) : this.enter(t)) : null; const type = t && !t.bike ? t.type! : -1; this.looks = type === this.liked ? this.looks + 1 : 0; this.liked = type; if (type >= 0 && this.looks === LINGER && t?.id !== undefined) this.prepare(type, t.id, t.tint ?? 0); }
  /** Its inside and its finer body are only built for those who stay beside it: whoever just walks past a row of parked cars pays nothing. */ private liked = -1; private looks = 0;
  private prepare(type: number, id: number, tint: number): void { this.city.interior?.ready(inside(type)); this.city.finest?.want(type, id, tint); }
  /** Stop! As soon as it stands one gets in. */
  private wave(id: number): void { if (this.city.sim!.takeover.hail(id)) this.called = id; this.wait = 0; this.offer(null); }
  /** Out of the dock backwards, and round to where there is most room. */
  private undock(b: Docked): Own | null {
    const s = this.city.sim!, C = this.city.collider, sn = Math.sin(b.yaw), c = Math.cos(b.yaw), x = b.x + sn * 1.7, z = b.z + c * 1.7; b.out = true; b.away(true); let best = b.yaw + Math.PI, most = -1;
    for (const a of [Math.PI, Math.PI / 2, -Math.PI / 2, 0]) { const y = b.yaw + a; let free = 0; for (let t = 0.6; t < 9; t += 0.6) { if (C.blocked(x - Math.sin(y) * t, z - Math.cos(y) * t, 0.4)) break; free = t; } if (free > most + 0.5) { most = free; best = y; } }
    const spot = C.blocked(x, z, 0.35) ? C.free(x, z) : [x, z]; return s.own.add(VT.Cyclist, spot[0]!, C.ground(spot[0]!, spot[1]!), spot[1]!, turn(best), b.kind === 'share' ? 0.25 : 0.75, () => { b.out = false; b.away(false); });
  }
  private enter(t: Target): void {
    const o = t.take(); if (!o) { this.offer(null); return; } const d = DIMS[o.type]!, kind = t.kind ?? 'share'; this.own = o; o.driven = o.mine = true; o.loose = false; o.flags = 0; const from = Math.hypot(o.x - this.me.x, o.z - this.me.z);
    if (t.bike) { this.city.sim!.takeover.forget(); const m = new Bike(BIKES[kind], d.wheelbase); m.put(o.x, o.z, o.yaw, o.y); m.dist = o.dist; this.motion = m; this.cab = null; Object.assign(this.dash.hurt, UNHURT); this.r = 0.27; this.discs = [0.55, 0, 0, 0, -0.5, 0]; }
    else { this.prepare(o.type, o.id, o.tint); if (!t.theirs) this.city.sim!.takeover.forget(); const m = new Car(CARS[o.type]!, d.length, d.width, d.wheelbase, d.overhang); m.put(o.x, o.z, o.yaw, o.y); m.steer = o.steer; m.dist = o.dist; this.motion = m; this.cab = CABINS[inside(o.type)]; this.frame(d.length, d.width, o.short ?? null); this.sink = 0; this.door = 0.75; o.flags = VFLAG.DoorL; this.knocks.push({ kind: 'door', hard: 0.45 }); }
    const D = this.dash, m = this.motion; D.name = t.name; D.bike = t.bike; D.mass = m.mass; D.type = o.type; if (m instanceof Car) { const v = m.spec.voice; D.voice = v.loop; D.pitch = v.pitch; D.level = v.level; D.inside = v.inside; D.red = m.spec.red; this.scale = Math.ceil((m.spec.top * 1.08) / 40) * 40; } else D.voice = kind === 'ebike' ? 'electric' : 'none';
    this.stopping = false; this.offer(null); this.wasYaw = o.yaw; this.far = this.back(); this.glide(Math.max(IN, Math.min(1.7, from / 5.5))); this.me.board(o.yaw, this.seat ? this.gaze : this.tilt);
  }
  /** For `resume`, on another page. */
  get ridden(): Ridden | null { const o = this.own, D = this.dash; return o && { type: o.type, tint: o.tint, name: D.name, seat: this.seat, ...(D.bike ? { bike: o.tint < 0.5 ? 'share' as const : 'ebike' as const } : {}) }; }
  /** At the wheel again, standing, where the visitor is or a few metres along the same lane if somebody else is there already. */
  resume(r: Ridden): void {
    const s = this.city.sim, p = this.me, C = this.city.collider, d = DIMS[r.type], sn = Math.sin(p.yaw), c = Math.cos(p.yaw); if (!s || !d || this.own || (r.bike ? r.type !== VT.Cyclist : !CARS[r.type])) return;
    // (up on an expressway only what stands up there is in the way, not the columns below; to rub along a barrier is no reason to go elsewhere)
    const up = C.sky?.up(p.x, p.z, p.feet) ?? false, shut = (x: number, z: number): boolean => { if (!up) return C.blocked(x, z, d.width / 2); const [a, b] = C.move(x, z, 0, 0, d.width / 2, p.feet + 0.26, p.feet); return Math.hypot(a - x, b - z) > 0.3; };
    const v = s.vehicles, taken = (x: number, z: number): boolean => { for (let i = 0; i < v.count; i++) { const e = DIMS[v.type[i]!]!, dx = Math.abs(v.x[i]! - x), dz = Math.abs(v.z[i]! - z), a = Math.abs(sn * dx) + Math.abs(c * dz), b = Math.abs(c * dx) + Math.abs(sn * dz); if (a < (d.length + e.length) / 2 + 1.5 && b < (d.width + e.width) / 2 + 0.4) return true; } for (let t = -d.length / 2; t <= d.length / 2; t += 0.8) if (shut(x - sn * t, z - c * t)) return true; return false; };
    let x = p.x, z = p.z; for (const t of [0, -7, 7, -14, 14, -21, 21]) if (!taken(p.x - sn * t, p.z - c * t)) { x = p.x - sn * t; z = p.z - c * t; break; }
    const yaw = p.yaw; this.seat = r.seat; this.enter({ name: r.name, bike: !!r.bike, kind: r.bike, type: r.type, take: () => s.own.add(r.type, x, C.level(x, z, p.feet), z, yaw, r.tint) }); this.left = 0; this.door = 0; if (this.own) (this.own as Own).flags = 0; this.knocks.length = 0; this.city.cut();
  }
  /** How it moves, but not where it is: a vehicle that goes on over the edge of the map keeps its speed, its gear and its lean (app/onward.ts). */
  get pace(): object { return Object.fromEntries(Object.entries(this.motion ?? {}).filter(([k, v]) => (typeof v === 'number' || typeof v === 'boolean') && !PLACE.has(k))); }
  /** To be set after `resume` with the same kind of vehicle. */
  roll(pace: object): void { if (!this.motion) return; Object.assign(this.motion, pace); this.far = this.back() + this.motion.speed * 0.035; }
  /** It will be needed soon. */ expect(r: Ridden): void { if (!r.bike && CARS[r.type]) this.prepare(r.type, 0, r.tint); }
  /** What of the nose and the tail was pressed in when `discs` were made. */ private short: Own['short'] = null; /** Walls it has run into in this frame, and when it last did: the way out of the wall. */ private readonly walls: { x: number; z: number; nx: number; nz: number; e: number; v: number }[] = []; private struck = { nx: 0, nz: 0, at: -9 }; /** Metres that it still moves on into the wall, because it has become shorter. */ private sink = 0;
  /** Says what the walls of this frame have done to it: all that point the same way are one. */
  private crashed(o: Own): void {
    const W = this.walls, D = this.city.damage; if (!W.length) return; if (D) for (const a of W) { if (a.e <= 0) continue; let e = a.e, X = a.x * a.e, Z = a.z * a.e, lo = 0, hi = 0, v = a.v; for (const b of W) if (b !== a && b.e > 0 && a.nx * b.nx + a.nz * b.nz > 0.8) { e += b.e; X += b.x * b.e; Z += b.z * b.e; v = Math.max(v, b.v); const t = (b.x - a.x) * -a.nz + (b.z - a.z) * a.nx; lo = Math.min(lo, t); hi = Math.max(hi, t); b.e = 0; }
      const x = X / e, z = Z / e, m = (x - a.x) * -a.nz + (z - a.z) * a.nx, [p, q] = extent(this.city.collider, a.x, a.z, a.nx, a.nz, o.y); this.struck = { nx: a.nx, nz: a.nz, at: this.clock }; D.hit({ id: o.id, type: o.type, x: o.x, z: o.z, yaw: o.yaw, px: x, pz: z, nx: a.nx, nz: a.nz, lo: Math.min(lo, p) - m, hi: Math.max(hi, q) - m, e: e / 1000, v, y: 0.9, h: 0.9 }); a.e = 0; }
    W.length = 0;
  }
  /** What is broken changes how it drives, and how long it is. */
  private ail(o: Own, m: Car, h: number): void {
    const D = this.city.damage; if (!D) return; D.harm(o, m.harm); const u = D.hurt(o); if (u) Object.assign(this.dash.hurt, u); else Object.assign(this.dash.hurt, UNHURT);
    if ((o.short ?? null) !== this.short) { const f = (o.short?.[0] ?? 0) - (this.short?.[0] ?? 0), r = (o.short?.[1] ?? 0) - (this.short?.[1] ?? 0), d = DIMS[o.type]!, along = Math.sin(m.yaw) * this.struck.nx + Math.cos(m.yaw) * this.struck.nz; this.frame(d.length, d.width, o.short ?? null); if (this.clock - this.struck.at < 0.5 && Math.abs(along) > 0.7) this.sink = along > 0 ? Math.max(0, f) : -Math.max(0, r); }
    if (this.sink) { const go = clamp(this.sink, -7 * h, 7 * h), s = Math.sin(m.yaw), c = Math.cos(m.yaw); this.sink -= go; m.x -= s * go; m.z -= c * go; }
  }
  /** Straight into the seat of one that stands there, without the steps to its door. */
  board(o: Own): void { const bike = o.type === VT.Cyclist, kind: BikeKind | undefined = bike ? (o.tint < 0.5 ? 'share' : 'ebike') : undefined; this.enter({ name: kind ? BIKES[kind].name : carName(o.type, o.tint), bike, kind, type: o.type, take: () => o }); this.left = 0; this.door = 0; if (this.own) this.own.flags = 0; this.knocks.length = 0; this.city.cut(); }
  /** Circles all around the outline that stand for it when it meets something. */
  private frame(length: number, width: number, short: Own['short'] = null): void {
    const r = (this.r = Math.min(0.5, width * 0.27)), a0 = r - length / 2 + (short?.[1] ?? 0), a1 = length / 2 - r - (short?.[0] ?? 0), hw = width / 2 - r, n = Math.ceil((a1 - a0) / 0.95), out: number[] = []; this.short = short; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; out.push(a, -hw, a, hw); if ((i === 0 || i === n) && hw > r) out.push(a, 0); } this.discs = out;
  }

  // ------------------------------------------------------------------------------------------------ getting out
  /** Brakes to a stand if need be, and gets out. */
  leave(): void { if (this.own) { this.stopping = true; this.lifted = false; } }
  /** Out at once, wherever that is: somebody flies off, or goes to another place. */
  eject(): { x: number; y: number; z: number } | null { if (!this.own) return null; const to = this.beside(); this.own.vx = this.own.vz = this.own.speed = 0; this.release(); return to; }
  private release(): void { const o = this.own!; o.driven = o.mine = false; o.rest = BACK; o.left = 0; o.wants = 0; o.lights = 0; o.vx = o.vz = o.speed = 0; o.flags = VFLAG.Empty; this.own = null; this.motion = null; this.door = 0; this.dash.voice = 'none'; this.dash.horn = false; this.wait = 0.6; }
  /** Where one stands after getting out. */
  private beside(): { x: number; y: number; z: number } {
    const o = this.own!, C = this.city.collider, sn = Math.sin(o.yaw), c = Math.cos(o.yaw), at = (f: number, r: number): [number, number] => [o.x - sn * f + c * r, o.z - c * f - sn * r], f = this.cab ? -this.cab.hip[2] : 0, w = o.hw + 0.5, up = C.sky?.up(o.x, o.z, o.y) ?? false, shut = (x: number, z: number): boolean => { if (!up) return C.blocked(x, z, 0.33); const [a, b] = C.move(x, z, 0, 0, 0.33, o.y + 0.3, o.y); return !C.sky!.up(x, z, o.y) || Math.hypot(a - x, b - z) > 0.05; }; let to: [number, number] | null = null;
    for (const [a, b] of [[f, -w], [f - 1, -w], [f, w], [f - 1.2, w], [-o.hl - 0.6, 0], [o.hl + 0.6, 0]] as const) { const q = at(a, b); if (!shut(q[0], q[1]) && !this.inside(q[0], q[1])) { to = q; break; } }
    const [x, z] = to ?? (up ? at(-o.hl - 0.6, 0) : C.free(...at(f, -w))); return { x, z, y: C.level(x, z, o.y) };
  }
  private exit(): void {
    const o = this.own!, to = this.beside(), yaw = this.me.yaw; this.knocks.push({ kind: this.dash.bike ? 'bump' : 'door', hard: this.dash.bike ? 0.15 : 0.8 }); this.glide(OUT); this.release(); if (this.seat && !this.dash.bike) this.behindMe = o; this.me.setMode('walk'); this.me.teleport(to.x, to.z, yaw, 0, to.y); this.city.cut(0.3);
  }
  private inside(x: number, z: number): boolean { const v = this.city.sim!.vehicles, me = this.own!.id; for (let i = 0; i < v.count; i++) { if (v.id[i] === me || Math.abs(v.x[i]! - x) > 14 || Math.abs(v.z[i]! - z) > 14 || Math.abs(v.y[i]! - this.own!.y) > 2) continue; const d = DIMS[v.type[i]!]!, s = Math.sin(v.yaw[i]!), c = Math.cos(v.yaw[i]!), dx = x - v.x[i]!, dz = z - v.z[i]!; if (Math.abs(-s * dx - c * dz) < d.length / 2 + 0.3 && Math.abs(c * dx - s * dz) < d.width / 2 + 0.3) return true; } return false; }

  // ------------------------------------------------------------------------------------------------ on the way
  update(dt: number, env: EnvState): void {
    const o = this.own, m = this.motion, p = this.me; if (!o || !m) { this.quiet -= dt; if (this.city.sim) this.shove.drift(dt, env, p.x, p.z); return; } this.clock += dt; const w = p.wheel(), h = this.hands, ready = this.left <= IN - OUT;
    h.soft = w.soft; h.hand = w.hand; h.steer = -w.right; h.gas = ready ? Math.max(0, w.ahead) : 0; h.brake = Math.max(0, -w.ahead); this.dash.horn = w.horn; if (w.view) this.flip(); if (w.out) { this.stopping = !this.stopping; this.lifted = false; } if (h.gas < 0.1) this.lifted = true;
    if (this.stopping) { if (h.gas > 0.2 && m.speed > 1 && this.lifted) this.stopping = false; /* (a new push on the gas, not the one from before) */ else { h.gas = m.u < -0.1 ? 1 : 0; h.brake = m.u > 0.05 ? 1 : 0; h.hand = m.speed < 0.6; if (m.speed < 0.35) { this.exit(); this.shove.drift(dt, env, p.x, p.z); return; } } }
    if (w.horn && this.dash.bike && this.quiet <= 0) { this.quiet = 1.1; this.knocks.push({ kind: 'bell', hard: 1 }); } this.quiet -= dt; if (this.door > 0 && (this.door -= dt) <= 0) { o.flags &= ~VFLAG.DoorL; this.knocks.push({ kind: 'door', hard: 1 }); }
    o.wants = w.horn ? 9 : h.gas > 0.1 || h.brake > 0.1 ? 1.5 : 0; this.guard(h, dt); const n = Math.max(1, Math.min(24, Math.ceil(dt * RATE))), step = Math.min(dt, 0.1) / n; m.thump = 0; this.shove.begin(dt, env, o);
    for (let i = 0; i < n; i++) { const x = m.x, z = m.z, yaw = m.yaw; if (!(i & 1)) this.ground(env); m.step(step, h, this.under); if (this.offLimits()) { m.x = x; m.z = z; m.yaw = yaw; m.u *= -0.15; m.v = m.r = 0; } if (i & 1 || i === n - 1) this.meet(i & 1 ? 2 * step : step); } this.shove.end(dt, o.x, o.z);
    if (m.thump > 0.25 && this.quiet < 0.6) { this.quiet = 0.9; this.loud = clamp(m.thump / 2.2, 0.15, 1); this.knocks.push({ kind: 'bump', hard: this.loud }); }
    this.write(o, m, env); this.crashed(o); if (m instanceof Car) this.ail(o, m, dt); this.feel(dt, m); p.x = o.x; p.z = o.z; p.feet = o.y;
    // the head goes along with the vehicle, and looks ahead again by itself after a while
    const by = turn(m.yaw - this.wasYaw); this.wasYaw = m.yaw; const drift = m.speed > 3 ? clamp(Math.atan2(-m.v, Math.abs(m.u)), -0.5, 0.5) : 0, back = this.seat ? 0 : m.u < -0.6 ? 0 : -drift * 0.6;
    if (this.seat) p.ride(by, m.yaw, this.gaze, m.speed > 1.5 || this.left > 0 ? 3 : 0, dt); else p.ride(by * 0.25, m.yaw + back, this.tilt, m.speed > 0.7 || this.left > 0 ? 2.6 + m.speed * 0.05 : 0, dt);
  }
  private write(o: Own, m: Car | Bike, env: EnvState): void {
    const car = m instanceof Car, s = Math.sin(m.yaw), c = Math.cos(m.yaw); o.x = car ? m.mx : m.x; o.z = car ? m.mz : m.z; o.y = m.y; o.yaw = turn(m.yaw); o.pitch = m.pitch; o.rock = Math.round(m.rock * 2800) / 2800; o.roll = Math.round(m.roll * (car ? 5600 : 700)) / (car ? 5600 : 700); // (as the shader gets them, so that the cabin does not tremble around the eyes)
    o.speed = m.u; o.dist = m.dist; o.steer = m.steer; o.vx = -s * m.u - c * m.v; o.vz = -c * m.u + s * m.v; const dark = Math.max(env.night, 0.9 * env.storm, env.rain * 0.8, env.snow, env.fog * 1.4) > 0.2;
    o.lights = (dark ? LIGHT.Head : 0) | (m.braking ? LIGHT.Brake : 0) | (BARS.has(o.type) ? LIGHT.Beacon : 0); if (this.seat && this.left < IN * 0.5 && (!car || Math.max(env.rain, env.snow) < 0.02)) o.flags |= VFLAG.Empty; else o.flags &= ~VFLAG.Empty; // (in a car that counts as empty the wipers rest)
    const D = this.dash; D.kmh = Math.abs(m.u) * 3.6; D.slide = m.slide; D.strain = m.strain; D.skid = Math.max(m.skid, this.shove.scrub); D.brake = m.brake; D.rough = this.under.rough; D.hand = this.hands.hand; D.seat = this.seat; D.gas = m.u < -0.1 ? this.hands.brake : this.hands.gas; if (car) { D.shifting = m.changing; D.limited = m.limited; D.rpm = m.rpm; D.load = m.load; D.gear = m.gear < 0 ? 'R' : m.spec.gears.length < 2 ? 'D' : String(m.gear); } else { D.rpm = m.cadence * 60; D.load = m.effort; D.gear = m.spec.gears.length < 2 ? '' : String(m.gear); }
  }

  /** The road under the four wheels. */
  private ground(env: EnvState): void {
    const m = this.motion!, C = this.city.collider, u = this.under, s = Math.sin(m.yaw), c = Math.cos(m.yaw), car = m instanceof Car, x0 = car ? m.mx : m.x, z0 = car ? m.mz : m.z, a = car ? m.axleF : 0.53, b = car ? m.axleR : -0.53, w = car ? m.wide / 2 - 0.16 : 0, y = m.y;
    const at = (f: number, r: number): number => { const g = C.level(x0 - s * f + c * r, z0 - c * f - s * r, y); return Math.abs(g - y) > 1.5 && g < y ? y : g; }, fl = at(a, -w), fr = w ? at(a, w) : fl, rl = at(b, -w), rr = w ? at(b, w) : rl;
    u.front = (fl + fr) / 2; u.rear = (rl + rr) / 2; u.tilt = w ? Math.atan2((fl + rl - fr - rr) / 2, 2 * w) : 0; const k = Math.abs(y) > 0.4 && C.sky?.up(x0, z0, y) ? K.Road : C.surface(x0, z0), soft = k === K.Grass ? 0.62 : k === K.Sand ? 0.5 : k === K.Board || k === K.Deck ? 0.85 : 1, wet = Math.min(1, Math.max(env.wet, env.rain));
    u.grip = soft * (1 - 0.34 * wet) * (1 - 0.58 * env.snowCover) * (env.temperature < -1 && wet > 0.3 ? 0.7 : 1); u.drag = (k === K.Grass ? 0.05 : k === K.Sand ? 0.16 : 0) + 0.02 * env.snowCover; u.rough = k === K.Road ? 0.06 : k === K.Track ? 0.3 : k === K.Grass ? 0.7 : k === K.Sand ? 0.5 : 0.16;
  }
  /** Water, the railway in its cut, a ledge (in the Don Valley the ground itself lies deep), and the end of the world. */
  private offLimits(): boolean {
    const m = this.motion!, C = this.city.collider, s = Math.sin(m.yaw), c = Math.cos(m.yaw), x0 = m instanceof Car ? m.mx : m.x, z0 = m instanceof Car ? m.mz : m.z, D = this.discs, way = m.u < 0 ? -1 : 1;
    for (let i = 0; i < D.length; i += 2) { const f = D[i]!, r = D[i + 1]!; if (f * way < 0) continue; const x = x0 - s * f + c * r, z = z0 - c * f - s * r, up = C.sky?.up(x, z, m.y), k = up ? K.Road : C.surface(x, z); if (k === K.Quay || k === K.Outer || k === K.Ballast || k === K.Retain || (!up && (inValley(x, z) ? C.level(x, z, m.y) < m.y - 1.4 : C.ground(x, z) < -1)) || outside(x, z) > -9) return true; } return false;
  }
  /** Walls, posts, trees, furniture and other vehicles. */
  private meet(h: number): void {
    const m = this.motion!, C = this.city.collider, D = this.discs, r = this.r, car = m instanceof Car; this.city.loose?.strike(m, car ? m.mx : m.x, car ? m.mz : m.z, m.y, m.yaw, this.own!.hl, this.own!.hw, car ? this.roof : 1.9, !car, this.hands.gas + this.hands.brake > 0.2, 2 / RATE, this.knocks, this.own!.id); let s = Math.sin(m.yaw), c = Math.cos(m.yaw), x0 = car ? m.mx : m.x, z0 = car ? m.mz : m.z;
    for (let i = 0; i < D.length; i += 2) { const f = D[i]!, b = D[i + 1]!, x = x0 - s * f + c * b, z = z0 - c * f - s * b, [nx, nz] = C.move(x, z, 0, 0, r, m.y + 0.26, m.y), dx = nx - x, dz = nz - z, d = Math.hypot(dx, dz); if (d < 0.002) continue; this.knock(x - (dx / d) * r, z - (dz / d) * r, dx / d, dz / d, Math.min(d, 0.3), 0, 0); s = Math.sin(m.yaw); c = Math.cos(m.yaw); x0 = car ? m.mx : m.x; z0 = car ? m.mz : m.z; }
    this.shove.step(h, m, this.own!);
  }
  /** Pushed out along (nx, nz), and what that does to its speed: a dull knock that hardly bounces, and rubs along. */
  private knock(px: number, pz: number, nx: number, nz: number, deep: number, ox: number, oz: number): void {
    const m = this.motion!; m.x += nx * deep; m.z += nz * deep; const [ax, az] = m.at(px, pz), vx = ax - ox, vz = az - oz, vn = vx * nx + vz * nz; if (vn >= -0.02) return; const arm = (pz - m.z) * nx - (px - m.x) * nz, k = 1 / m.mass + (arm * arm) / m.turns, j = (-1.12 * vn) / k, tx = vx - nx * vn, tz = vz - nz * vn, t = Math.hypot(tx, tz), f = t > 0.05 ? Math.min(0.32 * j, t * m.mass * 0.5) / t : 0;
    m.hit(px, pz, nx * j - tx * f, nz * j - tz * f); if (vn < -1.6 && m instanceof Car) this.walls.push({ x: px, z: pz, nx, nz, e: (0.5 * vn * vn) / k, v: -vn }); if (vn < -0.7) this.bang(-vn, clamp(-vn / 9, 0.12, 1));
  }

  /** People first: the speed from which it can still stop before anybody on its way, whatever the driver does. Newer cars also brake at the last moment before other cars, unless the foot stays on the gas. */
  private guard(h: Hands, dt: number): void {
    const m = this.motion!, o = this.own!, s = this.city.sim!, way = m.u < -0.05 || (m instanceof Car && m.gear < 0) ? -1 : 1, v = m.u * way, sn = Math.sin(m.yaw), c = Math.cos(m.yaw), x0 = o.x, z0 = o.z, most = m.spec.brakes * 0.8 * Math.min(1, this.under.grip * 0.95), look = Math.max(2.5, (v * v) / (2 * most) + v * 0.35 + 2.5), bend = Math.abs(m.u) > 1.5 ? m.r / m.u : m instanceof Car ? Math.tan(m.steer) / m.base : 0, wide = o.hw + 0.38; let brake = Infinity, wall = Infinity;
    const see = (x: number, z: number, vx: number, vz: number, size: number, hard: boolean): void => {
      const dx = x - x0, dz = z - z0; if (dx * dx + dz * dz > (look + o.hl + size) ** 2) return; const f = (-sn * dx - c * dz) * way, g = f - o.hl - size; if (g < -0.7 || g > look) return; const l = -(c * dx - sn * dz), off = l - 0.5 * bend * f * f; if (Math.abs(off) > wide + (hard ? 0 : size * 0.4) || (g < 0 && Math.abs(l) > o.hw + 0.1)) return;
      const along = Math.max(0, (-sn * vx - c * vz) * way), room = Math.max(0, g - (hard ? 0.55 : 0.8)); brake = Math.min(brake, along + Math.sqrt(2 * most * (hard ? 1 : 1.22) * room)); if (hard) wall = Math.min(wall, along + Math.sqrt(2 * 24 * Math.max(0, g - 0.22)));
    };
    const q = s.peds; for (let i = 0; i < q.count; i++) if (Math.abs(q.y[i]! - m.y) < 1.4) { const a = q.yaw[i]!, w = q.speed[i]!; see(q.x[i]!, q.z[i]!, -Math.sin(a) * w, -Math.cos(a) * w, 0.22, true); }
    const t = s.vehicles, helps = m instanceof Car && m.spec.calm >= 0.4 && h.gas < 0.5; for (let i = 0; i < t.count; i++) { if (t.id[i] === o.id || Math.abs(t.y[i]! - m.y) > 1.6 || ELSEWHERE.has(t.type[i]!)) continue; const a = t.yaw[i]!, w = t.speed[i]!, bike = t.type[i] === VT.Cyclist; if (bike) see(t.x[i]!, t.z[i]!, -Math.sin(a) * w, -Math.cos(a) * w, 0.75, true); else if (helps && v > 3) { const d = DIMS[t.type[i]!]!, across = Math.abs(Math.sin(a - m.yaw)); if (across < 0.35) see(t.x[i]!, t.z[i]!, -Math.sin(a) * w, -Math.cos(a) * w, d.length / 2, false); } }
    if (v > brake * 0.97 + 0.02 || (brake < 0.3 && h.gas > 0 && way > 0)) { if (way > 0) { h.gas = 0; if (v > 0.1) h.brake = 1; } else { h.brake = 0; if (v > 0.1) h.gas = 1; } } if (v > wall) { m.u = wall * way; if (wall < 0.2) { m.v *= 0.5; m.r *= 0.5; } }
  }

  // ------------------------------------------------------------------------------------------------ eyes
  private flip(): void { this.seat = !this.seat; const m = this.motion!; this.far = this.back(); this.glide(0.45); this.me.board(m.yaw, this.seat ? this.gaze : this.tilt); }
  private get gaze(): number { return this.dash.bike ? GAZE_BIKE : GAZE; }
  /** Metres from the middle of the vehicle to the camera behind it. The taller and longer it is, the farther back: a truck fills no more of the picture than a car does. */
  private back(): number { const o = this.own!; return this.dash.bike ? 3.4 : o.hl + 3.2 + o.hw + Math.max(0, this.roof - 1.9) * 2.9 + Math.max(0, o.hl - 3) * 0.35; }
  private get roof(): number { return ROOF[this.own!.type] ?? this.cab?.shell[3] ?? 1.4; }
  /** What the camera behind the vehicle circles around, metres above the road. */ private get mid(): number { return this.dash.bike ? 1.6 : 0.8 + Math.min(2.6, this.roof * 0.62); }
  /** How it looks down by itself: over the roof of a truck, but from below the wire of the streetcars. */ private get tilt(): number { return this.roof > 2.2 && !this.dash.bike ? -Math.min(0.2, (UNDER_WIRE - this.mid) / this.back()) : -0.16; }
  private glide(sec: number): void { this.left = this.whole = sec; this.fromP.copy(this.P); this.fromQ.copy(this.Q); }
  /** What the body feels: pressed into the seat, thrown forward in braking, to the outside in a bend. */
  private feel(dt: number, m: Car | Bike): void { const k = 1 - Math.exp(-dt * 7), give = m instanceof Car ? 1 : 0.5; this.headZ += (clamp(m.ax * 0.0085, -0.075, 0.055) * give - this.headZ) * k; this.headX += (clamp(m.ay * 0.0075, -0.06, 0.06) * give - this.headX) * k; this.headY += (m.heave - this.headY) * (1 - Math.exp(-dt * 30)); }
  /** Eyes of the driver in the model, metres. */
  eye(out: [number, number, number]): void { const c = this.cab, m = this.motion; if (c) { out[0] = -c.hip[0]; out[1] = Math.min(c.hip[1] + 0.665, c.shell[3] - 0.07); out[2] = c.hip[2] + 0.02; } else { const e = m instanceof Bike ? m.spec.eye : [1.6, 0.2]; out[0] = 0; out[1] = e[0]!; out[2] = e[1]!; } }
  /** Something in the way of the camera behind the car. What crosses overhead, such as a footbridge, is not. */ private wall(x: number, z: number, y: number): boolean { if (Math.abs(y) > 2) return false; const [a, b] = this.city.collider.move(x, z, 0, 0, 0.22, y + 1.1, y); return Math.hypot(a - x, b - z) > 0.05; }
  private readonly at: [number, number, number] = [0, 0, 0];
  apply(cam: pc.Entity, dt: number): void {
    const o = this.own, m = this.motion, p = this.me; if (o && m) {
      if (this.seat) {
        const e = this.at, bike = this.dash.bike; this.eye(e); e[0] += this.headX; e[1] += this.headY; e[2] += this.headZ; const a = o.rock, b = o.roll; onBody(o, bike, e, e); cam.setPosition(e[0], e[1], e[2]); // the head turns inside a cabin that leans; on a bike it stays almost upright
        const deg = 180 / Math.PI, lean = bike ? b * 0.45 : b; this.q.setFromEulerAngles((o.pitch + (bike ? 0 : a)) * deg, o.yaw * deg, 0); const roll = this.fromE(0, 0, -lean * deg), head = new pc.Quat().setFromEulerAngles(p.pitch * deg, turn(p.yaw - o.yaw) * deg, 0); cam.setRotation(this.q.mul(roll).mul(head));
      } else {
        const want = this.back() + m.speed * 0.035, cp = Math.cos(p.pitch), dx = Math.sin(p.yaw) * cp, dz = Math.cos(p.yaw) * cp, high = o.y + this.mid, C = this.city.collider; let free = want;
        for (let t = o.hl * 0.6; t < want; t += 0.4) if (this.wall(o.x + dx * t, o.z + dz * t, o.y)) { free = Math.max(1.2, t - 0.4); break; } this.far += (free - this.far) * (1 - Math.exp(-dt * (free < this.far ? 14 : 2.4))); const y = high - Math.sin(p.pitch) * this.far;
        cam.setPosition(o.x + dx * this.far, Math.max(C.level(o.x + dx * this.far, o.z + dz * this.far, o.y) + 0.35, y), o.z + dz * this.far); cam.setEulerAngles((p.pitch * 180) / Math.PI, (p.yaw * 180) / Math.PI, 0);
      }
    }
    const h = o && m ? (this.dash.bike || !(this.seat || this.left > 0) ? null : o) : this.left > 0 ? this.behindMe : null, I = this.city.interior; if (h) I?.show(inside(h.type), h, this.dash.voice === 'none' ? 0 : this.dash.rpm / (this.dash.red * 1.18), Math.abs(h.speed) * 3.6 / this.scale, Math.abs(h.speed) * 3.6); else { I?.hide(); this.behindMe = null; }
    if (this.left > 0) { this.left = Math.max(0, this.left - dt); const t = ease(1 - this.left / this.whole); this.P.lerp(this.fromP, cam.getPosition(), t); this.Q.slerp(this.fromQ, cam.getRotation(), t); cam.setPosition(this.P); cam.setRotation(this.Q); }
    this.P.copy(cam.getPosition()); this.Q.copy(cam.getRotation());
  }
  private readonly e = new pc.Quat(); private fromE(x: number, y: number, z: number): pc.Quat { return this.e.setFromEulerAngles(x, y, z); }
}
