/**
 * Dogs on a lead. Everybody with PFLAG.Dog near the camera gets one, always the same one for the same person. A dog keeps to the side of the hand
 * that holds the lead, a little ahead or far ahead as its nature is, lags behind to sniff and trots to catch up. Where the way is narrow or somebody
 * comes along it falls in line with its person. It walks around legs, never through them. When its person stops it sees to the tree or the post they
 * stopped at, then sits down. Nothing here allocates once the posts are sorted.
 */
import { CURB_H } from '../shared/geo-ref.ts';
import type { StreetsFile } from '../shared/city-types.ts';
import { BEAST, DOES, DOG_MAX, type WildState } from './beasts.ts';
import type { Ctx } from './ctx.ts';
import type { Heaps } from './heaps.ts';
import { ACT, PFLAG, type PedState } from './types.ts';
import { Rand, clamp, hash2, wrap, yawOf } from './util.ts';
import { landAt } from '../shared/land.ts';
import { lowDown } from './spare.ts';

/** The builds of src/models/animals/dogs.ts, in the order of BEAST from Dog on: share of all dogs, size against the model, coats, from which speed they trot, top speed (m/s), and at size 1 half the length from chest to rump, half the width, and how far the nose reaches when it is down. */
const BREEDS = [
  { share: 0.34, size: [0.9, 1.04], coats: 5, trot: 1.75, top: 3.6, half: 0.27, wide: 0.12, nose: 0.4 }, { share: 0.22, size: [0.72, 0.95], coats: 3, trot: 1.35, top: 3.4, half: 0.24, wide: 0.12, nose: 0.45 },
  { share: 0.27, size: [0.54, 0.64], coats: 3, trot: 1.1, top: 2.9, half: 0.23, wide: 0.13, nose: 0.51 }, { share: 0.17, size: [0.57, 0.67], coats: 3, trot: 1.05, top: 2.5, half: 0.2, wide: 0.14, nose: 0.47 },
] as const;
/** What is worth a sniff, and how thick it is (m). */
const SCENT: Record<string, number> = { hydrant: 0.17, bin: 0.36, parking_meter: 0.07, bollard: 0.12, mailbox: 0.36, news_box: 0.32, bike_ring: 0.06, planter: 0.68, park_lamp: 0.1, stop_pole: 0.07, street_sign_pole: 0.06, traffic_post: 0.06, subway_pole: 0.08, signal_ped: 0.09, utility_box: 0.5 };
const RANGE = 85, D = DOES, NEAR = 8, CELL = 8, /** longest lead, hand to collar */ LEAD = 1.75, /** legs of somebody who walks */ LEGS = 0.2;
/** Half as wide as a dog, against walls (m). */
export const FLANK = 0.14;
const MODE = { Heel: 0, Go: 1, Sniff: 2, Rest: 3, /** it has to go: on the way to the place, and at it */ Need: 4, Squat: 5 } as const, /** ways past an obstacle, first on the side of its person */ AROUND = [0.7, 1.3, -0.7, -1.3];

