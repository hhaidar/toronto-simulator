/**
 * Makes the city and the map east of it fit onto each other, so that both can be parts of one map (`toronto` in sheets.ts):
 *
 *   bun tools/sheets/join-east.ts          after `bake.ts city`, `bake.ts east` and `SHEET=toronto bun tools/art/build.ts`; twice does no harm
 *
 * Both maps hold the same streets for some eighty metres, from Sherbourne Street to Seaton Street and all the way up to Rosedale. East of the seam everything is as the valley has it, west of it as the city has it.
 * The city's streets are cut where they lie (public/data/city/streets.json, which no page shows by itself). The files of `east` stay as they were baked; its half of the joined map goes to public/data/toronto/east/,
 * in its own metres and with its own numbers. What the numbers of both have to do with each other is written down in `ties` (crossings) and `walkTies` (sidewalks); src/shared/joined.ts puts the halves together
 * when a page loads them.
 *
 * The two maps count metres from different places, a whole number apart (4320, as everything has to fit onto a grid); `east` was laid out so that near the seam everything lies where downtown has it (`fit` in geo-ref.ts).
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type BuildingsFile, isPlaces, type MarkingRec, type Poly, type RoadEdge, type StreetsFile } from '../../src/shared/city-types.ts';
import type { ParkingFile } from '../../src/shared/parking-types.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import { behindSeam, EARLY, EASTERN, EAST_X, RAVINE, SHEETS } from '../../src/shared/sheets.ts';
import { shopSeed } from '../../src/shared/shops.ts';
import { packThicket, readThicket } from '../../src/shared/thicket.ts';
import { type ExtrasFile, lampsKey } from '../../src/world/extras-types.ts';
import type { FencesFile } from '../../src/world/fences-types.ts';
import type { HomesFile } from '../../src/world/homes-types.ts';
import type { RoadSignsFile } from '../../src/world/roadsigns-types.ts';
import { shopStamp, type SignsFile } from '../../src/world/signs.ts';
import { buffer, diff, dropSmall, inter, polysToSet, r2, rect, shoelace, toPolys, union, type Line, type Paths } from '../data/streets-geom.ts';
import { drawn, movable, Waiting, wallsOf } from './numbers.ts';

const DATA = join(import.meta.dir, '../../public/data'), OUT = join(DATA, 'toronto/east'), { dx: DX, dz: DZ } = SHEETS.toronto.parts[1]!, V = SHEETS.east;
const read = async <T>(p: string): Promise<T> => (await Bun.file(join(DATA, p)).json()) as T, put = async (p: string, v: unknown): Promise<void> => { const t = JSON.stringify(v); await Bun.write(join(DATA, p), t); console.log(`${p}: ${(t.length / 1e6).toFixed(2)} MB`); }; mkdirSync(OUT, { recursive: true });
const r3 = (v: number): number => Math.round(v * 1000) / 1000, ease = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

// ---------------------------------------------------------------------------------------------------------- whose ground is it
/** Metres of downtown, like everything up to `put`. */
const FAR = 4e4, isEast = behindSeam;
const EAST: Paths = union(...EASTERN.map(({ x, z0, z1 }) => rect(x, Math.max(z0, -FAR), FAR, Math.min(z1, FAR))));
/** The ground that the valley has: its band and the sixty metres around it, as its streets were cut. */
const GROUND: Paths = inter(EAST, inter(rect(V.minX - 60 + DX, V.minZ - 60 + DZ, V.maxX + 60 + DX, V.maxZ + 60 + DZ), union(...V.band.map((b) => buffer([b.line.map((v, i) => v + (i & 1 ? DZ : DX))], b.half + 60, 'round')))));
const inside = (set: Paths, x: number, z: number): boolean => { let c = false; for (const p of set) for (let i = 0, k = p.length - 1; i < p.length; k = i++) { const a = p[i]!, b = p[k]!, X = x * 100, Z = z * 100; if (a.y > Z !== b.y > Z && X < ((b.x - a.x) * (Z - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
/** Ground that the city has to leave to the valley. */
const given = (x: number, z: number): boolean => isEast(x, z) && inside(GROUND, x, z);
/** Does what stands at a place come from the valley's files? Where its ground begins before the seam only ground and streets are the valley's: the city has houses, trees and lamps there as everywhere on its map. */
const CITY_TOP = SHEETS.city.pieces[0][1] - 60, plain = (x: number, z: number): boolean => x > EAST_X || (z < CITY_TOP && isEast(x, z));

/** The same list in metres of downtown: x at `xi` and z at `zi` of every `size` numbers from `from` on. Changes the list. */
const shift = (p: number[], size = 2, xi = 0, zi = 1, from = 0): number[] => { for (let i = from; i + Math.max(xi, zi) < p.length; i += size) { p[i + xi]! += DX; p[i + zi]! += DZ; } return p; };
/** And back to the valley's own metres, rounded. */
const back = (p: number[], size = 2, xi = 0, zi = 1, from = 0, r = r2): number[] => { for (let i = from; i + Math.max(xi, zi) < p.length; i += size) { p[i + xi] = r(p[i + xi]! - DX); p[i + zi] = r(p[i + zi]! - DZ); } return p; };
const box = (r: readonly number[]): [number, number, number, number] => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return [a, b, c, d]; };

/** The pieces of a line for which `own` holds, cut exactly where that changes; `size` numbers a point, the rest of them goes along. */
function pieces(p: readonly number[], own: (x: number, z: number) => boolean, size = 2, zi = 1): number[][] {
  const out: number[][] = []; let run: number[] = [], was = own(p[0]!, p[zi]!); if (was) run.push(...p.slice(0, size));
  for (let i = size; i < p.length; i += size) {
    const now = own(p[i]!, p[i + zi]!); if (now !== was) { let u = 0, v = 1; const at = (t: number): number[] => Array.from({ length: size }, (_, k) => p[i - size + k]! + (p[i + k]! - p[i - size + k]!) * t); for (let j = 0; j < 40; j++) { const t = (u + v) / 2, q = at(t); if (own(q[0]!, q[zi]!) === was) u = t; else v = t; } const q = at(now ? v : u); if (now) run = q; else { out.push([...run, ...q]); run = []; } }
    if (now) run.push(...p.slice(i, i + size)); was = now;
  } if (run.length) out.push(run); return out.filter((q) => { let l = 0; for (let i = size; i < q.length; i += size) l += Math.hypot(q[i]! - q[i - size]!, q[i + zi]! - q[i - size + zi]!); return l > 0.05; });
}

const SURFACES: Record<string, number> = { road: 1, sidewalk: 0.02, plaza: 1, grass: 1, lot: 1, lake: 10, pool: 1, boardwalk: 1, sand: 4, sites: 20 };
/** Surfaces on their side of the seam; only what touches it is cut. `keep`: the ground that is theirs, or that is not. They reach over it by a centimetre, so that no edge is left in between. */
function surfaces(l: readonly Poly[] = [], min: number, touches: (b: [number, number, number, number]) => boolean, gone: (b: [number, number, number, number]) => boolean, keep: (p: Paths) => Paths): Poly[] {
  return l.flatMap((p) => { const b = box(p.outer); if (gone(b)) return []; return touches(b) ? toPolys(dropSmall(keep(polysToSet([p])), 0.05), min) : [p]; });
}

// ---------------------------------------------------------------------------------------------------------- streets of both
const C = await read<StreetsFile & Record<string, any>>('city/streets.json'), E = await read<StreetsFile & Record<string, any>>('east/streets.json');
for (const n of [...E.nodes, ...E.walkNodes]) { n.x += DX; n.z += DZ; } for (const e of E.edges) shift(e.pts);

/** The streets of one side, cut at the seam; `ends`: the crossings made there. */
interface Net { nodes: StreetsFile['nodes']; edges: RoadEdge[]; nodeOf: Int32Array; edgeOf: Int32Array; ends: { node: number; name: string; up: boolean; /** Do its cars leave this half here? null: both ways. */ out: boolean | null }[] }
function net(s: StreetsFile, own: (x: number, z: number) => boolean): Net {
  const nodes: Net['nodes'] = [], edges: RoadEdge[] = [], nodeOf = new Int32Array(s.nodes.length).fill(-1), edgeOf = new Int32Array(s.edges.length).fill(-1), ends: Net['ends'] = [];
  const node = (i: number): number => (nodeOf[i]! >= 0 ? nodeOf[i]! : (nodeOf[i] = nodes.push({ ...s.nodes[i]!, edges: [] }) - 1));
  s.edges.forEach((e, i) => {
    const n = e.pts.length / 2, p = Array.from({ length: n }, (_, k) => [e.pts[k * 2]!, e.pts[k * 2 + 1]!, e.elev?.[k] ?? 0]).flat();
    pieces(p, own, 3, 1).forEach((q) => {
      const same = (at: number, to: number): boolean => Math.hypot(q[at]! - p[to]!, q[at + 1]! - p[to + 1]!) < 1e-6, first = same(0, 0), last = same(q.length - 3, p.length - 3), end = (at: number, out: boolean): number => { const k = nodes.push({ x: r2(q[at]!), z: r2(q[at + 1]!), signal: false, edges: [] }) - 1; ends.push({ node: k, name: e.name, up: Math.abs(q[at + 2]!) > 3, out: e.fwd && e.back ? null : e.fwd ? out : !out }); return k; };
      const a = first ? node(e.a) : end(0, false), b = last ? node(e.b) : end(q.length - 3, true); if (first && last) edgeOf[i] = edges.length; else if (edgeOf[i]! < 0) edgeOf[i] = edges.length;
      const pts: number[] = [], elev: number[] = []; for (let k = 0; k < q.length; k += 3) { pts.push(r2(q[k]!), r2(q[k + 1]!)); elev.push(r2(q[k + 2]!)); } const f: RoadEdge = { ...e, a, b, pts }; if (e.elev) f.elev = elev; edges.push(f);
    });
  });
  edges.forEach((e, i) => { nodes[e.a]!.edges.push(i); if (e.b !== e.a) nodes[e.b]!.edges.push(i); }); return { nodes, edges, nodeOf, edgeOf, ends };
}
const west = net(C, (x, z) => !given(x, z)), east = net(E, (x, z) => isEast(x, z));
// where the city was cut by an earlier run its streets end on the seam already
const onSeam = (x: number, z: number): boolean => [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].some(([a, b]) => given(x + a!, z + b!)) && !given(x, z);
west.nodes.forEach((m, i) => { const e = west.edges[m.edges[0]!]!; if (m.edges.length === 1 && onSeam(m.x, m.z) && !west.ends.some((q) => q.node === i)) west.ends.push({ node: i, name: e.name, up: Math.abs((e.b === i ? e.elev?.at(-1) : e.elev?.[0]) ?? 0) > 3, out: e.fwd && e.back ? null : (e.b === i) === !!e.fwd }); });
// the ramp lies on the street west of the seam
for (const e of west.edges) if (e.elev && Math.max(...e.elev) < 1.3 && Math.max(...e.pts.filter((_, i) => !(i & 1))) > EARLY.x - 1) delete e.elev;
/** Pairs of crossings that are one and the same: number in the valley's half, number in the city's. */
const ties: [number, number][] = [], lonely: string[] = [], open = new Set(west.ends);
for (const q of east.ends) { const n = east.nodes[q.node]!; let best: Net['ends'][number] | null = null, least = 4; for (const w of open) { const m = west.nodes[w.node]!, d = Math.hypot(m.x - n.x, m.z - n.z); if (w.up === q.up && (w.out === null || w.out !== q.out) && (q.out === null || w.out !== q.out) && d < least) { least = d; best = w; } } if (!best) continue; open.delete(best); ties.push([q.node, best.node]); }
// what the city's data itself ends with there meets the crossing that lies just beyond the seam
for (const w of [...open]) { const m = west.nodes[w.node]!; let k = -1, least = 6; east.nodes.forEach((n, i) => { const d = Math.hypot(m.x - n.x, m.z - n.z); if (d < least && !ties.some(([t]) => t === i)) { least = d; k = i; } }); if (k >= 0) { ties.push([k, w.node]); open.delete(w); } }
west.nodes.forEach((m, i) => { if (m.edges.length !== 1 || Math.abs(m.x - EAST_X) > 3 || ties.some(([, c]) => c === i)) return; let k = -1, least = 6; east.nodes.forEach((n, j) => { const d = Math.hypot(m.x - n.x, m.z - n.z); if (d < least && !ties.some(([t]) => t === j)) { least = d; k = j; } }); if (k >= 0) ties.push([k, i]); else lonely.push(`city ${west.edges[m.edges[0]!]!.name} ${m.x.toFixed(0)},${m.z.toFixed(0)}`); });
for (const q of east.ends) if (!ties.some(([t]) => t === q.node)) lonely.push(`valley ${q.name || 'ramp'} ${east.nodes[q.node]!.x.toFixed(0)},${east.nodes[q.node]!.z.toFixed(0)}`);
for (const w of open) lonely.push(`city ${w.name || 'ramp'} ${west.nodes[w.node]!.x.toFixed(0)},${west.nodes[w.node]!.z.toFixed(0)}`);
console.log(`streets: city ${west.nodes.length} crossings and ${west.edges.length} streets, valley ${east.nodes.length} and ${east.edges.length}; tied at ${ties.map(([v, c]) => `${west.nodes[c]!.x.toFixed(0)},${west.nodes[c]!.z.toFixed(0)} (${west.edges[west.nodes[c]!.edges[0]!]!.name || 'ramp'}, ${Math.hypot(west.nodes[c]!.x - east.nodes[v]!.x, west.nodes[c]!.z - east.nodes[v]!.z).toFixed(2)} m)`).join('; ')}${lonely.length ? `\n  goes no further: ${lonely.join(', ')}` : ''}`);
/** The sidewalks of one side, cut at the seam; `ends`: where they were cut, or where they stop just before it. */
interface Feet { nodes: { x: number; z: number }[]; edges: StreetsFile['walkEdges']; ends: number[] }
function feet(s: StreetsFile, own: (x: number, z: number) => boolean): Feet {
  const nodes: Feet['nodes'] = [], ends: number[] = [], to = new Map<number, number>(), step = (i: number): number => { let k = to.get(i); if (k === undefined) to.set(i, k = nodes.push({ ...s.walkNodes[i]! }) - 1); return k; }, edges: Feet['edges'] = [];
  for (const w of s.walkEdges) {
    const a = s.walkNodes[w.a]!, b = s.walkNodes[w.b]!, p = own(a.x, a.z), q = own(b.x, b.z); if (!p && !q) continue; if (p && q) { edges.push({ ...w, a: step(w.a), b: step(w.b) }); continue; }
    let u = 0, v = 1; for (let i = 0; i < 40; i++) { const t = (u + v) / 2; if (own(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t) === p) u = t; else v = t; } const t = p ? u : v, k = nodes.push({ x: r2(a.x + (b.x - a.x) * t), z: r2(a.z + (b.z - a.z) * t) }) - 1; ends.push(k); edges.push(p ? { ...w, a: step(w.a), b: k } : { ...w, a: k, b: step(w.b) });
  } return { nodes, edges, ends };
}
const cityFeet = feet(C, (x, z) => !given(x, z)), eastFeet = feet(E, isEast), walkTies: [number, number][] = []; {
  const NEAR = 6, many = new Uint8Array(cityFeet.nodes.length); for (const w of cityFeet.edges) { many[w.a]!++; many[w.b]!++; }
  const close = (x: number, z: number): boolean => [[NEAR, 0], [0, NEAR], [0, -NEAR]].some(([a, b]) => isEast(x + a!, z + b!)), loose = cityFeet.nodes.flatMap((n, i) => (many[i] === 1 && close(n.x, n.z) ? [i] : [])), free = new Set(loose), taken = new Set<number>();
  const pairs = eastFeet.ends.flatMap((k) => { const n = eastFeet.nodes[k]!; return cityFeet.nodes.flatMap((m, i) => { const d = Math.hypot(m.x - n.x, m.z - n.z); return d < NEAR && many[i] && close(m.x, m.z) ? [{ k, i, d: d + (many[i] === 1 ? 0 : 3) }] : []; }); }).sort((p, q) => p.d - q.d);
  for (const { k, i } of pairs) { if (taken.has(k) || (many[i] === 1 && !free.has(i))) continue; taken.add(k); free.delete(i); walkTies.push([k, i]); }
  // downtown's own lines often stop a few steps before the seam: they get those
  const inside = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; }, roads = C.road.filter((q) => box(q.outer)[2] > EAST_X - 100), onRoad = (x: number, z: number): boolean => roads.some((q) => inside(q.outer, x, z) && !(q.holes ?? []).some((h) => inside(h, x, z))); let more = 0;
  for (const k of eastFeet.ends) {
    if (taken.has(k)) continue; const n = eastFeet.nodes[k]!; let best = -1, least = 14; cityFeet.nodes.forEach((m, i) => { const d = Math.hypot(m.x - n.x, m.z - n.z); if (d < least && many[i] && Math.abs(m.z - n.z) < 2.5 + 0.6 * Math.abs(m.x - n.x) && ![0.2, 0.4, 0.6, 0.8].some((t) => onRoad(n.x + (m.x - n.x) * t, n.z + (m.z - n.z) * t))) { least = d; best = i; } }); if (best < 0) continue;
    const w = eastFeet.edges.find((e) => e.a === k || e.b === k)!, i = cityFeet.nodes.push({ x: n.x, z: n.z }) - 1; cityFeet.edges.push({ a: best, b: i, kind: 0, width: w.width }); free.delete(best); taken.add(k); walkTies.push([k, i]); more++;
  }
  const left = eastFeet.ends.filter((k) => !taken.has(k)).map((k) => eastFeet.nodes[k]!), at = (n: { x: number; z: number }): string => `${n.x.toFixed(0)},${n.z.toFixed(0)}`; console.log(`sidewalks: ${walkTies.length} go on across the seam, ${more} of them with a last piece on downtown's side${left.length ? `; the valley's end at ${left.map(at).join(' ')}` : ''}${free.size ? `; the city's end at ${[...free].map((i) => at(cityFeet.nodes[i]!)).join(' ')}` : ''}`);
}
if (process.argv.includes('--look')) process.exit(0);

// ---------------------------------------------------------------------------------------------------------- the city's half: only what stands on the seam changes
const [gx0, gz0, gx1, gz1] = box(GROUND.flatMap((p) => p.flatMap((q) => [q.x / 100, q.y / 100]))), near = (b: readonly number[]): boolean => b[2]! > gx0 && b[0]! < gx1 && b[3]! > gz0 && b[1]! < gz1, free = (x: number, z: number): boolean => !given(x, z), GROWN = GROUND;
/** South of the lanes the City's survey of the deck downtown has the pavement on which the next ramp comes in; the valley's begins without it, so it runs out before the seam. */
const TAPER: Paths = union(polysToSet([{ outer: [EARLY.x - 110, 404.4, EARLY.x, 400.62, EARLY.x + 1, 400.62, EARLY.x + 1, 405.2, EARLY.x - 110, 405.2] }]));
const paint = (l: readonly number[][] | undefined, own: (x: number, z: number) => boolean, head = 4): number[][] => (l ?? []).flatMap((q) => pieces(q.slice(head), own, 3, 2).map((p) => [...q.slice(0, head), ...p.map(r3)]));
const marks = (l: readonly MarkingRec[] | undefined, own: (x: number, z: number) => boolean): MarkingRec[] => (l ?? []).flatMap((m): MarkingRec[] => { if (m.t < 2) return pieces(m.p, own).map((p) => ({ ...m, p: p.map(r2) })); const [a, b, c, d] = isPlaces(m) ? box(m.p) : [m.p[0]!, m.p[1]!, m.p[0]!, m.p[1]!]; return own((a + c) / 2, (b + d) / 2) ? [m] : []; });
const at = <T extends readonly any[]>(l: readonly T[] | undefined, own: (x: number, z: number) => boolean, xi = 0, zi = 1): T[] => (l ?? []).filter((q) => own(q[xi], q[zi]));
{
  const node = (i: number | undefined): number => (i === undefined || i < 0 ? -1 : west.nodeOf[i]!), edge = (i: number | undefined): number => (i === undefined || i < 0 ? -1 : west.edgeOf[i]!);
  const lost = C.signals.filter((q) => node(q[3]) < 0 || edge(q[4]) < 0).length; if (lost) console.warn(`  ${lost} signals of the city stand on the valley's ground`);
  const S: Record<string, any> = { ...C, nodes: west.nodes, edges: west.edges, walkNodes: cityFeet.nodes, walkEdges: cityFeet.edges.map((w) => (w.node === undefined ? w : { ...w, node: node(w.node), edge: edge(w.edge) })), signals: C.signals.filter((q) => node(q[3]) >= 0 && edge(q[4]) >= 0).map((q) => { const o = q.slice() as typeof q; o[3] = node(q[3]); o[4] = edge(q[4]); return o; }) };
  // the open piece of a brook that would end at the seam in a wall stays in its pipe until the ravine of the other half takes it up
  const stub = (p: Poly): boolean => { const [a, , c] = box(p.outer); return c > EAST_X - 1 && c - a < 90 && Math.abs(shoelace(p.outer)) < 1500; }; C.grass.push(...C.lake.filter(stub)); C.lake = C.lake.filter((p) => !stub(p));
  for (const [k, min] of Object.entries(SURFACES)) if (C[k]) S[k] = surfaces(C[k], min, near, () => false, (p) => diff(p, GROWN));
  S.decks = C.decks.flatMap((d) => (d.kind === 'expressway' && box(d.poly.outer)[2] > EARLY.x - 110 ? toPolys(dropSmall(diff(polysToSet([d.poly]), EAST, TAPER), 1), 1).map((poly) => ({ ...d, poly })) : [d]));
  S.markings = marks(C.markings, free); S.barriers = paint(C.barriers, free, 0); S.deckPaint = { lines: paint(C.deckPaint?.lines, free), marks: marks(C.deckPaint?.marks, free) };
  S.bents = at(C.bents, free); S.masts = at(C.masts, free, 0, 2); S.gantries = at(C.gantries, free); S.boards = at(C.boards, free, 0, 2); S.barrels = at(C.barrels, free, 0, 2); S.exits = at(C.exits, free); S.pillars = at(C.pillars, free); S.rods = at(C.rods, free, 0, 2);
  S.streetNames = [...new Set(west.edges.map((e) => e.name).filter(Boolean))].sort(); if (!process.argv.includes('--dry')) await put('city/streets.json', S);
}

// ---------------------------------------------------------------------------------------------------------- houses of the valley, and what is fixed to them
const cb = await read<BuildingsFile>('city/buildings.json'), eb = await read<BuildingsFile & Record<string, unknown>>('east/buildings.json');
for (const b of eb.buildings) { shift(b.outer); b.holes?.forEach((h) => shift(h)); if (b.crest) shift(b.crest, 3, 0, 2); }
const theirs = cb.buildings.map((b) => ({ b, q: box(b.outer) })).filter(({ q }) => q[2] > EAST_X - 140), stays: number[][] = [], houseOf = new Int32Array(eb.buildings.length).fill(-1), houses: BuildingsFile['buildings'] = [], here = new Uint8Array(eb.buildings.length);
const whole = new Map<string, number[]>(); for (const b of eb.buildings) { const q = box(b.outer), k = b.osm ?? '', o = whole.get(k); if (!k) continue; if (!o) whole.set(k, [...q]); else { o[0] = Math.min(o[0]!, q[0]); o[1] = Math.min(o[1]!, q[1]); o[2] = Math.max(o[2]!, q[2]); o[3] = Math.max(o[3]!, q[3]); } }
eb.buildings.forEach((b, i) => { // the parts of one house stay together; one that stands across the seam is the valley's if the city has left it out
  const own = box(b.outer), q = whole.get(b.osm ?? '') ?? own, corners = [[q[0]!, q[1]!], [q[2]!, q[1]!], [q[2]!, q[3]!], [q[0]!, q[3]!]] as const; if (!corners.some(([x, z]) => isEast(x, z))) return;
  if (!corners.every(([x, z]) => plain(x, z))) { const size = (own[2] - own[0]) * (own[3] - own[1]); if (theirs.some(({ q: o, b: c }) => c.y0 < b.y1 && b.y0 < c.y1 && Math.max(0, Math.min(o[2], own[2]) - Math.max(o[0], own[0])) * Math.max(0, Math.min(o[3], own[3]) - Math.max(o[1], own[1])) > 0.35 * size)) return; stays.push([q[0]! - 3, q[1]! - 3, q[2]! + 3, q[3]! + 3]); }
  here[i] = 1;
});
{ // all others keep their numbers (numbers.ts): where a house has gone, one from the end of the list with as many walls takes its place, and so on, until only the last ones are left
  const free = movable(eb.buildings), waiting = new Waiting(eb.buildings, eb.buildings.flatMap((b, i) => (here[i] && free(b) ? [i] : [])), wallsOf), gone = new Uint8Array(here.length); let last = -1, moved = 0;
  for (let i = 0; i < here.length; i++) {
    if (here[i] && !gone[i]) { houseOf[i] = houses.length; houses.push(eb.buildings[i]!); continue; } const w = wallsOf(eb.buildings[i]!); let k = waiting.like(w); if (k <= i && !here[i]) k = waiting.almost(Number(w), (q) => q > i);
    if (k > i) { gone[k] = 1; houseOf[k] = houses.length; houses.push(eb.buildings[k]!); moved++; } else if (last < 0) last = houses.length;
  }
  console.log(`  ${moved} houses have taken the numbers of others, ${last < 0 ? 0 : houses.length - last} at the end of the list have moved up`);
}
/** Does a thing belong to the valley's half? What stands at a house that reaches over the seam goes with it. */
const mine = (x: number, z: number): boolean => plain(x, z) || stays.some((q) => x > q[0]! && x < q[2]! && z > q[1]! && z < q[3]!);
const shopOf = new Int32Array(eb.shops.length).fill(-1), shops: BuildingsFile['shops'] = []; eb.shops.forEach((s, i) => { const b = houseOf[s.b]!; if (b >= 0) { shopOf[i] = shops.length; shops.push(drawn({ ...s, b }, shopSeed(s))); } });
for (const b of houses) { back(b.outer); b.holes?.forEach((h) => back(h)); if (b.crest) back(b.crest, 3, 0, 2, 0, r3); }
const built: BuildingsFile = { ...eb, buildings: houses, shops }; console.log(`houses: ${houses.length} of ${eb.buildings.length}, ${stays.length} pieces of houses across the seam; ${shops.length} shops`); await put('toronto/east/buildings.json', built);

// ---------------------------------------------------------------------------------------------------------- the valley's half of the streets
/** What of a list of the valley's belongs to its half: places, and rings by their middle. */
const spots = <T extends readonly any[]>(l: readonly T[] | undefined, xi = 0, zi = 1, own = mine): T[] => (l ?? []).filter((q) => own(q[xi] + DX, q[zi] + DZ));
const rings = (l: readonly number[][] | undefined, from = 0, own = mine): number[][] => (l ?? []).filter((q) => { const [a, b, c, d] = box(q.slice(from)); return own((a + c) / 2 + DX, (b + d) / 2 + DZ); });
/** Paint of the valley's, cut where the seam is. */
const painted = (l: readonly MarkingRec[] | undefined, own: (x: number, z: number) => boolean): MarkingRec[] => { const by = (m: MarkingRec, x: number, z: number): MarkingRec => ({ ...m, p: m.p.map((v, i) => (!isPlaces(m) && i > 1 ? v : r2(v + (i & 1 ? z : x)))) }); return marks((l ?? []).map((m) => by(m, DX, DZ)), own).map((m) => by(m, -DX, -DZ)); };
const lampOf = new Int32Array(E.lamps.length).fill(-1), lamps: StreetsFile['lamps'] = [];
{
  E.lamps.forEach((q, i) => { if (plain(q[0] + DX, q[1] + DZ)) { lampOf[i] = lamps.length; lamps.push(q); } });
  const S: Record<string, any> = { ...E, ties, walkTies }, half = (p: Paths): Paths => inter(p, EAST), polys = (p: Poly): Poly => ({ outer: shift(p.outer.slice()), ...(p.holes ? { holes: p.holes.map((h) => shift(h.slice())) } : {}) }), home = (p: Poly): Poly => ({ outer: back(p.outer), ...(p.holes ? { holes: p.holes.map((h) => back(h)) } : {}) });
  const over = (b: readonly number[]): boolean => b[0]! < EAST_X + 0.05, away = (b: readonly number[]): boolean => b[2]! < Math.min(...EASTERN.map((q) => q.x));
  for (const [k, min] of Object.entries(SURFACES)) if (E[k]) S[k] = surfaces((E[k] as Poly[]).map(polys), min, over, away, half).map(home);
  const [road, city] = [polysToSet((E.road as Poly[]).map(polys)), box([0, 0])]; void city;
  const inWay = [...C.lamps.map((q) => ['lamp', q[0], q[1]] as const), ...C.trees.map((q) => ['tree', q[0], q[1]] as const), ...C.furniture.map((q) => [q[0], q[1], q[2]] as const)].filter(([k, x, z]) => k !== 'manhole' && x > EARLY.x && x <= EAST_X && z > EARLY.z0 && z < EARLY.z1 && inside(road, x, z)); if (inWay.length) console.warn(`  on the valley's asphalt stand things of the city: ${inWay.map(([k, x, z]) => `${k} ${x},${z}`).join('; ')}`);
  S.nodes = east.nodes.map((n) => ({ ...n, x: r2(n.x - DX), z: r2(n.z - DZ) })); S.edges = east.edges.map((e) => ({ ...e, pts: back(e.pts) }));
  const line = (p: number[], size: number, zi: number): number[][] => pieces(shift(p.slice(), size, 0, zi), isEast, size, zi).map((q) => back(q.map(r3), size, 0, zi));
  S.decks = E.decks.flatMap((d) => { const p = polys(d.poly), b = box(p.outer); return away(b) ? [] : (over(b) ? toPolys(dropSmall(half(polysToSet([p])), 1), 1) : [p]).map((poly) => ({ ...d, poly: home(poly) })); });
  S.markings = painted(E.markings, isEast);
  const high = (l: number[][] | undefined, head: number): number[][] => (l ?? []).flatMap((q) => line(q.slice(head), 3, 2).map((p) => [...q.slice(0, head), ...p]));
  S.deckPaint = { lines: high(E.deckPaint?.lines, 4), marks: painted(E.deckPaint?.marks, isEast) }; S.barriers = high(E.barriers, 0);
  S.guards = (E.guards ?? []).flatMap((g) => { const p = shift(g.slice(1), 4, 0, 2), l = pieces(p, isEast, 4, 2), code = g[0]!; return l.map((q) => { const same = (i: number, k: number): boolean => Math.hypot(q[i]! - p[k]!, q[i + 2]! - p[k + 2]!) < 1e-6, a = same(0, 0) ? (code & 3) + (code & 16) : 1, b = same(q.length - 4, p.length - 4) ? (code & 12) + (code & 32) : 4; return [l.length === 1 && a === (code & 3) + (code & 16) && b === (code & 12) + (code & 32) ? code : a + b, ...back(q.map(r3), 4, 0, 2)]; }); });
  S.pads = (E.pads ?? []).filter((t) => isEast((t[0]! + t[3]! + t[6]!) / 3 + DX, (t[2]! + t[5]! + t[8]!) / 3 + DZ)); S.supports = spots(E.supports, 0, 1, isEast); S.masts = spots(E.masts, 0, 2, isEast); S.gantries = spots(E.gantries, 0, 1, isEast); S.boards = spots(E.boards, 0, 2, isEast); S.barrels = spots(E.barrels, 0, 2, isEast); S.exits = spots(E.exits, 0, 1, isEast);
  S.tracks = (E.tracks ?? []).flatMap((t: { pts: number[] }) => line(t.pts, 2, 1).map((pts) => ({ ...t, pts }))); S.power = E.power; S.tram = (E.tram ?? []).flatMap((t) => line(t, 2, 1)); S.trails = (E.trails ?? []).flatMap((t: number[]) => line(t, 2, 1));
  S.trees = spots(E.trees); S.lamps = lamps; S.furniture = spots(E.furniture, 1, 2); S.flags = spots(E.flags); S.pillars = spots(E.pillars); S.stops = E.stops.filter((q) => plain(q.x + DX, q.z + DZ));
  S.signals = spots(E.signals, 0, 1, isEast).flatMap((q) => { const n = east.nodeOf[q[3]]!, e = east.edgeOf[q[4]]!, o = q.slice() as typeof q; if (n < 0 || e < 0) return []; o[3] = n; o[4] = e; return [o]; });
  S.walkNodes = eastFeet.nodes.map((n) => ({ ...n, x: r2(n.x - DX), z: r2(n.z - DZ) })); S.walkEdges = eastFeet.edges.map((w) => ({ ...w, ...(w.node === undefined ? {} : { node: w.node < 0 ? -1 : east.nodeOf[w.node]!, edge: w.edge === undefined || w.edge < 0 ? -1 : east.edgeOf[w.edge]! }) }));
  S.streetNames = [...new Set(east.edges.map((e) => e.name).filter(Boolean))].sort(); for (const [k, v] of Object.entries(E)) if (Array.isArray(v) && Array.isArray(S[k]) && v.length !== S[k].length) console.log(`  ${k}: ${S[k].length} of ${v.length}`); await put('toronto/east/streets.json', S);
}

// ---------------------------------------------------------------------------------------------------------- everything that counts into them
const byName = (o: Record<string, number[][]>, own = mine): Record<string, number[][]> => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, spots(l, 0, 2, own)] as const).filter(([, l]) => l.length));
{ const art = await read<{ pictures: { id: string }[] }>('toronto/art.json'), was = (await read<{ pictures: { id: string }[] }>('east/art.json')).pictures, page = was.map((p) => art.pictures.findIndex((q) => q.id === p.id)), pic = (k: number): number => { if (k >= 0 && page[k]! < 0) throw new Error(`${was[k]!.id} is not on the page of pictures of the whole map: SHEET=toronto bun tools/art/build.ts`); return k < 0 ? k : page[k]!; };
  // a painting stays with its house: `left` are the corners of those that the city has already, `came` those of all others
  const corner = (px: number, pz: number): string => `${Math.floor(px * 2)},${Math.floor(pz * 2)}`, came = new Set<string>(), left = new Set<string>(), note = (set: Set<string>, l: readonly number[], dx: number, dz: number): void => { for (let i = 0; i < l.length; i += 2) for (const a of [-0.15, 0.15]) for (const b of [-0.15, 0.15]) set.add(corner(l[i]! - dx + a, l[i + 1]! - dz + b)); };
  eb.buildings.forEach((b, i) => { for (const l of [b.outer, ...(b.holes ?? [])]) houseOf[i]! < 0 ? note(left, l, DX, DZ) : note(came, l, 0, 0); });
  const x = await read<ExtrasFile>('east/extras.json'), w = x.walls.map((q) => { const [o] = left.has(corner(q[0], q[1])) && !came.has(corner(q[0], q[1])) ? [] : spots([q as unknown as number[]], 0, 1); return o ?? null; }), wallOf = new Int32Array(w.length).fill(-1), walls = w.flatMap((q, i) => { if (!q) return []; wallOf[i] = 0; return [q]; }); let k = 0; w.forEach((q, i) => { if (q) wallOf[i] = k++; });
  if (x.wooden.length || x.poles.length || x.lines.length || x.drops.length) console.warn('  wooden poles in the valley: nobody has told this tool what to do with them');
  await put('toronto/east/extras.json', { ...x, lamps: lampsKey(lamps), wires: x.wires.flatMap((q) => pieces(shift(q.slice(3), 3, 0, 2), plain, 3, 2).map((p) => [...q.slice(0, 3), ...back(p.map(r3), 3, 0, 2, 0, r3)])), things: byName(x.things), winter: byName(x.winter), walls, floors: spots(x.floors), prints: x.prints.flatMap((q) => (wallOf[q[1]!]! < 0 ? [] : [[pic(q[0]!), wallOf[q[1]!]!, ...q.slice(2)]])), papers: spots(x.papers, 2, 4).map((q) => [pic(q[0]!), ...q.slice(1)]), vents: spots(x.vents, 0, 2), litTrees: spots(x.litTrees), flakes: spots(x.flakes, 0, 2), festoons: x.festoons.filter((q) => plain(q[0]! + DX, q[2]! + DZ)), people: { rink: [], benches: [], buskers: [] } }); }
{ const h = await read<HomesFile>('east/homes.json'); await put('toronto/east/homes.json', { ...h, models: byName(h.models), props: byName(h.props), fences: rings(h.fences, 2), parts: spots(h.parts, 1, 3), beds: rings(h.beds, 2), hedges: rings(h.hedges, 2), plants: spots(h.plants, 1, 3), yards: rings(h.yards) } satisfies HomesFile); }
{ const p = await read<ParkingFile>('east/parking.json'); await put('toronto/east/parking.json', { ...p, stalls: spots(p.stalls, 0, 1, plain), marks: painted(p.marks, plain), things: spots(p.things, 1, 2, plain), garages: p.garages.filter((g) => { const [a, b, c, d] = box(g.ring); return plain((a + c) / 2 + DX, (b + d) / 2 + DZ); }) } satisfies ParkingFile); }
{ const q = await read<FencesFile>('east/fences.json'), ends = (l: number[][], a: number, b: number, c: number, d: number): number[][] => l.filter((o) => mine((o[a]! + o[c]!) / 2 + DX, (o[b]! + o[d]!) / 2 + DZ));
  await put('toronto/east/fences.json', { ...q, runs: ends(q.runs, 2, 4, 5, 7), solids: ends(q.solids, 2, 3, 4, 5), hedges: ends(q.hedges, 0, 1, 2, 3) } satisfies FencesFile); }
{ const p = await read<PatiosFile>('east/patios.json'), here = (x: number, z: number): boolean => plain(x + DX, z + DZ);
  await put('toronto/east/patios.json', { ...p, things: byName(p.things, plain), open: byName(p.open, plain), shut: byName(p.shut, plain), festoons: p.festoons.filter((q) => here(q[0]!, q[2]!)), seats: p.seats.filter((q) => here(q.x, q.z)), servers: p.servers.filter((r) => here(r[0]!, r[1]!)), solid: p.solid.filter((r) => here(r[0]!, r[1]!)), decks: p.decks.filter((q) => here(q[0]!, q[1]!)), places: p.places.filter((q) => here(q.x, q.z)) } satisfies PatiosFile); }
