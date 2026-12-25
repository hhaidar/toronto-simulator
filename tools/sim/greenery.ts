/** The plants of the city as the page grows them, for tests and tools: which of them stand in people's way. */
import { BAKED } from '../lib/where.ts';
import { PLANTS } from '../../src/models/plants/species.ts';
import { plant, type TreeBed } from '../../src/world/planting.ts';
import { bedsOf } from '../../src/world/tree-beds.ts';
import { grounded, type FencesFile } from '../../src/world/fences-types.ts';
import { HOARDING_LENGTH as HOARD } from '../../src/models/props/construction.ts';
import type { HomesFile } from '../../src/world/homes-types.ts';
import type { Town } from './town.ts';

export interface Greenery { n: number; big: number; high: number; /** x, z, radius, kind of those that stand in the way */ list: [number, number, number, number][]; /** Kind of plant at a place, -1 for none. */ at(x: number, z: number): number }
/** Lower than this one steps over it. */ export const HIGH = 0.3;
export async function plantsOf(t: Omit<Town, 'made'>): Promise<Greenery> {
  const file = async <V>(n: string): Promise<V | null> => { const f = Bun.file(`${BAKED}/${n}.json`); return (await f.exists()) ? ((await f.json()) as V) : null; }, beds: TreeBed[] = bedsOf(t.base), P = plant(structuredClone(t.streets), t.buildings, beds, 1834, await file<FencesFile>('fences'), await file<HomesFile>('homes'));
  const F = new Float32Array(P.plants), list: [number, number, number, number][] = [], C = 2, grid = new Map<number, number[]>(), key = (a: number, b: number): number => a * 65536 + b;
  for (let i = 0; i < P.kinds.length; i++) { const p = PLANTS[P.kinds[i]!]!, o = i * 8, y = F[o + 1]!, size = F[o + 4]!, tall = p.high * size * F[o + 5]!; if (p.id.startsWith('ivy') || p.id === 'basket' || p.id === 'trail' || y > 1.6 || y + tall < HIGH + 0.15) continue; const x = F[o]!, z = F[o + 2]!, r = p.wide * size * 0.36; const k = list.push([x, z, r, P.kinds[i]!]) - 1, a = Math.floor(x / C), b = Math.floor(z / C), g = grid.get(key(a, b)); if (g) g.push(k); else grid.set(key(a, b), [k]); }
  return { n: P.kinds.length, big: list.length, high: HIGH, list, at(x, z) { const a = Math.floor(x / C), b = Math.floor(z / C); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of grid.get(key(a + i, b + j)) ?? []) { const q = list[k]!; if (Math.hypot(q[0] - x, q[1] - z) < q[2] + 0.12) return q[3]; } return -1; } };
}
/** Fences, railings and hedges on the ground, garden fences, and the boards round building sites: x0, z0, x1, z1. */
export async function linesOf(t: Omit<Town, 'made'>): Promise<[number, number, number, number][]> {
  const read = async <V>(n: string): Promise<V | null> => { const f = Bun.file(`${BAKED}/${n}.json`); return (await f.exists()) ? ((await f.json()) as V) : null; }, F = await read<FencesFile>('fences'), H = await read<HomesFile>('homes'), out: [number, number, number, number][] = [];
  for (const q of F?.runs ?? []) if (grounded(q) && q[1]! > HIGH) out.push([q[2]!, q[4]!, q[5]!, q[7]!]); for (const q of F?.solids ?? []) if (q[1]! > HIGH) out.push([q[2]!, q[3]!, q[4]!, q[5]!]); for (const q of F?.hedges ?? []) out.push([q[0]!, q[1]!, q[2]!, q[3]!]);
  for (const q of H?.fences ?? []) out.push([q[2]!, q[3]!, q[4]!, q[5]!]); for (const q of H?.hedges ?? []) out.push([q[2]!, q[3]!, q[4]!, q[5]!]);
  for (const [id, x, z, yaw] of t.streets.furniture) if (id === 'hoarding' || id === 'barrier') { const h = id === 'hoarding' ? HOARD / 2 : 0.6, c = Math.cos(yaw) * h, s = -Math.sin(yaw) * h; out.push([x - c, z - s, x + c, z + s]); }
  return out;
}
