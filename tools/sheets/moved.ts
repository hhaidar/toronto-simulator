/**
 * The files of one map in the metres of another. Both look along the same streets, so nothing turns; but they count from different places, and a degree of longitude is not equally long in both: 36 cm in a
 * kilometre between College Street and Davenport Road. So every place goes over by itself (`northern.ts`), instead of all of them by the same number of metres.
 *
 *   const streets = await moved<StreetsFile>('queenspark', 'streets.json')         with SHEET set to the map that wants them
 *
 * Which numbers of a record are a place is said once more here, as in src/shared/joined.ts; `SHEET=toronto bun tools/sheets/moved.ts` holds the two against each other.
 */
import { join } from 'node:path';
import { type BuildingsFile, isPlaces, type MarkingRec, type Poly, type StreetsFile, type Yards } from '../../src/shared/city-types.ts';
import { north } from '../../src/shared/northern.ts';
import type { ParkingFile } from '../../src/shared/parking-types.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import type { HomesFile } from '../../src/world/homes-types.ts';
import type { RoadSignsFile } from '../../src/world/roadsigns-types.ts';
import { unpackYards } from '../../src/world/yards.ts';

type Row = any[]; type Way = (x: number, z: number) => [number, number];
const cm = (v: number): number => Math.round(v * 100) / 100, mm = (v: number): number => Math.round(v * 1000) / 1000;

/** Everything that knows where the places are in the files of a map; `to` says where they go. */
export function mover(to: Way): Record<string, (f: any) => void> {
  const spot = (p: Row, i: number, k: number, r = mm): void => { const [x, z] = to(p[i], p[k]); p[i] = r(x); p[k] = r(z); };
  const rows = (l: readonly Row[] | undefined, pairs: readonly (readonly [number, number])[], r = mm): void => { for (const q of l ?? []) for (const [i, k] of pairs) if (q[i] !== undefined) spot(q, i, k, r); };
  const run = (p: Row, from = 0, size = 2, zi = 1, r = cm): void => { for (let i = from; i + zi < p.length; i += size) spot(p, i, i + zi, r); };
  const own = (q: { x: number; z: number }): void => { const [x, z] = to(q.x, q.z); q.x = cm(x); q.z = cm(z); };
  const poly = (p: Poly): void => { run(p.outer); p.holes?.forEach((h) => run(h)); }, mark = (m: MarkingRec): void => { if (isPlaces(m)) run(m.p); else spot(m.p, 0, 1, cm); };
  const named = (o: Record<string, number[][]>, pairs: readonly (readonly [number, number])[] = [[0, 2]]): void => { for (const l of Object.values(o)) rows(l, pairs); };
  return {
    streets(s: StreetsFile): void {
      const f = s as unknown as Record<string, any>; s.nodes.forEach(own); s.walkNodes.forEach(own); s.stops.forEach(own); for (const e of s.edges) run(e.pts);
      for (const k of ['road', 'sidewalk', 'plaza', 'grass', 'lot', 'lake', 'pool', 'boardwalk', 'sand', 'sites']) (f[k] as Poly[] | undefined)?.forEach(poly); s.decks.forEach((d) => poly(d.poly)); s.markings.forEach(mark);
      for (const k of ['tram', 'rail', 'trails']) (f[k] as number[][] | undefined)?.forEach((l) => run(l)); for (const k of ['trees', 'lamps', 'signals', 'flags', 'stalls', 'pillars', 'piers']) rows(f[k], [[0, 1]], cm);
      rows(s.furniture, [[1, 2]], cm); rows(s.exits, [[0, 1], [4, 5]], cm); rows(s.rods, [[0, 2], [3, 5]], cm); if (s.deckPaint) { s.deckPaint.lines.forEach((l) => run(l, 4, 3, 2)); s.deckPaint.marks.forEach(mark); }
      for (const k of ['low', 'bents', 'barriers', 'masts', 'gantries', 'boards', 'barrels', 'supports', 'guards', 'pads', 'tracks', 'power']) if (f[k]?.length) throw new Error(`nobody has said yet how "${k}" is moved`);
    },
    buildings(f: BuildingsFile): void { for (const b of f.buildings) { run(b.outer); b.holes?.forEach((h) => run(h)); if (b.crest) run(b.crest, 0, 3, 2, mm); } },
    homes(h: HomesFile): void { named(h.models); named(h.props); rows(h.fences, [[2, 3], [4, 5]]); rows(h.parts, [[1, 3]]); h.beds.forEach((b) => run(b, 2)); rows(h.hedges, [[2, 3], [4, 5]]); rows(h.plants, [[1, 3]]); h.yards.forEach((y) => run(y)); },
    parking(p: ParkingFile): void { rows(p.stalls, [[0, 1]], cm); p.marks.forEach(mark); rows(p.things, [[1, 2]], cm); for (const g of p.garages) { run(g.ring); if (g.gate) spot(g.gate, 0, 1, cm); } },
    patios(p: PatiosFile): void { named(p.things); named(p.open); named(p.shut); rows(p.festoons, [[0, 2], [3, 5]]); p.seats.forEach(own); rows(p.servers, [[0, 1], [2, 3]]); p.solid.forEach((l) => run(l)); rows(p.decks, [[0, 1]]); p.places.forEach(own); },
    extras(x: ExtrasFile): void {
      x.wires.forEach((w) => run(w, 3, 3, 2, mm)); rows(x.poles, [[0, 1]], cm); rows(x.drops, [[1, 3]]); named(x.things); named(x.winter); rows(x.walls, [[0, 1]]); rows(x.floors, [[0, 1]]); rows(x.papers, [[2, 4]]); rows(x.vents, [[0, 2]]);
      rows(x.litTrees, [[0, 1]], cm); /* (exactly as in the streets) */ rows(x.flakes, [[0, 2]]); rows(x.festoons, [[0, 2], [3, 5]]); if (x.low?.length) throw new Error('nobody has said yet how "low" is moved');
    },
    roadsigns(r: RoadSignsFile): void { rows(r.names, [[1, 3]]); rows(r.plates, [[0, 2]]); rows(r.transit, [[1, 3]]); },
    signs(): void { /* they hang on the shops */ },
    horizon(h: { blocks: { outer: number[] }[] }): void { h.blocks.forEach((b) => run(b.outer)); },
    yards(y: Yards): void { for (const l of [y.grass, y.lot, y.paved, y.sand, y.gravel]) l.forEach(poly); rows(y.things, [[1, 2]]); rows(y.stalls, [[0, 1]]); rows(y.lines, [[0, 1], [2, 3]]); rows(y.trees, [[0, 1]]); },
  };
}

