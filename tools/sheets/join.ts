/**
 * Joins downtown and the northern half into the one map that computers show: public/data/city/ out of public/data/ and public/data/north/.
 *
 *   bun tools/sheets/join.ts          after `SHEET=north` has gone through tools/sheets/bake.ts; then `SHEET=city bun tools/sheets/join-land.ts` and the steps of `bake.ts city`
 *
 * Both halves are measured in the same metres and reach 60 m past the seam, where they come from the same sources and agree to a few centimetres. South of the seam everything is as downtown has
 * it, with all that was corrected there by hand; north of it as the northern half has it. What runs across is cut there and tied together: surfaces, streets, footpaths, tracks and wires.
 * Lists that count into each other (shops into houses, signs into shops, lamps into poles) are numbered anew: first downtown's, then the northern ones.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import type { BuildingsFile, MarkingRec, Poly, RoadEdge, StreetsFile } from '../../src/shared/city-types.ts';
import type { ParkingFile } from '../../src/shared/parking-types.ts';
import type { PatiosFile } from '../../src/shared/patios-types.ts';
import { SHEETS } from '../../src/shared/sheets.ts';
import { LANDMARKS } from '../../src/models/landmarks/index.ts';
import { ringArea } from '../../src/models/landmarks/kit.ts';
import { END, type ExtrasFile, lampsKey } from '../../src/world/extras-types.ts';
import type { HomesFile } from '../../src/world/homes-types.ts';
import type { RoadSignsFile } from '../../src/world/roadsigns-types.ts';
import { insideAny } from '../../src/world/rings.ts';
import { Part, shopStamp, type SignsFile } from '../../src/world/signs.ts';
import { dropSmall, inter, polysToSet, r2, rect, toPolys, union } from '../data/streets-geom.ts';

/** z of the seam: the northern edge of downtown, where the files with the ground between the houses meet too. */
const Z: number = SHEETS.downtown.minZ, DATA = join(import.meta.dir, '../../public/data'), OUT = join(DATA, 'city');
const both = async <T>(name: string): Promise<[T, T]> => [(await Bun.file(join(DATA, name)).json()) as T, (await Bun.file(join(DATA, 'north', name)).json()) as T];
const put = async (name: string, v: unknown): Promise<void> => { const t = JSON.stringify(v); await Bun.write(join(OUT, name), t); console.log(`${name}: ${(t.length / 1e6).toFixed(2)} MB`); };
/** Is this z on the side that half `h` answers for? 0 = downtown, 1 = the north. */
const mine = (h: number, z: number): boolean => (h ? z <= Z : z > Z);
/** Of two lists the things that stand on their own side; `z` says where. */
const pick = <T>(a: readonly T[] | undefined, b: readonly T[] | undefined, z: (q: T) => number): T[] => [...(a ?? []).filter((q) => mine(0, z(q))), ...(b ?? []).filter((q) => mine(1, z(q)))];
const middle = (r: readonly number[], step = 2, at = 1): number => { let lo = Infinity, hi = -Infinity; for (let i = at; i < r.length; i += step) { lo = Math.min(lo, r[i]!); hi = Math.max(hi, r[i]!); } return (lo + hi) / 2; };
mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------------------------------------------------- surfaces and lines
/** Surfaces that lie on one side stay as they are, corner by corner; only what touches the seam is cut and joined. The two halves overlap by 2 cm there, so that no edge is left between them. */
function surfaces(a: readonly Poly[] = [], b: readonly Poly[] = [], min: number): Poly[] {
  const out: Poly[] = [], cut: Poly[][] = [[], []]; for (const [h, l] of [a, b].entries()) for (const p of l) { let lo = Infinity, hi = -Infinity; for (let i = 1; i < p.outer.length; i += 2) { lo = Math.min(lo, p.outer[i]!); hi = Math.max(hi, p.outer[i]!); } if (h ? hi < Z : lo > Z) out.push(p); else if (h ? lo < Z : hi > Z) cut[h]!.push(p); }
  const s = inter(polysToSet(cut[0]!), rect(-2e5, Z - 0.01, 2e5, 2e5)), n = inter(polysToSet(cut[1]!), rect(-2e5, -2e5, 2e5, Z + 0.01)); return [...out, ...toPolys(dropSmall(union(s, n), 0.05), min)];
}
/** The pieces of a line on one side; `size` numbers a point, z at `zi`. A piece that ends at the seam has its end exactly there. */
function piecesOf(p: readonly number[], h: number, size = 2, zi = 1): number[][] {
  const out: number[][] = []; let run: number[] = []; for (let i = 0; i < p.length; i += size) {
    if (i && mine(h, p[i + zi]!) !== mine(h, p[i - size + zi]!)) { const t = (Z - p[i - size + zi]!) / (p[i + zi]! - p[i - size + zi]!), q = Array.from({ length: size }, (_, k) => (k === zi ? Z : p[i - size + k]! + (p[i + k]! - p[i - size + k]!) * t)); if (run.length) { out.push([...run, ...q]); run = []; } else run = q; }
    if (mine(h, p[i + zi]!)) run.push(...p.slice(i, i + size));
  } if (run.length) out.push(run); return out.filter((q) => q.length >= size * 2);
}
/** Lines of both halves, those that meet at the seam in one piece again. */
function lines(a: readonly number[][] = [], b: readonly number[][] = [], near = 0.6): number[][] {
  const s = a.flatMap((p) => piecesOf(p, 0)), out: number[][] = [], n = b.flatMap((p) => piecesOf(p, 1)), turn = (p: number[]): number[] => { const o: number[] = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o; };
  for (let p of s) for (let twice = 0; ; twice++) {
    if (Math.abs(p[1]! - Z) < 1e-6 && Math.abs(p[p.length - 1]! - Z) > 1e-6) p = turn(p); const e = p.length - 2; if (Math.abs(p[e + 1]! - Z) > 1e-6 || twice > 1) { out.push(p); break; }
    const k = n.findIndex((q) => [0, q.length - 2].some((i) => Math.abs(q[i + 1]! - Z) < 1e-6 && Math.abs(q[i]! - p[e]!) < near)); if (k < 0) { out.push(p); break; }
    let q = n.splice(k, 1)[0]!; if (!(Math.abs(q[1]! - Z) < 1e-6 && Math.abs(q[0]! - p[e]!) < near)) q = turn(q); p = [...p.slice(0, -2), ...q];
  } return [...out, ...n].map((p) => p.map(r2));
}

