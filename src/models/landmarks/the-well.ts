/**
 * The Well: seven houses round a covered lane between Front Street West, Spadina Avenue, Wellington Street West and Draper Street (Hariri Pontarini, BDP,
 * architectsAlliance, Wallman, Adamson, 2023). This file has the fronts on the streets: the office block with its three braced slabs over rust-red ribs, the
 * house of glazed terracotta with its three rows of arches, the dark brick house beside it, the brick bases on West Avenue and Wellington Street West.
 * The lane is in well-lane.ts, outlines and upper storeys are in well-plan.ts.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { FacadeStyle, PANES, rec, type BuildingRec } from './facade.ts';
import { Face, arch, beam, lookFrom, pathOffset, rect, reveal, ringOffset, sheet, slab, sweep } from './kit.ts';
import { hall } from './halls.ts';
import { DEEP, bars } from './openings.ts';
import { INK, box, fit, name } from './signage.ts';
import type { LandmarkDef, PropLight } from './types.ts';
import { LANE_BODIES, LANE_LOOSE, LANE_SOLID, lane, laneLights } from './well-lane.ts';
import { B, downlights, facesOf, guard, mirrored, post, ribs, sconce, settle, shopfront, strip, vault } from './well-parts.ts';
import { BASE_425, BASE_437, BASE_455, BLOCK_N, BLOCK_S, CLEAR, CREAM, CREAM_IN, FRONT, LV, OFFICE_BODIES, PIT_E, PIT_W, SLABS, SPADINA, UMBER, UMBER_WEST, WEST_BODIES } from './well-plan.ts';

const { up, gallery, soffit } = LV;
/** Ring with its corners rounded off, `n` pieces to a corner. */
function rounded(r: readonly number[], rad: number, n: number): number[] {
  const m = r.length / 2, o: number[] = []; for (let i = 0; i < m; i++) {
    const p = (k: number): V2 => [r[((k + m) % m) * 2]!, r[((k + m) % m) * 2 + 1]!], a = p(i - 1), b = p(i), c = p(i + 1), la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), u: V2 = [(a[0] - b[0]) / la, (a[1] - b[1]) / la], w: V2 = [(c[0] - b[0]) / lc, (c[1] - b[1]) / lc];
    const s: V2 = [b[0] + (u[0] + w[0]) * rad, b[1] + (u[1] + w[1]) * rad]; for (let k = 0; k <= n; k++) { const t = (k / n) * (Math.PI / 2); o.push(s[0] - w[0] * rad * Math.cos(t) - u[0] * rad * Math.sin(t), s[1] - w[1] * rad * Math.cos(t) - u[1] * rad * Math.sin(t)); }
  } return o;
}

