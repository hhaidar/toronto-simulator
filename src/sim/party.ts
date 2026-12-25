/**
 * Three or four who are out together: friends, students, colleagues at lunch, visitors, a family with children. They share one way through the sidewalk graph, worked out by whoever comes to its
 * end first, and one pace, that of the slowest. Everybody has a place in a loose order that follows the width of the pavement: abreast, two and two, one behind the other. Whoever is ahead eases
 * off, whoever is behind catches up, and if somebody is held up the others stop and look round for them. They only cross when all of them are there. Now and then they stop for a talk, a phone,
 * a shop window or a picture, and some say goodbye and go two ways.
 *
 * Steering, walls, kerbs and lights are those of everybody else (peds.ts); this file says where in the group somebody walks, how fast, and what they do while they stand. What they look like
 * is decided in world/company.ts, from the number and the kind of the group (PedState.band).
 */
import type { Ctx } from './ctx.ts';
import { PASS, PS, type Peds } from './peds.ts';
import { POST } from './posts.ts';
import { FLASH, WALK } from './signals.ts';
import { SPARE } from './spare.ts';
import { ACT, WHO, type PedState } from './types.ts';
import { Rand, TAU, clamp, hash2, hypot, wrap, yawOf } from './util.ts';
import { PATH, PULL } from './walk.ts';

/** At most so many together. */ export const MATES = 4;
/** What kind of company it is. */
export const CREW = { None: 0, Friends: 1, Students: 2, Office: 3, Tourists: 4, Fans: 5, Family: 6, Elders: 7, Teens: 8, Night: 9 } as const;
export const CREW_NAMES = ['', 'friends', 'students', 'office', 'visitors', 'fans', 'family', 'older friends', 'teenagers', 'night out'] as const;
/** What they do when they stop. */
export const HALT = { None: 0, Talk: 1, Phone: 2, Window: 3, Photo: 4, Selfie: 5, Map: 6, Shoe: 7, Coffee: 8, Bye: 9 } as const;
export const HALT_NAMES = ['', 'talk', 'phone', 'shop window', 'photo', 'selfie', 'map', 'shoelace', 'coffee', 'goodbye'] as const;
/** PedState.band: number of the group from 1 on, what kind it is, and in a family who is a child. */
export const bandOf = (group: number, crew: number, child: number): number => (group + 1) | (crew << 9) | (child << 13);
export const crewOf = (band: number): number => (band >> 9) & 15; export const groupOf = (band: number): number => band & 511; export const childOf = (band: number): boolean => (band & 0x2000) !== 0;

/** What peds.ts keeps to itself. */
export interface Core {
  readonly pe: Int32Array; readonly off: Float32Array; readonly turnAt: Float32Array; readonly pref: Float32Array; readonly yawT: Float32Array; readonly speedT: Float32Array; readonly timer: Float32Array; readonly goal: Int16Array; readonly gm: Int32Array; readonly gn: Uint8Array;
  line(e: number, r: number, pref: number, k: number): number; round(e: number, r: number, o: number, pref: number): number; choose(i: number, n: number, from: number): number; stroll(n: number, from: number): number; route(i: number): void; bend(i: number): void; quit(i: number): void; team(lead: number, i: number): number;
  /** How many who do not belong to group g are within r. */ strangers(x: number, z: number, r: number, g: number): number;
}

/** So many stretches of the common way are remembered: whoever is further behind has lost the others. */ const RING = 16, MASK = RING - 1;
const STAGE = { Walk: 0, /** to their places */ Gather: 1, /** there */ Stand: 2 } as const;
/** Metres beside each other and behind each other. */ const ASIDE = 0.68, BEHIND = 1.02;
/** Places at the start, metres aside and behind, the first that is free. */
const START: readonly (readonly (readonly [number, number])[])[] = [[[0, 0]], [[-0.7, 0], [0.7, 0], [0, 1]], [[0, 1.05], [0.7, 1.05], [-0.7, 1.05], [0, 2]], [[-0.7, 1.05], [0.7, 1.05], [0, 2.1], [0, 1.05]]];
/** Radius of the ring in which two, three or four stand and talk. */ const RINGS = [0, 0, 0.46, 0.6, 0.72] as const;
/** The arena and the ballpark: x, z, and the first and the last day of their season. */ const GAMES: readonly (readonly [number, number, number, number])[] = [[30, 235, 280, 105], [-790, 440, 88, 272]];
/** Slower than most: comfortable speed from and to, by CREW. */
const PACE: readonly (readonly [number, number])[] = [[1.2, 1.4], [1.14, 1.32], [1.18, 1.36], [1.26, 1.42], [1, 1.14], [1.2, 1.36], [0.98, 1.12], [0.94, 1.08], [1.14, 1.36], [1.1, 1.3]];

export class Parties {
  /** By group: CREW, or 0 for two who only happen to walk side by side (peds.ts looks after them). */ readonly kind: Uint8Array;
  // the common way: edge and direction of every stretch, metres before it, number of the last one
  private readonly pe: Int32Array; private readonly pr: Uint8Array; private readonly pc: Float64Array; private readonly head: Int32Array;
  /** Where the middle of the group is on it, the places taken into account. */ private readonly ref: Float64Array;
  private readonly cols: Uint8Array; private readonly wide: Float32Array; private readonly half: Float32Array; private readonly swap: Float32Array; private readonly tight: Uint8Array;
  readonly stage: Uint8Array; /** HALT */ readonly what: Uint8Array; private readonly t: Float32Array; private readonly calm: Float32Array; private readonly age: Float32Array; private readonly done: Uint8Array;
  /** By id: who talks, who holds the phone or the map; for how long, and how long the others still laugh. */ private readonly tell: Uint32Array; private readonly keep: Uint32Array; private readonly tellT: Float32Array; private readonly fun: Float32Array;
  // by person: stretch they are on, place aside now and wanted, place behind, place aside when their line was last worked out, how long they have been lost, where they stand, child, waiting for somebody
  private readonly at: Int32Array; private readonly lat: Float32Array; private readonly latT: Float32Array; private readonly back: Float32Array; private readonly was: Float32Array; private readonly away: Float32Array; private readonly face: Float32Array; readonly child: Uint8Array; private readonly waits: Uint8Array; private readonly co: Float64Array;
  /** Everything that belongs to a person, so that it moves along when they get another place in the list. */ readonly own: { [i: number]: number }[];
  /** Counted for the tests. */ readonly stats = { formed: 0, halts: new Uint32Array(HALT_NAMES.length), byes: 0, lost: 0, turned: 0 };
  private readonly rnd: Rand; private readonly L = new Int32Array(MATES); private readonly X = new Float64Array(MATES); private readonly Z = new Float64Array(MATES); private readonly Y = new Float64Array(MATES);

