/** Places where people stay for a while: benches, stops, chatting circles on squares, photo spots, the hot-dog stand. */
import type { PatiosFile } from '../shared/patios-types.ts';
import { SCENE, type Fronts } from './fronts.ts';
import { kept, layGrounds, neighbours, type Ground } from './grounds.ts';
import type { Ctx } from './ctx.ts';
import { nightOf, nightOut } from '../shared/nightlife.ts';
import { Below, type Low } from './below.ts';
import type { Walk } from './walk.ts';
import { campus, PATH, PULL, SIDEWALK } from './walk.ts';
import { ACT } from './types.ts';
import { CHAIRS, SEATS } from '../models/landmarks/square-seats.ts';
import { PERCHES } from '../shared/bentway-ground.ts';
import { FLOOR, GAP, HALF } from '../shared/food-trucks.ts';
import { laySpare } from './spare.ts';
import { DOWNTOWN, downtown } from '../shared/sheets.ts';
import { clamp, csr, hash2, hypot } from './util.ts';

export const POST = { Bench: 0, Stop: 1, Chat: 2, Photo: 3, Alone: 4, Vendor: 5, Shelter: 6, /** in line at a door */ Queue: 7, /** door staff */ Door: 8, /** smoking, laughing, eating outside a bar */ Out: 9, /** after closing time */ Spill: 10, /** looking into a shop window or at a menu */ Window: 11, /** guest of a patio */ Patio: 12, /** walking between its tables */ Server: 13, /** outside for a smoke, back to the wall: at offices, hotels, where people live */ Smoke: 14, /** at work in a food truck, in line before it, eating beside it */ Cook: 15, Line: 16, Eat: 17, /** on a floor below the streets, see below.ts */ Below: 18 } as const;
/** Things worth a picture: x, z of the thing, from which distance, how many at the best hour. */
const SIGHTS: [number, number, number, number, number][] = downtown([[-612, 327, 45, 190, 26], [-35, -753, 45, 120, 16], [322, -958, 12, 60, 12], [-23, 178, 40, 75, 8], [330, 100, 25, 60, 5]]);

export class Posts {
  readonly n: number;
  readonly x: Float32Array; readonly z: Float32Array; readonly yaw: Float32Array; readonly kind: Uint8Array; readonly act: Uint8Array; readonly pull: Uint8Array;
  /** Chance of being taken at the best hour. */ readonly p: Float32Array;
  /** Posts of one group are taken together. */ readonly band: Int32Array;
  /** Walk edge next to it, to come from and leave by. */ readonly edge: Int32Array;
  /** Food truck it belongs to or -1, see shared/food-trucks.ts. */ readonly truck: Int16Array;
  /** Shop front it belongs to or -1, and how busy each front is by the hour (24 each). */ readonly own: Int16Array; readonly busy: Float32Array;
  /** SCENE of the place it belongs to, 0 = none; the patios of bars count as pubs, and so does whoever stands about at their doors. */ readonly scene: Uint8Array;
  readonly cellS: Int32Array; readonly cellL: Int32Array;
  /** Nobody sits or stands within r of this place any more (works.ts). */
  clear(x: number, z: number, r: number): void { for (let i = 0; i < this.n; i++) if (hypot(this.x[i]! - x, this.z[i]! - z) < r) this.p[i] = 0; }

  private readonly lost = new Map<number, number>();
  /** The chairs within r of this place are gone, or back again (a car ran into them, world/knocked.ts). */
  shut(x: number, z: number, r: number, gone: boolean): void { for (let i = 0; i < this.n; i++) if (hypot(this.x[i]! - x, this.z[i]! - z) < r) { const was = this.lost.get(i); if (gone && was === undefined) { this.lost.set(i, this.p[i]!); this.p[i] = 0; } else if (!gone && was !== undefined) { this.p[i] = was; this.lost.delete(i); } } }

  /** The pavement in front of every club, see nights.ts. */ readonly clubs: Ground[] = []; /** Is front f a bar or a club? */ private readonly bars: Uint8Array;

