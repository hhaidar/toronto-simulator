/**
 * Railway and streetcar tracks as one net: which track goes on into which, and where they cross, comes from OpenStreetMap (its tracks share a point at every switch and crossing, it
 * knows what lies under bridges and in tunnels, and it is newer); where exactly the rails lie comes from the City's survey, wherever that has the same track. The survey alone will not do:
 * it is drawn from the air in 2021, so it has gaps of up to 150 m under bridges, stops short of switches, and still shows the old tracks of Adelaide, Richmond and Wellington Street.
 *
 * Out of it come long lines that end only where a real track ends or where they meet another one, and then both have a point there.
 */
import { PointGrid, lineLen, median, pointAt, resample, reverse, simplifyLine, type Line } from './streets-geom.ts';
import { wayLine, type Osm, type OsmWay, type Tags } from './streets-osm.ts';

/** `low` = in a tunnel. */
export interface Track { pts: Line; low: boolean }
export interface TrackKind {
  /** The City's name for it. */ code: string;
  /** Is this way of the map such a track, one that lies there? 'if surveyed' = only if the City has it too. */ want(t: Tags): boolean | 'if surveyed';
  /** Metres: the map lies this much too far north; how far the survey may be from there and still be the same track; half a window over which the difference is evened out; distance of the points a curve is made of; what may be left out of a line. */
  shift: number; match: number; soft: number; step: number; tol: number;
  /** Waves shorter than this (m) are not in the track but in its survey. */ calm: number;
  /** How far one looks along a track to see where it is going (m), and how much it may turn at a switch (radians). */ look: number; turn: number;
}
export const TRAM: TrackKind = {
  code: '2004', shift: 0.88, match: 1.6, soft: 5, step: 1, tol: 0.02, calm: 7, look: 5, turn: 0.5,
  // tracks without service count as long as they lie there; 'abandoned' ones are gone (notes of 2023 and 2024: "second track removed, smooth asphalt"). Queen Street between Bay and Victoria is dug up for the Ontario Line, here it is as before.
  want: (t) => t.tunnel !== 'yes' && (t.railway === 'tram' || (t.railway === 'disused' && t['disused:railway'] === 'tram') || (t.railway === 'construction' && t.construction === 'tram')),
};
export const RAIL: TrackKind = {
  code: '2001', shift: 0.88, match: 0.75, soft: 24, step: 4, tol: 0.03, calm: 45, look: 14, turn: 0.2,
  // the southern tracks of Union Station are being laid anew ('construction'): they stay where they were, also below the square beside the stadium, which the map calls a tunnel. (Not the 75 m beside Dufferin Street that touch no other track yet: construction=rail)
  want: (t) => (t.railway === 'rail' ? t.gauge === undefined || t.gauge === '1435' : t.railway === 'construction' && t.gauge === '1435' && !t.construction && !t['construction:railway'] ? t.tunnel === 'yes' || 'if surveyed' : false),
};

/** The survey's own points for a curve that the map draws so far off that the wrong one would be found from there: from Victoria Street into Queen Street, north-east corner. */
const REDRAWN: Record<number, Line> = { 670570783: [406.38, -544.82, 406.45, -544.12, 406.65, -543.04, 406.95, -541.99, 407.34, -540.96, 407.83, -539.98, 408.4, -539.04, 409.05, -538.16, 409.78, -537.34, 410.58, -536.59, 411.45, -535.92, 412.38, -535.33, 413.35, -534.83, 414.37, -534.41, 415.29, -534.13, 416.3, -533.72] };

/**
 * Where the survey is wrong and the map right, from one of its points to another. College Street between Bathurst Street and Spadina Avenue: the survey has both tracks up to 1.9 m too far
 * north, beside the concrete bed they lie in, and not in the middle between its own kerbs. (The bed was measured every 14 m in Ontario's air photo of 2023: its middle is always 0.2 m south of the map's.)
 */
const AS_MAPPED: [from: number, to: number][] = [[6373975023, 6373975012], [6373975069, 6373975058]];
/** There the map lies this much too far north; beyond both ends it goes over into the survey on this many metres. */
const MAPPED = { shift: 0.2, ease: 20 };

