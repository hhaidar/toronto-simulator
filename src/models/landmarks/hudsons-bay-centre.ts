/**
 * The block on the northeast corner of Yonge and Bloor Street (Crang & Boake, 1974), all of it in beige precast concrete: an office tower with rows of green windows between double piers,
 * the bank's low pavilion on the corner, the former department store without a window above the pavement, and the slab of the hotel over its own terraces. The store closed in 2025: its
 * letters are gone from the walls, the halls behind the glass stand empty.
 */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { plain } from './campus-modern.ts';
import { beam, clean, Face, lerp, lookFrom, ringRect, slab, sweep } from './kit.ts';
import { letters } from './letters.ts';
import { GL, L } from './mats.ts';
import { hash } from './masonry.ts';
import { local, piers, roof, rows, shopfront, split, tinted } from './north-yonge-parts.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = 390, Z = -2668, loc = local(X, Z), box = (x0: number, z0: number, x1: number, z1: number): number[] => ringRect(x0 - X, z0 - Z, x1 - X, z1 - Z), H = {
  wall: defineMaterial('bloorbay.concrete', { color: [0.655, 0.61, 0.54], rough: 0.88, tex: 'concrete_wall' }),
  pale: defineMaterial('bloorbay.concrete.pale', { color: [0.73, 0.69, 0.62], rough: 0.86, tex: 'concrete_wall' }),
  rib: defineMaterial('bloorbay.pebble', { color: [0.56, 0.505, 0.43], rough: 0.95, tex: 'concrete_wall' }),
  joint: defineMaterial('bloorbay.joint', { color: [0.4, 0.365, 0.31], rough: 0.9 }),
  ghost: defineMaterial('bloorbay.ghost', { color: [0.705, 0.665, 0.595], rough: 0.92, tex: 'concrete_wall' }),
  bar: defineMaterial('bloorbay.bar', { color: [0.12, 0.13, 0.13], rough: 0.45, metal: 0.5 }),
  dark: defineMaterial('bloorbay.louvre', { color: [0.16, 0.15, 0.14], rough: 0.7 }),
  tile: defineMaterial('bloorbay.tile', { color: [0.78, 0.77, 0.73], rough: 0.4 }),
  navy: defineMaterial('bloorbay.fascia', { color: [0.02, 0.1, 0.26], rough: 0.35, emissive: [0.05, 0.25, 0.7], emit: 0.35, channel: Emit.Night }),
  frost: defineMaterial('bloorbay.frosted', { color: [0.68, 0.75, 0.77], rough: 0.3, emissive: [0.8, 0.9, 1], emit: 0.8, channel: Emit.Night }),
  wave: defineMaterial('bloorbay.wave', { color: [0.84, 0.84, 0.82], rough: 0.5 }),
} as const;
const GREEN = tinted('bloorbay.glass', [0.06, 0.13, 0.125]), ROOM = tinted('bloorbay.room', [0.075, 0.085, 0.09], [1, 0.76, 0.48]);
const OFFICE = box(312.5, -2687.9, 346.9, -2638.2), O_TOP = 133.96, BANK = box(312.6, -2638.2, 347, -2623.8);
const STORE = loc([415.9, -2669.34, 346.89, -2669.06, 347.01, -2640.87, 357.59, -2640.92, 357.63, -2631.64, 365.77, -2623.57, 423.8, -2623.8, 423.7, -2643.92, 421.9, -2643.91, 421.84, -2657.14]);
const HOTEL = box(423.6, -2665.4, 470.25, -2644), H_TOP = 123.18;

