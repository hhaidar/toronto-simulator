/**
 * Joins three maps into the city that computers show: public/data/city/ out of public/data/ (downtown), public/data/north/ (up to the railway behind Dupont Street) and, beyond that railway, what the older
 * northern map has between Christie and Mount Pleasant: public/data/queenspark/, from Bridgman Avenue up to Casa Loma, Cottingham Street and Summerhill.
 *
 *   SHEET=city bun tools/sheets/join.ts          after `SHEET=north` has gone through tools/sheets/bake.ts; then `SHEET=city bun tools/sheets/join-land.ts` and the steps of `bake.ts city`
 *
 * It is done twice in the same way, each time with two halves: the one that is there already, and the one beyond the seam. Both reach some 60 m past it, where they come from the same sources and agree to a few
 * centimetres. South of the seam everything is as the first half has it, with all that was corrected there by hand; north of it as the second has it. What runs across is cut there and tied together: surfaces,
 * streets, footpaths, tracks and wires. Lists that count into each other (shops into houses, signs into shops, lamps into poles) are numbered anew: first those of the first half, then the others.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type BuildingsFile, isPlaces, type MarkingRec, type Poly, type RoadEdge, type ShopRec, type StreetsFile } from '../../src/shared/city-types.ts';
import type { ParkingFile } from '../../src/shared/parking-types.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import { frontOf, shopSeed, shopType } from '../../src/shared/shops.ts';
import { drawn, movable, Waiting, wallsOf } from './numbers.ts';
import { pavedBy } from '../../src/shared/southing.ts';
import { SHEET, SHEETS } from '../../src/shared/sheets.ts';
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import { ringArea } from '../../src/models/landmarks/kit.ts';
import { END, type ExtrasFile, lampsKey } from '../../src/world/extras-types.ts';
import type { HomesFile } from '../../src/world/homes-types.ts';
import type { RoadSignsFile } from '../../src/world/roadsigns-types.ts';
import { inRing, insideAny } from '../../src/world/rings.ts';
import { Part, shopStamp, type SignsFile } from '../../src/world/signs.ts';
import { unpackYards } from '../../src/world/yards.ts';
import { diff, dropSmall, inter, polysToSet, r2, rect, toPolys, union, type Paths } from '../data/streets-geom.ts';
import { pack } from '../data/yards.ts';
import { moved, movedYards } from './moved.ts';

const DATA = join(import.meta.dir, '../../public/data'), OUT = join(DATA, 'city'), C = SHEETS.city; if (SHEET.id !== 'city') throw new Error('run it with SHEET=city'); mkdirSync(OUT, { recursive: true });
const read = async <T>(...path: string[]): Promise<T> => (await Bun.file(join(DATA, ...path)).json()) as T;
const middle = (r: readonly number[], step = 2, at = 1): number => { let lo = Infinity, hi = -Infinity; for (let i = at; i < r.length; i += step) { lo = Math.min(lo, r[i]!); hi = Math.max(hi, r[i]!); } return (lo + hi) / 2; };
type Box = [x0: number, z0: number, x1: number, z1: number]; type Spot = readonly [x: number, z: number];
const box = (r: readonly number[]): Box => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return [a, b, c, d]; };
const mid = (r: readonly number[]): Spot => [middle(r, 2, 0), middle(r, 2, 1)];

/** What lies north of `z` between `from` and `to` is taken from the second half; beside that the first one goes on until its own streets end, at `end`. */
interface Seam { name: string; z: number; from: number; to: number; end: number; /** The second half is an older map of ground that the first one knows as well. */ older?: true; both: <T>(name: string) => Promise<[T, T]> }
const SEAMS: readonly Seam[] = [
  /** The northern edge of downtown, where the files with the ground between the houses meet too. */
  { name: 'College Street', z: SHEETS.downtown.minZ, from: -Infinity, to: Infinity, end: -Infinity, both: async <T>(name: string): Promise<[T, T]> => [await read<T>(name), await read<T>('north', name)] },
  /** Just behind the pavement of Bridgman Avenue: up to here the northern half has everything, car parks and signs too, and every street goes on in the older map. In the east the line lies in the ravine beyond Mount Pleasant Road. */
  { name: 'Bridgman Avenue', z: C.pieces[0]![1] + 0.5, from: C.pieces[1]![0], to: C.pieces[1]![2] + 50, end: C.pieces[0]![1] - 60, older: true, both: async <T>(name: string): Promise<[T, T]> => [await read<T>('city', name), await moved<T>('queenspark', name)] },
];
/** What kind of tree it is, how tall and how wide, is drawn by lot where nobody has written it down, and every bake draws anew: a tree that the older map knows stays what it is there. */
type Tree = [x: number, z: number, height: number, crown: number, kind: number];
function asBefore(trees: readonly Tree[], before: readonly Tree[], what: string): Tree[] {
  const R = 2.2, at = (x: number, z: number): string => `${Math.floor(x / R)},${Math.floor(z / R)}`, known = new Map<string, number[]>(); before.forEach(([x, z], i) => { const k = at(x, z), l = known.get(k); if (l) l.push(i); else known.set(k, [i]); });
  const pairs: [d: number, tree: number, older: number][] = []; trees.forEach(([x, z], t) => { if (z > SHEETS.downtown.minZ) return; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of known.get(at(x + i * R, z + j * R)) ?? []) { const d = Math.hypot(before[o]![0] - x, before[o]![1] - z); if (d < R) pairs.push([d, t, o]); } });
  const out = trees.map((t): Tree => [...t]), taken = new Set<number>(), done = new Set<number>(); let other = 0; for (const [, t, o] of pairs.sort((a, b) => a[0] - b[0])) { if (taken.has(o) || done.has(t)) continue; taken.add(o); done.add(t); const [, , h, c, kind] = before[o]!; if (out[t]![4] !== kind) other++; out[t]!.splice(2, 3, h, c, kind); }
  console.log(`  ${done.size} trees ${what} are what they are on the older map, ${other} would have been of another kind`); return out;
}
/** How a house is dressed depends on its height with everything on its roof, and one bake tells more of that than another: a house that the older map knows, and as high, wears what it wears there. */
function dressedAsBefore(houses: BuildingsFile['buildings'], before: BuildingsFile['buildings']): void {
  type House = BuildingsFile['buildings'][number]; const main = (l: House[]): House => l.reduce((a, b) => (Number(b.y0 < 0.5) - Number(a.y0 < 0.5) || Math.abs(ringArea(b.outer)) - Math.abs(ringArea(a.outer))) > 0 ? b : a), by = (l: readonly House[]): Map<string, House[]> => { const m = new Map<string, House[]>(); for (const b of l) if (b.osm && Math.max(...b.outer.filter((_, i) => i & 1)) < SHEETS.downtown.minZ) { const q = m.get(b.osm); if (q) q.push(b); else m.set(b.osm, [b]); } return m; };
  const old = by(before), like = (a: House, b: House): boolean => a.style === b.style && `${a.wall}` === `${b.wall}`; let n = 0; for (const [id, l] of by(houses)) {
    const o = old.get(id); if (!o) continue; const m = main(l), p = main(o), was = { ...m }; if (like(m, p) || Math.abs(m.y1 - p.y1) > 0.6 || Math.abs(m.y0 - p.y0) > 0.1) continue; n++;
    for (const b of l) { if (b !== m && !like(b, was)) continue; const { style, wall, glass, trim, bayW, balcony, use } = p, high = b.y1 - b.y0; Object.assign(b, { style, wall, glass, trim, bayW, balcony: b.balcony || b === m ? balcony : 0, use }); for (const k of ['skin', 'coat'] as const) if (p[k]) Object.assign(b, { [k]: p[k] }); else delete b[k]; if (Math.abs(b.y1 - p.y1) < 0.6 && Math.abs(b.y0 - p.y0) < 0.1) { b.floorH = p.floorH; b.groundH = p.groundH; } else { const g = b.y0 > 0.5 ? b.groundH : Math.min(p.groundH, high), f = Math.round((high - g) / p.floorH); b.floorH = f > 0 ? r2((high - g) / f) : p.floorH; b.groundH = r2(g); } }
  } console.log(`  ${n} houses are dressed as on the older map`);
}
/** The paving of a square is drawn from the last decimal of its place, which it loses when it is cut or measured anew: so it gets the number written down that the map it was first shown on gives it. */
interface Paved { q: number[]; lot: number } const edgesOf = (o: readonly number[]): number[] => { const x = o.filter((_, i) => !(i & 1)), z = o.filter((_, i) => i & 1); return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]; };
async function pavings(S: StreetsFile, N: StreetsFile, older?: boolean): Promise<Paved[]> {
  if (!older) return S.plaza.map((p) => ({ q: edgesOf(p.outer), lot: pavedBy(p.outer) })); const own = (JSON.parse(await Bun.file(join(DATA, 'queenspark/streets.json')).text()) as StreetsFile).plaza;
  return [...N.plaza.map((p, i): Paved => ({ q: edgesOf(p.outer), lot: pavedBy(own[i]!.outer) })).filter((p) => p.q[1]! < SHEETS.downtown.minZ), ...S.plaza.flatMap((p) => (p.lot === undefined ? [] : [{ q: edgesOf(p.outer), lot: p.lot }]))];
}
function pavedAsBefore(plaza: readonly Poly[], known: readonly Paved[]): Poly[] { let n = 0; const out = plaza.map((p) => { const q = edgesOf(p.outer), k = known.find((o) => o.q.every((v, i) => Math.abs(v - q[i]!) < 0.6)); if (!k) return p; n++; return { ...p, lot: Math.round(k.lot * 1e4) / 1e4 }; }); console.log(`  ${n} of ${plaza.length} squares keep their paving`); return out; }
for (const seam of SEAMS) await along(seam);