  constructor(private readonly F: Peds, private readonly K: Core, private readonly c: Ctx, private readonly G: number, seed: number) {
    const f = (): Float32Array => new Float32Array(G), u = (): Uint8Array => new Uint8Array(G), n = F.cap, q = (): Float32Array => new Float32Array(n);
    this.kind = u(); this.pe = new Int32Array(G * RING); this.pr = new Uint8Array(G * RING); this.pc = new Float64Array(G * RING); this.head = new Int32Array(G); this.ref = new Float64Array(G); this.cols = u(); this.wide = f(); this.half = f(); this.swap = f(); this.tight = u();
    this.stage = u(); this.what = u(); this.t = f(); this.calm = f(); this.age = f(); this.done = u(); this.tell = new Uint32Array(G); this.keep = new Uint32Array(G); this.tellT = f(); this.fun = f();
    this.at = new Int32Array(n); this.lat = q(); this.latT = q(); this.back = q(); this.was = q(); this.away = q(); this.face = q(); this.child = new Uint8Array(n); this.waits = new Uint8Array(n); this.co = new Float64Array(n);
    this.own = [this.at, this.lat, this.latT, this.back, this.was, this.away, this.face, this.child, this.waits, this.co]; this.rnd = new Rand(seed ^ 0x9a27);
  }
  /** Is i one of three or four who are looked after here? */
  on(i: number): boolean { const g = this.F.grp[i]!; return g >= 0 && this.kind[g]! > 0; }

  // ------------------------------------------------------------------------------------------------ who goes together

  /** Do three or four begin here together, and what are they? `who`: what one is out for on edge e at this hour (purpose.ts). 0: no. */
  wish(e: number, who: number): number {
    const w = this.F.w, c = this.c, R = this.rnd, h = c.hour, r = R.next(), q = R.next(); if (w.len[e]! < 5 || w.hi[e]! - w.lo[e]! < 0.7) return CREW.None;
    const x = (w.X[w.A[e]!]! + w.X[w.B[e]!]!) / 2, z = (w.Z[w.A[e]!]! + w.Z[w.B[e]!]!) / 2, green = w.green[e] || w.pull[e] === PULL.Leisure, school = c.weekday > 0 && c.weekday < 6, wet = 1 - 0.35 * c.rain;
    if (who === WHO.Commuter || who === WHO.Shift) return r < 0.006 ? CREW.Office : CREW.None;
    if (who === WHO.Office) return r < (h > 11.4 && h < 13.6 ? 0.115 : 0.025) * wet ? CREW.Office : CREW.None;
    if (this.game(x, z) && r < 0.2) return CREW.Fans;
    if (who === WHO.Night) return r < 0.15 * wet ? CREW.Night : CREW.None; if (who === WHO.Dinner) return r < 0.1 * wet ? (q < 0.22 ? CREW.Elders : CREW.Night) : CREW.None;
    if (who === WHO.Young) return r < 0.125 * wet ? (school && h > 14.6 && h < 17.6 && q < 0.45 ? CREW.Teens : q < 0.75 ? CREW.Students : CREW.Friends) : CREW.None;
    const kids = h > 9 && h < 20.4; if (who === WHO.Leisure || green) return r < 0.085 * wet ? (kids && q < 0.42 ? CREW.Family : q < 0.7 && h > 9 && h < 22 ? CREW.Tourists : q < 0.8 && h < 21 ? CREW.Elders : CREW.Friends) : CREW.None;
    if (who === WHO.Shopper) return r < 0.095 * wet ? (kids && q < 0.22 ? CREW.Family : q < 0.3 ? CREW.Elders : q < 0.48 ? CREW.Tourists : CREW.Friends) : CREW.None;
    return r < 0.07 * wet ? (kids && who === WHO.Any && q < 0.3 ? CREW.Family : q > 0.88 && h > 8 && h < 21 ? CREW.Elders : school && h > 14.6 && h < 17.6 && q < 0.65 ? CREW.Teens : CREW.Friends) : CREW.None;
  }
  /** Is there a game this evening, and is this on the way to it? Three evenings a week in the season. */
  private game(x: number, z: number): boolean {
    const c = this.c, h = c.hour; if (h < 16.8 || h > 19.3) return false; for (const [k, [a, b, from, to]] of GAMES.entries()) { if (from < to ? c.day < from || c.day > to : c.day < from && c.day > to) continue; if (hash2(Math.floor(c.day), 71 + k) < 0.43 && hypot(x - a, z - b) < 520) return true; } return false;
  }
  /** How many. */ size(crew: number): number { return this.rnd.next() < (crew === CREW.Elders ? 0.25 : crew === CREW.Family ? 0.5 : 0.42) ? 4 : 3; }
  /** Where the k-th begins, metres aside and behind the first. */ start(k: number): readonly (readonly [number, number])[] { return START[k]!; }
  /** What the k-th of them is out for, which decides on their clothes; a family has one or two children. */
  role(crew: number, who: number, k: number): number {
    if (crew === CREW.Family) return k === 1 || k === 3 ? WHO.Leisure : WHO.Shopper;
    return crew === CREW.Students || crew === CREW.Teens ? WHO.Young : crew === CREW.Office ? WHO.Office : crew === CREW.Tourists ? (this.c.hour > 9 && this.c.hour < 20 ? WHO.Leisure : WHO.Late) : crew === CREW.Fans || crew === CREW.Elders ? WHO.Late : who === WHO.Any ? WHO.Late : who; // (no child among friends)
  }
  /** Comfortable speed of all of them. */ pace(crew: number): number { const [a, b] = PACE[crew]!; return this.rnd.range(a, b); }
  /** `lead` and whoever comes next are a group from now on, number g. */
  form(g: number, crew: number, lead: number): void {
    const F = this.F, o = g * RING, R = this.rnd; this.kind[g] = crew; this.head[g] = 0; this.pe[o] = F.e[lead]!; this.pr[o] = F.r[lead]!; this.pc[o] = 0; this.cols[g] = 2; this.wide[g] = this.half[g] = this.tight[g] = 0; this.swap[g] = R.range(15, 50); this.stage[g] = STAGE.Walk; this.what[g] = this.done[g] = 0; this.t[g] = this.fun[g] = this.age[g] = 0; this.calm[g] = R.range(6, 75); this.tell[g] = F.id[lead]!; this.keep[g] = 0; this.tellT[g] = R.range(2, 7);
    if (F.nx[lead]! >= 0) this.push(g, F.nx[lead]!, F.nr[lead]!); this.enter(lead, 0, 0); this.stats.formed++;
  }
  /** One more of them, so far beside and behind the first. */
  enter(i: number, aside: number, behind: number): void { this.at[i] = 0; this.lat[i] = this.latT[i] = this.was[i] = aside; this.back[i] = behind; this.away[i] = this.waits[i] = 0; this.child[i] = 0; }
  /** All are there. */
  begin(g: number): void { for (let k = 0, n = this.K.gn[g]!; k < n; k++) { const i = this.K.gm[g * MATES + k]!; this.child[i] = this.kind[g] === CREW.Family && (k === 1 || k === 3) ? 1 : 0; this.co[i] = this.along(i); } this.middle(g); this.shape(g, 1, true); for (let k = 0, n = this.K.gn[g]!; k < n; k++) this.K.route(this.K.gm[g * MATES + k]!); }
  /** Somebody has left group g (peds.ts); `last`: whoever is on their own now, or -1. */
  left(g: number, last: number): void { if (last >= 0) { if (this.kind[g] && this.stage[g]) this.up(last); this.kind[g] = CREW.None; this.stage[g] = STAGE.Walk; } }
  /** From standing back to walking. */
  private up(i: number): void { const F = this.F; if (F.st[i] !== PS.Job) return; F.st[i] = PS.Walk; F.act[i] = ACT.Walk; F.pass[i] = 0; F.stuck[i] = 0; }

