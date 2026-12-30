/**
 * Well-known places to eat (shared/eateries.ts): the line, which begins at the counter and at the usual hours reaches out through the door and along the wall; whoever is served takes the plate to
 * a stool, a table or a ledge, eats, and goes, or walks on with it. Behind the counter somebody takes orders, others are at the ovens. Only for the one or two places that are near.
 */
import { DISH, EATERIES, type Eatery, fullness, isOpen, type Post, within, type XZ } from '../shared/eateries.ts';
import { BITE } from '../shared/stands.ts';
import type { Ctx } from './ctx.ts';
import { KERB_Y, PASS, type Peds } from './peds.ts';
import { ACT, WHO } from './types.ts';
import { Rand, clamp01, hash2, hypot, still } from './util.ts';

/** People at once, from how far one sees them, from where on they go their own way; metres from one to the next in line, and what stays free in the door. */
const MAX = 72, SEEN = 88, AWAY = 118, GAP = 0.74, SILL = 0.62;
/** What a guest does: nothing (or walks on with the food); comes from the street, up to the place in line, stands there, orders, waits a step aside for the food, takes it to a seat, eats, goes. */
export const DINER = { Free: 0, Come: 1, Up: 2, Line: 3, Order: 4, Seat: 5, Eat: 6, Out: 7 } as const;
/** Seconds of an order: both speak, the card, the plate is on the counter, and in the hand of the guest. */ export const ORDER = { pay: 3.6, plate: 7.4, take: 8.6, done: 9.6 } as const;
/** Food in the hand: DISH, and how much of it is left. */
export interface Diner { state: number; id: number; at: number; place: number; t: number; there: boolean; /** Place in line, or seat. */ spot: number; dish: number; bites: number; /** Seconds until the next bite. */ rest: number; party: number; path: XZ[]; leg: number; every: number; /** Seconds until the food comes to the table. */ due: number }
export interface Bistro { readonly n: number; readonly e: Eatery; /** Places in line from the counter on, and which is the first one outside. */ readonly spots: XZ[]; readonly mouth: number; readonly wait: number[]; readonly crew: { id: number; at: number; act: number; /** Waiters: where to now, how long they still stand there (below 0: on the way). */ stop: number; t: number }[]; on: boolean; next: number; /** Seconds in the order at the counter, -1 without one. */ t: number; pace: number; want: number; /** The town was full of people when the tables were to be filled: so many more tries. */ more: number; /** The city stands still, and the visitor has been out of sight of it since: its guests are there when they come. */ ripe: boolean }

/** Places every GAP metres along the line, none in the door. */
function places(e: Eatery): { spots: XZ[]; mouth: number } {
  const spots: XZ[] = [], l = e.line; let mouth = -1, left = 0; for (let i = 0; i + 1 < l.length; i++) { const [x0, z0] = l[i]!, [x1, z1] = l[i + 1]!, d = hypot(x1 - x0, z1 - z0); let q = left; for (; q <= d; q += GAP) { const x = x0 + ((x1 - x0) * q) / d, z = z0 + ((z1 - z0) * q) / d, out = (x - e.door.at[0]) * e.door.out[0] + (z - e.door.at[1]) * e.door.out[1]; if (Math.abs(out) < SILL && hypot(x - e.door.at[0], z - e.door.at[1]) < 1.3) continue; if (out > 0 && mouth < 0) mouth = spots.length; spots.push([x, z]); } left = q - d; } return { spots, mouth: mouth < 0 ? spots.length : mouth };
}

export class Eateries {
  readonly list: Bistro[]; readonly guests: Diner[] = Array.from({ length: MAX }, () => ({ state: 0, id: 0, at: -1, place: 0, t: 0, there: false, spot: 0, dish: 0, bites: 0, rest: 0, party: 0, path: [], leg: 0, every: 0, due: 0 })); private readonly rnd: Rand; private parties = 0;
  constructor(private readonly folk: Peds, private readonly ctx: Ctx, seed: number, all: readonly Eatery[] = EATERIES) {
    this.rnd = new Rand(seed ^ 0x6f1d); this.list = all.map((e, n): Bistro => ({ n, e, ...places(e), wait: [], crew: e.crew.map((_, k) => ({ id: 0x38000000 + n * 16 + k, at: -1, act: 0, stop: 0, t: 3 + k })), on: false, next: 0, t: -1, pace: 0.9 + 0.25 * hash2(n, 3), want: 0, more: 0, ripe: false }));
  }

