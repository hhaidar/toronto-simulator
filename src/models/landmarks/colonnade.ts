/**
 * The Colonnade, 131 Bloor Street West (Gerald Robinson with Tampold & Wells, 1963): shops on two storeys, offices and apartments in one house, the first of its kind in the city. A slab of
 * small concrete boxes stands on a row of flat arches over the shops, whose front swings back into a forecourt where a concrete stair climbs freely to the upper floor.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { plain } from './campus-modern.ts';
import { flagOnPole } from './dress.ts';
import { arch, beam, ccw, circle, clean, D2R, Face, lerp, lookFrom, rail, reveal, ringRect, sheet, slab, sweep } from './kit.ts';
import { Drum, letters } from './letters.ts';
import { GL, L } from './mats.ts';
import { hash } from './masonry.ts';
import { piers, rows, shopfront, split, tinted } from './north-yonge-parts.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = -176, Z = -2578, C = {
  wall: defineMaterial('colonnade.concrete', { color: [0.7, 0.675, 0.62], rough: 0.9, tex: 'concrete_wall' }),
  pebble: defineMaterial('colonnade.pebble', { color: [0.585, 0.545, 0.48], rough: 0.96, tex: 'concrete_wall' }),
  shade: defineMaterial('colonnade.shade', { color: [0.46, 0.435, 0.39], rough: 0.92, tex: 'concrete_wall' }),
  brown: defineMaterial('colonnade.spandrel', { color: [0.23, 0.165, 0.12], rough: 0.7 }),
  frame: defineMaterial('colonnade.frame', { color: [0.3, 0.27, 0.23], rough: 0.5, metal: 0.4 }),
  black: defineMaterial('colonnade.black', { color: [0.03, 0.03, 0.032], rough: 0.3, metal: 0.3 }),
  white: defineMaterial('colonnade.white', { color: [0.85, 0.845, 0.82], rough: 0.7, tex: 'plaster' }),
  gold: defineMaterial('colonnade.gold', { color: [0.72, 0.58, 0.32], rough: 0.35, metal: 0.8, emissive: [1, 0.8, 0.45], emit: 0.9, channel: Emit.Night }),
  globe: defineMaterial('colonnade.globe', { color: [0.92, 0.91, 0.87], rough: 0.4, emissive: [1, 0.86, 0.62], emit: 3, channel: Emit.Night }),
} as const, ROOM = tinted('colonnade.glass', [0.08, 0.085, 0.085], [1, 0.76, 0.48]);
const S1 = 4.7, S2 = 5.9, S3 = 9.3, ROOF = 12.08, SPRING = 13.9, FLOOR = 15.3, H = 2.72, N = 10, TOP = FLOOR + N * H, BAYS = 36;
/** Points of an arc in the ground plan. */
const bow = (cx: number, cz: number, r: number, a0: number, a1: number, n: number): number[] => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n) * D2R; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; }).flat();
// the forecourt at Bloor Street and the smaller hollow behind, in the metres of downtown
const FRONT = { x: -190.9, z: -2603.24, r: 15.54 }, BACK = { x: -191.97, z: -2556, r: 10.27 }, half = (Math.asin(3.24 / FRONT.r) * 180) / Math.PI, rear = (Math.asin(1.44 / BACK.r) * 180) / Math.PI;
const plan = (n: number): number[] => [-230.55, -2600, -230.55, -2554.55, ...bow(BACK.x, BACK.z, BACK.r, 180 - rear, 360 + rear, n), -121.2, -2554.4, -121.2, -2581.1, -125.95, -2581.1, -125.95, -2596.9, -128.9, -2600, ...bow(FRONT.x, FRONT.z, FRONT.r, half, 180 - half, n)].map((v, i) => v - (i % 2 ? Z : X));
const SLAB = ringRect(-226.05 - X, -2587.7 - Z, -125.55 - X, -2568.2 - Z);

