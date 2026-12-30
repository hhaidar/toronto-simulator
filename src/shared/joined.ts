/**
 * Puts the files of a map together that is made of others (`parts` in sheets.ts): the city, and the valley of the Don behind it. Each part is baked by itself, in metres and with numbers of its own;
 * tools/sheets/join-east.ts has cut both at the seam and written down which crossings are one and the same. Here the second one is moved to its place, and whatever counts into a list (streets into crossings,
 * shops into houses, signs into shops) goes on counting where the first one ends. So nobody has to load a second copy of anything, and no file has to be made for the whole.
 *
 * All of this changes what it is given: the files have just been read, and nobody else has them.
 */
import { type BuildingsFile, isPlaces, type MarkingRec, type Poly, type StreetsFile } from './city-types.ts';
import type { ParkingFile } from './parking-types.ts';
import type { PatiosFile } from './patios-types.ts';
import { SHEET } from './sheets.ts';
import { type ExtrasFile, lampsKey } from '../world/extras-types.ts';
import type { FencesFile } from '../world/fences-types.ts';
import type { HomesFile } from '../world/homes-types.ts';
import type { RoadSignsFile } from '../world/roadsigns-types.ts';
import type { SignsFile } from '../world/signs.ts';

const { dx: DX, dz: DZ } = SHEET.parts?.[1] ?? { dx: 0, dz: 0 };
/** Moves x, z, x, z, … from number `from` on; with `size` 3 or 4 there is a height between the two, and more behind them. */
const run = (r: number[], from = 0, size = 2, zi = size > 2 ? 2 : 1): number[] => { for (let i = from; i + zi < r.length; i += size) { r[i]! += DX; r[i + zi]! += DZ; } return r; };
/** Moves the place of every record of a list. */
const spots = <T extends readonly unknown[]>(l: T[] | undefined, xi = 0, zi = 1): T[] => { for (const q of (l ?? []) as unknown as number[][]) { q[xi]! += DX; q[zi]! += DZ; } return l ?? []; };
const poly = (p: Poly): void => { run(p.outer); if (p.holes) for (const h of p.holes) run(h); };
const mark = (m: MarkingRec): void => { if (isPlaces(m)) run(m.p); else { m.p[0]! += DX; m.p[1]! += DZ; } };
/** Hangs one list onto the other, which may be a hundred thousand long. */
const add = <T>(a: T[] | undefined, b: readonly T[] | undefined): T[] => { const l = a ?? []; for (const q of b ?? []) l.push(q); return l; };
const byName = (a: Record<string, number[][]>, b: Record<string, number[][]>, xi = 0, zi = 2): Record<string, number[][]> => { for (const k in b) a[k] = add(a[k], spots(b[k]!, xi, zi)); return a; };
const later = (v: number, by: number): number => (v < 0 ? v : v + by);

/** What the second part knows of the first one: [its crossing, that of the first part] which are the same. */
export type Tied = StreetsFile & { ties?: [number, number][]; /** The same for the sidewalks. */ walkTies?: [number, number][]; /** Fingerprint of the lamps of either part, see lampsKey. */ lampKeys?: string };

