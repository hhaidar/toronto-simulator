/**
 * Light things beside the road give way when somebody drives into them: bins, cones, newspaper boxes, chairs and boards fly off and tumble, signs on thin posts and parking meters snap at the foot
 * and fall over, the soft posts of the bike lanes bend and come up again. Lamps, signals, trees, hydrants, concrete and whatever is not in KINDS stay as solid as they were.
 *
 * What is hit is moved in its own place among the instances (objects.ts), so shape, colours and shadow stay what they were and nothing is ever there twice; signs that are baked into a larger
 * model are taken out of it (Cuts). Its entry in the collider goes away until it stands again, and that happens where nobody looks. How things tumble: tumble.ts.
 */
import type { Din } from '../audio/clatter.ts';
import type { VehicleState } from '../sim/types.ts';
import { DIMS, VT } from '../sim/types.ts';
import { looksOf } from '../sim/own.ts';
import type { PackedGeo } from './pack.ts';
import { CELL, type Block, type Relief } from './relief.ts';
import { angles, Body, FLAT, hullOf, MODE, type Floor, type Hull } from './tumble.ts';

interface Kind { kg: number; /** What it sounds like. */ din: Din; /** Stands on a thin post. */ way?: 'post' | 'bend'; /** Height of its weight, share of its own. */ low?: number; /** Gives way to a bicycle too. */ light?: true; /** Sheet metal and plastic off a vehicle: squeezed against a wall it crumples and does not stop anybody. */ limp?: true }
/** Everything that gives way, by the id of its model. */
export const KINDS: Readonly<Record<string, Kind>> = {
  bin: { kg: 85, din: 'hollow' }, bin_steel: { kg: 95, din: 'clank' }, bin_pedal: { kg: 85, din: 'hollow' }, bin_park: { kg: 95, din: 'clank', low: 0.33 }, news_box: { kg: 48, din: 'clank' },
  cone: { kg: 4, din: 'hollow', low: 0.2, light: true }, barrier: { kg: 26, din: 'rattle' }, sandwich_board: { kg: 13, din: 'rattle' }, muskoka_chair: { kg: 19, din: 'rattle' }, umbrella_pink: { kg: 38, din: 'clank', low: 0.4 }, umbrella_yellow: { kg: 38, din: 'clank', low: 0.4 }, bike_parked: { kg: 15, din: 'clank' },
  cart: { kg: 24, din: 'hollow' }, cart_blue: { kg: 24, din: 'hollow' }, cart_green: { kg: 22, din: 'hollow' }, cart_black: { kg: 26, din: 'hollow' }, bags_a: { kg: 34, din: 'soft', low: 0.3 }, bags_b: { kg: 16, din: 'soft', low: 0.35 }, bags_c: { kg: 42, din: 'soft', low: 0.3 }, cardboard: { kg: 9, din: 'soft' }, milk_crates: { kg: 9, din: 'hollow' }, clothes_rack: { kg: 22, din: 'clank' },
  patio_heater: { kg: 32, din: 'clank', low: 0.25 }, 'patio.heater': { kg: 32, din: 'clank', low: 0.25 }, 'patio.menu': { kg: 9, din: 'rattle', low: 0.35 }, 'patio.planter': { kg: 46, din: 'rattle', low: 0.3 },
  w_cone: { kg: 4, din: 'hollow', low: 0.2, light: true }, w_barrel: { kg: 15, din: 'hollow', low: 0.28 }, w_barrel_lit: { kg: 16, din: 'hollow', low: 0.28 }, w_barrier: { kg: 26, din: 'rattle' }, w_dig: { kg: 17, din: 'clank', low: 0.4 }, w_merge: { kg: 17, din: 'clank', low: 0.4 },
  traffic_post: { kg: 13, din: 'clank', way: 'post' }, street_sign_pole: { kg: 16, din: 'clank', way: 'post' }, stop_pole: { kg: 18, din: 'clank', way: 'post' }, parking_meter: { kg: 26, din: 'clank', way: 'post' }, bike_ring: { kg: 14, din: 'clank', way: 'post' }, 'track.post': { kg: 3, din: 'hollow', way: 'bend', light: true },
  // umbrellas with a foot of their own, open and furled; tables that are set out as one model with their chairs, and what becomes of them
  'patio.um_market': { kg: 30, din: 'clank', low: 0.3 }, 'patio.um_garden': { kg: 30, din: 'clank', low: 0.3 }, 'patio.um_canvas': { kg: 32, din: 'clank', low: 0.3 }, 'patio.um_teal': { kg: 34, din: 'clank', low: 0.3 },
  'patio.two': { kg: 31, din: 'clank' }, 'patio.four': { kg: 43, din: 'clank' }, 'patio.high': { kg: 38, din: 'clank' },
  'piece.table': { kg: 19, din: 'clank', low: 0.5 }, 'piece.chair': { kg: 6, din: 'rattle' }, 'piece.high': { kg: 24, din: 'clank', low: 0.5 }, 'piece.stool': { kg: 7, din: 'rattle' }, 'piece.stack': { kg: 38, din: 'rattle' }, 'piece.shade': { kg: 12, din: 'clank', low: 0.6 },
  /* falls from a balcony (encounter-chair.ts), whole and then bent */ 'piece.lawn': { kg: 5, din: 'rattle' }, 'piece.bent': { kg: 5, din: 'rattle' },
};
const IDS = Object.keys(KINDS), LIST = IDS.map((k) => KINDS[k]!);

/** The instances, see objects.ts. */
export interface Stage { readonly floats: Float32Array; readonly uints: Uint32Array; poke(slot: number): void; /** An instance of this model goes farther from where it stood than it is looked for: metres more, or less again. */ stray(model: number, slot: number, by: number): void; hides(model: number): boolean; setDynamic(model: number, first: number, count: number): void }
/** Bits of an instance: turned about all three axes; its model is drawn about a point given in its colour, in 1/256 m. */
export const LOOSE = 0x10000000, ANCHORED = 0x08000000;
/** The place in the collider. */ type Mark = readonly [number, number];
export interface Solid extends Floor { move(x: number, z: number, dx: number, dz: number, r: number, over: number, feet: number, /** Somebody on foot, for whom more is solid. */ walks?: boolean): [number, number]; stow(from: Mark, to: Mark, away: boolean): void }
/** Pieces of larger models, see cuts.ts. */
export interface Cuts { /** Everything that hangs on the post at this place, or null. */ on(x: number, z: number): number[] | null; /** Points that they have to lie on, from the foot of the post. */ corners(list: readonly number[], x: number, y: number, z: number): number[]; /** Takes them out and hands them to an instance of their own: its model, slot and the point it turns about; null = there is no room. */ take(list: readonly number[], x: number, z: number): { model: number; slot: number; x: number; z: number } | null; back(slot: number): void }