// ---- 460 Front Street West ----------------------------------------------------------------------------------------------------------------------------------------
const SHELL = rounded(CREAM.ring, CREAM.r, 3);
/** Its walls on Front Street and on the drive to the east, for people to walk along. */
const SKIN = [-1326.6, 147.5, -1325.9, 150.9, -1323.6, 152.9, -1287.7, 150.85, -1284.6, 149.6, -1283.65, 146.5, -1282.85, 90, -1283.6, 84, -1284.2, 84.4, -1283.5, 90, -1284.2, 146.3, -1285.1, 149, -1287.8, 150.2, -1322.9, 152.2, -1325.2, 150.3, -1326, 147.5];
function cream(g: Geo, hi: boolean): void {
  const seg = hi ? 6 : 2; for (const f of facesOf([...SHELL, SHELL[0]!, SHELL[1]!])) {
    if (f.len < 0.5) continue; const n = Math.max(1, Math.round(f.len / 4.45)), b = f.len / n, w = Math.min(3.2, b * 0.72) / 2, open = f.nx < -0.4 || f.nz < -0.4, at = Array.from({ length: n }, (_, i) => (i + 0.5) * b), low = at.map((u) => arch(u - w, up, u + w, 11.3 - w, w, hi ? 9 : 3)), mid = at.map((u) => arch(u - w, 13.4, u + w, 20.4, 0.95, seg)), top = at.map((u) => arch(u - w, 22.6, u + w, 31.4, 0.95, seg));
    g.use(B.cream); sheet(g, f, rect(0, 0.1, f.len, 34), [...low, ...mid, ...top]); if (!hi) continue; if (open) sheet(g, f.back(-0.95), rect(0, up, f.len, 11.45), low.map((q) => mirrored(q, f.len)).reverse());
    for (const q of [...mid, ...top]) { g.use(B.cream); vault(g, f, q, 0, -DEEP); const v = Math.min(...q.map((p) => p[1])); bars(g, f, q, 2, [v + 2.4, v + 4, v + 5.6], B.bronze, 0.1, 0.09); g.use(B.bronze); slab(g, f, Math.min(...q.map((p) => p[0])) + 0.08, v + 4, Math.max(...q.map((p) => p[0])) - 0.08, v + 4.9, -DEEP, -DEEP + 0.05, 'lr'); }
    for (const q of low) { g.use(B.cream); vault(g, f, q, 0, open ? -0.95 : -DEEP); const u0 = Math.min(...q.map((p) => p[0])), u1 = Math.max(...q.map((p) => p[0])); g.use(B.bronze); slab(g, f, u0, 4.75, u1, gallery, -0.95, open ? -0.3 : -0.16, 'lr'); const m = f.p((u0 + u1) / 2, 0), gate = Math.hypot(m[0] + 1319.3, m[2] - 81.4) < 2 || Math.hypot(m[0] + 1326.2, m[2] - 110.5) < 2; if (open) { if (gate) continue; const a = f.p(u0, 0, -0.4), c = f.p(u1, 0, -0.4); guard(g, hi, [a[0], a[2], c[0], c[2]], gallery); } else bars(g, f, q, 3, [3, 8.1], B.bronze, 0.1, 0.08); }
    g.use(B.joint); for (let i = 0; i <= n; i++) for (let v = 1.35; v < 10.6; v += 1.25) { const a = Math.max(0, i * b - b / 2 + w + 0.02), c = Math.min(f.len, i * b + b / 2 - w - 0.02); if (c > a) g.quad(f.p(a, v - 0.012, 0.005), f.p(c, v - 0.012, 0.005), f.p(c, v + 0.012, 0.005), f.p(a, v + 0.012, 0.005)); }
    if (open) for (let i = 1; i < n; i++) sconce(g, f, i * b, 3.6);
  }
  g.use(B.cream); sweep(g, SHELL, true, [[0, 11.75], [0.2, 11.85], [0.2, 13], [0, 13.1]]); sweep(g, SHELL, true, hi ? [[0, 21.75], [0.14, 21.85], [0.14, 22.2], [0, 22.3]] : [[0, 21.8], [0.14, 22.2]]); sweep(g, SHELL, true, hi ? [[0, 32.9], [0.16, 33], [0.2, 33.5], [0.55, 33.8], [0.6, 34.3], [0.12, 34.4], [0.12, 36.05], [-0.4, 36.05], [-0.4, 35]] : [[0, 33], [0.6, 34.1], [0.1, 36.05], [-0.4, 36.05]]);
  const south = Face.from(-1322.75, 152.99, -1287.8, 150.9); fit(g, hi, south, 'sans', 'SWEAT AND TONIC', 20.6, 30.4, 12.05, 0.72, INK.white, { d: 0.2, depth: 0.07 });
  // arcade and gallery on West Avenue and on the lane
  const ring = [-1325.5, 85.6, -1326.7, 147, -1322.6, 146, -1321.8, 85.5, -1286.8, 85.5, -1284.3, 85, -1287, 81.8, -1321.6, 81.7, -1324.4, 83]; g.use(M.wood); g.cap(ring, 4.7, false); g.cap(ring, 11.45, false); g.use(B.pave); g.cap(ring, gallery + 0.004); shopfront(g, hi, 'wellS1', 4.7, ['THE PIER', 'MADO', 'Le Creuset'], { frame: B.bronze }); shopfront(g, hi, 'wellW4', 4.7, [null, 'Tonic House', 'COTTI COFFEE', 'PALA', 'SWEAT AND TONIC'], { frame: B.bronze }); shopfront(g, hi, 'wellT8', 11.45, [], { frame: B.bronze }); shopfront(g, hi, 'wellT10', 11.45, [], { frame: B.bronze });
  shopfront(g, hi, 'wellF2', 4.75, ['Sweat and Tonic', null, 'PRINCE STREET PIZZA'], { frame: B.bronze }); if (hi) { downlights(g, [-1323.8, 88, -1324.6, 145], 4.69, 3); downlights(g, [-1320, 83.5, -1287, 83.6], 4.69, 3); }
  // the builder's name on top of the tower
  const t = Face.from(-1317.8, 147.1, -1294.5, 145.7); box(g, hi, t, 14.8, 140.4, 23.1, 144.6, -0.1, 0.35, INK.red, B.black, 0.12); fit(g, hi, t, 'black', 'TRIDEL', 15.5, 22.4, 141.6, 1.8, INK.white, { d: 0.34, depth: 0.06 });
}

