/**
 * What somebody hears on a walk through the city, written down without a browser: bun tools/audio/scenes.ts <folder> [scene…]
 * Real traffic, people and weather run for a while, then every frame that the soundscape would get goes into <folder>/<scene>.json.
 * tools/audio/listen.ts makes sound of it.
 */
import { mkdirSync } from 'node:fs';
import { Director } from '../../src/app/director.ts';
import { Ears } from '../../src/audio/ears.ts';
import { findSpots } from '../../src/audio/spots.ts';
import { findVenues, type VenueKind } from '../../src/audio/venues.ts';
import { rng } from '../../src/core/geo.ts';
import type { SeasonId, WeatherKind } from '../../src/shared/env.ts';
import { CAN } from '../../src/sim/spare.ts';
import { K } from '../../src/world/ground.ts';
import { city } from './city.ts';

export const FPS = 30, SECONDS = 60;
/** Seconds, metres per second, turn in radians per second. */
type Leg = readonly [number, number, number];
/** Walk, look around once, walk on, stop. */
const STROLL: Leg[] = [[22, 1.9, 0], [3, 0, 0], [10, 0, Math.PI / 5], [15, 1.9, 0], [10, 0, 0]], WAIT: Leg[] = [[12, 0, 0], [8, 1.2, 0], [10, 0, Math.PI / 5], [30, 0, 0]], /** Stand there and look around. */ STAND: Leg[] = [[20, 0, 0], [20, 0, Math.PI / 10], [20, 0, 0]];
export interface Walk { title: string; x: number; z: number; yaw: number; hour: number; weather: WeatherKind; season?: SeasonId; plan?: Leg[]; y?: number; /** Day in the calendar. */ date?: number; /** Instead of a place: so many metres from the club, bar or roof nearest to x, z, on the sidewalk; 0 = up on the terrace. */ by?: readonly [VenueKind, number]; /** What it should come to, LUFS from … to, all together and the music alone; listen.ts says whether it does. */ want?: { all?: readonly [number, number]; music?: readonly [number, number] } }
const W = Math.PI / 2, SATURDAY = 20645;
export const SCENES: Record<string, Walk> = {
  quiet: { title: 'Quiet residential street at night', x: -650, z: -1142, yaw: W, hour: 1.2, weather: 'fair' },
  kingbay: { title: 'King and Bay at noon', x: 138, z: -147.5, yaw: W, hour: 12.3, weather: 'fair' },
  dundas: { title: 'Dundas Square in the evening', x: 336, z: -911, yaw: W, hour: 20.5, weather: 'fair' },
  quay: { title: 'Queens Quay in rain', x: -170, z: 771, yaw: W, hour: 16, weather: 'rain' },
  storm: { title: 'Thunderstorm on Front Street', x: -60, z: 157, yaw: W, hour: 18, weather: 'storm' },
  snow: { title: 'Snow at night, Queen and Spadina', x: -1060, z: -521, yaw: W, hour: 22, weather: 'snow', season: 3 },
  cafe: { title: 'Café front with people, Esplanade', x: 512, z: 180, yaw: W, hour: 13, weather: 'clear', plan: WAIT },
  guitar: { title: 'A guitar player on Sankofa Square, early evening', x: 353, z: -925, yaw: W, hour: 18, weather: 'fair', plan: WAIT },
  club: { title: 'Club door at 23:00 on a Saturday, Adelaide Street', x: 0, z: 0, yaw: W, hour: 23, weather: 'fair', plan: WAIT, date: 20645 },
  // music: from the street, at the door, on a roof, below it, and where nobody should hear it
  barstreet: { title: 'Across the street from a bar, Saturday at ten', x: -1060, z: -440, yaw: W, hour: 22, weather: 'fair', plan: STAND, date: SATURDAY, by: ['bar', 13], want: { all: [-27, -21], music: [-32, -25] } },
  bardoor: { title: 'At the door of the same bar', x: -1060, z: -440, yaw: W, hour: 22, weather: 'fair', plan: STAND, date: SATURDAY, by: ['bar', 1.8], want: { all: [-22, -17], music: [-23, -18] } },
  clubdoor: { title: 'At the door of a club, Saturday at half past eleven', x: -457, z: -313, yaw: W, hour: 23.5, weather: 'fair', plan: STAND, date: SATURDAY, by: ['club', 2.2], want: { all: [-20, -15.5], music: [-21, -16] } },
  roof: { title: 'On The Porch, Saturday at ten', x: -584, z: -327, yaw: W, hour: 22, weather: 'fair', plan: STAND, date: SATURDAY, by: ['roof', 0], want: { all: [-18.5, -15.5], music: [-19, -16] } },
  below: { title: 'In the street below it', x: -584, z: -327, yaw: W, hour: 22, weather: 'fair', plan: STAND, date: SATURDAY, by: ['roof', 26], want: { all: [-28, -21], music: [-36, -26] } },
  noon: { title: 'On Lavelle on a Tuesday at one', x: -1676, z: -147, yaw: W, hour: 13, weather: 'fair', plan: STAND, date: SATURDAY - 4, by: ['roof', 0], want: { music: [-31, -25] } },
  tower: { title: 'On KOST, 126 m up, Friday at nine', x: -937, z: -77, yaw: W, hour: 21, weather: 'fair', plan: STAND, date: SATURDAY - 1, by: ['roof', 0], want: { music: [-24, -18] } },
  between: { title: 'Between two clubs next door to each other', x: -566, z: -238, yaw: W, hour: 23.5, weather: 'fair', plan: STAND, date: SATURDAY, by: ['club', 5] },
  far: { title: 'Quiet street, 150 m from the nearest music', x: -650, z: -1142, yaw: W, hour: 22.5, weather: 'fair', date: SATURDAY },
};