// ---------------------------------------------------------------------------------------------------------- streets
const [S, N] = await both<StreetsFile & Record<string, unknown>>('streets.json'), H = [S, N] as const;
const nodes: StreetsFile['nodes'] = [], nodeOf = H.map((s) => new Int32Array(s.nodes.length).fill(-1)) as [Int32Array, Int32Array];
H.forEach((s, h) => s.nodes.forEach((q, i) => { if (mine(h, q.z)) { nodeOf[h]![i] = nodes.length; nodes.push({ ...q, edges: [] }); } }));
// a crossing just beyond the seam is known to both halves
H.forEach((s, h) => s.nodes.forEach((q, i) => { if (nodeOf[h]![i]! < 0) nodeOf[h]![i] = nodes.findIndex((o) => Math.hypot(o.x - q.x, o.z - q.z) < 2.5); }));
const edges: RoadEdge[] = [], edgeOf = H.map((s) => new Int32Array(s.edges.length).fill(-1)) as [Int32Array, Int32Array];
const across = (s: StreetsFile, e: RoadEdge): boolean => mine(0, s.nodes[e.a]!.z) !== mine(0, s.nodes[e.b]!.z);
H.forEach((s, h) => s.edges.forEach((e, i) => { if (!across(s, e) && mine(h, s.nodes[e.a]!.z)) { edgeOf[h]![i] = edges.length; edges.push({ ...e, a: nodeOf[h]![e.a]!, b: nodeOf[h]![e.b]! }); } }));
const lost: string[] = [], where = (e: RoadEdge): number => { for (let i = 0; i + 3 < e.pts.length; i += 2) { const p = e.pts[i + 1]!, q = e.pts[i + 3]!; if (mine(0, p) !== mine(0, q)) return e.pts[i]! + ((e.pts[i + 2]! - e.pts[i]!) * (Z - p)) / (q - p); } return NaN; };
const turned = (e: RoadEdge): RoadEdge => { const pts: number[] = []; for (let i = e.pts.length - 2; i >= 0; i -= 2) pts.push(e.pts[i]!, e.pts[i + 1]!); return { ...e, a: e.b, b: e.a, pts, fwd: e.back, back: e.fwd, parking: [e.parking[1], e.parking[0]] }; };
N.edges.forEach((was, i) => { // those across: the southern part as downtown has it, the northern one as the north has it
  if (!across(N, was)) return; const x = where(was), k = S.edges.findIndex((q, j) => edgeOf[0][j]! < 0 && across(S, q) && Math.abs(where(q) - x) < 1); if (k < 0) { lost.push(`north: ${was.name} at x ${x.toFixed(0)}`); return; }
  const q = S.edges[k]!, up = mine(1, S.nodes[q.b]!.z), e = mine(1, N.nodes[was.b]!.z) === up ? was : turned(was), /* (the two halves may count a street from either end) */ s = piecesOf(q.pts, 0), n = piecesOf(e.pts, 1), a = up ? s[0]! : n[0]!, b = up ? n[n.length - 1]! : s[s.length - 1]!, pts = [...a.slice(0, -2), ...b.slice(a.length > 2 ? 2 : 0)].map(r2);
  edgeOf[0][k] = edgeOf[1][i] = edges.length; edges.push({ ...q, pts, a: up ? nodeOf[0][q.a]! : nodeOf[1][e.a]!, b: up ? nodeOf[1][e.b]! : nodeOf[0][q.b]!, bike: q.bike && e.bike, parking: [q.parking[0] && e.parking[0], q.parking[1] && e.parking[1]] });
});
S.edges.forEach((e, i) => { // what only downtown knows ends where its own data ends, if that is close by
  if (edgeOf[0][i]! >= 0 || !across(S, e)) return; const x = where(e), out = mine(1, S.nodes[e.a]!.z) ? e.a : e.b, q = S.nodes[out]!; if (Math.abs(q.z - Z) > 5) { lost.push(`downtown: ${e.name} at x ${x.toFixed(0)}`); return; }
  if (nodeOf[0][out]! < 0) { nodeOf[0][out] = nodes.length; nodes.push({ ...q, edges: [] }); } edgeOf[0][i] = edges.length; edges.push({ ...e, a: nodeOf[0][e.a]!, b: nodeOf[0][e.b]! });
});
edges.forEach((e, i) => { if (e.a < 0 || e.b < 0) throw new Error(`${e.name} has lost an end`); nodes[e.a]!.edges.push(i); if (e.b !== e.a) nodes[e.b]!.edges.push(i); });
console.log(`streets: ${nodes.length} crossings, ${edges.length} streets, ${edgeOf[0].filter((v) => v >= 0 && edgeOf[1].includes(v)).length} of them across the seam${lost.length ? `; left out: ${lost.join(', ')}` : ''}`);

