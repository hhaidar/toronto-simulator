/** Things every part of the simulation needs each frame: clock, weather, camera, what can be seen, event list. */
import type { StreetsFile } from '../shared/city-types.ts';
import { PIECES } from '../shared/core.ts';
import { EAST, EAST_X, EASTERN } from '../shared/sheets.ts';
import { inValley, VALLEY } from '../shared/valley.ts';
import { Season, type SeasonId, type EnvState } from '../shared/env.ts';
import { weekdayOf } from '../shared/calendar.ts';
import { rush, tide } from './demand.ts';
import { Mask, clamp01, hypot, smooth } from './util.ts';
import type { SimCamera, SimEvent, SimEventKind } from './types.ts';

/** From this height of the eye on (m) nothing counts as hidden behind a block: whoever drives on the raised expressway looks over the yards and low roofs beside it, and along its own deck. */ const OVER = 6.5;
export class Ctx {
  /** Simulation clock in seconds; also drives the traffic lights. */ clock = 0;
  dt = 0; frame = 0; /** Seconds that the same step takes the visitor, however slowly time goes in the city. */ real = 0;
  // camera
  x = 0; y = 0; z = 0; fx = 0; fz = -1;
  /** Where the crowd is centred: the camera, pushed forward when looking down from a height. */ cx = 0; cz = 0;
  /** 0 at street level, 1 in the air: spreads traffic over a wider area. */ high = 0;
  // environment
  hour = 12; day = 180; season: SeasonId = Season.Summer; night = 0; rain = 0; snow = 0; snowCover = 0; wet = 0; storm = 0; fog = 0; temp = 18; wind = 2;
  /** The day in the calendar (shared/calendar.ts) or -1, 0 Sunday … 6 Saturday, how much of the day's traffic jams belong to this hour (0..1), and which way people drive: -1 into the city, 1 out of it. */ date = -1; weekday = 2; rush = 0; tide = 0; /** Monday to Friday, when signs forbid what holds others up. */ peak = false;
  /** 0 dry … 1 sheet of ice: longer gaps, lower speeds. */ slick = 0;
  /** Darkness as drivers feel it: night, heavy rain, snow, fog. */ dim = 0;
  /** No events while the streets are being filled. */ quiet = false;
  /** How many times the usual number of people are out, and of vehicles: the visitor's wish (CitySim.dose). */ folks = 1; busy = 1; /** The Toronto Experience (gridlock.ts). */ grid = false;
  /** Player on foot, and whether that is up on the expressway or a ramp. */ px = 1e9; pz = 1e9; playerOn = false; playerHigh = false; /** How high their feet are, if it is known: in the valley streets, the parkway and bridges lie above each other. */ playerY = NaN;
  /** Is the visitor on the road that has this height? */ level(y: number): boolean { return this.playerY === this.playerY ? Math.abs(y - this.playerY) < 2.6 : this.playerHigh === y > 2.4; }
  readonly events: SimEvent[] = [];
  private readonly pool: SimEvent[] = [];
  /** What one can look through, or in the Don Valley what one cannot. */ readonly open: Mask; private readonly clear: boolean = true;
  readonly road: Mask;

  /** `open`: from the build. */
  constructor(s: StreetsFile, road: Mask, solid: readonly number[][] = [], open: Mask | null = null) {
    this.road = road; for (let i = 0; i < 64; i++) this.pool.push({ kind: 'bell', x: 0, z: 0 }); if (open) { this.open = open; this.clear = !VALLEY; return; }
    // Along the parkway there are no blocks, but slopes and woods that nobody has drawn an outline of: only buildings hide anything there.
    if (VALLEY && !EAST && solid.length) { const m = (this.open = new Mask(2)); for (const outer of solid) m.fill({ outer }); m.tight(); this.clear = false; return; }
    // Streets, squares, parks and water are open to view; the inside of a block is assumed to be built up.
    const m = (this.open = new Mask(2));
    for (const l of [s.road, s.plaza, s.grass, s.lot, s.lake, s.pool, s.boardwalk]) for (const p of l) if (!EAST || !inValley(p.outer[0]!, p.outer[1]!)) m.fill(p);
    m.grow(3); if (!EAST) { m.tight(); return; } for (const { x, z0, z1 } of EASTERN) if (x < EAST_X) m.fill({ outer: [x, z0, EAST_X, z0, EAST_X, z1, x, z1] }); // (what lies there before the seam is no block of the city)
    // Where the map has both, everything is marked that nobody can look through.
    m.turn(PIECES.filter((p) => !p.band).map((p) => [p.minX - 60, p.minZ - 60, Math.min(EAST_X, p.maxX + 60), p.maxZ + 60] as const)); for (const outer of solid) if (inValley(outer[0]!, outer[1]!)) m.fill({ outer }); m.tight(); this.clear = false;
  }

