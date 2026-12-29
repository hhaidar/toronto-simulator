/**
 * Travellers on the platforms of Union Station, up on the viaduct behind the hall. They wait alone or in twos and threes beside the places where the doors of the trains come to stand (trains.ts), step
 * back while a train rolls in, turn their heads to it and gather beside the doors once it stands; now and then somebody walks on along the platform. As many as there are trains at that hour: a throng at
 * rush hour, hardly anybody at night. Nobody boards or gets off, and nobody comes or goes where the camera can see it: from above the roofs hide them, from the street the viaduct and the station do.
 * They stand on the platform south of each track, where one sees them before the train from the lake side; only the southernmost has none there. Measures: models/landmarks/union-platforms.ts, union-shed.ts, union-station.ts.
 */
import type { Ctx } from './ctx.ts';
import { at24 } from './demand.ts';
import { KERB_Y, PASS, PS, type Peds } from './peds.ts';
import { adult, purpose } from './purpose.ts';
import { TIMES } from './rail-lines.ts';
import type { Trains } from './trains.ts';
import { ACT, DIMS, VT } from './types.ts';
import { Rand, clamp, hypot, looking, still } from './util.ts';
import { PULL } from './walk.ts';

/** The station's own frame, as in greathall.ts. */
const OX = -23.9, OZ = 203.5, YAW = -0.0085, C = Math.cos(YAW), D = Math.sin(YAW);
/** Height of the platforms, from the middle of a track to their edge, and the part of them that has people: between York Street and Bay Street, for whoever walks down there would step aside for them. */
const TOP = 5.84, EDGE = 1.71, X0 = -150, X1 = 97, Z0 = 250, Z1 = 314;
/** Platforms: their middle at x = -27, and their width where they are narrowest. */
const PLATFORMS: readonly (readonly [number, number])[] = [[252.54, 5.05], [260.33, 3.56], [268.09, 4.98], [275.87, 3.66], [283.4, 4.38], [291.26, 4.37], [299.56, 5.28], [308.31, 5.21]];
/** Beside a door: metres along the platform from its middle, and from the edge; where the first of them waits until a train has stopped. */
const SPOTS = [[1.35, 1.2], [2.2, 1.3], [1.8, 1.85]] as const, BACK = [0.8, 1.75] as const, /** nearer to an edge nobody comes */ RIM = 1;
/** What stands on them, in the frame of the station: rows along the tracks; in these the columns of the two halves of the shed, and pairs of leaning beams under the glass roof. x, z, and how far away one stays. */
const ROWS = [49, 64.6, 79.9, 96.1, 104.9], HALVES = [[-179, -41.6], [31.4, 176]] as const;
const POSTS: readonly (readonly [number, number, number])[] = ROWS.flatMap((z) => [...HALVES.flatMap(([a, b]) => { const m = Math.round((b - a) / 17); return Array.from({ length: m + 1 }, (_, i) => [a + 0.6 + ((b - a - 1.2) * i) / m, z, 0.5] as const); }), ...[-33, -14.4, 4.1, 22.6].map((x) => [x, z, 1.15] as const)]);
/** People at once and their share of all there can be; how near the camera has to be for them to come, and from where on they go; seen from further away than FAR nobody notices them. */
const MAX = 54, SHARE = 0.085, NEAR = 230, AWAY = 260, FAR = 205;
/** Trains per hour when most of them run. */ const PEAK = 21.5;
const S = { Free: 0, Stay: 1, /** a step back or nearer */ Step: 2, /** across to the free half of the platform, along it, and over to another door */ Out: 3, Along: 4, In: 5 } as const;
const RAIL = { None: 0, Coming: 1, Stands: 2 } as const;

interface Track { route: number; /** its middle at every metre from X0 - 3 on */ z: Float32Array; /** width of its platform, which lies south (1) or north (-1) of it; does another track have people there too? */ wide: number; side: number; shared: boolean; /** RAIL, whether a train is on its way at all, where its front is, how many have left */ state: number; due: boolean; front: number; left: number; /** first of its doors, and how many */ from: number; doors: number }

export class Platforms {
  readonly tracks: Track[] = []; /** Doors: x of the middle; each has a place on both sides, `spot` = 2 * door + side. */ private readonly doors: number[] = []; private readonly taken: Uint8Array; /** Places where something stands in the way. */ private readonly shut: Uint8Array;
  /** S; who, where in the list they were last; the place, which of the SPOTS there, and how many came together. */ readonly step = new Uint8Array(MAX); readonly man = new Uint32Array(MAX); readonly at = new Int32Array(MAX);
  readonly spot = new Int16Array(MAX); readonly role = new Uint8Array(MAX); private readonly size = new Uint8Array(MAX); /** Stands back from the edge; trains that had left the track when they came; seconds until something else, and on the way. */ private readonly shy = new Uint8Array(MAX); private readonly came = new Uint16Array(MAX); private readonly rest = new Float32Array(MAX); private readonly age = new Float32Array(MAX);
  private readonly rnd: Rand; private wait = 0; private X = 0; private Z = 0;

