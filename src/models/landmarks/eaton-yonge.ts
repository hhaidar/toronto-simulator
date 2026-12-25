/**
 * Yonge Street side of the Eaton Centre between Queen Street and Trinity Way, from south to north: glass front with the way down to the subway, three
 * stores, the main gate halfway up under its glass vault, the stone fronts of 1999 with their arches and printed boards, the slate portal of
 * number 250 and the round corner at Trinity Way with the doors at the end of the lane. The ground floors with shops and rooms are in yonge-plan.ts; what
 * rises behind the fronts (garage, ramp, office tower, galleria) is in eaton-roof.ts.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import type { ScreenPanel } from '../../world/screens.ts';
import { FacadeStyle, PANES, rec, type BuildingRec } from './facade.ts';
import { Face, arch, archivolt, beam, boss, clean, doors, lerp, lookFrom, rect, sheet, slab, sweep } from './kit.ts';
import { GL, L } from './mats.ts';
import { DEEP, canopy, flagpole, front } from './openings.ts';
import { CASE, INK, banner, fit, lit, name, paint } from './signage.ts';
import { transitBand } from './square-things.ts';
import type { LandmarkDef, PropLight } from './types.ts';
import { Q, ROUND, Y } from './yonge-plan.ts';

const OX = 297, OZ = -690, wall = (z0: number, z1: number, x: number): Face => Face.from(x - OX, z0 - OZ, x - OX, z1 - OZ), P = (x: number, y: number, z: number): V3 => [x - OX, y, z - OZ];
const BEIGE = defineMaterial('lm.ey.beige', { color: [0.73, 0.67, 0.55], rough: 0.88, tex: 'limestone' }), PALE = defineMaterial('lm.ey.pale', { color: [0.83, 0.8, 0.72], rough: 0.8, tex: 'limestone' }), TAN = defineMaterial('lm.ey.tan', { color: [0.64, 0.53, 0.39], rough: 0.88, tex: 'limestone' }), BRICK = defineMaterial('lm.ey.brick', { color: [0.5, 0.27, 0.2], rough: 0.88, tex: 'brick_red' });
const SLATE = defineMaterial('lm.ey.slate', { color: [0.235, 0.262, 0.295], rough: 0.5, metal: 0.35 }), SEAM = paint('ey.seam', [0.1, 0.11, 0.125], 0.7), RUST = defineMaterial('lm.ey.rust', { color: [0.29, 0.175, 0.115], rough: 0.7 }), RIB = defineMaterial('lm.ey.rib', { color: [0.2, 0.118, 0.078], rough: 0.7 }), EDGE = lit('ey.edge', [0.97, 0.95, 0.86], 3), POLE = L.steelWhite, FRAME = L.panelWhite;

// ---- Queen Street to the main gate ---------------------------------------------------------------------------------------------------------------------
/** White steel and glass, two storeys, with the stair to the subway behind the doors. */
function glassFront(g: Geo, hi: boolean): void {
  const f = wall(Q.corner, Q.glass, Y.wall), W = f.len, n = 15; g.use(FRAME); slab(g, f, 0, 5, W, 5.7, 0, 0.3, 'l'); slab(g, f, 0, 10.8, W, 11.7, -0.6, 0.5, 'l'); if (!hi) return; slab(g, f, 0, 8.26, W, 8.42, 0, 0.12, 'lr');
  for (let i = 0; i <= n; i++) { const u = Math.min(W - 0.05, Math.max(0.05, (i * W) / n)); slab(g, f, u - 0.045, 5.7, u + 0.045, 10.8, 0, 0.34, 'tb'); } g.use(L.panelGrey); for (let i = 0; i < n; i++) slab(g, f, (i * W) / n + 0.045, 7.9, ((i + 1) * W) / n - 0.045, 8.26, 0, 0.05, 'lr');
  canopy(g, hi, f, 7.6, 21.4, 4.45, 2.1, 6, 1.1); doors(g, f, 9.6, 19.4, 2.6, 8, { frame: L.alu, glass: GL.lobby, pull: L.alu, d: 0.06, rail: 0.08, lite: true }); g.use(FRAME); slab(g, f, 9.4, 2.6, 19.6, 2.95, 0.02, 0.2);
  transitBand(g, f, 11.6, 3.16, 0.98, 0.16, 'QUEEN'); for (const u of [2.2, 24]) name(g, hi, f, 'sans', 'CF', u, 9.2, 0.75, CASE, { d: 0.36, depth: 0.05, center: true });
}
/** Brick store with three great arches. */
function brickFront(g: Geo, hi: boolean): void {
  const f = wall(Q.glass, Q.brick, Y.wall), W = f.len, w = W / 3, mid = [0.5, 1.5, 2.5].map((k) => k * w), seg = hi ? 12 : 5; front(g, hi, f, 0, 5.2, W, 14.9, BRICK, mid.map((u) => ({ loop: arch(u - 2.55, 6.4, u + 2.55, 10.3, 2.55, seg), n: 4, rows: [8.8, 9.6, 10.3] })), 13.2);
  g.use(PALE); slab(g, f, 0, 4.95, W, 5.5, 0, 0.14, 'lr'); slab(g, f, 0, 6.06, W, 6.4, 0, 0.16, 'lr'); for (const u of [0, w, 2 * w, W]) { const a = Math.max(0, u - 0.52), b = Math.min(W, u + 0.52); g.use(BRICK); slab(g, f, a, 6.4, b, 13.5, 0, 0.15, 'b'); g.use(PALE); slab(g, f, a - 0.05, 9.98, b + 0.05, 10.32, 0, 0.24); }
  if (hi) for (const u of mid) { g.use(L.bronze); slab(g, f, u - 2.47, 8.83, u + 2.47, 9.57, -DEEP, -DEEP + 0.05, 'lr'); g.use(PALE); archivolt(g, f, u, 10.32, 2.55, 0.4, 0.1, 14, 10.32, true); slab(g, f, u - 0.24, 12.75, u + 0.24, 13.5, 0, 0.2, 'b'); for (const s of [-1, 1]) boss(g, f, [[u + s * 3.2, 12.05], [u + s * 3.2 + 0.4, 12.45], [u + s * 3.2, 12.85], [u + s * 3.2 - 0.4, 12.45]], 0, 0.05); }
  sweep(g, [Y.wall - OX, Q.glass - OZ, Y.wall - OX, Q.brick - OZ], false, hi ? [[0, 13.5], [0.16, 13.6], [0.22, 13.85], [0.5, 13.98], [0.58, 14.3], [0.12, 14.4], [0.12, 14.95], [-0.42, 14.95]] : [[0, 13.5], [0.55, 14], [0.55, 14.3], [0.1, 14.95], [-0.42, 14.95]], 0, true); if (hi) { for (let i = 0; i < 30; i++) { const u = ((i + 0.5) / 30) * W; slab(g, f, u - 0.11, 13.62, u + 0.11, 13.92, 0.16, 0.42, 't'); } }
}
/** Glass box in a white frame, sun blades over the upper half. */
function louvreFront(g: Geo, hi: boolean): void {
  const f = wall(Q.brick, Q.louvre, Y.wall), W = f.len; g.use(FRAME); slab(g, f, 0, 5.2, 0.75, 13.1, -0.4, 0.8); slab(g, f, W - 0.75, 5.2, W, 13.1, -0.4, 0.8); slab(g, f, 0.75, 12.4, W - 0.75, 13.1, -0.4, 0.8, 'lr'); slab(g, f, 0.75, 5, W - 0.75, 5.6, 0, 0.8, 'lr');
  if (hi) { g.use(L.steelWhite); const n = 7; for (let i = 0; i <= n; i++) { const u = lerp(0.85, W - 0.85, i / n); slab(g, f, u - 0.035, 8.9, u + 0.035, 12.4, 0.36, 0.7, 'tb'); } for (let k = 0; k < 8; k++) { const v = 9 + k * 0.45; g.quad2(f.p(0.75, v, 0.72), f.p(W - 0.75, v, 0.72), f.p(W - 0.75, v + 0.09, 0.42), f.p(0.75, v + 0.09, 0.42)); } } else { g.use(L.steelWhite); for (const v of [9.4, 10.6, 11.8]) g.quad(f.p(0.75, v, 0.7), f.p(W - 0.75, v, 0.7), f.p(W - 0.75, v + 0.3, 0.7), f.p(0.75, v + 0.3, 0.7)); }
  for (const [k, kind] of [[0.2, 'canada'], [0.5, 'toronto'], [0.8, 'canada']] as const) flagpole(g, hi, P(Y.wall + 0.35, 13.1, lerp(Q.brick, Q.louvre, k)), 5.4, kind);
}
/** Stone store with two rows of square windows. */
function stoneFront(g: Geo, hi: boolean): void {
  const f = wall(Q.louvre, Q.gateS, Y.wall), W = f.len, w = W / 4, at = [0, 1, 2, 3].map((i) => (i + 0.5) * w); front(g, hi, f, 0, 5.2, W, 15.4, BEIGE, at.flatMap((u) => [{ loop: rect(u - 2.05, 6, u + 2.05, 9.2), n: 3, rows: [8.3] }, { loop: rect(u - 2.05, 10.1, u + 2.05, 13.3), n: 3, rows: [12.4] }]), 13.6);
  g.use(PALE); slab(g, f, 0, 4.95, W, 5.45, 0, 0.16, 'lr'); slab(g, f, 0, 14, W, 14.3, 0, 0.12, 'lr'); if (hi) for (const u of at) for (const v of [6, 10.1]) { slab(g, f, u - 2.2, v - 0.2, u + 2.2, v, 0, 0.14); slab(g, f, u - 2.2, v + 3.2, u + 2.2, v + 3.42, 0, 0.08); slab(g, f, u - 0.2, v + 3.2, u + 0.2, v + 3.55, 0.08, 0.14, 'b'); }
  g.use(BEIGE); for (let i = 0; i <= 4; i++) { const u = i * w, a = Math.max(0, u - 0.42), b = Math.min(W, u + 0.42); slab(g, f, a, 5.45, b, 14, 0, 0.18, 'b'); if (hi) { g.use(PALE); slab(g, f, a - 0.06, 13.5, b + 0.06, 13.8, 0, 0.26); g.use(BEIGE); } }
  g.use(PALE); sweep(g, [Y.wall - OX, Q.louvre - OZ, Y.wall - OX, Q.gateS - OZ], false, [[0, 14.6], [0.2, 14.75], [0.62, 14.95], [0.66, 15.2], [0.1, 15.3], [0.1, 15.85], [-0.42, 15.85]], 0, true);
}

