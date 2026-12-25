/**
 * Library of Toronto Metropolitan University, 350 Victoria Street, 1974 (Webb Zerafa Menkes Housden): four closed storeys of ribbed concrete, each on a smooth ledge, that
 * reach out over three open ones; a blank block for the plant on top, two concrete shafts up its east side, a bridge over Mandela Walk to Kerr Hall. Beside it, along the walk, the
 * podium with its long bands of windows and terraces with blue rails, and Jorgenson Hall, fourteen storeys. Walls and heights after the City's 3D massing model, the
 * rest after photographs (docs/credits/landmarks.md).
 */
import { Geo, type V2 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { boss, clean, Face, lookFrom, rect, reveal, sheet, slab, sweep } from './kit.ts';
import { hall, type HallName } from './halls.ts';
import { GL, L, litGlass } from './mats.ts';
import { leaves, site } from './tmu-kit.ts';
import type { LandmarkDef } from './types.ts';

const RIB = defineMaterial('lm.lib.ribbed', { color: [0.47, 0.435, 0.38], rough: 0.95, tex: 'concrete_wall' }), LEDGE = defineMaterial('lm.lib.ledge', { color: [0.6, 0.575, 0.53], rough: 0.88, tex: 'concrete' }), CAST = defineMaterial('lm.lib.cast', { color: [0.52, 0.49, 0.44], rough: 0.9, tex: 'concrete' }), DEEP = defineMaterial('lm.lib.joint', { color: [0.2, 0.19, 0.17], rough: 0.95 });
const BLUE = defineMaterial('lm.lib.blue', { color: [0.03, 0.16, 0.46], rough: 0.45 }), CLOTH = defineMaterial('lm.lib.banner', { color: [0.02, 0.13, 0.42], rough: 0.8, noSnow: true });
type Site = ReturnType<typeof site>;

/** Storeys without windows: ribbed bands on smooth ledges, dark joints between them. Ring walked with the building on the left; `cuts` = lower and upper edge of each band. */
function bands(g: Geo, hi: boolean, ring: number[], cuts: readonly (readonly [number, number])[], slits?: (edge: number, len: number) => readonly number[]): void {
  const faces = Face.ring(ring);
  for (const [k, [y0, y1]] of cuts.entries()) {
    const next = cuts[k + 1]; g.use(LEDGE); if (hi) sweep(g, ring, true, [[-0.4, y0], [0.16, y0], [0.16, y0 + 0.42], [0, y0 + 0.56]]);
    for (const [e, f] of faces.entries()) {
      const holes = hi ? (slits?.(e, f.len) ?? []).map((u) => rect(u - 0.42, y0 + 0.9, u + 0.42, y1 - 0.35)) : []; g.use(RIB); sheet(g, f, rect(0, hi ? y0 + 0.56 : y0, f.len, y1), holes); for (const [i, q] of holes.entries()) { g.use(LEDGE); reveal(g, f, q, 0, -0.45); g.use((e * 3 + k * 5 + i * 7) % 4 ? GL.warm : GL.dark); sheet(g, f, q, [], -0.45); }
    }
    if (next && hi) { g.use(RIB); sweep(g, ring, true, [[0, y1], [-0.4, y1]]); g.use(DEEP); sweep(g, ring, true, [[-0.4, y1], [-0.4, next[0]]]); }
  }
}
/** Panes across a stretch of wall between two bands. */
function glazing(g: Geo, hi: boolean, f: Face, v0: number, v1: number, h: HallName | null, u0 = 0, u1 = f.len, d = 0): void {
  if (hi && h) { g.use(hall(h)); sheet(g, f, rect(u0, v0, u1, v1), [], d); return; } g.use(hi ? GL.dim : litGlass(Math.abs(Math.sin(v0 * 7 + f.len)))); sheet(g, f, rect(u0, v0, u1, v1), [], d); if (!hi) return;
  g.use(L.frameDark); const n = Math.max(1, Math.round((u1 - u0) / 1.6)); for (let i = 0; i <= n; i++) { const u = u0 + ((u1 - u0) * i) / n; slab(g, f, u - 0.04, v0, u + 0.04, v1, d, d + 0.08, 'tb'); }
}
/** Blue pipe rail on two bars. */
function guard(g: Geo, S: Site, x0: number, z0: number, x1: number, z1: number, y: number): void {
  const f = S.F(x0, z0, x1, z1), n = Math.max(1, Math.round(f.len / 1.8)); g.use(BLUE); for (const v of [0.45, 0.75, 1.05]) slab(g, f, 0, y + v - 0.025, f.len, y + v + 0.025, -0.025, 0.025, 'lr'); for (const v of [0.45, 0.75, 1.05]) slab(g, f.back(), 0, y + v - 0.025, f.len, y + v + 0.025, -0.025, 0.025, 'lrtb'); for (let i = 0; i <= n; i++) { const u = (f.len * i) / n; for (const q of [f, f.back()]) slab(g, q, u - 0.03, y, u + 0.03, y + 1.08, -0.03, 0.03, 'tb'); }
}

// ---------------------------------------------------------------- library

const A = site(384, -1150);
function library(hi: boolean): Geo {
  const g = new Geo(), { F, R, P } = A, low = R(364, -1128.9, 403.5, -1128.9, 403.5, -1149.2, 396.7, -1149.2, 396.7, -1172.45, 364, -1172.45), up = R(364, -1135.7, 396.7, -1135.7, 396.7, -1172.45, 364, -1172.45);
  const slits = (e: number, len: number): readonly number[] => (e === 0 ? [len * 0.17, len * 0.5, len * 0.83] : e === 1 ? [4.6, 14.6] : e === 3 ? [9, 18.5] : e === 5 ? [8, 21.5, 35] : e === 4 ? [8, 24.5] : []);
  bands(g, hi, low, [[12.1, 17], [17.6, 22.5], [23.1, 28], [28.6, 33.5]], slits); bands(g, hi, up, [[33.5, 38.4], [39, 55.4]]); g.use(LEDGE); g.cap(low, 12.1, false); g.use(M.concrete); g.cap(low, 33.5); g.cap(up, 55.4 - (hi ? 0.5 : 0)); if (hi) { g.use(LEDGE); sweep(g, low, true, [[0, 33.5], [0.12, 33.5], [0.12, 33.75], [-0.3, 33.75], [-0.3, 33.5]]); sweep(g, up, true, [[0, 55.4], [-0.35, 55.4], [-0.35, 54.9]]); }
  // three open storeys: glass behind deep piers, two concrete bands across
  const s = F(366.7, -1131.3, 400.8, -1131.3), e = F(400.8, -1131.3, 400.8, -1153), w = F(366.7, -1145.2, 366.7, -1131.3), n = F(396.7, -1172.45, 360.2, -1172.45);
  for (const [f, k] of [[s, 'S'], [e, 'E'], [w, null]] as const) {
    glazing(g, hi, f, 0.15, 3.3, k && `lib${k}0`); glazing(g, hi, f, 5.2, 7.4, k && `lib${k}1`); glazing(g, hi, f, 9.4, 12.1, k && `lib${k}2`); for (const [a, b] of [[3.3, 5.2], [7.4, 9.4]] as const) { g.use(RIB); slab(g, f, k ? -0.35 : 0, a, f.len + (k === 'S' ? 0.35 : 0), b, -0.05, 0.35); if (hi) { g.use(LEDGE); slab(g, f, k ? -0.42 : -0.012, a - 0.12, f.len + (k === 'S' ? 0.42 : 0.012), a + 0.2, -0.05, 0.42); } }
    const m = f === s ? 5 : f === e ? 3 : 2; if (hi) for (let i = 0; i <= m; i++) { const u = f === s ? 0.45 + ((f.len - 0.9) * i) / m : f === e ? 5.6 + i * 5.2 : 1 + i * 5.9; g.use(CAST); slab(g, f, u - 0.45, 0.05, u + 0.45, 12.1, 0, 1.25, 'tb'); if (f !== w && i % 2 === 1) { g.use(CLOTH); slab(g, f, u - 0.32, 4.6, u + 0.32, 7, 1.34, 1.36); g.use(L.frameDark); for (const v of [4.6, 7]) slab(g, f, u - 0.34, v - 0.02, u + 0.34, v + 0.02, 1.25, 1.38); } }
    if (hi) { g.use(L.frameDark); slab(g, f, 0, 2.55, f.len, 2.68, 0, 0.09, 'lr'); slab(g, f, 0, 0.05, f.len, 0.3, 0, 0.07, 'lrb'); }
  }
  if (hi) { leaves(g, s.sub(0, s.len, 0.16, 0.01), 13.9, 19.7, 2.4, 6, L.frameDark, L.alu); }
  // the west side stands against the learning centre, the north side against the podium
  g.use(RIB); sheet(g, F(360.25, -1172.45, 360.25, -1145.2), rect(0, 0.05, 27.25, 15.9)); sheet(g, F(360.25, -1145.2, 366.7, -1145.2), rect(0, 0.05, 6.45, 15.9)); sheet(g, n, rect(0, 0.05, n.len, 15.9)); g.use(M.concrete); g.cap(R(360.25, -1172.45, 360.25, -1145.2, 364, -1145.2, 364, -1172.45), 15.9);
  // shafts
  g.use(CAST); for (const [x0, z0, x1, z1, y] of [[396.6, -1152.95, 400.9, -1147.6, 56.8], [396.6, -1155.3, 402.3, -1154.1, 57.4]] as const) { g.extrude(R(x0, z0, x0, z1, x1, z1, x1, z0), 0.05, y, { top: true, bottom: false }); if (hi) { g.use(DEEP); const f = F(x1, z1, x1, z0), q = F(x0, z1, x1, z1); for (let v = 13.6; v < y - 1; v += 3.4) for (const o of [f, q]) sheet(g, o, rect(0, v, o.len, v + 0.03), [], 0.005); g.use(CAST); } }
  // low part by the walk and the bridge to Kerr Hall
  const side = F(408.55, -1155.25, 408.55, -1164.2); g.use(RIB); sheet(g, F(396.7, -1155.25, 408.55, -1155.25), rect(0, 0.05, 11.85, 14.3)); sheet(g, F(408.55, -1164.2, 396.7, -1164.2), rect(0, 0.05, 11.85, 14.3)); sheet(g, side, rect(0, 0.05, side.len, 5.4)); g.use(M.concrete); g.cap(R(396.7, -1164.2, 396.7, -1155.25, 423.1, -1155.25, 423.1, -1164.2), 14.3); const ks = F(414.55, -1164.2, 414.55, -1155.25);
  g.use(RIB); sheet(g, ks, rect(0, 0.05, ks.len, 5.4)); sheet(g, F(414.55, -1155.25, 423.1, -1155.25), rect(0, 0.05, 8.55, 14.3)); sheet(g, F(423.1, -1164.2, 414.55, -1164.2), rect(0, 0.05, 8.55, 14.3)); g.use(LEDGE); g.cap(R(408.55, -1164.2, 408.55, -1155.25, 414.55, -1155.25, 414.55, -1164.2), 5.4, false);
  for (const f of [F(408.55, -1155.25, 414.55, -1155.25), F(414.55, -1164.2, 408.55, -1164.2)]) { g.use(RIB); sheet(g, f, rect(0, 5.4, 6, 14.3), [rect(0.3, 7.1, 5.7, 9), rect(0.3, 11, 5.7, 12.9)]); for (const [a, b] of [[7.1, 9], [11, 12.9]] as const) { const q = rect(0.3, a, 5.7, b); g.use(LEDGE); reveal(g, f, q, 0, -0.25); g.use(GL.cool); sheet(g, f, q, [], -0.25); if (hi) { g.use(L.frameDark); for (const u of [1.65, 3, 4.35]) slab(g, f, u - 0.04, a, u + 0.04, b, -0.25, -0.18, 'tb'); } } if (hi) { g.use(LEDGE); slab(g, f, 0, 5.4, 6, 5.75, 0, 0.1, 'lr'); slab(g, f, 0, 9.4, 6, 9.7, 0, 0.1, 'lr'); slab(g, f, 0, 13.95, 6, 14.302, 0, 0.1, 'lr'); } }
  g.use(RIB); sheet(g, F(423.1, -1155.25, 423.1, -1164.2), rect(0, 0.05, 8.95, 14.3));
  if (hi) { g.use(L.panelGrey); for (const [x0, z0, x1, z1, h] of [[369, -1168, 377, -1158, 2.6], [382, -1150, 391, -1141, 3.2], [371, -1148, 376, -1142, 1.8]] as const) g.extrude(R(x0, z0, x0, z1, x1, z1, x1, z0), 54.9, 54.9 + h, { top: true, bottom: false }); void P; }
  return clean(g);
}

// ---------------------------------------------------------------- podium and Jorgenson Hall

const B = site(384, -1230);
function podium(hi: boolean): Geo {
  const g = new Geo(), { F, R } = B, zS = -1172.45, zN = -1268.6, len = zS - zN;
  // towards the walk, from below: terrace with its wall and blue rail, glass set back, band, ribbon of windows, wide band that reaches out, ribbon, parapet
  const back = F(394.4, zS, 394.4, zN), band1 = F(396.7, zS, 396.7, zN), glass1 = F(395.4, zS, 395.4, zN), wide = F(399.1, -1180.1, 399.1, -1259.4), top = F(396.7, zS, 396.7, zN), terrace = F(399.1, -1180.1, 399.1, -1259.4);
  g.use(CAST); sheet(g, terrace, rect(0, 0.05, terrace.len, 2.45)); g.cap(R(394.4, -1259.4, 394.4, -1180.1, 399.1, -1180.1, 399.1, -1259.4), 2.45); sheet(g, F(394.4, -1180.1, 399.1, -1180.1), rect(0, 0.05, 4.7, 2.45)); sheet(g, F(399.1, -1259.4, 394.4, -1259.4), rect(0, 0.05, 4.7, 2.45)); sheet(g, back, rect(0, 0.05, len, 2.6));
  glazing(g, hi, back, 2.6, 5.9, 'podE0'); g.use(CAST); if (hi) for (let u = 3; u < len; u += 6.1) slab(g, back, u - 0.3, 0.05, u + 0.3, 5.9, 0, 0.7, 'tb');
  g.use(RIB); sheet(g, band1, rect(0, 6.2, len, 7.5)); sheet(g, top, rect(0, 14.6, len, 17)); sheet(g, wide, rect(0, 9.5, wide.len, 12.8)); g.use(LEDGE); g.cap(R(394.4, zN, 394.4, zS, 396.7, zS, 396.7, zN), 5.9, false); slab(g, band1, 0, 5.9, len, 6.2, -0.02, 0.12); g.cap(R(395.4, zN, 395.4, zS, 396.7, zS, 396.7, zN), 7.5); g.cap(R(395.4, zN, 395.4, zS, 396.7, zS, 396.7, zN), 14.6, false); g.cap(R(395.4, zN, 395.4, zS, 396.7, zS, 396.7, zN), 9.2, false); g.cap(R(396.7, -1259.4, 396.7, -1180.1, 399.1, -1180.1, 399.1, -1259.4), 9.2, false); slab(g, wide, 0, 9.2, wide.len, 9.5, -0.02, 0.12);
  glazing(g, hi, glass1, 7.5, 9.2, 'podE1'); glazing(g, hi, glass1, 12.8, 14.6, 'podE2'); g.use(M.concrete); g.cap(R(395.4, zN, 395.4, zS, 396.7, zS, 396.7, zN), 12.8); g.cap(R(396.7, -1259.4, 396.7, -1180.1, 399.1, -1180.1, 399.1, -1259.4), 12.8); g.use(RIB); for (const [a, b] of [[zS, -1180.1], [-1259.4, zN]] as const) sheet(g, F(396.7, a, 396.7, b), rect(0, 9.2, a - b, 12.8)); sheet(g, F(396.7, -1180.1, 399.1, -1180.1), rect(0, 9.2, 2.4, 12.8)); sheet(g, F(399.1, -1259.4, 396.7, -1259.4), rect(0, 9.2, 2.4, 12.8));
  if (hi) { for (let u = 6.1; u < len; u += 12.2) { g.use(CAST); slab(g, glass1, u - 0.45, 7.5, u + 0.45, 9.2, 0, 0.5, 'tb'); slab(g, glass1, u - 0.45, 12.8, u + 0.45, 14.6, 0, 0.5, 'tb'); } g.use(LEDGE); slab(g, top, 0, 16.7, len, 17, -0.02, 0.1); slab(g, wide, 0, 12.5, wide.len, 12.808, -0.02, 0.1); guard(g, B, 399, -1180.1, 399, -1259.4, 2.45); for (let z = -1190; z > -1255; z -= 16) { g.use(BLUE); const f = F(400.1, z + 0.05, 400.1, z - 0.05); g.lathe(400.1 - 384, z + 1230, [[0.07, 0.1], [0.06, 5.2]], 8); slab(g, f, -0.7, 5, 0.1, 5.1, -0.04, 0.04); g.use(CLOTH); slab(g, f, -0.72, 3.2, -0.1, 4.95, -0.01, 0.01); slab(g, f.back(), 0.2, 3.2, 0.82, 4.95, -0.01, 0.01); } }
  // lane behind Yonge Street, ends
  const lane = F(359, zN, 359, zS); g.use(RIB); sheet(g, lane, rect(0, 0.05, len, 17)); if (hi) for (const v of [3, 7.5, 12.8] as const) { g.use(GL.dim); sheet(g, lane, rect(2, v, len - 2, v + 1.7), [], 0.02); g.use(LEDGE); slab(g, lane, 0, v - 0.4, len, v - 0.1, 0, 0.15, 'lr'); g.use(L.frameDark); for (let u = 2; u < len - 1.9; u += 2.4) slab(g, lane, u - 0.04, v, u + 0.04, v + 1.7, 0.02, 0.08, 'tb'); } g.use(RIB); for (const f of [F(359, zS, 396.7, zS), F(396.7, zN, 359, zN)]) sheet(g, f, rect(0, 0.05, f.len, 17), []);
  g.use(CAST); sweep(g, R(359, zN, 359, zS, 396.7, zS, 396.7, zN), true, [[0.012, 17.004], [-0.3, 17.004], [-0.3, 16.7]]); g.use(M.concrete); g.cap(R(359, zN, 359, zS, 396.7, zS, 396.7, zN), 16.75); for (const [x0, z0, x1, z1, y] of [[377.1, -1244.8, 388.8, zS - 0.05, 26.4], [388.6, -1244.8, 395.5, -1237.2, 28.4], [388.6, -1214.4, 395.5, -1206.8, 28.4], [388.6, -1180.1, 395.5, zS - 0.05, 28.4], [359.3, -1245, 365.9, -1237.2, 25.8], [359.3, -1214.4, 365.9, -1206.8, 25.8], [359.3, -1180.1, 365.9, zS - 0.05, 25.8], [365.9, -1243.3, 377.1, -1175.6, 21.8]] as const) { const r = R(x0, z0, x0, z1, x1, z1, x1, z0); g.use(CAST); g.extrude(r, 16.5, y, { top: false, bottom: false }); g.use(M.concrete); g.cap(r, y); }
  // bridge to Kerr Hall West
  for (const f of [F(396.7, -1259.4, 423.4, -1259.4), F(423.4, -1267.6, 396.7, -1267.6)]) { g.use(RIB); sheet(g, f, rect(0, 6.8, f.len, 14.3), [rect(2.6, 8.4, 26.4, 10), rect(2.6, 11.6, 26.4, 13.1)]); for (const [a, b] of [[8.4, 10], [11.6, 13.1]] as const) { const q = rect(2.6, a, 26.4, b); g.use(LEDGE); reveal(g, f, q, 0, -0.2); g.use(GL.cool); sheet(g, f, q, [], -0.2); if (hi) { g.use(L.frameDark); for (let u = 4.4; u < 26; u += 1.8) slab(g, f, u - 0.04, a, u + 0.04, b, -0.2, -0.14, 'tb'); } } } g.use(LEDGE); g.cap(R(396.7, -1267.6, 396.7, -1259.4, 423.4, -1259.4, 423.4, -1267.6), 6.8, false); g.use(M.concrete); g.cap(R(396.7, -1267.6, 396.7, -1259.4, 423.4, -1259.4, 423.4, -1267.6), 14.3); g.use(RIB); sheet(g, F(423.4, -1259.4, 423.4, -1267.6), rect(0, 6.8, 8.2, 14.3)); g.use(CAST); for (const z of [-1260.4, -1266.6]) g.extrude(R(421.8, z - 0.5, 421.8, z + 0.5, 422.9, z + 0.5, 422.9, z - 0.5), 0.05, 6.8, { top: false, bottom: false });
  // Jorgenson Hall: ribbons of windows to the east and west, closed ends with a stair shaft
  const x0 = 370, x1 = 398.7, z0 = -1297.05, z1 = -1268.6, FL = 3.68, je = F(x1, -1278.7, x1, z0), jw = F(x0, z0, x0, z1), js = F(x0, z1, 396.8, z1), jn = F(x1, z0, x0, z0), H1 = 47.4, face = (f: Face, u0: number, u1: number, y1: number, closed: readonly [number, number][]): void => {
    g.use(CAST); const holes: V2[][] = []; for (let j = 0; 5.4 + j * FL + 1.9 < y1 - 0.8; j++) { const v = 5.4 + j * FL; let a = u0; for (const [c, d] of [...closed, [u1, u1] as [number, number]]) { if (c - a > 1.5) holes.push(rect(a + 0.4, v, c - 0.4, v + 1.9)); a = d; } }
    sheet(g, f, rect(0, 0.05, f.len, y1), hi ? holes : []); for (const [i, q] of holes.entries()) { const [a, v] = q[0]!, b = q[1]![0]; if (!hi) { g.use(litGlass(Math.abs(Math.sin(i * 7.3 + a)))); sheet(g, f, q, [], 0.03); continue; } g.use(CAST); reveal(g, f, q, 0, -0.3); const n = Math.max(1, Math.round((b - a) / 3.2)); for (let k = 0; k < n; k++) { g.use(litGlass(Math.abs(Math.sin(i * 7.3 + k * 3.7 + a)))); sheet(g, f, rect(a + ((b - a) * k) / n, v, a + ((b - a) * (k + 1)) / n, v + 1.9), [], -0.3); } g.use(L.frameDark); for (let k = 1; k < n * 2; k++) slab(g, f, a + ((b - a) * k) / (n * 2) - 0.04, v, a + ((b - a) * k) / (n * 2) + 0.04, v + 1.9, -0.3, -0.22, 'tb'); }
  };
  face(je, 0.3, je.len, H1, []); face(jw, 0.3, jw.len, H1, [[12, 16]]); face(js, 0.3, 14, H1, []); face(jn, 0.3, jn.len, H1, [[11, 18]]); g.use(CAST); g.extrude(R(386.7, -1278.8, 386.7, -1268.55, 396.85, -1268.55, 396.85, -1278.8), 0.05, 61.9, { top: true, bottom: false }); sheet(g, F(396.8, -1278.7, x1, -1278.7), rect(0, 0.05, 1.9, H1)); g.use(M.concrete); g.cap(R(x0, z0, x0, z1, 396.8, z1, 396.8, -1278.7, x1, -1278.7, x1, z0), H1);
  for (const [a, b, c, d, y, y1] of [[373, -1294, x1 - 0.4, z1 - 0.4, H1, 50.9], [376, -1291, x1 - 0.8, z1 - 0.8, 50.9, 59.2]] as const) { const r = R(a, b, a, d, 390, d, 390, -1278.75, c, -1278.75, c, b); g.use(CAST); g.extrude(r, y, y1, { top: false, bottom: false }); g.use(M.concrete); g.cap(r, y1); if (hi && y > 50) { g.use(L.frameDark); for (const f of Face.ring(r)) for (let v = y + 1; v < y1 - 1.6; v += 0.6) g.quad(f.p(1, v, 0.01), f.p(f.len - 1, v, 0.01), f.p(f.len - 1, v + 0.3, 0.04), f.p(1, v + 0.3, 0.04)); } }
  if (hi) { g.use(GL.lobby); sheet(g, je, rect(1, 0.15, 17, 3.6), [], 0.02); leaves(g, je.sub(0, je.len, 0.16, 0.03), 6, 11.2, 2.4, 5, L.frameDark, L.alu); g.use(LEDGE); slab(g, je, 0.4, 3.6, 17.6, 4, 0, 1.6); g.use(LEDGE); for (const f of [je, jw, js, jn]) slab(g, f, 0, H1 - 0.35, f.len, H1 + 0.002, 0, 0.08, 'lr'); void boss; }
  return clean(g);
}

const box = (x: number, z: number, r = 1): number[] => [x - r, z - r, x - r, z + r, x + r, z + r, x + r, z - r];
export const tmuLibrary: LandmarkDef = {
  id: 'tmu-library', name: 'University Library', blurb: 'The library of Toronto Metropolitan University, 1974: closed storeys of ribbed concrete that keep the sun off the books, stacked over open reading rooms. A bridge leads to Kerr Hall.', x: 384, z: -1150, yaw: 0,
  clear: [[392.5, -1153.5], [362.1, -1158.8], [402, -1157.5], [418.8, -1159.7], [411.5, -1159.7], [389.6, -1151.9], [398.9, -1170.7]].map(([x, z]) => box(x!, z!)), view: lookFrom(417, -1101, 392, -1140),
  build: () => ({ geo: library(true), far: library(false), solid: [[360.25, -1172.45, 360.25, -1145.2, 366.7, -1145.2, 366.7, -1131.3, 400.8, -1131.3, 400.8, -1155.25, 408.55, -1155.25, 408.55, -1164.2, 396.7, -1164.2, 396.7, -1172.45], [414.55, -1164.2, 414.55, -1155.25, 423.1, -1155.25, 423.1, -1164.2]] }),
};
export const tmuPodium: LandmarkDef = {
  id: 'tmu-podium', name: 'Jorgenson Hall', blurb: 'Offices and lecture rooms in the concrete of the early seventies: long bands of windows over a terrace along Mandela Walk, and a tower of fourteen storeys at Gerrard Street.', x: 384, z: -1230, yaw: 0,
  clear: [[373, -1230.2], [406, -1256.5], [379.6, -1206.6], [390.7, -1209.2], [362.3, -1241], [362.4, -1210.6], [362.5, -1176.3], [388.5, -1280.9], [362.2, -1272.1], [367.8, -1272.1], [390.5, -1278.9]].map(([x, z]) => box(x!, z!)), view: lookFrom(412, -1196, 398, -1240), build: () => ({ geo: podium(true), far: podium(false), solid: [[359, -1268.6, 359, -1172.45, 394.4, -1172.45, 394.4, -1180.1, 399.1, -1180.1, 399.1, -1259.4, 396.7, -1259.4, 396.7, -1268.6, 398.7, -1268.6, 398.7, -1297.05, 370, -1297.05, 370, -1268.6]] }),
};
