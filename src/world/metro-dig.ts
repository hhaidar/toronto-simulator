/** A station of the subway as the graphics chip and the walker want it: built in its own frame, then put into the world. Free of engine imports, so a worker can do it. */
import { materialTable } from '../core/materials.ts';
import { buildStation } from '../models/metro/index.ts';
import { buildBvh, type Bvh } from '../render/bvh.ts';
import type { LampRow } from '../render/metro.ts';
import type { V3 } from '../core/geo.ts';
import type { MetroStation } from '../shared/metro.ts';
import { cutModelToLand } from '../shared/rise.ts';
import { packGeo, type PackedGeo } from './pack.ts';
import { raysOf } from './metro-rays.ts';
import { hallWays, type HallStay, type HallWay } from './metro-ways.ts';
import { MetroWalk } from './metro-walk.ts';

export interface DugStation {
  /** Where the pieces lie. */ at: { x: number; y: number; z: number; yaw: number };
  /** `from`: seen from the stairs (1) or only from below (2). */ pieces: { key: string; far: number; from: number; geo: PackedGeo }[]; rays: Bvh; rows: LampRow[];
  /** In the way of somebody on foot, in the world: x, z, radius, from, to, other end. */ blocks: [number, number, number, number, number, number?, number?][];
  /** How people walk through the hall, and where they stand about. */ ways: HallWay[]; stays: HallStay[];
  perches: { x: number; y: number; z: number; yaw: number; sit: boolean; lean: boolean; track: number }[]; screens: { x: number; y: number; z: number; yaw: number; track: number }[];
}
/** `names`: which number each surface has where the result is going to. */
export function digStation(st: MetroStation, names: [string, number][]): DugStation {
  const site = buildStation(st); if (!site) throw new Error(`${st.name} is not built yet`); const yaw = Math.atan2(-st.hx, -st.hz), c = Math.cos(yaw), s = Math.sin(yaw), at = { x: st.x, y: 0, z: st.z, yaw }, W = (x: number, z: number): [number, number] => [st.x + c * x + s * z, st.z - s * x + c * z], V = ([x, y, z]: V3): V3 => { const [a, b] = W(x, z); return [a, y, b]; };
  const T = materialTable(), by = new Map(names), ids = Uint16Array.from(T, (m) => by.get(m.name) ?? 0);
  const pieces = [...site.parts].filter(([, q]) => q.g.idx.length).map(([key, q]) => { cutModelToLand(q.g, st.x, st.z, yaw); const geo = packGeo(q.g), u = new Uint16Array(geo.buf); for (let i = 12; i < u.length; i += 14) u[i] = ids[u[i]!]!; return { key, far: q.far, from: /^[eh]/.test(key) ? 1 : 2, geo }; });
  const blocks = site.blocks.map((b) => { const p = W(b.x, b.z), q = b.x1 === undefined ? undefined : W(b.x1, b.z1!); return [...p, b.r, b.y0, b.y1, ...(q ?? [])] as DugStation['blocks'][number]; });
  // nobody waits inside a bin or a bench, nor inside somebody else
  const walk = new MetroWalk({ stations: [st] } as never), to: [number, number] = [0, 0], spots: DugStation['perches'] = []; for (const b of blocks) walk.add(0, b[0], b[1], b[2], b[3], b[4], b[5], b[6]);
  for (const p of site.perches) { const [x, z] = W(p.x, p.z), q = { x, y: p.y, z, yaw: p.yaw + yaw, sit: !!p.sit, lean: !!p.lean, track: p.track ?? -1 }; if (!q.sit && (walk.push(x, z, q.lean ? 0.12 : 0.24, p.y, p.y + 0.3, to) || spots.some((o) => Math.abs(o.y - q.y) < 1 && Math.hypot(o.x - x, o.z - z) < 0.6))) continue; spots.push(q); }
  return { at, pieces, rays: buildBvh(raysOf(site.rays, at, undefined, ids)), rows: site.rows.map((r) => ({ ...r, a: V(r.a), b: V(r.b) })), blocks, ...hallWays(st, blocks), perches: spots, screens: site.screens.map((p) => { const [x, z] = W(p.x, p.z); return { ...p, x, z, yaw: p.yaw + yaw }; }) };
}
