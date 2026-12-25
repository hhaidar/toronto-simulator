/**
 * Crosswalks. Each leg of a junction proposes a line across its street; here the lines are followed from kerb to kerb, on
 * across medians, twin carriageways and streetcar tracks of the same street until they reach a real sidewalk. A line that
 * would end in the middle of the asphalt (in the mouth of the cross street, usually) is moved outwards until it does not.
 * Where both halves of a divided street propose one, the better line serves both.
 */
import type { Mouth, Network } from './streets-graph.ts';
import { sameStreet } from './streets-graph.ts';
import { Field, lineLen, pointAt, reverse, type Line } from './streets-geom.ts';

export interface Crosswalk {
  /** Governing node and the edge crossed. */ node: number; edge: number; signal: boolean; /** runs from kerb to kerb */ sound: boolean;
  /** Kerb points, left and right looking away from the junction, and that direction. */ L: [number, number]; R: [number, number]; dx: number; dz: number;
}
interface Cut { k: number; end: 0 | 1; s: number; /** along the axis */ t: number; /** half the street's width, measured along the axis */ h: number }
interface Span { a: number; b: number; cuts: Cut[]; /** the ends that lie on a kerb */ ka: boolean; kb: boolean }
interface Plan { ni: number; ei: number; end: 0 | 1; m: Mouth; ax: number; az: number; cx: number; cz: number; /** metres moved outwards */ by: number; spans: Span[]; score: number }

const STEP = 0.2, FAR = 44, /** A kerb this far beyond the street's own edge still belongs to it (corner radius, lay-by). */ SLACK = 5;

/** Road / raised intervals along a line, merging raised bits nobody can stand on. */
function intervals(road: Field, cx: number, cz: number, ax: number, az: number): { a: number; b: number }[] {
  const out: { a: number; b: number }[] = []; let start = NaN;
  for (let t = -FAR; t <= FAR + 1e-9; t += STEP) { const on = road.inside(cx + ax * t, cz + az * t); if (on && Number.isNaN(start)) start = t; if (!on && !Number.isNaN(start)) { out.push({ a: start, b: t - STEP }); start = NaN; } }
  if (!Number.isNaN(start)) out.push({ a: start, b: FAR });
  for (let i = 1; i < out.length;) if (out[i]!.a - out[i - 1]!.b < 0.9) { out[i - 1]!.b = out[i]!.b; out.splice(i, 1); } else i++;
  // exact kerbs
  for (const q of out) { const l = road.ray(cx + ax * (q.a + 0.1), cz + az * (q.a + 0.1), -ax, -az, 0.6), r = road.ray(cx + ax * (q.b - 0.1), cz + az * (q.b - 0.1), ax, az, 0.6); if (l < 0.6) q.a = q.a + 0.1 - l; if (r < 0.6) q.b = q.b - 0.1 + r; }
  return out;
}

/** A reservation is drawn from node to node; its tracks run straight on where the line turns in to the node. */
function straight(p: Line): Line {
  if (p.length < 8) return p;
  const q = p.slice(2, -2), n = q.length, on = (x: number, z: number, x1: number, z1: number): [number, number] => { const l = Math.hypot(x - x1, z - z1) || 1; return [x + ((x - x1) / l) * 16, z + ((z - z1) / l) * 16]; };
  return [...on(q[0]!, q[1]!, q[2]!, q[3]!), ...q, ...on(q[n - 2]!, q[n - 1]!, q[n - 4]!, q[n - 3]!)];
}

