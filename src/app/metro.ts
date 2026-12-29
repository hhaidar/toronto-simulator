/**
 * The subway as one part of the city: loads the line, opens its stairs in the pavement, puts floors and trains under the visitor's feet, and draws what lies below.
 * All of it exists only while somebody is near enough to notice: in the street it costs a look at the distance to the next stairs.
 */
import { ask } from '../shared/ask.ts';
import type * as pc from 'playcanvas';
import { footprint, mouth, mouthLights, wallsOf, type Mouth } from '../models/metro/street.ts';
import { flightRun, METRO_OPEN, metroLocal, metroWorld, type MetroFile, type MetroFlight, type MetroStation } from '../shared/metro.ts';
import { at } from '../shared/at.ts';
import type { Renderer, WorldBuffers } from '../render/renderer.ts';
import { MetroTrains, nearest, type Visitor } from '../sim/metro-trains.ts';
import type { MetroSound } from '../audio/under.ts';
import { hear } from '../audio/tunnel.ts';
import { MetroFolk } from '../sim/metro-folk.ts';
import type { PedState } from '../sim/types.ts';
import type { Stair } from '../sim/visits.ts';
import type { LightList } from '../world/lights.ts';
import type { Objects } from '../world/objects.ts';
import { MetroDraw } from '../world/metro-draw.ts';
import { MetroLine } from '../world/metro-line.ts';
import { layerAhead } from '../render/ahead.ts';
import { Warm } from '../render/warm.ts';
import { MetroStations } from '../world/metro-stations.ts';
import { MetroWalk } from '../world/metro-walk.ts';
import type { Collider } from './collide.ts';
import type { Spot } from './places.ts';

/** Metres from an entrance at which a station wakes up; seconds after which it goes to sleep behind somebody. */ const WAKE = 120, SLEEP = 20;
/** From where on one looks into the hole in the pavement, metres; and how deep the eyes are when the street is out of sight. */ const LOOK = 28, UNDER = -2.2;
/** Below this the soles are no longer in the street. */ const BELOW = -0.6;

/** What a station is made of, see world/metro-stations.ts. */
export interface StationsLike { /** For the clocks. */ hour?: number; /** Once per frame, before it is drawn. `near`: the station next to the visitor, -1 if none; `eager`: they have come here at one bound, everything has to be there at once. */ update(dt: number, cam: Eye, near: number, eager: boolean): void }
export interface Eye { x: number; y: number; z: number; yaw: number }

/** ?metro=all shows the stations that are not finished as well. */ export const metroAll = (): boolean => new URLSearchParams(location.search).get('metro') === 'all';
export async function fetchMetro(): Promise<MetroFile | null> {
  try { const r = await ask(at('/data/metro.json')); if (!r.ok) throw new Error(`HTTP ${r.status}`); const f = (await r.json()) as MetroFile, all = metroAll(); f.stations = f.stations.filter((s) => all || METRO_OPEN.includes(s.id)); return f.stations.length ? f : null; } catch (err) { console.warn('the subway was left out:', err); return null; }
}

export class Metro {
  readonly walk: MetroWalk; readonly trains: MetroTrains; draw!: MetroDraw; line!: MetroLine; stations: StationsLike | null = null;
  /** Somebody on foot; null while nobody walks. */ who: (() => Visitor | null) | null = null;
  /** The station next to the visitor, -1 if none is near. */ near = -1;
  renderer!: Renderer; private away = 0; private readonly was = { x: 1e9, y: 0, z: 1e9 }; /** Its stairs in the street. */ readonly doors: { x: number; z: number; station: number }[] = [];

