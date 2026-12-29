/**
 * Vehicles that break. Whoever hits something says so here (drive/shove.ts for vehicles among each other, drive/driving.ts for walls); a worker works out how the body gives way and what comes off
 * (src/damage), and a few milliseconds later the vehicle is drawn with its own shape, its loose parts tumble over the road, and its driver hears and feels what is broken. Everybody else keeps the
 * shape of their kind. Whoever has not been seen for a while is whole again, and so are all of them once the visitor switches damage off.
 */
import { type Part, STIFF, type Wreck, whole } from '../damage/blow.ts';
import { Debris } from '../damage/debris.ts';
import type { Hit, Snap } from '../damage/strike.ts';
import type { Knock } from '../drive/driving.ts';
import type { Hurt } from '../drive/hurt.ts';
import { CARS } from '../drive/specs.ts';
import { LEAN } from '../shared/device.ts';
import { looksOf, type Own, type Owned } from '../sim/own.ts';
import { DIMS, VT, type VehicleState } from '../sim/types.ts';
import type { Knocked } from '../world/knocked.ts';
import type { Objects } from '../world/objects.ts';
import type { Serving } from './serving.ts';
import type { Body } from '../world/tumble.ts';
import type { Dented, PackedVehicle } from '../workers/build.ts';
import { Bodyshop } from './jobs.ts';
import type { Fleet } from './living.ts';

/** So many vehicles can be broken at a time, and so many parts lie about. */ const CASES = LEAN ? 4 : 14, BITS = LEAN ? 8 : 36;
/** Moving parts of a vehicle at most. */ const ROOM = 48;
/** Seconds without being drawn after which it is whole again. */ const FORGET = 6;
/** Metres around the visitor within which kinds are made ready before anything happens to them. */ const NEAR = 45;
/** kg of what comes off, and whether it is metal. */
const LOOSE: Partial<Record<Part, readonly [number, boolean]>> = { bumperF: [7, false], bumperR: [7, false], hood: [16, true], trunk: [14, true], mirrorL: [1.2, false], mirrorR: [1.2, false] };
const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** What has been hit, in the world. */
export interface Crash {
  id: number; type: number; /** The middle of its model, and where it looks. */ x: number; z: number; yaw: number;
  /** Middle of the place, the way into the vehicle, and how far to both sides along (-nz, nx) it is touched, metres. */ px: number; pz: number; nx: number; nz: number; lo: number; hi: number;
  /** kJ that it has to swallow; m/s at which they met; middle and half height of what has hit it. */ e: number; v: number; y: number; h: number;
}
interface Case { like: number; type: number; tint: number; base: number; /** Its place among the broken ones, or -1 while there is no shape yet. */ at: number; wreck: Wreck; queue: Hit[]; busy: boolean; fine: boolean; got: Dented | null; hurt: Hurt; seen: number; steam: number; /** Metres shorter in front and at the back. */ short: [number, number] | null }
interface Bit { slot: number; model: number; body: Body; metal: boolean; /** Seconds that it has to be off the ground before it is heard again. */ hush: number }
/** What a broken vehicle does to whoever drives it, see `Car.harm`. */
export interface Harm { /** What is missing of the engine's power. */ weak: number; /** Radians to the left that the wheels turn by themselves. */ pull: number; /** Grip of the front and the rear axle, 1 = whole. */ front: number; rear: number; /** What it takes to roll on flat tyres. */ roll: number; /** Lean on flat tyres to the right, radians. */ lean: number }

