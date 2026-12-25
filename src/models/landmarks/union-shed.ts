/**
 * The roof of the train shed behind Union Station, as one sees it from the CN Tower and from the towers around (docs/credits/landmarks.md): over every track a slot for the smoke between two low
 * walls of concrete, bars across it, vents and small gabled skylights on the strips between. The lamps under it hang over the platforms (union-platforms.ts). The strips themselves and the glass roof belong to union-station.ts.
 */
import { defineMaterial } from '../../core/materials.ts';
import { Geo } from '../../core/geo.ts';
import { lerp } from './kit.ts';
import type { Piece } from './types.ts';

const CURB = defineMaterial('lm.us.shed.curb', { color: [0.52, 0.505, 0.475], rough: 0.92, tex: 'concrete' }), DARK = defineMaterial('lm.us.shed.slot', { color: [0.045, 0.045, 0.048], rough: 0.9 }), IRON = defineMaterial('lm.us.shed.iron', { color: [0.2, 0.21, 0.22], rough: 0.6, metal: 0.4 });
const HUT = { blue: defineMaterial('lm.us.shed.hut.blue', { color: [0.26, 0.46, 0.62], rough: 0.5 }), brown: defineMaterial('lm.us.shed.hut.brown', { color: [0.29, 0.18, 0.13], rough: 0.7 }), grey: defineMaterial('lm.us.shed.hut.grey', { color: [0.42, 0.42, 0.41], rough: 0.8 }) };
const PANE = defineMaterial('lm.us.shed.hut.pane', { color: [0.2, 0.24, 0.26], rough: 0.2, coat: 0.7 });

/** Strips of the roof, north to south, and the two halves either side of the glass roof, in the frame of the station. `Y` = its lower edge. */
export const STRIPS: [z0: number, z1: number, kind: number][] = [[30.4, 36.3, 0], [37.2, 42.6, 0], [43.4, 47.4, 0], [48.2, 54.7, 1], [55.1, 61.6, 1], [62.5, 67.4, 2], [68.2, 73.1, 2], [73.9, 79.1, 0], [79.9, 84.9, 0], [85.7, 90.9, 2], [91.7, 97.2, 0], [98, 103.4, 2], [104.2, 110.4, 0], [111.2, 117.6, 0], [118.4, 125.4, 0]];
export const HALVES = [[-179, -41.6], [31.4, 176]] as const;
const Y = 11.45, MID = 77.9;

