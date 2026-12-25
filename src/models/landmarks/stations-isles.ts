/**
 * Petrol stations whose roof stands on square columns beside the pumps: short kerbed islands with a pump and its column, as Esso and the newer Petro-Canada
 * stations have them today, the flat and the round edges of their roofs, and the price sign between two posts that they share with a convenience shop.
 * After photographs of Queen & Walnut, Dundas & Claremont and Victoria Park & Danforth (docs/credits/landmarks.md). Names in plain type, no emblems.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { ccw, D2R, Face, lerp, rect, ringOffset, ringRect, sheet, slab, sweep } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { BLACK, DARK, FACE, figures, fit, G0, G2, GLOSS, GREY, INK, KERB, LAMP, LCD, LED, lit, LOOK, NEON, ORANGE, outline, paint, RED, side, smooth } from './stations-kit.ts';
import type { Isle, Side, SignPanel, Station } from './stations-plan.ts';

const RIM = defineMaterial('st.rim', { color: [0.66, 0.665, 0.66], rough: 0.34, metal: 0.9 }), SILVER = defineMaterial('st.silver', { color: [0.6, 0.61, 0.62], rough: 0.42, metal: 0.35 }), CLAD = paint('clad', [0.83, 0.83, 0.82], 0.38, 0.25), PLINTH = paint('plinth', [0.44, 0.44, 0.43], 0.7), CRACK = paint('crack', [0.5, 0.5, 0.49], 0.8);
const FIRE = lit('fire', [0.82, 0.05, 0.04], [1, 0.05, 0.03], 0.6), PALE = lit('pale', [0.88, 0.88, 0.87], [1, 0.97, 0.93], 0.4, 0.35, 0.2), COBALT = paint('cobalt', [0.02, 0.13, 0.52], 0.3, 0.4), CYAN = paint('cyan', [0.1, 0.52, 0.72], 0.4), SUN = paint('sun', [0.92, 0.72, 0.05], 0.5), TAUPE = paint('taupe', [0.33, 0.29, 0.265], 0.55), SCREEN = LCD;
export const LEAF = lit('leaf', [0.03, 0.36, 0.2], [0.06, 1, 0.45], 0.55), TANG = lit('tang', [0.93, 0.36, 0.06], [1, 0.32, 0.04], 0.8), CLARET = lit('claret', [0.72, 0.05, 0.1], [1, 0.04, 0.09], 0.6);

// ---- the roof --------------------------------------------------------------------------------------------------------------------------------------------------

/** White box whose sides carry a band of red over a white foot; at some corners a white block with the name in raised letters. */
export function bandEdge(g: Geo, hi: boolean, s: Station): number[] {
  const ring = ringRect(-s.hx, -s.hz, s.hx, s.hz), y0 = s.under, y1 = s.top, m = lerp(y0, y1, 0.36), small = s.hx < 1.5, inn = small ? 0.3 : 0.36;
  g.use(GLOSS); sweep(g, ring, true, [[-inn, y0], [0, y0], [0, m], [-0.03, m]]); g.use(FIRE); sweep(g, ring, true, [[-0.03, m], [-0.03, y1 - 0.05]]); g.use(GLOSS); sweep(g, ring, true, [[-0.03, y1 - 0.05], [0, y1 - 0.05], [0, y1], [-inn, y1], [-inn, y1 - 0.3]]);
  for (const [k, at] of s.boards) {
    const f = side(0, 0, s.hx, s.hz, k), w = Math.min(small ? 1.5 : 2.3, f.len), end = at > 0, u0 = end ? f.len - w : -0.05, u1 = end ? f.len + 0.05 : w, back = side(0, 0, s.hx, s.hz, ((k + (end ? 1 : 3)) % 4) as Side), q = small ? back.len / 2 : 0.95, lo = y0 - 0.02, up = y1 + 0.03;
    g.use(PALE); slab(g, f, u0, lo, u1, up, -0.05, 0.05, end ? 'r' : 'l'); slab(g, back, end ? -0.05 : back.len - q, lo, end ? q : back.len + 0.05, up, -0.05, 0.05, end ? 'l' : 'r');
    const h = Math.min(0.62, (up - lo) * 0.56, (w * 0.8) / lettersWidth('black', LOOK.esso.name, 1, 0, 0.92)); if (hi) letters(g, f, 'black', LOOK.esso.name, (u0 + u1) / 2, (lo + up) / 2 - h / 2, h, { center: true, face: FIRE, side: FIRE, depth: 0.05, d: 0.05, tol: 0.01, sx: 0.92 }); else { g.use(FIRE); sheet(g, f, rect((u0 + u1) / 2 - w * 0.36, (lo + up) / 2 - h / 2, (u0 + u1) / 2 + w * 0.36, (lo + up) / 2 + h / 2), [], 0.055); }
  }
  return ringOffset(ring, -inn);
}

