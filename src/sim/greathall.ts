/**
 * People in the Great Hall of Union Station: on their way between the gates to Front Street and the ramps to the trains, in line at the counters, below the board,
 * on the benches, and those who work there: behind the windows that are open, at the desk, in the two kiosks. They are the same people as outside (peds.ts), on a job, and find their way over a small net of points between the benches. Whoever walks in comes
 * from the plaza, whoever walks out goes on over it; to and from the trains they pass the arch at the foot of the ramps, and only while nobody can see into it.
 * The room is filled before one can look in, and where the camera is turned away. Measures: models/landmarks/union-hall.ts.
 */
import { DOWNTOWN } from '../shared/sheets.ts';
import type { Ctx } from './ctx.ts';
import { crowdOn } from './demand.ts';
import { KERB_Y, PASS, type Peds } from './peds.ts';
import { adult, purpose } from './purpose.ts';
import { ACT, WHO } from './types.ts';
import { Rand, clamp, clamp01, hypot, looking, still } from './util.ts';
import { PULL } from './walk.ts';

/** The station's own frame: x along Front Street towards the east, z towards the tracks. */
const OX = -23.9, OZ = 203.5, YAW = -0.0085, C = Math.cos(YAW), D = Math.sin(YAW);
/** Floor of the hall above the sidewalk, foot of the ramps, and where they begin and end (|x|). */
const FLOOR = 0.02, LOW = -2.15, TOP = 16.2, FOOT = 3.2, /** edge of the opening in the floor */ PIT = 8.28, /** parapet along it */ CAP = 1.1, ROOF = 26;
/** People at once, and their share of all there can be; from how far away the hall has people in it, and from where on they go again. */
const MAX = 60, SHARE = 0.13, NEAR = 120, AWAY = 150;
const S = { Free: 0, /** over the net to a point */ Go: 1, /** the last steps to a place */ Take: 2, /** there */ Stay: 3, /** before the doors to the trains, while somebody looks */ Doors: 4, /** from the plaza up to the gate */ Come: 5 } as const;
const KIND = { Bench: 0, Board: 1, Desk: 2, Line: 3, Coffee: 4, News: 5, Wall: 6 } as const;
/** How the places are shared out, and for how long people stay there (seconds, from and to), by KIND. */
const WEIGHT = [0.36, 0.2, 0.05, 0.17, 0.07, 0.03, 0.12], STAY = [[400, 1500], [25, 150], [20, 70], [35, 110], [25, 60], [15, 60], [60, 300]] as const;

