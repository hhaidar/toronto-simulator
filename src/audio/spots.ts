/** Things that stand somewhere and sound there: building sites, fountains, patios, the subway below its stairs, flags, church bells. */
import { cornerGain, cornerTone, SOUND } from './acoustics.ts';
import { falloff, Loop, Place, type Desk } from './desk.ts';
import type { SoundName } from './bank.ts';
import { smoothstep, type Scene } from './scene.ts';
import { weekdayOf } from '../shared/calendar.ts';
import type { Poly, StreetsFile } from '../shared/city-types.ts';
import { Season, type EnvState } from '../shared/env.ts';
import { patioBusy, patioOpen, patioSeason, type PatiosFile } from '../shared/patios-types.ts';
import { downtown } from '../shared/sheets.ts';

/** How far away each kind is heard, metres. */
export const SPOT_REACH = { site: 150, fountain: 60, patio: 26, subway: 45, flag: 32, church: 900 } as const;
export type SpotKind = keyof typeof SPOT_REACH;
export interface Spot { kind: SpotKind; x: number; z: number; /** Height of the source. */ y: number; /** Seats of a patio. */ size: number; /** 0..1, its own and always the same. */ seed: number; /** Metres of detour round a corner, kept up to date by the ears. */ extra?: number; /** For a site that knows itself whether anybody works there now. */ busy?: () => boolean }

const inside = (r: readonly number[], x: number, z: number): boolean => { let odd = false; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, z0 = r[i + 1]!, z1 = r[j + 1]!; if (z0 > z !== z1 > z && x < ((r[j]! - r[i]!) * (z - z0)) / (z1 - z0) + r[i]!) odd = !odd; } return odd; };
const middle = (r: readonly number[]): [number, number, number] => { let a = 0, x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, c = r[i]! * r[j + 1]! - r[j]! * r[i + 1]!; a += c; x += (r[i]! + r[j]!) * c; z += (r[i + 1]! + r[j + 1]!) * c; } return [x / (3 * a), z / (3 * a), Math.abs(a / 2)]; };
/** Towers with bells that strike the hour: St. James Cathedral and Old City Hall. */ const TOWERS = downtown([[654, -205, 40], [122.7, -560, 70]] as const);
/** Larger water than this lies still, smaller has a jet in it, square metres. */ const STILL = 480;

/** `heightAt` tells pools on roofs from those that somebody can stand beside. */
export function findSpots(s: StreetsFile, patios?: PatiosFile | null, heightAt: (x: number, z: number) => number = () => 0, stairs: readonly { x: number; z: number }[] = []): Spot[] {
  const out: Spot[] = [], add = (kind: SpotKind, x: number, z: number, y: number, size = 1): void => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; out.push({ kind, x, z, y, size, seed: v - Math.floor(v) }); };
  for (const p of (s as { sites?: Poly[] }).sites ?? []) { // on a large site they work in several places
    const [x, z, area] = middle(p.outer); if (area < 5000) { add('site', x, z, 2); continue; } const R = Math.sqrt(area) * 1.6; for (let a = -R; a <= R; a += 75) for (let b = -R; b <= R; b += 75) if (inside(p.outer, x + a, z + b)) add('site', x + a, z + b, 2);
  }
  for (const p of s.pool) { const [x, z, area] = middle(p.outer); if (area < STILL && heightAt(x, z) < 4) add('fountain', x, z, 0.8); }
  for (const [k, x, z] of s.furniture) if (k === 'subway_entrance') add('subway', x, z, 0.5); else if (k === 'flagpole') add('flag', x, z, 8); for (const p of patios?.places ?? []) add('patio', p.x, p.z, 1, p.seats); for (const [x, z, y] of TOWERS) add('church', x, z, y); for (const q of stairs) if (!out.some((o) => o.kind === 'subway' && Math.hypot(o.x - q.x, o.z - q.z) < 12)) add('subway', q.x, q.z, -2); return out;
}
/** How many people sit there now, more or less. */
export const guestsAt = (p: Spot, e: EnvState): number => (patioSeason(e.season, e.day) && patioOpen(e.hour, e.rain, e.wet, e.temperature) ? p.size * patioBusy(e.hour, e.temperature) : 0);
/** Whether anybody works there today, and now: weekdays from seven to six, Saturdays from nine to four, and not on every site. */
export function working(p: Spot, e: EnvState): boolean {
  if (p.busy) return p.busy();
  const date = e.date ?? 5, d = weekdayOf(date), [from, to] = d === 0 ? [9, 9] : d === 6 ? [9, 16] : [7, 18]; if (e.hour < from || e.hour >= to || e.storm > 0.3 || e.rain > 0.7) return false; const v = Math.abs(Math.sin(p.seed * 917 + date * 3.77)) * 9176.3; return v - Math.floor(v) < 0.5;
}