/** Red box under a white cap; two of its ends are half-round tubes, one with a white board across, the other sides carry the name in raised white letters. */
export function capEdge(g: Geo, hi: boolean, s: Station): number[] {
  const deep = 0.44, n = hi ? 10 : 3, y0 = s.under, y1 = s.top, m = y1 - 0.3, c = (y0 + m) / 2, r = (m - y0) / 2, tube = (k: Side): boolean => s.tubes!.includes(k), core = ringRect(-s.hx + (tube(0) ? deep : 0), -s.hz + (tube(3) ? deep : 0), s.hx - (tube(2) ? deep : 0), s.hz - (tube(1) ? deep : 0)), at = (a: number, o = 0): V2 => [(deep + o) * Math.cos(a), c + (r + o) * Math.sin(a)];
  const faces = Face.ring(core), cap = ringRect(core[0]! - (tube(0) ? 0.24 : -0.02), core[1]! - (tube(3) ? 0.24 : -0.02), core[4]! + (tube(2) ? 0.24 : -0.02), core[5]! + (tube(1) ? 0.24 : -0.02));
  faces.forEach((f, k) => {
    if (!tube(k as Side)) { g.use(RED); sheet(g, f, rect(0, y0, f.len, m)); if (!hi) { g.use(FACE); sheet(g, f, rect(k ? 0.9 : f.len - 4.9, c - 0.24, k ? 4.9 : f.len - 0.9, c + 0.24), [], 0.02); return; } const h = 0.52, w = lettersWidth('narrow', LOOK.petro.name, h); letters(g, f, 'narrow', LOOK.petro.name, k === 0 ? f.len - 0.85 - w : 0.85, c - h / 2, h, { face: FACE, side: FACE, depth: 0.05, d: 0.001, tol: 0.01 }); return; }
    const P = (u: number, a: number, o = 0): V3 => { const q = at(a, o); return f.p(u, q[1], q[0]); }, A = (i: number): number => -Math.PI / 2 + (Math.PI * i) / n;
    smooth(g, (q) => { q.use(RED); for (let i = 0; i < n; i++) q.quad(P(0, A(i)), P(f.len, A(i)), P(f.len, A(i + 1)), P(0, A(i + 1))); });
    g.use(RED); for (const [u, turn] of [[0, 1], [f.len, 0]] as const) for (let i = 0; i < n; i++) { const o = f.p(u, c, 0); if (turn) g.face3(o, P(u, A(i)), P(u, A(i + 1))); else g.face3(o, P(u, A(i + 1)), P(u, A(i))); }
    if (hi) { g.use(NEON); g.quad(P(0.03, -1.05, 0.012), P(f.len - 0.03, -1.05, 0.012), P(f.len - 0.03, -0.92, 0.012), P(0.03, -0.92, 0.012)); g.use(DARK); for (const u of [f.len * 0.25, f.len * 0.75]) for (let i = 0; i < n; i++) g.quad(P(u - 0.007, A(i), 0.004), P(u + 0.007, A(i), 0.004), P(u + 0.007, A(i + 1), 0.004), P(u - 0.007, A(i + 1), 0.004)); }
  });
  g.use(GLOSS); sweep(g, cap, true, [[-0.4, m], [0, m], [0.03, m + 0.02], [0, y1], [-0.35, y1], [-0.35, y1 - 0.28]]);
  for (const [k, u] of s.boards) { const f = side(0, 0, s.hx, s.hz, k), a = f.len / 2 + u - 1.12, b = a + 2.24, lo = y0 + 0.06, up = y1 + 0.16; g.use(GLOSS); slab(g, f, a, lo, b, up, -0.4, 0.07); if (hi) { g.use(FACE); sheet(g, f, rect(a + 0.05, lo + 0.05, b - 0.05, up - 0.05), [], 0.075); fit(g, f, 'narrow', LOOK.petro.name, (a + b) / 2, lo + 0.34, 1.96, 0.32, INK, 0.08); } }
  return core;
}

// ---- islands -----------------------------------------------------------------------------------------------------------------------------------------------------