// the net: the western half, its mirror image, and the middle
const HALF: readonly (readonly [number, number])[] = [[-31.75, -27.5], [-31.75, -18.6], [-31.75, -15.3], [-31.75, -11.4], [-28, -6], [-28, 0.3], [-28, 6.4], [-19, -5.4], [-13, -5.4], [-5.2, -5.4], [-19, 0.3], [-13, 0.3], [-3, -1.2], [-19, 6.4], [-13, 6.4], [-3.6, 6.6], [-17.7, 10.8], [-2.4, 10.8], [-25, 8.4]];
const N = { Plaza: 0, Porch: 1, Door: 2, In: 3, A: 4, B: 5, C: 6, N19: 7, N13: 8, N5: 9, M19: 10, M13: 11, M3: 12, S19: 13, S13: 14, S3: 15, Head: 16, Foot: 17, Tickets: 18 } as const, W = HALF.length, ARCH = 2 * W, GONE = ARCH + 1, NODES = GONE + 1;
const LINKS: readonly (readonly [number, number])[] = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [4, 7], [7, 8], [8, 9], [9, 12], [5, 10], [10, 11], [11, 12], [6, 13], [13, 14], [14, 15], [7, 10], [10, 13], [8, 11], [11, 14], [12, 15], [13, 16], [16, 17], [6, 18], [13, 18]];
const NX = new Float32Array(NODES), NZ = new Float32Array(NODES), /** the next point on the way from a to b */ VIA = new Uint8Array(NODES * NODES);
HALF.forEach(([x, z], i) => { NX[i] = x; NX[i + W] = -x; NZ[i] = NZ[i + W] = z; }); NZ[ARCH] = 13.8; NZ[GONE] = 16.2;
{
  const far = new Float32Array(NODES * NODES).fill(1e9), link = (a: number, b: number): void => { far[a * NODES + b] = far[b * NODES + a] = hypot(NX[a]! - NX[b]!, NZ[a]! - NZ[b]!); VIA[a * NODES + b] = b; VIA[b * NODES + a] = a; };
  for (const [a, b] of LINKS) { link(a, b); link(a + W, b + W); } link(N.M3, N.M3 + W); link(N.S3, N.S3 + W); link(N.Foot, ARCH); link(N.Foot + W, ARCH); link(ARCH, GONE); for (let a = 0; a < NODES; a++) { far[a * NODES + a] = 0; VIA[a * NODES + a] = a; }
  for (let k = 0; k < NODES; k++) for (let a = 0; a < NODES; a++) for (let b = 0; b < NODES; b++) { const d = far[a * NODES + k]! + far[k * NODES + b]!; if (d < far[a * NODES + b]! - 1e-4) { far[a * NODES + b] = d; VIA[a * NODES + b] = VIA[a * NODES + k]!; } }
}
/** What stands in the way, in the frame of the station: benches, desk, the two kiosks (half sizes), posts of the board. */
const THINGS: readonly (readonly [number, number, number, number])[] = [...[3.2, -2.6].flatMap((z) => [-22, -16, -10, 10, 16, 22].map((x): [number, number, number, number] => [x, z, 1.52, 0.6])), [0, -5.4, 1.8, 1.8], [-20, -9.4, 2.2, 1.3], [20, -9.4, 2.2, 1.3], [0, 0.1, 0.2, 0.2], [0, 4.7, 0.2, 0.2], /* columns before the counters */ ...[18.6, 22.9, 27.1, 31.4].flatMap((x) => [-x, x].map((q): [number, number, number, number] => [q, 13.75, 0.82, 0.82]))];
/** Ticket windows of one side: their middle, and where one stands before them between the columns. */ const WINDOWS = [[31.3, 30.25], [28.8, 28.75], [26.3, 25.8], [23.8, 24.2]] as const;
/** Where somebody works: x, z, and whether they look to the trains (1) or to the street (-1). First the windows of the western side, then those of the eastern. */
const POSTS: readonly (readonly [number, number, number])[] = [...[-1, 1].flatMap((m) => WINDOWS.map(([x]) => [m * x + 0.2, 15.85, -1] as const)), [-0.25, -4.6, 1], [-19.65, -8.62, 1], [20.35, -8.62, 1]], DESK = 8, COFFEE = 9, NEWS = 10;
/** Their numbers in PedState, one after the other: the same person all day. */ const CREW = 0x2f000000;

/** A place to stay: where, which way one looks, KIND, the point of the net beside it, and the place in front of it in a line (-1 = the first, or no line). */
interface Place { x: number; z: number; dx: number; dz: number; kind: number; node: number; ahead: number; /** first of its line: which counter, by which it is open or shut */ window: number }
const PLACES: Place[] = [];
{
  const put = (x: number, z: number, dx: number, dz: number, kind: number, node: number, ahead = -1, window = 0): number => PLACES.push({ x, z, dx, dz, kind, node, ahead, window }) - 1;
  for (const m of [-1, 1]) {
    const o = m < 0 ? 0 : W;
    for (const [z, a, b, c] of [[3.2, N.S19, N.S13, N.M13], [-2.6, N.N19, N.N13, N.M13]] as const) for (const x of [22, 16, 10]) for (const k of [-1, 0, 1]) for (const s of [-1, 1]) put(m * x + k, z + s * 0.33, 0, s, KIND.Bench, o + (x > 19 ? a : x > 12 ? b : c));
    for (const [x, z] of [[4.4, 2.2], [5.3, 3.6], [6.2, 1.9], [6.6, 4.9], [7.3, 3.1], [5, 5.1], [7.9, 1.5], [8.1, 4.6]] as const) put(m * x, z, -m * x, 2.4 - z, KIND.Board, o + (z > 3.3 ? N.S3 : N.M3));
    for (const [k, [w, x]] of WINDOWS.entries()) { let at = -1; for (let q = 0; q < 3; q++) at = put(m * x + (q % 2) * 0.12, 14.42 - q * 0.98, q ? 0 : m * w + 0.2 - m * x, q ? 1 : 1.43, KIND.Line, o + N.Tickets, at, m < 0 ? k : k + 4); } // (the window at 21.2 is shut, and beside the one at 18.7 one goes down to the trains)
    for (const [x, z, dx, dz] of [[25.6, -11.5, 0, 1], [24.5, -11.6, 0.15, 1], [23.4, -11.45, -0.2, 1], [12.6, -11.5, 0, 1], [11.6, -11.6, -0.9, 0.5], [10.7, -11.3, 0.9, -0.2]] as const) put(m * x, z, m * dx, dz, KIND.Wall, o + (x > 20 ? N.A : N.N13));
  }
  for (const a of [-1.35, -0.7, 0, 0.7, 1.35]) put(Math.sin(a) * 2.45, -5.4 + Math.cos(a) * 2.45, -Math.sin(a), -Math.cos(a), KIND.Desk, a > 0 ? N.M3 + W : N.M3);
  let at = put(-19.7, -7.45, 0, -1, KIND.Coffee, N.N19); for (let q = 1; q < 4; q++) at = put(-19.7 + q * 0.95, -7.4, -1, 0, KIND.Coffee, N.N19, at);
  put(19.6, -7.5, 0, -1, KIND.News, N.N19 + W); put(20.6, -7.45, 0.1, -1, KIND.News, N.N19 + W);
}
const downAt = (x: number): number => { const a = Math.abs(x); return a <= FOOT ? LOW : a >= TOP ? FLOOR : LOW + ((FLOOR - LOW) * (a - FOOT)) / (TOP - FOOT); };

