/** East side of the Loblaws block: stone wall with windows, a high door for goods, and the covered yard with two docks, the way down to the parking and the room of the bins. Model space, u from the south. */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { boxtruck } from '../vehicles/boxtruck.ts';
import { VM } from '../vehicles/kit/mats.ts';
import { panelDoor, steelDoor } from './door-kit.ts';
import { hall } from './halls.ts';
import { clean, Face, lerp, rect, reveal, ringRect, sheet, shift, slab } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { DOCK, EAST, EAST_BAYS, GROUND_RING, GROUND_YARD, OX, OZ, RING, V } from './loblaws-plan.ts';
import { glaze, lattice, W } from './loblaws-walls.ts';
import type { Piece, PropLight } from './types.ts';

const D = {
  wall: defineMaterial('lm.lob.yard', { color: [0.58, 0.57, 0.545], rough: 0.9, tex: 'concrete_wall' }), floor: defineMaterial('lm.lob.yard.floor', { color: [0.42, 0.42, 0.41], rough: 0.9, tex: 'concrete' }), door: defineMaterial('lm.lob.yard.door', { color: [0.7, 0.71, 0.7], rough: 0.64 }),
  yellow: defineMaterial('lm.lob.yard.yellow', { color: [0.82, 0.6, 0.06], rough: 0.7 }), rubber: defineMaterial('lm.lob.yard.rubber', { color: [0.045, 0.045, 0.048], rough: 0.85 }), bin: defineMaterial('lm.lob.yard.bin', { color: [0.07, 0.17, 0.3], rough: 0.66 }), night: defineMaterial('lm.lob.yard.dark', { color: [0.03, 0.03, 0.032], rough: 0.9 }),
  /** Tubes that are on day and night, because no daylight gets in here. */ tube: defineMaterial('lm.lob.yard.tube', { color: [0.9, 0.92, 0.92], rough: 0.5, emissive: [0.95, 1, 0.98], emit: 3.4, channel: Emit.Always, noSnow: true }), parking: defineMaterial('lm.lob.yard.parking', { color: [0.03, 0.24, 0.13], rough: 0.6, emissive: [0.05, 0.6, 0.28], emit: 0.7, channel: Emit.Night }),
};
const RINGS = Face.ring(shift([...GROUND_RING], -OX, -OZ)), G = 0.17, [side0, back, side1] = [RINGS[GROUND_YARD]!, RINGS[GROUND_YARD + 1]!, RINGS[GROUND_YARD + 2]!], { u0: A, u1: B, head: HEAD, deep: DEEP, parts: [P0, P1] } = DOCK;
/** The wall on the lane. */
const lane = Face.ring(shift([...RING], -OX, -OZ))[EAST]!;
/** Doors of the docks in the back wall, metres from the south. */
const DOORS = [29.75, 33.2] as const;