const walkNodes: StreetsFile['walkNodes'] = [], walkEdges: StreetsFile['walkEdges'] = [], ends: { x: number; i: number; tied?: boolean }[] = []; let ties = 0;
H.forEach((s, h) => {
  const to = new Int32Array(s.walkNodes.length).fill(-1), own = (i: number): number => (to[i]! >= 0 ? to[i]! : ((to[i] = walkNodes.length), walkNodes.push(s.walkNodes[i]!), to[i]!));
  for (const e of s.walkEdges) {
    const p = s.walkNodes[e.a]!, q = s.walkNodes[e.b]!, pa = mine(h, p.z), qa = mine(h, q.z); if (!pa && !qa) continue; let a = -1, b = -1;
    if (pa !== qa) { // ends at the seam, at the place where the same path of the other half ends
      const x = p.x + ((q.x - p.x) * (Z - p.z)) / (q.z - p.z); let k = h ? -1 : -2; if (h) { let best = 1.6; ends.forEach((o, i) => { const d = Math.abs(o.x - x); if (d < best) { best = d; k = i; } }); }
      let n: number; if (k >= 0) { n = ends[k]!.i; if (!ends[k]!.tied) ties++; ends[k]!.tied = true; } else { n = walkNodes.length; walkNodes.push({ x: r2(x), z: Z }); if (!h) ends.push({ x, i: n }); } if (pa) b = n; else a = n;
    }
    const f = { ...e, a: a >= 0 ? a : own(e.a), b: b >= 0 ? b : own(e.b) }; if (e.node !== undefined && e.node >= 0) f.node = nodeOf[h]![e.node]!; if (e.edge !== undefined && e.edge >= 0) f.edge = edgeOf[h]![e.edge]!; if (f.a !== f.b) walkEdges.push(f);
  }
});
console.log(`footpaths: ${walkNodes.length} points, ${walkEdges.length} ways; ${ties} of ${ends.length} that end at the seam go on`);

