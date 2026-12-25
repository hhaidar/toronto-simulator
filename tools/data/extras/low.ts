/** What hangs over the streetcar tracks: where a bridge is so low that the contact wire has to duck, and how high its underside is, to hang the wire from. */
import { WIRE_Y } from '../../../src/world/wire-height.ts';
import type { Corridor } from './corridor.ts';
import type { Scene } from './scene.ts';
import { r2 } from '../streets-geom.ts';

/** From the wire to the concrete above it (m): room for the insulator. */
const GAP = 0.17;
/** Undersides higher than this are of no use for hangers. */
const REACH = 8;
/** Two bridges closer than this are one for the wire (m). */
const SHORT = 20;
const CELL = 0.5, STRUCTURE = /^(building|ground|landmark|expressway)/;

export interface Ceiling { /** For ExtrasFile.low. */ low: number[][]; /** Height of the underside right above a point of the track. */ over(x: number, z: number): number | null }

export function ceilings(scene: Scene, way: Corridor): Ceiling {
  const lowest = new Map<number, number>(), key = (i: number, j: number): number => (i + 8192) * 16384 + j + 8192;
  for (const t of scene.things) if (STRUCTURE.test(t.what)) way.touch(t, 3.7, REACH, (x, y, z) => { if (way.pan.at(x, z) > 110) return; const k = key(Math.floor(x / CELL), Math.floor(z / CELL)), v = lowest.get(k); if (v === undefined || y < v) lowest.set(k, y); }, 0.3);
  const over = (x: number, z: number): number | null => { let y = Infinity; const i = Math.floor(x / CELL), j = Math.floor(z / CELL); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) y = Math.min(y, lowest.get(key(i + a, j + b)) ?? Infinity); return y < REACH ? y : null; };
  // spots that force the wire down, gathered into boxes
  const tight = new Set([...lowest].filter(([, y]) => y < WIRE_Y + GAP).map(([k]) => k)), low: number[][] = [], N = 8;
  for (const first of tight) {
    tight.delete(first); const todo = [first]; let i0 = 1e9, j0 = 1e9, i1 = -1e9, j1 = -1e9, y = Infinity;
    while (todo.length) { const k = todo.pop()!, i = Math.floor(k / 16384), j = k % 16384; i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); y = Math.min(y, lowest.get(k)!); for (let a = -N; a <= N; a++) for (let b = -N; b <= N; b++) { const q = (i + a) * 16384 + j + b; if (tight.delete(q)) todo.push(q); } }
    low.push([(i0 - 8192) * CELL - 0.5, (j0 - 8192) * CELL - 0.5, (i1 - 8191) * CELL + 0.5, (j1 - 8191) * CELL + 0.5, y - GAP].map(r2));
  }
  // a wire does not climb and duck again within a few metres
  for (let i = 0; i < low.length; i++) for (let j = i + 1; j < low.length; j++) { const a = low[i]!, b = low[j]!; if (Math.hypot(Math.max(0, a[0]! - b[2]!, b[0]! - a[2]!), Math.max(0, a[1]! - b[3]!, b[1]! - a[3]!)) > SHORT) continue; low[i] = [Math.min(a[0]!, b[0]!), Math.min(a[1]!, b[1]!), Math.max(a[2]!, b[2]!), Math.max(a[3]!, b[3]!), Math.min(a[4]!, b[4]!)]; low.splice(j, 1); i = -1; break; }
  return { low, over };
}
