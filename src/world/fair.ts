/**
 * The Canadian National Exhibition: eighteen days in late August up to Labour Day, as the calendar of the simulation has it (EnvState.day). Its models are built when somebody comes near for the
 * first time and live in a list of their own: whoever is elsewhere, or comes on another day, pays neither memory nor frame time. While it stands nobody parks on its ground.
 */
import type * as pc from 'playcanvas';
import type { Collider } from '../app/collide.ts';
import { GROUND, KINDS } from '../models/fair/layout.ts';
import { pick } from '../models/fair/rides.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { Season, type EnvState } from '../shared/env.ts';
import { ACT, WHO, type PedState, type VehicleState } from '../sim/types.ts';
import { Objects } from './objects.ts';
import type { ObjectTextures } from './visits.ts';

/** Metres from the ground of the fair: from here on it is built, from here on it is drawn, and how far away people are people. */
const BUILD = 650, DRAW = 1300, PEOPLE = 95;
/** First and last day of the fair in the year: 21 August to 7 September, Labour Day of 2026. */
export const FAIR_DAYS = [233, 250] as const;
const TAU = Math.PI * 2, [X0, Z0, X1, Z1] = GROUND, outside = (x: number, z: number): number => Math.hypot(Math.max(X0 - x, 0, x - X1), Math.max(Z0 - z, 0, z - Z1));
/** A way round a rectangle with round corners: middle, half the straight sides, radius of the corners. */
interface Track { x: number; z: number; w: number; h: number; r: number }
const RING: Track = { x: -3163.5, z: 592, w: 36, h: 46, r: 8.5 }, ACROSS: Track = { x: -3163, z: 597, w: 35, h: 0, r: 1 };
/** Lanes of people: which way round, metres outwards, metres a second (negative: the other way), how many. People of one lane walk at one speed, so nobody runs into anybody. */
const LANES: readonly [Track, number, number, number][] = [[RING, 1.15, 1.02, 82], [RING, 1.9, 1.02, 86], [RING, 2.75, 0.86, 74], [RING, 3.5, 0.86, 70], [RING, -1.15, -0.95, 80], [RING, -1.9, -0.95, 76], [RING, -2.75, -1.12, 66], [RING, -3.4, -1.12, 58], [ACROSS, 0, 0.92, 40], [ACROSS, 0.8, 0.92, 38], [ACROSS, 1.7, 1.05, 34]];
const lap = (t: Track, o: number): number => 4 * (t.w + t.h) + TAU * (t.r + o);
/** Where one is `s` metres along the lane, and which way one looks. */
function along(t: Track, o: number, s: number, out: Float32Array): void {
  const r = t.r + o, q = (r * TAU) / 4, L = lap(t, o); s = ((s % L) + L) % L; const sides = [2 * t.w, q, 2 * t.h, q, 2 * t.w, q, 2 * t.h, q]; let k = 0; while (k < 7 && s > sides[k]!) s -= sides[k++]!;
  const side = k >> 1, a = side * (TAU / 4), c = Math.cos(a), n = Math.sin(a), w = side % 2 ? t.h : t.w, h = side % 2 ? t.w : t.h; let u: number, v: number, turn = 0; if (k % 2) { turn = s / r; u = w + Math.sin(turn) * r; v = -h - Math.cos(turn) * r; } else { u = -w + s; v = -h - r; }
  const b = a + turn; out[0] = t.x + c * u - n * v; out[1] = t.z + n * u + c * v; out[2] = Math.cos(b); out[3] = Math.sin(b);
}
/** Somebody who stays where they are: x, z, yaw, what they do. */
type Stander = [number, number, number, number];
function standers(): Stander[] {
  const o: Stander[] = [], put = (x: number, z: number, yaw: number, dx: number, dz: number, face: number, act: number): void => { const c = Math.cos(yaw), s = Math.sin(yaw); o.push([x + c * dx + s * dz, z - s * dx + c * dz, yaw + face, act]); }, any = (n: number): number => [ACT.Idle, ACT.Talk, ACT.Phone, ACT.Laugh, ACT.Idle, ACT.Drink][Math.floor(pick(n) * 6)]!;
  KINDS.forEach((k, m) => k.at.forEach(([x, z, yaw], i) => {
    const e = m * 131 + i * 17;
    if (k.id.startsWith('booth')) for (let q = 0; q < 9; q++) { if (pick(e + q) < 0.32) continue; const a = ((q + 0.35 * pick(e + q + 0.5)) / 9) * TAU, r = 4.0 + 0.35 * pick(e + q + 0.7); put(x, z, yaw, Math.cos(a) * r, Math.sin(a) * r, Math.atan2(Math.cos(a), Math.sin(a)), q % 3 ? any(e + q + 0.2) : ACT.Idle); }
    else if (k.id.startsWith('food')) { for (let q = 0; q < 6; q++) if (pick(e + q) > 0.25) put(x, z, yaw, -1.9 + (q % 3) * 1.7 + 0.4 * pick(e + q + 0.1), -2.15 - Math.floor(q / 3) * 1.0, Math.PI, q < 3 ? ACT.Queue : any(e + q)); }
    else if (k.id.startsWith('picnic')) { for (const [dx, dz] of [[-0.45, -0.72], [0.45, -0.72], [-0.45, 0.72], [0.45, 0.72]] as const) if (pick(e + dx + dz * 3) < 0.72) put(x, z, yaw, dx, dz, dz > 0 ? 0 : Math.PI, ACT.Table); }
    else if (k.id === 'tickets') for (let q = 0; q < 5; q++) put(x, z, yaw, -q * 0.7, -1.75 - 0.1 * Math.sin(q * 2), q ? -Math.PI / 2 : Math.PI, ACT.Queue);
    else { const r = { wheel: 4.4, swinger: 12.4, carousel: 8.4, drop: 8.6, ship: 5.4, tilt: 9.8, funhouse: 5 }[k.id]; if (r) for (let q = 0; q < 11; q++) if (pick(e + q) > 0.12) put(x, z, yaw, 2.4 - q * 0.62, -r - 0.12 * Math.sin(q * 1.7), q ? -Math.PI / 2 : Math.PI, q % 4 === 3 ? ACT.Phone : ACT.Queue); }
  })); return o;
}

