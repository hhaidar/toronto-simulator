/**
 * Petrol stations: roof over the pumps with its coloured edge and lamps, kerbed islands with pumps, hoses and posts, price sign, concrete floor, lowered kerbs,
 * and the skin of the shop, whose windows and room are those of the city (grounds.ts). One model for all; what differs comes from stations-plan.ts.
 * Colours of the companies, names in plain type, no emblems. Own frame: middle of the roof at the origin, x and z as in the plan.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { M } from '../../core/materials.ts';
import { ccw, clean, D2R, Face, lerp, lookFrom, rect, ringOffset, sheet, slab, sweep } from './kit.ts';
import { Drum, letters, Plane } from './letters.ts';
import { bandEdge, bin as bin2, capEdge, isleRows, postSign } from './stations-isles.ts';
import { BLACK, BLUE, BRICK, DARK, FACE, figures, fit, FLOOR, FLUID, G0, G1, G2, GLOSS, GRAVEL, GREY, ICE, INK, JOINT, KERB, LAMP, LCD, LED, LID, LINE, LOOK, MESH, MULCH, NEON, ORANGE, outline, paint, PICKET, PLANK, RED, ROOF, SEAM, side, smooth, SOFFIT, SPLIT, STONE, STUCCO, WHITE, YELLOW } from './stations-kit.ts';
import { sevenShop } from './stations-shops.ts';
import { ownRing, rimOf, STATIONS, toOwn, toWorld, type Brand, type Isle, type Station } from './stations-plan.ts';
import type { LandmarkDef, PropLight } from './types.ts';
import { inRing } from '../../world/rings.ts';

// ---- the roof ------------------------------------------------------------------------------------------------------------------------------------------------

/** Edge as a half-round red tube with a line of light along its foot. */
function tubeEdge(g: Geo, hi: boolean, ring: number[], y0: number, y1: number, deep: number, line: boolean): number[] {
  const inn = ringOffset(ring, -deep), n = hi ? 10 : 3, m = (y0 + y1) / 2, h = (y1 - y0) / 2, at = (a: number, o = 0): V2 => [(deep + o) * Math.cos(a), m + (h + o) * Math.sin(a)];
  smooth(g, (q) => { q.use(RED); sweep(q, inn, true, Array.from({ length: n + 1 }, (_, i) => at(-Math.PI / 2 + (Math.PI * i) / n))); });
  g.use(WHITE); sweep(g, inn, true, [[0, y1], [-0.3, y1], [-0.3, y1 - 0.3]]);
  if (line && hi) { g.use(NEON); sweep(g, inn, true, [at(-0.98, 0.012), at(-0.82, 0.012)]); }
  // joints between the pieces it is made of
  if (hi) { g.use(SPLIT); for (const f of Face.ring(inn)) { const k = Math.round(f.len / 3.2); for (let i = 1; i < k; i++) for (let j = 0, u = (f.len * i) / k; j < n; j++) { const p = at(-Math.PI / 2 + (Math.PI * j) / n, 0.004), q = at(-Math.PI / 2 + (Math.PI * (j + 1)) / n, 0.004); g.quad(f.p(u - 0.008, p[1], p[0]), f.p(u + 0.008, p[1], p[0]), f.p(u + 0.008, q[1], q[0]), f.p(u - 0.008, q[1], q[0])); } } }
  return inn;
}
/** Edge as a white box with a sunk band of colour and a round bar over its foot. */
function boxEdge(g: Geo, hi: boolean, ring: number[], y0: number, y1: number, look: (typeof LOOK)[Brand]): number[] {
  const inn = ringOffset(ring, -0.1), top = y1 - (y1 - y0) * 0.33; g.use(look.edge); g.extrude(inn, y0 + 0.05, top + 0.02, { top: false });
  g.use(GLOSS); sweep(g, ring, true, [[-0.1, top], [0, top], [0, y1], [-0.35, y1], [-0.35, y1 - 0.3]]); sweep(g, ring, true, [[-0.35, y0], [0, y0], [0, y0 + 0.09], [-0.1, y0 + 0.09]]);
  for (const f of Face.ring(ring)) { g.use(GLOSS); for (const [a, b] of [[0, 0.5], [f.len - 0.5, f.len]] as const) slab(g, f, a, y0 + 0.09, b, top, -0.1, 0, 'tb'); g.use(look.bar); const v = y0 + 0.31; if (hi) g.cylinder(f.p(0.6, v, -0.02), f.p(f.len - 0.6, v, -0.02), 0.115, 0.115, 12); else slab(g, f, 0.6, v - 0.1, f.len - 0.6, v + 0.1, -0.1, 0.08, 'tb'); }
  return ringOffset(ring, -0.35);
}
/** White boards under the roof with the lamps let into them. */
function ceiling(g: Geo, hi: boolean, ring: number[], y: number, nx: number, nz: number, round: boolean): V3[] {
  g.use(SOFFIT); g.cap(ring, y, false); const xs = ring.filter((_, i) => !(i & 1)), zs = ring.filter((_, i) => i & 1), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), at: V3[] = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) at.push([lerp(x0, x1, (i + 0.5) / nx), y, lerp(z0, z1, (j + 0.5) / nz)]); if (!hi) return at;
  g.use(SEAM); const n = Math.floor((z1 - z0) / 0.42), inside = (z: number): [number, number] => { let a = 1e9, b = -1e9; for (let i = 0, m = ring.length / 2; i < m; i++) { const j = (i + 1) % m, za = ring[i * 2 + 1]!, zb = ring[j * 2 + 1]!; if ((za - z) * (zb - z) > 0 || za === zb) continue; const x = lerp(ring[i * 2]!, ring[j * 2]!, (z - za) / (zb - za)); a = Math.min(a, x); b = Math.max(b, x); } return [a, b]; };
  for (let k = 1; k < n; k++) { const z = lerp(z0, z1, k / n), [a, b] = inside(z); if (b > a) g.quad([a + 0.02, y - 0.004, z - 0.007], [b - 0.02, y - 0.004, z - 0.007], [b - 0.02, y - 0.004, z + 0.007], [a + 0.02, y - 0.004, z + 0.007]); }
  for (const [x, , z] of at) { if (round) { g.use(M.chrome).cylinder([x, y - 0.018, z], [x, y, z], 0.215, 0.235, 16, 'bottom'); g.use(LAMP).disc([x, y - 0.023, z], [0, -1, 0], 0.17, 16); } else { g.use(GREY).box(x, y - 0.012, z, 0.46, 0.024, 0.46, 'Y'); g.use(LAMP).quad([x - 0.18, y - 0.029, z - 0.18], [x + 0.18, y - 0.029, z - 0.18], [x + 0.18, y - 0.029, z + 0.18], [x - 0.18, y - 0.029, z + 0.18]); } }
  return at;
}