async function along({ name: called, z: Z, from: X0, to: X1, end: LAST, older, both }: Seam): Promise<void> {
const put = async (name: string, v: unknown): Promise<void> => { const t = JSON.stringify(v); await Bun.write(join(OUT, name), t); console.log(`${name}: ${(t.length / 1e6).toFixed(2)} MB`); }; console.log(`---- ${called}`);
/** Is this ground of the second half? */
const theirs = (x: number, z: number): boolean => z <= Z && ((x > X0 && x < X1) || z < LAST);
/** Does half `h` answer for this place? 0 = the first, 1 = the second. */
const mine = (h: number, x: number, z: number): boolean => theirs(x, z) === (h === 1);
/** Whose ground a box lies on; -1 = on both. */
const side = ([x0, z0, x1, z1]: Readonly<Box>): number => (z0 > Z || (z0 >= LAST && (x1 <= X0 || x0 >= X1)) ? 0 : z1 < LAST || (z1 <= Z && x0 > X0 && x1 < X1) ? 1 : -1);
/** Where the way from one place to another, which lies on the other side, crosses the seam, and after which share of it. */
function cross(x0: number, z0: number, x1: number, z1: number): [x: number, z: number, t: number] {
  const dx = x1 - x0, dz = z1 - z0, was = theirs(x0, z0), at = ([[(Z - z0) / dz, 1, Z], [(LAST - z0) / dz, 1, LAST], [(X0 - x0) / dx, 0, X0], [(X1 - x0) / dx, 0, X1]] as const).filter(([t]) => t >= 0 && t <= 1).sort((a, b) => a[0] - b[0]);
  for (const [t, up, v] of at) { const u = t + 1e-9; if (theirs(x0 + dx * u, z0 + dz * u) !== was) return up ? [x0 + dx * t, v, t] : [v, z0 + dz * t, t]; } return [x1, z1, 1];
}
/** Metres from a place to the seam. */
const off = (x: number, z: number): number => { const beside = x <= X0 || x >= X1, down = Math.min(Math.abs(x - X0), Math.abs(x - X1)), out = Math.max(0, LAST - z, z - Z); return beside ? Math.min(Math.hypot(down, out), Math.abs(z - LAST)) : Math.min(Math.abs(z - Z), Math.hypot(down, out)); }, onSeam = (x: number, z: number): boolean => off(x, z) < 1e-6;
/** The ground of either half, a centimetre more than it has. */
const LAP = 0.01, far = (v: number): number => Math.max(-2e5, Math.min(2e5, v)), GROUND: readonly [Paths, Paths] = X0 === -Infinity ? [rect(-2e5, Z - LAP, 2e5, 2e5), rect(-2e5, -2e5, 2e5, Z + LAP)]
  : [union(rect(-2e5, Z - LAP, 2e5, 2e5), rect(-2e5, far(LAST) - LAP, X0 + LAP, Z + 1), rect(X1 - LAP, far(LAST) - LAP, 2e5, Z + 1)), union(rect(-2e5, -2e5, 2e5, far(LAST) + LAP), rect(X0 - LAP, far(LAST) - 1, X1 + LAP, Z + LAP))];
/** Of two lists the things that stand on their own side; `at` says where. */
const pick = <T>(a: readonly T[] | undefined, b: readonly T[] | undefined, at: (q: T) => Spot): T[] => [...(a ?? []).filter((q) => mine(0, ...at(q))), ...(b ?? []).filter((q) => mine(1, ...at(q)))];

// ---------------------------------------------------------------------------------------------------------- surfaces and lines
/** Surfaces that lie on one side stay as they are, corner by corner; only what touches the seam is cut and joined. The two halves overlap by 2 cm there, so that no edge is left between them. */
function surfaces(a: readonly Poly[] = [], b: readonly Poly[] = [], min: number): Poly[] {
  const out: Poly[] = [], cut: Poly[][] = [[], []]; for (const [h, l] of [a, b].entries()) for (const p of l) { const k = side(box(p.outer)); if (k === h) out.push(p); else if (k < 0) cut[h]!.push(p); }
  const s = inter(polysToSet(cut[0]!), GROUND[0]), n = inter(polysToSet(cut[1]!), GROUND[1]); return [...out, ...toPolys(dropSmall(union(s, n), 0.05), min)];
}
/** The pieces of a line on one side; `size` numbers a point, z at `zi`. A piece that ends at the seam has its end exactly there. */
function piecesOf(p: readonly number[], h: number, size = 2, zi = 1): number[][] {
  const out: number[][] = []; let run: number[] = []; for (let i = 0; i < p.length; i += size) {
    if (i && mine(h, p[i]!, p[i + zi]!) !== mine(h, p[i - size]!, p[i - size + zi]!)) { const [x, z, t] = cross(p[i - size]!, p[i - size + zi]!, p[i]!, p[i + zi]!), q = Array.from({ length: size }, (_, k) => (k === zi ? z : k ? p[i - size + k]! + (p[i + k]! - p[i - size + k]!) * t : x)); if (run.length) { out.push([...run, ...q]); run = []; } else run = q; }
    if (mine(h, p[i]!, p[i + zi]!)) run.push(...p.slice(i, i + size));
  } if (run.length) out.push(run); return out.filter((q) => q.length >= size * 2);
}
/** Lines of both halves, those that meet at the seam in one piece again. */
function lines(a: readonly number[][] = [], b: readonly number[][] = [], near = 0.6): number[][] {
  const s = a.flatMap((p) => piecesOf(p, 0)), out: number[][] = [], n = b.flatMap((p) => piecesOf(p, 1)), turn = (p: number[]): number[] => { const o: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o; };
  for (let p of s) for (let twice = 0; ; twice++) {
    if (onSeam(p[0]!, p[1]!) && !onSeam(p.at(-2)!, p.at(-1)!)) p = turn(p); const e = p.length - 2, meets = (q: number[], i: number): boolean => onSeam(q[i]!, q[i + 1]!) && Math.hypot(q[i]! - p[e]!, q[i + 1]! - p[e + 1]!) < near; if (!onSeam(p[e]!, p[e + 1]!) || twice > 1) { out.push(p); break; }
    const k = n.findIndex((q) => [0, q.length - 2].some((i) => meets(q, i))); if (k < 0) { out.push(p); break; }
    let q = n.splice(k, 1)[0]!; if (!meets(q, 0)) q = turn(q); p = [...p.slice(0, -2), ...q];
  } return [...out, ...n].map((p) => p.map(r2));
}

// ---------------------------------------------------------------------------------------------------------- streets
const [S, N] = await both<StreetsFile & Record<string, unknown>>('streets.json'), H = [S, N] as const;
const nodes: StreetsFile['nodes'] = [], nodeOf = H.map((s) => new Int32Array(s.nodes.length).fill(-1)) as [Int32Array, Int32Array];
H.forEach((s, h) => s.nodes.forEach((q, i) => { if (mine(h, q.x, q.z)) { nodeOf[h]![i] = nodes.length; nodes.push({ ...q, edges: [] }); } }));
// a crossing just beyond the seam is known to both halves
H.forEach((s, h) => s.nodes.forEach((q, i) => { if (nodeOf[h]![i]! < 0) nodeOf[h]![i] = nodes.findIndex((o) => Math.hypot(o.x - q.x, o.z - q.z) < 2.5); }));
const edges: RoadEdge[] = [], edgeOf = H.map((s) => new Int32Array(s.edges.length).fill(-1)) as [Int32Array, Int32Array];
const at = (s: StreetsFile, i: number): Spot => [s.nodes[i]!.x, s.nodes[i]!.z], across = (s: StreetsFile, e: RoadEdge): boolean => mine(0, ...at(s, e.a)) !== mine(0, ...at(s, e.b));
H.forEach((s, h) => s.edges.forEach((e, i) => { if (!across(s, e) && mine(h, ...at(s, e.a))) { edgeOf[h]![i] = edges.length; edges.push({ ...e, a: nodeOf[h]![e.a]!, b: nodeOf[h]![e.b]! }); } }));
const lost: string[] = [], where = (e: RoadEdge): Spot => { for (let i = 0; i + 3 < e.pts.length; i += 2) { const [a, b, c, d] = e.pts.slice(i, i + 4) as [number, number, number, number]; if (theirs(a, b) !== theirs(c, d)) { const [x, z] = cross(a, b, c, d); return [x, z]; } } return [NaN, NaN]; }, near = (a: Spot, b: Spot): boolean => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1, told = ([x, z]: Spot): string => `${x.toFixed(0)}, ${z.toFixed(0)}`;
const turned = (e: RoadEdge): RoadEdge => { const pts: number[] = []; for (let i = e.pts.length - 2; i >= 0; i -= 2) pts.push(e.pts[i]!, e.pts[i + 1]!); return { ...e, a: e.b, b: e.a, pts, fwd: e.back, back: e.fwd, parking: [e.parking[1], e.parking[0]] }; };
N.edges.forEach((was, i) => { // those across: on either side as the half has it that answers for it
  if (!across(N, was)) return; const x = where(was), k = S.edges.findIndex((q, j) => edgeOf[0][j]! < 0 && across(S, q) && near(where(q), x)); if (k < 0) { lost.push(`beyond: ${was.name} at ${told(x)}`); return; }
  const q = S.edges[k]!, up = mine(1, ...at(S, q.b)), e = mine(1, ...at(N, was.b)) === up ? was : turned(was), /* (the two halves may count a street from either end) */ s = piecesOf(q.pts, 0), n = piecesOf(e.pts, 1), a = up ? s[0]! : n[0]!, b = up ? n[n.length - 1]! : s[s.length - 1]!, pts = [...a.slice(0, -2), ...b.slice(a.length > 2 ? 2 : 0)].map(r2);
  edgeOf[0][k] = edgeOf[1][i] = edges.length; edges.push({ ...q, pts, a: up ? nodeOf[0][q.a]! : nodeOf[1][e.a]!, b: up ? nodeOf[1][e.b]! : nodeOf[0][q.b]!, bike: q.bike && e.bike, parking: [q.parking[0] && e.parking[0], q.parking[1] && e.parking[1]] });
});
S.edges.forEach((e, i) => { // what only the first half knows ends where its own data ends, if that is close by
  if (edgeOf[0][i]! >= 0 || !across(S, e)) return; const x = where(e), out = mine(1, ...at(S, e.a)) ? e.a : e.b, q = S.nodes[out]!; if (off(q.x, q.z) > 5) { lost.push(`this side: ${e.name} at ${told(x)}`); return; }
  if (nodeOf[0][out]! < 0) { nodeOf[0][out] = nodes.length; nodes.push({ ...q, edges: [] }); } edgeOf[0][i] = edges.length; edges.push({ ...e, a: nodeOf[0][e.a]!, b: nodeOf[0][e.b]! });
});
edges.forEach((e, i) => { if (e.a < 0 || e.b < 0) throw new Error(`${e.name} has lost an end`); nodes[e.a]!.edges.push(i); if (e.b !== e.a) nodes[e.b]!.edges.push(i); });
console.log(`streets: ${nodes.length} crossings, ${edges.length} streets, ${edgeOf[0].filter((v) => v >= 0 && edgeOf[1].includes(v)).length} of them across the seam${lost.length ? `; left out: ${lost.join(', ')}` : ''}`);

const walkNodes: StreetsFile['walkNodes'] = [], walkEdges: StreetsFile['walkEdges'] = [], ends: { x: number; z: number; i: number; tied?: boolean }[] = []; let ties = 0;
H.forEach((s, h) => {
  const to = new Int32Array(s.walkNodes.length).fill(-1), own = (i: number): number => (to[i]! >= 0 ? to[i]! : ((to[i] = walkNodes.length), walkNodes.push(s.walkNodes[i]!), to[i]!));
  for (const e of s.walkEdges) {
    const p = s.walkNodes[e.a]!, q = s.walkNodes[e.b]!, pa = mine(h, p.x, p.z), qa = mine(h, q.x, q.z); if (!pa && !qa) continue; let a = -1, b = -1;
    if (pa !== qa) { // ends at the seam, at the place where the same path of the other half ends
      const [x, z] = cross(p.x, p.z, q.x, q.z); let k = h ? -1 : -2; if (h) { let best = 1.6; ends.forEach((o, i) => { const d = Math.hypot(o.x - x, o.z - z); if (d < best) { best = d; k = i; } }); }
      let n: number; if (k >= 0) { n = ends[k]!.i; if (!ends[k]!.tied) ties++; ends[k]!.tied = true; } else { n = walkNodes.length; walkNodes.push({ x: r2(x), z: r2(z) }); if (!h) ends.push({ x, z, i: n }); } if (pa) b = n; else a = n;
    }
    const f = { ...e, a: a >= 0 ? a : own(e.a), b: b >= 0 ? b : own(e.b) }; if (e.node !== undefined && e.node >= 0) f.node = nodeOf[h]![e.node]!; if (e.edge !== undefined && e.edge >= 0) f.edge = edgeOf[h]![e.edge]!; if (f.a !== f.b) walkEdges.push(f);
  }
});
console.log(`footpaths: ${walkNodes.length} points, ${walkEdges.length} ways; ${ties} of ${ends.length} that end at the seam go on`);

const spotOf = (m: MarkingRec): Spot => (isPlaces(m) ? mid(m.p) : [m.p[0]!, m.p[1]!]), marks = (h: number, m: MarkingRec): MarkingRec[] => (m.t < 2 ? piecesOf(m.p, h).map((p) => ({ ...m, p: p.map(r2) })) : mine(h, ...spotOf(m)) ? [m] : []);
const lampOf = H.map((s) => new Int32Array(s.lamps.length).fill(-1)) as [Int32Array, Int32Array], lamps: StreetsFile['lamps'] = []; H.forEach((s, h) => s.lamps.forEach((q, i) => { if (mine(h, q[0], q[1])) { lampOf[h]![i] = lamps.length; lamps.push(q); } }));
const signals = H.flatMap((s, h) => s.signals.filter((q) => mine(h, ...at(s, q[3]))).map((q) => { const o = q.slice() as typeof q; o[3] = nodeOf[h]![q[3]]!; o[4] = edgeOf[h]![q[4]]!; if (o[3] < 0 || o[4] < 0) throw new Error(`a signal at ${q[0]}, ${q[1]} has lost its street`); return o; }));
const two = (k: string): [Poly[], Poly[]] => [S[k] as Poly[], N[k] as Poly[]], MIN: Record<string, number> = { road: 1, sidewalk: 0.02, plaza: 1, grass: 1, lot: 1, lake: 10, pool: 1, boardwalk: 1, sand: 4, sites: 20 };
const paint = S.deckPaint || N.deckPaint ? { lines: pick(S.deckPaint?.lines, N.deckPaint?.lines, (l) => [middle(l, 3, 4), middle(l, 3, 6)]), marks: pick(S.deckPaint?.marks, N.deckPaint?.marks, spotOf) } : undefined;
const paved = await pavings(S, N, older), streets = {
  ...S, nodes, edges, walkNodes, walkEdges, ...Object.fromEntries(Object.entries(MIN).map(([k, m]) => [k, k === 'plaza' ? pavedAsBefore(surfaces(...two(k), m), paved) : surfaces(...two(k), m)])), decks: pick(S.decks, N.decks, (d) => mid(d.poly.outer)) /* (a viaduct changes hands between two of its pieces) */, markings: H.flatMap((s, h) => s.markings.flatMap((m) => marks(h, m))),
  tram: lines(S.tram, N.tram), rail: lines(S.rail, N.rail), low: [...(S.low ?? []), ...(N.low ?? [])], trees: older ? asBefore(pick(S.trees, N.trees, (q) => [q[0], q[1]]), N.trees, 'along the streets') : pick(S.trees, N.trees, (q) => [q[0], q[1]]), lamps, signals, furniture: pick(S.furniture, N.furniture, (q) => [q[1], q[2]]), stops: pick(S.stops, N.stops, (q) => [q.x, q.z]).map((q) => (/ at /.test(q.name) ? q : { ...q, name: H.flatMap((s) => s.stops).find((o) => / at /.test(o.name) && o.kind === q.kind && Math.hypot(o.x - q.x, o.z - q.z) < 3)?.name ?? q.name })), // (at its rim a map does not always know the street across)
 
  exits: pick(S.exits, N.exits, (q) => [q[0], q[1]]), flags: pick(S.flags, N.flags, (q) => [q[0], q[1]]), stalls: pick(S.stalls, N.stalls, (q) => [q[0], q[1]]), trails: [...((S.trails ?? []) as number[][]), ...((N.trails ?? []) as number[][])],
  bents: [...(S.bents ?? []), ...(N.bents ?? [])], barriers: [...(S.barriers ?? []), ...(N.barriers ?? [])], masts: [...(S.masts ?? []), ...(N.masts ?? [])], ...(paint ? { deckPaint: paint } : {}),
  pillars: pick(S.pillars, N.pillars, (q) => [q[0]!, q[1]!]), piers: pick(S.piers, N.piers, (q) => [q[0]!, q[1]!]), rods: pick(S.rods, N.rods, (q) => [q[0]!, q[2]!]), streetNames: [...new Set(edges.map((e) => e.name).filter(Boolean))].sort(),
};
await put('streets.json', streets);

// ---------------------------------------------------------------------------------------------------------- houses, shops and their signs
type House = BuildingsFile['buildings'][number]; const roomIn = (b: House): number => Math.abs(ringArea(b.outer)) * (b.y1 - b.y0), around = (a: Box, b: Box): Box => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
const [bs, bn] = await both<BuildingsFile>('buildings.json'), B = [bs, bn] as const; if (older) dressedAsBefore(bs.buildings, bn.buildings); const houseOf = B.map((f) => new Int32Array(f.buildings.length).fill(-1)) as [Int32Array, Int32Array], buildings: BuildingsFile['buildings'] = [];
/** What a half knows of a house, all its parts together: how much room it takes, and how far it reaches. */
const whole = B.map((f) => { const m = new Map<string, { v: number; q: Box }>(); for (const b of f.buildings) { const k = b.osm ?? ''; if (!k) continue; const o = box(b.outer), w = m.get(k); if (!w) m.set(k, { v: roomIn(b), q: o }); else { w.v += roomIn(b); w.q = around(w.q, o); } } return m; });
/** Which half has this house: the one on whose side it stands. One that stands on both comes whole from the half that knows more of it, for the data of either end a little way beyond the seam. */
const homeOf = (h: number, b: House): number => {
  const k = b.osm ?? '', [x, z] = mid(b.outer), p = whole[0]!.get(k), q = whole[1]!.get(k), o = whole[h]!.get(k)?.q; if (p && q) { const all = around(p.q, q.q); if (side(all) < 0 && all[3] - all[1] < 400) return q.v > p.v * 1.03 ? 1 : 0; }
  const [u, v] = o ? [(o[0] + o[2]) / 2, (o[1] + o[3]) / 2] : [x, z]; return (Math.abs(v - z) < 60 && Math.abs(u - x) < 60 ? theirs(u, v) : theirs(x, z)) ? 1 : 0;
};
/** Do two houses stand in the same place, by more than a third of the first one? Outlines are compared, not boxes: a wing that goes round a tower has the tower in its box. */
interface Stand { o: readonly number[]; holes: readonly number[][]; q: Box; y0: number; y1: number } const stand = (b: House): Stand => ({ o: b.outer, holes: b.holes ?? [], q: box(b.outer), y0: b.y0, y1: b.y1 });
const NET = 12, holds = (s: Stand, x: number, z: number): boolean => inRing(s.o, x, z) && !s.holes.some((h) => inRing(h, x, z));
const inTheWay = (a: Stand, b: Stand, share = 0.35): boolean => {
  const [x0, z0, x1, z1] = a.q; if (Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) <= 1 || x0 >= b.q[2] || b.q[0] >= x1 || z0 >= b.q[3] || b.q[1] >= z1) return false;
  let all = 0, both = 0; for (let i = 0.5; i < NET; i++) for (let j = 0.5; j < NET; j++) { const x = x0 + ((x1 - x0) * i) / NET, z = z0 + ((z1 - z0) * j) / NET; if (!holds(a, x, z)) continue; all++; if (holds(b, x, z)) both++; } return both > share * all;
};
const close = (b: House): boolean => { const [, z0, , z1] = box(b.outer); return z1 > Z - 100 && z0 < Z + 100; };
const has = B.map((f, h) => f.buildings.map((b) => homeOf(h, b) === h)) as [boolean[], boolean[]], rim = bs.buildings.filter((b, i) => has[0][i] && close(b)).map(stand); let doubled = 0, more = 0;
bn.buildings.forEach((b, i) => { if (has[1][i] && close(b) && rim.some((q) => inTheWay(stand(b), q))) { has[1][i] = false; doubled++; } });
// what only one half knows, on the ground of the other, stays if there is nothing else in that place; so does a wing of a house that comes from the other half, where that one's data end before the house does
{ const there = [...rim, ...bn.buildings.filter((b, i) => has[1][i] && close(b)).map(stand)]; B.forEach((f, h) => f.buildings.forEach((b, i) => { if (has[h]![i] || !b.osm || !close(b)) return; const wing = whole[1 - h]!.has(b.osm); if (wing && (b.y0 > 1 || roomIn(b) < 600 || homeOf(h, b) === h)) return; const s = stand(b), x = (s.q[0] + s.q[2]) / 2, share = wing ? 0.04 : 0.35; if (x < C.minX || x > C.maxX || there.some((q) => inTheWay(s, q, share) || inTheWay(q, s, share))) return; has[h]![i] = true; there.push(s); more++; if (wing) console.log(`  a wing more: ${b.name ?? b.osm} (${mid(b.outer).map((v) => v.toFixed(0)).join(', ')}), ${b.y1} m high`); })); }
// The houses of the first half keep their numbers (numbers.ts): where one of them has gone, a northern one with as many walls takes its place in the list.
const taken = LANDMARKS.flatMap((d) => d.clear), garages = new Set((await both<ParkingFile>('parking.json')).flatMap((p) => p.garages.map((g) => g.osm))), without = (rings: number[][]) => (b: House): boolean => insideAny(rings, b.outer) || (!!b.osm && garages.has(b.osm)), cleared = without(taken), before = without(taken.filter((r) => middle(r) > Z));
bs.buildings.forEach((b, i) => { if (has[0][i] && cleared(b) && !before(b)) has[0][i] = false; }); // (a landmark of the north stands here now)
const kind = (b: House, gone = cleared): string => (gone(b) ? 'cleared' : wallsOf(b)), free = movable(bn.buildings), waiting = new Waiting(bn.buildings, bn.buildings.flatMap((b, i) => (has[1][i] && !close(b) && free(b) ? [i] : [])).reverse(), kind);
let odd = 0; bs.buildings.forEach((b, i) => { if (has[0][i]) { houseOf[0][i] = buildings.length; buildings.push(b); return; } const w = kind(b, before), like = waiting.like(w), k = like < 0 ? waiting.almost(Number(w)) : like; if (k < 0) { odd++; return; } houseOf[1][k] = buildings.length; buildings.push(bn.buildings[k]!); });
if (odd) console.warn(`  no house beyond has as many walls as ${odd} on this side that are gone: the numbers after them have moved`); bn.buildings.forEach((b, i) => { if (has[1][i] && houseOf[1][i]! < 0) { houseOf[1][i] = buildings.length; buildings.push(b); } });
const shopOf = B.map((f) => new Int32Array(f.shops.length).fill(-1)) as [Int32Array, Int32Array], shops: BuildingsFile['shops'] = []; B.forEach((f, h) => f.shops.forEach((s, i) => { const b = houseOf[h]![s.b]!; if (b >= 0) { shopOf[h]![i] = shops.length; shops.push(drawn({ ...s, b }, shopSeed(s))); } }));
const further: readonly [number[], number[]] = [[], []]; // (centimetres by which the wall of a shop begins earlier here than there)
{
  const h = older ? 1 : 0, from = B[h], at = (f: BuildingsFile, s: ShopRec) => { const F = frontOf(f.buildings[s.b]!, s); return { ...F, house: f.buildings[s.b]! }; }, spot = (s: ShopRec) => at({ ...bs, buildings }, s), gone = new Set<number>();
  const plain = (t: string): string => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), told = (l: string[]): string => `${l.slice(0, 12).join(', ')}${l.length > 12 ? ' …' : ''}`, EDGE = 0.08, GIVE = 0.35;
  /** Where a shop of the older map would stand here, if `may` agrees: a wall in one line with its old one and long enough, by a hand's breadth or two. */
  type Place = [house: number, wall: number, u0: number, u1: number]; const placeOf = (s: ShopRec, may: (...q: Place) => boolean = () => true): Place | undefined => {
    const p = at(bn, s), w = s.u1 - s.u0, cm = (v: number): number => Math.round(v * 100) / 100; for (let k = 0; k < buildings.length; k++) {
      const b = buildings[k]!, r = b.outer, c = r.length / 2; if (b.y0 > 0.02 || Math.abs((b.groundH ?? 0) - (p.house.groundH ?? 0)) > 1.5 || (b.osm !== p.house.osm && /church|chapel|cathedral|synagogue|temple|mosque/i.test(b.name ?? ''))) continue; const q = box(r); if (p.x < q[0] - 1 || p.x > q[2] + 1 || p.z < q[1] - 1 || p.z > q[3] + 1) continue;
      for (let e = 0; e < c; e++) { const j = (e + 1) % c, x0 = r[e * 2]!, z0 = r[e * 2 + 1]!, l = Math.hypot(r[j * 2]! - x0, r[j * 2 + 1]! - z0) || 1, tx = (r[j * 2]! - x0) / l, tz = (r[j * 2 + 1]! - z0) / l, u = (p.x - x0) * tx + (p.z - z0) * tz; if (tx * p.tx + tz * p.tz < 0.999 || Math.abs((p.x - x0) * tz - (p.z - z0) * tx) > 0.5) continue;
        let u0 = u - w / 2, u1 = u + w / 2; if (u0 < EDGE - GIVE || u1 > l - EDGE + GIVE || w > l - 2 * EDGE + GIVE) continue; if (u0 < EDGE) { u1 += EDGE - u0; u0 = EDGE; } if (u1 > l - EDGE) { u0 = Math.max(EDGE, u0 - (u1 - l + EDGE)); u1 = l - EDGE; } if (may(k, e, cm(u0), cm(u1))) return [k, e, cm(u0), cm(u1)]; } }
    return undefined;
  };
  const over = ([k, e, u0, u1]: Place, by: number): number[] => shops.flatMap((o, n) => (!gone.has(n) && o.b === k && o.e === e && o.u0 < u1 - by && o.u1 > u0 + by ? [n] : []));
  const settle = (i: number, [b, e, u0, u1]: Place): void => { const s = bn.shops[i]!; shopOf[1][i] = shops.length; further[1][i] = Math.round((u0 + u1 - s.u0 - s.u1) * 50); shops.push(drawn({ ...s, b, e, u0, u1 }, shopSeed(s))); };
  if (older) { // A shop of the older map stands in its old place wherever that wall is still there, and what this side has put there makes way: mostly it is the same shop, some metres along the wall. But nobody makes way who would then be nowhere, and nobody downtown.
    const South = SHEETS.downtown.minZ, ours = new Set(shopOf[0].filter((k) => k >= 0)), all = [...ours].map((k) => ({ k, n: plain(shops[k]!.name), p: spot(shops[k]!) })), here = all.filter((o) => o.p.z <= South), south = all.filter((o) => o.p.z > South);
    const wanted = bn.shops.flatMap((s, i) => { const p = at(bn, s), n = plain(s.name); return s.real && shopOf[1][i]! < 0 && p.z <= South && !south.some((o) => o.n === n && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 15) ? [{ i, s, n, p, place: placeOf(s) }] : []; });
    const twin = new Map(wanted.map((q) => [q.i, here.filter((o) => o.n === q.n && Math.hypot(o.p.x - q.p.x, o.p.z - q.p.z) < 60).map((o) => o.k)])), stays = new Set([...south.map((o) => o.k), ...wanted.filter((q) => !q.place).flatMap((q) => twin.get(q.i)!)]); let take = wanted.filter((q) => q.place);
    for (let n = -1; n !== take.length; ) { n = take.length; take = take.filter((q) => { if (over(q.place!, 0.1).every((k) => !stays.has(k) || twin.get(q.i)!.includes(k))) return true; for (const k of twin.get(q.i)!) stays.add(k); return false; }); }
    const lost: string[] = []; for (const q of take) { for (const k of over(q.place!, 0.1)) if (ours.has(k)) { gone.add(k); if (shops[k]!.real) lost.push(shops[k]!.name); } for (const k of twin.get(q.i)!) gone.add(k); } for (const q of take) settle(q.i, q.place!);
    const still = new Set(shops.flatMap((o, k) => (gone.has(k) ? [] : [plain(o.name)]))), away = [...new Set(lost)].filter((n) => !still.has(plain(n))); console.log(`  ${take.length} of ${wanted.length} shops of the older map stand in their old place; ${away.length} of this side have made way for them${away.length ? `: ${told(away)}` : ''}`);
  }
  // Where a map of its own knows a shop too, on the same wall and as wide, it looks as it does there: same lot, same sign. Up to the edge of downtown that is downtown, even if the house comes from beyond; north of it the older map.
  const known = new Map<string, number[]>(); shops.forEach((s, k) => { if (gone.has(k)) return; const l = known.get(s.name); if (l) l.push(k); else known.set(s.name, [k]); }); let alike = 0;
  from.shops.forEach((s, i) => {
    if (shopOf[h][i]! >= 0) return; const p = at(from, s); if (p.z > SHEETS.downtown.minZ === !!older) return; const k = (older ? (known.get(s.name) ?? []) : shops.flatMap((o, k) => (s.name.startsWith(o.name) ? [k] : []))).find((k) => { const o = shops[k]!, q = spot(o); return Math.hypot(q.x - p.x, q.z - p.z) < 3 && Math.abs(q.width - p.width) < 0.15 && Math.abs(q.tx * p.tz - q.tz * p.tx) < 0.03 && q.tx * p.tx + q.tz * p.tz > 0 && shopType(o) === shopType(s) && Math.abs(q.house.y0 - p.house.y0) < 0.02 && Math.abs((q.house.groundH ?? 0) - (p.house.groundH ?? 0)) < 0.02; }); if (k === undefined) return;
    const was = shopOf[1 - h]!.indexOf(k); if (was < 0) return; const { seed: _, ...o } = shops[k]!; shops[k] = drawn({ ...o, name: s.name }, shopSeed(s)); shopOf[1 - h]![was] = -1; shopOf[h][i] = k; further[h][i] = Math.round((o.u0 - s.u0) * 100); alike++;
  }); console.log(`  ${alike} shops look as ${older ? 'on the older map, a little beside their old place' : 'downtown, though their house comes from beyond'}`);
  if (older) { // A shop with a name that only the older map knows comes along if its place in the wall is free, across the edge of downtown as well.
    const here = shops.flatMap((s, k) => (gone.has(k) ? [] : [{ n: plain(s.name), ...spot(s) }])), came: string[] = [];
    bn.shops.forEach((s, i) => {
      if (!s.real || shopOf[1][i]! >= 0) return; const p = at(bn, s), n = plain(s.name); if (p.z > SHEETS.downtown.minZ + 60 || here.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 60 && (o.n === n || (n.length > 4 && o.n.length > 4 && (o.n.includes(n) || n.includes(o.n)))))) return;
      const place = placeOf(s, (...q) => !over(q, -0.05).length); if (place) { settle(i, place); came.push(`${s.name} (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`); }
    }); if (came.length) console.log(`  ${came.length} shops from the older map in places that are free: ${came.join(', ')}`);
    if (gone.size) { let n = 0; const to = shops.map((_, k) => (gone.has(k) ? -1 : n++)); for (const l of shopOf) l.forEach((k, i) => { if (k >= 0) l[i] = to[k]!; }); shops.splice(0, shops.length, ...shops.filter((_, k) => !gone.has(k))); }
  }
}
const city: BuildingsFile = { ...bs, buildings, shops, first: bs.first ?? bs.buildings.length }; console.log(`houses: ${buildings.length} (${doubled} of those beyond are known on this side as others, ${more} are known to the farther half only), ${shops.length} shops`); await put('buildings.json', city);

