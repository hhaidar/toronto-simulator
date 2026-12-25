/**
 * The tables that cafés put out under the City's licences (`patio_set` and `patio_umbrella` in streets.json) as patios like those of patios.json: each café has cloth of its own colour,
 * guests sit at some of the tables, and in the rain the chairs are stacked and the umbrellas furled. Page and worker both add them, so that the chairs have the same numbers.
 */
import { hash2 } from '../sim/util.ts';
import type { StreetsFile } from './city-types.ts';
import { CURB_H } from './geo-ref.ts';
import { addLandmarkTables } from './landmark-tables.ts';
import { clearTables } from './own-ground.ts';
import type { PatiosFile } from './patios-types.ts';

/** From the middle of a table to the middle of a chair, as in ../models/props/patio.ts. */ const CHAIR = 0.6;
/** Tables closer than this belong together. */ const REACH = 3.2;
const CLOTH = ['um_cream', 'um_red', 'um_navy', 'um_cream', 'um_yellow', 'um_navy', 'um_red', 'um_cream'];

export function addTables(file: PatiosFile, furniture: StreetsFile['furniture']): void {
  clearTables(furniture); const sets = furniture.filter((f) => f[0] === 'patio_set'), shades = furniture.filter((f) => f[0] === 'patio_umbrella'), done = new Uint8Array(sets.length); let band = file.seats.reduce((a, s) => Math.max(a, s.band), 0) + 1;
  const put = (set: Record<string, number[][]>, id: string, x: number, z: number, yaw: number): void => { (set[id] ??= []).push([x, CURB_H, z, yaw]); };
  for (let i = 0; i < sets.length; i++) {
    if (done[i]) continue; const row = [i]; done[i] = 1; for (let k = 0; k < row.length; k++) for (let j = 0; j < sets.length; j++) if (!done[j] && Math.hypot(sets[j]![1] - sets[row[k]!]![1], sets[j]![2] - sets[row[k]!]![2]) < REACH) { done[j] = 1; row.push(j); }
    const [, x0, z0, turn] = sets[i]!, far = sets[row[row.length - 1]!]!, seed = Math.round(x0 * 4) * 7919 + Math.round(z0 * 4), h = (k: number): number => hash2(seed, 611 + k), long = Math.hypot(far[1] - x0, far[2] - z0);
    // chairs face each other along the front, which is where the row runs
    const tx = long > 1 ? (far[1] - x0) / long : Math.cos(turn), tz = long > 1 ? (far[2] - z0) / long : -Math.sin(turn), yaw = Math.atan2(-tz, tx), model = h(0) < 0.5 ? 'two' : 'four', cloth = CLOTH[Math.floor(h(1) * CLOTH.length)]!, liked = h(2) < 0.75, before = file.seats.length;
    row.forEach((n, k) => {
      const [, x, z] = sets[n]!; put(file.open, model, x, z, yaw); put(file.shut, `${model}_shut`, x, z, yaw);
      if (shades.some((s) => Math.hypot(s[1] - x, s[2] - z) < 0.2)) { put(file.open, cloth, x, z, yaw); put(file.shut, 'um_shut', x, z, yaw); }
      if (!liked || h(10 + k) > 0.6) return; const b = band++, pair = [[tx, tz], [-tx, -tz], ...(model === 'four' && h(40 + k) < 0.4 ? [[-tz, tx]] : [])]; for (const [ax, az] of pair as [number, number][]) file.seats.push({ x: x + ax * CHAIR, z: z + az * CHAIR, yaw: Math.atan2(ax, az), kind: 0, band: b });
    });
    const seats = file.seats.length - before; if (seats) { const m = sets[row[Math.floor(row.length / 2)]!]!; file.places.push({ name: '', x: Math.round(m[1]), z: Math.round(m[2]), kind: 'tables', seats }); }
  }
  addLandmarkTables(file);
}
