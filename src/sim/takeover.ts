/**
 * Cars of traffic in other hands: whoever is waved at stops, the visitor drives off with the car, and 25 seconds after they have got out its own driver is back at the wheel, finds the way
 * to the nearest lane and joins the others again. The same goes for whoever has been pushed out of their lane. Its number, and so its looks and the people inside, stay the same all the way.
 */
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import { swingIn } from './bays.ts';
import type { Ctx } from './ctx.ts';
import { Finder, SPACE, type Box, type Shape, type Way } from './findway.ts';
import type { Flow } from './flow.ts';
import type { Kerb } from './kerb.ts';
import { between, isOwn, type Own, type Owned } from './own.ts';
import type { Parked } from './parked.ts';
import type { Peds } from './peds.ts';
import { lockOf, type Traffic } from './traffic.ts';
import { DIMS, LIGHT, VFLAG, VT } from './types.ts';
import { clamp, hypot, still, wrap } from './util.ts';

/** Seconds until the driver has the car back. */ export const BACK = 25;
/** m/s forwards and backwards, m/s² away and to a stop, radians a second at the front wheels. */ const PACE = 3.4, REVERSE = 1.7, AWAY = 1.2, STOP = 2.2, WHEEL = 0.95;
/** Somebody who has been waved at waits so long, seconds, and as long as the visitor is no farther away than that, m. */ const PATIENCE = 12, NEAR = 15;
/** What it keeps from others that stand, m, and from those it has to squeeze past. */ const SIDE = 0.2, TIGHT = 0.03; /** Two that have been pushed into each other and touch only come apart if a corner may scrape along: after a few tries so deep, m. */ const SCRAPE = 0.04, /** and after more tries, m: these are boxes, and the corners of real cars are rounder than that */ DEEP = 0.12, /** and at once if they are no farther apart than that, m. */ TOUCH = 0.05;
/** After so many seconds of waiting people close by have seen that it wants to go, and keep out of its way (Owned.dodge): they count where they are, not where their next step would take them, or both would wait for each other. It creeps past them at so many m/s, so far away, m. */ const SEEN = 2, CREEP = 0.8, PAST = 0.3; /** And so many seconds after it is one of traffic again they still do. */ const LEAVE = 6;
/** How little room is enough between two that stand one behind the other, m. */ const BUMPER = 0.6;

interface Trip { /** 0 looks for a way, 1 on it, 2 waits for a gap */ phase: 0 | 1 | 2; seek: Generator<void, Way | null> | null; way: Way | null; /** Metres along it, and speed, always positive. */ s: number; v: number; steer: number; wait: number; /** For whom, for the tests. */ why: string; /** It has honked; and it looks for a way round whoever stands about. */ told: boolean; round: boolean; tries: number; at: [number, number, number]; yF: number; yR: number; next: number; /** Lanes round about, if one of them is on a ramp or higher. */ up: number[] }

export class Takeover {
  /** What is solid for a car at the height of the bumper, from the page; without it what is in the way of people on foot. */ solid: ((x: number, z: number, r: number, y: number) => boolean) | null = null; private y = 0;
  private readonly finder: Finder; private readonly trips = new Map<number, Trip>(); /** One search at a time. */ private busy: Trip | null = null;
  /** Who has been waved at, since when. */ private called = 0; private since = 0; private readonly boxes: Box[] = [];
  constructor(private readonly tr: Traffic, private readonly flow: Flow, private readonly ctx: Ctx, private readonly own: Owned, private readonly folk: Peds, private readonly parked: Parked, private readonly kerb: Kerb | null) {
    const w = folk.w; this.finder = new Finder(tr.net, (x, z, r) => (this.solid ? this.solid(x, z, r, this.y) : w.noGo.at(x, z) || w.noGo.at(x + r * 0.7, z) || w.noGo.at(x - r * 0.7, z) || w.noGo.at(x, z + r * 0.7) || w.noGo.at(x, z - r * 0.7) || w.bump(x, z, r)), (x, z) => ctx.road.at(x, z));
  }