// ---- the main gate --------------------------------------------------------------------------------------------------------------------------------------
const GATE = { u0: 4.3, u1: 24.7, spring: 13.2, rise: 4.3 } as const;
/** Two stone pylons, between them a wall of glass under a white arch; its vault runs back over the hall. */
function gate(g: Geo, hi: boolean): void {
  const f = wall(Q.gateS, Q.gateN, Y.gate), W = f.len, { u0, u1, spring, rise } = GATE, seg = hi ? 16 : 8, head = arch(u0, 5.2, u1, spring, rise, seg).slice(2), R = (((u1 - u0) / 2) ** 2 + rise * rise) / (2 * rise), top = 17.2;
  for (const [a, b] of [[0, u0], [u1, W]] as const) { g.use(BEIGE); const back = f.back(-1.6), z = -1.6; slab(g, f, a || -0.012, 0.1, b === W ? W + 0.012 : b, top, z, 0.35); g.quad(back.p(W - b, 5.2), back.p(W - a, 5.2), back.p(W - a, top), back.p(W - b, top)); g.use(L.graniteDark); slab(g, f, a - 0.05, 0.1, b + 0.05, 1.25, -0.2, 0.42); g.use(PALE); slab(g, f, a - 0.12, 15.9, b + 0.12, 16.35, z, 0.55); slab(g, f, a - 0.18, top, b + 0.18, top + 0.4, z - 0.1, 0.6); slab(g, f, a - 0.06, 4.75, b + 0.06, 5.2, z, 0.45);
    if (hi) for (const v of [2.4, 3.55, 6.4, 7.6, 8.8, 10, 11.2, 12.4, 13.6, 14.8]) { g.use(SEAM); g.quad(f.p(a, v - 0.015, 0.354), f.p(b, v - 0.015, 0.354), f.p(b, v + 0.015, 0.354), f.p(a, v + 0.015, 0.354)); } }
  // glass between them: upright panes by the city's shader up to the spring, the head of the arch and the vault here
  g.use(GL.clear); sheet(g, f, [[u0, spring], [u1, spring], ...[...head].slice(1, -1)], [], -DEEP); const deep = -9.6; for (let i = 0; i + 1 < head.length; i++) { const a = head[i]!, b = head[i + 1]!; g.quad(f.p(a[0], a[1], -DEEP), f.p(a[0], a[1], deep), f.p(b[0], b[1], deep), f.p(b[0], b[1], -DEEP)); }
  // white arch truss in front, ribs over the vault, posts and rails of the glass wall
  const at = (k: number, r: number): V2 => { const a = Math.asin((u1 - u0) / 2 / R) * (2 * k - 1), cu = (u0 + u1) / 2, cv = spring + rise - R; return [cu + Math.sin(a) * (R + r), cv + Math.cos(a) * (R + r)]; }; g.use(POLE); const N = hi ? 18 : 6;
  for (let i = 0; i < N; i++) for (const [r, t, d] of [[0.1, 0.26, 0.2], [1.05, 0.2, 0.2]] as const) { if (r > 1 && (i < 1 || i >= N - 1)) continue; const a = at(i / N, r), b = at((i + 1) / N, r); beam(g, f.p(a[0], a[1], d), f.p(b[0], b[1], d), t, t, [f.nx, 0, f.nz], false); if (hi && r > 1) { const c = at(i / N, 0.1), e = at((i + 1) / N, 0.1); beam(g, f.p(a[0], a[1], d), f.p(e[0], e[1], d), 0.1, 0.1, [f.nx, 0, f.nz], false); beam(g, f.p(a[0], a[1], d), f.p(c[0], c[1], d), 0.1, 0.1, [f.nx, 0, f.nz], false); } }
  for (let k = 1; k <= (hi ? 6 : 2); k++) { const d = lerp(-DEEP, deep, k / (hi ? 6 : 2)); for (let i = 0; i < head.length - 1; i++) { const a = head[i]!, b = head[i + 1]!; g.quad(f.p(a[0], a[1] + 0.03, d + 0.07), f.p(a[0], a[1] + 0.03, d - 0.07), f.p(b[0], b[1] + 0.03, d - 0.07), f.p(b[0], b[1] + 0.03, d + 0.07)); } }
  if (hi) { for (let i = 0; i < head.length - 1; i += 2) { const a = head[i]!; slab(g, f, a[0] - 0.04, a[1] - 0.01, a[0] + 0.04, a[1] + 0.05, deep, -DEEP, 'b'); }
    for (let i = 1; i < 9; i++) { const u = lerp(u0, u1, i / 9), v = spring + rise - R + Math.sqrt(R * R - (u - (u0 + u1) / 2) ** 2); slab(g, f, u - 0.06, 5.2, u + 0.06, v, -DEEP, 0.02, 'tb'); } for (const v of [7.7, 9.55, 11.4, 13.25, 15.1]) { const k = v > spring ? Math.sqrt(R * R - (v - (spring + rise - R)) ** 2) : (u1 - u0) / 2, c = (u0 + u1) / 2; slab(g, f, c - k, v - 0.05, c + k, v + 0.05, -DEEP, -0.05, 'lr'); } }
  // name over the doors, glass roof over the pavement, flags
  const c = (u0 + u1) / 2; g.use(CASE); slab(g, f, u0 + 1.1, 5.25, u1 - 1.1, 7.35, -0.1, 0.42); fit(g, hi, f, 'sans', 'CF Toronto Eaton Centre', u0 + 1.9, u1 - 1.9, 5.75, 1.36, INK.white, { d: 0.42, depth: 0.08 }); canopy(g, hi, f, u0 + 0.4, u1 - 0.4, 4.5, 2.05, 8, 0.62);
  if (hi) { doors(g, f, c - 6.3, c + 6.3, 2.7, 10, { frame: L.alu, glass: GL.lobby, pull: L.alu, d: 0.06, rail: 0.08, lite: true }); g.use(FRAME); slab(g, f, c - 6.5, 2.7, c + 6.5, 3.05, 0.02, 0.2); }
  for (const [u, k] of [[1.2, 'canada'], [3.1, 'toronto'], [W - 3.1, 'toronto'], [W - 1.2, 'canada']] as const) flagpole(g, hi, f.p(u, top + 0.4, -0.6), 5.6, k);
}

