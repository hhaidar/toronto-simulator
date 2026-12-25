/**
 * Scotiabank Arena, 1999: a black shell with an arched white roof behind the 1941 Art Deco front of the Postal Delivery
 * Building on Bay Street and Lake Shore Boulevard, and the glass foyer with its big screen on Maple Leaf Square.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { addScreen } from '../../world/screens.ts';
import { Face, boss, ccw, circle, clean, doors, lerp, lookFrom, ringCircle, ringOffset, slab, text, v3, worldRing } from './kit.ts';
import { letters, lettersWidth } from './letters.ts';
import { Emit, GL, L, M, litGlass } from './mats.ts';
import { hall as pane } from './halls.ts';
import type { LandmarkDef } from './types.ts';

const OX = 32, OZ = 424, inWorld = worldRing(OX, OZ, 0), loc = (...p: V2[]): number[] => p.flatMap(([x, z]) => [x - OX, z - OZ]);
const STONE = defineMaterial('lm.ar.stone', { color: [0.635, 0.595, 0.53], rough: 0.88, tex: 'limestone' }), FLUTE = defineMaterial('lm.ar.flute', { color: [0.66, 0.62, 0.555], rough: 0.88, tex: 'limestone' });
const RELIEF = defineMaterial('lm.ar.relief', { color: [0.55, 0.51, 0.44], rough: 0.95, tex: 'rock', texSize: 2.2 });
const GREEN = defineMaterial('lm.ar.green', { color: [0.085, 0.16, 0.155], rough: 0.5 }), FRIEZE = defineMaterial('lm.ar.frieze', { color: [0.27, 0.36, 0.31], rough: 0.8, tex: 'copper_patina' });
const SHELL = defineMaterial('lm.ar.shell', { color: [0.045, 0.047, 0.054], rough: 0.4, metal: 0.25 }), JOINT = defineMaterial('lm.ar.joint', { color: [0.135, 0.138, 0.148], rough: 0.6 }), SLAT = defineMaterial('lm.ar.slat', { color: [0.1, 0.103, 0.11], rough: 0.55, metal: 0.3 });
/** Wired glass of the sorting halls, dull green from the street; walls inside the arcade. */
const WIRED = [0.1, 0.3].map((emit, i) => defineMaterial(`lm.ar.wired${i}`, { color: [0.15, 0.25, 0.245], rough: 0.22, coat: 0.8, noSnow: true, emissive: [0.72, 0.95, 0.88], emit, channel: Emit.Interior })), CREAM = defineMaterial('lm.ar.cream', { color: [0.66, 0.61, 0.5], rough: 0.75, noSnow: true }), DADO = defineMaterial('lm.ar.dado', { color: [0.36, 0.43, 0.38], rough: 0.4, coat: 0.5, noSnow: true });
const ROOF = defineMaterial('lm.ar.roof', { color: [0.8, 0.8, 0.785], rough: 0.85 }), METAL = defineMaterial('lm.ar.fascia', { color: [0.62, 0.635, 0.645], rough: 0.42, metal: 0.45 });
const SILVER = defineMaterial('lm.ar.silver', { color: [0.74, 0.755, 0.77], rough: 0.38, metal: 0.3 }), NAME = defineMaterial('lm.ar.name', { color: [0.68, 0.03, 0.035], rough: 0.4, coat: 0.3, emissive: [1, 0.05, 0.04], emit: 1.3, channel: Emit.Night });
const CONC = defineMaterial('lm.ar.concrete', { color: [0.5, 0.49, 0.46], rough: 0.92, tex: 'concrete_wall' });
const CORTEN = defineMaterial('lm.ar.corten', { color: [0.215, 0.135, 0.1], rough: 0.85, tex: 'plaster' }), VOID = defineMaterial('lm.ar.star', { color: [0.02, 0.015, 0.012], rough: 0.95, noSnow: true });

/** Shell: outline and arched top. Seven metres of it stand behind the stone fronts. */
const BODY = loc([-31.8, 386.1], [-10.9, 486.6], [70.7, 470], [97.9, 461.4], [97.6, 383.2], [45.8, 370.9]);
const across = (x: number, z: number): number => (x - 1) * 0.2 + (z - 4) * 0.98, top = (x: number, z: number): number => 26.3 + 3.3 * (1 - Math.min(1, (across(x, z) / 54) ** 2));