  // ------------------------------------------------------------------------------------------------ waving at somebody
  private slot(id: number): number { const t = this.tr; for (let v = 0; v < t.hi; v++) if (t.alive[v] && t.id[v] === id) return v; return -1; }
  /** Can that one be taken over? */ can(id: number): boolean { if (isOwn(id)) return this.own.list.some((o) => o.id === id && !o.mine && !o.loose); const t = this.tr, v = this.slot(id); return v >= 0 && t.tram[v]! < 0 && t.type[v] !== VT.Cyclist && v !== t.urgent; }
  /** Has it been waved at, and not driven on since? */ calls(id: number): boolean { return this.called !== 0 && this.called === id; }
  /** The one with this number stops for the visitor, wherever it is. */
  hail(id: number): boolean { const t = this.tr; if (isOwn(id)) { if (!this.can(id)) return false; this.letGo(); this.called = id; this.since = this.ctx.clock; return true; } const v = this.slot(id); if (v < 0 || t.tram[v]! >= 0 || v === t.urgent) return false; this.called = id; this.since = this.ctx.clock; t.held = v; t.heldId = id; return true; }
  letGo(): void { this.called = 0; this.tr.held = -1; }
  /** The visitor has got into something else: whoever stopped for them drives on. */ forget(): void { this.letGo(); }
  /** The driver hands over the wheel: the vehicle leaves its lane and belongs to the visitor. */
  relieve(id: number): Own | null { if (isOwn(id)) { const o = this.own.list.find((q) => q.id === id && !q.mine) ?? null; if (o) { this.end(o); this.letGo(); o.mine = o.driven = true; o.loose = false; o.rest = BACK; o.left = 0; } return o; } const o = this.unlane(id); if (o) { this.letGo(); o.mine = o.driven = true; } return o; }
  private unlane(id: number): Own | null {
    const t = this.tr, v = this.slot(id); if (v < 0 || t.tram[v]! >= 0 || t.type[v] === VT.Cyclist) return null; if (t.moor[v]) t.unmoor(v); // (whoever waits for it at the kerb waits for another one)
    const o = this.own.add(t.type[v]!, t.x[v]!, t.y[v]!, t.z[v]!, t.yaw[v]!, t.tint[v]!, null, -1, id), s = Math.sin(o.yaw), c = Math.cos(o.yaw), u = still(this.ctx.dt) ? 0 : t.vel[v]!; /* (where the city stands still nobody brings any speed along) */ o.dist = t.dist[v]!; o.steer = t.steer[v]!; o.pitch = t.pitch[v]!; o.speed = u; o.vx = -s * u; o.vz = -c * u; o.rest = BACK;
    o.from = { id, lampAt: t.lampAt[v]!, hired: t.hired[v]!, care: t.care[v]!, cross: false, hoot: 0 }; this.flow.remove(v); return o;
  }
  /** Something is pushed that stood parked, waited in traffic or was left here: from now on it can slide. */
  loosen(id: number): Own | null {
    let o = this.own.list.find((q) => q.id === id) ?? null; if (o) { if (o.mine) return null; } else if (id >= 0xc0000000) return null; /* (the crews of building sites: sim/works.ts) */ else if (id >= 0x80000000) { const slot = id & 0x7fffffff; if (this.kerb && this.kerb.find(id) >= 0) return null; o = this.own.take(slot); o.flags = VFLAG.Empty; } else o = this.unlane(id);
    if (!o) return null; o.mine = false; o.driven = false; o.loose = true; o.wants = 0; this.end(o); if (o.from) { if (!o.from.cross && !(o.flags & VFLAG.Empty)) o.from.hoot = 0.35 + 0.5 * o.from.care; o.from.cross = true; o.rest = o.flags & VFLAG.Empty ? Math.max(o.rest, 2) : 1.6 + 2.2 * o.from.care; o.left = 0; } return o;
  }