const DT = 1 / FPS, WARM = 50;
if (import.meta.main) {
  CAN.rest = true; const [out = '', ...only] = process.argv.slice(2); mkdirSync(out, { recursive: true }); const c = await city(process.env.CITY_ROOT), venues = findVenues(c.buildings, c.patios), clubs = venues.filter((v) => v.club).sort((a, b) => Math.hypot(a.x + 457, a.z + 314) - Math.hypot(b.x + 457, b.z + 314)), k = clubs[0]!; Object.assign(SCENES.club!, { x: k.x + 16, z: k.z });
  await Bun.write(`${out}/venues.json`, JSON.stringify(venues.map((v) => ({ ...v, busy: [...v.busy] }))));
  const best = (x: number, z: number, kinds: (v: (typeof venues)[number]) => boolean) => venues.filter(kinds).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0]!;
  const paved = (x: number, z: number) => { const k = c.kindAt(x, z); return c.heightAt(x, z) < 2.4 && (k === K.Walk || k === K.Plaza || k === K.Board); };
  const free = (x: number, z: number, yaw: number): [number, number] => { for (let i = 0; i < 4000; i++) { const a = i * 2.39996, d = 0.4 * Math.sqrt(i), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (paved(px, pz) && [0, 1, 2, 3].every((q) => c.heightAt(px + Math.cos(q * W) * 1.2, pz + Math.sin(q * W) * 1.2) < 2.4) && Array.from({ length: 20 }, (_, i) => i * 2).filter((q) => c.heightAt(px - Math.sin(yaw) * q, pz - Math.cos(yaw) * q) > 2.4).length === 0) return [px, pz]; } return [x, z]; };
  for (const [name, q] of Object.entries(SCENES)) {
    if (only.length && !only.includes(name)) continue; Math.random = rng(5); const sim = c.sim(), dir = new Director(), e = dir.env; dir.clockRate = 0; dir.setSeason(q.season ?? 1); dir.setWeather(q.weather, true); e.hour = q.hour; if (q.date) e.date = q.date;
    let [x0, z0] = q.by ? [q.x, q.z] : free(q.x, q.z, q.yaw), y0 = q.y ?? 1.7; if (q.by) {
      const [kind, d] = q.by, v = best(q.x, q.z, (o) => o.kind === kind); if (!d) { x0 = v.x + 3; z0 = v.z + 2; y0 = v.y! + 1.7; } else { // a place on the sidewalk with nothing in between, or for a roof the nearest one below it
        let top = Infinity; for (let i = 0; i < 72; i++) for (const e of [d, d * 1.25, d * 1.6]) { const a = (i * Math.PI) / 36, px = v.x + Math.cos(a) * e, pz = v.z + Math.sin(a) * e, free = Array.from({ length: Math.ceil(e) }, (_, k) => c.heightAt(v.x + Math.cos(a) * k, v.z + Math.sin(a) * k)).every((h) => h < 2.4), k = c.kindAt(px, pz); if (c.heightAt(px, pz) > 2.4 || (kind !== 'roof' && !free)) continue; const cost = e + (k === K.Walk || k === K.Plaza ? 0 : 6) + (kind === 'roof' && venues.some((o) => o.kind !== 'roof' && Math.hypot(o.x - px, o.z - pz) < 16) ? 20 : 0); if (cost < top) { top = cost; x0 = px; z0 = pz; } }
      }
    } const me = { x: x0, y: y0, z: z0, yaw: q.yaw, speed: 0, dist: 0, mode: 'walk' as const, running: false, airborne: false, footing: null }, ears = new Ears(c.streets, c.kindAt, venues, c, findSpots(c.streets, c.patios, c.heightAt)), lines: string[] = [], seen = new Map<string, number>(); let left = 0, leg = -1; const plan = q.plan ?? STROLL;
    for (let f = -WARM * FPS; f < SECONDS * FPS; f++) {
      if (f >= 0) { while (left <= 0 && leg < plan.length - 1) left += plan[++leg]![0]; left -= DT; const [, v, turn] = plan[leg]!; me.yaw += turn * DT; me.speed += (v - me.speed) * 0.2; const nx = me.x - Math.sin(me.yaw) * me.speed * DT, nz = me.z - Math.cos(me.yaw) * me.speed * DT; if (c.heightAt(nx, nz) > 2.4) me.speed = 0; else { me.dist += Math.hypot(nx - me.x, nz - me.z); me.x = nx; me.z = nz; } }
      dir.update(DT); e.hour = q.hour; sim.update(DT, me, e); const a = ears.hear(DT, me, e, sim as never); if (f < 0) continue; for (const v of a.events) seen.set(v.kind, (seen.get(v.kind) ?? 0) + 1); lines.push(JSON.stringify({ ...a, venues: a.venues!.map((v) => ({ ...v, busy: [...v.busy] })), env: e }, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v)));
    }
    await Bun.write(`${out}/${name}.json`, `[${lines.join(',\n')}]`); const a = JSON.parse(lines.at(-1)!); console.log(`${name.padEnd(8)} from ${x0.toFixed(0)},${z0.toFixed(0)} to ${me.x.toFixed(0)},${me.z.toFixed(0)}  ${a.surface}, ${a.vehicles.length} vehicles near, crowd ${a.crowd}, lake ${a.lake}, rain ${e.rain.toFixed(2)}, wind ${e.wind.toFixed(1)}, ${e.temperature.toFixed(0)} °C, ${(() => { const n = best(me.x, me.z, () => true); return `nearest music ${Math.hypot(n.x - me.x, n.z - me.z).toFixed(0)} m (${n.kind}, ${n.music})`; })()}, events ${[...seen].map((v) => v.join(' ')).join(', ') || 'none'}`);
  }
  process.exit(0);
}
