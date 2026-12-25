/** Parks, squares, gardens and beaches by name (tools/data/parks.ts): a few kilobytes, so that the map can write them down and the search can find them. */
import { ask } from '../shared/ask.ts';
import { at } from '../shared/at.ts';
import type { Place } from './api.ts';

export interface Park { name: string; /** What it is, in a word or three. */ kind: string; /** Where its name has the most room. */ x: number; z: number; /** m² */ area: number; /** Coarse outline, x and z in turns. */ ring: number[] }
export interface ParksFile { version: number; attribution: string; parks: Park[] }
/** Metres from a point to an outline, 0 inside. */
export function away(ring: readonly number[], x: number, z: number): number {
  let d = Infinity, inside = false; for (let i = 0, n = ring.length, j = n - 2; i < n; j = i, i += 2) {
    const ax = ring[j]!, az = ring[j + 1]!, bx = ring[i]!, bz = ring[i + 1]!, ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(ax + ex * t - x, az + ez * t - z)); if (bz > z !== az > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) inside = !inside;
  } return inside ? 0 : d;
}
/** Whether a well-known place is this very park: then one name on the map is enough for both. */
export const isPark = (p: Park, q: Place): boolean => (p.name === q.name || p.name === `${q.name} Park`) && away(p.ring, q.pin?.[0] ?? q.x, q.pin?.[1] ?? q.z) < 60;
/** Nobody has to wait for them, and without them there is still a map. */
export const fetchParks = (): Promise<Park[]> => ask(at('/data/parks.json')).then((r) => (r.ok ? (r.json() as Promise<ParksFile>) : null)).then((f) => f?.parks ?? []).catch(() => []);
