/**
 * Outside the clubs. In the evening a line grows along the wall, friends two and three abreast with uneven gaps between them; now and then the door lets some of them in and the others move up,
 * a little later each. Others stand about in loose rings, smoke, laugh, look at their phones, say goodbye, wait at the kerb for a ride, go back in. When the place closes everybody is out on the
 * sidewalk, and soon after that nobody. How many there are tonight is in shared/nightlife.ts; who may be there at all is decided by what they are out for (WHO.Night, see world/wardrobe.ts).
 * Whoever stands is like somebody at a post, whoever moves is on a job of peds.ts, and doors are those of entries.ts.
 */
import { lineAt, nightOf, outsideAt } from '../shared/nightlife.ts';
import type { Ctx } from './ctx.ts';
import type { Entries } from './entries.ts';
import { COLS, PASSAGE, SPAN, STEP, type Ground } from './grounds.ts';
import { PASS, type Peds } from './peds.ts';
import { ACT, WHO } from './types.ts';
import { Rand, clamp, clamp01, hash2, hypot, looking, still, wrap } from './util.ts';

/** People who came together, at most; groups and people at once; people in the line of one club; how far from the camera clubs are looked after. */
const FEW = 4, MAX = 150, MEN = MAX * FEW, LONG = 40, REACH = 205, GONE = 235;
/** What a group is about: in line, on the way through the door, outside, at the kerb waiting for a ride, minding the door. */ const G = { Free: 0, Line: 1, Enter: 2, Out: 3, Kerb: 4, Staff: 5 } as const;
/** What one of them does: nothing any more, stands, walks to their place, up to the door, in, out; or has not begun yet. */ const M = { None: 0, Stand: 1, Go: 2, Come: 3, In: 4, Out: 5 } as const;
/** Seconds that a wave lasts. */ const WAVE = 2.4;
/** What friends in a line do, and what people do outside, by themselves and with others. */
const IN_LINE = [ACT.Talk, ACT.Laugh, ACT.Phone, ACT.Talk, ACT.Idle, ACT.Queue, ACT.Talk], ALONE = [ACT.Phone, ACT.Queue, ACT.Phone, ACT.Idle, ACT.Queue, ACT.Smoke], OUTSIDE = [ACT.Talk, ACT.Smoke, ACT.Laugh, ACT.Talk, ACT.Idle, ACT.Smoke, ACT.Phone], ONE = [ACT.Phone, ACT.Smoke, ACT.Phone, ACT.Lean, ACT.Smoke], RIDE = [ACT.Phone, ACT.Wait, ACT.Phone, ACT.Talk];

export class Nights {
  /** For the page: who waves goodbye to whom at the moment. */ readonly waves: { id: number; at: [number, number, number]; to: number; t: number }[] = [];
  // groups
  private readonly club = new Int16Array(MAX).fill(-1); private readonly what = new Uint8Array(MAX); private readonly size = new Uint8Array(MAX); /** Drawn once per group: how they stand. */ private readonly own = new Float32Array(MAX); private readonly u = new Float32Array(MAX); private readonly v = new Float32Array(MAX); private readonly spin = new Float32Array(MAX); /** In single file. */ private readonly thin = new Uint8Array(MAX);
  /** Seconds until they do something else, until somebody of them stirs, and until they notice that the line has moved. */ private readonly rest = new Float32Array(MAX); private readonly stir = new Float32Array(MAX); private readonly lag = new Float32Array(MAX);
  // their people
  private readonly id = new Uint32Array(MEN); private readonly at = new Int32Array(MEN); private readonly does = new Uint8Array(MEN); private readonly stage = new Uint8Array(MEN); private readonly hold = new Float32Array(MEN); private readonly age = new Float32Array(MEN); private readonly due = new Float32Array(MEN); private readonly X = new Float64Array(MEN); private readonly Z = new Float64Array(MEN); private readonly yaw = new Float32Array(MEN); private readonly act = new Uint8Array(MEN);
  // clubs: the line from the door on, how many want to be in line and outside, and seconds until the next ones go in, come out, or join
  private readonly line: Int16Array[]; private readonly many: Uint8Array; private readonly wantL: Float32Array; private readonly wantO: Float32Array; private readonly nL: Int16Array; private readonly nO: Int16Array; private readonly next: Float32Array; private readonly come: Float32Array; private readonly join: Float32Array; private readonly on: Uint8Array;
  private readonly rnd: Rand; private wait = 0; private px = 0; private pz = 0; private readonly fa = new Float32Array(FEW); private readonly fb = new Float32Array(FEW); private readonly fy = new Float32Array(FEW); private readonly few = new Int32Array(8);

  constructor(readonly grounds: readonly Ground[], readonly entries: Entries, readonly folk: Peds, readonly ctx: Ctx, seed: number) {
    const n = grounds.length, f = () => new Float32Array(n); this.rnd = new Rand(seed ^ 0x4e19); this.line = grounds.map(() => new Int16Array(LONG)); this.many = new Uint8Array(n); this.wantL = f(); this.wantO = f(); this.nL = new Int16Array(n); this.nO = new Int16Array(n); this.next = f(); this.come = f(); this.join = f(); this.on = new Uint8Array(n);
  }

