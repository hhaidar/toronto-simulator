/**
 * Steps, porches and front gardens in the running city: what the rays, the people and the visitor have to know about them, and where the models go.
 * Placed by tools/data/extras/homes.ts; the low things are put together in homes-parts.ts, the plants in front-gardens.ts. Optional like the rest of the extras.
 */
import { defineMaterial } from '../core/materials.ts';
import { PrimKind, primFlags, type PrimList } from '../render/bvh.ts';
import { fetchLines } from '../shared/lines.ts';
import { FENCE_W, PART, RISE, STANDS, TREAD, type HomesFile, type Stand } from './homes-types.ts';
import type { Objects } from './objects.ts';
import type { Relief } from './relief.ts';
import { LAND, SPART, STEP } from './suburb-types.ts';

/** Null when the city has none. */
export async function fetchHomes(): Promise<HomesFile | null> { try { return await fetchLines<HomesFile>('/data/homes.json'); } catch { return null; } }

const CELL = 0.1, RISER = RISE / 3, RAIL = RISE + 0.9;
/** Heights as relief.ts has them, out of boxes [x0, x1, z0, z1, height] in metres of the model; what comes later lies over what came before. */
function heights(boxes: readonly (readonly [number, number, number, number, number])[], size = 1): Relief {
  const end = (k: number, f: (...v: number[]) => number): number => f(...boxes.map((b) => b[k]! * size)), x = end(0, Math.min), z = end(2, Math.min), nx = Math.ceil((end(1, Math.max) - x) / CELL - 0.2), nz = Math.ceil((end(3, Math.max) - z) / CELL - 0.2), h = new Float32Array(nx * nz);
  for (const [x0, x1, z0, z1, y] of boxes) { const a = Math.round((x0 * size - x) / CELL), b = Math.max(a + 1, Math.round((x1 * size - x) / CELL)), c = Math.round((z0 * size - z) / CELL), d = Math.max(c + 1, Math.round((z1 * size - z) / CELL)); for (let j = c; j < Math.min(nz, d); j++) for (let i = a; i < Math.min(nx, b); i++) h[j * nx + i] = y; }
  return { x, z, nx, nz, h, reach: Math.hypot(Math.max(-x, x + nx * CELL), Math.max(-z, z + nz * CELL)) };
}
/** Floor, steps and railings of a stand: the visitor walks up to the door, and nowhere else. */
function climb(q: Stand, size: number): Relief {
  const { hw, floor: d, steps, wide } = q, wood = !!q.roof, two = steps.length > 1 || (!wood && hw > 1), foot = -d - 2 * TREAD, boxes: [number, number, number, number, number][] = [[-hw, hw, -d, 0, RISE]];
  for (const m of steps) for (const i of [0, 1]) boxes.push([m - wide / 2, m + wide / 2, -d - TREAD * (i + 1), -d - TREAD * i, RISER * (2 - i)]);
  if (wood) for (let x = -hw; x < hw - 0.05; x += CELL) if (!steps.some((m) => Math.abs(x + 0.05 - m) < wide / 2 - 0.02)) boxes.push([x, x + CELL, -d, -d + CELL, RAIL]);
  for (const x of [-hw, hw - CELL, ...(two ? [-CELL / 2] : [])]) boxes.push([x, x + CELL, wood ? -d : foot, 0, RAIL]); return heights(boxes, size);
}
/** What the visitor cannot walk through: fences and hedges as rows of circles; and what one can get onto: steps, porches, low walls. */
export function homeSolids(h: HomesFile, c: { circle(x: number, z: number, r: number): void; block(shape: Relief, x: number, y: number, z: number, yaw: number): void }): void {
  const known = new Map<string, Relief>(), shape = (key: string, make: () => Relief): Relief => { let r = known.get(key); if (!r) known.set(key, (r = make())); return r; };
  for (const id in h.models) { const q = STANDS[id]; if (q) for (const [x, y, z, yaw, s] of h.models[id] as [number, number, number, number, number][]) c.block(shape(`${id} ${s.toFixed(2)}`, () => climb(q, s)), x, y, z, yaw); }
  const row = (x0: number, z0: number, x1: number, z1: number, r: number, gap: number): void => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / gap)); for (let i = 0; i <= n; i++) c.circle(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n, r); };
  for (const [, , x0, z0, x1, z1] of h.fences) row(x0!, z0!, x1!, z1!, 0.08, 0.3); for (const [, , x0, z0, x1, z1] of h.hedges) row(x0!, z0!, x1!, z1!, 0.24, 0.4);
  for (const [k, x, y, z, yaw, a = 0, b = 0, piers = 0] of h.parts as [number, number, number, number, number, number?, number?, number?][]) {
    if (k === PART.Wall) c.block(shape(`wall ${a.toFixed(1)} ${b.toFixed(2)} ${piers}`, () => heights([[-a / 2, a / 2, -0.13, 0.13, b], ...([-1, 1] as const).filter((e) => piers & (e < 0 ? 1 : 2)).map((e): [number, number, number, number, number] => [e * (a / 2 - 0.16) - 0.2, e * (a / 2 - 0.16) + 0.2, -0.2, 0.2, b + 0.17])])), x, y, z, yaw);
    else if (k === PART.Steps) c.block(shape(`steps ${a.toFixed(1)}`, () => heights([[-a / 2, a / 2, -0.42, 0, RISE], [-a / 2, a / 2, -0.42 - TREAD, -0.42, RISER * 2], [-a / 2, a / 2, -0.42 - 2 * TREAD, -0.42 - TREAD, RISER], [a / 2 - CELL, a / 2, -0.42 - 2 * TREAD, 0, RAIL]])), x, y, z, yaw);
    else if (k === SPART.Stoop) { if (b > 0.2) c.block(shape(`stoop ${a.toFixed(1)} ${b.toFixed(2)}`, () => heights([[-a / 2, a / 2, -LAND, 0, b], [-a / 2, a / 2, -LAND - STEP, -LAND, (b * 2) / 3], [-a / 2, a / 2, -LAND - 2 * STEP, -LAND - STEP, b / 3]])), x, y, z, yaw); }
    else if (k === SPART.Post) c.circle(x, z, b / 2 + 0.06);
    else if (k === SPART.Carport || k === SPART.Hood || k === SPART.Pump) { // their posts, the pumps
      const C = Math.cos(yaw), S = Math.sin(yaw), n = k === SPART.Carport && a > 5 ? 3 : 2, w = k === SPART.Pump ? a * 0.48 : a - (k === SPART.Hood ? 0.24 : 0.5), v = k === SPART.Pump ? 0 : -b + 0.14; if (k === SPART.Hood && piers < 2) continue; for (let i = 0; i < n; i++) { const u = (i / (n - 1) - 0.5) * w; c.circle(x + u * C + v * S, z - u * S + v * C, k === SPART.Pump ? 0.55 : 0.12); }
    }
  }
}

