/** The mayor on the square in front of City Hall: talks with those who stand around, shakes a hand, has a word with somebody from the office and strolls on to another corner of the square; a wave only now and then. After a while both walk off. A type like the others, never a certain person. */
import type { EncounterPlace } from '../shared/encounter-places.ts';
import { ACT, WHO } from '../sim/types.ts';
import { PASS } from '../sim/peds.ts';
import type { Rand } from '../sim/util.ts';
import { SHAKE } from './asks.ts';
import { Actor, Audience, CLOSE, DO, FAR, NEAR, toward, type Eye, type Look, type Motions, type Onlooker, type Scene, type Show, type Town, type V3 } from './encounter-people.ts';

/** Short dark hair and a bright red blazer that can be seen across the square; the other one in grey. */
const FIGURE: Look = { body: 'w01', top: 0xb3202c, legs: 0x1c1d20, hair: 0x15110f }, OFFICE: Look = { body: 'g01', top: 0x4a4e55, legs: 0x2b2d31 };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Where the other one may stand: metres to the side and behind. */ const POSTS = [[1.15, 0.45], [-1.15, 0.45], [1.3, 0.1], [-1.3, 0.1]] as const;
/** Metres that a stroll is long, and how far from the first place it may lead; metres a second. */ const WALK = { least: 4.5, most: 13, away: 15, pace: 0.95 } as const;
/** Seconds between two waves at least. */ const RARE = 30;

/** Somebody from the crowd who has come up: they shake hands and talk. */
interface Meeting { readonly o: Onlooker; step: 0 | 1 | 2 | 3 | 4; t: number; yaw: number; readonly talk: number }