  /** Railings, planters and heaters of patios on the sidewalk, x, y, z and more of each: nobody lines up or stands about in there. */
  avoid(things: readonly (readonly number[])[]): void {
    for (const g of this.grounds) for (const q of things) { const dx = q[0]! - g.x, dz = q[2]! - g.z, u = dx * g.tx + dz * g.tz, v = dx * g.nx + dz * g.nz; if (Math.abs(u) > SPAN || v < -0.5 || v > 6) continue; for (let j = Math.max(0, Math.ceil((u - 1.05 + SPAN) / STEP)); j < COLS && j * STEP - SPAN <= u + 1.05; j++) { g.depth[j] = 0; if (v > g.kerb[j]! - 1.6) g.kerb[j] = 9; } }
  }

  // ------------------------------------------------------------------------------------------------ places

  private to(g: Ground, u: number, v: number): void { this.px = g.x + g.tx * u + g.nx * v; this.pz = g.z + g.tz * u + g.nz * v; }
  private deep(g: Ground, u: number): number { const j = Math.round((u + SPAN) / STEP); return j < 0 || j >= COLS ? 0 : g.depth[j]!; }
  /** How far out one can stand on the whole stretch from u0 to u1 metres down the line. */
  private least(g: Ground, u0: number, u1: number): number { let m = 9; for (let u = u0; u < u1 + STEP; u += STEP) m = Math.min(m, this.deep(g, Math.min(u, u1) * g.side)); return m; }
  /** How the friends of group p stand in line: metres down the line and out from the wall, and which way they look (0 = to the door, positive = towards the street). Returns how much of the line they take up. */
  private form(p: number, thin: boolean): number {
    const n = this.size[p]!, own = this.own[p]!, a = this.fa, b = this.fb, y = this.fy, j = (k: number, m: number): number => (hash2(p * 7 + k, Math.floor(own * 1e6)) - 0.5) * m, turn = (k: number, l: number): void => { y[k] = Math.atan2(b[l]! - b[k]!, a[k]! - a[l]!); }; a.fill(0); b.fill(0);
    if (n === 1) { b[0] = 0.02 + 0.1 * own; y[0] = own < 0.35 ? j(1, 0.8) : own < 0.7 ? 1.1 + j(1, 1) : 0.4; return 0.52; }
    if (thin) { for (let k = 0; k < n; k++) { a[k] = k * 0.66 + j(k, 0.12); b[k] = (k & 1) * 0.1 + j(k + 5, 0.06); } for (let k = 0; k < n; k++) { turn(k, k & 1 ? k - 1 : Math.min(n - 1, k + 1)); if (k && k === n - 1 && !(k & 1)) y[k] = 0.2; } return n * 0.66; }
    if (n === 2) { if (own < 0.6) { a[1] = 0.1 + j(1, 0.3); b[1] = 0.66 + j(2, 0.14); } else { a[1] = 0.6; b[1] = 0.34 + j(2, 0.2); } turn(0, 1); turn(1, 0); y[0] = y[0]! * (0.55 + 0.4 * own); y[1] = y[1]! * (0.7 + 0.3 * own); return own < 0.6 ? 0.72 : 1.1; }
    if (n === 3) { if (own < 0.5) { a[1] = 0.68 + j(1, 0.1); a[2] = 0.3 + j(2, 0.2); b[2] = 0.68 + j(3, 0.1); } else { a[1] = 0.12; b[1] = 0.68; a[2] = 0.72 + j(2, 0.1); b[2] = 0.28 + j(3, 0.16); } }
    else { a[1] = 0.72 + j(1, 0.12); a[2] = 0.08 + j(2, 0.16); b[2] = 0.74 + j(3, 0.1); a[3] = 0.84 + j(4, 0.1); b[3] = 0.7 + j(5, 0.12); }
    let ma = 0, mb = 0; for (let k = 0; k < n; k++) { ma += a[k]! / n; mb += b[k]! / n; } for (let k = 0; k < n; k++) y[k] = Math.atan2(mb - b[k]!, a[k]! - ma) + j(k + 9, 0.5); return 1.2;
  }
  /** Where group p finds room in the line from `from` metres on, in u and thin; false if the pavement ends first. */
  private room(g: Ground, p: number, from: number): number {
    const n = this.size[p]!, need = n === 1 ? 0.42 : n === 2 && this.own[p]! >= 0.6 ? 0.82 : 1.16, wide = this.form(p, false), slim = this.form(p, true);
    for (let u = from; u < SPAN - 2; u += STEP) { const here = this.deep(g, u * g.side); if (!here) continue; if (n === 1 || this.least(g, u - 0.2, u + wide) >= need) { if (n === 1 && this.least(g, u - 0.2, u + 0.4) < 0.42) continue; this.u[p] = u; this.thin[p] = 0; return u + wide; } if (this.least(g, u - 0.2, u + slim) >= 0.42) { this.u[p] = u; this.thin[p] = 1; return u + slim; } }
    return -1;
  }
  /** Does somebody outside, or at the door, stand where group p wants to line up? */
  private inWay(c: number, p: number): boolean { for (let q = 0; q < MAX; q++) { const s = this.what[q]!; if (q === p || (s !== G.Out && s !== G.Kerb && s !== G.Staff && (s !== G.Line || this.club[q] === c))) continue; for (let m = q * FEW; m < q * FEW + this.size[q]!; m++) if (this.does[m]) for (let o = p * FEW; o < p * FEW + this.size[p]!; o++) if (hypot(this.X[m]! - this.X[o]!, this.Z[m]! - this.Z[o]!) < 0.55) return true; } return false; }
  /** Is anybody too close to this place, a post of others, a group outside (`line`: or the line)? `but`: not counted. */
  private taken(c: number, x: number, z: number, but: number): boolean {
    const near = this.grounds[c]!.near; for (let i = 0; i < near.length; i += 2) if (hypot(near[i]! - x, near[i + 1]! - z) < 0.7) return true;
    for (let p = 0; p < MAX; p++) if (this.what[p] && p !== but && this.what[p] !== G.Enter) for (let m = p * FEW; m < p * FEW + this.size[p]!; m++) if (this.does[m] && hypot(this.X[m]! - x, this.Z[m]! - z) < 0.72) return true; return false;
  }
  /** Looks for a place outside for group p: a ring near the wall, or at the kerb. Writes u, v, spin and where each of them goes. */
  private settle(p: number, kerb: boolean): boolean {
    const c = this.club[p]!, g = this.grounds[c]!, R = this.rnd, n = this.size[p]!, F = this.folk, w = F.w, /** so far the line gets tonight, and so far out from the wall */ own = Math.max(this.tail(c) + 0.8, g.half + 1 + 0.4 * lineAt(g.seed, nightOf(this.ctx.date, this.ctx.hour), 24, g.open, g.close)), LINE = 1.75, rad = n === 1 ? 0 : (n === 2 ? 0.38 : n === 3 ? 0.5 : 0.62) * R.range(0.95, 1.25);
    for (let t = 0; t < 26; t++) {
      const away = g.half + 0.7 + rad + (R.next() ** 1.4) * (6 + t * 0.6), u = away * (R.next() < 0.62 ? -g.side : g.side), k = Math.round((u + SPAN) / STEP); if (k < 2 || k >= COLS - 2) continue; const K = g.kerb[k]!, most = g.depth[k]!, spin = R.next() * 6.283; let v = 0;
      if (kerb) { if (K > 8 || K < 3.4) continue; v = K - 0.5 - rad; } else if (u * g.side > 0 && u * g.side < own + rad) { v = LINE + rad + R.next() * 0.5; if (v + rad * 0.6 > most) continue; } else { if (most < 0.42 + rad * 0.4) continue; v = n === 1 ? 0.34 : Math.max(0.4 + rad * 0.8, Math.min(most - rad * 0.5, 0.45 + rad + R.next() * 1.2)); }
      let ok = true; for (let m = 0; m < n && ok; m++) {
        const q = spin + (m * 6.283) / n + (hash2(p * 5 + m, t) - 0.5) * 0.6, du = Math.cos(q) * rad, dv = Math.sin(q) * rad * (kerb ? 0.7 : 1), b = Math.max(0.36, v + dv), a = u + du; this.to(g, a, b); const x = this.px, z = this.pz, o = p * FEW + m;
        if (w.net.road.at(x, z) || w.net.road.at(x + g.nx * 0.3, z + g.nz * 0.3) || !w.stands(x, z, 0.26) || w.bump(x, z, 0.28) || (!kerb && b > this.deep(g, a) + 0.05) || this.taken(c, x, z, p) || (kerb ? this.blocks(c, g, a, K - 0.9 - PASSAGE, 9, p) : this.blocks(c, g, a, K - 0.9 - PASSAGE, b, p))) { ok = false; break; }
        this.X[o] = x; this.Z[o] = z; const lone = n > 2 && hash2(p + m * 3, t + 7) < 0.14, face = n === 1 ? Math.PI / 2 + (hash2(p, t) - 0.5) * 1.6 : Math.atan2(-dv, -du) + (hash2(p + m, t) - 0.5) * 0.6 + (lone ? 1.9 : 0), fu = Math.cos(face), fv = Math.sin(face); this.yaw[o] = Math.atan2(-(g.tx * fu + g.nx * fv), -(g.tz * fu + g.nz * fv));
      }
      if (ok) { this.u[p] = u; this.v[p] = v; this.spin[p] = spin; return true; }
    }
    return false;
  }
  /** Would somebody here and somebody on the other side of the pavement leave no way between them? At the kerb: is anybody further out than `v` near u; near the wall, at `b`: does anybody stand at the kerb there? */
  private blocks(c: number, g: Ground, u: number, v: number, b: number, but: number): boolean {
    if (b < v) return false; for (let p = 0; p < MAX; p++) { const s = this.what[p]!; if (p === but || this.club[p] !== c || (b < 9 ? s !== G.Kerb : s !== G.Out && s !== G.Line && s !== G.Staff)) continue; for (let m = p * FEW; m < p * FEW + this.size[p]!; m++) { if (!this.does[m]) continue; const dx = this.X[m]! - g.x, dz = this.Z[m]! - g.z; if (Math.abs(dx * g.tx + dz * g.tz - u) < 1.2 && (b < 9 || dx * g.nx + dz * g.nz > v)) return true; } } return false;
  }