const [gs, gn] = await both<SignsFile>('signs.json'), G = [gs, gn] as const, pages = [...gs.pages]; const pageOf = G.map((g) => g.pages.map((p) => { const k = pages.indexOf(p); return k >= 0 ? k : pages.push(p) - 1; }));
const rects: number[] = [], first: number[] = [], signs: SignsFile['signs'] = [], numbers: number[] = [], parts: number[][] = [], ranks: number[] = new Array<number>(shops.length).fill(1);
/** Which numbers of a piece are places along the wall. */ const ALONG = (p: readonly number[]): readonly number[] => (p[0] === Part.Lamps ? Array.from({ length: p.length - 6 }, (_, i) => i + 6) : p[0] === Part.Box || p[0] === Part.Cut || p[0] === Part.Blade || p[0] === Part.Vinyl ? [3] : [2]);
/** Which numbers of a piece name a picture, by its kind; -1 = none. */
const PICTURES: Record<number, readonly number[]> = { [Part.Box]: [2], [Part.Cut]: [2], [Part.Blade]: [2], [Part.Vinyl]: [2], [Part.Awning]: [8, 9, 11], [Part.Canopy]: [9], [Part.Marquee]: [7, 8] };
G.forEach((g, h) => {
  first[h] = rects.length / 5; const r = g.rects ?? []; for (let i = 0; i < r.length; i += 5) rects.push(pageOf[h]![r[i]!]!, r[i + 1]!, r[i + 2]!, r[i + 3]!, r[i + 4]!);
  for (const s of g.signs) { const k = shopOf[h]![s.shop]!; if (k >= 0) signs.push({ ...s, shop: k, page: pageOf[h]![s.page]! }); }
  const n = g.numbers ?? []; for (let i = 0; i < n.length; i += 4) { const k = shopOf[h]![n[i]!]!; if (k >= 0) numbers.push(k, n[i + 1]! + first[h]!, n[i + 2]!, n[i + 3]!); }
  for (const p of g.parts ?? []) { const k = shopOf[h]![p[1]!]!; if (k < 0) continue; const q = p.slice(); q[1] = k; const d = further[h]![p[1]!]; if (d) for (const i of ALONG(p)) q[i]! += d; for (const i of PICTURES[p[0]!] ?? []) if (q[i] !== undefined && q[i]! >= 0) q[i]! += first[h]!; parts.push(q); }
  (g.ranks ?? []).forEach((v, i) => { const k = shopOf[h]![i] ?? -1; if (k >= 0) ranks[k] = v; });
});
const shared = (k: 'road' | 'extras'): SignsFile['road'] => Object.fromEntries([1, 0].flatMap((h) => Object.entries(G[h]![k] ?? {}).map(([id, r]) => [id, { ...r, page: pageOf[h]![r.page]! }])));
await put('signs.json', { ...gs, pages, signs, road: shared('road'), extras: shared('extras'), rects, numbers, parts, ranks, detail: gs.detail, stamp: shopStamp(city) } satisfies SignsFile);