  // ------------------------------------------------------------------------------------------------ the way back
  private end(o: Own): void { const T = this.trips.get(o.id); if (!T) return; if (this.busy === T) this.busy = null; this.trips.delete(o.id); }
  update(dt: number): void {
    const t = this.tr, c = this.ctx;
    if (this.called && isOwn(this.called)) { const o = this.own.list.find((q) => q.id === this.called); if (!o || o.mine || c.clock - this.since > PATIENCE || (c.playerOn && hypot(c.px - o.x, c.pz - o.z) > NEAR)) this.letGo(); } else if (this.called) { const v = t.held; if (v < 0 || !t.alive[v] || t.id[v] !== this.called) this.letGo(); else if (c.clock - this.since > PATIENCE || (c.playerOn && hypot(c.px - t.x[v]!, c.pz - t.z[v]!) > Math.max(NEAR, 4 + t.vel[v]! * 2.5))) this.letGo(); }
    this.follow();
    if (this.trips.size) for (const [id, T] of this.trips) if (!this.own.list.some((o) => o.id === id && !o.mine)) { if (this.busy === T) this.busy = null; this.trips.delete(id); }
    for (let i = this.own.list.length - 1; i >= 0; i--) {
      const o = this.own.list[i]!; if (o.mine || !o.from) continue; if (o.from.hoot > 0 && (o.from.hoot -= dt) <= 0) { o.from.hoot = -1; if (!c.quiet) c.emit('horn', o.x, o.z); } if (o.loose) { this.end(o); o.left = 0; continue; }
      if (!o.driven && o.left < o.rest) { if (o.left < 1) continue; } // (the driver may think about the way meanwhile)
      let T = this.trips.get(o.id); if (!T) { T = { phase: 0, seek: null, way: null, s: 0, v: 0, steer: o.steer, wait: 0, why: '', told: false, round: false, tries: 0, at: [o.x, o.z, o.yaw], yF: o.y, yR: o.y, next: 0, up: [] }; this.trips.set(o.id, T); }
      if (!o.driven && o.left >= o.rest) this.seat(o);
      if (T.tries > 6 && hypot(o.x - this.ctx.x, o.z - this.ctx.z) > 60 && this.ctx.hidden(o.x, o.z, 60, 300)) { this.end(o); this.own.drop(i); continue; } // (it never found out)
      if (T.phase === 0) this.think(o, T); else if (o.driven) this.drive(o, T, dt);
      if (o.driven && o.from && this.trips.has(o.id)) this.show(o, T);
    }
  }
  /** Whoever has just gone back into traffic, where it is now. */
  private follow(): void {
    const w = this.own, L = w.leaving, t = this.tr; for (let k = L.length - 1; k >= 0; k--) { const { o, until } = L[k]!, v = this.ctx.clock < until ? this.slot(o.from!.id) : -1; if (v < 0) { L.splice(k, 1); continue; } const u = t.vel[v]!; o.x = t.x[v]!; o.y = t.y[v]!; o.z = t.z[v]!; o.yaw = t.yaw[v]!; o.steer = t.steer[v]!; o.speed = u; o.vx = -Math.sin(o.yaw) * u; o.vz = -Math.cos(o.yaw) * u; }
    w.around = L.length ? [...w.list, ...L.map((q) => q.o)] : w.list;
  }
  /** Back at the wheel. */
  private seat(o: Own): void { o.driven = true; o.flags &= ~VFLAG.Empty; if (o.from!.cross && o.from!.hoot >= 0 && !this.ctx.quiet) this.ctx.emit('horn', o.x, o.z); }
  private shape(o: Own): Shape { const d = DIMS[o.type]!; return { len: d.length, hw: d.width / 2, wb: d.wheelbase, oh: d.overhang, bend: Math.tan(lockOf(o.type) * 0.86) / d.wheelbase, full: d.width / 2, keep: SIDE, scrape: SCRAPE }; }
  private rear(o: Own, c: Shape): [number, number] { const k = c.len / 2 - c.oh - c.wb; return [o.x - Math.sin(o.yaw) * k, o.z - Math.cos(o.yaw) * k]; }
  private think(o: Own, T: Trip): void {
    if (T.next > this.ctx.clock || (this.busy && this.busy !== T)) return; if (hypot(o.x - T.at[0], o.z - T.at[1]) + Math.abs(wrap(o.yaw - T.at[2])) > 0.05) { T.seek = null; T.at = [o.x, o.z, o.yaw]; }
    if (!T.seek) { this.busy = T; const c = this.shape(o), [x, z] = this.rear(o, c); c.keep = (T.round ? TIGHT : SIDE) + 0.03; if (T.tries > 2) { c.hw *= 0.75; c.scrape = DEEP; } /* (better a scratch than stuck for good) */ this.gather(o, T.round); this.survey(o, T); this.y = Math.abs(o.y) > 1.5 || !Number.isNaN(this.raised(T, o.x, o.z, o.y)) ? o.y : 0; T.seek = this.finder.search(x, z, o.yaw, this.y, c, this.boxes, (el) => this.tr.shutAt[el]! > 0); }
    const r = T.seek.next(); if (!r.done) return; T.seek = null; this.busy = null; if (r.value) { T.way = r.value; T.s = 0; T.v = 0; T.wait = 0; T.phase = 1; const tilt = (Math.tan(o.pitch) * DIMS[o.type]!.wheelbase) / 2; T.yF = o.y + tilt; T.yR = o.y - tilt; } else { T.tries++; T.round = T.tries % 2 === 1; T.next = this.ctx.clock + Math.min(12, 2 + 3 * T.tries); } // no way out of there: it looks again a little later, others move meanwhile
  }
  /** Is it on a ramp, or beside one? */
  private survey(o: Own, T: Trip): void { const n = this.tr.net, L = T.up; L.length = 0; let high = false; for (let e = 0; e < n.n; e++) { if (hypot(n.cx[e]! - o.x, n.cz[e]! - o.z) > n.cr[e]! + 45) continue; L.push(e); for (let i = n.p0[e]!, m = i + n.pn[e]!; !high && i < m; i++) if (Math.abs(n.Y[i]!) > 0.02) high = true; } if (!high) L.length = 0; }
  /** Height of the raised road at a place, for somebody at about that height; NaN: there is none, or a street on the ground is nearer. */
  private raised(T: Trip, x: number, z: number, y: number): number {
    const n = this.tr.net; let best = 6, h = NaN; for (const e of T.up) for (let i = n.p0[e]!, m = i + n.pn[e]! - 1; i < m; i++) {
      const ax = n.X[i]!, az = n.Z[i]!; if (Math.abs(ax - x) > 12 || Math.abs(az - z) > 12) continue; const dx = n.X[i + 1]! - ax, dz = n.Z[i + 1]! - az, l = dx * dx + dz * dz || 1, u = ((x - ax) * dx + (z - az) * dz) / l, t = clamp(u, 0, 1), d = hypot(ax + dx * t - x, az + dz * t - z); if (d >= best) continue;
      const Y = n.Y[i]! + (n.Y[i + 1]! - n.Y[i]!) * t; if (Math.abs(Y - y) > 0.45) continue; best = d; h = Y; }
    return Math.abs(h) > 0.02 ? h : NaN;
  }
  /** Everything with wheels that stands about. */
  private gather(o: Own, all: boolean): void {
    const B = this.boxes, p = this.parked, t = this.tr; B.length = 0; const add = (x: number, z: number, yaw: number, type: number, len = DIMS[type]!.length, wid = DIMS[type]!.width): void => { if (Math.abs(x - o.x) > 44 || Math.abs(z - o.z) > 44) return; B.push({ x, z, yaw, hl: len / 2, hw: wid / 2 }); };
    for (let k = 0; k < p.n; k++) { const i = p.shown[k]!; add(p.x[i]!, p.z[i]!, p.yaw[i]!, p.type[i]!); } const K = this.kerb; if (K) for (let i = 0; i < K.n; i++) add(K.x[i]!, K.z[i]!, K.yaw[i]!, K.type[i]!);
    for (const q of this.own.list) if (q !== o) add(q.x, q.z, q.yaw, q.type); for (let v = 0; v < t.hi; v++) if (t.alive[v] && (t.wait[v]! > (all ? 3 : 25) || (all && t.vel[v]! < 0.3 && hypot(t.x[v]! - o.x, t.z[v]! - o.z) < 10 + t.len[v]! / 2)) && Math.abs(t.y[v]! - o.y) < 2) add(t.x[v]!, t.z[v]!, t.yaw[v]!, t.type[v]!, t.len[v]!, t.wid[v]!); /* (a streetcar is longer than its front) */
    if (all) { const F = this.folk; for (let j = 0; j < F.n; j++) if (F.speed[j]! < 0.15 && Math.abs(F.y[j]! - o.y) < 1.4 && hypot(F.x[j]! - o.x, F.z[j]! - o.z) < 14) B.push({ x: F.x[j]!, z: F.z[j]!, yaw: 0, hl: 0.3, hw: 0.3 }); }
  }