function roof(g: Geo, hi: boolean, s: Station): V3[] {
  if (s.isles) { const inn = (s.tubes ? capEdge : bandEdge)(g, hi, s), thin = s.hx < 1.5; g.use(ROOF); g.cap(s.tubes ? ringOffset(inn, -0.2) : inn, s.top - 0.27); return ceiling(g, hi, inn, s.under, thin ? 1 : Math.round(s.hx / 1.9), Math.max(2, Math.round(s.hz / 1.9)), !!s.tubes); }
  const look = LOOK[s.brand], tube = s.brand === 'petro', ring = outline(-s.hx, -s.hz, s.hx, s.hz, s.r, hi ? 8 : 3), inn = tube ? tubeEdge(g, hi, ring, s.under, s.top, 0.46, true) : boxEdge(g, hi, ring, s.under, s.top, look); g.use(ROOF); g.cap(ringOffset(inn, tube ? -0.3 : 0), s.top - 0.28);
  const spots = ceiling(g, hi, inn, s.under, Math.max(2, Math.round(s.hx / 1.9)), Math.max(2, Math.round(s.hz / 1.9)), tube);
  if (s.link) { const [x0, z0, x1, z1, y] = s.link, low = outline(x0, z0, x1, z1, 0, 0), e = tubeEdge(g, hi, low, y, y + 0.62, 0.26, true); g.use(ROOF); g.cap(e, y + 0.6); ceiling(g, hi, e, y, 2, 2, true); }
  // boards with the name
  for (const [k, at] of s.boards) {
    const f = side(0, 0, s.hx, s.hz, k), u = f.len / 2 + at;
    if (tube) { const w = 2.7, y0 = s.under + 0.1, y1 = s.top + 0.36; g.use(GLOSS); slab(g, f, u - w / 2, y0, u + w / 2, y1, -0.5, 0.09); if (hi) { g.use(FACE); sheet(g, f, rect(u - w / 2 + 0.05, y0 + 0.05, u + w / 2 - 0.05, y1 - 0.05), [], 0.095); fit(g, f, look.cut, look.name, u, (y0 + y1) / 2 - 0.15, w - 0.35, 0.36, look.ink, 0.1); } }
    else { const w = 1.25, y0 = s.under - 0.06, y1 = s.top + 0.42; g.use(GLOSS); slab(g, f, u - w / 2, y0, u + w / 2, y1, -0.35, 0.12); g.use(look.edge === YELLOW ? YELLOW : FACE); sheet(g, f, rect(u - 0.5, y0 + 0.4, u + 0.5, y1 - 0.36), [], 0.125); if (hi) fit(g, f, look.cut, look.name, u, (y0 + y1) / 2 - 0.1, 0.84, 0.32, look.ink, 0.131); }
  }
  if (hi && !tube) { const f = side(0, 0, s.hx, s.hz, 1), u = f.len * 0.3; g.use(FACE); slab(g, f, u - 0.62, s.under - 0.2, u + 0.62, s.under + 0.04, 0.005, 0.03); fit(g, f, 'sans', `Clearance ${s.under.toFixed(2)} m`, u, s.under - 0.13, 1.1, 0.12, RED, 0.034); }
  return spots;
}

// ---- islands and pumps -----------------------------------------------------------------------------------------------------------------------------------------

/** One side of a pump on a face about a metre wide: two displays, card reader, four grades, two nozzles with their hoses. `up` lifts everything below the display. */
function front(g: Geo, hi: boolean, f: Face, look: (typeof LOOK)[Brand], up: number, back: number): void {
  const w = f.len; g.use(back); sheet(g, f, rect(0, 0, w, 1.72)); if (!hi) return; const c = w / 2, U = (u: number): number => c + (u - 0.5) * Math.min(1, w);
  g.use(DARK); slab(g, f, U(0.05), 1.24, U(0.62), 1.67, 0, 0.045); g.use(LCD); for (const [v, t] of [[1.48, '45.10'], [1.29, '28.382']] as const) { g.use(LCD); sheet(g, f, rect(U(0.1), v, U(0.57), v + 0.15), [], 0.05); figures(g, f, t, U(0.2), v + 0.025, 0.1, INK, 0.054); }
  g.use(look.low); slab(g, f, U(0.66), 1.24, U(0.95), 1.67, 0, 0.03); letters(g, f, 'sans', 'SELF', U(0.805), 1.5, 0.062, { center: true, face: FACE, d: 0.034, tol: 0.03 });
  const b = 0.96 + up * 0.55; g.use(back === BLACK ? RED : DARK); slab(g, f, U(0.05), b, U(0.95), b + 0.2, 0, 0.035); ['87', '89', '91', '94'].forEach((t, i) => { const u = U(0.155 + i * 0.12); g.use(i === 3 ? look.low : FACE); sheet(g, f, rect(u - 0.048, b + 0.045, u + 0.048, b + 0.155), [], 0.04); letters(g, f, 'sans', t, u, b + 0.075, 0.05, { center: true, face: INK, d: 0.044, tol: 0.03 }); });
  g.use(GREY); slab(g, f, U(0.68), b + 0.02, U(0.92), b + 0.18, 0.03, 0.07); g.use(INK); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) sheet(g, f, rect(U(0.79) + i * 0.038, b + 0.04 + j * 0.042, U(0.79) + i * 0.038 + 0.028, b + 0.07 + j * 0.042), [], 0.074); sheet(g, f, rect(U(0.7), b + 0.09, U(0.77), b + 0.105), [], 0.074);
  for (const [k, u0] of [[0, 0.2], [1, 0.47]] as const) { // nozzle in its boot, hose from the top of the pump down and back up
    const u = U(u0), v = 0.38 + up, P = (a: number, y: number, d: number): V3 => f.p(u + a, y, d); g.use(DARK); slab(g, f, u - 0.085, v - 0.06, u + 0.085, v + 0.42, 0, 0.05); g.use(k ? look.low : BLACK); slab(g, f, u - 0.036, v + 0.14, u + 0.036, v + 0.34, 0.06, 0.14); g.use(M.steel); g.cylinder(P(0, v + 0.3, 0.1), P(0, v + 0.4, 0.045), 0.012, 0.012, 6);
    g.use(BLACK); g.tube([P(0, v + 0.18, 0.12), P(0, v + 0.04, 0.15), P(0, v - 0.05, 0.17)], 0.02, 6); g.tube([P(0.03, v + 0.3, 0.14), P(0.03, v + 0.22, 0.185), P(0.03, v + 0.08, 0.17)], 0.007, 4, false);
    const end = k ? 1 : -1, x = end * 0.16 + (k ? w * 0.18 : -0.02); g.use(M.rubber); g.tube([P(0, v - 0.04, 0.17), P(0.02, v - 0.2 - up * 0.4, 0.19), P(x * 0.35, 0.02 - k * 0.04, 0.2), P(x * 0.8, 0.02, 0.21), P(x, 0.26, 0.2), P(x * 1.04, 0.8, 0.13), P(x, 1.22, 0.06)], 0.0135, 6, false);
  }
}
const disc = (g: Geo, x: number, y: number, z: number, no: number): void => { g.use(WHITE).cylinder([x, y, z - 0.02], [x, y, z + 0.02], 0.17, 0.17, 18); for (const e of [-1, 1] as const) letters(g, new Plane([x, y, z + e * 0.02], [e, 0, 0], [0, 1, 0]), 'sans', String(no), 0, -0.1, 0.2, { center: true, face: INK, d: 0.004, tol: 0.02 }); };

