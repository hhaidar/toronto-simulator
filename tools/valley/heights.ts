/**
 * Heights of the roads in the valley, in metres above the streets of the table land (nearly always below them). A road follows the measured ground, on its bridges the straight line from one end to the other;
 * where two of them cross, or a street crosses, there is room for a truck; a ramp lies level with the road it leaves as long as they share the pavement. All of that is one system of springs that is solved at once.
 */
import { LAKE_Y } from '../../src/shared/geo-ref.ts';
import { LOW_FREE } from '../../src/shared/valley.ts';
import { riseAt } from '../../src/shared/rise.ts';
import type { Network } from '../data/streets-graph.ts';
import { lineLen, pointAt, project, type Line } from '../data/streets-geom.ts';
import { wayLine, type Osm } from '../data/streets-osm.ts';
import { groundAt } from './ground.ts';
import { beside, isMain, type Edge } from './align.ts';
import type { Station } from './river.ts';

const SHORE = 76.6, STEP = 6, /** the steepest that a road may be: the parkway, everything else */ STEEP = 0.05, RAMP = 0.075;
/** Where a road of the valley and another cross without meeting. `under`: the first passes below. `street`: the other one is a street of the table land. */
export interface Crossing { e: Edge; s: number; g: Edge; t: number; under: boolean; street: boolean; x: number; z: number; sin: number }
/** One bridge of a road: from, to (metres along the edge). */
export type Span = readonly [number, number];

export function crossings(net: Network, osm: Osm): Crossing[] {
  const out: Crossing[] = [], layer = (e: Edge, x: number, z: number): number => { let best = 0, d = Infinity; for (const id of e.ways) { const w = osm.way.get(id); if (!w) continue; const t = w.tags, l = Number(t.layer) || (t.bridge && t.bridge !== 'no' ? 1 : t.tunnel && t.tunnel !== 'no' ? -1 : 0), c = wayDist(osm, w, x, z); if (c < d - 0.5) { d = c; best = l; } } return best; };
  for (const [i, e] of net.edges.entries()) if (e.elevated) for (const [k, g] of net.edges.entries()) {
    if (g === e || (g.elevated && k < i) || g.cls === 'pedestrian') continue;
    let run = 0; for (let a = 2; a < e.pts.length; a += 2) { const x1 = e.pts[a - 2]!, z1 = e.pts[a - 1]!, x2 = e.pts[a]!, z2 = e.pts[a + 1]!, l1 = Math.hypot(x2 - x1, z2 - z1); let far = 0; for (let b = 2; b < g.pts.length; b += 2) { const x3 = g.pts[b - 2]!, z3 = g.pts[b - 1]!, x4 = g.pts[b]!, z4 = g.pts[b + 1]!, l2 = Math.hypot(x4 - x3, z4 - z3), d = (x2 - x1) * (z4 - z3) - (z2 - z1) * (x4 - x3);
      if (Math.abs(d) > 1e-9) { const t = ((x3 - x1) * (z4 - z3) - (z3 - z1) * (x4 - x3)) / d, u = ((x3 - x1) * (z2 - z1) - (z3 - z1) * (x2 - x1)) / d; if (t >= 0 && t < 1 && u >= 0 && u < 1) { const x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t, s = run + l1 * t, w = far + l2 * u, near = [e.a, e.b].some((n) => (n === g.a && w < 40) || (n === g.b && lineLen(g.pts) - w < 40)); if (!near) { const p = layer(e, x, z), q = layer(g, x, z); out.push({ e, s, g, t: w, under: p === q ? !g.elevated : p < q, street: !g.elevated, x, z, sin: Math.abs(d) / (l1 * l2 || 1) }); } } } far += l2; } run += l1; }
  }
  return out;
}
const wayDist = (osm: Osm, w: Osm['ways'][number], x: number, z: number): number => { const l = wayLine(osm, w); return l.length < 4 ? Infinity : project(l, x, z).d; };