/** Follows one spot of a kind at a time and lets go of it softly before it takes the next. */
class Stand {
  at: Spot | null = null; level = 0;
  follow(kind: SpotKind, s: Scene, fits: (p: Spot) => boolean = () => true): Spot | null {
    let near: Spot | null = null; for (const p of s.f.spots ?? []) if (p.kind === kind && fits(p)) { near = p; break; } const same = near !== null && near.x === this.at?.x && near.z === this.at.z;
    this.level = Math.max(0, Math.min(1, this.level + (same ? s.dt : -s.dt) * 0.9)); if (!this.level || same) this.at = near; return this.at;
  }
}

/** Machines behind the hoarding: an excavator that keeps at it, a jackhammer in bursts, and the alarm of whatever backs up. */
class Site {
  private readonly stand = new Stand(); private readonly place: Place; private readonly dig: Loop; private readonly hammer: Loop; private burst = 0; private rest = 4; private back = 15;
  constructor(private readonly desk: Desk) { this.place = new Place(desk, 'traffic'); this.dig = new Loop(desk, 'dig', this.place.input, { tau: 0.8 }); this.hammer = new Loop(desk, 'hammer', this.place.input, { tau: 0.05 }); }
  update(s: Scene): void {
    const p = this.stand.follow('site', s, (q) => working(q, s.env)); if (!p) { this.dig.set(0); this.hammer.set(0); this.place.to(0, 0, 8000, 0); return; } const d = this.desk, r = d.rnd, dt = s.dt;
    if (this.burst > 0) { if ((this.burst -= dt) <= 0) this.rest = r() < 0.6 ? 1.2 + 3 * r() : 12 + 30 * r(); } else if ((this.rest -= dt) <= 0) this.burst = 1.5 + 6 * r();
    const h = s.head.at(p.x, p.z, p.y), extra = p.extra ?? 0, far = h.d, g = this.stand.level * falloff(far + extra, 11) * cornerGain(extra) * (1 - smoothstep(90, SPOT_REACH.site, far)), pan = h.pan, tone = Math.min(h.tone, cornerTone(extra));
    this.dig.set(0.6, 0.94 + 0.12 * p.seed, g); this.hammer.set(this.burst > 0 ? 0.85 : 0, 0.93 + 0.14 * p.seed, g); this.place.to(g, pan, tone, 0.2 + 0.5 * smoothstep(10, 90, far), 0.12);
    if ((this.back -= dt) < 0) { this.back = 35 + 60 * r(); if (this.stand.level > 0.9) d.shotAt('reverse', s.head, p.x + 9 * (r() - 0.5), p.z + 9 * (r() - 0.5), 9, 1.5, 0.3, { late: 1, stray: [0.05, 1.5], out: 'traffic' }, extra, 1.5); }
  }
}
class Fountain {
  private readonly stand = new Stand(); private readonly place: Place; private readonly loop: Loop;
  constructor(desk: Desk) { this.place = new Place(desk, 'nature'); this.loop = new Loop(desk, 'fountain', this.place.input, { tau: 0.6 }); }
  update(s: Scene): void {
    const p = s.env.season === Season.Winter || s.env.temperature < 4 ? null : this.stand.follow('fountain', s); if (!p) { this.loop.set(0); this.place.to(0, 0, 8000, 0); return; }
    const h = s.head.at(p.x, p.z, p.y), extra = p.extra ?? 0, g = this.stand.level * falloff(h.d + extra, 4.5) * cornerGain(extra) * (1 - smoothstep(35, SPOT_REACH.fountain, h.d)); this.loop.set(0.75, 0.96 + 0.08 * p.seed, g); this.place.to(g, h.pan, Math.min(h.tone, cornerTone(extra)), 0.15, 0.12);
  }
}

