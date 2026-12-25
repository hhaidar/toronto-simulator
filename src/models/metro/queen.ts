/**
 * Queen (1954): white glazed tiles with the name in cobalt blue, a slate-blue band under a white cove, burnt-orange fields on a cream ceiling,
 * grey terrazzo, black built-up columns between the tracks. Measures from photographs: a tile is 8 x 12 inches, the yellow edge two feet.
 */
import { S, surface } from '../../world/metro-surfaces.ts';
import type { Geo } from '../../core/geo.ts';
import { line, quarter, Site, type V2 } from './kit.ts';
import type { SideLook } from './side.ts';
import { STAIR } from './ways.ts';
import type { Thing } from './dress.ts';
import { sideStation } from './yonge.ts';
import { mural } from './art.ts';

const TW = 0.2032, TH = 0.3048, B = 0.18, GREY: [number, number, number] = [0.5, 0.5, 0.48];
const Q = {
  tile: surface('queen.tile', { color: [0.9, 0.893, 0.865], rough: 0.09, pattern: { kind: 'tiles', w: TW, h: TH, joint: 0.0035, jointColor: GREY, tone: 0.035, tilt: 0.0045, edge: 0.003, grime: 0.2 } }),
  band: surface('queen.band', { color: [0.1, 0.225, 0.335], rough: 0.1, pattern: { kind: 'tiles', w: TW * 2, h: 0.2, joint: 0.0035, jointColor: GREY, tone: 0.1, tilt: 0.004, edge: 0.003, grime: 0.05 } }),
  blue: surface('queen.blue', { color: [0.045, 0.17, 0.52], rough: 0.12 }), cove: surface('queen.cove', { color: [0.9, 0.89, 0.86], rough: 0.5, pattern: { kind: 'paint', uneven: 0.05, stain: 0.12 } }),
  bed: surface('queen.middle', { color: [0.3, 0.265, 0.235], rough: 0.85, pattern: { kind: 'cast', tex: 'concrete_wall', stain: 0.6 } }),
};
const band = B + 7 * TH, head = band + 0.2;
const tiled = { base: [B, 0.02, S.terrazzoCove, 0.055] as [number, number, number, number], courses: [[band, Q.tile], [head, Q.band]] as [number, number][] };
const cove = quarter(7.12, head, 0.4, 2.92 - head, 0, 90, 7), far = quarter(1.0, 2.15, 0.69, 0.8, 90, 180, 8), vault: V2[] = [[7.6, head], ...cove, [4.3, 2.94], ...far, [0.31, 2.09], [0, 2.09]];
export const QUEEN: SideLook = {
  wall: tiled, hall: { base: tiled.base, courses: [[band, Q.tile], [head, Q.band], [9, Q.cove]] }, floor: S.terrazzoGrey, hallFloor: S.terrazzoGrey, ceiling: S.ceiling, hallCeiling: S.ceiling, stair: STAIR, head,
  vault, vaultMats: [Q.cove, ...cove.slice(1).map(() => Q.cove), S.ceiling, S.ceiling, ...far.slice(1).map(() => S.ceiling), S.steelBrown, S.steelBrown], lamp: [4.76, 2.945], middle: { wall: Q.bed, top: 0.6, column: S.steelBrown, pitch: 4.57, girder: 1.75 },
};

const RIGHT: Thing[] = [...[-60, -46.5, -28, -11, 6, 23, 40, 57].map((s): Thing => ['name', s]), ...[-55, -22, -2, 16, 34, 51].map((s): Thing => ['seat', s]), ...[-34.6, 11, 46].map((s): Thing => ['bins', s]), ...([[-64, 0], [-51, 1], [-18, 2], [-15.8, 3], [2.4, 4], [27.5, 5], [30, 0], [61.5, 2]] as const).map(([s, n]): Thing => ['poster', s, n]), ...[-62, -26, 9, 43].map((s): Thing => ['note', s])];
const LEFT: Thing[] = [...[-57, -30, -13, 27, 44, 61].map((s): Thing => ['name', s]), ...[-52, -24, -6, 35, 52].map((s): Thing => ['seat', s]), ...[-34.6, 0, 40].map((s): Thing => ['bins', s]), ...([[-65, 3], [-48, 4], [-19, 5], [-9, 0], [31.5, 1], [48, 2], [56, 4]] as const).map(([s, n]): Thing => ['poster', s, n]), ...[-62, -26, 43].map((s): Thing => ['note', s])];

export function queen(site: Site): void {
  sideStation(site, {
    look: QUEEN, tile: TW, street: 'Queen St', things: [RIGHT, LEFT], pipes: [[7.02, 2.885, 0.017], [6.96, 2.895, 0.013], [5.45, 2.9, 0.022], [5.98, 2.905, 0.012], [3.6, 2.925, 0.013]], boxes: [S.orange, S.ceiling], ceiling: 2.91, hall: [-51, -58.5, -66], on: [22.7, 11.6, 31.4],
    // a letter to a tile
    name: (g, f, u) => [...'QUEEN'].forEach((c, i) => line(g, f, 'geo', c, u + (i - 2) * TW, B + 4 * TH + 0.043, 0.218, Q.blue, { d: 0.0015, tol: 0.004 })), small: { every: TW * 16, draw: (g, f, u) => { line(g, f, 'geo', 'QUEEN', u, band + 0.052, 0.084, S.signWhite, { d: 0.0015, track: 0.12 }); } },
    extra: (_, { y, wall, u }) => {
      // fields of orange across the ceiling, from the cove to where it bends down over the tracks
      const top = (x: number) => 2.92 + (0.02 * (7.12 - x)) / 2.82, sheet = (e: number) => ({ p: (u: number, v: number, d = 0): [number, number, number] => [e * v, y + (v > 4.3 ? top(v) : 2.94 + (0.01 * (4.3 - v)) / 3.3) - 0.003 - d, -u] });
      for (const e of [-1, 1]) for (const [a, b, c, d] of e > 0 ? [[-66, -50, -44, -56], [-30, -16, -12, -24], [-4, 13, 20, 6], [32, 47, 42, 28], [56, 68, 69, 60]] : [[-68, -57, -52, -62], [-44, -28, -22, -36], [-10, 5, 0, -14], [16, 33, 38, 24], [50, 66, 62, 47]]) {
        // u along the tracks, v towards the wall; cut where the ceiling changes its slope
        const L = (v: number, p: number, q: number) => p + ((q - p) * (7.1 - v)) / 6.1, P = sheet(e), ring = (v0: number, v1: number): V2[] => [[L(v0, a!, d!), v0], [L(v0, b!, c!), v0], [L(v1, b!, c!), v1], [L(v1, a!, d!), v1]]; const g = site.g(-(a! + b!) / 2, 'p').use(S.orange); for (const [v0, v1] of [[1.02, 4.3], [4.3, 7.1]] as const) down(g, P, ring(v0, v1));
      }
      mural(site.g(-12, 'p', 160), wall(-1), u(-1, 4), u(-1, 20.5), 0.45, 2.24);
    },
  });
}
/** A flat piece under a ceiling. */
function down(g: Geo, f: { p(u: number, v: number, d?: number): [number, number, number] }, r: V2[]): void { const P = r.map(([u, v]) => f.p(u, v)), a = P[0]!, b = P[1]!, c = P[2]!, n = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), uv = r.map(([u, v]) => [u, v] as V2) as [V2, V2, V2, V2]; if (n < 0) g.quad(P[0]!, P[1]!, P[2]!, P[3]!, uv); else g.quad(P[1]!, P[0]!, P[3]!, P[2]!, [uv[1], uv[0], uv[3], uv[2]]); }