/** Hose from under the head of a pump down in a loop and up to the nozzle in its boot; `lean` = where it hangs beside the nozzle. */
function hose(g: Geo, f: Face, u: number, v: number, top: number, low: number, lean: number, d: number, grip: number): void {
  g.use(DARK); slab(g, f, u - 0.08, v - 0.16, u + 0.08, v + 0.3, d - 0.07, d); const P = (a: number, y: number, o: number): V3 => f.p(u + a, y, d + o);
  g.use(grip); slab(g, f, u - 0.03, v + 0.04, u + 0.03, v + 0.26, d + 0.02, d + 0.1); g.use(M.steel).cylinder(P(0, v + 0.24, 0.06), P(0, v + 0.33, -0.01), 0.012, 0.012, 6); g.use(BLACK); g.tube([P(0, v + 0.06, 0.07), P(0, v - 0.06, 0.1), P(0, v - 0.14, 0.11)], 0.019, 6); g.tube([P(0.028, v + 0.23, 0.09), P(0.028, v + 0.13, 0.13), P(0.028, v, 0.12)], 0.007, 4, false);
  g.use(M.rubber); g.tube([P(0, v - 0.13, 0.11), P(lean * 0.12, v - 0.36, 0.13), P(lean * 0.45, low + 0.03, 0.14), P(lean * 0.85, low + 0.05, 0.14), P(lean, low + 0.34, 0.12), P(lean * 1.03, lerp(low, top, 0.55), 0.09), P(lean, top - 0.2, 0.05), P(lean, top, 0.02)], 0.0135, 6, false);
  g.use(M.steel).cylinder(P(lean, top - 0.3, 0.06), P(lean, top - 0.2, 0.05), 0.022, 0.022, 8);
}
const keys = (g: Geo, f: Face, u: number, v: number, d: number): void => { g.use(SILVER); slab(g, f, u, v, u + 0.12, v + 0.15, d, d + 0.012); g.use(INK); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) sheet(g, f, rect(u + 0.012 + i * 0.035, v + 0.012 + j * 0.034, u + 0.036 + i * 0.035, v + 0.036 + j * 0.034), [], d + 0.015); };