// ---- 480 Front Street West ----------------------------------------------------------------------------------------------------------------------------------------
function umber(g: Geo, hi: boolean): void {
  const R = UMBER.length / 2; for (let i = 0; i < R; i++) {
    const j = (i + 1) % R, f = Face.from(UMBER[i * 2]!, UMBER[i * 2 + 1]!, UMBER[j * 2]!, UMBER[j * 2 + 1]!), west = f.nx < -0.6, n = Math.max(1, Math.round(f.len / 5.6)), b = f.len / n, w = b * 0.39, foot = west ? 13.8 : 0.1, holes: { q: V2[]; n: number; rows: number[] }[] = [];
    for (let k = 0; k < n; k++) { const u = (k + 0.5) * b; if (!west) holes.push({ q: rect(u - w, up, u + w, 5.05), n: 0, rows: [] }, { q: rect(u - w, 6.6, u + w, 10.7), n: 3, rows: [7.7] }); holes.push({ q: rect(u - w * 0.86, 12.3, u + w * 0.86, 25.7), n: 3, rows: [15.6, 16.7, 20.1, 21.2] }); }
    if (foot > 1) holes.forEach((h) => { h.q = h.q.map(([u, v]): V2 => [u, Math.max(v, 14.6)]); h.rows = h.rows.slice(1); }); g.use(B.umber); sheet(g, f, rect(0, foot, f.len, 29.2), holes.map((h) => h.q)); const k = f.back(-0.4); g.quad(k.p(0, 28.4), k.p(f.len, 28.4), k.p(f.len, 29.2), k.p(0, 29.2)); g.quad(f.p(0, 29.2), f.p(f.len, 29.2), f.p(f.len, 29.2, -0.4), f.p(0, 29.2, -0.4)); if (!hi) continue;
    for (const h of holes) { g.use(B.umber); reveal(g, f, h.q, 0, h.n ? -DEEP : -0.5); if (h.n) bars(g, f, h.q, h.n, h.rows, B.black, 0.1, 0.08); if (h.rows.length > 1) { g.use(B.black); const a = h.q[0]![0] + 0.08, c = h.q[1]![0] - 0.08; for (const [p, q] of [[15.6, 16.7], [20.1, 21.2]] as const) slab(g, f, a, p, c, q, -DEEP, -DEEP + 0.05, 'lr'); } }
    if (!west) { g.use(B.black); slab(g, f, 0, 5.5, f.len, 5.85, 0, 0.16, 'lr'); slab(g, f, 0, 11.3, f.len, 11.6, 0, 0.12, 'lr'); for (let k = 0; k <= n; k++) sconce(g, f, Math.min(f.len - 0.2, Math.max(0.2, k * b)), 3.5); }
  }
  shopfront(g, hi, 'wellW2', 5.2, [null, 'QUANTUM COFFEE', 'PROPELLER COFFEE']); shopfront(g, hi, 'wellF1', 5.2, []); const e = Face.from(-1351.8, 151, -1351, 104.5), s = Face.from(-1397.1, 158.95, -1357, 156.7);
  fit(g, hi, e, 'black', 'NATIONAL', 4.2, 14.4, 5.95, 0.95, INK.gold, { d: 0.16, depth: 0.12 }); fit(g, hi, e, 'light', 'ARCADIA EARTH', 29.7, 39.6, 10.85, 0.95, INK.white, { d: 0.06, depth: 0.1 }); fit(g, hi, s, 'black', 'NATIONAL', 27.4, 36, 5.95, 0.8, INK.gold, { d: 0.16, depth: 0.1 }); fit(g, hi, s, 'sans', 'KONRAD', 30, 38, 26.7, 1.3, INK.white, { d: 0.02, depth: 0.12 });
}
const paned = (ring: number[], y0: number, y1: number, seed: number, floorH: number, bayW: number, dark = false): BuildingRec => rec(ring, y0, y1, FacadeStyle.GlassCurtain, { name: 'The Well', use: 1, wall: [70, 62, 56], glass: dark ? [40, 46, 50] : [62, 72, 76], trim: [58, 52, 48], floorH, bayW, tier: y0 > 1 ? 1 : 0, seed, skin: PANES });
const WINDOWS = (): BuildingRec[] => [paned(ringOffset(SHELL, -DEEP - 0.02), 11.4, 35.2, 91, 4.5, 2.2), paned(ringOffset(CREAM_IN, -0.25), 0, 11.4, 92, 5.6, 2.2, true), paned(ringOffset(UMBER, -DEEP - 0.02), 5.3, 28.6, 93, 4.5, 2.4), paned(ringOffset(UMBER, -0.75), 0, 5.3, 94, 5.2, 2.4, true)];