/** Metres at that end of a low road that belong to the crossing it ends at: until it has left the pavement of every street there. */
export function landing(net: Network, e: Edge, end: 0 | 1, L: number): number {
  const ni = end ? e.b : e.a, n = net.nodes[ni]!; if (!n.ground) return 0; const key = `${end} ${L.toFixed(2)}`, had = LANDED.get(e)?.get(key); if (had !== undefined) return had;
  const wide = Math.max(0, ...n.edges.map((k) => net.edges[k]!).filter((g) => !g.elevated).map((g) => g.width / 2)); let to = Math.max(wide + 1.5, (e.foot?.[end] ?? 0) + 1.5, 5);
  const p0 = pointAt(e.pts, end ? L : 0), by = net.edges.filter((g) => { if (g.elevated || g.cls === 'pedestrian') return false; for (let i = 0; i < g.pts.length; i += 2) if (Math.hypot(g.pts[i]! - p0.x, g.pts[i + 1]! - p0.z) < 90) return true; return project(g.pts, p0.x, p0.z).d < 90; });
  for (let s = 2; s < Math.min(75, L * 0.6); s += 2) { const p = pointAt(e.pts, end ? L - s : s); if (by.some((g) => project(g.pts, p.x, p.z).d < (g.width + e.width) / 2 + 0.2)) to = Math.max(to, s + 2); else if (s > to) break; }
  const v = Math.min(L * (to > 30 ? 0.5 : 0.35), to), m = LANDED.get(e) ?? new Map<string, number>(); m.set(key, v); LANDED.set(e, m); return v;
}
const LANDED = new Map<Edge, Map<string, number>>();
export function heights(net: Network, osm: Osm, water: readonly Station[][] = []): { spans: Map<Edge, Span[]>; cross: Crossing[]; off: number; steep: number } {
  const { nodes, edges } = net, low = edges.filter((e) => e.elevated), cross = crossings(net, osm), spans = new Map<Edge, Span[]>();
  // where the map has bridges
  for (const e of low) { const l: [number, number][] = [], L = lineLen(e.pts); for (const id of e.ways) { const w = osm.way.get(id); if (!w?.tags.bridge || w.tags.bridge === 'no') continue; const at = [w.refs[0]!, w.refs.at(-1)!].map((r) => { const n = osm.pos.get(r)!; return Math.max(0, Math.min(L, beside(e.pts, n[0], n[1]).s)); }).sort((a, b) => a - b); if (at[1]! - at[0]! > 4) l.push([at[0]!, at[1]!]); } spans.set(e, l.sort((a, b) => a[0] - b[0]).reduce<[number, number][]>((o, s) => { const p = o.at(-1); if (p && s[0] < p[1] + 3) p[1] = Math.max(p[1], s[1]); else o.push(s); return o; }, [])); }
  // unknown heights: one per node, then those between
  const N0 = nodes.length, first = new Map<Edge, number>(), count = new Map<Edge, number>(), len = new Map(low.map((e) => [e, lineLen(e.pts)])); let N = N0; for (const e of low) { const n = Math.max(2, Math.round(len.get(e)! / STEP)); first.set(e, N); count.set(e, n); N += n - 1; }
  const id = (e: Edge, i: number): number => (i <= 0 ? e.a : i >= count.get(e)! ? e.b : first.get(e)! + i - 1), y = new Float64Array(N), want = new Float64Array(N), hold = new Float64Array(N);
  type Term = readonly [idx: readonly number[], k: readonly number[], w: number, r: number]; const terms: Term[] = [], at = (e: Edge, s: number): [readonly number[], readonly number[]] => { const u = Math.max(0, Math.min(count.get(e)! - 1e-6, (s / len.get(e)!) * count.get(e)!)), i = Math.floor(u), t = u - i; return [[id(e, i), id(e, i + 1)], [1 - t, t]]; };
  const lie = (x: number, z: number): number => { const h = groundAt(x, z); return Number.isNaN(h) ? 0 : (h - SHORE - riseAt(x, z)) * LOW_FREE(x, z); };
  for (const e of low) { const n = count.get(e)!, L = len.get(e)!, ds = L / n, own = spans.get(e)!; for (let i = 0; i <= n; i++) { const s = i * ds, p = pointAt(e.pts, s), k = id(e, i), free = own.some(([a, b]) => s > a - 4 && s < b + 4); const g = lie(p.x, p.z); if (!hold[k]) want[k] = g; if (!free) { hold[k] = Math.max(hold[k]!, 1); want[k] = g; } if (i > 0 && i < n) { const w = 50 * Math.min(3, (STEP / ds) ** 3); terms.push([[id(e, i - 1), k, id(e, i + 1)], [1, -2, 1], w, 0]); } } }
  // where a ramp meets a street it is part of the crossing already, level and paved like that
  for (const e of low) for (const end of [0, 1] as const) { const f = landing(net, e, end, len.get(e)!), n = count.get(e)!, L = len.get(e)!; for (let i = 0; f && i <= n && (L * i) / n < f + 0.5; i++) { const k = id(e, end ? n - i : i); hold[k] = 1e4; want[k] = 0; } }
  for (const [i, n] of nodes.entries()) if (n.ground) { hold[i] = 1e4; want[i] = 0; } else { // smoothly on over a node
    const l = n.edges.map((k) => edges[k]!).filter((e) => e.elevated); for (const e of l) if (e.b === i) for (const g of l) if (g.a === i && g !== e) { const de = len.get(e)! / count.get(e)!, dg = len.get(g)! / count.get(g)!; terms.push([[id(e, count.get(e)! - 1), i, id(g, 1)], [1 / de, -1 / de - 1 / dg, 1 / dg], 50 * 36, 0]); } }
  // where low roads meet at a corner (not where one merges into the other) all of them lie level for a few metres
  for (const [i, n] of nodes.entries()) { if (n.ground) continue; const l = n.edges.map((k) => edges[k]!).filter((e) => e.elevated && e.cls !== 'motorway'); if (l.length < 3) continue; const away = l.map((e) => { const L = len.get(e)!, end = e.b === i, a = pointAt(e.pts, end ? L : 0), b = pointAt(e.pts, end ? Math.max(0, L - 25) : Math.min(L, 25)), d = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / d, (b.z - a.z) / d] as const; });
    if (!away.some((p, a) => away.every((q, b) => a === b || Math.abs(p[0] * q[0] + p[1] * q[1]) < 0.85))) continue; const wide = Math.max(...l.map((e) => e.width)) / 2 + 5; for (const e of l) { const c = count.get(e)!, ds = len.get(e)! / c; for (let k = 1; k < c && k * ds < wide + ds; k++) terms.push([[id(e, e.b === i ? c - k : k), i], [1, -1], 400, 0]); } }
  // roads that share the pavement lie level: a ramp with the road it leaves, the two directions of the parkway with each other
  const heads = (e: Edge, g: Edge): number => { const a = pointAt(e.pts, len.get(e)! / 2), b = beside(g.pts, a.x, a.z); return a.dx * b.dx + a.dz * b.dz; };
  /** Two ramps side by side on one pavement, though they meet nowhere. */
  const level = new Map<Edge, Edge[]>(), doubled = (e: Edge, g: Edge): boolean => { const L = len.get(e)!; let n = 0; for (let s = 3; s < L - 3; s += 3) { const p = pointAt(e.pts, s), c = beside(g.pts, p.x, p.z); if (c.s > 1 && c.s < len.get(g)! - 1 && Math.abs(c.o) < (e.width + g.width) / 2 - 0.3 && Math.abs(p.dx * c.dx + p.dz * c.dz) > 0.94) n++; } return n > 3 && !cross.some((q) => (q.e === e && q.g === g) || (q.e === g && q.g === e)); };
  for (const e of low) for (const g of low) { if (g === e) continue; const joint = [e.a, e.b].some((n) => n === g.a || n === g.b), beside2 = !joint && !(isMain(e) && isMain(g)) && (e.width < g.width || (e.width === g.width && low.indexOf(e) > low.indexOf(g))) && doubled(e, g), pair = !joint && isMain(e) && isMain(g) && heads(e, g) < 0; if (beside2) level.set(e, [...(level.get(e) ?? []), g]); if (!(joint && e.width <= g.width) && !pair && !beside2) continue; if (joint && isMain(e) && isMain(g)) continue;
    const n = count.get(e)!, L = len.get(e)!, room = (e.width + g.width) / 2 + (pair ? 3 : 0.8); for (let i = 1; i < n; i++) { const s = (L * i) / n, p = pointAt(e.pts, s), c = beside(g.pts, p.x, p.z); if (Math.abs(c.o) > room || c.s < 0 || c.s > len.get(g)!) continue; if (cross.some((q) => ((q.e === e && q.g === g) || (q.e === g && q.g === e)))) continue; const [ix, k] = at(g, c.s); terms.push([[id(e, i), ...ix], [1, -k[0]!, -k[1]!], pair ? 1.5 : 60, 0]); } }
  // room below bridges
  interface Limit { idx: number[]; k: number[]; r: number; on: boolean; w: number } const limits: Limit[] = [];
  for (const c of cross) { const reach = Math.min(40, (c.g.width / 2 + 3) / Math.max(0.35, c.sin)), n = count.get(c.e)!, L = len.get(c.e)!, room = c.street ? (c.under ? 6.1 : 6.3) : 6.3;
    for (let i = 0; i <= n; i++) { const s = (L * i) / n; if (Math.abs(s - c.s) > reach + L / n) continue; const k = id(c.e, i); if (c.street) limits.push(c.under ? { idx: [k], k: [1], r: -room, on: false, w: 3000 } : { idx: [k], k: [-1], r: -room, on: false, w: 3000 }); else { const p = pointAt(c.e.pts, s), q = beside(c.g.pts, p.x, p.z), [ix, m] = at(c.g, Math.max(0, Math.min(len.get(c.g)!, Math.abs(q.s - c.t) < reach * 2 ? q.s : c.t))), f = c.under ? 1 : -1; limits.push({ idx: [k, ...ix], k: [f, -f * m[0]!, -f * m[1]!], r: -room, on: false, w: 3000 }); } } }
  // beside the river a road lies above the water, and over it as high as a bridge needs
  const reach = 20, pools = new Map<string, [Station, Station][]>(), DRY = 1.2, OVER = 3.4, ABOVE = 0.75, CELL = 80; for (const r of water) for (let i = 1; i < r.length; i++) { const a = r[i - 1]!, b = r[i]!, w = Math.max(a[3], a[4], b[3], b[4]) + reach; for (let x = Math.floor((Math.min(a[0], b[0]) - w) / CELL); x <= (Math.max(a[0], b[0]) + w) / CELL; x++) for (let z = Math.floor((Math.min(a[1], b[1]) - w) / CELL); z <= (Math.max(a[1], b[1]) + w) / CELL; z++) { const k = `${x},${z}`; (pools.get(k) ?? pools.set(k, []).get(k)!).push([a, b]); } }
  for (const e of low) { const n = count.get(e)!, L = len.get(e)!; for (let i = 0; i <= n; i++) { const p = pointAt(e.pts, (L * i) / n); let least = LAKE_Y + ABOVE - riseAt(p.x, p.z); /* (no road lies lower than the lake) */ for (const [a, b] of pools.get(`${Math.floor(p.x / CELL)},${Math.floor(p.z / CELL)}`) ?? []) { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1))), ox = p.x - a[0] - dx * t, oz = p.z - a[1] - dz * t, left = ox * dz - oz * dx > 0, d = Math.hypot(ox, oz) - (left ? a[3] + (b[3] - a[3]) * t : a[4] + (b[4] - a[4]) * t) - e.width / 2; if (d < reach) least = Math.max(least, a[2] + (b[2] - a[2]) * t + (d < 0 ? OVER : DRY)); } if (least > -Infinity && hold[id(e, i)]! < 1e3) limits.push({ idx: [id(e, i)], k: [-1], r: -least, on: false, w: 3000 }); } }
  for (const e of low) { const n = count.get(e)!, most = (isMain(e) ? STEEP : RAMP) * (len.get(e)! / n); for (let i = 0; i < n; i++) for (const f of [1, -1]) limits.push({ idx: [id(e, i + 1), id(e, i)], k: [f, -f], r: most, on: false, w: 4000 }); }
  y.set(want);
  const val = (l: { idx: readonly number[]; k: readonly number[] }): number => { let v = 0; for (let i = 0; i < l.idx.length; i++) v += y[l.idx[i]!]! * l.k[i]!; return v; };
  for (let round = 0; round < 26; round++) { // conjugate gradients, with those limits as springs that are in the way
    let changed = 0; for (const l of limits) { const on = val(l) > l.r - (l.on ? 0.02 : 0); if (on !== l.on) changed++; l.on = on; } if (round && !changed) break;
    const act = limits.filter((l) => l.on), apply = (v: Float64Array, o: Float64Array): void => { for (let i = 0; i < N; i++) o[i] = (hold[i]! || 1e-4) * v[i]!; for (const [ix, k, w] of terms) { let s = 0; for (let i = 0; i < ix.length; i++) s += v[ix[i]!]! * k[i]!; s *= w; for (let i = 0; i < ix.length; i++) o[ix[i]!]! += s * k[i]!; } for (const l of act) { let s = 0; for (let i = 0; i < l.idx.length; i++) s += v[l.idx[i]!]! * l.k[i]!; s *= l.w; for (let i = 0; i < l.idx.length; i++) o[l.idx[i]!]! += s * l.k[i]!; } };
    const b = new Float64Array(N); for (let i = 0; i < N; i++) b[i] = (hold[i]! || 1e-4) * want[i]!; for (const l of act) for (let i = 0; i < l.idx.length; i++) b[l.idx[i]!]! += l.w * l.r * l.k[i]!;
    const D = new Float64Array(N).map((_, i) => hold[i]! || 1e-4); for (const [ix, k, w] of terms) for (let i = 0; i < ix.length; i++) D[ix[i]!]! += w * k[i]! ** 2; for (const l of act) for (let i = 0; i < l.idx.length; i++) D[l.idx[i]!]! += l.w * l.k[i]! ** 2;
    const r = new Float64Array(N), q = new Float64Array(N); apply(y, q); for (let i = 0; i < N; i++) r[i] = b[i]! - q[i]!; const p = r.map((v, i) => v / D[i]!); let rz = r.reduce((s, v, i) => s + (v * v) / D[i]!, 0);
    for (let it = 0; it < 4000 && rz > 1e-6; it++) { apply(p, q); let pq = 0; for (let i = 0; i < N; i++) pq += p[i]! * q[i]!; const a = rz / pq; let n = 0; for (let i = 0; i < N; i++) { y[i]! += a * p[i]!; r[i]! -= a * q[i]!; n += (r[i]! * r[i]!) / D[i]!; } const f = n / rz; rz = n; for (let i = 0; i < N; i++) p[i] = r[i]! / D[i]! + f * p[i]!; }
  }
  // points and heights for the file; a road on pavement that it shares lies a few centimetres lower than the wider one, so that only one of them is seen
  const along = (g: Edge, s: number): number => { let run = 0; for (let i = 1; i < g.elev!.length; i++) { const l = Math.hypot(g.pts[i * 2]! - g.pts[i * 2 - 2]!, g.pts[i * 2 + 1]! - g.pts[i * 2 - 1]!); if (s <= run + l || i === g.elev!.length - 1) return g.elev![i - 1]! + (g.elev![i]! - g.elev![i - 1]!) * Math.min(1, (s - run) / (l || 1)); run += l; } return NaN; };
  let off = 0, seen = 0, steep = 0; const lowOf = new Map<Edge, number>(low.map((e, i) => [e, i]));
  for (const e of low.slice().sort((a, b) => b.width - a.width || lowOf.get(a)! - lowOf.get(b)!)) { // (the wider first)
    const n = count.get(e)!, L = len.get(e)!, h = Array.from({ length: n + 1 }, (_, i) => y[id(e, i)]!); for (let i = 0; i < n; i++) steep = Math.max(steep, Math.abs(h[i + 1]! - h[i]!) / (L / n)); for (let i = 0; i <= n; i++) if (hold[id(e, i)] === 1) { off += Math.abs(h[i]! - want[id(e, i)]!); seen++; }
    const cuts = new Set<number>(); let run = 0; for (let i = 0; i < e.pts.length; i += 2) { if (i) run += Math.hypot(e.pts[i]! - e.pts[i - 2]!, e.pts[i + 1]! - e.pts[i - 1]!); cuts.add(run); } for (let i = 0; i <= n; i++) cuts.add((L * i) / n); const fa = landing(net, e, 0, L), fb = L - landing(net, e, 1, L); cuts.add(fa); cuts.add(fb); const s = [...cuts].sort((a, b) => a - b).filter((v, i, a) => i === 0 || i === a.length - 1 || (v - a[i - 1]! > 1.2 && L - v > 1.2)); if (s.length > 2 && s[1]! < 0.01) s.splice(1, 1);
    const rivals = low.filter((g) => g !== e && (level.get(e)?.includes(g) || [e.a, e.b].some((k) => k === g.a || k === g.b) && (g.width > e.width || (g.width === e.width && lowOf.get(g)! < lowOf.get(e)!))));
    // beside a wider road that it joins or leaves it is as high as that one; how much that changes wears off along the next 45 m
    const own = (v: number): number => { const u = Math.min(n - 1e-6, (v / L) * n), i = Math.floor(u); return h[i]! + (h[i + 1]! - h[i]!) * (u - i); }, M = Math.max(2, Math.ceil(L / 2)), lean = Array.from({ length: M + 1 }, (_, i): number => { const v = (L * i) / M, p = pointAt(e.pts, v); for (const g of rivals) { const c = beside(g.pts, p.x, p.z); if (c.s < 0.5 || c.s > len.get(g)! - 0.5 || Math.abs(c.o) > (e.width + g.width) / 2 + 0.8) continue; const k = g.elev ? along(g, c.s) : NaN, d = k - own(v); if (Math.abs(d) < 1.5) return d; } return NaN; });
    const near = (v: number): number => { const at = Math.round((v / L) * M); if (!Number.isNaN(lean[at]!)) return lean[at]!; let sum = 0, all = 0; for (const s of [-1, 1]) for (let k = 1; k * (L / M) < 45; k++) { const d = lean[at + s * k]; if (d === undefined) break; if (Number.isNaN(d)) continue; const t = 1 - (k * (L / M)) / 45, w = t * t * (3 - 2 * t); if (w > all) all = w; sum = Math.abs(d * w) > Math.abs(sum) ? d * w : sum; break; } return sum; };
    const pts: Line = [], el: number[] = []; for (const v of s) { const p = pointAt(e.pts, v), u = Math.min(n - 1e-6, (v / L) * n), i = Math.floor(u); let q = h[i]! + (h[i + 1]! - h[i]!) * (u - i) + near(v) * Math.min(1, v / 6, (L - v) / 6); for (const g of rivals) { const c = beside(g.pts, p.x, p.z); if (c.s < 0.5 || c.s > len.get(g)! - 0.5) continue; const over = (e.width + g.width) / 2 - Math.abs(c.o); if (over > 0) { q -= 0.05 * Math.min(1, over); break; } } pts.push(p.x, p.z); el.push(v <= fa + 0.6 && fa > 0 || v >= fb - 0.6 && fb < L ? 0 : q); }
    // from the level end of a ramp it goes on without a step: what is missing there wears off along the next metres
    const EASE = Math.min(28, (fb - fa) / 2); if (fa > 0) { const r = own(fa); s.forEach((v, i) => { if (v > fa + 0.6 && v < fa + EASE) el[i]! -= r * (1 - (v - fa) / EASE) ** 2; }); } if (fb < L) { const r = own(fb); s.forEach((v, i) => { if (v < fb - 0.6 && v > fb - EASE) el[i]! -= r * (1 - (fb - v) / EASE) ** 2; }); }
    e.pts = pts; e.elev = el.map((v) => (Math.abs(v) < 0.004 ? 0 : v)); 
  }
  return { spans, cross, off: off / Math.max(1, seen), steep };
}
