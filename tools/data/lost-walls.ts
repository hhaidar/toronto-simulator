/**
 * Takes down what hung on walls that are gone, because a landmark stands there now: paintings, names, and the doors, meters and pipes of the lanes.
 * Cheaper than a new extras.ts, which would lose everything that later scripts have put into extras.json. A second run changes nothing.
 *
 *   bun tools/data/lost-walls.ts [--dry]        after a new landmark, before footholds.ts
 */
import type { BuildingsFile } from '../../src/shared/city-types.ts';
import type { ExtrasFile } from '../../src/world/extras-types.ts';
import { flags } from '../lib/browser.ts';
import { baked } from '../lib/where.ts';
import { loadSite } from './extras/site.ts';

const { f } = flags(), path = baked('extras.json'), x = (await Bun.file(path).json()) as ExtrasFile, site = await loadSite({ fences: true, yards: true });
const key = (a: number, b: number, t: number): string => `${Math.round(a * 20)},${Math.round(b * 20)},${Math.round(Math.cos(t) * 20) * 100 + Math.round(Math.sin(t) * 20)}`, there = new Set<string>();
for (const w of site.walls) { const t = Math.atan2(w.dz, w.dx); for (const a of [-0.05, 0, 0.05]) for (const b of [-0.05, 0, 0.05]) for (const c of [-0.05, 0, 0.05]) there.add(key(w.x0 + a, w.z0 + b, t + c)); }
const gone = new Set(x.walls.flatMap(([a, b, t], i) => (there.has(key(a!, b!, t!)) ? [] : [i])));
/** Outlines on which such a wall lies: the houses that a landmark has taken. */
const starts = [...gone].map((i) => x.walls[i]!), all = ((await Bun.file(baked('buildings.json')).json()) as BuildingsFile).buildings;
const taken = all.filter((b) => { for (let i = 0; i < b.outer.length; i += 2) if (starts.some((s) => Math.hypot(s[0]! - b.outer[i]!, s[1]! - b.outer[i + 1]!) < 0.08)) return true; return false; });
const by = (px: number, pz: number): boolean => taken.some(({ outer: o }) => { for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) { const ax = o[j]!, az = o[j + 1]!, dx = o[i]! - ax, dz = o[i + 1]! - az, u = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(ax + dx * u - px, az + dz * u - pz) < 0.35) return true; } return false; });
/** What hangs on a wall. */ const HUNG = /^(back_door|roller_door|wall_lamp|wall_ac|gas_meter|downpipe|vent_hood|conduit)$/;
const n = x.prints.length; x.prints = x.prints.filter((q) => !gone.has(q[1]!)); let things = 0; const kinds: string[] = [];
for (const k in x.things) { if (!HUNG.test(k)) continue; const a = x.things[k]!, b = a.filter((q) => !by(q[0]!, q[2]!)); if (b.length < a.length) { kinds.push(`${k} ${a.length - b.length}`); things += a.length - b.length; x.things[k] = b; } }
console.log(`${taken.length} houses gone (${taken.map((b) => b.name ?? b.osm).slice(0, 12).join(', ')}): ${n - x.prints.length} pictures and ${things} things taken down${kinds.length ? ` (${kinds.join(', ')})` : ''}`);
if (f.dry !== 'true' && (things || n > x.prints.length)) await Bun.write(path, JSON.stringify(x));
