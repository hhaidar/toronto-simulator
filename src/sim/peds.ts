/**
 * People on foot. Everybody has a destination and follows the sidewalk graph towards it on their own line (keeping
 * right), looks a few steps ahead, and picks the direction that brings them furthest with the smallest detour around
 * others (Moussaïd et al. 2011: free distance along a handful of headings). They only ever move the way they face, so
 * feet and ground agree. Lights, kerbs, groups, stops and benches are states on top of that.
 */
import { DONT, FLASH, WALK, type Signals } from './signals.ts';
import type { Ctx } from './ctx.ts';
import { Alarm, FEAR } from './alarm.ts';
import type { Owned } from './own.ts';
import { CrossLoad, type Traffic } from './traffic.ts';
import type { Trams } from './trams.ts';
import { PATH, CELL as WCELL, Goals, OCELL, PULL, type Walk } from './walk.ts';
import { DOGS, at24 } from './demand.ts';
import { busyAt, SCENE } from './fronts.ts';
import { patioBusy, patioOpen, patioSeason } from '../shared/patios-types.ts';
import { FLOOR, TRUCKS_NOW, truckRush } from '../shared/food-trucks.ts';
import { POST, Posts } from './posts.ts';
import { adult, purpose, single } from './purpose.ts';
import { EDGE, NEAR, OUT, type Roadway } from './roadway.ts';
import { ACT, PFLAG, WHO, type PedState } from './types.ts';
import { Rand, clamp, clamp01, hash2, hypot, smooth, startOf, still, wrap } from './util.ts';
import { landAt } from '../shared/land.ts';
import { LEISURE, isSpare, onSand, onTheWay, seated, spareNow } from './spare.ts';
import { Below } from './below.ts';
import { MATES, Parties } from './party.ts';

export const PS = { Walk: 0, ToKerb: 1, Kerb: 2, Pause: 3, Post: 4, Board: 5, Alight: 6, /** sent from one place to the next by somebody else (deliver.ts, fares.ts) */ Job: 7 } as const;
/** What goes for the way to the next place on a job: stand still instead; onto the road; through a door in the wall; on without slowing down; straight on, whoever is in the way; at the height of the kerb, whose edge the map of the road knows only roughly; a movement has taken over, see hold(); or on stairs, see floor(). */
export const PASS = { Stay: 1, Road: 2, Door: 4, On: 8, Blind: 16, High: 32, Held: 64, Stairs: 128 } as const;
/** Traits. */ const TR = { Phone: 1, Bold: 2, Bag: 4, Dog: 8, Jog: 16, Tipsy: 32, /** hand in hand with the other one of a group of two */ Pair: 64, /** with a cigarette in the hand; not for children, see grown() */ Smoke: 128 } as const;
/** Radius of the lively bubble. */ export const REACH = 260;
const BODY = 0.25, /** what shoulders keep from a wall */ SHOULDER = 0.28, LOOK = 3.4, GRID = 192, GCELL = 3.2, NB = 4, MAXN = 36, SLOTS = 20, COLS = 5, INF = 1e9; /** How high the sidewalk is above the road. */ export const KERB_Y = 0.15;
/** Where a friend may start: metres aside and behind. */ const ALONE = [[0, 0]] as const, BESIDE = [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.65], [0, 1.3], [0, -0.65]] as const;
/** Metres between two people who hold hands, and how far apart they may drift before each finds the way alone. */ const GAP = 0.62, LOST = 2.4;
/** Headings tried when the straight way is blocked, radians; right first. */
/** Ways past a wall or a kerb, as turns away from the wanted step. */ const SLIDE = [0.6, -0.6, 1.1, -1.1, 1.5, -1.5, 2.1, -2.1] as const;
/** Those who stand or sit outside of their own free will and leave when it begins to rain. */
const LOITER = new Set<number>([POST.Bench, POST.Chat, POST.Photo, POST.Alone, POST.Queue, POST.Out, POST.Window, ...Object.values(LEISURE)]);
const TURNS = [0, -0.2, 0.2, -0.42, 0.42, -0.7, 0.7, -1.05, 1.05, -1.5, 1.5] as const;

/** Ground around somebody on which nobody else steps, whichever way they come and however thick the crowd is: middle, metres, and by id who may all the same. */
export interface Room { x: number; z: number; r: number; own: ReadonlySet<number> }

export class Peds {
  /** Set anew by a rare encounter in every step (world/encounters.ts), empty otherwise. */ rooms: readonly Room[] = [];
  readonly cap: number; /** How many of them the streets may use, set from outside: at most `cap`. */ room: number; n = 0; private serial = 1;
  /** 0 on the sidewalk, 1 on the line in the road, between them on the way, see roam(). */ private readonly road: Float32Array;
  readonly id: Uint32Array; readonly st: Uint8Array; readonly act: Uint8Array; readonly trait: Uint8Array; /** WHO */ readonly who: Uint8Array;
  readonly x: Float64Array; readonly z: Float64Array; readonly y: Float32Array; readonly yaw: Float32Array; private readonly yawV: Float32Array; private readonly yawT: Float32Array;
  readonly speed: Float32Array; private readonly speedT: Float32Array; /** m/s. */ readonly vx: Float32Array; readonly vz: Float32Array; readonly dist: Float64Array; readonly look: Float32Array;
  /** Comfortable speed; preferred side 0 middle … 1 far right; rain at which the umbrella opens. */ readonly pace: Float32Array; private readonly pref: Float32Array; private readonly brolly: Float32Array;
  // --- path: edge and direction, the next one, the one before, sideways lines on both, where to turn off
  readonly e: Int32Array; readonly r: Uint8Array; readonly nx: Int32Array; readonly nr: Uint8Array; private readonly pe: Int32Array;
  private readonly off: Float32Array; private readonly offN: Float32Array; private readonly turnAt: Float32Array; private readonly goal: Int16Array; private readonly goalId: Uint32Array;
  /** Waiting place at a kerb (+1), crossing it belongs to. */ private readonly slot: Int32Array; private readonly ke: Int32Array; private readonly kr: Uint8Array;
  /** Post taken, or -1. */ readonly post: Int32Array;
  /** Aim of a walk off the graph; below the streets how far along a way. */ readonly ax: Float32Array; private readonly az: Float32Array;
  private readonly timer: Float32Array; readonly stuck: Float32Array; private readonly still: Float32Array; readonly dev: Float32Array; private readonly gone: Uint8Array;
  /** How far somebody has to walk before the dog may stop again, on the scale of `dist`. */ private readonly rest: Float64Array;
  /** On a job: PASS, and what is in both hands (PedState.load). */ readonly pass: Uint8Array; readonly load: Uint8Array; /** PedState.done */ readonly done: Float32Array; /** The umbrella stays shut, whatever the weather. */ private readonly shut: Uint8Array; /** A suitcase on wheels at their side. */ private readonly wheels: Uint8Array; /** The movement of hold() the other way round. */ private readonly left_: Uint8Array;
  /** Car doors that stand open over the sidewalk, set by fares.ts and deliver.ts in every step: x and z of each, and how many. */ readonly flaps = new Float64Array(20); flapN = 0;
  /** What a car has knocked over and lies in their way: x, z, radius and height above the sea of each, see world/knocked.ts. */ lying: readonly number[] = [];
  /** Group and place in it: 0 leads, others walk to the right or left. */ readonly grp: Int16Array; readonly gk: Int8Array;
  private readonly nb: Int32Array; private readonly all: { [i: number]: number }[];
  private readonly gm: Int32Array; private readonly gn: Uint8Array; private readonly gfree: Int16Array; private gfreeN = 0;
  // --- neighbourhood
  private readonly head = new Int32Array(GRID * GRID); private readonly next: Int32Array; private gx0 = 0; private gz0 = 0;
  /** How far away those in `nb` are, squared. */ private readonly nd = new Float64Array(NB);
  private readonly NX = new Float64Array(MAXN); private readonly NZ = new Float64Array(MAXN); private readonly NVX = new Float64Array(MAXN); private readonly NVZ = new Float64Array(MAXN); private readonly NR = new Float64Array(MAXN); private nn = 0; /** The first `np` are people; free() looks at nn0 and up. */ private np = 0; private nn0 = 0;
  /** Trees and lamps come first among the things on the pavement: how many there are, and the one gather() found within reach of a lead, or -1. */ private readonly poles: number; private pole = -1;
  // --- kerbs
  private readonly slotX: Float32Array; private readonly slotZ: Float32Array; private readonly slotOk: Uint8Array; private readonly slotBy: Int32Array;
  /** Cars standing on or about to cross a crossing: intervals along it, and whether one cannot stop any more. */ private readonly scanT: Int32Array; private readonly occN: Uint8Array; private readonly occ0: Float32Array; private readonly occ1: Float32Array; private readonly risk: Uint8Array;
  // --- streaming
  private readonly count: Uint16Array; readonly postBy: Int32Array; private cursor = 0; private scale = 1; private spread = REACH * 1.4; posted = 0; private sinceCount = 0;
  private readonly rnd: Rand; private pvx = 0; private pvz = 0; private lpx = 1e9; private lpz = 1e9;
  private mood = 1; private readonly P = new Float64Array(4);
  readonly goals: Goals; readonly posts: Posts; private readonly below: Below; /** Three or four who are out together. */ readonly party: Parties;
  // streetcars at stops
  private readonly tramId: Int32Array; private readonly tramOut: Int32Array; private readonly tramT: Float32Array; private readonly D = new Float64Array(2);

  constructor(readonly w: Walk, readonly sig: Signals, readonly ctx: Ctx, readonly tr: Traffic, readonly trams: Trams, cap: number, seed: number, posts?: Posts) {
    const n = (this.cap = this.room = Math.max(1, cap)), f = () => new Float32Array(n), u8 = () => new Uint8Array(n), i32 = () => new Int32Array(n).fill(-1);
    this.id = new Uint32Array(n); this.st = u8(); this.act = u8(); this.trait = u8(); this.who = u8(); this.x = new Float64Array(n); this.z = new Float64Array(n); this.y = f(); this.yaw = f(); this.yawV = f(); this.yawT = f(); this.speed = f(); this.speedT = f(); this.vx = f(); this.vz = f(); this.dist = new Float64Array(n); this.look = f();
    this.pace = f(); this.pref = f(); this.brolly = f(); this.e = i32(); this.r = u8(); this.nx = i32(); this.nr = u8(); this.pe = i32(); this.off = f(); this.offN = f(); this.turnAt = f(); this.goal = new Int16Array(n); this.goalId = new Uint32Array(n); this.slot = new Int32Array(n); this.ke = i32(); this.kr = u8(); this.post = i32(); this.ax = f(); this.az = f();
    this.timer = f(); this.stuck = f(); this.still = f(); this.dev = f(); this.gone = u8(); this.pass = u8(); this.load = u8(); this.done = f(); this.shut = u8(); this.wheels = u8(); this.left_ = u8(); this.road = f(); this.rest = new Float64Array(n); this.poles = w.s.trees.length + w.s.lamps.length; this.grp = new Int16Array(n).fill(-1); this.gk = new Int8Array(n); this.nb = new Int32Array(n * NB).fill(-1); this.next = new Int32Array(n);
    this.alarm = new Alarm(cap); this.all = [this.id, this.st, this.act, this.trait, this.who, this.x, this.z, this.y, this.yaw, this.yawV, this.yawT, this.speed, this.speedT, this.vx, this.vz, this.dist, this.look, this.pace, this.pref, this.brolly, this.e, this.r, this.nx, this.nr, this.pe, this.off, this.offN, this.turnAt, this.goal, this.goalId, this.slot, this.ke, this.kr, this.post, this.ax, this.az, this.timer, this.stuck, this.still, this.dev, this.gone, this.pass, this.load, this.done, this.shut, this.wheels, this.road, this.rest, this.grp, this.gk, ...this.alarm.all];
    const G = Math.ceil(n / 2) + 1; this.gm = new Int32Array(G * MATES).fill(-1); this.gn = new Uint8Array(G); this.gfree = new Int16Array(G); for (let i = 0; i < G; i++) this.gfree[this.gfreeN++] = G - 1 - i;
    this.rnd = new Rand(seed ^ 0x9ed5); this.goals = new Goals(w, ctx, seed); this.posts = posts ?? new Posts(w, seed); this.below = new Below(this, ctx); this.party = new Parties(this, { pe: this.pe, off: this.off, turnAt: this.turnAt, pref: this.pref, yawT: this.yawT, speedT: this.speedT, timer: this.timer, goal: this.goal, gm: this.gm, gn: this.gn, line: (e, r, p, k) => this.line(e, r, p, k), round: (e, r, o, p) => this.round(e, r, o, p), choose: (i, n, from) => this.choose(i, n, from), stroll: (n, from) => this.stroll(n, from), route: (i) => this.route(i), bend: (i) => this.bend(i), quit: (i) => this.quit(i), team: (a, b) => this.team(a, b), strangers: (x, z, r, g) => this.strangers(x, z, r, g) }, ctx, G, seed); this.all.push(...this.party.own); this.postBy = new Int32Array(this.posts.n); this.count = new Uint16Array(w.cn * w.cm);
    // waiting places: a loose block in front of every crossing
    const C = w.net.crossings, m = C.length; this.slotX = new Float32Array(m * 2 * SLOTS); this.slotZ = new Float32Array(m * 2 * SLOTS); this.slotOk = new Uint8Array(m * 2 * SLOTS); this.slotBy = new Int32Array(m * 2 * SLOTS);
    this.scanT = new Int32Array(m).fill(-99); this.occN = new Uint8Array(m); this.occ0 = new Float32Array(m * 8); this.occ1 = new Float32Array(m * 8); this.risk = new Uint8Array(m);
    C.forEach((q, c) => { for (const end of [0, 1]) for (let k = 0; k < SLOTS; k++) {
      const i = (c * 2 + end) * SLOTS + k, row = Math.floor(k / COLS), col = (k % COLS) - (COLS - 1) / 2, sg = end ? -1 : 1, at = end ? q.k1 : q.k0, h1 = hash2(i, seed) - 0.5, h2 = hash2(i, seed + 1) - 0.5, back = 0.5 + row * 0.8 + h1 * 0.3 + 0.1 * Math.abs(col), s = at - sg * back, l = (col + (row % 2) * 0.5 - 0.25) * 0.74 + h2 * 0.26;
      const x = q.ax + q.dx * s - q.dz * l, z = q.az + q.dz * s + q.dx * l; this.slotX[i] = x; this.slotZ[i] = z;
      this.slotOk[i] = !w.net.road.at(x, z) && !w.net.road.at(x + 0.2, z) && !w.net.road.at(x - 0.2, z) && !w.net.road.at(x, z + 0.2) && !w.net.road.at(x, z - 0.2) && w.stands(x, z, SHOULDER) && !w.bump(x, z, 0.3) ? 1 : 0;
    } });
    const T = Math.max(1, trams.cap); this.tramId = new Int32Array(T).fill(-1); this.tramOut = new Int32Array(T); this.tramT = new Float32Array(T);
  }

  // ------------------------------------------------------------------------------------------------ population