/** White column under a red head, with a pump let into either side. */
function columnPump(g: Geo, hi: boolean, s: Station, x: number, z: number, no: number): void {
  const a = 0.47, b = 1.06, k = b - a, n = hi ? 8 : 2, top = Math.min(3.3, s.under - 0.75), look = LOOK[s.brand], y0 = G2 - 0.01;
  const shaft = (r: number, q: number, lo: number, up: number, mat: number, cut: boolean): void => {
    smooth(g, (o) => { o.use(mat); for (const e of [1, -1]) { const p: number[] = []; for (let i = 0; i <= n; i++) { const t = (e > 0 ? 180 : 0) - (180 * i) / n; p.push(x + Math.cos(t * D2R) * r, z + e * q + Math.sin(t * D2R) * r); } sweep(o, p, false, [[0, lo], [0, up]], 0, false); } });
    for (const e of [0, 2] as const) { const f = side(x, z, r, q, e); g.use(mat); if (!cut) { sheet(g, f, rect(0, lo, f.len, up)); continue; } const u0 = f.len / 2 - 0.5, u1 = u0 + 1, v0 = G2 + 0.1, v1 = v0 + 1.72, hole = rect(u0, v0, u1, v1); sheet(g, f, rect(0, lo, f.len, up), [hole]); g.use(WHITE); for (const [p, t] of [[hole[1]!, hole[0]!], [hole[2]!, hole[1]!], [hole[3]!, hole[2]!], [hole[0]!, hole[3]!]] as const) g.quad(f.p(p[0], p[1], 0), f.p(t[0], t[1], 0), f.p(t[0], t[1], -0.12), f.p(p[0], p[1], -0.12)); front(g, hi, new Face(f.p(u0, v0, -0.12), f.ux, f.uz, 1), look, 0, BLACK); }
  };
  shaft(a, k, y0, top, GLOSS, true); shaft(a - 0.07, k, top, s.under + 0.01, RED, false); g.use(GLOSS); const lid: number[] = []; for (const e of [-1, 1]) for (let i = 0; i <= n; i++) { const t = (e < 0 ? 0 : 180) - (180 * i) / n; lid.push(x + Math.cos(t * D2R) * a, z + e * k + Math.sin(t * D2R) * a); } g.cap(ccw(lid), top); if (!hi) return;
  for (const e of [0, 2] as const) { const f = side(x, z, a, k, e); fit(g, f, look.cut, look.name, f.len / 2, top - 0.3, 0.98, 0.17, look.ink, 0.005); disc(g, x + (e ? 1 : -1) * (a + 0.16), 2.42, z + (e ? -1 : 1) * 0.5, no + (e ? 1 : 0)); }
  const d = new Drum(x, z + k, 0, a, Math.PI / 2); letters(g, d, 'sans', 'Self', 0, 2.2, 0.17, { center: true, face: INK, d: 0.004, tol: 0.02 }); const e2 = new Drum(x, z - k, 0, a, -Math.PI / 2); letters(g, e2, 'sans', 'Self', 0, 2.2, 0.17, { center: true, face: INK, d: 0.004, tol: 0.02 });
}
/** Free-standing pump: white housing between two towers that carry the hoses, coloured foot, number and brand of fuel over it. */
function boxPump(g: Geo, hi: boolean, s: Station, x: number, z: number, no: number): void {
  const look = LOOK[s.brand], y = G2; if (!hi) { g.use(WHITE).box(x, y + 0.95, z, 0.52, 1.9, 1.2, 'y'); g.use(look.low).box(x, y + 2.02, z, 0.62, 0.36, 1.4); return; }
  g.use(DARK).box(x, y + 0.05, z, 0.6, 0.1, 1.24, 'y'); g.use(WHITE).box(x, y + 0.99, z, 0.46, 1.78, 0.98, 'yzZ'); for (const e of [-1, 1]) { g.use(GLOSS).bevelBox(x, y + 1.17, z + e * 0.57, 0.5, 2.16, 0.17, 0.045); g.use(BLACK); for (const q of [-1, 1]) g.box(x + q * 0.24, y + 2.1, z + e * 0.57, 0.1, 0.09, 0.08); }
  for (const e of [0, 2] as const) {
    const f = side(x, z, 0.235, 0.485, e, y + 0.1); front(g, true, f, look, 0.3, WHITE); g.use(look.low); slab(g, f, 0.03, 0.04, f.len - 0.03, 0.3, 0, 0.012);
    const h = side(x, z, 0.33, 0.72, e, y + 1.96), m = h.len * (e ? 0.62 : 0.38); g.use(e ? look.fuel[1] : look.low); sheet(g, h, rect(0, 0, m, 0.36)); g.use(e ? look.low : look.fuel[1]); sheet(g, h, rect(m, 0, h.len, 0.36)); const num = e ? (m + h.len) / 2 : m / 2, word = e ? m / 2 : (m + h.len) / 2;
    letters(g, h, 'sans', String(no + (e ? 1 : 0)), num, 0.08, 0.2, { center: true, face: look.low === YELLOW ? INK : FACE, d: 0.005, tol: 0.02 }); fit(g, h, 'sans', look.fuel[0], word, 0.13, 0.66, 0.12, look.fuel[2], 0.005);
  }
  g.use(WHITE).box(x, y + 2.14, z, 0.658, 0.36, 1.438, 'xX');
}
/** Steel post in the middle of a row, with the numbers of its pumps, an extinguisher and a sign on it. */
function post(g: Geo, hi: boolean, s: Station, x: number, z: number, no: number[]): void {
  g.use(GREY).box(x, (G2 + s.under) / 2, z, 0.34, s.under - G2, 0.34, 'yY'); if (!hi) return; g.use(DARK); for (const e of [-1, 1]) g.box(x, (G2 + s.under) / 2, z + e * 0.172, 0.1, s.under - G2, 0.006, 'yYx'); g.use(GREY).box(x, s.under - 0.09, z, 0.7, 0.16, 0.6).box(x, G2 + 0.02, z, 0.5, 0.05, 0.5, 'y');
  const plate = LOOK[s.brand].low; no.forEach((n, i) => { for (const e of [1, 3] as const) { const f = side(x, z, 0.36, 0.2, e), u = (e === 1 ? i % 2 : 1 - (i % 2)) * 0.37 + 0.175, v = 2.86 - Math.floor(i / 2) * 0.33; g.use(plate); slab(g, f, u - 0.16, v, u + 0.16, v + 0.3, -0.02, 0.012); letters(g, f, 'sans', String(n), u, v + 0.055, 0.19, { center: true, face: plate === YELLOW ? INK : FACE, d: 0.016, tol: 0.02 }); } });
  const f = side(x, z, 0.17, 0.17, 1); g.use(FACE); slab(g, f, 0.05, 1.55, 0.29, 1.9, 0, 0.012); g.use(RED); sheet(g, f, rect(0.07, 1.78, 0.27, 1.88), [], 0.015); g.use(INK); for (let i = 0; i < 4; i++) sheet(g, f, rect(0.08, 1.73 - i * 0.04, 0.26 - (i % 2) * 0.04, 1.743 - i * 0.04), [], 0.015);
  g.use(RED).cylinder(f.p(0.17, 0.75, 0.1), f.p(0.17, 1.2, 0.1), 0.075, 0.075, 12).ellipsoid(f.p(0.17, 1.2, 0.1), [0.075, 0.05, 0.075], 12, 5); g.use(BLACK); g.box(...f.p(0.17, 1.29, 0.1), 0.05, 0.1, 0.05); g.tube([f.p(0.17, 1.28, 0.12), f.p(0.27, 1.18, 0.14), f.p(0.26, 0.86, 0.14)], 0.011, 5, false);
}
const bin = (g: Geo, x: number, y: number, z: number): void => { g.use(DARK).bevelBox(x, y + 0.42, z, 0.44, 0.84, 0.44, 0.03).bevelBox(x, y + 0.92, z, 0.5, 0.18, 0.5, 0.05); g.use(BLACK).box(x, y + 0.79, z, 0.46, 0.08, 0.3); };
const pail = (g: Geo, x: number, y: number, z: number): void => { g.use(ICE).cylinder([x, y, z], [x, y + 0.26, z], 0.12, 0.15, 12, 'bottom').disc([x, y + 0.2, z], [0, 1, 0], 0.14, 12); g.use(M.galvanised).cylinder([x + 0.05, y + 0.1, z], [x - 0.16, y + 0.72, z + 0.05], 0.011, 0.011, 5); };

