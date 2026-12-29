/**
 * The hot dog carts and the windows of the food trucks: which of them are out, who works there, and their customers. Somebody who walks by turns off and joins the line, orders, pays, is given a hot dog over
 * the counter, puts sauce on it at the side, eats it standing or walks on with it in the hand. Vendor and customer go through the same steps (STEP in shared/stands.ts) on
 * one clock, so that their hands meet. What the hands do at every moment is up to app/serving.ts.
 */
import type { StreetsFile } from '../shared/city-types.ts';
import { AT, BITE, cartPlaces, CHORE, CHORE_T, EATING, FOOD, GRILL, LINES, MAKE, SAUCE_T, STANDS_NOW, STEP, STEP_T, TONGS, standHere, standRush, turning } from '../shared/stands.ts';
import { truckRush } from '../shared/food-trucks.ts';
import type { Ctx } from './ctx.ts';
import { PASS, PS, type Peds } from './peds.ts';
import { ACT, WHO } from './types.ts';
import { Rand, clamp, clamp01, hash2, hypot, still } from './util.ts';
import { CART_SPOTS, cooks, fetching, hasCook, newVan, refit, serves, vanOpen, vanSpots, vanWays, type Spots, type Van } from './vans.ts';

/** Customers at once, those who walk on with food in the hand, and from how far one sees any of this. */
const MAX = 46, WALKERS = 18, SEEN = 85, AWAY = 115;
/** Of customers. */
export const GUEST = { Free: 0, /** on the way to the end of the line */ Come: 1, Line: 2, /** up to the counter, and served there */ Front: 3, /** to the shelf with the sauces, and there */ Side: 4, /** to a place to eat, and there */ Eat: 5, /** to the bin */ Bin: 6, /** at a truck: has ordered and waits a little aside */ Hang: 7, /** back to the window for the food */ Pick: 8 } as const;

/** One cart. `t` counts seconds in `step`, or in `chore` while there is nobody to serve. */
export interface Stall {
  readonly n: number; readonly x: number; readonly z: number; readonly yaw: number; readonly c: number; readonly s: number; out: boolean;
  /** Places in line and to eat at, x and z in the world one after the other. */ line: number[]; eat: number[]; hang: number[]; spots: Spots; /** The kitchen, if this is a food truck. */ readonly van: Van | null;
  /** Customers in line from the front on, the one being served, the one with the sauces; places in `Stalls.guests`, or -1. */ readonly wait: number[]; front: number; side: number;
  step: number; t: number; chore: number; /** Who of them is a little quicker. */ readonly pace: number; dress: boolean; cash: boolean; due: number; /** seconds until the next one may turn off to here */ next: number;
  /** The vendor: PedState.id, and the place in the list. */ readonly id: number; at: number;
  /** The city stands still, and the visitor has been out of sight of it since: its customers are there when they come. */ ripe: boolean;
  /** Per sausage: how far it is done, how far it has been turned and has yet to turn (radians), 1 while the place on the grill is empty. */ readonly done: Float32Array; readonly roll: Float32Array; readonly to: Float32Array; readonly gone: Uint8Array;
  /** The sausages this round with the tongs deals with: the first `lay` are laid down anew, `many` in all. `pick` is the one that goes into a bun. */ readonly round: Uint8Array; lay: number; many: number; pick: number;
}
export interface Guest { state: number; id: number; at: number; stall: number; t: number; /** has arrived where they were sent */ there: boolean; /** place in line or among those who eat */ place: number; food: number; /** FOOD of somebody with sauce on it: 0 none, 1 ketchup, 2 mustard */ sauce: number; bites: number; yaw: number }