  private add(x: number, z: number, yaw: number): number {
    if (this.n >= this.cap || (this.own?.list.length && this.own.near(x, z, 0, 1) < BODY)) return -1; const i = this.n++, R = this.rnd;
    this.id[i] = this.serial++; this.x[i] = x; this.z[i] = z; this.y[i] = this.w.net.road.at(x, z) ? 0 : KERB_Y + landAt(x, z); this.yaw[i] = this.yawT[i] = yaw; this.yawV[i] = 0; this.speed[i] = this.speedT[i] = 0; this.vx[i] = this.vz[i] = 0; this.dist[i] = R.next() * 40; this.rest[i] = 0; this.look[i] = R.next();
    this.pace[i] = clamp(R.gauss(1.36, 0.17), 1, 1.7); this.pref[i] = R.next(); this.brolly[i] = R.next() < 0.86 ? 0.07 + 0.32 * R.next() : 2; this.trait[i] = (R.next() < 0.3 ? TR.Phone : 0) | (R.next() < 0.3 ? TR.Bold : 0) | (R.next() < 0.45 ? TR.Bag : 0) | (R.next() < 0.007 ? TR.Smoke : 0);
    this.who[i] = this.ctx.hour < 6 || this.ctx.hour > 21 ? WHO.Late : WHO.Any; this.st[i] = PS.Walk; this.act[i] = ACT.Walk; this.e[i] = this.nx[i] = this.pe[i] = this.post[i] = this.ke[i] = this.grp[i] = -1; this.r[i] = this.nr[i] = this.kr[i] = 0; this.off[i] = this.offN[i] = this.ax[i] = this.az[i] = 0; this.turnAt[i] = INF; this.goalId[i] = 0;
    this.alarm.mode[i] = 0; this.gk[i] = 0; this.slot[i] = 0; this.goal[i] = -1; this.timer[i] = this.stuck[i] = this.still[i] = this.dev[i] = 0; this.gone[i] = this.pass[i] = this.load[i] = this.done[i] = this.shut[i] = this.wheels[i] = this.road[i] = 0; for (let k = 0; k < NB; k++) this.nb[i * NB + k] = -1;
    return i;
  }
  /** Remove i; the last one takes its place, so the arrays stay dense and everybody else keeps their index. */
  private kill(i: number): void {
    if (this.slot[i]) this.slotBy[this.slot[i]! - 1] = 0; if (this.post[i]! >= 0) { this.postBy[this.post[i]!] = 0; this.posted--; } this.quit(i);
    const m = --this.n; if (i === m) return;
    for (let k = 0; k < this.all.length; k++) { const a = this.all[k]!; a[i] = a[m]!; } for (let k = 0; k < NB; k++) this.nb[i * NB + k] = this.nb[m * NB + k]!;
    if (this.slot[i]) this.slotBy[this.slot[i]! - 1] = i + 1; if (this.post[i]! >= 0) this.postBy[this.post[i]!] = i + 1;
    const g = this.grp[i]!; if (g >= 0) for (let k = 0; k < MATES; k++) if (this.gm[g * MATES + k] === m) this.gm[g * MATES + k] = i;
  }
  /** Leave the group. */
  private quit(i: number): void {
    const g = this.grp[i]!; if (g < 0) return; this.grp[i] = -1; this.gk[i] = 0; this.trait[i] = this.trait[i]! & ~TR.Pair; const o = g * MATES, z = MATES - 1, n = --this.gn[g]!;
    let k = 0; while (k < z && this.gm[o + k] !== i) k++; for (; k < z; k++) this.gm[o + k] = this.gm[o + k + 1]!; this.gm[o + z] = -1;
    if (n === 1) { const j = this.gm[o]!; this.grp[j] = -1; this.gk[j] = 0; this.trait[j] = this.trait[j]! & ~TR.Pair; this.gn[g] = 0; this.gm[o] = -1; this.gfree[this.gfreeN++] = g; this.party.left(g, j); } else for (let q = 0; q < n; q++) this.gk[this.gm[o + q]!] = q;
  }
  /** Two become a group. */
  private team(a: number, b: number): number { const g = this.gfree[--this.gfreeN]!; this.grp[a] = this.grp[b] = g; this.gk[a] = 0; this.gk[b] = 1; this.gm[g * MATES] = a; this.gm[g * MATES + 1] = b; this.gn[g] = 2; return g; }
  private leader(i: number): number { const g = this.grp[i]!; return g < 0 ? i : this.gm[g * MATES]!; }
  /** Whom i leads by the hand, or -1. */
  private led(i: number): number { return this.trait[i]! & TR.Pair && !this.gk[i] && this.grp[i]! >= 0 ? this.gm[this.grp[i]! * MATES + 1]! : -1; }
  /** Place in the group as line() wants it: -1 for whoever needs room for two, 3 for the second of two runners. */
  private rank(i: number): number { const k = this.gk[i]!; return k ? (this.trait[i]! & TR.Jog ? 3 : k) : this.trait[i]! & TR.Pair ? -1 : 0; }
  apart(i: number, j: number): number { return hypot(this.x[i]! - this.x[j]!, this.z[i]! - this.z[j]!); }

  /** Someone walking along edge e at arc length s, alone or with friends. */
  private walker(e: number, s: number, careful: boolean): number {
    const w = this.w, R = this.rnd, g = this.goals.pick(R); if (g < 0 || this.n >= this.room) return -1;
    const f = this.goals.field(g), a = w.A[e]!, b = w.B[e]!, da = f[a]! + s, db = f[b]! + w.len[e]! - s; if (da > 1e8 && db > 1e8) return -1;
    const r = da < db ? 1 : 0, sg = r ? -1 : 1, dx = w.ux[e]! * sg, dz = w.uz[e]! * sg, yaw = Math.atan2(-dx, -dz), c = this.ctx, jog = R.next() * w.now(e) < w.runners(e), who = jog ? WHO.Runner : this.outFor(e), night = who === WHO.Night, out = night || who === WHO.Dinner, lunch = who === WHO.Office && c.hour > 11.4 && c.hour < 14, alone = who === WHO.Commuter || who === WHO.Shift, size = R.next(), crew = jog ? 0 : this.party.wish(e, who), many = jog ? (size < 0.14 ? 2 : 1) : crew ? this.party.size(crew) : size < (out ? 0.56 : who === WHO.Young ? 0.42 : lunch ? 0.4 : alone ? 0.07 : 0.28) ? 2 : 1; if (crew) s = r ? Math.min(s, w.len[e]! - 2.3) : Math.max(s, 2.3);
    const pair = many === 2 && !jog && !alone && who !== WHO.Office && R.next() < this.fond(e, out) * (who === WHO.Young ? 0.35 : 1), dog = many === 1 && !jog && !out && !lunch && who !== WHO.Shift && R.next() < this.dogs(e), tipsy = night && !pair && c.hour < 5 && R.next() < 0.3, pace = pair ? R.range(1.02, 1.28) : jog ? R.range(2.45, 3.25) : crew ? this.party.pace(crew) : 0, first = this.n, she = pair && R.next() < 0.5, alike = pair && R.next() < 0.12; let lead = -1; // most couples are a man and a woman
    for (let k = 0; k < many; k++) {
      const pref = lead < 0 ? R.next() : this.pref[lead]!, o = pair && lead >= 0 ? this.off[lead]! - GAP : this.line(e, r, pref, pair ? -1 : crew ? 0 : jog && k ? 3 : k), l = r ? -o : o; let x = 0, z = 0, ok = false, by = 0, behind = 0;
      for (const [aside, back] of crew ? this.party.start(k) : k && !pair ? BESIDE : ALONE) { // where the line of two friends is the same because the sidewalk is narrow, the second one starts beside or behind the first, not inside
        const t = s - back * sg, v = l + aside; if (t < 0 || t > w.len[e]!) continue; x = w.X[a]! + w.ux[e]! * t - w.uz[e]! * v; z = w.Z[a]! + w.uz[e]! * t + w.ux[e]! * v;
        if ((ok = !(w.net.road.at(x, z) || !w.stands(x, z, SHOULDER) || w.bump(x, z, 0.2) || this.crowded(x, z, 0.5, first) || this.among(first, x, z) || (careful && !c.hidden(x, z, 30, 205))))) { by = r ? -aside : aside; behind = back; break; }
      }
      if (!ok) { if (!k) return -1; continue; }
      const i = this.add(x, z, yaw); if (i < 0) break; this.e[i] = e; this.r[i] = r; this.goal[i] = g; this.goalId[i] = this.goals.serial[g]!; this.pref[i] = pref;
      this.who[i] = crew ? this.party.role(crew, who, k) : who; if (who === WHO.Young && R.next() < 0.45) this.trait[i] = this.trait[i]! | TR.Phone; if (night) this.pace[i] = R.range(1.08, 1.4); if (tipsy) { this.trait[i] = this.trait[i]! | TR.Tipsy; this.pace[i] = R.range(0.9, 1.1); }
      if (pace) this.pace[i] = pace; if (jog) this.trait[i] = TR.Jog; else if (pair) { this.trait[i] = (this.trait[i]! & TR.Bold) | TR.Pair; const her = lead < 0 || alike ? she : !she; this.who[i] = out ? (her ? WHO.DateHer : WHO.Date) : her ? WHO.CoupleHer : WHO.Couple; } else if (dog) { this.who[i] = WHO.Dog; this.trait[i] = (this.trait[i]! & TR.Bold) | TR.Dog; this.pace[i] = R.range(0.95, 1.2); }
      if (lead < 0) lead = i;
      else {
        if (this.grp[lead]! < 0) { const q = this.gfree[--this.gfreeN]!; this.grp[lead] = q; this.gn[q] = 1; this.gm[q * MATES] = lead; if (crew) this.party.form(q, crew, lead); if (!pace) this.pace[lead] = Math.max(1, this.pace[lead]! * 0.92); }
        const q = this.grp[lead]!, m = this.gn[q]!; this.gk[i] = m; this.gm[q * MATES + m] = i; this.gn[q] = m + 1; this.grp[i] = q; this.pace[i] = this.pace[lead]!; if (crew) this.party.enter(i, by, behind); if (pair) this.dist[i] = this.dist[lead]!;
      }
      this.grown(i); this.speed[i] = this.speedT[i] = this.pace[i]!; this.off[i] = pair ? o : this.line(e, r, pref, this.rank(i)); this.route(i);
    }
    if (crew && lead >= 0 && this.grp[lead]! >= 0) this.party.begin(this.grp[lead]!);
    if (pair && lead >= 0 && this.grp[lead]! < 0) this.trait[lead] = this.trait[lead]! & ~TR.Pair; // there was no room for the other one
    return lead;
  }
  /** Whoever smokes is not a child. */
  private grown(i: number): void { if (this.trait[i]! & TR.Smoke) this.who[i] = adult(this.who[i]!); }
  /** Share of the couples among two people who walk together. */
  private fond(e: number, night: boolean): number { const w = this.w, h = this.ctx.hour; return night ? 0.62 : w.green[e] || w.pull[e] === PULL.Leisure ? 0.7 : h > 18.5 || h < 5 ? 0.62 : w.pull[e] === PULL.Office ? 0.18 : 0.48; }
  /** Share of dog owners among those who walk alone: many by the lake, in parks and where people live, few in a throng. */
  private dogs(e: number): number { const w = this.w, c = this.ctx, d = w.dens[e]!; return (w.green[e] ? 0.14 : w.pull[e] === PULL.Home ? 0.17 : w.pull[e] === PULL.Leisure ? (w.kind[e] === PATH && d < 0.04 ? 0.26 : 0.09) : d < 0.12 ? 0.035 : 0.007) * at24(DOGS, c.hour) * (1 - 0.5 * c.rain) * (1 - 0.8 * c.storm); }
  /** Why somebody walks along edge e at this hour. */
  private outFor(e: number): number {
    const w = this.w, c = this.ctx, a = w.A[e]!, b = w.B[e]!; return purpose(c.hour, c.weekday, w.pull[e]!, w.lateShare(e), (w.X[a]! + w.X[b]!) / 2, (w.Z[a]! + w.Z[b]!) / 2, this.rnd.next());
  }
  /** Who sits on the patio of a restaurant: whoever is about by day, without the hurry, then those out for dinner. */
  private guest(e: number): number { const h = this.ctx.hour; if (h > 17.5 || h < 5) return WHO.Dinner; const q = adult(this.outFor(e)); return q === WHO.Commuter || q === WHO.Shift ? WHO.Late : q; }
  // --- people on a job
  /** Somebody who goes where `send` says: the same as before if `id` and `look` are given. Returns the place in the list, or -1 if there is no room. */
  hire(x: number, z: number, yaw: number, id: number, look: number, who: number = WHO.Courier): number {
    const i = this.add(x, z, yaw); if (i < 0) return -1; if (id) { this.id[i] = id; this.look[i] = look; } this.st[i] = PS.Job; this.who[i] = who; this.trait[i] = 0; this.brolly[i] = 2; this.pass[i] = PASS.Stay; return i;
  }
  /** Where the one with this id is in the list now, or -1; `at` = where that was the last time. */
  find(id: number, at: number): number { if (at < this.n && this.id[at] === id) return at; for (let i = 0; i < this.n; i++) if (this.id[i] === id) return i; return -1; }
  send(i: number, x: number, z: number, pass: number, pace: number): void { this.ax[i] = x; this.az[i] = z; this.pass[i] = pass; this.pace[i] = pace; this.stuck[i] = 0; }
  stand(i: number, yaw: number): void { this.pass[i] = PASS.Stay; this.speedT[i] = 0; this.yawT[i] = yaw; }
  /** Metres to where i was sent. */
  left(i: number): number { return hypot(this.ax[i]! - this.x[i]!, this.az[i]! - this.z[i]!); }
  dismiss(i: number): void { this.gone[i] = 1; }
  /** No room for one more: somebody out of sight goes home. */
  makeRoom(many = 1): void { for (let i = this.n - 1; i >= 0; i--) if (this.st[i] === PS.Walk && this.grp[i]! < 0 && !this.gone[i] && this.ctx.hidden(this.x[i]!, this.z[i]!, 30, 205)) { this.gone[i] = 1; if (--many <= 0) return; } }
  /** Somebody on foot not far from x, z who could want something there: grown up (or `any`), alone, on the way in that direction (`ahead`: cosine of the turn at most), and with nothing in between; into a `bar` only who does not abstain. They are on a job from now on. Returns the place in the list, or -1. */
  claim(x: number, z: number, far: number, ahead = -0.3, any = false, bar = false): number {
    const w = this.w; let hit = -1, best = INF;
    for (let i = 0; i < this.n; i++) {
      const dx = x - this.x[i]!, dz = z - this.z[i]!, d = hypot(dx, dz), who = this.who[i]!; if (d > far || d < 2.5 || this.st[i] !== PS.Walk || this.gone[i] || this.grp[i]! >= 0 || this.trait[i]! & (TR.Dog | TR.Jog | TR.Tipsy) || !single(who) || this.wheels[i] || (adult(who) !== who && !any) || (bar && this.abstains?.(this.id[i]!)) || w.cross[this.e[i]!]! >= 0 || w.net.road.at(this.x[i]!, this.z[i]!)) continue;
      const on = (dx * -Math.sin(this.yaw[i]!) + dz * -Math.cos(this.yaw[i]!)) / d, c = d + 14 * (1 - on); if (on < ahead || c > best) continue; let free = true, solid = 0; // (nobody turns right round)
      for (let q = 0.3; q < d && free; q += 0.3) { const px = this.x[i]! + (dx * q) / d, pz = this.z[i]! + (dz * q) / d; if (w.noGo.at(px, pz) || w.net.road.at(px, pz)) free = false; else if (w.bump(px, pz, 0.15)) free = ++solid < 4; else solid = 0; } if (free) { best = c; hit = i; }
    }
    if (hit >= 0) { this.st[hit] = PS.Job; this.pass[hit] = PASS.Stay; } return hit;
  }
  /** Whoever stands about when the rain begins, in full view, walks away like anybody else. */
  walkOff(i: number): void { this.postBy[this.post[i]!] = 0; this.post[i] = -1; this.posted--; this.release(i); }
  /** The chairs at this place are knocked over, or stand again: whoever sat there gets up. */
  seats(x: number, z: number, r: number, gone: boolean): void { this.posts.shut(x, z, r, gone); if (gone) for (let i = 0; i < this.n; i++) if (this.st[i] === PS.Post && hypot(this.x[i]! - x, this.z[i]! - z) < r) this.walkOff(i); }
  /** Somebody on a job finds their own way from here. */
  release(i: number): void { this.shut[i] = this.done[i] = 0; const e = this.beside(this.x[i]!, this.z[i]!); if (e < 0) { this.gone[i] = 1; return; } this.toSidewalk(i, e); this.pass[i] = PASS.High; this.stuck[i] = 0; if (this.brolly[i]! > 1) this.brolly[i] = 0.07 + 0.32 * this.rnd.next(); }
  /** Set by the page, which knows who looks how: does this one stay out of bars? */ abstains: ((id: number) => boolean) | null = null;
  /** What somebody who turns up at x, z is out for at this hour; `bar` as in Doors. */
  someone(x: number, z: number, grown: boolean, bar = 0): number { const h = this.ctx.hour; if (bar) return bar === 1 && (h > 18.5 || h < 5) ? WHO.Night : WHO.Bar; const e = this.beside(x, z), q = e < 0 ? WHO.Late : this.outFor(e); return grown ? adult(q) : q; }
  /** Folds the umbrella before a door. */ furl(i: number): void { this.shut[i] = 1; }
  /** On a job with PASS.Stairs: so high above the sidewalk. */ floor(i: number, high: number): void { this.y[i] = KERB_Y + landAt(this.x[i]!, this.z[i]!) + high; }
  /** With a bag over the shoulder, with a suitcase on wheels. */ equip(i: number, bag: boolean, wheels: boolean): void { this.trait[i] = (this.trait[i]! & ~TR.Bag) | (bag ? TR.Bag : 0); this.wheels[i] = wheels ? 1 : 0; }
  /** What somebody on a job does while they stand, ACT; at once if nobody has seen them before. Whoever sits stays exactly there. */ pose(i: number, act: number, now = false): void { this.act[i] = act; if (now) this.still[i] = 1; }
  /** From now on a movement decides where the body of i is (PedState.done), which begins and ends standing exactly here. */
  hold(i: number, x: number, z: number, yaw: number, left: boolean): void { this.left_[i] = left ? 1 : 0; this.x[i] = x; this.z[i] = z; this.yaw[i] = this.yawT[i] = yaw; this.y[i] = KERB_Y + landAt(x, z); this.pass[i] = PASS.Stay | PASS.Held | PASS.High; this.speed[i] = this.speedT[i] = this.yawV[i] = this.vx[i] = this.vz[i] = 0; }
  // --- outside clubs (nights.ts)
  /** People who are kept there: the sidewalks do with so many fewer. */ outside = 0;
  /** Somebody at the door of a club, on a job like those of hire(); every second one has an umbrella. */
  clubber(x: number, z: number, yaw: number, who: number): number { const i = this.hire(x, z, yaw, 0, 0, who); if (i >= 0 && who !== WHO.Door && this.rnd.next() < 0.5) this.brolly[i] = 0.07 + 0.32 * this.rnd.next(); return i; }
  /** Stays there from now on like somebody at a post and does this, until send(): nobody pushes them. */
  park(i: number, act: number): void { this.st[i] = PS.Post; this.post[i] = -1; this.act[i] = act; this.pass[i] = PASS.Stay; this.trait[i] = (this.trait[i]! & ~TR.Smoke) | (act === ACT.Smoke ? TR.Smoke : 0); this.speed[i] = this.speedT[i] = this.vx[i] = this.vz[i] = this.yawV[i] = 0; this.yawT[i] = this.yaw[i]!; }
  /** Somebody by themselves stops for `secs` and does this; -1: goes on after so many seconds (dogs.ts). */
  halt(i: number, secs: number, act: number, yaw: number): void { if (act < 0) { if (this.st[i] === PS.Pause) this.timer[i] = Math.min(this.timer[i]!, secs); return; } this.st[i] = PS.Pause; this.timer[i] = secs; this.act[i] = act; this.speedT[i] = 0; this.yawT[i] = yaw; this.rest[i] = this.dist[i]! + 40; }
  halts(i: number): boolean { return this.st[i] === PS.Walk && !this.pass[i] && this.grp[i]! < 0 && !(this.trait[i]! & TR.Jog) && this.w.cross[this.e[i]!]! < 0 && !this.w.net.road.at(this.x[i]!, this.z[i]!); }
  unpark(i: number): void { this.st[i] = PS.Job; this.act[i] = ACT.Walk; this.still[i] = 0; }
  /** Friends who walk by within `far` and would go into a bar, all of them: on a job from now on, their places in `out`. Returns how many. */
  friends(x: number, z: number, far: number, out: Int32Array): number {
    const w = this.w; let hit = -1, best = far; for (let i = 0; i < this.n; i++) {
      const g = this.grp[i]!; if (g < 0 || this.gk[i] || this.st[i] !== PS.Walk || this.trait[i]! & (TR.Dog | TR.Jog) || w.cross[this.e[i]!]! >= 0) continue; const d = hypot(this.x[i]! - x, this.z[i]! - z), who = this.who[i]!; if (d > best || d < 2.5 || (who !== WHO.Night && who !== WHO.Late && who !== WHO.Date && who !== WHO.DateHer && who !== WHO.Dinner)) continue;
      let all = true; for (let k = 0; k < this.gn[g]!; k++) { const j = this.gm[g * MATES + k]!; if (this.st[j] !== PS.Walk || this.gone[j] || this.apart(i, j) > 3 || w.net.road.at(this.x[j]!, this.z[j]!) || this.abstains?.(this.id[j]!)) all = false; } if (all) { best = d; hit = i; }
    }
    if (hit < 0) return 0; const g = this.grp[hit]!, n = this.gn[g]!; for (let k = 0; k < n; k++) out[k] = this.gm[g * MATES + k]!; for (let k = 0; k < n; k++) { const j = out[k]!; this.quit(j); this.st[j] = PS.Job; this.pass[j] = PASS.Stay; } return n;
  }
  /** Is anybody (with an index below `until`, and not `but`) within r? */
  crowded(x: number, z: number, r: number, until: number, but = -1): boolean {
    const a = Math.floor((x - this.gx0) / GCELL), b = Math.floor((z - this.gz0) / GCELL); if (a < 1 || b < 1 || a > GRID - 2 || b > GRID - 2) return false;
    for (let q = b - 1; q <= b + 1; q++) for (let p = a - 1; p <= a + 1; p++) for (let j = this.head[q * GRID + p]!; j >= 0; j = this.next[j]!) if (j < until && j !== but && hypot(this.x[j]! - x, this.z[j]! - z) < r) return true;
    return false;
  }
  /** How many who do not belong to group g are within r? */
  private strangers(x: number, z: number, r: number, g: number): number {
    const a = Math.floor((x - this.gx0) / GCELL), b = Math.floor((z - this.gz0) / GCELL); let n = 0; if (a < 1 || b < 1 || a > GRID - 2 || b > GRID - 2) return 0;
    for (let q = b - 1; q <= b + 1; q++) for (let p = a - 1; p <= a + 1; p++) for (let j = this.head[q * GRID + p]!; j >= 0; j = this.next[j]!) if (j < this.n && this.grp[j] !== g && hypot(this.x[j]! - x, this.z[j]! - z) < r) n++; return n;
  }
  /** Does one of those who have come since `first` stand there? The grid does not know them yet. */ private among(first: number, x: number, z: number): boolean { for (let j = first; j < this.n; j++) if (hypot(this.x[j]! - x, this.z[j]! - z) < 0.5) return true; return false; }
  private settle(p: number, any = false): number {
    const o = this.posts, i = this.add(o.x[p]!, o.z[p]!, o.yaw[p]!); if (i < 0) return -1;
    this.st[i] = PS.Post; this.act[i] = o.act[p]!; this.post[i] = p; this.postBy[p] = i + 1; this.posted++; this.y[i] = KERB_Y + landAt(this.x[i]!, this.z[i]!); const k = o.kind[p]!, h = this.ctx.hour, bar = o.scene[p]! > 0 && o.scene[p]! <= SCENE.Cocktail; if (k === POST.Cook) this.y[i] = FLOOR + landAt(this.x[i]!, this.z[i]!); if (k === POST.Cook || (k === POST.Vendor && o.act[p] === ACT.Idle)) this.trait[i] = 0;
    this.who[i] = k === POST.Door ? WHO.Door : bar ? (k !== POST.Server && (h > 18.5 || h < 5) ? WHO.Night : WHO.Bar) : k === POST.Server ? WHO.Late : k === POST.Patio ? this.guest(Math.max(0, o.edge[p]!)) : (k === POST.Queue || k === POST.Out) && (h > 18.5 || h < 1) && (o.scene[p] === SCENE.Theatre || o.scene[p] === SCENE.Dinner) ? WHO.Dinner : this.outFor(Math.max(0, o.edge[p]!)); if (k === POST.Door) this.trait[i] = 0; this.trait[i] = (this.trait[i]! & ~TR.Smoke) | (o.act[p] === ACT.Smoke ? TR.Smoke : 0); this.grown(i); this.atEase(i, p, k); if (k === POST.Below) this.below.enter(i, p, any); return i;
  }
  /** What somebody does with their free time where they just settled, see spare.ts. */
  private atEase(i: number, p: number, k: number): void {
    if (k >= LEISURE.Picnic) { this.who[i] = k === LEISURE.Stretch ? WHO.Runner : k <= LEISURE.Lawn || k === LEISURE.Busker ? WHO.Late : adult(this.who[i]!); if (k <= LEISURE.Lawn) this.y[i] = this.y[i]! + onSand(this.posts.rugs, p); this.trait[i] = k === LEISURE.Picnic && hash2(this.posts.band[p]!, 5) < 0.18 && this.posts.band[p - 1] !== this.posts.band[p] ? TR.Dog : 0; }
    if (k === POST.Bench || k === POST.Shelter || k === POST.Photo || k === LEISURE.Chair) this.act[i] = seated(this.act[i]!, k === POST.Photo, k === POST.Shelter, this.rnd.next(), this.ctx, (a) => { for (let j = 0; j < this.n; j++) if (j !== i && this.act[j] === a && hypot(this.x[j]! - this.x[i]!, this.z[j]! - this.z[i]!) < 3.2) return true; return false; });
    if (k === LEISURE.Chair) { this.y[i] = this.y[i]! - 0.15; this.done[i] = 1; } // low, and leaning back (app/spare.ts)
    if (isSpare(this.act[i]!)) { this.trait[i] = this.trait[i]! & ~TR.Bag; if (this.who[i] !== WHO.Runner) this.who[i] = adult(this.who[i]!); }
  }
  /** Is there anybody at posts p to p + n - 1? */ held(p: number, n: number): boolean { for (let k = p; k < p + n; k++) if (this.postBy[k]) return true; return false; }