// ---- stone fronts of 1999 --------------------------------------------------------------------------------------------------------------------------------
const PANELS: ScreenPanel[] = [];
/** Two arched windows, then the high pavilion with its arched board between two more. */
function archFronts(g: Geo, hi: boolean): void {
  const s = wall(Q.gateN, Q.small, Y.stone), f = wall(Q.small, Q.arch, Y.stone), W = f.len, seg = hi ? 10 : 4, win = (u: number, v: number, w: number) => ({ loop: arch(u - w / 2, v, u + w / 2, v + 2.9, w / 2, seg), n: 3, rows: [v + 1.45, v + 2.9] });
  front(g, hi, s, 0, 5.2, s.len, 13, BEIGE, [win(3.3, 6.9, 2.7), win(9, 6.9, 2.7)], 11.4); front(g, hi, f, 0, 5.2, W, 13.9, BEIGE, [win(2.35, 6.9, 2.5), win(W - 2.35, 6.9, 2.5)], 11.4); const c = W / 2, r = 4.55, sp = 12.6;
  if (hi) for (const [w, us] of [[s, [3.3, 9]], [f, [2.35, W - 2.35]]] as const) for (const u of us) { g.use(PALE); archivolt(g, w, u, 9.8, w === s ? 1.35 : 1.25, 0.3, 0.09, 10, 6.9, true); slab(g, w, u - 1.75, 6.62, u + 1.75, 6.9, 0, 0.16); slab(g, w, u - 0.17, 10.95, u + 0.17, 11.65, 0, 0.17); }
  g.use(PALE); slab(g, s, 0, 11.9, s.len, 12.3, 0, 0.16, 'lr'); slab(g, s, 0, 13, s.len, 13.3, -0.5, 0.2); slab(g, f, 0, 12.1, c - r - 0.6, 12.55, 0, 0.18); slab(g, f, c + r + 0.6, 12.1, W, 12.55, 0, 0.18); slab(g, f, 0, 13.9, c - r - 0.6, 14.25, -0.5, 0.26); slab(g, f, c + r + 0.6, 13.9, W, 14.25, -0.5, 0.26); for (const w of [s, f]) slab(g, w, 0, 4.95, w.len, 5.4, 0, 0.14, 'lr');
  // the pavilion: stone, white moulding round its head, black board with a round top
  const out = arch(c - r - 0.6, 5.4, c + r + 0.6, sp, r + 0.2, hi ? 16 : 7), inn = arch(c - 3.45, 7.2, c + 3.45, 13.1, 3.05, hi ? 14 : 6); g.use(BEIGE); boss(g, f, out, 0, 0.32); { const b = f.back(-0.42), m = out.map(([u, v]): V2 => [W - u, Math.max(11.4, v)]).reverse(); sheet(g, b, m, []); } if (hi) { g.use(PALE); const o = arch(c - r - 0.62, sp - 0.02, c + r + 0.62, sp, r + 0.22, 16).slice(2), i = arch(c - r - 0.12, sp - 0.02, c + r + 0.12, sp, r - 0.28, 16).slice(2); for (let k = 0; k + 1 < o.length; k++) { const a = o[k]!, b = o[k + 1]!, p = i[k]!, q = i[k + 1]!; g.quad(f.p(q[0], q[1], 0.5), f.p(p[0], p[1], 0.5), f.p(a[0], a[1], 0.5), f.p(b[0], b[1], 0.5)); g.quad(f.p(b[0], b[1], 0.5), f.p(a[0], a[1], 0.5), f.p(a[0], a[1], -0.42), f.p(b[0], b[1], -0.42)); g.quad(f.p(p[0], p[1], 0.5), f.p(q[0], q[1], 0.5), f.p(q[0], q[1], 0.32), f.p(p[0], p[1], 0.32)); } }
  g.use(CASE); boss(g, f, inn, 0.32, 0.44); PANELS.push(banner(g, false, f, c - 3.2, 7.45, c + 3.2, 13.35, 0.44, 0.6, 48 + 9, OX, OZ, 0.12, false)); name(g, hi, f, 'sans', 'CF', c, 14.05, 0.95, INK.white, { d: 0.46, depth: 0.05, center: true });
}
/** Long board over a row of round-headed windows, ribbed white roof on top. */
function boardFront(g: Geo, hi: boolean): void {
  const f = wall(Q.arch, Q.board, Y.stone), W = f.len, n = 9, seg = hi ? 8 : 3, us = Array.from({ length: n }, (_, i) => 1.75 + i * ((W - 3.5) / (n - 1))); front(g, hi, f, 0, 5.2, W, 13, TAN, us.map((u) => ({ loop: arch(u - 1, 5.25, u + 1, 5.3, 1, seg), n: 4, rows: [] })), 10.4);
  if (hi) { g.use(PALE); for (const u of us) archivolt(g, f, u, 5.3, 1, 0.2, 0.07, 8, 5.3, true); slab(g, f, 0, 5.18, W, 5.32, 0, 0.09, 'lr'); } g.use(PALE); slab(g, f, 0, 6.75, W, 7.05, 0, 0.2, 'lr'); slab(g, f, -0.01, 12.85, W + 0.01, 13.2, -0.43, 0.25);
  PANELS.push(banner(g, hi, f, 1.4, 7.4, W - 1.4, 12.6, 0.02, 0.34, 48 + 4, OX, OZ, 0.2)); g.use(L.steelWhite); slab(g, f, -0.1, 14.55, W + 0.1, 14.72, -6.6, 1.1); if (hi) { for (let u = 0.3; u < W; u += 0.62) slab(g, f, u - 0.04, 14.72, u + 0.04, 14.8, -6.6, 1.08, 'b'); } for (let i = 0; i <= 5; i++) { const u = lerp(0.5, W - 0.5, i / 5); beam(g, f.p(u, 13.1, -0.2), f.p(u, 14.6, 0.75), 0.12, 0.12, [0, 1, 0], false); beam(g, f.p(u, 13.1, -0.2), f.p(u, 14.6, -1.6), 0.12, 0.12, [0, 1, 0], false); beam(g, f.p(u, 10.3, -6.3), f.p(u, 14.6, -6.3), 0.16, 0.16, [1, 0, 0], false); }
}
/** Low link between the long board and the portal, with a poster between two dark windows. */
function lowFront(g: Geo, hi: boolean): void {
  const f = wall(Q.board, Q.slate, Y.stone), W = f.len; front(g, hi, f, 0, 5.2, W, 8.75, BEIGE, [{ loop: rect(0.7, 5.5, 3.1, 8.1), n: 2, rows: [7.2] }, { loop: rect(W - 3.1, 5.5, W - 0.7, 8.1), n: 2, rows: [7.2] }], 8.4); g.use(PALE); slab(g, f, -0.01, 8.6, W + 0.01, 8.95, -0.45, 0.16); slab(g, f, 0, 4.95, W, 5.35, 0, 0.12, 'lr'); PANELS.push(banner(g, false, f, W / 2 - 2.7, 5.45, W / 2 + 2.7, 8.4, 0.02, 0.16, 48 + 13, OX, OZ, 0.1, false));
}

