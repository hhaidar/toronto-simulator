/**
 * Who rides in the lifts of the CN Tower besides the visitor: somebody in plain dark clothes at the panel with the buttons, and a few guests who look out, others on every trip. Where the
 * doors open for somebody to see, they walk out, up there to the windows, below towards the park. Figures of the crowd, like those in skyguests.ts. Only cabins close to the eye have anybody in them.
 */
import type { PedState } from '../sim/types.ts';
import { ACT, WHO } from '../sim/types.ts';
import { AHEAD, AXIS, CABS, DECK, FRONT, HIGH, lifted, NOTCH, PAVE, toRT, toXZ, trips, WELL } from '../shared/cn-deck.ts';

/** Out from the axis, to the right of the middle of the cabin, where they look (degrees from straight out, to the right), what they do. */
type Seat = readonly [R: number, T: number, look: number, act: number];
/** The one at the panel; then the guests, first come the places at the back, so that whoever rides along has the glass to themselves. */
const STAFF: Seat = [5.98, -0.6, 150, ACT.Idle], BACKS: readonly Seat[] = [[5.05, 0.56, -12, ACT.Idle], [5.02, -0.1, 6, ACT.Phone]];
const SEATS: readonly Seat[] = [[6.42, 0.42, 4, ACT.Idle], [6.38, -0.16, -8, ACT.Phone], [5.72, 0.5, 10, ACT.Idle], [5.5, -0.05, 0, ACT.Idle], [5.02, 0.45, -14, ACT.Talk], [5.0, -0.42, 20, ACT.Idle]];
/** Which figure of those who may work at a counter each of the six at the panels is, as a share of all: people in business clothes, also among the few figures a phone has. `Crowd.choose` turns id and look into that share. */
const CREW = [0.5225, 0.033, 0.012, 0.579, 0.052, 0.5225] as const, crewLook = (id: number, share: number): number => (share - (Math.imul(id + 1, 2654435761) >>> 0) / 4294967296 + 1) % 1;
/** Where they go up there: bearings of free places at the windows, reached through the gap between two benches. */ const WINDOWS = [25, 35.6, 26.9, 37.2, 23.4] as const, GLASS = 20.7;
/** Metres from the eye within which cabins have people in them; seconds they stay at the window; metres a second. */ const NEAR = 120, STAY = 50, PACE = 1.12;
const RAD = Math.PI / 180, mix = (a: number): number => { let h = Math.imul(a ^ 0x5bd1e995, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); return (h ^ (h >>> 13)) >>> 0; };
/** The way somebody looks who looks `deg` to the right of straight out of a notch. */
const yawOf = (notch: number, deg: number): number => { const d = (notch - deg) * RAD; return Math.atan2(-Math.cos(d), -Math.sin(d)); };

/** What a cabin of the ride notch is doing, see tower.ts. */
export interface Car { /** Height above its lower end, now and in the last frame, metres a second. */ y: number; was: number; v: number; /** Not on the timetable for now. */ held: boolean; /** How far its doors have opened (as time goes, 0 to 1), and how far that is; where. */ swing: number; open: number; at: 'foot' | 'top' | null }
interface Walker { id: number; look: number; x: number; z: number; y: number; yaw: number; way: [number, number][]; k: number; wait: number; v: number; dist: number; top: boolean; stood: number; act: number; face: number }
export interface Ground { move(x: number, z: number, dx: number, dz: number, r: number): [number, number]; ground(x: number, z: number): number }