  // ------------------------------------------------------------------------------------------------ streaming

  /** Is somebody at this post at the moment? */
  private taken(p: number): boolean {
    const o = this.posts, c = this.ctx, k = o.kind[p]!, b = o.band[p]!, own = o.own[p]!, truck = o.truck[p]!; if (truck >= 0) { if (!TRUCKS_NOW.open[truck]) return false; return k === POST.Cook ? hash2(b, Math.floor(c.day)) < o.p[p]! : hash2(b, Math.floor(c.clock / 240 + hash2(b, 9))) < 1.3 * truckRush(c.hour) * (1 - 0.75 * c.rain) * clamp01((c.temp + 16) / 24) && hash2(p, Math.floor(c.clock / 90 + hash2(p, 3))) < o.p[p]!; }
    if (k >= LEISURE.Picnic) return o.edge[p]! >= 0 && hash2(b, Math.floor(c.clock / 420 + hash2(b, 9))) < o.p[p]! * spareNow(k, c, this.w.level[PULL.Run]!);
    if (k === POST.Below) return hash2(b, Math.floor(c.clock / 300 + hash2(b, 9))) < o.p[p]! * this.below.busy(p);
    let q = o.p[p]! * (own < 0 ? this.w.level[o.pull[p]!]! : this.atDoor(k, own));
    if (k === POST.Patio || k === POST.Server) { if (!this.served()) return false; return k === POST.Server || hash2(b, Math.floor(c.clock / 300 + hash2(b, 9))) < patioBusy(c.hour, c.temp); } // (the tables have their own hours, not those of the street)
    else if (k === POST.Bench) q *= (p >= o.yard[0] && p < o.yard[1] && !this.inSeason() ? 0 : 1) * clamp01((c.temp - 2) / 14) * clamp01(1 - 4 * c.rain) * clamp01(1 - 3 * c.wet) * clamp01(1 - 3 * c.snowCover);
    else if (k === POST.Photo || k === POST.Chat || k === POST.Alone) q *= clamp01(1 - 1.6 * c.rain) * (k === POST.Photo && c.night > 0.7 ? 0.5 : 1) * clamp01((c.temp + 12) / 20);
    else if (k === POST.Smoke) q *= clamp01(1 - 1.3 * c.rain) * clamp01((c.temp + 26) / 30) * (1 - 0.7 * c.storm);
    else if (k === POST.Vendor) q = o.act[p] === ACT.Idle ? (c.hour > 10 && c.hour < 22.5 && c.storm < 0.5 ? 1 : 0) : c.hour > 10.5 && c.hour < 22 ? q * (1 - c.rain) : 0;
    return hash2(b, Math.floor(c.clock / 300 + hash2(b, 9))) < q * (k === POST.Vendor ? 1 : 0.45 + 0.55 * this.scale);
  }
  private inSeason(): boolean { const c = this.ctx; return patioSeason(c.snow > 0.05 || c.snowCover > 0.1 ? 3 : 1, c.day); }
  private served(): boolean { const c = this.ctx; return this.inSeason() && patioOpen(c.hour, c.rain, c.wet, c.temp); }
  /** Servers walk from one end of their patio to the other, wait a little at each, and walk back. */
  private serve(dt: number): void {
    const o = this.posts; if (!o.round.size) return; const on = this.served();
    for (const [p, [x1, z1]] of o.round) {
      const i = this.postBy[p]! - 1; if (i < 0) continue; const x0 = o.x[p]!, z0 = o.z[p]!, L = hypot(x1 - x0, z1 - z0), leg = L / 0.8 + 5, t = (this.ctx.clock + p * 7.7) % (2 * leg), back = t >= leg, u = clamp01(((t % leg) - 5) / (leg - 5)), k = back ? 1 - u : u, x = x0 + (x1 - x0) * k, z = z0 + (z1 - z0) * k, d = hypot(x - this.x[i]!, z - this.z[i]!);
      this.x[i] = x; this.z[i] = z; this.dist[i] = this.dist[i]! + d; this.speed[i] = u > 0 && u < 1 && dt > 0 ? 0.8 : 0; this.act[i] = this.speed[i] ? ACT.Walk : ACT.Idle; const s = back ? -1 : 1; this.yaw[i] = Math.atan2(-(x1 - x0) * s, -(z1 - z0) * s);
    }
    // whoever sits goes in as soon as it starts to rain or the day is over
    if (!on) for (let i = 0; i < this.n; i++) if (this.st[i] === PS.Post) { const k = o.kind[this.post[i]!]; if (k === POST.Patio || k === POST.Server) this.gone[i] = 1; }
  }
  /** How much goes on outside front f: with its opening hours, and less in the cold and the wet. */
  private atDoor(kind: number, f: number): number {
    const c = this.ctx, o = this.posts, b = busyAt(o.busy, f, c.hour) * o.evening(f, c), dry = 1 - (kind === POST.Queue || kind === POST.Door ? 0.4 : 0.8) * c.rain - 0.4 * c.snow;
    if (kind === POST.Door) return b > 0.12 ? 1 : 0;
    // a queue is longest while the place fills up; half an hour after closing everybody is still on the pavement
    if (kind === POST.Queue) { const next = busyAt(o.busy, f, (c.hour + 1.2) % 24); return clamp01(b * dry * (next < b * 0.7 ? 0.25 : 1)) * clamp01((c.temp + 24) / 24); }
    if (kind === POST.Spill) { const was = busyAt(o.busy, f, (c.hour + 22.7) % 24); return clamp01((was - b * 0.6) * 1.5 * dry); }
    return clamp01(b * dry) * clamp01((c.temp + 14) / 26);
  }
  private weight(d: number): number { const q = d / this.spread; return d > REACH ? 0 : 1 / (1 + q * q * q * q); }
  /** How far the budget goes: full crowds nearby, thinner far away if there are not enough people to go round. */
  /** How many of all these are in the hall of the station (greathall.ts): the streets go without them. */ indoors = 0; /** And how many up on its platforms (platforms.ts). */ aloft = 0;
  private measure(): void {
    const w = this.w, c = this.ctx; w.tick(c); const budget = (this.room * 0.93 - this.posted - this.indoors - this.aloft - this.outside) * Math.min(1, w.out); // downtown would fill up to the last one in any weather
    for (let pass = 0, k = 1; pass < 2; pass++) {
      this.spread = REACH * (k >= 1 ? 1.5 : Math.max(0.42, Math.sqrt(k))); let sum = 0;
      for (let j = Math.floor((c.cz - REACH - w.cz0) / WCELL); j <= Math.floor((c.cz + REACH - w.cz0) / WCELL); j++) for (let i = Math.floor((c.cx - REACH - w.cx0) / WCELL); i <= Math.floor((c.cx + REACH - w.cx0) / WCELL); i++) { if (i < 0 || j < 0 || i >= w.cn || j >= w.cm) continue; sum += w.wanted(j * w.cn + i) * this.weight(hypot(w.cx0 + (i + 0.5) * WCELL - c.cx, w.cz0 + (j + 0.5) * WCELL - c.cz)); }
      sum *= c.folks; k = Math.max(0, budget) / Math.max(1, sum); this.scale = c.folks * Math.min(1, k);
    }
    // brisker in the cold and in the rain, careful on snow
    this.mood = (1 + 0.1 * clamp01((6 - c.temp) / 16) + 0.12 * c.rain + 0.1 * Math.max(0, w.rush) + 0.05 * clamp01((c.wind - 8) / 10)) * (1 - 0.12 * c.snowCover) * (c.temp > 29 ? 0.94 : 1);
  }
  private recount(): void { this.count.fill(0); for (let i = 0; i < this.n; i++) if (this.st[i] !== PS.Post && !(this.st[i] === PS.Job && this.pass[i]! & PASS.Stairs)) { const q = this.w.cellOf(this.x[i]!, this.z[i]!); this.count[q] = this.count[q]! + 1; } }