// ---------------------------------------------------------------------------------------------------------- what hangs and stands along the streets
const [rs, rn] = await both<RoadSignsFile>('roadsigns.json'), art = [...rs.art], artOf = rn.art.map((a) => { const k = art.indexOf(a); return k >= 0 ? k : art.push(a) - 1; });
const named = (h: number, v: number): number => (h && v >= 0 ? artOf[v]! : v), R = [rs, rn] as const;
await put('roadsigns.json', {
  ...rs, art, lamps: R.flatMap((r, h) => r.lamps.map((i) => lampOf[h]![i]!).filter((i) => i >= 0)),
  names: R.flatMap((r, h) => r.names.filter((q) => mine(h, q[1], q[3])).map((q) => { const o = q.slice() as typeof q; o[8] = named(h, q[8]); o[9] = named(h, q[9]); return o; })),
  plates: R.flatMap((r, h) => (r.plates ?? []).filter((q) => mine(h, q[0], q[2])).map((q) => { const o = q.slice() as typeof q; o[5] = named(h, q[5] as number); return o; })),
  transit: R.flatMap((r, h) => (r.transit ?? []).filter((q) => mine(h, q[1], q[3])).map((q) => { const o = q.slice() as typeof q; o[5] = named(h, q[5] as number); return o; })),
} satisfies RoadSignsFile);