  constructor(readonly folk: Peds, readonly ctx: Ctx, readonly trains: Trains, seed: number) {
    this.rnd = new Rand(seed ^ 0x3c17); const L = DIMS[VT.Loco]!.length, K = DIMS[VT.Coach]!.length, GAP = 0.55, n = X1 - X0 + 7;
    trains.routes.forEach((r, route) => {
      const h = r.holds.find((q) => q.kind === 'union'); if (!h) return; const s = Math.min(r.n - 1, Math.round(h.s)), west = r.x[s]! < r.x[Math.max(0, s - 20)]!, z = new Float32Array(n).fill(NaN);
      for (let i = 0; i < r.n; i++) { const k = Math.round(r.x[i]! - X0 + 3); if (k >= 0 && k < n) z[k] = r.z[i]!; } for (let k = 1; k < n; k++) if (Number.isNaN(z[k]!)) z[k] = z[k - 1]!; const m = z[-27 - X0 + 3]!, at = (e: number) => PLATFORMS.find(([mid, w]) => Math.abs(m + e * (EDGE + w / 2) - mid) < 0.5), south = at(1), p = south ?? at(-1), side = south ? 1 : -1; if (!p || Number.isNaN(z[0]!) || this.tracks.some((t) => Math.abs(t.z[0]! - z[0]!) < 1)) return;
      // eastbound the locomotive is in front, westbound the coach with the cab
      const from = this.doors.length; for (let k = 0; k < 10; k++) for (const e of [-5.4, 5.4]) { const back = (west ? 0 : L + GAP) + k * (K + GAP) + K / 2 + e, x = r.x[s]! + (west ? back : -back); if (x > X0 + 4 && x < X1 - 4) this.doors.push(x); }
      const twin = this.tracks.find((t) => t.wide === p[1]); if (twin) twin.shared = true; this.tracks.push({ route, z, wide: p[1], side, shared: !!twin, due: false, state: RAIL.None, front: 0, left: 0, from, doors: this.doors.length - from });
    });
    this.taken = new Uint8Array(this.doors.length * 2); this.shut = this.taken.map((_, spot) => ([[0, false], [1, false], [2, false], [0, true]] as const).some(([role, back]) => { this.stand(spot, role, back); return this.post(this.X, this.Z) !== null; }) ? 1 : 0);
  }

  // ------------------------------------------------------------------------------------------------ where

