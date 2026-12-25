/** What the pictures of view.ts put around somebody: furniture in the measures of FURNITURE, the bicycle, a glass, a helmet. Triangles as position, normal, colour. */
import type { Geo } from '../../src/core/geo.ts';
import { materialTable } from '../../src/core/materials.ts';
import { SEAT_HEIGHT } from '../../src/world/people-assets.ts';
import { helmetModels } from '../../src/models/props/helmet.ts';
import { bicycle } from '../../src/models/vehicles/cyclist.ts';
import { BIKE } from './cycling.ts';
import { FURNITURE as F } from './venue.ts';

/** Colours are linear here, sRGB in the material table. */
export function solid(g: Geo, tint: number[] = [1, 1, 1]): number[] {
  const T = materialTable(), out: number[] = [];
  for (const i of g.idx) { const m = T[g.mat[i]!]!; out.push(g.pos[i * 3]!, g.pos[i * 3 + 1]!, g.pos[i * 3 + 2]!, g.nrm[i * 3]!, g.nrm[i * 3 + 1]!, g.nrm[i * 3 + 2]!, ...m.color.map((c, k) => (c * (m.tint ? tint[k]! : 1)) ** 2.2)); }
  return out;
}
const box = (lo: number[], hi: number[], col: number[]): number[] => {
  const out: number[] = [];
  for (let a = 0; a < 3; a++) for (const s of [0, 1]) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = [0, 0, 0], n = [0, 0, 0]; p[a] = s; p[(a + 1) % 3] = u!; p[(a + 2) % 3] = v!; n[a] = s * 2 - 1; out.push(...p.map((x, k) => lo[k]! + (hi[k]! - lo[k]!) * x), ...n, ...col); }
  return out;
};
/** Upright cylinder; `caps` closes the top. */
const round = (x: number, z: number, y0: number, y1: number, r: number, col: number[], caps = true): number[] => {
  const out: number[] = [], P = (i: number, y: number) => [x + Math.cos((i / 20) * 6.28319) * r, y, z + Math.sin((i / 20) * 6.28319) * r], N = (i: number) => [Math.cos((i / 20) * 6.28319), 0, Math.sin((i / 20) * 6.28319)];
  for (let i = 0; i < 20; i++) { for (const [k, y] of [[i, y0], [i, y1], [i + 1, y1], [i, y0], [i + 1, y1], [i + 1, y0]] as const) out.push(...P(k, y), ...N(k), ...col); if (caps) out.push(x, y1, z, 0, 1, 0, ...col, ...P(i, y1), 0, 1, 0, ...col, ...P(i + 1, y1), 0, 1, 0, ...col); }
  return out;
};
const WOOD = [0.16, 0.085, 0.04], STEEL = [0.35, 0.36, 0.38], CLOTH = [0.05, 0.12, 0.2];
const top = (t: { top: number; edge: number }, deep: number, front: boolean) => [...box([-0.6, t.top - 0.035, -t.edge - deep], [0.6, t.top, -t.edge], WOOD), ...(front ? box([-0.6, 0, -t.edge - deep], [0.6, t.top - 0.035, -t.edge - 0.06], WOOD.map((v) => v * 0.6)) : round(0, -t.edge - deep / 2, 0, t.top - 0.035, 0.035, STEEL))];
const chair = () => [...box([-0.21, SEAT_HEIGHT - 0.04, -0.21], [0.21, SEAT_HEIGHT, 0.21], CLOTH), ...[-0.18, 0.18].flatMap((x) => [-0.18, 0.18].flatMap((z) => round(x, z, 0, SEAT_HEIGHT - 0.04, 0.012, STEEL)))];

/** The bicycle with its right crank `a` radians further than at the start of the loop. */
export function bike(a: number, lod = 0, tint = [0.12, 0.3, 0.42]): number[] {
  const g = bicycle(lod).clone();
  for (let v = 0; v < g.mat.length; v++) {
    const d = g.parts[g.part[v]! - 1]; if (!d) continue;
    const t = (-a * BIKE.turn) / (2 * Math.PI) / (d.radius ?? 0.34), s = Math.sin(t), c = Math.cos(t), o = v * 3, from = d.level ?? [0, g.pos[o + 1]!, g.pos[o + 2]!], y = from[1] - d.pivot[1], z = from[2] - d.pivot[2];
    // a pedal is carried round without turning, everything else turns
    g.pos[o + 1]! += c * y - s * z - y; g.pos[o + 2]! += s * y + c * z - z;
    if (!d.level) { const ny = g.nrm[o + 1]!, nz = g.nrm[o + 2]!; g.nrm[o + 1] = c * ny - s * nz; g.nrm[o + 2] = s * ny + c * nz; }
  }
  return solid(g, tint);
}
/** Surroundings of a clip, `phase` 0 … 1. */
export function stage(clip: string, phase: number, lod = 0): number[] {
  if (clip === 'sit' || clip === 'sit_talk') return chair();
  if (clip === 'sit_table') return [...chair(), ...top(F.table, 0.7, false)];
  if (clip === 'sit_high') return [...round(0, 0, F.stool.seat - 0.06, F.stool.seat, 0.17, [0.2, 0.02, 0.02]), ...round(0, 0, 0, F.stool.seat - 0.06, 0.03, STEEL), ...round(0, 0, F.stool.ring - 0.02, F.stool.ring, F.stool.radius, STEEL, false), ...top(F.bar, 0.5, true)];
  if (clip === 'work_counter') return top(F.counter, 0.6, true);
  if (clip === 'lean') return box([-0.8, 0, F.wall], [0.8, 2.4, F.wall + 0.1], [0.23, 0.08, 0.05]);
  return /^ride/.test(clip) ? bike(clip === 'ride' ? phase * 2 * Math.PI : 0, lod) : [];
}
/** Things in prop space, see `grips` in props.ts. */
export function thing(kind: string, lod = 0): number[] {
  if (kind === 'helmet') return solid(helmetModels()[0]![lod]!, [0.86, 0.85, 0.8]);
  if (kind === 'glass') return [...round(0, 0, F.glass.rim - 0.13, F.glass.rim - 0.03, F.glass.radius * 0.95, [0.62, 0.3, 0.05]), ...round(0, 0, F.glass.rim - 0.03, F.glass.rim, F.glass.radius, [0.7, 0.75, 0.78], false)];
  return [];
}
