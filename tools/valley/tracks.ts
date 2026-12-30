/**
 * Railways and trails of the Don Valley sheet: their lines from the map, their heights from the measured ground (ground.ts), so that a train and somebody on foot are as high up as they are out there. Between the ends
 * of a bridge the line runs straight; elsewhere it follows the ground, a railway more evenly than a trail. `bank` lays the ground under them: a bed, and a bank on both sides where it was measured lower or higher.
 */
import { onRiverdale } from '../../src/shared/spans.ts';
import { beyond } from '../../src/shared/core.ts';
import { LAKE_Y, WORLD } from '../../src/shared/geo-ref.ts';
import { riseAt } from '../../src/shared/rise.ts';
import { V_BOX, V_CELL, V_H, V_W } from '../../src/shared/valley.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { lineLen, type Line } from '../data/streets-geom.ts';
import { wayLine, type Osm } from '../data/streets-osm.ts';
import { beside, type Edge } from './align.ts';
import { groundAt } from './ground.ts';
import { banks, reliefAt } from './relief.ts';
import type { Span } from './heights.ts';

export type Track = NonNullable<StreetsFile['tracks']>[number] & { open: Span[] };
/** The same shore as in lie.ts, metres above the sea; metres between two points; half the width of the bed; the steepest; how evenly it runs (metres). */
const SHORE = 76.6, STEP = 6, HALF = { rail: 1.75, old: 1.75, trail: 1.7 } as const, STEEP = { rail: 0.022, old: 0.022, trail: 0.12 } as const, EVEN = { rail: 36, old: 36, trail: 9 } as const;
/** Less than this above or below the streets counts as level with them, as in lie.ts. */
const EDGE = 0.7, TOP = 0.2;
/** A road that is so much higher or lower is crossed at its height; how far the bed lies below the asphalt there (the rails stand 17 cm above their bed, src/world/valley-ways.ts). */
/** So far below an expressway or its ramps a railway goes through under them. */ const UNDER = 5;
/** Where a trail goes through under a ramp together with the railway beside it: x, z, metres around. */ const PASS = [[-1878, 3920, 45]] as const;
const SAME = 3, /** nobody crosses the parkway: what the map leads through below it ends at its banks */ SAME_FAST = 8, /** so far beside a road a line is no higher than the road, but for this much per metre */ BESIDE = 7, CLIMB = 0.3, /** and so far from its edge it stays level with it, for the ground has a point only every 5 m */ LEVEL = 3, /** a trail is brought down to a road right beside it from as high up as this */ DOWN = 16, SUNK = { rail: 0.155, old: 0.155, trail: 0.05 } as const;
const heightAt = (e: Edge, s: number): number => { if (!e.elev) return 0; let run = 0; for (let k = 1; k < e.elev.length; k++) { const L = Math.hypot(e.pts[k * 2]! - e.pts[k * 2 - 2]!, e.pts[k * 2 + 1]! - e.pts[k * 2 - 1]!); if (s <= run + L) return e.elev[k - 1]! + (e.elev[k]! - e.elev[k - 1]!) * Math.max(0, (s - run) / (L || 1)); run += L; } return e.elev.at(-1)!; };
const RAILS = /^(rail|disused)$/, TRAILS = /^(Riverdale Park (Crossing|Viaduct)|Lower Don|East Don Trail|Don Trail|Taylor Creek Trail|Wilket Creek Trail|Bayview Multi-Use Trail|Don Mills Trail|Ravine Beltline Trail|Park Drive Reservation Trail|Milkman's Lane)/;

export function tracks(osm: Osm, low: readonly Edge[], flat: readonly Edge[], log: (s: string) => void): Track[] {
  // pieces of the map, joined end to end
  interface Bit { kind: Track['kind']; name: string; pts: Line; bridge: boolean; a: string; b: string }
  const bits: Bit[] = [], key = (x: number, z: number): string => `${x.toFixed(1)},${z.toFixed(1)}`;
  for (const w of osm.ways) {
    const t = w.tags, rail = RAILS.test(t.railway ?? '') && !t.service, trail = TRAILS.test(t.name ?? '') && (/cycleway|path|footway/.test(t.highway ?? '') || (t.highway === 'service' && /^Riverdale Park/.test(t.name!))); if ((!rail && !trail) || (t.tunnel && t.tunnel !== 'no' && rail)) continue;
    const pts = wayLine(osm, w); if (pts.length < 4 || !pts.some((_, i) => i % 2 === 0 && beyond(pts[i]!, pts[i + 1]!) < 30)) continue;
    bits.push({ kind: trail ? 'trail' : t.railway === 'disused' ? 'old' : 'rail', name: t.name ?? '', pts, bridge: !!t.bridge && t.bridge !== 'no', a: key(pts[0]!, pts[1]!), b: key(pts.at(-2)!, pts.at(-1)!) });
  }
  const used = new Set<Bit>(), out: Track[] = [], flip = (p: Line): Line => { const o: Line = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i]!, p[i + 1]!); return o; };
  const dir = (p: Line, end: boolean): [number, number] => { const i = end ? p.length - 2 : 2, dx = p[i]! - p[i - 2]!, dz = p[i + 1]! - p[i - 1]!, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; };
  const grow = (chain: { pts: Line; bridge: boolean }[], kind: Track['kind']): void => { for (;;) { const last = chain.at(-1)!.pts, k = key(last.at(-2)!, last.at(-1)!), [ux, uz] = dir(last, true); let best: { b: Bit; pts: Line } | null = null, turn = 0.8; for (const b of bits) { if (used.has(b) || b.kind !== kind || (b.a !== k && b.b !== k)) continue; const pts = b.a === k ? b.pts : flip(b.pts), [vx, vz] = dir(pts, false), c = ux * vx + uz * vz; if (c > turn) { turn = c; best = { b, pts }; } } if (!best) return; used.add(best.b); chain.push({ pts: best.pts, bridge: best.b.bridge }); } };
  for (const first of bits.sort((a, b) => b.pts.length - a.pts.length)) {
    if (used.has(first)) continue; used.add(first); let chain = [{ pts: first.pts, bridge: first.bridge }]; grow(chain, first.kind); chain = chain.reverse().map((q) => ({ ...q, pts: flip(q.pts) })); grow(chain, first.kind);
    // points at even distances, bridges remembered by where they begin and end
    const line: Line = chain[0]!.pts.slice(0, 2), marks: Span[] = []; let run = 0; for (const q of chain) { const from = run; for (let i = 2; i < q.pts.length; i += 2) { run += Math.hypot(q.pts[i]! - line.at(-2)!, q.pts[i + 1]! - line.at(-1)!); line.push(q.pts[i]!, q.pts[i + 1]!); } if (q.bridge) { const l = marks.at(-1); if (l && from - l[1] < 4) marks[marks.length - 1] = [l[0], run]; else marks.push([from, run]); } }
    if (run < 25) continue; const n = Math.max(2, Math.round(run / STEP)), pts: Line = []; for (let i = 2, s = 0, k = 0; i < line.length; i += 2) { const L = Math.hypot(line[i]! - line[i - 2]!, line[i + 1]! - line[i - 1]!); for (; k <= n && (k * run) / n <= s + L + 1e-6; k++) { const t = L ? Math.min(1, ((k * run) / n - s) / L) : 0; pts.push(line[i - 2]! + (line[i]! - line[i - 2]!) * t, line[i - 1]! + (line[i + 1]! - line[i - 1]!) * t); } s += L; }
    out.push(...cut(pts, run / (pts.length / 2 - 1), marks, first.kind, low, flat));
  }
  // the high footbridge of Riverdale Park rises to its middle in one even curve, high enough there for the trucks on the parkway and on Bayview Avenue
  for (const t of out) if (t.kind === 'trail' && onRiverdale(t.pts)) {
    const n = t.elev.length, x = (i: number): number => t.pts[i * 2]!, on = Array.from({ length: n }, (_, i) => i).filter((i) => x(i) < -1749 && x(i) > -1911 && Math.abs(t.pts[i * 2 + 1]! - 2666) < 9); const a = on[0]!, b = on.at(-1)!, ya = t.elev[a]!, yb = t.elev[b]!;
    for (const i of on) { const f = (x(i) - x(a)) / (x(b) - x(a)); t.elev[i] = Math.round((ya + (yb - ya) * f + 6.6 * f * (1 - f)) * 100) / 100; }
  }
  const sum = (k: Track['kind']) => (out.filter((t) => t.kind === k).reduce((a, t) => { for (let i = 2; i < t.pts.length; i += 2) a += Math.hypot(t.pts[i]! - t.pts[i - 2]!, t.pts[i + 1]! - t.pts[i - 1]!); return a; }, 0) / 1000).toFixed(1);
  log(`valley: ${sum('rail')} km of railway, ${sum('old')} km without trains, ${sum('trail')} km of trails, ${out.reduce((a, t) => a + t.open.length, 0)} bridges of theirs`); return out;
}