export class GreatHall {
  /** S */ readonly step = new Uint8Array(MAX); /** Who, and where in the list they were last. */ readonly man = new Uint32Array(MAX); private readonly at = new Int32Array(MAX);
  /** Point they came from, the one they walk to, and where they want to go; how far they keep to the right. */ private readonly from = new Uint8Array(MAX); private readonly node = new Uint8Array(MAX); private readonly goal = new Uint8Array(MAX); private readonly side = new Float32Array(MAX);
  /** Place they have or walk to, -1 = none; seconds left there; seconds on this stretch of the way, and how many it may take. */ private readonly place = new Int16Array(MAX).fill(-1); private readonly rest = new Float32Array(MAX); private readonly age = new Float32Array(MAX); private readonly due = new Float32Array(MAX);
  /** 1 + who has a place. */ private readonly taken = new Uint8Array(PLACES.length); private readonly rnd: Rand; private X = 0; private Z = 0;
  /** Seconds until the next train, who is still to come up from it, and until the next one may; until somebody turns in from the plaza, by gate. */ private train = 0; private many = 0; private up = 0; private readonly call = [0, 0]; private wait = 0; /** Can one see through the arch to the doors? */ private seen = false; /** Fewer here than there should be: then people stay longer, going from one place to the next. */ private few = false;

  constructor(readonly folk: Peds, readonly ctx: Ctx, seed: number) { this.rnd = new Rand(seed ^ 0x6a11); this.train = 60 * this.rnd.next(); }

  // ------------------------------------------------------------------------------------------------ where

