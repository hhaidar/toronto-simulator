/**
 * Signs of the Don Valley Parkway: a board on a cantilever over the lanes that leave at every exit, one that announces it, the small one in the fork, and the speed limit after a ramp has joined.
 * Names and numbers are those of the map (© OpenStreetMap contributors, ODbL). The steel goes into `gantries`, the signs into `boards` of streets.json, as those of the Gardiner (tools/data/viaduct-signs.ts).
 *
 *   SHEET=valley bun tools/valley/boards.ts        after lane-room.ts, before roadsigns.ts
 */
import type { RoadEdge, StreetsFile } from '../../src/shared/city-types.ts';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { RiseFile } from '../../src/shared/rise.ts';
import { underHigh } from '../../src/shared/spans.ts';
import { setValley, spanned, valleyAt, VALLEY, type ValleyFile } from '../../src/shared/valley.ts';
import { layoutOf } from '../../src/sim/lanes.ts';
import { BOARD, plateSize } from '../../src/world/roadsigns-types.ts';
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
const inside = (p: Spot): boolean => Math.min(p.x - WORLD.minX, WORLD.maxX - p.x, p.z - WORLD.minZ, WORLD.maxZ - p.z) > 40;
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
const brief = (t: string): string => t.replace(/ Street\b/, ' St').replace(/ Avenue\b/, ' Ave').replace(/ Road\b/, ' Rd').replace(/ Drive\b/, ' Dr').replace(/ Boulevard\b/, ' Blvd').replace(/ Parkway\b/, ' Pkwy').replace(/ Expressway\b/, ' Expwy').replace(/\b(West|East|North|South)bound\b/, '$1').replace(/ (?:North)$/, ' N').replace(/ South$/, ' S').replace(/ East$/, ' E').replace(/ West$/, ' W');
const size = (lines: string[], num: string, note: string, arrows: number, wide: number): [number, number] => [r2(Math.max(wide, 0.7 + Math.max(...lines.map((t) => t.length)) * 0.265)), r2(0.36 + (num ? 0.44 : 0) + lines.length * 0.56 + (note ? 0.46 : 0) + (arrows ? 0.78 : 0))];

// what the map says about a ramp: names on its first pieces, the number on the fork
const ramps = osm.ways.filter((w) => /_link$/.test(w.tags.highway ?? '')).map((w) => ({ l: wayLine(osm, w), to: w.tags['destination:street'] ?? w.tags.destination ?? '', num: w.tags['junction:ref'] ?? '' })).filter((r) => r.to && !/Don Valley/.test(r.to) && r.l.length >= 4); // (who is on the parkway needs no sign to it)
const about = (e: RoadEdge): { to: string; num: string } | null => { let best: (typeof ramps)[number] | null = null, far = 6; for (const r of ramps) { let d = 0, n = 0; for (const u of [0.15, 0.3, 0.5]) { const p = on(e, Math.min(length.get(e)! * u, 60 * u * 2)), c = beside(r.l, p.x, p.z); d += Math.abs(c.o) + (c.s < -2 ? -c.s : 0); n++; } if (d / n < far) { far = d / n; best = r; } } return best; };

let exits = 0, limits = 0;
s.nodes.forEach((_, ni) => {
  const before = into(ni).find(isMain), after = from(ni).find(isMain), ramp = from(ni).find((e) => e.elev && !isMain(e)); if (!before || !after || !ramp || !inside(on(ramp, 0))) return;
  const info = about(ramp); if (!info) { told.push(`ramp at ${s.nodes[ni]!.x}, ${s.nodes[ni]!.z}: the map has no name for it`); return; } exits++;
  const { num } = info, names = info.to.split(';').map(brief).slice(0, 2), n = Math.max(1, Math.min(ramp.fwd, before.fwd - 1)), only = Math.max(0, Math.min(n, before.fwd - after.fwd)), end = on(ramp, Math.min(70, length.get(ramp)! * 0.9)), c = beside(after.pts, end.x, end.z), left = c.o < 0;
  const centre = (e: RoadEdge, k: number): number => { const l = layoutOf(e, false, false).fwd.slice().sort((a, b) => (left ? b - a : a - b)).slice(-k); return l.reduce((a, b) => a + b, 0) / l.length; };
  if (!hang(ni, AT_EXIT, (p) => { const [w, h] = size(names, num, '', n, n * 2.9); return { order: `hwy|${w}|${h}|${num}|${names.join(';')}||${n}|${only}`, mid: centre(p.e, n) }; })) told.push(`exit ${num} (${names.join(', ')}) at ${s.nodes[ni]!.x}, ${s.nodes[ni]!.z}: no place for the board at the fork`);
  if (!hang(ni, AHEAD, (p, d) => { const note = `${Math.round(d / 50) * 50} m`, [w, h] = size(names, num, note, 0, 0); return { order: `hwy|${w}|${h}|${num}|${names.join(';')}|${note}|0|0`, mid: centre(p.e, Math.min(2, p.e.fwd)) }; })) told.push(`exit ${num} (${names.join(', ')}): no place for the board before it`);
  // in the fork, as soon as there is grass between the two roads
  const order = num ? `gore|${num}` : ''; if (!order) return; const [gw] = plateSize(order);
  for (let d = 12; d < Math.min(200, length.get(ramp)! - 5); d += 2) {
    const p = on(ramp, d), q = beside(after.pts, p.x, p.z); if (q.s >= length.get(after)!) break; const gap = Math.abs(q.o) - after.width / 2 - ramp.width / 2; if (gap < gw + 1) continue; const o = (left ? 1 : -1) * (ramp.width / 2 + gap / 2), [x, z] = place(p, o), y = valleyAt(x, z);
    if (gap < 9 && Math.abs(y - p.y) < 2 && open(x, z)) { gantries.push([r2(x), r2(z), r3(-p.dz), r3(p.dx), 0, 0, r2(y), r2(y + 2.95)]); boards.push([r2(x), r2(y + 2.3), r2(z), yaw(p), 0.045, order]); } break;
  }
});
s.nodes.forEach((_, ni) => {
  if (!from(ni).some(isMain) || (into(ni).some(isMain) && !into(ni).some((e) => e.elev && !isMain(e)))) return;
  for (let d = 170; d < 420; d += 6) { const p = along(ni, -d); if (!p || !inside(p)) continue; const at = post(p, 6); if (!at) continue; const order = `max|${LIMIT}|big`, h = plateSize(order)[1], [x, z] = place(p, at.o), y = Math.max(at.foot, p.y); gantries.push([r2(p.x), r2(p.z), r3(-p.dz), r3(p.dx), r2(at.o), r2(at.o), r2(at.foot), r2(y + 1.5 + h)]); boards.push([r2(x), r2(y + 1.45 + h / 2), r2(z), yaw(p), 0.045, order]); limits++; break; }
});
s.gantries = gantries; s.boards = boards; await Bun.write(baked('streets.json'), JSON.stringify(s));
console.log([...told, `${exits} exits: ${boards.filter((b) => b[5].startsWith('hwy')).length} boards over the lanes, ${boards.filter((b) => b[5].startsWith('gore')).length} in forks, ${limits} times the limit`].join('\n')); process.exit(0);