/** The rows cut into kerbed islands: x, first and last z, the pumps on each. */
export function islands(s: Station): { x: number; z0: number; z1: number; pumps: { z: number; no: number }[] }[] {
  const out: ReturnType<typeof islands> = [], reach = s.brand === 'petro' ? 1.95 : 1.55; let no = 1;
  for (const x of s.rows) { let now: (typeof out)[number] | null = null; for (const z of [...s.pumps].sort((a, b) => b - a)) { const p = { z, no }; no += 2; if (now && now.pumps.at(-1)!.z - z < 7.4) { now.pumps.push(p); now.z0 = z - reach; } else out.push((now = { x, z0: z - reach, z1: z + reach, pumps: [p] })); } }
  return out;
}
/** Islands told in the plan, with the numbers of the pumps: they count on from one island to the next. */
const isles = (s: Station): (Isle & { nos: number[] })[] => { let no = -1; return (s.isles ?? []).map((q) => ({ ...q, nos: q.pumps.map(() => (no += 2)) })); };
function rows(g: Geo, hi: boolean, s: Station): void {
  if (s.isles) { isleRows(g, hi, s, isles(s)); return; }
  const look = LOOK[s.brand], tube = s.brand === 'petro';
  for (const { x, z0, z1, pumps } of islands(s)) {
    const w = tube ? 0.76 : 0.64, ring = outline(x - w, z0, x + w, z1, 0.55, hi ? 6 : 2); g.use(KERB); if (hi) { sweep(g, ring, true, [[0, G0], [0, G2 - 0.03], [-0.03, G2]]); g.cap(ringOffset(ring, -0.03), G2); } else g.extrude(ring, G0, G2);
    for (const p of pumps) (tube ? columnPump : boxPump)(g, hi, s, x, p.z, p.no); const mid = (z0 + z1) / 2, pair = pumps.length > 1; if (!tube) post(g, hi, s, x, pair ? mid : z0 + 0.35, pumps.flatMap((p) => [p.no + 1, p.no])); if (!hi) continue;
    if (tube) { if (pair) { bin(g, x, G2, mid + 0.35); pail(g, x + 0.1, G2, mid - 0.3); } else { bin(g, x, G2, z0 + 0.42); pail(g, x, G2, z1 - 0.62); } } else { bin(g, x, G2, mid + (pair ? 0.62 : 0.3)); pail(g, x, G2, mid - (pair ? 0.5 : 0.2)); }
    for (const [z, e] of [[z0, 1], [z1, -1]] as const) for (const q of [-1, 1]) { const X = x + q * (w - 0.16), Z = z + e * 0.3; g.use(look.guard).cylinder([X, G2 - 0.02, Z], [X, G2 + 0.92, Z], 0.062, 0.062, 12, false).ellipsoid([X, G2 + 0.92, Z], [0.062, 0.04, 0.062], 12, 5); g.use(FACE).cylinder([X, G2 + 0.68, Z], [X, G2 + 0.78, Z], 0.064, 0.064, 12, false); }
  }
}

// ---- price sign, shop, yard --------------------------------------------------------------------------------------------------------------------------------------

