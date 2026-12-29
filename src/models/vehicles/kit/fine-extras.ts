/** What each kind of vehicle has on its bumpers and windows besides, on the finest level (fine.ts): sensors, tow covers, side markers, tail pipes, a wiper behind, washer jets. */
import { Geo, v3, type V2, type V3 } from '../../../core/geo.ts';
import type { Body } from './body.ts';
import { oval, patchOn, pipe } from './fine-parts.ts';
import { turned } from './fine.ts';
import { FM, VM } from './mats.ts';
import { mix } from './math.ts';
import { barProfile, pod, sweep } from './parts.ts';

interface Extras {
  /** Parking sensors: distances from the middle, height. */ back?: [x: number[], y: number]; front?: [x: number[], y: number];
  /** Cover over the thread for a towing eye. */ tow?: [front: V2 | null, back: V2 | null];
  /** Tail pipes (x, y, half width, half height), on both sides unless `one`; `under` = how far in from the skin the mouth ends. */ pipes?: { at: [number, number, number, number][]; under: number; one?: 1 | -1; e?: number; mat?: number; long?: number }; /** Colour of the sensors, unless it is that of the body. */ dot?: number;
  /** Height of the side markers in front of the front wheels and behind the rear ones. */ marks?: V2;
  /** Wiper behind: height of its pivot, how far the blade reaches. */ wipe?: V2; jets?: boolean;
}
const SALOON: Extras = { back: [[0.2, 0.56], 0.575], front: [[0.63], 0.565], tow: [[0.415, 0.572], [0.38, 0.525]], pipes: { at: [[0.512, 0.3, 0.072, 0.0235]], under: -0.002, e: 3.2 }, marks: [0.6, 0.6], jets: true };
const WAGON: Extras = { back: [[0.22, 0.6], 0.645], front: [[0.72], 0.66], tow: [[0.56, 0.62], [0.42, 0.612]], pipes: { at: [[0.62, 0.285, 0.046, 0.032]], under: 0.002, e: 2.4 }, wipe: [1.185, 0.4], marks: [0.66, 0.66], jets: true };
const TABLE: Record<string, Extras> = {
  sedan: SALOON, taxi: SALOON, suv: WAGON, police: { ...WAGON, back: [[0.22, 0.6], 0.63], pipes: { at: [[0.62, 0.3, 0.046, 0.032]], under: 0.002, e: 2.4 }, wipe: [1.245, 0.4] },
  hatch: { back: [[0.2, 0.55], 0.55], front: [[0.6], 0.55], tow: [[0.5, 0.56], [0.36, 0.48]], pipes: { at: [[0.505, 0.298, 0.062, 0.0225]], under: -0.002, e: 3.2 }, wipe: [1.035, 0.36], marks: [0.58, 0.58], jets: true },
  tallhatch: { back: [[0.2, 0.52], 0.56], front: [[0.58], 0.55], tow: [[0.48, 0.56], [0.36, 0.54]], pipes: { at: [[0.46, 0.232, 0.03, 0.03]], under: 0.02, one: 1, mat: VM.steel }, wipe: [1.09, 0.34], marks: [0.6, 0.6], jets: true },
  pickup: { back: [[0.36, 0.76], 0.6], pipes: { at: [[0.62, 0.36, 0.036, 0.036]], under: 0.06, one: 1, mat: VM.steel, long: 1.1 }, dot: VM.trim, marks: [0.72, 0.72], jets: true },
  van: { back: [[0.3, 0.72], 0.52], pipes: { at: [[0.55, 0.262, 0.03, 0.03]], under: 0.08, one: -1, mat: VM.steel, long: 1.1 }, dot: VM.trim, marks: [0.62, 0.62], jets: true },
  electric: { back: [[0.2, 0.56], 0.56], front: [[0.6], 0.5], tow: [[0.48, 0.5], [0.38, 0.49]], marks: [0.52, 0.58], jets: true }, crossover: { back: [[0.2, 0.6], 0.66], front: [[0.62], 0.56], tow: [[0.5, 0.56], [0.4, 0.59]], marks: [0.62, 0.68], jets: true }, fastback: { back: [[0.2, 0.6], 0.67], front: [[0.62], 0.56], tow: [[0.5, 0.56], [0.4, 0.6]], marks: [0.68, 0.68], jets: true },
  supergt: { back: [[0.24, 0.62], 0.56], tow: [null, [0.42, 0.5]] }, supercar: { back: [[0.7], 0.52], pipes: { at: [[0.36, 0.5, 0.05, 0.05]], under: 0.004 } },
  chauffeur: { back: [[0.22, 0.62], 0.605], front: [[0.72], 0.69], tow: [null, [0.42, 0.585]], pipes: { at: [[0.6, 0.35, 0.062, 0.03]], under: -0.002, e: 3 }, wipe: [1.285, 0.42], marks: [0.72, 0.72], jets: true },
};
type On = (a: number, b: number) => { p: V3; n: V3 };
/** A thin line along a closed outline, as between a cover and what surrounds it. */
function outline(g: Geo, on: On, l: V2[], w: number): void { g.use(VM.gap); const id = l.map(([a, b]) => [1, 1 - w / Math.hypot(a, b)].map((k) => { const h = on(a * k, b * k); return g.v(v3.add(h.p, v3.scale(h.n, 0.0007)), h.n); })); id.forEach((q, i) => { const r = id[(i + 1) % id.length]!; turned(g, q[0]!, r[0]!, r[1]!); turned(g, q[0]!, r[1]!, q[1]!); }); }

