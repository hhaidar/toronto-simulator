/**
 * Places at the rim of the valley that were built out level over the slope, on walls of their own. The laser scan has a height every few metres and mixes them with the slope beside them, so here it is said
 * that they are flat. Outlines after OpenStreetMap (© contributors, ODbL). mesh.ts makes the ground level below them, roads.ts paves them, woods.ts keeps their view open.
 */
import { WORLD } from '../../src/shared/geo-ref.ts';
import { CHESTER } from '../../src/shared/lookout.ts';
import { levelAt, LEVELS } from '../../src/shared/riverdale-park.ts';
import { V_BOX, V_CELL, V_H, V_W } from '../../src/shared/valley.ts';
import { disc, Field, inter, offset, polySet, union, type Line, type Paths } from '../data/streets-geom.ts';

interface Ledge {
  /** All that is level, and the part of it that cars may use. */ ring: Line; road: Paths;
  /** Where one stands to look, and the directions (radians, as a visitor turns) between which the woods stay below the eye; between `steep` they leave the foot of the slope in sight too. */ view: { x: number; z: number; from: number; to: number; steep: [number, number] };
}
const { x, z, turn, back, edge } = CHESTER;
const LEDGES: Ledge[] = [{ ring: [...edge], road: union(disc(x, z, turn), polySet([[[...back]]])), view: { x, z, from: -0.35, to: 3.02, steep: [0.35, 2.95] } }];
/** Outlines of all of them; of their asphalt. */
export const ledges = (): Paths => union(...LEDGES.map((l) => polySet([[l.ring]]))), ledgeRoads = (): Paths => inter(union(...LEDGES.map((l) => l.road)), offset(ledges(), 6));

/** Grounds for play down in the valley (src/shared/riverdale-park.ts) lie level as far beyond their edge as the next point of the grid is away; from there a bank leads back to the slope. */
function grade(h: Float32Array, near: Float32Array, tol: Float32Array): void {
  const REACH = V_CELL * 1.15, FAR = 16, BANK = 0.5, all = LEVELS.map((l) => ({ l, f: new Field(polySet([[[...l.ring]]])) })), xs = LEVELS.flatMap((l) => l.ring.filter((_, i) => !(i & 1))), zs = LEVELS.flatMap((l) => l.ring.filter((_, i) => i & 1));
  for (let j = Math.floor((Math.min(...zs) - FAR - WORLD.minZ) / V_CELL); j < (Math.max(...zs) + FAR - WORLD.minZ) / V_CELL; j++) for (let i = Math.floor((Math.min(...xs) - FAR - WORLD.minX) / V_CELL); i < (Math.max(...xs) + FAR - WORLD.minX) / V_CELL; i++) {
    const x = WORLD.minX + i * V_CELL, z = WORLD.minZ + j * V_CELL, o = j * V_W + i; let best = FAR, own = null as (typeof all)[number] | null; for (const q of all) { const d = q.f.inside(x, z) ? 0 : q.f.near(x, z, FAR).d; if (d < best) { best = d; own = q; } } if (!own || near[o]! < 2.6) continue;
    const y = levelAt(own.l, x, z), slack = Math.max(0, best - REACH) * BANK; h[o] = Math.max(y - slack, Math.min(y + slack, h[o]!)); if (best < REACH + V_CELL) tol[o] = 0.012;
  }
}
/** Level ground below them, and as far beyond their edge as the next point of the grid is away. */
export function shelve(h: Float32Array, near: Float32Array, tol: Float32Array, fine: number): void {
  grade(h, near, tol);
  for (const l of LEDGES) {
    const wide = new Field(offset(polySet([[l.ring]]), V_CELL * 1.05)); let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < l.ring.length; i += 2) { a = Math.min(a, l.ring[i]!); c = Math.max(c, l.ring[i]!); b = Math.min(b, l.ring[i + 1]!); d = Math.max(d, l.ring[i + 1]!); }
    for (let j = Math.max(0, Math.floor((b - WORLD.minZ) / V_CELL) - 4); j < Math.min(V_H, (d - WORLD.minZ) / V_CELL + 4); j++) for (let i = Math.max(0, Math.floor((a - V_BOX.minX) / V_CELL) - 4); i < Math.min(V_W, (c - V_BOX.minX) / V_CELL + 4); i++) {
      const o = j * V_W + i; tol[o] = fine; if (near[o]! > 1 && wide.inside(V_BOX.minX + i * V_CELL, WORLD.minZ + j * V_CELL)) h[o] = 0;
    }
  }
}
/** Shrubs on the bank before them, where no tree may stand: points about 2.6 m apart. */
export function brush(random: () => number): [number, number][] {
  const out: [number, number][] = []; for (const { ring, view: v } of LEDGES) { const own = new Field(offset(polySet([[ring]]), 1.6)); for (let a = -34; a <= 34; a += 2.6) for (let b = -34; b <= 34; b += 2.6) { const px = v.x + a + random() * 1.8, pz = v.z + b + random() * 1.8, t = Math.atan2(v.x - px, v.z - pz), k = t < -0.5 ? t + Math.PI * 2 : t; if (Math.hypot(px - v.x, pz - v.z) < 34 && k > v.from && k < v.to && random() < 0.7 && !own.inside(px, pz)) out.push([px, pz]); } }
  return out;
}
/** How high above the street a tree at this place may reach before it stands in somebody's view. */
export function viewAt(px: number, pz: number): number {
  let top = Infinity; for (const { view: v } of LEDGES) {
    const dx = px - v.x, dz = pz - v.z, d = Math.hypot(dx, dz); if (d > 420) continue; const yaw = Math.atan2(-dx, -dz), t = yaw < -0.5 ? yaw + Math.PI * 2 : yaw; if (t < v.from || t > v.to) continue;
    top = Math.min(top, t > v.steep[0] && t < v.steep[1] && d < 34 ? 0.9 - 0.42 * d : -0.2 - 0.04 * d);
  } return top;
}