export class Stalls {
  readonly list: Stall[]; readonly guests: Guest[] = Array.from({ length: MAX + WALKERS }, () => ({ state: 0, id: 0, at: 0, stall: 0, t: 0, there: false, place: 0, food: 0, sauce: 0, bites: 0, yaw: 0 })); private readonly rnd: Rand; private X = 0; private Z = 0;
  constructor(streets: StreetsFile, private readonly folk: Peds, private readonly ctx: Ctx, seed: number) {
    this.rnd = new Rand(seed ^ 0x57a1); const w = folk.w, carts = cartPlaces(streets.furniture);
    this.free = (X, Z, but) => !w.net.road.at(X, Z) && w.stands(X, Z, 0.3) && !w.noGo.at(X, Z) && !w.bump(X, Z, 0.24) && !carts.some((q, k) => k !== but && hypot(q[1] - X, q[2] - Z) < 3);
    this.list = [...carts, ...streets.furniture.filter((f) => f[0] === 'food_truck')].map(([, x, z, yaw], n): Stall => {
      const id = 0x30000000 + n * 4, stall: Stall = { n, x, z, yaw, c: Math.cos(yaw), s: Math.sin(yaw), out: false, line: [], eat: [], hang: [], spots: CART_SPOTS, van: n < carts.length ? null : newVan(n - carts.length, id + 1), wait: [], front: -1, side: -1, step: 0, t: 0, chore: 0, pace: 0.92 + 0.2 * hash2(n, 5), dress: false, cash: false, due: 6, next: 0, id, at: -1, ripe: false, done: new Float32Array(GRILL.length), roll: new Float32Array(GRILL.length), to: new Float32Array(GRILL.length), gone: new Uint8Array(GRILL.length), round: new Uint8Array(8), lay: 0, many: 0, pick: 0 };
      for (let k = 0; k < GRILL.length; k++) { stall.done[k] = hash2(n * 16 + k, 7); stall.roll[k] = stall.to[k] = 6.28 * hash2(n * 16 + k, 8); } if (!stall.van) this.lay(stall, LINES, EATING, []); return stall;
    });
  }
  private readonly free: (X: number, Z: number, but: number) => boolean;
  /** Finds out where people can stand: the first way to line up that has room, places to eat and to wait. */
  private lay(q: Stall, lines: readonly (readonly (readonly [number, number])[])[], eating: readonly (readonly [number, number])[], waiting: readonly (readonly [number, number])[]): void {
    const at = (l: readonly (readonly [number, number])[]) => l.flatMap(([u, v]) => [q.x + u * q.c + v * q.s, q.z - u * q.s + v * q.c]), open = (l: number[], from: readonly number[], near: number): number[] => { const out: number[] = []; for (let k = 0; k < l.length; k += 2) { let ok = this.free(l[k]!, l[k + 1]!, q.n); for (let j = 0; j < from.length && ok; j += 2) if (hypot(from[j]! - l[k]!, from[j + 1]! - l[k + 1]!) < near) ok = false; if (ok) out.push(l[k]!, l[k + 1]!); } return out; };
    q.line = []; for (const l of lines) { const p = at(l); let k = 0; while (k < l.length && this.free(p[k * 2]!, p[k * 2 + 1]!, q.n)) k++; if (k * 2 > q.line.length) q.line = p.slice(0, k * 2); if (k > 3) break; } q.hang = open(at(waiting), q.line, 0.75); q.eat = open(at(eating), [...q.line, ...q.hang], 0.75);
  }

  // ------------------------------------------------------------------------------------------------ who is there

