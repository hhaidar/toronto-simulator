/** What the parkway has besides asphalt: the barrier between its directions, lines, lamps, and the piers below its bridges and those of the streets. */
import { flares, widened } from '../../src/shared/flare.ts';
import { underHigh } from '../../src/shared/spans.ts';
import type { Deck } from '../data/streets-ground.ts';
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { layoutOf } from '../../src/sim/lanes.ts';
import { valleyAt } from '../../src/shared/valley.ts';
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

  // the barrier, wherever the two directions lie close together; lamps with two arms on it
  const barriers: number[][] = [], masts: [number, number, number, number][] = [], lit: [number, number][] = [];
  for (const e of low.filter(isMain)) {
    const L = len.get(e)!, n = Math.max(1, Math.round(L / 6)), rivals = close(e, 30).filter(isMain); let run: number[] = []; const end = (): void => { if (run.length >= 6) barriers.push(run); run = []; };
    for (let i = 0; i <= n; i++) {
      const s = (L * i) / n, p = pointAt(e.pts, s), y = heightAt(e, s); let gap = Infinity, h = y, g0: Edge | null = null;
      for (const g of rivals) { const c = beside(g.pts, p.x, p.z); if (c.s < 0 || c.s > len.get(g)! || c.dx * p.dx + c.dz * p.dz > -0.5 || c.o > 0) continue; const w = -c.o - (e.width + g.width) / 2, v = heightAt(g, c.s); if (w < gap && Math.abs(v - y) < 1.6) { gap = w; h = v; g0 = g; } }
      if (!g0 || gap > 4.6 || low.indexOf(g0) < low.indexOf(e)) { end(); continue; }
      const o = -e.width / 2 - gap / 2, x = p.x - p.dz * o, z = p.z + p.dx * o; if (close(e, 2).some((g) => { const c = isMain(g) ? null : on(g, x, z, y); return !!c && Math.abs(c.o) < g.width / 2 + 0.4; })) { end(); continue; } // (here an exit leaves on the left)
      run.push(r2(x), r2((y + h) / 2), r2(z));
      if (y > -60 && !lit.some(([a, b]) => Math.hypot(a - x, b - z) < 52)) { lit.push([x, z]); const yaw = Math.atan2(-(-p.dz), -p.dx); for (const t of [yaw, yaw + Math.PI]) masts.push([r2(x), r2((y + h) / 2), r2(z), r2(Math.atan2(Math.sin(t), Math.cos(t)))]); }
    } end();
  }

  // lines: yellow on the left, white on the right, dashes between the lanes; none where another road joins
  const lines: number[][] = [], met = new Map<number, Edge[]>(); for (const e of low) for (const n of [e.a, e.b]) (met.get(n) ?? met.set(n, []).get(n)!).push(e);
  for (const e of low) {
    const L = len.get(e)!, lay = layoutOf({ ...e, parking: [false, false] }, false, false), n = Math.max(2, Math.round(L / 4)), mates = close(e, 2), fast = e.cls === 'motorway', at: [o: number, colour: 0 | 1, wide: number, on: number, off: number][] = [], w = lay.laneW, lo = fast && !e.back ? -e.width / 2 + (e.width > (e.fwd + e.back) * 3.7 + 1 ? 0.6 : 0) : -e.width / 2 + 0.3, hi = fast && !e.back ? lo + e.fwd * w : e.width / 2 - 0.3;
    if (e.back) { at.push([lo, 0, 0.12, 0, 0], [hi, 0, 0.12, 0, 0]); const mid = -e.width / 2 + e.back * w; at.push([mid - 0.11, 1, 0.1, 0, 0], [mid + 0.11, 1, 0.1, 0, 0]); for (let k = 1; k < e.fwd; k++) at.push([mid + k * w, 0, 0.12, 3, 6]); for (let k = 1; k < e.back; k++) at.push([mid - k * w, 0, 0.12, 3, 6]); }
    else { at.push([Math.max(lo, -e.width / 2 + 0.25), 1, 0.12, 0, 0], [Math.min(hi, e.width / 2 - 0.25), 0, 0.12, 0, 0]); for (let k = 1; k < e.fwd; k++) at.push([lo + k * w, 0, 0.12, 3, 9]); }
    const more = flares(e, (k) => met.get(k)!), outer = at.length > 1 && !e.back ? at[1] : null;
    for (const line of at) { const [o0, colour, wide, dash, off] = line; let run: number[] = []; const end = (): void => { if (run.length >= 6) lines.push([colour, wide, dash, off, ...run]); run = []; };
      for (let i = 0; i <= n; i++) { const s = (L * i) / n, p = pointAt(e.pts, s), o = o0 + (line === outer ? widened(more, s, L) : 0), x = p.x - p.dz * o, z = p.z + p.dx * o, y = heightAt(e, s); if (Math.abs(y) < 0.03) { end(); continue; }
        const covered = mates.some((g) => { const c = on(g, x, z, y); return !!c && Math.abs(c.o) < g.width / 2 - (dash ? 0.1 : 0.45) && (!dash || g.width > e.width); }); if (covered) end(); else run.push(r2(x), r2(y), r2(z)); } end(); }
  }

  // piers, a row every thirty metres where something hangs free: never on a road, never far out in the river's bed unless there is no other way
  const supports: number[][] = [], clear = (x: number, z: number, y: number, r: number): boolean => !low.some((g) => { const b = box.get(g)!; if (x < b[0] - 20 || x > b[2] + 20 || z < b[1] - 20 || z > b[3] + 20) return false; const c = beside(g.pts, x, z); return c.s > -2 && c.s < len.get(g)! + 2 && Math.abs(c.o) < g.width / 2 + r && heightAt(g, c.s) < y - 2; });
  const row = (x: number, z: number, nx: number, nz: number, half: number, top: number): boolean => { const legs = half < 6 ? [0] : half < 11 ? [-half * 0.55, half * 0.55] : [-half * 0.72, 0, half * 0.72], feet = legs.map((o) => valleyAt(x + nx * o, z + nz * o)); if (feet.some((f) => f > top - 2.2) || legs.some((o) => !clear(x + nx * o, z + nz * o, top, 1.9))) return false; supports.push([r2(x), r2(z), r3(nx), r3(nz), r2(top), r2(half), ...legs.flatMap((o, i) => [r2(o), r2(feet[i]! - 0.4)])]); return true; };
  const along = (p: Line, L: number, half: number, top: (s: number) => number): void => { let last = -Infinity; for (let s = 6; s < L - 6; s += 2) { if (s - last < 28) continue; const q = pointAt(p, s); if (row(q.x, q.z, -q.dz, q.dx, half, top(s))) last = s; } };
  for (const e of low) along(e.pts, len.get(e)!, e.width / 2, (s) => heightAt(e, s) - 1.7);
  const inside = (d: Deck, x: number, z: number): boolean => { const r = d.poly.outer; let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };
  for (const e of net.edges) if (!e.elevated && e.cls !== 'pedestrian') { const L = lineLen(e.pts); let last = -Infinity; for (let s = 2; s < L - 2; s += 2) { if (s - last < 30) continue; const q = pointAt(e.pts, s); if (underHigh(q.x, q.z)) continue; if (!decks.some((d) => inside(d, q.x, q.z))) continue; if (row(q.x, q.z, -q.dz, q.dx, e.width / 2 + 1.6, -1.5)) last = s; } }
  return { barriers, deckPaint: { lines, marks: [] }, masts, supports };
}