function priceSign(g: Geo, hi: boolean, s: Station): void {
  if (s.panels) { const [X, Z, yaw] = s.sign, [x, z] = toOwn(s, X, Z); g.append(postSign(hi, s), m4.trs([x, 0, z], yaw - s.yaw)); return; }
  const [X, Z, yaw, H] = s.sign, look = LOOK[s.brand], q = new Geo(), [x, z] = toOwn(s, X, Z), tube = s.brand === 'petro', hw = tube ? 1.12 : 1.02, t = tube ? 0.2 : 0.32;
  if (tube) for (const e of [-1, 1]) { q.use(GLOSS); if (hi) q.cylinder([e * (hw - 0.16), G0, 0], [e * (hw - 0.16), H - 1.25, 0], 0.17, 0.17, 18, 'top'); else q.box(e * (hw - 0.16), (G0 + H - 1.25) / 2, 0, 0.32, H - 1.4, 0.32, 'y'); q.use(KERB).box(e * (hw - 0.16), G0 + 0.06, 0, 0.62, 0.14, 0.62, 'y'); }
  else { for (const e of [-1, 1]) { q.use(GREY).box(e * 0.72, 0.6, 0, 0.16, 0.95, 0.2, 'yY'); q.use(KERB).box(e * 0.72, G0 + 0.1, 0, 0.66, 0.24, 0.6, 'y'); } }
  // housing: with a round top where the posts are hidden behind it
  const foot = tube ? H - 3.95 : 0.95, wide = tube ? hw - 0.34 : hw; q.use(GLOSS);
  if (tube) { q.box(0, (foot + H - 1.25) / 2, 0, wide * 2 + 0.06, H - 1.25 - foot, t * 1.5); q.box(0, H - 0.62, 0, hw * 1.72, 1.24, t * 1.9); }
  else if (hi) { const r = 0.3, o: V2[] = [[-hw, foot], [hw, foot]]; for (let i = 0; i <= 6; i++) { const a = (i * 15) * D2R; o.push([hw - r + Math.cos(a) * r, H - r + Math.sin(a) * r]); } for (let i = 0; i <= 6; i++) { const a = (90 + i * 15) * D2R; o.push([-hw + r + Math.cos(a) * r, H - r + Math.sin(a) * r]); } for (const e of [1, -1]) { const f = new Face([0, 0, e * t], e, 0, 1); sheet(q, f, o); } smooth(q, (m) => { m.use(GLOSS); const f = new Face([0, 0, t], 1, 0, 1); o.forEach((p, i) => { const n = o[(i + 1) % o.length]!; m.quad(f.p(n[0], n[1], 0), f.p(p[0], p[1], 0), f.p(p[0], p[1], -2 * t), f.p(n[0], n[1], -2 * t)); }); }, 30); }
  else q.box(0, (foot + H) / 2, 0, hw * 2, H - foot, t * 2);
  for (const e of [1, -1]) {
    const d = tube ? t * 0.75 : t, f = new Face([0, 0, e * d], e, 0, 1), row = (v0: number, v1: number, w: number, mat: number, out = 0.012): void => { q.use(mat); slab(q, f, -w, v0, w, v1, 0, out, hi ? '' : 'lrtb'); };
    if (tube) {
      const top = new Face([0, 0, e * t * 0.95], e, 0, 1); q.use(RED); sheet(q, top, rect(-hw * 0.82, H - 0.74, hw * 0.82, H - 0.05), [], 0.012); q.use(FACE); sheet(q, top, rect(-hw * 0.82, H - 1.2, hw * 0.82, H - 0.76), [], 0.012); if (hi) fit(q, top, look.cut, look.name, 0, H - 1.09, hw * 1.45, 0.26, look.ink, 0.018);
      row(H - 2.2, H - 1.42, wide - 0.03, RED); row(H - 2.84, H - 2.28, wide - 0.03, ORANGE); row(H - 3.5, H - 2.92, wide - 0.03, FACE); if (!hi) continue;
      letters(q, f, 'sans', 'REGULAR', -wide + 0.12, H - 1.56, 0.085, { face: FACE, d: 0.016, tol: 0.03 }); q.use(INK); slab(q, f, -wide + 0.12, H - 2.12, wide - 0.12, H - 1.64, 0.012, 0.02); figures(q, f, s.price, -wide + 0.2, H - 2.05, 0.34, LED, 0.025); fit(q, f, 'sans', look.fuel[0], 0, H - 2.64, wide * 1.6, 0.19, INK, 0.017); fit(q, f, 'sans', s.shop && s.shop.sign[0]![0] !== s.name ? s.shop.sign[0]![0] : 'Convenience', 0, H - 3.3, wide * 1.6, 0.18, RED, 0.017);
    } else {
      row(H - 1.55, H - 0.4, 0.62, look.edge === YELLOW ? YELLOW : FACE); row(H - 2.42, H - 1.86, hw - 0.1, FACE); row(H - 3.06, H - 2.54, hw - 0.1, look.fuel[1]); row(H - 3.6, H - 3.18, hw - 0.1, FACE); if (!hi) continue;
      fit(q, f, look.cut, look.name, 0, H - 1.12, 1.02, 0.4, look.ink, 0.018); letters(q, f, 'sans', 'Regular', -hw + 0.16, H - 2.17, 0.1, { face: INK, d: 0.017, tol: 0.03 }); q.use(INK); slab(q, f, -0.3, H - 2.38, hw - 0.14, H - 1.9, 0.012, 0.022); figures(q, f, s.price, -0.2, H - 2.31, 0.34, LED, 0.027); fit(q, f, 'sans', look.fuel[0], 0, H - 2.88, 1.35, 0.2, FACE, 0.017);
      q.use(INK); slab(q, f, -hw + 0.16, H - 3.54, -0.04, H - 3.24, 0.012, 0.018); fit(q, f, 'sans', 'CAR CARE', (-hw + 0.12) / 2, H - 3.44, 0.7, 0.1, FACE, 0.022); fit(q, f, 'sans', 'COFFEE', hw / 2, H - 3.44, 0.7, 0.13, BLUE, 0.017);
    }
  }
  g.append(q, m4.trs([x, 0, z], yaw - s.yaw));
}

/** Walls between the windows, the band over them and the lettering; the windows themselves are a front of the city. */
function shop(g: Geo, hi: boolean, s: Station): void {
  if (!s.shop) return; if (s.shop.look) { sevenShop(g, hi, s); return; } const ring = ownRing(s, s.shop.ring), look = LOOK[s.brand], tube = s.brand === 'petro', H = 3.1, Y = s.shop.y1, faces = Face.ring(ring), wall = tube ? STUCCO : BRICK, t = 0.05;
  faces.forEach((f, e) => {
    const open = s.shop!.bays.filter((b) => b.e === e).sort((a, b) => a.u0 - b.u0), ends = [-t, ...open.flatMap((b) => [b.u0, b.u1]), f.len + t]; for (let i = 0; i < ends.length; i += 2) { const a = ends[i]!, b = ends[i + 1]!; if (b - a < 0.05) continue; g.use(wall); slab(g, f, a, G0, b, H + 0.02, 0, t, `${i ? '' : 'l'}${i + 2 < ends.length ? '' : 'r'}tb`); if (hi) { g.use(KERB); slab(g, f, a, G0, b, G0 + 0.16, t, t + 0.03, 'b'); } }
    if (!hi || !tube) return; g.use(WHITE); for (const u of [0, f.len]) slab(g, f, u ? u - 0.36 : -t - 0.03, G0, u ? u + t + 0.03 : 0.36, H, t, t + 0.035, 'tb');
  });
  // band all round: one colour and a white cap, or a coloured band under a white box
  if (tube) { g.use(RED); sweep(g, ring, true, [[t, H], [0.17, H], [0.17, Y - 0.05], [t, Y - 0.05]]); g.use(GLOSS); sweep(g, ring, true, [[0, Y - 0.05], [0.2, Y - 0.05], [0.2, Y + 0.07], [-0.12, Y + 0.07], [-0.12, Y - 0.2]]); }
  else { const m = lerp(H, Y, 0.46); g.use(look.band); sweep(g, ring, true, [[t, H], [0.14, H], [0.14, m], [t, m]]); g.use(GLOSS); sweep(g, ring, true, [[0, m], [0.3, m], [0.3, Y + 0.08], [-0.12, Y + 0.08], [-0.12, Y - 0.2]]); }
  if (!hi) return; const band = tube ? [H, Y - 0.05] : [H, lerp(H, Y, 0.46)], ink = look.band === YELLOW ? RED : FACE;
  for (const [word, e, u, w] of s.shop.sign) fit(g, faces[e]!, 'sans', word, u, (band[0]! + band[1]!) / 2 - 0.2, w, 0.42, ink, tube ? 0.178 : 0.148);
  // the blind part of the front: two small signs, a stripe
  const f = faces[s.shop.bays[0]!.e]!, b = s.shop.bays[0]!, a = b.u1 + 0.55; if (f.len - a > 2) { for (const [i, word] of ['ATM', 'AIR'].entries()) { g.use(look.guard); slab(g, f, a + i * 0.75, 2.1, a + i * 0.75 + 0.55, 2.55, t, t + 0.02); fit(g, f, 'sans', word, a + i * 0.75 + 0.275, 2.26, 0.4, 0.14, look.guard === YELLOW ? INK : FACE, t + 0.025); } if (tube) { g.use(RED); slab(g, f, b.u1 + 0.05, 0.98, f.len - 0.38, 1.06, t, t + 0.006, 'lr'); } }
  // lamps under the band
  for (const [e, q] of faces.entries()) if (s.shop.bays.some((y) => y.e === e)) { g.use(LAMP); for (let u0 = 1.2; u0 < q.len - 0.8; u0 += 2.4) g.box(...q.p(u0, H - 0.012, 0.105), 0.3, 0.024, 0.06); }
}