const marks = (h: number, m: MarkingRec): MarkingRec[] => (m.t < 2 ? piecesOf(m.p, h).map((p) => ({ ...m, p: p.map(r2) })) : mine(h, m.t < 4 ? middle(m.p) : m.p[1]!) ? [m] : []);
const lampOf = H.map((s) => new Int32Array(s.lamps.length).fill(-1)) as [Int32Array, Int32Array], lamps: StreetsFile['lamps'] = []; H.forEach((s, h) => s.lamps.forEach((q, i) => { if (mine(h, q[1])) { lampOf[h]![i] = lamps.length; lamps.push(q); } }));
const signals = H.flatMap((s, h) => s.signals.filter((q) => mine(h, s.nodes[q[3]]!.z)).map((q) => { const o = q.slice() as typeof q; o[3] = nodeOf[h]![q[3]]!; o[4] = edgeOf[h]![q[4]]!; if (o[3] < 0 || o[4] < 0) throw new Error(`a signal at ${q[0]}, ${q[1]} has lost its street`); return o; }));
const two = (k: string): [Poly[], Poly[]] => [S[k] as Poly[], N[k] as Poly[]], MIN: Record<string, number> = { road: 1, sidewalk: 0.02, plaza: 1, grass: 1, lot: 1, lake: 10, pool: 1, boardwalk: 1, sand: 4, sites: 20 };
const strange = [...S.decks.filter((d) => middle(d.poly.outer) < Z), ...N.decks.filter((d) => middle(d.poly.outer) > Z)]; if (strange.length) console.warn(`  ${strange.length} decks on the wrong side of the seam`);
const paint = S.deckPaint || N.deckPaint ? { lines: pick(S.deckPaint?.lines, N.deckPaint?.lines, (l) => middle(l, 3, 6)), marks: pick(S.deckPaint?.marks, N.deckPaint?.marks, (m) => (m.t < 4 ? middle(m.p) : m.p[1]!)) } : undefined;
const streets = {
  ...S, nodes, edges, walkNodes, walkEdges, ...Object.fromEntries(Object.entries(MIN).map(([k, m]) => [k, surfaces(...two(k), m)])), decks: [...S.decks, ...N.decks], markings: H.flatMap((s, h) => s.markings.flatMap((m) => marks(h, m))),
  tram: lines(S.tram, N.tram), rail: [...S.rail, ...N.rail], low: [...(S.low ?? []), ...(N.low ?? [])], trees: pick(S.trees, N.trees, (q) => q[1]), lamps, signals, furniture: pick(S.furniture, N.furniture, (q) => q[2]), stops: pick(S.stops, N.stops, (q) => q.z),
  exits: pick(S.exits, N.exits, (q) => q[1]), flags: pick(S.flags, N.flags, (q) => q[1]), stalls: pick(S.stalls, N.stalls, (q) => q[1]), trails: [...(S.trails as number[][]), ...(N.trails as number[][])],
  bents: [...(S.bents ?? []), ...(N.bents ?? [])], barriers: [...(S.barriers ?? []), ...(N.barriers ?? [])], masts: [...(S.masts ?? []), ...(N.masts ?? [])], ...(paint ? { deckPaint: paint } : {}),
  pillars: pick(S.pillars, N.pillars, (q) => q[1]), piers: pick(S.piers, N.piers, (q) => q[1]), rods: pick(S.rods, N.rods, (q) => q[2]), streetNames: [...new Set(edges.map((e) => e.name).filter(Boolean))].sort(),
};
await put('streets.json', streets);