function streets(a: Tied, b: Tied): Tied {
  a.lampKeys = `${lampsKey(a.lamps)}+${lampsKey(b.lamps)}`; const same = new Map(b.ties ?? []), at = new Int32Array(b.nodes.length), edges = a.edges.length, feet = new Map(b.walkTies ?? []);
  b.nodes.forEach((n, i) => { const t = same.get(i), own = n.edges.map((e) => e + edges); if (t !== undefined) { at[i] = t; a.nodes[t]!.edges.push(...own); return; } n.x += DX; n.z += DZ; n.edges = own; at[i] = a.nodes.push(n) - 1; });
  const node = (i: number): number => (i < 0 ? i : at[i]!);
  for (const e of b.edges) { run(e.pts); e.a = node(e.a); e.b = node(e.b); a.edges.push(e); }
  const step = b.walkNodes.map((n, i) => { const t = feet.get(i); if (t !== undefined) return t; n.x += DX; n.z += DZ; return a.walkNodes.push(n) - 1; }); for (const w of b.walkEdges) { w.a = step[w.a]!; w.b = step[w.b]!; if (w.node !== undefined) w.node = node(w.node); if (w.edge !== undefined) w.edge = later(w.edge, edges); a.walkEdges.push(w); }
  for (const k of ['road', 'sidewalk', 'plaza', 'grass', 'lot', 'lake', 'pool', 'boardwalk', 'sand', 'sites'] as const) { const l = (b as unknown as Record<string, Poly[]>)[k]; if (l) { l.forEach(poly); (a as unknown as Record<string, Poly[]>)[k] = add((a as unknown as Record<string, Poly[]>)[k], l); } }
  for (const d of b.decks) poly(d.poly); add(a.decks, b.decks); b.markings.forEach(mark); add(a.markings, b.markings);
  for (const k of ['tram', 'rail', 'low', 'trails'] as const) { const l = (b as unknown as Record<string, number[][]>)[k]; if (l) (a as unknown as Record<string, number[][]>)[k] = add((a as unknown as Record<string, number[][]>)[k], l.map((r) => run(r))); }
  for (const s of b.signals) { s[3] = node(s[3]); s[4] = later(s[4], edges); } for (const s of b.stops) { s.x += DX; s.z += DZ; } add(a.stops, b.stops);
  add(a.trees, spots(b.trees)); add(a.lamps, spots(b.lamps)); add(a.signals, spots(b.signals)); add(a.furniture, spots(b.furniture, 1, 2)); for (const q of b.exits ?? []) if (q[4] !== undefined && q[5] !== undefined) { q[4] += DX; q[5] += DZ; }
  a.exits = add(a.exits, spots(b.exits)); a.flags = add(a.flags, spots(b.flags)); a.stalls = add(a.stalls, spots(b.stalls)); a.pillars = add(a.pillars, spots(b.pillars)); a.piers = add(a.piers, spots(b.piers)); a.rods = add(a.rods, spots(spots(b.rods, 0, 2), 3, 5));
  a.bents = add(a.bents, spots(b.bents)); a.barriers = add(a.barriers, b.barriers?.map((r) => run(r, 0, 3))); a.masts = add(a.masts, spots(b.masts, 0, 2)); if (b.deckPaint) { b.deckPaint.lines.forEach((l) => run(l, 4, 3)); b.deckPaint.marks.forEach(mark); a.deckPaint = { lines: add(a.deckPaint?.lines, b.deckPaint.lines), marks: add(a.deckPaint?.marks, b.deckPaint.marks) }; }
  const x = a as unknown as Record<string, number[][]>, y = b as unknown as Record<string, number[][]>; for (const [k, zi] of [['gantries', 1], ['boards', 2], ['barrels', 2]] as const) if (y[k]) x[k] = add(x[k], spots(y[k], 0, zi));
  a.supports = add(a.supports, spots(b.supports)); a.guards = add(a.guards, b.guards?.map((g) => run(g, 1, 4))); a.pads = add(a.pads, b.pads?.map((t) => run(t, 0, 3))); for (const t of [...(b.tracks ?? []), ...(b.power ?? [])]) run(t.pts); a.tracks = add(a.tracks, b.tracks); a.power = add(a.power, b.power);
  a.streetNames = [...new Set([...a.streetNames, ...b.streetNames])].sort(); return a;
}

function buildings(a: BuildingsFile, b: BuildingsFile): BuildingsFile {
  const n = a.buildings.length; a.seam = { buildings: n, shops: a.shops.length }; for (const h of b.buildings) { run(h.outer); h.holes?.forEach((r) => run(r)); if (h.crest) run(h.crest, 0, 3); } for (const s of b.shops) { s.own ??= s.b; s.b += n; } add(a.buildings, b.buildings); add(a.shops, b.shops); return a;
}

function homes(a: HomesFile, b: HomesFile): HomesFile {
  a.models = byName(a.models, b.models); a.props = byName(a.props, b.props); add(a.fences, b.fences.map((r) => run(r, 2))); add(a.parts, spots(b.parts, 1, 3)); add(a.beds, b.beds.map((r) => run(r, 2))); add(a.hedges, b.hedges.map((r) => run(r, 2))); add(a.plants, spots(b.plants, 1, 3)); add(a.yards, b.yards.map((r) => run(r))); return a;
}

function parking(a: ParkingFile, b: ParkingFile): ParkingFile {
  b.marks.forEach(mark); for (const g of b.garages) { run(g.ring); if (g.gate) { g.gate[0] += DX; g.gate[1] += DZ; } } add(a.stalls, spots(b.stalls)); add(a.marks, b.marks); add(a.things, spots(b.things, 1, 2)); add(a.garages, b.garages); return a;
}

function fences(a: FencesFile, b: FencesFile): FencesFile { add(a.runs, spots(spots(b.runs, 2, 4), 5, 7)); add(a.solids, spots(spots(b.solids, 2, 3), 4, 5)); add(a.hedges, b.hedges.map((r) => run(r))); return a; }

function patios(a: PatiosFile, b: PatiosFile): PatiosFile {
  a.things = byName(a.things, b.things); a.open = byName(a.open, b.open); a.shut = byName(a.shut, b.shut); add(a.festoons, spots(spots(b.festoons, 0, 2), 3, 5)); const bands = a.seats.reduce((m, s) => Math.max(m, s.band), -1) + 1;
  for (const s of b.seats) { s.x += DX; s.z += DZ; s.band += bands; } add(a.seats, b.seats); add(a.servers, b.servers.map((r) => run(r))); add(a.solid, b.solid.map((r) => run(r))); add(a.decks, spots(b.decks)); for (const p of b.places) { p.x += DX; p.z += DZ; } add(a.places, b.places); return a;
}