/** Concrete the cars stand on, its joints and what is let into it. */
function floor(g: Geo, s: Station, flat: (x0: number, z0: number, x1: number, z1: number, y: number) => void): void {
  const all = !!s.concrete && !!s.yard, own = all ? ccw(ownRing(s, s.yard!)) : outline(-s.hx + 0.35, -s.hz + 0.35, s.hx - 0.35, s.hz - 0.35, Math.max(0, s.r - 0.35), 6), inside = (x: number, z: number): boolean => inRing(own, x, z);
  g.use(FLOOR); g.cap(own, G1); const xs = own.filter((_, i) => !(i & 1)), zs = own.filter((_, i) => i & 1), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); g.use(JOINT);
  /** A joint along x or z, broken where the floor ends. */
  const joint = (at: number, along: 0 | 1): void => { const lo = along ? z0 : x0, up = along ? z1 : x1; let from = NaN; for (let t = lo; t <= up + 0.2; t += 0.2) { const on = t <= up && (along ? inside(at, t) : inside(t, at)); if (on && Number.isNaN(from)) from = t; if (!on && !Number.isNaN(from)) { if (along) flat(at - 0.009, from, at + 0.009, t - 0.2, G1 + 0.004); else flat(from, at - 0.009, t - 0.2, at + 0.009, G1 + 0.004); from = NaN; } } };
  for (let i = 1, n = Math.round((x1 - x0) / 4.2); i < n; i++) joint(lerp(x0, x1, i / n), 1); for (let i = 1, n = Math.round((z1 - z0) / 4.2); i < n; i++) joint(lerp(z0, z1, i / n), 0);
  // arrows between the rows, lids of the tanks, hatching before the shop
  const xl = [...new Set((s.isles ?? islands(s)).map((q) => q.x))].sort((a, b) => a - b), lanes = [xl[0]! - 2.25, ...xl.slice(1).map((x, i) => (x + xl[i]!) / 2), xl.at(-1)! + 2.25]; const y = G1 + 0.007; g.use(LINE);
  if (s.brand === 'petro' && !s.isles) for (const [i, x] of lanes.entries()) { if (Math.abs(x) > s.hx - 0.7) continue; const e = i & 1 ? 1 : -1, z = 0; flat(x - 0.06, z - 0.7, x + 0.06, z + 0.7, y); const tip = z + e * 1.25, foot = z + e * 0.7; g.face3([x, y, tip], ...(e > 0 ? [[x + 0.24, y, foot], [x - 0.24, y, foot]] : [[x - 0.24, y, foot], [x + 0.24, y, foot]]) as [V3, V3]); }
  if (all) { const spots = [[4.7, 8.6, 0.42], [6.4, 9.6, 0.24], [3.2, 9.4, 0.24], [7.2, 7.4, 0.2]] as const; for (const [x, z, r] of spots) { g.use(KERB).disc([x, G1 + 0.005, z], [0, 1, 0], r + 0.08, 20); g.use(LID).disc([x, G1 + 0.01, z], [0, 1, 0], r, 20); } }
  if (all && s.shop) { const r = ownRing(s, s.shop.ring); let X0 = Math.min(...r.filter((_, i) => !(i & 1))) + 0.6; const X1 = Math.max(...r.filter((_, i) => !(i & 1))), Z = Math.max(...r.filter((_, i) => i & 1)) + 1.6; while (X0 < X1 && !(inside(X0 - 0.2, Z) && inside(X0 - 0.2, Z + 1.9))) X0 += 0.2; g.use(LINE); flat(X0, Z, X1, Z + 0.1, y); flat(X0, Z + 1.8, X1, Z + 1.9, y); for (let x = X0; x < X1 - 1.8; x += 1.1) g.quad([x, y, Z + 1.8], [x + 0.14, y, Z + 1.8], [x + 1.9, y, Z + 0.1], [x + 1.76, y, Z + 0.1]); }
}
/** Flat things on the ground, each a little above the last. */
function yard(g: Geo, hi: boolean, s: Station): void {
  if (!hi) return; const flat = (x0: number, z0: number, x1: number, z1: number, y: number): void => { g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]); }; const y = G1 + 0.007; if (s.hx > 1.5) floor(g, s, flat);
  g.use(s.yellow ? LINE : M.paintWhite); for (const [x0, z0, x1, z1] of (s.lines ?? []) as [number, number, number, number][]) { const [a, b] = toOwn(s, x0, z0), [c, d] = toOwn(s, x1, z1), L = Math.hypot(c - a, d - b), nx = (-(d - b) / L) * 0.05, nz = ((c - a) / L) * 0.05; g.quad([a + nx, y, b + nz], [c + nx, y, d + nz], [c - nx, y, d - nz], [a - nx, y, b - nz]); }
  // lowered kerbs: from the gutter up to the pavement
  for (const [X, Z, yaw, w] of s.ways ?? []) { const q = new Geo().use(KERB), h = w / 2, a: V3 = [-h, 0.006, -0.55], b: V3 = [h, 0.006, -0.55], c: V3 = [h, 0.158, 0.02], d: V3 = [-h, 0.158, 0.02]; q.quad(a, d, c, b); q.quad(d, [-h, 0.158, 0.5], [h, 0.158, 0.5], c); q.face3([-h - 0.8, 0.158, 0.02], d, a); q.face3([h + 0.8, 0.158, 0.02], b, c); const [x, z] = toOwn(s, X, Z); g.append(q, m4.trs([x, 0, z], yaw - s.yaw)); }
  for (const b of s.beds ?? []) { const r = ccw(ownRing(s, b.ring)), top = rimOf(b); g.use(b.wall ? STONE : KERB); sweep(g, r, true, [[0, G0 - 0.01], [0, top - 0.02], [-0.02, top], [b.wall ? -0.26 : -0.15, top], [b.wall ? -0.26 : -0.15, top - 0.1]]); g.use(b.soil === 'mulch' ? MULCH : GRAVEL); g.cap(ringOffset(r, b.wall ? -0.25 : -0.14), top - 0.05); }
}