  // ------------------------------------------------------------------------------------------------ the common way

  private push(g: number, e: number, r: number): void { const h = this.head[g]!, o = g * RING, w = this.F.w, q = o + ((h + 1) & MASK); this.pe[q] = e; this.pr[q] = r; this.pc[q] = this.pc[o + (h & MASK)]! + w.len[this.pe[o + (h & MASK)]!]!; this.head[g] = h + 1; }
  /** The stretch after edge e, which ends at node n. Whoever comes there first decides for all; if somebody is not on the common way any more they go alone. */
  next(i: number, n: number, e: number): number {
    const F = this.F, K = this.K, g = F.grp[i]!, o = g * RING, w = F.w, r = F.r[i]!; let a = this.at[i]!, h = this.head[g]!; const is = (q: number): boolean => q <= h && q > h - RING && q >= 0 && this.pe[o + (q & MASK)] === e && this.pr[o + (q & MASK)] === r;
    if (!is(a)) { let q = a + 1; if (!is(q)) for (q = h; q > h - RING && q >= 0 && !is(q); q--); if (!is(q)) { this.stats.lost++; K.quit(i); return K.choose(i, n, e); } a = this.at[i] = q; }
    if (a < h) return this.pe[o + ((a + 1) & MASK)]!;
    const lead = K.gm[g * MATES]!; let q = K.choose(lead, n, e); if (q < 0) { this.done[g] = 1; K.goal[lead] = -1; q = K.choose(lead, n, e); if (q < 0) q = K.stroll(n, e); }
    this.push(g, q, w.A[q] === n ? 0 : 1); h++; return q;
  }
  /** Metres along the edge under their feet. */
  private s(i: number): number { const F = this.F, w = F.w, e = F.e[i]!, r = F.r[i]!, n = r ? w.B[e]! : w.A[e]!, L = w.len[e]!; return clamp(((F.x[i]! - w.X[n]!) * w.ux[e]! + (F.z[i]! - w.Z[n]!) * w.uz[e]!) * (r ? -1 : 1), -1.5, L + 1.5); }
  private along(i: number): number { return this.pc[this.F.grp[i]! * RING + (this.at[i]! & MASK)]! + this.s(i); }
  private middle(g: number): void { const K = this.K, n = K.gn[g]!; let sum = 0; for (let k = 0; k < n; k++) { const i = K.gm[g * MATES + k]!; sum += this.co[i]! + this.back[i]!; } this.ref[g] = sum / n; }
  /** Own line on edge e, metres to the right of its middle: that of the group, as far as it has room there, and the own place beside it. */
  line(i: number, e: number, r: number): number {
    const w = this.F.w, K = this.K, g = this.F.grp[i]!, m = w.cross[e]! >= 0 ? 1e9 : 0.8 + 0.4 * w.len[e]!, lo = Math.max(-m, r ? -w.hi[e]! : w.lo[e]!), hi = Math.max(lo, Math.min(m, r ? -w.lo[e]! : w.hi[e]!)), h = this.half[g]!, o = K.line(e, r, K.pref[K.gm[g * MATES]!]!, 0), mid = hi - lo > 2 * h ? clamp(o, lo + h, hi - h) : (lo + hi) / 2;
    return K.round(e, r, clamp(mid + this.lat[i]!, lo - 0.05, hi + 0.05), 0.1 + 0.25 * this.F.gk[i]!);
  }
  /** Turn round, all of them: the last are the first then. */
  turn(g: number): boolean {
    const F = this.F, K = this.K, n = K.gn[g]!, o = g * RING, w = F.w; let a = -1e9, b = 1e9; for (let k = 0; k < n; k++) { const i = K.gm[g * MATES + k]!; if (F.st[i] !== PS.Walk || w.cross[F.e[i]!]! >= 0) return false; a = Math.max(a, this.at[i]!); b = Math.min(b, this.at[i]!); } if (a - b > 7) return false;
    const E: number[] = [], D: number[] = []; for (let q = a; q >= b; q--) { E.push(this.pe[o + (q & MASK)]!); D.push(1 - this.pr[o + (q & MASK)]!); } this.pe[o] = E[0]!; this.pr[o] = D[0]!; this.pc[o] = 0; this.head[g] = 0; for (let q = 1; q < E.length; q++) this.push(g, E[q]!, D[q]!);
    K.goal[K.gm[g * MATES]!] = -1; for (let k = 0; k < n; k++) { const i = K.gm[g * MATES + k]!; this.at[i] = a - this.at[i]!; F.r[i] = 1 - F.r[i]!; K.pe[i] = -1; this.lat[i] = -this.lat[i]!; F.stuck[i] = 0; this.co[i] = this.along(i); } this.order(g); this.middle(g); for (let k = 0; k < n; k++) K.route(K.gm[g * MATES + k]!); this.stats.turned++; return true;
  }