  // ------------------------------------------------------------------------------------------------ groups

  private free(): number { for (let p = 0; p < MAX; p++) if (!this.what[p]) return p; return -1; }
  /** A group with nobody in it yet. */
  private group(c: number, what: number, n: number): number { const p = this.free(); if (p < 0) return -1; const R = this.rnd; this.club[p] = c; this.what[p] = what; this.size[p] = n; this.own[p] = R.next(); this.u[p] = this.v[p] = 0; this.thin[p] = 0; this.rest[p] = R.range(35, 150); this.stir[p] = R.range(2, 14); this.lag[p] = 0; for (let m = p * FEW; m < p * FEW + FEW; m++) { this.does[m] = M.None; this.hold[m] = this.age[m] = 0; } return p; }
  /** Friends come in twos and threes. */ private crew(): number { const r = this.rnd.next(); return r < 0.2 ? 1 : r < 0.62 ? 2 : r < 0.87 ? 3 : 4; }
  private pick(l: readonly number[]): number { return l[Math.floor(this.rnd.next() * l.length)]!; }
  /** What somebody of group p does while they stand; one of several always talks. */
  private mood(p: number, m: number): number { const s = this.what[p]!, n = this.size[p]!, cig = this.ctx.rain > 0.3; if (s === G.Staff) return ACT.Guard; const a = s === G.Kerb ? this.pick(RIDE) : n === 1 ? this.pick(s === G.Line ? ALONE : ONE) : !m ? (this.rnd.next() < 0.75 ? ACT.Talk : ACT.Laugh) : this.pick(s === G.Line ? IN_LINE : OUTSIDE); return a === ACT.Lean && Math.abs(this.v[p]! - 0.34) > 0.02 ? ACT.Phone : a === ACT.Smoke && cig ? ACT.Phone : a === ACT.Talk && n === 1 ? ACT.Wait : a; }
  /** Works out where the people of a group in line belong. */
  private range(p: number): void {
    const g = this.grounds[this.club[p]!]!, s = g.side; this.form(p, this.thin[p] === 1); for (let m = 0; m < this.size[p]!; m++) { const o = p * FEW + m, y = this.fy[m]!, du = -Math.cos(y) * s, dv = Math.sin(y); this.to(g, s * (this.u[p]! + this.fa[m]!), 0.42 + this.fb[m]!); this.X[o] = this.px; this.Z[o] = this.pz; this.yaw[o] = Math.atan2(-(g.tx * du + g.nx * dv), -(g.tz * du + g.nz * dv)); }
  }
  /** Puts everybody of group p where they belong at once. */
  private place(p: number): void { for (let m = 0; m < this.size[p]!; m++) { const o = p * FEW + m, i = this.folk.clubber(this.X[o]!, this.Z[o]!, this.yaw[o]!, this.what[p] === G.Staff ? WHO.Door : WHO.Night); if (i < 0) continue; this.id[o] = this.folk.id[i]!; this.at[o] = i; this.does[o] = M.Stand; this.act[o] = this.mood(p, m); this.folk.park(i, this.act[o]!); } }
  /** Sends everybody of group p to their places, one after the other. */
  private march(p: number, slow: number): void { for (let m = 0; m < this.size[p]!; m++) { const o = p * FEW + m; if (this.does[o] !== M.Stand && this.does[o] !== M.Go) continue; this.does[o] = M.Go; this.stage[o] = 0; this.hold[o] = m * slow * (0.5 + this.rnd.next()); this.age[o] = 0; } }
  /** They have had enough: everybody goes their own way, friends together as far as that is one. */
  private leave(p: number): void { for (let o = p * FEW; o < p * FEW + this.size[p]!; o++) { if (!this.does[o] || this.does[o]! >= M.In) continue; const i = this.folk.find(this.id[o]!, this.at[o]!); if (i >= 0) { this.folk.unpark(i); this.folk.release(i); } this.does[o] = M.None; } }
  private forget(p: number): void { const c = this.club[p]!, l = this.line[c]!; for (let k = 0; k < this.many[c]!; k++) if (l[k] === p) { l.copyWithin(k, k + 1, this.many[c]!); this.many[c] = this.many[c]! - 1; break; } this.what[p] = G.Free; this.club[p] = -1; }
  private clear(c: number): void { for (let p = 0; p < MAX; p++) if (this.club[p] === c && this.what[p]) { for (let o = p * FEW; o < p * FEW + this.size[p]!; o++) { const i = this.does[o] ? this.folk.find(this.id[o]!, this.at[o]!) : -1; if (i >= 0) this.folk.dismiss(i); this.does[o] = M.None; } this.what[p] = G.Free; this.club[p] = -1; } this.many[c] = 0; this.on[c] = 0; }