// what was made for this map only, or has nothing near the seam
for (const f of ['rise.json', 'parks.json', 'footholds.bin', 'woods.bin', 'meadow.bin']) await Bun.write(join(OUT, f), Bun.file(join(DATA, 'east', f)));
{ const g = await read<SignsFile>('east/signs.json'), numbers: number[] = [], ranks: number[] = new Array<number>(shops.length).fill(1), n = g.numbers ?? []; for (let i = 0; i < n.length; i += 4) { const k = shopOf[n[i]!]!; if (k >= 0) numbers.push(k, n[i + 1]!, n[i + 2]!, n[i + 3]!); } (g.ranks ?? []).forEach((v, i) => { const k = shopOf[i] ?? -1; if (k >= 0) ranks[k] = v; });
  await put('toronto/east/signs.json', { ...g, signs: g.signs.flatMap((s) => (shopOf[s.shop]! < 0 ? [] : [{ ...s, shop: shopOf[s.shop]! }])), numbers, parts: (g.parts ?? []).flatMap((p) => (shopOf[p[1]!]! < 0 ? [] : [[p[0]!, shopOf[p[1]!]!, ...p.slice(2)]])), ranks, stamp: shopStamp(built) } satisfies SignsFile); }
{ const r = await read<RoadSignsFile>('east/roadsigns.json'); await put('toronto/east/roadsigns.json', { ...r, names: spots(r.names, 1, 3, isEast), plates: spots(r.plates, 0, 2, isEast), transit: spots(r.transit, 1, 3, isEast), lamps: r.lamps.map((i) => lampOf[i]!).filter((i) => i >= 0), after: C.lamps.length } satisfies RoadSignsFile & { after: number }); }
{ const cells = new Map<number, number[]>(); readThicket(await Bun.file(join(DATA, 'east/thicket.bin')).arrayBuffer(), (x, z) => { if (!plain(x + DX, z + DZ)) return; const j = Math.floor(z * 2), i = Math.floor(x * 2), l = cells.get(j); if (l) l.push(i); else cells.set(j, [i]); }); const runs: [number, number, number][] = []; for (const j of [...cells.keys()].sort((a, b) => a - b)) { const l = [...new Set(cells.get(j)!)].sort((a, b) => a - b); for (let i = 0; i < l.length; ) { let k = i; while (k + 1 < l.length && l[k + 1] === l[k]! + 1) k++; runs.push([j, l[i]!, l[k]!]); i = k + 1; } } await Bun.write(join(OUT, 'thicket.bin'), packThicket(runs)); console.log(`thicket.bin: ${runs.length} stretches`); }