  private spawnIn(cell: number, careful: boolean): boolean {
    const w = this.w, a = w.cellS[cell]!, b = w.cellS[cell + 1]!; if (a === b) return false; let sum = 0, e = -1;
    for (let k = a; k < b; k++) { const q = w.cellE[k]!, v = w.now(q) * w.len[q]!; sum += v; if (this.rnd.next() * sum < v) e = q; }
    if (e < 0) return false; const s = this.rnd.next() * w.len[e]!; if (careful && !this.ctx.hidden(w.X[w.A[e]!]! + w.ux[e]! * s, w.Z[w.A[e]!]! + w.uz[e]! * s, 30, 205)) return false;
    return this.walker(e, s, careful) >= 0;
  }
  /** Everybody at once: the streets are full when the player looks. */
  fill(): void {
    const w = this.w, c = this.ctx, o = this.posts; for (let i = this.n - 1; i >= 0; i--) this.kill(i); this.tramId.fill(-1); w.tick(c, true); this.grid(); this.goals.fill(); this.scale = 1; this.measure();
    // places to stay first, the nearest first of all
    for (const [round, near, far] of [[0, 0, 60], [0, 60, 120], [0, 120, 1e9], [1, 0, 0]] as const) {
      for (let q = 0; q < w.cn * w.cm; q++) {
        const d = hypot(w.cx0 + (q % w.cn + 0.5) * WCELL - c.cx, w.cz0 + (Math.floor(q / w.cn) + 0.5) * WCELL - c.cz); if (d > REACH) continue;
        if (!round) { if (d < REACH * 0.8 && d >= near && d < far) for (let k = o.cellS[q]!; k < o.cellS[q + 1]!; k++) { const p = o.cellL[k]!; if (this.posted < this.room * 0.36 && this.taken(p)) this.settle(p, true); } continue; }
        const want = Math.floor(w.wanted(q) * this.scale * this.weight(d) + this.rnd.next()), first = this.n; for (let t = 0; t < want * 4 && this.n - first < want; t++) this.spawnIn(q, false);
      }
      this.measure(); this.grid();
    }
    this.recount();
  }
  private stream(): void {
    const w = this.w, c = this.ctx, o = this.posts; if (c.frame % 30 === 0) this.measure(); if (++this.sinceCount >= 10) { this.sinceCount = 0; this.recount(); }
    const i0 = Math.floor((c.cx - REACH - w.cx0) / WCELL), j0 = Math.floor((c.cz - REACH - w.cz0) / WCELL), S = Math.ceil((2 * REACH) / WCELL) + 1;
    for (let k = 0; k < 12; k++) {
      const q = (this.cursor = (this.cursor + 1) % (S * S)), i = i0 + (q % S), j = j0 + Math.floor(q / S); if (i < 0 || j < 0 || i >= w.cn || j >= w.cm) continue;
      const cell = j * w.cn + i, d = hypot(w.cx0 + (i + 0.5) * WCELL - c.cx, w.cz0 + (j + 0.5) * WCELL - c.cz), want = w.wanted(cell) * this.scale * this.weight(d), have = this.count[cell]!;
      if (have < want && this.n < this.room && this.rnd.next() < want - have) { const m = this.n; if (this.spawnIn(cell, true)) this.count[cell] = have + this.n - m; }
      for (let p = o.cellS[cell]!; p < o.cellS[cell + 1]!; p++) {
        const s = o.cellL[p]!, on = this.postBy[s]!, yes = d < REACH * 0.8 && this.taken(s); if (!!on === yes) continue;
        if (o.kind[s] === POST.Below ? !this.below.unseen(s, on - 1) : !c.hidden(o.x[s]!, o.z[s]!, 30, 205)) { if (on && w.rush > 0.12 && LOITER.has(o.kind[s]!) && this.rnd.next() < 0.12) this.walkOff(on - 1); continue; } if (on) this.gone[on - 1] = 1; else if (this.posted < this.room * 0.36) this.settle(s);
      }
    }
    // thin out, a few people per frame
    for (let k = 0, m = Math.ceil(this.n / 40); k < m; k++) {
      const i = (c.frame * m + k) % this.n, x = this.x[i]!, z = this.z[i]!, d = hypot(x - c.cx, z - c.cz); if (this.st[i] === PS.Job) continue; if (d > REACH + 18) { if (this.party.on(i)) this.party.dismiss(i); else if (c.hidden(x, z, 30, 205)) this.gone[i] = 1; continue; } if (this.st[i] === PS.Post) continue;
      const cell = w.cellOf(x, z), us = this.party.on(i) ? this.gn[this.grp[i]!]! - 1 : 0; if (us && this.gk[i]) continue; // (a group counts as one, and goes as one)
      const have = this.count[cell]! - us, want = w.wanted(cell) * this.scale * this.weight(d); if ((have > (w.out < 0.9 ? want * 1.12 + 0.7 : want * 1.35 + 2) || this.n > this.room * 0.97) && this.rnd.next() < 0.5 && c.hidden(x, z, 30, 205)) { if (us) this.party.dismiss(i); else { this.gone[i] = 1; this.count[cell] = Math.max(0, have - 1); } }
    }
  }

  // ------------------------------------------------------------------------------------------------ path

  /** Lanes in which people walk in the road, if there are any (roadway.ts). */ roadway: Roadway | null = null;
  /** The line i keeps to on edge e, `s` metres along it, `lat` beside it and `rem` before the turn: its own on the sidewalk, or, for some in a lane of shops, one in the road. From one to the other they walk at a slant, back up faster than down. */
  private roam(i: number, e: number, r: number, s: number, lat: number, rem: number, dt: number): number {
    const o = this.off[i]!, R = this.roadway!, w = this.w, sg = r ? -1 : 1, side = R.side[e]! * sg; let q = this.road[i]!; if (!side) { this.road[i] = 0; return o; }
    const lead = this.leader(i), u = hash2(this.id[lead]!, 0x70ad), l = side * (R.at[e]! + NEAR + clamp(OUT * hash2(this.id[lead]!, 0x1a7e) + 0.7 * this.gk[i]!, 0, OUT + 0.3)); let down = u < R.now && !this.pass[i];
    if (down) { const f = this.nx[i]!, g = this.nr[i] ? -1 : 1, on = f >= 0 && R.side[f]! * g === side && (w.ux[f]! * w.ux[e]! + w.uz[f]! * w.uz[e]!) * g * sg > 0.94; if (!on && rem < (q > 0 ? 5 : 11)) down = false; }
    if (down) { const a = r ? w.B[e]! : w.A[e]!, dx = w.ux[e]! * sg, dz = w.uz[e]! * sg, here = side * Math.max(R.at[e]!, lat * side), m = (here + l) / 2; if (R.comes(w.X[a]! + dx * s - dz * m, w.Z[a]! + dz * s + dx * m, Math.abs(l - here) / 2 + (this.grp[i]! < 0 ? 0 : 0.7))) down = false; } // (all the way from here to the line)
    q = this.road[i] = clamp01(q + (down ? 0.4 : -0.75) * dt); return o + (l - o) * q;
  }
  /** Own line on an edge, metres to the right of its middle in the direction of travel. */
  private line(e: number, r: number, pref: number, k: number): number {
    // on the short pieces around a corner nobody swings out wide
    const w = this.w, m = w.cross[e]! >= 0 ? INF : 0.5 + 0.4 * w.len[e]!, lo = Math.max(-m, r ? -w.hi[e]! : w.lo[e]!), hi = Math.max(lo, Math.min(m, r ? -w.lo[e]! : w.hi[e]!)), keep = w.cross[e]! < 0 || this.oncoming(w.cross[e]!, r), o = lo + (hi - lo) * (keep ? 0.4 + 0.58 * pref : 0.04 + 0.92 * pref); if (!k) return this.round(e, r, o, pref);
    if (k < 0) { // hand in hand: the nearest line with room for the other one on the left
      if (hi - lo < GAP) return this.round(e, r, clamp(o, lo, hi), pref); const at = Math.max(o, lo + GAP);
      for (let q = 0; q < 15; q++) { const t = at + (q & 1 ? -0.25 : 0.25) * ((q + 1) >> 1); if (t < lo + GAP - 0.01 || t > hi + 0.01) continue; if (Math.abs(this.round(e, r, t, 0) - t) < 0.02 && Math.abs(this.round(e, r, t - GAP, 0) - t + GAP) < 0.02) return t; }
      return this.round(e, r, at, pref);
    }
    // friends walk beside each other, on whichever side has room
    const side = o + 0.7 > hi + 0.15 ? -1 : 1, d = k === 1 ? 0.7 * side : k === 3 ? 0.95 * side : side > 0 ? -0.7 : -1.4; return this.round(e, r, clamp(o + d, lo - 0.1, hi + 0.1), pref);
  }
  /** Is anybody coming towards me on crossing q? If not, there is room on the whole width. */
  private oncoming(q: number, r: number): boolean { const L = this.tr.load; for (let k = q * CrossLoad.MAX, z = k + L.n[q]!; k < z; k++) if (r ? L.v[k]! > 0.2 : L.v[k]! < -0.2) return true; return false; }
  /** The same line, moved aside if a cart, a bench or a row of trees stands in it. */
  private round(e: number, r: number, o: number, pref: number): number { return r ? -this.w.past(e, -o, pref) : this.w.past(e, o, pref); }
  /** Choose the edge after the current one, and where to turn into it. */
  private route(i: number): void {
    const w = this.w, e = this.e[i]!, r = this.r[i]!, n = r ? w.A[e]! : w.B[e]!, lead = this.leader(i); let next = -1;
    if (this.party.on(i)) next = this.party.next(i, n, e); else if (lead !== i && this.e[lead] === e && this.r[lead] === r) next = this.nx[lead]!; else if (lead !== i && this.pe[lead] === e) next = this.e[lead]!; else next = this.choose(i, n, e);
    if (next >= 0 && w.A[next] !== n && w.B[next] !== n) next = this.choose(i, n, e);
    this.nx[i] = next; if (next < 0) { this.turnAt[i] = INF; return; } this.nr[i] = w.A[next] === n ? 0 : 1; this.bend(i);
  }
  /** Where to turn into the next edge, and the lines on both. */
  private bend(i: number): void {
    const w = this.w, e = this.e[i]!, r = this.r[i]!, n = r ? w.A[e]! : w.B[e]!, next = this.nx[i]!, nr = this.nr[i]!, us = this.party.on(i); if (us) this.off[i] = this.party.line(i, e, r); if (next < 0) return; let o1 = this.off[i]!, o2 = us ? this.party.line(i, next, nr) : this.line(next, nr, this.pref[i]!, this.rank(i));
    const s1 = r ? -1 : 1, s2 = nr ? -1 : 1, d1x = w.ux[e]! * s1, d1z = w.uz[e]! * s1, d2x = w.ux[next]! * s2, d2z = w.uz[next]! * s2, X = d1x * d2z - d1z * d2x, C = d1x * d2x + d1z * d2z, L = w.len[e]!; let t = 0;
    if (C < -0.1 && w.cross[e]! < 0) o1 = Math.min(o1, Math.max(-0.5 - 0.2 * L, w.lo[e]! * (r ? 0 : 1) - w.hi[e]! * r, 0.3 - o2)); // a sharp turn is cut short, not walked round the outside
    // the corner may not lie on asphalt: cut it closer; but where a lane comes out across the sidewalk all of it is asphalt, and closer to the middle may be the end of a row of things
    const lane = w.net.road.at(w.X[n]!, w.Z[n]!); for (let k = 0; k < 4; k++) { t = Math.abs(X) > 0.3 && C > -0.8 ? clamp((o1 * C - o2) / X, -2.6, 2.6) : 0; const x = w.X[n]! + d1x * t - d1z * o1, z = w.Z[n]! + d1z * t + d1x * o1; if ((lane || !w.net.road.at(x, z)) && !w.noGo.at(x, z)) break; o1 *= 0.6; o2 *= 0.6; }
    if (C < -0.5 && w.cross[e]! >= 0) { // off a crossing and round the corner, almost back again: not first to the far end of it, against all who come behind
      const q = Math.max((r ? L - w.k0[e]! : w.k1[e]!) - L + 0.5, C * Math.min(3, w.len[next]! * 0.9)), x = w.X[n]! + d1x * q - d1z * o1, z = w.Z[n]! + d1z * q + d1x * o1; if (q < t && !w.net.road.at(x, z) && !w.noGo.at(x, z)) t = q;
    }
    this.off[i] = o1; this.offN[i] = o2; this.turnAt[i] = Math.max(Math.min(L * 0.5, 0.4), L + t);
  }
  private choose(i: number, n: number, from: number): number {
    const w = this.w, G = this.goals; let g = this.goal[i]!; if (g < 0 || this.goalId[i] !== G.serial[g] || G.field(g)[n]! > 1e8) { g = this.aim(i, n, from); if (g < 0) return this.stroll(n, from); }
    if (G.node[g] === n) return -1; const f = G.field(g), fn = f[n]!, seed = this.id[this.leader(i)]!; let best = -1, bc = INF;
    for (let k = w.adjS[n]!; k < w.adjS[n + 1]!; k++) {
      const e = w.adjE[k]!; if (e === from) continue; const fo = f[w.other(e, n)]!; if (fo >= fn) continue; let c = w.len[e]! + fo - fn + 9 * hash2(seed, e);
      if (w.crossEnd[e]! >= 0) c += this.sig.walk(w.crossEnd[e]!) === WALK ? 6 : 16; if (c < bc) { bc = c; best = e; }
    }
    if (best >= 0) return best;
    // it lies behind: rather find something else to do ahead
    g = this.aim(i, n, from); if (g < 0) return this.stroll(n, from); if (G.node[g] === n) return -1; const h = G.field(g), hn = h[n]!; bc = INF;
    for (let k = w.adjS[n]!; k < w.adjS[n + 1]!; k++) { const e = w.adjE[k]!; if (e === from) continue; const ho = h[w.other(e, n)]!, c = w.len[e]! + ho; if (ho < hn && c < bc) { bc = c; best = e; } }
    return best >= 0 ? best : this.stroll(n, from);
  }
  /** New destination that lies ahead, not where we came from. */
  private aim(i: number, n: number, from: number): number {
    const w = this.w, G = this.goals, back = w.other(from, n);
    for (let t = 0; t < 7; t++) { const g = G.pick(this.rnd); if (g < 0) break; const f = G.field(g), d = f[n]!; if (d > 1e8 || d < 45 || f[back]! + w.len[from]! < d + 0.5) continue; this.goal[i] = g; this.goalId[i] = G.serial[g]!; return g; }
    this.goal[i] = -1; return -1;
  }
  private stroll(n: number, from: number): number { const w = this.w; let best = from, m = 0; for (let k = w.adjS[n]!; k < w.adjS[n + 1]!; k++) { const e = w.adjE[k]!; if (e !== from && this.rnd.next() * ++m < 1) best = e; } return best; }
  private arrive(i: number): void {
    const w = this.w, e = this.e[i]!, n = this.r[i] ? w.A[e]! : w.B[e]!, c = this.ctx, lead = this.leader(i);
    if (c.hidden(this.x[i]!, this.z[i]!, 24, 190) && this.rnd.next() < 0.7) { this.gone[i] = 1; return; }
    // friends wait for whoever leads to decide where to go next
    if (lead !== i) { this.route(i); if (this.nx[i]! < 0) this.pause(i, 0.8); return; }
    this.aim(i, n, e); this.route(i); if (this.nx[i]! < 0) { const q = this.stroll(n, e); this.nx[i] = q; this.nr[i] = w.A[q] === n ? 0 : 1; this.offN[i] = this.line(q, this.nr[i]!, this.pref[i]!, this.rank(i)); this.turnAt[i] = w.len[e]!; }
    if (!(this.trait[i]! & TR.Jog) && c.rain < 0.2 && this.rnd.next() < 0.3) this.pause(i, 5 + 20 * this.rnd.next());
  }
  /** Stand still for a moment: a message, a shop window, a word with a friend. */
  private pause(i: number, t: number): void {
    const w = this.w; if (w.net.road.at(this.x[i]!, this.z[i]!)) return; const e = this.e[i]!, k = (w.kerb[e]! || 1) * (this.rnd.next() < 0.5 ? 1 : -1);
    this.st[i] = PS.Pause; this.timer[i] = t; this.act[i] = this.grp[i]! >= 0 ? ACT.Talk : this.trait[i]! & TR.Smoke ? ACT.Smoke : this.trait[i]! & TR.Phone ? ACT.Phone : ACT.Idle; if (t > 4.9 && this.grp[i]! < 0 && !(this.trait[i]! & (TR.Dog | TR.Smoke | TR.Tipsy))) { const o = onTheWay(this.rnd.next(), this.who[i]!, this.ctx); if (o) { this.act[i] = o[0]; this.timer[i] = o[1]; } } this.speedT[i] = 0; this.yawT[i] = Math.atan2(w.uz[e]! * k, -w.ux[e]! * k) + (this.rnd.next() - 0.5) * 1.2;
  }