// ---- number 250 and Trinity Way ----------------------------------------------------------------------------------------------------------------------------
const CURVE = (n: number, d = 0): number[] => [Y.slate + d, Q.slateN, ...Array.from({ length: n + 1 }, (_, i) => { const a = (-Math.PI / 2) * (i / n); return [ROUND.x + Math.cos(a) * (ROUND.r + d), ROUND.z + Math.sin(a) * (ROUND.r + d)]; }).flat(), Y.in, Q.way - d].map((v, i) => (i % 2 ? v - OZ : v - OX));
/** Slate frame round a deep recess with the number in light, beside it the brown ribbed corner. */
function portal(g: Geo, hi: boolean): void {
  const f = wall(Q.slate, Q.slateN, Y.slate), W = f.len, a = Q.slate - Q.slot0, b = Q.slate - Q.slot1, head = 7.4, top = 10.6, deep = Y.deep - Y.slate; g.use(SLATE); slab(g, f, 0, 0.1, a, top, 0, 0.12, 't'); slab(g, f, b, 0.1, W, top, 0, 0.12, 't'); slab(g, f, a, head, b, top, deep, 0.12, 'lrt'); slab(g, f, 0, top, W, top + 0.12, -11, 0.18);
  g.quad(f.p(a, 5.2, 0.12), f.p(a, 5.2, deep), f.p(a, head, deep), f.p(a, head, 0.12)); g.quad(f.p(b, 5.2, deep), f.p(b, 5.2, 0.12), f.p(b, head, 0.12), f.p(b, head, deep)); { const k = f.back(-11); g.quad(k.p(0, 5.2), k.p(W, 5.2), k.p(W, top), k.p(0, top)); const s = Face.from(Y.in - OX, Q.slate - OZ, Y.slate - OX, Q.slate - OZ); g.quad(s.p(0, 8.6), s.p(s.len, 8.6), s.p(s.len, top), s.p(0, top)); }
  if (hi) { g.use(SEAM); for (let u = 0.6; u < W; u += 0.6) { const v0 = u > a && u < b ? head : 0.3; g.quad(f.p(u - 0.012, v0, 0.124), f.p(u + 0.012, v0, 0.124), f.p(u + 0.012, top, 0.124), f.p(u - 0.012, top, 0.124)); } }
  g.use(EDGE); slab(g, f, a - 0.09, 0.15, a, head + 0.09, 0.12, 0.15, 'tb'); slab(g, f, b, 0.15, b + 0.09, head + 0.09, 0.12, 0.15, 'tb'); slab(g, f, a, head, b, head + 0.09, 0.12, 0.15, 'lr');
  // canopy out of grey glass over doors and shop, the number standing on it
  const u0 = a + 0.25, u1 = b - 0.25; g.use(GL.rail); g.quad2(f.p(u0, 4.35, 0.95), f.p(u1, 4.35, 0.95), f.p(u1, 4.75, deep + 0.02), f.p(u0, 4.75, deep + 0.02)); g.use(SLATE); beam(g, f.p(u0, 4.3, 0.95), f.p(u1, 4.3, 0.95), 0.12, 0.24); if (hi) for (let i = 0; i <= 6; i++) { const u = lerp(u0 + 0.06, u1 - 0.06, i / 6); beam(g, f.p(u, 4.72, deep), f.p(u, 4.27, 0.9), 0.08, 0.12, [0, 1, 0], false); }
  name(g, hi, f, 'black', '250', b - 4.4, 4.44, 1.9, INK.white, { d: 0.86, depth: 0.16, center: true }); if (hi) { doors(g, f.sub(a, a + 9, 0, deep), 2, 7, 2.6, 4, { frame: L.frameDark, glass: GL.lobby, pull: L.alu, d: 0.06, rail: 0.08 }); g.use(SLATE); slab(g, f.sub(a, a + 9, 0, deep), 1.9, 2.6, 7.1, 3, 0.02, 0.16); }
  // brown corner
  const path = CURVE(hi ? 10 : 4), len = (p: number[]) => { let s = 0; for (let i = 2; i < p.length; i += 2) s += Math.hypot(p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!); return s; }; g.use(RUST); sweep(g, path, false, [[0, 4.75], [0.14, 4.75], [0.14, 9.7], [-0.4, 9.7]], 0, true); g.cap([...CURVE(hi ? 10 : 4, -0.3), Y.in - OX, Q.slateN - OZ], 9.4);
  if (hi) { g.use(RIB); let u = 0.15; const pts = path; let acc = 0; for (let i = 0; i + 3 < pts.length; i += 2) { const s = Face.from(pts[i]!, pts[i + 1]!, pts[i + 2]!, pts[i + 3]!); while (u < acc + s.len) { slab(g, s, u - acc - 0.035, 4.75, u - acc + 0.035, 9.7, 0.14, 0.2, 'tb'); u += 0.3; } acc += s.len; } } void len;
  const e = wall(Q.slateN, ROUND.z, Y.slate); g.use(CASE); slab(g, e, 2.1, 5.3, 4.75, 9, 0.14, 0.42); PANELS.push(banner(g, false, e, 2.15, 5.35, 4.7, 8.95, 0.42, 0.5, 48 + 11, OX, OZ, 0.1, false));
  if (hi) for (const [x, z] of [[296.46, -799.2], [295, -802.7], [292.4, -805]] as const) { g.use(CASE); g.box(x + 0.1 - OX, 4.95, z - OZ, 0.24, 0.3, 0.24); g.use(EDGE); g.box(x + 0.1 - OX, 4.78, z - OZ, 0.16, 0.04, 0.16, 'Y'); }
}
/** Doors of the mall at the end of the lane between number 250 and the store north of it, under a wall of glass. */
function lane(g: Geo, hi: boolean): void {
  const f = Face.from(273.3 - OX, Q.way - OZ, 273.3 - OX, -816.9 - OZ), W = f.len; g.use(GL.clear); sheet(g, f, rect(0.4, 5.6, W - 0.4, 15.4), [], 0.05); g.use(FRAME); slab(g, f, 0, 5, 0.45, 16.6, 0, 0.35); slab(g, f, W - 0.45, 5, W, 16.6, 0, 0.35); slab(g, f, 0.45, 15.3, W - 0.45, 16.6, 0, 0.35, 'lr'); g.use(CASE); slab(g, f, 0.45, 4.6, W - 0.45, 5.95, 0, 0.4);
  fit(g, hi, f, 'sans', 'CF Toronto Eaton Centre', 0.9, W - 0.9, 4.95, 0.74, INK.white, { d: 0.4, depth: 0.05 }); if (!hi) return; g.use(L.steelWhite); for (let i = 1; i < 6; i++) { const u = lerp(0.45, W - 0.45, i / 6); slab(g, f, u - 0.05, 5.95, u + 0.05, 15.3, 0.05, 0.22, 'tb'); } for (const v of [8.3, 10.65, 13]) slab(g, f, 0.45, v - 0.05, W - 0.45, v + 0.05, 0.05, 0.18, 'lr');
  doors(g, f, 1.6, W - 1.6, 2.6, 6, { frame: L.alu, glass: GL.lobby, pull: L.alu, d: 0.06, rail: 0.08, lite: true }); g.use(FRAME); slab(g, f, 1.4, 2.6, W - 1.4, 2.95, 0.02, 0.2);
}