  // ------------------------------------------------------------------------------------------------ where and how many

  private near(q: Bistro): number { return hypot(q.e.x - this.ctx.x, q.e.z - this.ctx.z); }
  /** How high somebody stands at x, z over the sidewalk: up the steps before the door. */
  private high(e: Eatery, x: number, z: number): number { const { at, out, steps } = e.door, dx = x - at[0], dz = z - at[1], d = dx * out[0] + dz * out[1], side = Math.abs(dx * out[1] - dz * out[0]); return (e.floor - KERB_Y) * (d < 0 && (side < 0.7 || within(e, x, z)) ? 1 : side < 1.25 ? clamp01((steps - d) / Math.max(0.1, steps - 0.15)) : 0); }
  private step(q: Bistro, i: number): void { if (q.e.up) this.folk.floor(i, q.e.up(this.folk.x[i]!, this.folk.z[i]!)); else if (q.e.floor > KERB_Y) this.folk.floor(i, this.high(q.e, this.folk.x[i]!, this.folk.z[i]!)); }
  /** How many want to stand in line now: rain and frost thin it out, and the numbers waver. */
  private wanted(q: Bistro): number { const c = this.ctx, bad = (1 - 0.65 * c.rain) * (1 - 0.35 * c.snow) * (0.45 + 0.55 * clamp01((c.temp + 12) / 22)) * (c.storm > 0.6 ? 0.3 : 1), heat = q.e.mild ? 0.12 + 0.88 * clamp01((c.temp - 6) / 15) : 1, wave = 0.68 + 0.45 * hash2(Math.floor(c.clock / 420), q.n + 11); return Math.min(q.spots.length, Math.round(q.e.most * fullness(q.e, c.hour) * bad * heat * wave)); }
  private open(q: Bistro): boolean { return isOpen(q.e, this.ctx.weekday, this.ctx.hour); }
  /** Does anybody sit outside now? */ private warm(): boolean { const c = this.ctx; return c.rain < 0.15 && c.snow < 0.3 && c.temp > 3; }

  // ------------------------------------------------------------------------------------------------ people

  private slot(): number { for (let k = 0; k < MAX; k++) if (this.guests[k]!.state === DINER.Free && !this.guests[k]!.dish) return k; return -1; }
  private take(q: Bistro, k: number, i: number, state: number, party: number): Diner { const g = this.guests[k]!; g.state = state; g.id = this.folk.id[i]!; g.at = i; g.place = q.n; g.t = 0; g.there = false; g.spot = -1; g.dish = g.bites = 0; g.rest = 0; g.party = party; g.path = []; g.leg = 0; g.due = 0; g.every = 4.6 + 4 * this.rnd.next(); return g; }
  /** Along `path`, the last point is where they stay; `free`: on the sidewalk, minding others. */
  private go(g: Diner, path: XZ[], free = false): void { g.path = path; g.leg = 0; g.there = false; g.t = 0; this.folk.unpark(g.at); this.leg(g, free); }
  private leg(g: Diner, free = false): void { const [x, z] = g.path[g.leg]!, F = this.folk, last = g.leg === g.path.length - 1; g.t = 0; F.send(g.at, x, z, (free ? 0 : PASS.Blind | PASS.Door | PASS.Stairs) | PASS.High | (last ? 0 : PASS.On), free ? 1.3 : 0.95); }
  /** Gets on with the way; true once the last point is reached. */
  private onWay(g: Diner, free = false): boolean { const F = this.folk, last = g.leg === g.path.length - 1, left = F.left(g.at); if (left > (last ? (free ? 0.5 : 0.12) : 0.35) && g.t < (free ? 45 : 9)) return false; if (last) return true; g.leg++; this.leg(g, free); return false; }
  private stay(i: number, x: number, z: number, yaw: number, act: number): void { const F = this.folk; F.x[i] = x; F.z[i] = z; F.yaw[i] = yaw; F.park(i, act); }
  /** They go their own way from here on, perhaps with food in the hand; or they are `gone`, because where time stands still nobody can walk away. */
  private leave(k: number, gone = false): void { const g = this.guests[k]!, q = this.list[g.place]!, j = q.wait.indexOf(k); if (j >= 0) { q.wait.splice(j, 1); if (!j) q.t = -1; } g.state = DINER.Free; g.t = 2.5; const i = g.at; if (i < 0 || gone) { g.dish = 0; if (i >= 0) this.folk.dismiss(i); return; } this.folk.unpark(i); this.folk.release(i); }