const [ps, pn] = await both<ParkingFile>('parking.json');
await put('parking.json', { ...ps, stalls: pick(ps.stalls, pn.stalls, (q) => [q[0], q[1]]), marks: [ps, pn].flatMap((p, h) => p.marks.flatMap((m) => marks(h, m))), things: pick(ps.things, pn.things, (q) => [q[1], q[2]]), garages: pick(ps.garages, pn.garages, (g) => mid(g.ring)) } satisfies ParkingFile);

/** Lists of things by name, each thing with its x at 0 and its z at `zi`. */
const byName = (a: Record<string, number[][]>, b: Record<string, number[][]>, zi = 2): Record<string, number[][]> => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, pick(a[k], b[k], (q) => [q[0]!, q[zi]!])]));
const [ts, tn] = await both<PatiosFile>('patios.json');
await put('patios.json', { ...ts, things: byName(ts.things, tn.things), open: byName(ts.open, tn.open), shut: byName(ts.shut, tn.shut), festoons: pick(ts.festoons, tn.festoons, (q) => [q[0]!, q[2]!]), seats: pick(ts.seats, tn.seats, (q) => [q.x, q.z]), servers: pick(ts.servers, tn.servers, (q) => [q[0]!, q[1]!]), solid: pick(ts.solid, tn.solid, mid), decks: pick(ts.decks, tn.decks, (q) => [q[0], q[1]]), places: pick(ts.places, tn.places, (q) => [q.x, q.z]) } satisfies PatiosFile);