export function extras(b: Body, g: Geo, id: string, /** foot of the windscreen: z in the middle, how much farther back towards the sides */ foot?: { z0: number; bow: number }): void {
  const k = TABLE[id], s = b.s; if (!k) return;
  const at = (x: number, y: number, rear: boolean): On => (a, c) => { const X = x + a, h = s.face(Math.abs(X), y + c, rear), m = X < 0 ? -1 : 1; return { p: [h.p[0] * m, h.p[1], h.p[2]], n: [h.n[0] * m, h.n[1], h.n[2]] }; };
  for (const [rear, q] of [[true, k.back], [false, k.front]] as const) if (q) for (const x of q[0]) for (const m of [1, -1]) { const on = at(x * m, q[1], rear); patchOn(g, on, oval(0.0125, 0.0125, 18), VM.trim, 0.0008); patchOn(g, on, oval(0.0096, 0.0096, 18), k.dot ?? b.paint, 0.0014, 0.25, 2); }
  for (const [rear, q] of [[false, k.tow?.[0]], [true, k.tow?.[1]]] as const) if (q) outline(g, at(q[0], q[1], rear), oval(0.036, 0.031, 24, 5), 0.0016);
  if (k.marks) for (const m of [1, -1]) k.marks.forEach((y, i) => { const z = i ? b.d.zR + b.d.archR + 0.17 : b.d.zF - b.d.archR - 0.13, on: On = (a, c) => { const h = s.flank(z + a, y + c); return { p: [h.p[0] * m, h.p[1], h.p[2]], n: [h.n[0] * m, h.n[1], h.n[2]] }; }; patchOn(g, on, oval(0.052, 0.0155, 26, 5), VM.gap, 0.0008); patchOn(g, on, oval(0.05, 0.0135, 26, 5), i ? FM.red : FM.amber, 0.0016, 0.3, 2); });
  const t = k.pipes; if (t) for (const [x, y, rx, ry] of t.at) for (const m of t.one ? [t.one] : [1, -1]) { const z = Math.min(...[-rx, 0, rx].map((d) => s.face(x + d, Math.max(y, 0.25), true).p[2])); pipe(g, [x * m, y, z - t.under + 0.012], [rx, ry], { ...(t.e ? { e: t.e } : {}), long: t.long ?? 0.2, slant: -ry * 0.25, ...(t.mat !== undefined ? { mat: t.mat } : {}) }); }
  if (k.wipe) { // rests along the lower edge of the window
    const [y0, reach] = k.wipe, P = (x: number, y: number, up: number): V3 => { const h = at(0, 0, true)(x, y); return v3.add(h.p, v3.scale(h.n, up)); }, n: V3 = s.face(0, y0, true).n, y = (q: number): number => y0 + mix(0, 0.05, Math.min(1, q * 1.6));
    g.use(VM.trim).cylinder(P(0, y0, -0.004), P(0, y0, 0.026), 0.021, 0.0175, 20, 'top'); g.use(VM.gap); sweep(g, Array.from({ length: 7 }, (_, i) => P(-reach * 0.55 * (i / 6), y(i / 6 * 0.55), 0.022)), n, (q) => barProfile(mix(0.026, 0.011, q), 0.011, 0.003), { flat: false });
    const blade = (u: number, up: number): V3 => P(mix(-reach * 0.12, -reach, u), y(0.55) + 0.006 - 0.004 * u, up); sweep(g, Array.from({ length: 9 }, (_, i) => blade(i / 8, 0.0065)), n, barProfile(0.0045, 0.011), {}); sweep(g, Array.from({ length: 9 }, (_, i) => blade(i / 8, 0.0145)), n, barProfile(0.011, 0.007, 0.002), { flat: false });
  }
  if (k.jets && foot) for (const x of [-0.3, 0.3]) { const z = foot.z0 + foot.bow * x * x - 0.115, q = (dz: number, rx: number, ry: number): { c: V3; r: V2 } => ({ c: v3.add(s.over(x, z + dz).p, [0, 0.0005, 0]), r: [rx, ry] }); g.use(VM.trim); pod(g, [q(-0.016, 0.0004, 0.0004), q(-0.012, 0.007, 0.003), q(0, 0.0105, 0.0058), q(0.01, 0.0095, 0.0062), q(0.013, 0.0004, 0.0004)], 12); }
}