  /** The way that somebody at place j in line looks, and what they do: friends talk, others look ahead or at their phones. */
  private queue(q: Bistro, k: number, j: number): void {
    const g = this.guests[k]!, F = this.folk, [x, z] = q.spots[j]!, ahead = j ? q.spots[j - 1]! : null, w = q.wait, mate = j + 1 < w.length && this.guests[w[j + 1]!]!.party === g.party ? j + 1 : j && this.guests[w[j - 1]!]!.party === g.party ? j - 1 : -1; let yaw = ahead ? Math.atan2(x - ahead[0], z - ahead[1]) : q.e.crew[0]![2] + Math.PI, act: number = ACT.Queue; const r = hash2(g.id, 40 + j);
    if (mate >= 0 && ahead) { const [a, b] = q.spots[mate]!; yaw = Math.atan2(x - a, z - b) + (mate > j ? 0.55 : -0.35) * (g.id & 1 ? 1 : -1); act = r < 0.4 ? ACT.Talk : r < 0.55 ? ACT.Laugh : r < 0.8 ? ACT.Idle : ACT.Phone; } else if (ahead) { yaw += (r - 0.5) * 0.9; act = r < 0.42 ? ACT.Phone : r < 0.8 ? ACT.Queue : ACT.Wait; } else act = ACT.Idle;
    const side = (hash2(g.id, 77) - 0.5) * 0.2, n = j ? 1 : 0, dx = ahead ? x - ahead[0] : 0, dz = ahead ? z - ahead[1] : 0, d = hypot(dx, dz) || 1; this.stay(g.at, x - (dz / d) * side * n, z + (dx / d) * side * n, yaw, act); g.there = true; g.spot = j; this.step(q, g.at);
  }
  private busy(q: Bistro, s: number, but = -1): boolean { return this.guests.some((g, k) => k !== but && (g.state === DINER.Seat || g.state === DINER.Eat) && g.place === q.n && g.spot === s); }
  /** As many at the tables as there may be? */ private packed(q: Bistro): boolean { if (!q.e.full) return false; let n = 0; for (const g of this.guests) if (g.place === q.n && (g.state === DINER.Seat || g.state === DINER.Eat)) n++; return n >= q.e.full; }
  /** A free seat, near a friend if there is one; -1 if none suits. */
  private seat(q: Bistro, k: number): number { const l = q.e.seats, g = this.guests[k]!, warm = this.warm(), mate = this.guests.find((o) => o !== g && o.party === g.party && o.place === q.n && (o.state === DINER.Seat || o.state === DINER.Eat)); let best = -1, score = 0; for (let s = 0; s < l.length; s++) { if ((l[s]!.out ? !warm : q.e.shut) || this.busy(q, s, k)) continue; const c = 1 + this.rnd.next() + (mate ? 6 / (1 + Math.abs(mate.spot - s)) : 0) + (l[s]!.kind === 'stand' ? 0 : 0.7) + (l[s]!.out && this.ctx.temp > 16 ? 0.8 : 0); if (c > score) { score = c; best = s; } } return best; }
  private sit(q: Bistro, g: Diner): void { const s = q.e.seats[g.spot]!, r = hash2(g.id, 9); this.stay(g.at, s.x, s.z, s.yaw, s.kind === 'chair' ? ACT.Table : s.kind === 'stool' ? ACT.Stool : r < 0.5 ? ACT.Idle : ACT.Wait); if (q.e.up) this.step(q, g.at); else if (s.y > KERB_Y) this.folk.floor(g.at, s.y - KERB_Y); g.there = true; }

  // ------------------------------------------------------------------------------------------------ what happens

