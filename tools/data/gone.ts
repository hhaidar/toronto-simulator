/**
 * Buildings that the sources still show but that have been taken down. The building bake leaves their record out, the street bake their outline, and an
 * open-air car park may take the ground: `lot` is its asphalt, `rows` are lines of stalls along x between x0 and x1, from z0 to z1, noses towards `yaw`.
 */
import { north, northern } from '../../src/shared/northern.ts';
import type { BuildingsFile, MarkingRec } from '../../src/shared/city-types.ts';
import { downtown } from '../../src/shared/sheets.ts';

export interface Gone { /** the map's number */ osm?: string; /** or a point inside a model of the City's that the map does not know */ at?: [number, number]; /** its box may be larger than that of a container */ long?: true; why: string; lot?: number[]; rows?: { x0: number; x1: number; z0: number; z1: number; n: number; yaw: number }[] }
export const GONE: Gone[] = [...northern<Gone>([{ at: [-333.9, -779.6], long: true, why: 'a narrow shed of 3 m across both lanes of Davenport Road; only the City\'s scan has it' }], (g) => ({ ...g, at: north(...g.at!) })), ...downtown<Gone>([
  { osm: 'w341024684', why: 'tent of the temporary North Market at 125 The Esplanade, 2015 to 2025; before it the city ran a car park of about forty places here', lot: [805.46, 117.04, 763.51, 117.56, 763.83, 143.51, 805.78, 142.99],
    rows: [{ x0: 768.4, x1: 805.2, z0: 117.8, z1: 123.1, n: 14, yaw: 0 }, { x0: 768.4, x1: 805.2, z0: 129.1, z1: 134.4, n: 14, yaw: Math.PI }, { x0: 768.4, x1: 805.2, z0: 134.4, z1: 139.7, n: 14, yaw: 0 }] },
  { at: [155.5, -541.3], why: 'container of the subway works in the middle of Queen Street, west of Yonge; caught by the City\'s scan' },
  { at: [433.2, -372.5], why: 'site office in the roadway of Richmond Street East at Victoria Street; caught by the City\'s scan' },
])];
export const GONE_IDS = new Set(GONE.flatMap((g) => (g.osm ? [g.osm] : [])));
const POINTS = GONE.flatMap((g) => (g.at ? [g] : []));
const over = (o: number[], [x, z]: [number, number], most: number): boolean => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < o.length; i += 2) { a = Math.min(a, o[i]!); b = Math.max(b, o[i]!); c = Math.min(c, o[i + 1]!); d = Math.max(d, o[i + 1]!); } return x > a && x < b && z > c && z < d && (b - a) * (d - c) < most; };
const taken = (b: { osm?: string; outer: number[] }): boolean => (b.osm ? GONE_IDS.has(b.osm) : POINTS.some((p) => over(b.outer, p.at!, p.long ? 700 : 80)));

/** Takes the records of vanished buildings out of the list; shops of later records keep their walls. Running it twice changes nothing. */
export function dropGone(f: BuildingsFile, log: (s: string) => void = () => {}, keys?: string[]): void {
  let n = 0; for (let i = f.buildings.length - 1; i >= 0; i--) if (taken(f.buildings[i]!)) { f.buildings.splice(i, 1); keys?.splice(i, 1); f.shops = f.shops.filter((s) => s.b !== i); for (const s of f.shops) if (s.b > i) s.b--; n++; }
  log(`taken down: ${n} records left out`);
}
/** Painted lines between the stalls, at kerb height, and the middle of every stall with the direction of its nose. */
export function stalls(kerb: number): { marks: MarkingRec[]; places: [number, number, number][] } {
  const marks: MarkingRec[] = [], places: [number, number, number][] = [];
  for (const g of GONE) for (const r of g.rows ?? []) { const w = (r.x1 - r.x0) / r.n; for (let i = 0; i <= r.n; i++) marks.push({ t: 0, p: [r.x0 + i * w, r.z0, r.x0 + i * w, r.z1], w: 0.1, y: kerb }); for (let i = 0; i < r.n; i++) places.push([r.x0 + (i + 0.5) * w, (r.z0 + r.z1) / 2, r.yaw]); }
  return { marks, places };
}