/** Everything on one bay of the roof, `L` long: 0 near, 1 from the towers around, 2 from afar. */
function bay(L: number, lod: number): Geo {
  const g = new Geo(), top = Y + 0.72;
  for (let i = 0; i + 1 < STRIPS.length; i++) {
    const a = STRIPS[i]![1] - MID, b = STRIPS[i + 1]![0] - MID, m = (a + b) / 2, w = Math.max(0.5, b - a); g.use(CURB); for (const [z, e] of [[m - w / 2, -1], [m + w / 2, 1]] as const) g.box(0, (Y + 0.05 + top) / 2, z + e * 0.09, L, top - Y - 0.05, 0.18, 'xXY');
    g.use(DARK); g.quad([-L / 2, Y + 0.16, m + w / 2], [L / 2, Y + 0.16, m + w / 2], [L / 2, Y + 0.16, m - w / 2], [-L / 2, Y + 0.16, m - w / 2]);
    if (lod < 2) { g.use(IRON); const n = lod ? 2 : 6; for (let k = 0; k < n; k++) { const x = -L / 2 + ((k + 0.5) * L) / n; g.box(x, top - 0.06, m, 0.1, 0.1, w, 'zZY'); } }
    if (!lod) { g.use(CURB); for (const z of [m - w / 2 - 0.12, m + w / 2 + 0.12]) for (let k = 0; k < 3; k++) g.box(-L / 2 + ((k + 0.5) * L) / 3, top + 0.03, z, L / 3 - 0.05, 0.06, 0.3, 'Y'); }
  }
  for (const [i, [z0, z1, kind]] of STRIPS.entries()) {
    const m = (z0 + z1) / 2 - MID, n = kind === 2 ? 0 : kind === 1 ? 1 : 2; if (lod < 2) for (let k = 0; k < n; k++) { const x = -L / 2 + ((k + 0.3 + 0.4 * ((i * 7 + k * 3) % 5) / 5) * L) / n; g.use(IRON); g.lathe(x, m + (((i * 3 + k) % 3) - 1) * 0.8, [[0.16, Y + 0.3], [0.16, Y + 0.95], [0.26, Y + 0.98], [0.26, Y + 1.06], [0.02, Y + 1.14]], lod ? 5 : 9); }
    if (kind === 2 && lod < 2) { g.use(IRON); const q = lod ? 3 : 7; for (let k = 0; k < q; k++) { const x = -L / 2 + ((k + 0.5) * L) / q, y = Y + 0.13, t = Y + 0.44; for (const [p, r] of [[z0 - MID, m], [m, z1 - MID]] as const) { const u = p < m - 0.1 ? y : t, v = p < m - 0.1 ? t : y; g.quad([x - 0.03, v, r], [x + 0.03, v, r], [x + 0.03, u, p], [x - 0.03, u, p]); } } }
  }
  return g;
}
/** Small gabled skylight, 3.2 by 2.4 m, its foot at the origin. */
function hut(kind: keyof typeof HUT, lod: number): Geo {
  const g = new Geo(), x = 1.6, z = 1.2, h = 1, t = 2.1; g.use(HUT[kind]); g.box(0, h / 2, 0, x * 2, h, z * 2, 'yY'); for (const s of [1, -1]) g.face3([s * x, h, s * z], [s * x, h, -s * z], [s * x, t, 0]); const e = lod ? 0 : 0.14; for (const s of [1, -1]) g.quad([-s * (x + e), h - e * 0.9, s * (z + e)], [s * (x + e), h - e * 0.9, s * (z + e)], [s * (x + e), t, 0], [-s * (x + e), t, 0]);
  if (!lod) { g.use(PANE); for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const a = -x + 0.2 + i * 1, b = a + 0.85, P = (u: number, v: number): [number, number, number] => [s * u, lerp(h, t, v) + 0.03, s * lerp(z, 0, v) + s * 0.02]; g.quad(P(a, 0.15), P(b, 0.15), P(b, 0.8), P(a, 0.8)); } } return g;
}
/** Plant on the roof: a grey box with a hood. */
function plant(lod: number): Geo { const g = new Geo(); g.use(HUT.grey); g.box(0, 1.2, 0, 4.6, 2.4, 3.4, 'y'); if (!lod) { g.use(IRON); for (let i = 0; i < 6; i++) g.box(-2.32, 0.5 + i * 0.28, 0, 0.05, 0.1, 2.6); g.cylinder([1, 2.4, 0.4], [1, 3, 0.4], 0.5, 0.5, 12, 'top'); } return g; }

const HUTS: [number, number, keyof typeof HUT][] = [[-96, 51.4, 'brown'], [-104, 58.3, 'brown'], [-78, 92.5, 'blue'], [-118, 70.6, 'blue'], [-122, 76.5, 'blue'], [-66, 107, 'blue'], [-72, 114.4, 'blue'], [-150, 65, 'brown'], [60, 51.4, 'brown'], [84, 76.4, 'blue'], [112, 58.3, 'brown'], [140, 100.6, 'blue']], PLANT: [number, number][] = [[-76, 45.4], [-58, 101], [-146, 88.3], [52, 94.4], [128, 45.4]];

export function shedPieces(): Piece[] {
  const bays = HALVES.map(([a, b], i): Piece => { const n = Math.round((b - a) / 17), L = (b - a) / n; return { id: `union.shed.${i}`, lods: [0, 1, 2].map((l) => bay(L, l)), lodDist: [70, 115], maxDist: 1100, at: Array.from({ length: n }, (_, k) => [a + (k + 0.5) * L, 0, MID, 0]) }; });
  return [...bays, ...(['blue', 'brown'] as const).map((c): Piece => ({ id: `union.hut.${c}`, lods: [hut(c, 0), hut(c, 1)], lodDist: [110], maxDist: 700, at: HUTS.filter((h) => h[2] === c).map(([x, z]) => [x, Y + 0.28, z, 0]) })), { id: 'union.plant', lods: [plant(0), plant(1)], lodDist: [110], maxDist: 700, at: PLANT.map(([x, z]) => [x, Y + 0.28, z, 0]) }];
}
