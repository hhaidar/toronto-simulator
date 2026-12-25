/**
 * Lays the expressway out the way it was built. The map draws it as loose lines that wander by metres, and its ramps begin in the middle of the road. The
 * City has measured its columns and the edges of its roadway: the columns stand below the middle of the median, so a smooth line through them gives both
 * carriageways, lane beside lane from the barrier outwards; ramps begin and end in the lane they lead out of or into and keep to the middle of what was
 * surveyed. With that the cars, the paint, the barrier and the edge of the deck agree, and it holds for any part of the road that the map may reach.
 */
import { layoutOf } from '../../src/sim/lanes.ts';
import type { Network, Survey } from './streets-graph.ts';
import { Field, lineLen, pointAt, project, resample, reverse, simplifyLine, type Line } from './streets-geom.ts';

/** A column of the elevated roads in the City's records. Those of the main road are numbered from west to east ("436-108"), the ramps have letters ("Ab7"). */
export interface Bent { id: string; x: number; z: number }
/** Width of a lane, and from the middle of the barrier to the first lane. The carriageways measure 12 m with three lanes and 15.4 m with four. */
export const LANE_W = 3.55, MEDIAN = 0.9;
type Edge = Network['edges'][number];

/**
 * Smooth line through the middle of the median, from west to east. Beyond the last column, where the road lies on its embankment, `beyond` says where its
 * middle is (points from west to east). Null where the City has no columns.
 */
export function medianOf(bents: readonly Bent[], beyond: Line = []): Line | null {
  let p = bents.flatMap((b) => { const m = /^436-(\d+)$/.exec(b.id); return m ? [{ n: Number(m[1]), x: b.x, z: b.z }] : []; }).sort((a, b) => a.n - b.n).map(({ x, z }) => ({ x, z })); if (p.length < 4) return null;
  const more: typeof p = []; for (let i = 0; i < beyond.length; i += 2) more.push({ x: beyond[i]!, z: beyond[i + 1]! }); p = [...more.filter((q) => q.x < p[0]!.x - 30), ...p, ...more.filter((q) => q.x > p.at(-1)!.x + 30)];
  const n = p.length, at = (i: number) => (i < 0 ? { x: p[0]!.x * 2 - p[-i]!.x, z: p[0]!.z * 2 - p[-i]!.z } : i >= n ? { x: p[n - 1]!.x * 2 - p[2 * n - 2 - i]!.x, z: p[n - 1]!.z * 2 - p[2 * n - 2 - i]!.z } : p[i]!), out: Line = [];
  // a cubic B-spline: it rounds off the few decimetres by which single records are out of line
  for (let i = 0; i + 1 < n; i++) for (let k = 0; k < 4; k++) { const t = k / 4, w = [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6], q = [at(i - 1), at(i), at(i + 1), at(i + 2)]; out.push(w.reduce((s, v, j) => s + v * q[j]!.x, 0), w.reduce((s, v, j) => s + v * q[j]!.z, 0)); }
  out.push(p[n - 1]!.x, p[n - 1]!.z); const L = lineLen(out), a = pointAt(out, 0), b = pointAt(out, L); return [a.x - a.dx * 300, a.z - a.dz * 300, ...out, b.x + b.dx * 300, b.z + b.dz * 300];
}

const STEP = 4;
/** Which ends of a ramp leave the expressway or run into it: there it has the edge of the common roadway on its right-hand side and other lanes on its left. */
type Joint = readonly [boolean, boolean];
/**
 * A ramp in the middle of the roadway that was surveyed for it (`parts`: one outline each, `all` with the expressway beside it). Where the outline is as wide as
 * the ramp, in its middle; where another road lies in the same outline, half its own width from the edge. Where nothing can be seen the step of the neighbours holds.
 */