  private track(spot: number): Track { const d = spot >> 1; return this.tracks.find((t) => d >= t.from && d < t.from + t.doors)!; }
  /** Edge of the platform beside a track. */ private edge(t: Track, x: number): number { const f = clamp(x - X0 + 3, 0, t.z.length - 1.001), i = Math.floor(f); return t.z[i]! + (t.z[i + 1]! - t.z[i]!) * (f - i) + t.side * EDGE; }
  /** So far from that edge. */ private inside(t: Track, x: number, by: number): number { return this.edge(t, x) + t.side * by; }
  /** Where somebody stands: beside the door, or a step away from it. */
  private stand(spot: number, role: number, back: boolean): void { const t = this.track(spot), [a, b] = back ? BACK : SPOTS[role]!, x = this.doors[spot >> 1]! + (spot & 1 ? a : -a); this.X = x; this.Z = this.inside(t, x, b); }
  /** The column or beam that is too close to X, Z, if any. */
  private post(X: number, Z: number): readonly [number, number, number] | null { const px = X - OX, pz = Z - OZ, x = px * C - pz * D, z = px * D + pz * C; for (const p of POSTS) if (Math.abs(p[1] - z) < p[2] && hypot(p[0] - x, p[1] - z) < p[2]) return p; return null; }
  /** Metres on the ground from the camera to the platforms. */
  private far(): number { const c = this.ctx; return hypot(Math.max(0, X0 - c.x, c.x - X1), Math.max(0, Z0 - c.z, c.z - Z1)); }
  /** Can they be seen from about here at all? Not from the street before the station, nor from under the tracks. */
  private open(): boolean { const c = this.ctx; return this.far() < NEAR && c.y < 130 && (c.y > 4 || c.z > 336); }
  /** Does a roof lie between the camera and somebody at X, Z? `y` = its height, the rest = its corners in the frame of the station. */
  private under(X: number, Z: number, y: number, x0: number, z0: number, x1: number, z1: number): boolean {
    const c = this.ctx; if (c.y < y + 0.5) return false;
    for (const foot of [TOP, TOP + 1.9]) { const t = (y - foot) / (c.y - foot), px = X + (c.x - X) * t - OX, pz = Z + (c.z - Z) * t - OZ, x = px * C - pz * D, z = px * D + pz * C; if (x < x0 + 0.5 || x > x1 - 0.5 || z < z0 + 0.5 || z > z1 - 0.5) return false; } return true;
  }
  /** May somebody appear or vanish at X, Z? (Ctx.hidden knows the space of the streets, not what lies above it.) */
  unseen(X: number, Z: number): boolean {
    const c = this.ctx, dx = X - c.x, dz = Z - c.z, d = hypot(dx, dz), h = c.y - TOP; if (hypot(d, h) > FAR) return true; if (d > 30 && d > 1.2 * h && dx * c.fx + dz * c.fz < 0.42 * d) return true;
    if (this.under(X, Z, 18.4, -42.4, 27.4, 32, 127) || HALVES.some(([a, b]) => this.under(X, Z, 11.45, a, 30.4, b, 125.4))) return true;
    const head = TOP + 1.9, at = (z: number): number => c.y + ((head - c.y) * (z - c.z)) / (Z - c.z); // height of the look at the head where it passes z
    if (c.y < 5.2) return c.z > 240 && c.z < 328 ? Math.abs(c.x) < 160 : c.z >= 328 ? at(328) < 5.3 : at(240) < 5.3; // the viaduct
    const z = OZ + 16, x = c.x + ((X - c.x) * (z - c.z)) / (Z - c.z); return c.z < OZ - 10 && at(z) < 15 && Math.abs(x - OX) < 85; // the station itself
  }

  // ------------------------------------------------------------------------------------------------ who