  /** Metres that are free on the way ahead. People and whoever has the right of way come first; after a while others let it in. */
  private room(o: Own, T: Trip, c: Shape): number {
    const w = T.way!, i0 = Math.min(w.n - 1, Math.floor(T.s / SPACE)), dir = w.dir[i0]!, far = 2.5 + T.v * 2.2 + (T.v * T.v) / 2, k = c.len / 2 - c.oh - c.wb, t = this.tr, F = this.folk, bold = clamp(1 - T.wait / 14, 0.25, 1);
    const cars: number[] = []; for (let v = 0; v < t.hi; v++) if (t.alive[v] && Math.abs(t.x[v]! - o.x) < 46 && Math.abs(t.z[v]! - o.z) < 46 && Math.abs(t.y[v]! - o.y) < 2) cars.push(v);
    const men: number[] = []; for (let j = 0; j < F.n; j++) if (Math.abs(F.y[j]! - o.y) < 1.4 && Math.abs(F.x[j]! - o.x) < 11 && Math.abs(F.z[j]! - o.z) < 11) men.push(j);
    for (let i = i0 + 1; i < w.n && w.dir[Math.max(0, i - 1)] === dir; i++) {
      const d = i * SPACE - T.s; if (d > far) break; const s = Math.sin(w.yaw[i]!), q = Math.cos(w.yaw[i]!), x = w.x[i]! + s * k, z = w.z[i]! + q * k, after = d / Math.max(1.3, T.v); // where its middle will be, and when
      const to = (px: number, pz: number): number => { const dx = px - x, dz = pz - z; return hypot(Math.max(0, Math.abs(-s * dx - q * dz) - c.len / 2), Math.max(0, Math.abs(q * dx - s * dz) - c.hw)); };
      /** Whoever is close already is only in the way if it gets closer still. */ const closer = (g: number, limit: number, px: number, pz: number): boolean => g < limit && g < Math.max(0, this.own.apart(o, px, pz)) - 0.03;
      for (const j of men) { const seen = T.wait > SEEN && this.own.apart(o, F.x[j]!, F.z[j]!) < 3, e = seen ? 0 : Math.min(after, 1.6), px = F.x[j]! + F.vx[j]! * e, pz = F.z[j]! + F.vz[j]! * e; if (closer(to(px, pz), T.round && F.speed[j]! < 0.15 ? 0.26 : seen ? PAST : 0.5, px, pz)) { T.why = 'somebody on foot'; return Math.max(0, d - 0.9); } }
      if (this.ctx.playerOn && to(this.ctx.px, this.ctx.pz) < 0.7) { T.why = 'the visitor'; return Math.max(0, d - 1); }
      for (const v of cars) { const V = t.vel[v]!, yaw = t.yaw[v]!, l = t.len[v]! / 2; if (V > 0.5) { const e = Math.min(3.2, after), hx = -Math.sin(yaw), hz = -Math.cos(yaw), r = t.wid[v]! / 2 + 0.35, span = 2 * (l - 0.45) + (V > 1 ? V * 1.6 * bold : 0), n = Math.ceil(span / 0.75); for (let b = 0; b <= n; b++) { const m = -l + 0.45 + (span * b) / n; if (to(t.x[v]! + hx * (V * e + m), t.z[v]! + hz * (V * e + m)) < r) { T.why = 'a car that comes'; return Math.max(0, d - 1); } } }
        if (this.meets(o, x, z, w.yaw[i]!, c, t.x[v]!, t.z[v]!, yaw, l, t.wid[v]! / 2, T.round ? TIGHT : SIDE, V > 0.5 ? 0 : T.tries)) { T.why = V > 0.5 ? 'a car that comes' : 'a car that stands'; return Math.max(0, d - (T.round ? 0.5 : 0.8)); } }
      for (const p of this.own.list) if (p !== o && Math.abs(p.y - o.y) < 2 && Math.abs(p.x - x) < 15 && Math.abs(p.z - z) < 15) { const e = Math.min(after, 1); if (this.meets(o, x, z, w.yaw[i]!, c, p.x, p.z, p.yaw, p.hl, p.hw, T.round ? TIGHT : SIDE, T.tries) || (hypot(p.vx, p.vz) > 0.2 && this.meets(o, x, z, w.yaw[i]!, c, p.x + p.vx * e, p.z + p.vz * e, p.yaw, p.hl, p.hw, SIDE))) { T.why = 'another one left'; return Math.max(0, d - 0.6); } }
    }
    return far;
  }
  /** Would it touch that one if its middle were at x, z? Whoever is close already is only in the way if it gets closer still. */
  private meets(o: Own, x: number, z: number, yaw: number, c: Shape, X: number, Z: number, turned: number, hl: number, hw: number, keep: number, tries = 0): boolean {
    const h = hypot(X - x, Z - z); if (h > c.len / 2 + hl + 2) return false; const g = between(x, z, yaw, c.len / 2, c.hw, X, Z, turned, hl, hw); if (g >= keep) return false; const now = between(o.x, o.z, o.yaw, o.hl, o.hw, X, Z, turned, hl, hw); return g < (tries > 3 || now < TOUCH ? (tries > 2 ? -DEEP : -SCRAPE) : keep) && g < now - 0.01;
  }
  /** Would the next step take it into somebody, or deeper? Then it is not made, whatever `room` said. */
  private bumps(o: Own, c: Shape, x: number, z: number, yaw: number, tries: number): boolean {
    const t = this.tr, l = c.len / 2, scrape = tries > 2 ? DEEP : SCRAPE, least = tries > 3 ? -scrape : 0, into = (X: number, Z: number, a: number, hl: number, hw: number): boolean => { if (Math.abs(X - x) > l + hl || Math.abs(Z - z) > l + hl) return false; const g = between(x, z, yaw, l, c.hw, X, Z, a, hl, hw); if (g >= least) return false; const now = between(o.x, o.z, o.yaw, l, c.hw, X, Z, a, hl, hw); return g < now && (now >= TOUCH || g < -scrape); };
    for (let v = 0; v < t.hi; v++) if (t.alive[v] && Math.abs(t.y[v]! - o.y) < 2 && into(t.x[v]!, t.z[v]!, t.yaw[v]!, t.len[v]! / 2, t.wid[v]! / 2)) return true; for (const p of this.own.list) if (p !== o && Math.abs(p.y - o.y) < 2 && into(p.x, p.z, p.yaw, p.hl, p.hw)) return true; return false;
  }
  /** Traffic keeps to its lane and looks ahead, not beside it: is nobody there while it swings over? */
  private clear(o: Own, T: Trip, c: Shape, el: number, s: number, off: number): boolean {
    const t = this.tr, F = this.folk, D = Math.max(6, swingIn(off, c.len)), k = c.len / 2 - c.oh - c.wb; let [rx, rz] = this.rear(o, c);
    const men: number[] = [], cars: number[] = []; for (let j = 0; j < F.n; j++) if (Math.abs(F.y[j]! - o.y) < 1.4 && Math.abs(F.x[j]! - o.x) < 20 && Math.abs(F.z[j]! - o.z) < 20) men.push(j); for (let v = 0; v < t.hi; v++) if (t.alive[v] && t.el[v] !== el && Math.abs(t.y[v]! - o.y) < 2 && Math.abs(t.x[v]! - o.x) < 40 && Math.abs(t.z[v]! - o.z) < 40) cars.push(v);
    for (let d = 1; d <= Math.min(D, 9); d += 1) {
      const p = clamp(d / D, 0, 1), w = off * (1 - p * p * p * (p * (p * 6 - 15) + 10)), when = d / Math.max(1.2, (T.v + Math.sqrt(T.v * T.v + 3 * d)) / 2); t.sample(el, s + d); const fx = t.P[0]! - t.P[4]! * w, fz = t.P[2]! + t.P[3]! * w, h = hypot(fx - rx, fz - rz) || 1, hx = (fx - rx) / h, hz = (fz - rz) / h; rx = fx - hx * c.wb; rz = fz - hz * c.wb; const x = rx - hx * k, z = rz - hz * k, yaw = Math.atan2(-hx, -hz);
      if (d < 7) for (const j of men) { const e = Math.min(when, 2.5), dx = F.x[j]! + F.vx[j]! * e - x, dz = F.z[j]! + F.vz[j]! * e - z; if (hypot(Math.max(0, Math.abs(hx * dx + hz * dz) - c.len / 2), Math.max(0, Math.abs(hx * dz - hz * dx) - c.hw)) < 0.4) { T.why = 'somebody on foot'; return false; } }
      for (const v of cars) { const V = t.vel[v]!, a = t.yaw[v]!, X = t.x[v]! - Math.sin(a) * V * when, Z = t.z[v]! - Math.cos(a) * V * when; if (this.meets(o, x, z, yaw, c, X, Z, a, t.len[v]! / 2, t.wid[v]! / 2, V > 0.5 ? SIDE + 0.1 : TIGHT, V > 0.5 ? 0 : T.tries)) { T.why = V > 0.5 ? 'one that passes' : 'one beside the lane'; return false; } }
      for (const p of this.own.list) if (p !== o && Math.abs(p.y - o.y) < 2 && this.meets(o, x, z, yaw, c, p.x, p.z, p.yaw, p.hl, p.hw, TIGHT, T.tries)) { T.why = 'another one left'; return false; }
    }
    return true;
  }
  private drive(o: Own, T: Trip, dt: number): void {
    const w = T.way!, c = this.shape(o), end = (w.n - 1) * SPACE; let i = Math.min(w.n - 1, Math.floor(T.s / SPACE)); const dir = w.dir[i]!; let stop = end; for (let j = i; j < w.n - 1; j++) if (w.dir[j] !== dir) { stop = j * SPACE; break; }
    const last = stop === end, gap = last && end - T.s < 2 + T.v * T.v && this.join(o, T, c, false); if (gap && end - T.s < 0.5 && this.join(o, T, c, true)) return; /* (traffic takes this step) */ const left = stop - T.s, room = this.room(o, T, c);
    // what the front wheels should do a moment from now, and what the road and the wheels allow
    const ahead = (m: number): number => w.bend[Math.max(0, Math.min(w.n - 1, Math.floor((T.s + m) / SPACE)))]!, want = left < 0.06 && !last ? w.bend[Math.min(w.n - 1, Math.round(stop / SPACE))]! : ahead(Math.min(left - 0.02, 0.25 + T.v * 0.45));
    const off = Math.abs(Math.atan(want * c.wb) - T.steer); let v = Math.min(dir > 0 ? PACE : REVERSE, Math.sqrt(1.3 / Math.max(0.05, Math.abs(want))), Math.sqrt(2 * STOP * 0.6 * Math.max(0, left)) + (gap ? 2.2 : 0), Math.sqrt(2 * STOP * 0.7 * room)); if (off > 0.12) v = Math.min(v, off > 0.5 ? (T.v > 0.3 ? 0.5 : 0.12) : 1.1); if (T.wait > SEEN && T.why === 'somebody on foot') v = Math.min(v, CREEP); if (room < 0.05 || this.called === o.id) v = 0;
    T.v += clamp(v - T.v, -STOP * 1.6 * dt, AWAY * dt); if (T.v < 0.02 && v < 0.02) T.v = 0; if (T.v < 0.1 && room < 0.6) T.wait += dt; else if (T.v > 0.5) T.wait = Math.max(0, T.wait - dt * 0.5);
    // back onto the line that was found, with wheels that take time to turn
    const f = Math.max(0, Math.min(w.n - 1.001, T.s / SPACE)), a = Math.floor(f), g = f - a, px = w.x[a]! + ((w.x[a + 1] ?? w.x[a]!) - w.x[a]!) * g, pz = w.z[a]! + ((w.z[a + 1] ?? w.z[a]!) - w.z[a]!) * g, pa = w.yaw[a]! + ((w.yaw[a + 1] ?? w.yaw[a]!) - w.yaw[a]!) * g; let [x, z] = this.rear(o, c);
    const sn = Math.sin(pa), cs = Math.cos(pa), ex = x - px, ez = z - pz, right = cs * ex - sn * ez, on = (-sn * ex - cs * ez) * dir, turn = wrap(o.yaw - pa), bend = want + dir * -1.1 * turn + 0.34 * right, steer = clamp(Math.atan(clamp(bend, -c.bend * 1.12, c.bend * 1.12) * c.wb), -1.1, 1.1);
    T.steer += clamp(steer - T.steer, -WHEEL * dt, WHEEL * dt); const u = T.v * dir, da = ((u * Math.tan(T.steer)) / c.wb) * dt, am = o.yaw + da / 2; x -= Math.sin(am) * u * dt; z -= Math.cos(am) * u * dt; const yaw = wrap(o.yaw + da), k = c.len / 2 - c.oh - c.wb; T.s = Math.min(stop + (last ? 0 : 1e-6), T.s + T.v * dt + clamp(on, -0.3, 0.3) * Math.min(1, 3 * dt) * (T.v > 0.05 ? 1 : 0));
    if (T.v > 0 && this.bumps(o, c, x + Math.sin(yaw) * k, z + Math.cos(yaw) * k, yaw, T.tries)) { T.v = 0; o.speed = o.vx = o.vz = 0; T.wait += dt; T.why = 'touching somebody'; } else {
    o.yaw = yaw; o.x = x + Math.sin(yaw) * k; o.z = z + Math.cos(yaw) * k; o.speed = u; o.vx = -Math.sin(yaw) * u; o.vz = -Math.cos(yaw) * u; o.dist += u * dt; o.steer = T.steer; o.rock += (clamp((v - T.v) * 0.004, -0.012, 0.01) * dir - o.rock) * Math.min(1, 4 * dt); this.stand(o, T, c, x, z, dt); }
    if (!last && stop - T.s < 0.05 && T.v < 0.16) { T.s = stop + 1e-3; T.v = 0; } // the other gear
    if (last && !gap && end - T.s < 0.12 && T.v < 0.1) T.wait += dt;
    // somebody is in the way: a honk, people make room, and after a while it looks for a way round them
    const foot = T.why === 'somebody on foot'; o.wants = foot && ((room < 1.5 && T.v < 0.4) || T.wait > SEEN) ? dir * 2.5 : 0; if (T.wait > 4 && room < 0.6 && !T.told) { T.told = true; if (!this.ctx.quiet) this.ctx.emit('horn', o.x, o.z); }
    if (T.wait > (room < 0.6 ? (foot ? 9 : 6) : 24)) { T.round = true; T.told = false; T.phase = 0; T.way = null; T.wait = 0; T.v = 0; o.wants = 0; o.speed = o.vx = o.vz = 0; T.tries++; } i = 0;
  }
  /** Up and down kerbs, with springs. */
  private stand(o: Own, T: Trip, c: Shape, x: number, z: number, dt: number): void {
    const h = (px: number, pz: number, y: number): number => { const r = T.up.length ? this.raised(T, px, pz, y) : NaN; return r === r ? r : Math.abs(o.y) > 1.5 ? y : this.ctx.road.at(px, pz) ? 0 : CURB_H + landAt(px, pz); }, s = Math.sin(o.yaw), q = Math.cos(o.yaw), k = 1 - Math.exp(-dt * 16);
    T.yR += (h(x, z, T.yR) - T.yR) * k; T.yF += (h(x - s * c.wb, z - q * c.wb, T.yF) - T.yF) * k; o.y = (T.yF + T.yR) / 2; o.pitch = Math.atan2(T.yF - T.yR, c.wb);
  }
  private show(o: Own, T: Trip): void {
    const c = this.ctx, w = T.way; let l = c.dim > 0.12 + o.from!.lampAt * 0.5 ? LIGHT.Head : 0; if (T.phase === 1 && (T.v < 0.05 || o.rock < -0.004)) l |= LIGHT.Brake; if (o.type === VT.Taxi && !o.from!.hired) l |= LIGHT.Sign;
    if (w && w.dir[Math.min(w.n - 1, Math.floor(T.s / SPACE))]! > 0) l |= w.off > 0.4 || T.steer > 0.12 ? LIGHT.Left : w.off < -0.4 || T.steer < -0.12 ? LIGHT.Right : 0; o.lights = l;
  }