  // ------------------------------------------------------------------------------------------------ crossings

  /** Look at the cars around crossing q (shared by everybody there, refreshed ten times a second). */
  private scan(q: number): void {
    const c = this.ctx; if (c.frame - this.scanT[q]! < 6) return; this.scanT[q] = c.frame;
    const w = this.w, tr = this.tr, n = w.net; let m = 0, risk = 0;
    for (let k = w.overS[q]!; k < w.overS[q + 1]!; k++) {
      const el = w.overL[k]!, s0 = w.over0[k]!, s1 = w.over1[k]!, u = w.overU[k]!;
      // the element itself, then the ones that lead into it
      for (let j = n.inS[el]! - 1; j < n.inS[el + 1]!; j++) {
        const own = j < n.inS[el]!, on = own ? el : n.inL[j]!, add = own ? 0 : n.len[on]!; if (!own && s0 > 24) break;
        for (let a = tr.elFront[on]!; a >= 0; a = tr.enBehind[a]!) {
          const v = tr.enV[a]!; if (!own && tr.el[v] !== on) continue; const front = tr.odo[v]! - tr.enBase[a]! - add, V = tr.vel[v]!; if (front - tr.len[v]! > s1 + 0.4) continue;
          const over = front > s0 - 0.35, d = s0 - front; if (!over && (V < 0.6 || (V * V) / 5.6 + 0.6 < d)) break;
          if (!own && tr.route[v * 4] !== el) break; if (!over) risk = 1; if (m < 8) { const h = tr.wid[v]! / 2 + 0.34; this.occ0[q * 8 + m] = u - h; this.occ1[q * 8 + m++] = u + h; } if (!over) break;
        }
      }
    }
    this.occN[q] = m; this.risk[q] = risk;
  }
  /** May i step off the kerb onto crossing edge e? */
  private gate(i: number, e: number, r: number): boolean {
    const w = this.w, q = w.cross[e]!, end = w.crossEnd[e]!, lead = this.leader(i), us = this.party.on(i) ? this.party.may(i, e, r) : -1; if (!us) return false; if (us < 0 && lead !== i && this.ke[lead] === e && (this.st[lead] === PS.Kerb || this.st[lead] === PS.ToKerb)) return false;
    if (end >= 0) {
      const s = this.sig.walk(end); if (s === DONT) return false;
      if (us === 2 ? !this.party.chance(e, s) : s === FLASH && !(this.trait[i]! & TR.Bold && this.sig.pedTime(end) > (w.k1[e]! - w.k0[e]!) / (1.35 * this.pace[i]!) + 1.2)) return false;
    } else if (this.ctx.clock < this.tr.load.turn[q]!) return false; else this.tr.load.ask(q);
    this.scan(q); if (this.risk[q]) return false;
    // nothing standing right in front of my toes
    const u = r ? w.k1[e]! : w.k0[e]!; for (let k = q * 8, z = k + this.occN[q]!; k < z; k++) if (r ? this.occ1[k]! > u - 1.4 : this.occ0[k]! < u + 1.4) return false;
    return true;
  }
  private queue(i: number, e: number, r: number): void {
    const w = this.w, two = this.led(i), j = two >= 0 && this.st[two] === PS.Walk && this.apart(i, two) < LOST ? two : -1, sg = r ? -GAP : GAP, lx = w.uz[e]! * sg, lz = -w.ux[e]! * sg; // (from a waiting place to the one on its left)
    const q = w.cross[e]!, o = (q * 2 + r) * SLOTS, x = this.x[i]!, z = this.z[i]!, lead = this.leader(i), mate = this.party.on(i) ? this.party.beside(i, e, this.slot, this.ke) : lead !== i && this.slot[lead] ? this.slot[lead]! - 1 : -1; let best = -1, bc = INF;
    if (mate >= 0 && this.trait[i]! & TR.Pair && this.ke[lead] === e && this.spare(o, this.slotX[mate]! + lx, this.slotZ[mate]! + lz)) { this.join(i, e, r, this.slotX[mate]! + lx, this.slotZ[mate]! + lz); return; }
    for (let k = o; k < o + SLOTS; k++) { if (!this.slotOk[k] || this.slotBy[k]) continue; const c = 0.95 * Math.floor((k - o) / COLS) + 0.55 * hypot(this.slotX[k]! - x, this.slotZ[k]! - z) + 1.1 * hash2(this.id[i]!, k) + (mate >= 0 ? 2.5 * Math.abs(hypot(this.slotX[k]! - this.slotX[mate]!, this.slotZ[k]! - this.slotZ[mate]!) - 0.7) : 0) + (j >= 0 && !this.spare(o, this.slotX[k]! + lx, this.slotZ[k]! + lz) ? 4 : 0); if (c < bc) { bc = c; best = k; } }
    this.ke[i] = e; this.kr[i] = r; this.stuck[i] = 0; this.react(i, best >= 0 ? Math.floor((best - o) / COLS) : 3); if (best >= 0) { this.slotBy[best] = i + 1; this.slot[i] = best + 1; this.st[i] = PS.ToKerb; this.ax[i] = this.slotX[best]!; this.az[i] = this.slotZ[best]!; } else { this.st[i] = PS.Kerb; this.speedT[i] = 0; }
    if (j < 0) return; if (best >= 0) this.join(j, e, r, this.slotX[best]! + lx, this.slotZ[best]! + lz); else { this.ke[j] = e; this.kr[j] = r; this.stuck[j] = 0; this.timer[j] = 0.3; this.st[j] = PS.Kerb; this.speedT[j] = 0; }
  }
  /** Wait next to the one whose hand it is, and keep others from the waiting place closest to that. */
  private join(i: number, e: number, r: number, x: number, z: number): void {
    this.ke[i] = e; this.kr[i] = r; this.stuck[i] = 0; this.timer[i] = 0.3; this.st[i] = PS.ToKerb; this.ax[i] = x; this.az[i] = z; const o = (this.w.cross[e]! * 2 + r) * SLOTS; let near = 0.6, own = -1;
    for (let k = o; k < o + SLOTS; k++) { const d = hypot(this.slotX[k]! - x, this.slotZ[k]! - z); if (!this.slotBy[k] && d < near) { near = d; own = k; } } if (own >= 0) { this.slotBy[own] = i + 1; this.slot[i] = own + 1; }
  }
  /** Is there room to stand at x, z, next to the waiting places from o on? */
  private spare(o: number, x: number, z: number): boolean {
    const w = this.w; if (w.net.road.at(x, z) || !w.stands(x, z, SHOULDER) || w.bump(x, z, 0.25)) return false; for (let k = o; k < o + SLOTS; k++) if (this.slotBy[k] && hypot(this.slotX[k]! - x, this.slotZ[k]! - z) < 0.45) return false; return true;
  }
  private react(i: number, row: number): void { const q = this.rnd.next(); this.timer[i] = 0.25 + 0.95 * q * q + 0.28 * row + (this.trait[i]! & TR.Phone ? 0.5 * this.rnd.next() : 0); }
  private leaveKerb(i: number): void { if (this.slot[i]) { this.slotBy[this.slot[i]! - 1] = 0; this.slot[i] = 0; } this.st[i] = PS.Walk; this.act[i] = ACT.Walk; this.stuck[i] = 0; const j = this.led(i); if (j >= 0 && (this.st[j] === PS.Kerb || this.st[j] === PS.ToKerb) && this.ke[j] === this.ke[i] && this.apart(i, j) < LOST) this.leaveKerb(j); }
  private atKerb(i: number, dt: number): void {
    const w = this.w, e = this.ke[i]!, sg = this.kr[i] ? -1 : 1, lead = this.leader(i), g = this.grp[i]!; this.speedT[i] = 0;
    if (this.gate(i, e, this.kr[i]!)) { if ((this.timer[i] = this.timer[i]! - dt) <= 0) { this.leaveKerb(i); return; } } else if (this.timer[i]! < 0.25) this.react(i, 0);
    if (this.trait[i]! & TR.Pair) { const q = this.slot[lead]! - 1, x = q < 0 ? 0 : this.slotX[q]! + w.uz[e]! * sg * GAP, z = q < 0 ? 0 : this.slotZ[q]! - w.ux[e]! * sg * GAP; if (lead !== i && q >= 0 && this.ke[lead] === e && this.apart(i, lead) > 1 && this.spare((w.cross[e]! * 2 + this.kr[i]!) * SLOTS, x, z)) { if (this.slot[i]) { this.slotBy[this.slot[i]! - 1] = 0; this.slot[i] = 0; } this.join(i, e, this.kr[i]!, x, z); return; } // there is room next to the other one now
      this.act[i] = ACT.Wait; this.yawT[i] = Math.atan2(-w.ux[e]! * sg, -w.uz[e]! * sg); return; }
    let yaw = Math.atan2(-w.ux[e]! * sg, -w.uz[e]! * sg) + 0.4 * Math.sin(this.ctx.clock * 0.21 + this.id[i]! * 1.7) * hash2(this.id[i]!, 5);
    if (this.party.on(i)) { this.yawT[i] = this.party.atKerb(i, yaw); return; }
    if (g >= 0) { const o = lead === i ? this.gm[g * MATES + 1]! : lead, dx = this.x[o]! - this.x[i]!, dz = this.z[o]! - this.z[i]!; if (dx * dx + dz * dz < 2.6) { yaw += clamp(wrap(Math.atan2(-dx, -dz) - yaw), -1.1, 1.1); this.act[i] = ACT.Talk; } else this.act[i] = ACT.Wait; } else this.act[i] = this.trait[i]! & TR.Phone ? ACT.Phone : ACT.Wait;
    this.yawT[i] = yaw;
  }

  // ------------------------------------------------------------------------------------------------ steering