/** Seconds between two strokes of the hour, and what turns the bell that was recorded into a big one. */ const STROKE = 2.9, LOW = 0.8;
export class Spots {
  private readonly site: Site; private readonly fountain: Fountain; private train = 40; private hour = NaN; private strokes = 0; private wait = 0;
  constructor(private readonly desk: Desk) { this.site = new Site(desk); this.fountain = new Fountain(desk); }
  update(s: Scene): void {
    this.site.update(s); this.fountain.update(s); const d = this.desk, r = d.rnd, e = s.env, dt = s.dt, near = (kind: SpotKind): Spot | null => { for (const p of s.f.spots ?? []) if (p.kind === kind) return p; return null; };
    const at = (name: SoundName, p: Spot, ref: number, gain: number, wide: number, out: 'people' | 'bed' | 'nature'): void => d.shotAt(name, s.head, p.x + (r() - 0.5) * wide, p.z + (r() - 0.5) * wide, ref, gain, 0.2, { late: 0.6, stray: [0.05, 2.5], out }, p.extra ?? 0, p.y);

    // glasses and forks where people sit outside
    const table = near('patio'), n = table ? guestsAt(table, e) : 0; if (table && n > 1 && s.low > 0.4 && r() < dt * Math.min(2.2, 0.14 * n)) at('cutlery', table, 3, 0.09 + 0.24 * r(), 9, 'people');
    // cloth that cracks in the wind, several times in a gust
    const pole = near('flag'), blow = e.wind * (1 + 0.3 * s.core); if (pole && blow > 3 && r() < dt * 2.4 * smoothstep(3, 14, blow) * (0.4 + 1.2 * Math.max(0, Math.sin(e.time * 0.9 + pole.seed * 6)))) at('flag', pole, 7, 0.1 + 0.22 * r() * smoothstep(3, 14, blow), 1, 'nature');
    // a train below the stairs, every two or three minutes from six until half past one
    const stairs = near('subway'); if (stairs && (e.hour > 5.9 || e.hour < 1.5) && (this.train -= dt) < 0) { this.train = 90 + 110 * r(); at('metro_far', stairs, 9, 0.38, 0, 'bed'); }
    // the hour, by day, as long as the clock runs slowly enough for all strokes to fit in
    const ran = e.hour - this.hour; if (Math.floor(e.hour) !== Math.floor(this.hour) && ran > 0 && ran < dt / 40 && e.hour >= 8 && e.hour < 23) { this.strokes = ((Math.floor(e.hour) + 11) % 12) + 1; this.wait = 0; } this.hour = e.hour;
    if (this.strokes && (this.wait -= dt) <= 0) { const p = near('church'); this.strokes--; this.wait = STROKE; if (p) { const h = s.head.at(p.x, p.z, p.y), x = p.extra ?? 0; d.shot('churchbell', { gain: 0.6 * falloff(h.d + x, 38) * cornerGain(x * 0.5) * (1 - smoothstep(450, SPOT_REACH.church, h.d)), pan: h.pan, dark: Math.min(h.tone, cornerTone(x * 0.5)), rate: LOW, stray: [0, 0.6], echo: 0.5, slap: 0.3, after: h.d / SOUND, late: 1 }); } }
  }
}
