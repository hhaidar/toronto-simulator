/**
 * Numbers on railway cars. The shader writes them (blindAt in src/render/wgsl/blinds.wgsl), so that no two cars of a train carry the same one: which number it is comes in the colour of the
 * instance, one of 64 for each kind of car, and the simulation (src/sim/trains.ts) deals them out. Ranges as in the lists of the fleets: engines 600 to 666 without 647, which was rebuilt into another
 * type; coaches of the series 2500 to 2857; cars with a cab 300 to 363; the airport train 1001 to 1012 at the ends and 3001 to 3006 in the middle.
 */
import type { Geo, V3 } from '../../../core/geo.ts';
import { defineMaterial } from '../../../core/materials.ts';
import { sheet } from './blinds.ts';
import type { Body } from './body.ts';

const run = (...spans: [number, number][]): number[] => spans.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
/** 64 of a list, spread over all of it, or the list again and again if it is shorter. */
const pick = (l: number[]) => Array.from({ length: 64 }, (_, i) => { const n = l.length < 64 ? l[i % l.length]! : l[Math.floor((i * l.length) / 64)]!; return { rgb: [(n & 255) / 255, (n >> 8) / 255, 0] as [number, number, number], w: 1 }; });
export const FLEET_TINTS = {
  engine: pick(run([600, 646], [648, 666])), coach: pick(run([2500, 2560], [2600, 2661], [2700, 2857])), cab: pick(run([300, 363])), airEnd: pick(run([1001, 1012])), airMid: pick(run([3001, 3006])),
};
const paint = (n: string, color: V3) => defineMaterial(`vehicle.fleet.${n}`, { color, rough: 0.03, plate: true });
/** The paint around the number, the same as in mats.ts. */
export const ON = { green: paint('green', [0.02, 0.47, 0.32]), white: paint('pale', [0.86, 0.87, 0.87]), black: paint('board', [0.018, 0.018, 0.02]), mask: paint('mask', [0.16, 0.17, 0.185]), silver: paint('silver', [0.6, 0.61, 0.62]), taxi: paint('taxi', [0.93, 0.36, 0.06]) };
/** What the figures are written in; the places in SHOW after those of the streetcars. */
export const INK = { white: 6, green: 7, dark: 8, /** white, and the number is one of the car's own, not its tint */ own: 9 } as const;
const word = (digits: number, h: number): [number, number] => [h * (0.7 * digits + 0.08), h * 1.1];

/** On both flanks: middle of the number at z on the right-hand side, `lean` further back on the left; h = height of a figure. */
export function flankNumber(g: Geo, b: Body, z: number, y: number, h: number, digits: number, ink: number, on: number, lean = 0): void {
  for (const s of [1, -1] as const) sheet(g, (u, v) => { const q = b.s.flank(z + (s < 0 ? lean : 0) - s * u, y + v); return { p: [q.p[0] * s, q.p[1], q.p[2]], n: [q.n[0] * s, q.n[1], q.n[2]] }; }, ...word(digits, h), ink, on, 0.005, 2, h);
}
/** On the nose, its middle at x. */
export function noseNumber(g: Geo, b: Body, x: number, y: number, h: number, digits: number, ink: number, on: number, up = 0.006): void {
  sheet(g, (u, v) => { const a = x - u, s = a < 0 ? -1 : 1, q = b.s.face(Math.abs(a), y + v); return { p: [q.p[0] * s, q.p[1], q.p[2]], n: [q.n[0] * s, q.n[1], q.n[2]] }; }, ...word(digits, h), ink, on, up, 2, h);
}
