/**
 * Clears the stairs of the two synagogues in Kensington Market, see src/models/props/shuls.ts: the tools before this one take them for dwellings and set a porch, flower boxes and waste carts
 * against the same wall. Run after extras.ts, bins.ts and market.ts: bun tools/data/shuls-room.ts
 */
import { dirname, join } from 'node:path';
import { baked } from '../lib/where.ts';

type Row = (number | string)[];
/** Half as wide as the stairs, and from where to where they reach, in metres from the foot of the model. */
const STAIRS: Record<string, readonly [half: number, z0: number, z1: number]> = { mk_minsk: [2.7, -4.4, 1.2], mk_kiever: [3.5, -0.9, 2.8] };
const path = baked('extras.json'), homesPath = join(dirname(path), 'homes.json'), x = await Bun.file(path).json() as { things: Record<string, Row[]> }, homes = await Bun.file(homesPath).json() as { models: Record<string, Row[]>; props: Record<string, Row[]>; plants: Row[] }, gone: string[] = [];
const spots = Object.entries(STAIRS).flatMap(([id, [half, z0, z1]]) => (x.things[id] ?? []).map((t) => ({ px: t[0] as number, pz: t[2] as number, yaw: t[3] as number, half, z0, z1 })));
const inside = (px: number, pz: number): boolean => spots.some((s) => { const dx = px - s.px, dz = pz - s.pz, c = Math.cos(s.yaw), n = Math.sin(s.yaw), u = c * dx - n * dz, v = n * dx + c * dz; return Math.abs(u) < s.half && v > s.z0 && v < s.z1; });
const clear = (name: string, rows: Row[], first = 0): Row[] => rows.filter((r) => { const away = inside(r[first] as number, r[first + 2] as number); if (away) gone.push(`${name} ${r[first]}, ${r[first + 2]}`); return !away; });
for (const id of Object.keys(x.things)) if (!(id in STAIRS)) x.things[id] = clear(id, x.things[id]!);
for (const set of [homes.models, homes.props]) for (const id of Object.keys(set)) set[id] = clear(id, set[id]!);
homes.plants = clear('plant', homes.plants, 1);
if (gone.length) { await Bun.write(path, JSON.stringify(x)); await Bun.write(homesPath, JSON.stringify(homes)); } console.log(`shuls: ${spots.length} fronts, taken away: ${gone.join(' | ') || 'nothing'}`);