  /** How full it is, 0..1: as the trains run, and at weekends without those who go to work. */
  private busy(): number { const c = this.ctx, h = c.hour; let n = 0; for (const g in TIMES) if (g !== 'airportIn') n += at24(TIMES[g as keyof typeof TIMES], h); const b = Math.min(1, (n / PEAK) ** 2); return c.weekday === 0 || c.weekday === 6 ? Math.min(0.36, b) : b; }
  private want(): number { return this.tracks.length ? Math.round(Math.min(MAX, this.folk.cap * SHARE) * this.busy()) : 0; }
  private count(): number { let n = 0; for (let k = 0; k < MAX; k++) if (this.step[k]) n++; return n; }
  /** A free place with room for `n`: where a train stands or is on its way, else on the platforms towards the lake, and there in the middle; -1 = none that nobody sees. */
  private find(n: number, all: boolean): number {
    const R = this.rnd; let sum = 0; const w = this.tracks.map((t) => { const v = (t.state === RAIL.None ? (t.due ? 5 : 0.15) : 10) + (t.side > 0 && t.z[0]! > 293 ? 2 : 0); sum += v; return v; }); let r = R.next() * sum, q = 0; while (q < w.length - 1 && (r -= w[q]!) >= 0) q++;
    const t = this.tracks[q]!; for (let k = 0; k < 8; k++) { const spot = 2 * (t.from + Math.floor((0.14 + 0.36 * (R.next() + R.next())) * t.doors)) + R.int(2); if (this.taken[spot] || this.shut[spot]) continue; let ok = true; for (let role = 0; role < n && ok && !all; role++) { this.stand(spot, role, false); ok = this.unseen(this.X, this.Z); } if (ok) return spot; } return -1;
  }
  /** One, two or three more. */
  private seat(all: boolean, room: number): boolean {
    const c = this.ctx, R = this.rnd, F = this.folk, r = R.next(), n = Math.min(room, r < 0.42 ? 1 : r < 0.8 ? 2 : 3), spot = this.find(n, all); if (spot < 0) return false; const t = this.track(spot), off = c.weekday === 0 || c.weekday === 6; let some = false;
    for (let role = 0; role < n; role++) {
      let k = 0; while (k < MAX && this.step[k]) k++; if (k === MAX) break; this.stand(spot, role, false); if (F.crowded(this.X, this.Z, 0.5, F.n)) continue;
      const i = F.hire(this.X, this.Z, 0, 0, 0, adult(purpose(c.hour, c.weekday, off || R.next() < 0.25 ? PULL.Leisure : PULL.Office, 0, this.X, this.Z, R.next()))); if (i < 0) { this.room(); break; }
      F.equip(i, R.next() < 0.5, R.next() < (off ? 0.3 : 0.2)); F.furl(i); F.floor(i, TOP - KERB_Y); this.step[k] = S.Stay; this.man[k] = F.id[i]!; this.at[k] = i; this.spot[k] = spot; this.role[k] = role; this.size[k] = n; this.shy[k] = 0; this.came[k] = t.left; this.settle(k, i, true); some = true;
    }
    if (some) this.taken[spot] = 1; return some;
  }
  /** The list is full: somebody far away whom nobody sees makes room. */
  private room(): void { const F = this.folk, c = this.ctx; let far = 45, hit = -1; for (let i = 0; i < F.n; i++) { const d = hypot(F.x[i]! - c.x, F.z[i]! - c.z); if (d > far && F.st[i] === PS.Walk && c.hidden(F.x[i]!, F.z[i]!, 30, FAR)) { far = d; hit = i; } } if (hit >= 0) F.dismiss(hit); }
  private free(k: number): void { const spot = this.spot[k]!; this.step[k] = S.Free; for (let j = 0; j < MAX; j++) if (this.step[j] && this.spot[j] === spot) return; this.taken[spot] = 0; }
  /** What they do while they wait: two talk, a third listens or reads; whoever is alone looks at the phone or down the line. */
  private settle(k: number, i: number, first: boolean): void {
    const F = this.folk, R = this.rnd, spot = this.spot[k]!, t = this.track(spot), role = this.role[k]!, side = spot & 1 ? 1 : -1, r = R.next(); let dx = 0.5 * (R.next() - 0.5), dz = -t.side, act: number = r < 0.45 ? ACT.Phone : r < 0.8 ? ACT.Wait : ACT.Idle; this.step[k] = S.Stay; this.rest[k] = R.range(25, 90) * (first ? R.next() : 1);
    if (this.size[k]! > 1) { const [a, b] = this.shy[k] ? BACK : SPOTS[role]!, [p, q] = role === 0 ? SPOTS[1] : role === 1 ? SPOTS[0] : [1.75, 1.2]; dx = side * (p - a); dz = t.side * (q - b - (role < 2 ? 0.35 : 0)); act = role < 2 ? (r < 0.65 ? ACT.Talk : ACT.Idle) : r < 0.4 ? ACT.Phone : ACT.Idle; }
    else if (t.state === RAIL.Coming) { dx = clamp((t.front - F.x[i]!) / 12, -1.2, 1.2); if (act === ACT.Phone) act = ACT.Wait; }
    const yaw = Math.atan2(-dx, -dz); F.stand(i, yaw); if (first) F.yaw[i] = yaw; F.pass[i] = PASS.Stay | PASS.Door | PASS.Stairs; F.pose(i, act, first);
  }

  // ------------------------------------------------------------------------------------------------ one after the other