const THING: Record<string, (g: Geo, hi: boolean, s: Station, len: number) => void> = {
  /** Slim white pole with a flat head that leans over the yard. */
  lamp(g, hi) { g.use(GLOSS).cylinder([0, G0, 0], [0, 6.6, 0], 0.075, 0.055, hi ? 12 : 5, false); g.box(0, 6.6, -0.35, 0.34, 0.09, 0.9); if (hi) { g.use(KERB).cylinder([0, G0, 0], [0, 0.55, 0], 0.22, 0.2, 14, 'top'); g.use(LAMP).quad([-0.13, 6.553, -0.72], [0.13, 6.553, -0.72], [0.13, 6.553, -0.1], [-0.13, 6.553, -0.1]); } },
  ice(g, hi) { const f = side(0, 0, 0.92, 0.4, 3); g.use(ICE).box(0, 1.1, 0, 1.84, 1.82, 0.8, 'y'); if (!hi) return; g.use(WHITE); for (const u of [0.06, 0.94]) slab(g, f, u, 0.42, u + 0.84, 1.62, 0, 0.03); g.use(ICE); for (const u of [0.12, 1]) slab(g, f, u, 0.5, u + 0.72, 1.54, 0.03, 0.035); for (const u of [0.48, 1.36]) fit(g, f, 'black', 'ICE', u, 0.9, 0.56, 0.24, FACE, 0.04); g.use(M.chrome); for (const u of [0.84, 0.98]) slab(g, f, u, 0.85, u + 0.025, 1.25, 0.03, 0.07); g.use(DARK).box(0, 0.2, 0, 1.7, 0.1, 0.7); fit(g, f, 'black', 'ICE', 0.92, 1.72, 1.2, 0.2, FACE, 0.004); },
  propane(g, hi, s) { const f = side(0, 0, 0.75, 0.38, 3); if (!hi) { g.use(MESH).box(0, 1, 0, 1.5, 1.7, 0.76, 'y'); return; } g.use(MESH); for (const x of [-0.73, 0, 0.73]) for (const z of [-0.36, 0.36]) g.box(x, 1, z, 0.04, 1.7, 0.04, 'y'); for (const y of [0.22, 1.02, 1.84]) g.box(0, y, 0, 1.5, 0.035, 0.76); for (let i = 1; i < 14; i++) g.box(-0.73 + i * 0.1043, 1.03, -0.36, 0.008, 1.6, 0.008, 'yY'); for (let i = 1; i < 7; i++) g.box(0, 0.22 + i * 0.23, -0.36, 1.46, 0.008, 0.008, 'xX'); for (const y of [0.25, 1.05]) for (const x of [-0.5, -0.17, 0.2, 0.53]) { g.use(WHITE).lathe(x, 0.02, [[0.1, y], [0.15, y + 0.06], [0.15, y + 0.32], [0.07, y + 0.4]], 10); g.use(M.galvanised).cylinder([x, y + 0.38, 0.02], [x, y + 0.47, 0.02], 0.075, 0.075, 8, false); } g.use(LOOK[s.brand].guard); slab(g, f, 0.2, 1.55, 1.3, 1.8, 0.01, 0.02); fit(g, f, 'sans', 'PROPANE', 0.75, 1.61, 0.95, 0.13, s.brand === 'shell' ? INK : FACE, 0.024); },
  air(g, hi, s) { g.use(LOOK[s.brand].guard).box(0, 0.95, 0, 0.42, 1.6, 0.36, 'y'); if (!hi) return; const f = side(0, 0, 0.21, 0.18, 3); fit(g, f, 'black', 'AIR', 0.21, 1.42, 0.32, 0.16, s.brand === 'shell' ? INK : FACE); g.use(DARK); slab(g, f, 0.07, 0.95, 0.35, 1.28, 0, 0.02); g.use(M.rubber); g.tube([f.p(0.3, 0.9, 0.02), f.p(0.36, 0.7, 0.1), f.p(0.2, 0.42, 0.13), f.p(0.06, 0.66, 0.1), f.p(0.2, 0.86, 0.09), f.p(0.32, 0.6, 0.13)], 0.012, 5); },
  /** Jugs of blue washer fluid, stacked on a pallet. */
  washer(g, hi) { if (!hi) { g.use(ICE).box(0, 0.62, 0, 0.8, 0.7, 0.5, 'y'); return; } g.use(PLANK); for (const x of [-0.34, 0, 0.34]) g.box(x, 0.21, 0, 0.12, 0.1, 0.52, 'y'); g.box(0, 0.275, 0, 0.84, 0.03, 0.54, 'y'); for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) { if (r === 2 && (i === 3 || (i === 0 && k))) continue; const x = -0.3 + i * 0.2, y = 0.29 + r * 0.3, z = -0.12 + k * 0.24; g.use(FLUID).bevelBox(x, y + 0.115, z, 0.165, 0.23, 0.2, 0.025); g.use(WHITE).cylinder([x, y + 0.23, z + 0.04], [x, y + 0.285, z + 0.04], 0.026, 0.022, 8, 'top').box(x, y + 0.125, k ? z + 0.101 : z - 0.101, 0.12, 0.1, 0.004); } },
  cabinet(g, hi) { const f = side(0, 0, 0.3, 0.22, 3); g.use(GREY).box(0, 0.72, 0, 0.6, 1.14, 0.44, 'y'); if (!hi) return; g.use(ICE); slab(g, f, 0.03, 0.32, 0.57, 1.25, 0, 0.015); fit(g, f, 'black', 'PREPAY', 0.3, 1.06, 0.48, 0.13, FACE, 0.019); fit(g, f, 'sans', 'AT THE PUMP', 0.3, 0.96, 0.46, 0.06, FACE, 0.019); g.use(YELLOW); slab(g, f, 0.12, 0.45, 0.48, 0.8, 0.015, 0.018); },
  /** White wedge with a leaflet on either side. */
  promo(g, hi) { g.use(BLACK).box(0, G0 + 0.05, 0, 0.72, 0.1, 0.62, 'y'); for (const e of [1, -1]) { const f = new Face([0, 0, e * 0.24], e, 0, 1), P = (u: number, v: number, d = 0): V3 => { const p = f.p(u, v, d); return [p[0], p[1], p[2] - e * (v - 0.25) * 0.15]; }; g.use(GLOSS); g.quad(P(-0.36, 0.25), P(0.36, 0.25), P(0.36, 1.45), P(-0.36, 1.45)); g.quad(P(0.36, 0.25), [e * 0.36, 0.25, 0], [e * 0.36, 1.45, 0], P(0.36, 1.45)); g.quad([-e * 0.36, 0.25, 0], P(-0.36, 0.25), P(-0.36, 1.45), [-e * 0.36, 1.45, 0]); g.quad(P(-0.36, 1.45), P(0.36, 1.45), [e * 0.36, 1.45, 0], [-e * 0.36, 1.45, 0]); if (!hi) continue; const q = new Geo().use(FACE); q.quad([-0.3, 0.35, 0], [0.3, 0.35, 0], [0.3, 1.38, 0], [-0.3, 1.38, 0]); const F = new Face([0, 0, 0.004], 1, 0, 1); fit(q, F, 'sans', 'Fuel up', 0, 1.2, 0.5, 0.09, RED, 0); fit(q, F, 'sans', 'on rewards', 0, 1.08, 0.5, 0.075, RED, 0); q.use(GREY); sheet(q, F, rect(-0.18, 0.72, 0.18, 0.96), [], 0); q.use(ORANGE); sheet(q, F, rect(-0.12, 0.62, 0.12, 0.84), [], 0.003); q.use(INK); for (let i = 0; i < 3; i++) sheet(q, F, rect(-0.22, 0.42 + i * 0.05, 0.22 - i * 0.05, 0.435 + i * 0.05), [], 0); const a = Math.atan(0.15); g.append(q, m4.mul(m4.trs([0, 0.25, e * 0.246], e > 0 ? 0 : Math.PI), m4.mul(m4.rotX(-a), m4.translate(0, -0.25, 0)))); } },
  bin(g) { bin2(g, 0, G0, 0); },
  post(g, hi) { g.use(YELLOW).cylinder([0, G0, 0], [0, 1.25, 0], 0.085, 0.085, hi ? 14 : 5, 'top'); },
  board(g, hi) { const up = new Geo(), f = side(0, 0, 0.42, 0.03, 3); up.use(DARK).box(0, 0.62, 0, 0.84, 1.24, 0.06); if (hi) { for (const q of [f, side(0, 0, 0.42, 0.03, 1)]) { up.use(paintGreen); slab(up, q, 0.05, 0.06, 0.79, 1.18, 0, 0.004); fit(up, q, 'black', 'Fresh', 0.42, 0.95, 0.5, 0.13, FACE, 0.008); fit(up, q, 'sans', 'COFFEE & BAGELS', 0.42, 0.8, 0.62, 0.075, YELLOW, 0.008); up.use(ORANGE); sheet(up, q, rect(0.2, 0.3, 0.64, 0.62), [], 0.008); } } g.use(BLACK).box(0, 0.2, 0, 0.8, 0.1, 0.56, 'y'); g.append(up, m4.mul(m4.translate(0, 0.24, 0), m4.rotX(0.06))); },
  fence(g, hi, _s, len) { if (!hi) { g.use(PICKET).box(len / 2, 1, 0, len, 1.6, 0.05, 'y'); return; } const n = Math.round(len / 0.165); g.use(PICKET); for (let i = 0; i < n; i++) g.box(lerp(0.06, len - 0.06, i / (n - 1)), 1.02, 0, 0.115, 1.7, 0.022, 'y'); for (const y of [0.45, 1.45]) g.box(len / 2, y, 0.035, len, 0.09, 0.04); for (let i = 0; i <= Math.round(len / 2.4); i++) g.box((len * i) / Math.round(len / 2.4), 1.05, 0.07, 0.09, 1.8, 0.09, 'y'); },
  planks(g, hi, _s, len) { g.use(PLANK); if (!hi) { g.box(len / 2, 1.05, 0, len, 1.8, 0.05, 'y'); return; } const n = Math.round(len / 0.32); for (let i = 0; i < n; i++) g.box(lerp(0.15, len - 0.15, i / (n - 1)), 1.05 + (i % 3) * 0.006, (i & 1) * 0.012, 0.29, 1.8, 0.02, 'y'); g.box(len / 2, 1.97, 0.01, len, 0.05, 0.1); },
};
const paintGreen = paint('green', [0.05, 0.24, 0.2], 0.4);