interface Half { edge: number; end: 0 | 1 }
interface Edge { refs: number[]; way: OsmWay; low: boolean }

/** `skip`: places whose tracks a landmark lays itself. */
export function trackNet(osm: Osm, survey: Line[], kind: TrackKind, skip: (x: number, z: number) => boolean = () => false): Track[] {
  const city = new PointGrid<[number, number]>(4); // points of the survey, each with its direction
  for (const l of survey) for (let i = 2; i < l.length; i += 2) { const ax = l[i - 2]!, az = l[i - 1]!, L = Math.hypot(l[i]! - ax, l[i + 1]! - az); if (L < 1e-3) continue; const dx = (l[i]! - ax) / L, dz = (l[i + 1]! - az) / L, n = Math.max(1, Math.ceil(L)); for (let k = 0; k < n; k++) { const s = ((k + 0.5) / n) * L; city.add(ax + dx * s, az + dz * s, [dx, dz]); } }
  /** How far to the right of a point the same track lies in the survey, or NaN. `like` = cosine of the angle they may differ by. */
  const aside = (x: number, z: number, dx: number, dz: number, r: number, like = 0.97): number => { let best = NaN; for (const h of city.within(x, z, r + 0.8)) { if (Math.abs(h.v[0] * dx + h.v[1] * dz) < like) continue; const along = (h.x - x) * dx + (h.z - z) * dz; if (Math.abs(along) > 0.8) continue; const w = Math.sign(h.v[0] * dx + h.v[1] * dz), o = -(h.x - x - h.v[0] * w * along) * dz + (h.z - z - h.v[1] * w * along) * dx; if (Math.abs(o) <= r && !(Math.abs(o) >= Math.abs(best))) best = o; } return best; };
  const surveyed = (w: OsmWay): boolean => { const q = resample(wayLine(osm, w), 3); let n = 0, hit = 0; for (let i = 2; i < q.length; i += 2) { const dx = q[i]! - q[i - 2]!, dz = q[i + 1]! - q[i - 1]!, L = Math.hypot(dx, dz) || 1; n++; if (!Number.isNaN(aside(q[i]!, q[i + 1]! + kind.shift, dx / L, dz / L, 1.6))) hit++; } return hit > n * 0.6; };

  // ---- edges between the points where tracks meet or end
  const ways = osm.ways.flatMap((w) => { const ok = kind.want(w.tags); if (!ok || (ok === 'if surveyed' && !surveyed(w))) return []; const refs = w.refs.filter((r) => osm.pos.has(r)); return refs.length > 1 && !skip(...osm.pos.get(refs[0]!)!) && !skip(...osm.pos.get(refs.at(-1)!)!) ? [{ w, refs }] : []; });
  const deg = new Map<number, number>(); for (const { refs } of ways) refs.forEach((r, i) => deg.set(r, (deg.get(r) ?? 0) + (i === 0 || i === refs.length - 1 ? 1 : 2)));
  const edges: Edge[] = [], touch = new Map<number, Half[]>();
  for (const { w, refs } of ways) for (let a = 0, i = 1; i < refs.length; i++) if (i === refs.length - 1 || deg.get(refs[i]!) !== 2) { const id = edges.push({ refs: refs.slice(a, i + 1), way: w, low: w.tags.tunnel === 'yes' && w.tags.railway === 'rail' }) - 1; for (const end of [0, 1] as const) { const k = end ? refs[i]! : refs[a]!; (touch.get(k) ?? touch.set(k, []).get(k)!).push({ edge: id, end }); } a = i; }
  const at = (id: number): [number, number] => { const p = osm.pos.get(id)!; return [p[0], p[1] + kind.shift]; };
  const raw = edges.map((e) => e.refs.flatMap(at)), key = (h: Half) => h.edge * 2 + h.end;
  /** Direction in which one leaves a joint along an edge. */
  const leave = (h: Half): [number, number] => { const l = h.end ? reverse(raw[h.edge]!) : raw[h.edge]!, p = pointAt(l, Math.min(kind.look, lineLen(l))), dx = p.x - l[0]!, dz = p.z - l[1]!, L = Math.hypot(dx, dz) || 1; return [dx / L, dz / L]; };
  // ---- at every joint each track goes on into the straightest other one; one that the map draws in one go comes first
  const next = new Map<number, Half>(), kin = new Map<number, Half>();
  for (const all of touch.values()) {
    const pairs: { a: Half; b: Half; c: number }[] = [], d = all.map(leave);
    all.forEach((a, i) => { for (let j = i + 1; j < all.length; j++) { const b = all[j]!, turn = Math.acos(Math.max(-1, Math.min(1, -(d[i]![0] * d[j]![0] + d[i]![1] * d[j]![1])))), A = edges[a.edge]!.way, B = edges[b.edge]!.way; if (all.length > 2 && turn > kind.turn) continue; pairs.push({ a, b, c: turn + (A === B ? 0 : 0.12) + (!A.tags.service === !B.tags.service ? 0 : 0.12) }); } });
    pairs.sort((p, q) => p.c - q.c); for (const { a, b } of pairs) if (!next.has(key(a)) && !next.has(key(b))) { next.set(key(a), b); next.set(key(b), a); }
    // a track that ends here leaves in the direction of the one it comes out of
    all.forEach((a, i) => { if (next.has(key(a)) || all.length < 2) return; let best = -1, bc = Math.cos(kind.turn * 1.4); all.forEach((_, j) => { const c = j === i ? -1 : -(d[i]![0] * d[j]![0] + d[i]![1] * d[j]![1]); if (c > bc) { bc = c; best = j; } }); if (best >= 0) kin.set(key(a), all[best]!); });
  }

  // ---- chains of edges
  interface Chain { refs: number[]; /** of each piece between two of them */ way: number[]; low: boolean[]; /** where it leaves another track: a point of that one before and after */ pre?: [number, number]; post?: [number, number] }
  const used = new Uint8Array(edges.length), chains: Chain[] = [], before = (h: Half | undefined): [number, number] | undefined => { if (!h) return undefined; const l = h.end ? reverse(raw[h.edge]!) : raw[h.edge]!, p = pointAt(l, Math.min(kind.look, lineLen(l))); return [p.x, p.z]; };
  const run = (h0: Half): void => { // out of its end h0 along the edge and on
    const c: Chain = { refs: [], way: [], low: [], pre: before(kin.get(key(h0))) }; let h = h0;
    for (;;) { used[h.edge] = 1; const e = edges[h.edge]!, r = h.end ? e.refs.slice().reverse() : e.refs; r.forEach((v, i) => { if (i || !c.refs.length) c.refs.push(v); if (i) { c.low.push(e.low); c.way.push(e.way.id); } }); const far: Half = { edge: h.edge, end: h.end ? 0 : 1 }, n = next.get(key(far)); if (!n || used[n.edge]) { c.post = n ? undefined : before(kin.get(key(far))); break; } h = n; }
    chains.push(c);
  };
  edges.forEach((_, i) => { for (const end of [0, 1] as const) if (!used[i] && !next.has(i * 2 + end)) run({ edge: i, end }); }); edges.forEach((_, i) => { if (!used[i]) run({ edge: i, end: 0 }); }); // (what is left are rings)

  // ---- a smooth line through the points of the map, laid onto the survey
  interface Smooth { p: Line; n: Line; /** sample of each point of the map */ at: number[]; off: number[]; /** Is the survey near? */ sure: boolean[]; /** …anywhere? */ some: boolean; low: boolean[] }
  const smooth = (c: Chain): Smooth => {
    const g: Line = [], own: number[] = [], low: boolean[] = [], q = c.refs.map(at), redo = REDRAWN[c.way[0]!]; if (redo) { const line = q.flat(), L = lineLen(line), own = Math.hypot(redo[0]! - q[0]![0], redo[1]! - q[0]![1]) < Math.hypot(redo[0]! - q.at(-1)![0], redo[1]! - q.at(-1)![1]) ? redo : reverse(redo); for (let i = 1, s = 0; i < q.length - 1; i++) { s += Math.hypot(line[i * 2]! - line[i * 2 - 2]!, line[i * 2 + 1]! - line[i * 2 - 1]!); const p = pointAt(own, (s / L) * lineLen(own)); q[i] = [p.x, p.z]; } } // a long straight piece gets a point near each end, or the curve beside it would bulge into it
    q.forEach((b, i) => { const a = q[i - 1]; if (a) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), e = kind.look; if (L > e * 3) for (const s of [e, L - e]) { g.push(a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L); low.push(c.low[i - 1]!); } low.push(c.low[i - 1]!); } own.push(g.length / 2); g.push(b[0], b[1]); });
    const N = g.length / 2, P = (i: number): [number, number] => (i < 0 ? c.pre ?? [2 * g[0]! - g[2]!, 2 * g[1]! - g[3]!] : i >= N ? c.post ?? [2 * g[N * 2 - 2]! - g[N * 2 - 4]!, 2 * g[N * 2 - 1]! - g[N * 2 - 3]!] : [g[i * 2]!, g[i * 2 + 1]!]);
    const p: Line = [g[0]!, g[1]!], spot = [0], deep: boolean[] = [];
    for (let i = 1; i < N; i++) { // centripetal Catmull-Rom
      const [a, b, d, e] = [P(i - 2), P(i - 1), P(i), P(i + 1)], t1 = Math.sqrt(Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]))), t2 = t1 + Math.sqrt(Math.max(1e-3, Math.hypot(d[0] - b[0], d[1] - b[1]))), t3 = t2 + Math.sqrt(Math.max(1e-3, Math.hypot(e[0] - d[0], e[1] - d[1]))), n = Math.max(1, Math.round(Math.hypot(d[0] - b[0], d[1] - b[1]) / kind.step));
      for (let k = 1; k <= n; k++) { const t = t1 + ((t2 - t1) * k) / n; for (const j of [0, 1] as const) { const A = (a[j] * (t1 - t) + b[j] * t) / t1, B = (b[j] * (t2 - t) + d[j] * (t - t1)) / (t2 - t1), D = (d[j] * (t3 - t) + e[j] * (t - t2)) / (t3 - t2), E = (A * (t2 - t) + B * t) / t2, F = (B * (t3 - t) + D * (t - t1)) / (t3 - t1); p.push((E * (t2 - t) + F * (t - t1)) / (t2 - t1)); } deep.push(low[i - 1]!); }
      spot.push(p.length / 2 - 1);
    }
    const M = p.length / 2, n: Line = new Array(M * 2), first = p.slice(), ease = MAPPED.ease / kind.step, kept = AS_MAPPED.flatMap(([a, b]) => { const i = c.refs.indexOf(a), j = c.refs.indexOf(b); return i < 0 || j < 0 ? [] : [[spot[own[Math.min(i, j)]!]!, spot[own[Math.max(i, j)]!]!] as const]; });
    /** How far aside the line has to go, point by point: `r` = how far one looks for the survey, `w` = half the window in points. */
    let sure: boolean[] = []; const offsets = (r: number, w: number): number[] => {
      for (let i = 0; i < M; i++) { const a = Math.max(0, i - 1), b = Math.min(M - 1, i + 1), dx = p[b * 2]! - p[a * 2]!, dz = p[b * 2 + 1]! - p[a * 2 + 1]!, L = Math.hypot(dx, dz) || 1; n[i * 2] = -dz / L; n[i * 2 + 1] = dx / L; }
      const look = Math.max(1, Math.round(kind.look / kind.step / 2)), found = Array.from({ length: M }, (_, i) => { if (deep[Math.min(M - 2, i)]) return NaN; const own = kept.find(([a, b]) => i > a - ease && i < b + ease); if (own) return i < own[0] || i > own[1] ? NaN : (first[i * 2]! - p[i * 2]!) * n[i * 2]! + (first[i * 2 + 1]! + MAPPED.shift - kind.shift - p[i * 2 + 1]!) * n[i * 2 + 1]!; const a = Math.max(0, i - look), b = Math.min(M - 1, i + look), bend = n[a * 2]! * n[b * 2]! + n[a * 2 + 1]! * n[b * 2 + 1]!; return aside(p[i * 2]!, p[i * 2 + 1]!, n[i * 2 + 1]!, -n[i * 2]!, r, bend > 0.998 ? 0.999 : 0.97); }); // (where a straight track is missing in the survey, a curve that leaves it is no substitute)
      // where the map lies half way between two tracks, the neighbour's may be the nearer one for some metres (College Street at Elizabeth Street): who jumps over to it and back again was never there
      for (let i = 0, was = NaN; i < M; i++) { const o = found[i]!; if (Number.isNaN(o)) continue; if (Number.isNaN(was) || Math.abs(o - was) < 2) { was = o; continue; } let j = i; while (j < M && !(Math.abs(found[j]! - was) < 1)) j++; if (j < M && (j - i) * kind.step < 40) found.fill(NaN, i, j); else was = o; }
      // the middle value of a stretch, so that a neighbouring track does not pull; then the mean of those; where there is no survey the difference goes over evenly from one side to the other
      const mid = found.map((_, i) => { const v = found.slice(Math.max(0, i - w), i + w + 1).filter((o) => !Number.isNaN(o)); return v.length > w * 0.5 ? median(v) : NaN; }), known = mid.flatMap((o, i) => (Number.isNaN(o) ? [] : [i]));
      sure = mid.map((o) => !Number.isNaN(o)); let k = 0; const full = mid.map((o, i) => { if (!known.length) return 0; if (!Number.isNaN(o)) return o; while (k + 1 < known.length && known[k + 1]! < i) k++; const a = known[k]!, b = known[k + 1]; return i < a || b === undefined ? mid[a]! : mid[a]! + ((mid[b]! - mid[a]!) * (i - a)) / (b - a); });
      return full.map((_, i) => { let s = 0, c2 = 0; for (let j = Math.max(0, i - w); j <= Math.min(M - 1, i + w); j++) { const g2 = w + 1 - Math.abs(j - i); s += full[j]! * g2; c2 += g2; } return s / c2; });
    };
    const w = Math.max(1, Math.round(kind.soft / kind.step)); for (const k of [1, 0.6]) { const rough = offsets(kind.match, Math.max(1, Math.round(w * k))); for (let i = 0; i < M; i++) { p[i * 2]! += n[i * 2]! * rough[i]!; p[i * 2 + 1]! += n[i * 2 + 1]! * rough[i]!; } }
    const off = offsets(0.55, Math.max(1, Math.round(w * 0.4))); // once more from there, closer: curves that the map draws with few points
    return { p, n, at: own.map((o) => spot[o]!), off, sure, some: sure.includes(true), low: deep };
  };
  const S = chains.map(smooth);

  // ---- where tracks share a point it goes to where all of them want it; if they cannot agree the curve gives way to the straight one, and what only the map knows to what was surveyed. Each bends there within a few metres
  const joint = new Map<number, { c: number; i: number }[]>(); chains.forEach((c, ci) => c.refs.forEach((r, k) => { if ((deg.get(r) ?? 0) > 2) (joint.get(r) ?? joint.set(r, []).get(r)!).push({ c: ci, i: S[ci]!.at[k]! }); }));
  /** A point of the finished lines; tracks that meet have the same one. `hold` = how much it wants to stay where it was found. */
  interface Dot { x: number; z: number; x0: number; z0: number; hold: number; bends: { a: Dot; b: Dot; c: Dot; ka: number; kb: number; kc: number; w: number }[] }
  const dot = (x: number, z: number, hold: number): Dot => ({ x, z, x0: x, z0: z, hold, bends: [] }), fix: Map<number, Dot>[] = chains.map(() => new Map());
  const firm = (s: Smooth, i: number): number => { const M = s.p.length / 2, d = Math.max(1, Math.round(kind.look / kind.step / 2)), a = Math.max(0, i - d), b = Math.min(M - 1, i + d), turn = Math.abs(s.n[a * 2]! * s.n[b * 2 + 1]! - s.n[a * 2 + 1]! * s.n[b * 2]!); return ((s.sure[i] ? 1 : s.some ? 0.03 : 0.001) * (i === 0 || i === M - 1 ? 0.02 : 1)) / (0.01 + turn * turn); }; // (a switch lies on the track that goes through)
  for (const l of joint.values()) {
    if (!l.some(({ c, i }) => i === 0 || i === S[c]!.p.length / 2 - 1)) continue; // (tracks that only cross do so wherever they do, see `crossed`)
    let a = 0, b = 0, c = 0, u = 0, v = 0, x = 0, z = 0, sum = 0; for (const { c: ci, i } of l) { const s = S[ci]!, nx = s.n[i * 2]!, nz = s.n[i * 2 + 1]!, w = firm(s, i), X = s.p[i * 2]! + nx * s.off[i]!, Z = s.p[i * 2 + 1]! + nz * s.off[i]!, o = X * nx + Z * nz; a += w * nx * nx; b += w * nx * nz; c += w * nz * nz; u += w * nx * o; v += w * nz * o; x += w * X; z += w * Z; sum += w; }
    // near the mean of their own ideas, on all their lines
    x /= sum; z /= sum; const e = sum * 0.004, A = a + e, C = c + e, det = A * C - b * b, U = u - a * x - b * z, V = v - b * x - c * z; let dx = (U * C - V * b) / det, dz = (V * A - U * b) / det; const far = Math.hypot(dx, dz); if (far > 5) { dx *= 5 / far; dz *= 5 / far; }
    // (where they do not agree the point is free to go where the lines run smoothly)
    let off = 0; for (const { c: ci, i } of l) { const s = S[ci]!, nx = s.n[i * 2]!, nz = s.n[i * 2 + 1]!; off = Math.max(off, Math.abs((x + dx - s.p[i * 2]!) * nx + (z + dz - s.p[i * 2 + 1]!) * nz - s.off[i]!)); }
    const d = dot(x + dx, z + dz, 0.3 / (1 + (off / 0.15) ** 2)); for (const { c: ci, i } of l) fix[ci]!.set(i, d);
  }
  const lines = S.map((s, ci) => {
    const M = s.p.length / 2, p: Line = [], run = [0]; for (let i = 0; i < M; i++) { p.push(s.p[i * 2]! + s.n[i * 2]! * s.off[i]!, s.p[i * 2 + 1]! + s.n[i * 2 + 1]! * s.off[i]!); if (i) run.push(run[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!)); }
    /** Shared points: how far aside the line has to go for them, and where along it they are then. */
    const pins = [...fix[ci]!].sort((a, b) => a[0] - b[0]).map(([i, d]) => { const dx = d.x - p[i * 2]!, dz = d.z - p[i * 2 + 1]!, nx = s.n[i * 2]!, nz = s.n[i * 2 + 1]!; return { i, d, side: dx * nx + dz * nz, s: run[i]! + dx * nz - dz * nx }; });
    const w = Math.max(3, Math.round((kind.soft * 1.5) / kind.step)), fade = (t: number): number => (t >= 1 ? 0 : 1 - t * t * (3 - 2 * t)), all: { i: number; s: number; d: Dot; pin: boolean }[] = pins.map(({ i, s: at2, d }) => ({ i, s: at2, d, pin: true }));
    const from = pins[0]?.i === 0 ? pins[0].s : -1, to = pins.at(-1)?.i === M - 1 ? pins.at(-1)!.s : Infinity, room = kind.step * 0.6;
    for (let i = 0, k = 0; i < M; i++) { // the points between them follow within a few metres; where only the map knows the track they do so all the way
      while (k < pins.length && pins[k]!.i < i) k++; const A = pins[k - 1], B = pins[k]; let side = 0; if (B?.i === i || run[i]! <= from || run[i]! >= to || (A && Math.abs(A.s - run[i]!) < room) || (B && Math.abs(B.s - run[i]!) < room)) continue;
      if (A && B && (B.i - A.i < w * 2 || (!s.sure[A.i] && !s.sure[B.i]))) { const f = fade((i - A.i) / (B.i - A.i)); side = A.side * f + B.side * (1 - f); } else { if (A) side += A.side * fade((i - A.i) / (s.sure[A.i] ? w : w * 4)); if (B) side += B.side * fade((B.i - i) / (s.sure[B.i] ? w : w * 4)); }
      all.push({ i, s: run[i]!, d: dot(p[i * 2]! + s.n[i * 2]! * side, p[i * 2 + 1]! + s.n[i * 2 + 1]! * side, s.sure[i] ? kind.step : kind.step * 0.3), pin: false });
    }
    return all.sort((a, b) => a.s - b.s || a.i - b.i);
  });
  // ---- all lines at once become as calm as rails are, without leaving their place by more than some centimetres; a branch leaves its switch in the direction of the track there
  const stiff = (kind.calm / (2 * Math.PI)) ** 4, bend = (a: Dot, b: Dot, c: Dot): void => { const h = Math.max(0.2, Math.hypot(b.x - a.x, b.z - a.z)), g = Math.max(0.2, Math.hypot(c.x - b.x, c.z - b.z)), ka = 2 / (h * (h + g)), kc = 2 / (g * (h + g)), q = { a, b, c, ka, kb: -ka - kc, kc, w: (stiff * (h + g)) / 2 }; a.bends.push(q); b.bends.push(q); c.bends.push(q); };
  const beside = new Map<Dot, Dot[]>(); for (const l of lines) l.forEach((q, k) => { if (k && k < l.length - 1) { bend(l[k - 1]!.d, q.d, l[k + 1]!.d); if (q.pin) (beside.get(q.d) ?? beside.set(q.d, []).get(q.d)!).push(l[k - 1]!.d, l[k + 1]!.d); } });
  for (const l of lines) if (l.length > 1) for (const [e, f] of [[l[0]!, l[1]!], [l.at(-1)!, l.at(-2)!]] as const) if (e.pin) { let best: Dot | undefined, bc = -0.9; for (const q of beside.get(e.d) ?? []) { const ax = f.d.x - e.d.x, az = f.d.z - e.d.z, bx = q.x - e.d.x, bz = q.z - e.d.z, c = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1); if (c < bc) { bc = c; best = q; } } if (best) bend(f.d, e.d, best); }
  const dots = [...new Set(lines.flatMap((l) => l.map((q) => q.d)))];
  for (let k = 0; k < 160; k++) for (const d of dots) { if (!d.bends.length) continue; let x = d.hold * d.x0, z = d.hold * d.z0, sum = d.hold; for (const q of d.bends) { const own = q.a === d ? q.ka : q.b === d ? q.kb : q.kc, rx = q.ka * q.a.x + q.kb * q.b.x + q.kc * q.c.x - own * d.x, rz = q.ka * q.a.z + q.kb * q.b.z + q.kc * q.c.z - own * d.z; x -= q.w * own * rx; z -= q.w * own * rz; sum += q.w * own * own; } d.x = x / sum; d.z = z / sum; }
  return crossed(lines.flatMap((all, ci) => { // thinned out between the shared points, which stay; cut where a tunnel begins
    const s = S[ci]!, M = s.p.length / 2, N = all.length, low = all.slice(1).map((q, k) => s.low[Math.min(M - 2, Math.min(q.i, all[k]!.i))]!), cuts = all.flatMap((q, k) => (k === 0 || k === N - 1 || q.pin || low[k] !== low[k - 1] ? [k] : [])), out: Track[] = [];
    for (let k = 1; k < cuts.length; k++) { const part = simplifyLine(all.slice(cuts[k - 1]!, cuts[k]! + 1).flatMap((q) => [Math.round(q.d.x * 100) / 100, Math.round(q.d.z * 100) / 100]), kind.tol), deep = low[cuts[k - 1]!]!, last = out.at(-1); if (last && last.low === deep) last.pts.push(...part.slice(2)); else out.push({ pts: part, low: deep }); }
    return out;
  }));
}