/** The office tower: 31 storeys of windows five panes wide over a lobby two storeys high. */
function office(g: Geo, hi: boolean): void {
  const F = Face.ring(OFFICE), V0 = 11.2, STEP = 3.72, N = 31, top = V0 + STEP * N;
  F.forEach((f, i) => {
    const n = i % 2 ? 3 : 5, corner = 2.3, wide = 1.9, inner = f.len - 2 * corner - 2 * 0.95, b = (inner - (n + 1) * wide) / n, bays: [number, number][] = [[0.95, 0.95 + corner]]; const P: [number, number][] = [[0, 0.95]]; let u = 0.95 + corner;
    for (let k = 0; k < n; k++) { P.push([u, u + 0.8], [u + 1.1, u + wide]); u += wide; bays.push([u, u + b]); u += b; } P.push([u, u + 0.8], [u + 1.1, u + wide]); u += wide; bays.push([u, u + corner]); P.push([u + corner, f.len]);
    rows(g, hi, f, V0, STEP, N, { sill: 1.05, head: 3.1, deep: 0.55, out: 0, slope: 0.15, wall: H.wall, bar: H.bar, glass: GREEN, bays, n: 4, w: 0.08, seed: 40 + i * 3, mix: 0.45, far: i % 2 ? 1 : 2 });
    g.use(H.wall); piers(g, f, hi ? P : P.filter((_, k) => k % 2 === 1 || k === 0).map(([a, c], k) => (k && c < f.len - 0.01 ? [a, c + 1.1] : [a, c])), V0, top + 0.4, -0.55, 0.32, 'tb'); if (hi) { g.use(H.joint); for (let k = 0; k <= n; k++) { const a = 0.95 + corner + k * (wide + b) + 0.8; plain(g, f, V0, top, a, a + 0.3, 0.02); } }
    // blind crown; the letters that hung there are gone
    g.use(H.wall); slab(g, f, -0.32, top, f.len + 0.32, O_TOP, 0, 0.32, 'tlr'); slab(g, f, -0.32, V0 - 0.9, f.len + 0.32, V0, 0, 0.32, 'tlr'); if (hi) { g.use(H.joint); for (let k = 1; k < n * 3; k++) { const a = (f.len * k) / (n * 3); plain(g, f, top + 0.3, O_TOP - 0.3, a - 0.03, a + 0.03, 0.34); } }
  });
  const q = box(312.18, -2688.22, 347.22, -2637.88); roof(g, q, O_TOP - 0.02, 1.2, H.wall, M.concreteDark, 0.6); g.use(M.concreteDark).extrude(box(319, -2679, 340, -2648), O_TOP, O_TOP + 3.4, { bottom: false });
  // the lobby: strips of dark glass between piers on Yonge Street, plain piers elsewhere
  const y0 = V0 - 0.9, [w, s, e, n] = F as [Face, Face, Face, Face]; g.use(H.wall); for (const f of [e, n]) plain(g, f, 0, y0); plain(g, s, 7, y0); { const f = w, k = split(f.len, 9, 1.5, 3.2); g.use(H.wall); piers(g, f, k.piers, 0, y0, -0.9, 0, 'tb'); slab(g, f, 0, 9.2, f.len, y0, -0.9, 0, 'lrt'); shopfront(g, hi, f, 0, f.len, 0, 9.2, -0.9, { n: 36, bar: H.bar, glass: GL.dim, cross: [0.33, 0.66], doors: [[k.bays[3]![0], k.bays[3]![1], 2], [k.bays[4]![0], k.bays[4]![1], 2], [k.bays[5]![0], k.bays[5]![1], 2]] }); }
  { const f = w.sub(9.3, 41.8), mid = f.len / 2; g.use(L.alu); for (const u of [1, mid - 5, mid + 5, f.len - 1]) slab(g, f, u - 0.12, 0, u + 0.12, 5.5, 3.6, 3.84, 'b'); slab(g, f, 0, 5.56, f.len, 5.8, 0, 4.2); if (hi) { for (let i = 0; i <= 13; i++) { const u = (f.len * i) / 13; slab(g, f, u - 0.05, 5.4, u + 0.05, 5.56, 0, 4.2, 't'); } g.use(GL.rail); slab(g, f, 0.1, 5.8, f.len - 0.1, 5.84, 0, 4.1); g.use(L.letterWhite); letters(g, f, 'sans', '2 BLOOR EAST', mid, 5.95, 0.6, { center: true, depth: 0.08, d: 4.05, tol: 0.02 }); } else { g.use(GL.rail); plain(g, f, 0, 0.001); } }
}
/** The bank on the corner: piers with sloped feet, large dark panes, a blue band all round. */
function bank(g: Geo, hi: boolean): void {
  const F = Face.ring(BANK), T = 7.5; for (const [i, f] of F.entries()) {
    if (i === 3) continue; const n = i === 1 ? 6 : 3, k = split(f.len, n, 1.1, 1.4); g.use(H.wall); piers(g, f, k.piers, 0, 5.4, -0.8, 0, 'tb'); slab(g, f, 0, 5.3, f.len, T, -0.8, 0, 'lr'); if (hi) for (const [a, b] of k.piers) { const o = 0.5, h = 1.1; g.quad(f.p(a, 0, o), f.p(b, 0, o), f.p(b, h, 0), f.p(a, h, 0)); g.face3(f.p(a, 0, 0), f.p(a, 0, o), f.p(a, h, 0)); g.face3(f.p(b, 0, o), f.p(b, 0, 0), f.p(b, h, 0)); }
    k.bays.forEach(([a, b], j) => shopfront(g, hi, f, a, b, 0, 5.3, -0.8, { n: 3, bar: H.bar, cross: [0.6], doors: i === 1 && j === 1 ? [[a + 0.95, b - 0.95, 2]] : [] })); g.use(H.navy); slab(g, f, 0, 5.55, f.len, 7, 0, 0.18);
    if (hi) { letters(g, f, 'sans', 'RBC Royal Bank', i === 1 ? f.len * 0.7 : f.len / 2, 5.95, 0.62, { center: true, depth: 0.06, d: 0.18, face: L.letterWhite, side: L.frameDark, tol: 0.02 }); if (i === 1) letters(g, f, 'sans', 'RBC', 5, 5.95, 0.62, { center: true, d: 0.2, face: L.letterWhite, tol: 0.02 }); }
  } roof(g, BANK, T, 0.35, H.wall, M.concreteDark, 0.4);
}
/** The department store: a wall of panels with a darker band of pebbled ribs, over a ground floor of glass. */
function store(g: Geo, hi: boolean): void {
  const F = Face.ring(STORE), G = 6.2, B0 = 11.4, B1 = 17.4, T = 22.24; const street = F.filter((f) => f.nz > 0.2 || (f.nx < -0.5 && f.o[2] > -2641 - Z + 0.2)); // faces towards Bloor Street and the corner
  g.use(H.rib); sweep(g, STORE, true, [[0, B0], [0.12, B0], [0.12, B1], [0, B1]], 0, false);
  for (const f of F) {
    const front = street.includes(f) && f.len > 9 && f.o[2] > -2660 - Z; g.use(H.pale); plain(g, f, front ? G : 0, B0); plain(g, f, B1, T); 
    if (hi && f.len > 6) { const m = Math.round(f.len / 2.9), r = Math.round(f.len / 0.48); g.use(H.rib); for (let i = 0; i < r; i++) { const u = ((i + 0.5) * f.len) / r; slab(g, f, u - 0.12, B0, u + 0.12, B1, 0.12, 0.24, 'tb'); } g.use(H.joint); for (let i = 1; i < m; i++) { const u = (f.len * i) / m; for (const [a, b] of [[front ? G : 0, B0], [B1, T]] as const) plain(g, f, a, b, u - 0.025, u + 0.025, 0.02); } for (const v of [8.8, 19.8]) plain(g, f, v - 0.025, v + 0.025, 0, f.len, 0.022); }
    if (!front) continue; const back = -1.6, q = f; g.use(H.dark); g.quad(q.p(0, G, back), q.p(q.len, G, back), q.p(q.len, G, 0), q.p(0, G, 0)); const n = Math.round(f.len / 7.2), k = split(f.len, n, 0.9, 0.45); g.use(H.pale); piers(g, f, k.piers, 0, G, back, 0, 'tb');
    shopfront(g, hi, f, 0, f.len, 0, G, back, { n: n * 4, bar: H.bar, glass: GL.dim, cross: [0.55], doors: f.len < 14 ? [[f.len / 2 - 3.6, f.len / 2 + 3.6, 8]] : [[k.bays[2]![0] + 0.4, k.bays[2]![1] - 0.4, 4]] });
    if (f.len > 14) for (const j of [0, 1, n - 3, n - 2]) { const [a, b] = k.bays[j]!, A: V3[] = [f.p(a, 4.6, 0), f.p(a, 3.3, 1.5), f.p(b, 3.3, 1.5), f.p(b, 4.6, 0)]; g.use(M.paintBlack); g.quad2(A[1]!, A[2]!, A[3]!, A[0]!); if (hi) { slab(g, f, a, 3.05, b, 3.3, 1.47, 1.5, 'lrtb'); g.quad2(f.p(a, 4.6, 0), f.p(a, 3.3, 0), f.p(a, 3.3, 1.5), f.p(a, 4.6, 0)); } }
  }
  roof(g, STORE, T, 0.8, H.pale, M.concreteDark, 0.5);
  // the storey that stands back, and the plant on the roof
  const up = loc([415.9, -2669.34, 364.88, -2669.13, 365.02, -2638.02, 374.35, -2628.76, 423.5, -2628.96, 423.5, -2643.92, 421.7, -2643.91, 421.7, -2657.14]); g.use(H.pale).extrude(up, T, 26.8, { bottom: false, topMat: M.concreteDark });
  // ghosts of the letters that were taken down in 2025
  if (hi) { const f = street.reduce((a, b) => (b.len > a.len ? b : a)); g.use(H.ghost); letters(g, f, 'sans', "Hudson's Bay", f.len * 0.24, 18.2, 1.7, { center: true, d: 0.012, tol: 0.03 }); }
}
/** The glass link between the tower and the store, with the doors of the store behind a small forecourt. */
function link(g: Geo, hi: boolean): void {
  const r = box(347, -2641, 357.6, -2632.6), F = Face.ring(r), s = F[1]!; shopfront(g, hi, s, 0, s.len, 0, 15.5, 0, { n: 7, bar: L.alu, glass: GL.clear, cross: [0.33, 0.5, 0.67, 0.84], doors: [[1.6, 9, 6]] }); g.use(L.alu); slab(g, s, 0, 15.5, s.len, 16, -0.3, 0.2); g.use(GL.clear); g.quad(s.p(0, 16, 0), s.p(s.len, 16, 0), s.p(s.len, 19, -8.4), s.p(0, 19, -8.4));
  const w = F[0]!; g.use(GL.clear); plain(g, w, 7.5, 16); g.face3(w.p(0, 16), w.p(w.len, 16), w.p(0, 19)); if (hi) { g.use(L.alu); for (let i = 0; i <= 7; i++) { const u = (s.len * i) / 7; beam(g, s.p(u, 16.04, 0), s.p(u, 19.04, -8.4), 0.08, 0.1, [0, 1, 0], false); } }
  const p = Face.ring(box(347.9, -2632.6, 355.4, -2627.2)); g.use(L.alu); for (const u of [0.2, p[1]!.len - 0.2]) slab(g, p[1]!, u - 0.1, 0, u + 0.1, 4.6, -0.2, 0, 'b'); g.extrude(box(347.6, -2632.6, 355.8, -2626.8), 4.6, 5.1, { bottom: true });
}
/** The hotel: 26 storeys of small windows in pairs, broad blank corners, a heavy crown; at its foot the terraces of the lower floors. */
function hotel(g: Geo, hi: boolean): void {
  const F = Face.ring(HOTEL), V0 = 46.4, STEP = 2.74, N = 26, top = V0 + STEP * N;
  F.forEach((f, i) => {
    const n = i % 2 ? 9 : 3, k = split(f.len, n, 1.15, i % 2 ? 2.6 : 3.2); const half = k.bays.flatMap(([a, b]): [number, number][] => { const m = (a + b) / 2; return [[a, m - 0.16], [m + 0.16, b]]; });
    rows(g, hi, f, V0, STEP, N, { sill: 0.78, head: 2.35, deep: 0.35, wall: H.wall, bar: H.bar, glass: ROOM, bays: half, n: 1, w: 0.06, seed: 80 + i, mix: 1, far: 1 });
    g.use(H.wall); piers(g, f, k.piers, V0, top, -0.35, 0.42, 'tb'); if (hi) piers(g, f, k.bays.map(([a, b]) => [(a + b) / 2 - 0.16, (a + b) / 2 + 0.16]), V0, top, -0.35, 0.08, 'tb');
    slab(g, f, -0.75, top, f.len + 0.75, H_TOP, 0, 0.75, 'lr'); if (hi) { g.use(H.joint); for (let j = 1; j < n * 2; j++) { const u = (f.len * j) / (n * 2); plain(g, f, top + 0.2, H_TOP - 0.2, u - 0.03, u + 0.03, 0.77); } }
  });
  // the battered foot above the terraces, with the louvres of the plant
  { const a = box(422.6, -2666.4, 471.3, -2643), b = box(423.18, -2665.82, 470.67, -2643.58), A = Face.ring(a); g.use(H.wall); for (const f of A) plain(g, f, 0, 40); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; g.quad([a[i * 2]!, 40, a[i * 2 + 1]!], [a[j * 2]!, 40, a[j * 2 + 1]!], [b[j * 2]!, 46.4, b[j * 2 + 1]!], [b[i * 2]!, 46.4, b[i * 2 + 1]!]); } if (hi) for (const [i, f] of A.entries()) { const n = i % 2 ? 9 : 3, k = split(f.len, n, 1.6, 3); g.use(H.dark); for (const [p, q] of k.bays) { slab(g, f, p, 33.4, q, 38.6, 0, 0.03, 'lrtb'); } g.use(H.joint); for (const [p, q] of k.bays) for (let v = 33.9; v < 38.4; v += 0.6) slab(g, f, p, v, q, v + 0.12, 0.03, 0.1, 'lr'); } }
  roof(g, box(422.85, -2666.15, 471, -2643.25), H_TOP - 0.02, 0.9, H.wall, M.concreteDark, 0.6); g.use(H.wall).extrude(box(434, -2660, 460, -2649), H_TOP, H_TOP + 3.2, { bottom: false, topMat: M.concreteDark });
  // terraces behind and beside it
  g.use(H.wall); g.extrude(loc([476.15, -2717.08, 415.69, -2716.83, 415.93, -2663.01, 423.4, -2659.24, 474.3, -2661.41, 476.4, -2660.55]), 0, 23.56, { bottom: false, topMat: M.concreteDark });
  for (const [k, r] of [box(415.8, -2717, 426, -2669.3), box(466, -2717, 476.2, -2665), box(426, -2717, 466, -2698.1)].entries()) { g.use(H.wall).extrude(r, 23.56, 44.38, { bottom: false, topMat: M.concreteDark }); if (!hi && k) continue; const f = Face.ring(r)[[0, 2, 3][k]!]!; const n = Math.round(f.len / 6); for (let v = 25; v < 43; v += 2.9) for (let i = 0; i < n; i++) { const u = ((i + 0.5) * f.len) / n; if (hi) { g.use(H.wall); g.use(ROOM(hash(i + k * 9, v))); slab(g, f, u - 1.9, v + 0.8, u + 1.9, v + 2.2, 0, 0.03, 'lrtb'); g.use(H.bar); for (const w of [-1.9, 0, 1.9]) slab(g, f, u + w - 0.05, v + 0.8, u + w + 0.05, v + 2.2, 0.03, 0.09, 'tb'); } } }
}
/** The hotel at Bloor Street: a wall of white waves, the frosted shaft of the lifts, the bar on the roof. */
function lobby(g: Geo, hi: boolean): void {
  const a = box(423.8, -2643.9, 452, -2628.2), b = box(452, -2643.9, 470.2, -2624), G = 6; g.use(M.concreteDark).cap(a, 31.8).cap(b, 37.4); const [, as, ] = Face.ring(a) as [Face, Face], [bw, bs, be] = Face.ring(b) as [Face, Face, Face], aw = Face.ring(a)[0]!;
  g.use(H.pale); plain(g, as, G, 31.8); plain(g, aw, 22, 31.8); g.use(H.wall); plain(g, bw, 0, 37.4); plain(g, be, 0, 37.4); g.use(H.wave); plain(g, bs, G, 37.4);
  shopfront(g, hi, as, 0, as.len, 0, G - 0.6, -0.1, { n: 14, bar: H.bar, cross: [0.6], doors: [[8.1, 12, 2]] }); g.use(H.bar); slab(g, as, 0, G - 0.6, as.len, G, -0.1, 0.5); shopfront(g, hi, bs, 0, bs.len, 0, G - 0.6, -0.1, { n: 9, bar: H.bar, cross: [0.6], doors: [[2.05, 6.1, 2]] }); g.use(H.bar); slab(g, bs, 0, G - 0.6, 13, G, -0.1, 0.8);
  if (hi) { g.use(H.joint); for (const [f, a, b] of [[as, G, 31.8], [be, 0, 37.4]] as const) { for (let v = a + 2.9; v < b; v += 2.9) plain(g, f, v - 0.025, v + 0.025, 0, f.len, 0.02); for (let u = 4; u < f.len; u += 4) plain(g, f, a, b, u - 0.025, u + 0.025, 0.022); } }
  if (hi) { // waves: upright ribs whose depth swings
    const n = 26, m = 22; g.use(H.wave); const D = (u: number, v: number): number => 0.42 + 0.34 * Math.sin(u * 1.1 + Math.sin(v * 0.42) * 2.2); g.surface(n, m, (s, t) => { const u = lerp(0, 12.6, s), v = lerp(G, 37, t); return bs.p(u, v, D(u, v)); }); for (const u of [0, 12.6]) for (let i = 0; i < m; i++) { const p = lerp(G, 37, i / m), q = lerp(G, 37, (i + 1) / m); g.quad2(bs.p(u, p, 0), bs.p(u, p, D(u, p)), bs.p(u, q, D(u, q)), bs.p(u, q, 0)); } }
  { const r = Face.ring(box(465.1, -2624, 469.1, -2620)); g.use(H.frost); for (const q of r.slice(0, 3)) plain(g, q, 4.2, 38.4); g.cap(box(465.1, -2624, 469.1, -2620), 38.4); shopfront(g, hi, r[1]!, 0, 4, 0, 4.2, 0, { n: 3, bar: H.bar, doors: [[1.1, 2.9, 2]] }); g.use(GL.lobby); plain(g, r[0]!, 0, 4.2); plain(g, r[2]!, 0, 4.2); if (hi) { g.use(L.alu); for (const q of r.slice(0, 3)) { for (let v = 4.2; v < 38.5; v += 2.85) slab(g, q, 0, v - 0.05, q.len, v + 0.05, 0, 0.06, 'lr'); for (const u of [0.05, q.len / 2, q.len - 0.05]) slab(g, q, u - 0.05, 4.2, u + 0.05, 38.4, 0, 0.05, 'tb'); } g.use(L.alu); slab(g, r[1]!, -0.6, 4.1, 4.6, 4.4, 0, 1.4); letters(g, r[1]!, 'sans', 'W', 2, 6.2, 2.3, { center: true, depth: 0.15, d: 0.1, face: L.letterWhite, side: L.frameDark }); } }
  const c = box(440, -2643, 464, -2629.5); g.use(GL.dim); for (const f of Face.ring(c)) plain(g, f, 31.8, 41.5); g.use(H.bar); sweep(g, c, true, [[0, 41.3], [0.7, 41.3], [0.7, 41.8], [0, 41.8]], 0, false); g.cap(c, 41.8);
}
function make(hi: boolean): Geo { const g = new Geo(); office(g, hi); bank(g, hi); store(g, hi); link(g, hi); hotel(g, hi); lobby(g, hi); return clean(g); }
const lamp = (x: number, y: number, z: number, i = 14, range = 10): NonNullable<LandmarkBuild['lights']>[number] => ({ pos: [x - X, y, z - Z], color: [1, 0.86, 0.66], intensity: i, range });
export const HUDSONS_BAY_CENTRE: LandmarkDef = {
  id: 'hudsons-bay-centre', name: "Hudson's Bay Centre", blurb: 'Office tower, hotel and a department store in one block of beige concrete, 1974. The store closed in 2025, and its letters are gone from the walls.', x: X, z: Z, yaw: 0,
  clear: [[312, -2688.5, 312, -2623, 470.6, -2619, 470.6, -2643, 477, -2660, 477, -2717.5, 415, -2717.5, 415, -2670, 348, -2670, 348, -2688.5], [307.5, -2679, 312.7, -2679, 312.7, -2645.5, 307.5, -2645.5]], view: lookFrom(303, -2596, 350, -2640),
  build: (): LandmarkBuild => ({
    geo: make(true), far: make(false),
    solid: [[312.5, -2687.9, 312.5, -2623.8, 347, -2623.8, 347, -2632.6, 357.6, -2632.6, 365.77, -2623.57, 423.8, -2623.8, 423.8, -2628.2, 452, -2628.2, 452, -2624, 465.1, -2624, 465.1, -2620, 469.1, -2620, 469.1, -2624, 471.3, -2624, 471.3, -2660.5, 476.4, -2660.55, 476.15, -2717.08, 415.69, -2716.83, 415.9, -2669.34, 346.9, -2669, 346.9, -2687.9]],
    lights: [lamp(309.8, 5, -2662), lamp(329, 4.6, -2621.6), lamp(359, 5, -2625.6, 18, 12), lamp(452.6, 4.4, -2622.8), lamp(467, 3.6, -2618.6)],
  }),
};