// ---------------------------------------------------------------------------------------------------------- houses, shops and their signs
const [bs, bn] = await both<BuildingsFile>('buildings.json'), B = [bs, bn] as const, houseOf = B.map((f) => new Int32Array(f.buildings.length).fill(-1)) as [Int32Array, Int32Array], buildings: BuildingsFile['buildings'] = [];
const box = (r: readonly number[]): [number, number, number, number] => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]!); c = Math.max(c, r[i]!); b = Math.min(b, r[i + 1]!); d = Math.max(d, r[i + 1]!); } return [a, b, c, d]; };
/** What a half knows of a house, all its parts together: how much room it takes, and how far it reaches from north to south. */
const whole = B.map((f) => { const m = new Map<string, { v: number; lo: number; hi: number }>(); for (const b of f.buildings) { const k = b.osm ?? ''; if (!k) continue; const [, z0, , z1] = box(b.outer), q = m.get(k) ?? m.set(k, { v: 0, lo: Infinity, hi: -Infinity }).get(k)!; q.v += Math.abs(ringArea(b.outer)) * (b.y1 - b.y0); q.lo = Math.min(q.lo, z0); q.hi = Math.max(q.hi, z1); } return m; });
/** Which half has this house: the one on whose side it stands. One that stands on both comes whole from the half that knows more of it, for the data of either end a little way beyond the seam. */
const homeOf = (h: number, b: BuildingsFile['buildings'][number]): number => {
  const k = b.osm ?? '', z = middle(b.outer), p = whole[0]!.get(k), q = whole[1]!.get(k), o = whole[h]!.get(k), lo = Math.min(p?.lo ?? Infinity, q?.lo ?? Infinity), hi = Math.max(p?.hi ?? -Infinity, q?.hi ?? -Infinity);
  if (p && q && lo <= Z && hi > Z && hi - lo < 400) return q.v > p.v * 1.03 ? 1 : 0; const m = o ? (o.lo + o.hi) / 2 : z; return mine(0, Math.abs(m - z) < 60 ? m : z) ? 0 : 1;
};
/** Do two houses stand in the same place, by more than a third of the first one? */
interface Stand { q: [number, number, number, number]; y0: number; y1: number } const stand = (b: BuildingsFile['buildings'][number]): Stand => ({ q: box(b.outer), y0: b.y0, y1: b.y1 });
const inTheWay = (a: Stand, b: Stand): boolean => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 1 && Math.max(0, Math.min(a.q[2], b.q[2]) - Math.max(a.q[0], b.q[0])) * Math.max(0, Math.min(a.q[3], b.q[3]) - Math.max(a.q[1], b.q[1])) > 0.35 * (a.q[2] - a.q[0]) * (a.q[3] - a.q[1]);
const close = (b: BuildingsFile['buildings'][number]): boolean => { const [, z0, , z1] = box(b.outer); return z1 > Z - 100 && z0 < Z + 100; };
const has = B.map((f, h) => f.buildings.map((b) => homeOf(h, b) === h)) as [boolean[], boolean[]], rim = bs.buildings.filter((b, i) => has[0][i] && close(b)).map(stand); let doubled = 0, more = 0;
bn.buildings.forEach((b, i) => { if (has[1][i] && close(b) && rim.some((q) => inTheWay(stand(b), q))) { has[1][i] = false; doubled++; } });
// what only one half knows, on the ground of the other, stays if there is nothing else in that place
{ const there = [...rim, ...bn.buildings.filter((b, i) => has[1][i] && close(b)).map(stand)], C = SHEETS.city; B.forEach((f, h) => f.buildings.forEach((b, i) => { if (has[h]![i] || !b.osm || whole[1 - h]!.has(b.osm) || !close(b)) return; const s = stand(b), x = (s.q[0] + s.q[2]) / 2; if (x < C.minX || x > C.maxX || there.some((q) => inTheWay(s, q) || inTheWay(q, s))) return; has[h]![i] = true; there.push(s); more++; })); }
// Downtown's houses keep their numbers, because much is drawn by lot from the number of a house or a wall: which windows are lit, where the blinds hang, how a shop is fitted out. Where one of them has gone, a northern one with as many walls takes its place in the list.
const taken = LANDMARKS.flatMap((d) => d.clear), garages = new Set((await both<ParkingFile>('parking.json')).flatMap((p) => p.garages.map((g) => g.osm))), without = (rings: number[][]) => (b: BuildingsFile['buildings'][number]): boolean => insideAny(rings, b.outer) || (!!b.osm && garages.has(b.osm)), cleared = without(taken), before = without(taken.filter((r) => middle(r) > Z));
bs.buildings.forEach((b, i) => { if (has[0][i] && cleared(b) && !before(b)) has[0][i] = false; }); // (a landmark of the north stands here now)
const kind = (b: BuildingsFile['buildings'][number], gone = cleared): string => (gone(b) ? 'cleared' : String(b.outer.length / 2 + (b.holes?.reduce((n, h) => n + h.length / 2, 0) ?? 0))), pieces = new Map<string, number>(), spare = new Map<string, number[]>(); for (const b of bn.buildings) pieces.set(b.osm ?? '', (pieces.get(b.osm ?? '') ?? 0) + 1);
for (let i = bn.buildings.length - 1; i >= 0; i--) { const b = bn.buildings[i]!; if (has[1][i] && !close(b) && !b.crest && !b.foot && pieces.get(b.osm ?? '') === 1) { const k = kind(b), l = spare.get(k); if (l) l.push(i); else spare.set(k, [i]); } }
/** If no northern house has so many walls: one with almost as many, whose last wall is cut into pieces. */
const almost = (n: number): number => {
  for (let m = n - 1; m > 3; m--) { const l = spare.get(String(m)) ?? [], at = l.findIndex((k) => { const b = bn.buildings[k]!, r = b.outer, e = r.length / 2 - 1; return !b.holes?.length && !b.frontage.includes(e) && !b.row && Math.hypot(r[0]! - r[e * 2]!, r[1]! - r[e * 2 + 1]!) > (n - m + 1) * 1.2; }); if (at < 0) continue;
    const k = l.splice(at, 1)[0]!, b = bn.buildings[k]!, r = b.outer, [x, z] = r.slice(-2) as [number, number], more = Array.from({ length: n - m }, (_, i) => (i + 1) / (n - m + 1)).flatMap((t) => [r2(x + (r[0]! - x) * t), r2(z + (r[1]! - z) * t)]); bn.buildings[k] = { ...b, outer: [...r, ...more] }; return k; } return -1;
};
let odd = 0; bs.buildings.forEach((b, i) => { if (has[0][i]) { houseOf[0][i] = buildings.length; buildings.push(b); return; } const w = kind(b, before), k = spare.get(w)?.pop() ?? almost(Number(w)); if (k < 0) { odd++; return; } houseOf[1][k] = buildings.length; buildings.push(bn.buildings[k]!); });
if (odd) console.warn(`  no northern house has as many walls as ${odd} of downtown's that are gone: the numbers after them have moved`); bn.buildings.forEach((b, i) => { if (has[1][i] && houseOf[1][i]! < 0) { houseOf[1][i] = buildings.length; buildings.push(b); } });
const shopOf = B.map((f) => new Int32Array(f.shops.length).fill(-1)) as [Int32Array, Int32Array], shops: BuildingsFile['shops'] = []; B.forEach((f, h) => f.shops.forEach((s, i) => { const b = houseOf[h]![s.b]!; if (b >= 0) { shopOf[h]![i] = shops.length; shops.push({ ...s, b }); } }));
const city: BuildingsFile = { ...bs, buildings, shops, first: bs.buildings.length }; console.log(`houses: ${buildings.length} (${doubled} of the northern ones are known to downtown as others, ${more} are known to the farther half only), ${shops.length} shops`); await put('buildings.json', city);