/** One long side of the slab: thin floors and ribs that make a box in front of every window, brown boards below the panes. */
function long(g: Geo, hi: boolean, f: Face, seed: number): void {
  const w = f.len / BAYS, bays = Array.from({ length: BAYS }, (_, i): [number, number] => [i * w + 0.1, (i + 1) * w - 0.1]); rows(g, hi, f, FLOOR, H, N, { sill: 1, head: 2.55, deep: 0.62, out: -0.42, wall: C.brown, bar: C.frame, glass: ROOM, bays, n: 1, w: 0.09, mix: 1, seed, far: 5 });
  if (hi) { g.use(C.frame); for (let k = 0; k < N; k++) for (const [i, [a, b]] of bays.entries()) { const v = FLOOR + k * H; slab(g, f, a, v + 1.42, b, v + 1.48, -0.62, -0.57, 'lrb'); if (f.nz > 0) continue; const m = i % 2 ? a + 0.8 : b - 0.8; slab(g, f, m - 0.03, v + 1.48, m + 0.03, v + 2.55, -0.62, -0.57, 'lrtb'); for (const t of [0.25, 0.5, 0.75]) { const u = lerp(a, b, t); slab(g, f, u - 0.035, v + 0.12, u + 0.035, v + 0.98, -0.42, -0.39, 'lrtb'); } } }
  g.use(C.wall); piers(g, f, Array.from({ length: BAYS + 1 }, (_, i): [number, number] => [Math.max(0, i * w - 0.11), Math.min(f.len, i * w + 0.11)]).filter((_, i) => hi || i % 3 === 0), FLOOR, TOP, -0.62, 0, hi ? 'tb' : 'lrtb'); for (let k = 0; k <= N; k++) slab(g, f, 0, FLOOR + k * H - 0.12, f.len, FLOOR + k * H + 0.12, hi ? -0.62 : 0, 0.14, hi ? '' : 'lrtb');
  if (hi) for (const [i, k] of [[5, 7], [12, 9], [13, 9], [21, 4], [28, 8], [33, 6]] as const) { const [a, b] = bays[i]!, v = FLOOR + k * H + 0.12; g.use(C.shade); slab(g, f, a, v, b, v + 0.95, -0.36, -0.3); g.use(L.alu); slab(g, f, a, v + 0.95, b, v + 1.02, -0.36, -0.28); } // open balconies here and there
  // the row of flat arches, two bays and a half to each
  const m = 14, q = f.len / m, holes = Array.from({ length: m }, (_, i): V2[] => arch(i * q + 0.42, ROOF, (i + 1) * q - 0.42, SPRING, 0.85, hi ? 8 : 3)); g.use(C.wall);
  const under: V2[] = [[0, ROOF], ...holes.flatMap((h): V2[] => [h[0]!, ...h.slice(2).reverse(), h[1]!].filter((p, j, a) => j === 0 || Math.hypot(p[0] - a[j - 1]![0], p[1] - a[j - 1]![1]) > 1e-4)), [f.len, ROOF], [f.len, FLOOR], [0, FLOOR]]; sheet(g, f, under, [], 0); if (hi) for (const h of holes) reveal(g, f, h, 0, -0.85, true); const inside = f.back(-0.85); if (hi) sheet(g, inside, under.map(([u, v]): V2 => [f.len - u, v]).reverse(), [], 0);
  g.use(C.shade); g.quad(f.p(0, FLOOR, -3.4), f.p(f.len, FLOOR, -3.4), f.p(f.len, FLOOR, 0), f.p(0, FLOOR, 0)); shopfront(g, hi, f, 0, f.len, ROOF, FLOOR, -3.4, { n: 42, bar: C.frame, glass: GL.dim, foot: 0, w: 0.09 });
}
/** End wall: blank, with raised panels and a slot down the middle. */
function end(g: Geo, hi: boolean, f: Face): void {
  g.use(C.wall); const m = f.len / 2; plain(g, f, ROOF, TOP, 0, m - 1); plain(g, f, ROOF, TOP, m + 1, f.len); g.use(C.shade); plain(g, f, ROOF, TOP, m - 1, m + 1, -1); g.use(C.wall); g.quad(f.p(m - 1, ROOF, 0), f.p(m - 1, ROOF, -1), f.p(m - 1, TOP, -1), f.p(m - 1, TOP, 0)); g.quad(f.p(m + 1, ROOF, -1), f.p(m + 1, ROOF, 0), f.p(m + 1, TOP, 0), f.p(m + 1, TOP, -1));
  for (let k = 0; k < N; k++) { const v = FLOOR + k * H; g.use(ROOM(hash(k, f.nx))); if (hi) { plain(g, f, v + 1, v + 2.4, m - 0.8, m + 0.8, -0.97); g.use(C.wall); for (const [a, b] of [[0.7, 4.3], [4.8, 8.3], [m + 1.5, m + 5], [m + 5.5, f.len - 0.7]] as const) slab(g, f, a, v + 0.25, b, v + H - 0.25, 0, 0.09); } }
}
const CURVE = (f: Face): boolean => f.len < 4 && Math.abs(f.o[0] - (-191 - X)) < 16.5;
/** The two storeys of shops: bands of pebbled concrete, dark glass between them, swinging in to the forecourt in front and once more behind. */
function shops(g: Geo, hi: boolean): void {
  const r = plan(hi ? 12 : 5), F = Face.ring(r), out: V2[] = [[0, 0], [0.22, 0], [0.22, 1], [0, 1]];
  g.use(C.pebble); for (const [a, b] of [[S1, S2], [S3, ROOF + 0.55]] as const) sweep(g, r, true, out.map(([d, t]): V2 => [d, lerp(a, b, t)]).concat(b > ROOF ? [[-0.3, b], [-0.3, ROOF]] : []), 0, false); g.use(M.concreteDark).cap(r, ROOF - 0.01);
  for (const [i, f] of F.entries()) {
    const north = f.o[2] < -8, curve = CURVE(f), back = !north && (curve || f.nz > 0.5);
    if (curve && !north) { g.use(C.white); plain(g, f, 0, S1); plain(g, f, S2, S3); if (hi) for (const v of [2.6, 7.6]) { g.use(L.frameDark); const o = (k: number): V2[] => circle(f.len / 2, v, 1, 14).map(([u, w]): V2 => [f.len / 2 + (u - f.len / 2) * k * 0.62, v + (w - v) * k]); sheet(g, f, o(1.08), [], 0.02); g.use(ROOM(hash(i, v))); sheet(g, f, o(0.94), [], 0.04); } continue; }
    if (back || (!curve && Math.abs(f.nx) > 0.9)) { const n = Math.max(1, Math.round(f.len / 6)), k = split(f.len, n, 1.6); g.use(C.pebble); for (const [a, b] of k.piers) { plain(g, f, 0, S1, a, b); plain(g, f, S2, S3, a, b); } for (const [j, [a, b]] of k.bays.entries()) { const open = back && j % 3 === 1; if (open) shopfront(g, hi, f, a, b, 0, S1, -0.02, { n: 3, bar: C.black, cross: [0.6], glass: GL.dim, doors: [[a + 1.1, b - 1.1, 2]] }); else { g.use(C.pebble); plain(g, f, 0, S1, a, b); } shopfront(g, hi, f, a, b, S2, S3, -0.02, { n: 3, bar: C.frame, glass: GL.dim, foot: 0 }); } continue; }
    const n = curve ? 1 : Math.max(1, Math.round(f.len / 6.1)), k = split(f.len, n, 0.7, curve ? 0.09 : 0.5), mid = curve && Math.abs(f.p(f.len / 2, 0)[0] - (FRONT.x - X)) < 3.2; g.use(C.black); piers(g, f, k.piers, 0, S1, -0.3, 0, 'tb'); g.use(C.pebble); piers(g, f, k.piers, S2, S3, -0.3, 0, 'tb');
    for (const [j, [a, b]] of k.bays.entries()) { shopfront(g, hi, f, a, b, 0, S1, -0.3, { n: curve ? 2 : 3, bar: C.black, cross: [0.66], doors: mid ? [[a + 0.35, b - 0.35, 2, 2.7]] : !curve && j % 3 === 1 ? [[a + 1.6, b - 1.6, 2, 2.7]] : [] }); shopfront(g, hi, f, a, b, S2, S3, -0.3, { n: curve ? 2 : 4, bar: C.frame, glass: GL.clear, foot: 0, cross: [] }); }
    if (!hi || curve) continue; g.use(C.black); slab(g, f, 0.3, 3.75, f.len - 0.3, S1, -0.1, 0.1);
  }
}
/** The names there have been long enough to belong to the house. */
function signs(g: Geo): void {
  const z = -2600 - Z, west = Face.from(-206.2 - X, z, -230.5 - X, z), east = Face.from(-128.9 - X, z, -175.6 - X, z); letters(g, east, 'roman', 'CARTIER', 38, 4, 0.46, { center: true, depth: 0.04, d: 0.1, face: C.gold, tol: 0.02 }); letters(g, west, 'sans', 'THE COLONNADE', west.len / 2, 5.08, 0.55, { center: true, depth: 0.06, d: 0.23, face: L.frameDark, tol: 0.02 }); letters(g, east, 'sans', 'THE COLONNADE', 14, 5.08, 0.55, { center: true, depth: 0.06, d: 0.23, face: L.frameDark, tol: 0.02 });
  const c = Face.from(-184 - X, FRONT.z + FRONT.r - Z, -198 - X, FRONT.z + FRONT.r - Z); g.use(C.black); slab(g, c, 3, 3.5, 11, 4.6, -0.6, 0.35); letters(g, new Drum(FRONT.x - X, FRONT.z - Z, 0, -FRONT.r, -Math.PI / 2), 'roman', 'WILLIAM ASHLEY', 0, 5.05, 0.6, { center: true, depth: 0.05, d: 0.34, face: L.frameDark, tol: 0.02 }); letters(g, c, 'sans', '131', 7, 3.75, 0.6, { center: true, d: 0.36, face: L.letterWhite, tol: 0.02 });
  // pylon at the edge of the pavement
  const p = Face.ring(ringRect(-178.6 - X, -2599.6 - Z, -177.1 - X, -2599.2 - Z)); g.use(C.black); for (const f of p) plain(g, f, 0, 4.4); g.cap(ringRect(-178.6 - X, -2599.6 - Z, -177.1 - X, -2599.2 - Z), 4.4); letters(g, p[3]!, 'sans', '131', 0.75, 3.5, 0.42, { center: true, d: 0.02, face: L.letterWhite, tol: 0.03 }); letters(g, p[3]!, 'sans', 'BLOOR', 0.75, 3.05, 0.24, { center: true, d: 0.02, face: L.letterWhite, tol: 0.03 });
}
/** The stair in the forecourt: three flights one above the other between round landings, and a bridge to the upper shops. */
function stair(g: Geo, hi: boolean): void {
  const y = S2, a = -199.35 - X, b = -197.65 - X, c = (a + b) / 2, south = -2592.9 - Z, north = -2598.2 - Z, W = 1.5, rise = y / 3, wall = (p: V3, q: V3, side: number): void => { const o = side * (W / 2 - 0.06); g.use(C.wall); beam(g, [p[0] + o, p[1] + 0.32, p[2]], [q[0] + o, q[1] + 0.32, q[2]], 0.12, 0.95, [0, 1, 0]); if (!hi) return; g.use(C.black); beam(g, [p[0] + o, p[1] + 1.02, p[2]], [q[0] + o, q[1] + 1.02, q[2]], 0.06, 0.06, [0, 1, 0]); };
  const run = (x: number, z0: number, z1: number, y0: number): void => { const y1 = y0 + rise; g.use(C.wall); beam(g, [x, y0 - 0.16, z0], [x, y1 - 0.16, z1], W, 0.2, [0, 1, 0]); if (hi) { const n = 11, d = (z1 - z0) / n; for (let i = 0; i < n; i++) g.box(x, y0 + (rise * (i + 0.5)) / n, z0 + d * (i + 0.5), W - 0.24, rise / n, Math.abs(d) + 0.02, 'Y'); } wall([x, y0, z0], [x, y1, z1], 1); wall([x, y0, z0], [x, y1, z1], -1); };
  run(a, north, south, 0); run(b, south, north, rise); run(a, north, south, 2 * rise);
  for (const [z, h, s] of [[south, rise, 1], [north, 2 * rise, -1], [south, y, 1]] as const) { // half round landings with a parapet
    const n = hi ? 12 : 4, arc = bow(c, z, 1.68, s > 0 ? 180 : 360, s > 0 ? 0 : 180, n), ring = ccw(arc); g.use(C.wall).extrude(ring, h - 0.26, h, {}); for (let i = 0; i < n; i++) { const p: V3 = [arc[i * 2]!, h, arc[i * 2 + 1]!], q: V3 = [arc[i * 2 + 2]!, h, arc[i * 2 + 3]!]; if (h === y && i < n * 0.4) continue; g.use(C.wall); beam(g, [p[0], h + 0.38, p[2]], [q[0], h + 0.38, q[2]], 0.12, 0.8, [0, 1, 0], false); if (hi) { g.use(C.black); beam(g, [p[0], h + 1.02, p[2]], [q[0], h + 1.02, q[2]], 0.06, 0.06, [0, 1, 0], false); } }
  }
  g.use(C.wall); for (const [z, h] of [[south + 0.55, y], [north - 0.55, 2 * rise]] as const) g.cylinder([c, 0, z], [c, h - 0.2, z], 0.24, 0.24, hi ? 12 : 5, false); g.box(a - 1.85, y - 0.13, south + 0.75, 2.6, 0.26, 1.5); for (const s of [0, 1.5]) { g.use(C.wall); g.box(a - 1.7, y + 0.38, south + s, 2.3, 0.8, 0.12, 'x'); }
}
function make(hi: boolean): Geo {
  const g = new Geo(), F = Face.ring(SLAB); shops(g, hi); long(g, hi, F[3]!, 5); long(g, hi, F[1]!, 9); end(g, hi, F[0]!); end(g, hi, F[2]!); stair(g, hi);
  // roof: a set back storey over the middle and the east, the white drum of the plant
  g.use(C.wall); sweep(g, SLAB, true, [[0, TOP], [0.14, TOP], [0.14, TOP + 0.7], [-0.25, TOP + 0.7], [-0.25, TOP]], 0, false); g.use(M.concreteDark).cap(SLAB, TOP); const p = ringRect(-184 - X, -2585.3 - Z, -140 - X, -2570.6 - Z), q = Face.ring(p); g.use(C.wall); for (const f of q) plain(g, f, TOP, TOP + 3); sweep(g, p, true, [[0, TOP + 2.8], [0.5, TOP + 2.8], [0.5, TOP + 3.1], [0, TOP + 3.1]], 0, false); g.use(M.concreteDark).cap(p, TOP + 3.05); for (const f of [q[1]!, q[3]!]) shopfront(g, hi, f, 1, f.len - 1, TOP + 0.8, TOP + 2.7, 0.03, { n: 20, bar: C.frame, glass: GL.dim, foot: 0 });
  { const cx = -192.5 - X, cz = -2578 - Z; g.use(C.white).cylinder([cx, TOP, cz], [cx, TOP + 5.6, cz], 4.2, 4.2, hi ? 32 : 10, 'top'); if (hi) { g.use(C.shade); g.lathe(cx, cz, [[4.2, TOP + 5.2], [4.32, TOP + 5.2], [4.32, TOP + 5.6], [4.2, TOP + 5.62]], 32); } }
  if (!hi) return clean(g); signs(g);
  // columns that carry the arches down through the forecourt are part of the glass front; flags along the edge of the shops' roof, globes on the wall
  for (let i = 0; i < 4; i++) for (const x of [-228 + i * 6.6, -172.5 + i * 11.5]) flagOnPole(g, x - X, ROOF + 0.5, -2599.6 - Z, 4.6, 0.95, [1, 0], 'canada');
  for (const x of [-229.6, -207.4, -174.6, -152, -130.2]) { g.use(C.black); beam(g, [x - X, 5.3, -2600 - Z], [x - X, 5.3, -2600.75 - Z], 0.05, 0.05); g.use(C.globe).ellipsoid([x - X, 5.3, -2600.9 - Z], [0.22, 0.22, 0.22], 10, 8); }
  rail(g, [[-230 - X, ROOF + 0.4, -2555 - Z], [-203 - X, ROOF + 0.4, -2555 - Z]], 0.9, { metal: C.black, every: 3 }); return clean(g);
}
const world = (n: number): number[] => plan(n).map((v, i) => v + (i % 2 ? Z : X)), lamp = (x: number, y: number, z: number, i = 12, range = 9): NonNullable<LandmarkBuild['lights']>[number] => ({ pos: [x - X, y, z - Z], color: [1, 0.84, 0.6], intensity: i, range });
export const COLONNADE: LandmarkDef = {
  id: 'colonnade', name: 'The Colonnade', blurb: 'Shops, offices and apartments in one house, 1963: a grid of small concrete boxes over flat arches, and a stair that climbs freely in its forecourt.', x: X, z: Z, yaw: 0,
  clear: [[-231, -2601, -231, -2554, -120.8, -2554, -120.8, -2601]], view: lookFrom(-206, -2628, -184, -2585),
  build: (): LandmarkBuild => ({ geo: make(true), far: make(false), solid: [world(8), [-200.3, -2598.4, -200.3, -2591.2, -196.8, -2591.2, -196.8, -2600, -198.4, -2600, -198.4, -2598.4]], lights: [lamp(-191, 4, -2591.5, 18, 12), lamp(-219, 3.8, -2601.5), lamp(-152, 3.8, -2601.5), lamp(-137, 3.8, -2601.5)] }),
};
