/** Puts the models of one construction site together, beside the main thread. Started when somebody gets near, see app/works.ts. */
import '../shared/awake.ts';
import { Geo, m4 } from '../core/geo.ts';
import { materialTable, type Mat } from '../core/materials.ts';
import { Kit, type Lod, type PropSpec } from '../models/props/kit.ts';
import * as MODELS from '../models/props/works.ts';
import type { Thing } from '../sim/works.ts';
import { Cutter, type CutList } from '../world/cuts.ts';
import { KINDS } from '../world/knocked.ts';
import { buffersOf, packGeo, type PackedGeo } from '../world/pack.ts';
import { reliefOf, type Relief } from '../world/relief.ts';

export interface WorksAsk { /** Whatever does not move. */ things: Thing[]; /** Middle of the site and direction of the street. */ x: number; z: number; yaw: number; /** Models that are needed on their own. */ single: string[]; /** Models whose heights are asked for. */ solid: string[]; /** Cones, barrels and the like can be knocked over. */ loose: boolean }
export interface WorksMade { parts: { x: number; z: number; lods: PackedGeo[] }[]; single: Record<string, { lods: PackedGeo[]; lodDist: number[]; maxDist: number }>; solid: Record<string, Relief>; /** Which triangles of the parts belong to which of the light things (by their number in the question), and the shapes of these. */ cuts: CutList | null; light: number[]; shapes: Record<string, PackedGeo>; mats: readonly Mat[] }
/** Length of a stretch of the street that becomes one model, metres. */ const PIECE = 30;

function make(q: WorksAsk): WorksMade {
  const specs = MODELS as unknown as Record<string, PropSpec>, known = new Map<string, Geo>(), s = Math.sin(q.yaw), c = Math.cos(q.yaw), pieces = new Map<number, Thing[]>();
  const geo = (id: string, lod: Lod): Geo => { const key = `${id}.${lod}`; let g = known.get(key); if (!g) { const k = new Kit(lod); specs[id]!.build(k); known.set(key, (g = k.g)); } return g; };
  for (const t of q.things) { const k = Math.round((-(t.x - q.x) * s - (t.z - q.z) * c) / PIECE), l = pieces.get(k); if (l) l.push(t); else pieces.set(k, [t]); }
  const cutter = q.loose ? new Cutter<{ lods: Geo[] }>(3) : null, light: number[] = [], whole: { lods: Geo[] }[] = [];
  const parts = [...pieces].map(([k, list]) => {
    const x = q.x - s * k * PIECE, z = q.z - c * k * PIECE;
    const m = { lods: [new Geo(), new Geo(), new Geo()] }; whole.push(m); for (const t of list) { const w = t.sx ?? 1, to = m4.mul(m4.translate(t.x - x, t.y, t.z - z), m4.mul(m4.rotY(t.yaw), m4.scale(w, t.sy ?? w, w))), put = (): void => m.lods.forEach((g, lod) => g.append(geo(t.m, lod as Lod), to)); if (cutter && t.m in KINDS && t.y < 0.5) { cutter.add(m, t.x - x, t.z - z, t.yaw, put); light.push(q.things.indexOf(t)); } else put(); }
    return { x, z, lods: m.lods.map(packGeo) };
  });
  const single = Object.fromEntries(q.single.map((id) => { const m = specs[id]!; return [id, { lods: ([0, 1, 2] as Lod[]).slice(0, m.lodDist.length + 1).map((l) => packGeo(geo(id, l))), lodDist: m.lodDist, maxDist: m.maxDist }]; }));
  return { parts, single, solid: Object.fromEntries(q.solid.map((id) => [id, reliefOf(packGeo(geo(id, 1)))])), cuts: cutter?.list(whole) ?? null, light, shapes: Object.fromEntries([...new Set(light.map((i) => q.things[i]!.m))].map((id) => [id, packGeo(geo(id, 1))])), mats: materialTable() };
}

const scope = self as unknown as { onmessage: (e: MessageEvent<WorksAsk>) => void; postMessage(m: unknown, t?: Transferable[]): void };
scope.onmessage = (e) => { try { const value = make(e.data); scope.postMessage({ value }, [...value.parts, ...Object.values(value.single)].flatMap((m) => m.lods.flatMap(buffersOf))); } catch (err) { scope.postMessage({ error: String((err as Error)?.stack ?? err) }); } };
