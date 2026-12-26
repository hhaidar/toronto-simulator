/** What the parkway has besides asphalt: the barrier between its directions, lines, lamps, and the piers below its bridges and those of the streets. */
import { flares, widened } from '../../src/shared/flare.ts';
import { archCarried, underHigh } from '../../src/shared/spans.ts';
import { POLES_FROM } from '../../src/shared/masts.ts';
import type { Deck } from '../data/streets-ground.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { layoutOf } from '../../src/sim/lanes.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { spanned, valleyAt } from '../../src/shared/valley.ts';
import { lineLen, pointAt, r2, r3, type Line } from '../data/streets-geom.ts';
import type { Network } from '../data/streets-graph.ts';
import { beside, isMain, type Edge } from './align.ts';

export type Fittings = Required<Pick<StreetsFile, 'barriers' | 'deckPaint' | 'masts' | 'supports'>>;
const heightAt = (e: Edge, s: number): number => { let run = 0; const n = e.pts.length; for (let i = 2; i < n; i += 2) { const l = Math.hypot(e.pts[i]! - e.pts[i - 2]!, e.pts[i + 1]! - e.pts[i - 1]!); if (s <= run + l || i === n - 2) return e.elev![i / 2 - 1]! + (e.elev![i / 2]! - e.elev![i / 2 - 1]!) * Math.max(0, Math.min(1, (s - run) / (l || 1))); run += l; } return 0; };

