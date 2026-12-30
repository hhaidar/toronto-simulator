/**
 * What has happened to a vehicle: blows, and the state of everything that can break. Plain numbers, so that a worker can make a body out of them (shape.ts) and the page can tell from them
 * how it drives and what one hears.
 */
import { VT } from '../sim/types.ts';

/** One place where something has pressed the body in. In the coordinates of the model: x to the right, -z ahead. */
export interface Blow {
  /** Where, on the outline. */ x: number; z: number; /** The way into the body, of length 1. */ nx: number; nz: number;
  /** Metres pressed in, and half the width that is pressed. */ d: number; w: number;
  /** Middle and half height of what has pressed: a wall reaches from the road to above the hood, a bumper does not. */ y: number; h: number;
  /** Sets the folds. */ seed: number;
}
/** 0 whole. Bumpers: 1 hangs at one end (2: at the other one), 3 gone. Hood and boot lid: 1 bent and ajar, 3 gone. Lamps and panes: 1 broken; the windscreen 1 cracked, 2 cracked all over. Mirrors: 3 gone. Tyres: 1 flat. */
export type State = 0 | 1 | 2 | 3;
export const PARTS = ['bumperF', 'bumperR', 'hood', 'trunk', 'mirrorL', 'mirrorR', 'lampFL', 'lampFR', 'lampRL', 'lampRR', 'screen', 'back', 'sideFL', 'sideFR', 'sideRL', 'sideRR', 'tyreFL', 'tyreFR', 'tyreRL', 'tyreRR'] as const;
export type Part = (typeof PARTS)[number];
export interface Wreck { blows: Blow[]; parts: Partial<Record<Part, State>>; /** where the windscreen was hit first, -1 to 1 */ star: number; /** Has broken loose, but whatever hit it still presses it on: to the eye it stays as it was until there is room, see `free` in strike.ts. */ held?: Partial<Record<Part, State>> }
/** What one sees of a part. */
export const shown = (w: Wreck, k: Part): State => w.held?.[k] ?? w.parts[k] ?? 0;
export const whole = (): Wreck => ({ blows: [], parts: {}, star: 0.3 });

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
/**
 * How far a body gives way. Force per metre of width grows with the depth, A + B·C; the energy is the area below it, with what is only bent for a moment, A²/2B, on top. Values of an ordinary car
 * in front, in kN and metres, a little softer than what crash tests find, because in a game nobody drives at 60 miles an hour into a wall; its sides are softer, trucks and buses stiffer.
 */
const A = 42, B = 265;
export const STIFF: Partial<Record<number, number>> = { [VT.Pickup]: 1.35, [VT.Van]: 1.4, [VT.BoxTruck]: 2.4, [VT.Bus]: 2.8, [VT.Ambulance]: 1.9, [VT.FireEngine]: 3.6, [VT.Police]: 1.2, [VT.Chauffeur]: 1.3, [VT.Suv]: 1.1 };
/** Metres that a beam behind the skin carries a blow to the sides, so that a thin post meets more than itself. */ const BEAM = 0.35;
/** `energy` in kJ over `width` metres. */
export function depth(energy: number, width: number, stiff = 1): number { const a = A * stiff, b = B * stiff, e = energy / (width + BEAM * Math.max(0, 1 - width)) - (a * a) / (2 * b); return e <= 0 ? 0 : (-a + Math.sqrt(a * a + 2 * b * e)) / b; }

/** A new blow on top of the others: close to an old one it makes that one deeper and wider. Depths do not add up, the energy that made them does. */
export function press(l: Blow[], b: Blow, most: number): Blow {
  for (const o of l) {
    if (o.nx * b.nx + o.nz * b.nz < 0.7 || Math.hypot(o.x - b.x, o.z - b.z) > 0.35 + 0.5 * (o.w + b.w)) continue;
    const t = o.nx * (b.z - o.z) - o.nz * (b.x - o.x), lo = Math.min(-o.w, t - b.w), hi = Math.max(o.w, t + b.w), k = b.d / (o.d + b.d || 1), m = (lo + hi) / 2 * k; // (sideways to the blow)
    o.x += -o.nz * m; o.z += o.nx * m; o.w = Math.min((hi - lo) / 2, Math.max(o.w, b.w) * 1.35); o.d = Math.min(most, Math.hypot(o.d, b.d)); const top = Math.max(o.y + o.h, b.y + b.h), low = Math.min(o.y - o.h, b.y - b.h); o.y = (top + low) / 2; o.h = (top - low) / 2;
    const nx = o.nx + b.nx * k, nz = o.nz + b.nz * k, n = Math.hypot(nx, nz); o.nx = nx / n; o.nz = nz / n; return o;
  }
  if (l.length >= 8) { let k = 0; l.forEach((o, i) => { if (o.d < l[k]!.d) k = i; }); if (l[k]!.d > b.d) return l[k]!; l.splice(k, 1); }
  b.d = clamp(b.d, 0, most); l.push(b); return b;
}