/** Heights of one line, and only what of it lies in the modelled part. */
function cut(pts: Line, step: number, marks: Span[], kind: Track['kind'], low: readonly Edge[], flat: readonly Edge[]): Track[] {
  const n = pts.length / 2, on = (i: number): boolean => marks.some(([a, b]) => i * step > a + 0.5 && i * step < b - 0.5), raw = new Float64Array(n), hold = new Float64Array(n);
  for (let i = 0; i < n; i++) { const x = pts[i * 2]!, z = pts[i * 2 + 1]!, h = groundAt(x, z); raw[i] = Number.isNaN(h) ? 0 : h - SHORE - riseAt(x, z); }
  for (let i = 0; i < n; i++) if (on(i)) { let a = i, b = i; while (a > 0 && on(a)) a--; while (b < n - 1 && on(b)) b++; raw[i] = on(a) ? raw[b]! : on(b) ? raw[a]! : raw[a]! + ((raw[b]! - raw[a]!) * (i - a)) / Math.max(1, b - a); hold[i] = 1; }
  /** Does it run along a road (1) or across it (0)? */ const along = (i: number, b: { dx: number; dz: number }): number => { const p = Math.max(0, Math.min(n - 2, i)), dx = pts[p * 2 + 2]! - pts[p * 2]!, dz = pts[p * 2 + 3]! - pts[p * 2 + 1]!; return Math.abs(dx * b.dx + dz * b.dz) / (Math.hypot(dx, dz) || 1); };
  // evenly along the line, then nowhere steeper than allowed: what is too steep is shared out between both ends
  let y: Float64Array = raw.slice(); const r = Math.max(1, Math.round(EVEN[kind] / step)); for (let round = 0; round < 3; round++) y = y.map((_, i) => { let s = 0, c = 0; const w = Math.min(r, i, n - 1 - i); for (let k = -w; k <= w; k++) { s += y[i + k]!; c++; } return s / c; });
  const most = STEEP[kind] * step; for (let round = 0, moved = 1; round < 4000 && moved > 1e-3; round++) { moved = 0; for (let i = 1; i < n; i++) { const d = y[i]! - y[i - 1]!, over = Math.abs(d) - most; if (over > 0) { const e = (over / 2) * Math.sign(d); y[i]! -= e; y[i - 1]! += e; moved = Math.max(moved, over); } } }
  y = y.map((v, i) => { const x = pts[i * 2]!, z = pts[i * 2 + 1]!, k = Math.abs(v) < EDGE ? 0 : v - Math.sign(v) * EDGE * Math.max(0, 1 - (Math.abs(v) - EDGE) / 3); return Math.max(k + TOP, LAKE_Y + 1.2 - riseAt(x, z)); });
  const need = new Float64Array(n).fill(-Infinity);
  // a bridge over a road of the valley leaves room for a truck; a trail that ends at a road is level with it
  for (const e of [...low, ...flat]) for (let i = 0, L = lineLen(e.pts); i < n; i++) { if (!hold[i]) continue; const b = beside(e.pts, pts[i * 2]!, pts[i * 2 + 1]!); if (Math.abs(b.o) > e.width / 2 + 3 || b.s < 0.5 || b.s > L - 0.5 /* (`beside` goes on beyond the end of a road) */) continue; const at = heightAt(e, b.s), room = e.elev ? 6.4 : 5.6; if (along(i, b) < 0.9 && y[i]! > at - 2) need[i] = Math.max(need[i]!, at + room); if (along(i, b) < 0.9 && y[i]! > at - 2 && y[i]! < at + room) { const up = at + room - y[i]!; for (let k = 0; k < n; k++) { const f = Math.max(0, 1 - Math.max(0, Math.abs(k - i) * step - 12) * STEEP[kind] / up); if (f > 0) y[k]! += up * f; } } }
  // where the line meets a road at about its height: rails lie flush in the asphalt, a trail ends just below it. Looked at metre by metre, for a line may also run along the edge of a road
  const all = (n - 1) * step, spot = (m: number): [x: number, z: number, y: number, held: boolean] => { const i = Math.min(n - 2, Math.floor(m / step)), f = m / step - i; return [pts[i * 2]! + (pts[i * 2 + 2]! - pts[i * 2]!) * f, pts[i * 2 + 1]! + (pts[i * 2 + 3]! - pts[i * 2 + 1]!) * f, y[i]! + (y[i + 1]! - y[i]!) * f, !!(hold[i] || hold[i + 1])]; };
  const M = Math.floor(all), met = new Float64Array(M + 1).fill(NaN), deep = new Float64Array(M + 1).fill(Infinity), cap = new Float64Array(M + 1).fill(Infinity), xz = Array.from({ length: M + 1 }, (_, m) => spot(m)); let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity; for (const [x, z] of xz) { bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); bz0 = Math.min(bz0, z); bz1 = Math.max(bz1, z); }
  // (motorways last: where a street passes below one, a trail along the street goes through with it)
  const fast = (e: Edge): boolean => e.cls === 'motorway';
  for (const e of [...low, ...flat].sort((a, b) => +fast(a) - +fast(b))) {
    const r = e.width / 2 + HALF[kind] + 0.3; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < e.pts.length; i += 2) { x0 = Math.min(x0, e.pts[i]! - r); x1 = Math.max(x1, e.pts[i]! + r); z0 = Math.min(z0, e.pts[i + 1]! - r); z1 = Math.max(z1, e.pts[i + 1]! + r); } x0 -= BESIDE; z0 -= BESIDE; x1 += BESIDE; z1 += BESIDE; if (x0 > bx1 || x1 < bx0 || z0 > bz1 || z1 < bz0) continue; const L = lineLen(e.pts), same = e.cls !== 'motorway' ? SAME : kind === 'trail' ? SAME_FAST : UNDER, under = (x: number, z: number): boolean => kind === 'trail' && e.cls === 'motorway' && PASS.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r);
    for (let m = 0; m <= M; m++) { const [x, z, h, held] = xz[m]!; if (x < x0 || x > x1 || z < z0 || z > z1) continue; const b = beside(e.pts, x, z), o = Math.abs(b.o); if ((held && (kind !== 'trail' || along(Math.round(m / step), b) < 0.9)) || o > r + BESIDE || b.s < -0.5 || b.s > L + 0.5) continue; const at = heightAt(e, b.s) - SUNK[kind]; if (h < at - (under(x, z) ? UNDER : same) || h > at + (kind === 'trail' ? DOWN : same)) continue; if (kind === 'trail' && fast(e) && Math.min(cap[m]!, met[m]! || Infinity) < at - 3) continue; if (o > r) { cap[m] = Math.min(cap[m]!, at + Math.max(0, o - r - LEVEL) * CLIMB); continue; } if (o >= deep[m]!) continue; deep[m] = o; met[m] = at; }
  }
  for (let m = 0; m <= M; m++) if (Number.isNaN(met[m]!) && cap[m]! < xz[m]![2]) met[m] = cap[m]!;
  const runs: Span[] = []; for (let m = 0; m <= M; m++) if (!Number.isNaN(met[m]!)) { let j = m; while (j < M && !Number.isNaN(met[j + 1]!)) j++; runs.push([m, j]); m = j; }
  for (const [a, b] of runs) for (const [m, way] of [[a, -1], [b, 1]] as const) { const d = met[m]! - spot(m)[2]; if (Math.abs(d) < 0.02) continue; for (let i = way > 0 ? Math.ceil((m + 0.01) / step) : Math.floor((m - 0.01) / step); i >= 0 && i < n && (kind === 'trail' || !hold[i]); i += way) { const f = 1 - (Math.max(0, Math.abs(i * step - m) - 4) * STEEP[kind]) / Math.abs(d); if (f <= 0) break; y[i] = Math.max(need[i]!, y[i]! + d * f); } }
  const row: [m: number, x: number, z: number, y: number][] = []; for (let i = 0; i < n; i++) if (!runs.some(([a, b]) => i * step > a - 0.8 && i * step < b + 0.8)) row.push([i * step, pts[i * 2]!, pts[i * 2 + 1]!, y[i]!]);
  for (const [a, b] of runs) { const parts = Math.max(1, Math.round((b - a) / 5)); for (let k = 0; k <= parts; k++) { const m = Math.round(a + ((b - a) * k) / parts), [x, z] = xz[m]!; if (k && m === Math.round(a + ((b - a) * (k - 1)) / parts)) continue; row.push([m, x, z, met[m]!]); } } row.sort((p, q) => p[0] - q[0]);
  const inside = ([, x, z]: (typeof row)[number]): boolean => beyond(x, z) <= 24 && Math.abs(x) <= WORLD.maxX && Math.abs(z) <= WORLD.maxZ, r2 = (v: number): number => Math.round(v * 100) / 100, out: Track[] = [];
  for (let i = 0; i < row.length; i++) { if (!inside(row[i]!)) continue; let j = i; while (j + 1 < row.length && inside(row[j + 1]!)) j++; const from = row[i]![0], to = row[j]![0]; if (j > i && to - from > 3 * step) { const some = row.slice(i, j + 1); out.push({ kind, half: HALF[kind], pts: some.flatMap(([, x, z]) => [r2(x), r2(z)]), elev: some.map((q) => r2(q[3])), open: marks.filter(([a, b]) => b > from && a < to).map(([a, b]) => [Math.max(0, a - from), Math.min(to, b) - from] as const) }); } i = j; }
  return out;
}