  // ------------------------------------------------------------------------------------------------ order

  /** Abreast, two and two or in single file, by the room there is and by who comes towards them. Closer at once, wider only after a while. */
  private shape(g: number, dt: number, now = false): void {
    const F = this.F, K = this.K, w = F.w, n = K.gn[g]!; let f = K.gm[g * MATES]!; for (let k = 1; k < n; k++) { const i = K.gm[g * MATES + k]!; if (this.co[i]! > this.co[f]!) f = i; }
    const e = F.e[f]!, x = F.x[f]!, z = F.z[f]!, fx = -Math.sin(F.yaw[f]!), fz = -Math.cos(F.yaw[f]!); let W = w.hi[e]! - w.lo[e]!; const nx = F.nx[f]!; if (nx >= 0 && w.len[nx]! > 3 && K.turnAt[f]! - this.s(f) < 4) W = Math.min(W, w.hi[nx]! - w.lo[nx]!);
    const others = K.strangers(x + fx * 3, z + fz * 3, 2.6, g), rain = this.c.rain > 0.12, tight = rain ? 2 : others > 3 ? 1 : 0, gap = tight === 2 ? 1 : tight ? 0.56 : ASIDE, own = hash2(F.id[K.gm[g * MATES]!]!, 0x3a), most = n === 2 ? 2 : others ? 2 : n === 3 ? 3 : own < 0.22 && W > 4 ? 4 : own < 0.5 ? 3 : 2;
    const want = clamp(1 + Math.floor((W - (others ? 0.7 : 0.15)) / gap), 1, most), had = this.cols[g]!;
    if (now || want < had) { this.cols[g] = want; this.wide[g] = 0; this.tight[g] = tight; this.order(g); } else if (want > had || tight !== this.tight[g]) { if ((this.wide[g] = this.wide[g]! + dt) > 2.8) { this.cols[g] = want; this.wide[g] = 0; this.tight[g] = tight; this.order(g); } } else this.wide[g] = 0;
  }
  /** Gives everybody their place so that nobody has to cross anybody else's way: whoever is ahead stays ahead, whoever is on the left stays there. */
  private order(g: number): void {
    const F = this.F, K = this.K, n = K.gn[g]!, L = this.L, cols = Math.max(1, Math.min(n, this.cols[g]!)), t = this.tight[g]!, aside = t === 2 ? 1 : t ? 0.56 : ASIDE, behind = t === 2 ? 1.3 : t ? 0.88 : BEHIND; for (let k = 0; k < n; k++) L[k] = K.gm[g * MATES + k]!;
    for (let a = 1; a < n; a++) for (let b = a; b > 0 && this.co[L[b]!]! > this.co[L[b - 1]!]! + 0.05; b--) { const q = L[b]!; L[b] = L[b - 1]!; L[b - 1] = q; }
    let h = 0; for (let from = 0, row = 0; from < n; row++) {
      const m = Math.min(n - from, cols === 2 && n === 3 && row === 0 && hash2(F.id[L[0]!]!, 7) < 0.4 ? 1 : cols); for (let a = from + 1; a < from + m; a++) for (let b = a; b > from && this.lat[L[b]!]! < this.lat[L[b - 1]!]!; b--) { const q = L[b]!; L[b] = L[b - 1]!; L[b - 1] = q; }
      for (let j = 0; j < m; j++) { const i = L[from + j]!, u = hash2(F.id[i]!, 21) - 0.5, v = hash2(F.id[i]!, 22) - 0.5; this.latT[i] = (j - (m - 1) / 2) * aside + (m === 1 && cols > 1 ? (hash2(F.id[i]!, 23) < 0.5 ? -0.24 : 0.24) : 0) + 0.12 * u; this.back[i] = row * behind + (m === 3 && j === 1 ? 0.12 : 0) + 0.26 * v; h = Math.max(h, Math.abs(this.latT[i]!)); } from += m;
    }
    this.half[g] = h;
  }
  /** Someone at the back and someone at the front change places, slowly. */
  private change(g: number): void {
    const K = this.K, n = K.gn[g]!, a = K.gm[g * MATES + this.rnd.int(n)]!; let b = -1; for (let k = 0; k < n; k++) { const j = K.gm[g * MATES + k]!; if (Math.abs(this.back[j]! - this.back[a]!) > 0.5 && (b < 0 || this.rnd.next() < 0.5)) b = j; } if (b < 0) return;
    let q = this.back[a]!; this.back[a] = this.back[b]!; this.back[b] = q; q = this.latT[a]!; this.latT[a] = this.latT[b]!; this.latT[b] = q;
  }
  /** How fast i goes on, given their own pace and that they are s metres along their edge; 0: stand still and look round for the others. */
  speed(i: number, s: number, v0: number, on: boolean): number {
    const g = this.F.grp[i]!, F = this.F, K = this.K, w = F.w, e = this.ref[g]! - this.back[i]! - this.pc[g * RING + (this.at[i]! & MASK)]! - s, p = K.pe[i]!, off = on || w.cross[F.e[i]!]! >= 0 || (s < 2.4 && p >= 0 && w.cross[p]! >= 0); // (not in the road, nor where the others come off it)
    if (off) { this.waits[i] = 0; return clamp(v0 + 0.8 * e, 0.88 * v0, Math.max(1.9, v0 * 1.3)); } if (e < (this.waits[i] ? -0.9 : -2.3)) { this.waits[i] = 1; return 0; } this.waits[i] = 0;
    return clamp(v0 + 0.8 * e, 0.4 * v0, e > 2.6 ? Math.max(1.9, v0 * 1.35) : v0 * 1.25 + 0.05);
  }
  /** Which way whoever waits looks: to the one who is furthest behind. */
  behind(i: number): number { const F = this.F, K = this.K, g = F.grp[i]!; let j = -1; for (let k = 0; k < K.gn[g]!; k++) { const q = K.gm[g * MATES + k]!; if (q !== i && (j < 0 || this.co[q]! + this.back[q]! < this.co[j]! + this.back[j]!)) j = q; } return j < 0 ? F.yaw[i]! : yawOf(F.x[j]! - F.x[i]!, F.z[j]! - F.z[i]!); }
  /** May i step onto crossing edge e, as far as the others are concerned? 0: not yet, wait for them. 1: they are all here, if there is time enough. 2: after those who have gone ahead. */
  may(i: number, e: number, r: number): number {
    const F = this.F, K = this.K, w = F.w, g = F.grp[i]!, n = K.gn[g]!, a = this.at[i]! + (F.e[i] === e ? 0 : 1), kerb = r ? w.len[e]! - w.k1[e]! : w.k0[e]!; let all = true;
    for (let k = 0; k < n; k++) { const j = K.gm[g * MATES + k]!; if (j === i) continue; if (this.at[j]! > a || (this.at[j] === a && F.e[j] === e && F.st[j] === PS.Walk && this.s(j) > kerb + 0.2)) { K.timer[i] = Math.min(K.timer[i]!, 0.15 + 0.3 * hash2(F.id[i]!, 5)); return 2; } if (F.apart(i, j) > 4.2 && this.away[j]! < 9) all = false; } if (!all) return 0;
    const end = w.crossEnd[e]!; if (end < 0) return 1; if (F.sig.walk(end) !== WALK) return 0; return F.sig.pedTime(end) > (w.k1[e]! - w.k0[e]!) / 1.2 + 2.2 || F.sig.greenFor(end) < 3.5 ? 1 : 0;
  }
  /** Is there still time to go after them? They walk briskly then. */
  chance(e: number, light: number): boolean { const w = this.F.w; return light === WALK || (light === FLASH && this.F.sig.pedTime(w.crossEnd[e]!) > (w.k1[e]! - w.k0[e]!) / 1.9 + 0.7); }
  /** A waiting place that one of the others has already, at this crossing, or -1. */
  beside(i: number, e: number, slot: Int32Array, ke: Int32Array): number { const K = this.K, g = this.F.grp[i]!; for (let k = 0; k < K.gn[g]!; k++) { const j = K.gm[g * MATES + k]!; if (j !== i && slot[j] && ke[j] === e) return slot[j]! - 1; } return -1; }

