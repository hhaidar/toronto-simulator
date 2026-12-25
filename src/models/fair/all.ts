/** Every model of the fair in one list: the worker that makes them (workers/fair.ts) and the city that places them (world/fair.ts) both go by their names. */
import type { Geo } from '../../core/geo.ts';
import { balloons, plush, stroller } from './carried.ts';
import { folk } from './folk.ts';
import { KINDS, MOVERS } from './layout.ts';

/** What people have along: 1 a big stuffed toy, 2 balloons, 3 a stroller, and how many looks of each there are. */ export const TAKES: readonly (readonly [make: (look: number, hi: boolean) => Geo, looks: number])[] = [[plush, 4], [balloons, 2], [stroller, 2]];
export const MODELS: readonly (readonly [id: string, make: (hi: boolean) => Geo])[] = [
  ...KINDS.filter((k) => k.at.length).map((k) => [k.id, k.build] as const), ...MOVERS.flatMap((m) => m.looks.map((f, l) => [m.id + l, f] as const)),
  ...TAKES.flatMap(([f, n], t) => Array.from({ length: n }, (_, look) => [`take${t + 1}${look}`, (hi: boolean): Geo => f(look, hi)] as const)),
  ...[1, 2, 3, 4].flatMap((many) => [0, 1].map((look) => [`folk${many}${look}`, (hi: boolean): Geo => folk(many, look, hi)] as const)),
];