  /** From the frame of the station into the world. */
  private world(x: number, z: number): void { this.X = OX + x * C + z * D; this.Z = OZ - x * D + z * C; }
  private lx(X: number, Z: number): number { return (X - OX) * C - (Z - OZ) * D; }
  private lz(X: number, Z: number): number { return (X - OX) * D + (Z - OZ) * C; }
  /** Yaw of somebody who looks along dx, dz. */
  private facing(dx: number, dz: number): number { return Math.atan2(-(dx * C + dz * D), dx * D - dz * C); }
  /** How full it is, 0..1: with the trains, so at weekends for outings instead of offices; shut from one in the morning until half past five. */
  private busy(): number { const c = this.ctx, h = c.hour; if (h > 1 && h < 5.4) return 0; return clamp01((0.62 * crowdOn('office', c) + 0.5 * crowdOn('leisure', c) + 0.08) * (1 - 0.15 * c.storm)); }
  private want(): number { return Math.round(Math.min(MAX - 6, this.folk.cap * SHARE) * this.busy()); }
  /** Is somebody there who serves at this place? */
  private open(p: Place): boolean { return p.kind === KIND.Line ? this.crew[p.window] !== 0 : p.kind === KIND.Coffee ? this.crew[COFFEE] !== 0 : p.kind === KIND.News ? this.crew[NEWS] !== 0 : p.kind !== KIND.Desk || this.crew[DESK] !== 0; }
  /** Should somebody work there at this hour? */
  private needed(w: number): boolean { const h = this.ctx.hour; return w >= COFFEE ? h > 6 && h < 21 : h > 5.6 && h < 23 && (w === DESK || ((w % 4) * 3 + 2) % 5 < Math.ceil((w < 4 ? 3.6 : 1.8) * this.busy())); }
  /** Those who work here come and go like everybody else: while nobody sees it. A window is open for as long as somebody sits behind it. */
  private staff(all: boolean): void {
    const F = this.folk, c = this.ctx, far = this.far(); this.staffed = 0;
    for (let w = 0; w < POSTS.length; w++) {
      const [x, z, to] = POSTS[w]!, need = far < NEAR && this.needed(w), id = CREW + w; let i = this.crew[w] ? F.find(id, this.crewAt[w]!) : -1; this.world(x, z); if (i >= 0 && !need && (far > AWAY || this.unseen(this.X, this.Z))) { F.dismiss(i); i = -1; this.crew[w] = 0; continue; }
      if (i < 0 && need && (all || this.unseen(this.X, this.Z))) { const share = (((w * 4) % POSTS.length) / POSTS.length + Math.max(0, c.date) * 0.37 + 0.03) % 1; i = F.hire(this.X, this.Z, this.facing(0, to), id, (((share - (Math.imul(id + 1, 2654435761) >>> 0) / 4294967296) % 1) + 1) % 1, WHO.Clerk); if (i >= 0) { F.pass[i] = PASS.Stay | PASS.Door | PASS.Stairs; F.floor(i, FLOOR); F.pose(i, ACT.Idle, true); } }
      this.crewAt[w] = i; this.crew[w] = i < 0 ? 0 : 1; if (i < 0) continue; this.staffed++;
      // a word with whoever stands before them, else they wait or see to their things
      const t = (c.clock + w * 7.7) % 26, guest = this.guest[w]!; F.pose(i, guest && t < 17 ? (w >= COFFEE && t > 6 ? ACT.Work : ACT.Talk) : t > 21 ? ACT.Wait : ACT.Idle);
    }
  }
  /** Who serves there now, where in the list; whether somebody stands before them. */ private readonly crew = new Uint8Array(POSTS.length); private readonly crewAt = new Int32Array(POSTS.length); private readonly guest = new Uint8Array(POSTS.length); private staffed = 0;
  /** Look from the camera to the doors behind the arch: over the parapet, or along the landing. */
  private look(): void {
    const c = this.ctx, x = this.lx(c.x, c.z), z = this.lz(c.x, c.z); this.seen = false; if (z < -13 || z > 18 || Math.abs(x) > 38 || c.y > ROOF) return; if (z > 13) { this.seen = Math.abs(x) < 4; return; }
    // through the opening in the wall at all? then over the edge of the floor
    const t = (13 - z) / (16.2 - z); let through = false; for (const q of [-2, 0, 2]) if (Math.abs(x + (q - x) * t) < 3.4) through = true; if (!through) return; if (z > PIT + 0.4) { this.seen = true; return; }
    const y = c.y + (-0.2 - c.y) * ((PIT - z) / (16.2 - z)); this.seen = y > CAP + KERB_Y - 0.1;
  }

  /** The middle of the board that everybody looks up to. */ readonly board: readonly [number, number, number] = [OX + 2.4 * D, 5.5, OZ + 2.4 * C];
  /** Who looks up at it just now, by id: a while each, then down again. */
  readers(out: Uint32Array): number {
    const F = this.folk, t = this.ctx.clock; let n = 0;
    for (let k = 0; k < MAX && n < out.length; k++) { const q = this.place[k]!; if (this.step[k] !== S.Stay || q < 0 || PLACES[q]!.kind !== KIND.Board || F.act[this.at[k]!] === ACT.Phone) continue; const id = this.man[k]!; if ((t + id * 7.3) % 19 < 9 + (id % 5)) out[n++] = id; }
    return n;
  }

  // ------------------------------------------------------------------------------------------------ who