  /** Blankets and towels, see RUG in spare.ts. */ readonly rugs: Float32Array;
  /** Where each server walks to from their post and back. */ readonly round = new Map<number, [number, number]>();
  /** The garden chairs of Yonge–Dundas Square, which are put away in winter: first post and one after the last. */ readonly yard: [number, number] = [0, 0];
  /** Places on a floor below the streets. */ readonly low = new Map<number, Low>();

  constructor(w: Walk, seed: number, fronts?: Fronts, patios?: PatiosFile | null) {
    const s = w.s, X: number[] = [], Z: number[] = [], Y: number[] = [], K: number[] = [], A: number[] = [], U: number[] = [], P: number[] = [], B: number[] = [], O: number[] = [], T: number[] = [], M: number[] = []; let band = 1, trucks = 0;
    const put = (x: number, z: number, yaw: number, kind: number, act: number, pull: number, p: number, b: number) => { X.push(x); Z.push(z); Y.push(yaw); K.push(kind); A.push(act); U.push(pull); P.push(p); B.push(b); };
    const h = (i: number, k: number) => hash2(i, seed * 31 + k), free = (x: number, z: number, r = 0.34) => !w.net.road.at(x, z) && w.stands(x, z, 0.3) && !w.bump(x, z, r);
    s.furniture.forEach(([kind, x, z, yaw], i) => {
      const c = Math.cos(yaw), q = Math.sin(yaw), at = (lx: number, lz: number, turn: number, k: number, act: number, pull: number, p: number, b: number) => put(x + lx * c + lz * q, z - lx * q + lz * c, yaw + turn, k, act, pull, p, b);
      if (kind === 'bench') { const b = band++, two = h(i, 1) < 0.5; for (const m of [-1, 1]) at(m * 0.43, 0.02, 0, POST.Bench, ACT.Sit, campus(x, z) ? PULL.Campus : PULL.Leisure, campus(x, z) ? 0.62 : 0.34, two ? b : band++); }
      else if (kind === 'transit_shelter') { for (const [k, lx] of [-1.0, -0.25, 0.42].entries()) at(lx, 0.33, 0, POST.Shelter, ACT.Sit, PULL.Home, 0.26, band++ + k * 0); }
      else if (kind === 'food_truck') { // people who eat on their feet, a little apart; whoever works and buys there: stalls.ts
        const t = trucks++, kerb = -(HALF + GAP), one = (lx: number, lz: number, turn: number, k: number, act: number, p: number, b: number) => { T[X.length] = t; at(lx, lz, turn, k, act, PULL.Retail, p, b); }, look = (lx: number, lz: number, tx: number, tz: number) => Math.atan2(lx - tx, lz - tz);
        for (const [k, [mx, mz, m]] of ([[2.3, kerb - 1.35, 2], [1.1, kerb - 2.5, 3]] as const).entries()) { const b = band++, spin = h(i, 100 + k) * 6.28, l = Array.from({ length: m }, (_, j) => { const a = spin + (j * 6.283) / m; return [mx + Math.cos(a) * 0.46, mz + Math.sin(a) * 0.46] as const; }); if (l.every(([a, b]) => free(x + a * c + b * q, z - a * q + b * c, 0.25))) l.forEach(([a, d], j) => one(a, d, look(a, d, mx, mz), POST.Eat, j % 2 ? ACT.Talk : ACT.Drink, 0.7 - k * 0.2, b)); }
      }
    });
    // garden chairs and low benches of the big square, which belong to its model
    this.yard[0] = X.length; this.yard[1] = X.length + CHAIRS.length; // (they come first in the list)
    for (let i = 0, last = -1; i < SEATS.length; i++) { const [x, z, yaw, group] = SEATS[i]!; if (group !== last) band++; last = group; put(x, z, yaw, POST.Bench, ACT.Sit, PULL.Leisure, 0.42, band - 1); }
    // stops: a loose line along the kerb, more people at busy streets
    s.stops.forEach((q, i) => {
      if (q.kind === 'subway') return; const fx = -Math.sin(q.yaw), fz = -Math.cos(q.yaw), ax = -fz, az = fx, busy = q.kind === 'streetcar' ? 1 : 0.65;
      for (let k = 0, m = 0; k < 16 && m < 8; k++) { const u = (h(i, k) - 0.5) * 9, d = 0.35 + h(i, k + 40) * 1.7, x = q.x + ax * u - fx * d, z = q.z + az * u - fz * d; if (!free(x, z, 0.4) || X.some((_, j) => K[j] === POST.Stop && hypot(X[j]! - x, Z[j]! - z) < 0.75)) continue; m++; const r = h(i, k + 80); put(x, z, q.yaw + (h(i, k + 120) - 0.5) * 1.3, POST.Stop, r < 0.55 ? ACT.Wait : r < 0.85 ? ACT.Phone : ACT.Idle, i % 2 ? PULL.Home : PULL.Office, busy * (0.75 - 0.08 * m), band++); }
    });
    // people talking: on squares and where the sidewalk is wide enough to step aside
    for (let e = 0; e < w.nE; e++) {
      if (w.shut[e] || w.dens[e]! < 0.028 || w.len[e]! < 5 || (w.kind[e] !== PATH && w.kind[e] !== SIDEWALK)) continue; const square = w.kind[e] === PATH, r = h(e, 200), wide = w.hi[e]! - w.lo[e]!;
      const n = w.len[e]! * w.dens[e]! * (square ? 0.055 : 0.028); if (r > n) continue;
      const a = w.A[e]!, t = 0.2 + 0.6 * h(e, 201), side = square ? (h(e, 202) < 0.5 ? 1 : -1) : -w.kerb[e]! || 1, off = (side > 0 ? w.hi[e]! : w.lo[e]!) - side * 0.12, x = w.X[a]! + w.ux[e]! * w.len[e]! * t - w.uz[e]! * off, z = w.Z[a]! + w.uz[e]! * w.len[e]! * t + w.ux[e]! * off;
      if (wide < 1.7) continue; const m = h(e, 203) < 0.55 ? 2 : h(e, 204) < 0.65 ? 3 : 1, spin = h(e, 205) * 6.28, rad = m === 2 ? 0.44 : 0.56, b = band++;
      if (m === 1) { if (free(x, z)) put(x, z, Math.atan2(side * w.uz[e]!, -side * w.ux[e]!) + (h(e, 206) - 0.5) * 1.4, POST.Alone, h(e, 207) < 0.65 ? ACT.Phone : ACT.Idle, w.pull[e]!, 0.8, b); continue; }
      const spots: [number, number, number][] = []; for (let k = 0; k < m; k++) { const g = spin + (k * 6.283) / m + (h(e, 210 + k) - 0.5) * 0.25, px = x + Math.cos(g) * rad, pz = z + Math.sin(g) * rad; spots.push([px, pz, Math.atan2(Math.cos(g), Math.sin(g)) + (h(e, 215 + k) - 0.5) * 0.3]); }
      if (spots.every(([px, pz]) => free(px, pz))) for (const [px, pz, yaw] of spots) put(px, pz, yaw, POST.Chat, ACT.Talk, w.pull[e]!, 0.85, b);
    }
    // out for a smoke, close to the wall, alone or with a colleague
    for (let e = 0; e < w.nE; e++) {
      if (w.shut[e] || w.kind[e] !== SIDEWALK || !w.kerb[e] || w.len[e]! < 6 || w.hi[e]! - w.lo[e]! < 1.5) continue; const p = w.pull[e]!; if (h(e, 230) > w.len[e]! * (p === PULL.Office ? 0.006 : p === PULL.Night ? 0.005 : p === PULL.Leisure ? 0.0015 : 0.0035)) continue;
      const a = w.A[e]!, side = -w.kerb[e]!, t = 0.12 + 0.76 * h(e, 231), at = (along: number, back: number): [number, number] => { const s = w.len[e]! * t + along, off = (side > 0 ? w.hi[e]! : w.lo[e]!) - side * back; return [w.X[a]! + w.ux[e]! * s - w.uz[e]! * off, w.Z[a]! + w.uz[e]! * s + w.ux[e]! * off]; }, out = Math.atan2(-side * w.uz[e]!, side * w.ux[e]!), [x, z] = at(0, 0.06), two = h(e, 232) < 0.45, b = band++;
      if (!free(x, z)) continue; put(x, z, out + (h(e, 233) - 0.5) * 1.1 + (two ? -side * 0.6 : 0), POST.Smoke, ACT.Smoke, p, 0.62, b); if (!two) continue; const [x2, z2] = at(0.72, 0.22); if (free(x2, z2)) put(x2, z2, Math.atan2(x2 - x, z2 - z) + (h(e, 234) - 0.5) * 0.4, POST.Smoke, h(e, 235) < 0.4 ? ACT.Smoke : h(e, 235) < 0.75 ? ACT.Talk : ACT.Drink, p, 0.62, b);
    }
    // cameras out: walkable ground with the sight in front
    SIGHTS.forEach(([tx, tz, near, far, want], q) => {
      const list: number[] = []; for (let e = 0; e < w.nE; e++) { if (w.kind[e] === 1 || w.shut[e]) continue; const a = w.A[e]!, d = hypot(w.X[a]! - tx, w.Z[a]! - tz); if (d > near && d < far) list.push(e); }
      for (let k = 0; k < want * 4 && list.length; k++) { const e = list[Math.floor(h(q, 300 + k) * list.length)]!, a = w.A[e]!, t = h(q, 500 + k), off = w.lo[e]! + (w.hi[e]! - w.lo[e]!) * (0.1 + 0.8 * h(q, 700 + k)), x = w.X[a]! + w.ux[e]! * w.len[e]! * t - w.uz[e]! * off, z = w.Z[a]! + w.uz[e]! * w.len[e]! * t + w.ux[e]! * off; if (free(x, z, 0.5)) put(x, z, Math.atan2(x - tx, z - tz) + (h(q, 900 + k) - 0.5) * 0.24, POST.Photo, ACT.Phone, PULL.Leisure, 0.25, band++); }
    });

    if (patios) {
      const groups = new Map<number, number>();
      const bars = patios.places.filter((p) => { let best = 60, bar = false; for (const q of fronts?.named.get(p.name) ?? []) { const d = hypot(q.x - p.x, q.z - p.z); if (d < best) { best = d; bar = q.bar; } } return bar; }), whose = patios.places.flatMap((p) => Array.from({ length: p.seats }, () => bars.includes(p))); // (the chairs are listed place by place)
      for (const [i, q] of patios.seats.entries()) { if (whose[i]) M[X.length] = SCENE.Pub; let g = groups.get(q.band); if (g === undefined) groups.set(q.band, (g = band++)); put(q.x, q.z, q.yaw, q.kind === 2 ? POST.Server : POST.Patio, q.kind === 2 ? ACT.Idle : q.kind === 1 ? ACT.Stool : ACT.Table, PULL.Late, 1, g); }
      for (const [x0, z0, x1, z1] of patios.servers as [number, number, number, number][]) { if (bars.some((p) => hypot(p.x - x0, p.z - z0) < 12)) M[X.length] = SCENE.Pub; this.round.set(X.length, [x1, z1]); put(x0, z0, 0, POST.Server, ACT.Idle, PULL.Late, 1, band++); }
    }
    if (DOWNTOWN) Below.places((x, z, yaw, act, p, b, low) => { this.low.set(X.length, low); put(x, z, yaw, POST.Below, act, PULL.Leisure, p, -1 - b); });
    if (fronts) { this.clubs = layGrounds(w, fronts, seed); for (let i = 0; i < X.length; i++) if ((K[i] === POST.Chat || K[i] === POST.Alone || K[i] === POST.Smoke) && kept(this.clubs, X[i]!, Z[i]!)) P[i] = 0; }
    this.bars = fronts ? Uint8Array.from(fronts.scene, (q) => (q <= SCENE.Cocktail ? 1 : 0)) : new Uint8Array(0);
    if (fronts) this.outside(w, fronts, seed, (x, z, yaw, kind, act, p, b, f) => { O[X.length] = f; M[X.length] = fronts.scene[f]!; put(x, z, yaw, kind, act, PULL.Late, p, b); }, () => band++, X, Z);
    this.rugs = laySpare(w, seed, SIGHTS, (...a) => { put(...a); return X.length - 1; }, () => band++);
    if (DOWNTOWN) for (const [x, z, yaw, bench] of PERCHES) put(x, z, yaw, POST.Bench, ACT.Sit, PULL.Leisure, 0.5, band + bench); // The Bentway; last, so that everybody else in town stays where they were
    if (DOWNTOWN) Below.market((x, z, yaw, act, p, b, low) => { this.low.set(X.length, low); put(x, z, yaw, POST.Below, act, PULL.Leisure, p, -1 - b); }); // STACKT, last for the same reason
    this.own = Int16Array.from({ length: X.length }, (_, i) => O[i] ?? -1); this.busy = fronts?.busy ?? new Float32Array(0); this.scene = Uint8Array.from({ length: X.length }, (_, i) => M[i] ?? 0);
    if (fronts) for (let i = 0; i < X.length; i++) if (!this.scene[i] && (K[i] === POST.Chat || K[i] === POST.Alone || K[i] === POST.Smoke)) for (let f = 0; f < fronts.n; f++) if (fronts.scene[f]! <= SCENE.Cocktail && hypot(fronts.x[f]! - X[i]!, fronts.z[f]! - Z[i]!) < 10) { this.scene[i] = fronts.scene[f]!; break; } // whoever stands about at the door of a bar belongs to it
    this.n = X.length; this.x = Float32Array.from(X); this.z = Float32Array.from(Z); this.yaw = Float32Array.from(Y); this.kind = Uint8Array.from(K); this.act = Uint8Array.from(A); this.truck = Int16Array.from({ length: X.length }, (_, i) => T[i] ?? -1); this.pull = Uint8Array.from(U); this.p = Float32Array.from(P); this.band = Int32Array.from(B); this.edge = new Int32Array(this.n).fill(-1);
    neighbours(this.clubs, X, Z, P);
    // cells, and the nearest path
    const near: number[][] = Array.from({ length: w.cn * w.cm }, () => []), mine: number[][] = Array.from({ length: w.cn * w.cm }, () => []);
    for (let e = 0; e < w.nE; e++) if (w.kind[e] !== 1 && !w.shut[e]) { const a = w.A[e]!, b = w.B[e]!, p = w.cellOf(w.X[a]!, w.Z[a]!), q = w.cellOf(w.X[b]!, w.Z[b]!); near[p]!.push(e); if (q !== p) near[q]!.push(e); }
    for (let i = 0; i < this.n; i++) {
      const x = X[i]!, z = Z[i]!, c = w.cellOf(x, z); mine[c]!.push(i); let best = 14;
      for (const c2 of [c, c - 1, c + 1, c - w.cn, c + w.cn, c - w.cn - 1, c - w.cn + 1, c + w.cn - 1, c + w.cn + 1]) for (const e of near[c2] ?? []) { const a = w.A[e]!, s0 = clamp((x - w.X[a]!) * w.ux[e]! + (z - w.Z[a]!) * w.uz[e]!, 0, w.len[e]!), d = hypot(w.X[a]! + w.ux[e]! * s0 - x, w.Z[a]! + w.uz[e]! * s0 - z); if (d < best) { best = d; this.edge[i] = e; } }
    }
    const c = csr(mine); this.cellS = c.start; this.cellL = c.list;
  }