export function crosswalks(net: Network, road: Field, gives: (ei: number, end: 0 | 1) => boolean): Crosswalk[] {
  const { nodes, edges, kind, mouths } = net, out: Crosswalk[] = [], plans: Plan[] = [];
  /** Where the axis meets other parts of the same street. */
  const link = (k: number): boolean => { const e = edges[k]!; return e.cls !== 'pedestrian' && (!e.name || /_link$/.test(e.tags.highway ?? '')); };
  const cutsOn = (ni: number, ei: number, cx: number, cz: number, ax: number, az: number, dx: number, dz: number): Cut[] => {
    const res: Cut[] = [];
    edges.forEach((e, k) => {
      if (e.elevated) return;
      if (!sameStreet(e.name, edges[ei]!.name)) { // nameless lanes alongside count too, if they leave the junction on the same side
        if (!(link(k) || link(ei)) || !nodes[ni]!.edges.includes(k)) return;
        const q = e.b === ni ? reverse(e.pts) : e.pts, p = pointAt(q, Math.min(12, lineLen(q) * 0.5)); if ((p.x - nodes[ni]!.x) * dx + (p.z - nodes[ni]!.z) * dz < 0) return;
      }
      const P = e.cls === 'pedestrian' ? straight(e.pts) : e.pts; let s = 0;
      for (let i = 2; i < P.length; i += 2) {
        const px = P[i - 2]!, pz = P[i - 1]!, ex = P[i]! - px, ez = P[i + 1]! - pz, l = Math.hypot(ex, ez), den = ax * ez - az * ex;
        if (l > 0.01 && Math.abs(den) > 1e-9) {
          const t = ((px - cx) * ez - (pz - cz) * ex) / den, u = ((px - cx) * az - (pz - cz) * ax) / den;
          if (Math.abs(t) < FAR && u >= 0 && u < 1 && Math.abs(ex * dx + ez * dz) / l > 0.7) { const L = lineLen(P), at = s + u * l, end = at > L / 2 ? 1 : 0; res.push({ k, end, s: end ? L - at : at, t, h: e.width / 2 / Math.max(0.6, Math.abs(den) / l) }); }
        }
        s += l;
      }
    });
    return res.sort((p, q) => p.t - q.t);
  };
  /** Everything one line crosses, from sidewalk to sidewalk. */
  const lay = (ei: number, end: 0 | 1, m: Mouth, by: number, ax: number, az: number, on: boolean): Plan | null => {
    const e = edges[ei]!, cx = m.c[0] + m.dx * by, cz = m.c[1] + m.dz * by, all = intervals(road, cx, cz, ax, az), own = all.findIndex((v) => v.a <= 0.6 && v.b >= -0.6); if (own < 0) return null;
    const cuts = cutsOn(end ? e.b : e.a, ei, cx, cz, ax, az, m.dx, m.dz), me = { k: ei, end, s: m.walk + by, t: 0, h: e.width / 2 };
    const fit = (v: { a: number; b: number }, mine: boolean): Span | null => {
      const c = cuts.filter((q) => q.t >= v.a - 0.5 && q.t <= v.b + 0.5); if (mine && !c.some((q) => q.k === ei)) { c.push(me); c.sort((p, q) => p.t - q.t); } if (!c.length) return null;
      const lo = c[0]!, hi = c[c.length - 1]!, ka = lo.t - v.a < lo.h + SLACK, kb = v.b - hi.t < hi.h + SLACK;
      return { a: ka ? v.a : lo.t - lo.h, b: kb ? v.b : hi.t + hi.h, cuts: c, ka, kb };
    };
    const spans = [fit(all[own]!, true)!];
    if (on) {
      for (let i = own - 1; i >= 0 && spans[0]!.ka && spans[0]!.a - all[i]!.b < 10; i--) { const c = fit(all[i]!, false); if (!c || !c.kb) break; spans.unshift(c); }
      for (let i = own + 1; i < all.length && spans[spans.length - 1]!.kb && all[i]!.a - spans[spans.length - 1]!.b < 10; i++) { const c = fit(all[i]!, false); if (!c || !c.ka) break; spans.push(c); }
    }
    const covers = new Set(spans.flatMap((v) => v.cuts.map((c) => c.k))).size, total = spans.reduce((s, v) => s + v.b - v.a, 0), ends = (spans[0]!.ka ? 1 : 0) + (spans[spans.length - 1]!.kb ? 1 : 0), slant = Math.abs(ax * m.dx + az * m.dz);
    return { ni: end ? e.b : e.a, ei, end, m, ax, az, cx, cz, by, spans, score: ends * 12 + covers * 8 + (m.mapped ? 7 : 0) - slant * 9 - total * 0.25 - Math.max(0, total - 34) * 2 - by * 1.2 - m.walk * 0.05 };
  };

  net.edges.forEach((e, ei) => {
    if (e.elevated || e.cls === 'pedestrian') return;
    const len = lineLen(e.pts);
    for (const end of [0, 1] as const) {
      const m = mouths[ei]![end], ni = end ? e.b : e.a, k = kind[ni]!; if (!m || (k !== 'cross' && k !== 'mid')) continue;
      const signal = nodes[ni]!.signal, other = nodes[end ? e.a : e.b]!; if (!signal && !gives(ei, end)) continue;
      if (signal && other.signal && other.px === nodes[ni]!.px && len < 60) continue; // between two halves of one junction
      const w = Math.hypot(m.R[0] - m.L[0], m.R[1] - m.L[1]) || 1, ax = (m.R[0] - m.L[0]) / w, az = (m.R[1] - m.L[1]) / w;
      let best: Plan | null = null;
      for (const by of [0, 0.75, 1.5, 2.25, 3, 4, 5, 6, 7.5, 9, 11]) {
        if (by && m.walk + by > len * 0.47) break;
        const p = lay(ei, end, m, by, ax, az, signal); if (p && (!best || p.score > best.score + 0.01)) best = p;
        if (best && best.spans[0]!.ka && best.spans[best.spans.length - 1]!.kb) break;
      }
      // connecting lanes only get one where people really walk from kerb to kerb
      if (best && !((link(ei) || len < 16) && !(best.spans[0]!.ka && best.spans[best.spans.length - 1]!.kb))) plans.push(best);
    }
  });
  plans.sort((p, q) => q.score - p.score || p.ei - q.ei || p.end - q.end);

  /** Places already served: edge and distance from its end. */
  const done: { k: number; end: 0 | 1; s: number }[] = [];
  const served = (k: number, end: 0 | 1, s: number): boolean => done.some((d) => d.k === k && d.end === end && Math.abs(d.s - s) < 22);
  const laid: Plan[] = [], behind = (p: Plan): boolean => laid.some((q) => { if ((q.m.dx * p.m.dx + q.m.dz * p.m.dz) < 0.7 || !sameStreet(edges[q.ei]!.name, edges[p.ei]!.name) && !(q.ni === p.ni && (link(q.ei) || link(p.ei)))) return false; const x = p.m.c[0] - q.cx, z = p.m.c[1] - q.cz, t = x * q.ax + z * q.az; return Math.abs(x * q.m.dx + z * q.m.dz) < 22 && q.spans.some((v) => t > v.a && t < v.b); });
  for (const p of plans) {
    if (served(p.ei, p.end, p.m.walk) || behind(p) || p.spans[p.spans.length - 1]!.b - p.spans[0]!.a > 58) continue; // (nobody paints a crosswalk that long: it runs askew)
    laid.push(p);
    const at = (t: number): [number, number] => [p.cx + p.ax * t, p.cz + p.az * t];
    p.m.walk += p.by;
    for (const v of p.spans) {
      // which node rules this part? the plan's own, or the signalised twin on the other carriageway
      const mine = v.cuts.find((c) => c.k === p.ei), cars = v.cuts.find((c) => edges[c.k]!.cls !== 'pedestrian'), cut = mine ?? cars ?? v.cuts[0]!;
      if (!mine && served(cut.k, cut.end, cut.s)) continue;
      const k = cut.k, e = edges[k]!, far = cut.end ? e.b : e.a, node = k === p.ei || nodes[p.ni]!.edges.includes(k) ? p.ni : nodes[far]!.signal ? far : p.ni;
      out.push({ node, edge: nodes[node]!.edges.includes(k) ? k : p.ei, signal: nodes[node]!.signal, sound: v.ka && v.kb, L: at(v.a), R: at(v.b), dx: p.m.dx, dz: p.m.dz });
      for (const c of v.cuts) {
        done.push({ k: c.k, end: c.end, s: c.s });
        // lanes of the twin stop where the shared line crosses them
        const m = mouths[c.k]![c.end], f = edges[c.k]!; if (!m || f.cls === 'pedestrian' || c.k === p.ei && c.end === p.end || Math.abs(c.s - m.walk) > 18) continue;
        const h = f.width / 2, [x, z] = at(c.t); m.walk = c.s; m.c = [x, z]; m.L = [x - p.ax * h, z - p.az * h]; m.R = [x + p.ax * h, z + p.az * h];
      }
    }
    done.push({ k: p.ei, end: p.end, s: p.m.walk });
    // a mid-block signal has a single crosswalk: the pieces of street on its far side need no other
    if (kind[p.ni] === 'mid') for (const k of nodes[p.ni]!.edges) for (const end of [0, 1] as const) {
      const m = mouths[k]![end]; if (!m || (end ? edges[k]!.b : edges[k]!.a) !== p.ni) continue;
      const t = (m.c[0] - p.cx) * p.ax + (m.c[1] - p.cz) * p.az; if (p.spans.some((v) => t > v.a - 0.5 && t < v.b + 0.5)) done.push({ k, end, s: m.walk });
    }
  }
  return out.sort((p, q) => p.node - q.node || p.edge - q.edge || p.L[0] - q.L[0]);
}

export const crossLine = (c: Crosswalk): Line => [c.L[0], c.L[1], c.R[0], c.R[1]];