  private slot(): number { for (let k = 0; k < MAX; k++) if (this.step[k] === S.Free) return k; return -1; }
  private count(): number { let n = 0; for (let k = 0; k < MAX; k++) if (this.step[k] !== S.Free) n++; return n; }
  private begin(k: number, i: number, step: number): void { const F = this.folk; this.step[k] = step; this.man[k] = F.id[i]!; this.at[k] = i; this.place[k] = -1; this.age[k] = 0; this.side[k] = 0.3 + 0.75 * this.rnd.next(); }
  /** Somebody new at x, z of the hall, or -1. */
  private born(x: number, z: number, yaw: number): number {
    const c = this.ctx, R = this.rnd, F = this.folk; this.world(x, z); if (F.crowded(this.X, this.Z, 0.55, F.n)) return -1; const off = c.weekday === 0 || c.weekday === 6;
    const i = F.hire(this.X, this.Z, yaw, 0, 0, adult(purpose(c.hour, c.weekday, off || R.next() < 0.3 ? PULL.Leisure : PULL.Office, 0, this.X, this.Z, R.next()))); if (i < 0) return -1; F.equip(i, R.next() < 0.5, R.next() < (off ? 0.28 : 0.2)); F.pass[i] = PASS.Stay | PASS.Door | PASS.Stairs; this.stairs(i, x, z); return i;
  }
  /** A free place whose counter is open and whose line reaches up to it; `sit`: benches too. */
  private find(sit: boolean): number {
    const R = this.rnd; let r = R.next() * (sit ? 1 : 1 - WEIGHT[0]!) + (sit ? 0 : WEIGHT[0]!), kind = 0; while (kind < 6 && (r -= WEIGHT[kind]!) >= 0) kind++;
    const n = PLACES.length, s = Math.floor(R.next() * n); for (let q = 0; q < n; q++) { let k = (s + q * 7) % n; if (PLACES[k]!.kind !== kind || this.taken[k] || !this.open(PLACES[k]!)) continue; while (PLACES[k]!.ahead >= 0 && !this.taken[PLACES[k]!.ahead]) k = PLACES[k]!.ahead; return k; }
    return -1;
  }
  private leave(k: number): void { const p = this.place[k]!; if (p >= 0) this.taken[p] = 0; this.place[k] = -1; }
  private free(k: number): void { this.leave(k); this.step[k] = S.Free; }
  private settle(k: number, i: number, first: boolean): void {
    const p = PLACES[this.place[k]!]!, F = this.folk, R = this.rnd, [a, b] = STAY[p.kind]!, r = R.next(); this.step[k] = S.Stay; this.rest[k] = R.range(a, b) * (first ? R.next() : 1);
    F.stand(i, this.facing(p.dx, p.dz)); F.pass[i] = PASS.Stay | PASS.Door | PASS.Stairs;
    F.pose(i, p.kind === KIND.Bench ? ACT.Sit : p.kind === KIND.Line || p.kind === KIND.Coffee ? (p.ahead < 0 ? (r < 0.4 ? ACT.Talk : ACT.Idle) : r < 0.3 ? ACT.Phone : ACT.Queue) : p.kind === KIND.Board ? (r < 0.16 ? ACT.Phone : r < 0.6 ? ACT.Wait : ACT.Idle) : p.kind === KIND.Wall ? (r < 0.5 ? ACT.Phone : ACT.Wait) : ACT.Idle, first);
  }
  /** Straight to a place, where nobody sees it. */
  private seat(all: boolean): boolean {
    const F = this.folk, k = this.slot(), q = this.find(true); if (k < 0 || q < 0) return false; const p = PLACES[q]!; this.world(p.x, p.z); if (!all && !this.unseen(this.X, this.Z)) return false;
    const i = this.born(p.x, p.z, this.facing(p.dx, p.dz)); if (i < 0) return false; this.begin(k, i, S.Stay); this.place[k] = q; this.taken[q] = 1; this.settle(k, i, true); F.yaw[i] = this.facing(p.dx, p.dz); return true;
  }
  /** May somebody appear or vanish at X, Z? For the streets the building is a wall (Ctx.hidden); in here one sees from one end to the other, and from outside through the glass of the gates. */
  private unseen(X: number, Z: number): boolean {
    const c = this.ctx, x = this.lx(c.x, c.z), z = this.lz(c.x, c.z); if (Math.abs(x) < 39 && z > -16.5 && z < 18 && c.y < ROOF) { const dx = X - c.x, dz = Z - c.z, d = hypot(dx, dz); return d > 30 && dx * c.fx + dz * c.fz < 0.42 * d; }
    if (!c.hidden(X, Z, 30, 205)) return false; const px = this.lx(X, Z), pz = this.lz(X, Z); if (z > -16.5 || pz < -16.5 || (X - c.x) * c.fx + (Z - c.z) * c.fz < 0) return true;
    const g = x + ((px - x) * (-15.3 - z)) / (pz - z); return Math.abs(Math.abs(g) - 31.75) > 3.5;
  }