const [gs, gn] = await both<SignsFile>('signs.json'), G = [gs, gn] as const, pages = [...gs.pages]; const pageOf = G.map((g) => g.pages.map((p) => { const k = pages.indexOf(p); return k >= 0 ? k : pages.push(p) - 1; }));
const rects: number[] = [], first: number[] = [], signs: SignsFile['signs'] = [], numbers: number[] = [], parts: number[][] = [], ranks: number[] = new Array<number>(shops.length).fill(1);
/** Which numbers of a piece name a picture, by its kind; -1 = none. */
const PICTURES: Record<number, readonly number[]> = { [Part.Box]: [2], [Part.Cut]: [2], [Part.Blade]: [2], [Part.Vinyl]: [2], [Part.Awning]: [8, 9, 11], [Part.Canopy]: [9], [Part.Marquee]: [7, 8] };
G.forEach((g, h) => {
  first[h] = rects.length / 5; const r = g.rects ?? []; for (let i = 0; i < r.length; i += 5) rects.push(pageOf[h]![r[i]!]!, r[i + 1]!, r[i + 2]!, r[i + 3]!, r[i + 4]!);
  for (const s of g.signs) { const k = shopOf[h]![s.shop]!; if (k >= 0) signs.push({ ...s, shop: k, page: pageOf[h]![s.page]! }); }
  const n = g.numbers ?? []; for (let i = 0; i < n.length; i += 4) { const k = shopOf[h]![n[i]!]!; if (k >= 0) numbers.push(k, n[i + 1]! + first[h]!, n[i + 2]!, n[i + 3]!); }
  for (const p of g.parts ?? []) { const k = shopOf[h]![p[1]!]!; if (k < 0) continue; const q = p.slice(); q[1] = k; for (const i of PICTURES[p[0]!] ?? []) if (q[i] !== undefined && q[i]! >= 0) q[i]! += first[h]!; parts.push(q); }
  (g.ranks ?? []).forEach((v, i) => { const k = shopOf[h]![i] ?? -1; if (k >= 0) ranks[k] = v; });
});
const shared = (k: 'road' | 'extras'): SignsFile['road'] => Object.fromEntries([1, 0].flatMap((h) => Object.entries(G[h]![k] ?? {}).map(([id, r]) => [id, { ...r, page: pageOf[h]![r.page]! }])));
await put('signs.json', { ...gs, pages, signs, road: shared('road'), extras: shared('extras'), rects, numbers, parts, ranks, detail: gs.detail, stamp: shopStamp(city) } satisfies SignsFile);