export class Mayor implements Scene {
  readonly name = 'mayor'; over = false; near = 999; readonly cast: [number, Look][]; readonly show: Show = { see: [0, 1.6, 0], along: 0, applaud: 0.01, photo: 0.22, wave: 0.04, beat: 9 };
  /** What goes on now, for tests too. */ told: 'looks' | 'talks' | 'waves' | 'meets' | 'strolls' | 'office' | 'leaves' = 'looks'; private meeting: Meeting | null = null; private greeted = false;
  /** seconds: until something else happens, since somebody has been near, since the beginning, out of sight, since the last wave and the last stroll, since this began */ private next = 1.5; private met = 0; private time = 0; private unseen = 0; private waved = 14; private stood = 0; private since = 0;
  private see: V3; private readonly stay: number; private yaw: number;
  private constructor(private readonly t: Town, private readonly r: Rand, readonly place: EncounterPlace, readonly man: Actor, readonly aide: Actor | null, readonly crowd: Audience, /** where the other one stands */ private readonly beside: { at: readonly [number, number] | null }) {
    this.cast = [[man.id, FIGURE]]; if (aide) this.cast.push([aide.id, OFFICE]); this.yaw = place.yaw; this.see = [place.x - Math.sin(place.yaw) * 8, 1.6, place.z - Math.cos(place.yaw) * 8]; this.stay = r.range(120, 190);
  }
  private static free(t: Town, x: number, z: number): boolean { const w = t.folk.w; return !w.net.road.at(x, z) && !w.noGo.at(x, z) && !w.bump(x, z, 0.3) && w.stands(x, z, 0.3); }
  /** Is there a footpath near? Whoever is let go further away from one than 11 m would be gone at once (`release` in peds.ts), so nobody stands around at such a place. */
  private static path(t: Town, x: number, z: number, far = 6.5): boolean {
    const w = t.folk.w, c = w.cellOf(x, z); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = c + b * w.cn + a; if (q < 0 || q >= w.cn * w.cm) continue; for (let k = w.cellS[q]!; k < w.cellS[q + 1]!; k++) { const e = w.cellE[k]!, n = w.A[e]!, s = Math.max(0.2, Math.min(w.len[e]! - 0.2, (x - w.X[n]!) * w.ux[e]! + (z - w.Z[n]!) * w.uz[e]!)); if (Math.hypot(w.X[n]! + w.ux[e]! * s - x, w.Z[n]! + w.uz[e]! * s - z) < far) return true; } } return false;
  }
  private static posts(x: number, z: number, yaw: number): [number, number][] { const s = Math.sin(yaw), c = Math.cos(yaw); return POSTS.map(([a, b]) => [x + c * a + s * b, z - s * a + c * b]); }
  static begin(t: Town, r: Rand, p: EncounterPlace): Mayor | null {
    const F = t.folk, ok = (x: number, z: number): boolean => Mayor.free(t, x, z) && !F.crowded(x, z, 0.6, F.n), beside: { at: readonly [number, number] | null } = { at: Mayor.posts(p.x, p.z, p.yaw).find(([x, z]) => ok(x, z)) ?? null };
    const a = new Audience(t, r, p.x, p.z, p.yaw, 2.3, (x, z) => !!beside.at && Math.hypot(x - beside.at[0], z - beside.at[1]) < 1.1); if (!ok(p.x, p.z) || a.prepare(4 + r.int(4)) < 6) return null;
    const hire = (x: number, z: number, yaw: number): Actor | null => { const i = F.hire(x, z, yaw, 0, 0, WHO.Late); if (i < 0) return null; const q = new Actor(F.id[i]!); q.at = q.i = i; q.x = x; q.z = z; q.yaw = yaw; return q; };
    const me = hire(p.x, p.z, p.yaw); if (!me) return null; const m = new Mayor(t, r, p, me, beside.at ? hire(beside.at[0], beside.at[1], p.yaw) : null, a, beside); a.fill(); return m;
  }

  step(dt: number, eye: Eye, wet: boolean, motions: Motions): void {
    const { t, man: m, aide: o, show: S } = this; if (!m.find(t) || (this.near < 999 && Math.hypot(m.x - eye.x, m.z - eye.z) > FAR + 40)) { this.end(); return; } o?.find(t); this.near = Math.hypot(m.x - eye.x, m.z - eye.z); S.see = [m.x, m.y + 1.55, m.z];
    if (dt > 0) {
      this.time += dt; this.since += dt; this.waved += dt; if (this.near < 40) this.met += dt; if (this.told === 'leaves') { this.away(dt); return; } if (this.told !== 'strolls') this.stood += dt;
      if (this.told === 'meets') this.meet(this.meeting!, dt); else if (this.told === 'strolls') this.stroll(); else if ((this.next -= dt) < 0) { if (wet || this.met > this.stay || this.time > 480) { this.leave(); return; } this.think(eye); }
    }
    S.wave = this.told === 'waves' ? 0.3 : 0.03; const close = this.near < CLOSE, V = this.meeting;
    /* whoever talks stops for a moment now and then and listens */ const speaks = (this.told === 'talks' || this.told === 'office' || V?.step === 4) && (this.since * 0.16 + this.time * 0.01) % 1 < 0.62; m.pose(t, speaks ? ACT.Talk : ACT.Idle);
    if (close && !(this.told === 'strolls' && this.since % 7 > 2.6)) motions(m.id, V?.step === 3 && V.t < SHAKE.long ? DO.Shake : this.told === 'waves' ? DO.Wave : DO.Look, this.see, V?.step === 3 ? V.t : undefined);
    if (o && o.i >= 0) { const phone = this.told !== 'office' && this.told !== 'strolls' && Math.floor(this.time / 17) % 4 === 1; o.pose(t, phone ? ACT.Phone : this.told === 'office' && !speaks ? ACT.Talk : ACT.Idle); if (close && !phone) motions(o.id, DO.Look, this.told === 'office' || this.told === 'strolls' ? S.see : this.see); }
  }
  private go(told: Mayor['told'], next: number): void { this.told = told; this.next = next; this.since = 0; }
  /** What comes next: mostly a word with somebody, sometimes a hand to shake or a few steps, seldom a wave. */
  private think(eye: Eye): void {
    const { r, man: m, aide: o, crowd } = this, l = crowd.all.filter((q) => q.here && !q.going && !q.called), q = l[r.int(Math.max(1, l.length))]; if (o && o.i >= 0) this.t.folk.stand(o.i, this.yaw);
    if ((!this.greeted && this.near < 16) || (this.waved > RARE && r.next() < 0.22)) { // whoever comes by for the first time is greeted
      if (this.near < 30 && (!this.greeted || r.next() < 0.4)) { this.see = [eye.x, eye.y, eye.z]; this.greeted = true; } else if (q) this.see = [q.x, q.y + 1.6, q.z]; this.face(); this.waved = 0; this.go('waves', r.range(1.9, 2.7)); return;
    }
    if (this.stood > 16 && r.next() < 0.45 && this.set(l)) return;
    const c = r.next(); if (c < 0.36) { const near = l.filter((k) => Math.hypot(k.x - m.x, k.z - m.z) < 4.2 && Math.abs(wrap(toward(m.x, m.z, k.x, k.z) - this.yaw)) < 1.2), k = near[r.int(Math.max(1, near.length))]; if (k) { k.called = true; k.here = false; k.does = DO.Look; k.stay += 25; this.meeting = { o: k, step: 0, t: 0, yaw: 0, talk: r.range(5, 11) }; this.go('meets', 0); return; } }
    if (c < 0.52 && o && o.i >= 0) { this.see = [o.x, o.y + 1.62, o.z]; const a = toward(m.x, m.z, o.x, o.z); this.t.folk.stand(m.i, this.yaw + wrap(a - this.yaw) * 0.55); this.t.folk.stand(o.i, wrap(a + Math.PI)); this.go('office', r.range(5, 9)); return; }
    if (q) { this.see = [q.x, q.y + 1.6, q.z]; this.face(); } this.go(q && c < 0.86 ? 'talks' : 'looks', q && c < 0.86 ? r.range(5, 10) : r.range(2.5, 5));
  }
  /** Turns to what is looked at, but never the back to those who stand around. */
  private face(): void { const m = this.man, to = wrap(toward(m.x, m.z, this.see[0], this.see[2]) - this.yaw); this.t.folk.stand(m.i, this.yaw + Math.max(-1.1, Math.min(1.1, to))); }

  /** A few steps to another corner of the square, past nobody who stands in the way. */
  private set(l: readonly Onlooker[]): boolean {
    const { t, r, man: m, aide: o, place: p } = this, F = t.folk, clear = (x0: number, z0: number, x1: number, z1: number): boolean => { const d = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(d / 0.4); for (let k = 1; k <= n; k++) { const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n; if (!Mayor.free(t, x, z) || l.some((q) => Math.hypot(q.x - x, q.z - z) < 0.85)) return false; } return true; };
    for (let k = 0; k < 30; k++) {
      const a = r.range(-Math.PI, Math.PI), d = r.range(WALK.least, WALK.most), x = m.x - Math.sin(a) * d, z = m.z - Math.cos(a) * d; if (Math.hypot(x - p.x, z - p.z) > WALK.away || !Mayor.path(t, x, z) || F.crowded(x, z, 1.2, F.n) || !clear(m.x, m.z, x, z)) continue;
      const yaw = wrap(a + (r.next() < 0.5 ? 1 : -1) * r.range(1.2, 2.7)), post = o && o.i >= 0 ? Mayor.posts(x, z, yaw).filter(([u, v]) => Mayor.free(t, u, v) && clear(o.x, o.z, u, v)).sort((u, v) => Math.hypot(u[0] - o.x, u[1] - o.z) - Math.hypot(v[0] - o.x, v[1] - o.z))[0] : null; if (post === undefined) continue;
      this.beside.at = post; this.yaw = yaw; F.send(m.i, x, z, 0, WALK.pace); if (o && post) { F.send(o.i, post[0], post[1], 0, WALK.pace * 1.04); this.see = [o.x, o.y + 1.62, o.z]; }
      this.crowd.follow(x, z, yaw, 0.7); for (const q of l) if (q.here) q.stay = Math.min(q.stay, r.range(5, 18)); this.go('strolls', 0); return true;
    }
    return false;
  }
  private stroll(): void {
    const { t, man: m, aide: o } = this, F = t.folk; if (o && o.i >= 0) { this.see = [o.x, o.y + 1.62, o.z]; if (F.left(o.i) < 0.35 || F.stuck[o.i]! > 1.5) F.stand(o.i, this.yaw); }
    if (F.left(m.i) > 0.35 && F.stuck[m.i]! < 2 && this.since < 24) return; F.stand(m.i, this.yaw); this.see = [m.x - Math.sin(this.yaw) * 6, m.y + 1.6, m.z - Math.cos(this.yaw) * 6]; this.stood = 0; this.go('looks', this.r.range(1.5, 3));
  }
  /** Somebody comes up, both shake hands and talk; then the other one goes back. */
  private meet(V: Meeting, dt: number): void {
    const { t, r, man: f } = this, F = t.folk, o = V.o, s = Math.sin(V.yaw), c = Math.cos(V.yaw), stop = (): void => { this.meeting = null; this.crowd.back(o); this.go('looks', r.range(1, 2.5)); }; V.t += dt; const on = (step: Meeting['step']): void => { V.step = step; V.t = 0; };
    if (o.i < 0 || o.going || !this.crowd.all.includes(o)) { o.called = false; this.meeting = null; this.go('looks', 1); return; } this.see = [o.x, o.y + 1.62, o.z];
    if (V.step === 0) { const yaw = toward(f.x, f.z, o.x, o.z); F.stand(f.i, yaw); if (V.t > 0.35) { V.yaw = yaw; F.send(o.i, f.x - Math.sin(yaw) * SHAKE.apart, f.z - Math.cos(yaw) * SHAKE.apart, PASS.Blind, 1.05); on(1); } }
    else if (V.step === 1) { F.stand(f.i, V.yaw); if (F.left(o.i) < 0.3 || F.stuck[o.i]! > 0.7) on(2); else if (V.t > 7) stop(); }
    else if (V.step === 2) { const a = this.settle(o.i, f.x - s * SHAKE.apart, f.z - c * SHAKE.apart, wrap(V.yaw + Math.PI), dt), b = this.settle(f.i, f.x, f.z, V.yaw, dt); if (a && b) { on(3); o.here = true; } else if (V.t > 3) stop(); }
    else if (V.step === 3) { o.does = V.t < SHAKE.long ? DO.Shake : DO.Look; o.clock = V.t; o.next = 9; if (V.t > SHAKE.long + 0.4) { on(4); this.since = 0; } }
    else { o.does = DO.Look; o.next = 9; if (V.t > V.talk) stop(); }
  }
  /** The last centimetres, while turning. True once they stand there. */
  private settle(i: number, x: number, z: number, yaw: number, dt: number): boolean { const F = this.t.folk, dx = x - F.x[i]!, dz = z - F.z[i]!, l = Math.hypot(dx, dz); F.stand(i, yaw); if (l > 1e-4) { const k = Math.min(1, (0.45 * dt) / l); F.x[i] = F.x[i]! + dx * k; F.z[i] = F.z[i]! + dz * k; } return l < 0.012 && Math.abs(wrap(F.yaw[i]! - yaw)) < 0.06; }

  /** Both walk off like anybody else and are gone once nobody sees it. */
  private leave(): void { const F = this.t.folk; this.go('leaves', 0); for (const q of [this.man, this.aide]) if (q && q.i >= 0) { F.release(q.i); F.pace[q.i] = 1.25; } this.crowd.close(); }
  private away(dt: number): void { const seen = (soon: boolean): boolean => [this.man, this.aide].some((q) => q && q.i >= 0 && !this.gone(q.x, q.z, soon)); this.unseen = !seen(true) ? this.unseen + dt : !seen(false) ? this.unseen + dt / 8 /* round the corner, but close by */ : 0; if (this.unseen > 5) this.end(); }
  /** Out of sight and far enough away to be left out: at once, or after a while as for anybody on foot. */
  private gone(x: number, z: number, soon: boolean): boolean { const c = this.t.ctx; return c.hidden(x, z, NEAR, FAR) || (!soon && c.hidden(x, z, 24, 190)); }
  private end(): void { if (this.over) return; this.over = true; this.crowd.close(); for (const q of [this.man, this.aide]) { if (!q) continue; const F = this.t.folk, j = F.find(q.id, q.at); if (j < 0 || (this.told === 'leaves' && !this.gone(F.x[j]!, F.z[j]!, false))) continue; /* one has gone in somewhere: the other one walks on like anybody else */ F.dismiss(j); } }
  draw(): void {}
}