  constructor(readonly file: MetroFile, seed: number) {
    this.walk = new MetroWalk(file); this.trains = new MetroTrains(file, seed);
    file.stations.forEach((st, i) => { for (const e of st.entrances) { const f = st.flights[e.flight]!; this.doors.push({ x: f.x + (f.dx * f.open) / 2, z: f.z + (f.dz * f.open) / 2, station: i }); } });
  }
  /** Its stairs for the people in the street: they go down as far as somebody up there can see, and a few steps on. */
  get climbs(): Stair[] { return this.file.stations.flatMap((s) => s.entrances.map((e): Stair => { const f = s.flights[e.flight]!, run = flightRun(f); return { x: f.x, z: f.z, s: f.dx, c: f.dz, steps: f.profile.map(([d, y]) => [d, y - f.profile[0]![1]] as const), top: -1.3, bottom: run + 2.2, lane: f.width / 4 }; })); }
  /** What people walk round up in the street: the openings with the walls about them. */ get outlines(): number[][] { return this.mouths().map(({ m, f }) => footprint(m).flatMap(([c, d]) => [f.x + f.dx * d - f.dz * c, f.z + f.dz * d + f.dx * c])); }
  /** Holes in the pavement. */ get pits(): number[][] { return this.file.stations.flatMap((s) => s.entrances.map((e) => e.pit)); }
  attach(app: pc.AppBase, camera: pc.CameraComponent, renderer: Renderer, w: WorldBuffers, collider: Collider): void { this.renderer = renderer; this.to = { app, camera, w }; collider.storeys.push(this.walk, this.trains); }
  /** The lamps at its stairs in the street. */
  light(into: LightList): void { for (const { m, f, yaw } of this.mouths()) into.add(mouthLights(m), f.x, f.profile[0]![1], f.z, yaw); }
  /** Walls, rails and names round the openings in the pavement. */
  furnish(obj: Objects): void {
    for (const { m, f, yaw, station } of this.mouths()) {
      obj.place(obj.addModel(`metro.${m.name}.${m.width}.${station}.${Math.round(f.x)}`, [mouth(m, 0), mouth(m, 1), mouth(m, 2)], { lodDist: [24, 75], maxDist: 420, shadow: 90 }), { x: f.x, y: f.profile[0]![1], z: f.z, yaw }); const top = f.profile[0]![1], c = Math.cos(yaw), s = Math.sin(yaw), at = (x: number, z: number): [number, number] => [f.x + c * x + s * z, f.z - s * x + c * z];
      for (const w of wallsOf(m)) { const a = at(w.x0, w.z0), b = at(w.x1, w.z1); this.walk.add(station, a[0], a[1], w.r, top - 0.4, top + 1.05, b[0], b[1]); }
    }
  }
  private mouths(): { m: Mouth; f: MetroFlight; yaw: number; station: number }[] { return this.file.stations.flatMap((s, station) => s.entrances.map((e) => { const f = s.flights[e.flight]!; return { m: { width: f.width, open: f.open, name: s.name.toUpperCase() }, f, yaw: Math.atan2(-f.dx, -f.dz), station }; })); }
  /** Who waits and rides; there once the stations are. */ folk: MetroFolk | null = null;
  people(o: PedState, n: number, end: number): number { return this.open ? this.folk!.write(o, n, end, this.renderer.metro.state ? -Infinity : -1.2) : n; }
  private to!: { app: pc.AppBase; camera: pc.CameraComponent; w: WorldBuffers }; /** Everything that draws it is there. */ private open = false; private digging: Promise<void> | null = null;
  /** Makes whatever draws it, once, when somebody comes near for the first time: programs, buffers, stations. Nobody else pays for it. */
  dig(): Promise<void> {
    const { app, camera, w } = this.to, r = this.renderer; if (this.digging) return this.digging; this.draw = new MetroDraw(app.graphicsDevice, r, w); this.line = new MetroLine(this.draw, this.file, this.trains); const st = new MetroStations(this); this.stations = st; this.folk = new MetroFolk(this.file, this.trains, (i) => st.perches(i), (i) => st.ways(i), (i) => st.stays(i));
    return (this.digging = Promise.all([r.descend(), layerAhead(app, camera, r.deep, 'GBuffer')]).then(() => { this.open = true; this.warm = new Warm(app, r.gLayer, r.deep, () => r.metro.state === 2); }));
  }
  /** Whoever begins near stairs that lead down has it made while the rest of the city is still being put together. */
  ahead(x: number, z: number): void { if (this.doors.some((q) => Math.hypot(q.x - x, q.z - z) < WAKE)) void this.dig(); }
  /** Keeps the street ready to be seen again. */ warm: Warm | null = null;
  /** Somebody is below the street. */ under = false; /** They can see into it, and it is not there yet. */ get busy(): boolean { return this.digging !== null && !this.open; }

  /** Is this place in the subway: in a station, on its stairs, in a train? */
  inside(x: number, y: number, z: number): boolean { return y < 0.1 && (this.walk.station(x, y, z) >= 0 || this.trains.holds(x, z, y - 1.5)); }

  /** Moves the trains; before whoever is in one is taken along. */
  move(dt: number, hour: number, cam: Eye): void {
    const who = this.who?.() ?? null, x = who?.x ?? cam.x, z = who?.z ?? cam.z; let n = -1; this.under = who !== null && who.feet < BELOW && (this.under || this.inside(x, who.feet + 1.6, z));
    if (this.under) { n = nearest(this.file.stations, x, z); this.at = n; const s = this.file.stations[n]!; if (Math.hypot(s.x - x, s.z - z) > 330) n = -1; } else { let d = WAKE; for (const q of this.doors) { const e = Math.hypot(q.x - x, q.z - z); if (e < d) { d = e; n = q.station; } } this.at = n; }
    this.near = n; if (this.under || n >= 0) { this.away = 0; void this.dig(); if (!this.trains.awake) this.trains.wake(this.at, hour); } else if (this.trains.awake && (this.away += dt) > SLEEP) { this.trains.sleep(); this.line?.clear(); this.folk?.clear(); }
    this.trains.update(dt, hour, who); if (this.trains.awake) this.folk?.update(dt, hour, { x, y: who ? who.feet + 1.6 : cam.y, z, yaw: cam.yaw }, n); if (this.stations) this.stations.hour = hour;
  }
  private at = -1;