export function furnish(net: Network, decks: readonly Deck[]): Fittings {
  const low = net.edges.filter((e) => e.elevated), len = new Map(low.map((e) => [e, lineLen(e.pts)])), box = new Map(low.map((e) => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (let i = 0; i < e.pts.length; i += 2) { x0 = Math.min(x0, e.pts[i]!); x1 = Math.max(x1, e.pts[i]!); z0 = Math.min(z0, e.pts[i + 1]!); z1 = Math.max(z1, e.pts[i + 1]!); } return [e, [x0, z0, x1, z1]] as const; }));
  const close = (e: Edge, r: number): Edge[] => { const a = box.get(e)!; return low.filter((g) => { const b = box.get(g)!; return g !== e && b[0] < a[2] + r && b[2] > a[0] - r && b[1] < a[3] + r && b[3] > a[1] - r; }); };
  /** A place on another road at about that height: how far to the right of its middle, and where along it. */
  const on = (g: Edge, x: number, z: number, y: number, dy = 0.9): { o: number; s: number } | null => { const c = beside(g.pts, x, z); return c.s < -0.01 || c.s > len.get(g)! + 0.01 || Math.abs(c.o) > 60 || Math.abs(heightAt(g, c.s) - y) > dy ? null : { o: c.o, s: c.s }; };

  // the barrier, wherever the two directions lie close together
  /** Where the barrier runs beside a main road, metres to the right of its middle (so below zero), from the other direction's place and height there. */
  const parted = (e: Edge, s: number, rivals: readonly Edge[]): { o: number; h: number; g: Edge } | null => {
    const p = pointAt(e.pts, s), y = heightAt(e, s); let gap = Infinity, h = y, g0: Edge | null = null;
    for (const g of rivals) { const c = beside(g.pts, p.x, p.z); if (c.s < 0 || c.s > len.get(g)! || c.dx * p.dx + c.dz * p.dz > -0.5 || c.o > 0) continue; const w = -c.o - (e.width + g.width) / 2, v = heightAt(g, c.s); if (w < gap && Math.abs(v - y) < 1.6) { gap = w; h = v; g0 = g; } }
    return g0 && gap <= 4.6 ? { o: -e.width / 2 - gap / 2, h, g: g0 } : null;
  };
  const barriers: number[][] = [], masts: [number, number, number, number][] = [], lit: [number, number][] = [];
  for (const e of low.filter(isMain)) {
    const L = len.get(e)!, n = Math.max(1, Math.round(L / 6)), rivals = close(e, 30).filter(isMain); let run: number[] = []; const end = (): void => { if (run.length >= 6) barriers.push(run); run = []; };
    for (let i = 0; i <= n; i++) {
      const s = (L * i) / n, p = pointAt(e.pts, s), y = heightAt(e, s), q = parted(e, s, rivals);
      if (!q || low.indexOf(q.g) < low.indexOf(e)) { end(); continue; }
      const { o, h } = q, x = p.x - p.dz * o, z = p.z + p.dx * o; if (close(e, 2).some((g) => { const c = isMain(g) ? null : on(g, x, z, y); return !!c && Math.abs(c.o) < g.width / 2 + 0.4; })) { end(); continue; } // (here an exit leaves on the left)
      run.push(r2(x), r2((y + h) / 2), r2(z));
    } end();
  }
  // where one piece of it ends and the next begins beside it, both lean over until they meet: a car that slides along it finds no edge to hang on
  const LEAN = 32, tip = (q: number[], end: 0 | 1): number => (end ? q.length - 3 : 0), toward = (q: number[], end: 0 | 1): [number, number] => { const a = tip(q, end), b = end ? a - 3 : a + 3, d = Math.hypot(q[a]! - q[b]!, q[a + 2]! - q[b + 2]!) || 1; return [(q[a]! - q[b]!) / d, (q[a + 2]! - q[b + 2]!) / d]; };
  const lean = (q: number[], end: 0 | 1, dx: number, dy: number, dz: number): void => { let run = 0; for (let k = tip(q, end), was = k; k >= 0 && k < q.length; k += end ? -3 : 3) { run += Math.hypot(q[k]! - q[was]!, q[k + 2]! - q[was + 2]!); was = k; if (run >= LEAN) break; const t = 1 - run / LEAN, w = t * t * (3 - 2 * t); q[k] = r2(q[k]! + dx * w); q[k + 1] = r2(q[k + 1]! + dy * w); q[k + 2] = r2(q[k + 2]! + dz * w); } };
  const ends = barriers.flatMap((q) => ([0, 1] as const).map((end) => ({ q, end, met: false })));
  for (const a of ends) { if (a.met) continue; const i = tip(a.q, a.end), u = toward(a.q, a.end); let best: (typeof ends)[number] | null = null, far = 9; for (const b of ends) { if (b.q === a.q || b.met) continue; const j = tip(b.q, b.end), v = toward(b.q, b.end), d = Math.hypot(b.q[j]! - a.q[i]!, b.q[j + 2]! - a.q[i + 2]!); if (d < far && u[0] * v[0] + u[1] * v[1] < -0.9 && Math.abs(b.q[j + 1]! - a.q[i + 1]!) < 0.6) { far = d; best = b; } }
    if (!best) continue; a.met = best.met = true; const j = tip(best.q, best.end), h = [0, 1, 2].map((k) => (best.q[j + k]! - a.q[i + k]!) / 2) as [number, number, number]; lean(a.q, a.end, ...h); lean(best.q, best.end, -h[0], -h[1], -h[2]); }

  // lines: yellow on the left, white on the right, dashes between the lanes; none where another road joins
  const lines: number[][] = [], met = new Map<number, Edge[]>(); for (const e of low) for (const n of [e.a, e.b]) (met.get(n) ?? met.set(n, []).get(n)!).push(e);
  for (const e of low) {
    const L = len.get(e)!, lay = layoutOf({ ...e, parking: [false, false] }, false, false), n = Math.max(2, Math.round(L / 4)), mates = close(e, 2), fast = e.cls === 'motorway', at: [o: number, colour: 0 | 1, wide: number, on: number, off: number][] = [], w = lay.laneW, lo = fast && !e.back ? -e.width / 2 + (e.width > (e.fwd + e.back) * 3.7 + 1 ? 0.6 : 0) : -e.width / 2 + 0.3, hi = fast && !e.back ? lo + e.fwd * w : e.width / 2 - 0.3;
    if (e.back) { at.push([lo, 0, 0.12, 0, 0], [hi, 0, 0.12, 0, 0]); const mid = -e.width / 2 + e.back * w; at.push([mid - 0.11, 1, 0.1, 0, 0], [mid + 0.11, 1, 0.1, 0, 0]); for (let k = 1; k < e.fwd; k++) at.push([mid + k * w, 0, 0.12, 3, 6]); for (let k = 1; k < e.back; k++) at.push([mid - k * w, 0, 0.12, 3, 6]); }
    else { at.push([Math.max(lo, -e.width / 2 + 0.25), 1, 0.16, 0, 0], [Math.min(hi, e.width / 2 - 0.25), 0, 0.16, 0, 0]); for (let k = 1; k < e.fwd; k++) at.push([lo + k * w, 0, 0.15, 3, 6]); }
    const more = flares(e, (k) => met.get(k)!), outer = at.length > 1 && !e.back ? at[1] : null, inner = isMain(e) && !e.back ? at[0] : null, rivals = inner ? close(e, 30).filter(isMain) : [];
    for (const line of at) { const [o0, colour, wide, dash, off] = line; let run: number[] = []; const end = (): void => { if (run.length >= 6) lines.push([colour, wide, dash, off, ...run]); run = []; };
      for (let i = 0; i <= n; i++) { const s = (L * i) / n, p = pointAt(e.pts, s), wall = line === inner ? parted(e, s, rivals) : null, o = wall ? Math.max(o0, wall.o + 0.85) : o0 + (line === outer ? widened(more, s, L) : 0), x = p.x - p.dz * o, z = p.z + p.dx * o, y = heightAt(e, s); if (Math.abs(y) < 0.03) { end(); continue; }
        const covered = mates.some((g) => { if (wall && rivals.includes(g)) return false; const c = on(g, x, z, y); return !!c && Math.abs(c.o) < g.width / 2 - (dash ? 0.1 : 0.45) && (!dash || g.width > e.width); }); if (covered) end(); else run.push(r2(x), r2(y), r2(z)); } end(); }
  }

  // piers, a row every thirty metres where something hangs free: never on a road, never far out in the river's bed unless there is no other way
  const supports: number[][] = [], clear = (x: number, z: number, y: number, r: number): boolean => !low.some((g) => { const b = box.get(g)!; if (x < b[0] - 20 || x > b[2] + 20 || z < b[1] - 20 || z > b[3] + 20) return false; const c = beside(g.pts, x, z); return c.s > -2 && c.s < len.get(g)! + 2 && Math.abs(c.o) < g.width / 2 + r && heightAt(g, c.s) < y - 2; });
  const flat = net.edges.filter((e) => !e.elevated && e.cls !== 'pedestrian'), tracks = net.edges.filter((e) => e.cls === 'pedestrian'), street = (x: number, z: number, r: number, l: readonly Edge[] = flat): boolean => l.some((g) => { for (let i = 2; i < g.pts.length; i += 2) { const ax = g.pts[i - 2]!, az = g.pts[i - 1]!, dx = g.pts[i]! - ax, dz = g.pts[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * t - x, az + dz * t - z) < g.width / 2 + r) return true; } return false; });
  /** `top` = underside of the deck. No foot on a street or a path; where there is no room for one below the deck, the beam reaches out to the side; and over a street the beam goes up into the deck. */
  const row = (x: number, z: number, nx: number, nz: number, half: number, top: number, over = true): boolean => {
    const at = (o: number): [number, number] => [x + nx * o, z + nz * o], fits = (o: number): boolean => clear(...at(o), top, 1.9) && !(over && top > 1 && (street(...at(o), 1.6) || street(...at(o), 1.2, tracks))), want = half < 6 ? [0] : half < 11 ? [-half * 0.55, half * 0.55] : [-half * 0.72, 0, half * 0.72], legs: number[] = [];
    for (const o of want) { const d = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6].find((d) => fits(o + d) && Math.abs(o + d) < half + 4.5 && legs.every((l) => o + d - l > 3)); if (d === undefined) { if (want.length === 3 && !o) continue; if (want.length === 1) { for (const w of [half + 1.5, half + 3, half + 4.5]) if (fits(-w) && fits(w)) { legs.push(-w, w); break; } if (legs.length) continue; } return false; } legs.push(o + d); }
    const feet = legs.map((o) => valleyAt(...at(o))); if (feet.some((f) => f > top - 2.2)) return false; const wide = Math.max(half, ...legs.map((o) => Math.abs(o) + 1.3)); let low = false; if (over && top > 1) for (let o = -wide; o <= wide; o += 1.5) if (street(...at(o), 0.3) || !clear(...at(o), top, 0.3)) low = true;
    supports.push([r2(x), r2(z), r3(nx), r3(nz), r2(top + (low ? 1.1 : 0)), r2(wide), ...legs.flatMap((o, i) => [r2(o), r2(feet[i]! - 0.4)])]); return true; };
  const along = (p: Line, L: number, half: number, top: (s: number) => number): void => { let last = -Infinity; for (let s = 6; s < L - 6; s += 2) { if (s - last < 28) continue; const q = pointAt(p, s); if (row(q.x, q.z, -q.dz, q.dx, half, top(s))) last = s; } };
  for (const e of low) along(e.pts, len.get(e)!, e.width / 2, (s) => heightAt(e, s) - 1.7);
  const inside = (d: Deck, x: number, z: number): boolean => { const r = d.poly.outer; let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
  for (const e of net.edges) if (!e.elevated && e.cls !== 'pedestrian') { const L = lineLen(e.pts); let last = -Infinity; for (let s = 2; s < L - 2; s += 2) { if (s - last < 30) continue; const q = pointAt(e.pts, s); if (underHigh(q.x, q.z) || archCarried(q.x, q.z)) continue; if (!decks.some((d) => inside(d, q.x, q.z))) continue; if (row(q.x, q.z, -q.dz, q.dx, e.width / 2 + 1.6, -1.5, false)) last = s; } }
  // south of the bend at Riverdale lower poles stand close behind the rail on both sides, every forty metres
  for (const e of low.filter(isMain)) { const L = len.get(e)!; for (let s = 4; s < L - 4; s += 3) {
    const q = pointAt(e.pts, s), y = heightAt(e, s), o = e.width / 2 + 0.95, x = q.x - q.dz * o, z = q.z + q.dx * o; if (z < POLES_FROM || z > 3900 || lit.some(([a, b]) => Math.hypot(a - x, b - z) < 39 && Math.sign(-(a - q.x) * q.dz + (b - q.z) * q.dx) > 0)) continue;
    if (spanned(x, z) || decks.some((d) => [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].some(([a, b]) => inside(d, x + a!, z + b!))) || Math.abs(valleyAt(x, z) - y) > 3 || low.some((g) => g !== e && !!on(g, x, z, y, 3) && Math.abs(on(g, x, z, y, 3)!.o) < g.width / 2 + 0.7)) continue; lit.push([x, z]); masts.push([r2(x), r2(Math.min(y, valleyAt(x, z))), r2(z), r2(Math.atan2(q.dz, -q.dx))]);
  } }
  // high masts beside the parkway, now on its one side and now on the other, where nothing passes over them
  const lawn = (x: number, z: number, y: number): boolean => [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].every(([a, b]) => !spanned(x + a!, z + b!) && !underHigh(x + a!, z + b!, 4) && !decks.some((d) => inside(d, x + a!, z + b!))) && Math.abs(valleyAt(x, z) - y) < 4.5 && !low.some((g) => { const q = box.get(g)!; if (x < q[0] - 20 || x > q[2] + 20 || z < q[1] - 20 || z > q[3] + 20) return false; const c = beside(g.pts, x, z); return c.s > -2 && c.s < len.get(g)! + 2 && Math.abs(c.o) < g.width / 2 + 2.6; });
  for (const e of low.filter(isMain)) { const L = len.get(e)!; for (let s = 8; s < L - 8; s += 4) { const q = pointAt(e.pts, s), y = heightAt(e, s), o = e.width / 2 + 3.6, x = q.x - q.dz * o, z = q.z + q.dx * o; if ((z > POLES_FROM - 40 && z < 3900) || Math.min(x - WORLD.minX, WORLD.maxX - x, z - WORLD.minZ, WORLD.maxZ - z) < 60 || lit.some(([a, b]) => Math.hypot(a - x, b - z) < 92) || !lawn(x, z, y)) continue; lit.push([x, z]); masts.push([r2(x), r2(valleyAt(x, z)), r2(z), r2(Math.atan2(q.dz, -q.dx))]); } }
  return { barriers, deckPaint: { lines, marks: [] }, masts, supports };
}