function shell(g: Geo, hi: boolean): void {
  const from = [12, 0.15, 16.5, 16.5, 0.15, 0.15], step = hi ? 9 : 26;
  Face.ring(BODY).forEach((f, i) => {
    const n = Math.max(2, Math.ceil(f.len / step)), v0 = from[i]!, t = (u: number): number => { const p = f.p(u, 0); return top(p[0], p[2]); }, u = (k: number): number => (k / n) * f.len;
    for (let k = 0; k < n; k++) { const a = u(k), b = u(k + 1); g.use(SHELL); g.quad(f.p(a, v0), f.p(b, v0), f.p(b, t(b) + 0.4), f.p(a, t(a) + 0.4)); if (hi) { g.use(METAL); g.quad(f.p(a, t(a) + 0.4), f.p(b, t(b) + 0.4), f.p(b, t(b) + 0.36, -0.7), f.p(a, t(a) + 0.36, -0.7)); } }
    if (!hi || i > 3) return;
    // panel joints, then the louvred band under the curve of the roof
    const m = Math.round(f.len / 4.3); g.use(JOINT); for (let k = 1; k < m; k++) { const c = (k / m) * f.len; g.quad(f.p(c - 0.025, v0, 0.015), f.p(c + 0.025, v0, 0.015), f.p(c + 0.025, t(c), 0.015), f.p(c - 0.025, t(c), 0.015)); }
    for (let v = v0 + 2.2; v < 26; v += 2.2) g.quad(f.p(0, v, 0.016), f.p(f.len, v, 0.016), f.p(f.len, v + 0.045, 0.016), f.p(0, v + 0.045, 0.016));
    if (i === 1) return; const [s, e] = i === 0 ? [3, 78] : i === 3 ? [1.5, 56] : [1, f.len - 1], bays = Math.round((e - s) / 9.2);
    for (let k = 0; k < bays; k++) { const a = lerp(s, e, k / bays) + 0.3, b = lerp(s, e, (k + 1) / bays) - 0.3; for (let j = 0; j < 9; j++) { const y = (c: number, q: number): number => lerp(22.6, t(c) - 0.6, (j + q) / 9); g.use(SLAT); g.quad(f.p(a, y(a, 0), 0.16), f.p(b, y(b, 0), 0.16), f.p(b, y(b, 0.72), 0.05), f.p(a, y(a, 0.72), 0.05)); } g.use(JOINT); slab(g, f, b + 0.12, 22.4, b + 0.48, t(b) - 0.4, 0, 0.26, 'b'); }
  });
  // roof: strips across the arch
  const clip = (p: V2[], c: number, s: number): V2[] => { const o: V2[] = [], d = (q: V2): number => s * (across(q[0], q[1]) - c); p.forEach((a, i) => { const b = p[(i + 1) % p.length]!, da = d(a), db = d(b); if (da >= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t)]); } }); return o; };
  const poly: V2[] = []; for (let i = 0; i < BODY.length; i += 2) poly.push([BODY[i]!, BODY[i + 1]!]); const n = hi ? 12 : 4; g.use(ROOF);
  for (let k = 0; k < n; k++) { const q = clip(clip(poly, lerp(-55, 55, k / n), 1), lerp(-55, 55, (k + 1) / n), -1), P = (i: number): V3 => [q[i]![0], top(...q[i]!) + 0.3, q[i]![1]]; for (let i = 1; i + 1 < q.length; i++) g.face3(P(0), P(i), P(i + 1)); }
  if (hi) { g.use(L.panelGrey); for (const [x, z] of [[24, 425.8], [33.6, 424.2], [45.4, 422], [37, 428.6], [48.6, 426.4], [23, 431.6], [66, 403], [73, 435]] as V2[]) { const a = x - OX, b = z - OZ, y = top(a, b); g.cylinder([a, y, b], [a, y + 1.5, b], 0.85, 0.85, 8, 'top'); } g.use(GL.dark); for (const [x, z] of [[-5, 411.5], [-16.5, 418.4], [67, 392], [72, 386.8], [74, 397], [82, 396.4]] as V2[]) g.box(x - OX, top(x - OX, z - OZ) + 0.6, z - OZ, 2.2, 0.8, 3.6, 'b'); }
}