function things(g: Geo, hi: boolean, s: Station): void { for (const [id, X, Z, yaw, len] of s.things ?? []) { const q = new Geo(), [x, z] = toOwn(s, X, Z), bed = s.beds?.find((b) => inRing(b.ring, X, Z)), up = bed ? rimOf(bed) - 0.05 : (s.isles ?? islands(s)).some((i) => Math.abs(x - i.x) < 0.6 && z > i.z0 && z < i.z1) ? G2 : G0; THING[id]!(q, hi, s, len ?? 0); g.append(q, m4.trs([x, up - G0, z], yaw - s.yaw)); } }

function build(s: Station, hi: boolean): { g: Geo; spots: V3[] } { const g = new Geo(), spots = roof(g, hi, s); rows(g, hi, s); priceSign(g, hi, s); shop(g, hi, s); yard(g, hi, s); things(g, hi, s); return { g: clean(g), spots }; }

/** What stops people: pumps, posts, price sign, cupboards; nothing under the roof keeps them from walking between. */
function solid(s: Station): number[][] {
  const out: number[][] = [], put = (x: number, z: number, a: number, b: number, turn = 0): void => { const c = Math.cos(turn), n = Math.sin(turn); out.push([[-a, -b], [-a, b], [a, b], [a, -b]].flatMap(([p, q]) => toWorld(s, x + p! * c + q! * n, z - p! * n + q! * c))); };
  for (const { x, pumps, posts } of s.isles ?? []) { for (const z of pumps) put(x, z, 0.4, 0.62); for (const z of posts) put(x, z, 0.3, 0.3); }
  for (const { x, z0, z1, pumps } of islands(s)) { for (const p of pumps) if (s.brand === 'petro') put(x, p.z, 0.52, 1.1); else put(x, p.z, 0.4, 0.72); if (s.brand !== 'petro') put(x, pumps.length > 1 ? (z0 + z1) / 2 : z0 + 0.35, 0.25, 0.25); }
  const size: Record<string, [number, number]> = { lamp: [0.2, 0.2], ice: [0.92, 0.4], propane: [0.75, 0.38], air: [0.21, 0.18], washer: [0.42, 0.27], cabinet: [0.3, 0.22], board: [0.42, 0.28], promo: [0.36, 0.31], bin: [0.25, 0.25], post: [0.09, 0.09] }; for (const [id, X, Z, yaw, len] of s.things ?? []) { const [x, z] = toOwn(s, X, Z), q = size[id], t = yaw - s.yaw; if (q) put(x, z, ...q, t); else if (len) put(x + Math.cos(t) * len / 2, z - Math.sin(t) * len / 2, len / 2, 0.08, t); }
  const [X, Z, yaw] = s.sign, [x, z] = toOwn(s, X, Z); put(x, z, s.panels ? (s.wide ?? 1.2) + 0.1 : 1.15, s.panels ? 0.25 : 0.36, yaw - s.yaw); for (const b of s.beds ?? []) if (b.wall) out.push(ccw([...b.ring])); return out;
}
/** Bollards, bins and pails: small things to bump into. */
function loose(s: Station): [number, number, number][] { const w = s.brand === 'petro' ? 0.6 : 0.48; return islands(s).flatMap(({ x, z0, z1 }) => [[-w, z0 + 0.3], [w, z0 + 0.3], [-w, z1 - 0.3], [w, z1 - 0.3]].map(([a, z]): [number, number, number] => [...toWorld(s, x + a!, z!), 0.1])); }

function lights(s: Station, spots: V3[]): PropLight[] {
  const xs = [-1, 0, 1].filter((k) => k || s.hx > 6), zs = [-1, 0, 1].filter((k) => k || s.hz > 9), out: PropLight[] = xs.flatMap((i) => zs.map((j): PropLight => ({ pos: [i * s.hx * 0.6, s.under - 0.12, j * s.hz * 0.6], color: [1, 0.95, 0.88], intensity: (spots.length * 9) / (xs.length * zs.length) + 26, range: 15, dir: [0, -1, 0], cone: 1.42 })));
  for (const [id, X, Z, yaw] of s.things ?? []) if (id === 'lamp') { const [x, z] = toOwn(s, X, Z), t = yaw - s.yaw; out.push({ pos: [x - Math.sin(t) * 0.35, 6.4, z - Math.cos(t) * 0.35], color: [1, 0.94, 0.85], intensity: 60, range: 18, dir: [0, -1, 0], cone: 1.25 }); }
  if (s.link) out.push({ pos: [(s.link[0] + s.link[2]) / 2, s.link[4] - 0.1, (s.link[1] + s.link[3]) / 2], color: [1, 0.93, 0.82], intensity: 34, range: 10, dir: [0, -1, 0], cone: 1.4 }); return out;
}

const spot = (x: number, z: number, r = 0.6): number[] => [x - r, z - r, x - r, z + r, x + r, z + r, x + r, z - r];
export const PETROL_STATIONS: LandmarkDef[] = STATIONS.map((s) => ({
  id: s.id, name: s.name, blurb: s.blurb, x: s.x, z: s.z, yaw: s.yaw, clear: s.gone.map(([x, z]) => spot(x, z)), ...(s.yard && { bare: [ccw([...s.yard])] }),
  view: lookFrom(...toWorld(s, -s.hx - 9, s.hz + 13), s.x, s.z),
  build() { const near = build(s, true), far = build(s, false); return { geo: near.g, far: far.g, lights: lights(s, near.spots), solid: solid(s), loose: loose(s) }; },
}));