// ---- brick bases ----------------------------------------------------------------------------------------------------------------------------------------------------
function bases(g: Geo, hi: boolean): void {
  shopfront(g, hi, 'wellW1', 5.2, [null, null, 'Indigo', 'La Plume'], { size: 0.62 }); shopfront(g, hi, 'wellW3', 5.2, [null, null, 'BMO'], { size: 0.6 });
  for (const [id, t] of [['wellR1', 'La Plume'], ['wellR2', 'THE DORSET'], ['wellR3', "L'AVENUE"], ['wellR4', "Mandy's"], ['wellR5', 'BRIDGETTE BAR'], ['wellR6', 'BAR LULU']] as const) { const f = shopfront(g, hi, id, 5, [t], { size: 0.5, ink: INK.gold }); g.use(B.black); slab(g, f, 0, 4.86, f.len, 4.98, 0.1, 1.5); if (hi) for (let u = 1.2; u < f.len; u += 3.4) sconce(g, f.sub(0, f.len, 0, 0.12), u, 2.5); }
}

// ---- office block ---------------------------------------------------------------------------------------------------------------------------------------------------
/** Letters on the lower edge of the glass, bars that rise beside them. */
function wellSign(g: Geo, hi: boolean, f: Face, u: number): void { g.use(B.black); slab(g, f, u - 7.6, 12.1, u + 14.6, 12.25, 0.1, 0.8); g.use(INK.white); [1.4, 2.6, 1.9, 3.6, 2.4, 4.4, 3].forEach((h, i) => slab(g, f, u - 7.2 + i, 12.25, u - 6.85 + i, 12.25 + h, 0.42, 0.6)); fit(g, hi, f, 'sans', 'THE WELL', u, u + 14.2, 12.3, 2.05, INK.white, { d: 0.4, depth: 0.22, track: 0.12 }); }
function block(g: Geo, hi: boolean): void {
  for (const r of [BLOCK_S, BLOCK_N]) { g.use(B.grey); g.extrude(ringOffset(r, -0.3), 0, soffit, { top: false, bottom: false }); g.cap(r, soffit - 0.12); }
  // Front Street: shops behind columns, two bands of ribs with a storey of glass between them, a field of ribs at the west end
  shopfront(g, hi, 'wellF3', 4.1, [null, 'Scotiabank'], { size: 0.5, ink: INK.red }); shopfront(g, hi, 'wellF4', 4.1, ['PLAYA BOWLS', 'AISLE 24', 'crumbl', null, 'adidas']); const front = facesOf(FRONT), inner = [-1270.4, 148.4, -1267.8, 148.9, -1243.1, 146.75, -1231.8, 146.1, -1160.5, 141.4], under = strip([...FRONT.slice(0, 6), -1159.6, 144.1], inner); g.use(B.soffit); g.cap(under, 3.95, false); g.cap(under, 9.88); g.cap(under, 5.62);
  front.forEach((f, i) => { const len = i === 2 ? f.len - 1.7 : f.len; ribs(g, hi, f, 0, len, 3.95, 5.6); ribs(g, hi, f, 0, len, 9.9, 12.1); const n = Math.max(1, Math.round(len / 8.6)); for (let k = 0; k < n; k++) { const p = f.p(((k + 0.5) / n) * len, 0, -0.75); post(g, hi, p[0], p[2], up, 9.9, 0.4); } }); ribs(g, hi, front[0]!, 0, front[0]!.len, 12.1, 22, 0.75, B.rust, 0.42, B.black); { const w = Face.from(-1271.4, 96, -1272.3, 149); ribs(g, hi, w, 0, w.len, 3.95, 12.1, 0.6); ribs(g, hi, w, w.len - 27, w.len, 12.1, 22, 0.75, B.rust, 0.42, B.black); }
  if (hi) downlights(g, pathOffset(inner, 0.9), 3.94, 3.2, 0.13); name(g, hi, front[0]!, 'sans', 'PointClickCare', 1.2, 35.3, 1.5, INK.white, { d: 0.1, depth: 0.14 }); wellSign(g, hi, front[2]!, 9); fit(g, hi, front[2]!, 'black', 'INTUIT', front[2]!.len - 11.5, front[2]!.len - 1.2, 24.2, 1.5, INK.blue, { d: 0.12, depth: 0.14 });
  for (const f of facesOf([-1168.8, 141.9, -1167.1, 141.7, -1166, 140.15, -1165.5, 138.5, -1166.1, 136.7, -1167.2, 135.6])) { g.use(hall('wellC1')); g.quad(f.p(0, up, 0.02), f.p(f.len, up, 0.02), f.p(f.len, 4.4, 0.02), f.p(0, 4.4, 0.02), [[0, 0], [f.len, 0], [f.len, 4.25], [0, 4.25]]); g.use(B.black); slab(g, f, 0, 4.4, f.len, 4.9, -0.1, 0.14); if (hi) slab(g, f, -0.05, up, 0.05, 4.4, 0, 0.1, 'tb'); }
  // corner and Spadina Avenue: high hall behind round columns, the north end in dark red ribs over a wide opening
  const s = Face.from(SPADINA[0]!, SPADINA[1]!, SPADINA[2]!, SPADINA[3]!); for (const u of [0.9, 10.4, 19.6, 28.6, 37.4, 46.2, 55, 63.8]) { const p = s.p(u, 0, -0.85); post(g, hi, p[0], p[2], up, soffit, 0.52); } { const p = front[2]!.p(front[2]!.len - 9.5, 0, -1.2); post(g, hi, p[0], p[2], up, soffit, 0.52); } wellSign(g, hi, s, 9);
  for (const f of facesOf([-1165.5, 117.12, -1163.6, 117.85, -1161, 117.85, -1159.6, 116.55])) { g.use(hall('wellC2')); g.quad(f.p(0, up, 0.03), f.p(f.len, up, 0.03), f.p(f.len, 9.4, 0.03), f.p(0, 9.4, 0.03), [[0, 0], [f.len, 0], [f.len, 9.25], [0, 9.25]]); g.use(B.silver); slab(g, f, 0, 9.4, f.len, soffit, -0.1, 0.1); if (hi) { for (const u of [0, f.len / 2]) slab(g, f, u - 0.05, up, u + 0.05, 9.4, 0.03, 0.2, 'tb'); for (const v of [3.2, 6.3]) slab(g, f, 0, v - 0.05, f.len, v + 0.05, 0.03, 0.15, 'lr'); } }
  shopfront(g, hi, 'wellP1', soffit, [], { frame: B.silver }); { const f = Face.from(-1159.62, 116.4, -1159.18, 78); g.use(B.silver); for (const v of [3.2, 6.3, 9.4]) slab(g, f, 0, v - 0.06, f.len, v + 0.06, 0.02, 0.16, 'lr'); if (hi) for (let u = 0; u <= f.len; u += 2.4) slab(g, f, u, up, u + 0.08, 9.4, 0.02, 0.24, 'tb'); fit(g, hi, f, 'sans', '8 SPADINA', 18.1, 27.7, 10.2, 0.8, B.black, { d: 0.14, depth: 0.08 }); }
  shopfront(g, hi, 'wellP2', 5.7, []); ribs(g, hi, s, 66.2, s.len, 5.6, 21.5, 0.5, B.crimson, 0.4, B.black); { const n = Face.from(-1157, 62.9, -1192.9, 62.4); g.use(B.brick); slab(g, n, 0, 0.1, n.len, 21.5, -0.1, 0.02); }
  g.use(B.silver); sweep(g, pathOffset([...FRONT, ...SPADINA.slice(2)], 0.03), false, [[0, 12.1], [0.14, 12.1], [0.14, 12.35], [0, 12.35]]);
  // slabs: silver posts and beams, crossed bracing on both narrow ends, a line at every second crossing on the long fronts
  for (const { x0, x1, z0, z1, y0, y1, n } of SLABS) {
    const h = (y1 - y0) / n; for (const f of [Face.from(x0, z1, x1, z1), Face.from(x1, z0, x0, z0)]) {
      g.use(B.silver); for (const u of [0, f.len - 0.95]) slab(g, f, u, y0 - 0.4, u + 0.95, y1 + 1.6, -0.3, 0.75); for (let i = 0; i <= n; i++) slab(g, f, 0.95, y0 + i * h - 0.42, f.len - 0.95, y0 + i * h + 0.42, 0, 0.6, 'lr');
      for (let i = 0; i < n; i++) for (const e of [0, 1]) { const a = f.p(e ? 0.95 : f.len - 0.95, y0 + i * h + 0.3, 0.3 + e * 0.02), b = f.p(e ? f.len - 0.95 : 0.95, y0 + (i + 1) * h - 0.3, 0.3 + e * 0.02); if (hi) beam(g, a, b, 0.42, 0.3, [f.nx, 0, f.nz], false); else { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), ox = (-dy / l) * 0.21, oy = (dx / l) * 0.21, q = (p: V3, m: number): V3 => [p[0] + ox * m, p[1] + oy * m, p[2]]; const c = [q(a, -1), q(b, -1), q(b, 1), q(a, 1)] as const; g.quad2(...c); } }
    }
    for (const f of [Face.from(x0, z0, x0, z1), Face.from(x1, z1, x1, z0)]) { g.use(B.silver); for (let i = 0; i <= n; i++) slab(g, f, 0, y0 + i * h - 0.2, f.len, y0 + i * h + 0.2, 0, 0.16, hi ? 'lr' : 'lrtb'); }
    g.use(B.soffit); g.cap([x0, z0, x0, z1, x1, z1, x1, z0], y0 - 0.05, false);
  }
}
const STRIP_GLASS = (): BuildingRec[] => [rec(strip(pathOffset([...FRONT.slice(0, 6), -1159.6, 144.1], -1.15), [-1270, 147, -1243, 145.4, -1231.6, 144.8, -1168, 140.8]), 5.6, 9.9, FacadeStyle.GlassCurtain, { name: 'The Well', wall: [90, 94, 96], glass: [66, 80, 86], trim: [70, 72, 74], floorH: 4.3, bayW: 2.1, tier: 1, seed: 95, skin: PANES })];