/** Heights of the stone fronts: granite base, doors, sill, lower and upper strip windows, frieze, top. */
const VS = [0.15, 2.65, 3.3, 3.8, 6.7, 9.4, 12, 14.55, 14.75, 17.8], V_TOP = 18.9;
/** Art Deco front: `pav` metres of wall with strip windows running round the corner at the marked ends, tall windows between. */
function deco(g: Geo, hi: boolean, f: Face, bays: number, main: boolean): void {
  const pav = (f.len - bays * 8) / 2, W = 4.86, R = rng(1941), tall = Array.from({ length: bays }, (_, i): V2 => [pav + i * 8 + (8 - W) / 2, pav + i * 8 + (8 + W) / 2]);
  // both pavilions, measured from their corner
  const ends = [0, 1].map((e) => (u: number): number => (e ? f.len - u : u)), span = (e: number, a: number, b: number): V2 => { const p = ends[e]!(a), q = ends[e]!(b); return p < q ? [p, q] : [q, p]; };
  const wrap = [main, true], doorsAt: V2[] = [[4.8, 8], [10.8, 14]].flatMap(([a, b]) => [span(0, a!, b!), span(1, a!, b!)]), strips: [V2, number, number][] = [0, 1].flatMap((e): [V2, number, number][] => [[span(e, wrap[e] ? 0 : 2.4, 13.2), 6.7, 9.4], [span(e, wrap[e] ? 0 : 2.4, 13.2), 12, 14.55]]);
  if (!hi) {
    g.use(STONE); g.quad(f.p(0, 0.15), f.p(f.len, 0.15), f.p(f.len, 17.8), f.p(0, 17.8)); g.use(METAL); slab(g, f, 0, 17.8, f.len, V_TOP, 0, 0.3, 'lr'); g.use(WIRED[0]!);
    for (const [a, b] of tall) g.quad(f.p(a, 0.15, 0.12), f.p(b, 0.15, 0.12), f.p(b, 14.5, 0.12), f.p(a, 14.5, 0.12)); for (const [[a, b], c, d] of strips) g.quad(f.p(a, c, 0.12), f.p(b, c, 0.12), f.p(b, d, 0.12), f.p(a, d, 0.12)); return;
  }
  const us = [...new Set([0, f.len, ...tall.flat(), ...doorsAt.flat(), ...strips.flatMap((s) => s[0])].map((u) => Math.round(u * 1000) / 1000))].sort((a, b) => a - b), has = (l: V2[], u: number): boolean => l.some(([a, b]) => u > a && u < b);
  for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < VS.length; j++) {
    const a = us[i]!, b = us[i + 1]!, c = VS[j]!, d = VS[j + 1]!, um = (a + b) / 2, vm = (c + d) / 2;
    if ((has(tall, um) && vm < 14.55) || (has(doorsAt, um) && vm < 3.3) || strips.some(([s, p, q]) => um > s[0] && um < s[1] && vm > p && vm < q)) continue;
    const gran = vm < 2.65, o = gran ? 0.07 : 0; g.use(gran ? L.graniteDark : STONE); g.quad(f.p(a, c, o), f.p(b, c, o), f.p(b, d, o), f.p(a, d, o), [[a, c], [b, c], [b, d], [a, d]]);
  }
  const well = (a: number, b: number, c: number, d: number, dep: number, m: number, sill = true): void => { g.use(m); g.quad(f.p(a, c, 0.07), f.p(a, c, -dep), f.p(a, d, -dep), f.p(a, d, 0.07)); g.quad(f.p(b, c, -dep), f.p(b, c, 0.07), f.p(b, d, 0.07), f.p(b, d, -dep)); g.quad(f.p(a, d, -dep), f.p(b, d, -dep), f.p(b, d, 0), f.p(a, d, 0)); if (sill) g.quad(f.p(a, c, 0), f.p(b, c, 0), f.p(b, c, -dep), f.p(a, c, -dep)); };
  const pane = (a: number, b: number, c: number, d: number, e: number): void => { g.quad(f.p(a, c, e), f.p(b, c, e), f.p(b, d, e), f.p(a, d, e)); };
  // walls of green steel windows; on Bay Street deep between piers that stand free over an arcade, elsewhere shallow over blind doors
  const DW = main ? 1.35 : 0.5, V0 = main ? 4.3 : 3.9, BACK = 4.1, ARC = 4.15;
  for (const [a, b] of tall) {
    if (main) { well(a, b, ARC, 14.55, DW + 0.05, STONE, false); for (const [u, k] of [[a, 1], [b, -1]] as const) for (const [c, d, m, o] of [[0.15, 2.65, L.graniteDark, 0.07], [2.65, ARC, STONE, 0]] as const) { g.use(m); const q = [f.p(u + o * k, c, o), f.p(u + o * k, c, -1.9), f.p(u + o * k, d, -1.9), f.p(u + o * k, d, o)] as [V3, V3, V3, V3]; if (k > 0) g.quad(...q); else g.quad(q[1], q[0], q[3], q[2]); } }
    else well(a, b, 0.15, 14.55, 0.55, STONE, false);
    for (let k = 0; k < 3; k++) { g.use(WIRED[R() < 0.6 ? 0 : 1]!); pane(a, b, lerp(V0, 14.55, k / 3), lerp(V0, 14.55, (k + 1) / 3), -DW); }
    g.use(GREEN); for (let k = 0; k <= 9; k++) { const c = lerp(a, b, k / 9), w = k % 3 ? 0.03 : 0.07, l = Math.max(a, c - w), r = Math.min(b, c + w); if (k % 3 === 0 && main) { g.use(L.alu); slab(g, f, l, V0, r, 14.55, -DW, -DW + 0.24, 'tb'); g.use(GREEN); } else pane(l, r, V0, 14.55, -DW + 0.05); }
    for (let k = 1; k < 13; k++) { const v = lerp(V0, 14.55, k / 13), h = k % 4 ? 0.03 : 0.2; pane(a, b, v - h, v + h, -DW + (k % 4 ? 0.04 : 0.07)); }
    if (!main) { g.use(L.graniteDark); slab(g, f, a, 3.2, b, 3.9, -0.6, -0.2); g.use(GL.dim); pane(a, b, 0.15, 3.2, -0.55); continue; }
    g.use(GREEN); slab(g, f, a, ARC, b, V0 + 0.15, -DW - 0.05, -DW + 0.35); g.use(L.frameDark); for (const t of [0.22, 0.78]) { const u = lerp(a, b, t); slab(g, f, u - 0.17, V0 + 0.15, u + 0.17, V0 + 0.5, -DW + 0.05, -DW + 0.33, 'b'); }
  }
  if (main) {
    // the arcade: shop windows over green dados, a door in every third bay, lamps in the ceiling
    const u0 = pav + (8 - W) / 2, u1 = f.len - u0; g.use(M.granite); g.quad(f.p(u0, 0.157, 0), f.p(u1, 0.157, 0), f.p(u1, 0.157, -BACK), f.p(u0, 0.157, -BACK)); g.use(CREAM); g.quad(f.p(u0, ARC, -BACK), f.p(u1, ARC, -BACK), f.p(u1, ARC, 0), f.p(u0, ARC, 0));
    g.quad(f.p(u0, 0.15, 0), f.p(u0, 0.15, -BACK), f.p(u0, ARC, -BACK), f.p(u0, ARC, 0)); g.quad(f.p(u1, 0.15, -BACK), f.p(u1, 0.15, 0), f.p(u1, ARC, 0), f.p(u1, ARC, -BACK));
    tall.forEach(([a, b], i) => {
      const c = a - (i ? (8 - W) / 2 : 0), d = b + (i < bays - 1 ? (8 - W) / 2 : 0); g.use(CREAM); if (i) pane(c, a, 0.15, ARC, -BACK); if (i < bays - 1) pane(b, d, 0.15, ARC, -BACK); pane(a, b, 3.55, ARC, -BACK);
      if (i % 3 === 1) { doors(g, f.sub(a, b, 0.15, -BACK), 0, W, 3.4, 4, { frame: L.alu, glass: GL.warm, pull: L.alu, transom: 0.7, lite: true }); } else { g.use(DADO); slab(g, f, a, 0.15, b, 0.95, -BACK, -BACK + 0.08, 'lr'); g.use(i % 2 ? GL.warm : GL.lobby); pane(a, b, 0.95, 3.55, -BACK); g.use(L.frameDark); for (let k = 0; k <= 4; k++) { const u = lerp(a, b - 0.07, k / 4); slab(g, f, u, 0.95, u + 0.07, 3.55, -BACK, -BACK + 0.07, 'tb'); } slab(g, f, a, 2.75, b, 2.82, -BACK, -BACK + 0.06, 'lr'); }
      if (i) { const p = a - (8 - W), q = f.p(p, 0.15, -1.9), r = f.p(a, 0.15, -1.9); g.use(STONE); g.quad(r, q, [q[0], ARC, q[2]], [r[0], ARC, r[2]]); }
      g.use(M.lampWarm); const m = f.p((a + b) / 2, ARC - 0.03, -2.9); g.box(m[0], m[1], m[2], 0.35, 0.06, 0.35, 'Y');
    });
  }
  for (const [a, b] of doorsAt) { well(a, b, 0.15, 3.3, 0.45, L.graniteDark, false); const q = f.sub(a, b, 0.15, -0.45); if (main) doors(g, q, 0, b - a, 3.15, 3, { frame: L.frameDark, glass: GL.dim, pull: L.alu, transom: 0.5, lite: true }); else { g.use(GL.dark); pane(a, b, 0.15, 3.3, -0.45); } }
  for (const [[a, b], c, d] of strips) { well(a, b, c, d, 0.22, STONE); g.use(litGlass(R() * 0.65)); pane(a, b, c, d, -0.2); g.use(GREEN); for (let k = 0; k < 4; k++) pane(a, b, lerp(c, d - 0.09, k / 3), lerp(c, d - 0.09, k / 3) + 0.09, -0.1); const n = Math.round((b - a) / 1.2); for (let k = 0; k <= n; k++) { const u = lerp(a, b - 0.06, k / n); pane(u, u + 0.06, c, d, -0.12); } }
  // fluted piers, green frieze, carved panels, roundels
  for (let i = 0; i <= bays; i++) { const c = pav + i * 8, half = i === 0 || i === bays, a = i === bays ? c - 1.57 : c - (half ? 0 : 1.57), b = i === 0 ? c + 1.57 : c + (half ? 0 : 1.57), n = half ? 3 : 6; g.use(FLUTE); for (let k = 0; k < n; k++) { const u = lerp(a, b, (k + 0.5) / n); slab(g, f, u - 0.15, 2.65, u + 0.15, 14.35, 0, 0.12, 'b'); } }
  g.use(FRIEZE); slab(g, f, pav - 0.6, 14.58, f.len - pav + 0.6, 15.05, 0, 0.16); g.use(METAL); slab(g, f, 0, 17.8, f.len, V_TOP, 0, 0.3, 'lr'); g.use(STONE); slab(g, f, 0, 17.35, f.len, 17.6, 0, 0.09, 'lr');
  if (main) for (const e of [0, 1]) {
    g.use(RELIEF); for (const [a, b] of [span(e, 0.9, 4.4), span(e, 8.4, 10.4)]) slab(g, f, a, 2.8, b, 5.5, 0, 0.07); g.use(FLUTE); for (let k = 0; k < 15; k++) { const [a, b] = span(e, 0.7 + k * 0.86, 1.32 + k * 0.86); g.quad(f.p(a, 16.45, 0.02), f.p((a + b) / 2, 16.35, 0.14), f.p((a + b) / 2, 17.2, 0.14), f.p(a, 17.1, 0.02)); g.quad(f.p((a + b) / 2, 16.35, 0.14), f.p(b, 16.45, 0.02), f.p(b, 17.1, 0.02), f.p((a + b) / 2, 17.2, 0.14)); }
    const u = ends[e]!(pav - 0.1); boss(g, f, circle(u - (e ? -0.75 : 0.75), 13.4, 0.62, 14), 0, 0.09);
  }
  if (main) { g.use(L.bronze); text(g, f, 'SCOTIABANK ARENA', f.len / 2, 16.15, 0.95, { center: true, weight: 0.17, track: 0.3, depth: 0.12, d: 0.02 }); }
}
/** Rounded street corner, the strip windows running through it. */
function corner(g: Geo, hi: boolean, x: number, z: number, a0: number, a1: number): void {
  const r = 1.8, n = hi ? 10 : 3, ring = (o: number, a: number, b: number): void => { g.lathe(x - OX, z - OZ, [[r + o, a], [r + o, b]], n, [a0, a1]); };
  g.use(L.graniteDark); ring(0.07, 0.15, 2.65); g.use(STONE); ring(0, 2.65, 6.7); ring(0, 9.4, 12); ring(0, 14.55, 17.8); g.use(GL.dim); ring(-0.2, 6.7, 9.4); ring(-0.2, 12, 14.55); g.use(METAL); ring(0.3, 17.8, V_TOP);
  if (!hi) return; g.use(GREEN); for (const [c, d] of [[6.7, 9.4], [12, 14.55]] as V2[]) for (let k = 0; k < 4; k++) { const v = lerp(c, d - 0.09, k / 3); ring(-0.1, v, v + 0.09); } g.use(STONE); for (const v of [6.7, 12]) g.lathe(x - OX, z - OZ, [[r, v], [r - 0.22, v]], n, [a0, a1]); for (const v of [9.4, 14.55]) g.lathe(x - OX, z - OZ, [[r - 0.22, v], [r, v]], n, [a0, a1]);
}
const EAST = loc([102.7, 461.23], [102.7, 368.2]), SOUTH = loc([27.8, 486.1], [101.44, 462.95]);
function fronts(g: Geo, hi: boolean): void {
  const F = (r: number[]): Face => Face.from(r[0]!, r[1]!, r[2]!, r[3]!), c = Math.PI / 2; deco(g, hi, F(EAST), 8, true); deco(g, hi, F(SOUTH), 6, false); corner(g, hi, 100.9, 368.2, 0, c); corner(g, hi, 100.9, 461.23, -1.266, 0);
  for (const r of [loc([25.3, 479.2], [27.8, 486.1]), loc([100.9, 366.4], [96.8, 366.4])]) { const f = F(r); g.use(STONE); g.quad(f.p(0, 0.15), f.p(f.len, 0.15), f.p(f.len, 17.8), f.p(0, 17.8)); g.use(METAL); slab(g, f, 0, 17.8, f.len, V_TOP, 0, 0.3, 'lr'); }
  g.use(METAL); g.cap(ccw(loc([97.5, 366.4], [101.3, 366.5], [102.6, 368], [102.7, 461.6], [101.6, 463], [27.8, 486.1], [25.3, 479.2], [70.7, 470], [97.8, 461.5])), V_TOP, true);
  const s = Face.from(-10.9 - OX, 486.6 - OZ, 25.3 - OX, 479.2 - OZ), w = Face.from(-12.4 - OX, 479.4 - OZ, -10.9 - OX, 486.6 - OZ); g.use(CONC); slab(g, s, 0, 0.15, s.len, 9, 0, 0.35, 'b'); g.use(SHELL); g.quad(w.p(0, 0.15), w.p(w.len, 0.15), w.p(w.len, 12.2), w.p(0, 12.2));
  // where the corner strips stop against the return wall
  g.use(STONE); const x = 100.9 - OX, z = 366.4 - OZ; for (const [a, b] of [[6.7, 9.4], [12, 14.55]]) g.quad([x, a!, z + 0.22], [x, a!, z], [x, b!, z], [x, b!, z + 0.22]);
}

