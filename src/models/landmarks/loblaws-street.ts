/** Things on the pavement around the Loblaws block: hoops with bicycles in the courtyard and at the door of the offices, benches and troughs of plants along the glass, a bay for the store's carts beside its doors. Model space; where exactly they stand is guessed. */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { bicycle } from '../vehicles/cyclist.ts';
import { VM } from '../vehicles/kit/mats.ts';
import { clean, Face, shift } from './kit.ts';
import { OX, OZ, RING } from './loblaws-plan.ts';
import { W } from './loblaws-walls.ts';
import type { Piece } from './types.ts';
import { bench, hedge } from './well-parts.ts';

const G = 0.15, [, south, , north] = Face.ring(shift([...RING], -OX, -OZ)) as [Face, Face, Face, Face];
const wire = defineMaterial('lm.lob.cart', { color: [0.62, 0.63, 0.64], rough: 0.35, metal: 0.8 }), grip = defineMaterial('lm.lob.cart.grip', { color: [0.78, 0.2, 0.05], rough: 0.6 }), frames = [defineMaterial('lm.lob.bike.dark', { color: [0.05, 0.055, 0.065], rough: 0.45 }), defineMaterial('lm.lob.bike.blue', { color: [0.06, 0.2, 0.34], rough: 0.45 })] as const;
/** Rows of hoops: wall, first place, how many, middle of the row out from the wall; `gone`: hoops without a bicycle. */
const ROWS = [{ f: north, u: 51.5, n: 8, d: 3.55, gone: [2, 6] }, { f: south, u: 78.4, n: 4, d: 2.6, gone: [1] }] as const;
const STEP = 0.95, BENCHES = [57, 41.6].map((u) => [u + (u > 50 ? 6 : 0), 3.3] as const), TROUGHS = [[40.4, 46.6], [54.5, 60]] as const, CARTS = { u0: 76.1, u1: 80.6, d0: 0.32, d1: 1.05 } as const;

/** Nested shopping carts, their front to the left: baskets that rise to the handle, frames, wheels. */
function carts(g: Geo): void {
  const f = north.sub(CARTS.u0, CARTS.u1, G, CARTS.d0), n = 9, w = CARTS.d1 - CARTS.d0, bar = (a: V3, b: V3, r = 0.012): void => { g.use(wire).tube([a, b], r, 3, false); };
  for (let i = 0; i < n; i++) { const u = 0.1 + i * 0.36; for (const d of [0.1, w - 0.1]) { for (const [v, e] of [[0.5, 0.6], [0.68, 0.78], [0.88, 0.97]] as const) bar(f.p(u + (v - 0.5) * 0.2, v, d), f.p(u + 0.8, e, d), v > 0.8 ? 0.014 : 0.008); bar(f.p(u + 0.02, 0.18, d), f.p(u + 0.74, 0.24, d)); bar(f.p(u + 0.74, 0.24, d), f.p(u + 0.86, 1, d)); const p = f.p(u + 0.04, 0.07, d); g.use(W.dark).box(p[0], p[1], p[2], 0.12, 0.12, 0.03, 'Y'); } bar(f.p(u + 0.08, 0.88, 0.1), f.p(u + 0.08, 0.88, w - 0.1)); bar(f.p(u, 0.5, 0.1), f.p(u, 0.5, w - 0.1)); g.use(grip).tube([f.p(u + 0.86, 1, 0.05), f.p(u + 0.86, 1, w - 0.05)], 0.02, 5); }
  // rail in front of them
  g.use(W.silver); for (const v of [0.45, 0.95]) g.tube([f.p(0, v, w + 0.12), f.p(f.len, v, w + 0.12)], 0.022, 6); for (const u of [0, f.len / 2, f.len]) g.tube([f.p(u, 0, w + 0.12), f.p(u, 0.95, w + 0.12)], 0.022, 6);
}

/** What stands on one side, around a point of its own, so that only the side one is at is drawn. */
function pavement(f: Face, at: V3): Geo {
  const x = new Geo();
  for (const r of ROWS) { if (r.f !== f) continue; x.use(W.silver); for (let i = 0; i < r.n; i++) { const u = r.u + i * STEP, p = (d: number, v: number): V3 => r.f.p(u, G + v, r.d + d); x.tube([p(-0.36, 0), p(-0.36, 0.66), p(-0.24, 0.84), p(0.24, 0.84), p(0.36, 0.66), p(0.36, 0)], 0.026, 6); } }
  if (f === north) for (const [u, d] of BENCHES) { const p = north.p(u, G, d); bench(x, p[0], p[1], p[2], north.ux, north.uz); }
  if (f === north) for (const [a, b] of TROUGHS) { const p = north.p(a, 0, 0.75), q = north.p(b, 0, 0.75); hedge(x, [p[0], p[2], q[0], q[2]], G); } if (f === north) carts(x); const q = clean(x); for (let i = 0; i < q.pos.length; i += 3) { q.pos[i]! -= at[0]; q.pos[i + 2]! -= at[2]; } return q;
}
/** Frames in a plain colour instead of the paint that riders bring along. */
function own(lod: number, mat: number): Geo { const g = bicycle(lod); for (let i = 0; i < g.mat.length; i++) if (g.mat[i] === VM.paint) g.mat[i] = mat; return clean(g); }
export const STREET = (): Piece[] => [...([[north, 62], [south, 80]] as const).map(([f, u], k): Piece => { const p = f.p(u, 0, 2); return { id: `loblaws.street${k}`, lods: [pavement(f, p)], maxDist: 55, at: [[p[0], 0, p[2], 0]] }; }), ...frames.map((mat, k): Piece => ({
  id: `loblaws.bikes${k}`, lods: [own(0, mat), own(1, mat), own(2, mat)], lodDist: [5, 14], maxDist: 70,
  at: ROWS.flatMap((r, j) => Array.from({ length: r.n }, (_, i) => i).filter((i) => !(r.gone as readonly number[]).includes(i) && (i + j) % 2 === k).map((i): [number, number, number, number] => { const p = r.f.p(r.u + i * STEP + 0.17, G, r.d + (i % 3) * 0.06); return [p[0], p[1], p[2], Math.atan2(r.f.nx, r.f.nz) + (i % 4 === 3 ? Math.PI : 0)]; })),
}))];
/** Circles one walks around, world coordinates. */
export const LOOSE = (): [number, number, number][] => {
  const c = (f: Face, u: number, d: number, r: number): [number, number, number] => { const p = f.p(u, 0, d); return [p[0] + OX, p[2] + OZ, r]; };
  return [...ROWS.flatMap((r) => Array.from({ length: r.n }, (_, i) => c(r.f, r.u + i * STEP, r.d, 0.45))), ...BENCHES.flatMap(([u, d]) => [-0.9, 0, 0.9].map((k) => c(north, u + k, d, 0.4))), ...TROUGHS.flatMap(([a, b]) => Array.from({ length: Math.round((b - a) / 0.7) + 1 }, (_, i) => c(north, a + i * 0.7, 0.55, 0.4))), ...Array.from({ length: 7 }, (_, i) => c(north, CARTS.u0 + 0.3 + i * 0.65, 0.7, 0.5))];
};