  /** Decides what there is to be seen and puts everything in its place; before the renderer counts the lamps. */
  place(dt: number, cam: Eye): void {
    const m = this.renderer.metro, q = this.was, eager = Math.hypot(cam.x - q.x, cam.y - q.y, cam.z - q.z) > 25; q.x = cam.x; q.y = cam.y; q.z = cam.z; m.state = this.open ? this.see(cam) : 0; const k = m.state ? Math.max(0, Math.min(1, (0.6 - cam.y) / 3.6)) : 0; this.renderer.lamplit = k * k * (3 - 2 * k); if (!this.digging) return;
    this.stations?.update(dt, cam, this.near, eager); if (this.trains.awake) this.line.update(cam, m.state === 2 || (m.state === 1 && cam.y < 0.2), eager && m.state > 0);
  }
  /** 0 the street, 1 both: close to stairs, or on them, 2 only what lies below. */
  private see(cam: Eye): 0 | 1 | 2 {
    if (cam.y < 0.1 && this.at >= 0) { const i = this.inside(cam.x, cam.y, cam.z); if (i || cam.y < UNDER) return cam.y < UNDER ? 2 : 1; }
    if (this.near < 0 || cam.y > 60) return 0; const P = this.renderer.planes;
    for (const d of this.doors) { if (d.station !== this.near || Math.hypot(d.x - cam.x, d.z - cam.z) > LOOK) continue; let out = false; for (let k = 0; k < 20 && !out; k += 4) out = P[k]! * d.x - P[k + 1]! * 1.5 + P[k + 2]! * d.z + P[k + 3]! < -8; if (!out) return 1; }
    return 0;
  }
  /** After the renderer knows where the camera looks. */
  show(cam: Eye): void { if (this.open) this.draw.update(cam, this.renderer.planes); }

  /** What there is to be heard of it, from where somebody's ears are. */
  heard(me: Eye): MetroSound | null { return !this.trains.awake || me.y > 1 && !this.under ? null : this.under || this.inside(me.x, me.y, me.z) ? hear(this.file, this.trains, me, this.who?.()?.aboard ?? -1) : null; }

  /** What the sign says below the street: where one is, and what comes next. */
  text(): [string, string] | null {
    const who = this.who?.() ?? null; if (!who || !this.under) return null; const st = this.file.stations, t = this.trains.of(who.aboard);
    if (t) { const to = this.file.tracks[t.track]!.to, s = st[t.to]; return [s ? s.name : `To ${to}`, s && t.state !== 'run' ? `Line 1 to ${to}` : s ? 'Next stop' : 'Last stop was the end of downtown']; }
    const s = st[nearest(st, who.x, who.z)]!, k = this.track(s, who); return [`${s.name} Station`, k < 0 ? 'Line 1 subway' : `Trains to ${this.file.tracks[k]!.to}`];
  }
  /** The track somebody waits at; -1 if they stand on no platform or could take either. */
  private track(s: MetroStation, who: { x: number; z: number; feet: number }): number { if (Math.abs(who.feet - s.platform) > 0.3) return -1; const [a, b] = metroLocal(s, who.x, who.z), on = s.platforms.findIndex((p) => a > p.s0 - 1 && a < p.s1 + 1 && b > p.t0 - 0.1 && b < p.t1 + 0.1), l = s.stops.filter((q) => q.platform === on); return l.length === 1 ? l[0]!.track : -1; }

  /** A place to arrive at: `metro.queen.1` = on the platform at Queen where trains to Vaughan stop. */
  spot(id: string, near?: { x: number; z: number; yaw: number }): Spot | null {
    const [, name, k] = id.split('.'), s = this.file.stations.find((q) => q.id === name); if (!s) return null; const q = s.stops[Number(k) === 1 ? 1 : 0]!, p = s.platforms[q.platform]!, t = Math.abs(p.t0 - q.t) < Math.abs(p.t1 - q.t) ? p.t0 + 1.35 : p.t1 - 1.35, want = near ? Math.max(p.s0 + 3, Math.min(p.s1 - 3, metroLocal(s, near.x, near.z)[0])) : p.s0 + 0.22 * (p.s1 - p.s0), way: [number, number] = [0, 0];
    for (let i = 0; i < 160; i++) { const a = want + (i & 1 ? 1 : -1) * Math.ceil(i / 2) * 0.6; if (a < p.s0 + 2 || a > p.s1 - 2) continue; const [x, z] = metroWorld(s, a, t); if (this.walk.floor(x, z, s.platform + 0.3) < s.platform - 0.1 || this.walk.push(x, z, 0.5, s.platform, s.platform + 0.4, way)) continue; const d = a > 0 ? -1 : 1; return { id, name: `${s.name} Station`, blurb: '', x, z, yaw: near?.yaw ?? Math.atan2(-s.hx * d, -s.hz * d), pitch: 0.02, level: s.platform }; }
    return null;
  }
  /** Where to put somebody who was here and comes again: the floor they stood on, or from a train the platform next to it. */
  again(who: Visitor, yaw: number, pitch: number): Partial<Spot> { const t = this.trains.of(who.aboard); if (!t) return { x: who.x, z: who.z, yaw, pitch, level: who.feet }; const s = this.file.stations[t.to] ?? this.file.stations[nearest(this.file.stations, who.x, who.z)]!; return { ...this.spot(`metro.${s.id}.${t.track}`, { x: who.x, z: who.z, yaw }), pitch }; }
}
