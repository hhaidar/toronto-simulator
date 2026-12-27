/**
 * Lays the roads of the valley out the way they were built. The map draws a carriageway as a loose line; the City has surveyed the edges of its pavement. Both directions of the parkway keep to the edge
 * beside the median, lanes that come and go do so on the outer side, and ramps begin and end in the lane they lead out of or into.
 */
import { readFileSync } from 'node:fs';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { Network, Survey } from '../data/streets-graph.ts';
import { Field, lineLen, pointAt, project, resample, reverse, simplifyLine, union, type Line } from '../data/streets-geom.ts';

export type Edge = Network['edges'][number];
/** A lane, the strip on the left of the lanes and the shoulder on their right (as `layoutOf` in src/sim/lanes.ts shares the width out). */
export const LANE = 3.7, INNER = 0.6, SHOULDER = 2.3;
const STEP = 5;
export const isMain = (e: Edge): boolean => e.elevated && e.tags.highway === 'motorway' && /Don Valley Parkway|Gardiner/.test(e.name);
const widthOf = (e: Edge): number => (e.cls === 'motorway' ? INNER + e.fwd * LANE + (e.fwd > 1 || isMain(e) ? SHOULDER : 1.7) : Math.max(e.back ? 7.6 : 5.2, (e.fwd + e.back) * 3.5 + 0.8));

/** Values along a line without their noise: a running median, then rounds of averaging. What nobody knows (NaN) lies between its neighbours. */
export function calm(v: number[], reach: number, rounds: number): number[] {
  const n = v.length, k = v.slice(); if (k.every(Number.isNaN)) return k.fill(0);
  for (let i = 0; i < n; i++) if (Number.isNaN(k[i]!)) { let a = i, b = i; while (a >= 0 && Number.isNaN(v[a]!)) a--; while (b < n && Number.isNaN(v[b]!)) b++; k[i] = a < 0 ? v[b]! : b >= n ? v[a]! : v[a]! + ((v[b]! - v[a]!) * (i - a)) / (b - a); }
  let m = k.map((_, i) => { const w = k.slice(Math.max(0, i - reach), i + reach + 1).sort((p, q) => p - q); return w[w.length >> 1]!; });
  for (let r = 0; r < rounds; r++) m = m.map((x, i) => (i === 0 || i === n - 1 ? x : (m[i - 1]! + 2 * x + m[i + 1]!) / 4)); return m;
}
/** Even points along a line without its corners; the ends stay. */
export function eased(p: Line, step: number, rounds: number): Line { let q = resample(p, step); const n = q.length / 2; for (let r = 0; r < rounds; r++) { const w = q.slice(); for (let i = 1; i < n - 1; i++) for (const k of [0, 1]) w[i * 2 + k] = (q[i * 2 - 2 + k]! + q[i * 2 + k]! * 2 + q[i * 2 + 2 + k]!) / 4; q = w; } return q; }
const shift = (p: Line, by: readonly number[]): Line => { const n = p.length / 2, o: Line = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2]! - p[a * 2]!, dz = p[b * 2 + 1]! - p[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1; o.push(p[i * 2]! - (dz / l) * by[i]!, p[i * 2 + 1]! + (dx / l) * by[i]!); } return o; };
function endAt(p: Line, end: 0 | 1, x: number, z: number, far: number): Line {
  const q = end ? reverse(p) : p, ox = x - q[0]!, oz = z - q[1]!; if (Math.hypot(ox, oz) < 0.01) return p; let run = 0; const out: Line = [];
  for (let i = 0; i < q.length; i += 2) { if (i) run += Math.hypot(q[i]! - q[i - 2]!, q[i + 1]! - q[i - 1]!); const t = Math.max(0, 1 - run / far), k = t * t * (3 - 2 * t); out.push(q[i]! + ox * k, q[i + 1]! + oz * k); }
  return end ? reverse(out) : out;
}
/** Where a point lies beside a line: how far along, and how far to its right; beyond its ends the line goes straight on. */
export function beside(p: Line, x: number, z: number): { s: number; o: number; x: number; z: number; dx: number; dz: number } {
  const L = lineLen(p), c = project(p, x, z); let s = c.s; const t = pointAt(p, Math.max(0.01, Math.min(L - 0.01, s))); let px = c.x, pz = c.z;
  if (s < 0.02 || s > L - 0.02) { const u = (x - c.x) * t.dx + (z - c.z) * t.dz; px += t.dx * u; pz += t.dz * u; s += u; }
  return { s, o: (x - px) * -t.dz + (z - pz) * t.dx, x: px, z: pz, dx: t.dx, dz: t.dz };
}