/** Esso: white towers and head round a blue body that leans back, blue foot; a screen, four grades and one hose on either side. */
function essoPump(g: Geo, hi: boolean, x: number, z: number, no: number): void {
  const y = G2; if (!hi) { g.use(CLAD).box(x, y + 1.02, z, 0.42, 2, 1.12, 'yY'); g.use(COBALT); for (const e of [-1, 1]) g.box(x + e * 0.24, y + 0.8, z + e * 0.06, 0.1, 1.5, 0.8); g.use(CLAD).box(x, y + 2.17, z, 0.66, 0.32, 1.36); return; }
  g.use(DARK).box(x, y + 0.03, z, 0.5, 0.06, 1.12, 'y'); g.use(CLAD).box(x, y + 1.03, z, 0.36, 1.94, 0.9, 'yYzZ'); for (const e of [-1, 1]) g.use(CLAD).bevelBox(x, y + 1.05, z + e * 0.5, 0.52, 1.98, 0.16, 0.035);
  // head: its two long sides bulge a little
  const n = 6, head: number[] = []; for (const e of [-1, 1]) for (let i = 0; i <= n; i++) { const t = i / n; head.push(x + e * (0.27 + 0.08 * Math.sin(t * Math.PI)), z + e * (0.7 - 1.4 * t)); }
  smooth(g, (q) => { q.use(CLAD); q.extrude(ccw(head), y + 2.0, y + 2.34, { bottom: true }); }, 30);
  for (const e of [0, 2] as const) {
    const f = side(x, z, 0.18, 0.42, e, y), c = 0.42 - 0.05, w = 0.8, u0 = c - w / 2 + 0.02, u1 = u0 + w * 0.86;
    g.use(COBALT); slab(g, f, u0 - 0.03, 0.06, 0.82, 0.7, 0, 0.12); fit(g, f, 'sans', 'Synergy', (u0 + 0.79) / 2, 0.33, 0.56, 0.15, FACE, 0.124);
    // body: foot nearer than its top
    const q = (v: number): number => lerp(0.15, 0.05, (v - 0.72) / 0.78), F = (a: number, b: number, v0: number, v1: number, d: number, mat: number): void => { g.use(mat); g.quad(f.p(a, v0, q(v0) + d), f.p(b, v0, q(v0) + d), f.p(b, v1, q(v1) + d), f.p(a, v1, q(v1) + d)); };
    F(u0, u1, 0.72, 1.5, 0, COBALT); g.quad(f.p(u0, 0.72, 0), f.p(u0, 0.72, q(0.72)), f.p(u0, 1.5, q(1.5)), f.p(u0, 1.5, 0)); g.quad(f.p(u1, 0.72, q(0.72)), f.p(u1, 0.72, 0), f.p(u1, 1.5, 0), f.p(u1, 1.5, q(1.5))); g.quad(f.p(u0, 1.5, q(1.5)), f.p(u1, 1.5, q(1.5)), f.p(u1, 1.5, 0), f.p(u0, 1.5, 0)); g.quad(f.p(u0, 0.72, 0), f.p(u1, 0.72, 0), f.p(u1, 0.72, q(0.72)), f.p(u0, 0.72, q(0.72)));
    F(u0 + 0.13, u0 + 0.5, 1.33, 1.45, 0.006, INK); const L = new Face(f.p(0, 0, q(1.36) + 0.012), f.ux, f.uz, f.len); figures(g, L, '45.10', u0 + 0.2, 1.36, 0.06, LED, 0); letters(g, L, 'sans', String(no + (e ? 1 : 0)), u0 + 0.59, 1.34, 0.1, { center: true, face: FACE, d: 0.002, tol: 0.02 });
    F(u0 + 0.13, u0 + 0.36, 1.05, 1.24, 0.008, DARK); F(u0 + 0.15, u0 + 0.34, 1.07, 1.22, 0.012, SCREEN); keys(g, f, u0 + 0.4, 1.06, q(1.06) + 0.004); [CLAD, CLAD, CYAN, FIRE].forEach((mat, i) => { F(u0 + 0.12 + i * 0.105, u0 + 0.205 + i * 0.105, 0.79, 1.0, 0.01, mat); const G = new Face(f.p(0, 0, q(0.82) + 0.014), f.ux, f.uz, f.len); letters(g, G, 'sans', ['87', '89', '91', '94'][i]!, u0 + 0.1625 + i * 0.105, 0.83, 0.042, { center: true, face: i < 2 ? INK : FACE, tol: 0.03, d: 0 }); });
    // a poster over the body, the hose at the right-hand tower
    g.use(FIRE); slab(g, f, u0 + 0.05, 1.54, u1 - 0.02, 1.93, 0, 0.03); g.use(FACE); sheet(g, f, rect(u0 + 0.08, 1.57, u1 - 0.05, 1.66), [], 0.034); fit(g, f, 'black', 'HOT COFFEE', (u0 + u1) / 2 + 0.015, 1.76, 0.42, 0.09, FACE, 0.034);
    hose(g, f, 0.78, 0.98, 2.0, 0.24, 0.17, 0.13, FIRE); g.use(COBALT); slab(g, f, 0.9, 1.36, 1.02, 1.54, 0.235, 0.24);
    const H = side(x, z, 0.35, 0.7, e, y); fit(g, H, 'black', 'ESSO', 0.7, 2.11, 0.5, 0.13, FIRE, 0.004);
  }
}
/** Petro-Canada: silver towers under a flat black head, a black body with the screen, one hose and a red foot. */
function petroPump(g: Geo, hi: boolean, x: number, z: number, no: number): void {
  const y = G2; if (!hi) { g.use(SILVER); for (const e of [-1, 1]) g.box(x, y + 1.07, z + e * 0.46, 0.62, 2.12, 0.2, 'yY'); g.use(DARK).box(x, y + 1.2, z, 0.5, 0.8, 0.72, 'zZ'); g.use(RED).box(x, y + 0.42, z, 0.56, 0.72, 0.72, 'zZy'); g.use(INK).box(x, y + 2.23, z, 0.76, 0.2, 1.2); return; }
  g.use(DARK).box(x, y + 0.04, z, 0.58, 0.08, 1.08, 'y'); g.use(SILVER).box(x, y + 1.1, z, 0.2, 2.06, 0.74, 'yYzZ'); for (const e of [-1, 1]) { const zz = z + e * 0.46; g.use(SILVER).bevelBox(x, y + 1.1, zz, 0.42, 2.08, 0.19, 0.03); for (const k of [-1, 1]) g.bevelBox(x + k * 0.27, y + 1.1, zz + e * 0.015, 0.13, 2.08, 0.15, 0.03); }
  g.use(INK).bevelBox(x, y + 2.24, z, 0.78, 0.2, 1.22, 0.012);
  for (const e of [0, 2] as const) {
    const f = side(x, z, 0.1, 0.36, e, y), w = 0.72, q = (v: number): number => lerp(0.24, 0.13, (v - 0.8) / 0.75), F = (a: number, b: number, v0: number, v1: number, d: number, mat: number): void => { g.use(mat); g.quad(f.p(a, v0, q(v0) + d), f.p(b, v0, q(v0) + d), f.p(b, v1, q(v1) + d), f.p(a, v1, q(v1) + d)); };
    g.use(RED); slab(g, f, 0.01, 0.1, w - 0.01, 0.76, 0, 0.19, 'lr'); fit(g, f, 'narrow', LOOK.petro.name, w / 2 - 0.02, 0.5, 0.5, 0.09, FACE, 0.194); g.use(BLACK); slab(g, f, 0.01, 0.76, w - 0.01, 0.8, 0, 0.235, 'lr');
    F(0.01, w - 0.01, 0.8, 1.55, 0, BLACK); g.quad(f.p(0.01, 0.8, 0), f.p(0.01, 0.8, q(0.8)), f.p(0.01, 1.55, q(1.55)), f.p(0.01, 1.55, 0)); g.quad(f.p(w - 0.01, 0.8, q(0.8)), f.p(w - 0.01, 0.8, 0), f.p(w - 0.01, 1.55, 0), f.p(w - 0.01, 1.55, q(1.55))); g.quad(f.p(0.01, 1.55, q(1.55)), f.p(w - 0.01, 1.55, q(1.55)), f.p(w - 0.01, 1.55, 0), f.p(0.01, 1.55, 0));
    F(0.02, 0.09, 0.84, 1.3, 0.006, RED); F(0.13, 0.42, 1.38, 1.49, 0.006, INK); const L = new Face(f.p(0, 0, q(1.4) + 0.012), f.ux, f.uz, f.len); figures(g, L, '45.10', 0.17, 1.405, 0.06, LED, 0); F(0.15, 0.36, 1.16, 1.33, 0.006, DARK); F(0.165, 0.345, 1.175, 1.315, 0.01, SCREEN); keys(g, f, 0.3, 0.985, q(0.985) + 0.004); g.use(DARK); slab(g, f, 0.14, 1.0, 0.25, 1.1, 0.1, q(1.0) + 0.03);
    [SILVER, SILVER, SILVER, RED].forEach((mat, i) => { F(0.115 + i * 0.09, 0.19 + i * 0.09, 0.82, 0.96, 0.008, mat); const G = new Face(f.p(0, 0, q(0.84) + 0.012), f.ux, f.uz, f.len); letters(g, G, 'sans', ['87', '89', '91', '94'][i]!, 0.1525 + i * 0.09, 0.845, 0.036, { center: true, face: i < 3 ? INK : FACE, tol: 0.03, d: 0 }); });
    g.use(SUN); sheet(g, f, rect(0.2, 1.68, 0.44, 2.02), [], 0.005); g.use(INK); for (let i = 0; i < 5; i++) sheet(g, f, rect(0.23, 1.72 + i * 0.05, 0.41 - (i % 2) * 0.05, 1.735 + i * 0.05), [], 0.009); hose(g, f, 0.59, 1.06, 2.14, 0.16, -0.06, 0.24, BLACK); g.use(RED); slab(g, f, 0.44, 1.5, 0.6, 1.62, 0.32, 0.326);
    const H = side(x, z, 0.39, 0.61, e, y); letters(g, H, 'sans', String(no + (e ? 1 : 0)), 0.09, 2.18, 0.12, { center: true, face: FACE, d: 0.004, tol: 0.02 }); for (let i = 0; i < 3; i++) { const u = 0.78 + i * 0.13, ring = (r: number): V2[] => Array.from({ length: 14 }, (_, j) => [u + Math.cos((j / 14) * 2 * Math.PI) * r, 2.24 + Math.sin((j / 14) * 2 * Math.PI) * r]); g.use(FIRE); sheet(g, H, ring(0.055), [], 0.003); g.use(FACE); sheet(g, H, ring(0.043), [], 0.005); g.use(INK); sheet(g, H, rect(u - 0.02, 2.225, u + 0.02, 2.25), [], 0.007); }
  }
}