  /** A place of stall q in the world. */ private spot(q: Stall, p: readonly [number, number]): void { this.X = q.x + p[0] * q.c + p[1] * q.s; this.Z = q.z - p[0] * q.s + p[1] * q.c; }
  private near(q: Stall): number { return hypot(q.x - this.ctx.x, q.z - this.ctx.z); }
  /** Carts come and go while nobody looks. */
  private open(q: Stall, now: boolean): void {
    const c = this.ctx, v = q.van; if (v) { const now = vanOpen(v); if (now && refit(v, c.day)) { q.spots = vanSpots(v); const w = vanWays(v); this.lay(q, w.lines, w.eat, w.wait); } q.out = now; return; } // (the trucks themselves come and go in app/trucks.ts)
    const want = standHere(q.n, q.x, q.z, c); if (want === q.out || !(now || c.hidden(q.x, q.z, 75, 175))) { STANDS_NOW.here[q.n] = q.out ? 1 : 0; return; }
    q.out = want; STANDS_NOW.here[q.n] = want ? 1 : 0; STANDS_NOW.serial++;
  }
  /** Two people work in a truck; they go when the shutter comes down before them. */
  private crew(q: Stall, v: Van, now: boolean): number {
    const F = this.folk; let i = q.at < 0 ? -1 : F.find(q.id, q.at), k = v.at < 0 ? -1 : F.find(v.cook, v.at); if (!q.out || this.near(q) > 212) { if (i >= 0) F.dismiss(i); if (k >= 0) F.dismiss(k); q.at = v.at = -1; return -1; }
    if (this.near(q) < 205) { this.spot(q, q.spots.vendor); const share = (n: number) => (0.13 + n * 0.618034) % 1, see = !(now || this.near(q) > 90 || this.ctx.hidden(this.X, this.Z, 30, 205)); if (i < 0 && !see) { i = F.hire(this.X, this.Z, q.yaw, q.id, crewLook(q.id, share(v.t * 2)), WHO.Cook); if (i >= 0) this.begin(q); else this.room(); } if (k < 0 && !see && hasCook(v)) { k = F.hire(this.X, this.Z, q.yaw, v.cook, crewLook(v.cook, share(v.t * 2 + 1)), WHO.Cook); if (k < 0) this.room(); } } q.at = i; v.at = k; return i;
  }
  /** The vendor, always the same one at the same cart. */
  private staff(q: Stall, now: boolean): number {
    if (q.van) return this.crew(q, q.van, now); const F = this.folk, d = this.near(q); let i = q.at < 0 ? -1 : F.find(q.id, q.at); q.at = i;
    if (i >= 0) { if (!q.out || (d > 212 && this.ctx.hidden(q.x, q.z, 75, 175))) { F.dismiss(i); q.at = -1; return -1; } return i; }
    this.spot(q, q.spots.vendor); if (!q.out || d > 205 || !(now || d > 120 || this.ctx.hidden(this.X, this.Z, 30, 205))) return -1; // (the clothes follow from id and look: seven tenths of the golden section apart, no two alike)
    i = F.hire(this.X, this.Z, q.yaw, q.id, crewLook(q.id, (0.21 + q.n * 0.618034) % 1), WHO.Vendor); q.at = i; if (i >= 0) this.begin(q); else this.room(); return i;
  }
  /** The streets are full: whoever walks farthest away makes room for the vendor. */
  private room(): void { const F = this.folk, c = this.ctx; let far = 45, hit = -1; for (let i = 0; i < F.n; i++) { const d = hypot(F.x[i]! - c.x, F.z[i]! - c.z); if (d > far && F.st[i] === PS.Walk && c.hidden(F.x[i]!, F.z[i]!, 30, 205)) { far = d; hit = i; } } if (hit >= 0) F.dismiss(hit); }
  private begin(q: Stall): void { q.step = STEP.Free; q.t = this.rnd.next() * 4; this.chore(q, CHORE.Wait); }
  /** How many would like to stand in line at the moment. */
  private wanted(q: Stall): number {
    const c = this.ctx, all = q.line.length / 2; if (!q.out || c.storm > 0.5) return 0; const many = (q.van ? 5.4 * truckRush(c.hour) : 4.4 * standRush(q.x, q.z, c.hour)) * (1 - 0.8 * c.rain) * (1 - 0.6 * c.snow) * clamp01((c.temp + 16) / 24) * (0.5 + hash2(q.n, Math.floor(c.clock / 160 + hash2(q.n, 3)))); return Math.min(all, Math.round(many));
  }

  // ------------------------------------------------------------------------------------------------ customers