/** Gives two tracks that cross a common point there. */
function crossed(tracks: Track[]): Track[] {
  const C = 20, cell = new Map<string, [number, number][]>(), add: Map<number, { t: number; p: [number, number] }[]>[] = tracks.map(() => new Map()), seen = new Set<string>();
  tracks.forEach(({ pts: l }, i) => { for (let k = 2; k < l.length; k += 2) for (let a = Math.floor(Math.min(l[k]!, l[k - 2]!) / C); a <= Math.floor(Math.max(l[k]!, l[k - 2]!) / C); a++) for (let b = Math.floor(Math.min(l[k + 1]!, l[k - 1]!) / C); b <= Math.floor(Math.max(l[k + 1]!, l[k - 1]!) / C); b++) { const q = `${a},${b}`; (cell.get(q) ?? cell.set(q, []).get(q)!).push([i, k]); } });
  for (const list of cell.values()) list.forEach(([i, k], u) => { for (const [j, m] of list.slice(u + 1)) {
    if (tracks[i]!.low !== tracks[j]!.low || (i === j && Math.abs(k - m) < 3)) continue; const id = `${i},${k},${j},${m}`; if (seen.has(id)) continue; seen.add(id);
    const A = tracks[i]!.pts, B = tracks[j]!.pts, ax = A[k - 2]!, az = A[k - 1]!, ex = A[k]! - ax, ez = A[k + 1]! - az, bx = B[m - 2]!, bz = B[m - 1]!, gx = B[m]! - bx, gz = B[m + 1]! - bz, det = ex * gz - ez * gx, le = Math.hypot(ex, ez), lg = Math.hypot(gx, gz); if (Math.abs(det) < 0.05 * le * lg) continue;
    const t = ((bx - ax) * gz - (bz - az) * gx) / det, w = ((bx - ax) * ez - (bz - az) * ex) / det; if (t < 0 || t > 1 || w < 0 || w > 1 || (Math.min(t, 1 - t) * le < 0.006 && Math.min(w, 1 - w) * lg < 0.006)) continue; const p: [number, number] = [Math.round((ax + ex * t) * 100) / 100, Math.round((az + ez * t) * 100) / 100];
    for (const [q, s, v] of [[i, k, t], [j, m, w]] as const) (add[q]!.get(s) ?? add[q]!.set(s, []).get(s)!).push({ t: v, p });
  } });
  return tracks.map(({ pts: l, low }, i) => { // a corner of the line that is almost there goes there, except its ends
    const out: Line = [l[0]!, l[1]!], fixed = [true], near = (a: readonly number[], x: number, z: number): boolean => Math.hypot(a[0]! - x, a[1]! - z) < 0.3;
    for (let k = 2; k < l.length; k += 2) { for (const { p } of (add[i]!.get(k) ?? []).sort((a, b) => a.t - b.t)) { if (!fixed.at(-1) && near(p, out.at(-2)!, out.at(-1)!)) { out.splice(-2, 2); fixed.pop(); } if (Math.hypot(p[0] - out.at(-2)!, p[1] - out.at(-1)!) > 0.004) { out.push(...p); fixed.push(true); } } const last = k === l.length - 2; if (!last && fixed.at(-1) && near([l[k]!, l[k + 1]!], out.at(-2)!, out.at(-1)!)) continue; if (last && Math.hypot(l[k]! - out.at(-2)!, l[k + 1]! - out.at(-1)!) < 0.004) continue; out.push(l[k]!, l[k + 1]!); fixed.push(false); }
    return { pts: out, low };
  });
}

/** Cuts a line exactly at the edges of a box. */
export function clipTo(l: Line, x0: number, z0: number, x1: number, z1: number): Line[] {
  const out: Line[] = []; let cur: Line = [];
  for (let i = 2; i < l.length; i += 2) {
    const ax = l[i - 2]!, az = l[i - 1]!, dx = l[i]! - ax, dz = l[i + 1]! - az; let a = 0, b = 1; for (const [d, lo, hi] of [[dx, x0 - ax, x1 - ax], [dz, z0 - az, z1 - az]] as const) if (Math.abs(d) < 1e-9) { if (lo > 0 || hi < 0) b = -1; } else { a = Math.max(a, Math.min(lo / d, hi / d)); b = Math.min(b, Math.max(lo / d, hi / d)); }
    if (a >= b) { if (cur.length) { out.push(cur); cur = []; } continue; } if (!cur.length) cur.push(ax + dx * a, az + dz * a); cur.push(ax + dx * b, az + dz * b); if (b < 1) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur); return out.filter((q) => lineLen(q) > 0.5);
}