/** Trees, posts and hydrants, sorted into a grid. */
class Posts {
  private readonly x: Float32Array; private readonly z: Float32Array; private readonly r: Float32Array; private readonly first: Uint32Array; private readonly x0: number; private readonly z0: number; private readonly w: number; private readonly h: number;
  constructor(list: [number, number, number][]) {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of list) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } if (!list.length) x0 = z0 = x1 = z1 = 0;
    this.x0 = x0; this.z0 = z0; this.w = Math.floor((x1 - x0) / CELL) + 1; this.h = Math.floor((z1 - z0) / CELL) + 1; const cell = (p: [number, number, number]): number => Math.floor((p[1] - z0) / CELL) * this.w + Math.floor((p[0] - x0) / CELL), l = list.map((p) => ({ p, c: cell(p) })).sort((a, b) => a.c - b.c);
    this.x = Float32Array.from(l, (q) => q.p[0]); this.z = Float32Array.from(l, (q) => q.p[1]); this.r = Float32Array.from(l, (q) => q.p[2]); this.first = new Uint32Array(this.w * this.h + 1); for (const q of l) this.first[q.c + 1]!++; for (let i = 0; i < this.w * this.h; i++) this.first[i + 1] = this.first[i + 1]! + this.first[i]!;
  }
  /** The nearest one within `d` of a place, but not number `not`; writes x, z, radius. */
  near(x: number, z: number, d: number, not: number, out: Float32Array): number {
    const i0 = Math.max(0, Math.floor((x - d - this.x0) / CELL)), i1 = Math.min(this.w - 1, Math.floor((x + d - this.x0) / CELL)), j1 = Math.min(this.h - 1, Math.floor((z + d - this.z0) / CELL)); let best = d, at = -1;
    for (let j = Math.max(0, Math.floor((z - d - this.z0) / CELL)); j <= j1; j++) for (let i = i0; i <= i1; i++) for (let k = this.first[j * this.w + i]!, e = this.first[j * this.w + i + 1]!; k < e; k++) { if (k === not) continue; const dx = this.x[k]! - x, dz = this.z[k]! - z, q = Math.sqrt(dx * dx + dz * dz) - this.r[k]!; if (q < best) { best = q; at = k; } }
    if (at >= 0) { out[0] = this.x[at]!; out[1] = this.z[at]!; out[2] = this.r[at]!; } return at;
  }
}

export class Dogs {
  heaps: Heaps | null = null; /** seconds until it has to go */ private readonly need = new Float32Array(DOG_MAX).fill(Infinity);
  private readonly rnd: Rand; private readonly posts: Posts; private frame = 0; private next = 1;
  private readonly owner = new Uint32Array(DOG_MAX); private readonly seen = new Uint32Array(DOG_MAX); private readonly mode = new Uint8Array(DOG_MAX); private readonly v = new Float32Array(DOG_MAX); private readonly wait = new Float32Array(DOG_MAX); /** until it wants to sniff on the way */ private readonly itch = new Float32Array(DOG_MAX);
  /** its place beside its person */ private readonly lat = new Float32Array(DOG_MAX); private readonly far = new Float32Array(DOG_MAX); /** 1: in line with its person, because the side is taken */ private readonly tuck = new Float32Array(DOG_MAX); private readonly tight = new Uint8Array(DOG_MAX);
  /** where it is going: place, and what it is after; while it rests, where its person stood */ private readonly tx = new Float32Array(DOG_MAX); private readonly tz = new Float32Array(DOG_MAX); private readonly px = new Float32Array(DOG_MAX); private readonly pz = new Float32Array(DOG_MAX); private readonly post = new Int32Array(DOG_MAX).fill(-1); private readonly moving = new Uint8Array(DOG_MAX); /** for how long it has not come on, though it wants to */ private readonly stuck = new Float32Array(DOG_MAX); /** rests so far */ private readonly turns = new Uint8Array(DOG_MAX);
  /** people close by */ private readonly folk = new Int16Array(DOG_MAX * NEAR); private readonly many = new Uint8Array(DOG_MAX); private readonly out = new Float32Array(3);

  /** `at`: the first slot for dogs; `free`: may something small stand there? */
  constructor(city: StreetsFile, private readonly c: Ctx, private readonly s: WildState, private readonly at: number, private readonly walls: (x: number, z: number) => boolean, private readonly things: (x: number, z: number) => boolean, girth: ArrayLike<number>, seed: number) {
    this.rnd = new Rand(seed ^ 0xd06); const l: [number, number, number][] = []; city.trees.forEach(([x, z], i) => l.push([x, z, girth[i]!])); for (const [x, z] of city.lamps) l.push([x, z, 0.12]); for (const [x, z] of city.signals) l.push([x, z, 0.14]); for (const [x, z, r, foot] of city.pillars ?? []) if (foot < 1) l.push([x, z, r]); for (const [id, x, z] of city.furniture) { const r = SCENT[id]; if (r) l.push([x, z, r]); } this.posts = new Posts(l);
  }
  /** Is a wall nearer than a dog's flank? Known once the walls are sorted. */ close: (x: number, z: number) => boolean = () => false;
  private free(x: number, z: number): boolean { return !this.walls(x, z) && !this.things(x, z) && !this.close(x, z); }

