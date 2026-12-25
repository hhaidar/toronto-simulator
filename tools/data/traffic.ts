/**
 * Signs for the traffic. Who has to stop, which turn is forbidden and when, how fast, where lorries may not go, where a safety zone begins and
 * where a camera watches a red light stands in the City's own lists (rules.json); the rest follows from what the streets allow: one way, no entry,
 * bicycle lanes, islands to be passed on the right, works. Called by roadsigns.ts when the names of the streets hang.
 */
import type { RoadEdge, StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { plateSize } from '../../src/world/roadsigns-types.ts';
import type { Hanger, Hanging } from './hanger.ts';
import { clean, type RuleMap, type RulesFile } from './rules.ts';
import { lineLen, PointGrid, pointAt } from './streets-geom.ts';

type V2 = [number, number];
interface Leg { ei: number; end: 0 | 1; e: RoadEdge; /** away from the crossing */ d: V2; L: number; /** Do cars arrive here, may they drive in? */ comes: boolean; goes: boolean }
const RANK: Record<string, number> = { motorway: 6, primary: 5, secondary: 4, tertiary: 3, residential: 2, service: 1, pedestrian: 0 };
const dot = (a: V2, b: V2): number => a[0] * b[0] + a[1] * b[1], right = (d: V2): V2 => [-d[1], d[0]], back = (d: V2): V2 => [-d[0], -d[1]], noise = (a: number, b: number): number => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };

/** Where somebody drives to: N, S, E or W. */
const compass = (d: V2): string => (Math.abs(d[0]) > Math.abs(d[1]) ? (d[0] > 0 ? 'E' : 'W') : d[1] > 0 ? 'S' : 'N');