/** Square column in white sheets on a grey foot. `to` = where its pump stands along the island (−1 or 1); numbers of the pumps for the flags. */
function column(g: Geo, hi: boolean, s: Station, x: number, z: number, to: number, no: number[]): void {
  const esso = s.brand === 'esso', a = esso ? 0.3 : 0.275, b = esso ? 0.3 : 0.25, foot = G2 + (esso ? 0.46 : 0.42), top = s.under + (s.hx < 1.5 ? 0 : 0.01); g.use(CLAD).box(x, (foot + top) / 2, z, a * 2, top - foot, b * 2, 'yY'); g.use(PLINTH).box(x, (G2 + foot) / 2, z, a * 2 + 0.012, foot - G2, b * 2 + 0.012, 'y');
  if (!hi) { if (esso) { g.use(FIRE); for (const e of [-1, 1]) g.box(x + e * (a + 0.05), G2 + 1.6, z - to * 0.08, 0.1, 1.05, 0.34); } return; }
  const end = side(x, z, a, b, to < 0 ? 1 : 3); g.use(CRACK); for (const k of [0, 1, 2, 3] as const) { const f = side(x, z, a, b, k); for (const v of [foot + 1.18, foot + 2.7]) if (v < top - 0.2) sheet(g, f, rect(0, v - 0.004, f.len, v + 0.004), [], 0.002); }
  // a floodlight's little box and a camera under the roof
  g.use(GREY); slab(g, end, 0.12, top - 0.55, 0.34, top - 0.3, 0, 0.12);
  if (!esso) {
    const far = side(x, z, a, b, 1); g.use(FACE); letters(g, far, 'sans', 'Self', far.len / 2, top - 1.05, 0.2, { center: true, face: INK, d: 0.004, tol: 0.02 }); g.use(INK); slab(g, far, 0.17, top - 1.36, 0.38, top - 1.18, 0, 0.006); // the lamp that says which side is served
    if (to < 0) { g.use(RED); slab(g, far, 0.1, 1.55 - 0.35, 0.4, 2.05, 0, 0.17); g.use(DARK); sheet(g, far, rect(0.17, 1.28, 0.37, 1.97), [], 0.173); g.use(FIRE).cylinder(far.p(0.27, 1.32, 0.176), far.p(0.27, 1.8, 0.176), 0.055, 0.055, 10); }
    const f = side(x, z, a, b, 0); g.use(GREY); slab(g, f, 0.06, 1.62, 0.32, 2.08, 0, 0.012); g.use(FACE); sheet(g, f, rect(0.08, 1.64, 0.3, 2.06), [], 0.015); fit(g, f, 'sans', 'Fuel up', 0.19, 1.95, 0.17, 0.05, RED, 0.018); g.use(ORANGE); sheet(g, f, rect(0.12, 1.7, 0.26, 1.86), [], 0.018); g.use(INK); slab(g, f, 0.24, 1.25, 0.31, 1.36, 0, 0.05); return;
  }
  for (const e of [0, 2] as const) {
    // flag with the number of the pump: read along the lane
    const f = side(x, z, a, b, e), u = (e === 0) === (to < 0) ? f.len - 0.1 : 0.1, y0 = G2 + 2.72, n = no[e ? 1 : 0]!, P = (d: number, v: number, k: number): V3 => f.p(u + k * 0.035, v, d), o: V2[] = [[0, y0], [0.19, y0], [0.34, y0 + 0.5], [0, y0 + 0.5]];
    g.use(FIRE); g.quad(P(0.19, y0, -1), P(0.19, y0, 1), P(0.34, y0 + 0.5, 1), P(0.34, y0 + 0.5, -1)); g.quad(P(0, y0 + 0.5, -1), P(0.34, y0 + 0.5, -1), P(0.34, y0 + 0.5, 1), P(0, y0 + 0.5, 1)); g.quad(P(0, y0, 1), P(0.19, y0, 1), P(0.19, y0, -1), P(0, y0, -1));
    for (const k of [-1, 1]) { g.use(FIRE); const q = o.map(([d, v]) => P(d, v, k)) as [V3, V3, V3, V3]; if (k < 0) g.quad(...q); else g.quad(q[3], q[2], q[1], q[0]); const c = P(0.14, 0, k); letters(g, new Face([c[0], 0, c[2]], f.uz * k, -f.ux * k, 1), 'sans', String(n), 0, y0 + 0.2, 0.19, { center: true, face: FACE, d: 0.004, tol: 0.02 }); }
    // red panel to pay at, rounded above, with a white leaflet and a yellow corner
    const w = 0.4, U = (e === 0) === (to < 0) ? f.len - w + 0.04 : -0.04, v0 = G2 + 0.98, v1 = v0 + 1.2, r = 0.16, right = (e === 0) === (to < 0), loop: V2[] = [[U, v0], [U + w, v0]]; const arc = (cu: number, a0: number): void => { for (let i = 0; i <= 5; i++) { const t = (a0 + i * 18) * D2R; loop.push([cu + Math.cos(t) * r, v1 - r + Math.sin(t) * r]); } }; if (right) { arc(U + w - r, 0); loop.push([U, v1]); } else { loop.push([U + w, v1]); arc(U + r, 90); }
    g.use(FIRE); sheet(g, f, loop, [], 0.1); loop.forEach((p, i) => { const t = loop[(i + 1) % loop.length]!; g.quad(f.p(p[0], p[1], 0), f.p(t[0], t[1], 0), f.p(t[0], t[1], 0.1), f.p(p[0], p[1], 0.1)); }); g.quad(f.p(U + w, v0, 0), f.p(U, v0, 0), f.p(U, v1 - r, 0), f.p(U + w, v1 - r, 0));
    g.use(FACE); sheet(g, f, rect(U + 0.07, v0 + 0.36, U + w - 0.07, v0 + 0.92), [], 0.104); g.use(CYAN); sheet(g, f, rect(U + 0.1, v0 + 0.42, U + 0.21, v0 + 0.53), [], 0.107); g.use(INK); for (let i = 0; i < 4; i++) sheet(g, f, rect(U + 0.1, v0 + 0.62 + i * 0.06, U + w - 0.11 - (i % 2) * 0.05, v0 + 0.635 + i * 0.06), [], 0.107); g.use(SUN); sheet(g, f, rect(U + w * 0.52, v0 + 0.06, U + w - 0.06, v0 + 0.28), [], 0.104);
  }
  // poster on the free end
  const f = side(x, z, a, b, to < 0 ? 1 : 3); g.use(GREY); slab(g, f, 0.1, 1.4, 0.5, 2.25, 0, 0.012); g.use(FACE); sheet(g, f, rect(0.12, 1.42, 0.48, 2.23), [], 0.015); fit(g, f, 'black', 'Scan', 0.3, 1.94, 0.28, 0.12, FIRE, 0.018); fit(g, f, 'sans', '& save at the pump', 0.3, 1.8, 0.3, 0.05, INK, 0.018); g.use(COBALT); sheet(g, f, rect(0.15, 1.46, 0.45, 1.62), [], 0.018);
}
/** Brown bin of the forecourts. */
export const bin = (g: Geo, x: number, y: number, z: number): void => { g.use(TAUPE).bevelBox(x, y + 0.45, z, 0.46, 0.9, 0.46, 0.03).bevelBox(x, y + 1.0, z, 0.5, 0.2, 0.5, 0.04); g.use(BLACK).box(x, y + 0.9, z, 0.4, 0.04, 0.4); };

