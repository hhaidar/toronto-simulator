/** The ground around the city as triangles: its outlines, their banks and the lanes on it. Free of the engine, since a worker cuts it where the land bends below it. */
import earcut from 'earcut';
import { atOnce, inTurns } from '../../shared/breathe.ts';
import { PIECES } from '../../shared/core.ts';
import { WORLD } from '../../shared/geo-ref.ts';
import { cuttingToLand } from '../../shared/rise.ts';
import { EAST, SHEET } from '../../shared/sheets.ts';
import { SIDE } from '../../shared/valley-side.ts';

/** Just above the lawns of the street data, so that it does not matter whether they reach out here. */
export const LAND_Y = 0.16;
/** The street data is complete up to this far outside the square; downtown's own map has used that up in the north. */
const RIM = 60; export const HOLE = [WORLD.minX - RIM, (SHEET.id === 'downtown' ? SHEET.minZ : WORLD.minZ) - RIM, WORLD.maxX + RIM, WORLD.maxZ + RIM];
/** The edges in the north where one can walk right up to it: from x to x, at z. Where the next rectangle of the city begins there is none. */
const UPTO: readonly (readonly [number, number, number])[] = !EAST && !SHEET.pieces ? (SHEET.north ? [[HOLE[0]!, HOLE[2]!, HOLE[1]!]] : []) : PIECES.filter((p) => !p.band).flatMap((p, _, all) => {
  const z = p.minZ - RIM; let runs: [number, number][] = [[p.minX - RIM, p.maxX + RIM]]; for (const q of all) if (q !== p && q.minZ - RIM < z && q.maxZ + RIM > z) runs = runs.flatMap(([a, b]): [number, number][] => ([[a, Math.min(b, q.minX - RIM)], [Math.max(a, q.maxX + RIM), b]] as [number, number][]).filter(([c, d]) => d > c)); return runs.map(([a, b]) => [a, b, z] as const);
});

/** public/data/harbour.json; lengths in decimetres. */
export interface HarbourFile {
  land: { p: number[]; /** kind of bank at each corner, see BANKS */ bank: string }[];
  /** kind, height, first corner, further corners relative to the first */ buildings: number[][];
  trees: number[]; lamps: number[]; /** width, then points */ piers: number[][]; decks: number[][]; runways: { name: string; width: number; pts: number[] }[]; taxi: number[][];
  /** where the nose wheel stops, heading in degrees */ stands: number[][]; small: number[]; /** x, z, 1 = marks a channel */ buoys: number[]; moorings: number[];
  /** surface (asphalt, paved path, boardwalk, gravel), width, first point, then steps */ lanes: number[][];
}

/** Section through the bank: metres out from the edge, height. None, sea wall, piled rock, beach, and the side of the Don Valley, down to its floor within the strip between the modelled band and this land. */
const BANKS: [number, number][][] = [
  [[0, LAND_Y], [0, LAND_Y], [0, LAND_Y], [0, LAND_Y], [0, LAND_Y]],
  [[0, LAND_Y], [0.02, LAND_Y], [0.08, -0.5], [0.16, -1.5], [0.25, -2.6]],
  [[0, LAND_Y], [0.9, LAND_Y - 0.12], [2.3, -0.7], [4.1, -1.6], [6.8, -2.6]],
  [[0, LAND_Y], [3, LAND_Y - 0.12], [10, -0.95], [18, -1.6], [32, -2.4]],
  SIDE.map(([out, y]) => [out, y]),
];

/** Where the land of the square ends in the west and this one begins. */
const EDGE_X = -1440;
/** What the railway's cut takes out of the land beyond that line: outlines that begin and end on it. */
const cut: [number, number][][] = [];
/** Call before the land is made, with the open pieces of the cut (`decks` of streets.json). */
export function openLand(pieces: readonly { poly: { outer: number[] } }[]): void {
  cut.length = 0;
  for (const { poly: { outer: r } } of pieces) {
    const o: [number, number][] = [], n = r.length / 2; for (let i = 0; i < n; i++) { const j = (i + 1) % n, ax = r[i * 2]!, az = r[i * 2 + 1]!, bx = r[j * 2]!, bz = r[j * 2 + 1]!, a = ax <= EDGE_X, b = bx <= EDGE_X; if (a) o.push([ax, az]); if (a !== b) o.push([EDGE_X, az + ((bz - az) * (EDGE_X - ax)) / (bx - ax)]); }
    const on = (q: [number, number]) => Math.abs(q[0] - EDGE_X) < 1e-6, i = o.findIndex((q, k) => on(q) && on(o[(k + 1) % o.length]!)); if (o.length > 3 && i >= 0) cut.push([...o.slice(i + 1), ...o.slice(0, i + 1)]);
  }
}
/** The outline with a notch where the cut leaves the square; the corners of the notch are ordinary ground without a bank. */
function notched(l: HarbourFile['land'][number]): HarbourFile['land'][number] {
  let { p, bank } = l;
  for (const c of cut) for (let i = 0, n = p.length / 2; i < n; i++) {
    const j = (i + 1) % n, az = p[i * 2 + 1]! / 10, bz = p[j * 2 + 1]! / 10, z0 = c[0]![1], z1 = c.at(-1)![1]; if (Math.abs(p[i * 2]! / 10 - EDGE_X) > 0.3 || Math.abs(p[j * 2]! / 10 - EDGE_X) > 0.3 || Math.min(az, bz) > Math.min(z0, z1) || Math.max(az, bz) < Math.max(z0, z1)) continue;
    const way = bz > az === z1 > z0 ? c : c.slice().reverse(); p = [...p.slice(0, (i + 1) * 2), ...way.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)]), ...p.slice((i + 1) * 2)]; bank = bank.slice(0, i + 1) + '0'.repeat(way.length) + bank.slice(i + 1); break;
  }
  return { p, bank };
}