  private guest(from: number, to: number): number { for (let k = from; k < to; k++) if (this.guests[k]!.state === GUEST.Free && !this.guests[k]!.food) return k; return -1; }
  private take(k: number, q: Stall, i: number, state: number): Guest { const g = this.guests[k]!, F = this.folk; g.state = state; g.id = F.id[i]!; g.at = i; g.stall = q.n; g.t = 0; g.there = false; g.food = FOOD.None; g.sauce = g.bites = 0; return g; }
  private send(g: Guest, x: number, z: number, pass: number): void { this.folk.send(g.at, x, z, pass | PASS.High, 1.05); g.there = false; g.t = 0; }
  /** Somebody who walks by turns off to the end of the line. */
  private call(q: Stall, dt: number): void {
    if ((q.next -= dt) > 0) return; q.next = 1.2 + 2.5 * this.rnd.next(); let coming = 0; for (const g of this.guests) if (g.state === GUEST.Come && g.stall === q.n) coming++; const k = q.wait.length + coming; if (k >= this.wanted(q) || coming > 1) return; const m = this.guest(0, MAX); if (m < 0) return;
    const x = q.line[k * 2]!, z = q.line[k * 2 + 1]!, i = this.folk.claim(x, z, 14, -0.05, true); if (i < 0) return; this.take(m, q, i, GUEST.Come).place = k; this.send(this.guests[m]!, x, z, 0); q.next = 3 + 9 * this.rnd.next();
  }
  /** Lets somebody go, with what they have in their hand; or they are `gone`, because where time stands still nobody can walk away. */
  private leave(k: number, gone = false): void {
    const g = this.guests[k]!, F = this.folk, q = this.list[g.stall]!; if (q.front === k) q.front = -1; if (q.side === k) q.side = -1; if (q.van) { const v = q.van, o = v.orders.findIndex((e) => e.k === k); if (o >= 0) v.orders.splice(o, 1); if (v.ready === k) v.ready = -1; if (v.pick === k) v.pick = -1; } const j = q.wait.indexOf(k); if (j >= 0) q.wait.splice(j, 1); g.state = GUEST.Free;
    if (g.at >= 0) { if (gone) F.dismiss(g.at); else { F.act[g.at] = ACT.Walk; F.release(g.at); } } if (gone) g.food = FOOD.None; if (!g.food) return; const m = this.guest(MAX, MAX + WALKERS); if (m >= 0) Object.assign(this.guests[m]!, g, { t: BITE.every * this.rnd.next() }); g.food = FOOD.None;
  }
  /** To a free place where people eat, if there is one. */
  private meal(k: number): boolean {
    const g = this.guests[k]!, q = this.list[g.stall]!; if (this.ctx.rain > 0.12 || this.ctx.snow > 0.3) return false; const n = q.eat.length / 2, from = Math.floor(this.rnd.next() * n);
    for (let a = 0; a < n; a++) { const p = (from + a) % n, x = q.eat[p * 2]!, z = q.eat[p * 2 + 1]!; if (this.guests.some((o) => o !== g && o.state === GUEST.Eat && o.stall === q.n && o.place === p) || this.folk.crowded(x, z, 0.6, this.folk.n, g.at)) continue; g.state = GUEST.Eat; g.place = p; this.send(g, x, z, PASS.Blind); g.yaw = Math.atan2(x - q.x, z - q.z) + (this.rnd.next() - 0.5) * 2.4; return true; } return false;
  }
  /** Stands exactly there, turned that way. */
  private pin(i: number, x: number, z: number, dt: number): void { const F = this.folk, k = Math.min(1, 7 * dt); F.x[i] = F.x[i]! + (x - F.x[i]!) * k; F.z[i] = F.z[i]! + (z - F.z[i]!) * k; }
  /** `q.line` place j, the way people there look: at the one in front, more or less, and what they do. */
  private queue(g: Guest, q: Stall, j: number): void {
    const F = this.folk, x = q.line[j * 2]!, z = q.line[j * 2 + 1]!; if (j) { this.X = q.line[j * 2 - 2]!; this.Z = q.line[j * 2 - 1]!; } else this.spot(q, q.spots.front); g.there = true; g.t = 0; F.stand(g.at, Math.atan2(x - this.X, z - this.Z) + (hash2(g.id, 41) - 0.5) * 0.7); const r = hash2(g.id, 40 + j); F.act[g.at] = r < 0.3 ? ACT.Phone : r < 0.75 ? ACT.Queue : ACT.Wait;
  }
  private customer(k: number, dt: number): void {
    const g = this.guests[k]!, F = this.folk, q = this.list[g.stall]!, c = this.ctx, i = (g.at = F.find(g.id, g.at)); if (i < 0) { g.food = FOOD.None; if (g.state !== GUEST.Free) this.leave(k); g.state = GUEST.Free; return; }
    g.t += dt; if (g.state === GUEST.Free) { this.bite(g); if (g.food === FOOD.Napkin && g.t > 20 && (hypot(F.x[i]! - c.x, F.z[i]! - c.z) > 30 || c.hidden(F.x[i]!, F.z[i]!, 8, 30))) g.food = FOOD.None; return; }
    if (!q.out || this.near(q) > AWAY) { this.leave(k, still(dt) && this.near(q) > AWAY); return; } const left = F.left(i);
    switch (g.state) {
      case GUEST.Come: { const j = q.wait.length; if (j * 2 >= q.line.length) { this.leave(k); return; } if (g.place !== j) { g.place = j; const t = g.t; this.send(g, q.line[j * 2]!, q.line[j * 2 + 1]!, 0); g.t = t; return; } if (left < 0.45) { q.wait.push(k); g.state = GUEST.Line; g.there = false; } else if (g.t > 24) this.leave(k); return; }
      case GUEST.Line: {
        const j = q.wait.indexOf(k); if (g.place !== j) { if (g.t < 0.35 + 0.8 * hash2(g.id, j)) return; g.place = j; F.act[i] = ACT.Walk; this.send(g, q.line[j * 2]!, q.line[j * 2 + 1]!, PASS.Blind); return; } // (one after the other, not all at once)
        if (!g.there && (left < 0.16 || g.t > 7)) this.queue(g, q, j); if (j || !g.there || q.front >= 0 || g.t < 0.7) return;
        q.wait.shift(); for (const o of q.wait) this.guests[o]!.t = 0; q.front = k; g.state = GUEST.Front; F.act[i] = ACT.Walk; F.furl(i); this.spot(q, q.spots.front); this.send(g, this.X, this.Z, PASS.Blind); return;
      }
      case GUEST.Front: this.spot(q, q.spots.front); if (!g.there && (left < 0.16 || g.t > 5)) { g.there = true; F.stand(i, q.yaw + Math.PI); F.act[i] = ACT.Idle; } if (g.there) this.pin(i, this.X, this.Z, dt); return;
      case GUEST.Hang: { if (!g.there && (left < 0.2 || g.t > 7)) { g.there = true; const r = hash2(g.id, 50); F.stand(i, q.yaw + Math.PI + (hash2(g.id, 51) - 0.5) * 1.1); F.act[i] = r < 0.45 ? ACT.Phone : r < 0.8 ? ACT.Wait : ACT.Idle; } return; }
      case GUEST.Pick: this.spot(q, q.spots.side); if (!g.there && (left < 0.16 || g.t > 7)) { g.there = true; F.stand(i, q.yaw + Math.PI); F.act[i] = ACT.Idle; } if (g.there) this.pin(i, this.X, this.Z, dt); return;
      case GUEST.Side: this.spot(q, q.spots.side); if (!g.there && (left < 0.16 || g.t > 4)) { g.there = true; g.t = 0; F.stand(i, q.yaw + Math.PI); F.act[i] = ACT.Serve; } if (!g.there) return; this.pin(i, this.X, this.Z, dt); if (g.t < SAUCE_T) return; q.side = -1; F.act[i] = ACT.Walk; if (this.rnd.next() > 0.62 || !this.meal(k)) this.leave(k); return;
      case GUEST.Eat: { if (!g.there) { if (left < 0.2 || g.t > 9) { g.there = true; g.t = BITE.every * this.rnd.next(); F.stand(i, g.yaw); F.act[i] = hash2(g.id, 9) < 0.5 ? ACT.Idle : ACT.Wait; } return; } this.bite(g); if (g.food !== FOOD.Napkin || g.t < 2.5) return; F.act[i] = ACT.Walk; this.spot(q, [q.spots.bin[0] + 0.12, q.spots.bin[1] - 0.52]); if (this.rnd.next() < 0.7 && !F.crowded(this.X, this.Z, 0.6, F.n, i)) { g.state = GUEST.Bin; this.send(g, this.X, this.Z, PASS.Blind); } else this.leave(k); return; }
      case GUEST.Bin: if (!g.there) { if (left < 0.2 || g.t > 7) { g.there = true; g.t = 0; F.stand(i, q.yaw + Math.PI - 0.2); F.act[i] = ACT.Idle; } return; } if (g.t > 1.15) g.food = FOOD.None; if (g.t > 1.9) this.leave(k);
    }
  }
  /** A bite now and then, until it is gone. */
  private bite(g: Guest): void { if (!g.food || g.food === FOOD.Napkin) return; if (g.t < BITE.every) return; g.t -= BITE.every; g.bites++; if (g.bites >= BITE.n) { g.food = FOOD.Napkin; g.t = 0; } else if (g.bites >= BITE.n / 2 && g.food === FOOD.Dog) g.food = FOOD.Half; }