  /** Bars have their evenings too: how many are outside front f tonight, against an ordinary weekend. */
  evening(f: number, c: Ctx): number { if (c.date < 0 || !this.bars[f] || (c.hour >= 5 && c.hour < 18)) return 1; const night = nightOf(c.date, c.hour), t = c.hour < 5 ? 1 : clamp((c.hour - 18) / 2, 0, 1); return 1 + t * ((0.4 + 0.6 * nightOut(night)) * (0.55 + 0.75 * hash2(f * 31 + 7, night)) - 1); }

  /** What goes on at the doors of bars, clubs, theatres, cafés and shops. */
  private outside(w: Walk, F: Fronts, seed: number, put: (x: number, z: number, yaw: number, kind: number, act: number, p: number, band: number, front: number) => void, band: () => number, X: number[], Z: number[]): void {
    // nobody on somebody else's feet
    const grid = new Map<number, number[]>(), key = (x: number, z: number) => Math.floor(x) * 8192 + Math.floor(z), note = (i: number) => { const k = key(X[i]!, Z[i]!), l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); }; for (let i = 0; i < X.length; i++) note(i);
    const tables = w.s.furniture.filter((q) => q[0] === 'patio_set'), seated = new Map<number, [number, number][]>(); for (const [, x, z] of tables) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = key(x + i, z + j), l = seated.get(k); if (l) l.push([x, z]); else seated.set(k, [[x, z]]); } // (nor between the chairs of a patio)
    const alone = (x: number, z: number) => { if (kept(this.clubs, x, z) || seated.get(key(x, z))?.some(([a, b]) => hypot(a - x, b - z) < 0.95)) return false; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of grid.get(key(x + i, z + j)) ?? []) if (hypot(X[k]! - x, Z[k]! - z) < 0.44) return false; return true; };
    for (let f = 0; f < F.n; f++) {
      const scene = F.scene[f]!, h = (k: number) => hash2(F.seed[f]! % 1000003, seed * 17 + k), nx = F.nx[f]!, nz = F.nz[f]!, tx = F.tx[f]!, tz = F.tz[f]!, at = (u: number, v: number): [number, number] => [F.x[f]! + tx * u + nx * v, F.z[f]! + tz * u + nz * v];
      // free: pavement, nothing in the way, and still room for others to pass. (Close to the wall the map of the walls is too coarse, so it is asked half a metre further out.)
      const free = (u: number, v: number, pass = 1.25): boolean => { const [x, z] = at(u, v), [a, b] = at(u, v + 0.5), [c, d] = at(u, v + pass); return w.stands(x, z, 0.26) && !w.net.road.at(x, z) && !w.net.road.at(a, b) && !w.noGo.at(a, b) && !w.net.road.at(c, d) && !w.noGo.at(c, d) && !w.bump(x, z, 0.3) && alone(x, z); };
      const street = Math.atan2(-nx, -nz), along = (s: number) => Math.atan2(-tx * s, -tz * s), add = (u: number, v: number, yaw: number, kind: number, act: number, p: number, b: number) => { const [x, z] = at(u, v), i = X.length; put(x, z, yaw, kind, act, p, b, f); note(i); };
      if (scene === SCENE.Club || !free(0, 0.9, 1.4)) continue; // (clubs: nights.ts)
      /** A line along the front, `two` abreast; the ones at the back come and go. */
      const line = (long: number, two: boolean, p: number, room: number): number => {
        const fit = (s: number) => { let n = 0; while (n < long && free(s * (1.25 + n * 0.8), 0.45, two ? 2.1 : 1.3)) n++; return n; }; let a = fit(1), b = fit(-1); if (two && Math.max(a, b) < 4) { two = false; a = fit(1); b = fit(-1); } // in single file where the pavement is narrow
        const s = a === b ? (h(1) < 0.5 ? 1 : -1) : a > b ? 1 : -1, n = Math.max(a, b), g = band(); if (n < 2) return -s;
        for (let k = 0; k < n; k++) for (let j = 0; j < (two ? 2 : 1); j++) {
          const q = 20 + k * 2 + j, u = s * (1.25 + k * 0.8 + (h(q) - 0.5) * 0.22), v = 0.42 + j * 0.62 + h(q + 60) * 0.12; if (!free(u, v, room)) continue; const chat = two && h(200 + k) < 0.45;
          add(u, v, chat ? (j ? Math.atan2(nx, nz) : street) + (h(q + 90) - 0.5) * 0.7 : along(-s) + (h(q + 90) - 0.5) * 0.6, POST.Queue, chat ? (h(q + 120) < 0.3 ? ACT.Laugh : ACT.Talk) : h(q + 120) < 0.28 ? ACT.Phone : ACT.Queue, p * (1.12 - (0.95 * k) / Math.max(5, n)), g);
        } return -s;
      };
      /** People in a ring, `u` along the front from the door. */
      const ring = (u: number, v: number, m: number, kind: number, acts: number[], p: number, q: number): void => {
        const spin = h(q) * 6.28, rad = m === 2 ? 0.44 : m === 3 ? 0.56 : 0.68, l: [number, number, number][] = [];
        for (let k = 0; k < m; k++) { const g = spin + (k * 6.283) / m + (h(q + 1 + k) - 0.5) * 0.3, a = u + Math.cos(g) * rad, b = Math.max(0.4, v + Math.sin(g) * rad), dx = -(Math.cos(g) * tx + Math.sin(g) * nx), dz = -(Math.cos(g) * tz + Math.sin(g) * nz); if (!free(a, b, 1.1)) return; l.push([a, b, Math.atan2(-dx, -dz) + (h(q + 6 + k) - 0.5) * 0.35]); }
        const b = band(); l.forEach(([a, c, yaw], k) => add(a, c, yaw, kind, acts[k % acts.length]!, p, b));
      };
      const { Smoke, Lean, Drink, Laugh, Talk, Phone, Idle } = ACT, smokers = [Smoke, Talk, Laugh, Smoke];
      if (scene === SCENE.Pub || scene === SCENE.Cocktail) {
        const s = h(3) < 0.5 ? 1 : -1; let side = s; if (scene === SCENE.Cocktail && h(4) < 0.55) side = line(5, true, 0.75, 1.2);
        ring(side * 1.75, 1.0, h(5) < 0.5 ? 2 : 3, POST.Out, smokers, 0.55, 300); if (h(6) < 0.45) ring(-side * 2.4, 1.05, h(7) < 0.6 ? 2 : 4, POST.Out, [Laugh, Talk, Phone, Talk], 0.4, 320); if (h(8) < 0.5 && free(side * 3.3, 0.38)) { const back = h(10) < 0.5; add(side * 3.3, back ? 0.3 : 0.38, street + (back ? 0 : (h(9) - 0.5) * 0.4), POST.Out, back ? Lean : Phone, 0.4, band()); } // (whoever leans has the wall 30 cm behind them)
      } else if (scene === SCENE.Late) { const s = h(3) < 0.5 ? 1 : -1; ring(s * 1.7, 1.0, h(5) < 0.55 ? 2 : 3, POST.Out, [Talk, Drink, Laugh], 0.42, 300); if (h(4) < 0.4) line(4, false, 0.5, 1.2); }
      else if (scene === SCENE.Theatre) { const s = line(9, true, 1, 1.2); for (let k = 0; k < 4; k++) ring((k % 2 ? 1 : s) * (2.4 + k * 1.7), 2.2 + (k % 2) * 1.1, 2 + (k % 3), POST.Out, [Talk, Phone, Laugh, Talk], 0.8, 300 + k * 20); }
      else if (scene === SCENE.Dinner) { if (h(4) < 0.5) { const u = (h(5) < 0.5 ? 1 : -1) * 1.15; if (free(u, 0.62) && free(u + 0.62, 0.66)) { const b = band(); add(u, 0.62, Math.atan2(nx, nz) + 0.2, POST.Window, Idle, 0.32, b); add(u + 0.62, 0.68, Math.atan2(nx, nz) - 0.25, POST.Window, Talk, 0.32, b); } } }
      else if (scene === SCENE.Cafe) { if (h(4) < 0.3) line(4, false, 0.55, 1.2); else if (h(4) < 0.6) ring((h(5) < 0.5 ? 1 : -1) * 1.9, 0.95, 2, POST.Out, [Drink, Talk], 0.3, 300); }
      else if (scene === SCENE.Window && h(4) < 0.5) { const wide = Math.max(F.back[f]!, F.ahead[f]!), u = (F.ahead[f]! >= F.back[f]! ? 1 : -1) * Math.min(wide * 0.6, 2.6); if (wide > 1.6 && free(u, 0.8)) { const b = band(); add(u, 0.8, Math.atan2(nx, nz) + (h(6) - 0.5) * 0.4, POST.Window, h(7) < 0.75 ? Idle : Phone, 0.3, b); if (h(8) < 0.4 && free(u + 0.62, 0.85)) add(u + 0.62, 0.85, Math.atan2(nx, nz) + 0.35, POST.Window, Talk, 0.3, b); } }
    }
  }
}
