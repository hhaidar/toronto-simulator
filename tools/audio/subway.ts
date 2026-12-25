/** A walk down into the subway for tools/audio/listen.ts: bun tools/audio/subway.ts <folder>. Down the stairs at Queen, a train comes in, one steps in, rides to King and walks up again. */
import { mkdirSync } from 'node:fs';
import { Director } from '../../src/app/director.ts';
import { Ears } from '../../src/audio/ears.ts';
import { findSpots } from '../../src/audio/spots.ts';
import { hear } from '../../src/audio/tunnel.ts';
import { findVenues } from '../../src/audio/venues.ts';
import { rng } from '../../src/core/geo.ts';
import { DECK, flightRun, flightY, metroWorld, type MetroFile, type MetroStation } from '../../src/shared/metro.ts';
import { MetroTrains, type MetroTrain } from '../../src/sim/metro-trains.ts';
import { city } from './city.ts';
import { FPS } from './scenes.ts';

const out = process.argv[2] ?? '', DT = 1 / FPS, K = 1; mkdirSync(out, { recursive: true }); Math.random = rng(5); const c = await city(process.env.CITY_ROOT), venues = findVenues(c.buildings, c.patios), file = (await Bun.file(import.meta.dir + '/../../public/data/metro.json').json()) as MetroFile, T = new MetroTrains(file, 3), dir = new Director(), e = dir.env; dir.clockRate = 0; dir.setSeason(1); dir.setWeather('fair', true); e.hour = 17;
await Bun.write(`${out}/venues.json`, JSON.stringify(venues.map((v) => ({ ...v, busy: [...v.busy] }))));
type P = [number, number, number]; const at = (id: string) => file.stations.findIndex((s) => s.id === id), A = at('queen'), B = at('king'), door = (s: MetroStation, off: number): P => { const [x, z] = metroWorld(s, 0, s.stops[K]!.t + s.stops[K]!.side * off); return [x, s.platform, z]; };
/** The stairs from the street, then straight on through whatever is there: for the ears that is good enough. */ const down = (s: MetroStation): P[] => { const f = s.flights[s.entrances[0]!.flight]!, n = flightRun(f), l: P[] = [-9, 0].map((d) => [f.x + f.dx * d, 0.15, f.z + f.dz * d]); for (let d = 1; d <= n; d++) l.push([f.x + f.dx * d, flightY(f, d), f.z + f.dz * d]); const [x, , z] = l.at(-1)!, y = l.at(-1)![1], q = door(s, 3); for (let k = 1; k <= 10; k++) l.push([x + ((q[0] - x) * k) / 10, y + ((q[1] - y) * Math.max(0, k - 5)) / 5, z + ((q[2] - z) * k) / 10]); return l; };
const sim = c.sim(), first = down(file.stations[A]!), me = { x: first[0]![0], y: 1.83, z: first[0]![2], yaw: 0, speed: 0, dist: 0, mode: 'walk' as const, running: false, airborne: false, footing: null }, ears = new Ears(c.streets, c.kindAt, venues, c, findSpots(c.streets, c.patios, c.heightAt)), lines: string[] = [], says: string[] = [];
let way = first, t: MetroTrain | null = null, state = 'down', wait = 0; for (let f = -40 * FPS; f < 150 * FPS; f++) {
  dir.update(DT); e.hour = 17; if (f >= 0) {
    if (way.length) { const g = way[0]!, dx = g[0] - me.x, dy = g[1] + 1.68 - me.y, dz = g[2] - me.z, d = Math.hypot(dx, dy, dz), s = Math.min(d, 1.9 * DT); if (Math.hypot(dx, dz) > 0.1) me.yaw = Math.atan2(-dx, -dz); if (d > 1e-6) { me.x += (dx * s) / d; me.y += (dy * s) / d; me.z += (dz * s) / d; } me.dist += s; me.speed = 1.9; if (d < 0.05) way.shift(); } else me.speed = 0;
    if (!T.awake && me.y < 0) { T.wake(A, 17); says.push(`${(f / FPS).toFixed(0)} s down`); } T.update(DT, 17, null); T.close.length = 0; T.close.push(...T.list);
    if (state === 'down' && !way.length) { const q = T.at(A, K); if (q && q.state === 'open' && (wait += DT) > 6) { t = q; way = [door(file.stations[A]!, 0)]; state = 'in'; says.push(`${(f / FPS).toFixed(0)} s in`); } } else if (state === 'in' && !way.length && t) { const m = t.cars[2]!; me.x = m.x; me.y = m.y + DECK + 1.68; me.z = m.z; me.yaw = m.yaw; if (t.to === B && t.state === 'open' && t.t > 1) { way = [door(file.stations[B]!, 3), ...down(file.stations[B]!).reverse()]; state = 'up'; says.push(`${(f / FPS).toFixed(0)} s out`); } }
  }
  sim.update(DT, me, e); const a = ears.hear(DT, me, e, sim as never); if (f < 0) continue; a.metro = T.awake && me.y < 1.2 ? hear(file, T, me, state === 'in' && !way.length && t ? (t.cars[2]!.id ?? -1) : -1) : null; if ((a.metro?.deep ?? 0) > 0.6) a.surface = a.metro!.ride ? 'metal' : 'stone'; lines.push(JSON.stringify({ ...a, venues: a.venues!.length > 40 ? undefined : a.venues, env: e }, (_, v) => (typeof v === 'number' ? +v.toFixed(4) : v)));
}
await Bun.write(`${out}/subway.json`, `[${lines.join(',\n')}]`); console.log(`subway: ${says.join(', ')}, ends ${state}`); process.exit(0);