/** Foyer on the square: white roof edge, glass, the screen, a canopy over the doors; and the glazed stair hall north of it. */
const WING = ccw(loc([-29, 411.7], [-36.77, 413.33], [-38.38, 438.86], [-32.21, 469.14], [-28.71, 486.37], [-9.9, 482.9])), PANE = ringOffset(WING, -1.1), HALL = ccw(loc([-30.6, 385.7], [-35.7, 387], [-31.2, 412.6], [-26.2, 412.6]));
function foyer(g: Geo, hi: boolean): void {
  const R = rng(1999), H = 16.2; g.use(L.panelWhite); g.extrude(WING, H, H + 0.85, { top: true, bottom: true, topMat: ROOF });
  Face.ring(PANE).slice(0, 5).forEach((f, i) => {
    const front = i > 0 && i < 4, n = Math.max(2, Math.round(f.len / 3.1)), rows = [4.9, 7, 10, 13, H], u = (k: number): number => (k / n) * f.len;
    if (!hi) { g.use(GL.dim); g.quad(f.p(0, 0.15), f.p(f.len, 0.15), f.p(f.len, H), f.p(0, H)); if (front) { g.use(L.panelWhite); slab(g, f, 0, 4, f.len, 4.9, 0, 1); } }
    else {
      for (let k = 0; k < n; k++) for (let j = 0; j < 4; j++) { const mid = (u(k) + u(k + 1)) / 2; if (i === 1 && mid > 4 && j > 0 && j < 3 && mid < 23) continue; g.use(R() < 0.14 ? litGlass(R()) : j < 3 ? GL.dim : GL.dark); g.quad(f.p(u(k), rows[j]!), f.p(u(k + 1), rows[j]!), f.p(u(k + 1), rows[j + 1]!), f.p(u(k), rows[j + 1]!)); }
      g.use(L.frameWhite); for (let k = 0; k <= n; k++) { const c = Math.min(Math.max(u(k), 0.06), f.len - 0.06); slab(g, f, c - 0.06, 4.9, c + 0.06, H, 0, 0.12, 'tb'); } for (const v of rows.slice(0, 4)) slab(g, f, 0, v - 0.05, f.len, v + 0.05, 0, 0.09, 'lr');
      g.use(front ? SILVER : L.panelGrey); slab(g, f, i === 1 ? -0.3 : 0, 4, f.len, 4.9, 0, front ? 1 : 0.1); if (front) { slab(g, f, i === 1 ? -0.1 : 0, 6.45, f.len, 6.95, 0, 0.34); g.use(JOINT); for (let k = 1; k < n; k++) { slab(g, f, u(k) - 0.012, 4.01, u(k) + 0.012, 4.89, 1, 1.004, 'lrtb'); slab(g, f, u(k) - 0.012, 6.46, u(k) + 0.012, 6.94, 0.34, 0.344, 'lrtb'); } }
      const q = f.sub(0, f.len, 0.15), m = Math.max(1, Math.round(f.len / 9)); for (let k = 0; k < m; k++) { const a = (k / m) * f.len, w = f.len / m; if (front) { const hall = pane((['arenaNorth', 'arena', 'arenaSouth'] as const)[i - 1]!); const c = a + w * 0.55; doors(g, q, a + 0.12, c, 2.7, 4, { frame: L.alu, glass: hall, pull: L.alu, lite: true }); g.use(hall); g.quad(q.p(a, 2.7), q.p(a + w, 2.7), q.p(a + w, 3.85), q.p(a, 3.85)); g.quad(q.p(c, 0.25), q.p(a + w, 0.25), q.p(a + w, 2.7), q.p(c, 2.7));
          g.use(L.alu); for (const e of [a + 0.06, (a + c) / 2, c + 0.05, (c + a + w) / 2]) slab(g, q, e - 0.05, 0, e + 0.05, 3.85, 0, 0.1, 'tb'); slab(g, q, a, 2.7, a + w, 2.79, 0, 0.09, 'lr'); slab(g, q, c, 0, a + w, 0.25, 0, 0.08, 'lr'); } else { g.use(GL.dim); g.quad(q.p(a, 0), q.p(a + w, 0), q.p(a + w, 3.85), q.p(a, 3.85)); } }
    }
    const board = (a: number, b: number, c: number, d: number, list: number): void => { const p = f.p((a + b) / 2, (c + d) / 2, hi ? 0.47 : 0.6); addScreen(g, { x: p[0], y: p[1], z: p[2], yaw: Math.atan2(-f.nx, -f.nz), w: b - a, h: d - c, bare: true, list }); };
    if (i === 1) { g.use(L.frameDark); slab(g, f, 2.2, 7.1, f.len, 15.8, 0, 0.45); g.use(L.frameWhite); for (const [c, d, e, h] of [[2.2, 7.1, 18.2, 7.36], [2.2, 15.54, 18.2, 15.8], [2.2, 7.1, 2.46, 15.8], [17.94, 7.1, 18.2, 15.8]] as const) slab(g, f, c, d, e, h, 0.45, 0.56, ''); board(2.6, 17.8, 7.46, 15.44, 2); if (hi) { g.use(L.letterWhite); text(g, f, 'TONIGHT', 21.4, 12.6, 0.95, { center: true, d: 0.47 }); text(g, f, '7 PM', 21.4, 10.1, 1.5, { center: true, d: 0.47 }); letters(g, f, 'sans', 'SCOTIABANK ARENA', f.len / 2 - 1, 4.93, 1.05, { center: true, d: 0.6, depth: 0.16, track: 0.14, face: NAME, side: L.panelWhite }); } }
    if (i === 2) { g.use(L.frameDark); slab(g, f, 0, 7.1, 7.2, 15.8, 0, 0.45); board(0.9, 6.3, 7.46, 15.44, 11); if (hi) { g.use(L.letterWhite); text(g, f, 'GATE 6', 9.4, 4.2, 0.5, { d: 1.02 }); } }
  });
  // stair hall in white-framed glass
  const h = Face.from(HALL[2]!, HALL[3]!, HALL[4]!, HALL[5]!), faces = Face.ring(HALL); g.use(ROOF); g.cap(HALL, 14.6, true);
  for (const f of faces) { if (Math.abs(f.len - h.len) < 0.4 && f.nx > 0) continue; const n = Math.max(2, Math.round(f.len / 3.2)); if (!hi) { g.use(GL.dim); g.quad(f.p(0, 0.15), f.p(f.len, 0.15), f.p(f.len, 14.6), f.p(0, 14.6)); continue; } for (let k = 0; k < n; k++) for (let j = 0; j < 5; j++) { g.use(R() < 0.14 ? litGlass(R()) : j === 0 ? GL.warm : j < 3 ? GL.dim : GL.dark); const a = (k / n) * f.len, b = ((k + 1) / n) * f.len, c = lerp(0.15, 14.6, j / 5), d = lerp(0.15, 14.6, (j + 1) / 5); g.quad(f.p(a, c), f.p(b, c), f.p(b, d), f.p(a, d)); } g.use(L.frameWhite); for (let k = 0; k <= n; k++) { const c = Math.min(Math.max((k / n) * f.len, 0.06), f.len - 0.06); slab(g, f, c - 0.06, 0.15, c + 0.06, 14.7, 0, 0.12, 'b'); } for (let j = 1; j <= 5; j++) slab(g, f, 0, lerp(0.15, 14.6, j / 5) - 0.06, f.len, lerp(0.15, 14.6, j / 5) + 0.06, 0, 0.1, 'lr'); }
  const w = Face.from(BODY[0]!, BODY[1]!, BODY[2]!, BODY[3]!); g.use(L.letterWhite); if (hi) letters(g, w, 'geo', 'Scotiabank Arena', 56, 18.4, 3.1, { center: true, depth: 0.22, d: 0.03, face: L.letterWhite, side: L.panelWhite }); else { const n = lettersWidth('geo', 'Scotiabank Arena', 3.1); slab(g, w, 56 - n / 2, 18.6, 56 + n / 2, 20.6, 0.05, 0.2, 'lrtb'); }
}