  // ------------------------------------------------------------------------------------------------ stops

  private free(x: number, z: number, g: number): boolean { const w = this.F.w, r = w.net.road; if (r.at(x, z) || r.at(x + 0.25, z) || r.at(x - 0.25, z) || r.at(x, z + 0.25) || r.at(x, z - 0.25) || !w.stands(x, z, 0.3) || w.bump(x, z, 0.27) || this.K.strangers(x, z, 0.62, g)) return false; for (const q of this.F.rooms) if (hypot(q.x - x, q.z - z) < q.r + 1.5) return false; return true; }
  /** Is there a straight way from here back to edge e, so many metres further along it, with nothing in between? */
  private wayBack(x: number, z: number, e: number, on: number): boolean {
    const w = this.F.w, n = w.A[e]!, ux = w.ux[e]!, uz = w.uz[e]!, dx = x - w.X[n]!, dz = z - w.Z[n]!, s = clamp(dx * ux + dz * uz + on, 0.5, w.len[e]! - 0.5), l = clamp(-dx * uz + dz * ux, w.lo[e]!, w.hi[e]!), X = w.X[n]! + ux * s - uz * l, Z = w.Z[n]! + uz * s + ux * l, d = hypot(X - x, Z - z), m = Math.ceil(d / 0.3); if (d > 3 + Math.abs(on)) return false;
    for (let k = 1; k <= m; k++) { const a = x + ((X - x) * k) / m, b = z + ((Z - z) * k) / m; if (!w.stands(a, b, 0.24) || w.bump(a, b, 0.22)) return false; } return true;
  }
  /** The nearest post of a kind ahead of i that nobody has taken: a shop window, a place to take a picture from. */
  private spot(i: number, kind: number, far: number): number {
    const F = this.F, o = F.posts, w = F.w, x = F.x[i]!, z = F.z[i]!, fx = -Math.sin(F.yaw[i]!), fz = -Math.cos(F.yaw[i]!), c = w.cellOf(x, z); let hit = -1, best = far;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = c + b * w.cn + a; if (q < 0 || q >= w.cn * w.cm) continue; for (let k = o.cellS[q]!; k < o.cellS[q + 1]!; k++) { const p = o.cellL[k]!; if (o.kind[p] !== kind || F.postBy[p]) continue; const dx = o.x[p]! - x, dz = o.z[p]! - z, d = hypot(dx, dz); if (d < best && dx * fx + dz * fz > (kind === POST.Window ? 1 : -1) && Math.abs(-dx * fz + dz * fx) < 4) { best = d; hit = p; } } }
    return hit;
  }
  /** Places relative to a middle: u metres to the right of somebody who looks along yaw, v ahead; they turn to (tu, tv), or look along yaw + turn if `turn` is a number. */
  private put(k: number, x: number, z: number, yaw: number, u: number, v: number, tu: number, tv: number, turn = NaN): void { const fx = -Math.sin(yaw), fz = -Math.cos(yaw); this.X[k] = x - fz * u + fx * v; this.Z[k] = z + fx * u + fz * v; const du = tu - u, dv = tv - v; this.Y[k] = Number.isNaN(turn) ? yawOf(-fz * du + fx * dv, fx * du + fz * dv) : wrap(yaw + turn); }
  /** Where n of them stand for this; the first one holds whatever there is to hold. */
  private lay(what: number, n: number, x: number, z: number, yaw: number): void {
    if (what === HALT.Phone || what === HALT.Map) { const q = what === HALT.Map ? 0.1 : 0; this.put(0, x, z, yaw, 0, 0, 0, 1); this.put(1, x, z, yaw, -0.5 - q, 0.1, 0, 0.42); this.put(2, x, z, yaw, 0.52 + q, 0.06, 0, 0.42); this.put(3, x, z, yaw, -0.26, -0.52, 0, 0.6); }
    else if (what === HALT.Window) for (let k = 0; k < n; k++) { const row = n > 3 && k > 1 ? 1 : 0, m = n > 3 ? 2 : n, j = row ? k - 2 : k; this.put(k, x, z, yaw, (j - (m - 1) / 2) * 0.68 + row * 0.3, -row * 0.72, 0, 0, (j - (m - 1) / 2) * 0.22); }
    else if (what === HALT.Selfie) { this.put(0, x, z, yaw, 0.2, 0.12, 0, 0, 0.12); this.put(1, x, z, yaw, -0.36, -0.02, 0, 0, -0.12); this.put(2, x, z, yaw, -0.06, -0.5, 0, 0, 0); this.put(3, x, z, yaw, 0.6, -0.46, 0, 0, 0.22); }
    else if (what === HALT.Photo) { this.put(0, x, z, yaw, 0, 0, 0, 0, 0); this.put(1, x, z, yaw, 0.82, -0.12, 0, 0, 0.1); this.put(2, x, z, yaw, -0.8, -0.3, 0, 0, -0.1); this.put(3, x, z, yaw, 0.35, -0.95, 0, 0, 0.05); }
    else if (what === HALT.Shoe) { this.put(0, x, z, yaw, 0, 0, 0, 0, 0); this.put(1, x, z, yaw, -0.62, 0.72, 0, 0.1); this.put(2, x, z, yaw, 0.55, 0.95, 0, 0.1); this.put(3, x, z, yaw, -0.05, 1.5, 0, 0.1); }
    else { const R = RINGS[n]! * (this.c.rain > 0.12 ? 1.4 : 1); for (let k = 0; k < n; k++) { const a = (k * TAU) / n + 0.6 + (hash2(k, Math.floor(x * 7)) - 0.5) * 0.3; this.put(k, x, z, yaw, Math.cos(a) * R, Math.sin(a) * R, 0, 0); } }
  }
  /** What they feel like, by who they are and what is there. */
  private feel(g: number, i: number): number {
    const c = this.c, k = this.kind[g]!, dry = c.rain < 0.05 && c.snow < 0.05, day = c.night < 0.5, r = this.rnd; if (!dry) return r.next() < 0.6 ? HALT.None : HALT.Talk; const young = k === CREW.Students || k === CREW.Teens || k === CREW.Friends || k === CREW.Night, tour = k === CREW.Tourists || k === CREW.Family;
    const cold = c.temp < 2 ? 0.5 : 1, view = this.spot(i, POST.Photo, 14) >= 0, shop = c.hour > 9 && c.hour < 21.5 && this.spot(i, POST.Window, 11) >= 0, W = [0, 3 * cold, k === CREW.Elders ? 0.3 : young ? 2 : 1, shop ? 6 : 0, day && view ? (tour ? 14 : 2.5) : 0, view ? (tour || young ? 8 : 2) : young && dry ? 0.7 : 0, day && tour ? 1.5 : 0, c.snowCover < 0.2 && k !== CREW.Elders ? 0.45 : 0, c.hour > 8 && c.hour < 20 ? (k === CREW.Office || k === CREW.Students ? 1.1 : 0.5) : 0, this.age[g]! > 70 && k !== CREW.Family ? 1.1 : 0];
    let sum = 0; for (const v of W) sum += v; let q = r.next() * sum; for (let h = 1; h < W.length; h++) if ((q -= W[h]!) < 0) return h; return HALT.Talk;
  }
  /** Stop now, if there is room to stand without being in anybody's way. `want`: for the tests and for pictures. */
  halt(g: number, want: number = HALT.None): boolean {
    const F = this.F, K = this.K, w = F.w, n = K.gn[g]!, L = this.L; if (n < 2 || this.stage[g] !== STAGE.Walk) return false; let a = -1, f = -1; for (let k = 0; k < n; k++) { const i = K.gm[g * MATES + k]!; if (F.st[i] !== PS.Walk || F.pass[i] || (a >= 0 && this.at[i] !== a)) return false; a = this.at[i]!; if (f < 0 || this.co[i]! > this.co[f]!) f = i; }
    for (let k = 0; k < n; k++) if (F.apart(f, K.gm[g * MATES + k]!) > 3.4) return false; const e = F.e[f]!, r = F.r[f]!, sg = r ? -1 : 1, s = this.s(f), W = w.hi[e]! - w.lo[e]!; if (w.cross[e]! >= 0 || w.lane[e] || W < 1.9 || K.turnAt[f]! - s < 3.2 || s < 0.5) return false;
    const what = want || this.feel(g, f); if (!what) return false; const p = what === HALT.Window ? this.spot(f, POST.Window, 11) : what === HALT.Photo || what === HALT.Selfie ? this.spot(f, POST.Photo, 14) : -1; if (p < 0 && (what === HALT.Window || what === HALT.Photo)) return false;
    let ok = false, yaw = 0, x = 0, z = 0; const fit = (): boolean => { this.lay(what, n, x, z, yaw); for (let k = 0; k < n; k++) if (!this.free(this.X[k]!, this.Z[k]!, g) || !this.wayBack(this.X[k]!, this.Z[k]!, e, 0) || !this.wayBack(this.X[k]!, this.Z[k]!, e, 2.4 * sg)) return false; return true; };
    if (p >= 0) { x = F.posts.x[p]!; z = F.posts.z[p]!; yaw = F.posts.yaw[p]! + (what === HALT.Selfie ? Math.PI : 0); ok = fit(); }
    if (!ok && what !== HALT.Window && what !== HALT.Photo) { // at the side, the one next to the road first: at the houses there are doors
      const need = RINGS[n]! + 0.3, ux = w.ux[e]!, uz = w.uz[e]!, n0 = r ? w.B[e]! : w.A[e]!, kerb = (w.kerb[e] || (hash2(e, 3) < 0.5 ? 1 : -1)) * (what === HALT.Selfie ? -1 : 1); if (W < 2 * need + 0.75 && w.kind[e] !== PATH) return false;
      for (let q = 0; q < 6 && !ok; q++) { const side = q % 2 ? -kerb : kerb, t = Math.min(K.turnAt[f]! - 1, s + 1.3 + (q >> 1) * 1.4), o = (side > 0 ? w.hi[e]! : w.lo[e]!) - side * need; x = w.X[n0]! + ux * sg * t - uz * o; z = w.Z[n0]! + uz * sg * t + ux * o; yaw = what === HALT.Shoe ? yawOf(ux * sg, uz * sg) : yawOf(-(-uz * side), -(ux * side)); ok = fit(); } // (they face the middle of the pavement)
    }
    if (!ok) return false; for (let k = 0; k < n; k++) L[k] = K.gm[g * MATES + k]!;
    // who holds the phone, the map: somebody grown up, and nobody whose clip puts it to the ear (crowd.ts); the others take what is nearest
    let h = 0; const score = (i: number): number => (this.child[i] ? 9 : 0) + ((what === HALT.Phone) && F.id[i]! % 3 === 1 ? 5 : 0) + 0.4 * hypot(F.x[i]! - this.X[0]!, F.z[i]! - this.Z[0]!); for (let k = 1; k < n; k++) if (score(L[k]!) < score(L[h]!)) h = k; { const q = L[0]!; L[0] = L[h]!; L[h] = q; } this.keep[g] = what === HALT.Phone || what === HALT.Map || what === HALT.Photo || what === HALT.Selfie || what === HALT.Shoe ? F.id[L[0]!]! : 0;
    for (let k = this.keep[g] ? 1 : 0; k < n - 1; k++) for (let b = k + 1; b < n; b++) { const d = (i: number, q: number): number => hypot(F.x[i]! - this.X[q]!, F.z[i]! - this.Z[q]!); if (d(L[k]!, k) + d(L[b]!, b) > d(L[b]!, k) + d(L[k]!, b)) { const q = L[k]!; L[k] = L[b]!; L[b] = q; } }
    for (let k = 0; k < n; k++) { const i = L[k]!; F.st[i] = PS.Job; F.act[i] = ACT.Idle; F.send(i, this.X[k]!, this.Z[k]!, 0, Math.min(1.15, F.pace[i]!)); this.face[i] = this.Y[k]!; } this.stage[g] = STAGE.Gather; this.what[g] = what; this.t[g] = 7; this.stats.halts[what]!++; return true;
  }
  /** Seconds that it takes. */ private long(what: number): number { const R = this.rnd; return what === HALT.Shoe ? 7.4 : what === HALT.Selfie || what === HALT.Photo ? R.range(7, 12) : what === HALT.Window ? R.range(8, 20) : what === HALT.Bye ? 6.5 : what === HALT.Map ? R.range(10, 18) : R.range(11, 34); }
  /** On again, all of them. */
  private go(g: number): void { const K = this.K, n = K.gn[g]!; for (let k = 0; k < n; k++) { const i = K.gm[g * MATES + k]!; this.up(i); this.waits[i] = 0; this.co[i] = this.along(i); } this.stage[g] = STAGE.Walk; this.what[g] = this.keep[g] = 0; this.calm[g] = this.rnd.range(40, 125); this.order(g); this.middle(g); for (let k = 0; k < n; k++) K.bend(K.gm[g * MATES + k]!); }
  /** They go two ways: one or two of them turn back, the others go on. */
  private part(g: number): void {
    const F = this.F, K = this.K, n = K.gn[g]!, two = n === 4 && this.rnd.next() < 0.6, a = K.gm[g * MATES + n - 1]!, b = two ? K.gm[g * MATES + n - 2]! : -1, crew = this.kind[g]!; this.go(g); this.age[g] = -1e4; this.stats.byes++; if (two) K.quit(b); K.quit(a);
    for (const i of two ? [b, a] : [a]) { F.r[i] = 1 - F.r[i]!; K.pe[i] = -1; K.goal[i] = -1; this.lat[i] = -this.lat[i]!; } if (two) { F.nx[b] = -1; const q = K.team(b, a); this.form(q, crew, b); this.enter(a, 0.6, 0); this.age[q] = -1e4; this.begin(q); } else { K.off[a] = K.line(F.e[a]!, F.r[a]!, K.pref[a]!, 0); K.route(a); }
  }

  // ------------------------------------------------------------------------------------------------ frame

  update(dt: number): void { for (let g = 0; g < this.G; g++) if (this.kind[g]) this.tend(g, dt); }
  private tend(g: number, dt: number): void {
    const F = this.F, K = this.K, c = this.c, n = K.gn[g]!, o = g * MATES; if (n < 2) { this.kind[g] = CREW.None; return; } this.age[g] = this.age[g]! + dt; if (this.fun[g]! > 0) this.fun[g] = this.fun[g]! - dt;
    if ((this.tellT[g] = this.tellT[g]! - dt) < 0) { // somebody else has something to say
      const was = this.tell[g]; if (was && this.rnd.next() < 0.3) { this.tell[g] = 0; this.tellT[g] = this.rnd.range(1.2, 4); if (this.rnd.next() < 0.75) this.fun[g] = 2.4; } else { const i = K.gm[o + this.rnd.int(n)]!; this.tell[g] = F.id[i]!; this.tellT[g] = this.rnd.range(2.6, 9); }
    }
    if (this.stage[g] !== STAGE.Walk) { this.stand(g, dt); return; }
    let near = true, seen = false, still = 0; for (let k = 0; k < n; k++) { const i = K.gm[o + k]!; this.co[i] = this.along(i); } this.middle(g);
    for (let k = 0; k < n; k++) {
      const i = K.gm[o + k]!, e = this.ref[g]! - this.back[i]! - this.co[i]!, kerb = F.st[i] === PS.Kerb || F.st[i] === PS.ToKerb; if (e > 5) { near = false; if (!kerb) this.away[i] = this.away[i]! + dt; } else this.away[i] = Math.max(0, this.away[i]! - 2 * dt); if (F.stuck[i]! > 6) still++;
      const d = this.latT[i]! - this.lat[i]!; if (d) this.lat[i] = this.lat[i]! + clamp(d, -0.42 * dt, 0.42 * dt); if (F.st[i] === PS.Walk && Math.abs(this.lat[i]! - this.was[i]!) > 0.06) { this.was[i] = this.lat[i]!; K.bend(i); } if (this.done[g] && !c.hidden(F.x[i]!, F.z[i]!, 24, 190)) seen = true;
    }
    for (let k = n - 1; k >= 0; k--) { const i = K.gm[o + k]!; if (this.away[i]! > 22) { this.stats.lost++; K.quit(i); return; } } // the others go on in the end
    if (this.done[g]) { this.done[g] = 0; if (!seen && this.rnd.next() < 0.7) { for (let k = 0; k < n; k++) F.dismiss(K.gm[o + k]!); return; } if (this.age[g]! > 60) this.calm[g] = Math.min(this.calm[g]!, 2); }
    if (still === n) this.turn(g); if ((c.frame + g) % 12 === 0) this.shape(g, 12 * dt); if ((this.swap[g] = this.swap[g]! - dt) < 0) { this.swap[g] = this.rnd.range(18, 60); this.change(g); }
    if ((this.calm[g] = this.calm[g]! - dt) < 0) this.calm[g] = near && this.halt(g) ? 60 : this.rnd.range(1.5, 5);
  }
  private stand(g: number, dt: number): void {
    const F = this.F, K = this.K, n = K.gn[g]!, o = g * MATES, what = this.what[g]!; this.t[g] = this.t[g]! - dt; let there = 0;
    if (this.stage[g] === STAGE.Gather) {
      for (let k = 0; k < n; k++) { const i = K.gm[o + k]!; if (F.pass[i]! & PASS.Stay) { there++; continue; } const d = F.left(i); if (d < 0.13 || (d < 0.5 && F.stuck[i]! > 1) || this.t[g]! < 0) F.stand(i, this.face[i]!); } if (there === n) { this.stage[g] = STAGE.Stand; this.t[g] = this.long(what); } else return;
    }
    if (this.c.rain > 0.05 && what !== HALT.Bye) this.t[g] = Math.min(this.t[g]!, what === HALT.Talk ? 9 : 2);
    for (let k = 0; k < n; k++) { // what everybody does
      const i = K.gm[o + k]!, id = F.id[i]!, tells = this.tell[g] === id, laughs = this.fun[g]! > 0 && hash2(id, Math.floor(this.age[g]! / 9)) < 0.6; let a: number = id & 1 ? ACT.Wait : ACT.Idle; const holds = this.keep[g] === id;
      if (holds) a = what === HALT.Phone ? ACT.Phone : what === HALT.Map ? SPARE.Map : what === HALT.Photo ? SPARE.Photo : what === HALT.Selfie ? SPARE.Selfie : SPARE.Shoe; else if (what === HALT.Selfie || what === HALT.Photo) a = laughs && what === HALT.Selfie ? ACT.Laugh : a; else if (laughs) a = ACT.Laugh; else if (what === HALT.Coffee && hash2(id, 77) < 0.62 && !this.child[i]) a = ACT.Drink; else if (tells && what !== HALT.Window) a = ACT.Talk; F.act[i] = a;
    }
    if (this.t[g]! > 0) return; if (what === HALT.Bye && n > 2) this.part(g); else this.go(g);
  }
  /** How somebody of theirs waits at a kerb: what they do, and which way they turn (NaN: to the other side). */
  atKerb(i: number, straight: number): number {
    const F = this.F, K = this.K, g = F.grp[i]!, id = F.id[i]!; let j = -1; for (let k = 0; k < K.gn[g]!; k++) { const q = K.gm[g * MATES + k]!; if (q !== i && F.apart(i, q) < 2.6 && (j < 0 || F.id[q] === this.tell[g])) j = q; } if (j < 0) { F.act[i] = ACT.Wait; return straight; }
    F.act[i] = this.fun[g]! > 0 && hash2(id, 3) < 0.4 ? ACT.Laugh : this.tell[g] === id ? ACT.Talk : id & 1 ? ACT.Wait : ACT.Idle; return straight + clamp(wrap(yawOf(F.x[j]! - F.x[i]!, F.z[j]! - F.z[i]!) - straight), -0.95, 0.95) * (this.tell[g] ? 1 : 0.4);
  }
  /** May all of them vanish? Then they do, together. */
  dismiss(i: number): void { const F = this.F, K = this.K, g = F.grp[i]!, n = K.gn[g]!; if (this.stage[g]) return; for (let k = 0; k < n; k++) { const j = K.gm[g * MATES + k]!; if (!this.c.hidden(F.x[j]!, F.z[j]!, 30, 205)) return; } for (let k = 0; k < n; k++) F.dismiss(K.gm[g * MATES + k]!); }
  /** For the page: who belongs together, and whom somebody looks at. */
  write(o: PedState, n: number): void {
    const F = this.F, K = this.K, T = this.c.clock; for (let g = 0; g < this.G; g++) {
      const crew = this.kind[g]!, m = K.gn[g]!; if (!crew || m < 2) continue; const at = g * MATES, stands = this.stage[g] === STAGE.Stand, what = this.what[g]!; let teller = -1, keeper = -1; for (let k = 0; k < m; k++) { const i = K.gm[at + k]!; if (F.id[i] === this.tell[g]) teller = i; if (this.keep[g] && F.id[i] === this.keep[g]) keeper = i; }
      for (let k = 0; k < m; k++) {
        const i = K.gm[at + k]!; if (i >= n) continue; o.band[i] = bandOf(g, crew, this.child[i]!); if (o.speed[i]! > 0.3 && !(F.st[i] === PS.Walk || F.st[i] === PS.Kerb || F.st[i] === PS.ToKerb)) continue; const id = F.id[i]!;
        // while they walk they glance at each other, while they stand they look at whoever talks, or at what somebody shows them
        let j = -1; if (stands && keeper >= 0) j = i === keeper || what === HALT.Photo || what === HALT.Selfie ? -1 : keeper; else { const walks = !stands && F.st[i] === PS.Walk, turn = Math.floor(T / (walks ? 2.3 : 3.1) + hash2(id, 9) * 7), r = hash2(id, turn); if (r < (walks ? 0.45 : what === HALT.Window && stands ? 0.4 : 0.86)) j = teller >= 0 && teller !== i ? teller : K.gm[at + ((k + 1 + (turn % (m - 1))) % m)]!; }
        if (j < 0 || j >= n || j === i || F.apart(i, j) > 3.2) continue; o.mind[i] = stands && what === HALT.Bye && this.t[g]! < 2.4 ? -(j + 1) : j + 1;
      }
    }
  }
}