  update(p: PedState, dt: number): void {
    const s = this.s, c = this.c; this.frame++;
    for (let j = 0; j < p.count; j++) {
      if (!(p.flags[j]! & PFLAG.Dog)) continue; const dx = p.x[j]! - c.x, dz = p.z[j]! - c.z; if (dx * dx + dz * dz > RANGE * RANGE) continue;
      const id = p.id[j]!; let d = -1, gap = -1; for (let q = 0; q < DOG_MAX; q++) if (s.kind[this.at + q] === BEAST.None) { if (gap < 0) gap = q; } else if (this.owner[q] === id) { d = q; break; }
      if (d < 0) { if (gap < 0) continue; d = gap; this.arrive(d, j, p); } this.seen[d] = this.frame; this.lead(d, j, p, dt);
    }
    for (let d = 0; d < DOG_MAX; d++) if (s.kind[this.at + d] !== BEAST.None && this.seen[d] !== this.frame) { s.kind[this.at + d] = BEAST.None; s.lead[this.at + d] = -1; }
  }

  private arrive(d: number, j: number, p: PedState): void {
    const s = this.s, i = this.at + d, id = p.id[j]!; let r = hash2(id, 11), b = 0; while (b < BREEDS.length - 1 && r > BREEDS[b]!.share) r -= BREEDS[b++]!.share; const B = BREEDS[b]!, own = hash2(id, 31);
    this.owner[d] = id; s.kind[i] = BEAST.Dog + b; s.id[i] = (this.next++ + 0x100000) >>> 0; s.coat[i] = Math.floor(hash2(id, 5) * B.coats * 0.9999); s.size[i] = B.size[0] + (B.size[1] - B.size[0]) * hash2(id, 17); s.pitch[i] = s.roll[i] = 0; s.on[i] = 0; s.age[i] = this.rnd.next() * 6; s.dist[i] = this.rnd.next() * 5;
    // most keep level with their person or a little ahead, a quarter pulls, some trail behind
    this.lat[d] = 0.44 + B.wide * s.size[i]! + 0.16 * hash2(id, 23); this.far[d] = own < 0.2 ? -0.15 + own : own < 0.75 ? 0.35 + (own - 0.2) * 0.9 : 0.95 + (own - 0.75) * 1.4; this.tuck[d] = 0; this.tight[d] = 0; this.itch[d] = this.rnd.range(3, 16); this.wait[d] = 0; this.post[d] = -1; this.many[d] = 0; this.stuck[d] = 0;
    this.need[d] = this.heaps?.need(id) ?? Infinity; const walks = p.speed[j]! > 0.3; this.mode[d] = walks ? MODE.Heel : MODE.Rest; this.v[d] = p.speed[j]!; this.px[d] = p.x[j]!; this.pz[d] = p.z[j]!; s.does[i] = walks ? D.Walk : this.rnd.next() < 0.6 ? D.Sit : D.Stand; if (!walks) this.wait[d] = this.rnd.range(2, 9); s.hold[i] = this.hand(p, j);
    const yaw = p.yaw[j]!, fx = -Math.sin(yaw), fz = -Math.cos(yaw), h = s.hold[i]!; s.yaw[i] = walks ? yaw : wrap(yaw + this.rnd.range(-0.7, 0.7)); let x = 0, z = 0; for (let k = 0; k < 4; k++) { const u = [this.lat[d]! * h, 0.05, 0.05, -this.lat[d]! * h][k]!, w = [walks ? this.far[d]! : 0.3, 0.95, -0.95, 0.3][k]!; x = p.x[j]! - fz * u + fx * w; z = p.z[j]! + fx * u + fz * w; if (this.free(x, z)) break; } s.x[i] = this.tx[d] = x; s.z[i] = this.tz[d] = z; s.y[i] = this.c.road.at(x, z) ? 0 : CURB_H + landAt(x, z);
  }
  /** The free hand: the right one, unless it holds an umbrella, a phone, a cigarette or a glass. */
  private hand(p: PedState, j: number): 1 | -1 { const a = p.action[j]!; return p.flags[j]! & PFLAG.Umbrella || a === ACT.Phone || a === ACT.Smoke || a === ACT.Drink ? -1 : 1; }