function records(): BuildingRec[] {
  const o = { use: 3, trim: [190, 192, 190] as [number, number, number], tier: 1 as const }, dark: [number, number, number] = [64, 80, 88], back = 288.2;
  const v = (z0: number, z1: number, x: number, y1: number, wallC: [number, number, number], more: Partial<BuildingRec>): BuildingRec => rec([back, z1 + 0.02, back, z0 - 0.02, x, z0 - 0.02, x, z1 + 0.02], 5.2, y1, FacadeStyle.GlassCurtain, { ...o, wall: wallC, glass: dark, skin: PANES, ...more });
  const st: [number, number, number] = [190, 176, 146], s = Y.stone - DEEP;
  return [
    v(Q.corner, Q.glass, Y.wall - 0.02, 11.1, [208, 210, 208], { glass: [92, 118, 124], floorH: 3, bayW: 1.907, seed: 101, skin: { mull: 'thin', gloss: 4, spandrel: 0 } }), v(Q.glass, Q.brick, Y.wall - DEEP, 13.2, [140, 86, 68], { floorH: 4, bayW: 7.67, seed: 102 }), v(Q.brick, Q.louvre, Y.wall + 0.34, 12.8, [208, 210, 208], { glass: [96, 120, 126], floorH: 3.8, bayW: 1.93, seed: 103, skin: { mull: 'thin', gloss: 4, spandrel: 0.25 } }), v(Q.louvre, Q.gateS, Y.wall - DEEP, 13.6, st, { floorH: 4.2, bayW: 5.75, seed: 104 }),
    v(Q.gateS - GATE.u0, Q.gateN + (29 - GATE.u1), Y.gate - DEEP, GATE.spring, [208, 210, 208], { glass: [86, 108, 112], floorH: 2.67, bayW: 2.27, seed: 105, hall: undefined }), v(Q.gateN, Q.arch, s, 11.4, st, { floorH: 6.2, bayW: 6.15, seed: 106 }), v(Q.arch, Q.board, s, 10.4, [170, 146, 112], { floorH: 5.2, bayW: 2.5, seed: 107 }), v(Q.board, Q.slate, s, 8.4, st, { floorH: 3.2, bayW: 3.2, seed: 108 }),
    rec([Y.in, Q.slateN, Y.in, Q.slate, Y.deep, Q.slate, Y.deep, Q.slateN], 5.2, 7.5, FacadeStyle.GlassCurtain, { ...o, wall: [90, 96, 102], glass: [58, 70, 76], trim: [58, 61, 66], floorH: 2.3, bayW: 2.1, seed: 109, skin: PANES }),
  ];
}
function build() {
  PANELS.length = 0; const hi = new Geo(), lo = new Geo(); for (const [g, h] of [[lo, false], [hi, true]] as const) { PANELS.length = 0; for (const part of [glassFront, brickFront, louvreFront, stoneFront, gate, archFronts, boardFront, lowFront, portal, lane]) part(g, h); }
  const down = (x: number, y: number, z: number, intensity: number, range: number, color: [number, number, number] = [1, 0.9, 0.74]): PropLight => ({ pos: P(x, y, z), color, intensity, range, dir: [0, -1, 0], cone: 1.4 });
  return { geo: clean(hi), far: clean(lo), buildings: records(), solid: [], lights: [down(299.2, 4.2, -683.9, 30, 13), down(298.2, 4.1, -586, 22, 11), down(296, 4.2, -776, 24, 11), down(294.6, 4.7, -803.6, 14, 9), down(275.6, 4.4, -811.4, 20, 11), { pos: P(301.4, 7.2, -683.9), color: [1, 0.95, 0.86] as V3, intensity: 26, range: 16, dir: [-1, 0.25, 0] as V3, cone: 1.3 }] };
}
/** Printed boards of the stone fronts, for the light on them. */
export const EATON_YONGE_PANELS: readonly ScreenPanel[] = (() => { build(); return [...PANELS]; })();
export const eatonYonge: LandmarkDef = {
  id: 'eaton-yonge', name: 'CF Toronto Eaton Centre, Yonge Street', blurb: 'The long street side of the Eaton Centre: glass, brick and stone fronts from Queen Street to Trinity Way, with the main gate under a glass vault and the portal of number 250.',
  x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(318, -660, 298, -690), build,
};