export class Fair {
  private things: Objects | null = null; private state: 0 | 1 | 2 = 0; private up = false; private view: PedState | null = null;
  private readonly lamps: number[][] = []; private near: number[][] = []; private from = [1e9, 1e9]; private readonly still = standers(); private readonly at = new Float32Array(4); private reach = PEOPLE; private readonly walls: [[number, number], [number, number]];
  /** `stops`: slots of the wheel stops of the car park in the big list, with their height; they go down while the fair stands. */
  constructor(private device: pc.GraphicsDevice, private r: Renderer, private w: WorldBuffers, private tex: ObjectTextures, private main: Objects, private stops: [number, number][], private collider: Collider, private feet: (x: number, z: number) => number) {
    const from = collider.mark(); for (const k of KINDS) for (const [x, z, yaw] of k.at) { const c = Math.cos(yaw), s = Math.sin(yaw), y = feet(x, z); for (const [dx, dz, r] of k.solid) collider.circle(x + c * dx + s * dz, z - s * dx + c * dz, r); for (const l of k.lamps ?? []) { const [dx, dy, dz] = l.at, lin = (v: number): number => v ** 2.2 * l.k; this.lamps.push([x + c * dx + s * dz, y + dy, z - s * dx + c * dz, l.range, lin(l.rgb[0]), lin(l.rgb[1]), lin(l.rgb[2]), -1, 0, -1, 0, 0]); } }
    this.walls = [from, collider.mark()]; collider.stow(...this.walls, true);
  }
  /** The wheel stops on the ground of the fair. */
  static within(stops: readonly [slot: number, x: number, z: number, y: number][]): [number, number][] { return stops.filter(([, x, z]) => x > X0 && x < X1 && z > Z0 && z < Z1).map(([slot, , , y]) => [slot, y]); }
  /** What share of its people the fair has at an hour: open from ten to midnight, fullest in the evening. */
  private static busy(h: number): number { return h < 9.5 || h > 24 ? 0 : h < 12 ? 0.25 + (h - 9.5) * 0.24 : h < 22.5 ? 0.85 + 0.15 * Math.min(1, (h - 12) / 6) : 1 - (h - 22.5) * 0.6; }