  private grid(): void {
    const H = this.head, c = this.ctx, low = this.below.folk; H.fill(-1); low.length = 0; this.gx0 = Math.floor(c.cx / GCELL) * GCELL - (GRID / 2) * GCELL; this.gz0 = Math.floor(c.cz / GCELL) * GCELL - (GRID / 2) * GCELL;
    for (let i = 0; i < this.n; i++) { if (this.post[i]! >= 0 && this.posts.kind[this.post[i]!] === POST.Below) { this.next[i] = -1; low.push(i); continue; } const a = Math.floor((this.x[i]! - this.gx0) / GCELL), b = Math.floor((this.z[i]! - this.gz0) / GCELL); if (a < 0 || b < 0 || a >= GRID || b >= GRID || this.y[i]! > 2) { this.next[i] = -1; continue; } /* (on a scaffold one is in nobody's way) */ const q = b * GRID + a; this.next[i] = H[q]!; H[q] = i; }
  }
  /** In a crush people turn their shoulders: how much narrower i makes itself the longer there is no way through. */
  private slim(i: number): number { return clamp((this.stuck[i]! - 0.8) * 0.13, 0, 0.4); }
  /** Metres to the middle of somebody else that i keeps in any case. */
  private least(i: number): number { return 0.47 - 0.75 * this.slim(i); }
  /** Metres to the visitor's eye that i keeps in any case, more than to others, because nobody wants to look into a head; whoever gets no further between them and a wall squeezes past. */
  private berth(i: number): number { return 0.8 - 0.65 * this.slim(i); }
  /** Collect whatever is close and not behind: people, posts, trees, the player. */
  private gather(i: number, dx: number, dz: number): void {
    this.pole = -1; let pd = 4.4;
    const x = this.x[i]!, z = this.z[i]!, a = Math.floor((x - this.gx0) / GCELL), b = Math.floor((z - this.gz0) / GCELL), g = this.grp[i]!, slim = this.slim(i), base = i * NB; let n = 0, k = 0;
    if (a > 0 && b > 0 && a < GRID - 1 && b < GRID - 1) for (let q = b - 1; q <= b + 1; q++) for (let p = a - 1; p <= a + 1; p++) for (let j = this.head[q * GRID + p]!; j >= 0; j = this.next[j]!) {
      if (j === i || j >= this.n) continue; const ex = this.x[j]! - x, ez = this.z[j]! - z, d2 = ex * ex + ez * ez; if (d2 > 11.6) continue; if (d2 < 1.2 && (k < NB || d2 < this.nd[NB - 1]!)) { let q = k < NB ? k++ : NB - 1; for (; q > 0 && this.nd[q - 1]! > d2; q--) { this.nd[q] = this.nd[q - 1]!; this.nb[base + q] = this.nb[base + q - 1]!; } this.nd[q] = d2; this.nb[base + q] = j; } // the nearest ones, nearest first
      if (n >= MAXN - 8 || (d2 > 0.5 && ex * dx + ez * dz < -0.35 * Math.sqrt(d2))) continue; const mate = g >= 0 && this.grp[j] === g;
      this.NX[n] = ex; this.NZ[n] = ez; this.NVX[n] = this.vx[j]!; this.NVZ[n] = this.vz[j]!; this.NR[n++] = (mate ? 0.4 : 2 * BODY + 0.06) - slim;
    }
    if (k > 2) { const q = 0.035 * (k - 2) + 0.03, least = this.least(i) + 0.02; for (let j = 0; j < n; j++) this.NR[j] = Math.min(this.NR[j]!, Math.max(least, this.NR[j]! - q)); } // closer together in a throng, but not into a gap from which move() pushes them back
    while (k < NB) this.nb[base + k++] = -1; this.np = n;
    for (const q of this.rooms) { const ex = q.x - x, ez = q.z - z; if (ex * ex + ez * ez > (LOOK + q.r) ** 2 || n > MAXN - 3 || ex * dx + ez * dz < -0.4 || q.own.has(this.id[i]!)) continue; this.NX[n] = ex; this.NZ[n] = ez; this.NVX[n] = this.NVZ[n] = 0; this.NR[n++] = q.r + 0.12; }
    const w = this.w, i0 = Math.floor((x + Math.min(0, dx * LOOK) - 0.9 - w.cx0) / OCELL), i1 = Math.floor((x + Math.max(0, dx * LOOK) + 0.9 - w.cx0) / OCELL), j0 = Math.floor((z + Math.min(0, dz * LOOK) - 0.9 - w.cz0) / OCELL), j1 = Math.floor((z + Math.max(0, dz * LOOK) + 0.9 - w.cz0) / OCELL);
    if (i0 >= 0 && j0 >= 0 && i1 < w.on && j1 < w.on) for (let q = j0; q <= j1; q++) for (let p = i0; p <= i1; p++) for (let o = startOf(w.things, q * w.on + p), oe = startOf(w.things, q * w.on + p + 1); o < oe && n < MAXN - 1; o++) { const m = w.things.list[o]!, ex = w.obX[m]! - x, ez = w.obZ[m]! - z, d2 = ex * ex + ez * ez; if (d2 > 14 || ex * dx + ez * dz < -0.4) continue; if (d2 < pd && m < this.poles) { pd = d2; this.pole = m; } this.NX[n] = ex; this.NZ[n] = ez; this.NVX[n] = 0; this.NVZ[n] = 0; this.NR[n++] = w.obR[m]! + BODY - 0.04 - Math.min(0.12, slim * 0.6); }
    const c = this.ctx; if (c.playerOn && !c.playerHigh) { const ex = c.px - x, ez = c.pz - z; if (ex * ex + ez * ez < 16) { this.NX[n] = ex; this.NZ[n] = ez; this.NVX[n] = this.pvx; this.NVZ[n] = this.pvz; this.NR[n++] = this.berth(i) + 0.13; } }
    if (this.own) for (const o of this.own.around) { if (n >= MAXN) break; if (Math.abs(o.y) > 2.5) continue; const d = this.own.apart(o, x, z); if (d > 4) continue; this.NX[n] = this.own.X - x; this.NZ[n] = this.own.Z - z; this.NVX[n] = o.vx; this.NVZ[n] = o.vz; this.NR[n++] = Math.min(BODY + 0.12, Math.max(0.05, d - 0.02)); }
    for (let k = 0; k < this.flapN && n < MAXN; k++) { const ex = this.flaps[k * 2]! - x, ez = this.flaps[k * 2 + 1]! - z; if (ex * ex + ez * ez > 14 || ex * dx + ez * dz < -0.4) continue; this.NX[n] = ex; this.NZ[n] = ez; this.NVX[n] = this.NVZ[n] = 0; this.NR[n++] = 0.36 + BODY; }
    for (let l = this.lying, k = 0; k < l.length && n < MAXN; k += 4) { const ex = l[k]! - x, ez = l[k + 1]! - z; if (ex * ex + ez * ez > 14 || ex * dx + ez * dz < -0.4 || Math.abs(l[k + 3]! - this.y[i]!) > 1.2) continue; this.NX[n] = ex; this.NZ[n] = ez; this.NVX[n] = this.NVZ[n] = 0; this.NR[n++] = l[k + 2]! + BODY * 0.7; }
    this.nn = n;
  }
  /** How far can I go this way before touching somebody? */
  private free(cx: number, cz: number, v: number): number {
    const X = this.NX, Z = this.NZ, VX = this.NVX, VZ = this.NVZ, R = this.NR, ux = cx * v, uz = cz * v; let f = LOOK;
    for (let k = this.nn0; k < this.nn; k++) {
      const px = X[k]!, pz = Z[k]!, wx = ux - VX[k]!, wz = uz - VZ[k]!, b = px * wx + pz * wz; if (b <= 0) continue; const c = px * px + pz * pz - R[k]! * R[k]!; if (c < 0) { if (px * cx + pz * cz > 0.1) { const q = 0.62 * (VX[k]! * cx + VZ[k]! * cz); if (q < 0.05) return 0; if (q < f) f = q; } continue; } // in touch: no faster than they are
      const a = wx * wx + wz * wz, D = b * b - a * c; if (D <= 0) continue; const d = ((b - Math.sqrt(D)) / a) * v; if (d < f) f = d;
    }
    return f;
  }