export class Damage {
  private readonly shop = new Bodyshop(); private readonly cases = new Map<number, Case>(); private readonly moulds: number[]; private readonly kinds: number[]; private readonly used: (Case | null)[]; private readonly bits: number[]; private readonly bitSlots: number; private readonly loose: (Bit | null)[]; private readonly debris: Debris;
  private readonly warm = new Set<string>(); private warming = false; private wait = 0; private isOn = true; private seed = 1; private mine: Own | null = null; private at = { x: 0, z: 0 }; private vehicles: VehicleState | null = null; private own: Owned | null = null;
  /** What there is to hear goes here. */ knocks: Knock[] = [];
  /** Before `finish` of the objects. */
  constructor(private readonly obj: Objects, level: (x: number, z: number, y: number) => number) {
    this.moulds = obj.moulds('broken', CASES, ROOM); this.bits = obj.moulds('bit', BITS, 1); this.bitSlots = obj.reserve(BITS); this.used = this.moulds.map(() => null); this.loose = this.bits.map(() => null); this.kinds = []; this.bits.forEach((_, k) => { obj.floats[(this.bitSlots + k) * 16 + 1] = -100; }); this.debris = new Debris(obj, level);
  }
  private fleet!: Fleet; private models!: readonly { model: number; v: PackedVehicle }[]; private knocked: Knocked | null = null;
  begin(fleet: Fleet, models: readonly { model: number; v: PackedVehicle }[], knocked: Knocked | null, sim: { vehicles: VehicleState; own: Owned }): void { this.fleet = fleet; this.models = models; this.knocked = knocked; this.vehicles = sim.vehicles; this.own = sim.own; this.kinds.push(...this.moulds.map((m) => fleet.spare(m))); }

  get on(): boolean { return this.isOn; }
  set on(v: boolean) { if (v === this.isOn) return; this.isOn = v; if (!v) this.mend(); }
  /** Everything is whole again. */
  mend(): void { for (const c of [...this.cases.values()]) this.close(c); this.knocked?.sweep(); this.debris.clear(); for (const o of this.own?.list ?? []) o.short = null; this.shop.close(); this.warm.clear(); this.warming = false; }
  private close(c: Case): void { this.cases.delete(c.like); this.fleet.broken.delete(c.like); if (c.at >= 0) { this.used[c.at] = null; this.obj.recast(this.moulds[c.at]!, []); c.at = -1; } }

