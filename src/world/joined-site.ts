/**
 * The city on the page, out of what one worker built, or one for each part of the map (workers/site.ts). Places are those of the whole map already; what is left to do is to go on counting where the part before
 * ends: walls, houses, shops, lobbies, and the materials of panes. The ground is not joined: each part has a mesh, roads and maps of its own (shared/halves.ts).
 */
import type { Head } from './ready.ts';
import type { BuildingRec, BuildingsFile } from '../shared/city-types.ts';
import type { Pane } from '../models/landmarks/panes.ts';
import type { Bvh } from '../render/bvh.ts';
import { PrimKind } from '../render/bvh.ts';
import type { EdgeRings } from './edges.ts';
import type { PackedLandmark, PackedPart, PackedSite, PackedTop } from '../workers/site.ts';
import { type CityData, type CityMesh, sameCity, WALL_WORDS } from './city.ts';
import type { Overview } from './overview.ts';
import type { Seen } from './footholds.ts';

/** Bytes of the record of a house, see buildCity. */ const HOUSE = 48;
/** What stays apart for each part of the map. */
export interface Plot { ground: PackedSite['ground']; /** its own height field */ height: Float32Array<ArrayBuffer>; edges: [EdgeRings, EdgeRings]; over: Overview | null; /** Its landmarks, as the stairs know them. */ seen: Seen[]; /** numbers of its materials on this page */ ids: Uint16Array; /** of a city that lies ready */ head: Head | null }
export interface Site extends Pick<PackedSite, 'plans' | 'screens' | 'marks' | 'tops' | 'express' | 'below' | 'tiles' | 'panels' | 'failed'> { plots: Plot[]; kinds: readonly Pane[]; leds: PackedPart[]; names: PackedPart[]; /** One of each part; `cityOf` makes one of them. */ cities: PackedSite['city'][]; /** the houses that the landmarks of each part bring */ extra: BuildingRec[][]; /** Where the numbers of each part begin. */ from: From[] }
/** Walls and houses that come before those of a part. */
export interface From { walls: number; houses: number }

/** `sites` in the order of HALVES, their materials known already (`ids`). */
export function joinSites(sites: (PackedSite & { ids: Uint16Array; head?: Head })[]): Site {
  const all = <T>(f: (s: PackedSite) => readonly T[]): T[] => sites.flatMap((s) => f(s) as T[]), from: From[] = []; let walls = 0, houses = 0, kinds = 0;
  for (const s of sites) {
    from.push({ walls, houses }); walls += s.city.walls.byteLength / (WALL_WORDS * 4); houses += s.city.bldg.byteLength / HOUSE;
    if (kinds) for (const m of s.marks) if (m.panes) for (let i = 0; i < m.panes.mat.length; i++) m.panes.mat[i] = m.panes.mat[i]! + kinds; kinds += s.kinds.length;
  }
  return {
    plans: all((s) => s.plans), screens: all((s) => s.screens), marks: all((s) => s.marks), kinds: all((s) => s.kinds), tops: all((s) => s.tops), tiles: all((s) => s.tiles), panels: all((s) => s.panels), leds: all((s) => s.leds), names: all((s) => s.names), failed: all((s) => s.failed),
    express: { parts: all((s) => s.express.parts), columns: all((s) => s.express.columns), lamps: all((s) => s.express.lamps) }, below: sites[0]!.below, cities: sites.map((s) => s.city), extra: sites.map((s) => s.marks.flatMap((m) => m.buildings ?? [])), from,
    plots: sites.map((s) => ({ ground: s.ground, height: s.height, edges: s.edges, over: s.over, seen: s.marks.map((m) => m.seen), ids: s.ids, head: s.head ?? null })),
  };
}

const EMPTY = new Float32Array(0);
/** Walls and roofs of all parts: their corners carry the number of their wall or house in the common lists. */
export function chunksOf(parts: readonly CityMesh[][], from: readonly From[]): CityMesh[] {
  parts.forEach((l, k) => { const { walls, houses } = from[k]!; if (k) for (const { positions: p } of l) for (let i = 3; i < p.length; i += 4) p[i] = p[i]! < 0 ? p[i]! - houses : p[i]! + walls; }); return parts.flat();
}
/** Walls and houses in one list. `file`: that of the whole map, in which those of the second part come after all of the first (`seam`). */
export function cityOf(file: BuildingsFile, { cities, extra, from }: Site): Omit<CityData, 'height' | 'roll'> & { height: Float32Array } {
  const own = cities.map((c, k) => { const b = k ? file.seam!.buildings : 0, s = k ? file.seam!.shops : 0, { kept, eaves, shops } = c.roll; if (b) for (let i = 0; i < kept.length; i++) kept[i] = kept[i]! + b; if (s) for (let i = 0; i < shops.length; i++) shops[i] = shops[i]! + s; return sameCity(file, { ...c.roll, kept, eaves, shops }, extra[k]!, k ? undefined : file.first); });
  const lobbies = cities.flatMap((c, k) => c.lobbies.map((l, i) => ({ ...l, b: own[k]!.buildings[c.roll.lobbies[i]!]! })));
  if (cities.length === 1) { const { lobbies: _l, roll: _r, ...walls } = cities[0]!; return { ...walls, ...own[0]!, lobbies, height: EMPTY }; }
  const bytes = (f: 'walls' | 'bldg'): ArrayBuffer => { const out = new Uint8Array(cities.reduce((n, c) => n + c[f].byteLength, 0)); let o = 0; for (const c of cities) { out.set(new Uint8Array(c[f]), o); o += c[f].byteLength; } return out.buffer; }, walls = bytes('walls'), u = new Uint32Array(walls);
  const shops = own.reduce((n, o) => n + o.shops.length, 0); let shopsBefore = 0, roomsBefore = 0;
  cities.forEach((c, k) => {
    const o = from[k]!.walls * WALL_WORDS, e = o + c.walls.byteLength / 4, mine = own[k]!.shops.length, houses = from[k]!.houses;
    for (let q = o; q < e; q += WALL_WORDS) {
      u[q + 5] = u[q + 5]! + houses; const s = u[q + 7]!, l = u[q + 8]!; if (s & 63 && shopsBefore) u[q + 7] = s + (shopsBefore << 6);
      if (l & 63) u[q + 8] = (((shops + roomsBefore + (l >>> 6) - mine) << 6) | (l & 63)) >>> 0; // (the records of the lobbies follow those of all shops)
    }
    shopsBefore += mine; roomsBefore += c.lobbies.length;
  });
  return { buildings: own.flatMap((o) => o.buildings), shops: own.flatMap((o) => o.shops), lobbies, bldg: bytes('bldg'), walls, wallCount: cities.reduce((n, c) => n + c.wallCount, 0), chunks: chunksOf(cities.map((c) => c.chunks), from), height: EMPTY };
}