  // ------------------------------------------------------------------------------------------------ the vendor

  private chore(q: Stall, chore: number): void {
    q.chore = chore; q.t = 0; q.due = CHORE_T[chore]!; if (chore !== CHORE.Turn) return; q.lay = q.many = 0; for (let k = 0; k < GRILL.length && q.lay < 3; k++) if (q.gone[k]) q.round[q.lay++] = k; q.many = q.lay;
    const from = Math.floor(this.rnd.next() * GRILL.length); for (let k = 0; k < GRILL.length && q.many < q.lay + 3; k++) { const m = (from + k * 3) % GRILL.length; if (!q.gone[m]) q.round[q.many++] = m; } q.due = turning(q.lay, q.many - q.lay);
  }
  /** At the window of a truck. */
  private window(q: Stall, v: Van, i: number, dt: number): void {
    const F = this.folk, R = this.rnd; q.t += dt * q.pace; const g = q.front >= 0 ? this.guests[q.front]! : null, cone = v.food === FOOD.Cone;
    if (cone) { for (const o of v.orders) o.due -= dt; if (v.ready < 0 && v.orders.length && v.orders[0]!.due < 0) v.ready = v.orders.shift()!.k; } else if (v.at >= 0) cooks(v, F, v.at, q, dt, R);
    if (q.step === STEP.Free) {
      if (v.ready >= 0 && q.t > 0.5) { v.pick = v.ready; q.step = STEP.Make; q.t = 0; } else if (g?.there && v.orders.length < 3 && q.t > 0.4) { q.step = STEP.Order; q.t = 0; q.cash = hash2(g.id, 61) < 0.3; }
      else if (q.t > q.due) { const r = R.next(), busy = g || v.orders.length; let next: number = r < 0.34 ? CHORE.Turn : r < 0.6 ? CHORE.Wipe : r < 0.8 || busy ? CHORE.Wait : r < 0.92 ? CHORE.Fold : CHORE.Phone; if (next === q.chore) next = CHORE.Wait; q.chore = next; q.t = 0; q.due = next === CHORE.Turn ? 9 : CHORE_T[next]!; }
    } else if (q.step === STEP.Order || q.step === STEP.Pay) {
      if (!g) { q.step = STEP.Free; q.t = 0; } else if (q.t >= STEP_T[q.step]!) { q.t = 0; if (q.step === STEP.Order) q.step = STEP.Pay; else { q.step = STEP.Free; q.chore = CHORE.Wait; q.due = 3; v.orders.push({ k: q.front, due: cone ? 0.6 : 5 + 7 * R.next() }); this.aside(q, q.front, g); } }
    } else {
      const e = v.pick >= 0 ? this.guests[v.pick]! : null; if (!e || (e.state !== GUEST.Hang && e.state !== GUEST.Pick)) { v.pick = -1; q.step = STEP.Free; q.t = 0; q.chore = CHORE.Wait; q.due = 3; }
      else if (q.step === STEP.Make) { if (v.ready === v.pick && q.t > 0.95) v.ready = -1; if (e.state === GUEST.Hang && (!cone || q.t > 2.6)) { e.state = GUEST.Pick; F.act[e.at] = ACT.Walk; F.furl(e.at); this.spot(q, q.spots.side); this.send(e, this.X, this.Z, PASS.Blind); } const full = fetching(v); if (q.t > full) { if (e.there && e.state === GUEST.Pick) { q.step = STEP.Give; q.t = 0; } else q.t = full; } }
      else if (q.t >= STEP_T[STEP.Give]) { const k = v.pick; v.pick = -1; q.step = STEP.Free; q.t = 0; q.chore = CHORE.Wait; q.due = 4; e.food = v.food; e.sauce = v.food === FOOD.Dog ? 1 + (e.id & 1) : 0; e.bites = 0; F.act[e.at] = ACT.Walk; if (this.ctx.rain > 0.12 || R.next() < 0.3 || !this.meal(k)) this.leave(k); }
    }
    const s = q.step, make = s === STEP.Make, machine = cone && make && q.t < FETCH_BACK, x = v.m + (s === STEP.Order || s === STEP.Pay ? AT.serveOrder : make || s === STEP.Give ? AT.servePick : q.chore === CHORE.Turn ? 0.16 : 0), free = s === STEP.Free;
    serves(v, F, i, q, dt, machine ? v.gear[0]!.x : x, machine ? Math.PI : make ? -0.3 : 0, free && q.chore === CHORE.Fold ? ACT.Guard : free && q.chore === CHORE.Phone ? ACT.Phone : free && q.chore === CHORE.Wait ? ACT.Wait : s === STEP.Order || s === STEP.Pay || (s === STEP.Give && q.t > 0.9) ? ACT.Idle : ACT.Serve, machine);
  }
  /** Has ordered: makes room for the next one and waits. */
  private aside(q: Stall, k: number, g: Guest): void {
    const F = this.folk, n = q.hang.length / 2; q.front = -1; F.act[g.at] = ACT.Walk; g.state = GUEST.Hang; for (let p = 0; p < n; p++) if (!this.guests.some((o) => o !== g && o.state === GUEST.Hang && o.stall === q.n && o.place === p)) { g.place = p; this.send(g, q.hang[p * 2]!, q.hang[p * 2 + 1]!, PASS.Blind); return; } void k; this.spot(q, [q.spots.side[0] + 0.7, q.spots.side[1] - 1.1]); g.place = 99; this.send(g, this.X, this.Z, PASS.Blind);
  }
  private work(q: Stall, i: number, dt: number): void {
    if (q.van) { this.window(q, q.van, i, dt); return; }
    const F = this.folk, R = this.rnd, was = q.t; q.t += dt * q.pace; const g = q.front >= 0 ? this.guests[q.front]! : null;
    for (let k = 0; k < GRILL.length; k++) { q.done[k] = Math.min(1, q.done[k]! + dt / 150); const d = q.to[k]! - q.roll[k]!; if (d) q.roll[k] = q.roll[k]! + Math.min(d, 5.5 * dt); }
    if (q.step === STEP.Free) {
      if (q.chore === CHORE.Turn) for (let k = 0; k < q.many; k++) { const at = TONGS.take + (k < q.lay ? (k + 0.82) * TONGS.lay : q.lay * TONGS.lay + (k - q.lay + 0.55) * TONGS.turn), m = q.round[k]!; if (was < at && q.t >= at) { if (k < q.lay) { q.gone[m] = 0; q.done[m] = 0; } else q.to[m] = q.to[m]! + 2.6 + R.next(); } }
      let on = 0; for (let k = 0; k < GRILL.length; k++) on += 1 - q.gone[k]!;
      if (g?.there && on > 2 && (q.chore !== CHORE.Turn || q.t >= q.due)) { if (q.chore === CHORE.Wipe && q.t < q.due - 1) q.t = q.due - 1; else if (q.chore !== CHORE.Wipe || q.t >= q.due) { q.step = STEP.Order; q.t = 0; q.cash = hash2(g.id, 61) < 0.35; q.dress = hash2(g.id, 62) < 0.4; } } // (puts the cloth away first)
      else if (q.t >= q.due) { const r = R.next(), hands = on < 6 || (g && on < 4); let next: number = hands && q.chore !== CHORE.Turn ? CHORE.Turn : r < 0.36 ? CHORE.Turn : r < 0.56 ? CHORE.Wait : r < 0.72 ? CHORE.Wipe : r < 0.88 ? CHORE.Fold : CHORE.Phone; if (next === q.chore) next = CHORE.Wait; if (g || q.wait.length) next = next >= CHORE.Fold ? CHORE.Turn : next; this.chore(q, next); }
    } else {
      if (!g) { this.begin(q); q.t = 0; } else if (q.step === STEP.Make && was < MAKE.pick && q.t >= MAKE.pick) q.gone[q.pick] = 1;
      if (g && q.t >= STEP_T[q.step]!) { q.t = 0; if (q.step === STEP.Give) this.served(q); else { q.step += q.step === STEP.Make && !q.dress ? 2 : 1; if (q.step === STEP.Make) { let best = -1; for (let k = 0; k < GRILL.length; k++) if (!q.gone[k] && q.done[k]! > best) { best = q.done[k]!; q.pick = k; } } } }
    }
    this.spot(q, q.spots.vendor); F.x[i] = this.X; F.z[i] = this.Z; const free = q.step === STEP.Free; F.stand(i, q.yaw + this.turned(q)); F.act[i] = free && q.chore === CHORE.Fold ? ACT.Guard : free && q.chore === CHORE.Phone ? ACT.Phone : free && q.chore === CHORE.Wait ? ACT.Wait : q.step === STEP.Order || q.step === STEP.Pay || (q.step === STEP.Give && q.t > 0.9) ? ACT.Idle : ACT.Serve;
  }
  /** How far the vendor is turned to the left. */
  private turned(q: Stall): number { if (q.step === STEP.Free) return q.chore === CHORE.Turn ? -0.32 : q.chore === CHORE.Wipe ? 0.16 : 0; return q.step === STEP.Make ? (q.t < 1.4 ? 0.22 : q.t < 3.2 ? -0.26 : 0.08) : q.step === STEP.Dress ? 0.05 : 0.14; }
  /** The customer has the hot dog and makes room. */
  private served(q: Stall): void {
    const k = q.front, g = this.guests[k]!, F = this.folk; q.front = -1; q.step = STEP.Free; this.chore(q, CHORE.Wait); q.t = 3.5; g.food = FOOD.Dog; g.sauce = q.dress ? 2 : 0; F.act[g.at] = ACT.Walk;
    const wet = this.ctx.rain > 0.12; if (q.side < 0 && this.rnd.next() < (q.dress ? 0.3 : 0.86)) { q.side = k; g.state = GUEST.Side; this.spot(q, q.spots.side); this.send(g, this.X, this.Z, PASS.Blind); } else if (wet || this.rnd.next() < 0.4 || !this.meal(k)) this.leave(k);
  }

