/**
 * Animals around the walker: pigeons on the squares, geese and ducks at the lake, sparrows at the patios, squirrels under the trees,
 * raccoons at the bins by night. Dogs on a lead are in dogs.ts, the raccoon that looks out of a bin is in den.ts.
 *
 * Every animal belongs to a home, a place on the map that wakes up when the camera comes near and goes back to sleep behind it. Plain
 * numbers only: src/world/critters.ts turns them into pictures. Nothing here allocates once the homes are laid out.
 */
import { atOnce } from '../shared/breathe.ts';
import { CURB_H, LAKE_Y, WORLD } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import { beyond } from '../shared/core.ts';
import { southing } from '../shared/southing.ts';
import { inValley } from '../shared/valley.ts';
import type { BuildingsFile, StreetsFile } from '../shared/city-types.ts';
import { BEAST, DOES, DOG_MAX, KINDS, WILD_MAX, makeState } from './beasts.ts';
import type { Ctx } from './ctx.ts';
import { Darwin, ikea } from './darwin.ts';
import type { Peds } from './peds.ts';
import { Den } from './den.ts';
import { Dogs, FLANK } from './dogs.ts';
import { Flocks, shadesOf, wallLines, wallsOf } from './flocks.ts';
import { ACT, type PedState, type VehicleState } from './types.ts';
import { Mask, Rand, TAU, boundsOf, clamp, hash2, hypot, looking, smooth, wrap, yawOf } from './util.ts';
import { lowDown } from './spare.ts';

export { BEAST, DOES, DOG_MAX, WILD_MAX, type WildState } from './beasts.ts';
const SLOTS = WILD_MAX + DOG_MAX, /** The final two slots belong to the raccoon in a bin and Darwin. */ OWN = WILD_MAX - 2;

/** What an animal is up to; DOES is only how that looks. */
const MODE = { Idle: 0, Go: 1, Startled: 2, Fly: 3, Swim: 4, Soar: 5, ToTree: 6, Up: 7, Cling: 8, Down: 9 } as const;
/** Per kind: seen from how far (m), grows uneasy, takes flight, walking and flying speed, and the size of one compared with the model. */
const HABIT = [
  { range: 85, wary: 3.6, flee: 2.1, walk: 0.34, fly: 10, size: [0.94, 1.08] }, { range: 120, wary: 5.5, flee: 3.8, walk: 0.42, fly: 9, size: [0.95, 1.1] }, { range: 140, wary: 7, flee: 0, walk: 0.55, fly: 13, size: [0.9, 1.08] },
  { range: 110, wary: 4, flee: 0, walk: 0.3, fly: 13, size: [0.95, 1.05] }, { range: 170, wary: 3, flee: 0, walk: 0.4, fly: 14, size: [0.95, 1.05] }, { range: 48, wary: 3.8, flee: 2.7, walk: 0.75, fly: 8, size: [0.95, 1.05] },
  { range: 65, wary: 5.2, flee: 3.6, walk: 0.45, fly: 0, size: [0.92, 1.12] }, { range: 75, wary: 6.5, flee: 3.6, walk: 0.5, fly: 0, size: [0.9, 1.15] },
] as const;
const G = CURB_H, B = BEAST, D = DOES, TREES = 8;

/** Where animals live and what the ground is like there: it follows from the map alone, and the build finds it out for everybody (ways.ts). */
export interface Haunts { tall: Mask; low: Mask; grass: Mask; water: Mask; lots: Mask; /** under trees */ leafy: Mask; /** for whoever flies */ walls: Mask; /** by home, as in `Wildlife` */ hk: Uint8Array; hx: Float32Array; hz: Float32Array; hr: Float32Array; hn: Uint8Array; hw: Uint8Array; ht: Int32Array; /** of all trees, whose numbers these are */ trees: number }
/** Homes, laid out once. */
interface Home { kind: number; x: number; z: number; r: number; n: number; water?: boolean; air?: boolean; trees?: number[] }

export class Wildlife {
  /** Height of the roofs, canopies and bridges over a place, once somebody knows it. */ sky: ((x: number, z: number) => number) | null = null;
  /** Pigeons, sparrows and gulls on the ground have a head of their own, see flocks.ts. */ flocks!: Flocks;
  readonly state = makeState(SLOTS);
  private readonly rnd: Rand; private tall = new Mask(1); private low = new Mask(0.5); private grass = new Mask(1); private water = new Mask(1); private lots = new Mask(1);
  // homes
  private homes!: number; private hk!: Uint8Array; private hx!: Float32Array; private hz!: Float32Array; private hr!: Float32Array; private hn!: Uint8Array; private hw!: Uint8Array; private ht!: Int32Array;
  private awake!: Uint8Array; /** where the flock is just now */ private cx!: Float32Array; private cz!: Float32Array; /** the flock is on its wings until then */ private alarm!: Float32Array;
  // animals
  private readonly home = new Int32Array(SLOTS); private readonly mode = new Uint8Array(SLOTS); private readonly wait = new Float32Array(SLOTS); private readonly tx = new Float32Array(SLOTS); private readonly tz = new Float32Array(SLOTS); private readonly pace = new Float32Array(SLOTS); private readonly crowd = new Float32Array(SLOTS).fill(99); private readonly crowdYaw = new Float32Array(SLOTS);
  private readonly path = new Float32Array(SLOTS * 12); private readonly t = new Float32Array(SLOTS); private readonly span = new Float32Array(SLOTS); private readonly tree = new Int32Array(SLOTS); private readonly high = new Float32Array(SLOTS); dogs!: Dogs;
  private readonly treeX: Float32Array; private readonly treeZ: Float32Array; private readonly treeR: Float32Array; private readonly stem = new Float32Array(3);
  private darwin: Darwin | null = null;
  /** A raccoon in a bin. */ den!: Den;
  /** The true shape of the trunks (src/world/trunks.ts), once somebody knows it. */ bark: { at(tree: number, y: number, out: Float32Array): void } | null = null;
  private next = 1; private look = 0; private frame = 0; private lastX = 1e9; private lastZ = 1e9; /** speed of the walker */ private fast = 0; private sx = 0; private sz = 0;

  /** `now`: all of it. Otherwise `lay` has to follow, in stretches. */
  constructor(s: StreetsFile, private readonly c: Ctx, solid: readonly number[][], seed: number, now = true) {
    this.rnd = new Rand(seed ^ 0x51ab); const T = s.trees.length; this.treeX = new Float32Array(T); this.treeZ = new Float32Array(T); this.treeR = new Float32Array(T); if (now) atOnce(this.lay(s, solid, seed));
  }
  /** Only the sheet with the actual storefront gets the encounter. */
  atIkea(city: BuildingsFile, folk: Peds, seed: number, force: boolean): void {
    const front = ikea(city);
    if (front) this.darwin = new Darwin(this.state, OWN + 1, this.c, front, folk, seed, force);
  }
  /** Sends him out, whatever the day says. False where there is no IKEA. */
  callDarwin(): boolean { if (this.darwin) this.darwin.force = true; return !!this.darwin; }