  // ------------------------------------------------------------------------------------------------ on the way

  /** From point `from` on towards `goal`; there to `place`, if one is given. */
  private route(k: number, i: number, from: number, goal: number, place = -1): void {
    this.from[k] = from; this.goal[k] = goal; this.node[k] = VIA[from * NODES + goal]!; this.leave(k); if (place >= 0) { this.place[k] = place; this.taken[place] = 1; } this.step[k] = S.Go; this.folk.pose(i, ACT.Walk); this.aim(k, i);
  }
  /** Where to on this stretch: the point ahead, as far to the right of it as this one keeps. */
  private aim(k: number, i: number): void {
    const F = this.folk, a = this.from[k]!, b = this.node[k]!, n = b % W, gate = b < ARCH && (n === N.Porch || n === N.Door || n === N.In) && (a < ARCH && a % W < N.A); let dx = NX[b]! - NX[a]!, dz = NZ[b]! - NZ[a]!; const l = hypot(dx, dz) || 1; dx /= l; dz /= l;
    const off = a === b ? 0 : b < ARCH && n === N.Porch ? 1.05 : gate ? 1.25 : b === GONE ? 0.5 + 1.6 * this.side[k]! : this.side[k]!; this.world(NX[b]! - dz * off, NZ[b]! + dx * off); F.send(i, this.X, this.Z, PASS.On | PASS.Door | PASS.Stairs, F.pace[i]!); this.late(k, i);
  }
  /** Where to from here: to the trains, out to the street, or to some place in the hall. */
  private decide(k: number, i: number, from: number, trains: number, out: number): void {
    const R = this.rnd, r = R.next(); if (r < trains && !this.seen) { this.route(k, i, from, GONE); return; } if (r > 1 - out) { this.route(k, i, from, (from < ARCH ? R.next() < 0.75 === from < W : R.next() < 0.5) ? N.Plaza : N.Plaza + W); return; }
    const q = this.find(false); if (q >= 0) this.route(k, i, from, PLACES[q]!.node, q); else this.route(k, i, from, this.seen ? (R.next() < 0.5 ? N.Plaza : N.Plaza + W) : GONE);
  }
  /** Feet on the floor and on the ramps. */
  private stairs(i: number, x: number, z: number): void { this.folk.floor(i, z > PIT + 0.3 && Math.abs(x) < TOP ? downAt(x) : z > -16.4 ? FLOOR : 0); }
  /** Not through benches, not over the parapet, and through the door that stands open: a little at a time. */
  private keep(k: number, i: number, dt: number): void {
    const F = this.folk, X = F.x[i]!, Z = F.z[i]!, x = this.lx(X, Z), z = this.lz(X, Z), most = 1.3 * dt, r = 0.27; let tx = x, tz = z; const a = this.from[k]!, b = this.node[k]!, low = (q: number): boolean => q >= ARCH || q % W === N.Foot;
    if (z < -14 && z > -16.6) { const g = x < 0 ? -31.75 : 31.75, l = x < g ? g - 1.25 : g + 1.25; tx = clamp(x, l - 0.28, l + 0.28); }
    else if (z < -20.8) { const g = x < 0 ? -31.75 : 31.75; if (z > -26.5 && Math.abs(x - g) < 2.6) tx = clamp(x, g - 1.3, g + 1.3); } // (between the columns)
    else if (this.step[k] === S.Go && (low(a) || low(b))) { if (Math.abs(x) < TOP) tz = Math.abs(x) > FOOT ? clamp(z, 9.1, 12.5) : Math.max(z, 9.1); if (z > 12.9) tx = clamp(x, -2.8, 2.8); }
    else { if (Math.abs(x) < TOP + r && z > PIT - r && z < 13) { if (TOP + r - Math.abs(x) < z - PIT + r) tx = Math.sign(x) * (TOP + r); else tz = PIT - r; } for (const [cx, cz, hx, hz] of THINGS) { const ax = hx + r - Math.abs(x - cx), az = hz + r - Math.abs(z - cz); if (ax <= 0 || az <= 0) continue; if (ax < az) tx = x + Math.sign(x - cx || 1) * ax; else tz = z + Math.sign(z - cz || 1) * az; } }
    const dx = clamp(tx - x, -most, most), dz = clamp(tz - z, -most, most); if (dx || dz) { this.world(x + dx, z + dz); F.x[i] = this.X; F.z[i] = this.Z; }
  }