/** Three star-pierced searchlight columns of weathering steel on the square. */
const COLS: [V3, V3, number, number][] = [[[-42, 0.6, 408.5], [-42, 17.6, 408.5], 0.6, 1.15], [[-39.9, 0, 403.2], [-47.4, 20, 410.2], 1.65, 0.46], [[-42.5, 0, 412.9], [-36.6, 16, 407.8], 1.4, 0.4]];
function columns(g: Geo, hi: boolean): void {
  for (const [a, b, r0, r1] of COLS) {
    const A: V3 = [a[0] - OX, a[1], a[2] - OZ], B: V3 = [b[0] - OX, b[1], b[2] - OZ], ax = v3.norm(v3.sub(B, A)), n = hi ? 18 : 6, len = v3.len(v3.sub(B, A)); g.use(CORTEN); g.cylinder(A, B, r0, r1, n, false); g.use(VOID); g.disc(v3.sub(B, v3.scale(ax, 0.25)), ax, r1, n);
    if (!hi) continue; if (r0 > 1) { g.use(L.frameDark); g.cylinder(B, v3.add(B, v3.scale(ax, 1.7)), r1 * 0.82, r1 * 0.82, 14, false); } else { g.use(L.stoneDark); g.cylinder([A[0], 0.1, A[2]], [A[0], 0.6, A[2]], 1.5, 1.45, 20, 'top'); }
    const s = v3.norm(v3.cross(ax, Math.abs(ax[1]) > 0.999 ? [1, 0, 0] : [0, 1, 0])), t = v3.cross(ax, s); g.use(VOID); const rows = Math.floor(len / 1.15);
    for (let k = 1; k < rows; k++) for (let m = 0; m < 6; m++) { const q = k / rows, r = lerp(r0, r1, q) * 1.004 + 0.006, an = ((m + (k % 2) / 2) / 6) * Math.PI * 2, d = v3.add(v3.scale(s, Math.cos(an)), v3.scale(t, Math.sin(an))), e = v3.cross(ax, d), c = v3.add(v3.add(A, v3.scale(ax, q * len)), v3.scale(d, r)), z = 0.13, P = (i: number, j: number): V3 => v3.add(c, v3.add(v3.scale(e, i * z), v3.scale(ax, j * z * 1.25))); if (c[1] > 0.5) g.quad(P(0, -1), P(1, 0), P(0, 1), P(-1, 0)); }
  }
}

