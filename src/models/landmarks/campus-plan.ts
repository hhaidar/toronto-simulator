/** What the planter and the baking tools need to know about the old colleges. No models here. */
import { north, northern, northRing } from '../../shared/northern.ts';

/** Boston ivy on their walls; src/world/ivy.ts sets the leaves, so that they turn red in October and fall. A stretch u0..u1 of the wall a→b (outside on the right-hand side), covered up to a line of [u, height]; windows [middle, width, foot, top] stay free. */
export interface Drape { a: [number, number]; b: [number, number]; u0: number; u1: number; top: [number, number][]; panes: [number, number, number, number][] }

const HX = -195, HZ = 505, at = (x: number, z: number): [number, number] => [HX + x, HZ + z];
const south = [2.8, 6.2, 16.7, 20.25].flatMap((c): [number, number, number, number][] => [[c, 1.9, 7.2, 10.5], [c, 1.9, 2.9, 6.1], [c, 1.8, 0.1, 1.4]]), books = [8, 16.6].flatMap((c): [number, number, number, number][] => [[c, 1.9, 7, 9.8], [c, 1.8, 2.7, 5.1]]);
const HART: Drape[] = [
  { a: at(-16.1, 32.1), b: at(21, 32.1), u0: 0.1, u1: 8.7, top: [[0, 6.6], [2.5, 7.3], [4.4, 6.7], [7.4, 6.2], [8.7, 4.6]], panes: south },
  { a: at(-16.1, 32.1), b: at(21, 32.1), u0: 14, u1: 22.9, top: [[14, 10.4], [15, 11.8], [18.4, 11.2], [21, 11.7], [22.9, 8.4]], panes: south },
  { a: at(-24.4, 26.8), b: at(-24.4, 32.1), u0: 0.1, u1: 5.2, top: [[0, 13.6], [3, 12.6], [5.2, 10.4]], panes: [] },
  { a: at(-44, 26.6), b: at(-24.4, 26.6), u0: 0.1, u1: 2.2, top: [[0, 10.4], [1.4, 11], [2.2, 9.8]], panes: books },
  { a: at(-44, 26.6), b: at(-24.4, 26.6), u0: 6.5, u1: 9.6, top: [[6.5, 10.6], [8, 11.1], [9.6, 10.2]], panes: books },
  { a: at(-44, 26.6), b: at(-24.4, 26.6), u0: 13.9, u1: 19.5, top: [[13.9, 9.8], [15.5, 11], [18, 10.6], [19.5, 11.2]], panes: books },
];
/** The garden wall of Massey College towards Hoskin Avenue. */
const MASSEY: Drape[] = [{ a: [-407.2, 383.4], b: [-368.2, 382.6], u0: 0.2, u1: 38.8, top: [[0, 2.2], [2.2, 2.9], [4.6, 1.5], [6.2, 2.6], [8.4, 0.9], [10.4, 2.4], [12, 3], [15.6, 2.7], [17.8, 3], [20.6, 1.4], [22.2, 0.7], [24.6, 2.9], [27.4, 2.2], [29.2, 2.9], [31.6, 1.1], [33.4, 2.5], [35.8, 1.7], [38.8, 2.9]], panes: [] }];
export const DRAPES: readonly Drape[] = northern([...HART, ...MASSEY], (d) => ({ ...d, a: north(...d.a), b: north(...d.b) }));
/** The ground of Varsity Stadium: field and track are laid by the landmark, so no yard, no cars and no plants. */
export const STADIUM: number[][] = northern([[-347.4, 45, -347.4, 188, -330, 197, -288, 197.2, -262.7, 183, -246, 183, -246, 29, -254.4, 30, -262.4, 21.9, -267.9, 15.2, -317, 14.8, -326, 24, -336, 33.8, -342.4, 44]], northRing);
