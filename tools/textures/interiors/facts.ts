/**
 * What the city has to know of a room besides its pictures: where people are and what they do, where the doors go, what there is only one of. This needs no picture and no graphics
 * chip, only the model, so it can change without tracing anything again: `build.ts spots`.
 */
import type { Ride } from '../../../src/shared/rides.ts';
import type { LayerMeta } from './layers.ts';
import { ROOMS } from './rooms.ts';
import type { Spot } from './scene.ts';

/** A drawing board that draws nothing. */
const board: unknown = new Proxy({} as Record<string | symbol, unknown>, {
  get: (t, k) => (k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : k === 'measureText' ? () => ({ width: 50 }) : /Gradient|Pattern/.test(String(k)) ? () => ({ addColorStop: () => undefined, setTransform: () => undefined }) : k in t ? t[k] : () => undefined),
  set: (t, k, v) => { t[k] = v; return true; },
});
/** Nobody just stands about: staff keep an eye on the room, who stands before somebody behind a counter orders, on a treadmill one runs, among goods one looks at them, and the rest wait for something. */
function tasks(name: string, l: readonly Spot[]): Spot[] {
  const goods = l.filter((s) => s.kind === 'browse').length > 2; return l.map((s) => { if (s.kind !== 'stand') return s; if (s.staff) return { ...s, kind: 'guard' }; if (name === 'gym' && s.y > 0.1) return { ...s, kind: 'run' };
    const over = l.some((q) => { const dx = q.x - s.x, dz = q.z - s.z, d = Math.hypot(dx, dz); return q.staff && (q.kind === 'counter' || q.kind === 'work') && d < 2.3 && (dx * Math.sin(s.yaw) - dz * Math.cos(s.yaw)) / d > 0.75; }); return { ...s, kind: over ? 'order' : goods ? 'browse' : 'wait' }; });
}
export interface RoomPlaces { spots: Spot[]; shows?: [number, number, number, number][]; way?: number; once?: [number, number, number?][]; rides?: Ride[] }
export function placesOf(name: string): RoomPlaces | null {
  const make = ROOMS[name]; if (!make) return null; const g = globalThis as { document?: unknown }, had = g.document; g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => board }) };
  try { const R = make(new Proxy({}, { get: () => ({ metres: 1, mean: [0.5, 0.5, 0.5], rough: 0.5 }) }) as Record<string, LayerMeta>); return { spots: tasks(name, R.spots), ...(R.shows.length ? { shows: R.shows.map((s) => s.map((v) => Math.round(v * 1000) / 1000) as typeof s) } : {}), ...(R.way ? { way: R.way } : {}), ...(R.once.length ? { once: R.once } : {}), ...(R.rides.length ? { rides: R.rides } : {}) }; } finally { g.document = had; }
}