const [es, en] = await both<ExtrasFile>('extras.json'), E = [es, en] as const, wooden: ExtrasFile['wooden'] = [], poles: ExtrasFile['poles'] = [], poleOf = E.map((e) => new Int32Array(e.wooden.length + e.poles.length).fill(-1));
E.forEach((e, h) => e.wooden.forEach(([l, v], i) => { const k = lampOf[h]![l]!; if (k >= 0) { poleOf[h]![i] = wooden.length; wooden.push([k, v]); } })); E.forEach((e, h) => e.poles.forEach((q, i) => { if (mine(h, q[0], q[1])) { poleOf[h]![e.wooden.length + i] = wooden.length + poles.length; poles.push(q); } }));
/** At the seam a wall may have been that of a house which is there from the other half: what hung on it goes. */ const corners = buildings.flatMap((b) => b.outer.flatMap((x, i) => (i & 1 || Math.abs(b.outer[i + 1]! - Z) > 80 ? [] : [[x, b.outer[i + 1]!] as const]))), stands = ([x, z]: readonly number[]): boolean => Math.abs(z! - Z) > 60 || corners.some(([u, v]) => Math.hypot(u - x!, v - z!) < 0.3);
const walls: ExtrasFile['walls'] = [], coats: number[] = [], prints: number[][] = []; E.forEach((e, h) => {
  const w = e.walls.map((q) => (mine(h, q[0], q[1]) && stands(q) ? walls.push(q) - 1 : -1)), c0 = coats.length; coats.push(...e.coats); for (const q of e.prints) { if (w[q[1]!]! < 0) continue; const o = q.slice(); o[1] = w[q[1]!]!; if (o[7]) o[7] += c0; prints.push(o); }
});
// (a wire across the seam comes in two pieces: each keeps the end that it has, and at the seam it hangs on the other)
const wires = E.flatMap((e, h) => e.wires.flatMap((w) => { const p = w.slice(3), l = piecesOf(p, h, 3, 2), same = (q: number[], at: number, to: number): boolean => [0, 1, 2].every((k) => q[at + k] === p[to + k]); return l.map((q) => [w[0]!, same(q, 0, 0) ? w[1]! : END.Wire, same(q, q.length - 3, p.length - 3) ? w[2]! : END.Wire, ...q.map((v) => Math.round(v * 1000) / 1000)]); }));
await put('extras.json', {
  ...es, lamps: lampsKey(lamps), wooden, poles, wires, low: [...(es.low ?? []), ...(en.low ?? [])], lines: E.flatMap((e, h) => e.lines.map(([a, b, w]): [number, number, number] => [poleOf[h]![a]!, poleOf[h]![b]!, w]).filter(([a, b]) => a >= 0 && b >= 0)),
  drops: E.flatMap((e, h) => e.drops.flatMap((d) => { const k = poleOf[h]![d[0]!]!; return k < 0 ? [] : [[k, ...d.slice(1)]]; })), things: byName(es.things, en.things), winter: byName(es.winter, en.winter), walls, floors: pick(es.floors, en.floors, (q) => [q[0]!, q[1]!]), coats, prints,
  papers: pick(es.papers, en.papers, (q) => [q[2]!, q[4]!]), vents: pick(es.vents, en.vents, (q) => [q[0], q[2]]), litTrees: pick(es.litTrees, en.litTrees, (q) => [q[0], q[1]]), flakes: pick(es.flakes, en.flakes, (q) => [q[0], q[2]]), festoons: pick(es.festoons, en.festoons, (q) => [q[0]!, q[2]!]),
} satisfies ExtrasFile);