  begin(dt: number, cam: SimCamera, env: EnvState): void {
    this.dt = dt; this.frame++; this.clock += dt;
    this.x = cam.x; this.y = cam.y; this.z = cam.z; this.fx = -Math.sin(cam.yaw); this.fz = -Math.cos(cam.yaw);
    this.high = smooth(10, 120, cam.y);
    const push = Math.min(260, Math.max(0, cam.y - 6) * 1.3);
    this.cx = cam.x + this.fx * push; this.cz = cam.z + this.fz * push;
    this.hour = env.hour; this.day = env.day; this.season = env.season; this.night = env.night; this.rain = env.rain; this.snow = env.snow; this.snowCover = env.snowCover; this.wet = env.wet; this.storm = env.storm; this.fog = env.fog;
    this.date = env.date ?? -1; this.weekday = this.date < 0 ? 2 : weekdayOf(this.date); this.rush = this.date < 0 ? 0 : rush(this.weekday, this.hour); this.tide = this.date < 0 ? 0 : tide(this.weekday, this.hour);
    this.peak = this.weekday > 0 && this.weekday < 6 && ((this.hour >= 7 && this.hour < 9.5) || (this.hour >= 15.5 && this.hour < 18.5));
    this.temp = env.temperature; this.wind = env.wind;
    this.slick = clamp01(Math.max(0.3 * env.wet, 0.45 * env.rain, 0.5 * env.snow, 0.8 * env.snowCover) + 0.25 * env.fog);
    this.dim = Math.max(env.night, 0.9 * env.storm, env.rain * 0.8, env.snow, env.fog * 1.4);
    this.events.length = 0;
  }
  /** Further sub-steps within one frame. */
  step(dt: number): void { this.dt = dt; this.frame++; this.clock += dt; }

  emit(kind: SimEventKind, x: number, z: number): void {
    const n = this.events.length;
    if (n >= this.pool.length || this.quiet) return;
    const e = this.pool[n]!; e.kind = kind; e.x = x; e.z = z;
    this.events.push(e);
  }

  private rung = 0;
  /** The bell of a bicycle: one at a time, then quiet for `rest` seconds, and only heard from nearby. */
  ring(x: number, z: number, rest: number): void { if (this.clock < this.rung || hypot(x - this.x, z - this.z) > 120) return; this.rung = this.clock + rest; this.emit('bike', x, z); }

  /** Rough line of sight along the street space. */
  private blocked(x: number, z: number, d: number): boolean {
    if (this.y > OVER) return false;
    const n = Math.floor(d / 4), clear = this.clear, sx = (x - this.x) / n, sz = (z - this.z) / n;
    let run = 0;
    for (let i = 1; i < n; i++) { if (this.open.at(this.x + sx * i, this.z + sz * i) === clear) run = 0; else if (++run >= 4) return true; }
    return false;
  }
  /** Is there an open view between the camera and a point (ignoring where the camera is turned)? */
  inSight(x: number, z: number): boolean {
    const d = hypot(x - this.x, z - this.z);
    return d < 24 || !this.blocked(x, z, d);
  }
  /** May something appear or vanish at this spot without the player noticing? */
  hidden(x: number, z: number, near: number, far: number): boolean {
    const dx = x - this.x, dz = z - this.z, d2 = dx * dx + dz * dz;
    if (d2 > far * far) return true;
    if (d2 < near * near) return false;
    const d = Math.sqrt(d2);
    if (dx * this.fx + dz * this.fz < 0.42 * d) return true; // more than ~65° off the view axis
    return d > near + 25 && this.blocked(x, z, d);
  }
}