export function eastGround(g: Geo, x: Geo | null): void {
  const f = lane, b = EAST_BAYS;
  // (the corner bay is a side of the porch, loblaws-porch.ts) two windows high in the stone, the door for goods; plain brick to the yard and beyond it
  for (const i of [1, 2]) { const q = b[i]!; g.use(W.stone); sheet(g, f, rect(q.u0, 0.05, q.u1, V.open), [rect(q.u0 + 0.5, 2.6, q.u1 - 0.5, 5)], 0.06); reveal(g, f, rect(q.u0 + 0.5, 2.6, q.u1 - 0.5, 5), 0.06, 0.02); glaze(g, f, hall('lobDoorE'), G, q.u0 + 0.5, 2.6, q.u1 - 0.5, 5, 0.02); if (x) { g.use(W.stone); slab(g, f, q.u0 + 0.4, 2.46, q.u1 - 0.4, 2.6, 0.06, 0.13, ''); x.use(W.sash); lattice(x, f, q.u0 + 0.5, 2.6, q.u1 - 0.5, 5, 0.045, 6, 3, 0.03); } }
  { const q = b[3]!; g.use(W.fresh); sheet(g, f, rect(q.u0, 0.05, q.u1, V.open), [rect(q.u0 + 0.5, 1.2, q.u1 - 0.5, 5.1)], 0.06); g.use(W.dark); if (x) panelDoor(g, f, q.u0 + 0.5, q.u1 - 0.5, 1.2, 5.1, W.dark, W.sash, { d: 0.02, panes: -1 }); else slab(g, f, q.u0 + 0.5, 1.2, q.u1 - 0.5, 5.1, 0, 0.04); g.use(D.rubber); slab(g, f, q.u0 + 0.7, 0.85, q.u1 - 0.7, 1.12, 0.06, 0.26); }
  g.use(W.fresh); for (const [a, c] of [[b[4]!.u0, A], [B, f.len]] as const) sheet(g, f, rect(a, 0.05, c, V.open), [], 0.06); g.use(W.stone); slab(g, f, b[1]!.u0 - 1, V.open, f.len, V.open + 0.35, 0, 0.16, 'lr');
  // beam over the yard, its ceiling, floor and walls
  g.use(W.fresh); slab(g, f, A, HEAD, B, V.open, 0, 0.06, 'lrt'); g.quad(f.p(B, HEAD, -0.35), f.p(A, HEAD, -0.35), f.p(A, V.open, -0.35), f.p(B, V.open, -0.35)); g.use(W.dark); slab(g, f, A, HEAD - 0.02, B, HEAD + 0.2, 0.06, 0.1, '');
  g.use(D.wall); g.quad(f.p(A, HEAD + 0.1, -DEEP), f.p(B, HEAD + 0.1, -DEEP), f.p(B, HEAD + 0.1, -0.35), f.p(A, HEAD + 0.1, -0.35)); for (const w of [side0, back, side1]) sheet(g, w, rect(0, 0, w.len, HEAD + 0.1), [], 0.03);
  g.use(D.floor); g.quad(f.p(A, G, 0.3), f.p(B, G, 0.3), f.p(B, G, -DEEP), f.p(A, G, -DEEP)); g.quad(f.p(A, 0.02, 0.62), f.p(B, 0.02, 0.62), f.p(B, G, 0.3), f.p(A, G, 0.3));
  g.use(D.wall); for (const u of [P0, P1]) { for (const s of [-1, 1]) { const p = f.p(u + s * 0.14, G, s > 0 ? 0 : -DEEP), q = f.p(u + s * 0.14, G, s > 0 ? -DEEP : 0); g.quad(p, q, [q[0], HEAD + 0.1, q[2]], [p[0], HEAD + 0.1, p[2]]); } slab(g, f, u - 0.14, G, u + 0.14, HEAD, -0.02, 0, 'lrtb'); }
  // docks: a wall breast high, doors with rubber around them; the garage door, the bins
  const w = back.sub(0, back.len, 0, 0.03), U = (u: number): number => u - A; g.use(D.wall); slab(g, w, 0.02, 0, U(P0) - 0.16, 1.22, 0, 0.9, 'lb'); for (const u of DOORS) { if (x) panelDoor(g, w, U(u) - 1.25, U(u) + 1.25, 1.22, 3.9, D.door, W.dark, { panes: 1 }); else { g.use(D.door); slab(g, w, U(u) - 1.25, 1.22, U(u) + 1.25, 3.9, 0, 0.05); } if (!x) continue; g.use(D.rubber); slab(g, w, U(u) - 1.5, 1.22, U(u) - 1.25, 4.1, 0, 0.75, ''); slab(g, w, U(u) + 1.25, 1.22, U(u) + 1.5, 4.1, 0, 0.75, ''); slab(g, w, U(u) - 1.25, 3.82, U(u) + 1.25, 4.1, 0, 0.75, ''); for (const s of [-1, 1]) slab(g, w, U(u) + s * 0.95 - 0.16, 0.66, U(u) + s * 0.95 + 0.16, 1.18, 0.9, 1.06, ''); }
  g.use(D.night); slab(g, w, U(P0) + 0.7, 0, U(P1) - 0.7, 2.75, 0, 0.02, 'b'); if (x) { x.use(D.door); for (let i = 0; i < 4; i++) slab(x, w, U(P0) + 0.7, 2.75 + i * 0.24, U(P1) - 0.7, 2.96 + i * 0.24, 0, 0.09); steelDoor(g, w, U(P1) + 0.5, U(P1) + 1.5, 0, 2.2, { leaf: D.door, frame: W.dark, pane: 'slot' }); }
  if (!x) return;
  for (let i = 0; i < 2; i++) { const u = U(P1) + 2.4 + i * 1.75; g.use(D.bin); slab(g, w, u - 0.75, 0.12, u + 0.75, 1.25, 0.25, 1.35, ''); x.use(D.rubber); slab(x, w, u - 0.79, 1.25, u + 0.79, 1.32, 0.2, 1.42, ''); }
  // posts, a yellow edge on the dock, bar at the height of what may drive in, tubes on the ceiling, the green sign with the P
  g.use(D.yellow); slab(g, w, 0.05, 1.14, U(P0) - 0.18, 1.225, 0.9, 0.925, ''); for (const u of [A + 0.35, P0 - 0.45, P0 + 0.45, P1 - 0.45, P1 + 0.45, B - 0.35]) { const p = f.p(u, G, 0.12); g.cylinder(p, [p[0], 1.15, p[2]], 0.075, 0.075, 10, 'top'); } { const a = f.p(P0 + 0.5, 2.62, -0.7), c = f.p(P1 - 0.5, 2.62, -0.7), n = 10; for (let i = 0; i < n; i++) { x.use(i % 2 ? D.rubber : D.yellow); const p = [0, 1, 2].map((k) => lerp(a[k]!, c[k]!, i / n)) as [number, number, number], q = [0, 1, 2].map((k) => lerp(a[k]!, c[k]!, (i + 1) / n)) as [number, number, number]; x.cylinder(p, q, 0.06, 0.06, 8, false); } x.use(W.dark); for (const p of [a, c]) x.cylinder([p[0], 2.62, p[2]], [p[0], HEAD + 0.1, p[2]], 0.012, 0.012, 4, false); }
  g.use(D.tube); for (const u of [30.2, 33, 37.9, 43.5]) for (const d of [-2.4, -5.6]) { const p = f.p(u, HEAD + 0.05, d); g.box(p[0], p[1], p[2], 2.2, 0.07, 0.14, 'Y'); }
  { const m = (P0 + P1) / 2, sq: V2[] = rect(m - 0.42, HEAD + 0.3, m + 0.42, HEAD + 1.1); g.use(D.parking); slab(g, f, sq[0]![0], sq[0]![1], sq[2]![0], sq[2]![1], 0.06, 0.16, ''); const h = 0.56; letters(x, f, 'geo', 'P', m, HEAD + 0.42, h, { center: true, tol: 0.02, face: W.white, side: W.white, d: 0.164, depth: 0.01 }); const t = 'RECEIVING', k = 0.2; letters(x, f, 'sans', t, (A + P0) / 2, HEAD + 0.62, k, { center: true, sx: 1.9 / lettersWidth('sans', t, k), tol: 0.012, face: W.white, side: W.white, d: 0.064, depth: 0.012 }); }
}