const [hs, hn] = await both<HomesFile>('homes.json'), halfway = (q: number[]): Spot => [(q[2]! + q[4]!) / 2, (q[3]! + q[5]!) / 2];
await put('homes.json', { ...hs, models: byName(hs.models, hn.models), props: byName(hs.props, hn.props), fences: pick(hs.fences, hn.fences, halfway), parts: pick(hs.parts, hn.parts, (q) => [q[1]!, q[3]!]), beds: pick(hs.beds, hn.beds, (q) => [q[2]!, q[3]!]), hedges: pick(hs.hedges, hn.hedges, halfway), plants: pick(hs.plants, hn.plants, (q) => [q[1], q[3]]), yards: pick(hs.yards, hn.yards, mid) } satisfies HomesFile);

// ---------------------------------------------------------------------------------------------------------- the skyline around both
// (how far up a house reaches counts from the edge of the map it was measured on: each remembers which one that was until the land is known, see join-horizon.ts)
interface Horizon { blocks: { outer: number[]; from?: string; n?: number }[] } const [zs, zn] = await both<Horizon>('horizon.json'); zs.blocks.forEach((b, i) => { b.from ??= 'downtown'; b.n ??= i; }); zn.blocks.forEach((b, i) => { b.from = older ? 'queenspark' : 'north'; b.n = i; }); const modelled = C.pieces.slice(0, SEAMS.findIndex((q) => q.name === called) + 1), outside = (b: { outer: number[] }): boolean => { const [x, z] = mid(b.outer); return !modelled.some(([x0, z0, x1, z1]) => x >= x0 && x <= x1 && z >= z0 && z <= z1); };
const beyond = zs.blocks.filter(outside), spots = new Set<string>(), cell = (b: { outer: number[] }): [number, number] => { const [x0, z0, x1, z1] = box(b.outer); return [Math.round((x0 + x1) / 8), Math.round((z0 + z1) / 8)]; }; for (const b of beyond) { const [u, v] = cell(b); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) spots.add(`${u + i},${v + j}`); }
await put('horizon.json', { ...zs, blocks: [...beyond, ...zn.blocks.filter((b) => outside(b) && !spots.has(cell(b).join()))] });
}