  /** What is on the tracks. */
  private watch(): void { for (const t of this.tracks) { const was = t.state; t.state = RAIL.None; t.due = false; for (const q of this.trains.trains) { if (q.on !== t.route) continue; const h = this.trains.routes[q.on]!.holds[q.hold]; if (h?.kind !== 'union') continue; t.due = true; const gap = h.s - q.s; if (q.rest) t.state = RAIL.Stands; else if (gap < 420) { t.state = RAIL.Coming; const i = clamp(Math.round(q.s), 0, this.trains.routes[q.on]!.n - 1); t.front = this.trains.routes[q.on]!.x[i]!; } } if (was === RAIL.Stands && t.state !== RAIL.Stands) t.left++; } }
  /** Before everybody is exchanged: how many of them will be up here. */
  expect(): void { this.folk.aloft = this.open() ? this.want() : 0; }
  /** After everybody was exchanged: as if it had always been like this. */
  fill(): void { this.step.fill(0); this.taken.fill(0); this.watch(); if (!this.open()) return; const n = this.want(); for (let q = 0, m = 0; q < 4 * n && m < n; q++) { this.seat(true, n - m); m = this.count(); } this.folk.aloft = this.count(); }
  private stream(): void {
    const F = this.folk, open = this.open(), want = open ? this.want() : 0, have = this.count(), gone = this.far() > AWAY;
    if (have && (gone || !open || have > want + 1 || this.ctx.frame % 7 === 0)) { let over = open ? have - want - 1 : have; for (let k = 0; k < MAX; k++) { if (!this.step[k]) continue; const i = F.find(this.man[k]!, this.at[k]!); if (i < 0 || (over <= 0 && this.came[k] === this.track(this.spot[k]!).left) || !(gone || this.unseen(F.x[i]!, F.z[i]!))) continue; F.dismiss(i); this.free(k); over--; } } // (whoever waited for a train that has left was on it, if nobody saw)
    for (let q = 0; q < 4 && this.count() < want; q++) this.seat(false, want - this.count());
  }
  /** Between the edges, and not through a column: a little at a time. */
  private keep(k: number, i: number, dt: number): void {
    const F = this.folk, t = this.track(this.spot[k]!), x = F.x[i]!, z = F.z[i]!, most = 1.2 * dt, a = this.inside(t, x, RIM), b = this.inside(t, x, t.wide - RIM); let tx = x, tz = clamp(z, Math.min(a, b), Math.max(a, b)); const p = this.step[k] === S.Stay ? null : this.post(x, z); if (p) { const qx = OX + p[0] * C + p[1] * D, qz = OZ - p[0] * D + p[1] * C, d = hypot(x - qx, z - qz) || 1, out = p[2] - d; tx += ((x - qx) / d) * out; tz += ((z - qz) / d) * out; }
    F.x[i] = x + clamp(tx - x, -most, most); F.z[i] = z + clamp(tz - z, -most, most);
  }
  private go(k: number, i: number, step: number, x: number, z: number, pace: number): void { const F = this.folk; this.step[k] = step; this.age[k] = 0; F.pose(i, ACT.Walk); F.send(i, x, z, PASS.On | PASS.Door | PASS.Stairs, pace); }
  /** Off to another door of the same platform, over its free half. */
  private stroll(k: number, i: number): void {
    const R = this.rnd, F = this.folk, t = this.track(this.spot[k]!); if (t.shared) return; const d = (this.spot[k]! >> 1) - t.from, to = d + (R.next() < 0.5 ? -1 : 1) * (1 + R.int(4)); if (to < 0 || to >= t.doors) return; const spot = 2 * (t.from + to) + R.int(2); if (this.taken[spot] || this.shut[spot]) return; for (let j = 0; j < MAX; j++) if (this.step[j]! >= S.Out && this.track(this.spot[j]!) === t) return; // (one at a time on each)
    const old = this.spot[k]!; this.taken[old] = 0; this.taken[spot] = 1; this.spot[k] = spot; this.shy[k] = 0; const dir = Math.sign(this.doors[spot >> 1]! - F.x[i]!), x = F.x[i]! + dir * 1.6; this.go(k, i, S.Out, x, this.inside(t, x, t.wide - 1.15), F.pace[i]!);
  }
  update(dt: number): void {
    if (!this.tracks.length) return; const F = this.folk, R = this.rnd; let calm = false; if ((this.wait -= looking(dt)) < 0) { this.wait = 0.1; this.watch(); this.stream(); F.aloft = this.count(); calm = !still(dt); }
    for (let k = 0; k < MAX; k++) {
      const st = this.step[k]!; if (!st) continue; const i = F.find(this.man[k]!, this.at[k]!); this.at[k] = i; if (i < 0) { this.free(k); continue; } const t = this.track(this.spot[k]!), left = F.left(i); this.keep(k, i, dt);
      if (st === S.Stay) {
        if (!calm) continue; const back = this.role[k] === 0 && t.state === RAIL.Coming && this.man[k]! % 5 > 0 ? 1 : 0; if (back !== this.shy[k] && (back || t.state === RAIL.Stands || R.next() < 0.02)) { this.shy[k] = back; this.stand(this.spot[k]!, this.role[k]!, back > 0); this.go(k, i, S.Step, this.X, this.Z, 0.75); continue; }
        if ((this.rest[k] = this.rest[k]! - 0.1) > 0) continue; if (this.size[k] === 1 && t.state !== RAIL.Coming && R.next() < 0.3) this.stroll(k, i); if (this.step[k] === S.Stay) this.settle(k, i, false); continue;
      }
      const late = (this.age[k] = this.age[k]! + dt) > 6 + (st === S.Along ? 70 : 0); if (late) F.pass[i] = F.pass[i]! | PASS.Blind;
      if (st === S.Out) { if (left < 0.5 || late) { const to = this.doors[this.spot[k]! >> 1]!, x = to - Math.sign(to - F.x[i]!) * 1.6; this.go(k, i, S.Along, x, this.inside(t, x, t.wide - 1.15), F.pace[i]!); } }
      else if (st === S.Along) { if (left < 0.6) { this.stand(this.spot[k]!, this.role[k]!, false); this.go(k, i, S.In, this.X, this.Z, F.pace[i]!); } }
      else if (left < 0.13 || (late && left < 0.6)) this.settle(k, i, false);
    }
  }
}
