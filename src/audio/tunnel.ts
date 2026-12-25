/** What of the subway reaches somebody's ears: how deep they are, the trains around them and what their doors do. */
import { metroLocal, type MetroFile } from '../shared/metro.ts';
import { nearest, type MetroTrain, type MetroTrains } from '../sim/metro-trains.ts';
import type { MetroSound } from './under.ts';

/** `aboard`: the car somebody stands in, -1 none. Null up in the street. */
export function hear(file: MetroFile, T: MetroTrains, me: { x: number; y: number; z: number }, aboard: number): MetroSound | null {
  const deep = Math.max(0, Math.min(1, (1.2 - me.y) / 3.6)); if (!deep) return null; const mine = T.of(aboard), S = file.stations, near = S[nearest(S, me.x, me.z)]!;
  // the point of the train next to the ears
  const spot = (t: MetroTrain) => { let c = t.cars[0]!, d = Infinity; for (const q of t.cars) { const e = Math.hypot(q.x - me.x, q.z - me.z); if (e < d) { d = e; c = q; } } const lz = Math.max(-11, Math.min(11, c.s * (me.x - c.x) + c.c * (me.z - c.z))), x = c.x + c.s * lz, z = c.z + c.c * lz, [s] = metroLocal(near, x, z); return { id: t.id, x, y: c.y + 1.4, z, v: t.v, far: Math.max(0, Math.min(1, (Math.abs(s) - near.half - 4) / 26)), d: Math.hypot(x - me.x, z - me.z) }; };
  return { deep, ride: mine ? spot(mine) : null, trains: T.close.map(spot).filter((q) => q.d < 260).sort((a, b) => a.d - b.d), hall: Math.hypot(near.x - me.x, near.z - me.z) < 90 ? 1 : 0, events: T.events.filter((e) => e.kind !== 'turn' && e.kind !== 'leave').map((e) => ({ kind: e.kind, ...spot(e.train), mine: e.train === mine })) };
}