  // ------------------------------------------------------------------------------------------------ all of it

  /** Everybody at once, when the streets are filled. */
  fill(): void {
    for (const g of this.guests) { g.state = GUEST.Free; g.food = FOOD.None; }
    for (const q of this.list) {
      q.at = -1; if (q.van) { q.van.at = q.van.ready = q.van.pick = -1; q.van.orders.length = 0; } q.wait.length = 0; q.front = q.side = -1; q.next = 2 + 5 * this.rnd.next(); this.open(q, true); if (this.staff(q, true) >= 0) this.gather(q); }
  }
  /** While the streets are being filled the line is simply there, and so it is for whoever comes to a cart in a city that stands still and has not seen it since. */
  private gather(q: Stall): void {
    if (this.near(q) > SEEN) return; const F = this.folk, n = this.wanted(q); for (let j = q.wait.length; j < n; j++) { const k = this.guest(0, MAX); if (k < 0) break; const x = q.line[j * 2]!, z = q.line[j * 2 + 1]!, i = F.hire(x, z, 0, 0, 0, F.someone(x, z, true)); if (i < 0) { this.room(); break; } const g = this.take(k, q, i, GUEST.Line); g.place = j; q.wait.push(k); this.queue(g, q, j); F.yaw[i] = clamp(Math.atan2(x - this.X, z - this.Z), -4, 4); }
  }
  update(dt: number): void {
    for (const q of this.list) { this.open(q, false); const quiet = this.ctx.quiet, i = this.staff(q, quiet), d = this.near(q); q.ripe = still(dt) && !quiet && (q.ripe || d > SEEN); if (i < 0) { if (q.step) q.step = STEP.Free; continue; } if (quiet || (q.ripe && d <= SEEN)) { this.gather(q); if (q.wait.length >= this.wanted(q) || d < 75) q.ripe = false; /* (where the streets are full it takes some pictures) */ } else if (d < SEEN) this.call(q, dt); this.work(q, i, dt); }
    for (let k = 0; k < this.guests.length; k++) { const g = this.guests[k]!; if (g.state !== GUEST.Free || g.food) this.customer(k, dt); }
  }
}
/** Whoever makes a cone of ice cream turns back to the window after so many seconds. */ const FETCH_BACK = 4.3;
/** The look with which `choose` in world/crowd.ts takes somebody at the share r (0..1) of the list of those who work here. */
const crewLook = (id: number, r: number): number => (((r - (Math.imul(id + 1, 2654435761) >>> 0) / 4294967296) % 1) + 1) % 1;