export function isleRows(g: Geo, hi: boolean, s: Station, all: readonly (Isle & { nos: number[] })[]): void {
  for (const { x, z0, z1, pumps, posts, nos } of all) {
    const w = 0.6, r = 0.32, ring = outline(x - w, z0, x + w, z1, r, hi ? 6 : 1);
    if (hi) { g.use(KERB); g.cap(ringOffset(ring, -0.09), G2); g.use(RIM); sweep(g, ring, true, [[0, G0], [0, G2 - 0.02], [-0.02, G2 + 0.003], [-0.09, G2 + 0.003], [-0.09, G2 - 0.02]]); } else { g.use(KERB).extrude(ring, G0, G2); }
    pumps.forEach((z, i) => (s.brand === 'esso' ? essoPump : petroPump)(g, hi, x, z, nos[i]!));
    for (const z of posts) { const near = pumps.map((p, i): [number, number] => [Math.abs(p - z), i]).sort((a, b) => a[0] - b[0])[0]![1]; column(g, hi, s, x, z, Math.sign(pumps[near]! - z), [nos[near]!, nos[near]! + 1]); }
    if (hi && s.bins) for (const z of posts) { const p = pumps.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a)), e = Math.sign(z - p), q = z + e * 0.66; if (q > z0 + 0.3 && q < z1 - 0.3) bin(g, x, G2, q); }
    // over the pump, held by its column: the name of the fuel on a red wing
    if (hi && s.wings) for (const z of posts) { const p = pumps.reduce((a, b) => (Math.abs(b - z) < Math.abs(a - z) ? b : a)), e = Math.sign(p - z), y = G2 + 2.66, A = z + e * 0.3, B = z + e * 1.55, C = z + e * 1.4; for (const q of [-1, 1]) { g.use(FIRE); const X = x + q * 0.05, v: [V3, V3, V3, V3] = [[X, y, A], [X, y, C], [X, y + 0.5, B], [X, y + 0.5, A]]; if (q * e < 0) g.quad(...v); else g.quad(v[3], v[2], v[1], v[0]); const f = side(x, (A + B) / 2, 0.05, Math.abs(B - A) / 2, q < 0 ? 0 : 2); fit(g, f, 'sans', 'Synergy', f.len / 2, y + 0.16, 0.9, 0.2, FACE, 0.004); }
      g.use(FIRE); const S = (y0: number, z0: number, y1: number, z1: number): void => { const v: [V3, V3, V3, V3] = [[x - 0.05, y0, z0], [x + 0.05, y0, z0], [x + 0.05, y1, z1], [x - 0.05, y1, z1]]; if (e > 0) g.quad(...v); else g.quad(v[3], v[2], v[1], v[0]); }; S(y, C, y + 0.5, B); const t: [V3, V3, V3, V3] = [[x - 0.05, y, A], [x + 0.05, y, A], [x + 0.05, y, C], [x - 0.05, y, C]]; if (e > 0) g.quad(...t); else g.quad(t[3], t[2], t[1], t[0]); const o: [V3, V3, V3, V3] = [[x - 0.05, y + 0.5, B], [x + 0.05, y + 0.5, B], [x + 0.05, y + 0.5, A], [x - 0.05, y + 0.5, A]]; if (e > 0) g.quad(...o); else g.quad(o[3], o[2], o[1], o[0]); }
  }
}

