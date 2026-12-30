/**
 * Signs of the Don Valley Parkway: a board on a cantilever over the lanes that leave at every exit, one that announces it, the small one in the fork, the speed limit and the badge of the road after a ramp has joined,
 * and near the Leaside Bridge the two boards with lamps. Wording and looks after photographs (tools/signs/highway-art.ts).
 * Names and numbers are those of the map (© OpenStreetMap contributors, ODbL). The steel goes into `gantries`, the signs into `boards` of streets.json, as those of the Gardiner (tools/data/viaduct-signs.ts).
 *
 *   SHEET=valley bun tools/valley/boards.ts        after lane-room.ts, before roadsigns.ts
 */
import type { RoadEdge, StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { RiseFile } from '../../src/shared/rise.ts';
import { underHigh } from '../../src/shared/spans.ts';
import { V_BOX, setValley, spanned, valleyAt, VALLEY, type ValleyFile } from '../../src/shared/valley.ts';
import { layoutOf } from '../../src/sim/lanes.ts';
import { BOARD, boardLines, boardSize, plateSize } from '../../src/world/roadsigns-types.ts';
import { r2, r3 } from '../data/streets-geom.ts';
import { loadOsm, wayLine } from '../data/streets-osm.ts';
import { baked } from '../lib/where.ts';
import { beside } from './align.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
/** Room under a board, how far a post stands behind the guide rail, the limit (maxspeed of every piece of the road), and where a board may hang, metres before the fork: first choice, nearest, farthest. */
const UNDER = 5.4, OUT = 1.3, LIMIT = 90, AT_EXIT = [24, 10, 90] as const, AHEAD = [500, 380, 760] as const;
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, osm = await loadOsm(); setValley(((await Bun.file(baked('rise.json')).json()) as RiseFile & { valley: ValleyFile }).valley);
const isMain = (e: RoadEdge): boolean => !!e.elev && e.cls === 'motorway' && /Don Valley Parkway|Gardiner/.test(e.name), low = s.edges.filter((e) => e.elev);
const long = (e: RoadEdge): number => { let l = 0; for (let i = 2; i < e.pts.length; i += 2) l += Math.hypot(e.pts[i]! - e.pts[i - 2]!, e.pts[i + 1]! - e.pts[i - 1]!); return l; }, length = new Map(low.map((e) => [e, long(e)]));
interface Spot { e: RoadEdge; x: number; y: number; z: number; dx: number; dz: number }
const on = (e: RoadEdge, at: number): Spot => { for (let i = 2; ; i += 2) { const dx = e.pts[i]! - e.pts[i - 2]!, dz = e.pts[i + 1]! - e.pts[i - 1]!, l = Math.hypot(dx, dz) || 1e-6; if (at <= l || i + 2 >= e.pts.length) { const t = Math.min(1, at / l), k = i / 2; return { e, x: e.pts[i - 2]! + dx * t, y: e.elev![k - 1]! + (e.elev![k]! - e.elev![k - 1]!) * t, z: e.pts[i - 1]! + dz * t, dx: dx / l, dz: dz / l }; } at -= l; } };
const from = (ni: number): RoadEdge[] => s.nodes[ni]!.edges.map((i) => s.edges[i]!).filter((e) => e.a === ni), into = (ni: number): RoadEdge[] => s.nodes[ni]!.edges.map((i) => s.edges[i]!).filter((e) => e.b === ni);
/** The parkway `d` metres before (d > 0) or after a node. */
const along = (ni: number, d: number): Spot | null => { for (let g = 0; g < 30; g++) { const e = (d > 0 ? into(ni) : from(ni)).find(isMain); if (!e) return null; const L = length.get(e)!; if (Math.abs(d) <= L) return on(e, d > 0 ? L - d : -d); d -= Math.sign(d) * L; ni = d > 0 ? e.a : e.b; } return null; };
const inside = (p: Spot): boolean => Math.min(p.x - V_BOX.minX, WORLD.maxX - p.x, p.z - WORLD.minZ, WORLD.maxZ - p.z) > 40;
const gantries: number[][] = [], boards: NonNullable<StreetsFile['boards']> = [], told: string[] = [], masts = s.masts ?? [], place = (p: Spot, o: number): [number, number] => [p.x - p.dz * o, p.z + p.dx * o];
/** Whether a road other than `but` runs at a place, less than `r` metres beside its edge and between two heights. */
const road = (x: number, z: number, r: number, y0: number, y1: number, but?: RoadEdge): boolean => low.some((g) => { if (g === but) return false; const c = beside(g.pts, x, z); if (c.s < -1 || c.s > length.get(g)! + 1 || Math.abs(c.o) > g.width / 2 + r) return false; const y = on(g, Math.max(0, c.s)).y; return y > y0 && y < y1; });
const open = (x: number, z: number): boolean => [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].every(([a, b]) => !spanned(x + a!, z + b!) && !underHigh(x + a!, z + b!, 3));
/** Where a post may stand right of the road, or null. */
const post = (p: Spot, gap: number): { o: number; foot: number } | null => { const o = p.e.width / 2 + OUT, [x, z] = place(p, o), foot = valleyAt(x, z); if (Math.abs(foot - p.y) > 3.2 || !open(x, z) || road(x, z, 0.9, foot - 3, foot + 14, p.e) || masts.some((m) => Math.hypot(m[0] - x, m[2] - z) < gap) || gantries.some((q) => Math.hypot(q[0]! + q[2]! * q[4]! - x, q[1]! + q[3]! * q[4]! - z) < gap)) return null; return { o, foot }; };
const yaw = (p: Spot): number => r3(Math.atan2(p.dx, p.dz)); // looks at those who come
const hang = (ni: number, [best, lo, hi]: readonly [number, number, number], what: (p: Spot, d: number) => { order: string; mid: number }): boolean => {
  for (let k = 0; k < 200; k++) {
    const d = best + (k & 1 ? 1 : -1) * Math.ceil(k / 2) * 4; if (d < lo || d > hi) continue; const p = along(ni, d); if (!p || !inside(p)) continue; const at = post(p, 9); if (!at) continue; const { order, mid } = what(p, d), [w, h] = plateSize(order), y = p.y + UNDER + h / 2;
    if (mid + w / 2 > at.o - 0.4) continue; const ends = [mid - w / 2, mid, mid + w / 2].map((o) => place(p, o)); if (ends.some(([x, z]) => !open(x, z) || road(x, z, 1, p.y + 2.5, p.y + 14))) continue;
    gantries.push([r2(p.x), r2(p.z), r3(-p.dz), r3(p.dx), r2(at.o), r2(mid - w / 2 + 0.3), r2(at.foot), r2(y)]); const [x, z] = place(p, mid); boards.push([r2(x), r2(y), r2(z), yaw(p), BOARD, order]); return true;
  }
  return false;
};
/** Does another road leave between a place `d` metres before a fork and the fork? */
const other = (ni: number, d: number): boolean => { for (let g = 0; g < 30; g++) { const e = into(ni).find(isMain); if (!e) return false; d -= length.get(e)!; if (d <= 0) return false; ni = e.a; if (from(ni).some((q) => q.elev && !isMain(q))) return true; } return false; };

// what the map says about a ramp: names on its first pieces, the number on the fork
const ramps = osm.ways.filter((w) => /_link$/.test(w.tags.highway ?? '')).map((w) => ({ l: wayLine(osm, w), to: w.tags['destination:street'] ?? w.tags.destination ?? '', num: w.tags['junction:ref'] ?? '' })).filter((r) => r.to && !/Don Valley/.test(r.to) && r.l.length >= 4); // (who is on the parkway needs no sign to it)
const about = (e: RoadEdge): { to: string; num: string } | null => { let best: (typeof ramps)[number] | null = null, far = 6; for (const r of ramps) { let d = 0, n = 0; for (const u of [0.15, 0.3, 0.5]) { const p = on(e, Math.min(length.get(e)! * u, 60 * u * 2)), c = beside(r.l, p.x, p.z); d += Math.abs(c.o) + (c.s < -2 ? -c.s : 0); n++; } if (d / n < far) { far = d / n; best = r; } } return best; };

let exits = 0, limits = 0, badges = 0;
/** Where the road as a whole leads from a fork, not only its next bend. */
const heading = (ni: number, valley: boolean): string => { let a: Spot | null = null, b: Spot | null = null; for (let d = 1600; d > 0 && !a; d -= 200) a = along(ni, d); for (let d = 1600; d > 0 && !b; d -= 200) b = along(ni, -d); const n = s.nodes[ni]!, dx = (b ?? n).x - (a ?? n).x, dz = (b ?? n).z - (a ?? n).z; return valley ? (dz > 0 ? 'SOUTH' : 'NORTH') : dx > 0 ? 'EAST' : 'WEST'; };
s.nodes.forEach((_, ni) => {
  const before = into(ni).find(isMain), after = from(ni).find(isMain), ramp = from(ni).find((e) => e.elev && !isMain(e)); if (!before || !after || !ramp || !inside(on(ramp, 0))) return;
  const info = about(ramp); if (!info) { told.push(`ramp at ${s.nodes[ni]!.x}, ${s.nodes[ni]!.z}: the map has no name for it`); return; } exits++;
  const { num } = info, names = boardLines(info.to, 2), n = Math.max(1, Math.min(ramp.fwd, before.fwd - 1)), only = Math.max(0, Math.min(n, before.fwd - after.fwd)), end = on(ramp, Math.min(70, length.get(ramp)! * 0.9)), c = beside(after.pts, end.x, end.z), left = c.o < 0;
  const centre = (e: RoadEdge, k: number): number => { const l = layoutOf(e, false, false).fwd.slice().sort((a, b) => (left ? b - a : a - b)).slice(-k); return l.reduce((a, b) => a + b, 0) / l.length; };
  if (!hang(ni, AT_EXIT, (p) => { const [w, h] = boardSize(names, num, n, only > 0); return { order: `hwy|${w}|${h}|${num}|${names.join(';')}||${n}|${only}`, mid: centre(p.e, n) }; })) told.push(`exit ${num} (${names.join(', ')}) at ${s.nodes[ni]!.x}, ${s.nodes[ni]!.z}: no place for the board at the fork`);
  if (!hang(ni, AHEAD, (p, d) => { const note = other(ni, d) ? `${Math.round(d / 50) * 50} m` : 'NEXT EXIT', [w, h] = boardSize([...names, note], num, 0, false); return { order: `hwy|${w}|${h}|${num}|${names.join(';')}|${note}|0|0`, mid: centre(p.e, Math.min(2, p.e.fwd)) }; })) told.push(`exit ${num} (${names.join(', ')}): no place for the board before it`);
  // in the fork, as soon as there is grass between the two roads
  const order = num ? `gore|${num}` : ''; if (!order) return; const [gw] = plateSize(order);
  for (let d = 12; d < Math.min(200, length.get(ramp)! - 5); d += 2) {
    const p = on(ramp, d), q = beside(after.pts, p.x, p.z); if (q.s >= length.get(after)!) break; const gap = Math.abs(q.o) - after.width / 2 - ramp.width / 2; if (gap < gw + 1) continue; const o = (left ? 1 : -1) * (ramp.width / 2 + gap / 2), [x, z] = place(p, o), y = valleyAt(x, z);
    if (gap < 9 && Math.abs(y - p.y) < 2 && open(x, z)) { gantries.push([r2(x), r2(z), r3(-p.dz), r3(p.dx), 0, 0, r2(y), r2(y + 2.95)]); boards.push([r2(x), r2(y + 2.3), r2(z), yaw(p), 0.045, order]); } break;
  }
});
s.nodes.forEach((_, ni) => {
  if (!from(ni).some(isMain) || (into(ni).some(isMain) && !into(ni).some((e) => e.elev && !isMain(e)))) return;
  for (let d = 170; d < 420; d += 6) { const p = along(ni, -d); if (!p || !inside(p)) continue; const at = post(p, 6); if (!at) continue; const order = `max|${LIMIT}|big`, h = plateSize(order)[1], [x, z] = place(p, at.o), y = Math.max(at.foot, p.y); gantries.push([r2(p.x), r2(p.z), r3(-p.dz), r3(p.dx), r2(at.o), r2(at.o), r2(at.foot), r2(y + 1.5 + h)]); boards.push([r2(x), r2(y + 1.45 + h / 2), r2(z), yaw(p), 0.045, order]); limits++;
    // the badge of the road, as soon as there is room behind it; towards downtown the way on to the other road stands below
    for (let u = d + 70; u < d + 330; u += 6) { const b = along(ni, -u); if (!b || !inside(b)) continue; const c = post(b, 6); if (!c) continue; const [bx, bz] = place(b, c.o), valley = /Don Valley/.test(b.e.name), k = heading(ni, valley), top = Math.max(c.foot, b.y), more = valley && k === 'SOUTH' && b.z > -300, y0 = top + 2.1; const l: [string, number][] = more ? [['way|WEST', y0], ['route|gardiner|up', y0 + 0.66], [`route|dvp|${k}`, y0 + 1.64]] : [[`route|${valley ? 'dvp' : 'gardiner'}|${k}`, y0 + 0.2]];
      gantries.push([r2(b.x), r2(b.z), r3(-b.dz), r3(b.dx), r2(c.o), r2(c.o), r2(c.foot), r2(l.at(-1)![1] + 0.45)]); for (const [id, y] of l) boards.push([r2(bx), r2(y), r2(bz), yaw(b), 0.045, id]); badges++; break; }
    break; }
});
// the two boards with lamps near the Leaside Bridge, on a frame that spans one direction, and what else is to be found on the way to Don Mills Road South
const nearest = (x: number, z: number, way: string): Spot | null => { let best: Spot | null = null, bd = 200; for (const e of s.edges) if (isMain(e)) for (let u = 0, L = length.get(e)!; u < L; u += 4) { const p = on(e, u), d = Math.hypot(p.x - x, p.z - z); if (d < bd && heading(e.a, true) === way) { bd = d; best = p; } } return best; };
for (const [x, z, way, text] of [[-395, -330, 'NORTH', 'DVP  MOVING WELL;TO EGLINTON AVE  6 MIN;TO HWY 401       11 MIN'], [-700, -40, 'SOUTH', 'DVP;MOVING WELL;TO  GARDINER  4 MIN']] as const) {
  let done = false; const c = nearest(x, z, way); if (c) for (let k = 0; k < 160 && !done; k++) { const L = length.get(c.e)!; let u = 0, bd = 1e9; for (let t = 0; t < L; t += 2) { const q = on(c.e, t), d = Math.hypot(q.x - c.x, q.z - c.z); if (d < bd) { bd = d; u = t; } } const at = u + (k & 1 ? -1 : 1) * Math.ceil(k / 2) * 5; if (at < 3 || at > L - 3) continue; const p = on(c.e, at), r = post(p, 6); if (!r) continue; const l = -(p.e.width / 2 + 0.75), [lx, lz] = place(p, l), w = 8.2, h = 1.9, y = p.y + UNDER + h / 2; if (!open(lx, lz) || road(lx, lz, 0.4, p.y - 2, p.y + 8, p.e)) continue;
    const mid = (r.o + l) / 2, [bx, bz] = place(p, mid); gantries.push([r2(p.x), r2(p.z), r3(-p.dz), r3(p.dx), r2(r.o), r2(l), r2(r.foot), r2(y), r2(valleyAt(lx, lz))]); boards.push([r2(bx - p.dx * 0.64), r2(y), r2(bz - p.dz * 0.64), yaw(p), BOARD, `cms|${w}|${h}|${text}`]); done = true; }
  if (!done) told.push(`no place for the board with lamps near ${x}, ${z}`);
}
{ const q = boards.find((b) => /^hwy.*\|7A\|Don Mills Rd\.;SOUTH\|\|/.test(b[5]) && b[3] < 0), p = q ? nearest(q[0], q[2], 'SOUTH') : null; let done = false; if (p) for (let u = 14; u < 120 && !done; u += 4) { const L = length.get(p.e)!; let best = 0, bd = 1e9; for (let t = 0; t < L; t += 2) { const c = on(p.e, t), d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = t; } } if (best - u < 0) break; const c = on(p.e, best - u), at = post(c, 7); if (!at) continue; const [x, z] = place(c, at.o + 0.4), y = Math.max(at.foot, c.y) + 1.6; gantries.push([r2(c.x), r2(c.z), r3(-c.dz), r3(c.dx), r2(at.o + 0.4), r2(at.o + 0.4), r2(at.foot), r2(y + 1.95)]); boards.push([r2(x), r2(y + 0.5), r2(z), yaw(c), 0.045, 'hosp|'], [r2(x), r2(y + 1.42), r2(z), yaw(c), 0.045, 'sight|East York;Civic Centre']); done = true; } if (!done) told.push('no place for the blue signs before Don Mills Road South'); }
s.gantries = gantries; s.boards = boards; await Bun.write(baked('streets.json'), JSON.stringify(s));
console.log([...told, `${exits} exits: ${boards.filter((b) => b[5].startsWith('hwy')).length} boards over the lanes, ${boards.filter((b) => b[5].startsWith('gore')).length} in forks, ${limits} times the limit, ${badges} badges of the road`].join('\n')); process.exit(0);