  /** One dog, one frame. Places are written as `u` metres to the right of its person and `w` metres ahead of them. */
  private lead(d: number, j: number, p: PedState, dt: number): void {
    const s = this.s, c = this.c, i = this.at + d, B = BREEDS[s.kind[i]! - BEAST.Dog]!, size = s.size[i]!, half = B.half * size, wide = B.wide * size, X = p.x[j]!, Z = p.z[j]!, v0 = p.speed[j]!, yaw = p.yaw[j]!, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx;
    s.lead[i] = j; s.ox[i] = X; s.oz[i] = Z; s.age[i] = s.age[i]! + dt; const h = (s.hold[i] = this.hand(p, j)); if ((this.frame + d) % 4 === 0) this.look(d, j, p);
    let ex = s.x[i]! - X, ez = s.z[i]! - Z; if (ex * ex + ez * ez > 36) { s.x[i] = X + rx * h * 0.55; s.z[i] = Z + rz * h * 0.55; ex = s.x[i]! - X; ez = s.z[i]! - Z; } const u = ex * rx + ez * rz, w = ex * fx + ez * fz, away = Math.sqrt(ex * ex + ez * ez), walks = v0 > (this.mode[d]! >= MODE.Need ? (this.wait[d]! > 12 ? 9 : 0.5) : this.mode[d] === MODE.Rest || this.mode[d] === MODE.Heel ? 0.28 : 0.4), sits = p.action[j] === ACT.Sit || lowDown(p.action[j]!);
    let gx = 0, gz = 0, Vx = 0, Vz = 0, facing = NaN; const m = this.mode[d]!;
    if (walks) {
      if (m === MODE.Rest) this.mode[d] = MODE.Heel; else if (m !== MODE.Heel && ((this.wait[d] = this.wait[d]! - dt) < 0 || w < -1.05 || away > 1.45)) { this.mode[d] = MODE.Heel; this.itch[d] = this.rnd.range(9, 28); }
      if (this.mode[d] === MODE.Heel) {
        const side = this.lat[d]! * h, tight = this.tight[d]! ? 1 : 0, t = (this.tuck[d] = this.tuck[d]! + clamp(tight - this.tuck[d]!, -0.7 * dt, 2.2 * dt)), sway = c.clock * 0.31 + d * 1.7, near = 0.62 + half, line = w > -0.2 ? near + 0.12 * v0 : -near;
        const U = side * (1 + 0.14 * Math.sin(sway * 1.9)) * (1 - t) + 0.08 * h * t, W = (this.far[d]! + 0.2 * Math.sin(sway)) * (1 - t) + line * t; gx = X + rx * U + fx * W; gz = Z + rz * U + fz * W; Vx = fx * v0; Vz = fz * v0; facing = yaw;
        if ((this.need[d] = this.need[d]! - dt) < 0 && !tight) { // right here, please
          const side = this.heaps!.stop(this.owner[d]!, j, X, Z, fx, fz, h, this.out); this.need[d] = side ? Infinity : 2.5; if (side) { this.mode[d] = MODE.Need; this.wait[d] = 14; this.tx[d] = this.out[0]!; this.tz[d] = this.out[1]!; this.px[d] = X + fx * 40; this.pz[d] = Z + fz * 40; }
        } else if (!tight && (this.itch[d] = this.itch[d]! - dt) < 0) { this.itch[d] = this.rnd.range(9, 28); this.scent(d, i, s.x[i]! + fx * 0.8, s.z[i]! + fz * 0.8, 0.85, X, Z, rx * h, rz * h, false); this.wait[d] = this.rnd.range(1.6, 3.2); }
      }
    } else if (m === MODE.Need) { if ((this.wait[d] = this.wait[d]! - dt) < 5) { this.settle(d, h, u, w, X, Z, rx, rz, fx, fz, sits); this.heaps!.walkOn(this.owner[d]!, j, 1); } } // (somebody was in the way)
    else if (m === MODE.Squat) {
      const was = this.wait[d]!; this.wait[d] = was - dt; if (was > 2.2 && was - dt <= 2.2) { const a = s.yaw[i]!, q = half * 1.06 + 0.01; this.heaps!.drop(s.x[i]! + Math.sin(a) * q, s.z[i]! + Math.cos(a) * q, a, size); }
      if (this.wait[d]! < 0) { const a = s.yaw[i]!; this.mode[d] = MODE.Rest; this.wait[d] = 9; this.px[d] = X; this.pz[d] = Z; this.tx[d] = s.x[i]! - Math.sin(a) * 0.5; this.tz[d] = s.z[i]! - Math.cos(a) * 0.5; this.heaps!.walkOn(this.owner[d]!, j, 1.4 + 1.2 * this.rnd.next()); }
    } else if (m === MODE.Heel) { // they stopped: at a tree, more often than not
      if (sits || this.rnd.next() > 0.85 || !this.scent(d, i, X, Z, 1.75, X, Z, rx * h, rz * h, true)) this.settle(d, h, u, w, X, Z, rx, rz, fx, fz, sits); else this.wait[d] = 6;
    } else if (m === MODE.Rest && (X - this.px[d]!) ** 2 + (Z - this.pz[d]!) ** 2 > 0.16) this.settle(d, h, u, w, X, Z, rx, rz, fx, fz, sits); // they have moved up a little
    else if (m === MODE.Rest && (this.wait[d] = this.wait[d]! - dt) < 0) {
      const r = this.rnd.next(); if (sits || r > 0.45 || !this.scent(d, i, X, Z, 1.75, X, Z, rx * h, rz * h, true)) this.settle(d, h, u, w, X, Z, rx, rz, fx, fz, sits); else this.wait[d] = 6;
    }
    const now = this.mode[d]!;
    if (now === MODE.Go || now === MODE.Sniff) { gx = this.tx[d]!; gz = this.tz[d]!; facing = yawOf(this.px[d]! - s.x[i]!, this.pz[d]! - s.z[i]!); if (now === MODE.Sniff && (this.wait[d] = this.wait[d]! - dt) < 0 && !walks) this.settle(d, h, u, w, X, Z, rx, rz, fx, fz, sits); else if (now === MODE.Go && !walks && (this.wait[d] = this.wait[d]! - dt) < 0) this.settle(d, h, u, w, X, Z, rx, rz, fx, fz, sits); }
    if (now >= MODE.Need && this.mode[d]! >= MODE.Need) { gx = this.tx[d]!; gz = this.tz[d]!; facing = yawOf(this.px[d]! - s.x[i]!, this.pz[d]! - s.z[i]!); }
    if (this.mode[d] === MODE.Rest) { gx = this.tx[d]!; gz = this.tz[d]!; facing = NaN; }

    // around the legs, not through them
    const gu = (gx - X) * rx + (gz - Z) * rz, gw = (gx - X) * fx + (gz - Z) * fz, du = gu - u, dw = gw - w, l2 = du * du + dw * dw, keep = LEGS + 0.12 + wide;
    if (l2 > 0.04) { const k = clamp(-(u * du + w * dw) / l2, 0, 1), cu = u + du * k, cw = w + dw * k; if (cu * cu + cw * cw < keep * keep && k > 0.02 && k < 0.98) { const a = Math.atan2(u, w), e = a + clamp(wrap(Math.atan2(gu, gw) - a), -0.8, 0.8), R = clamp(away, keep + 0.2, 1.25), U = Math.sin(e) * R, W = Math.cos(e) * R; gx = X + rx * U + fx * W; gz = Z + rz * U + fz * W; } }

    // legs: it can only go where its nose points
    let x = s.x[i]!, z = s.z[i]!; const dx = gx - x, dz = gz - z, gap = Math.sqrt(dx * dx + dz * dz), slack = Vx || Vz ? 0 : this.moving[d]! ? 0.05 : 0.3; let Dx = Vx, Dz = Vz; if (gap > slack) { const k = Vx || Vz ? 2.3 : Math.min(2.4, 0.95 / gap); Dx += dx * k; Dz += dz * k; } this.moving[d] = gap > slack ? 1 : 0;
    let want = Math.sqrt(Dx * Dx + Dz * Dz); if (want > 0.1) {
      const ux = Dx / want, uz = Dz / want, reach = Math.min(0.3 + half, now === MODE.Heel ? 9 : gap); if (!this.free(x + ux * reach, z + uz * reach)) { const to = ux * (Z - z) - uz * (X - x) > 0 ? 1 : -1; for (let k = 0; k < 4; k++) { const e = AROUND[k]! * to, ce = Math.cos(e), se = Math.sin(e), ax = ux * ce - uz * se, az = ux * se + uz * ce; if (this.free(x + ax * reach, z + az * reach)) { Dx = ax * want; Dz = az * want; break; } } } }
     if (walks && now === MODE.Heel && w > 0.3 && Dx * fx + Dz * fz < 0.15 && gap < 1.4) want = 0; const cap = Math.min(B.top, 1.1 + v0 + away); if (want > cap) want = cap; let y = s.yaw[i]!, turn = 0; const go = want > 0.1;
    if (go || !Number.isNaN(facing)) { const e = wrap((go ? yawOf(Dx, Dz) : facing) - y), q = (size > 0.75 ? 4.2 : 5.5) * dt * (go ? 1 : 0.55); if (go || Math.abs(e) > 0.22 || this.moving[d]) { turn = clamp(e, -q, q); y = wrap(y + turn); } if (go) want *= Math.max(0.12, Math.cos(clamp(e, -1.45, 1.45))); }
    const v = (this.v[d] = this.v[d]! + ((go ? want : 0) - this.v[d]!) * Math.min(1, dt * 7)), step = v > 0.04 ? v * dt : 0; let went = 0; s.yaw[i] = y;
    if (step) { const nx = x - Math.sin(y) * step, nz = z - Math.cos(y) * step; if (!this.walls(nx, nz) && (!this.close(nx, nz) || this.close(x, z)) && (away > LEAD || !this.things(nx, nz) || this.things(x, z))) { x = nx; z = nz; went = step; } }
    if (!go || went > 0.12 * dt) this.stuck[d] = Math.max(0, this.stuck[d]! - dt * 2); else if ((this.stuck[d] = this.stuck[d]! + dt) > 0.5 && this.mode[d] !== MODE.Heel) { this.stuck[d] = 0; this.mode[d] = MODE.Rest; this.tx[d] = x; this.tz[d] = z; this.px[d] = X; this.pz[d] = Z; this.moving[d] = 0; }

    // nobody is walked through, and nobody's lead is longer than it is
    const ax = x, az = z, fy = -Math.sin(y), gy = -Math.cos(y); this.out[0] = x; this.out[1] = z; for (let e = 1; e >= -1; e -= 2) { this.apart(X, Z, fx * v0 * 0.16, fz * v0 * 0.16, fy * half * e, gy * half * e, LEGS + wide); for (let k = 0; k < this.many[d]!; k++) { const q = this.folk[d * NEAR + k]!; if (q < p.count && q !== j) { const a = p.yaw[q]!, r = p.speed[q]! * 0.16; this.apart(p.x[q]!, p.z[q]!, -Math.sin(a) * r, -Math.cos(a) * r, fy * half * e, gy * half * e, LEGS + wide - 0.03); } } if (c.playerOn) this.apart(c.px, c.pz, 0, 0, fy * half * e, gy * half * e, LEGS + wide + 0.05); }
    const kx = this.out[0]! - ax, kz = this.out[1]! - az, kl = Math.sqrt(kx * kx + kz * kz), kk = kl > 0 ? Math.min(1, (3.2 * dt) / kl) : 0; if (kk && !this.walls(ax + kx * kk, az + kz * kk) && (!this.close(ax + kx * kk, az + kz * kk) || this.close(ax, az))) { x = ax + kx * kk; z = az + kz * kk; }
    const hx = x - X, hz = z - Z, hd = Math.sqrt(hx * hx + hz * hz); if (hd > LEAD) { const k = Math.min(1, ((v0 + 2.5) * dt) / (hd - LEAD)); x -= (hx / hd) * (hd - LEAD) * k; z -= (hz / hd) * (hd - LEAD) * k; }
    s.x[i] = x; s.z[i] = z; s.dist[i] = s.dist[i]! + Math.max(went, Math.abs(turn) * half * 0.9, Math.min(kl, 3.2 * dt) * 0.7); const G = c.road.at(x, z) ? 0 : CURB_H + landAt(x, z), rise = (0.3 + 0.7 * v) * dt; s.y[i] = s.y[i]! + clamp(G - s.y[i]!, -rise, rise);

    // what that looks like
    const arrived = !this.moving[d] && v < 0.12, turning = Math.abs(turn) > 0.35 * dt;
    if (this.mode[d] === MODE.Go && arrived && !turning) { this.mode[d] = MODE.Sniff; this.wait[d] = walks ? this.rnd.range(0.8, 2) : this.rnd.range(3, 8); }
    if (this.mode[d] === MODE.Need && arrived && !turning) { this.mode[d] = MODE.Squat; this.wait[d] = this.rnd.range(6, 9); }
    if (this.mode[d] === MODE.Squat && v < 0.12) this.act(i, D.Squat); else if (went && v > B.trot * (0.7 + 0.3 * size) - (s.does[i] === D.Run ? 0.32 : 0)) this.act(i, D.Run); else if (went > 0.1 * dt || turning || kl > 0.4 * dt) this.act(i, D.Walk); else if (this.mode[d] === MODE.Sniff) this.act(i, D.Feed); else if (s.does[i] === D.Walk || s.does[i] === D.Run || (s.does[i] === D.Feed && this.mode[d] !== MODE.Rest) || s.does[i] === D.Squat) this.act(i, D.Stand); else if (this.mode[d] === MODE.Rest && s.does[i] !== D.Sit && s.age[i]! > this.lat[d]! * 2.4) this.act(i, (this.owner[d]! + this.turns[d]!) % 6 === 0 ? D.Stand : D.Sit);
  }
  private act(i: number, does: number): void { const s = this.s; if (s.does[i] !== does) { s.does[i] = does; s.age[i] = does === D.Sit ? this.rnd.next() * 3 : 0; } }

