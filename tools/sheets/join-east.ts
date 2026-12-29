/**
 * Makes the city and the valley of the Don fit onto each other, so that both can be parts of one map (`toronto` in sheets.ts):
 *
 *   bun tools/sheets/join-east.ts          after `bake.ts city`, `bake.ts valley` and `SHEET=toronto bun tools/art/build.ts`; twice does no harm
 *
 * Both maps hold the same streets along Lower Sherbourne and Princess Street. East of the seam everything is as the valley has it, west of it as the city has it. The city's streets are cut where they lie
 * (public/data/city/streets.json, which no page shows by itself). The valley's files stay as they are for phones, where one crosses from map to map and both need the sixty metres they share; its
 * half of the joined map goes to public/data/toronto/east/, in its own metres and with its own numbers. What the numbers of both have to do with each other is written down in `ties`; src/shared/joined.ts puts
 * the halves together when a page loads them.
 *
 * The two maps count metres from different places, and a degree is not equally long in both: moved by a whole number of metres (4320, as everything is that has to fit onto a grid) the valley's streets lie
 * 1.7 m too far east and 1.2 m too far north at the seam. The expressway was laid out for that (tools/valley/align.ts); everything on the ground is moved over here, all of it at the seam and nothing 400 m behind it.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type BuildingsFile, isPlaces, type MarkingRec, type Poly, type RoadEdge, type StreetsFile } from '../../src/shared/city-types.ts';
import type { ParkingFile } from '../../src/shared/parking-types.ts';
import { behindSeam, EARLY, EAST_X, SHEETS } from '../../src/shared/sheets.ts';
import { shopSeed } from '../../src/shared/shops.ts';
import { packThicket, readThicket } from '../../src/shared/thicket.ts';
import { type ExtrasFile, lampsKey } from '../../src/world/extras-types.ts';
import type { FencesFile } from '../../src/world/fences-types.ts';
import type { HomesFile } from '../../src/world/homes-types.ts';
import type { RoadSignsFile } from '../../src/world/roadsigns-types.ts';
import { shopStamp, type SignsFile } from '../../src/world/signs.ts';
import { buffer, diff, dropSmall, inter, polysToSet, r2, rect, toPolys, union, type Line, type Paths } from '../data/streets-geom.ts';
import { drawn, movable, Waiting, wallsOf } from './numbers.ts';

const DATA = join(import.meta.dir, '../../public/data'), OUT = join(DATA, 'toronto/east'), { dx: DX, dz: DZ } = SHEETS.toronto.parts[1]!, V = SHEETS.valley;
const read = async <T>(p: string): Promise<T> => (await Bun.file(join(DATA, p)).json()) as T, put = async (p: string, v: unknown): Promise<void> => { const t = JSON.stringify(v); await Bun.write(join(DATA, p), t); console.log(`${p}: ${(t.length / 1e6).toFixed(2)} MB`); }; mkdirSync(OUT, { recursive: true });
const r3 = (v: number): number => Math.round(v * 1000) / 1000, ease = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };

// ---------------------------------------------------------------------------------------------------------- whose ground is it
/** Metres of downtown, like everything up to `put`. */
const FAR = 4e4, isEast = behindSeam;
const EAST: Paths = union(rect(EAST_X, -FAR, FAR, FAR), rect(EARLY.x, EARLY.z0, FAR, EARLY.z1));
/** The ground that the valley has: its band and the sixty metres around it, as its streets were cut. */
const GROUND: Paths = inter(EAST, inter(rect(V.minX - 60 + DX, V.minZ - 60 + DZ, V.maxX + 60 + DX, V.maxZ + 60 + DZ), union(...V.band.map((b) => buffer([b.line.map((v, i) => v + (i & 1 ? DZ : DX))], b.half + 60, 'round')))));
const inside = (set: Paths, x: number, z: number): boolean => { let c = false; for (const p of set) for (let i = 0, k = p.length - 1; i < p.length; k = i++) { const a = p[i]!, b = p[k]!, X = x * 100, Z = z * 100; if (a.y > Z !== b.y > Z && X < ((b.x - a.x) * (Z - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
/** Ground that the city has to leave to the valley. */
const given = (x: number, z: number): boolean => isEast(x, z) && inside(GROUND, x, z);

// ---------------------------------------------------------------------------------------------------------- the valley moved over
/** What is missing at the seam, over how many metres it goes away, and from which height on the expressway's own place counts. */
const OFF = [-1.68, 1.22] as const, OVER = 400, HIGH = 4;
const share = (x: number, y: number): number => (1 - ease((x - EAST_X) / OVER)) * (1 - Math.max(0, Math.min(1, y / HIGH)));
/** The ramp that comes down to Lake Shore Boulevard was laid out together with the expressway: its line, and the kerb on its northern side, are where they belong already. */
let ramp: Line = []; const onRamp = (x: number, z: number): boolean => { for (let i = 2; i < ramp.length; i += 2) { const ax = ramp[i - 2]!, az = ramp[i - 1]!, bx = ramp[i]!, bz = ramp[i + 1]!; if ((ax - x) * (bx - x) > 0 || ax === bx) continue; const d = z - (az + ((bz - az) * (x - ax)) / (bx - ax)); return d > -3.4 && d < 0.5; } return false; };
/** A place of the valley's in metres of downtown; `y`: how high above the street. */
const moved = (x: number, z: number, y = 0): [number, number] => { const X = x + DX, k = onRamp(x, z) ? 0 : share(X, y); return [X + OFF[0] * k, z + DZ + OFF[1] * k]; };
/** The same for a list with x at `xi`, z at `zi` and, if it has one, the height at `yi` of every `size` numbers from `from` on. Changes the list. */
const shift = (p: number[], size = 2, xi = 0, zi = 1, yi = -1, from = 0): number[] => { for (let i = from; i + Math.max(xi, zi) < p.length; i += size) [p[i + xi], p[i + zi]] = moved(p[i + xi]!, p[i + zi]!, yi < 0 ? 0 : p[i + yi]!) as [number, number]; return p; };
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
const C = await read<StreetsFile & Record<string, any>>('city/streets.json'), E = await read<StreetsFile & Record<string, any>>('valley/streets.json');
ramp = E.edges.filter((e) => e.cls === 'motorway' && e.elev && Math.min(...e.elev) < 0.1 && Math.min(...e.pts.filter((_, i) => !(i & 1))) + DX < EARLY.x)[0]!.pts.slice();
const fixed = (e: RoadEdge | undefined): boolean => e?.cls === 'motorway' && !!e.elev, ground = (e: RoadEdge | undefined, y: number | undefined): number => (fixed(e) ? HIGH : y ? Math.abs(y) : 0);
for (const n of E.nodes) { const e = E.edges[n.edges[0]!], y = n.edges.some((k) => !fixed(E.edges[k])) ? 0 : ground(e, 0); [n.x, n.z] = moved(n.x, n.z, y); }
for (const e of E.edges) for (let i = 0; i < e.pts.length; i += 2) [e.pts[i], e.pts[i + 1]] = moved(e.pts[i]!, e.pts[i + 1]!, ground(e, e.elev?.[i / 2])) as [number, number];

/** The streets of one side, cut at the seam; `ends`: the crossings made there. */
interface Net { nodes: StreetsFile['nodes']; edges: RoadEdge[]; nodeOf: Int32Array; edgeOf: Int32Array; ends: { node: number; name: string; up: boolean; out: boolean }[] }
function net(s: StreetsFile, own: (x: number, z: number) => boolean): Net {
  const nodes: Net['nodes'] = [], edges: RoadEdge[] = [], nodeOf = new Int32Array(s.nodes.length).fill(-1), edgeOf = new Int32Array(s.edges.length).fill(-1), ends: Net['ends'] = [];
  const node = (i: number): number => (nodeOf[i]! >= 0 ? nodeOf[i]! : (nodeOf[i] = nodes.push({ ...s.nodes[i]!, edges: [] }) - 1));
  s.edges.forEach((e, i) => {
    const n = e.pts.length / 2, p = Array.from({ length: n }, (_, k) => [e.pts[k * 2]!, e.pts[k * 2 + 1]!, e.elev?.[k] ?? 0]).flat();
    pieces(p, own, 3, 1).forEach((q) => {
      const same = (at: number, to: number): boolean => Math.hypot(q[at]! - p[to]!, q[at + 1]! - p[to + 1]!) < 1e-6, first = same(0, 0), last = same(q.length - 3, p.length - 3), end = (at: number, out: boolean): number => { const k = nodes.push({ x: r2(q[at]!), z: r2(q[at + 1]!), signal: false, edges: [] }) - 1; ends.push({ node: k, name: e.name, up: Math.abs(q[at + 2]!) > 3, out }); return k; };
      const a = first ? node(e.a) : end(0, false), b = last ? node(e.b) : end(q.length - 3, true); if (first && last) edgeOf[i] = edges.length; else if (edgeOf[i]! < 0) edgeOf[i] = edges.length;
      const pts: number[] = [], elev: number[] = []; for (let k = 0; k < q.length; k += 3) { pts.push(r2(q[k]!), r2(q[k + 1]!)); elev.push(r2(q[k + 2]!)); } const f: RoadEdge = { ...e, a, b, pts }; if (e.elev) f.elev = elev; edges.push(f);
    });
  });
  edges.forEach((e, i) => { nodes[e.a]!.edges.push(i); if (e.b !== e.a) nodes[e.b]!.edges.push(i); }); return { nodes, edges, nodeOf, edgeOf, ends };
}
const west = net(C, (x, z) => !given(x, z)), east = net(E, (x, z) => isEast(x, z));
// where the city was cut by an earlier run its streets end on the seam already
const onSeam = (x: number, z: number): boolean => [[0.05, 0], [-0.05, 0], [0, 0.05], [0, -0.05]].some(([a, b]) => given(x + a!, z + b!)) && !given(x, z);
west.nodes.forEach((m, i) => { const e = west.edges[m.edges[0]!]!; if (m.edges.length === 1 && onSeam(m.x, m.z) && !west.ends.some((q) => q.node === i)) west.ends.push({ node: i, name: e.name, up: Math.abs((e.b === i ? e.elev?.at(-1) : e.elev?.[0]) ?? 0) > 3, out: e.b === i }); });
// the ramp lies on the street west of the seam
for (const e of west.edges) if (e.elev && Math.max(...e.elev) < 1.3 && Math.max(...e.pts.filter((_, i) => !(i & 1))) > EARLY.x - 1) delete e.elev;
/** Pairs of crossings that are one and the same: number in the valley's half, number in the city's. */
const ties: [number, number][] = [], lonely: string[] = [], open = new Set(west.ends);
for (const q of east.ends) { const n = east.nodes[q.node]!; let best: Net['ends'][number] | null = null, least = 4; for (const w of open) { const m = west.nodes[w.node]!, d = Math.hypot(m.x - n.x, m.z - n.z); if (w.up === q.up && w.out !== q.out && d < least) { least = d; best = w; } } if (!best) { lonely.push(`valley ${q.name || 'ramp'} ${n.x.toFixed(0)},${n.z.toFixed(0)}`); continue; } open.delete(best); ties.push([q.node, best.node]); }
// what the city's data itself ends with there meets the crossing that lies just beyond the seam
for (const w of [...open]) { const m = west.nodes[w.node]!; let k = -1, least = 6; east.nodes.forEach((n, i) => { const d = Math.hypot(m.x - n.x, m.z - n.z); if (d < least && !ties.some(([t]) => t === i)) { least = d; k = i; } }); if (k >= 0) { ties.push([k, w.node]); open.delete(w); } }
west.nodes.forEach((m, i) => { if (m.edges.length !== 1 || Math.abs(m.x - EAST_X) > 3 || m.z < 100 || m.z > 560 || ties.some(([, c]) => c === i)) return; let k = -1, least = 6; east.nodes.forEach((n, j) => { const d = Math.hypot(m.x - n.x, m.z - n.z); if (d < least && !ties.some(([t]) => t === j)) { least = d; k = j; } }); if (k >= 0) ties.push([k, i]); else lonely.push(`city ${west.edges[m.edges[0]!]!.name} ${m.x.toFixed(0)},${m.z.toFixed(0)}`); });
for (const w of open) lonely.push(`city ${w.name || 'ramp'} ${west.nodes[w.node]!.x.toFixed(0)},${west.nodes[w.node]!.z.toFixed(0)}`);
console.log(`streets: city ${west.nodes.length} crossings and ${west.edges.length} streets, valley ${east.nodes.length} and ${east.edges.length}; tied at ${ties.map(([v, c]) => `${west.nodes[c]!.x.toFixed(0)},${west.nodes[c]!.z.toFixed(0)} (${west.edges[west.nodes[c]!.edges[0]!]!.name || 'ramp'}, ${Math.hypot(west.nodes[c]!.x - east.nodes[v]!.x, west.nodes[c]!.z - east.nodes[v]!.z).toFixed(2)} m)`).join('; ')}${lonely.length ? `\n  goes no further: ${lonely.join(', ')}` : ''}`);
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
  const S: Record<string, any> = { ...C, nodes: west.nodes, edges: west.edges, walkEdges: C.walkEdges.map((w) => (w.node === undefined ? w : { ...w, node: node(w.node), edge: edge(w.edge) })), signals: C.signals.filter((q) => node(q[3]) >= 0 && edge(q[4]) >= 0).map((q) => { const o = q.slice() as typeof q; o[3] = node(q[3]); o[4] = edge(q[4]); return o; }) };
  for (const [k, min] of Object.entries(SURFACES)) if (C[k]) S[k] = surfaces(C[k], min, near, () => false, (p) => diff(p, GROWN));
  S.decks = C.decks.flatMap((d) => (d.kind === 'expressway' && box(d.poly.outer)[2] > EARLY.x - 110 ? toPolys(dropSmall(diff(polysToSet([d.poly]), EAST, TAPER), 1), 1).map((poly) => ({ ...d, poly })) : [d]));
  S.markings = marks(C.markings, free); S.barriers = paint(C.barriers, free, 0); S.deckPaint = { lines: paint(C.deckPaint?.lines, free), marks: marks(C.deckPaint?.marks, free) };
  S.bents = at(C.bents, free); S.masts = at(C.masts, free, 0, 2); S.gantries = at(C.gantries, free); S.boards = at(C.boards, free, 0, 2); S.barrels = at(C.barrels, free, 0, 2); S.exits = at(C.exits, free); S.pillars = at(C.pillars, free); S.rods = at(C.rods, free, 0, 2);
  S.streetNames = [...new Set(west.edges.map((e) => e.name).filter(Boolean))].sort(); if (!process.argv.includes('--dry')) await put('city/streets.json', S);
}

// ---------------------------------------------------------------------------------------------------------- houses of the valley, and what is fixed to them
const cb = await read<BuildingsFile>('city/buildings.json'), eb = await read<BuildingsFile & Record<string, unknown>>('valley/buildings.json');
for (const b of eb.buildings) { shift(b.outer); b.holes?.forEach((h) => shift(h)); if (b.crest) shift(b.crest, 3, 0, 2); }
const theirs = cb.buildings.map((b) => ({ b, q: box(b.outer) })).filter(({ q }) => q[2] > EAST_X - 140), stays: number[][] = [], houseOf = new Int32Array(eb.buildings.length).fill(-1), houses: BuildingsFile['buildings'] = [], here = new Uint8Array(eb.buildings.length);
const whole = new Map<string, number[]>(); for (const b of eb.buildings) { const q = box(b.outer), k = b.osm ?? '', o = whole.get(k); if (!k) continue; if (!o) whole.set(k, [...q]); else { o[0] = Math.min(o[0]!, q[0]); o[1] = Math.min(o[1]!, q[1]); o[2] = Math.max(o[2]!, q[2]); o[3] = Math.max(o[3]!, q[3]); } }
eb.buildings.forEach((b, i) => { // the parts of one house stay together; one that stands across the seam is the valley's if the city has left it out
  const own = box(b.outer), q = whole.get(b.osm ?? '') ?? own; if (q[2]! <= EAST_X) return;
  if (q[0]! < EAST_X) { const size = (own[2] - own[0]) * (own[3] - own[1]); if (theirs.some(({ q: o, b: c }) => c.y0 < b.y1 && b.y0 < c.y1 && Math.max(0, Math.min(o[2], own[2]) - Math.max(o[0], own[0])) * Math.max(0, Math.min(o[3], own[3]) - Math.max(o[1], own[1])) > 0.35 * size)) return; stays.push([q[0]! - 3, q[1]! - 3, q[2]! + 3, q[3]! + 3]); }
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
const mine = (x: number, z: number): boolean => x > EAST_X || stays.some((q) => x > q[0]! && x < q[2]! && z > q[1]! && z < q[3]!), plain = (x: number, _z: number): boolean => x > EAST_X;
const shopOf = new Int32Array(eb.shops.length).fill(-1), shops: BuildingsFile['shops'] = []; eb.shops.forEach((s, i) => { const b = houseOf[s.b]!; if (b >= 0) { shopOf[i] = shops.length; shops.push(drawn({ ...s, b }, shopSeed(s))); } });
for (const b of houses) { back(b.outer); b.holes?.forEach((h) => back(h)); if (b.crest) back(b.crest, 3, 0, 2, 0, r3); }
const built: BuildingsFile = { ...eb, buildings: houses, shops }; console.log(`houses: ${houses.length} of ${eb.buildings.length}, ${stays.length} pieces of houses across the seam; ${shops.length} shops`); await put('toronto/east/buildings.json', built);

// ---------------------------------------------------------------------------------------------------------- the valley's half of the streets
/** Places in a list of the valley's: moved, chosen, and in its own metres again. */
const spots = <T extends any[]>(l: readonly T[] | undefined, xi = 0, zi = 1, own = mine, r = r2, yi = -1): T[] => (l ?? []).flatMap((was) => { const q = was.slice() as T; [q[xi], q[zi]] = moved(q[xi], q[zi], yi < 0 ? 0 : q[yi]); if (!own(q[xi], q[zi])) return []; q[xi] = r(q[xi] - DX); q[zi] = r(q[zi] - DZ); return [q]; });
const rings = (l: readonly number[][] | undefined, from = 0, own = mine, r = r2): number[][] => (l ?? []).flatMap((was) => { const q = shift(was.slice(), 2, 0, 1, -1, from), [a, b, c, d] = box(q.slice(from)); return own((a + c) / 2, (b + d) / 2) ? [back(q, 2, 0, 1, from, r)] : []; });
const lampOf = new Int32Array(E.lamps.length).fill(-1), lamps: StreetsFile['lamps'] = [];
{
  E.lamps.forEach((q, i) => { const [o] = spots([q], 0, 1, plain); if (o) { lampOf[i] = lamps.length; lamps.push(o); } });
  const S: Record<string, any> = { ...E, ties }, half = (p: Paths): Paths => inter(p, EAST), polys = (p: Poly): Poly => ({ outer: shift(p.outer.slice()), ...(p.holes ? { holes: p.holes.map((h) => shift(h.slice())) } : {}) }), home = (p: Poly): Poly => ({ outer: back(p.outer), ...(p.holes ? { holes: p.holes.map((h) => back(h)) } : {}) });
  const over = (b: readonly number[]): boolean => b[0]! < EAST_X + 0.05, away = (b: readonly number[]): boolean => b[2]! < EARLY.x;
  for (const [k, min] of Object.entries(SURFACES)) if (E[k]) S[k] = surfaces((E[k] as Poly[]).map(polys), min, over, away, half).map(home);
  const [road, city] = [polysToSet((E.road as Poly[]).map(polys)), box([0, 0])]; void city;
  const inWay = [...C.lamps.map((q) => ['lamp', q[0], q[1]] as const), ...C.trees.map((q) => ['tree', q[0], q[1]] as const), ...C.furniture.map((q) => [q[0], q[1], q[2]] as const)].filter(([k, x, z]) => k !== 'manhole' && x > EARLY.x && x <= EAST_X && z > EARLY.z0 && z < EARLY.z1 && inside(road, x, z)); if (inWay.length) console.warn(`  on the valley's asphalt stand things of the city: ${inWay.map(([k, x, z]) => `${k} ${x},${z}`).join('; ')}`);
  S.nodes = east.nodes.map((n) => ({ ...n, x: r2(n.x - DX), z: r2(n.z - DZ) })); S.edges = east.edges.map((e) => ({ ...e, pts: back(e.pts) }));
  const line = (p: number[], size: number, zi: number, yi: number, own = isEast): number[][] => pieces(shift(p.slice(), size, 0, zi, yi), own, size, zi).map((q) => back(q.map(r3), size, 0, zi));
  S.decks = E.decks.flatMap((d) => { const p = polys(d.poly), b = box(p.outer); return away(b) ? [] : (over(b) ? toPolys(dropSmall(half(polysToSet([p])), 1), 1) : [p]).map((poly) => ({ ...d, poly: home(poly) })); });
  for (const m of E.markings) if (isPlaces(m)) shift(m.p); else [m.p[0], m.p[1]] = moved(m.p[0]!, m.p[1]!) as [number, number]; S.markings = marks(E.markings, isEast).map((m) => ({ ...m, p: isPlaces(m) ? back(m.p) : [r2(m.p[0]! - DX), r2(m.p[1]! - DZ), ...m.p.slice(2)] }));
  const high = (l: number[][] | undefined, head: number): number[][] => (l ?? []).flatMap((q) => line(q.slice(head), 3, 2, 1).map((p) => [...q.slice(0, head), ...p]));
  for (const m of E.deckPaint?.marks ?? []) for (let i = 0; i < (isPlaces(m) ? m.p.length : 2); i += 2) [m.p[i], m.p[i + 1]] = moved(m.p[i]!, m.p[i + 1]!, m.y ?? HIGH) as [number, number]; S.deckPaint = { lines: high(E.deckPaint?.lines, 4), marks: marks(E.deckPaint?.marks, isEast).map((m) => ({ ...m, p: isPlaces(m) ? back(m.p) : [r2(m.p[0]! - DX), r2(m.p[1]! - DZ), ...m.p.slice(2)] })) }; S.barriers = high(E.barriers, 0);
  S.guards = (E.guards ?? []).flatMap((g) => { const p = shift(g.slice(1), 4, 0, 2, 1), l = pieces(p, isEast, 4, 2), code = g[0]!; return l.map((q) => { const same = (i: number, k: number): boolean => Math.hypot(q[i]! - p[k]!, q[i + 2]! - p[k + 2]!) < 1e-6, a = same(0, 0) ? (code & 3) + (code & 16) : 1, b = same(q.length - 4, p.length - 4) ? (code & 12) + (code & 32) : 4; return [l.length === 1 && a === (code & 3) + (code & 16) && b === (code & 12) + (code & 32) ? code : a + b, ...back(q.map(r3), 4, 0, 2)]; }); });
  S.pads = (E.pads ?? []).filter((t) => isEast((t[0]! + t[3]! + t[6]!) / 3 + DX, (t[2]! + t[5]! + t[8]!) / 3 + DZ)); S.supports = spots(E.supports, 0, 1, isEast, r3, 4); S.masts = spots(E.masts, 0, 2, isEast, r3, 1); S.gantries = spots(E.gantries, 0, 1, isEast, r3, 6); S.boards = spots(E.boards, 0, 2, isEast, r3, 1); S.barrels = spots(E.barrels, 0, 2, isEast, r3, 1); S.exits = spots(E.exits, 0, 1, isEast);
  S.tracks = (E.tracks ?? []).filter((t: { pts: number[] }) => box(t.pts)[0] + DX > EAST_X); S.power = E.power; S.tram = (E.tram ?? []).filter((t) => box(t)[0] + DX > EAST_X); S.trails = (E.trails ?? []).filter((t: number[]) => box(t)[0] + DX > EAST_X);
  S.trees = spots(E.trees); S.lamps = lamps; S.furniture = spots(E.furniture, 1, 2); S.flags = spots(E.flags); S.pillars = spots(E.pillars); S.stops = E.stops.filter((q) => q.x + DX > EAST_X);
  S.signals = E.signals.flatMap((q) => { const n = east.nodeOf[q[3]]!, e = east.edgeOf[q[4]]!, [o] = spots([q], 0, 1, isEast); if (n < 0 || e < 0 || !o) return []; o[3] = n; o[4] = e; return [o]; });
  const to = new Map<number, number>(), step = (i: number): number => to.get(i) ?? (to.set(i, S.walkNodes.push(((q) => { const [x, z] = moved(q.x, q.z); return { x: r2(x - DX), z: r2(z - DZ) }; })(E.walkNodes[i]!)) - 1), to.get(i)!); S.walkNodes = []; S.walkEdges = E.walkEdges.filter((w) => [w.a, w.b].every((i) => E.walkNodes[i]!.x + DX > EAST_X)).map((w) => ({ ...w, a: step(w.a), b: step(w.b), ...(w.node === undefined ? {} : { node: w.node < 0 ? -1 : east.nodeOf[w.node]!, edge: w.edge === undefined || w.edge < 0 ? -1 : east.edgeOf[w.edge]! }) }));
  S.streetNames = [...new Set(east.edges.map((e) => e.name).filter(Boolean))].sort(); for (const [k, v] of Object.entries(E)) if (Array.isArray(v) && Array.isArray(S[k]) && v.length !== S[k].length) console.log(`  ${k}: ${S[k].length} of ${v.length}`); await put('toronto/east/streets.json', S);
}

// ---------------------------------------------------------------------------------------------------------- everything that counts into them
const byName = (o: Record<string, number[][]>, own = mine): Record<string, number[][]> => Object.fromEntries(Object.entries(o).map(([k, l]) => [k, spots(l, 0, 2, own, r3)] as const).filter(([, l]) => l.length));
{ const art = await read<{ pictures: { id: string }[] }>('toronto/art.json'), was = (await read<{ pictures: { id: string }[] }>('valley/art.json')).pictures, page = was.map((p) => art.pictures.findIndex((q) => q.id === p.id)), pic = (k: number): number => { if (k >= 0 && page[k]! < 0) throw new Error(`${was[k]!.id} is not on the page of pictures of the whole map: SHEET=toronto bun tools/art/build.ts`); return k < 0 ? k : page[k]!; };
  const x = await read<ExtrasFile>('valley/extras.json'), w = x.walls.map((q) => { const [o] = spots([q as unknown as number[]], 0, 1); return o ?? null; }), wallOf = new Int32Array(w.length).fill(-1), walls = w.flatMap((q, i) => { if (!q) return []; wallOf[i] = 0; return [q]; }); let k = 0; w.forEach((q, i) => { if (q) wallOf[i] = k++; });
  if (x.wooden.length || x.poles.length || x.lines.length || x.drops.length) console.warn('  wooden poles in the valley: nobody has told this tool what to do with them');
  await put('toronto/east/extras.json', { ...x, lamps: lampsKey(lamps), wires: x.wires.flatMap((q) => (box(q.slice(3).filter((_, i) => i % 3 !== 1))[0] + DX > EAST_X ? [q] : [])), things: byName(x.things), winter: byName(x.winter), walls, floors: spots(x.floors), prints: x.prints.flatMap((q) => (wallOf[q[1]!]! < 0 ? [] : [[pic(q[0]!), wallOf[q[1]!]!, ...q.slice(2)]])), papers: spots(x.papers, 2, 4, mine, r3).map((q) => [pic(q[0]!), ...q.slice(1)]), vents: spots(x.vents, 0, 2), litTrees: spots(x.litTrees), flakes: spots(x.flakes, 0, 2), festoons: x.festoons.filter((q) => q[0]! + DX > EAST_X), people: { rink: [], benches: [], buskers: [] } }); }
{ const h = await read<HomesFile>('valley/homes.json'); await put('toronto/east/homes.json', { ...h, models: byName(h.models), props: byName(h.props), fences: rings(h.fences, 2), parts: spots(h.parts, 1, 3, mine, r3), beds: rings(h.beds, 2), hedges: rings(h.hedges, 2), plants: spots(h.plants, 1, 3), yards: rings(h.yards) } satisfies HomesFile); }
{ const p = await read<ParkingFile>('valley/parking.json'); for (const m of p.marks) if (isPlaces(m)) shift(m.p); else [m.p[0], m.p[1]] = moved(m.p[0]!, m.p[1]!) as [number, number]; await put('toronto/east/parking.json', { ...p, stalls: spots(p.stalls, 0, 1, plain), marks: marks(p.marks, plain).map((m) => ({ ...m, p: isPlaces(m) ? back(m.p) : [r2(m.p[0]! - DX), r2(m.p[1]! - DZ), ...m.p.slice(2)] })), things: spots(p.things, 1, 2, plain), garages: p.garages.filter((g) => box(g.ring)[0] + DX > EAST_X) } satisfies ParkingFile); }
{ const q = await read<FencesFile>('valley/fences.json'), ends = (l: number[][], a: number, b: number, c: number, d: number): number[][] => l.flatMap((was) => { const o = was.slice(); [o[a], o[b]] = moved(o[a]!, o[b]!) as [number, number]; [o[c], o[d]] = moved(o[c]!, o[d]!) as [number, number]; if (!mine((o[a]! + o[c]!) / 2, (o[b]! + o[d]!) / 2)) return []; for (const i of [a, c]) o[i] = r2(o[i]! - DX); for (const i of [b, d]) o[i] = r2(o[i]! - DZ); return [o]; });
  await put('toronto/east/fences.json', { ...q, runs: ends(q.runs, 2, 4, 5, 7), solids: ends(q.solids, 2, 3, 4, 5), hedges: ends(q.hedges, 0, 1, 2, 3) } satisfies FencesFile); }
// (parks, patios, woods, footholds and the subway of the valley lie nowhere near the seam: they are read as they are, `UNCUT` in src/shared/at.ts)
{ const g = await read<SignsFile>('valley/signs.json'), numbers: number[] = [], ranks: number[] = new Array<number>(shops.length).fill(1), n = g.numbers ?? []; for (let i = 0; i < n.length; i += 4) { const k = shopOf[n[i]!]!; if (k >= 0) numbers.push(k, n[i + 1]!, n[i + 2]!, n[i + 3]!); } (g.ranks ?? []).forEach((v, i) => { const k = shopOf[i] ?? -1; if (k >= 0) ranks[k] = v; });
  await put('toronto/east/signs.json', { ...g, signs: g.signs.flatMap((s) => (shopOf[s.shop]! < 0 ? [] : [{ ...s, shop: shopOf[s.shop]! }])), numbers, parts: (g.parts ?? []).flatMap((p) => (shopOf[p[1]!]! < 0 ? [] : [[p[0]!, shopOf[p[1]!]!, ...p.slice(2)]])), ranks, stamp: shopStamp(built) } satisfies SignsFile); }
{ const r = await read<RoadSignsFile>('valley/roadsigns.json'); await put('toronto/east/roadsigns.json', { ...r, names: spots(r.names, 1, 3, isEast, r3), plates: spots(r.plates, 0, 2, isEast, r3, 1), transit: spots(r.transit, 1, 3, isEast, r3), lamps: r.lamps.map((i) => lampOf[i]!).filter((i) => i >= 0), after: C.lamps.length } satisfies RoadSignsFile & { after: number }); }
{ const cells = new Map<number, number[]>(); readThicket(await Bun.file(join(DATA, 'valley/thicket.bin')).arrayBuffer(), (x, z) => { const [X, Z] = moved(x, z); if (!plain(X, Z)) return; const j = Math.floor((Z - DZ) * 2), i = Math.floor((X - DX) * 2), l = cells.get(j); if (l) l.push(i); else cells.set(j, [i]); }); const runs: [number, number, number][] = []; for (const j of [...cells.keys()].sort((a, b) => a - b)) { const l = [...new Set(cells.get(j)!)].sort((a, b) => a - b); for (let i = 0; i < l.length; ) { let k = i; while (k + 1 < l.length && l[k + 1] === l[k]! + 1) k++; runs.push([j, l[i]!, l[k]!]); i = k + 1; } } await Bun.write(join(OUT, 'thicket.bin'), packThicket(runs)); console.log(`thicket.bin: ${runs.length} stretches`); }