export function hangTraffic(c: Hanging, h: Hanger, law: RulesFile, map: RuleMap): void {
  const { site, R, tally } = c, { streets, road, land } = site, { near, mount, onArm } = h;

  // ---- the net -----------------------------------------------------------------------------------------------------------------------------------
  const len = streets.edges.map((e) => lineLen(e.pts)), inMap = (x: number, z: number): boolean => x > WORLD.minX + 6 && x < WORLD.maxX - 6 && z > WORLD.minZ + 6 && z < WORLD.maxZ - 6;
  /** `s` metres from one end of an edge: place, and the direction away from that end. */
  const along = (ei: number, end: 0 | 1, s: number): { p: V2; d: V2 } => { const e = streets.edges[ei]!, q = pointAt(e.pts, end ? len[ei]! - s : s); return { p: [q.x, q.z], d: end ? [-q.dx, -q.dz] : [q.dx, q.dz] }; };
  const legsOf = (n: number): Leg[] => streets.nodes[n]!.edges.flatMap((ei) => { const e = streets.edges[ei]!, end: 0 | 1 = e.a === n ? 0 : 1, L = len[ei]!; if (e.cls === 'pedestrian' || (e.elev && Math.max(...e.elev) > 0.6 && e.elev[end ? e.elev.length - 1 : 0]! > 0.3)) return []; const a = along(ei, end, Math.min(4, L * 0.3)).p, b = along(ei, end, Math.min(20, L)).p, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [{ ei, end, e, L, d: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] as V2, comes: end ? e.fwd > 0 : e.back > 0, goes: end ? e.back > 0 : e.fwd > 0 }]; });
  /** From the middle of the road to the pavement on one side, and a little further: where a post stands. */
  const kerb = (p: V2, side: V2, max = 16, set = 0.42): V2 | null => { for (let t = 0.6; t < max; t += 0.15) { const x = p[0] + side[0] * t, z = p[1] + side[1] * t; if (!road.inside(x, z)) return land.inside(x + side[0] * set, z + side[1] * set) ? [x + side[0] * set, z + side[1] * set] : null; } return null; };
  // streets with two carriageways: each is one way, but nobody needs to be told
  const lone = new PointGrid<number>(20); streets.edges.forEach((e, i) => { if (e.name && (!e.back || !e.fwd)) for (let s = 5; s < len[i]!; s += 15) { const q = pointAt(e.pts, s); lone.add(q.x, q.z, i); } });
  const twin = streets.edges.map((e, i) => { if (!e.name || (e.back && e.fwd)) return false; const m = pointAt(e.pts, len[i]! / 2), k = e.back ? -1 : 1; for (const q of lone.within(m.x, m.z, 55)) { const o = streets.edges[q.v]!; if (q.v === i || o.name !== e.name) continue; const w = pointAt(o.pts, len[q.v]! / 2); if ((w.dx * m.dx + w.dz * m.dz) * (o.back ? -1 : 1) * k < -0.6) return true; } return false; });
  const bars = new PointGrid<number>(12); for (const m of streets.markings) if (m.t === 2 && m.p.length >= 8) bars.add((m.p[0]! + m.p[2]! + m.p[4]! + m.p[6]!) / 4, (m.p[1]! + m.p[3]! + m.p[5]! + m.p[7]!) / 4, 1);
  /** How far from the crossing its stop bar lies. */
  const barAt = (n: number, l: Leg): number => { const o = streets.nodes[n]!; let s = 0; for (const q of bars.within(o.x, o.z, 30)) { const x = q.x - o.x, z = q.z - o.z, a = x * l.d[0] + z * l.d[1], b = Math.abs(x * l.d[1] - z * l.d[0]); if (a > 1.5 && a < 28 && b < l.e.width / 2 + 1 && b < a * 1.2 && (!s || a < s)) s = a; } return s; };
  const signalsOf = new Map<string, number[]>(); streets.signals.forEach((q, i) => { const k = `${q[3]}|${q[4]}`, l = signalsOf.get(k); if (l) l.push(i); else signalsOf.set(k, [i]); });
  const main = (e: RoadEdge): boolean => RANK[e.cls]! >= 4 && e.cls !== 'motorway';
  // what the by-law says about each crossing, and how fast one may go along each street
  const byNode = <T extends readonly [string[], ...unknown[]]>(l: readonly T[]): Map<number, T[]> => { const m = new Map<number, T[]>(); for (const q of l) for (const n of map.nodes(q[0])) { const a = m.get(n); if (a) a.push(q); else m.set(n, [q]); } return m; }, lawStops = byNode(law.stops), lawTurns = byNode(law.turns);
  const pace = new Map<string, [number, number, number][]>(); for (const [name, a, b, v] of law.speed) { const q = map.stretch(name, a, b); if (q) pace.set(name, [...(pace.get(name) ?? []), [...q, v]]); }
  /** Limit at a place; the City drives 30 in its side streets and 40 on the others downtown. */
  const limit = (e: RoadEdge, p: V2): number => { const n = clean(e.name), v = p[map.axisOf(n) === 'x' ? 0 : 1]; let best = 0, L = 1e9; for (const [lo, hi, k] of pace.get(n) ?? []) if (v > lo - 5 && v < hi + 5 && hi - lo < L) { L = hi - lo; best = k; } return best || (/Lake Shore/.test(n) ? 50 : RANK[e.cls]! >= 3 ? 40 : 30); };
  /** Where the kerbs on both sides of a street begin, metres from the crossing. */
  const mouth = (l: Leg): number => { const r = right(l.d); for (let t = 3; t < Math.min(20, l.L * 0.6); t += 0.5) { const q = along(l.ei, l.end, t); if (kerb(q.p, r, l.e.width / 2 + 1.8, 0.1) && kerb(q.p, back(r), l.e.width / 2 + 1.8, 0.1)) return t; } return 0; };

  // ---- crossings ---------------------------------------------------------------------------------------------------------------------------------
  streets.nodes.forEach((node, n) => {
    if (!inMap(node.x, node.z)) return; const legs = legsOf(n); if (legs.length < 2) return; const dead = (l: Leg): boolean => l.comes && !l.goes && !twin[l.ei]; // open only towards the crossing
    // who has to stop
    if (!node.signal && legs.length > 2) {
      const told = lawStops.get(n), comers = legs.filter((l) => l.comes), stops = (told ? comers.filter((l) => told.some(([, who, dir]) => clean(l.e.name) === who && (!dir || dir.includes(compass(back(l.d)))))) : comers).map((l) => ({ l, s: barAt(n, l) || (told ? mouth(l) : 0) })).filter((q) => q.s > 0), all = comers.length > 2 && stops.length === comers.length; if (stops.length) tally(told ? 'crossings that stop by the list' : 'crossings that stop by their bars');
      for (const { l, s } of stops) for (const side of l.e.width > 9.5 && !l.goes ? [1, -1] : [1]) { const q = along(l.ei, l.end, Math.min(s + 0.7, l.L - 1)), r = right(back(l.d)), at = kerb(q.p, [r[0] * side, r[1] * side]); if (at && mount([R() < 0.3 ? 'stop|old' : 'stop|new', ...(all ? ['allway'] : [])], at, l.d, { reach: 4.5 })) tally(all ? 'all-way stops' : 'stops'); else tally('stops without room'); }
    }
    // one way: arrows for those who cross, and a red disc at the wrong end
    for (const q of c.corners(n)) for (const A of q.arms) {
      const own = legs.filter((l) => A.edges.includes(l.ei)); if (!own.length || own.some((l) => l.comes && l.goes)) continue; const goes = own.every((l) => l.goes), comes = own.every((l) => l.comes); if (goes === comes) continue; const pair = twin[own[0]!.ei]!, luck = noise(q.p[0], q.p[1]);
      if (goes ? luck > (pair ? 0.35 : main(own[0]!.e) ? 1 : 0.75) : pair || luck > 0.35) continue; const k = (node.x - q.p[0]) * A.d[0] + (node.z - q.p[1]) * A.d[1], v: V2 = [node.x - q.p[0] - A.d[0] * k, node.z - q.p[1] - A.d[1] * k], l = Math.hypot(...v); if (l < 1) continue; const look: V2 = [v[0] / l, v[1] / l], run = goes ? A.d : back(A.d), seen = right(back(look));
      if (mount([`oneway|${dot(run, seen) > 0 ? 'r' : 'l'}`], q.p, look, { reach: 9 })) tally('one way');
    }
    for (const l of legs) if (dead(l) && legs.some((o) => o !== l && o.comes)) {
      const r = right(l.d), s = mouth(l); if (!s) continue;
      const q = along(l.ei, l.end, s + 0.8), contra = l.e.bike && RANK[l.e.cls]! < 4; for (const side of l.e.width > 8.5 || main(l.e) ? [1, -1] : [1]) { const at = kerb(q.p, [r[0] * side, r[1] * side]); if (at && mount(contra ? ['noentry', 'bikex'] : ['noentry'], at, back(l.d), { reach: 5 })) tally('no entry'); }
    }
    // turns: first what the by-law forbids, then what the one-way streets make impossible
    const told = lawTurns.get(n); if (node.signal || told) for (const l of legs) {
      if (!l.comes || l.e.cls === 'motorway') continue; const t = back(l.d), r = right(t), poles = node.signal ? (signalsOf.get(`${n}|${l.ei}`) ?? []) : [], to = (min: (o: Leg) => boolean): Leg[] => legs.filter((o) => o !== l && min(o)), left = to((o) => dot(o.d, r) < -0.6), rights = to((o) => dot(o.d, r) > 0.6), luck = noise(node.x + l.d[0] * 9, node.z + l.d[1] * 9), shut = (g: Leg[]): boolean => g.length > 0 && g.every(dead);
      const say = (arm: string[], pole: string[][]): void => { arm.forEach((id, i) => { const s = poles[i % Math.max(1, poles.length)]; if (s !== undefined && onArm(s, id)) tally('over the road'); }); for (const ids of pole) { let ok = false; for (const s of poles) { const [x, z, yaw] = streets.signals[s]!; if ((ok = mount(ids, [x, z], [-Math.sin(yaw), -Math.cos(yaw)], { signal: s, party: false }))) break; } if (!ok) { const q = along(l.ei, l.end, Math.min((barAt(n, l) || mouth(l) || 8) + 2, l.L * 0.6)), at = kerb(q.p, r); ok = !!at && mount(ids, at, l.d, { reach: 9 }); } tally(ok ? 'turns' : 'turns without room'); } };
      const at = compass(t), mine = (told ?? []).filter((q) => q[1].includes(at)), find = (w: string) => mine.find((q) => q[2].includes(w)), L = find('L'), T = find('T'), RT = find('R'), U = find('U'), tab = (q?: string): string[] => (q ? [`tab|k|${q}`] : []), sign = (w: string, q: (typeof mine)[number]): string[] => (q[3] === 'RED' ? [`ban|${w}`, 'tab|w|ON RED', ...tab(q[4])] : [q[3] ? `ban|${w}|${q[3]}` : `ban|${w}`, ...tab(q[4])]);
      if (T && L && !T[3] && !L[3]) { say(['ban|thru', 'ban|left'], [['must|right', 'tab|k|TTC & BICYCLES;EXCEPTED'], ...(/TAXI/.test(T[4] ?? '') ? [['ban|thru', 'tab|k|TAXIS EXCEPTED;10 PM – 5 AM']] : [])]); if (RT) say([], [sign('right', RT)]); continue; } // King Street is for its streetcars: everybody else turns right at the next signal
      if (T) say(T[3] ? [] : ['ban|thru'], [sign('thru', T)]); if (L) say(L[3] ? [] : ['ban|left'], [sign('left', L)]); else if (node.signal && shut(left)) say(luck < 0.7 ? ['ban|left'] : [], [['ban|left']]); if (RT) say([], [sign('right', RT)]); else if (node.signal && shut(rights)) say([], [['ban|right']]); if (U && !L) say([], [sign('uturn', U)]);
    }
    // into the side streets: how fast, no way out
    const big = legs.some((l) => RANK[l.e.cls]! >= 3); if (big) for (const l of legs) if (l.goes && l.e.cls === 'residential' && l.e.name && l.L > 45) {
      const luck = noise(node.z + l.d[0] * 7, node.x + l.d[1] * 7), far = streets.nodes[l.end ? l.e.a : l.e.b]!, r = right(l.d), put = (ids: string[], s: number): void => { const q = along(l.ei, l.end, s), at = kerb(q.p, r); if (at && mount(ids, at, back(l.d), { reach: 5 })) tally(ids[0]!.split('|')[0]!); }, v = limit(l.e, along(l.ei, l.end, 20).p);
      if (far.edges.length === 1 && inMap(far.x, far.z)) put(['noexit'], 9); if (luck < (v < 40 ? 0.6 : 0.25)) put([`max|${v}`, 'tab|w|BEGINS'], 14 + luck * 12);
    }
  });

  // ---- along the streets -----------------------------------------------------------------------------------------------------------------------------
  const speeds = new PointGrid<string>(40), lanes = new PointGrid<string>(40);
  streets.edges.forEach((e, ei) => {
    if (e.elev || e.cls === 'motorway' || e.cls === 'pedestrian' || !e.name) return; const L = len[ei]!; if (L < 34) return;
    for (const end of [0, 1] as const) { // seen by those who drive away from this end
      if (!(end ? e.back : e.fwd)) continue; const from = along(ei, end, 0).p, way = `${e.name}|${Math.round(Math.atan2(...along(ei, end, L / 2).d) * 1.3)}`, put = (ids: string[], s: number, g: PointGrid<string> | null, gap: number, k: string): void => { const q = along(ei, end, s); if (!inMap(...q.p) || (g && [...g.within(q.p[0], q.p[1], gap)].some((o) => o.v === way)) || near.any(q.p[0], q.p[1], 7)) return; const at = kerb(q.p, right(q.d)); if (!at || !mount(ids, at, back(q.d), { reach: g ? 19 : 9 })) return; g?.add(q.p[0], q.p[1], way); tally(k); };
      if (RANK[e.cls]! >= 3) put([`max|${limit(e, along(ei, end, L / 2).p)}`], Math.min(26 + noise(...from) * 14, L * 0.6), speeds, 380, 'speed limits');
      if (e.bike) put(['bike|lane'], Math.min(16 + noise(from[1], from[0]) * 30, L * 0.55), lanes, 300, 'bicycle lanes');
    }
  });
  // stretches out of the by-law: lorries, safety zones and humps are announced where one drives into them
  const enter = (name: string, a: string, b: string, f: (ei: number, end: 0 | 1, last: boolean) => void): void => {
    const q = map.stretch(name, a, b); if (!q) return; const ax = map.axisOf(name) === 'x' ? 0 : 1; streets.edges.forEach((e, ei) => { if (clean(e.name) !== name || e.elev || e.cls === 'pedestrian' || len[ei]! < 16) return; for (const end of [0, 1] as const) { if (!(end ? e.back : e.fwd)) continue; const p = along(ei, end, 0).p[ax], w = along(ei, end, len[ei]!).p[ax], up = w > p, first = Math.abs(p - (up ? q[0] : q[1])) < 16, last = Math.abs(w - (up ? q[1] : q[0])) < 16; if (Math.min(p, w) > q[0] - 16 && Math.max(p, w) < q[1] + 16 && (first || last)) { if (first) f(ei, end, false); if (last) f(ei, end, true); } } });
  }, beside = (ids: string[], ei: number, end: 0 | 1, s: number, k: string): void => { const q = along(ei, end, Math.max(4, Math.min(s, len[ei]! - 4))), at = kerb(q.p, right(q.d)); if (at && inMap(...q.p) && mount(ids, at, back(q.d), { reach: 12 })) tally(k); };
  for (const [name, a, b, when] of law.trucks) enter(name, a, b, (ei, end, last) => { if (!last) beside([when ? `ban|truck|${when}` : 'ban|truck'], ei, end, 13, 'no lorries'); });
  for (const [name, a, b] of law.safety) enter(name, a, b, (ei, end, last) => beside(['safety', `tab|w|${last ? 'ENDS' : 'BEGINS'}`], ei, end, last ? len[ei]! - 12 : 18, 'safety zones'));
  for (const [name, a, b] of law.humps) enter(name, a, b, (ei, end, last) => { if (!last) beside(['hump', 'tab|y|MAXIMUM 30 km/h'], ei, end, 24, 'humps'); });
  for (const [x, z, who] of law.cameras) { // before the crossing that it watches, on the greater street
    let n = -1, d = 70; streets.nodes.forEach((o, i) => { const q = Math.hypot(o.x - x, o.z - z); if (o.signal && q < d) { d = q; n = i; } }); if (n < 0) { tally('cameras without a crossing'); continue; } const word = who.split(' ').slice(0, who.startsWith('Lower') || who.startsWith('Lake') ? 2 : 1).join(' '), l = legsOf(n).filter((o) => o.comes), own = l.filter((o) => o.e.name.startsWith(word)), top = Math.max(...l.map((o) => RANK[o.e.cls]!)); for (const o of own.length ? own : l.filter((q) => RANK[q.e.cls] === top)) beside(['redlight'], o.ei, o.end ? 0 : 1, o.L - Math.min(44, o.L * 0.7), 'cameras');
  }
  // islands: a post at each end tells to keep right of them, with stripes below
  for (const p of streets.road) for (const h of p.holes ?? []) {
    let cx = 0, cz = 0; const m = h.length / 2; for (let i = 0; i < m; i++) { cx += h[i * 2]! / m; cz += h[i * 2 + 1]! / m; } let xx = 0, zz = 0, xz = 0; for (let i = 0; i < m; i++) { const x = h[i * 2]! - cx, z = h[i * 2 + 1]! - cz; xx += x * x; zz += z * z; xz += x * z; } const a = 0.5 * Math.atan2(2 * xz, xx - zz), u: V2 = [Math.cos(a), Math.sin(a)]; let lo = 1e9, hi = -1e9, wide = 0; for (let i = 0; i < m; i++) { const x = h[i * 2]! - cx, z = h[i * 2 + 1]! - cz, s = x * u[0] + z * u[1]; lo = Math.min(lo, s); hi = Math.max(hi, s); wide = Math.max(wide, Math.abs(x * u[1] - z * u[0])); }
    if (hi - lo < 14 || wide > 11 || (hi - lo) / wide < 4 || !inMap(cx, cz)) continue;
    for (const k of [1, -1]) { let s = k > 0 ? hi : -lo, ok = false; for (let t = 0.3; t < 4 && !ok; t += 0.15) { const x = cx + u[0] * k * (s - t), z = cz + u[1] * k * (s - t); if (land.inside(x, z) && road.near(x, z, 0.36).d === Infinity) { s -= t; ok = true; } } if (!ok) continue; const at: V2 = [cx + u[0] * k * s, cz + u[1] * k * s], look: V2 = [u[0] * k, u[1] * k]; if (near.any(at[0], at[1], 9)) continue; if (mount(['keep', 'hazard|r'], at, look, { reach: 2.6, low: 1.15, tight: true })) tally('islands'); }
  }
  // works: before the hoardings, for both directions
  const sites: V2[] = []; for (const [id, x, z] of streets.furniture) if ((id === 'tower_crane' || id === 'hoarding') && inMap(x, z) && !sites.some((s) => Math.hypot(s[0] - x, s[1] - z) < 75)) sites.push([x, z]);
  const spots = new PointGrid<number>(12); streets.edges.forEach((e, i) => { if (!e.elev && e.name && RANK[e.cls]! >= 2 && e.cls !== 'motorway') for (let s = 0; s < len[i]!; s += 5) { const q = pointAt(e.pts, s); spots.add(q.x, q.z, i); } });
  /** Along the street nearest to (x, z), `s` metres before that place, for each direction. */
  const before = (x: number, z: number, max: number, s: number, f: (at: V2, look: V2) => void, name?: RegExp): void => { let b: { v: number; d: number } | null = null; for (const q of spots.within(x, z, max)) if ((!name || name.test(streets.edges[q.v]!.name)) && (!b || q.d < b.d)) b = q; if (!b) return; const e = streets.edges[b.v]!, L = len[b.v]!; let s0 = 0, d0 = 1e9; for (let t = 0; t <= L; t += 2) { const q = pointAt(e.pts, t), d = Math.hypot(q.x - x, q.z - z); if (d < d0) { d0 = d; s0 = t; } } for (const k of [1, -1]) { if (!(k > 0 ? e.fwd : e.back)) continue; const q = pointAt(e.pts, Math.max(4, Math.min(L - 4, s0 - k * s))), d: V2 = [q.dx * k, q.dz * k], at = kerb([q.x, q.z], right(d)); if (at) f(at, back(d)); } };
  sites.forEach(([x, z], i) => before(x, z, 34, 32, (at, look) => { if (near.any(at[0], at[1], 6)) return; if (mount(i % 3 === 1 ? ['works|CONSTRUCTION;AHEAD'] : ['work'], at, look, { reach: 9 })) tally('works'); }));
  for (const [x, z] of c.schools) { before(x, z, 90, 45, (at, look) => { if (mount(['school'], at, look, { reach: 12 })) tally('schools'); }); }

  // ---- where to --------------------------------------------------------------------------------------------------------------------------------------
  // street, place, direction of travel (east, south), sheets
  const WAYS: [name: RegExp, x: number, z: number, dx: number, dz: number, ids: string[]][] = [
    [/^Spadina/, -1140, 180, 0, 1, ['guide|Gardiner Expwy;West   QEW|up|1.9']], [/^York/, -60, 70, 0, 1, ['guide|Gardiner Expwy;East   DVP|up|1.9']], [/^(Lower )?Jarvis/, 800, 60, 0, 1, ['guide|Gardiner Expwy;West   QEW|right|2.2']], [/^University/, -300, -30, 0, 1, ['guide|Gardiner Expwy|up|2.1']], [/^Lake Shore/, 520, 330, -1, 0, ['guide|Gardiner Expwy;West|right|2.1']],
    [/^Front/, -180, 145, -1, 0, ['blue|CN Tower|up', 'blue|Rogers Centre|up', 'blue|Aquarium|up']], [/^Front/, 30, 145, 1, 0, ['blue|Hockey Hall of Fame|up', 'blue|St. Lawrence Market|up']], [/^Bay/, 74, -330, 0, -1, ['blue|City Hall|up', 'blue|Eaton Centre|up']], [/^Yonge/, 308, -330, 0, 1, ['blue|Union Station|right', 'blue|Hockey Hall of Fame|up']], [/^Queen/, -380, -539, 1, 0, ['blue|City Hall|up', 'blue|Eaton Centre|up']], [/^Queen/, -200, -539, -1, 0, ['blue|Art Gallery|right']], [/^Dundas/, -230, -1020, -1, 0, ['blue|Art Gallery|up', 'blue|Chinatown|up']], [/^King/, -500, -160, 1, 0, ['blue|Roy Thomson Hall|up', 'blue|Union Station|right']], [/^Spadina/, -1140, -560, 0, -1, ['blue|Chinatown|up', 'blue|Kensington Market|left']], [/^Bremner/, -250, 330, -1, 0, ['blue|CN Tower|up', 'blue|Rogers Centre|up']], [/^Bay/, 74, 420, 0, 1, ['blue|Island Ferries|up', 'blue|Waterfront|up']], [/^Queens Quay/, -300, 733, 1, 0, ['blue|Island Ferries|up']], [/^Church/, 603, -250, 0, 1, ['blue|St. Lawrence Market|up']],
  ];
  for (const [name, x, z, dx, dz, ids] of WAYS) {
    let b: { e: number; s: number; d: number; k: number } | null = null; streets.edges.forEach((e, i) => { if (!name.test(e.name) || e.elev) return; for (let s = 8; s < len[i]! - 8; s += 3) { const q = pointAt(e.pts, s), d = Math.hypot(q.x - x, q.z - z), k = q.dx * dx + q.dz * dz > 0 ? 1 : -1; if (Math.abs(q.dx * dx + q.dz * dz) < 0.7 || !(k > 0 ? e.fwd : e.back)) continue; if (d < 130 && (!b || d < b.d)) b = { e: i, s, d, k }; } });
    const q = b as { e: number; s: number; k: number } | null; if (!q) { tally('ways without a street'); continue; } const e = streets.edges[q.e]!, w = plateSize(ids[0]!)[0]; let done = false;
    for (const o of [0, 8, -8, 16, -16, 26, -26]) { const s = q.s + o; if (done || s < 6 || s > len[q.e]! - 6) continue; const m = pointAt(e.pts, s), d: V2 = [m.dx * q.k, m.dz * q.k], at = kerb([m.x, m.z], right(d)); if (at && mount(ids, at, back(d), { reach: 9, off: w > 0.7 ? w / 2 - 0.12 : 0, low: 2.5, party: false })) done = true; }
    tally(done ? 'where to' : 'where to: no room');
  }
}