  /** What was found out, for whoever comes later. */ haunts!: Haunts;
  /** Finds out where everybody lives, which takes a third of a second, unless somebody has done so already. `close`: is a wall nearer than a dog's flank? */
  *lay(s: StreetsFile, solid: readonly number[][], seed: number, made: Haunts | null = null, close: ((x: number, z: number) => boolean) | null = null): Generator<undefined, void> {
    s.trees.forEach(([x, z, h, crown, sp], i) => { this.treeX[i] = x; this.treeZ[i] = z; this.treeR[i] = (0.009 * h + 0.0188 * crown) * (sp === 1 ? 1.2 : 1); });
    const known = made?.trees === s.trees.length ? made : null; if (known) { this.tall = known.tall; this.low = known.low; this.grass = known.grass; this.water = known.water; this.lots = known.lots; } else yield* this.survey(s, solid);
    this.den = new Den(this.state, OWN, this.c, seed); this.home[OWN] = this.home[OWN + 1] = -1; this.dogs = new Dogs(s, this.c, this.state, WILD_MAX, (x, z) => this.tall.at(x, z), (x, z) => this.low.at(x, z), this.treeR, seed); yield;
    const H = (this.haunts = known ?? (yield* this.find(s, solid, seed))), n = (this.homes = H.hk.length); this.hk = H.hk; this.hx = H.hx; this.hz = H.hz; this.hr = H.hr; this.hn = H.hn.slice(); this.hw = H.hw; this.ht = H.ht; this.cx = H.hx.slice(); this.cz = H.hz.slice(); this.awake = new Uint8Array(n); this.alarm = new Float32Array(n);
    const { walls, leafy } = H; if (!close) { yield; close = wallLines(solid, FLANK); } this.dogs.close = close; yield; this.flocks = new Flocks({ state: this.state, home: this.home, hk: this.hk, hx: this.hx, hz: this.hz, hr: this.hr, cx: this.cx, cz: this.cz, awake: this.awake, hw: this.hw, hn: this.hn, lamps: s.lamps, free: (x, z) => this.free(x, z) && !walls.at(x, z) }, this.c, { wall: (x, z) => walls.at(x, z), shade: shadesOf(s.furniture), thing: (x, z) => this.low.at(x, z), top: (x, z) => (this.sky ? this.sky(x, z) - landAt(x, z) : 0), leaf: (x, z) => leafy.at(x, z) }, seed);
  }
  /** What the ground is like. */
  private *survey(s: StreetsFile, solid: readonly number[][]): Generator<undefined, void> {
    for (const [i, r] of solid.entries()) { if (!(i & 63)) yield; this.tall.fill({ outer: r }); } for (const p of s.grass) this.grass.fill(p); for (const l of [s.lake, s.pool]) for (const p of l) this.water.fill(p); for (const p of s.lot) this.lots.fill(p); yield;
    for (const [x, z] of s.trees) this.block(x, z, 0.3);
    for (const [id, x, z] of s.furniture) { const r = BULK[id]; if (r) this.block(x, z, r); } for (const [x, z, r, foot] of s.pillars ?? []) if (foot < 1) this.block(x, z, r); yield;
  }
  private *find(s: StreetsFile, solid: readonly number[][], seed: number): Generator<undefined, Haunts> {
    const H = yield* this.settle(s, seed), n = H.length, hk = new Uint8Array(n), hx = new Float32Array(n), hz = new Float32Array(n), hr = new Float32Array(n), hn = new Uint8Array(n), hw = new Uint8Array(n), ht = new Int32Array(n * TREES).fill(-1);
    H.forEach((h, i) => { hk[i] = h.kind; hx[i] = h.x; hz[i] = h.z; hr[i] = h.r; hn[i] = h.n; hw[i] = h.water ? 1 : h.air ? 2 : 0; h.trees?.forEach((t, k) => { if (k < TREES) ht[i * TREES + k] = t; }); });
    for (const [i, r] of solid.entries()) { if (!(i & 63)) yield; this.low.fill({ outer: r }); } for (const l of [s.lake, s.pool]) for (const p of l) this.low.fill(p); // walls and water once more in cells of half a metre: small feet stand close to them. Only now, so that all homes stay where they were
    yield; const leafy = new Mask(2); for (const [x, z, , crown] of s.trees) for (let a = -crown; a <= crown; a += 2) for (let b = -crown; b <= crown; b += 2) if (a * a + b * b < 0.64 * crown * crown) leafy.set(Math.floor((x + a - leafy.x0) / 2), Math.floor((z + b - leafy.z0) / 2));
    yield; const walls = wallsOf(solid), { tall, low, grass, water, lots } = this; for (const m of [tall, low, grass, water, lots, leafy]) { yield; m.tight(); }
    return { tall, low, grass, water, lots, leafy, walls, hk, hx, hz, hr, hn, hw, ht, trees: s.trees.length };
  }
  private block(x: number, z: number, r: number): void { const m = this.low, i0 = Math.floor((x - r - m.x0) / m.cell), i1 = Math.floor((x + r - m.x0) / m.cell), j1 = Math.floor((z + r - m.z0) / m.cell); for (let j = Math.floor((z - r - m.z0) / m.cell); j <= j1; j++) for (let i = i0; i <= i1; i++) m.set(i, j); }

  // ------------------------------------------------------------------------------------------------------ where they live