  private guest(k: number, dt: number): void {
    const g = this.guests[k]!, F = this.folk, q = this.list[g.place]!, i = (g.at = F.find(g.id, g.at)); if (i < 0) { const j = q.wait.indexOf(k); if (j >= 0) { q.wait.splice(j, 1); if (!j) q.t = -1; } g.state = DINER.Free; g.dish = 0; return; }
    g.t += dt; if (g.state === DINER.Free) { this.bite(g, dt); if (hypot(F.x[i]! - this.ctx.x, F.z[i]! - this.ctx.z) > AWAY) g.dish = 0; return; } if (this.near(q) > AWAY) { F.dismiss(i); g.dish = 0; g.state = DINER.Free; const j = q.wait.indexOf(k); if (j >= 0) q.wait.splice(j, 1); return; }
    if (!g.there && (g.state !== DINER.Come || q.e.up)) this.step(q, i);
    switch (g.state) {
      case DINER.Come: { // up to the first place outside that is free, then in single file
        if (!this.onWay(g, !q.e.climb)) return; if (!q.on || q.wait.length >= q.spots.length) { this.leave(k); return; } const j = q.wait.length; q.wait.push(k); g.state = DINER.Up; g.spot = j; const path: XZ[] = []; for (let p = Math.min(j + 2, q.spots.length - 1); p > j; p--) if (p >= q.mouth && j < q.mouth) path.push(q.spots[p]!); g.path = [...path, q.spots[j]!]; this.go(g, g.path); return;
      }
      case DINER.Up: { const j = q.wait.indexOf(k); if (j !== g.spot && j >= 0) { g.spot = j; this.go(g, [q.spots[j]!]); return; } if (this.onWay(g)) { g.state = DINER.Line; g.t = 0; this.queue(q, k, j); } return; }
      case DINER.Line: { const j = q.wait.indexOf(k); if (j < g.spot) { if (g.t < 0.4 + 0.9 * hash2(g.id, j)) return; g.spot = j; g.state = DINER.Up; this.go(g, [q.spots[j]!]); return; } g.t = 0; if (!j && q.t < 0) { g.state = DINER.Order; q.t = 0; } return; }
      case DINER.Order: {
        if (q.e.served) { if (q.t < ORDER.pay) return; const s = this.packed(q) ? -1 : this.seat(q, k); if (s < 0) { q.t = ORDER.pay - 2; return; } q.wait.shift(); for (const o of q.wait) this.guests[o]!.t = 0; q.t = -1; g.state = DINER.Seat; g.spot = s; const l = q.e.seats[s]!; this.go(g, [...l.way, [l.x, l.z]]); return; }
        if (q.t >= ORDER.take && !g.dish) { g.dish = q.e.dish; g.bites = 0; g.rest = 3 + 4 * this.rnd.next(); } if (q.t < ORDER.done) return; q.wait.shift(); for (const o of q.wait) this.guests[o]!.t = 0; q.t = -1; const s = this.rnd.next() < 0.82 ? this.seat(q, k) : -1;
        if (s < 0) { g.state = DINER.Out; this.go(g, [...q.e.exit]); } else { g.state = DINER.Seat; g.spot = s; const l = q.e.seats[s]!; this.go(g, [...l.way, [l.x, l.z]]); } return;
      }
      case DINER.Seat: if (this.onWay(g)) { g.state = DINER.Eat; g.t = 0; g.due = q.e.served ? 14 + 26 * this.rnd.next() : 0; this.sit(q, g); } return;
      case DINER.Eat: { if (g.due > 0) { if ((g.due -= dt) <= 0) { g.dish = q.e.dish; g.bites = 0; g.rest = 2 + 3 * this.rnd.next(); } g.t = 0; return; } this.bite(g, dt); if (g.dish || g.t < 14 + 30 * hash2(g.id, 5)) return; const l = q.e.seats[g.spot]!; if (q.e.shut && !l.out) { g.due = 20 + 40 * this.rnd.next(); return; } g.state = DINER.Out; if (l.home) { this.go(g, [...l.home]); return; } this.go(g, [...[...l.way].reverse().filter(([x, z]) => !l.out || (!within(q.e, x, z) && hypot(x - q.e.door.at[0], z - q.e.door.at[1]) > 0.6)), ...(l.out ? q.e.exit.slice(-1) : q.e.exit.slice(1))]); return; }
      case DINER.Out: this.bite(g, dt); if (this.onWay(g)) this.leave(k); return;
    }
  }
  /** A bite now and then, until it is gone. */
  private bite(g: Diner, dt: number): void { if (!g.dish) return; if (g.state !== DINER.Eat) g.t = Math.min(g.t, 40); g.rest -= dt; if (g.rest > -BITE.long) return; g.rest = g.every * (0.7 + 0.6 * this.rnd.next()); if (++g.bites >= BITE.n + (this.list[g.place]!.e.served ? 20 : 0)) { g.dish = 0; if (g.state === DINER.Eat) g.t = 0; } }