  /** Into the lane, rolling, if there is a gap: is there one, or (`go`) do it. */
  private join(o: Own, T: Trip, c: Shape, go: boolean): boolean {
    const t = this.tr, w = T.way!, el = w.el, fx = o.x - Math.sin(o.yaw) * (c.len / 2 - c.oh), fz = o.z - Math.cos(o.yaw) * (c.len / 2 - c.oh); let s = w.s, off = 0; for (let k = 0; k < 3; k++) { t.sample(el, s); const dx = fx - t.P[0]!, dz = fz - t.P[2]!; s += dx * t.P[3]! + dz * t.P[4]!; off = -dx * t.P[4]! + dz * t.P[3]!; }
    const front = s + c.oh, V = T.v, easy = T.wait > 8 ? 0.6 : 1, turn = wrap(o.yaw - Math.atan2(-t.P[3]!, -t.P[4]!)), askew = Math.abs(off) > 0.6 || Math.abs(turn) > 0.14; if (front > t.net.len[el]! - 1 || Math.abs(off) > 3) { T.why = 'the lane ends'; return false; }
    for (let v = 0; v < t.hi; v++) { // those in the lane, and those who come into it
      if (!t.alive[v]) continue; let at = NaN; if (t.el[v] === el) at = t.odo[v]! - t.base[v]!; else { if (hypot(t.x[v]! - o.x, t.z[v]! - o.z) > 70) continue; let d = t.odo[v]! - t.base[v]! - t.net.len[t.el[v]!]!; for (let k = 0; k < 4; k++) { const R = t.route[v * 4 + k]!; if (R < 0) break; if (R === el) { at = d; break; } d -= t.net.len[R]!; } }
      if (at !== at) continue; const U = t.vel[v]!; if (at > front - Math.min(1, c.len * 0.5)) { if (at - t.len[v]! - front < (U < 0.2 ? BUMPER / 2 : BUMPER) + Math.max(0, V - U) * 1.2 + (askew && U < 1.5 ? 4 : 0) /* (or it would stand half in the lane beside it) */) { T.why = 'one ahead in the lane'; return false; } } else if (U < 0.2) continue; /* (whoever stands behind it, or half beside it, waits) */ else if (front - c.len - at < BUMPER + (Math.max(0, U - V) * 1.4 + Math.max(0, (U * U - V * V) / 5)) * easy) { T.why = 'one behind in the lane'; return false; }
    }
    if (off > 0.8 && t.bikeBeside(el, front - c.len - 2, front + 5, 3, true)) { T.why = 'a bicycle'; return false; } const nose = off - Math.sin(turn) * c.oh, tail = off + Math.sin(turn) * (c.len - c.oh), R = Math.max(nose, tail) + c.hw, L = c.hw - Math.min(nose, tail), onR = t.half(el, true, R), onL = t.half(el, false, L), N = R > L && onR >= 0 ? onR : onL >= 0 ? onL : onR; if ((onR >= 0 && !t.lets(el, onR, front, c.len, V, easy)) || (onL >= 0 && !t.lets(el, onL, front, c.len, V, easy))) { T.why = 'one that passes'; return false; } if (!this.clear(o, T, c, el, s, off)) return false; if (!go) return true;
    const id = t.nextId; t.nextId = o.from!.id; this.own.but = o; const v = t.spawn(o.type, el, front, V); this.own.but = null; t.nextId = id; if (v < 0) return false; const f = o.from!; t.came[v] = 1; t.tint[v] = o.tint; t.lampAt[v] = f.lampAt; t.dist[v] = o.dist; t.hired[v] = f.hired; if (!t.hot[v]) t.care[v] = f.care;
    const [rx, rz] = this.rear(o, c); t.leave(v, off, Math.max(6, swingIn(off, c.len)), fx, fz, rx, rz, clamp(T.steer, -0.6, 0.6)); if (N >= 0) t.shade(v, N); t.rock[v] = o.rock; if (f.cross) t.slight(v); if (o.type === VT.Bus) this.flow.buses++; this.end(o); this.own.drop(this.own.list.indexOf(o), true); o.wants = 0.8; this.own.leaving.push({ o, until: this.ctx.clock + LEAVE }); return true;
  }
}