  // ------------------------------------------------------------------------------------------------ clubs

  /** How many should be outside each club, the nearest clubs first: there are only so many people. */
  private plan(): void {
    const c = this.ctx, F = this.folk, night = nightOf(c.date, c.hour), wet = 1 - 0.6 * c.rain, cold = clamp01((c.temp + 22) / 26) * (1 - 0.4 * c.snow); let left = F.cap * 0.32, sum = 0; const n = this.grounds.length;
    for (let k = 0; k < n; k++) { const g = this.grounds[k]!, d = hypot(g.x - c.x, g.z - c.z); this.wantL[k] = this.wantO[k] = 0; if (d > (this.on[k] ? GONE : REACH + 20)) continue; const h = c.hour, bad = wet * cold * (1 - 0.4 * c.storm); this.wantL[k] = lineAt(g.seed, night, h, g.open, g.close) * bad; this.wantO[k] = outsideAt(g.seed, night, h, g.open, g.close) * (h < 12 && h + 24 > g.close - 0.4 ? 0.4 + 0.6 * bad : bad * (1 - 0.35 * c.rain)); }
    for (let t = 0; t < n; t++) { let best = -1, bd = 1e9; for (let k = 0; k < n; k++) { const g = this.grounds[k]!, d = hypot(g.x - c.x, g.z - c.z), all = this.wantL[k]! + this.wantO[k]!; if (all > 0 && this.on[k]! < 2 && d < bd) { bd = d; best = k; } } if (best < 0) break; const all = this.wantL[best]! + this.wantO[best]!, q = Math.min(1, (left * 0.7) / all); this.wantL[best] = this.wantL[best]! * q; this.wantO[best] = this.wantO[best]! * q; left -= all * q; sum += all * q; this.on[best] = this.on[best]! + 2; }
    for (let k = 0; k < n; k++) if (this.on[k]! > 1) this.on[k] = this.on[k]! - 2; let real = 0; for (let k = 0; k < n; k++) real += this.nL[k]! + this.nO[k]!; F.outside = Math.max(sum, real);
  }
  private minded(g: Ground): boolean { const h = this.ctx.hour < 12 ? this.ctx.hour + 24 : this.ctx.hour; return h > g.open - 0.6 && h < g.close + 0.35; }
  private opened(g: Ground): boolean { const h = this.ctx.hour < 12 ? this.ctx.hour + 24 : this.ctx.hour; return h > g.open && h < g.close + 0.25; }
  /** Door staff: one beside the door, at bigger places another one where the line begins. */
  private staff(c: number): void {
    const g = this.grounds[c]!, F = this.folk, w = F.w, big = hash2(g.seed % 1000003, 5) < 0.6 ? 2 : 1; if (g.door < 0) return;
    for (let k = 0; k < big; k++) { let u = k ? g.side * (g.half + 0.1) : -g.side * (g.half + 0.32), x = 0, z = 0; const v = k ? 1.55 : 0.5, bad = (): boolean => { this.to(g, u, v); x = this.px; z = this.pz; return !w.stands(x, z, 0.24) || w.bump(x, z, 0.26) || w.net.road.at(x, z) || w.net.road.at(x + g.nx * 1.3, z + g.nz * 1.3); }; if (bad() && (k || ((u = -u), bad()))) continue; const p = this.group(c, G.Staff, 1); if (p < 0) return; const o = p * FEW, a = k ? 0.9 * g.side : 0.35 * g.side, fu = Math.sin(a), fv = Math.cos(a); this.X[o] = x; this.Z[o] = z; this.yaw[o] = Math.atan2(-(g.tx * fu + g.nx * fv), -(g.tz * fu + g.nz * fv)); this.place(p); }
  }
  /** Everybody at once: at the beginning, or where nobody is looking. */
  private fillOne(c: number): void {
    const g = this.grounds[c]!; this.on[c] = 1; this.next[c] = this.rnd.range(4, 16); this.come[c] = this.rnd.range(3, 14); this.join[c] = 2; if (this.minded(g)) this.staff(c); let n = 0;
    while (n + 0.5 < this.wantL[c]!) { const p = this.append(c, this.crew()); if (p < 0) break; this.range(p); this.place(p); n += this.size[p]!; } this.nL[c] = n; n = 0;
    for (let t = 0; t < 14 && n + 0.5 < this.wantO[c]!; t++) { const kerb = this.rnd.next() < 0.16, p = this.group(c, kerb ? G.Kerb : G.Out, kerb ? (this.rnd.next() < 0.5 ? 1 : 2) : this.crew()); if (p < 0) break; if (!this.settle(p, kerb)) { this.forget(p); continue; } this.rest[p] = this.rnd.range(6, 120); this.place(p); n += this.size[p]!; } this.nO[c] = n;
  }
  /** A new group at the end of the line, or -1 if there is no room for it. */
  private append(c: number, n: number): number {
    const l = this.line[c]!, k = this.many[c]!; if (k >= LONG) return -1; const p = this.group(c, G.Line, n); if (p < 0) return -1; const from = this.tail(c); if (this.room(this.grounds[c]!, p, from + this.gap(p)) < 0 || (!k && this.u[p]! > 9) || (this.range(p), this.inWay(c, p))) { this.what[p] = G.Free; this.club[p] = -1; return -1; } l[k] = p; this.many[c] = k + 1; return p;
  }
  /** What a group leaves free to those before it: some stand close, some dream. */ private gap(p: number): number { const q = this.own[p]!; return 0.12 + 0.95 * ((q * 7.3) % 1) ** 2.5; }
  private tail(c: number): number { const g = this.grounds[c]!, k = this.many[c]!; if (!k) return g.half + 0.62; const p = this.line[c]![k - 1]!; return this.u[p]! + this.form(p, this.thin[p] === 1); }
  /** The line moves up, those in front first; whoever is only a step behind stays where they are. */
  private moveUp(c: number, dt: number): void {
    const g = this.grounds[c]!, l = this.line[c]!; let end = g.half + 0.62;
    for (let k = 0; k < this.many[c]!; k++) {
      const p = l[k]!, u0 = this.u[p]!, thin = this.thin[p]!, to = this.room(g, p, end + this.gap(p)), u1 = this.u[p]!; if (to >= 0 && u0 - u1 > 0.4 + 0.5 * this.own[p]!) {
        if ((this.lag[p] = this.lag[p]! + dt) > 0.5 + 1.3 * ((this.own[p]! * 3.7) % 1)) { this.lag[p] = 0; this.range(p); this.march(p, 0.45); end = to; continue; } } else this.lag[p] = 0;
      this.u[p] = u0; this.thin[p] = thin; end = u0 + this.form(p, thin === 1);
    }
  }
  /** People inside the door who come out and go to where group p stands. */
  private emerge(p: number): void {
    const g = this.grounds[this.club[p]!]!, F = this.folk, E = this.entries; for (let m = 0; m < this.size[p]!; m++) { const o = p * FEW + m; E.inside(g.door); const i = F.clubber(E.X, E.Z, Math.atan2(-g.nx, -g.nz), WHO.Night); if (i < 0) continue; this.id[o] = F.id[i]!; this.at[o] = i; this.does[o] = M.Out; this.stage[o] = 9; this.hold[o] = m * 1.15 + this.rnd.next() * 0.3; this.age[o] = 0; this.act[o] = ACT.Idle; }
  }
  /** Group p goes through the door. */
  private enter(p: number): void { const c = this.club[p]!, l = this.line[c]!; for (let k = 0; k < this.many[c]!; k++) if (l[k] === p) { l.copyWithin(k, k + 1, this.many[c]!); this.many[c] = this.many[c]! - 1; break; } this.what[p] = G.Enter; this.rest[p] = 60; for (let m = 0; m < this.size[p]!; m++) { const o = p * FEW + m; if (!this.does[o]) continue; this.does[o] = M.Come; this.stage[o] = 9; this.hold[o] = m * 1.05 + this.rnd.next() * 0.3; this.age[o] = 0; } }

