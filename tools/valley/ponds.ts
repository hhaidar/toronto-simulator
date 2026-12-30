/**
 * The ponds beside the Don on the Don Valley sheet: outlines from the map (© OpenStreetMap contributors, ODbL), the water as high as the lowest place along the shore. mesh.ts digs them, src/world/river.ts draws the
 * water. (On other sheets all open water is the lake.)
 */
import { LAKE_Y, WORLD } from '../../src/shared/geo-ref.ts';
import { riseAt } from '../../src/shared/rise.ts';
import { V_BOX, INLAND, LOW_FREE, V_CELL, V_H, V_W } from '../../src/shared/valley.ts';
import { areas } from '../data/streets-ground.ts';
import type { Osm } from '../data/streets-osm.ts';
import { diff, dropSmall, Field, inter, offset, rect, setArea, tidy, toPolys, union, type Paths } from '../data/streets-geom.ts';
import { groundAt } from './ground.ts';
import { winding } from './river.ts';

/** Height above the sea that counts as zero (as in heights.ts), square metres from which on it is a pond, metres that the drawn water reaches under its banks, and how far the banks reach. */
const SHORE = 76.6, LEAST = 120, UNDER = 3.6, R = 12;
export interface Pond { y: number; set: Paths }

export function ponds(osm: Osm): Pond[] {
  const wet = union(...areas(osm, (t) => t.natural === 'water' && !/river|stream|canal|wastewater|reflec|fountain/.test(t.water ?? '') && t.basin === undefined).map((a) => a.set)), rivers = union(...areas(osm, (t) => t.water === 'river' || t.waterway === 'riverbank').map((a) => a.set));
  const all = dropSmall(tidy(diff(inter(wet, rect(V_BOX.minX + 40, WORLD.minZ + 40, WORLD.maxX - 40, INLAND)), offset(rivers, 3)), 0.3), LEAST, 12), out: Pond[] = [];
  for (const p of toPolys(all, LEAST)) {
    let low = Infinity; for (let i = 0; i < p.outer.length; i += 2) { const x = p.outer[i]!, z = p.outer[i + 1]!, h = Math.max(LAKE_Y + 0.5 - riseAt(x, z), (groundAt(x, z) - SHORE - riseAt(x, z)) * LOW_FREE(x, z)); /* (none lies lower than the lake) */ if (h < low) low = h; }
    if (Number.isFinite(low)) out.push({ y: Math.round((Math.min(0, low) - 0.4) * 100) / 100, set: part(all, p.outer) });
  }
  return out;
}
/** The part of `all` around which this outline runs. */
function part(all: Paths, outer: readonly number[]): Paths { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < outer.length; i += 2) { a = Math.min(a, outer[i]!); c = Math.max(c, outer[i]!); b = Math.min(b, outer[i + 1]!); d = Math.max(d, outer[i + 1]!); } return inter(all, rect(a - 0.1, b - 0.1, c + 0.1, d + 0.1)); }

/** Digs them into the grid of the valley; roads (`near`: metres to the next one) go first. Nowhere does the ground rise. */
export function digPonds(h: Float32Array, near: Float32Array, tol: Float32Array, all: readonly Pond[]): void {
  for (const { y, set } of all) {
    const f = new Field(set); let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < f.seg.length; i += 2) { a = Math.min(a, f.seg[i]!); c = Math.max(c, f.seg[i]!); b = Math.min(b, f.seg[i + 1]!); d = Math.max(d, f.seg[i + 1]!); }
    for (let j = Math.max(0, Math.ceil((b - R - WORLD.minZ) / V_CELL)); j <= Math.min(V_H - 1, (d + R - WORLD.minZ) / V_CELL); j++) for (let i = Math.max(0, Math.ceil((a - R - V_BOX.minX) / V_CELL)); i <= Math.min(V_W - 1, (c + R - V_BOX.minX) / V_CELL); i++) {
      const x = V_BOX.minX + i * V_CELL, z = WORLD.minZ + j * V_CELL, o = j * V_W + i; if (near[o]! < 2.6) continue;
      let e = R; for (let k = 0; k < f.seg.length; k += 4) { const px = f.seg[k]!, pz = f.seg[k + 1]!, dx = f.seg[k + 2]! - px, dz = f.seg[k + 3]! - pz, t = Math.max(0, Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1))); e = Math.min(e, Math.hypot(x - px - dx * t, z - pz - dz * t)); }
      const wet = f.inside(x, z), bent = (wet ? -e : e) + winding(x, z) * 0.45; e = Math.abs(bent);
      const inside = bent < 0, at = inside ? Math.max(y - 1.1, y - 0.15 - e * 0.19) : e >= R ? Infinity : y - 0.15 + Math.min(e, 6) * 0.19 + Math.max(0, e - 6) * 0.8; // (even for longer than a square of the grid is wide, or the shore has teeth)
      const free = Math.min(1, (near[o]! - 2.6) / 4); if (at < h[o]!) h[o] = h[o]! + (at - h[o]!) * free; if (inside || e < 9) tol[o] = Math.min(tol[o]!, 0.03);
    }
  }
}
/** For rise.json: the height of the water, then its outline, a little wider than it is. */
export const packPonds = (all: readonly Pond[]): number[][] => all.flatMap(({ y, set }) => toPolys(tidy(offset(set, UNDER), 0.25), 20).map((p) => [y, ...p.outer.map((v) => Math.round(v * 10) / 10)]));
export const pondArea = (all: readonly Pond[]): number => all.reduce((s, p) => s + setArea(p.set), 0);