  update(env: EnvState, cam: { x: number; y: number; z: number }, planes: Float32Array, lodScale: number, cascades: { x: number; z: number; r: number }[]): void {
    const up = env.season === Season.Summer && env.day >= FAIR_DAYS[0] && env.day <= FAIR_DAYS[1], d = outside(cam.x, cam.z); if (up !== this.up) { this.up = up; this.collider.stow(...this.walls, !up); const f = this.main.floats; for (const [slot, y] of this.stops) { f[slot * 16 + 1] = f[slot * 16 + 5] = up ? -60 : y; this.main.poke(slot); } }
    if (up && !this.state && d < BUILD) { this.state = 1; void this.build(); } if (this.things) this.things.update(up && d < DRAW ? cam : AWAY, planes, lodScale, cascades);
  }
  /** One model after the other, with a frame between them, so that nobody walking up to the fair notices. */
  private async build(): Promise<void> {
    const o = new Objects(this.device, this.r, this.w, this.tex), frame = (): Promise<void> => new Promise((ok) => requestAnimationFrame(() => ok()));
    for (const k of KINDS) { if (!k.at.length) continue; const far = k.build(false); await frame(); const id = o.addModel(`fair.${k.id}`, [k.build(true), far], { lodDist: [k.lod], maxDist: k.max, shadow: k.shadow }); for (const [x, z, yaw] of k.at) o.place(id, { x, y: this.feet(x, z), z, yaw, seed: pick(x + z) }); await frame(); }
    o.finish(); this.things = o; this.state = 2;
  }
  /** Cars that the simulation parked on the ground of the fair are out of sight and out of the way. */
  cars(v: VehicleState): void { if (this.up) for (let i = 0; i < v.count; i++) if ((v.id[i]! & 0x80000000) !== 0 && v.x[i]! > X0 && v.x[i]! < X1 && v.z[i]! > Z0 && v.z[i]! < Z1) { v.y[i] = -60; v.z[i] = v.z[i]! + 4000; } }
  /** The people of the simulation and of the bikes, and after them those of the fair, the nearest first come. */
  people(from: PedState, env: EnvState, cam: { x: number; z: number }, max: number): PedState {
    if (!this.up || this.state !== 2 || outside(cam.x, cam.z) > PEOPLE) return from; const o = (this.view = Object.assign(this.view ?? { ...from }, from)), busy = Fair.busy(env.hour) * (env.rain > 0.2 ? 0.45 : 1), end = Math.min(max, o.x.length), R = this.reach, at = this.at; let n = from.count, left = 0;
    const put = (id: number, x: number, z: number, yaw: number, speed: number, dist: number, act: number): void => { if ((x - cam.x) ** 2 + (z - cam.z) ** 2 > R * R) return; if (n >= end) { left++; return; } o.id[n] = 0x40000000 + id; o.x[n] = x; o.y[n] = this.feet(x, z); o.z[n] = z; o.yaw[n] = yaw; o.speed[n] = speed; o.action[n] = act; o.who[n] = WHO.Leisure; o.dist[n] = dist; o.look[n] = (id * 0.7548776662) % 1; o.flags[n] = 0; o.mate[n] = 0; o.load[n] = 0; o.done[n] = 0; n++; };
    LANES.forEach(([t, off, v, many], l) => { const L = lap(t, off); for (let i = 0; i < many; i++) { const id = l * 128 + i + 1; if (pick(id + 0.37) > busy) continue; const s = ((i + 0.5 * pick((l >> 1) * 128 + i)) / many) * L + v * env.time; along(t, off, s, at); const e = v < 0 ? -1 : 1; put(id, at[0]!, at[1]!, Math.atan2(-at[2]! * e, -at[3]! * e), Math.abs(v), Math.abs(v) * env.time + id, ACT.Walk); } });
    this.still.forEach(([x, z, yaw, act], i) => { const id = 4096 + i; if (pick(id + 0.37) <= busy) put(id, x, z, yaw, 0, 0, act); }); this.reach = Math.max(30, Math.min(PEOPLE, R + (left ? -1.5 : n < end - 25 ? 0.25 : 0))); o.count = n; return o;
  }
  /** The lamps of the fair near the camera join those of the cars (12 floats each) after the first `count`. Returns how many there are now. */
  burn(into: Float32Array, count: number, x: number, z: number, night: number): number {
    if (!this.up || this.state !== 2 || night < 0.02 || outside(x, z) > 160) return count;
    if (Math.hypot(x - this.from[0]!, z - this.from[1]!) > 1.5) { this.from = [x, z]; const far = (l: number[]): number => (l[0]! - x) ** 2 + (l[2]! - z) ** 2; this.near = this.lamps.filter((l) => far(l) < 130 ** 2).sort((a, b) => far(a) - far(b)); }
    for (const l of this.near) { if ((count + 1) * 12 > into.length) break; for (let k = 0; k < 12; k++) into[count * 12 + k] = l[k]! * (k > 3 && k < 7 ? night : 1); count++; } return count;
  }
}
const AWAY = { x: 1e7, y: 0, z: 1e7 };