function build(hi: boolean): Geo { const g = new Geo(); shell(g, hi); fronts(g, hi); foyer(g, hi); columns(g, hi); return clean(g); }

/** Bay Street: the pavilions, the wall behind the arcade and the free piers; then the front on Lake Shore Boulevard. */
const FRONT_SOLID = ((): number[][] => {
  const f = Face.from(EAST[0]!, EAST[1]!, EAST[2]!, EAST[3]!), pav = (f.len - 64) / 2, box = (u0: number, u1: number, d0: number, d1: number): number[] => ccw([[u0, d0], [u1, d0], [u1, d1], [u0, d1]].flatMap(([u, d]) => { const p = f.p(u!, 0, d!); return [p[0], p[2]]; }));
  return [box(-0.4, pav + 1.57, -5, -0.1), box(f.len - pav - 1.57, f.len + 0.5, -5, -0.1), box(pav, f.len - pav, -5, -4.05), ...Array.from({ length: 7 }, (_, i) => box(pav + (i + 1) * 8 - 1.57, pav + (i + 1) * 8 + 1.57, -1.9, 0.07)), ccw(loc([97.8, 461.2], [102, 461.8], [28.2, 485.2], [25.8, 479], [70.7, 469.8]))];
})();
export const arena: LandmarkDef = {
  id: 'scotiabank-arena', name: 'Scotiabank Arena', x: OX, z: OZ, yaw: 0,
  blurb: 'Home of the Leafs and the Raptors since 1999, built behind the Art Deco front of the 1941 postal building. On game nights the crowd outside follows the big screen on the square.',
  clear: [inWorld(ccw(loc([-39.5, 411], [-39.5, 440], [-29.5, 488.5], [28, 487.5], [103.6, 463.5], [103.6, 384.2], [60, 384.2], [-30, 386])))],
  view: lookFrom(-62, 401, -33, 425),
  build() {
    const lamp = (x: number, y: number, z: number, color: V3, intensity: number, range: number) => ({ pos: [x - OX, y, z - OZ] as V3, color, intensity, range });
    return {
      geo: build(true), far: build(false),
      solid: [BODY, PANE, HALL, ...FRONT_SOLID, ...COLS.map(([a, , r]) => ringCircle(a[0] - OX, a[2] - OZ, Math.max(1.5, r * 1.1), 10))].map(inWorld),
      lights: [{ ...lamp(-38.2, 9.5, 424.6, [0.8, 0.74, 1], 110, 34), dir: [-0.86, -0.5, -0.05] as V3, cone: 1.15 }, lamp(-39.5, 3.6, 421, [1, 0.95, 0.86], 24, 13), lamp(-39.4, 3.6, 434, [1, 0.95, 0.86], 24, 13), lamp(-35.6, 3.6, 456, [1, 0.95, 0.86], 24, 13), lamp(100, 3.7, 390, [1, 0.8, 0.55], 20, 15), lamp(100, 3.7, 406, [1, 0.8, 0.55], 20, 15), lamp(100, 3.7, 422, [1, 0.8, 0.55], 20, 15), lamp(100, 3.7, 438, [1, 0.8, 0.55], 20, 15)],
    };
  },
};
