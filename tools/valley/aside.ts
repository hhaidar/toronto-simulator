/**
 * Posts of the Don Valley sheet that stand where somebody drives. The ramps and the crossings they lead to were laid anew after the lamps and the signals had found their places; whatever has ended up
 * in a lane or a turn steps aside, away from the nearest path, until a bus passes; a shelter or a bin that finds no room goes. The same for the towers of the power line, whose four feet have to stay beside the pavement
 * (the map has them within a metre or two).
 *
 *   SHEET=valley bun tools/valley/aside.ts        after cover.ts, before roadsigns.ts and extras.ts
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { landAt } from '../../src/shared/land.ts';
import { VALLEY, valleyAt } from '../../src/shared/valley.ts';
import { F } from '../../src/sim/lanes.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { Field, polysToSet } from '../data/streets-geom.ts';
import { layLand } from '../lib/land.ts';
import { baked } from '../lib/where.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
/** Half a bus, its margin and half a post; how far a post may go; squares in which the paths are looked up. */
const ROOM = 1.62, FAR = 9, CELL = 4;
await layLand();
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, { net } = layRoads(s), cells = new Map<number, number[]>(), key = (x: number, z: number): number => Math.floor(x / CELL) * 1e5 + Math.floor(z / CELL);
for (let e = 0; e < net.n; e++) { if (net.flag[e]! & (F.Rail | F.Bike)) continue; for (let k = net.p0[e]!; k < net.p0[e]! + net.pn[e]!; k++) if (Math.abs(net.Y[k]!) < 1) { const c = key(net.X[k]!, net.Z[k]!), l = cells.get(c); if (l) l.push(k); else cells.set(c, [k]); } }
/** The nearest path, if it is nearer than a bus needs: which way it lies, and how far. */
const path = (x: number, z: number, room: number): [number, number, number] | null => { let best = room, at = -1; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const k of cells.get(key(x + a * CELL, z + b * CELL)) ?? []) { const d = Math.hypot(net.X[k]! - x, net.Z[k]! - z); if (d < best) { best = d; at = k; } } return at < 0 ? null : [net.X[at]! - x, net.Z[at]! - z, best]; };
/** Roads that lie on the ground, in the valley or at the height of the street, and not on a bridge: nothing stands between their lanes either. */
const ramps = s.edges.filter((e) => e.elev).map((e) => ({ e, x0: Math.min(...e.pts.filter((_, i) => !(i & 1))) - 12, x1: Math.max(...e.pts.filter((_, i) => !(i & 1))) + 12, z0: Math.min(...e.pts.filter((_, i) => i & 1)) - 12, z1: Math.max(...e.pts.filter((_, i) => i & 1)) + 12 }));
/** Does a place whose ground is at height y lie on such a road, or nearer to its edge than `more`? */
const on = (x: number, z: number, y: number, more: number, up = 1.5): boolean => ramps.some(({ e, x0, x1, z0, z1 }) => { if (x < x0 || x > x1 || z < z0 || z > z1) return false; for (let i = 2; i < e.pts.length; i += 2) { const ax = e.pts[i - 2]!, az = e.pts[i - 1]!, dx = e.pts[i]! - ax, dz = e.pts[i + 1]! - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.abs(e.elev![i / 2 - 1]! + (e.elev![i / 2]! - e.elev![i / 2 - 1]!) * t - y) < up && Math.hypot(ax + dx * t - x, az + dz * t - z) < e.width / 2 + more) return true; } return false; });
const decks = new Field(polysToSet(s.decks.filter((d) => d.kind === 'bridge').map((d) => d.poly))), asphalt = new Field(polysToSet(s.road));
/** Height of the ground below a post. A bridge counts only as far as it is drawn, not for the hand's width more that the land has it. */
const under = (x: number, z: number): number => { const y = landAt(x, z); return y || valleyAt(x, z) > -1 || decks.depth(x, z, 1) > 0.15 ? y : valleyAt(x, z); };
/** Is a place on such a road, or farther in on the carriageway of a street than `deep`? */
const onRamp = (x: number, z: number, deep = 0.05): boolean => on(x, z, under(x, z), 0.35) || asphalt.depth(x, z, 1) > deep;
/** Things that have their place on the carriageway. */ const ROAD = /^(manhole|bike_|bollard|cone|barrier|hoarding)/;
/** The nearest free place around. */
function free(x: number, z: number, room: number): [number, number] | null { for (let r = 0.25; r <= FAR; r += 0.25) for (let a = 0; a < 24; a++) { const u = x + r * Math.cos(a * 0.2618), v = z + r * Math.sin(a * 0.2618); if (!path(u, v, room) && !onRamp(u, v, -0.3)) return [Math.round(u * 100) / 100, Math.round(v * 100) / 100]; } return null; }
let moved = 0, gone = 0; const left: string[] = [];
for (const [name, l] of [['signal', s.signals], ['lamp', s.lamps]] as const) for (const q of l) { if (!path(q[0]!, q[1]!, ROOM) && !onRamp(q[0]!, q[1]!)) continue; const p = free(q[0]!, q[1]!, ROOM); if (p) { q[0] = p[0]; q[1] = p[1]; moved++; } else left.push(`${name} at ${q[0]!.toFixed(0)}, ${q[1]!.toFixed(0)}`); }
s.furniture = s.furniture.filter((q) => { if (q[0] === 'manhole') return true; const room = q[0] === 'transit_shelter' ? 2.5 : ROOM; if (!path(q[1], q[2], room) && !onRamp(q[1], q[2], ROAD.test(q[0]) ? 99 : 0.05)) return true; const p = free(q[1], q[2], room); if (!p) { gone++; return false; } q[1] = p[0]; q[2] = p[1]; moved++; return true; });
// the towers: their feet stand square to the line, `TOWER` metres to each side of the middle (Kind.foot in src/world/valley-marks.ts); lines that meet at a tower move with it
const TOWER = { low: 2.4, tall: 3.4, taller: 4.2 }, BESIDE = 0.7, towers = new Map<string, { x: number; z: number; half: number; ux: number; uz: number; own: { pts: number[]; i: number }[] }>(); let shifted = 0;
for (const l of s.power ?? []) for (let i = 0; i < l.pts.length; i += 2) {
  const x = l.pts[i]!, z = l.pts[i + 1]!, a = Math.max(0, i - 2), b = Math.min(l.pts.length - 2, i + 2), dx = l.pts[b]! - l.pts[a]!, dz = l.pts[b + 1]! - l.pts[a + 1]!, L = Math.hypot(dx, dz) || 1, half = l.wires <= 3 ? TOWER.low : l.high ? TOWER.taller : TOWER.tall, k = `${Math.round(x / 4)},${Math.round(z / 4)}`, had = towers.get(k);
  if (had) { had.half = Math.max(had.half, half); had.own.push({ pts: l.pts, i }); } else towers.set(k, { x, z, half, ux: dx / L, uz: dz / L, own: [{ pts: l.pts, i }] });
}
for (const t of towers.values()) {
  const { x, z } = t, clear = (u: number, v: number): boolean => { for (let a = -1; a <= 1; a += 0.5) for (const b of [-1, 1]) for (const [p, q] of [[a, b], [b, a]] as const) { const m = u + (t.ux * p - t.uz * q) * t.half, n = v + (t.uz * p + t.ux * q) * t.half; if (on(m, n, valleyAt(x, z), BESIDE, 4)) return false; } return true; };
  if (clear(x, z)) continue; let best: [number, number] | null = null; for (let r = 0.25; r <= 8 && !best; r += 0.25) for (let a = 0; a < 24 && !best; a++) { const u = x + r * Math.cos(a * 0.2618), v = z + r * Math.sin(a * 0.2618); if (clear(u, v) && Math.abs(valleyAt(u, v) - valleyAt(x, z)) < 2) best = [u, v]; }
  if (!best) { left.push(`tower at ${x.toFixed(0)}, ${z.toFixed(0)}`); continue; } shifted++; for (const o of t.own) { o.pts[o.i] = Math.round((o.pts[o.i]! + best[0] - x) * 10) / 10; o.pts[o.i + 1] = Math.round((o.pts[o.i + 1]! + best[1] - z) * 10) / 10; }
}
await Bun.write(baked('streets.json'), JSON.stringify(s)); console.log(`${moved} posts and ${shifted} towers stepped out of a lane, ${gone} things without room gone${left.length ? `; still there: ${left.join('; ')}` : ''}`); process.exit(0);