/** At most so many lie about, or if all of them are in view so many. */ const MOST = 40, LIMIT = 56;
/** Nobody sees it, and the visitor is so far away; or so far after so many seconds. */ const AWAY = 80, SOON = 32, LATER = 150;
/** Metres per second from which something is knocked over instead of pushed. */ const KNOCK = 1.5;
/** What a vehicle's bumper reaches when it stands on its wheels: from here to there, m. */ const CLEAR = 0.14, BUMPER = 0.5;
/** Roofs of the others, m. */ const TALL: Partial<Record<number, number>> = { [VT.Van]: 2.5, [VT.BoxTruck]: 3.3, [VT.Bus]: 3.2, [VT.Ambulance]: 2.8, [VT.FireEngine]: 2.95 };
/** Metres that an instance may be away from its patch before the patch is made larger. */ const ROOM = 25;
const { min, max, abs, hypot, sin, cos } = Math;

/** The vehicle somebody drives, as far as this needs it. */
export interface Rammer { x: number; z: number; u: number; v: number; r: number; /** What the driver feels: m/s² forwards, and how far the seat is thrown up. */ ax: number; heave: number; readonly mass: number; readonly turns: number; at(px: number, pz: number): [number, number]; hit(px: number, pz: number, ix: number, iz: number): void }
export interface Bang { kind: Din; hard: number }
/** Whoever collects what there is to hear. */
export interface Ears { readonly length: number; push(b: Bang): unknown }

/** m/s at which something that has come off gets away from its vehicle at least. */ export const LEAVES = 1.4;
/** m/s at which it slides out of a vehicle's way, aside or up over its bonnet, on top of what that comes towards it: it may have lain there flat, and stick up from one moment to the next. */ const SLIPS = 2.4;
/** Whose it was, by the number its looks go by, and through which end it leaves: -1 ahead, 1 behind. Until it is clear of the outline the vehicle does not run into it, however it brakes or goes on. */
export interface Leaving { like: number; way: number; hl: number; hw: number; /** Where the vehicle is, and its speed over the ground. */ at(): readonly [x: number, y: number, z: number, yaw: number, vx: number, vz: number, ...rest: number[]] | null }

/** An instance that goes along with a body. */
interface Part { model: number; slot: number; /** Its origin from the centre of mass, and its own angles, both as the body's axes were. */ x: number; y: number; z: number; yaw: number; pitch: number; /** Its 16 words as they were. */ was: Uint32Array | null; strayed: number; /** Out of another model. */ cut: boolean }
interface Fallen { /** It is just coming off this vehicle, for so many seconds. */ from?: Leaving; leaves?: number; body: Body; kind: Kind; parts: Part[]; group: Group; /** A vehicle has already hit it; another one is on it now. */ hit: boolean; over: boolean; /** Stands on this one and falls with it. */ on: Fallen | null; /** How fast the car presses it against something, m/s. */ pin: number; /** To step over or onto, for whoever walks. */ shape: (Block & { readonly loose: true }) | null; heard: number; /** One more picture after it has come to rest, or its last movement would never end. */ last: boolean; /** What it looks like as soon as it has hit the ground. */ breaks?: Pool }
interface Group { /** -1: it stood nowhere before */ entry: number; all: Fallen[]; age: number; parked: { slot: number; was: Uint32Array; model: number }[]; x: number; z: number; /** Places of borrowed pieces. */ pool: { p: Pool; k: number }[]; /** It has come off a vehicle (app/damage.ts): called when it goes. */ over?: () => void; /** It fell by itself, and nobody has driven into it yet. */ alone?: boolean }
/** Pieces of the sets that there is one of in the model of a whole table. */
interface Pool { model: number; first: number; n: number; used: Uint8Array; kind: number }
export interface Piece { id: 'piece.table' | 'piece.chair' | 'piece.high' | 'piece.stool'; look: string; x: number; z: number; yaw: number }

/** What fell, see `Knocked.drop`. */ export interface Drop { readonly body: Body; /** Is it still there? */ there(): boolean }
/** One more instance at the same place. `as`: what becomes of it when the set falls apart; without it, it is a part of the same thing. */
export interface Also { model: number; slot: number; as?: 'piece.stack' | 'piece.shade' }
/** `set`: it falls apart; `cut`: its shape is a part of a larger model (cuts.ts), its own slot only says where it is. */
interface More { slots: readonly Also[]; set: readonly Piece[] | null; cut: readonly number[] | null }

export class Knocked {
  /** By entry: its first slot, kind, model, both marks of the collider, solid radius in mm, and where its companions are listed, -1 = none. */ private readonly E: number[] = []; private readonly down: number[] = [];
  private readonly hulls = new Map<number, Hull>(); private grid: Map<number, number[]> | null = null; private readonly more: More[] = []; private readonly pools = new Map<string, Pool>();
  /** What was knocked over and is not up again. */ readonly groups: Group[] = []; private count = 0; private near: number[] = []; private nx = Infinity; private nz = Infinity; private seed = 12345; private wait = 0; /** Everything stands still for a photo. */ private held = false; private press = 0; private pressed = -1; private ears: Ears = [] as Bang[];
  private readonly at = new Float64Array(3); private readonly N = new Float64Array(5); cuts: Cuts | null = null; /** Metres of its nose and its tail that are pressed in, by the number the looks of a vehicle go by (app/damage.ts): it does not reach as far as that any more. */ short: ((like: number) => readonly [nose: number, tail: number] | null) | null = null; /** Chairs within r of (x, z) are gone, or stand again. */ onSeats: ((x: number, z: number, r: number, gone: boolean) => void) | null = null;
  /** Lies in somebody's way: x, z, radius. New whenever `turned` counts on. */ readonly lying: number[] = []; turned = 0;
  /** Wooden floors that lie higher than the road under them: x, z, sine and cosine, height, half their length and width, and the model that has to be there. */ private readonly decks: number[][] = [];
  /** The ground with those floors, and what is solid; not vehicles and what else lies about, `shove` and `apart` say what they do. */ readonly c: Solid;
  constructor(private readonly o: Stage, c: Solid) {
    this.c = { level: (x, z, feet) => { const g = c.level(x, z, feet); for (const d of this.decks) { const dx = x - d[0]!, dz = z - d[1]!; if (dx > 3 || dx < -3 || dz > 3 || dz < -3 || d[4]! < g || d[4]! > feet + 0.6) continue; if (abs(d[3]! * dx - d[2]! * dz) < d[5]! && abs(d[2]! * dx + d[3]! * dz) < d[6]! && !o.hides(d[7]!)) return d[4]!; } return g; }, move: (x, z, dx, dz, r, over, feet) => c.move(x, z, dx, dz, r, over, feet, false), crosses: (a, b, x, z, feet) => c.crosses(a, b, x, z, feet), stow: (a, b, away) => c.stow(a, b, away) };
  }
  deck(x: number, y: number, z: number, yaw: number, long: number, wide: number, model: number): void { this.decks.push([x, z, sin(yaw), cos(yaw), y, long / 2, wide / 2, model]); }
  private rnd(): number { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }

  // ------------------------------------------------------------------------------------------------ what there is
  static readonly knows = (id: string): boolean => id in KINDS;
  /** The shape of a kind, from any level of its model. */
  learn(id: string, g: PackedGeo): void { const k = IDS.indexOf(id); if (k >= 0 && !this.hulls.has(k)) this.hulls.set(k, hullOf(new Float32Array(g.buf), g.n, 7, LIST[k]!.low)); }
  /** Something stands there that can be knocked over: the instance and what it is in the collider. `solid`: radius of its circle there, 0 = it has its real outline. Returns its number, or -1. */
  add(id: string, model: number, slot: number, solid: number, from: Mark, to: Mark, slots: readonly Also[] = [], set: readonly Piece[] | null = null, cut: readonly number[] | null = null): number {
    const k = IDS.indexOf(id); if (k < 0 || slot < 0) return -1; const e = this.E.length / 9; let more = -1; if (slots.length || set || cut) { more = this.more.length; this.more.push({ slots, set, cut }); } this.E.push(slot, k, model, from[0], from[1], to[0], to[1], Math.round(solid * 1000), more); this.down.push(0); if (this.grid) this.file(e); return e;
  }
  /** Pieces that wait for a table to be knocked over: `n` instances from `first` on. */
  pool(piece: Piece['id'] | 'piece.lawn' | 'piece.bent', look: string, model: number, first: number, n: number, g: PackedGeo): void { const id = `${piece}.${look}`, k = IDS.indexOf(piece); if (!this.hulls.has(k)) this.hulls.set(k, hullOf(new Float32Array(g.buf), g.n, 7, LIST[k]!.low)); this.pools.set(id, { model, first, n, used: new Uint8Array(n), kind: k }); }
  /**
   * Something that stood nowhere before falls from (x, y, z), its origin: the piece `whole` of the pools, which looks like `broken` once it has hit the ground. Then it is like all that was knocked over: people walk
   * round it, cars push it, and it is gone when nobody looks. Null = the last one still lies there. `drag`: see Body.
   */
  drop(whole: string, broken: string, x: number, y: number, z: number, yaw: number, v: readonly [number, number, number], spin: readonly [number, number, number], drag: number): Drop | null {
    const p = this.pools.get(whole), w = this.pools.get(broken), k = p?.used.indexOf(0) ?? -1; if (!p || !w || k < 0 || !w.used.includes(0)) return null; const f = this.o.floats, u = this.o.uints, a = (p.first + k) * 16; p.used[k] = 1;
    f[a] = f[a + 4] = x; f[a + 1] = f[a + 5] = y; f[a + 2] = f[a + 6] = z; f[a + 3] = f[a + 7] = yaw; f[a + 8] = f[a + 9] = 1; f[a + 10] = f[a + 15] = 0; u[a + 11] = 0; u[a + 12] = 0xffffff; u[a + 13] = 0; f[a + 14] = 0.5;
    const g: Group = { entry: -1, all: [], age: 0, parked: [], x, z, pool: [{ p, k }], alone: true }; this.groups.push(g); this.show(p); const q = this.body(g, p.kind, -1, p.first + k), b = q.body; q.breaks = w; b.drag = drag; [b.vx, b.vy, b.vz] = v; [b.wx, b.wy, b.wz] = spin;
    return { body: b, there: () => this.groups.includes(g) };
  }
  /** Something that has come off a vehicle: the instance `slot`, which stands where it was, with the shape `g`. It is gone when nobody looks, or with `sweep`. */
  fling(g: PackedGeo, slot: number, kg: number, metal: boolean, v: readonly [number, number, number], spin: readonly [number, number, number], over: () => void, from?: Leaving): Body {
    const f = this.o.floats, a = slot * 16, q: Group = { entry: -1, all: [], age: 0, parked: [], x: f[a]!, z: f[a + 2]!, pool: [], over }; this.groups.push(q); const h = hullOf(new Float32Array(g.buf), g.n, 7, 0.5); h.sides = Float32Array.of(...h.sides, ...h.ends); /* (bent as it is, its tips reach farther than its sides) */ const w = this.body(q, 0, -1, slot, h, { kg, din: metal ? 'clank' : 'hollow', limp: true }), b = w.body; w.hit = true; if (from) { w.from = from; w.leaves = 0; } [b.vx, b.vy, b.vz] = v; [b.wx, b.wy, b.wz] = spin; return b;
  }
  /** Out of the end that it was on, a little faster than its vehicle. Clear is whatever has no point of its sides within the outline any more: from then on it is like all others. */
  private leave(q: Fallen, t: number): void {
    const f = q.from!, b = q.body, p = f.at(); if (!p || (q.leaves! += t) > 4 || !b.awake) { delete q.from; return; } const s = sin(p[3]), c = cos(p[3]), ox = f.way * s, oz = f.way * c, v = (b.vx - p[4]) * ox + (b.vz - p[5]) * oz; if (v < LEAVES) { b.vx += ox * (LEAVES - v); b.vz += oz * (LEAVES - v); }
    if (q.leaves! < 0.3) return; const M = b.M, l = b.sides, dx = b.x - p[0], dz = b.z - p[2]; for (let i = 0; i < l.length; i += 3) { const x = dx + M[0]! * l[i]! + M[1]! * l[i + 1]! + M[2]! * l[i + 2]!, z = dz + M[6]! * l[i]! + M[7]! * l[i + 1]! + M[8]! * l[i + 2]!; if (abs(s * x + c * z) < f.hl + 0.02 && abs(c * x - s * z) < f.hw + 0.02) return; } delete q.from;
  }
  /** Takes away all that has come off vehicles. */
  sweep(): void { for (let i = this.groups.length - 1; i >= 0; i--) if (this.groups[i]!.over) this.stand(i); }
  /** What fell as one of these pieces is gone at once, whoever looks. */
  lift(...pieces: readonly string[]): void { for (let i = this.groups.length - 1; i >= 0; i--) if (this.groups[i]!.pool.some(({ p }) => pieces.some((q) => this.pools.get(q) === p))) this.stand(i); }
  /** It has hit the ground: from now on it is drawn as the broken one, at the same place. */
  private shatter(q: Fallen): void {
    const w = q.breaks!, own = q.group.pool[0]!, part = q.parts[0]!, k = w.used.indexOf(0); delete q.breaks; if (k < 0) return; const to = w.first + k; this.o.uints.copyWithin(to * 16, part.slot * 16, part.slot * 16 + 16); part.slot = to;
    own.p.used[own.k] = 0; this.show(own.p); w.used[k] = 1; q.group.pool[0] = { p: w, k }; this.show(w); q.body.reshape(this.hulls.get(w.kind)!);
  }
  get size(): number { return this.down.length; }
  isDown(e: number): boolean { return this.down[e]! > 0; }
  /** For tests: what number `e` is, and where. */
  entry(e: number): { id: string; x: number; y: number; z: number; yaw: number; down: boolean; slot: number } { const f = this.o.floats, o = this.E[e * 9]! * 16; return { id: IDS[this.E[e * 9 + 1]!]!, x: f[o]!, y: f[o + 1]!, z: f[o + 2]!, yaw: f[o + 3]!, down: this.down[e]! > 0, slot: this.E[e * 9]! }; }