  private think(i: number, dt: number): void {
    const w = this.w, c = this.ctx; let st = this.st[i]!; if (st === PS.Post) return; if (st === PS.Kerb) { this.atKerb(i, dt); if (this.st[i] === PS.Kerb) { this.gather(i, -Math.sin(this.yaw[i]!), -Math.cos(this.yaw[i]!)); return; } st = this.st[i]!; } // (whoever waits sees who comes and makes room, see move())
    if (this.trait[i]! & TR.Dog && this.rnd.next() * 110 < dt && hypot(this.x[i]! - c.x, this.z[i]! - c.z) < 120) c.emit('bark', this.x[i]!, this.z[i]!);
    if (st === PS.Pause) { if ((this.timer[i] = this.timer[i]! - dt) > 0) return; this.st[i] = st = PS.Walk; this.act[i] = ACT.Walk; }
    const x = this.x[i]!, z = this.z[i]!; let v0 = this.pace[i]! * this.mood, tx = 0, tz = 0, limit = INF, on = false, lat = 0, lo = -INF, hi = INF, ex = 0, ez = 0, room = INF;
    if (st === PS.Board || st === PS.Alight) {
      if (this.timer[i]! > 0) { this.timer[i] = this.timer[i]! - dt; this.speedT[i] = 0; return; } tx = this.ax[i]!; tz = this.az[i]!; const d = hypot(tx - x, tz - z); v0 *= 1.1;
      if (st === PS.Board && d < 0.3) { this.gone[i] = 1; return; } if (st === PS.Alight && d < 0.7) { this.st[i] = PS.Walk; this.act[i] = ACT.Walk; this.route(i); }
    } else if (st === PS.Job) {
      const how = this.pass[i]!; if (how & PASS.Stay) { this.speedT[i] = 0; return; } tx = this.ax[i]!; tz = this.az[i]!; const d = hypot(tx - x, tz - z); if (!(how & PASS.On)) { if (d < 0.1) { this.speedT[i] = 0; return; } limit = d / 0.5 + 0.06; }
    } else if (st === PS.Walk && this.trait[i]! & TR.Pair && this.gk[i] && this.st[this.leader(i)] === PS.Walk && this.apart(i, this.leader(i)) < LOST) {
      v0 = this.follow(i, this.leader(i), dt); tx = this.P[0]!; tz = this.P[1]!;
    } else {
      let e = this.e[i]!, r = this.r[i]!, sg = r ? -1 : 1, dx = w.ux[e]! * sg, dz = w.uz[e]! * sg, n0 = r ? w.B[e]! : w.A[e]!, L = w.len[e]!, s = (x - w.X[n0]!) * dx + (z - w.Z[n0]!) * dz;
      const near = 0.95 + 0.5 * v0; if (st === PS.Walk) for (let k = 0; k < 4; k++) {
        if (this.nx[i]! < 0) { if (s > L - 0.9) { this.arrive(i); if (this.gone[i] || this.st[i] !== PS.Walk) return; } if (this.nx[i]! < 0) break; }
        if (s < this.turnAt[i]! - 0.1 && !this.turned(i, x, z, this.turnAt[i]! - s, near) && !(this.stuck[i]! > 1 && this.reached(i, x, z))) break;
        this.pe[i] = e; this.e[i] = e = this.nx[i]!; this.r[i] = r = this.nr[i]!; this.off[i] = this.offN[i]!; this.route(i); sg = r ? -1 : 1; dx = w.ux[e]! * sg; dz = w.uz[e]! * sg; n0 = r ? w.B[e]! : w.A[e]!; L = w.len[e]!; s = (x - w.X[n0]!) * dx + (z - w.Z[n0]!) * dz;
      }
      lat = -(x - w.X[n0]!) * dz + (z - w.Z[n0]!) * dx; ex = dx; ez = dz;
      // a crossing ahead?
      let ce = -1, cr = 0, dk = INF; if (w.cross[e]! >= 0) { const k = r ? L - w.k1[e]! : w.k0[e]!; if (s < k - 0.1) { ce = e; cr = r; dk = k - s; } else if (s < (r ? L - w.k0[e]! : w.k1[e]!)) on = true; }
      const nx = this.nx[i]!; if (ce < 0 && !on && nx >= 0 && w.cross[nx]! >= 0) { ce = nx; cr = this.nr[i]!; dk = Math.max(0, this.turnAt[i]! - s) + (cr ? w.len[nx]! - w.k1[nx]! : w.k0[nx]!); }
      if (st === PS.ToKerb) {
        if (this.gate(i, this.ke[i]!, this.kr[i]!)) { this.leaveKerb(i); st = PS.Walk; }
        else { tx = this.ax[i]!; tz = this.az[i]!; const d = hypot(tx - x, tz - z); limit = d / 0.55 + 0.12; if (d < 0.22 || (this.stuck[i]! > 1.6 && !w.net.road.at(x, z))) { this.st[i] = PS.Kerb; this.atKerb(i, 0); return; } ex = ez = 0; }
      }
      if (st === PS.Walk) {
        if (ce >= 0 && dk < (w.crossEnd[ce]! >= 0 ? 5.5 : 2.4) && !this.gate(i, ce, cr)) { this.queue(i, ce, cr); return; }
        if (on) {
          // on the asphalt: be across in time, stay between the lines, and let a car that is in the way pass
          const end = w.crossEnd[e]!, left = (r ? L - w.k0[e]! : w.k1[e]!) - s, q = w.cross[e]!; v0 *= 1.04; if (end >= 0 && this.sig.walk(end) !== WALK) v0 = clamp(left / Math.max(0.6, this.sig.pedTime(end) - 0.4), Math.max(v0, 1.45), Math.max(v0, 2.35));
          hi = Math.max(0.4, w.hi[e]!) + 0.3; lo = -hi; this.scan(q); const u = r ? L - s : s; for (let k = q * 8, z1 = k + this.occN[q]!; k < z1; k++) { const d = r ? u - this.occ1[k]! : this.occ0[k]! - u; if (d > -0.15 && d < 0.35 + 0.75 * this.speed[i]!) limit = Math.min(limit, d < 0.4 ? 0 : (d - 0.3) * 1.4); }
        } else if (ce < 0) { lo = r ? -w.hi[e]! : w.lo[e]!; hi = r ? -w.lo[e]! : w.hi[e]!; const slack = 0.12 + (this.stuck[i]! > 1 ? 0.45 : 0); lo -= slack; hi += slack; room = Math.max(0, Math.min(L, this.turnAt[i]!) - 0.4 - s); if (this.road[i]! > 0) { const q = this.roadway!, m = q.at[e]! + EDGE; if (q.side[e]! * sg > 0) hi = Math.max(hi, m); else if (q.side[e]) lo = Math.min(lo, -m); } }
        // aim a little ahead on my own line, round the corner if it is near
        const ahead = 0.95 + 0.5 * v0, rem = nx >= 0 ? this.turnAt[i]! - s : INF, o = this.roadway && !this.party.on(i) ? this.roam(i, e, r, s, lat, rem, dt) : this.off[i]!;
        if (rem > ahead) { const a = nx < 0 ? Math.min(s + ahead, L + 0.3) : s + ahead; tx = w.X[n0]! + dx * a - dz * o; tz = w.Z[n0]! + dz * a + dx * o; }
        else { const g = this.nr[i] ? -1 : 1, t = this.turnAt[i]!, q = ahead - Math.max(0, rem); tx = w.X[n0]! + dx * t - dz * o + w.ux[nx]! * g * q; tz = w.Z[n0]! + dz * t + dx * o + w.uz[nx]! * g * q; }
        if (this.party.on(i)) { v0 = this.party.speed(i, s, v0, on); if (!v0) { this.speedT[i] = 0; this.yawT[i] = this.party.behind(i); this.gather(i, -Math.sin(this.yaw[i]!), -Math.cos(this.yaw[i]!)); return; } }
        else v0 = this.together(i, s, v0); if (this.st[i] !== PS.Walk) return;
      }
    }
    // --- which way?
    let gx = tx - x, gz = tz - z; const D = hypot(gx, gz) || 1e-6; gx /= D; gz /= D; const blind = (this.pass[i]! & PASS.Blind) !== 0, strides = st === PS.Walk || (this.pass[i]! & PASS.On) !== 0; if (blind) { this.nn = this.np = 0; this.pole = -1; this.nb.fill(-1, i * NB, i * NB + NB); } else this.gather(i, gx, gz);
    // a tree or a lamp post: the dog wants to know who has been here
    if (this.pole >= 0 && this.trait[i]! & TR.Dog && st === PS.Walk && !on && w.cross[this.e[i]!]! < 0 && this.dist[i]! > this.rest[i]!) {
      if (this.rnd.next() > 0.5) this.rest[i] = this.dist[i]! + 6; else { this.rest[i] = this.dist[i]! + 14 + 40 * this.rnd.next(); this.st[i] = PS.Pause; this.timer[i] = 4 + 10 * this.rnd.next(); this.act[i] = ACT.Idle; this.speedT[i] = 0; this.yawT[i] = Math.atan2(x - w.obX[this.pole]!, z - w.obZ[this.pole]!); return; }
    }
    const probe = Math.max(0.7, v0), sees = st !== PS.Board && st !== PS.Alight && !blind && !this.barred(i, x, z); let pick = 0, f = LOOK, px = gx, pz = gz;
    if (this.nn || this.dev[i] || (sees && this.open(i, x, z, gx, gz, Math.min(LOOK, D)) < Math.min(1.4, D))) {
      const reach = Math.min(LOOK, strides ? LOOK : D + 0.2), was = this.dev[i]!; let bc = INF;
      for (let k = 0; k < TURNS.length; k++) {
        const t = TURNS[k]!, C = Math.cos(t), S = Math.sin(t), cx = gx * C + gz * S, cz = gz * C - gx * S; let d = this.nn ? this.free(cx, cz, probe) : LOOK; if (sees && d > 0.05) d = this.open(i, x, z, cx, cz, d);
        // walls, water and the kerb at the sides
        const side = -cx * ez + cz * ex; if (side > 0.05 && lat < hi + 0.3) { const q = (hi - lat) / side; if (q < d && q * (cx * ex + cz * ez) < room) d = Math.max(0, q); } else if (side < -0.05 && lat > lo - 0.3) { const q = (lo - lat) / side; if (q < d && q * (cx * ex + cz * ez) < room) d = Math.max(0, q); }
        if (d > reach) d = reach; const cost = reach * reach + d * d - 2 * reach * d * C + (t > 0 ? 0.22 : 0) + 0.55 * Math.abs(t - was); if (cost < bc) { bc = cost; pick = t; f = d; px = cx; pz = cz; } if (!k && d >= reach - 1e-6 && Math.abs(was) < 0.25) break;
      }
    }
    let v = Math.min(v0, limit, strides || f < LOOK - 0.01 ? f / 0.62 : INF); if (f < 0.12) v = 0;
    // blocked for no good reason?
    const real = hypot(this.vx[i]!, this.vz[i]!); // (what counts is how far somebody gets, not where they want to go: the others may push them back)
    if (limit > 0.4 && (v < 0.3 * v0 || real < 0.12)) this.stuck[i] = Math.min(20, this.stuck[i]! + dt); else if (limit <= 0.4 || real > 0.3) this.stuck[i] = Math.max(0, this.stuck[i]! - 2 * dt);
    // a crush does not dissolve by waiting: shuffle on, the others make room
    if (v < 0.4 && limit > 0.4 && this.stuck[i]! > 2.2) { const all = this.nn; this.nn0 = this.np; pick = 0; f = 0; for (let k = 0; k < TURNS.length; k++) { const t = TURNS[k]!, C = Math.cos(t), S = Math.sin(t), cx = gx * C + gz * S, cz = gz * C - gx * S, q = this.free(cx, cz, 0.5), d = (sees ? this.open(i, x, z, cx, cz, q) : q) - 0.5 * Math.abs(t); if (d > f) { f = d; pick = t; px = cx; pz = cz; } } this.nn0 = 0; this.nn = all; if (f > 0.15) v = 0.5; }
    this.dev[i] = pick; this.yawT[i] = Math.atan2(-px, -pz);
    // nobody turns on the spot at a run: slower where the way bends sharply
    if (v > 0.9) { const bend = Math.abs(wrap(this.yawT[i]! - this.yaw[i]!)); if (bend > 0.3) v = Math.max(0.7, Math.min(v, (1.25 * Math.min(D, LOOK)) / Math.sin(Math.min(bend, Math.PI / 2)))); }
    this.speedT[i] = v;
    // no way through, on a sidewalk or between the poles in front of a crossing: turn round and do something else
    if (this.stuck[i]! > 8 && st === PS.Walk && this.leader(i) === i && !this.party.on(i) && (w.cross[this.e[i]!]! < 0 ? !on : !w.net.road.at(x, z))) { const e = this.e[i]!, r = (this.r[i] = this.r[i] ? 0 : 1); this.off[i] = this.line(e, r, this.pref[i]!, this.rank(i)); this.goal[i] = -1; this.route(i); this.stuck[i] = 1; }
    if (this.stuck[i]! > 9 && !on && st !== PS.Job && c.hidden(x, z, 24, 190)) this.gone[i] = 1;
  }
  /** Hand in hand: whoever is led walks on the other's left along the same way, and behind where there is no room for two. Returns the speed, the aim is in P[0..1]. */
  private follow(i: number, L: number, dt: number): number {
    const w = this.w, h = this.yaw[L]!, fx = -Math.sin(h), fz = -Math.cos(h), x = this.x[L]!, z = this.z[L]!, v = this.speed[L]!;
    this.e[i] = this.e[L]!; this.r[i] = this.r[L]!; this.nx[i] = this.nx[L]!; this.nr[i] = this.nr[L]!; this.pe[i] = this.pe[L]!; this.off[i] = this.off[L]! - GAP; this.offN[i] = this.offN[L]! - GAP; this.turnAt[i] = this.turnAt[L]!; this.goal[i] = this.goal[L]!; this.goalId[i] = this.goalId[L]!; this.road[i] = this.road[L]!;
    const clear = (a: number): boolean => { const px = x + fz * GAP + fx * a, pz = z - fx * GAP + fz * a; return !this.barred(i, px, pz) && !w.bump(px, pz, 0.16); }, two = clear(0) && clear(0.9);
    const px = x + fz * (two ? GAP : 0.2) - fx * (two ? 0 : 0.75), pz = z - fx * (two ? GAP : 0.2) - fz * (two ? 0 : 0.75), d = (px - this.x[i]!) * fx + (pz - this.z[i]!) * fz, a = 0.6 + 0.4 * v; this.P[0] = px + fx * a; this.P[1] = pz + fz * a;
    this.dist[i] = this.dist[i]! + clamp(this.dist[L]! - this.dist[i]!, -0.1 * v * dt, 0.1 * v * dt); // in step
    return clamp(v + 2.2 * d, 0, Math.max(v + 1, 1.1));
  }
  /** `a` metres before the corner: is the next stretch closer than the end of this one? Whoever cuts a sharp corner never comes to the corner itself, and would go round and round it: the aim is on the next stretch already, at `ahead` metres. */
  private turned(i: number, x: number, z: number, a: number, ahead: number): boolean {
    if (a > ahead) return false; const w = this.w, e = this.e[i]!, f = this.nx[i]!, r = this.r[i], sg = r ? -1 : 1, g = this.nr[i] ? -1 : 1, n = r ? w.B[e]! : w.A[e]!, dx = w.ux[e]! * sg, dz = w.uz[e]! * sg, fx = w.ux[f]! * g, fz = w.uz[f]! * g, t = this.turnAt[i]!, o = this.off[i]!;
    return (x - w.X[n]! - dx * t + dz * o) * fx + (z - w.Z[n]! - dz * t - dx * o) * fz > a && (dx * fx + dz * fz > -0.95 || a < 0.5 * ahead);
  }
  /** Is the next stretch already under my feet, although something kept me from the turning point? */
  private reached(i: number, x: number, z: number): boolean {
    const w = this.w, e = this.nx[i]!; if (w.cross[e]! >= 0) return false; const r = this.nr[i]!, sg = r ? -1 : 1, n = r ? w.B[e]! : w.A[e]!, dx = x - w.X[n]!, dz = z - w.Z[n]!, s = (dx * w.ux[e]! + dz * w.uz[e]!) * sg, l = -dx * w.uz[e]! + dz * w.ux[e]!;
    return s > 0.1 && l > w.lo[e]! - 0.6 && l < w.hi[e]! + 0.6;
  }
  /** Friends keep level with each other: the front one eases off, the others catch up. */
  private together(i: number, s: number, v0: number): number {
    const g = this.grp[i]!; if (g < 0) return v0; const w = this.w, L = this.gm[g * MATES]!;
    if (L === i) { let back = 0; for (let k = 1; k < this.gn[g]!; k++) { const j = this.gm[g * MATES + k]!, d = (this.x[i]! - this.x[j]!) * -Math.sin(this.yaw[i]!) + (this.z[i]! - this.z[j]!) * -Math.cos(this.yaw[i]!); if (hypot(this.x[i]! - this.x[j]!, this.z[i]! - this.z[j]!) > 11 || this.gone[j]) { this.quit(j); return v0; } back = Math.max(back, d); } if (this.trait[i]! & TR.Pair) return v0 * (1 - 0.75 * smooth(0.25, 1.5, back)); return v0 * (1 - 0.45 * smooth(0.9, 3.5, back)); }
    const e = this.e[i]!, le = this.e[L]!, lr = this.r[L]! ? -1 : 1, ln = lr < 0 ? w.B[le]! : w.A[le]!, ls = ((this.x[L]! - w.X[ln]!) * w.ux[le]! + (this.z[L]! - w.Z[ln]!) * w.uz[le]!) * lr; let d = 0;
    if (le === e) d = ls - s; else if (le === this.nx[i]) d = w.len[e]! - s + ls; else if (this.nx[L] === e) d = -(w.len[le]! - ls + s); else d = clamp((this.x[L]! - this.x[i]!) * -Math.sin(this.yaw[i]!) + (this.z[L]! - this.z[i]!) * -Math.cos(this.yaw[i]!), -3, 3);
    if (this.st[L] === PS.Pause && Math.abs(d) < 1.2) { this.pause(i, this.timer[L]! + 0.3); if (this.st[i] === PS.Pause) { const o = Math.atan2(this.x[i]! - this.x[L]!, this.z[i]! - this.z[L]!); this.yawT[i] = o; this.yawT[L] = wrap(o + Math.PI); } }
    const narrow = w.hi[e]! - w.lo[e]! < 0.8 && w.cross[e]! < 0 ? 0.85 * this.gk[i]! : 0; return clamp(v0 + 0.95 * (d - narrow), 0.45 * v0, Math.max(v0 * 1.4, 1.7));
  }

  // ------------------------------------------------------------------------------------------------ motion