/** The delivery truck at the first dock, as a thing that stands still. */
function truck(lod: number): Geo { const s = boxtruck(lod), g = new Geo(); for (let i = 0; i < s.idx.length; i += 3) { const v = [0, 1, 2].map((k) => { const j = s.idx[i + k]!, m = s.mat[j]!; g.use(m === VM.paint ? W.white : m); return g.v([s.pos[j * 3]!, s.pos[j * 3 + 1]!, s.pos[j * 3 + 2]!], [s.nrm[j * 3]!, s.nrm[j * 3 + 1]!, s.nrm[j * 3 + 2]!], s.uv[j * 2]!, s.uv[j * 2 + 1]!); }); g.tri(v[0]!, v[1]!, v[2]!); } return clean(g); }
const at = lane.p(DOORS[0], G + 0.006, -4.55);
export const YARD_PIECES = (): Piece[] => [{ id: 'loblaws.truck', lods: [truck(0), truck(1), truck(2)], lodDist: [16, 48], maxDist: 120, at: [[at[0], at[1], at[2], -Math.PI / 2]] }];
export const YARD_LIGHTS = (): PropLight[] => [31.5, 38, 43.6].map((u) => ({ pos: lane.p(u, HEAD - 0.1, -4), color: [0.95, 1, 0.97], intensity: 34, range: 9, dir: [0, -1, 0], cone: 1.35 }));
/** What one bumps into in there. */
export const YARD_SOLID = (): number[][] => { const r = (u0: number, d0: number, u1: number, d1: number): number[] => { const p = lane.p(u0, 0, d0), q = lane.p(u1, 0, d1); return ringRect(Math.min(p[0], q[0]) + OX, Math.min(p[2], q[2]) + OZ, Math.max(p[0], q[0]) + OX, Math.max(p[2], q[2]) + OZ); }; return [r(DOORS[0] - 1.25, -8.4, DOORS[0] + 1.25, -0.72), r(P0 - 0.14, -DEEP, P0 + 0.14, 0), r(P1 - 0.14, -DEEP, P1 + 0.14, 0), r(A, -DEEP, P0, -DEEP + 0.95)]; };