  /** Those who work there. */
  private staff(q: Bistro, now: boolean, dt = 0): void {
    const F = this.folk, d = this.near(q), here = q.on && d < AWAY; q.e.crew.forEach(([x, z, yaw, act], k) => { const w = q.crew[k]!; let i = w.at < 0 ? -1 : F.find(w.id, w.at); if (i >= 0 && !here) { F.dismiss(i); i = -1; } if (i < 0 && here && (now || d > 40 || this.ctx.hidden(x, z, 20, 90))) { i = F.hire(x, z, yaw, w.id, crewLook(w.id, (0.17 + (q.n * 5 + k) * 0.618034) % 1), WHO.Cook); if (i < 0) F.makeRoom(); else this.stay(i, x, z, yaw, act === 'serve' ? ACT.Idle : ACT.Serve); } w.at = i; if (i >= 0 && q.e.up) this.step(q, i); else if (i >= 0 && q.e.floor > KERB_Y) F.floor(i, q.e.floor - KERB_Y); if (i >= 0 && act === 'wait') this.round(q.e.crew[k]![4]!, w, i, dt); });
  }
  /** A waiter goes from one stop to the next. */
  private round(stops: readonly Post[], w: Bistro['crew'][number], i: number, dt: number): void { const F = this.folk, [x, z, yaw] = stops[w.stop % stops.length]!; w.t -= dt; if (w.t > 0) return; if (w.t > -100) { w.stop++; w.t = -100; const [a, b] = stops[w.stop % stops.length]!; F.unpark(i); F.send(i, a, b, PASS.Blind | PASS.Door | PASS.Stairs | PASS.High, 1.05); return; } if (F.left(i) > 0.12 && w.t > -114) return; this.stay(i, x, z, yaw, w.stop % 2 ? ACT.Idle : ACT.Talk); w.t = 5 + 7 * hash2(w.id, w.stop); }
  /** Somebody new for the line: who walks by, or friends who come round the corner. */
  private call(q: Bistro, dt: number): void {
    if ((q.next -= dt) > 0) return; q.next = 2 + 3 * this.rnd.next(); let coming = 0; for (const g of this.guests) if (g.state === DINER.Come && g.place === q.n) coming++; if (q.wait.length + coming >= this.wanted(q) || coming > 3) return; const F = this.folk, k = this.slot(); if (k < 0) return; const [x, z] = q.spots[Math.min(q.spots.length - 1, Math.max(q.mouth, q.wait.length))]!, i = q.e.climb ? -1 : F.claim(x, z, 16, -0.05, true); if (i >= 0) { const g = this.take(q, k, i, DINER.Come, ++this.parties); this.go(g, [[x, z]], true); q.next = 4 + 6 * this.rnd.next(); return; }
    const many = this.rnd.next() < 0.55 ? 2 : 1, w = q.e.from[Math.floor(this.rnd.next() * q.e.from.length)]; if (!w?.length) return; const [a, b] = w[0]!, D = hypot(a - this.ctx.x, b - this.ctx.z); if (D < 14 || !this.ctx.hidden(a, b, 14, 200)) return; const party = ++this.parties; for (let m = 0; m < many; m++) { const n = this.slot(); if (n < 0) return; const o = m * 0.75, i = F.hire(a + o * 0.5, b + o, 0, 0, 0, F.someone(a, b, true, q.e.bar ? 2 : 0)); if (i < 0) { F.makeRoom(); return; } F.speed[i] = 1.2; const g = this.take(q, n, i, DINER.Come, party); this.go(g, [...[...w.slice(1), ...(q.e.climb ?? [])].map(([X, Z]): XZ => [X + o * 0.4, Z + o * 0.4]), [x, z]], !q.e.climb); } q.next = 6 + 8 * this.rnd.next();
  }
  /** Line and seats as they are at this hour, at once. */
  private gather(q: Bistro, again = false): void {
    if (this.near(q) > SEEN) return; if (!again) q.more = 4; const F = this.folk, n = this.wanted(q), c = this.ctx; let party = 0, left = 0; const more = (state: number, x: number, z: number): number => { const k = this.slot(); if (k < 0) return -1; if (left-- <= 0) { party = ++this.parties; left = this.rnd.next() < 0.55 ? 1 : 0; } const i = F.hire(x, z, 0, 0, 0, F.someone(q.e.exit.at(-1)![0], q.e.exit.at(-1)![1], true, q.e.bar ? 2 : 0)); if (i < 0) { if (!short++) F.makeRoom(24); return -1; } this.take(q, k, i, state, party); return k; }; let short = 0;
    for (let j = q.wait.length; j < n; j++) { const [x, z] = q.spots[j]!, k = more(DINER.Line, x, z); if (k < 0) break; q.wait.push(k); this.guests[k]!.spot = j; } q.wait.forEach((k, j) => { if (this.guests[k]!.state === DINER.Line) this.queue(q, k, j); });
    if (!again && this.guests.some((g) => g.place === q.n && g.state === DINER.Eat)) return; const share = Math.min(0.92, 0.25 + 0.8 * fullness(q.e, c.hour)) * Math.min(1, (q.e.full ?? 99) / q.e.seats.length), warm = this.warm(); q.e.seats.forEach((s, m) => { if ((s.out && !warm) || this.packed(q) || (again && this.busy(q, m)) || this.rnd.next() > (s.out ? share * clamp01((c.temp + 4) / 18) : q.e.shut ? share * 0.4 : share)) return; const k = more(DINER.Eat, s.x, s.z); if (k < 0) return; const g = this.guests[k]!; g.spot = m; if (q.e.served && this.rnd.next() < 0.25) g.due = 4 + 30 * this.rnd.next(); else { g.dish = q.e.dish; g.bites = Math.floor(this.rnd.next() * 6); g.rest = 8 * this.rnd.next(); } this.sit(q, g); }); if (!short) q.more = 0;
  }