  /** Push the point `o` out of a pair of legs that stand at x, z and step `s` forward and back. */
  private apart(x: number, z: number, sx: number, sz: number, bx: number, bz: number, r: number): void {
    const o = this.out, px = o[0]! + bx - x, pz = o[1]! + bz - z, l = sx * sx + sz * sz, k = l > 0 ? clamp((px * sx + pz * sz) / l, -1, 1) : 0; let dx = px - sx * k, dz = pz - sz * k; const q = Math.sqrt(dx * dx + dz * dz); if (q >= r) return; if (q < 1e-3) { dx = -bz; dz = bx; const e = Math.sqrt(dx * dx + dz * dz) || 1; dx /= e; dz /= e; } else { dx /= q; dz /= q; } o[0] = o[0]! + dx * (r - q); o[1] = o[1]! + dz * (r - q);
  }

  /** Who is about, and is there room at the side? */
  private look(d: number, j: number, p: PedState): void {
    const X = p.x[j]!, Z = p.z[j]!, at = d * NEAR; let n = 0; for (let k = 0; k < p.count && n < NEAR; k++) { const dx = p.x[k]! - X, dz = p.z[k]! - Z; if (dx < 5 && dx > -5 && dz < 5 && dz > -5 && k !== j) this.folk[at + n++] = k; } this.many[d] = n;
    const i = this.at + d, yaw = p.yaw[j]!, fx = -Math.sin(yaw), fz = -Math.cos(yaw), v = p.speed[j]!, u = this.lat[d]! * this.s.hold[i]!, w = this.far[d]!, gx = X - fz * u + fx * w, gz = Z + fx * u + fz * w; let tight = 0;
    for (let q = 0; q < 3 && !tight; q++) { const t = 0.45 * q * v; if (!this.free(gx + fx * t, gz + fz * t)) tight = 1; }
    for (let k = 0; k < n && !tight; k++) { const q = this.folk[at + k]!, a = p.yaw[q]!, vx = -Math.sin(a) * p.speed[q]! - fx * v, vz = -Math.cos(a) * p.speed[q]! - fz * v, dx = p.x[q]! - gx, dz = p.z[q]! - gz, l = vx * vx + vz * vz, t = l > 0.01 ? clamp(-(dx * vx + dz * vz) / l, 0, 1.7) : 0, mx = dx + vx * t, mz = dz + vz * t; if (mx * mx + mz * mz < 0.3) tight = 1; }
    if (this.c.playerOn) { const dx = this.c.px - gx, dz = this.c.pz - gz, t = v > 0.1 ? clamp((dx * fx + dz * fz) / v, 0, 1.7) : 0, mx = dx - fx * v * t, mz = dz - fz * v * t; if (mx * mx + mz * mz < 0.4) tight = 1; } this.tight[d] = tight;
  }