  // ------------------------------------------------------------------------------------------------ one after the other

  /** Before everybody is exchanged: how many of them will be in here. */
  expect(): void { this.folk.indoors = this.far() > NEAR ? 0 : this.want(); }
  /** After everybody was exchanged: as if it had always been like this. */
  fill(): void {
    const c = this.ctx, R = this.rnd; this.step.fill(0); this.place.fill(-1); this.taken.fill(0); this.many = 0; this.crew.fill(0); this.guest.fill(0); this.staffed = 0; this.look(); if (this.far() > NEAR) return; this.staff(true);
    const n = this.want() - this.staffed; for (let q = 0, m = 0; q < n * 4 && m < n * 0.78; q++) if (this.seat(true)) m++;
    // some are on their way
    for (let q = 0, m = 0; q < n * 3 && m < n * 0.22; q++) { const k = this.slot(), a = 3 + Math.floor(R.next() * 12) + (R.next() < 0.5 ? 0 : W), goal = R.next() < 0.5 && !this.seen ? GONE : R.next() < 0.5 ? N.Plaza : N.Plaza + W; if (k < 0) break; const b = VIA[a * NODES + goal]!, i = this.born(NX[a]!, NZ[a]!, this.facing(NX[b]! - NX[a]!, NZ[b]! - NZ[a]!)); if (i < 0) continue; this.begin(k, i, S.Go); this.route(k, i, a, goal); m++; }
    this.call[0] = 5 * R.next(); this.call[1] = 5 * R.next(); this.train = (40 + 90 * R.next()) * (c.quiet ? 0.5 : 1);
  }
  /** Metres from the camera to the walls of the hall; from high above nobody looks in. */
  private far(): number { if (!DOWNTOWN) return Infinity; const c = this.ctx, x = this.lx(c.x, c.z), z = this.lz(c.x, c.z); return hypot(Math.max(0, Math.abs(x) - 38), Math.max(0, Math.abs(z) - 13)) + Math.max(0, c.y - 40) * 4; }
  /** Whoever should be in here by now. Without any seconds (the city stands still) nobody walks in, but places that nobody sees are taken. */
  private stream(dt: number): void {
    const c = this.ctx, F = this.folk, R = this.rnd, far = this.far(), have = this.count() + this.staffed, want = this.want(), b = this.busy(); this.few = have < want - 2;
    if (far > AWAY || !want) { for (let k = 0; k < MAX; k++) if (this.step[k] === S.Stay) { const i = F.find(this.man[k]!, this.at[k]!); if (i >= 0 && this.unseen(F.x[i]!, F.z[i]!)) { F.dismiss(i); this.free(k); } } if (far > AWAY) return; }
    // up from a train: a throng, then nobody for a while
    if (dt && (this.train -= dt) < 0) { this.train = this.few ? R.range(50, 120) : R.range(90, 240); this.many = Math.round(R.range(3, 13) * b); } this.up -= dt;
    if (dt && this.many > 0 && this.up < 0 && !this.seen && have < want + 5) { this.up = R.range(0.5, 1.7); const k = this.slot(), i = k < 0 ? -1 : this.born(R.range(-2.3, 2.3), 16.2, this.facing(0, -1)); if (i >= 0) { this.many--; this.begin(k, i, S.Go); this.decide(k, i, GONE, 0, this.few ? 0.45 : 0.78); } }
    if (far > NEAR) return;
    // in from the plaza, whoever comes by there
    for (let g = 0; dt && g < 2; g++) { if ((this.call[g] = this.call[g]! - dt) > 0) continue; const k = this.slot(); if (k < 0 || have >= want + 5 || b < 0.03) { this.call[g] = 3; continue; } this.world(NX[g * W]! - 1.2, NZ[0]!); const i = F.claim(this.X, this.Z, 24, -0.1); if (i < 0) { this.call[g] = 2.5; continue; } this.call[g] = (3 + 9 * R.next()) / Math.max(0.15, b); F.send(i, this.X, this.Z, PASS.On, F.pace[i]!); this.begin(k, i, S.Come); this.late(k, i); this.from[k] = this.node[k] = this.goal[k] = g * W; }
    for (let q = Math.min(want - have, far > 15 ? 4 : 1); q > 0; q--) this.seat(false); // (whoever comes flying finds everybody there)
  }
  update(dt: number): void {
    const F = this.folk, c = this.ctx, R = this.rnd; this.look(); if ((this.wait -= looking(dt)) < 0) { this.wait = 0.1; this.staff(false); this.stream(still(dt) ? 0 : 0.1); F.indoors = this.count() + this.staffed; this.guest.fill(0); for (let k = 0; k < MAX; k++) { const p = this.step[k] === S.Stay ? PLACES[this.place[k]!] : undefined; if (p && p.ahead < 0 && p.kind >= KIND.Desk && p.kind <= KIND.News) this.guest[p.kind === KIND.Line ? p.window : p.kind === KIND.Desk ? DESK : p.kind === KIND.Coffee ? COFFEE : NEWS] = 1; } }
    for (let k = 0; k < MAX; k++) {
      const st = this.step[k]!; if (st === S.Free) continue; const i = F.find(this.man[k]!, this.at[k]!); this.at[k] = i; if (i < 0) { this.free(k); continue; }
      const X = F.x[i]!, Z = F.z[i]!, q = this.place[k]!, near = F.left(i);
      if (st === S.Stay) {
        const p = PLACES[q]!; if (p.ahead >= 0 && !this.taken[p.ahead]) { this.taken[q] = 0; this.place[k] = p.ahead; this.taken[p.ahead] = 1; this.take(k, i); continue; } // the line moves up
        if ((this.rest[k] = this.rest[k]! - dt) > 0 || (p.ahead >= 0 && this.open(p))) continue; if (p.kind === KIND.Bench) { if (this.unseen(X, Z)) { F.dismiss(i); this.free(k); } else this.rest[k] = 5; continue; } // (nobody gets up in front of the camera)
        if (this.few) this.decide(k, i, p.node, 0.22, 0.08); else this.decide(k, i, p.node, 0.62, 0.22); continue;
      }
      const x = this.lx(X, Z), z = this.lz(X, Z); this.stairs(i, x, z);
      if (st === S.Doors) { if (!this.seen || this.unseen(X, Z)) { F.dismiss(i); this.free(k); } continue; }
      if ((this.age[k] = this.age[k]! + dt) > this.due[k]!) F.pass[i] = F.pass[i]! | PASS.Blind; // stuck in a throng: straight on
      if (st === S.Come) { if (near < 0.7) { F.pose(i, ACT.Walk); this.decide(k, i, this.from[k]!, this.few ? 0.25 : 0.5, 0); } else if (this.age[k]! > this.due[k]! + 15) { F.release(i); this.free(k); } continue; }
      if (st === S.Take) { this.keep(k, i, dt); if (near < 0.14 || (this.age[k]! > this.due[k]! && near < 0.6)) this.settle(k, i, false); continue; }
      this.keep(k, i, dt); const b = this.node[k]!, goal = this.goal[k]!; if (near > (b === GONE ? 0.35 : b < ARCH && b % W <= N.In ? 0.45 : 0.8)) continue;
      if (b !== goal) { if (b < ARCH && b % W === N.Porch) F.furl(i); this.from[k] = b; this.node[k] = VIA[b * NODES + goal]!; this.aim(k, i); continue; }
      if (q >= 0) { if (!this.open(PLACES[q]!)) { this.leave(k); this.decide(k, i, b, 0.6, 0.4); } else this.take(k, i); }
      else if (goal === GONE) { if (this.seen) { this.step[k] = S.Doors; F.stand(i, this.facing(0, 1)); F.pass[i] = PASS.Stay | PASS.Door | PASS.Stairs; F.pose(i, R.next() < 0.4 ? ACT.Phone : ACT.Wait); } else { F.dismiss(i); this.free(k); } }
      else { F.release(i); this.free(k); }
    }
    if (c.quiet) this.up = Math.min(this.up, 1);
  }
  /** The last steps to the place. */
  private take(k: number, i: number): void { const p = PLACES[this.place[k]!]!, F = this.folk; this.step[k] = S.Take; this.world(p.x, p.z); F.pose(i, ACT.Walk); F.send(i, this.X, this.Z, PASS.Door | PASS.Stairs, F.pace[i]!); this.late(k, i); }
  private late(k: number, i: number): void { this.age[k] = 0; this.due[k] = 5 + 1.5 * this.folk.left(i); }
}
