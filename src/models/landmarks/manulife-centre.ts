/**
 * Manulife Centre between Bay, Bloor, Balmuto and Charles Street (Clifford & Lawrie, 1974), all in grey-brown concrete: the office slab at Bloor Street, whose storeys lean out over the
 * street on slanting piers, and behind it one of the tallest apartment houses in the country, 51 storeys. The shops at their feet got a front of clear glass in white frames in 2019.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { jamb, plain } from './campus-modern.ts';
import { clean, Face, lookFrom, rail, ringRect, sheet, slab } from './kit.ts';
import { letters } from './letters.ts';
import { GL, L } from './mats.ts';
import { local, piers, roof, rows, shopfront, split, tinted } from './north-yonge-parts.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = 130, Z = -2520, loc = local(X, Z), box = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - X, z0 - Z, x1 - X, z1 - Z), C = {
  wall: defineMaterial('manulife.concrete', { color: [0.6, 0.56, 0.505], rough: 0.9, tex: 'concrete_wall' }),
  worn: defineMaterial('manulife.concrete.shade', { color: [0.5, 0.465, 0.415], rough: 0.92, tex: 'concrete_wall' }),
  bar: defineMaterial('manulife.bar', { color: [0.14, 0.13, 0.12], rough: 0.45, metal: 0.5 }),
  dark: defineMaterial('manulife.louvre', { color: [0.15, 0.14, 0.13], rough: 0.75 }),
  joint: defineMaterial('manulife.joint', { color: [0.37, 0.345, 0.31], rough: 0.92 }),
  white: defineMaterial('manulife.frame', { color: [0.86, 0.865, 0.86], rough: 0.4 }),
  sign: defineMaterial('manulife.letters', { color: [0.1, 0.1, 0.1], rough: 0.4, emissive: [1, 0.95, 0.88], emit: 1.4, channel: Emit.Night }),
  blue: defineMaterial('manulife.bank', { color: [0, 0.2, 0.55], rough: 0.4, emissive: [0.1, 0.4, 1], emit: 1.8, channel: Emit.Night }),
} as const, OFFICE = tinted('manulife.glass', [0.055, 0.065, 0.065]), HOME = tinted('manulife.home', [0.075, 0.08, 0.085], [1, 0.76, 0.48]);
const SLAB = loc([92.88, -2595.5, 92.88, -2587.9, 87.57, -2587.9, 87.57, -2568.7, 92.88, -2568.7, 92.88, -2561, 177.15, -2561, 177.15, -2568.7, 182.4, -2568.7, 182.4, -2587.9, 177.15, -2587.9, 177.15, -2595.5]);
const P = 11.29, STEP = 4.1, LEAN = 3.9, LEVEL = P + 3 * STEP, BAND = LEVEL + 10 * STEP, TOP = 68.69;

/** Long side of the office slab: eight bays between piers; the three lowest storeys step back under the ones above. */
function long(g: Geo, hi: boolean, f: Face, seed: number): void {
  const k = split(f.len, 8, 1.1, 1.3), o = { sill: 1.45, head: 3.35, slope: hi ? 0.55 : 0, wall: C.wall, bar: C.bar, glass: OFFICE, bays: k.bays, n: 6, mix: 0.4, far: 1, deep: 1.5, out: 0.25 }; rows(g, hi, f, LEVEL, STEP, 10, { ...o, seed });
  for (let i = 0; i < 3; i++) { const back = LEAN * (1 - i / 3), q = f.sub(0, f.len, 0, -back); rows(g, hi, q, P + i * STEP, STEP, 1, { ...o, seed: seed + i + 1 }); const v = P + (i + 1) * STEP; g.use(C.worn); g.quad(f.p(0, v, 0.25 - back), f.p(f.len, v, 0.25 - back), f.p(f.len, v, 0.25 - back + LEAN / 3), f.p(0, v, 0.25 - back + LEAN / 3)); }
  g.use(C.wall); piers(g, f, k.piers, LEVEL, BAND, -1.5, 0.95, 'tb');
  for (const [a, b] of k.piers) { // the slanting feet
    const c = (u: number, top: boolean, out: number): V3 => f.p(u, top ? LEVEL : P, (top ? 0 : -LEAN) + out); g.quad(c(a, false, 0.95), c(b, false, 0.95), c(b, true, 0.95), c(a, true, 0.95)); if (!hi) continue; g.quad(c(a, false, -2.9), c(a, false, 0.95), c(a, true, 0.95), c(a, true, -2.9)); g.quad(c(b, false, 0.95), c(b, false, -2.9), c(b, true, -2.9), c(b, true, 0.95));
  }
  slab(g, f, 0, BAND, f.len, TOP, 0, 0.95, 'lrt'); if (hi) { g.use(C.joint); for (const [a, b] of k.piers) for (const u of [a, b]) plain(g, f, BAND, TOP, u - 0.03, u + 0.03, 0.97); }
}
function office(g: Geo, hi: boolean): void {
  const F = Face.ring(SLAB); F.forEach((f, i) => {
    if (f.len > 50) return long(g, hi, f, 20 + i * 5);
    if (f.len > 15) { const k = split(f.len, 2, 1.1, 1.6); rows(g, hi, f, P, STEP, 13, { sill: 1.45, head: 3.35, slope: hi ? 0.55 : 0, wall: C.wall, bar: C.bar, glass: OFFICE, bays: k.bays, n: 5, mix: 0.4, far: 1, deep: 1.5, out: 0.25, seed: 50 + i }); g.use(C.wall); piers(g, f, k.piers, P, BAND, -1.5, 0.95, 'tb'); slab(g, f, 0, BAND, f.len, TOP, 0, 0.95, 't'); g.quad(f.p(0, P, -1.5), f.p(f.len, P, -1.5), f.p(f.len, P, 0.95), f.p(0, P, 0.95)); return; }
    // solid corners; those beside the long sides follow the slant
    g.use(C.wall); if (Math.abs(f.nx) > 0.5) { const m = -2578.25 - Z, far = Math.abs(f.p(f.len, 0)[2] - m) > Math.abs(f.p(0, 0)[2] - m); sheet(g, f, far ? [[0, P], [f.len - LEAN, P], [f.len + 0.95, LEVEL], [f.len + 0.95, TOP], [0, TOP]] : [[LEAN, P], [f.len, P], [f.len, TOP], [-0.95, TOP], [-0.95, LEVEL]]); } else plain(g, f, P, TOP);
  });
  const wide = loc([92.88, -2596.45, 92.88, -2588.85, 86.62, -2588.85, 86.62, -2567.75, 92.88, -2567.75, 92.88, -2560.05, 177.15, -2560.05, 177.15, -2567.75, 183.35, -2567.75, 183.35, -2588.85, 177.15, -2588.85, 177.15, -2596.45]); g.use(C.wall); roof(g, wide, TOP, 0.9, C.wall, M.concreteDark, 1);
  const pent = box(90, -2587, 180, -2569.5); g.use(C.wall).extrude(pent, TOP, 74.89, { bottom: false, topMat: M.concreteDark }); if (hi) for (const f of Face.ring(pent)) { const n = Math.round(f.len / 5.2); g.use(C.dark); for (let i = 0; i < n; i++) { const u = ((i + 0.5) * f.len) / n; slab(g, f, u - 1.7, TOP + 2, u + 1.7, TOP + 4.6, 0, 0.03, 'lrtb'); } }
  // the bank's name high up, towards Bay and Bloor Street
  const n = F.find((f) => f.len > 50 && f.nz < 0)!, w = F.find((f) => f.len > 15 && f.len < 50 && f.nx < 0)!; for (const [f, u] of [[n, n.len - 9], [w, w.len / 2]] as const) if (hi) letters(g, f, 'sans', 'BMO', u, BAND + 0.75, 2.6, { center: true, depth: 0.25, d: 0.95, face: C.blue, side: L.frameDark, tol: 0.02 }); else { g.use(C.blue); plain(g, f, BAND + 0.75, BAND + 3.3, u - 3.4, u + 3.4, 1.05); }
}
/** The apartment house: windows in pairs between ribs, broad blank corners, a dark plant storey two thirds of the way up. */
function homes(g: Geo, hi: boolean): void {
  const r = box(98.5, -2487.9, 169.2, -2458.6), R = loc([98.5, -2487.9, 98.5, -2458.6, 122.9, -2458.6, 122.9, -2460.3, 145.5, -2460.3, 145.5, -2458.6, 169.2, -2458.6, 169.2, -2487.9]), H = 2.7, N1 = 33, N2 = 15, V1 = P + N1 * H, V2 = V1 + 2 * H, T = V2 + N2 * H, E = 149.19;
  Face.ring(R).forEach((f, i) => {
    g.use(C.wall); if (f.len < 5) { plain(g, f, P, E); return; } const end = Math.abs(f.nx) > 0.5, n = end ? 2 : f.len > 50 ? 10 : 3, k = split(f.len, n, end ? 1.6 : 1.15, end ? 5.4 : f.len > 50 ? 2.4 : 1.6), half = k.bays.flatMap(([a, b]): [number, number][] => { const m = (a + b) / 2; return [[a, m - 0.25], [m + 0.25, b]]; });
    for (const [v, m] of [[P, N1], [V2, N2]] as const) rows(g, hi, f, v, H, m, { sill: 0.95, head: 2.4, deep: 0.45, wall: C.wall, bar: C.bar, glass: HOME, bays: half, n: 2, w: 0.06, seed: 100 + i * 9 + v, mix: 1, far: 1 });
    if (hi) { g.use(C.worn); for (const [v, m] of [[P, N1], [V2, N2]] as const) piers(g, f, half.slice(0, -1).filter((_, j) => j % 2 === 0).map(([, b]) => [b, b + 0.5]), v, v + m * H, -0.45, 0.06, 'tb'); }
    g.use(C.dark); plain(g, f, V1, V2, 0, f.len, -0.45); g.use(C.wall); if (hi) for (const [a, b] of k.bays) for (let u = a + 0.45; u < b - 0.1; u += 0.55) slab(g, f, u - 0.09, V1 + 0.5, u + 0.09, V2 - 0.4, -0.45, -0.05, 'tb'); slab(g, f, 0, V1, f.len, V1 + 0.5, -0.45, 0, 'lrb'); slab(g, f, 0, V2 - 0.4, f.len, V2, -0.45, 0, 'lrt');
    piers(g, f, k.piers, P, T, hi ? -0.45 : 0, 0.6, 'tb'); slab(g, f, -0.6, T, f.len + 0.6, E, 0, 0.62); if (end && hi) { g.use(C.joint); for (const u of [2.7, f.len - 2.7]) plain(g, f, P, T, u - 0.35, u + 0.35, 0.62); }
  });
  g.use(M.concreteDark).cap(r, E); g.use(C.wall); for (const [x0, x1] of [[98.5, 123.6], [144.9, 169.2]] as const) g.extrude(box(x0, -2484, x1, -2464.5), E, 155.89, { bottom: false, topMat: M.concreteDark }); g.extrude(box(123.6, -2480.8, 144.9, -2467.4), E, 155.89, { bottom: false, topMat: M.concreteDark }); g.extrude(box(108.6, -2480.7, 159.9, -2467.5), 155.89, 161.79, { bottom: false, topMat: M.concreteDark });
  if (hi) { g.use(C.dark); for (const x0 of [98.5, 144.9]) for (const f of Face.ring(box(x0, -2484, x0 + 24.7, -2464.5))) if (Math.abs(f.nz) > 0.5) for (let i = 0; i < 5; i++) slab(g, f, 1.5 + i * 4.6, E + 1.4, 4.7 + i * 4.6, 154.6, 0, 0.03, 'lrtb'); }
}
/** The shops: clear glass in white frames along Bloor and at the corner of Bay Street, older concrete with display windows further south. */
function shops(g: Geo, hi: boolean): void {
  const F = Face.ring(SLAB); g.use(M.concreteDark).cap(SLAB, P - 0.02);
  F.forEach((f, i) => {
    if (f.nz > 0.5 && f.len > 50) return; const m = Math.max(1, Math.round(f.len / 5.3)), door = f.len > 50; g.use(C.white); const k = split(f.len, m, 0.42, 0.5); piers(g, f, k.piers, 0, P, -0.45, 0, hi ? 'tb' : 'lrtb'); for (const [a, b] of [[4.9, 5.7], [10.2, P]] as const) slab(g, f, 0, a, f.len, b, -0.45, 0, 'lr');
    (hi ? k.bays : [[0.5, f.len - 0.5] as const]).forEach(([a, b], j) => { shopfront(g, hi, f, a, b, 0, 4.9, -0.45, { n: 3, bar: L.alu, cross: [0.62], doors: door && [4, 8, 9, 13].includes(j) ? [[a + 0.7, b - 0.7, 2]] : [] }); shopfront(g, hi, f, a, b, 5.7, 10.2, -0.45, { n: 3, bar: L.alu, foot: 0, glass: GL.clear, cross: [] }); }); if (!hi) return;
    if (door) { for (const u of [f.len * 0.22, f.len * 0.8]) letters(g, f, 'sans', 'EATALY', u, 4.98, 0.62, { center: true, depth: 0.08, d: 0.01, face: C.sign, side: L.frameDark, tol: 0.02 }); letters(g, f, 'sans', 'Manulife Centre', f.len / 2, 5.0, 0.6, { center: true, depth: 0.08, d: 0.01, face: C.sign, side: L.frameDark, tol: 0.02 }); g.use(L.alu); slab(g, f, f.len / 2 - 5.4, 3.2, f.len / 2 + 5.4, 3.4, -0.4, 1.4); } else if (i === 2 && f.len > 15) letters(g, f, 'sans', 'EATALY', f.len / 2, 4.98, 0.62, { center: true, depth: 0.08, d: 0.01, face: C.sign, side: L.frameDark, tol: 0.02 });
  });
  // the long podium towards Charles Street
  const B = loc([92.88, -2561, 92.34, -2547.57, 91.85, -2547.57, 91.71, -2512.47, 87.24, -2508.5, 87.04, -2461.54, 99.95, -2461.51, 99.94, -2458.6, 169.2, -2458.46, 169.2, -2461.21, 181.36, -2461.15, 181.71, -2546.12, 177.03, -2546.14, 177.1, -2561]), T = P;
  for (const f of Face.ring(B)) {
    if (f.nz < -0.9 && f.len > 50) continue; g.use(C.wall); const n = Math.max(1, Math.round(f.len / 5.8)), k = split(f.len, n, 1, 1), bay = f.nx < -0.5, south = f.nz > 0.5 && f.len > 40; plain(g, f, 5.4, T); if (f.len < 6) { plain(g, f, 0, 5.4); continue; }
    for (const [a, b] of k.piers) plain(g, f, 0, 5.4, a, b); if (hi) { g.use(C.joint); for (const v of [8.3]) plain(g, f, v - 0.03, v + 0.03, 0, f.len, 0.02); for (const [a, b] of k.bays) plain(g, f, 5.4, T, (a + b) / 2 - 0.03, (a + b) / 2 + 0.03, 0.022); }
    k.bays.forEach(([a, b], j) => { const shop = bay || (south && j > 3 && j < 8) || j % 4 === 1; g.use(C.wall); if (hi) jamb(g, f, a, b, 0, 5.4, 0.7); if (shop) shopfront(g, hi, f, a, b, 0, 5.4, hi ? -0.7 : 0, { n: 3, bar: C.bar, cross: [0.6], glass: bay || south ? GL.lobby : GL.dim, doors: (bay && j % 3 === 1) || (south && j === 5) ? [[a + 0.8, b - 0.8, 2]] : [] }); else { g.use(C.dark); plain(g, f, 0, 5.4, a, b, hi ? -0.7 : 0); if (hi) { g.use(C.worn); for (let v = 0.5; v < 5.2; v += 0.55) slab(g, f, a, v, b, v + 0.06, -0.7, -0.64, 'lr'); } } });
    if (hi && bay && f.len > 30) { letters(g, f, 'sans', 'INDIGO', f.len > 40 ? f.len / 2 : f.len * 0.72, 6.3, 1.1, { center: true, depth: 0.1, d: 0.01, face: L.letterWhite, side: L.frameDark, tol: 0.02 }); }
    if (south && hi) { g.use(C.worn); slab(g, f, f.len / 2 - 7, 4.2, f.len / 2 + 7, 4.8, 0, 2.6); letters(g, f, 'sans', '44 CHARLES STREET WEST', f.len / 2, 4.32, 0.36, { center: true, d: 2.62, face: L.letterWhite, tol: 0.03 }); }
  }
  roof(g, B, T - 0.4, 0.4, C.wall, M.concreteDark, 0.4); g.use(C.wall).extrude(box(94.9, -2549.3, 133.8, -2508.4), P - 0.4, 17.99, { bottom: false, topMat: M.concreteDark }); if (hi) { const y = P; rail(g, [[94 - X, y, -2505 - Z], [168 - X, y, -2505 - Z], [168 - X, y, -2491 - Z]] as V3[], 1.1, { metal: L.alu, bars: 1, every: 3 }); }
}
function make(hi: boolean): Geo { const g = new Geo(); shops(g, hi); office(g, hi); homes(g, hi); return clean(g); }
const lamp = (x: number, y: number, z: number, i = 14, range = 10): NonNullable<LandmarkBuild['lights']>[number] => ({ pos: [x - X, y, z - Z], color: [1, 0.86, 0.66], intensity: i, range });
export const MANULIFE_CENTRE: LandmarkDef = {
  id: 'manulife-centre', name: 'Manulife Centre', blurb: 'Offices leaning out over Bloor Street and 51 storeys of apartments behind them: a small town in concrete, 1974, with shops, cinemas and a food hall at its feet.', x: X, z: Z, yaw: 0,
  clear: [[87, -2596, 87, -2458, 181.9, -2458, 181.9, -2561, 182.8, -2561, 182.8, -2596]], view: lookFrom(66, -2628, 120, -2560),
  build: (): LandmarkBuild => ({ geo: make(true), far: make(false), solid: [[92.88, -2595.5, 92.88, -2587.9, 87.57, -2587.9, 87.57, -2568.7, 92.88, -2568.7, 91.8, -2547.57, 91.71, -2512.47, 87.24, -2508.5, 87.04, -2461.54, 99.95, -2461.51, 99.94, -2458.5, 169.2, -2458.46, 169.2, -2461.21, 181.36, -2461.15, 181.71, -2546.12, 177.1, -2546.14, 177.15, -2568.7, 182.4, -2568.7, 182.4, -2587.9, 177.15, -2587.9, 177.15, -2595.5]], lights: [lamp(135, 3, -2597, 16), lamp(111, 4.4, -2597), lamp(160, 4.4, -2597), lamp(85.6, 4.4, -2578), lamp(134.5, 4, -2457)] }),
};