export function align(net: Network, sv: Survey): { mains: number; ramps: number } {
  const { nodes, edges } = net, low = edges.filter((e) => e.elevated), F = new Field(union(sv.gardiner, sv.ramps, sv.flyover)), done = { mains: 0, ramps: 0 };
  // the parkway: chains of edges, one behind the other
  const next = (e: Edge): Edge | null => { const l = nodes[e.b]!.edges.map((i) => edges[i]!).filter((g) => g !== e && g.a === e.b && isMain(g)), L = lineLen(e.pts), t = pointAt(e.pts, L); let best: Edge | null = null, c = 0.8; for (const g of l) { const q = pointAt(g.pts, Math.min(10, lineLen(g.pts) / 2)), d = q.dx * t.dx + q.dz * t.dz + (g.name === e.name ? 0.05 : 0); if (d > c) { c = d; best = g; } } return best; };
  const mains = low.filter(isMain), after = new Map<Edge, Edge>(), before = new Map<Edge, Edge>(); for (const e of mains) { const g = next(e); if (g && !before.has(g)) { after.set(e, g); before.set(g, e); } }
  for (const e of low) e.width = Math.round(widthOf(e) * 100) / 100;
  const mainOf = new Set<Edge>();
  // where an exit leaves on the left, or a ramp arrives there, the lanes of the parkway are those on the right: metres to the right of where its left edge would be
  const onLeft = (e: Edge, end: 0 | 1): number => {
    const wide = (end ? after : before).get(e); if (!wide || wide.width <= e.width) return 0; const ni = end ? e.b : e.a, L = lineLen(e.pts);
    const other = nodes[ni]!.edges.map((i) => edges[i]!).find((g) => g !== e && g !== wide && g.elevated && (end ? g.b : g.a) === ni); if (!other) return 0; const M = lineLen(other.pts), q = pointAt(other.pts, end ? Math.max(0, M - 60) : Math.min(M, 60)), c = beside(e.pts, q.x, q.z); return c.s > -5 && c.s < L + 5 && c.o < -2 ? wide.width - e.width : 0;
  };
  const moved = new Map(mains.map((e) => [e, [onLeft(e, 0), onLeft(e, 1)] as const])), yields = (e: Edge, s: number, L: number): number => { const [a, b] = moved.get(e)!, far = Math.min(110, L * 0.48), k = (d: number): number => { const t = 1 - Math.max(0, Math.min(1, d / far)); return t * t * (3 - 2 * t); }; return a * k(s) + b * k(L - s); };
  for (const first of mains) {
    if (before.has(first)) continue; const chain: Edge[] = []; for (let e: Edge | undefined = first; e && !chain.includes(e); e = after.get(e)) chain.push(e);
    const all: Line = []; for (const e of chain) for (let i = all.length ? 2 : 0; i < e.pts.length; i += 2) all.push(e.pts[i]!, e.pts[i + 1]!);
    const ends = chain.map((e) => [e.pts[0]!, e.pts[1]!, e.pts.at(-2)!, e.pts.at(-1)!]), line = eased(all, STEP, 14), n = line.length / 2, cut = chain.map((_, i) => (i ? project(line, ends[i]![0]!, ends[i]![1]!).s : 0)); cut.push(lineLen(line));
    // the left edge of the pavement, beside the median
    const left = calm(Array.from({ length: n }, (_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = line[b * 2]! - line[a * 2]!, dz = line[b * 2 + 1]! - line[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1, x = line[i * 2]!, z = line[i * 2 + 1]!; if (!F.inside(x, z)) return NaN; const d = F.ray(x, z, dz / l, -dx / l, 14); return d > 4.2 && d < 10.5 ? d : NaN; }), 6, 40), S = lineLen(line);
    for (const [k, e] of chain.entries()) { // (the middle of the road, given its left edge)
      const s0 = cut[k]!, s1 = Math.max(s0 + 1, cut[k + 1]!), m = Math.max(2, Math.round((s1 - s0) / STEP)), p: Line = [], by: number[] = []; for (let i = 0; i <= m; i++) { const s = s0 + ((s1 - s0) * i) / m, q = pointAt(line, s), u = Math.min(n - 1.001, (s / S) * (n - 1)), j = Math.floor(u), l = Math.max(5.6, Math.min(8.6, left[j]! + (left[j + 1]! - left[j]!) * (u - j))); p.push(q.x, q.z); by.push(e.width / 2 - l + yields(e, (s - s0), s1 - s0)); }
      e.pts = shift(p, by); mainOf.add(e); done.mains++;
    }
  }
  const put = (ni: number, e: Edge): void => { const i = e.b === ni ? e.pts.length - 2 : 0; nodes[ni]!.x = e.pts[i]!; nodes[ni]!.z = e.pts[i + 1]!; };
  const widest = (ni: number, of: (e: Edge) => boolean): Edge | null => { let b: Edge | null = null; for (const i of nodes[ni]!.edges) { const e = edges[i]!; if (e.elevated && of(e) && (!b || e.width > b.width)) b = e; } return b; };
  nodes.forEach((n, i) => { if (n.ground) return; const e = widest(i, (g) => mainOf.has(g)); if (e) put(i, e); });

  // everything else: the middle of its own pavement where it has one, and out of the lane that leads there
  const rest = low.filter((e) => !mainOf.has(e)), tails = new Map<Edge, [Line, Line]>(), was = new Map(nodes.map((n, i) => [i, [n.x, n.z]] as const));
  for (const e of rest) { const f = e.foot ?? [0, 0]; tails.set(e, [f[0]! > 4 ? e.pts.splice(0, 2) : [], f[1]! > 4 ? e.pts.splice(-2) : []]); }
  for (const e of rest) {
    const q = eased(e.pts, 4, 5), n = q.length / 2; done.ramps++; if (n < 4) { e.pts = q; continue; }
    const by = Array.from({ length: n }, (_, i) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = q[b * 2]! - q[a * 2]!, dz = q[b * 2 + 1]! - q[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1, x = q[i * 2]!, z = q[i * 2 + 1]!; if (!F.inside(x, z)) return NaN; const L = F.ray(x, z, dz / l, -dx / l, 14), R = F.ray(x, z, -dz / l, dx / l, 14); return L + R < e.width + 3.5 && L + R > e.width - 2.5 ? (R - L) / 2 : NaN; });
    e.pts = by.every(Number.isNaN) ? q : shift(q, calm(by, 3, 14));
  }
  // two ramps for opposite directions on one pavement keep to the right of each other
  const lines = new Map(rest.map((e) => [e, e.pts])); for (const e of rest) {
    const p = lines.get(e)!, n = p.length / 2; if (n < 6) continue; const by = new Array<number>(n).fill(0); let found = 0;
    for (const g of rest) { const q = lines.get(g)!; if (g === e || q.length < 12 || [e.a, e.b].some((k) => k === g.a || k === g.b)) continue; const M = lineLen(q), apart = (e.width + g.width) / 2 - 0.6; for (let i = 0; i < n; i++) { const c = beside(q, p[i * 2]!, p[i * 2 + 1]!), a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2]! - p[a * 2]!, dz = p[b * 2 + 1]! - p[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1; if (c.s < 1 || c.s > M - 1 || (dx * c.dx + dz * c.dz) / l > -0.9 || c.o > 1.5 || c.o < -apart) continue; by[i] = Math.max(by[i]!, (apart + c.o) / 2); found++; } }
    if (found > 3) e.pts = shift(p, calm(by, 2, 14));
  }
  for (const e of rest) for (const end of [0, 1] as const) {
    const ni = end ? e.b : e.a, node = nodes[ni]!; if (node.ground) { const [x, z] = was.get(ni)!; if (!tails.get(e)![end].length) e.pts = endAt(e.pts, end, x!, z!, 30); continue; }
    const T = widest(ni, (g) => g !== e && mainOf.has(g)) ?? widest(ni, (g) => g !== e && g.width >= e.width && !(g.width === e.width && edges.indexOf(g) > edges.indexOf(e))); if (!T) continue;
    // the road beside the ramp: the one that goes on from here, or arrives here; its left edge is that of the road before it, lanes come and go on the right
    const onMain = mainOf.has(T), B = onMain ? node.edges.map((i) => edges[i]!).find((g) => mainOf.has(g) && (end ? g.b : g.a) === ni) ?? T : T, line = B.pts.slice(); if (onMain) for (let g = B, k = lineLen(line); k < 500;) { const h = end ? before.get(g) : after.get(g); if (!h || h === B) break; if (end) line.unshift(...h.pts.slice(0, -2)); else line.push(...h.pts.slice(2)); k += lineLen(h.pts); g = h; }
    const L = lineLen(e.pts), far = pointAt(e.pts, end ? Math.max(0, L - 70) : Math.min(L, 70)), others = node.edges.map((i) => edges[i]!).filter((g) => g !== e && g !== T && g.elevated), twin = onMain ? undefined : others.find((g) => !mainOf.has(g) && (end ? g.b : g.a) === ni), away = twin ? pointAt(twin.pts, end ? Math.max(0, lineLen(twin.pts) - 70) : Math.min(lineLen(twin.pts), 70)) : null;
    // (two that part from here: one keeps to the left of the other)
    const turned = away ? ((): number => { const d = pointAt(line, end ? 0 : lineLen(line)); return Math.sign(-(far.x - away.x) * d.dz + (far.z - away.z) * d.dx); })() : 0, side = turned || Math.sign(beside(line, far.x, far.z).o) || 1;
    // (a road for both directions that parts into one for each: people drive on the right)
    const parts = !onMain && T.fwd > 0 && T.back > 0 && node.edges.filter((i) => edges[i]!.elevated && edges[i]!.fwd > 0 && edges[i]!.back > 0).length === 1;
    const v = onMain ? (side > 0 ? T.width - B.width / 2 - e.width / 2 : e.width / 2 - B.width / 2 - (moved.get(B)?.[end] ?? 0)) : parts ? ((T.a === ni) === (end === 1) ? 1 : -1) * (T.width / 2 - e.width / 2) : others.length ? side * (T.width / 2 - e.width / 2) : 0, at = beside(line, node.x, node.z);
    if (onMain) { // while it is on the common roadway the ramp runs beside the lanes, not across them
      const n = Math.max(2, Math.round(L / 4)), out: Line = []; let gone = false; for (let i = 0; i <= n; i++) { const s = (L * i) / n, p = pointAt(e.pts, end ? L - s : s), c = beside(line, p.x, p.z); if (c.o * side > Math.abs(v) + 2.5 || c.s < 0 || s > 480) gone = true; if (gone) { out.push(p.x, p.z); continue; } const o = c.o * side < v * side ? v : c.o; out.push(c.x - c.dz * o, c.z + c.dx * o); } e.pts = end ? reverse(out) : out;
    }
    e.pts = endAt(e.pts, end, at.x - at.dz * v, at.z + at.dx * v, Math.min(onMain ? 80 : 50, lineLen(e.pts) * 0.6));
  }
  nodes.forEach((n, i) => { if (n.ground || widest(i, (g) => mainOf.has(g))) return; const e = widest(i, () => true); if (e) put(i, e); });
  for (const e of rest) { const [a, b] = tails.get(e)!; e.pts = [...a, ...simplifyLine(eased(e.pts, 4, 3), 0.015), ...b]; }
  // at the seam the expressway and the ramp beside it lie lane for lane where they lie on the map of downtown, and get back to their own place along the next two hundred metres
  const seam = (JSON.parse(readFileSync(new URL('../../public/data/streets.json', import.meta.url), 'utf8')) as StreetsFile).edges.filter((e) => e.elev && !e.back && e.cls === 'motorway').map((e) => ({ e, pts: e.pts.map((v, i) => (i % 2 ? v + 4320 : v - 4320)) })), HOLD = WORLD.minX + 100, BACK = 200;
  /** From the middle of a road to that of its innermost lane; of a ramp: its middle. */
  const first = (g: { width: number; fwd: number }): number => (g.fwd < 2 ? 0 : -g.width / 2 + (g.width > g.fwd * LANE + 1 ? INNER + LANE / 2 : g.width / g.fwd / 2));
  for (const e of low) {
    if (e.back || e.pts.every((x, i) => i % 2 || x > HOLD + BACK)) continue; const p = resample(e.pts, 5), n = p.length / 2;
    const off = Array.from({ length: n }, (_, i) => { const x = p[i * 2]!, z = p[i * 2 + 1]!, a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = p[b * 2]! - p[a * 2]!, dz = p[b * 2 + 1]! - p[a * 2 + 1]!, l = Math.hypot(dx, dz) || 1; let best = NaN; for (const g of seam) { if (g.e.fwd !== e.fwd) continue; const c = beside(g.pts, x, z), o = first(g.e) - first(e) - c.o; if (c.s < 0.5 || c.s > lineLen(g.pts) - 0.5 || Math.abs(c.o) > 6 || (c.dx * dx + c.dz * dz) / l < 0.97 || Math.abs(o) >= Math.abs(best)) continue; best = o; } return best; });
    if (off.every(Number.isNaN)) continue; const by = calm(off, 1, 2).map((v, i) => { const t = Math.max(0, Math.min(1, (HOLD + BACK - p[i * 2]!) / BACK)); return v * t * t * (3 - 2 * t); });
    e.pts = shift(p, by); if (mainOf.has(e)) for (const ni of [e.a, e.b]) if (widest(ni, (g) => mainOf.has(g)) === e) put(ni, e);
  }
  // an exit that comes down to a street there keeps clear of the deck beside it, which goes up while it goes down
  for (const e of low) {
    const end = nodes[e.b]!; if (e.back || nodes[e.a]!.ground || !end.ground || end.x > HOLD + BACK) continue; const p = resample(e.pts, 5), n = p.length / 2, L = lineLen(p), decks = low.filter((g) => g !== e && mainOf.has(g));
    const by = calm(Array.from({ length: n }, (_, i) => { let v = 0; for (const g of decks) { const c = beside(g.pts, p[i * 2]!, p[i * 2 + 1]!), gap = Math.abs(c.o) - (e.width + g.width) / 2; if (c.s > 0 && c.s < lineLen(g.pts) && gap > -0.9 && gap < 1.2) v = Math.max(v, 1.2 - Math.max(0, gap)); } return v; }), 0, 8).map((v, i) => v * Math.min(1, (L * i) / (n - 1) / 60, (L * (n - 1 - i)) / (n - 1) / 60)); e.pts = shift(p, by);
  }
  // two directions side by side leave room for the barrier between them: each gives way to its right. Where both begin at the same place they part from there
  const ONE = low.filter((e) => !e.back), body = new Map(ONE.map((e) => { const [a, b] = tails.get(e) ?? [[], []]; return [e, e.pts.slice(a!.length, e.pts.length - b!.length)] as const; })), ROOM = 0.7, REACH = 45, /** where it meets a street it stays in its place, metres */ FOOT = 25;
  for (let round = 0; round < 3; round++) {
    const at = new Map(ONE.map((e) => { const pts = resample(body.get(e)!, 5); let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]!); x1 = Math.max(x1, pts[i]!); z0 = Math.min(z0, pts[i + 1]!); z1 = Math.max(z1, pts[i + 1]!); } return [e, { pts, L: lineLen(pts), box: [x0, z0, x1, z1] as const }] as const; })), push = new Map<Edge, number[]>();
    for (const e of ONE) {
      const { pts: p, box: b, L } = at.get(e)!, n = p.length / 2, by = new Array<number>(n).fill(0); let some = false;
      for (const g of ONE) {
        const o = at.get(g)!, want = (e.width + g.width) / 2 + ROOM; if (g === e || o.box[0] > b[2] + want || o.box[2] < b[0] - want || o.box[1] > b[3] + want || o.box[3] < b[1] - want) continue; const joint = [e.a, e.b].map((k) => k === g.a || k === g.b);
        for (let i = 0; i < n; i++) { const x = p[i * 2]!, z = p[i * 2 + 1]!, c = beside(o.pts, x, z), j = Math.max(0, i - 1), k = Math.min(n - 1, i + 1), dx = p[k * 2]! - p[j * 2]!, dz = p[k * 2 + 1]! - p[j * 2 + 1]!, l = Math.hypot(dx, dz) || 1; if (c.s < 0 || c.s > o.L || (dx * c.dx + dz * c.dz) / l > -0.9 || c.o > 2 || c.o < -want) continue; const s = (L * i) / (n - 1), near = Math.max(0, Math.min(nodes[e.a]!.ground ? s - FOOT : joint[0] ? s : Infinity, nodes[e.b]!.ground ? L - s - FOOT : joint[1] ? L - s : Infinity)), t = Math.min(1, near / REACH), v = ((want + c.o) / 2) * t * t * (3 - 2 * t); if (v > by[i]!) { by[i] = v; some = some || v > 0.05; } }
      }
      if (!some) continue; const wide = by.map((_, i) => Math.max(...by.slice(Math.max(0, i - 2), i + 3))), k = calm(wide, 0, 12); push.set(e, k.map((v, i) => { const t = Math.max(0, Math.min(1, (p[i * 2]! - HOLD - BACK) / 60)); return v * t * t * (3 - 2 * t); })); // (at the seam they lie as downtown)
    }
    // where a road goes on as another both move by the same, and whatever else ends there goes along
    const shifts = new Map<number, [number, number]>(); for (const [e, by] of push) for (const end of [0, 1] as const) { const ni = end ? e.b : e.a, i = end ? by.length - 1 : 0, p = at.get(e)!.pts, n = p.length / 2, j = Math.max(0, i - 1), k = Math.min(n - 1, i + 1), dx = p[k * 2]! - p[j * 2]!, dz = p[k * 2 + 1]! - p[j * 2 + 1]!, l = Math.hypot(dx, dz) || 1, m: [number, number] = [(-dz / l) * by[i]!, (dx / l) * by[i]!], old = shifts.get(ni); if (nodes[ni]!.ground) { by[i] = 0; continue; } if (!old || Math.hypot(...m) > Math.hypot(...old)) shifts.set(ni, m); }
    for (const e of ONE) { const by = push.get(e), q = at.get(e)!.pts, was = body.get(e)!, ends = [was[0]!, was[1]!, was.at(-2)!, was.at(-1)!]; let p = by ? shift(q, by) : was; for (const end of [0, 1] as const) { const m = shifts.get(end ? e.b : e.a) ?? [0, 0]; if (by || m[0] || m[1]) p = endAt(p, end, ends[end * 2]! + m[0], ends[end * 2 + 1]! + m[1], Math.min(40, lineLen(p) * 0.45)); } body.set(e, p); }
    for (const [ni, m] of shifts) { nodes[ni]!.x += m[0]; nodes[ni]!.z += m[1]; for (const i of nodes[ni]!.edges) { const e = edges[i]!; if (ONE.includes(e)) continue; for (const end of [0, 1] as const) if ((end ? e.b : e.a) === ni) { const k = end ? e.pts.length - 2 : 0; e.pts = endAt(e.pts, end, e.pts[k]! + m[0], e.pts[k + 1]! + m[1], Math.min(40, lineLen(e.pts) * 0.45)); } } }
  }
  for (const e of ONE) { const [a, b] = tails.get(e) ?? [[], []]; e.pts = [...a!, ...simplifyLine(body.get(e)!, 0.015), ...b!]; }
  return done;
}