// ---- three models ---------------------------------------------------------------------------------------------------------------------------------------------------
const lamp = (x: number, y: number, z: number, intensity: number, range: number, dir: V3 = [0, -1, 0], color: V3 = [1, 0.86, 0.66]): PropLight => ({ pos: [x, y, z], color, intensity, range, dir, cone: 1.35 });
const model = (ox: number, oz: number, draw: (g: Geo, hi: boolean) => void, lights: PropLight[]) => { const hi = new Geo(), lo = new Geo(); draw(hi, true); draw(lo, false); return { geo: settle(hi, ox, oz), far: settle(lo, ox, oz), lights: lights.map((l): PropLight => ({ ...l, pos: [l.pos[0] - ox, l.pos[1], l.pos[2] - oz] })) }; };
const wellOffice: LandmarkDef = {
  id: 'the-well', name: 'The Well, 8 Spadina Avenue', blurb: 'Three slabs of glass with crossed bracing over the corner of Front Street and Spadina Avenue, on a block in rust-red ribs; between its columns the lane of The Well begins.', x: -1200, z: 110, yaw: 0, clear: CLEAR, view: lookFrom(-1128, 172, -1185, 110),
  build: () => ({ ...model(-1200, 110, block, [lamp(-1255, 3.7, 149, 24, 12), lamp(-1228, 3.7, 147.6, 24, 12), lamp(-1200, 3.7, 145.6, 24, 12), lamp(-1172, 3.7, 143.6, 24, 12), lamp(-1157.2, 10, 98, 40, 16, [-0.6, -0.7, 0])]), buildings: [...OFFICE_BODIES(), ...STRIP_GLASS()], solid: [BLOCK_S, BLOCK_N], loose: [...facesOf(FRONT).flatMap((f, i): [number, number, number][] => { const len = i === 2 ? f.len - 1.7 : f.len, n = Math.max(1, Math.round(len / 8.6)); return Array.from({ length: n }, (_, k) => { const p = f.p(((k + 0.5) / n) * len, 0, -0.75); return [p[0], p[2], 0.45]; }); }), ...[0.9, 10.4, 19.6, 28.6, 37.4, 46.2, 55, 63.8].map((u): [number, number, number] => { const p = Face.from(SPADINA[0]!, SPADINA[1]!, SPADINA[2]!, SPADINA[3]!).p(u, 0, -0.85); return [p[0], p[2], 0.55]; })] }),
};
const wellLane: LandmarkDef = {
  id: 'the-well-lane', digs: true, name: 'The Well', blurb: 'A lane of shops on three levels under a white lattice of steel and glass, from Spadina Avenue to West Avenue.', x: -1270, z: 85, yaw: 0, clear: [], bare: [PIT_W, PIT_E], view: lookFrom(-1346.5, 88, -1290, 75),
  build: () => ({ ...model(-1270, 85, lane, laneLights()), buildings: LANE_BODIES(), solid: LANE_SOLID(), loose: LANE_LOOSE(), pits: [PIT_W, PIT_E] }),
};
const wellWest: LandmarkDef = {
  id: 'the-well-west', name: 'The Well, Front Street West', blurb: 'The house of cream terracotta with three rows of arches, its neighbour of dark brick, and the brick bases on Wellington Street West.', x: -1330, z: 110, yaw: 0, clear: [], view: lookFrom(-1300, 182, -1312, 150),
  build: () => ({ ...model(-1330, 110, (g, hi) => { cream(g, hi); umber(g, hi); bases(g, hi); }, [lamp(-1305, 4.4, 152.6, 22, 11), lamp(-1378, 5.2, 159, 22, 12), lamp(-1349.4, 5.2, 142, 22, 12), lamp(-1349.4, 5.2, 118, 20, 12), lamp(-1348.6, 5, 56, 20, 12), lamp(-1324.4, 4.5, 100, 20, 10), lamp(-1324.6, 4.5, 126, 20, 10), lamp(-1304, 9.5, 155.5, 40, 26, [0, 0.9, -0.42]), lamp(-1328.4, 1, 96, 20, 16, [0.4, 0.9, 0])]), buildings: [...WEST_BODIES(), ...WINDOWS()], solid: [CREAM_IN, SKIN, UMBER, UMBER_WEST, BASE_455, BASE_437, BASE_425], loose: facesOf([...SHELL, SHELL[0]!, SHELL[1]!]).filter((f) => f.len > 0.5 && (f.nx < -0.4 || f.nz < -0.4)).flatMap((f) => { const n = Math.max(1, Math.round(f.len / 4.45)); return Array.from({ length: n }, (_, i): [number, number, number] => { const p = f.p((i * f.len) / n, 0, -0.45); return [p[0], p[2], 0.62]; }); }) }),
};
export const THE_WELL: LandmarkDef[] = [wellOffice, wellLane, wellWest];