  /** Something has hit a vehicle. */
  hit(q: Crash): void {
    if (!this.isOn || !this.fleet || !CARS[q.type] || q.type === VT.Cyclist) return; const like = looksOf(q.id), own = this.own!.list.find((o) => o.id === q.id), tint = own?.tint ?? this.tintOf(q.id); if (tint === null) return;
    let c = this.cases.get(like); if (!c) { const base = this.fleet.kindOf(q.type, like, tint); if (!this.models[base]) return; c = { like, type: q.type, tint, base, at: -1, wreck: whole(), queue: [], busy: false, fine: false, got: null, hurt: { grind: 0, drag: 0, steam: 0, rattle: 0, misfire: 0, flat: 0 }, seen: 0, steam: 0, short: null }; this.cases.set(like, c); }
    // into the coordinates of the model, and only as wide as the vehicle is
    const s = Math.sin(q.yaw), k = Math.cos(q.yaw), dx = q.px - q.x, dz = q.pz - q.z, D = DIMS[q.type]!, hw = D.width / 2, hl = D.length / 2, nx = k * q.nx - s * q.nz, nz = s * q.nx + k * q.nz, x = k * dx - s * dz, z = s * dx + k * dz, ends = Math.abs(nz) > 0.7, tx = -nz, tz = nx; let a = ends ? x + tx * q.lo : z + tz * q.lo, b = ends ? x + tx * q.hi : z + tz * q.hi; if (a > b) [a, b] = [b, a]; const most = ends ? hw : hl; a = clamp(a, -most, most); b = clamp(b, -most, most);
    // something straight that is met at an angle only gets hold of the corner
    const slope = ends ? Math.abs(nx) / Math.abs(nz) : Math.abs(nz) / Math.max(1e-3, Math.abs(nx)), reach = 2 * (0.17 / Math.max(0.03, slope) + 0.12); if (b - a > reach) { const side = ends ? -Math.sign(nx) || 1 : -Math.sign(nz) || 1; if (side > 0) a = b - reach; else b = a + reach; }
    const w = Math.max(0.14, (b - a) / 2), mid = (a + b) / 2; c.queue.push({ x: ends ? mid : x, z: ends ? z : mid, nx, nz, e: q.e, v: q.v, w, y: q.y, h: q.h, stiff: STIFF[q.type] ?? 1, seed: (this.seed = (this.seed * 16807) % 2147483647) / 2147483647 }); this.pump(c);
  }
  private tintOf(id: number): number | null { const v = this.vehicles!; for (let i = 0; i < v.count; i++) if (v.id[i] === id) return v.tint[i]!; return null; }
  /** Where a vehicle is right now: x, y, z, yaw and its speed over the ground. */
  private where(like: number): readonly [x: number, y: number, z: number, yaw: number, vx: number, vz: number] | null {
    for (const o of this.own!.list) if (looksOf(o.id) === like) return [o.x, o.y, o.z, o.yaw, o.vx, o.vz]; const v = this.vehicles!; for (let i = 0; i < v.count; i++) if (v.id[i] === like) return [v.x[i]!, v.y[i]!, v.z[i]!, v.yaw[i]!, -Math.sin(v.yaw[i]!) * v.speed[i]!, -Math.cos(v.yaw[i]!) * v.speed[i]!]; return null;
  }
  /** Asks for its new shape: the ordinary one first, which takes a moment nobody notices, and for whoever drives it the finest one right after. */
  private pump(c: Case, again = false): void {
    if (c.busy || (!c.queue.length && !again)) return; c.busy = true; const hits = c.queue.splice(0), fine = !hits.length && this.finely(c), id = this.models[c.base]!.v.id;
    this.shop.ask({ id, fine, wreck: c.wreck, hits }).then((r) => { c.busy = false; if (this.cases.get(c.like) !== c) return; this.shape(c, r, fine); this.pump(c, !fine && c.at >= 0 && this.finely(c)); }).catch((err: unknown) => { c.busy = false; console.warn('a vehicle stays whole:', err); });
  }
  private finely(c: Case): boolean { return !LEAN && this.mine !== null && looksOf(this.mine.id) === c.like; }
  /** The worker has answered. */
  private shape(c: Case, r: Dented, fine: boolean): void {
    c.wreck = r.wreck; if (!r.lods.length) { if (c.at < 0) this.cases.delete(c.like); return; } if (c.at < 0 && !this.seat(c)) { this.cases.delete(c.like); return; }
    const base = this.models[c.base]!.v, long = Math.max(1, base.length / 9), S = r.wreck.parts, model = this.moulds[c.at]!; c.got = r; c.fine = fine; this.obj.recast(model, r.lods, { lodDist: (fine ? [18, 28, 60] : [18, 55]).map((d) => d * long), maxDist: 520, shadow: 150 });
    const glows = (l: [number, number, number][], left: Part, right: Part): [number, number, number][] => l.filter(([x]) => !S[x < 0 ? left : right]); this.fleet.recast(this.kinds[c.at]!, c.base, { ...base, headlights: glows(base.headlights, 'lampFL', 'lampFR'), taillights: glows(base.taillights, 'lampRL', 'lampRR') }, r.lods[0]!.parts); this.fleet.broken.set(c.like, this.kinds[c.at]!);
    c.short = r.short[0] > 0.02 || r.short[1] > 0.02 ? [r.short[0], r.short[1]] : null; this.felt(c, r); const p = this.where(c.like); if (p) this.show(c, r, p);
  }
  /** A free place among the broken ones: that of somebody whom nobody has seen for the longest time, if there is no other. */
  private seat(c: Case): boolean {
    let k = this.used.indexOf(null); if (k < 0) { let best = 30; this.used.forEach((q, i) => { if (!q || q.busy || q.queue.length || (this.mine && looksOf(this.mine.id) === q.like)) return; const p = this.where(q.like), d = p ? Math.hypot(p[0] - this.at.x, p[2] - this.at.z) : 1e9; if (d > best) { best = d; k = i; } }); if (k < 0) return false; this.close(this.used[k]!); } this.used[k] = c; c.at = k; return true;
  }
  /** What one hears and feels of it from now on. */
  private felt(c: Case, r: Dented): void {
    const S = r.wreck.parts, h = c.hurt, front = r.short[0], hangs = (p: Part): boolean => S[p] === 1 || S[p] === 2, flats = (['tyreFL', 'tyreFR', 'tyreRL', 'tyreRR'] as const).filter((p) => S[p]).length, all = r.wreck.blows.reduce((n, b) => n + b.d, 0);
    h.drag = hangs('bumperF') ? 1 : hangs('bumperR') ? 0.8 : 0; h.flat = flats ? 0.55 + 0.15 * flats : 0; c.steam = r.quiet ? 0 : smooth(0.24, 0.5, front); h.steam = c.steam; h.misfire = r.quiet ? 0 : 0.85 * smooth(0.38, 0.62, front); h.grind = r.wreck.blows.some((b) => Math.abs(b.nx) > 0.7 && b.d > 0.15) ? 0.45 : 0; h.rattle = Math.min(1, 0.7 * all + (S.hood === 1 ? 0.25 : 0) + (S.trunk === 1 ? 0.2 : 0));
  }
  /** Parts and splinters fly, and what broke is heard. */
  private show(c: Case, r: Dented, [X, Y, Z, yaw, vx, vz]: readonly [number, number, number, number, number, number]): void {
    const s = Math.sin(yaw), k = Math.cos(yaw), at = (x: number, z: number): [number, number] => [X + k * x + s * z, Z - s * x + k * z], tint = this.colour(c), said = new Map<string, number>(); let glass = 0;
    for (const q of r.snaps) {
      const [x, z] = at(q.x, q.z), out = Math.hypot(q.x, q.z) || 1, [ox, oz] = [(k * q.x + s * q.z) / out, (-s * q.x + k * q.z) / out], n = 0.4 + 0.6 * q.hard, near = Math.hypot(x - this.at.x, z - this.at.z) < 60;
      if (near) this.spill(q, x, Y + q.y, z, vx * 0.6, vz * 0.6, ox, oz, n, tint, glass); if (q.kind === 'glass') glass++; const kind = q.gone ? (q.kind === 'metalpart' ? 'crunch' : q.kind === 'plasticpart' ? 'crack' : q.kind) : q.kind; if ((said.get(kind) ?? 0) < q.hard) said.set(kind, q.hard);
    }
    const mine = this.mine !== null && looksOf(this.mine.id) === c.like; for (const [kind, hard] of said) this.knocks.push({ kind: kind as Snap['kind'], hard, ...(mine ? {} : { x: X, z: Z }) });
    for (const q of r.pieces) this.fly(q, at(q.at[0], q.at[2]), Y + q.at[1], yaw, vx, vz, [q.at[0], q.at[2]], s, k, tint);
  }
  private spill(q: Snap, x: number, y: number, z: number, vx: number, vz: number, ox: number, oz: number, n: number, tint: number, before: number): void {
    const D = this.debris; if (q.kind === 'glass') { D.burst('glass', before ? 9 : 16, x, y, z, vx + ox * 1.2, vz + oz * 1.2, 1.5 * n); D.pour(x + ox * 0.25, y, z + oz * 0.25, Math.random() * 6.28); }
    else if (q.kind === 'lamp') { D.burst(q.part.startsWith('lampR') ? 'red' : 'clear', Math.round(4 + 5 * n), x, y, z, vx + ox * 2.2 * n, vz + oz * 2.2 * n, 2 * n); D.burst('plastic', 2, x, y, z, vx + ox * 2 * n, vz + oz * 2 * n, 1.8 * n); }
    else if (q.kind === 'crack' && q.part !== 'screen') D.burst('plastic', Math.round(3 + 5 * n), x, y - 0.1, z, vx + ox * 2 * n, vz + oz * 2 * n, 2 * n); else if (q.kind === 'plastic' || q.kind === 'plasticpart') D.burst('plastic', Math.round(2 + 5 * n), x, y, z, vx + ox * 1.6, vz + oz * 1.6, 1.8 * n); else if (q.kind === 'crunch' && q.part === 'panel' && q.hard > 0.2) D.burst('paint', Math.round(1 + 7 * q.hard), x, y, z, vx + ox * 1.6, vz + oz * 1.6, 1.8 * n, tint);
  }
  private fly(q: Dented['pieces'][number], [x, z]: [number, number], y: number, yaw: number, vx: number, vz: number, from: [number, number], s: number, c: number, tint: number): void {
    const what = LOOSE[q.part]; if (!what || !this.knocked) return; const [kg, metal] = what; let k = this.loose.indexOf(null); if (k < 0) return; const slot = this.bitSlots + k, f = this.obj.floats, u = this.obj.uints, o = slot * 16, model = this.bits[k]!, l = Math.hypot(...from) || 1, ox = (c * from[0] + s * from[1]) / l, oz = (-s * from[0] + c * from[1]) / l, v = Math.hypot(vx, vz), small = q.part.startsWith('mirror'), lid = q.part === 'hood' || q.part === 'trunk', up = small ? 1 : lid ? 2.4 : 0.9, away = (small ? 1.6 : lid ? 0.5 : 1.1) + 0.07 * v;
    this.obj.recast(model, [q.geo], { maxDist: 140, shadow: 40 }); f[o] = f[o + 4] = x; f[o + 1] = f[o + 5] = y; f[o + 2] = f[o + 6] = z; f[o + 3] = f[o + 7] = yaw; f[o + 8] = f[o + 9] = 1; f[o + 10] = f[o + 15] = 0; u[o + 11] = 0; u[o + 12] = tint; u[o + 13] = 0; f[o + 14] = 0.5; this.obj.setDynamic(model, slot, 1);
    const r = (): number => Math.random() - 0.5, spin = lid ? (q.part === 'hood' ? 3.2 : -3.2) : 0, body = this.knocked.fling(q.geo, slot, kg, metal, [vx * 0.75 + ox * away + r() * 0.5, up + 0.8 * Math.random(), vz * 0.75 + oz * away + r() * 0.5], [c * spin + r() * 3, r() * 3, -s * spin + r() * 3], () => { this.loose[k] = null; f[o + 1] = -100; this.obj.setDynamic(model, slot, 0); this.obj.recast(model, []); }); this.loose[k] = { slot, model, body, metal, hush: 0 };
  }
  /** Its paint as an instance has it. */
  private colour(c: Case): number { return this.fleet.palettes[c.base]![Math.min(63, Math.floor(c.tint * 64))]!; }