/** What lies on the roofs and on the walls. */
export function joinTops(tops: PackedTop[], from: readonly From[]): PackedTop {
  if (tops.length === 1) return tops[0]!; const all = <T>(f: (t: PackedTop) => T[]): T[] => tops.flatMap(f);
  const set = (f: 'boxes' | 'balconies'): PackedTop['trim']['boxes'] => {
    const out = new Uint32Array(tops.reduce((n, t) => n + t.trim[f].count * 12, 0)), chunks: PackedTop['trim']['boxes']['chunks'] = []; let o = 0;
    tops.forEach((t, k) => { const s = t.trim[f], u = new Uint32Array(s.data, 0, s.count * 12); if (from[k]!.houses) for (let i = 9; i < u.length; i += 12) u[i] = u[i]! + from[k]!.houses; out.set(u, o * 12); for (const c of s.chunks) chunks.push({ ...c, first: c.first + o }); o += s.count; }); return { data: out.buffer, count: o, chunks };
  };
  return { roof: { items: all((t) => t.roof.items), vents: all((t) => t.roof.vents), trees: all((t) => t.roof.trees) }, trim: { boxes: set('boxes'), balconies: set('balconies') }, track: all((t) => t.track), paint: { sheets: one(tops.map((t) => t.paint?.sheets)), marks: one(tops.map((t) => t.paint?.marks)) } };
}
const one = (l: (Float32Array | undefined)[]): Float32Array<ArrayBuffer> => { const out = new Float32Array(l.reduce((n, f) => n + (f?.length ?? 0), 0)), u = new Uint32Array(out.buffer); let o = 0; for (const f of l) if (f) { u.set(new Uint32Array(f.buffer, f.byteOffset, f.length), o); o += f.length; } return out; };

/** Walls and houses that light hits go by the numbers they have on the page. */
function onwards(p: Uint32Array, { walls, houses }: From): void { for (let i = 3; i < p.length; i += 12) { const kind = (p[i]! >> 1) & 7; if (kind === PrimKind.Wall) p[i + 4] = p[i + 4]! + walls; else if (kind === PrimKind.Roof) p[i + 4] = p[i + 4]! + houses; } }
/** The same where every part stays a tree of its own (render/ray-blocks.ts). */
export function ownRays(trees: Bvh[], from: readonly From[]): Bvh[] { trees.forEach((t, k) => { if (k) onwards(new Uint32Array(t.prims), from[k]!); }); return trees; }
/** What light can hit: the tree of each part as it was sorted, under one new root. The numbers in them are changed in place; what comes back goes to the chip piece after piece. */
export function joinRays(trees: Bvh[], from: readonly From[]): { nodes: ArrayBuffer[]; prims: ArrayBuffer[] } {
  if (trees.length === 1) return { nodes: [trees[0]!.nodes], prims: [trees[0]!.prims] }; if (trees.length !== 2) throw new Error('a root has two branches');
  const root = new ArrayBuffer(64), f = new Float32Array(root), u = new Uint32Array(root); let nodes = 1, prims = 0;
  trees.forEach((t, k) => {
    const n = new Uint32Array(t.nodes), nf = new Float32Array(t.nodes), p = new Uint32Array(t.prims), later = (r: number): number => (r & 0x80000000 ? (r + prims) >>> 0 : r + nodes);
    for (let c = 0; c < 3; c++) { f[k * 8 + c] = Math.min(nf[c]!, nf[8 + c]!); f[k * 8 + 4 + c] = Math.max(nf[4 + c]!, nf[12 + c]!); } u[k ? 7 : 3] = nodes;
    for (let i = 0; i < n.length; i += 16) { n[i + 3] = later(n[i + 3]!); n[i + 7] = later(n[i + 7]!); }
    if (k) onwards(p, from[k]!);
    nodes += t.nodeCount; prims += t.primCount;
  });
  if (prims >= 1 << 24) throw new Error('more than a leaf of the tree can count'); return { nodes: [root, ...trees.map((t) => t.nodes)], prims: trees.map((t) => t.prims) };
}

/** Marks as the page wants them, see `Site`. */ export type Mark = PackedLandmark;