  /** On asphalt only inside the stripes of the crossing one is using, across a quiet lane, in a lane of shops (roam), or between a streetcar and the kerb. */
  private allowed(i: number, x: number, z: number): boolean {
    const st = this.st[i]!, w = this.w; if (st === PS.Board || st === PS.Alight || this.pass[i]! & PASS.Road) return true;
    for (let k = 0; k < 3; k++) {
      const e = k === 0 ? this.e[i]! : k === 1 ? this.nx[i]! : this.pe[i]!; if (e < 0) continue; if (this.road[i]! > 0 && this.roadway!.holds(e, x, z)) return true; const lane = w.lane[e]!; if (!lane && (w.cross[e]! < 0 || st !== PS.Walk)) continue;
      const a = w.A[e]!, dx = x - w.X[a]!, dz = z - w.Z[a]!, s = dx * w.ux[e]! + dz * w.uz[e]!, l = -dx * w.uz[e]! + dz * w.ux[e]!;
      if (lane) { if (l > w.lo[e]! - 0.6 && l < w.hi[e]! + 0.6 && s > -1.5 && s < w.len[e]! + 1.5) return true; continue; }
      // corners are rounded: at the sides of the stripes the kerb lies further back
      const m = Math.abs(l), more = 0.6 + 1.3 * m; if (m < w.hi[e]! + 0.55 && s > Math.min(w.k0[e]! - more, -0.5) && s < Math.max(w.k1[e]! + more, w.len[e]! + 0.5)) return true; // (and the whole width as far as the corner itself: where the kerb runs aslant one would stand in a pocket of asphalt without a way out)
    }
    return false;
  }
  /** Not a place to step on: walls, water, and asphalt outside of crossings. */
  private barred(i: number, x: number, z: number): boolean { const w = this.w; return (w.noGo.at(x, z) && !(this.pass[i]! & PASS.Door)) || (w.net.road.at(x, z) && !this.allowed(i, x, z)); }
  /** Clear way from x, z in one direction as far as walls and kerbs go, at most d. */
  private open(i: number, x: number, z: number, cx: number, cz: number, d: number): number {
    if (this.barred(i, x + cx * 0.4, z + cz * 0.4)) return Math.min(d, 0.05); if (d > 0.5 && this.barred(i, x + cx * 0.85, z + cz * 0.85)) return 0.5; return d > 1.1 && this.barred(i, x + cx * 1.45, z + cz * 1.45) ? 1.1 : d;
  }
  /** The visitor's vehicles, see own.ts. */ own: Owned | null = null; /** Who is afraid of them. */ readonly alarm: Alarm; private who_ = 0;
  private readonly wayFree = (cx: number, cz: number): number => { const i = this.who_, x = this.x[i]!, z = this.z[i]!, d = this.open(i, x, z, cx, cz, 1.45); return d > 0.4 && this.w.keep(x + cx * 0.6, z + cz * 0.6, SHOULDER) && (this.w.KX - x) * cx + (this.w.KZ - z) * cz < 0.35 ? 0.3 : d; };
  private readonly turnTo = (yaw: number): void => { this.yawT[this.who_] = yaw; };
  /** A car of the visitor comes at them: who is free to run does, and leaves whatever they stood about for. */
  private scared(i: number, dt: number): boolean {
    const A = this.alarm, m = A.mode[i]!, x = this.x[i]!, z = this.z[i]!, st = this.st[i]!; if (!m) { if (!A.around(x, z) || this.pass[i]! & (PASS.Held | PASS.Door | PASS.Stairs | PASS.Stay) || this.w.noGo.at(x, z)) return false; const a = this.act[i]!; if ((st === PS.Post || st === PS.Job) && a > ACT.Phone && a !== ACT.Smoke && a !== ACT.Lean && a !== ACT.Drink && a !== ACT.Laugh) return false; }
    this.who_ = i; if (!A.step(i, this.id[i]!, x, z, this.vx[i]!, this.vz[i]!, dt, clamp((1.4 - this.pace[i]!) / 0.4, 0, 1), this.w.net.road.at(x, z), this.wayFree, this.turnTo)) return false;
    if (!m && st === PS.Post) this.walkOff(i); this.stuck[i] = 0; return true;
  }
  private move(i: number, dt: number): void {
    const run = this.alarm.live && this.scared(i, dt), st = this.st[i]!; if (st === PS.Post || this.pass[i]! & PASS.Held || (st === PS.Job && this.act[i] === ACT.Sit)) return; const err = wrap(this.yawT[i]! - this.yaw[i]!); let sp = this.speed[i]!;
    if (Math.abs(err) > 0.002 || Math.abs(this.yawV[i]!) > 0.004) { const m = run ? 6.5 : this.trait[i]! & TR.Pair ? 1.5 : sp > 0.3 ? 2.9 : 2.1, want = clamp(err * 5, -m, m), yv = this.yawV[i]! + (want - this.yawV[i]!) * Math.min(1, 10 * dt); this.yawV[i] = yv; this.yaw[i] = wrap(this.yaw[i]! + yv * dt); }
    const al = Math.cos(err), vT = run ? this.alarm.pace[i]! : this.speedT[i]! * (al > 0.92 ? 1 : Math.max(0.06, al)); sp += run ? clamp(vT - sp, -6 * dt, 8 * dt) : clamp(vT - sp, -3.4 * dt, 1.7 * dt); if (sp < 0.015 && vT < 0.02) sp = 0; this.speed[i] = sp;
    const x = this.x[i]!, z = this.z[i]!, yaw = this.yaw[i]!; let mx = 0, mz = 0; if (sp > 0) { mx = -Math.sin(yaw) * sp * dt; mz = -Math.cos(yaw) * sp * dt; } if (run && this.alarm.mode[i] === FEAR.Run) { mx = this.alarm.dx[i]! * sp * dt; mz = this.alarm.dz[i]! * sp * dt; }
    // never inside each other
    const standing = st === PS.Kerb || st === PS.Pause || (this.pass[i]! & PASS.Stay) !== 0, min = this.least(i); let qx = 0, qz = 0;
    for (let k = i * NB, e = k + NB; k < e; k++) { const j = this.nb[k]!; if (j < 0) break; if (j >= this.n || j === i) continue; const dx = x + mx - this.x[j]!, dz = z + mz - this.z[j]!, d2 = dx * dx + dz * dz; if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2), other = this.st[j]!, share = standing ? 0.12 : other === PS.Walk || other === PS.ToKerb ? 0.5 : 0.95, q = ((min - d) * share) / d; qx += dx * q; qz += dz * q; } }
    const c = this.ctx; if (c.playerOn && !c.playerHigh) { const dx = x + mx - c.px, dz = z + mz - c.pz, d2 = dx * dx + dz * dz; const min = this.berth(i); if (d2 < min * min && d2 > 1e-6) { const d = Math.sqrt(d2), q = (min - d) / d; qx += dx * q; qz += dz * q; } }
    for (const r of this.rooms) { const dx = x + mx - r.x, dz = z + mz - r.z, d2 = dx * dx + dz * dz; if (d2 < r.r * r.r && d2 > 1e-6 && !r.own.has(this.id[i]!)) { const d = Math.sqrt(d2), q = ((r.r - d) * (standing ? 0.25 : 1)) / d; qx += dx * q; qz += dz * q; } }
    for (let l = this.lying, k = 0; k < l.length; k += 4) { const dx = x + mx - l[k]!, dz = z + mz - l[k + 1]!, r = l[k + 2]! + 0.12, d2 = dx * dx + dz * dz; if (d2 > r * r || d2 < 1e-6 || Math.abs(l[k + 3]! - this.y[i]!) > 1.2) continue; const d = Math.sqrt(d2), q = (r - d) / d; qx += dx * q; qz += dz * q; }
    if (qx || qz) { const l = hypot(qx, qz), m = (0.35 + 0.35 * sp) * dt, q = l > m ? m / l : 1; mx += qx * q; mz += qz * q; }
    if (this.own?.list.length && !(this.pass[i]! & PASS.Door)) { // aside, if a car comes; and never through one that stands
      const O = this.own; if (!run && O.dodge(x, z)) { mx = O.X * dt; mz = O.Z * dt; } else for (const o of O.list) { if (Math.abs(o.y) > 2.5) continue; const dx = x + mx - o.x, dz = z + mz - o.z; if (dx * dx + dz * dz > (o.hl + 1) * (o.hl + 1)) continue; const d = O.apart(o, x + mx, z + mz); if (d < BODY) { const ex = x + mx - O.X, ez = z + mz - O.Z, l = Math.max(1e-3, hypot(ex, ez)), k = ((d < 0 ? -1 : 1) * Math.min(BODY - d, Math.max(2.4, sp + 0.6) * dt)) / l; mx += ex * k; mz += ez * k; } }
    }
    if (mx || mz) {
      const w = this.w, road = w.net.road; let X = x + mx, Z = z + mz;
      if (this.barred(i, X, Z) && !this.barred(i, x, z)) {
        // slide along the kerb or the wall instead of stepping down or into it
        const h = this.id[i]! & 1 ? 1 : -1; let k = 0, ax = 0, az = 0; for (; k < SLIDE.length; k++) { const t = SLIDE[k]! * h, q = Math.max(0.25, Math.cos(t)), C = Math.cos(t) * q, S = Math.sin(t) * q; ax = mx * C + mz * S; az = mz * C - mx * S; if (!this.barred(i, x + ax, z + az)) break; }
        if (k < SLIDE.length) { mx = ax; mz = az; } else mx = mz = 0; X = x + mx; Z = z + mz;
      }
      if (!(this.pass[i]! & PASS.Door) && w.keep(X, Z, SHOULDER)) { X = w.KX; Z = w.KZ; mx = X - x; mz = Z - z; } // never into a wall
      this.x[i] = X; this.z[i] = Z; this.dist[i] = this.dist[i]! + hypot(mx, mz); const off = road.at(X, Z), y = this.y[i]!, t = off && !(this.pass[i]! & PASS.High) ? 0 : KERB_Y + landAt(X, Z), m = (0.12 + 0.55 * sp) * dt; if (y !== t && !(this.pass[i]! & PASS.Stairs)) this.y[i] = y + clamp(t - y, -m, m); if (!off && st !== PS.Job) this.pass[i] = 0;
    }
    // legs move as fast as the body really does
    if (sp > 0.2 && dt > 0) { const real = hypot(mx, mz) / dt; if (real < 0.5 * sp) this.speed[i] = sp = Math.max(real, sp - 4 * dt); }
    this.vx[i] = dt > 0 ? mx / dt : 0; this.vz[i] = dt > 0 ? mz / dt : 0; this.still[i] = sp < 0.14 ? this.still[i]! + dt : 0;
  }

  // ------------------------------------------------------------------------------------------------ streetcars

  /** Is a car standing between the door and the kerb? */
  private screened(x: number, z: number, tx: number, tz: number): boolean {
    const tr = this.tr, dx = tx - x, dz = tz - z, l2 = dx * dx + dz * dz || 1;
    for (let v = 0; v < tr.hi; v++) {
      if (!tr.alive[v] || tr.tram[v]! >= 0) continue; const vx = tr.x[v]! - x, vz = tr.z[v]! - z; if (vx * vx + vz * vz > 260) continue; const h = tr.yaw[v]!, fx = -Math.sin(h), fz = -Math.cos(h);
      for (let q = -1; q <= 1; q++) { const cx = vx + fx * q * tr.len[v]! * 0.36, cz = vz + fz * q * tr.len[v]! * 0.36, t = clamp01((cx * dx + cz * dz) / l2); if (hypot(dx * t - cx, dz * t - cz) < tr.wid[v]! / 2 + 0.55) return true; }
    }
    return false;
  }
  /** Step out onto the sidewalk nearest to where i stands. */
  private toSidewalk(i: number, e: number): void { this.st[i] = PS.Alight; this.act[i] = ACT.Walk; this.timer[i] = 0; this.e[i] = e; this.r[i] = this.rnd.next() < 0.5 ? 0 : 1; this.off[i] = this.line(e, this.r[i]!, this.pref[i]!, 0); this.ax[i] = this.P[0]!; this.az[i] = this.P[1]!; }
  private transit(dt: number): void {
    const T = this.trams, R = this.rnd, c = this.ctx, w = this.w, D = this.D, o = this.posts;
    for (let k = 0; k < T.cap; k++) {
      if (k >= T.n || !T.isOpen(k)) { this.tramId[k] = -1; continue; } const v = T.car[k]!, id = this.tr.id[v]! & 0x7fffffff;
      if (this.tramId[k] !== id) {
        this.tramId[k] = id; const busy = w.level[PULL.Office]! * 0.5 + w.level[PULL.Retail]! * 0.5; this.tramOut[k] = Math.round(R.next() * 5 * busy + 0.4); this.tramT[k] = 0.8;
        for (let i = 0; i < this.n; i++) {
          const p = this.post[i]!; if (p < 0 || (o.kind[p] !== POST.Stop && o.kind[p] !== POST.Shelter) || o.edge[p]! < 0 || hypot(this.x[i]! - this.tr.x[v]!, this.z[i]! - this.tr.z[v]!) > 24 || R.next() < 0.25) continue;
          let best = 81, bx = 0, bz = 0; for (let d = 0; d < 5; d++) { T.doorPos(k, d, D); const q = (D[0]! - this.x[i]!) ** 2 + (D[1]! - this.z[i]!) ** 2; if (q < best) { best = q; bx = D[0]!; bz = D[1]!; } }
          if (best >= 81 || this.screened(this.x[i]!, this.z[i]!, bx, bz)) continue; this.postBy[p] = 0; this.post[i] = -1; this.posted--; this.st[i] = PS.Board; this.act[i] = ACT.Walk; this.timer[i] = 0.3 + 2.2 * R.next(); this.ax[i] = bx; this.az[i] = bz; this.e[i] = o.edge[p]!; this.stuck[i] = 0;
        }
      }
      if ((this.tramT[k] = this.tramT[k]! - dt) <= 0 && this.tramOut[k]! > 0) {
        this.tramT[k] = 0.7 + 0.9 * R.next(); this.tramOut[k] = this.tramOut[k]! - 1; T.doorPos(k, R.int(5), D); const x = D[0]!, z = D[1]!; if (hypot(x - c.x, z - c.z) < 11 && !c.hidden(x, z, 3, 200)) continue; const e = this.beside(x, z); if (e < 0) continue;
        if (this.screened(x, z, this.P[0]!, this.P[1]!) || this.crowded(x, z, 0.6, this.n)) continue; const i = this.add(x, z, Math.atan2(x - this.P[0]!, z - this.P[1]!)); if (i < 0) continue; this.who[i] = this.outFor(e); this.toSidewalk(i, e); this.speed[i] = 0.4; this.y[i] = 0;
      }
    }
    // too late: back to the sidewalk
    if (c.frame % 8 === 0) for (let i = 0; i < this.n; i++) if (this.st[i] === PS.Board) {
      let open = false; for (let k = 0; k < T.n && !open; k++) if (T.isOpen(k)) for (let d = 0; d < 5 && !open; d++) { T.doorPos(k, d, D); open = hypot(D[0]! - this.ax[i]!, D[1]! - this.az[i]!) < 1; }
      if (!open && hypot(this.x[i]! - this.ax[i]!, this.z[i]! - this.az[i]!) > 0.8) { const e = this.beside(this.x[i]!, this.z[i]!); if (e >= 0) this.toSidewalk(i, e); }
    }
  }
  /** Nearest sidewalk to a point, foot of the perpendicular in P[0..1]. */
  private beside(x: number, z: number): number {
    const w = this.w, c = w.cellOf(x, z); let best = 11, hit = -1;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = c + b * w.cn + a; if (q < 0 || q >= w.cn * w.cm) continue; for (let k = w.cellS[q]!; k < w.cellS[q + 1]!; k++) { const e = w.cellE[k]!, n = w.A[e]!, s = clamp((x - w.X[n]!) * w.ux[e]! + (z - w.Z[n]!) * w.uz[e]!, 0.2, Math.max(0.2, w.len[e]! - 0.2)), px = w.X[n]! + w.ux[e]! * s, pz = w.Z[n]! + w.uz[e]! * s, d = hypot(px - x, pz - z); if (d < best) { best = d; hit = e; this.P[0] = px; this.P[1] = pz; } } }
    return hit;
  }

  // ------------------------------------------------------------------------------------------------ frame

  /** Tell drivers who is on the crossings, and in the road. */
  private feed(): void {
    const w = this.w, L = this.tr.load, T = this.tr; L.clear(); T.feetN = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.road[i]! > 0 && T.feetN < T.feet.length && w.net.road.at(this.x[i]!, this.z[i]!)) { T.feet[T.feetN++] = this.x[i]!; T.feet[T.feetN++] = this.z[i]!; }
      const e = this.e[i]!; if (e < 0 || this.st[i] !== PS.Walk) continue; const q = w.cross[e]!; if (q < 0) continue; const a = w.A[e]!, u = (this.x[i]! - w.X[a]!) * w.ux[e]! + (this.z[i]! - w.Z[a]!) * w.uz[e]!, r = this.r[i]; if (u < w.k0[e]! - 0.7 || u > w.k1[e]! + 0.7) continue;
      if (r ? u < w.k0[e]! + 0.1 : u > w.k1[e]! - 0.1) continue; L.add(q, u, r ? -this.speed[i]! : this.speed[i]!);
    }
  }
  update(dt: number): void {
    const c = this.ctx; if (c.playerOn && !c.playerHigh) { if (hypot(c.px - this.lpx, c.pz - this.lpz) < 1.5 && !still(dt) /* (while everything stands still nobody can say how fast they are) */) { this.pvx += ((c.px - this.lpx) / dt - this.pvx) * 0.3; this.pvz += ((c.pz - this.lpz) / dt - this.pvz) * 0.3; } else this.pvx = this.pvz = 0; this.lpx = c.px; this.lpz = c.pz; }
    this.grid(); this.goals.update(); this.roadway?.look(c); this.alarm.look(this.own, this.w.net.road, dt); this.party.update(dt); const every = dt > 0.045 ? 1 : dt > 0.026 ? 2 : 4;
    for (let i = 0; i < this.n; i++) { if ((c.frame + i) % every === 0 && !this.alarm.mode[i]) this.think(i, dt * every); this.move(i, dt); }
    this.feed(); this.transit(dt); this.stream(); this.serve(dt); this.below.update(dt);
    for (let i = this.n - 1; i >= 0; i--) if (this.gone[i]) this.kill(i);
  }
  write(o: PedState): void {
    const c = this.ctx, n = Math.min(this.n, o.id.length); o.count = n;
    for (let i = 0; i < n; i++) {
      const t = this.trait[i]!, st = this.st[i]!; o.id[i] = this.id[i]!; o.x[i] = this.x[i]!; o.y[i] = this.y[i]!; o.z[i] = this.z[i]!; o.yaw[i] = this.yaw[i]!; o.speed[i] = this.speed[i]!; o.dist[i] = this.dist[i]!; o.look[i] = this.look[i]!;
      let a = this.act[i]!; if (this.pass[i]! & PASS.Held) a = ACT.Cab; else if (st === PS.Walk || st === PS.ToKerb || st === PS.Board || st === PS.Alight || st === PS.Job) a = this.still[i]! > 0.4 ? ((st === PS.Job || this.who[i] === WHO.Worker) && a) || ACT.Idle : t & TR.Jog ? ACT.Jog : ACT.Walk; else if (this.speed[i]! > 0.3) a = ACT.Walk; const fear = this.alarm.mode[i]!; if (fear) a = this.speed[i]! > 1.9 ? ACT.Jog : this.speed[i]! > 0.3 ? ACT.Walk : ACT.Idle;
      o.action[i] = a; o.flags[i] = (c.rain > this.brolly[i]! && !this.shut[i] && !(t & TR.Jog) && a !== ACT.Jog && a !== ACT.Sit && a !== ACT.Cab && !isSpare(a) ? PFLAG.Umbrella : 0) | (t & TR.Bag ? PFLAG.Bag : 0) | (this.wheels[i] && a !== ACT.Cab ? PFLAG.Case : 0) | (t & TR.Dog ? PFLAG.Dog : 0) | (t & TR.Tipsy ? PFLAG.Tipsy : 0) | (t & (TR.Tipsy | TR.Smoke) ? PFLAG.Drinks : 0) | (a === ACT.Cab && this.left_[i] ? PFLAG.Left : 0) | (t & TR.Smoke && (a <= ACT.Talk || a === ACT.Smoke) ? PFLAG.Smoke : 0); o.who[i] = this.who[i]!; o.mate[i] = 0; o.load[i] = this.load[i]!; o.done[i] = this.done[i]!;
    }
    // hands are free for each other as long as nobody has to hold an umbrella
    for (let i = 0; i < n; i++) { const j = this.led(i); if (j < 0 || j >= n || !this.close(i) || !this.close(j) || (o.flags[i]! | o.flags[j]!) & PFLAG.Umbrella) continue; o.mate[i] = -(j + 1); o.mate[j] = i + 1; }
    o.band.fill(0); o.mind.fill(0); this.party.write(o, n); // (others write more people behind these, see riders.ts)
  }
  private close(i: number): boolean { const s = this.st[i]!; return !this.alarm.mode[i] && (s === PS.Walk || s === PS.ToKerb || s === PS.Kerb); }
}