function centred(p: Line, parts: readonly Field[], deck: Field, wide: number, joint: Joint): Line {
  const L = lineLen(p), n = Math.max(2, Math.round(L / STEP)), pt = Array.from({ length: n + 1 }, (_, i) => pointAt(p, (L * i) / n)), mine = parts.filter((f) => pt.filter((q) => f.inside(q.x, q.z)).length > Math.min(12, n * 0.4)), inside = (x: number, z: number): boolean => mine.some((f) => f.inside(x, z)) || deck.inside(x, z);
  const seen = pt.map((q) => { if (!inside(q.x, q.z)) return null; const reach = (d: number): number => { for (let o = 0.25; o < wide * 3; o += 0.25) if (!inside(q.x - q.dz * o * d, q.z + q.dx * o * d)) return o - 0.125; return Infinity; }; return [reach(-1), reach(1)] as const; });
  const lone = seen.flatMap((s) => (s && s[0] + s[1] > 4.6 && s[0] + s[1] < wide * 1.45 ? [s[0] + s[1]] : [])).sort((a, b) => a - b), half = Math.min(wide, lone.length > 4 ? lone[lone.length >> 1]! : wide) / 2;
  const know = seen.map((s, i) => {
    if (!s) return null; const [l, r] = s, w = l + r; if (w < 4.6) return null; if (w < half * 2 + 1.6) return (r - l) / 2; // (a wedge where the ramp is still part of the road says nothing)
    const right = (joint[0] && i * STEP < 300) || (joint[1] && (n - i) * STEP < 300) || r <= l; return right ? (r < Infinity ? r - half : null) : l < Infinity ? half - l : null;
  });
  if (know.every((v) => v === null)) return p;
  let step = pt.map((_, i) => { if (know[i] !== null) return know[i]!; let a = i, b = i; while (a >= 0 && know[a] === null) a--; while (b <= n && know[b] === null) b++; return a < 0 ? know[b]! : b > n ? know[a]! : know[a]! + ((know[b]! - know[a]!) * (i - a)) / (b - a); });
  // (single readings that jump are corners of other outlines)
  step = step.map((_, i) => { const w = step.slice(Math.max(0, i - 3), i + 4).sort((a, b) => a - b); return w[w.length >> 1]!; }); for (let r = 0; r < 18; r++) { const was = step.slice(); for (let i = 1; i < n; i++) step[i] = (was[i - 1]! + was[i]! * 2 + was[i + 1]!) / 4; }
  return pt.flatMap((q, i) => [q.x - q.dz * step[i]!, q.z + q.dx * step[i]!]);
}
/** Moves one end of a line to a point; the rest gives way over `far` metres. */
function endAt(p: Line, end: 0 | 1, x: number, z: number, far: number): Line {
  const q = end ? reverse(p) : p, ox = x - q[0]!, oz = z - q[1]!; if (Math.hypot(ox, oz) < 0.01) return p; let run = 0; const out: Line = [];
  for (let i = 0; i < q.length; i += 2) { if (i) run += Math.hypot(q[i]! - q[i - 2]!, q[i + 1]! - q[i - 1]!); const t = Math.max(0, 1 - run / far), k = t * t * (3 - 2 * t); out.push(q[i]! + ox * k, q[i + 1]! + oz * k); }
  return end ? reverse(out) : out;
}
/** Even points along a line without its corners. */
function eased(p: Line, rounds: number): Line { let q = resample(p, STEP); const n = q.length / 2; for (let r = 0; r < rounds; r++) { const w = q.slice(); for (let i = 1; i < n - 1; i++) for (const k of [0, 1]) w[i * 2 + k] = (q[i * 2 - 2 + k]! + q[i * 2 + k]! * 2 + q[i * 2 + 2 + k]!) / 4; q = w; } return q; }

