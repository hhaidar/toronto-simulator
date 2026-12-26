/**
 * Signs over and beside the elevated road: a board on a cantilever over the lanes that leave at every exit, one that announces it, the small one in the
 * fork, and the speed limit after each ramp that joins. Names and numbers are those of the map (`exits` of streets.json); the lanes say where they hang.
 */
import type { RoadEdge, StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import { F, layoutOf } from '../../src/sim/lanes.ts';
import type { layRoads } from '../../src/sim/prebuilt.ts';
import { SIDE } from '../../src/world/ramps.ts';
import { BOARD, boardLines, boardSize, plateSize } from '../../src/world/roadsigns-types.ts';
import { PointGrid, r2, r3, type Field } from './streets-geom.ts';

type Net = ReturnType<typeof layRoads>['net'];
/** Room under a board; how far its post stands outside the parapet; the limit out there (OSM maxspeed of every piece of the road). */
const UNDER = 5.4, OUT = 0.28, LIMIT = 90;
/** Where the board at the exit and the one before it may stand, metres before the fork: first choice, nearest, farthest. */
const AT_EXIT = [22, 12, 60] as const, AHEAD = [500, 420, 640] as const;
const isMain = (e: RoadEdge): boolean => /Gardiner/.test(e.name) && !!e.elev;

export interface Overhead { gantries: number[][]; barrels: [number, number, number][]; boards: [number, number, number, number, number, string][]; told: string[] }

export function overhead(s: StreetsFile, net: Net, deck: Field, walls: Field, level: number): Overhead {
  const out: Overhead = { gantries: [], barrels: [], boards: [], told: [] }, masts = s.masts ?? [], lanes = new PointGrid<number>(6), all = new PointGrid<number>(6);
  for (let i = 0; i < net.n; i++) if (net.flag[i]! & F.Elevated && !(net.flag[i]! & (F.Rail | F.Bike))) for (let k = net.p0[i]!; k < net.p0[i]! + net.pn[i]!; k++) { all.add(net.X[k]!, net.Z[k]!, net.Y[k]!); if (net.Y[k]! > level - 3) lanes.add(net.X[k]!, net.Z[k]!, net.Y[k]!); }
  const from = (ni: number): RoadEdge[] => s.nodes[ni]!.edges.map((i) => s.edges[i]!).filter((e) => e.a === ni), into = (ni: number): RoadEdge[] => s.nodes[ni]!.edges.map((i) => s.edges[i]!).filter((e) => e.b === ni);
  interface Spot { e: RoadEdge; x: number; z: number; dx: number; dz: number }
  const long = (e: RoadEdge): number => { let l = 0; for (let i = 2; i < e.pts.length; i += 2) l += Math.hypot(e.pts[i]! - e.pts[i - 2]!, e.pts[i + 1]! - e.pts[i - 1]!); return l; };
  const on = (e: RoadEdge, at: number): Spot => { for (let i = 2; ; i += 2) { const dx = e.pts[i]! - e.pts[i - 2]!, dz = e.pts[i + 1]! - e.pts[i - 1]!, l = Math.hypot(dx, dz) || 1e-6; if (at <= l || i + 2 >= e.pts.length) return { e, x: e.pts[i - 2]! + (dx * at) / l, z: e.pts[i - 1]! + (dz * at) / l, dx: dx / l, dz: dz / l }; at -= l; } };
  const heightOf = (e: RoadEdge, at: number): number => { for (let i = 1; ; i++) { const l = Math.hypot(e.pts[i * 2]! - e.pts[i * 2 - 2]!, e.pts[i * 2 + 1]! - e.pts[i * 2 - 1]!) || 1e-6; if (at <= l || i + 1 >= e.elev!.length) return e.elev![i - 1]! + (e.elev![i]! - e.elev![i - 1]!) * Math.min(1, at / l); at -= l; } };
  /** The main road `d` metres before (d > 0) or after a node. */
  const along = (ni: number, d: number): Spot | null => { for (let g = 0; g < 20; g++) { const e = (d > 0 ? into(ni) : from(ni)).find(isMain); if (!e) return null; const L = long(e); if (Math.abs(d) <= L) return on(e, d > 0 ? L - d : -d); d -= Math.sign(d) * L; ni = d > 0 ? e.a : e.b; } return null; };
  const inside = (p: Spot): boolean => p.x > WORLD.minX - 60 && p.x < WORLD.maxX + 60;
  /** Place of a post just outside the right parapet, or null where a ramp, a wall or a lamp is in the way. */
  const post = (p: Spot, gap: number): number | null => {
    let o = p.e.width / 2; while (o < 14 && deck.inside(p.x - p.dz * o, p.z + p.dx * o)) o += 0.1; if (o >= 14 || o <= p.e.width / 2) return null; o += OUT - 0.1;
    const x = p.x - p.dz * o, z = p.z + p.dx * o; if (walls.inside(x, z) || walls.near(x, z, 1.2).d < 1.2) return null; for (const _ of lanes.within(x, z, 2.2)) return null;
    return masts.some((m) => Math.hypot(m[0] - x, m[2] - z) < gap) || out.gantries.some((q) => Math.hypot(q[0]! + q[2]! * q[4]! - x, q[1]! + q[3]! * q[4]! - z) < gap) ? null : o;
  };
  const yaw = (p: Spot): number => r3(Math.atan2(p.dx, p.dz)); // looks at those who come
  /** A cantilever with one board over the lanes around `mid`; the first place that is free, from the best one outwards. */
  const hang = (ni: number, [best, lo, hi]: readonly [number, number, number], what: (p: Spot, d: number) => { order: string; mid: number }): boolean => {
    for (let k = 0; k < 80; k++) {
      const d = best + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 4; if (d < lo || d > hi) continue; const p = along(ni, d); if (!p || !inside(p)) continue; const o = post(p, 7); if (o === null) continue;
      const { order, mid } = what(p, d), [w, h] = plateSize(order), y = level + UNDER + h / 2; if (mid + w / 2 > o - 0.5) continue;
      out.gantries.push([r2(p.x), r2(p.z), r3(-p.dz), r3(p.dx), r2(o), r2(mid - w / 2 + 0.3), level, r2(y)]); out.boards.push([r2(p.x - p.dz * mid), r2(y), r2(p.z + p.dx * mid), yaw(p), BOARD, order]); return true;
    }
    return false;
  };
  /** Does another road leave between a place `d` metres before a fork and the fork? */
  const other = (ni: number, d: number): boolean => { for (let g = 0; g < 30; g++) { const e = into(ni).find(isMain); if (!e) return false; d -= long(e); if (d <= 0) return false; ni = e.a; if (from(ni).some((q) => q.elev && !isMain(q))) return true; } return false; };

  for (const [x, z, num, to] of s.exits ?? []) {
    if (!num) continue;
    // the fork that belongs to this record: the road goes on, a ramp begins (the points of the graph were moved onto the surveyed deck, hence the way round)
    let ni = -1, near = 90; s.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < near && into(i).some(isMain) && from(i).some(isMain) && from(i).some((e) => e.elev && !isMain(e))) { near = d; ni = i; } });
    if (ni < 0) { if (x > WORLD.minX && x < WORLD.maxX) out.told.push(`exit ${num} at ${x}, ${z}: no fork found`); continue; }
    const before = into(ni).find(isMain)!, after = from(ni).find(isMain)!, ramp = from(ni).find((e) => e.elev && !isMain(e))!, names = boardLines(to), n = Math.min(ramp.fwd, before.fwd - 1), only = Math.max(0, Math.min(n, before.fwd - after.fwd));
    const centre = (e: RoadEdge, k: number): number => { const l = layoutOf(e, false, false).fwd.slice().sort((a, b) => a - b).slice(-k); return l.reduce((a, b) => a + b, 0) / l.length; };
    if (!hang(ni, AT_EXIT, (p) => { const [w, h] = boardSize(names, num, n, only > 0); return { order: `hwy|${w}|${h}|${num}|${names.join(';')}||${n}|${only}`, mid: centre(p.e, n) }; })) out.told.push(`exit ${num} (${names.join(', ')}): no place for the board at the fork`);
    if (!hang(ni, AHEAD, (p, d) => { const note = other(ni, d) ? `${Math.round(d / 50) * 50} m` : 'NEXT EXIT', [w, h] = boardSize([...names, note], num, 0, false); return { order: `hwy|${w}|${h}|${num}|${names.join(';')}|${note}|0|0`, mid: centre(p.e, 2) }; })) out.told.push(`exit ${num} (${names.join(', ')}): no place for the board before it`);
    // in the fork, as soon as there is room for it between the two roads
    const L = Math.min(160, long(ramp)), [gw] = plateSize(`gore|${num}`), lane = layoutOf(ramp, false, false).fwd, left = Math.min(...lane) - 1.85;
    for (let d = 10, done = false; d < L && !done; d += 2) {
      const p = on(ramp, d); let b: Spot | null = null, bd = 1e9; for (let u = Math.max(0, d - 12); u < d + 12; u += 1) { const q = on(after, u), l = Math.hypot(q.x - p.x, q.z - p.z); if (l < bd) { bd = l; b = q; } } if (!b) break;
      const gap = bd - after.width / 2 + left; if (gap < gw + 0.7) continue; const o = left - gap / 2, px = p.x - p.dz * o, pz = p.z + p.dx * o; done = true; if (gap > 6 || !deck.inside(px, pz)) break;
      out.gantries.push([r2(px), r2(pz), r3(-p.dz), r3(p.dx), 0, 0, level, r2(level + 2.95)]); out.boards.push([r2(px), r2(level + 2.3), r2(pz), yaw(p), 0.045, `gore|${num}`]);
    }
  }
  // the limit: after each ramp that has joined, and where the road comes onto the map
  let limits = 0;
  // where two roads part up there: barrels in the wedge between their lanes, as many beside each other as it holds
  const parts = (a: RoadEdge, b: RoadEdge): void => { // a leaves to the left, b to the right
    const right = (e: RoadEdge): number => (isMain(e) ? e.width / 2 : Math.max(...layoutOf(e, false, false).fwd) + 1.85), left = (e: RoadEdge): number => (isMain(e) ? -e.width / 2 : Math.min(...layoutOf(e, false, false).fwd) - 1.85); let row = 0, last = -9;
    for (let d = 6; d < Math.min(150, long(b)) && row < 5; d += 0.5) {
      const p = on(b, d), h = heightOf(b, d); if (h < 1) return; let q: Spot | null = null, u0 = 0, bd = 1e9; for (let u = Math.max(0, d - 14); u < Math.min(long(a), d + 14); u += 0.5) { const c = on(a, u), l = Math.hypot(c.x - p.x, c.z - p.z); if (l < bd) { bd = l; q = c; u0 = u; } } if (!q || Math.abs(heightOf(a, u0) - h) > 0.3) return;
      const off = (p.x - q.x) * -q.dz + (p.z - q.z) * q.dx, from = right(a), to = off + left(b), gap = to - from; if (gap < 1.5 || d - last < 1.05) continue; const n = Math.min(3, Math.floor((gap - 0.5) / 1)); last = d; row++;
      for (let k = 0; k < n; k++) { const o = (from + to) / 2 + (k - (n - 1) / 2) * 0.98; out.barrels.push([r2(q.x - q.dz * o), r2(h), r2(q.z + q.dx * o)]); }
    }
  };
  s.nodes.forEach((_, ni) => { const go = from(ni).filter((e) => e.elev && e.fwd && !e.back); if (go.length !== 2 || !into(ni).some((e) => e.elev)) return; const end = (e: RoadEdge): Spot => on(e, Math.min(60, long(e) * 0.9)), p = on(go[0]!, 0), a = end(go[0]!), b = end(go[1]!), o = (q: Spot): number => (q.x - p.x) * -p.dz + (q.z - p.z) * p.dx; if (o(a) < o(b)) parts(go[0]!, go[1]!); else parts(go[1]!, go[0]!); });
  // ramps that part: a board for each branch, side by side before the fork
  const forks = new Map<number, { e: RoadEdge; to: string }[]>();
  for (const [x, z, num, to, fx, fz] of s.exits ?? []) { if (num || fx === undefined || fz === undefined) continue; let ni = -1, near = 60; s.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.z - z); if (d < near && into(i).some((e) => e.elev) && from(i).filter((e) => e.elev).length > 1) { near = d; ni = i; } }); if (ni < 0) continue; let best: RoadEdge | null = null, bd = 25; for (const e of from(ni)) for (let u = 0, L = Math.min(110, long(e)); u < L; u += 3) { const p = on(e, u), d = Math.hypot(p.x - fx, p.z - fz); if (d < bd) { bd = d; best = e; } } if (best) (forks.get(ni) ?? forks.set(ni, []).get(ni)!).push({ e: best, to }); }
  for (const [ni, l] of forks) {
    const road = into(ni).find((e) => e.elev)!, L = long(road); if (l.length !== 2 || l[0]!.e === l[1]!.e) continue; const c = on(road, L), side = (e: RoadEdge): number => { const q = on(e, Math.min(50, long(e) * 0.8)); return (q.x - c.x) * -c.dz + (q.z - c.z) * c.dx; }; l.sort((a, b) => side(a.e) - side(b.e)); let done = false;
    for (let d = 14; d < Math.min(70, L * 0.7) && !done; d += 3) {
      const p = on(road, L - d), y = heightOf(road, L - d); if (y < 2 || !inside(p)) continue; let o = road.width / 2 + SIDE; if (y > level - 0.05) while (o < 14 && deck.inside(p.x - p.dz * o, p.z + p.dx * o)) o += 0.1; o += OUT; const x = p.x - p.dz * o, z = p.z + p.dx * o;
      if (walls.inside(x, z) || walls.near(x, z, 1).d < 1 || masts.some((m) => Math.hypot(m[0] - x, m[2] - z) < 5) || out.gantries.some((q) => Math.hypot(q[0]! - x, q[1]! - z) < 9)) continue; let hit = false; for (const q of all.within(x, z, 2)) if (Math.abs(q.v - y) < 9) hit = true; if (hit) continue;
      const names = l.map((q) => boardLines(q.to, 2)), rows = Math.max(...names.map((n) => n.length)), w = 3.5, h = r2(0.2 + rows * 0.54 + 0.72), mid = Math.max(0, ...layoutOf(road, false, false).fwd.map(Math.abs)) > 1 ? 0 : layoutOf(road, false, false).fwd[0]!, top = y + UNDER + h / 2; done = true;
      out.gantries.push([r2(p.x), r2(p.z), r3(-p.dz), r3(p.dx), r2(o), r2(mid - w), r2(y), r2(top)]); names.forEach((n, i) => { const m = mid + (i ? 1 : -1) * (w / 2 + 0.04); out.boards.push([r2(p.x - p.dz * m), r2(top), r2(p.z + p.dx * m), yaw(p), BOARD, `hwy|${w}|${h}||${n.join(';')}||${i ? 'ur' : 'ul'}|0`]); });
    }
    if (!done) out.told.push(`fork to ${l.map((q) => q.to).join(' and ')}: no place for boards`);
  }
  s.nodes.forEach((n, ni) => {
    const on1 = from(ni).find(isMain); if (!on1 || (into(ni).some(isMain) && !into(ni).some((e) => e.elev && !isMain(e)))) return;
    for (let d = into(ni).some(isMain) ? 160 : 330; d < 460; d += 6) { const p = along(ni, -d); if (!p || !inside(p)) continue; const o = post(p, 5); if (o === null) continue; const order = `max|${LIMIT}|big`, h = plateSize(order)[1]; out.gantries.push([r2(p.x), r2(p.z), r3(-p.dz), r3(p.dx), r2(o), r2(o), level, r2(level + 1.5 + h)]); out.boards.push([r2(p.x - p.dz * o), r2(level + 1.45 + h / 2), r2(p.z + p.dx * o), yaw(p), 0.045, order]); limits++;
    // the badge of the road a little farther on
    for (let u = d + 60; u < d + 260; u += 6) { const b = along(ni, -u); if (!b || !inside(b)) continue; const c = post(b, 5); if (c === null) continue; const y = level + 2.5; out.gantries.push([r2(b.x), r2(b.z), r3(-b.dz), r3(b.dx), r2(c), r2(c), level, r2(y + 0.5)]); out.boards.push([r2(b.x - b.dz * c), r2(y), r2(b.z + b.dx * c), yaw(b), 0.045, `route|gardiner|${b.dx > 0 ? 'EAST' : 'WEST'}`]); break; }
    break; }
  });
  out.told.push(`${out.boards.filter((b) => b[5].startsWith('hwy')).length} boards over the lanes, ${out.boards.filter((b) => b[5].startsWith('gore')).length} in forks, ${limits} times the limit, ${out.barrels.length} barrels`); return out;
}
