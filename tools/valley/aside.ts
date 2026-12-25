/**
 * Posts of the Don Valley sheet that stand where somebody drives. The ramps and the crossings they lead to were laid anew after the lamps and the signals had found their places; whatever has ended up
 * in a lane or a turn steps aside, away from the nearest path, until a bus passes; a shelter or a bin that finds no room goes.
 *
 *   SHEET=valley bun tools/valley/aside.ts        after cover.ts, before roadsigns.ts and extras.ts
 */
import type { StreetsFile } from '../../src/shared/city-types.ts';
import { VALLEY } from '../../src/shared/valley.ts';
import { F } from '../../src/sim/lanes.ts';
import { layRoads } from '../../src/sim/prebuilt.ts';
import { baked } from '../lib/where.ts';

if (!VALLEY) throw new Error('only for SHEET=valley');
/** Half a bus, its margin and half a post; how far a post may go; squares in which the paths are looked up. */
const ROOM = 1.62, FAR = 5, CELL = 4;
const s = (await Bun.file(baked('streets.json')).json()) as StreetsFile, { net } = layRoads(s), cells = new Map<number, number[]>(), key = (x: number, z: number): number => Math.floor(x / CELL) * 1e5 + Math.floor(z / CELL);
for (let e = 0; e < net.n; e++) { if (net.flag[e]! & (F.Rail | F.Bike)) continue; for (let k = net.p0[e]!; k < net.p0[e]! + net.pn[e]!; k++) if (Math.abs(net.Y[k]!) < 1) { const c = key(net.X[k]!, net.Z[k]!), l = cells.get(c); if (l) l.push(k); else cells.set(c, [k]); } }
/** The nearest path, if it is nearer than a bus needs: which way it lies, and how far. */
const path = (x: number, z: number, room: number): [number, number, number] | null => { let best = room, at = -1; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const k of cells.get(key(x + a * CELL, z + b * CELL)) ?? []) { const d = Math.hypot(net.X[k]! - x, net.Z[k]! - z); if (d < best) { best = d; at = k; } } return at < 0 ? null : [net.X[at]! - x, net.Z[at]! - z, best]; };
/** The nearest free place around. */
function free(x: number, z: number, room: number): [number, number] | null { for (let r = 0.25; r <= FAR; r += 0.25) for (let a = 0; a < 24; a++) { const u = x + r * Math.cos(a * 0.2618), v = z + r * Math.sin(a * 0.2618); if (!path(u, v, room)) return [Math.round(u * 100) / 100, Math.round(v * 100) / 100]; } return null; }
let moved = 0, gone = 0; const left: string[] = [];
for (const [name, l] of [['signal', s.signals], ['lamp', s.lamps]] as const) for (const q of l) { if (!path(q[0]!, q[1]!, ROOM)) continue; const p = free(q[0]!, q[1]!, ROOM); if (p) { q[0] = p[0]; q[1] = p[1]; moved++; } else left.push(`${name} at ${q[0]!.toFixed(0)}, ${q[1]!.toFixed(0)}`); }
s.furniture = s.furniture.filter((q) => { if (q[0] === 'manhole') return true; const room = q[0] === 'transit_shelter' ? 2.5 : ROOM; if (!path(q[1], q[2], room)) return true; const p = free(q[1], q[2], room); if (!p) { gone++; return false; } q[1] = p[0]; q[2] = p[1]; moved++; return true; });
await Bun.write(baked('streets.json'), JSON.stringify(s)); console.log(`${moved} posts stepped out of a lane, ${gone} things without room gone${left.length ? `; still there: ${left.join('; ')}` : ''}`); process.exit(0);