  /** Everybody at once, when the streets are filled. */
  fill(): void { for (const g of this.guests) { g.state = DINER.Free; g.dish = 0; } for (const q of this.list) { q.wait.length = 0; q.t = -1; q.next = 3; for (const w of q.crew) w.at = -1; q.on = this.near(q) < SEEN && this.open(q); if (!q.on) continue; this.staff(q, true); this.gather(q); } }
  /** Nobody in line and nobody at a table. */
  private bare(q: Bistro): boolean { return !q.wait.length && !this.guests.some((g) => g.place === q.n && g.state === DINER.Eat); }
  update(dt: number): void {
    const halt = still(dt) && !this.ctx.quiet; /* (nobody can walk up to a table then: whoever comes to a place that they have not seen since finds people there; where they are already nothing changes) */
    for (const q of this.list) { const d = this.near(q), was = q.on, come = halt && q.ripe && d <= SEEN; q.ripe = halt && !come && (q.ripe || d > SEEN); if (d > AWAY + 20 && !was) continue; q.on = this.open(q) && d < (was ? AWAY : SEEN + 12); if (!q.on && !was) continue; this.staff(q, this.ctx.quiet || (!was && d > 60), dt); if (!q.on) { for (const k of [...q.wait]) this.leave(k, halt && d >= AWAY); continue; } if (this.ctx.quiet || (!was && d > 60) || (come && this.bare(q))) this.gather(q); else if (q.more > 0 && (d > 60 || q.more > 2)) { q.more--; this.gather(q, true); } else this.call(q, dt); if (q.t >= 0) q.t += dt * q.pace; }
    for (let k = 0; k < MAX; k++) { const g = this.guests[k]!; if (g.state !== DINER.Free || g.dish) this.guest(k, dt); }
  }
}
/** The look with which `choose` in world/crowd.ts takes somebody at the share r (0..1) of the list of those who work here. */
const crewLook = (id: number, r: number): number => (((r - (Math.imul(id + 1, 2654435761) >>> 0) / 4294967296) % 1) + 1) % 1;