  private *settle(s: StreetsFile, seed: number): Generator<undefined, Home[]> {
    const R = new Rand(seed ^ 0x3c7), out: Home[] = [], alike = new Map<number, Home[]>(), far = (kind: number, x: number, z: number, d: number) => alike.get(kind)?.every((h) => hypot(h.x - x, h.z - z) > d) ?? true, area = (r: readonly number[]) => { let a = 0; for (let i = 0, n = r.length; i < n; i += 2) { const j = (i + 2) % n; a += r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; } return Math.abs(a) / 2; };
    const add = (kind: number, x: number, z: number, r: number, n: number, gap: number, more: Partial<Home> = {}): boolean => { if (!far(kind, x, z, gap)) return false; const h: Home = { kind, x, z, r, n, ...more }, l = alike.get(kind); out.push(h); if (l) l.push(h); else alike.set(kind, [h]); return true; }, some = (a: number, b: number) => a + R.int(b - a + 1);
    const open = (x: number, z: number, r: number) => { let k = 0; for (let i = 0; i < 12; i++) { const a = i * 0.5236, q = r * (i & 1 ? 1 : 0.5); if (this.free(x + Math.cos(a) * q, z + Math.sin(a) * q)) k++; } return k / 12; };
    /** A few open spots inside a polygon. */
    const spots = (ring: readonly number[], n: number, r: number, f: (x: number, z: number) => void) => { const [a, b, c, d] = boundsOf(ring); let got = 0; for (let i = 0; i < n * 14 && got < n; i++) { const x = R.range(a, c), z = R.range(b, d); if (inside(ring, x, z) && open(x, z, r) > 0.7) { f(x, z); got++; } } };
    // pigeons: where the map has them, at food carts, on squares, at streetcar stops
    for (const [id, x, z, yaw] of s.furniture) if (id === 'food_truck') add(B.Pigeon, x - Math.sin(yaw) * 5, z - Math.cos(yaw) * 5, 3.5, some(6, 13), 24); /* on the pavement before the window */ else if (id === 'pigeon' || id === 'hotdog_cart') add(B.Pigeon, x, z, 4.5, some(6, 13), 24); else if (id === 'gull' && southing(x, z) < 640) add(B.Gull, x, z, 6, some(2, 4), 40);
    yield; for (const p of s.plaza) { yield; const a = area(p.outer); if (a > 260) spots(p.outer, Math.min(5, Math.ceil(a / 1800)), 5, (x, z) => add(B.Pigeon, x, z, 5, some(5, 14), 34)); }
    for (const [id, x, z] of s.furniture) if (id === 'transit_shelter' && hash2(Math.round(x), Math.round(z)) < 0.4 && open(x, z, 4) > 0.45) add(B.Pigeon, x, z, 3.5, some(3, 7), 60);
    // sparrows: crumbs under patio tables, and hedges in parks
    for (const [id, x, z] of s.furniture) if ((id === 'patio_set' || id === 'picnic_table') && hash2(Math.round(x * 3), Math.round(z * 3)) < 0.7) add(B.Sparrow, x, z, 3.2, some(4, 9), 14);
    yield; for (const p of s.grass) { yield; const a = area(p.outer); if (a > 400) spots(p.outer, Math.min(6, Math.ceil(a / 2200)), 3, (x, z) => add(B.Sparrow, x, z, 4, some(4, 10), 30, { })); }
    // squirrels: lawns with trees
    const SIDE = 48, woods = new Map<number, number[]>(), wood = (x: number, z: number): number => Math.floor(x / SIDE) * 4096 + Math.floor(z / SIDE); for (let i = 0; i < this.treeX.length; i++) { const k = wood(this.treeX[i]!, this.treeZ[i]!), l = woods.get(k); if (l) l.push(i); else woods.set(k, [i]); }
    for (const p of s.grass) {
      yield; const a = area(p.outer); if (a < 90) continue; const [x0, z0, x1, z1] = boundsOf(p.outer), mine: number[] = []; for (let u = Math.floor(x0 / SIDE); u <= Math.floor(x1 / SIDE); u++) for (let v = Math.floor(z0 / SIDE); v <= Math.floor(z1 / SIDE); v++) for (const i of woods.get(u * 4096 + v) ?? []) { const x = this.treeX[i]!, z = this.treeZ[i]!; if (x > x0 && x < x1 && z > z0 && z < z1 && inside(p.outer, x, z)) mine.push(i); } mine.sort((a, b) => a - b); if (mine.length < 2) continue;
      for (let k = 0, n = Math.min(14, Math.ceil(Math.min(a / 420, mine.length / 2.2))); k < n; k++) { const t = mine[R.int(mine.length)]!, x = this.treeX[t]!, z = this.treeZ[t]!, near = mine.filter((i) => hypot(this.treeX[i]! - x, this.treeZ[i]! - z) < 26).sort((u, v) => hypot(this.treeX[u]! - x, this.treeZ[u]! - z) - hypot(this.treeX[v]! - x, this.treeZ[v]! - z)).slice(0, TREES); add(B.Squirrel, x, z, 9, R.next() < 0.3 ? 2 : 1, 13, { trees: near }); }
    }
    // the lake: geese and gulls on the lawns, ducks, geese and swans along the quays
    for (const p of s.grass) { yield; const a = area(p.outer), [x0, z0] = boundsOf(p.outer); if (a > 500 && southing(x0, z0) > 640) spots(p.outer, Math.min(4, Math.ceil(a / 2600)), 6, (x, z) => { add(B.Goose, x, z, 9, some(5, 13), 60); if (R.next() < 0.5) add(B.Gull, x + 8, z + 5, 7, some(2, 5), 60); }); }
    for (const [id, x, z] of s.furniture) if (id === 'gull' && southing(x, z) >= 640) add(B.Gull, x, z, 6, some(2, 5), 34);
    const shore: [number, number][] = []; for (const p of s.lake) for (const ring of [p.outer, ...(p.holes ?? [])]) for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length, ax = ring[i]!, az = ring[i + 1]!, dx = ring[j]! - ax, dz = ring[j + 1]! - az, L = hypot(dx, dz); if (L < 3 || L > 900) continue; for (let q = 6; q < L; q += 14) for (const side of [-1, 1]) { const x = ax + (dx * q) / L + ((-dz * side) / L) * 7, z = az + (dz * q) / L + ((dx * side) / L) * 7; if (x > WORLD.minX + 20 && x < WORLD.maxX - 20 && southing(x, z) > 560 && z < WORLD.maxZ - 30 && (!inValley(x, z) || beyond(x, z) < -20) && this.water.at(x, z) && this.dry(x - ((-dz * side) / L) * 9, z - ((dx * side) / L) * 9)) shore.push([x, z]); } }
    for (let i = shore.length - 1; i > 0; i--) { const j = R.int(i + 1), a = shore[i]!; shore[i] = shore[j]!; shore[j] = a; }
    yield; for (const [x, z] of shore) add(B.Swan, x, z, 9, 2, 330, { water: true }); for (const [x, z] of shore) add(B.Mallard, x, z, 7, some(1, 3) * 2, 62, { water: true }); yield; for (const [x, z] of shore) add(B.Goose, x, z, 9, some(3, 7), 210, { water: true });
    yield; for (const [x, z] of shore) if (R.next() < 0.5) add(B.Gull, x, z, 16, some(2, 4), 150, { air: true });
    // raccoons: bins beside parks, lots and lanes, away from the main streets
    yield; for (const [id, x, z] of s.furniture) if (id === 'bin' && hash2(Math.round(x * 5), Math.round(z * 5)) < 0.6) { let k = 0; for (let a = 0; a < TAU; a += 0.785) if (this.grass.at(x + Math.cos(a) * 11, z + Math.sin(a) * 11) || this.lots.at(x + Math.cos(a) * 16, z + Math.sin(a) * 16)) k++; if (k > 0) add(B.Raccoon, x, z, 5, R.next() < 0.25 ? 3 : 1, 62); }
    return out;
  }

  // ------------------------------------------------------------------------------------------------------ what is allowed

  private dry(x: number, z: number): boolean { return !this.water.at(x, z); }
  /** Pavement, square or lawn with nothing on it. */ private free(x: number, z: number): boolean { return !this.c.road.at(x, z) && !this.low.at(x, z) && !this.tall.at(x, z) && !this.water.at(x, z); }
  private may(k: number, i: number, x: number, z: number): boolean { if (this.state.on[i] === 1) return this.water.at(x, z) && this.water.at(x + 0.9, z) && this.water.at(x - 0.9, z) && this.water.at(x, z + 0.9) && this.water.at(x, z - 0.9); return this.free(x, z) && (k !== B.Goose || this.grass.at(x, z)) && (k !== B.Squirrel || this.grass.at(x, z)); }
  /** How lively a kind is at this hour and in this weather, 0..1.3. */
  private much(k: number): number {
    const c = this.c, n = c.night, r = c.rain, w = smooth(6, -2, c.temp), s = Math.max(c.snow, c.storm);
    switch (k) {
      case B.Pigeon: return (1 - n) * (1 - 0.65 * r) * (1 - 0.3 * w) * (1 - 0.6 * s); case B.Gull: return (1 - 0.85 * n) * (1 - 0.2 * r) * (1 - 0.2 * w); case B.Goose: return (1 - 0.4 * n) * (1 - 0.5 * w) * (1 - 0.2 * r);
      case B.Mallard: return (1 - 0.4 * n) * (1 - 0.1 * w); case B.Swan: return (1 - 0.5 * n) * (1 - 0.2 * w); case B.Sparrow: return (1 - n) * (1 - 0.8 * r) * (1 - 0.4 * w) * (1 - 0.5 * s);
      case B.Squirrel: return (1 - n) * (1 - 0.85 * r) * (1 - 0.55 * w) * (1 - 0.7 * s) * (c.day > 262 && c.day < 335 ? 1.3 : 1); case B.Raccoon: return c.hour > 21.4 || c.hour < 5 ? (1 - 0.4 * r) * (1 - 0.75 * w) : 0; default: return 1;
    }
  }

  // ---------------------------------------------------------------------------------------------------- coming and going

  private take(h: number): number { for (let i = 0; i < OWN; i++) if (this.state.kind[i] === B.None) { this.home[i] = h; return i; } return -1; }
  private drop(i: number): void { this.state.kind[i] = B.None; this.state.lead[i] = -1; }
  /** Somebody new at a home. `instant`: right on the spot, otherwise where nobody sees it. */
  private settleIn(h: number): boolean {
    const i = this.take(h); if (i < 0) return false; const s = this.state, R = this.rnd, k = this.hk[h]!, size = HABIT[k]!.size, w = this.hw[h]!; s.on[i] = w === 1 ? 1 : 0; let x = 0, z = 0, ok = w === 2;
    if (w === 2) { x = this.hx[h]!; z = this.hz[h]!; } else for (let q = 0; q < 16 && !ok; q++) { const a = R.next() * TAU, r = this.hr[h]! * Math.sqrt(R.next()); x = this.cx[h]! + Math.cos(a) * r; z = this.cz[h]! + Math.sin(a) * r; ok = this.may(k, i, x, z) && this.room(i, h, x, z, k); }
    if (!ok) { this.drop(i); return false; }
    s.kind[i] = k; s.id[i] = this.next++; s.x[i] = x; s.z[i] = z; s.y[i] = w === 1 ? LAKE_Y : w === 2 ? R.range(8, 20) : G + landAt(x, z); s.yaw[i] = R.next() * TAU - Math.PI; s.pitch[i] = s.roll[i] = 0; s.dist[i] = R.next() * 5; s.age[i] = R.next() * 9; s.size[i] = R.range(size[0], size[1]); s.does[i] = D.Stand; s.coat[i] = this.coat(k, i, h); s.lead[i] = -1;
    if (k === B.Sparrow && s.coat[i]! > 1) s.size[i] = 1.45; if ((k === B.Goose && s.coat[i] === 1) || (k === B.Mallard && s.coat[i] === 2)) s.size[i] = k === B.Goose ? 0.4 : 0.42;
    this.mode[i] = w === 1 ? MODE.Swim : w === 2 ? MODE.Soar : MODE.Idle; this.wait[i] = R.next() * 2; this.crowd[i] = 99; this.tx[i] = x; this.tz[i] = z; this.pace[i] = 0; this.span[i] = w === 2 ? R.range(0.6, 1.2) : 0; this.t[i] = R.next() * TAU; this.high[i] = s.y[i]!; if (this.flocks.mine(i) && !this.flocks.arrive(i)) { this.drop(i); return false; }
    return true;
  }
  private coat(k: number, i: number, h: number): number {
    const r = this.rnd.next(), spring = this.c.day > 118 && this.c.day < 185; let m = 0; for (let j = 0; j < WILD_MAX; j++) if (j !== i && this.state.kind[j] === k && this.home[j] === h) m++;
    switch (k) { case B.Pigeon: return r < 0.44 ? 0 : r < 0.72 ? 1 : r < 0.88 ? 2 : 3; case B.Gull: return r < 0.78 ? 0 : 1; case B.Goose: return spring && m > 1 && h % 2 === 0 ? 1 : 0; case B.Mallard: return m === 0 || (m === 1 && h % 3) ? m : spring && h % 3 === 0 ? 2 : m & 1; case B.Swan: return h % 4 === 0 && m === 1 ? 1 : 0; case B.Sparrow: return h % 9 === 4 ? 2 : h % 23 === 7 ? 3 : r < 0.5 ? 0 : 1; case B.Squirrel: return r < 0.46 ? 0 : 1; default: return 0; }
  }
  /** Nobody of the flock within arm's length? */
  private room(i: number, h: number, x: number, z: number, k: number): boolean { const s = this.state, gap = k === B.Goose || k === B.Swan ? 1.1 : k === B.Raccoon || k === B.Mallard ? 0.7 : k === B.Sparrow ? 0.2 : 0.34; for (let j = 0; j < WILD_MAX; j++) if (j !== i && s.kind[j] === k && this.home[j] === h && hypot(s.x[j]! - x, s.z[j]! - z) < gap) return false; return true; }
  private count(h: number): number { let n = 0; for (let j = 0; j < WILD_MAX; j++) if (this.state.kind[j] !== B.None && this.home[j] === h) n++; return n; }

  /** After a jump: everybody is where they would have been anyway. */
  fill(): void { this.den.leave(); for (let i = 0; i < SLOTS; i++) this.drop(i); this.awake.fill(0); this.cx.set(this.hx); this.cz.set(this.hz); this.alarm.fill(0); this.lastX = 1e9; this.wakeUp(true); }

  private wakeUp(all: boolean): void {
    if (all) this.flocks.fill();
    const c = this.c; for (let h = 0; h < this.homes; h++) {
      const d = hypot(this.hx[h]! - c.x, this.hz[h]! - c.z), k = this.hk[h]!, range = HABIT[k]!.range * (this.hw[h] === 2 ? 2 : 1);
      if (d > range + 16) { if (this.awake[h]) { this.awake[h] = 0; this.cx[h] = this.hx[h]!; this.cz[h] = this.hz[h]!; for (let i = 0; i < WILD_MAX; i++) if (this.state.kind[i] !== B.None && this.home[i] === h) this.drop(i); } continue; } if (d > range) continue;
      let want = Math.round(this.hn[h]! * this.much(k) + (hash2(h, 7) - 0.5) * 0.6); if (this.hn[h] === 1) want = hash2(h, Math.floor(c.day)) < this.much(k) ? 1 : 0; if (k === B.Raccoon && this.den.near(this.hx[h]!, this.hz[h]!)) want = 0; const fresh = !this.awake[h]; this.awake[h] = 1; const have = this.count(h);
      if (have < want) { if (all || fresh || c.hidden(this.cx[h]!, this.cz[h]!, 18, range * 0.8)) for (let q = have; q < want; q++) if (!this.settleIn(h)) break; }
      else if (have > want) for (let i = 0, over = have - want; i < WILD_MAX && over > 0; i++) if (this.state.kind[i] !== B.None && this.home[i] === h && c.hidden(this.state.x[i]!, this.state.z[i]!, 15, range * 0.75)) { this.drop(i); over--; }
    }
  }

  // -------------------------------------------------------------------------------------------------------- every frame

  update(dt: number, peds: PedState, cars: VehicleState | null = null): void {
    const c = this.c, s = this.state; this.frame++; if (dt <= 0) return; if ((this.look -= looking(dt)) < 0) { this.look = 0.5; this.wakeUp(false); }
    if (c.playerOn) { const m = hypot(c.px - this.lastX, c.pz - this.lastZ), v = m > 3 ? 0 : m / dt; this.fast += (Math.min(9, v) - this.fast) * Math.min(1, dt * 5); this.lastX = c.px; this.lastZ = c.pz; } else this.fast = 0;
    this.flocks.update(dt, peds, cars);
    for (let i = 0; i < OWN; i++) {
      if (this.flocks.mine(i)) continue;
      const k = s.kind[i]!; if (k === B.None) continue; s.age[i] = s.age[i]! + dt; if ((i + this.frame) % 7 === 0) this.meet(i, peds);
      switch (this.mode[i]) {
        case MODE.Fly: this.flying(i, k, dt); break; case MODE.Soar: this.soar(i, dt); break; case MODE.Swim: this.swim(i, k, dt); break; case MODE.Startled: if ((this.wait[i] = this.wait[i]! - dt) < 0) this.launch(i, k); break;
        case MODE.ToTree: this.toTree(i, dt); break; case MODE.Up: this.climb(i, dt); break; case MODE.Cling: this.cling(i, dt); break; case MODE.Down: this.climbDown(i, dt); break; default: this.ground(i, k, dt);
      }
    }
    this.darwin?.update(dt, peds); this.den.update(dt, peds, cars); this.dogs.update(peds, dt);
  }
  /** The nearest person on foot, looked up every few frames. */
  private meet(i: number, p: PedState): void { const s = this.state, x = s.x[i]!, z = s.z[i]!; let b = 9, bj = -1; for (let j = 0; j < p.count; j++) { const dx = p.x[j]! - x, dz = p.z[j]! - z; if (dx > 3 || dx < -3 || dz > 3 || dz < -3) continue; const d = dx * dx + dz * dz; if (d < b && p.action[j] !== ACT.Sit && !lowDown(p.action[j]!)) { b = d; bj = j; } } if (bj < 0) { this.crowd[i] = 99; return; } this.crowd[i] = Math.sqrt(b); this.crowdYaw[i] = yawOf(x - p.x[bj]!, z - p.z[bj]!); }
  private act(i: number, does: number): void { const s = this.state; if (s.does[i] !== does) { s.does[i] = does; s.age[i] = does === D.Stand || does === D.Fly || does === D.Swim ? this.rnd.next() * 7 : 0; } }
  /** Turn towards a direction and walk. False if something is in the way. */
  private step(i: number, k: number, yaw: number, v: number, turn: number, dt: number): boolean {
    const s = this.state, d = wrap(yaw - s.yaw[i]!), m = turn * dt, y = wrap(s.yaw[i]! + clamp(d, -m, m)), q = v * dt * Math.max(0, Math.cos(wrap(yaw - y))), x = s.x[i]! - Math.sin(y) * q, z = s.z[i]! - Math.cos(y) * q; s.yaw[i] = y; if (!this.may(k, i, x, z)) return false; s.x[i] = x; s.z[i] = z; if (!s.on[i]) s.y[i] = G + landAt(x, z); s.dist[i] = s.dist[i]! + q; return true;
  }
  /** Somewhere around a place, on ground this kind likes. */
  private aim(i: number, k: number, x: number, z: number, r: number, min = 0.4): boolean { const R = this.rnd; for (let q = 0; q < 6; q++) { const a = R.next() * TAU, d = r * Math.sqrt(R.next()), X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; if (hypot(X - this.state.x[i]!, Z - this.state.z[i]!) > min && this.may(k, i, X, Z)) { this.tx[i] = X; this.tz[i] = Z; return true; } } return false; }
  /** A few steps away from something. */
  private away(i: number, k: number, yaw: number, d: number): boolean { const s = this.state; for (let q = 0; q < 5; q++) { const a = yaw + (q & 1 ? 1 : -1) * q * 0.4, X = s.x[i]! - Math.sin(a) * d, Z = s.z[i]! - Math.cos(a) * d; if (this.may(k, i, X, Z)) { this.tx[i] = X; this.tz[i] = Z; return true; } } return false; }

  private ground(i: number, k: number, dt: number): void {
    const s = this.state, c = this.c, R = this.rnd, h = this.home[i]!, H = HABIT[k]!, x = s.x[i]!, z = s.z[i]!, d = c.playerOn ? hypot(x - c.px, z - c.pz) : 99, off = yawOf(x - c.px, z - c.pz), hurry = 1 + 0.22 * Math.max(0, this.fast - 1.6), flee = H.flee * hurry;
    if (flee > 0 && (d < flee || (this.crowd[i]! < 0.55 && k !== B.Raccoon))) { if (k === B.Squirrel) { this.bolt(i); return; } if (k !== B.Raccoon) { this.startle(h, d < flee ? c.px : x + Math.sin(this.crowdYaw[i]!), d < flee ? c.pz : z + Math.cos(this.crowdYaw[i]!)); return; } }
    this.wait[i] = this.wait[i]! - dt;
    if (this.mode[i] === MODE.Go) {
      const dx = this.tx[i]! - x, dz = this.tz[i]! - z, left = hypot(dx, dz), v = this.pace[i]!;
      if (left < 0.06 + v * dt || this.wait[i]! < -9 || !this.step(i, k, yawOf(dx, dz), Math.min(v, 0.15 + left * 4), k === B.Goose || k === B.Raccoon ? 3 : 9, dt)) { this.mode[i] = MODE.Idle; this.wait[i] = 0; this.act(i, k === B.Goose && s.does[i] === D.Forage ? D.Feed : D.Stand); if (k === B.Squirrel) this.wait[i] = R.range(0.15, 0.8); }
      return;
    }
    // uneasy: walk off before it gets serious
    const near = d < H.wary * Math.min(1.5, hurry), push = this.crowd[i]! < (k === B.Goose || k === B.Raccoon ? 1.9 : 1.2);
    if ((near || push) && this.wait[i]! < 6 && s.does[i] !== D.Alert) {
      if (k === B.Goose && near && d > 3.6) { this.act(i, D.Alert); s.age[i] = R.next() * 2; this.wait[i] = R.range(1.2, 3); return; }
      if (k === B.Raccoon && near && d > H.flee) { s.yaw[i] = wrap(s.yaw[i]! + clamp(wrap(off + Math.PI - s.yaw[i]!), -2 * dt, 2 * dt)); this.act(i, D.Alert); this.wait[i] = R.range(0.8, 2.2); return; }
      if (this.away(i, k, near && !push ? off : this.crowdYaw[i]!, k === B.Raccoon ? R.range(5, 9) : R.range(0.8, 2.2))) { this.mode[i] = MODE.Go; this.wait[i] = 0; this.go(i, k, k === B.Raccoon ? 2.4 : H.walk * (k === B.Goose ? 1.7 : 1.5)); return; }
    }
    if (k === B.Raccoon && s.does[i] === D.Alert && d < H.wary + 2) s.yaw[i] = wrap(s.yaw[i]! + clamp(wrap(off + Math.PI - s.yaw[i]!), -2 * dt, 2 * dt));
    if (this.wait[i]! > 0) return; const r = R.next();
    if (k === B.Goose) { const guard = i % 6 === 0; if (r < 0.42) this.pause(i, D.Feed, 4, 9); else if (r < 0.7 && this.aim(i, k, this.cx[h]!, this.cz[h]!, this.hr[h]!, 1)) { this.mode[i] = MODE.Go; this.act(i, D.Forage); this.pace[i] = 0.24; } else if (r < 0.78 || guard) this.pause(i, guard ? D.Alert : D.Stand, 2, 7); else if (r < 0.9) this.pause(i, D.Sit, 12, 34); else this.pause(i, D.Preen, 5, 10); return; }
    if (k === B.Squirrel) { if (r < 0.46 && this.aim(i, k, this.hx[h]!, this.hz[h]!, this.hr[h]!, 1.2)) this.dash(i); else if (r < 0.58) this.bolt(i); else if (r < 0.74) this.pause(i, D.Feed, 2, 4.5); else if (r < 0.88) this.pause(i, D.Eat, 3, 8); else if (r < 0.96) this.pause(i, D.Sit, 1.2, 4); else this.pause(i, D.Stand, 0.6, 1.6); return; }
    if (k === B.Raccoon) { const bx = this.hx[h]! - x, bz = this.hz[h]! - z, at = hypot(bx, bz); if (r < 0.4 && at < 1.1) { s.yaw[i] = yawOf(bx, bz); this.pause(i, D.Reach, 4, 9); } else if (r < 0.62) this.pause(i, D.Forage, 3, 8); else if (r < 0.74) this.pause(i, D.Stand, 1.5, 4); else { if (R.next() < 0.5) { this.tx[i] = this.hx[h]! - (bx / (at || 1)) * 0.75; this.tz[i] = this.hz[h]! - (bz / (at || 1)) * 0.75; if (!this.may(k, i, this.tx[i]!, this.tz[i]!) && !this.aim(i, k, this.hx[h]!, this.hz[h]!, 2)) return; } else if (!this.aim(i, k, this.hx[h]!, this.hz[h]!, this.hr[h]!, 1)) return; this.mode[i] = MODE.Go; this.go(i, k, H.walk); } return; }
    if (r < 0.44) this.pause(i, D.Feed, 1.5, 6); else if (r < 0.76 && this.aim(i, k, this.cx[h]!, this.cz[h]!, this.hr[h]!)) { this.mode[i] = MODE.Go; this.go(i, k, H.walk * R.range(0.8, 1.25)); } else if (r < 0.92) this.pause(i, D.Stand, 1, 5); else this.pause(i, D.Preen, 3, 7);
  }
  private go(i: number, k: number, v: number): void { this.pace[i] = v; this.act(i, v > 1.4 && (k === B.Squirrel || k === B.Raccoon) ? D.Run : D.Walk); }
  private pause(i: number, does: number, a: number, b: number): void { this.mode[i] = MODE.Idle; this.act(i, does); this.wait[i] = this.rnd.range(a, b); }

  // ----------------------------------------------------------------------------------------------------------- on the wing

  /** One takes fright, all go: they lift off one after the other and come down together elsewhere. */
  private startle(h: number, x: number, z: number): void {
    if (this.alarm[h]! > this.c.clock) return; this.alarm[h] = this.c.clock + 9; const s = this.state, R = this.rnd, k = this.hk[h]!, near = k === B.Sparrow ? 9 : 16; if (this.site(h, x, z, near, near * 2.6)) { this.cx[h] = this.sx; this.cz[h] = this.sz; }
    for (let i = 0; i < WILD_MAX; i++) if (s.kind[i] === k && this.home[i] === h && this.mode[i] !== MODE.Fly && this.mode[i] !== MODE.Soar) { this.mode[i] = MODE.Startled; this.wait[i] = hypot(s.x[i]! - x, s.z[i]! - z) * 0.045 + R.next() * 0.28; this.act(i, D.Stand); }
  }
  /** A clear place away from (x, z) that can be reached without flying through a house. */
  private site(h: number, x: number, z: number, near: number, far: number): boolean {
    const R = this.rnd, cx = this.cx[h]!, cz = this.cz[h]!, out = Math.atan2(cz - z, cx - x), k = this.hk[h]!;
    for (let q = 0; q < 26; q++) {
      const a = out + (R.next() - 0.5) * (1.6 + q * 0.2), d = R.range(near, far), X = cx + Math.cos(a) * d, Z = cz + Math.sin(a) * d; if (hypot(X - this.hx[h]!, Z - this.hz[h]!) > 62 || hypot(X - x, Z - z) < near) continue; let ok = true;
      for (let e = 0; e < 6 && ok; e++) { const b = e * 1.047, m = e & 1 ? 1.6 : 0.8; ok = this.free(X + Math.cos(b) * m, Z + Math.sin(b) * m) && (k !== B.Goose || this.grass.at(X, Z)); } for (let e = 2; e < d && ok; e += 2) ok = !this.tall.at(cx + Math.cos(a) * e, cz + Math.sin(a) * e); if (ok) { this.sx = X; this.sz = Z; return true; }
    }
    return false;
  }
  private launch(i: number, k: number): void {
    const s = this.state, R = this.rnd, h = this.home[i]!, x = s.x[i]!, z = s.z[i]!, y = s.y[i]!, keep = s.on[i]!; s.on[i] = 0; let ok = false; for (let q = 0; q < 10 && !ok; q++) { const a = R.next() * TAU, r = this.hr[h]! * 0.75 * Math.sqrt(R.next()); this.tx[i] = this.cx[h]! + Math.cos(a) * r; this.tz[i] = this.cz[h]! + Math.sin(a) * r; ok = this.may(k, i, this.tx[i]!, this.tz[i]!); } if (!ok) { this.tx[i] = this.cx[h]!; this.tz[i] = this.cz[h]!; } s.on[i] = keep;
    const dx = this.tx[i]! - x, dz = this.tz[i]! - z, L = Math.max(4, hypot(dx, dz)), ux = dx / L, uz = dz / L, side = (h & 1 ? 1 : -1) * L * R.range(0.12, 0.26), up = clamp(L * 0.2, 1.6, 6.5) * R.range(0.85, 1.25), P = this.path, o = i * 12;
    P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = x + ux * L * 0.22 - uz * side; P[o + 4] = y + up * 1.35; P[o + 5] = z + uz * L * 0.22 + ux * side; P[o + 6] = x + ux * L * 0.72 - uz * side * 1.4; P[o + 7] = G + landAt(this.tx[i]!, this.tz[i]!) + up * 1.1; P[o + 8] = z + uz * L * 0.72 + ux * side * 1.4; P[o + 9] = this.tx[i]!; P[o + 10] = G + landAt(this.tx[i]!, this.tz[i]!); P[o + 11] = this.tz[i]!;
    this.mode[i] = MODE.Fly; this.t[i] = 0; this.span[i] = L / HABIT[k]!.fly + 0.9; this.act(i, D.Fly);
  }
  private flying(i: number, k: number, dt: number): void {
    const s = this.state, P = this.path, o = i * 12, t = (this.t[i] = Math.min(1, this.t[i]! + dt / this.span[i]!)), e = t * (1 - t) * (1 - t) * 0.5 + t * t * (3 - 2 * t) + t * t * (t - 1) * 0.35, f = 1 - e, a = f * f * f, b = 3 * f * f * e, c = 3 * f * e * e, d = e * e * e;
    const x = P[o]! * a + P[o + 3]! * b + P[o + 6]! * c + P[o + 9]! * d, y = P[o + 1]! * a + P[o + 4]! * b + P[o + 7]! * c + P[o + 10]! * d, z = P[o + 2]! * a + P[o + 5]! * b + P[o + 8]! * c + P[o + 11]! * d, vx = x - s.x[i]!, vz = z - s.z[i]!, vy = y - s.y[i]!, v = hypot(vx, vz), left = (1 - t) * this.span[i]!;
    if (v > 1e-4) { const w = wrap(yawOf(vx, vz) - s.yaw[i]!), m = 7 * dt; s.yaw[i] = wrap(s.yaw[i]! + clamp(w, -m, m)); const lean = clamp((w / dt) * 0.25, -0.8, 0.8); s.roll[i] = s.roll[i]! + (lean * Math.min(1, left) - s.roll[i]!) * Math.min(1, dt * 6); } s.pitch[i] = s.pitch[i]! + (clamp(Math.atan2(vy, v + 1e-4) * 0.55, -0.35, 0.6) * Math.min(1, left * 2) - s.pitch[i]!) * Math.min(1, dt * 8);
    s.x[i] = x; s.y[i] = y; s.z[i] = z; this.act(i, left < 0.55 ? D.Land : k !== B.Sparrow && t > 0.5 && left > 0.9 && (i + Math.floor(t * 9)) % 3 === 0 ? D.Glide : D.Fly);
    if (t >= 1) { s.y[i] = P[o + 10]!; s.pitch[i] = s.roll[i] = 0; this.mode[i] = MODE.Idle; this.act(i, D.Stand); this.wait[i] = this.rnd.range(0.4, 2.4); }
  }
  /** Gulls over the harbour: wide circles, a few wing beats, a long glide. */
  private soar(i: number, dt: number): void {
    const s = this.state, h = this.home[i]!, r = this.hr[h]! * (0.8 + 0.5 * hash2(i, 3)), v = 8.2, dir = i & 1 ? 1 : -1, a = (this.t[i] = this.t[i]! + (dir * v * dt) / r), wob = Math.sin(this.c.clock * 0.13 + i) * 5, x = this.hx[h]! + Math.cos(a) * (r + wob) + 9 * Math.sin(this.c.clock * 0.05 + h), z = this.hz[h]! + Math.sin(a) * (r + wob) + 9 * Math.cos(this.c.clock * 0.043 + h), y = this.high[i]! + Math.sin(this.c.clock * 0.21 + i * 1.7) * 1.6;
    const yaw = yawOf(-Math.sin(a) * dir, Math.cos(a) * dir); s.yaw[i] = yaw; s.x[i] = x; s.y[i] = y; s.z[i] = z; s.pitch[i] = 0.03; s.roll[i] = -dir * (0.34 + 0.08 * Math.sin(this.c.clock * 0.7 + i)); if ((this.wait[i] = this.wait[i]! - dt) < 0) { const g = s.does[i] !== D.Glide; this.act(i, g ? D.Glide : D.Fly); this.wait[i] = g ? this.rnd.range(3, 8) : this.rnd.range(1, 2.6); }
  }

  // ---------------------------------------------------------------------------------------------------------- on the water

  /** They drift about, dip for food, and come closer when somebody stands at the quay: there might be bread. */
  private swim(i: number, k: number, dt: number): void {
    const s = this.state, R = this.rnd, c = this.c, h = this.home[i]!, x = s.x[i]!, z = s.z[i]!; this.wait[i] = this.wait[i]! - dt; const dx = this.tx[i]! - x, dz = this.tz[i]! - z, left = hypot(dx, dz), top = k === B.Swan ? 0.42 : 0.34, want = s.does[i] === D.Dip ? 0 : Math.min(top, left * 0.35), v = (this.pace[i] = this.pace[i]! + (want - this.pace[i]!) * Math.min(1, dt * 1.2));
    if (v > 0.02 && !this.step(i, k, left > 0.3 ? yawOf(dx, dz) : s.yaw[i]!, v, 0.9, dt)) { this.pace[i] = 0; this.wait[i] = Math.min(this.wait[i]!, 0.4); s.yaw[i] = wrap(s.yaw[i]! + 0.8 * dt); } if (this.wait[i]! > 0) return;
    const curious = c.playerOn && this.fast < 0.7 && hypot(this.hx[h]! - c.px, this.hz[h]! - c.pz) < 26; if (curious) { this.cx[h] = this.cx[h]! + (c.px - this.cx[h]!) * 0.3; this.cz[h] = this.cz[h]! + (c.pz - this.cz[h]!) * 0.3; } else { this.cx[h] = this.cx[h]! + (this.hx[h]! - this.cx[h]!) * 0.1; this.cz[h] = this.cz[h]! + (this.hz[h]! - this.cz[h]!) * 0.1; }
    if (R.next() < (curious ? 0.1 : 0.3) && left < 2 && s.size[i]! > 0.6) { this.act(i, D.Dip); this.wait[i] = k === B.Mallard ? 6.8 : k === B.Swan ? 8.8 : 5.8; return; } this.act(i, D.Swim); this.aim(i, k, this.cx[h]!, this.cz[h]!, this.hr[h]!); this.wait[i] = R.range(5, 16);
  }

  // ---------------------------------------------------------------------------------------------------------- squirrels

  /** A short dash; longer ways are made of several with a stop in between. */
  private dash(i: number): void { const s = this.state, dx = this.tx[i]! - s.x[i]!, dz = this.tz[i]! - s.z[i]!, L = hypot(dx, dz), m = Math.min(L, this.rnd.range(1, 2.8)); this.tx[i] = s.x[i]! + (dx / L) * m; this.tz[i] = s.z[i]! + (dz / L) * m; this.mode[i] = MODE.Go; this.wait[i] = 0; this.pace[i] = this.rnd.range(2.6, 4.2); this.act(i, D.Run); }
  /** Off to the nearest trunk that does not lie behind the walker. */
  private bolt(i: number): void {
    const s = this.state, c = this.c, h = this.home[i]!, x = s.x[i]!, z = s.z[i]!; let best = -1, bd = 1e9; for (let q = 0; q < TREES; q++) { const t = this.ht[h * TREES + q]!; if (t < 0) break; const dx = this.treeX[t]! - x, dz = this.treeZ[t]! - z, d = hypot(dx, dz), to = c.playerOn && hypot(x - c.px, z - c.pz) < 9 ? (dx * (c.px - x) + dz * (c.pz - z)) / ((d || 1) * (hypot(c.px - x, c.pz - z) || 1)) : 0, cost = d * (1 + 1.4 * Math.max(0, to)) + this.rnd.next() * 2; if (cost < bd) { bd = cost; best = t; } }
    if (best < 0) { this.pause(i, D.Stand, 0.4, 1); return; } this.tree[i] = best; this.mode[i] = MODE.ToTree; this.wait[i] = 6; this.act(i, D.Run);
  }
  private toTree(i: number, dt: number): void {
    const s = this.state, t = this.tree[i]!, dx = this.treeX[t]! - s.x[i]!, dz = this.treeZ[t]! - s.z[i]!, d = hypot(dx, dz), edge = this.treeR[t]! + 0.13, m = 11 * dt, yaw = yawOf(dx, dz); s.yaw[i] = wrap(s.yaw[i]! + clamp(wrap(yaw - s.yaw[i]!), -m, m)); const v = 4.4 * Math.max(0.1, Math.cos(wrap(yaw - s.yaw[i]!))) * dt, q = Math.min(v, Math.max(0, d - edge)); s.x[i] = s.x[i]! - Math.sin(s.yaw[i]!) * q; s.z[i] = s.z[i]! - Math.cos(s.yaw[i]!) * q; s.dist[i] = s.dist[i]! + q;
    if ((this.wait[i] = this.wait[i]! - dt) < 0) { this.pause(i, D.Stand, 0.5, 1); return; } if (d > edge + 0.06) return; this.mode[i] = MODE.Up; this.t[i] = Math.atan2(s.x[i]! - this.treeX[t]!, s.z[i]! - this.treeZ[t]!); this.high[i] = this.rnd.range(1.1, 2.25); this.span[i] = 0; s.on[i] = 2; s.roll[i] = 0; this.act(i, D.Climb);
  }
  /** Keeps the trunk between itself and the walker, as they do. */
  private hide(i: number, dt: number, rate: number): number { const c = this.c, t = this.tree[i]!, dx = this.treeX[t]! - c.px, dz = this.treeZ[t]! - c.pz; if (!c.playerOn || hypot(dx, dz) > 12) return 0; const w = clamp(wrap(Math.atan2(dx, dz) + 0.7 * (i & 1 ? 1 : -1) - this.t[i]!), -rate * dt, rate * dt); this.t[i] = wrap(this.t[i]! + w); return w; }
  /** Where the trunk it climbs comes out of the ground. */
  private foot(i: number): number { const t = this.tree[i]!; return G + landAt(this.treeX[t]!, this.treeZ[t]!); }
  /** On the bark: `t` = side of the trunk, `spin` = turned about its own back, 0 head up, PI head down. */
  private stick(i: number, y: number, spin: number, stand: number): void { const s = this.state, t = this.tree[i]!, a = this.t[i]!, q = this.stem; if (this.bark) this.bark.at(t, y + 0.03, q); else { q[0] = q[1] = 0; q[2] = this.treeR[t]! * (1 - 0.03 * y); } const r = q[2]! + 0.004 + (1 - stand) * 0.12; s.x[i] = this.treeX[t]! + q[0]! + Math.sin(a) * r; s.z[i] = this.treeZ[t]! + q[1]! + Math.cos(a) * r; s.y[i] = this.foot(i) + y; s.yaw[i] = a; s.pitch[i] = (Math.PI / 2) * stand; s.roll[i] = spin; }
  private climb(i: number, dt: number): void { const v = 1.9 * dt, y = this.state.y[i]! - this.foot(i) + v; this.span[i] = Math.min(1, this.span[i]! + dt * 7); const w = this.hide(i, dt, 2.2); this.state.dist[i] = this.state.dist[i]! + v; this.stick(i, y, clamp(w / (dt || 1), -1, 1) * 0.5, this.span[i]!); if (y >= this.high[i]!) { this.mode[i] = MODE.Cling; this.wait[i] = this.rnd.range(3, 12); this.act(i, D.Cling); } }
  private cling(i: number, dt: number): void { const s = this.state, w = this.hide(i, dt, 1.1), d = this.c.playerOn ? hypot(s.x[i]! - this.c.px, s.z[i]! - this.c.pz) : 99; this.stick(i, s.y[i]! - this.foot(i), s.roll[i]! * Math.max(0, 1 - dt * 4), 1); if (Math.abs(w) > 0.3 * dt) { s.dist[i] = s.dist[i]! + Math.abs(w) * this.treeR[this.tree[i]!]!; this.act(i, D.Climb); } else this.act(i, D.Cling); if (d > 6.5) this.wait[i] = this.wait[i]! - dt; if (this.wait[i]! < 0) { this.mode[i] = MODE.Down; this.high[i] = 0; this.act(i, D.Climb); } }
  private climbDown(i: number, dt: number): void {
    const s = this.state, d = this.c.playerOn ? hypot(s.x[i]! - this.c.px, s.z[i]! - this.c.pz) : 99, turned = (this.high[i] = Math.min(1, this.high[i]! + dt * 2.6)), v = turned < 1 ? 0.12 * dt : 1.15 * dt, y = s.y[i]! - this.foot(i) - v; if (d < 3.5) { this.mode[i] = MODE.Up; this.high[i] = 2.2; this.span[i] = 1; return; } s.dist[i] = s.dist[i]! + v; const land = Math.min(1, y / 0.16); this.stick(i, Math.max(0, y), Math.PI * turned, Math.max(0, land)); if (y > 0.02) return;
    s.on[i] = 0; s.pitch[i] = s.roll[i] = 0; s.y[i] = G + landAt(s.x[i]!, s.z[i]!); s.yaw[i] = wrap(this.t[i]! + Math.PI); if (!this.may(B.Squirrel, i, s.x[i]!, s.z[i]!)) { s.x[i] = s.x[i]! + Math.sin(this.t[i]!) * 0.3; s.z[i] = s.z[i]! + Math.cos(this.t[i]!) * 0.3; } this.tx[i] = s.x[i]! + Math.sin(this.t[i]!) * 2; this.tz[i] = s.z[i]! + Math.cos(this.t[i]!) * 2; this.dash(i);
  }

  /** For tests: how many homes and animals of each kind there are. */
  census(): { homes: number[]; awake: number[] } { const homes = new Array<number>(KINDS).fill(0), awake = homes.slice(); for (let h = 0; h < this.homes; h++) homes[this.hk[h]!]!++; for (let i = 0; i < SLOTS; i++) if (this.state.kind[i] !== B.None) awake[this.state.kind[i]!]!++; return { homes, awake }; }
}

/** How much room furniture takes on the ground (radius in metres); what is missing here can be walked under. */
const BULK: Record<string, number> = { bin: 0.4, planter: 0.75, bench: 0.6, hotdog_cart: 0.9, food_truck: 2.6, news_box: 0.4, mailbox: 0.45, transit_shelter: 1.2, bike_share: 0.4, bike_ebike: 0.4, bike_dock: 0.3, bike_kiosk: 0.3, bike_map: 0.4, bike_smart: 0.4, bike_parked: 0.4, bike_ring: 0.25, hydrant: 0.3, utility_box: 0.6, info_kiosk: 0.6, parking_meter: 0.25, muskoka_chair: 0.5, hoarding: 0.6, barrier: 0.6, subway_entrance: 1.8, tower_crane: 2.5, sandwich_board: 0.4 };
const inside = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const zi = r[i + 1]!, zj = r[j + 1]!; if (zi > z !== zj > z && x < ((r[j]! - r[i]!) * (z - zi)) / (zj - zi) + r[i]!) c = !c; } return c; };