/** Moves the lines of the expressway and its ramps to where they were built. Runs before anything else looks at them. `spans`: ways of the map that are bridges. */
export function align(net: Network, sv: Survey, bents: readonly Bent[], spans: ReadonlySet<number>): { main: number; ramps: number } {
  const { nodes, edges } = net, done = { main: 0, ramps: 0 }, high = edges.filter((e) => e.elevated), road = high.filter((e) => e.cls === 'motorway' && /Gardiner/.test(e.name));
  // beyond the columns: midway between the two directions as the map has them
  const known = bents.filter((b) => /^436-/.test(b.id)).map((b) => b.x), far: [number, number][] = [], ways = road.map((e) => ({ e, dir: Math.sign(e.pts.at(-2)! - e.pts[0]!) }));
  if (known.length) for (const { e, dir } of ways) if (dir > 0) { const L = lineLen(e.pts); for (let s = 0; s < L; s += 25) { const p = pointAt(e.pts, s); if (p.x > Math.min(...known) - 30 && p.x < Math.max(...known) + 30) continue; let b: { d: number; x: number; z: number } | null = null; for (const g of ways) if (g.dir < 0) { const c = project(g.e.pts, p.x, p.z); if (c.s > 0.1 && c.s < lineLen(g.e.pts) - 0.1 && (!b || c.d < b.d)) b = c; } if (b && b.d < 40) far.push([(p.x + b.x) / 2, (p.z + b.z) / 2]); } }
  const M = medianOf(bents, far.sort((a, b) => a[0] - b[0]).flat()); if (!M) return done;
  const side = new Map<Edge, 1 | -1>(), gapAt = (e: Edge, s: number, x: number): number => { if (x > Math.min(...known) - 20 && x < Math.max(...known) + 20) return 0; const p = pointAt(e.pts, s), least = MEDIAN + (e.fwd * LANE_W) / 2; return Math.min(6, Math.max(0, project(M, p.x, p.z).d - least)) * Math.min(1, (x < 0 ? Math.min(...known) - 20 - x : x - Math.max(...known) - 20) / 120); };
  for (const e of road) {
    const L = lineLen(e.pts), m = pointAt(e.pts, L / 2), c = project(M, m.x, m.z), t = pointAt(M, c.s), d = m.dx * t.dx + m.dz * t.dz > 0 ? 1 : -1; if (c.d > 30) continue; side.set(e, d);
    const s0 = project(M, e.pts[0]!, e.pts[1]!).s, s1 = project(M, e.pts.at(-2)!, e.pts.at(-1)!).s, n = Math.max(2, Math.round(Math.abs(s1 - s0) / 5)), out: Line = [], o = MEDIAN + (e.fwd * LANE_W) / 2;
    for (let i = 0; i <= n; i++) { const q = pointAt(M, s0 + ((s1 - s0) * i) / n), v = (o + gapAt(e, (L * i) / n, q.x)) * d; out.push(q.x - q.dz * v, q.z + q.dx * v); } e.width = Math.round(e.fwd * LANE_W * 100) / 100; e.pts = out; done.main++;
  }
  /** A node lies at the end of the widest road that `of` allows. */
  const put = (ni: number, of: (e: Edge) => boolean): void => { let best: Edge | null = null; for (const i of nodes[ni]!.edges) { const e = edges[i]!; if (of(e) && (!best || e.fwd > best.fwd)) best = e; } if (best) { const i = best.b === ni ? best.pts.length - 2 : 0; nodes[ni]!.x = best.pts[i]!; nodes[ni]!.z = best.pts[i + 1]!; } };
  const trunk = (ni: number): Edge | null => nodes[ni]!.edges.map((i) => edges[i]!).filter((g) => side.has(g)).reduce<Edge | null>((p, g) => (!p || g.fwd > p.fwd ? g : p), null);
  nodes.forEach((n, i) => { if (!n.ground) put(i, (e) => side.has(e)); });
  // ramps: in the middle of the surveyed roadway, and out of the lane that leads there
  const tails = new Map<Edge, Line[]>(), parts = sv.rampParts.map((p) => new Field(p)), deckF = new Field(sv.gardiner), flyF = new Field(sv.flyover);
  const middle = (e: Edge): number => { const l = layoutOf({ ...e, parking: [false, false] }, false, false).fwd; return l.reduce((a, b) => a + b, 0) / l.length; }; // of its lanes, beside the middle of the roadway
  for (const e of high) if (!side.has(e)) {
    const foot = e.foot ?? [0, 0], ends = [foot[0]! > 4 ? e.pts.splice(0, 2) : [], foot[1]! > 4 ? e.pts.splice(-2) : []]; // (the last metres run across the street that it ends at)
    const joint = [trunk(e.a), trunk(e.b)] as const, held = [nodes[e.a]!.x, nodes[e.a]!.z, nodes[e.b]!.x, nodes[e.b]!.z], link = e.cls === 'motorway', spanned = e.ways.some((w) => spans.has(w)) || parts.some((f) => { const q = resample(e.pts, STEP); let c = 0; for (let i = 0; i < q.length; i += 2) if (f.inside(q[i]!, q[i + 1]!)) c++; return c > q.length * 0.35; }); done.ramps++; if (link) e.width = Math.min(e.width, e.fwd * 5.4 + 3); if (link && !spanned && e.fwd === 1) e.width = Math.min(e.width, 5.8);
    const start = e.pts.slice(0, 2), stop = e.pts.slice(-2); if (!link || spanned) e.pts = centred(resample(e.pts, STEP), link ? parts : [flyF], link ? deckF : new Field([]), link ? Math.max(e.fwd * 4 + 1.8, e.width + 0.5) : 18, [!!joint[0], !!joint[1]]); e.pts = eased(e.pts, link ? 6 : 2);
    for (const end of [0, 1] as const) {
      const g = joint[end]; if (!g) { if (nodes[end ? e.b : e.a]!.ground) e.pts = endAt(e.pts, end, (end ? stop : start)[0]!, (end ? stop : start)[1]!, 40); continue; }
      const c = project(M, held[end * 2]!, held[end * 2 + 1]!), t = pointAt(M, c.s), v = (MEDIAN + (g.fwd - e.fwd / 2) * LANE_W - middle(e)) * side.get(g)!; // the outermost lanes there are those of the ramp
      const L = lineLen(e.pts), n = Math.max(2, Math.round(L / STEP)), out: Line = [];
      for (let i = 0; i <= n; i++) { // while it is still on the common roadway the ramp runs beside the lanes, not across them
        const s = (L * i) / n, p = pointAt(e.pts, s), u = end ? L - s : s; if (u > 300) { out.push(p.x, p.z); continue; } const q = project(M, p.x, p.z), h = pointAt(M, q.s), o = ((p.x - h.x) * -h.dz + (p.z - h.z) * h.dx) * side.get(g)!, w = Math.max(o, Math.abs(v)); out.push(h.x - h.dz * w * side.get(g)!, h.z + h.dx * w * side.get(g)!);
      }
      e.pts = endAt(out, end, t.x - t.dz * v, t.z + t.dx * v, Math.min(90, L * 0.6));
    }
    tails.set(e, ends);
  }
  // where ramps part or meet, the widest decides; a branch that has no roadway of its own in the survey keeps its distance to the line of the map as long as it can
  nodes.forEach((n, ni) => {
    if (n.ground || n.edges.some((i) => side.has(edges[i]!))) return; put(ni, (e) => e.elevated); const own = n.edges.map((i) => edges[i]!), most = own.reduce((p, e) => (e.fwd > p.fwd ? e : p));
    const L = lineLen(most.pts), t = pointAt(most.pts, most.b === ni ? L : 0), others = own.filter((e) => e !== most && (e.a === ni) === (most.b === ni)); // to the left and to the right, each in its lane
    for (const e of own) if (e !== most) { const w = most.width / most.fwd, q = pointAt(e.pts, e.a === ni ? Math.min(40, lineLen(e.pts)) : Math.max(0, lineLen(e.pts) - 40)), sd = (q.x - n.x) * -t.dz + (q.z - n.z) * t.dx, o = others.length > 1 && most.fwd > e.fwd ? (Math.sign(sd) * (most.fwd - e.fwd) * w) / 2 : 0; e.pts = endAt(e.pts, e.a === ni ? 0 : 1, n.x - t.dz * o, n.z + t.dx * o, e.ways.some((w) => spans.has(w)) ? 40 : Math.max(40, lineLen(e.pts))); }
  });
  for (const e of high) { const [a, b] = tails.get(e) ?? [[], []]; e.pts = [...a!, ...simplifyLine(side.has(e) ? e.pts : eased(e.pts, 3), 0.012), ...b!]; }
  return done;
}