  /** What happens at club c, four times a second. */
  private run(c: number, dt: number): void {
    const g = this.grounds[c]!, R = this.rnd, open = this.opened(g) && this.entries.doors.open[g.door] !== this.entries.doors.close[g.door], F = this.folk, x = this.ctx; let nl = 0, no = 0, staff = 0, ring = -1;
    for (let p = 0; p < MAX; p++) { if (this.club[p] !== c) continue; let n = 0; for (let o = p * FEW; o < p * FEW + this.size[p]!; o++) if (this.does[o]) n++; if (!n) { this.forget(p); continue; } const s = this.what[p]!; if (s === G.Line) nl += n; else if (s === G.Out || s === G.Kerb) no += n; else if (s === G.Staff) staff++;
      if (s === G.Out || s === G.Kerb) { // they have finished the cigarette, the ride is there, it is late
        const over = no > this.wantO[c]! + 2; if ((this.rest[p] = this.rest[p]! - dt * (over ? 4 : 1)) < 0) { if (s === G.Out && open && !over && R.next() < 0.6 && g.close - (x.hour < 12 ? x.hour + 24 : x.hour) > 0.6) this.enter(p); else if (s === G.Out && this.size[p]! > 1 && R.next() < 0.6 && this.goodbye(p)) this.rest[p] = R.range(5, 16); else this.leave(p); } else ring = p; }
      if (s === G.Staff && !this.minded(g)) this.leave(p); if (s === G.Enter && (this.rest[p] = this.rest[p]! - dt) < 0) this.leave(p);
      if ((this.stir[p] = this.stir[p]! - dt) < 0) this.fidget(p);
    }
    this.nL[c] = nl; this.nO[c] = no; void ring; if (!staff && this.minded(g) && x.hidden(g.x, g.z, 30, REACH)) this.staff(c);
    // in: some of the line every quarter or half a minute, all the faster if it is longer than it should be
    const over = nl - this.wantL[c]!; if (open && this.many[c]! && (this.next[c] = this.next[c]! - dt * (over > 4 ? 3 : over < -6 ? 0.5 : 1)) < 0) { this.next[c] = R.range(11, 34); const p = this.line[c]![0]!; let still = true; for (let o = p * FEW; o < p * FEW + this.size[p]!; o++) if (this.does[o] === M.Go || this.hold[o]! > 0) still = false; if (still) this.enter(p); else this.next[c] = 1; }
    if (over > 7 && this.many[c]! && R.next() < dt * 0.25) this.leave(this.line[c]![this.many[c]! - 1]!); // it does not look as if one got in tonight
    // out: friends for a smoke, people on their way home; at the end everybody
    const lack = this.wantO[c]! - no; if (open && (this.come[c] = this.come[c]! - dt * (lack > 8 ? 5 : lack > 3 ? 2 : 1)) < 0) { this.come[c] = R.range(10, 26); const s = lack > 0.5, kerb = s && R.next() < 0.16, p = this.group(c, kerb ? G.Kerb : G.Out, kerb ? 1 : Math.min(3, this.crew())); if (p >= 0) { if (this.settle(p, kerb)) { if (!s) this.rest[p] = R.range(2, 6); this.emerge(p); } else this.forget(p); } }
    // and new ones join the line: friends who walk by, or unseen
    if (over < -1 && (this.join[c] = this.join[c]! - dt * Math.min(4, 1 - over * 0.12)) < 0) {
      this.join[c] = R.range(3, 9); const u = this.tail(c); this.to(g, g.side * Math.min(SPAN, u + 1), 1.2); const X = this.px, Z = this.pz;
      if (x.hidden(X, Z, 30, REACH)) { const p = this.append(c, this.crew()); if (p >= 0) { this.range(p); let ok = true; for (let m = 0; m < this.size[p]!; m++) if (F.crowded(this.X[p * FEW + m]!, this.Z[p * FEW + m]!, 0.5, F.n)) ok = false; if (ok) this.place(p); } return; }
      let n = F.friends(X, Z, 17, this.few); if (!n) { const i = F.claim(X, Z, 13, -0.2, false, true); if (i >= 0) { this.few[0] = i; n = 1; } } if (!n) return; const p = this.append(c, n); if (p < 0) { for (let k = 0; k < n; k++) F.release(this.few[k]!); return; }
      this.range(p); for (let m = 0; m < n; m++) { const o = p * FEW + m, i = this.few[m]!; this.id[o] = F.id[i]!; this.at[o] = i; this.does[o] = M.Go; this.stage[o] = 0; this.hold[o] = m * 0.25; this.age[o] = 0; this.act[o] = this.mood(p, m); }
    }
  }
  /** Somebody of group p does something else, or turns a little. */
  private fidget(p: number): void {
    this.stir[p] = this.rnd.range(4, 15) / Math.sqrt(this.size[p]!); const m = Math.floor(this.rnd.next() * this.size[p]!), o = p * FEW + m; if (this.does[o] !== M.Stand || this.what[p] === G.Staff) return; const i = this.folk.find(this.id[o]!, this.at[o]!); if (i < 0) return; if (this.act[o] !== ACT.Lean && this.rnd.next() < 0.7) { this.act[o] = this.mood(p, m); this.folk.park(i, this.act[o]!); } this.yaw[o] = wrap(this.yaw[o]! + clamp((this.rnd.next() - 0.5) * 0.7, -0.3, 0.3));
  }
  /** One of them goes home, and another one waves. */
  private goodbye(p: number): boolean {
    if (this.waves.length > 3) return false; const F = this.folk, a = p * FEW + this.size[p]! - 1, b = p * FEW; if (this.does[a] !== M.Stand || this.does[b] !== M.Stand) return false; const i = F.find(this.id[a]!, this.at[a]!), j = F.find(this.id[b]!, this.at[b]!); if (i < 0 || j < 0) return false;
    this.act[b] = ACT.Idle; F.park(j, ACT.Idle); this.waves.push({ id: this.id[b]!, at: [F.x[i]!, F.y[i]! + 1.5, F.z[i]!], to: this.id[a]!, t: WAVE + 0.8 }); F.unpark(i); F.release(i); this.does[a] = M.None; this.size[p] = this.size[p]! - 1; return true;
  }