// ---- price sign ----------------------------------------------------------------------------------------------------------------------------------------------------

/** Heights of the panels. */
const TALL: Record<SignPanel, number> = { seven: 1.12, circle: 0.9, petro: 1.12, esso: 1.1, self: 0.62, fuel: 0.46, bank: 0.5 };
/** Three stripes with the plain name between them, as over the doors of the shops. */
export function stripes(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, d: number, name: number, at = (u0 + u1) / 2): void {
  const h = v1 - v0, bar = (a: number, b: number, mat: number): void => { g.use(mat); for (const [p, q] of [[u0, at - name / 2], [at + name / 2, u1]] as const) if (q - p > 0.05) sheet(g, f, rect(p, v0 + h * a, q, v0 + h * b), [], d); }; bar(0.72, 0.94, TANG); bar(0.36, 0.64, LEAF); bar(0.06, 0.28, CLARET);
}
/** Panels one under the other between two square posts, the same on both faces; `yaw` of the caller looks along −z. */
export function postSign(hi: boolean, s: Station): Geo {
  const q = new Geo(), H = s.sign[3], esso = s.brand === 'esso', hw = s.wide ?? 1.2, post = esso ? CLAD : TAUPE, p = 0.105; for (const e of [-1, 1]) { q.use(post).box(e * (hw - p), (G0 + H - 0.32) / 2, 0, p * 2, H - 0.32 - G0, 0.24, 'y'); q.use(esso ? CLAD : KERB).box(e * (hw - p), G0 + (esso ? 0.16 : 0.05), 0, esso ? 0.42 : 0.5, esso ? 0.32 : 0.1, esso ? 0.46 : 0.5, 'y'); }
  let y = H; const w = hw - p * 2 - 0.005, all = s.panels!, foot = H - all.reduce((a, k) => a + TALL[k] + 0.04, 0.04); q.use(esso ? GLOSS : TAUPE).box(0, (foot + H) / 2, 0, w * 2, H - foot, 0.3); y -= 0.04;
  for (const k of all) {
    const v1 = y, v0 = y - TALL[k], m = (v0 + v1) / 2; y = v0 - 0.04;
    for (const e of [1, -1]) {
      const f = new Face([0, 0, e * 0.15], e, 0, 1), a = -w + 0.04, b = w - 0.04, back = (mat: number): void => { q.use(mat); sheet(q, f, rect(a, v0, b, v1), [], 0.012); };
      if (k === 'seven') { back(FACE); if (hi) { stripes(q, f, a + 0.05, b - 0.05, v0 + 0.06, v1 - 0.06, 0.022, 0.92); fit(q, f, 'black', '7-ELEVEN', 0, m - 0.08, 0.84, 0.18, LEAF, 0.022); } else { q.use(LEAF); sheet(q, f, rect(a, m - 0.15, b, m + 0.15), [], 0.026); q.use(TANG); sheet(q, f, rect(a, m + 0.25, b, m + 0.45), [], 0.026); } }
      else if (k === 'circle') { back(FIRE); if (hi) fit(q, f, 'black', 'CIRCLE K', 0, m - 0.16, w * 1.5, 0.34, FACE, 0.022); }
      else if (k === 'petro') { back(FACE); q.use(RED); sheet(q, f, rect(-0.52, m - 0.08, 0.52, v1 - 0.08), [], 0.022); if (hi) fit(q, f, 'narrow', LOOK.petro.name, 0, v0 + 0.14, w * 1.4, 0.24, INK, 0.022); }
      else if (k === 'esso') { back(FACE); if (hi) fit(q, f, 'black', LOOK.esso.name, 0, m - 0.22, w * 1.25, 0.46, FIRE, 0.022); else { q.use(FIRE); sheet(q, f, rect(-w * 0.6, m - 0.2, w * 0.6, m + 0.2), [], 0.026); } }
      else if (k === 'self') { back(esso ? COBALT : INK); if (!hi) continue; q.use(INK); if (esso) sheet(q, f, rect(0.02, v0 + 0.07, b - 0.05, v1 - 0.07), [], 0.02); for (const [i, t] of (esso ? ['Self', 'service'] : ['SELF']).entries()) letters(q, f, 'sans', t, a + 0.12, esso ? m + 0.05 - i * 0.2 : m - 0.07, esso ? 0.13 : 0.16, { face: FACE, d: 0.022, tol: 0.02 }); if (!esso) { q.use(RED); sheet(q, f, rect(a + 0.12, m - 0.17, a + 0.62, m - 0.135), [], 0.022); } figures(q, f, s.price, b - 1.0, m - 0.18, 0.36, LED, 0.03); }
      else if (k === 'fuel') { back(FIRE); if (hi) fit(q, f, 'sans', 'Synergy', 0, m - 0.1, w * 1.2, 0.22, FACE, 0.022); }
      else { back(FACE); if (hi) fit(q, f, 'sans', 'Scotiabank', 0, m - 0.11, w * 1.5, 0.24, FIRE, 0.022); }
    }
  }
  // two floodlights on the posts
  if (hi && esso) for (const e of [-1, 1]) { const x = e * (hw - p); q.use(GREY).cylinder([x, H - 0.32, 0], [x, H + 0.2, 0], 0.03, 0.03, 8, false).box(x, H + 0.24, 0, 0.3, 0.1, 0.44); q.use(LAMP).quad([x - 0.12, H + 0.186, -0.19], [x + 0.12, H + 0.186, -0.19], [x + 0.12, H + 0.186, 0.19], [x - 0.12, H + 0.186, 0.19]); }
  return q;
}