  /** Something to sniff at within `r` of a place, that the lead reaches to without crossing its person. True if it goes there. */
  private scent(d: number, i: number, x: number, z: number, r: number, X: number, Z: number, sx: number, sz: number, near: boolean): boolean {
    const o = this.out, k = this.posts.near(x, z, r, near ? this.post[d]! : -1, o), s = this.s, B = BREEDS[s.kind[i]! - BEAST.Dog]!; if (k < 0) { if (near) return false; this.post[d] = -1; this.px[d] = s.x[i]! - Math.sin(s.yaw[i]!) * 0.6; this.pz[d] = s.z[i]! - Math.cos(s.yaw[i]!) * 0.6; this.tx[d] = s.x[i]! - Math.sin(s.yaw[i]!) * 0.15; this.tz[d] = s.z[i]! - Math.cos(s.yaw[i]!) * 0.15; this.mode[d] = MODE.Go; return true; }
    // from the side on which the dog is, or its person
    const px = o[0]!, pz = o[1]!, stop = o[2]! + B.nose * s.size[i]! + 0.02; for (let q = 0; q < 6; q++) { const bx = q < 1 ? s.x[i]! : X + sx * 0.6 * (q - 1), bz = q < 1 ? s.z[i]! : Z + sz * 0.6 * (q - 1), dx = bx - px, dz = bz - pz, l = Math.sqrt(dx * dx + dz * dz); if (l < 0.05) continue; const tx = px + (dx / l) * stop, tz = pz + (dz / l) * stop, ex = tx - X, ez = tz - Z, e = Math.sqrt(ex * ex + ez * ez); if (e > 1.6 || e < 0.42 || (ex * sx + ez * sz) / e < -0.45 || !this.free(tx, tz)) continue; this.post[d] = k; this.px[d] = px; this.pz[d] = pz; this.tx[d] = tx; this.tz[d] = tz; this.mode[d] = MODE.Go; return true; } return false;
  }
  /** Stay where it is, if that is a good place beside its person, else go to one; a dog under a bench or in front of somebody's feet is in the way. */
  private settle(d: number, h: number, u: number, w: number, X: number, Z: number, rx: number, rz: number, fx: number, fz: number, sits: boolean): void {
    this.mode[d] = MODE.Rest; this.wait[d] = this.rnd.range(5, 14); this.turns[d] = this.turns[d]! + 1; this.px[d] = X; this.pz[d] = Z; const i = this.at + d, l = Math.sqrt(u * u + w * w), a = Math.atan2(u * h, w); if (l > 0.5 && l < 1.3 && a > -0.45 && a < (sits ? 1.3 : 2.1) && this.free(this.s.x[i]!, this.s.z[i]!)) { this.tx[d] = this.s.x[i]!; this.tz[d] = this.s.z[i]!; return; }
    for (let k = 0; k < 6; k++) { const e = [0.75, 0.25, 1.2, 1.7, -0.3, -0.9][k]! + this.rnd.range(-0.15, 0.15), r = sits ? 0.85 : 0.68, U = Math.sin(e) * r * h, W = Math.cos(e) * r; const x = X + rx * U + fx * W, z = Z + rz * U + fz * W; this.tx[d] = x; this.tz[d] = z; if (this.free(x, z)) return; }
  }
}