function ground(file: HarbourFile): { v: Float32Array; idx: Uint32Array } {
  const v: number[] = [], idx: number[] = [];
  for (const land of file.land) {
    const { p, bank } = notched(land), n = p.length / 2, at = (i: number) => [p[((i + n) % n) * 2]! / 10, p[((i + n) % n) * 2 + 1]! / 10] as const, base = v.length / 5, flat: number[] = [];
    for (let i = 0; i < n; i++) { const [x, z] = at(i); v.push(x, LAND_Y, z, 0, 0); flat.push(x, z); }
    for (const t of earcut(flat, undefined, 2)) idx.push(base + t);
    // the bank: a strip that follows the edge and leans outwards
    const rows = 5, first = v.length / 5;
    for (let i = 0; i < n; i++) {
      const [x, z] = at(i), [ax, az] = at(i - 1), [bx, bz] = at(i + 1), l0 = Math.hypot(x - ax, z - az) || 1, l1 = Math.hypot(bx - x, bz - z) || 1;
      const n0x = -(z - az) / l0, n0z = (x - ax) / l0, n1x = -(bz - z) / l1, n1z = (bx - x) / l1; let nx = n0x + n1x, nz = n0z + n1z; const q = nx * nx + nz * nz, m = q > 0.05 ? Math.min(2 / q, 1.6) : 0; nx *= m; nz *= m;
      const kind = Number(bank[i]); for (const [out, y] of BANKS[kind]!) v.push(x + nx * out, y, z + nz * out, out, kind);
    }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (bank[i] === '0' && bank[j] === '0') continue; for (let r = 1; r < rows; r++) { const a = first + i * rows + r - 1, b = first + j * rows + r - 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
  }
  // lanes: mitred strips a finger's breadth above the lawn, one level per surface so that crossings never flicker
  for (const l of file.lanes) {
    const kind = l[0]!, w = l[1]! / 20, y = LAND_Y + 0.022 + [0.012, 0.006, 0.018, 0][kind]!, p: number[] = []; let x = l[2]!, z = l[3]!; p.push(x / 10, z / 10); for (let i = 4; i < l.length; i += 2) { x += l[i]!; z += l[i + 1]!; p.push(x / 10, z / 10); }
    const n = p.length / 2, base = v.length / 5; if (n < 2) continue; let run = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx0 = p[i * 2]! - p[a * 2]!, dz0 = p[i * 2 + 1]! - p[a * 2 + 1]!, dx1 = p[b * 2]! - p[i * 2]!, dz1 = p[b * 2 + 1]! - p[i * 2 + 1]!, l0 = Math.hypot(dx0, dz0) || 1, l1 = Math.hypot(dx1, dz1) || 1; let nx = i ? -dz0 / l0 : 0, nz = i ? dx0 / l0 : 0; if (i < n - 1) { nx += -dz1 / l1; nz += dx1 / l1; } const q = nx * nx + nz * nz, m = (i && i < n - 1 ? Math.min(2 / Math.max(q, 0.1), 1.8) : 1) * w; run += i ? l0 : 0;
      v.push(p[i * 2]! + nx * m, y, p[i * 2 + 1]! + nz * m, run, 10 + kind, p[i * 2]! - nx * m, y, p[i * 2 + 1]! - nz * m, run, 10 + kind); if (i) { const g = base + i * 2; idx.push(g - 2, g - 1, g, g, g - 1, g + 1); }
    }
  }
  // where one can walk right up to it, the step from the streets up to this ground: it shows what lies behind
  for (const [x0, x1, z] of UPTO) { const b = v.length / 5, n = Math.ceil((x1 - x0) / 40); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; v.push(x, -0.12, z, 0, 0, x, LAND_Y + 0.004, z, 0, 0); if (i) { const k = b + i * 2; idx.push(k - 2, k, k + 1, k - 2, k + 1, k - 1); } } }
  return { v: new Float32Array(v), idx: new Uint32Array(idx) };
}

/** `v`: x, y, z, metres out from the edge, kind. */
export interface LandMesh { v: Float32Array<ArrayBuffer>; idx: Uint32Array<ArrayBuffer> }
/** The plain land around the city, cut where the ground beneath it bends: a second of work. It knows nothing but the heights of the land, so a worker makes it (`farLand` in app/jobs.ts); */
function* laying(file: HarbourFile): Generator<void, LandMesh> { const made = ground(file); yield; return (yield* cuttingToLand(made.v, 5, made.idx)) as LandMesh; }
export const landMesh = (file: HarbourFile): LandMesh => atOnce(laying(file));
/** where there is none, the page does it bit by bit. */
export const layLand = (file: HarbourFile): Promise<LandMesh> => inTurns(laying(file));