const ROOF = defineMaterial('home.ray.roof', { color: [0.42, 0.42, 0.41], rough: 0.9 });
/** A roof for each porch, so that it is dark below. It lies inside the model, where no ray starts. Steps and floors are left out: every surface makes all rays dearer, and the pavement below is as grey. */
export function homePrims(h: HomesFile, prims: PrimList): void {
  for (const id in h.models) {
    const q = STANDS[id]; if (!q?.roof) continue; for (const [x, y, z, yaw, s] of h.models[id] as [number, number, number, number, number][]) {
      const c = Math.cos(yaw), n = Math.sin(yaw), w = (q.hw - 0.04) * s, d = (q.floor - 0.06) * s; prims.push(x - c * w, y + 3.105, z + n * w, c * w * 2, 0, -n * w * 2, -n * d, 0, -c * d, primFlags(true, PrimKind.Mesh, ROOF), 0);
    }
  }
}

/** Somewhat more than half of the porches have their lamp on at night; the model of a dark one gets a seed that marks it as switched off. */
const noise = (x: number, z: number): number => { const v = Math.sin(x * 12.9 + z * 78.2) * 43758.5; return v - Math.floor(v); }, DARK = 0.4;
export function* porchLamps(h: HomesFile): Generator<[string, number, number, number, number]> { for (const id in h.models) if (STANDS[id]?.roof) for (const [x, y, z, yaw] of h.models[id] as [number, number, number, number][]) if (noise(x, z) > DARK) yield [id, x, y, z, yaw]; }

/** Puts the models in place; `model` finds one by its name, `dark` tells of lamps that the renderer had no room for. */
export function placeHomes(h: HomesFile, model: (id: string) => number | undefined, obj: Objects, dark: ReadonlySet<string> = new Set()): void {
  for (const id in h.models) { const m = model(id); if (m !== undefined) for (const [x, y, z, yaw, s, tint] of h.models[id] as [number, number, number, number, number, number][]) obj.place(m, { x, y, z, yaw, sx: s, sy: 1, tint, seed: noise(x, z) > DARK && !dark.has(`${x},${z}`) ? noise(x, z) : 0.005 }); }
  for (const [kind, tint, x0, z0, x1, z1] of h.fences as [number, number, number, number, number, number][]) {
    const m = model(kind ? 'fence_picket' : 'fence_iron'); if (m === undefined) continue; const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz), n = Math.max(1, Math.round(L / FENCE_W)), s = L / n / FENCE_W, yaw = Math.atan2(dz, -dx);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, x = x0 + dx * t, z = z0 + dz * t; obj.place(m, { x, y: 0.15, z, yaw, sx: s, sy: 1, tint, seed: noise(x, z) }); }
  }
}