// ---------------------------------------------------------------------------------------------------------- what hangs and stands along the streets
const [rs, rn] = await both<RoadSignsFile>('roadsigns.json'), art = [...rs.art], artOf = rn.art.map((a) => { const k = art.indexOf(a); return k >= 0 ? k : art.push(a) - 1; });
const named = (h: number, v: number): number => (h && v >= 0 ? artOf[v]! : v), R = [rs, rn] as const;
await put('roadsigns.json', {
  ...rs, art, lamps: R.flatMap((r, h) => r.lamps.map((i) => lampOf[h]![i]!).filter((i) => i >= 0)),
  names: R.flatMap((r, h) => r.names.filter((q) => mine(h, q[3])).map((q) => { const o = q.slice() as typeof q; o[8] = named(h, q[8]); o[9] = named(h, q[9]); return o; })),
  plates: R.flatMap((r, h) => (r.plates ?? []).filter((q) => mine(h, q[2])).map((q) => { const o = q.slice() as typeof q; o[5] = named(h, q[5] as number); return o; })),
  transit: R.flatMap((r, h) => (r.transit ?? []).filter((q) => mine(h, q[3])).map((q) => { const o = q.slice() as typeof q; o[5] = named(h, q[5] as number); return o; })),
} satisfies RoadSignsFile);

const [ps, pn] = await both<ParkingFile>('parking.json');
await put('parking.json', { ...ps, stalls: pick(ps.stalls, pn.stalls, (q) => q[1]), marks: [ps, pn].flatMap((p, h) => p.marks.flatMap((m) => marks(h, m))), things: pick(ps.things, pn.things, (q) => q[2]), garages: pick(ps.garages, pn.garages, (g) => middle(g.ring)) } satisfies ParkingFile);

/** Lists of things by name, each thing with its z at `at`. */
const byName = (a: Record<string, number[][]>, b: Record<string, number[][]>, at = 2): Record<string, number[][]> => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, pick(a[k], b[k], (q) => q[at]!)]));
const [ts, tn] = await both<PatiosFile>('patios.json');
await put('patios.json', { ...ts, things: byName(ts.things, tn.things), open: byName(ts.open, tn.open), shut: byName(ts.shut, tn.shut), festoons: pick(ts.festoons, tn.festoons, (q) => q[2]!), seats: pick(ts.seats, tn.seats, (q) => q.z), servers: pick(ts.servers, tn.servers, (q) => q[1]!), solid: pick(ts.solid, tn.solid, (q) => middle(q)), decks: pick(ts.decks, tn.decks, (q) => q[1]), places: pick(ts.places, tn.places, (q) => q.z) } satisfies PatiosFile);