const DATA = join(import.meta.dir, '../../public/data'), file = (sheet: string, name: string) => Bun.file(join(DATA, sheet, name));
/** One file of the northern map ("queenspark"), its places in the metres of the map in SHEET. */
export async function moved<T>(sheet: 'queenspark', name: string): Promise<T> { const f = (await file(sheet, name).json()) as T; mover(north)[name.replace('.json', '')]!(f); return f; }
export async function movedYards(sheet: 'queenspark', name: string): Promise<Yards> { const y = unpackYards(await file(sheet, name).arrayBuffer()); mover(north).yards!(y); return y; }

if (import.meta.main) { // SHEET=toronto: does the page, which moves the valley by the same number of metres everywhere, move the same numbers?
  const { joiner } = await import('../../src/shared/joined.ts'), { SHEET } = await import('../../src/shared/sheets.ts'), by = SHEET.parts?.[1]; if (!by) throw new Error('run it with SHEET=toronto'); let wrong = 0;
  const empty = (v: unknown): unknown => (Array.isArray(v) ? [] : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, empty(q)])) : v);
  const same = (a: any, b: any, path: string): void => {
    if (typeof a === 'number' && typeof b === 'number') { if (Math.abs(a - b) > 0.0051 && wrong++ < 30) console.log(`${path}: ${a} there, ${b} here`); return; }
    if (Array.isArray(a) && Array.isArray(b)) { if (a.length !== b.length && wrong++ < 30) console.log(`${path}: ${a.length} there, ${b.length} here`); for (let i = 0; i < Math.min(a.length, b.length); i++) same(a[i], b[i], `${path}[${i}]`); return; }
    if (a && b && typeof a === 'object' && typeof b === 'object') for (const k in b) if (!['own', 'notes', 'streetNames', 'people', 'spruce', 'version'].includes(k)) same(a[k], b[k], `${path}.${k}`);
  };
  for (const name of ['streets', 'buildings', 'homes', 'parking', 'patios', 'extras', 'roadsigns']) {
    const text = await file('queenspark', `${name}.json`).text(), a = JSON.parse(text), b = JSON.parse(text), was = wrong; if (name === 'roadsigns') a.after = 0; const there = joiner(`/data/${name}.json`)!(empty(a), a); mover((x, z) => [x + by.dx, z + by.dz])[name]!(b); same(there, b, name); console.log(`${name}: ${wrong - was ? `${wrong - was} differences` : 'the same places in both'}`);
  } process.exit(wrong ? 1 : 0);
}