  // ------------------------------------------------------------------------------------------------ frame

  /** After the clock was set or the camera has jumped, before the sidewalks are filled: how many there will be. */
  prepare(): void { this.what.fill(0); this.club.fill(-1); this.does.fill(0); this.many.fill(0); this.on.fill(0); this.nL.fill(0); this.nO.fill(0); this.waves.length = 0; this.plan(); }
  fill(): void { const c = this.ctx; if (c.y > 60) return; for (let k = 0; k < this.grounds.length; k++) { const g = this.grounds[k]!; if (hypot(g.x - c.x, g.z - c.z) < REACH + 20) this.fillOne(k); } }
  update(dt: number): void {
    const F = this.folk, E = this.entries, c = this.ctx; for (let k = this.waves.length - 1; k >= 0; k--) { const q = this.waves[k]!; if ((q.t -= dt) < 0) { this.waves.splice(k, 1); continue; } const i = F.find(q.to, 0); if (i >= 0) { q.at[0] = F.x[i]!; q.at[2] = F.z[i]!; } }
    if ((this.wait -= looking(dt)) < 0) {
      const step = 0.25; this.wait = step; this.plan(); for (let k = 0; k < this.grounds.length; k++) {
        const g = this.grounds[k]!, d = hypot(g.x - c.x, g.z - c.z); if (!this.on[k]) { if (d < REACH + 20 && d > 60 && c.hidden(g.x, g.z, 30, REACH)) this.fillOne(k); else if (d < REACH) { this.on[k] = 1; this.next[k] = 5; this.come[k] = 3; this.join[k] = 1; } continue; } if (d > GONE) { this.clear(k); continue; } if (still(dt)) continue; this.run(k, step); this.moveUp(k, step);
      }
    }
    for (let p = 0; p < MAX; p++) {
      if (!this.what[p]) continue; const g = this.grounds[this.club[p]!]!, d = g.door; for (let o = p * FEW, e = o + this.size[p]!; o < e; o++) {
        const st = this.does[o]!; if (!st) continue; const i = F.find(this.id[o]!, this.at[o]!); this.at[o] = i; if (i < 0) { this.does[o] = M.None; continue; }
        if (st === M.Stand) { const err = wrap(this.yaw[o]! - F.yaw[i]!); if (Math.abs(err) > 0.03) F.yaw[i] = wrap(F.yaw[i]! + clamp(err * 3, -1.7, 1.7) * dt); continue; }
        if (this.hold[o]! > 0) { this.hold[o] = this.hold[o]! - dt; continue; } this.age[o] = this.age[o]! + dt;
        if (st === M.Go) {
          if (!this.stage[o]) { this.stage[o] = 1; const l = hypot(this.X[o]! - F.x[i]!, this.Z[o]! - F.z[i]!); if (l < 0.12) { this.stand(o, i); continue; } F.unpark(i); F.send(i, this.X[o]!, this.Z[o]!, l < 2.6 ? PASS.Blind : 0, l < 2.6 ? 0.8 : Math.min(1.3, F.pace[i]!)); this.due[o] = 3 + l * 2.2; } else if (F.left(i) < 0.13 || (this.age[o]! > this.due[o]! && F.left(i) < 0.4)) this.stand(o, i); else if (this.age[o]! > this.due[o]!) { F.pass[i] = PASS.Blind; if (this.age[o]! > this.due[o]! + 9) { F.release(i); this.does[o] = M.None; } }
        } else if (st === M.Come) {
          if (this.stage[o] === 9) { this.stage[o] = 0; F.unpark(i); E.place(d, 0.95, false); F.send(i, E.X, E.Z, PASS.On | PASS.Blind, 1.05); this.due[o] = 3 + F.left(i) * 1.6; } else if (F.left(i) < 0.4 || this.age[o]! > this.due[o]!) { F.furl(i); E.start(F, i, d, false); this.does[o] = M.In; this.stage[o] = 0; this.age[o] = 0; }
        } else if (st === M.In) { if ((this.stage[o] = E.lead(F, i, d, false, this.stage[o]!, 0)) > 1 || this.age[o]! > 14) { F.dismiss(i); this.does[o] = M.None; } }
        else { if (this.stage[o] === 9) { this.stage[o] = 0; E.start(F, i, d, true); } else if ((this.stage[o] = E.lead(F, i, d, true, this.stage[o]!, 1.05)) > 1 || this.age[o]! > 14) { this.does[o] = M.Go; this.stage[o] = 0; this.age[o] = 0; this.act[o] = this.mood(p, o - p * FEW); } }
      }
    }
  }
  private stand(o: number, i: number): void { this.does[o] = M.Stand; this.folk.park(i, this.act[o]!); }
  /** For tests: people in line, outside and minding the door at each club just now. */
  count(c: number): [number, number, number] { const n: [number, number, number] = [0, 0, 0]; for (let p = 0; p < MAX; p++) if (this.club[p] === c) for (let o = p * FEW; o < p * FEW + this.size[p]!; o++) if (this.does[o]) { const s = this.what[p]!; n[s === G.Line ? 0 : s === G.Staff ? 2 : 1]++; } return n; }
}