  /** What the visitor's vehicle suffers from, if anything. */
  hurt(o: Own): Hurt | null { return this.cases.get(looksOf(o.id))?.hurt ?? null; }
  harm(o: Own, to: Harm): void {
    const c = this.cases.get(looksOf(o.id)), S = c?.got?.wreck.parts; to.weak = to.pull = to.roll = to.lean = 0; to.front = to.rear = 1; if (!c?.got || !S) return; const fl = S.tyreFL ? 1 : 0, fr = S.tyreFR ? 1 : 0, rl = S.tyreRL ? 1 : 0, rr = S.tyreRR ? 1 : 0; to.weak = 0.4 * smooth(0.38, 0.65, c.got.short[0]) * (c.got.quiet ? 0.4 : 1); to.front = 1 - 0.17 * (fl + fr); to.rear = 1 - 0.17 * (rl + rr); to.roll = 0.022 * (fl + fr + rl + rr);
    let bent = 0; for (const b of c.got.wreck.blows) if (b.nz > 0.7) bent -= Math.sign(b.x) * smooth(0.25, 0.6, b.d) * smooth(0.25, 0.7, Math.abs(b.x)); to.pull = clamp(0.012 * (fl - fr) + 0.005 * (rl - rr) + 0.011 * bent, -0.03, 0.03); const w = DIMS[o.type]!.width * 0.8; to.lean = clamp((0.052 * (fr + rr - fl - rl)) / 2 / w, -0.04, 0.04);
  }
  /** Steam out of broken radiators, for the smoke of the city (app/serving.ts): returns how many there are now. */
  smoke(serving: Serving, data: Float32Array, n: number): number {
    for (const c of this.cases.values()) { if (!(c.steam > 0.05) || c.at < 0) continue; const p = this.where(c.like); if (!p) continue; const d = Math.hypot(p[0] - this.at.x, p[2] - this.at.z); if (d > 34) continue; const [X, Y, Z, yaw] = p, s = Math.sin(yaw), k = Math.cos(yaw), v = this.models[c.base]!.v, z = -v.length / 2 + 0.75 + (c.short?.[0] ?? 0), fade = Math.min(1, (34 - d) / 8);
      for (const [x, share] of [[-0.24, 1], [0.27, 0.85], [0.02, 0.7]] as const) n = serving.veil(data, n, [X + k * x + s * z, Y + 0.86, Z - s * x + k * z], (c.like * 0.377 + x * 1.7 + 9) % 1, c.steam * share, fade); }
    return n;
  }
  /** Every frame, before the fleet is written. */
  update(dt: number, cam: { x: number; z: number }): void {
    this.at.x = cam.x; this.at.z = cam.z; if (!this.isOn || !this.own) return; const own = this.own.list, mine = own.find((o) => o.mine && o.driven && o.type !== VT.Cyclist) ?? null; this.debris.update(dt);
    if (mine && mine !== this.mine) { this.mine = mine; const c = this.cases.get(looksOf(mine.id)); if (c && c.at >= 0 && !c.fine && !LEAN) this.pump(c, true); else { this.prepare(mine.type, mine.id, mine.tint, false); if (!LEAN) this.prepare(mine.type, mine.id, mine.tint, true); } } else if (!mine && this.mine && !own.includes(this.mine)) this.mine = null;
    for (const o of own) o.short = this.cases.size ? this.cases.get(looksOf(o.id))?.short ?? null : null;
    // what has come off is heard when it meets the road
    for (const q of this.loose) if (q) { const v = q.body.struck, quiet = q.hush > 0; q.body.struck = 0; if (v > 0) q.hush = 0.14; else q.hush -= dt; if (v > 0.9 && !quiet && this.knocks.length < 8) this.knocks.push({ kind: q.metal ? 'metalpart' : 'plasticpart', hard: clamp(v / 6, 0.08, 1) * (q.body.kg < 3 ? 0.5 : 1), x: q.body.x, z: q.body.z }); }
    if ((this.wait -= dt) > 0) return; this.wait = 0.25; const v = this.vehicles!; if (this.cases.size) { for (const c of this.cases.values()) c.seen += 0.25; for (let i = 0; i < v.count; i++) { const c = this.cases.get(looksOf(v.id[i]!)); if (c) c.seen = 0; } for (const c of [...this.cases.values()]) if (c.seen > FORGET && !c.busy) this.close(c); }
    if (this.mine?.driven && !this.warming) for (let i = 0; i < v.count; i++) if (CARS[v.type[i]!] && v.type[i] !== VT.Cyclist && Math.abs(v.x[i]! - cam.x) < NEAR && Math.abs(v.z[i]! - cam.z) < NEAR && this.prepare(v.type[i]!, v.id[i]!, v.tint[i]!, false)) break;
  }
  /** The whole body of a kind is taken apart before anything happens to it: that takes a tenth of a second, which nobody waits for in a crash. */
  private prepare(type: number, id: number, tint: number, fine: boolean): boolean { const m = this.models[this.fleet.kindOf(type, looksOf(id), tint)]; if (!m) return false; const key = `${m.v.id}|${fine}`; if (this.warm.has(key)) return false; this.warm.add(key); this.warming = true; this.shop.ask({ id: m.v.id, fine, wreck: whole(), hits: [] }).catch((err: unknown) => console.warn('no damage for this kind:', err)).finally(() => { this.warming = false; }); return true; }
  /** For checks: everything that is broken. */
  get list(): readonly { like: number; wreck: Wreck; hurt: Hurt; at: number }[] { return [...this.cases.values()]; }
}