// ---------------------------------------------------------------------------------------------------------- what only downtown has, and the ground between the houses
for (const f of ['metro.json', 'art.json', 'murals.json', 'market-art.json']) await Bun.write(join(OUT, f), Bun.file(join(DATA, f)));
await Bun.write(join(OUT, 'yards.bin'), Bun.file(join(DATA, 'yards.bin'))); await Bun.write(join(OUT, 'yards-1.bin'), Bun.file(join(DATA, 'yards-1.bin')));
{ // the squares of the northern half without the ground beyond the second seam, and that as a square of its own
  const [, [x0, z0, x1]] = C.pieces, { z, end, to } = SEAMS[1]!, there = union(rect(x0, z0 - 60, to, z), rect(x0 - 60, z0 - 60, x1 + 60, end)), inThere = (x: number, y: number): boolean => y < z && ((x > x0 && x < to) || y < end);
  const squares = [2, 3].map(async (k) => { const b = await Bun.file(join(DATA, 'north', k > 2 ? 'yards-1.bin' : 'yards.bin')).arrayBuffer(), v = new DataView(b), [x, y] = [v.getFloat32(4, true), v.getFloat32(8, true)]; return { k, y: unpackYards(b), beyond: false, square: { x0: x, x1: x, z0: y, z1: y } }; }), before = await movedYards('queenspark', 'yards.bin'); // (counted from the same middle, so that nothing is rounded twice)
  for (const { k, y, beyond, square } of [...(await Promise.all(squares)), { k: 4, y: before, beyond: true, square: { x0, x1, z0, z1: z } }]) { if (!beyond) y.trees = asBefore(y.trees, before.trees, `in the gardens of square ${k}`);
    const own = (x: number, q: number): boolean => inThere(x, q) === beyond, [grass, lot, paved, sand, gravel] = [y.grass, y.lot, y.paved, y.sand, y.gravel].map((l) => (beyond ? inter : diff)(polysToSet(l), there)) as [Paths, Paths, Paths, Paths, Paths];
    const bytes = pack({ grass, lot, paved, sand, gravel }, { things: y.things.filter((t) => own(t[1], t[2])), stalls: y.stalls.filter((t) => own(t[0], t[1])), lines: y.lines.filter((t) => own(t[0], t[1])), trees: y.trees.filter((t) => own(t[0], t[1])) }, square); await Bun.write(join(OUT, `yards-${k}.bin`), bytes); console.log(`yards-${k}.bin: ${(bytes.length / 1e6).toFixed(2)} MB`);
  }
}