const [es, en] = await both<ExtrasFile>('extras.json'), E = [es, en] as const, wooden: ExtrasFile['wooden'] = [], poles: ExtrasFile['poles'] = [], poleOf = E.map((e) => new Int32Array(e.wooden.length + e.poles.length).fill(-1));
E.forEach((e, h) => e.wooden.forEach(([l, v], i) => { const k = lampOf[h]![l]!; if (k >= 0) { poleOf[h]![i] = wooden.length; wooden.push([k, v]); } })); E.forEach((e, h) => e.poles.forEach((q, i) => { if (mine(h, q[1])) { poleOf[h]![e.wooden.length + i] = wooden.length + poles.length; poles.push(q); } }));
/** At the seam a wall may have been that of a house which is there from the other half: what hung on it goes. */ const corners = buildings.flatMap((b) => b.outer.flatMap((x, i) => (i & 1 || Math.abs(b.outer[i + 1]! - Z) > 80 ? [] : [[x, b.outer[i + 1]!] as const]))), stands = ([x, z]: readonly number[]): boolean => Math.abs(z! - Z) > 60 || corners.some(([u, v]) => Math.hypot(u - x!, v - z!) < 0.3);
const walls: ExtrasFile['walls'] = [], coats: number[] = [], prints: number[][] = []; E.forEach((e, h) => {
  const w = e.walls.map((q) => (mine(h, q[1]) && stands(q) ? walls.push(q) - 1 : -1)), c0 = coats.length; coats.push(...e.coats); for (const q of e.prints) { if (w[q[1]!]! < 0) continue; const o = q.slice(); o[1] = w[q[1]!]!; if (o[7]) o[7] += c0; prints.push(o); }
});
// (a wire across the seam comes in two pieces: each keeps the end that it has, and at the seam it hangs on the other)
const wires = E.flatMap((e, h) => e.wires.flatMap((w) => { const p = w.slice(3), l = piecesOf(p, h, 3, 2), same = (q: number[], at: number, to: number): boolean => [0, 1, 2].every((k) => q[at + k] === p[to + k]); return l.map((q) => [w[0]!, same(q, 0, 0) ? w[1]! : END.Wire, same(q, q.length - 3, p.length - 3) ? w[2]! : END.Wire, ...q.map((v) => Math.round(v * 1000) / 1000)]); }));
await put('extras.json', {
  ...es, lamps: lampsKey(lamps), wooden, poles, wires, low: [...(es.low ?? []), ...(en.low ?? [])], lines: E.flatMap((e, h) => e.lines.map(([a, b, w]): [number, number, number] => [poleOf[h]![a]!, poleOf[h]![b]!, w]).filter(([a, b]) => a >= 0 && b >= 0)),
  drops: E.flatMap((e, h) => e.drops.flatMap((d) => { const k = poleOf[h]![d[0]!]!; return k < 0 ? [] : [[k, ...d.slice(1)]]; })), things: byName(es.things, en.things), winter: byName(es.winter, en.winter), walls, floors: pick(es.floors, en.floors, (q) => q[1]!), coats, prints,
  papers: pick(es.papers, en.papers, (q) => q[4]!), vents: pick(es.vents, en.vents, (q) => q[2]), litTrees: pick(es.litTrees, en.litTrees, (q) => q[1]), flakes: pick(es.flakes, en.flakes, (q) => q[2]), festoons: pick(es.festoons, en.festoons, (q) => q[2]!),
} satisfies ExtrasFile);

const [hs, hn] = await both<HomesFile>('homes.json');
await put('homes.json', { ...hs, models: byName(hs.models, hn.models), props: byName(hs.props, hn.props), fences: pick(hs.fences, hn.fences, (q) => (q[3]! + q[5]!) / 2), parts: pick(hs.parts, hn.parts, (q) => q[3]!), beds: pick(hs.beds, hn.beds, (q) => q[3]!), hedges: pick(hs.hedges, hn.hedges, (q) => (q[3]! + q[5]!) / 2), plants: pick(hs.plants, hn.plants, (q) => q[3]), yards: pick(hs.yards, hn.yards, (q) => middle(q)) } satisfies HomesFile);

// ---------------------------------------------------------------------------------------------------------- the skyline, and what only downtown has
interface Horizon { blocks: { outer: number[] }[] } const [zs, zn] = await both<Horizon>('horizon.json'), C = SHEETS.city, outside = (b: { outer: number[] }): boolean => { const [x0, z0, x1, z1] = box(b.outer), x = (x0 + x1) / 2, z = (z0 + z1) / 2; return x < C.minX || x > C.maxX || z < C.minZ - C.north || z > C.maxZ; };
const far = zs.blocks.filter(outside), spots = new Set<string>(); for (const b of far) { const [x0, z0, x1, z1] = box(b.outer); for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) spots.add(`${Math.round((x0 + x1) / 8) + i},${Math.round((z0 + z1) / 8) + j}`); }
await put('horizon.json', { ...zs, blocks: [...far, ...zn.blocks.filter((b) => { const [x0, z0, x1, z1] = box(b.outer); return outside(b) && !spots.has(`${Math.round((x0 + x1) / 8)},${Math.round((z0 + z1) / 8)}`); })] });
for (const f of ['metro.json', 'art.json', 'murals.json', 'market-art.json']) await Bun.write(join(OUT, f), Bun.file(join(DATA, f)));
for (const [k, f] of ['yards.bin', 'yards-1.bin', 'north/yards.bin', 'north/yards-1.bin'].entries()) await Bun.write(join(OUT, k ? `yards-${k}.bin` : 'yards.bin'), Bun.file(join(DATA, f)));