  private file(e: number): void { const f = this.o.floats, o = this.E[e * 9]! * 16, k = Math.floor(f[o]! / 8) * 8192 + Math.floor(f[o + 2]! / 8), l = this.grid!.get(k); if (l) l.push(e); else this.grid!.set(k, [e]); }
  private gather(x: number, z: number, r: number): void {
    if (!this.grid) { this.grid = new Map(); for (let e = 0; e < this.down.length; e++) this.file(e); } this.nx = x; this.nz = z; const near = this.near; near.length = 0; for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) { const l = this.grid.get(i * 8192 + j); if (l) for (const e of l) near.push(e); }
  }

  // ------------------------------------------------------------------------------------------------ somebody drives
  /**
   * The vehicle stands at (x, z), its middle, `hl` and `hw` are half of it as it was built, and it does what `m` says: whatever it touches gives way, before `Collider.move` would stop it. `top`: height of its roof; `gas`: somebody wants it to move.
   * What there is to hear goes into `out`.
   */
  strike(m: Rammer, x: number, z: number, y: number, yaw: number, hl: number, hw: number, top: number, bike: boolean, gas: boolean, dt: number, out: Ears, /** the number of the vehicle */ who = -1): void {
    this.ears = out; const s = sin(yaw), c = cos(yaw), was = m.u, w = this.short?.(looksOf(who)); if (w) { const k = (w[0] - w[1]) / 2; x += s * k; z += c * k; hl -= (w[0] + w[1]) / 2; } if (hypot(x - this.nx, z - this.nz) > 2) this.gather(x, z, hl + hw + 5); const f = this.o.floats, E = this.E, N = this.N; let leant = -1;
    for (const e of this.near) {
      if (this.down[e]) continue; const i = e * 9, o = E[i]! * 16, X = f[o]!, Z = f[o + 2]!, dx = X - x, dz = Z - z, k = E[i + 1]!, kind = LIST[k]!, H = this.hulls.get(k); if (!H || dx * dx + dz * dz > (hl + hw + 2.5) ** 2 || abs(f[o + 1]! - y) > 1.2 || f[o + 8]! < 0.1 || (bike && !kind.light)) continue;
      const a = f[o + 3]!, size = f[o + 8]!, solid = E[i + 7]! / 1000; if (!this.touch(dx, dz, s, c, hl, hw, H, a, size, solid)) continue; if (this.o.hides(E[i + 2]!) && !this.shown(e)) continue;
      const px = x + N[2]!, pz = z + N[3]!, [vx, vz] = m.at(px, pz), vn = vx * N[0]! + vz * N[1]!;
      if (kind.way === 'bend') { if (vn > 0.2 || (gas && vn > -0.1)) this.fell(e, vx, vz, vn, out); continue; }
      if (kind.way === 'post') { if (vn > KNOCK) { this.fell(e, vx, vz, vn, out); const j = kind.kg * 4 * min(vn, 14); m.hit(px, pz, -N[0]! * j, -N[1]! * j); } else if (gas && vn > -0.2) { leant = e; if (this.pressed === e && this.press > 0.4) this.fell(e, N[0]!, N[1]!, 0.6, out); } continue; }
      if (vn > 0.12) this.loosen(e);
    }
    if (leant < 0) this.press = 0; else if (leant !== this.pressed) this.press = 0; else this.press += dt; this.pressed = leant;
    for (const g of this.groups) if (abs(g.x - x) < 140 && abs(g.z - z) < 140) for (const q of g.all) if (q.from?.like !== looksOf(who)) this.shove(q, x, z, y, s, c, hl, hw, top, m, 0, out, dt);
    const lost = m.u - was; if (abs(lost) > 0.02) { m.ax += max(-12, min(12, lost * 11)); m.heave += min(0.018, abs(lost) * 0.014); }
  }
  /** One of several models at the same place is there now, the others are for another time of the day. */
  private shown(e: number): boolean { const k = this.E[e * 9 + 8]!; return k >= 0 && this.more[k]!.slots.some((q) => !this.o.hides(q.model)); }
  /** Do the outlines meet? Then N is the way out for the thing, the place where they touch and how deep. */
  private touch(dx: number, dz: number, s: number, c: number, hl: number, hw: number, H: Hull, yaw: number, size: number, solid: number): boolean {
    const S = sin(yaw), C = cos(yaw), grow = solid ? 0.03 : CELL * 0.75 + 0.02, a = max(H.hx * size, solid && solid + abs(H.cx)) + grow, b = max(H.hz * size, solid && solid + abs(H.cz)) + grow; dx += (C * H.cx + S * H.cz) * size; dz += (-S * H.cx + C * H.cz) * size; let least = Infinity, nx = 0, nz = 0;
    for (let k = 0; k < 4; k++) { const ax = k === 0 ? -s : k === 1 ? c : k === 2 ? C : S, az = k === 0 ? -c : k === 1 ? -s : k === 2 ? -S : C, d = ax * dx + az * dz, deep = abs(ax * -s + az * -c) * hl + abs(ax * c + az * -s) * hw + abs(ax * C + az * -S) * a + abs(ax * S + az * C) * b - abs(d); if (deep <= 0) return false; if (deep < least) { least = deep; const g = d < 0 ? -1 : 1; nx = ax * g; nz = az * g; } }
    const fwd = max(-hl, min(hl, -s * dx - c * dz)), side = max(-hw, min(hw, c * dx - s * dz)), N = this.N; N[0] = nx; N[1] = nz; N[2] = -s * fwd + c * side; N[3] = -c * fwd - s * side; N[4] = least; return true; // (from the middle of the vehicle; put in place by whoever asked)
  }

  /** Takes it out of the collider and makes a body of it. Null = there are too many already. */
  private open(e: number): Group | null {
    if (this.count >= MOST && !this.clear(false) && this.count >= LIMIT) return null; const E = this.E, i = e * 9, o = E[i]! * 16, f = this.o.floats; this.c.stow([E[i + 3]!, E[i + 4]!], [E[i + 5]!, E[i + 6]!], true); this.down[e] = 1;
    const g: Group = { entry: e, all: [], age: 0, parked: [], x: f[o]!, z: f[o + 2]!, pool: [] }; this.groups.push(g); this.seats(e, true); return g;
  }
  private seats(e: number, gone: boolean): void { const i = e * 9, k = this.E[i + 8]!, r = k >= 0 && this.more[k]!.set ? 1 : IDS[this.E[i + 1]!] === 'muskoka_chair' ? 0.5 : 0, q = r && this.onSeats ? this.entry(e) : null; if (q) this.onSeats!(q.x, q.z, r, gone); }
  private part(model: number, slot: number, b: Body, yaw0: number): Part {
    const f = this.o.floats, u = this.o.uints, o = slot * 16, s = sin(yaw0), c = cos(yaw0), dx = f[o]! - b.x, dy = f[o + 1]! - b.y, dz = f[o + 2]! - b.z, was = u.slice(o, o + 16); u[o + 13] = ((u[o + 13]! & 0x07ffffff) | LOOSE) >>> 0; if (model >= 0) this.o.stray(model, slot, ROOM); return { model, slot, x: c * dx - s * dz, y: dy, z: s * dx + c * dz, yaw: f[o + 3]! - yaw0, pitch: f[o + 10]!, was, strayed: ROOM, cut: false };
  }
  private body(g: Group, k: number, model: number, slot: number, hull = this.hulls.get(k)!, kind = LIST[k]!): Fallen {
    const f = this.o.floats, o = slot * 16, yaw = f[o + 3]!, b = new Body(hull, kind.kg, f[o]!, f[o + 1]!, f[o + 2]!, yaw, f[o + 8]!), q: Fallen = { body: b, kind, parts: [this.part(model, slot, b, yaw)], group: g, hit: false, over: false, on: null, pin: 0, shape: null, heard: 0, last: true }; g.all.push(q); this.count++; return q;
  }
  /** Something that nothing holds. Where it goes is what `shove` says. */
  private loosen(e: number): void {
    const E = this.E, i = e * 9, more = E[i + 8]! < 0 ? null : this.more[E[i + 8]!]!; if (more?.set && !this.pieces(more.set)) return; const f = this.o.floats, o = E[i]! * 16, cut = more?.cut ? this.cuts?.take(more.cut, f[o]!, f[o + 2]!) ?? null : null; if (more?.cut && !cut) return; const g = this.open(e); if (!g) { if (cut) this.cuts!.back(cut.slot); return; }
    if (!more) { this.body(g, E[i + 1]!, E[i + 2]!, E[i]!); return; }
    if (more.cut) { const q = this.body(g, E[i + 1]!, -1, E[i]!); this.join(q, cut!); for (const w of more.slots) q.parts.push(this.part(w.model, w.slot, q.body, q.body.rest)); return; }
    // several models at one place: those that are out of sight now wait as well, or they would show up where nothing is left
    const all: Also[] = [{ model: E[i + 2]!, slot: E[i]! }, ...more.slots]; let main: Fallen | null = null;
    all.forEach((q, n) => {
      if (this.o.hides(q.model) || (n === 0 && more.set)) { if (n === 0 && more.set && !this.o.hides(q.model)) this.split(g, more.set, q.slot); this.park(g, q); return; }
      if (more.set) { const w = this.body(g, IDS.indexOf(q.as!), q.model, q.slot); if (q.as === 'piece.shade') { w.on = g.all[0]!; w.body.awake = false; } } else if (!main) main = this.body(g, E[i + 1]!, q.model, q.slot); else main.parts.push(this.part(q.model, q.slot, main.body, main.body.rest));
    });
  }
  /** Hangs what was cut out of another model on a body. */
  private join(q: Fallen, cut: { model: number; slot: number; x: number; z: number }): void { const b = q.body, s = sin(b.rest), c = cos(b.rest), dx = cut.x - b.x, dz = cut.z - b.z; q.parts.push({ model: cut.model, slot: cut.slot, x: c * dx - s * dz, y: -b.y, z: s * dx + c * dz, yaw: -b.rest, pitch: 0, was: null, strayed: 0, cut: true }); }
  private park(g: Group, q: { model: number; slot: number }): void { const f = this.o.floats, u = this.o.uints, o = q.slot * 16; g.parked.push({ slot: q.slot, model: q.model, was: u.slice(o, o + 16) }); f[o + 1] = f[o + 5] = -100; this.o.poke(q.slot); }
  /** Are there enough of them left? */
  private pieces(set: readonly Piece[]): boolean { const need = new Map<string, number>(); for (const q of set) { const id = `${q.id}.${q.look}`; need.set(id, (need.get(id) ?? 0) + 1); } for (const [id, n] of need) { const p = this.pools.get(id); if (!p) return false; let free = 0; for (const u of p.used) if (!u) free++; if (free < n) return false; } return true; }
  /** A table with its chairs falls into its pieces, each at its place. */
  private split(g: Group, set: readonly Piece[], slot: number): void {
    const f = this.o.floats, u = this.o.uints, o = slot * 16, s = sin(f[o + 3]!), c = cos(f[o + 3]!); for (const q of set) {
      const p = this.pools.get(`${q.id}.${q.look}`)!, k = p.used.indexOf(0), a = (p.first + k) * 16; p.used[k] = 1; g.pool.push({ p, k }); f[a] = f[a + 4] = f[o]! + c * q.x + s * q.z; f[a + 1] = f[a + 5] = f[o + 1]!; f[a + 2] = f[a + 6] = f[o + 2]! - s * q.x + c * q.z; f[a + 3] = f[a + 7] = f[o + 3]! + q.yaw; f[a + 8] = f[a + 9] = 1; f[a + 10] = f[a + 15] = 0; u[a + 11] = 0; u[a + 12] = 0xffffff; u[a + 13] = 0; f[a + 14] = f[o + 14]!;
      this.show(p); const b = this.body(g, p.kind, -1, p.first + k); b.body.awake = false; // (until something touches it)
    }
  }
  private show(p: Pool): void { let n = 0; p.used.forEach((u, k) => { if (u) n = k + 1; else this.o.floats[(p.first + k) * 16 + 1] = -100; }); this.o.setDynamic(p.model, p.first, n); }

  /** A post that is hit at `v` m/s by something that moves along (vx, vz). */
  private fell(e: number, vx: number, vz: number, v: number, out: Ears): void {
    const E = this.E, i = e * 9, k = E[i + 1]!, kind = LIST[k]!, slot = E[i]!, f = this.o.floats, o = slot * 16, X = f[o]!, Y = f[o + 1]!, Z = f[o + 2]!, bends = kind.way === 'bend', plates = this.cuts?.on(X, Z) ?? null; let hull = this.hulls.get(k)!, cut: ReturnType<Cuts['take']> = null; if (plates && !(cut = this.cuts!.take(plates, X, Z))) return;
    const g = this.open(e); if (!g) { if (cut) this.cuts!.back(cut.slot); return; }
    if (plates) { const s = sin(f[o + 3]!), c = cos(f[o + 3]!), w = this.cuts!.corners(plates, X, Y, Z), more = new Float32Array(w.length); for (let n = 0; n < w.length; n += 3) { more[n] = c * w[n]! - s * w[n + 2]!; more[n + 1] = w[n + 1]!; more[n + 2] = s * w[n]! + c * w[n + 2]!; } const join = (a: Float32Array): Float32Array => { const r = new Float32Array(a.length + more.length); r.set(a); r.set(more, a.length); return r; }; hull = { ...hull, ends: join(hull.ends), sides: join(hull.sides) }; }
    const q = this.body(g, k, E[i + 2]!, slot, hull), b = q.body, extra = E[i + 8]! < 0 ? null : this.more[E[i + 8]!]!; for (const w of extra?.slots ?? []) q.parts.push(this.part(w.model, w.slot, b, b.rest));
    if (cut) this.join(q, cut);
    // away from the vehicle, a little to one side; where a wall or a car would be in the way, more so
    let dx = this.N[0]!, dz = this.N[1]!; const l = hypot(vx, vz); if (l > 0.1) { dx += vx / l; dz += vz / l; } const way = Math.atan2(dz, dx) + (bends ? 0 : (this.rnd() - 0.5) * 0.3); let best = -1, to = way, most = FLAT; const long = b.half * 2;
    if (!bends) for (const a of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2]) { const free = this.room(X, Y, Z, cos(way + a), sin(way + a), long); if (free > best + 0.05) { best = free; to = way + a; most = free; } if (free > 1.5) break; }
    b.slide = min(4, max(0, v - 5) * 0.22); b.root(X, Y, Z, cos(to), sin(to), bends ? min(9, v / 0.4) : min(9, max(0.7, (v * 0.8) / BUMPER * 0.35)), most, bends); q.hit = true; this.noise(q, bends ? v * 0.45 : v, out);
  }
  /** How far a post of this length can fall that way before it leans on something, radians. */
  private room(x: number, y: number, z: number, dx: number, dz: number, long: number): number {
    for (let d = 0.35; d < long; d += 0.3) { const px = x + dx * d, pz = z + dz * d, [a, b] = this.c.move(px, pz, 0, 0, 0.12, y + 0.7, y); if (hypot(a - px, b - pz) > 0.02 || this.c.level(px, pz, y) < y - 1) return Math.asin(min(1, max(0.1, d - 0.15) / long)); const car = this.carAt(px, pz, y); if (car) return Math.atan2(max(0.1, d - 0.2), car); }
    return FLAT;
  }
  private v: VehicleState | null = null; private mine = -1;
  private carAt(x: number, z: number, y: number): number { const v = this.v; if (v) for (let i = 0; i < v.count; i++) { const dx = x - v.x[i]!, dz = z - v.z[i]!; if (abs(dx) > 14 || abs(dz) > 14 || v.id[i] === this.mine || abs(v.y[i]! - y) > 1.5) continue; const D = DIMS[v.type[i]!]!, s = sin(v.yaw[i]!), c = cos(v.yaw[i]!); if (abs(-s * dx - c * dz) < D.length / 2 && abs(c * dx - s * dz) < D.width / 2) return TALL[v.type[i]!] ?? 1.35; } return 0; }

  private noise(q: Fallen, v: number, out: Ears): void { if (q.heard > 0 || v < 0.6) return; q.heard = 0.25; if (out.length < 5) out.push({ kind: q.kind.din, hard: min(1, max(0.08, (v / 13) * (0.45 + 0.55 * min(1, q.kind.kg / 45)))) }); }

  /**
   * A vehicle against something that is loose: pushes it out of its outline and takes along what that costs. `m` is the visitor's, which feels it; the others (null) go on at `speed`.
   */
  private shove(q: Fallen, x: number, z: number, y: number, s: number, c: number, hl: number, hw: number, top: number, m: Rammer | null, speed: number, out: Ears | null, dt: number): void {
    const b = q.body, dx = b.x - x, dz = b.z - z, R = hypot(hl, hw) + b.r; if (dx * dx + dz * dz > R * R || b.low > y + top + 0.5 || b.high < y - 0.5) return;
    if (b.mode !== MODE.Free) { // a post: the bumper holds it down for as long as it is over its foot
      const fx = b.fx - x, fz = b.fz - z, f = -s * fx - c * fz, l = c * fx - s * fz; if (abs(f) > hl || abs(l) > hw) return; const df = -s * b.dx - c * b.dz, dl = c * b.dx - s * b.dz, a = min(df > 1e-3 ? (hl - f) / df : df < -1e-3 ? (-hl - f) / df : 1e9, dl > 1e-3 ? (hw - l) / dl : dl < -1e-3 ? (-hw - l) / dl : 1e9), h = min(BUMPER, b.half * 0.8), v = m ? hypot(m.u, m.v) : abs(speed); b.bear(Math.atan2(a, h), min(9, (v * h) / (a * a + h * h))); return;
    }
    const flat = b.high - b.low < (q.kind.limp ? 0.2 : 0.3) && b.low < y + 0.3, low = top < 1.8, M = b.M, p = b.sides; let n = 0, X = 0, Y = 0, Z = 0, fmin = 9, fmax = -9, lmin = 9, lmax = -9, up = 0;
    for (let i = 0; i < p.length; i += 3) {
      const rx = M[0]! * p[i]! + M[1]! * p[i + 1]! + M[2]! * p[i + 2]!, rz = M[6]! * p[i]! + M[7]! * p[i + 1]! + M[8]! * p[i + 2]!, ex = dx + rx, ez = dz + rz, f = -s * ex - c * ez, l = c * ex - s * ez; if (abs(f) > hl || abs(l) > hw) continue; const ry = M[3]! * p[i]! + M[4]! * p[i + 1]! + M[5]! * p[i + 2]!, h = b.y + ry - y; if (flat) { n++; continue; } if (h < CLEAR) continue;
      const roof = low ? (f > hl * 0.42 ? top * 0.64 : f > hl * 0.1 ? top * (0.64 + (0.36 * (hl * 0.42 - f)) / (hl * 0.32)) : f < -hl * 0.72 ? top * 0.76 : top) : top; if (h > roof) continue; n++; X += rx; Y += ry; Z += rz; if (f < fmin) fmin = f; if (f > fmax) fmax = f; if (l < lmin) lmin = l; if (l > lmax) lmax = l; if (roof - h > up) up = roof - h;
    }
    if (flat) { if (n && !q.over && out && m && hypot(m.u, m.v) > 1) this.noise(q, 1.6, out); q.over = n > 0; return; } if (!n) return; X /= n; Y /= n; Z /= n;
    // out the shortest way; from the bonnet and the roof it slides off to a side
    const ways = [hl - fmin, fmax + hl, hw - lmin, lmax + hw, up + 0.05]; let k = 0; for (let i = 1; i < 5; i++) if (ways[i]! < ways[k]!) k = i; const deep = min(0.5, k === 4 ? up : ways[k]!), side = (c * (dx + X) - s * (dz + Z)) / hw; let nx = k === 0 ? -s : k === 1 ? s : k === 2 ? c : k === 3 ? -c : c * side * 0.5 + s * 0.3, nz = k === 0 ? -c : k === 1 ? c : k === 2 ? -s : k === 3 ? s : -s * side * 0.5 + c * 0.3, ny = k === 4 ? 1 : 0; if (k === 4) { const l = hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; }
    const px = b.x + X, pz = b.z + Z; let [ux, uz] = m ? m.at(px, pz) : [-s * speed, -c * speed]; const vn = (ux - b.vx) * nx + (uz - b.vz) * nz; if (deep < 0.02 && vn < 0.08) return; const thin = min(0.2, b.slim), tight = deep > thin && !q.kind.limp, held = m !== null && k < 4 && b.wall > 0 && b.wallX * nx + b.wallZ * nz < -0.3 && b.against(this.c); if (held) { b.wall = 0.25; if (tight) { m!.x -= nx * (deep - thin); m!.z -= nz * (deep - thin); } if (ux * nx + uz * nz < 0.02) return; }
    if (m) q.group.alone = false; if (!b.awake) b.wake(); if (vn > 0.4) b.t = min(b.t, 1.2);
    if (m && held) { // squeezed against something solid: it slips off to a side if it can, and the car is slowed down; when it cannot get any thinner the car stops
      const w = ux * nx + uz * nz; q.pin = max(q.pin, w); if (w > 0) { const arm = (pz - m.z) * nx - (px - m.x) * nz, j = min(1.02 * w, tight ? Infinity : 0.4) / (1 / m.mass + (arm * arm) / m.turns); m.hit(px, pz, -nx * j, -nz * j); if (w > 0.8 && out) this.noise(q, w, out); }
      const t = (b.wallX * nz - b.wallZ * nx > 0 ? -1 : 1) * min(3, 0.4 + max(0, w) * 0.3); b.vx = b.vx * 0.5 + nz * t * 0.5; b.vz = b.vz * 0.5 - nx * t * 0.5; return;
    }
    const by = q.kind.limp ? min(deep, (SLIPS + 1.5 * max(0, vn)) * dt) : deep; b.x += nx * by; b.y += ny * min(by, 0.12); b.z += nz * by; let other = 0; if (m) { const arm = (pz - m.z) * nx - (px - m.x) * nz; other = 1 / m.mass + (arm * arm) / m.turns; } const j = b.meet(X, Y, Z, nx, ny, nz, ux, 0, uz, k === 4 ? 0.05 : 0.1, 0.3, other); if (m && k < 4) m.hit(px, pz, -nx * j, -nz * j);
    if (k === 4) return; if (vn > KNOCK && !q.hit) { // the first time it is not only pushed: up a little, away from the middle of the bumper, and spinning
      q.hit = true; const e = min(1, 32 / q.kind.kg + 0.35), v = min(vn, 22), off = (side >= 0 ? 1 : -1) * (0.1 + 0.2 * this.rnd()) * v * (k < 2 ? 1 : 0); b.vy += min(3.6, (0.09 + 0.13 * this.rnd()) * v) * e; b.vx += c * off; b.vz -= s * off; const w = min(9, v * 0.55) * e; b.wx += (this.rnd() - 0.5) * w - c * w * 0.35; b.wy += (this.rnd() - 0.5) * w; b.wz += (this.rnd() - 0.5) * w + s * w * 0.35;
    } if (out && vn > 0.8) this.noise(q, vn, out);
  }

  // ------------------------------------------------------------------------------------------------ every frame
  /** Lets them fall, writes where they are, and puts them back where nobody looks. `unseen`: does nobody see that place? */
  /** `real`: seconds for what the visitor has run into, however slowly time goes in the city. */
  update(dt: number, v: VehicleState | null, mine: number, cam: { x: number; z: number }, unseen: (x: number, z: number) => boolean, real = dt): void {
    this.v = v; this.mine = mine; if (dt <= 0) { if (!this.held) for (const g of this.groups) for (const q of g.all) if (q.body.awake) this.write(q); this.held = true; return; } this.held = false; if (!this.groups.length) return; let changed = false;
    for (const g of this.groups) { const t = min(g.alone ? dt : real, 0.066), n = max(1, Math.ceil(t * 118)), h = t / n; g.age += t; for (const q of g.all) {
      const b = q.body; q.heard -= t; if (q.from) this.leave(q, t); if (v && abs(b.x - cam.x) < 150 && abs(b.z - cam.z) < 150) for (let i = 0; i < v.count; i++) { const X = v.x[i]!, Z = v.z[i]!; if (abs(X - b.x) > 14 || abs(Z - b.z) > 14 || v.id[i] === mine || v.type[i] === VT.Cyclist || abs(v.y[i]! - b.y) > 2.5 || (q.from && q.from.like === looksOf(v.id[i]!))) continue; const D = DIMS[v.type[i]!]; if (!D) continue; const s = sin(v.yaw[i]!), c = cos(v.yaw[i]!), w = this.short?.(looksOf(v.id[i]!)), k = w ? (w[0] - w[1]) / 2 : 0; this.shove(q, X + s * k, Z + c * k, v.y[i]!, s, c, D.length / 2 - (w ? (w[0] + w[1]) / 2 : 0), D.width / 2, TALL[v.type[i]!] ?? 1.45, null, v.speed[i]!, null, t); }
      if (q.on?.body.awake) { q.on = null; b.wake(); } if (!b.awake) { if (q.last) { q.last = false; this.write(q); this.settle(q); changed = true; } continue; }
      if (!q.last) { q.last = true; q.shape = null; changed = true; } for (let i = 0; i < n && b.awake; i++) b.step(h, this.c); if (q.breaks && b.struck) this.shatter(q); if (b.wall > 0) this.pass(q); q.pin *= 0.8; if (b.y < -4) b.awake = false; this.write(q);
    } }
    this.apart(); if ((this.wait -= min(real, 0.066)) < 0) { this.wait = 0.5; for (let i = this.groups.length - 1; i >= 0; i--) { const g = this.groups[i]!; if (g.all.every((q) => !q.body.awake && !q.last) && (g.all[0]!.body.mode === MODE.Bend || this.may(g, cam, unseen))) { this.stand(i); changed = true; } } this.eyes = { cam, unseen }; }
    if (changed) { this.turned++; this.lying.length = 0; for (const g of this.groups) for (const q of g.all) if (!q.body.awake && q.body.high - q.body.low > 0.24 && q.body.low < 2.5) this.lying.push(q.body.x, q.body.z, min(0.85, max(q.body.slim, q.body.half * 0.7)), q.body.low); }
  }
  private eyes: { cam: { x: number; z: number }; unseen: (x: number, z: number) => boolean } | null = null;
  private may(g: Group, cam: { x: number; z: number }, unseen: (x: number, z: number) => boolean): boolean { const away = g.age > LATER ? SOON : AWAY; if (hypot(g.x - cam.x, g.z - cam.z) < away || !unseen(g.x, g.z)) return false; for (const q of g.all) if (hypot(q.body.x - cam.x, q.body.z - cam.z) < away || !unseen(q.body.x, q.body.z)) return false; return true; }
  /** Makes room: the oldest that nobody sees stands up again. */
  private clear(all: boolean): boolean { const e = this.eyes; let done = false; if (e) for (let i = 0; i < this.groups.length; i++) { const g = this.groups[i]!; if (g.all.some((q) => q.body.awake) || ![[g.x, g.z] as const, ...g.all.map((q) => [q.body.x, q.body.z] as const)].every(([x, z]) => hypot(x - e.cam.x, z - e.cam.z) > 12 && e.unseen(x, z))) continue; this.stand(i); done = true; if (!all) break; i--; } return done; }
  /** What a thing is thrown or pushed against may be as light as itself: then it is no wall, and falls over too. */
  private pass(q: Fallen): void {
    const b = q.body, l = b.half - 0.06; this.next(q, 0, 0, b.slim + 0.12); if (b.half > b.slim * 1.6) for (const s of [-l, l]) this.next(q, b.M[b.axis]! * s, b.M[6 + b.axis]! * s, 0.18); // (something long also meets others with its ends)
  }
  private next(q: Fallen, ox: number, oz: number, r: number): void {
    const b = q.body, bx = b.x + ox, bz = b.z + oz, f = this.o.floats, E = this.E, i0 = Math.floor((bx - r - 1) / 8), i1 = Math.floor((bx + r + 1) / 8), j0 = Math.floor((bz - r - 1) / 8), j1 = Math.floor((bz + r + 1) / 8); if (!this.grid) return;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (const e of this.grid.get(i * 8192 + j) ?? []) {
      if (this.down[e]) continue; const o = E[e * 9]! * 16, dx = f[o]! - bx, dz = f[o + 2]! - bz, k = E[e * 9 + 1]!, H = this.hulls.get(k); if (!H || LIST[k]!.way === 'bend' || (LIST[k]!.way && q.pin < 0.3 && (b.kg < 9 || hypot(b.vx, b.vz) < 2.5)) || abs(dx) > 2.5 || abs(dz) > 2.5 || abs(f[o + 1]! - b.low) > 1 || dx * b.wallX + dz * b.wallZ > 0) continue;
      if (this.touch(dx, dz, 0, 1, r, r, H, f[o + 3]!, f[o + 8]!, E[e * 9 + 7]! / 1000) && (!this.o.hides(E[e * 9 + 2]!) || this.shown(e))) { if (LIST[k]!.way) { this.N[0] = -this.N[0]!; this.N[1] = -this.N[1]!; this.fell(e, b.vx, b.vz, max(q.pin, hypot(b.vx, b.vz)) * 0.6, this.ears); } else this.loosen(e); b.wall = 0; }
    }
  }
  /** Two of them in the same place push each other away. */
  private apart(): void {
    for (let i = 0; i < this.groups.length; i++) for (const q of this.groups[i]!.all) { const a = q.body; if (!a.awake || a.mode !== MODE.Free) continue; for (const g of this.groups) for (const w of g.all) {
      const b = w.body; if (b === a || b.mode !== MODE.Free || a.low > b.high || b.low > a.high) continue; const dx = b.x - a.x, dz = b.z - a.z, d = hypot(dx, dz), r = (a.slim + b.slim) * 0.85; if (d >= r || d < 1e-4) continue; const nx = dx / d, nz = dz / d, k = min(0.06, r - d), vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz, share = b.im / (a.im + b.im); a.nudge(-nx * k * (1 - share), -nz * k * (1 - share), this.c); b.nudge(nx * k * share, nz * k * share, this.c); if (!b.awake && (k > 0.02 || vn < -0.5)) b.wake();
      if (vn < 0) { const j = (-1.2 * vn) / (a.im + b.im); a.vx -= nx * j * a.im; a.vz -= nz * j * a.im; b.vx += nx * j * b.im; b.vz += nz * j * b.im; if (vn < -KNOCK) w.hit = true; }
    } }
  }
  private write(q: Fallen): void {
    const f = this.o.floats, u = this.o.uints, b = q.body, M = b.M, A = this.at; for (const p of q.parts) {
      const o = p.slot * 16; u[o + 11] = pack(f[o + 10]!, f[o + 15]!); f.copyWithin(o + 4, o, o + 4); angles(M, p.yaw, p.pitch, A); f[o] = b.x + M[0]! * p.x + M[1]! * p.y + M[2]! * p.z; f[o + 1] = b.y + M[3]! * p.x + M[4]! * p.y + M[5]! * p.z; f[o + 2] = b.z + M[6]! * p.x + M[7]! * p.y + M[8]! * p.z; f[o + 3] = A[0]!; f[o + 10] = A[1]!; f[o + 15] = A[2]!; this.o.poke(p.slot);
      if (p.was && p.model >= 0) { const w = new Float32Array(p.was.buffer), far = hypot(f[o]! - w[0]!, f[o + 2]! - w[2]!); if (far > p.strayed - 4) { this.o.stray(p.model, p.slot, ROOM); p.strayed += ROOM; } }
    }
  }
  /** It has come to rest: something to step on for whoever walks. */
  private settle(q: Fallen): void {
    const b = q.body, high = b.high - b.low; if (b.mode === MODE.Bend || high < 0.12) return; const M = b.M, k = b.axis, yaw = Math.atan2(-M[6 + k]!, M[k]!), s = sin(yaw), c = cos(yaw), p = b.ends; let a = 0, w = 0; for (let i = 0; i < p.length; i += 3) { const rx = M[0]! * p[i]! + M[1]! * p[i + 1]! + M[2]! * p[i + 2]!, rz = M[6]! * p[i]! + M[7]! * p[i + 1]! + M[8]! * p[i + 2]!; a = max(a, abs(c * rx - s * rz)); w = max(w, abs(s * rx + c * rz)); }
    const nx = max(1, Math.round((2 * a) / CELL)), nz = max(1, Math.round((2 * w) / CELL)), shape: Relief = { x: (-nx * CELL) / 2, z: (-nz * CELL) / 2, nx, nz, h: new Float32Array(nx * nz).fill(high), reach: hypot(nx * CELL, nz * CELL) / 2 }; q.shape = { shape, x: b.x, y: b.low, z: b.z, c, s, size: 1, loose: true };
  }
  /** For whoever walks: what lies near them. */
  solid(to: Block[], cam: { x: number; z: number }): void { for (const g of this.groups) for (const q of g.all) if (q.shape && !q.body.awake && abs(q.body.x - cam.x) < 6 && abs(q.body.z - cam.z) < 6) to.push(q.shape); }

  /** Everything of a group is back as if nothing had happened. */
  private stand(i: number): void {
    const g = this.groups[i]!, u = this.o.uints, f = this.o.floats, E = this.E, e = g.entry * 9; this.groups.splice(i, 1);
    const back = (slot: number, was: Uint32Array): void => { const o = slot * 16, a = f[o + 8]!, b = f[o + 9]!; u.set(was, o); f.copyWithin(o + 4, o, o + 4); f[o + 8] = a; f[o + 9] = b; this.o.poke(slot); }; // (its size belongs to whoever hides it meanwhile, see den.ts)
    for (const q of g.all) { this.count--; for (const p of q.parts) if (p.cut) this.cuts!.back(p.slot); else if (p.model >= 0) { this.o.stray(p.model, p.slot, -p.strayed); back(p.slot, p.was!); } } for (const q of g.parked) back(q.slot, q.was); for (const { p, k } of g.pool) { p.used[k] = 0; this.show(p); } g.over?.();
    if (g.entry < 0) return; this.c.stow([E[e + 3]!, E[e + 4]!], [E[e + 5]!, E[e + 6]!], false); this.down[g.entry] = 0; this.seats(g.entry, false);
  }
  /** Everything stands again at once. */
  reset(): void { while (this.groups.length) this.stand(this.groups.length - 1); }
}

/** Two angles as one number for the shader (`leant` in uber.wgsl), whose bits are never those of something that is not a number. */
export function pack(pitch: number, roll: number): number { const t = roll / (2 * Math.PI), a = Math.round((t - Math.floor(t)) * 20479), b = Math.round((min(1, max(-1, pitch / (Math.PI / 2))) * 0.5 + 0.5) * 65535); return (((0x1000 + a) << 16) | b) >>> 0; }