export class TowerGuests {
  /** Which trip each of the two cabins is on: who is in there follows from it. Whether its guests have got out. */ private readonly trip = [0, 0]; private readonly out = [false, false]; private walkers: Walker[] = [];
  constructor(private readonly city: Ground) {}
  /** How many guests ride: a few, now and then nobody; only two at the back with the visitor. */
  private seats(leg: number, i: number, trip: number, along: boolean): readonly Seat[] { const h = mix(trip * 12 + leg * 2 + i); return along ? BACKS.slice(0, 1 + (h % 2)) : SEATS.filter((_, k) => (h >>> (k * 3 + 4)) % 8 < 5); }
  private id(leg: number, i: number, trip: number, k: number): number { return 0x32000000 + (((trip * 6 + leg * 2 + i) * 8 + k) & 0xffffff); }
  /** Where they stand in cabin `i`, for whoever walks about in it. */
  folk(i: number, along: boolean): number[] { const l: number[] = [STAFF[0], STAFF[1]]; if (!this.out[i]) for (const s of this.seats(0, i, this.trip[i]!, along)) l.push(s[0], s[1]); return l; }
  /** The doors have opened at the end of a trip: out they go, one after the other, those by the doors first. */
  leave(i: number, at: 'foot' | 'top', along: boolean): void {
    if (this.out[i]) return; this.out[i] = true; const c = CABS[i]!, trip = this.trip[i]!; this.seats(0, i, trip, along).map((s, k) => ({ s, k })).sort((a, b) => b.s[0] - a.s[0]).forEach(({ s, k }, n) => {
      const id = this.id(0, i, trip, k + 1), h = mix(id), [x, z] = toXZ(s[0], c + s[1]), side = ((h % 100) / 100 - 0.5) * 0.3, way: [number, number][] = [[FRONT - 0.3, c + side * 0.5], [7.9, c + side * 0.6]], top = at === 'top'; let face = 0;
      if (top) { const w = WINDOWS.find((b) => !this.walkers.some((q) => q.top && q.face === b)) ?? WINDOWS[h % 5]!, a = (NOTCH - w) * RAD; face = w; way.push([12, c * 1.1 + side], [16.4, Math.sin(a) * 16.8], [18.6, Math.sin(a) * 18.6], [Math.cos(a) * GLASS, Math.sin(a) * GLASS]); } else way.push([12, c + side], [19, c * 0.6 + side * 4], [30, side * 14], [60, side * 40]);
      this.walkers.push({ id, look: (h % 9973) / 9973, x, z, y: at === 'top' ? DECK : PAVE, yaw: yawOf(NOTCH, s[2]), way, k: 0, wait: 0.3 + n * 0.75, v: 0, dist: 0, top, stood: 0, act: s[3], face }); });
  }
  /** Those who have got out walk on. `me`: the visitor, whom nobody walks into; `sees`: whether a point is in the picture; */
  update(dt: number, time: number, cars: readonly Car[], me: { x: number; z: number; y: number }, near: boolean, sees: (x: number, y: number, z: number) => boolean): void {
    for (const i of [0, 1]) { const c = cars[i]!, t = trips(HIGH, AHEAD[i]!, time); if (c.open > 0) continue; if (c.held) { if (this.out[i]) { this.trip[i]!++; this.out[i] = false; } } else if (this.trip[i] !== t) { this.trip[i] = t; this.out[i] = false; } }
    if (!near) { this.walkers.length = 0; return; }
    this.walkers = this.walkers.filter((w) => {
      if ((w.wait -= dt) > 0) return true; const to = w.way[w.k]; let v = 0;
      if (to) {
        const [gx, gz] = toXZ(to[0], to[1]), dx = gx - w.x, dz = gz - w.z, d = Math.hypot(dx, dz); if (d < (w.k === w.way.length - 1 ? 0.08 : 0.3)) { w.k++; return true; }
        const ax = me.x - w.x, az = me.z - w.z, ahead = (ax * dx + az * dz) / d, aside = Math.abs(ax * dz - az * dx) / d, blocked = Math.abs(me.y - w.y) < 2 && ahead > 0 && ahead < 0.95 && aside < 0.5; v = blocked ? 0 : PACE * Math.min(1, w.k === w.way.length - 1 ? 0.25 + d : 1);
        w.v += (v - w.v) * Math.min(1, dt * 6); if (w.v < 0.05) w.v = 0; const s = Math.min(d, w.v * dt), [R] = toRT(w.x, w.z); let nx = w.x + (dx / d) * s, nz = w.z + (dz / d) * s; if (!w.top && R > 8.2) { [nx, nz] = this.city.move(w.x, w.z, nx - w.x, nz - w.z, 0.3); w.y = this.city.ground(nx, nz); }
        const gone = Math.hypot(nx - w.x, nz - w.z); if (s > 0 && gone < s * 0.3) w.stood += dt; w.dist += gone; w.x = nx; w.z = nz; if (w.v > 0.1) turn(w, Math.atan2(-dx, -dz), dt * 5);
      } else { w.v = 0; w.stood += dt; if (w.top) turn(w, yawOf(w.face, 0), dt * 3); }
      const far = Math.hypot(w.x - AXIS.x, w.z - AXIS.z); return !((w.top ? w.stood > STAY : far > 28 || w.stood > 4) && !sees(w.x, w.y + 1, w.z)) && far < 70;
    });
  }
  /** Writes them behind the others, from `n` up to `end`; returns how many there are then. `along`: the cabin the visitor is in, or that waits for them. */
  write(o: PedState, n: number, end: number, time: number, cars: readonly Car[], along: number, eye: { x: number; y: number; z: number }, zoom: number): number {
    const put = (id: number, look: number, x: number, y: number, z: number, yaw: number, act: number, who: number, v = 0, dist = 0): void => { if (n >= end) return; o.id[n] = id; o.x[n] = x; o.y[n] = y; o.z[n] = z; o.yaw[n] = yaw; o.speed[n] = v; o.action[n] = act; o.dist[n] = dist; o.look[n] = look; o.flags[n] = 0; o.who[n] = who; o.mate[n] = 0; o.load[n] = 0; o.done[n] = 0; n++; };
    if (Math.hypot(eye.x - AXIS.x, eye.z - AXIS.z) * zoom > NEAR + 8) return n;
    for (const w of this.walkers) put(w.id, w.look, w.x, w.y, w.z, w.yaw, w.v > 0.1 ? ACT.Walk : w.wait > 0 || w.top ? (w.act === ACT.Talk ? ACT.Idle : w.act) : ACT.Idle, WHO.Late, w.v, w.dist);
    for (let leg = 0; leg < 3; leg++) for (const i of [0, 1]) {
      const own = leg === 0, car = cars[i]!, ahead = (leg / 6 + AHEAD[i]!) % 1, y = own ? car.y : lifted(HIGH, ahead, time); if ((y < WELL.y0 - 3 || y > WELL.y1) && !(own && (car.open > 0 || along === i))) continue; // behind concrete
      const notch = NOTCH + [0, 240, 120][leg]!, c = Math.cos(notch * RAD), s = Math.sin(notch * RAD), at = (R: number, T: number): [number, number] => [AXIS.x + c * R + s * T, AXIS.z + s * R - c * T], [mx, mz] = at(6, CABS[i]!); if (Math.hypot(mx - eye.x, mz - eye.z, y + 1.5 - eye.y) * zoom > NEAR) continue;
      if (Math.hypot(mx - eye.x, mz - eye.z) > 3 && c * (eye.x - AXIS.x) + s * (eye.z - AXIS.z) < 6) continue; // nobody looks into this notch from there
      const trip = own ? this.trip[i]! : trips(HIGH, ahead, time), floor = PAVE + y + 0.012, one = (q: Seat, k: number, who: number): void => { const id = k ? this.id(leg, i, trip, k) : 0x30f00000 + leg * 2 + i, [x, z] = at(q[0], CABS[i]! + q[1]); put(id, k ? (mix(id) % 9973) / 9973 : crewLook(id, CREW[leg * 2 + i]!), x, floor, z, yawOf(notch, q[2]), q[3], who); };
      one(STAFF, 0, WHO.Clerk); if (!(own && this.out[i])) this.seats(leg, i, trip, own && along === i).forEach((q, k) => one(q, k + 1, WHO.Late));
    }
    return n;
  }
}
function turn(w: Walker, to: number, most: number): void { let d = (to - w.yaw) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; w.yaw += Math.max(-most, Math.min(most, d)); }