/** Lays the ground under them, after that of the roads: `near` = metres to the nearest road, whose own bed stays as it is; `street`: nothing may rise there. */
export function bank(h: Float32Array, near: Float32Array, tol: Float32Array, all: readonly Track[], street: (x: number, z: number) => boolean, fine: number): void {
  const best = new Map<number, [d: number, y: number, open: boolean, soft: number, x: number, z: number]>(), R = 34;
  for (const t of all) { let run = 0; for (let i = 1; i < t.elev.length; i++) {
    const x0 = t.pts[i * 2 - 2]!, z0 = t.pts[i * 2 - 1]!, x1 = t.pts[i * 2]!, z1 = t.pts[i * 2 + 1]!, y0 = t.elev[i - 1]!, y1 = t.elev[i]!, dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), s0 = run; run += L; if (L < 1e-6) continue; const open = t.open.some(([a, b]) => s0 + L / 2 > a && s0 + L / 2 < b);
    for (let j = Math.max(0, Math.ceil((Math.min(z0, z1) - R - WORLD.minZ) / V_CELL)); j <= Math.min(V_H - 1, (Math.max(z0, z1) + R - WORLD.minZ) / V_CELL); j++) for (let k = Math.max(0, Math.ceil((Math.min(x0, x1) - R - V_BOX.minX) / V_CELL)); k <= Math.min(V_W - 1, (Math.max(x0, x1) + R - V_BOX.minX) / V_CELL); k++) {
      const x = V_BOX.minX + k * V_CELL, z = WORLD.minZ + j * V_CELL, q = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (L * L))), d = Math.hypot(x - x0 - dx * q, z - z0 - dz * q) - t.half - 0.7, o = j * V_W + k; if (d > R) continue; const b = best.get(o); if (b && b[0] <= d) continue; best.set(o, [d, y0 + (y1 - y0) * q, open, t.kind === 'trail' ? 0.5 : 0.62, x0 + dx * q, z0 + dz * q]);
    }
  } }
  for (const [o, [d, y, open, slope, bx, bz]] of best) {
    if (near[o]! < 1.6) continue; const x = V_BOX.minX + (o % V_W) * V_CELL, z = WORLD.minZ + Math.floor(o / V_W) * V_CELL;
    if (open) { if (d < 5) h[o] = Math.min(h[o]!, y - 1.6); continue; } const flat = y > -0.2 && y < TOP + 0.02, bed = flat ? 0 : y - TOP - 0.12, [lo, hi] = banks(bed, d, 2.2, 0.6, slope, h[o]!, bed - reliefAt(bx, bz)), to = Math.min(hi, Math.max(lo, h[o]!)), k = Math.min(1, (near[o]! - 1.6) / 6), v = h[o]! + (to - h[o]!) * (d < 0.4 ? 1 : k);
    if (v > 0 && v > h[o]! && street(x, z)) continue; h[o] = v; if (d < 7) tol[o] = Math.min(tol[o]!, fine); if (d < 1.5) near[o] = Math.min(near[o]!, 2.7 + Math.max(0, d)); // (the river leaves the bed alone)
  }
}