/** The pictures of the second part's posters are numbered as in the catalogue of the whole map already (join-east.ts). */
function extras(a: ExtrasFile, b: ExtrasFile): ExtrasFile {
  const walls = a.walls.length, coats = a.coats.length; for (const p of b.prints) { p[1]! += walls; if (p[7]) p[7] += coats; } a.lamps = `${a.lamps}+${b.lamps}`; for (const w of b.wires) run(w, 3, 3);
  add(a.wires, b.wires); add(a.walls, spots(b.walls)); add(a.coats, b.coats); add(a.prints, b.prints); add(a.papers, spots(b.papers, 2, 4)); a.things = byName(a.things, b.things); a.winter = byName(a.winter, b.winter); a.floors = add(a.floors, spots(b.floors));
  add(a.vents, spots(b.vents, 0, 2)); add(a.litTrees, spots(b.litTrees)); add(a.flakes, spots(b.flakes, 0, 2)); add(a.festoons, spots(spots(b.festoons, 0, 2), 3, 5)); return a;
}

function roadsigns(a: RoadSignsFile, b: RoadSignsFile & { /** How many lamps the first part has. */ after?: number }): RoadSignsFile {
  const known = new Map(a.art.map((t, i) => [t, i])), of = b.art.map((t) => known.get(t) ?? a.art.push(t) - 1), art = (v: number): number => (v < 0 ? v : of[v]!); if (b.lamps.length && b.after === undefined) throw new Error('the signs of the second part do not know where its lamps begin');
  for (const q of b.names) { q[8] = art(q[8]); q[9] = art(q[9]); } for (const q of b.plates ?? []) q[5] = art(q[5] as number); for (const q of b.transit ?? []) q[5] = art(q[5] as number);
  add(a.names, spots(b.names, 1, 3)); a.plates = add(a.plates, spots(b.plates, 0, 2)); a.transit = add(a.transit, spots(b.transit, 1, 3)); add(a.lamps, b.lamps.map((l) => l + (b.after ?? 0))); return a;
}

/** Which numbers of a piece of a sign name a picture, by its kind (`Part` in signs.ts). */
const PICTURES: Record<number, readonly number[]> = { 0: [2], 1: [2], 3: [2], 4: [8, 9, 11], 5: [9], 6: [7, 8], 8: [2] };
function signs(a: SignsFile, b: SignsFile): SignsFile {
  const pages = a.pages.length, shops = a.ranks?.length ?? 0, first = (a.rects?.length ?? 0) / 5; a.pages.push(...b.pages); for (const s of b.signs) { s.shop += shops; s.page += pages; } add(a.signs, b.signs);
  const r = b.rects ?? [], n = b.numbers ?? []; for (let i = 0; i < r.length; i += 5) r[i]! += pages; for (let i = 0; i < n.length; i += 4) { n[i]! += shops; n[i + 1]! += first; } a.rects = add(a.rects, r); a.numbers = add(a.numbers, n);
  for (const p of b.parts ?? []) { p[1]! += shops; for (const i of PICTURES[p[0]!] ?? []) if (p[i] !== undefined && p[i]! >= 0) p[i]! += first; } a.parts = add(a.parts, b.parts); a.ranks = add(a.ranks, b.ranks); a.stamp = undefined; // (each part was held against its own houses when it was baked)
  for (const k of ['road', 'extras'] as const) { const o = (a[k] ??= {}), q = b[k] ?? {}; for (const id in q) if (!o[id]) o[id] = { ...q[id]!, page: q[id]!.page + pages }; } return a;
}

interface Park { name: string; x: number; z: number; ring: number[] }
/** Parks around either part are known to both. */
function parks(a: { parks: Park[] }, b: { parks: Park[] }): { parks: Park[] } {
  for (const p of b.parks) { p.x += DX; p.z += DZ; run(p.ring); if (!a.parks.some((q) => q.name === p.name && Math.hypot(q.x - p.x, q.z - p.z) < 60)) a.parks.push(p); } return a;
}

const JOIN: Record<string, (a: never, b: never) => unknown> = { streets, buildings, homes, parking, fences, patios, extras, roadsigns, signs, parks };
/** How the two halves of a file become one, or nothing if the file is there for the whole map, or for the city alone. */
export const joiner = (path: string): ((a: unknown, b: unknown) => unknown) | null => (SHEET.parts ? ((JOIN[/([a-z]+)\.json$/.exec(path)?.[1] ?? ''] as ((a: unknown, b: unknown) => unknown) | undefined) ?? null) : null);
