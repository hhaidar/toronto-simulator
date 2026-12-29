/**
 * The Royal, 608 College Street, opened in 1939 as the Pylon, by Benjamin Swartz: tan brick with fluted concrete caps that curves inwards to a black and grey middle, a tall lantern of glass blocks, and before
 * it the blue sign with the crown. Below them a broad curved marquee over a lobby of dark blue tiles, a shop on either side, the plain hall behind. Plan after OpenStreetMap, heights after the City's
 * survey and photographs (docs/credits/north-west.md). The films on the boards and the shops are nobody's in particular.
 */
import { Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { CH } from './church-kit.ts';
import { Face, TAU, beam, clean, lerp, lookFrom, rect, reveal, sheet, shift, slab, text } from './kit.ts';
import { GL, L } from './mats.ts';
import { BULB, DARK, GILT, GLOW, NEON, OPAL, bill, leaves } from './playhouse.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -2326.92, OZ = -1646.85, S = (r: number[]): number[] => shift(r, -OX, -OZ);
const BRICK = CH.tan, STONE = M.concrete, BLACK = L.graniteDark, BLUE = defineMaterial('lm.royal.blue', { color: [0.025, 0.07, 0.33], rough: 0.35, emissive: [0.03, 0.1, 0.6], emit: 0.7, channel: Emit.Night }), TILE = defineMaterial('lm.royal.tile', { color: [0.03, 0.05, 0.15], rough: 0.2 });
/** Front from west to east: 20 m; its middle, the parapet of the wings, black shoulders and concrete middle, top of the lantern; how far the middle stands back; soffit and top of the marquee. */
const f = Face.from(-10, 0, 10, 0), C = 10, WING = 8.9, SHOULDER = 10.3, MID = 11.1, PYLON = 12.7, IN = 1.15, LOW = 3.4, HIGH = 5.45, ROOF = 6.8;
/** Lobby below the marquee. */
const LA = 5.15, LB = 14.85, DEEP = 2.3;

function wings(g: Geo, hi: boolean): void {
  for (const s of [-1, 1]) {
    const X = (u: number): number => C + s * (C - u), R = (a: number, v0: number, b: number, v1: number): V2[] => rect(Math.min(X(a), X(b)), v0, Math.max(X(a), X(b)), v1), wins = [1.45, 4.85].map((u) => R(u - 0.42, 5.35, u + 0.42, 7.15));
    g.use(BRICK); sheet(g, f, R(0, LOW, 6.2, WING - 0.45), hi ? wins : []); for (const w of wins) { if (!hi) { g.use(GL.warm); sheet(g, f, w, [], 0.04); continue; } g.use(STONE); reveal(g, f, w, 0, -0.16); g.use(GL.warm); sheet(g, f, w, [], -0.16); g.use(M.paintWhite); const [a, b] = [w[0]![0], w[1]![0]]; slab(g, f, a, 6.2, b, 6.28, -0.16, -0.1, 'lr'); slab(g, f, a, 5.35, a + 0.06, 7.15, -0.16, -0.1, 'tb'); slab(g, f, b - 0.06, 5.35, b, 7.15, -0.16, -0.1, 'tb'); g.use(STONE); slab(g, f, a - 0.08, 5.22, b + 0.08, 5.35, 0, 0.1); }
    // the quarter turn back to the middle
    const n = hi ? 7 : 3, q = (i: number, v: number): V3 => { const t = (i / n) * (Math.PI / 2); return f.p(X(6.2 + Math.sin(t) * IN * 0.72), v, -IN + Math.cos(t) * IN); }; const turn = (v0: number, v1: number): void => { for (let i = 0; i < n; i++) if (s < 0) g.quad(q(i, v0), q(i + 1, v0), q(i + 1, v1), q(i, v1)); else g.quad(q(i + 1, v0), q(i, v0), q(i, v1), q(i + 1, v1)); }; g.use(BRICK); turn(LOW, WING - 0.45);
    // piers with stepped, fluted caps; courses that stand out between them; the coping
    const at = [0.35, 2.55, 3.75, 5.85]; g.use(STONE); sheet(g, f, R(0, WING - 0.45, 6.2, WING - 0.25)); turn(WING - 0.45, WING - 0.25);
    if (hi) { for (const u of at) { g.use(BRICK); slab(g, f, ...pq(X(u - 0.32), LOW + 2, X(u + 0.32), WING - 1.1), 0, 0.12, 'tb'); g.use(STONE); slab(g, f, ...pq(X(u - 0.34), WING - 1.1, X(u + 0.34), WING), 0, 0.17, ''); slab(g, f, ...pq(X(u - 0.24), WING, X(u + 0.24), WING + 0.14), -0.3, 0.13, ''); for (const e of [-0.17, 0, 0.17]) slab(g, f, X(u + e) - 0.05, WING - 1.35, X(u + e) + 0.05, WING + 0.02, 0.17, 0.23); }
      g.use(BRICK); for (const [a, b] of [[0.72, 2.18], [4.12, 5.48]] as const) for (let k = 0; k < 5; k++) slab(g, f, ...pq(X(a), 7.45 + k * 0.2, X(b), 7.55 + k * 0.2), 0, 0.045, 'lr'); for (let k = 0; k < 14; k++) slab(g, f, ...pq(X(2.9), 5.5 + k * 0.23, X(3.4), 5.61 + k * 0.23), 0, 0.045, 'lr'); }
    else for (const u of at) slab(g, f, ...pq(X(u - 0.34), WING - 1.1, X(u + 0.34), WING + 0.1), 0, 0.17, '');
    // back and top of the parapet
    const b = f.back(-0.4), u0 = 20 - Math.max(X(0), X(6.4)), u1 = 20 - Math.min(X(0), X(6.4)); g.use(BRICK); sheet(g, b, rect(u0, s < 0 ? 3.2 : ROOF, u1, WING - 0.25)); g.use(STONE); const a = Math.min(X(0), X(6.3)), c = Math.max(X(0), X(6.3)); g.quad(f.p(a, WING - 0.25, 0), f.p(c, WING - 0.25, 0), f.p(c, WING - 0.25, -0.4), f.p(a, WING - 0.25, -0.4));
    const e = Face.from(s < 0 ? 10 : -10, s < 0 ? 0 : -0.4, s < 0 ? 10 : -10, s < 0 ? -0.4 : 0); g.use(BRICK); sheet(g, e, rect(0, 3.2, e.len, WING - 0.25)); shop(g, hi, s);
  }
}
/** Rectangle between two places on the wall, whichever is further left. */
function pq(a: number, v0: number, b: number, v1: number): [number, number, number, number] { return [Math.min(a, b), v0, Math.max(a, b), v1]; }

/** Shop beside the lobby: plain board, glass with light behind it, a door. */
function shop(g: Geo, hi: boolean, s: number): void {
  const X = (u: number): number => (s < 0 ? 20 - u : u), R = (a: number, v0: number, b: number, v1: number): V2[] => rect(Math.min(X(a), X(b)), v0, Math.max(X(a), X(b)), v1); g.use(TILE); if (hi) { slab(g, f, ...pq(X(0), 0, X(0.35), LOW), -0.3, 0, 'tb'); slab(g, f, ...pq(X(4.75), 0, X(LA), LOW), -0.3, 0, 'tb'); } else { sheet(g, f, R(0, 0, 0.35, LOW)); sheet(g, f, R(4.75, 0, LA, LOW)); }
  g.use(GL.lobby); sheet(g, f, R(0.35, 0.15, 4.75, 2.75), [], hi ? -0.25 : 0); g.use(DARK); sheet(g, f, R(0.35, 2.75, 4.75, LOW), [], hi ? -0.02 : 0); g.use(s < 0 ? L.panelWhite : BLUE); slab(g, f, ...pq(X(0.2), 3.2, X(4.8), 4.35), 0, 0.22, ''); if (!hi) return;
  g.use(L.alu); for (const u of [0.35, 1.7, 2.9, 3.85, 4.68]) slab(g, f, ...pq(X(u), 0.15, X(u + 0.07), 2.75), -0.25, -0.16, 'tb'); slab(g, f, ...pq(X(0.35), 0.15, X(2.9), 0.55), -0.25, -0.14, 'lrb'); slab(g, f, ...pq(X(3.85), 0.15, X(4.75), 0.55), -0.25, -0.14, 'lrb'); slab(g, f, ...pq(X(0.35), 2.2, X(4.75), 2.28), -0.25, -0.17, 'lr'); slab(g, f, ...pq(X(3.72), 0.95, X(3.76), 1.5), -0.25, -0.12, ''); g.use(DARK); { const [a, , b] = pq(X(0.35), 0, X(4.75), 0); g.quad(f.p(a, 2.75, -0.25), f.p(b, 2.75, -0.25), f.p(b, 2.75, 0), f.p(a, 2.75, 0)); }
}

/** Black shoulders, the concrete middle, the lantern of glass blocks and the sign that stands out from it. */
function middle(g: Geo, hi: boolean): void {
  const m = f.sub(0, 20, 0, -IN), a = 6.05, b = 13.95, r = 0.95, n = hi ? 6 : 2, top: V2[] = []; for (let i = 0; i <= n; i++) { const t = (i / n) * (Math.PI / 2); top.push([b - r + Math.cos(t) * r, SHOULDER - r + Math.sin(t) * r]); } for (let i = 0; i <= n; i++) { const t = Math.PI / 2 + (i / n) * (Math.PI / 2); top.push([a + r + Math.cos(t) * r, SHOULDER - r + Math.sin(t) * r]); }
  const all: V2[] = [[a, LOW], [b, LOW], ...top]; g.use(STONE); sheet(g, m, all); for (let i = 1; i + 1 < all.length; i++) { const [p, q] = [all[i]!, all[i + 1]!]; g.quad(m.p(p[0], p[1], 0), m.p(p[0], p[1], -0.5), m.p(q[0], q[1], -0.5), m.p(q[0], q[1], 0)); } { const p = all[all.length - 1]!; g.quad(m.p(p[0], p[1], 0), m.p(p[0], p[1], -0.5), m.p(a, LOW, -0.5), m.p(a, LOW, 0)); } sheet(g, m.back(-0.5), all.map(([u, v]): V2 => [20 - u, Math.max(v, ROOF)]).reverse());
  slab(g, m, 8.3, LOW, 11.7, MID, -0.5, 0.18, 'b'); sheet(g, m.back(-0.5), rect(8.3, ROOF, 11.7, MID)); if (hi) for (const u of [8.42, 8.62, 11.3, 11.5]) slab(g, m, u, 9.6, u + 0.08, MID + 0.02, 0.18, 0.24);
  for (const s of [-1, 1]) { const c0 = C + s * 2.72, w = 0.92, sh: V2[] = hi ? inner(c0 - w, c0 + w, s) : rect(c0 - w, LOW, c0 + w, SHOULDER - 0.25); g.use(BLACK); sheet(g, m, sh, [], 0.03); g.use(L.panelWhite); slab(g, m, c0 - 0.06, 5.6, c0 + 0.06, 9.45, 0.03, 0.12, ''); if (hi) for (let k = 0; k < 3; k++) slab(g, m, c0 - 0.27, 9.45 + k * 0.17, c0 + 0.27, 9.55 + k * 0.17, 0.03, 0.12, ''); }
  // lantern: half round, seven courses of blocks, a smaller one on top
  for (const [R, y0, y1] of [[0.92, 5.3, 12], [0.6, 12, PYLON]] as const) { const k = hi ? 9 : 4, P = (i: number, v: number, o = 0): V3 => { const t = Math.PI - (i / k) * Math.PI; return m.p(C + Math.cos(t) * (R + o), v, 0.18 + Math.sin(t) * (R * 0.85 + o)); }; g.use(OPAL); for (let i = 0; i < k; i++) g.quad(P(i, y0), P(i + 1, y0), P(i + 1, y1), P(i, y1)); g.use(L.alu); const j = hi ? Math.round((y1 - y0) / 0.42) : 0; for (let v = 0; v <= j; v++) for (let i = 0; i < k; i++) { const y = lerp(y0, y1, v / Math.max(1, j)); g.quad(P(i, y - 0.018, 0.012), P(i + 1, y - 0.018, 0.012), P(i + 1, y + 0.018, 0.012), P(i, y + 0.018, 0.012)); } if (hi) for (let i = 0; i <= k; i++) { const t = Math.PI - (i / k) * Math.PI, d = 0.02 / R, e = (a0: number, v: number): V3 => m.p(C + Math.cos(a0) * (R + 0.016), v, 0.18 + Math.sin(a0) * (R * 0.85 + 0.016)); g.quad(e(t + d, y0), e(t - d, y0), e(t - d, y1), e(t + d, y1)); } g.use(STONE); for (let i = 1; i + 1 <= k; i++) { g.face3(P(0, y1), P(i, y1), P(Math.min(k, i + 1), y1)); } sheet(g, m.back(0.18), rect(10 - R, MID - 0.2, 10 + R, y1)); }
  // the sign: blue sides, a pale edge to the street, a steel hoop over its head
  const d0 = -0.22, d1 = 1.25, w = 0.24, y0 = HIGH + 0.2, y1 = 13; g.use(BLUE); for (const s of [-1, 1]) { const p = f.p(C + s * w, 0, s > 0 ? d1 : d0), q = f.p(C + s * w, 0, s > 0 ? d0 : d1), k = Face.from(p[0], p[2], q[0], q[2]), c = k.len / 2; g.use(BLUE); sheet(g, k, rect(0, y0, k.len, y1)); if (!hi) { g.use(NEON); sheet(g, k, rect(c - 0.3, y0 + 0.8, c + 0.3, 11.6), [], 0.03); continue; }
    'ROYAL'.split('').forEach((t, i) => { const v = 10.55 - i * 1.12; g.use(OPAL); text(g, k, t, c, v, 0.86, { center: true, weight: 0.24, depth: 0.03, d: 0, face: OPAL, side: OPAL }); text(g, k, t, c, v + 0.06, 0.74, { center: true, weight: 0.09, depth: 0.03, d: 0.04, face: NEON, side: NEON }); }); crown(g, k, c, 11.75, 0.95, 0.02); g.use(GILT); for (const u of [-0.4, 0, 0.4]) star(g, k, c + u, y0 + 0.2, 0.13, 0.02); g.use(L.alu); for (const [a0, b0] of [[0, 0.06], [k.len - 0.06, k.len]] as const) slab(g, k, a0, y0, b0, y1, 0, 0.03, 'tb'); }
  g.use(L.panelWhite); slab(g, f, C - w, y0, C + w, y1, d1 - 0.01, d1 + 0.001, 'lrb'); g.quad(f.p(C - w, y1, d1), f.p(C + w, y1, d1), f.p(C + w, y1, d0), f.p(C - w, y1, d0)); if (hi) { g.use(BULB); for (let v = y0 + 0.25; v < y1; v += 0.42) slab(g, f, C - 0.05, v, C + 0.05, v + 0.1, d1, d1 + 0.05, 'b'); g.use(L.alu); let p = f.p(C, y1, d0 + 0.12); for (let i = 1; i <= 8; i++) { const t = (i / 8) * Math.PI, q = f.p(C, y1 + Math.sin(t) * 0.55, lerp(d0 + 0.12, d1 - 0.12, (1 - Math.cos(t)) / 2)); beam(g, p, q, 0.05, 0.05, [f.ux, 0, f.uz], false); p = q; } }
}
/** Black field whose outer upper corner is round. */
function inner(a: number, b: number, s: number): V2[] { const r = 0.7, y = SHOULDER - 0.25, o: V2[] = [[a, LOW], [b, LOW]], arc: V2[] = Array.from({ length: 6 }, (_, i) => { const t = (i / 5) * (Math.PI / 2); return [Math.cos(t), Math.sin(t)]; }); if (s > 0) { for (const [c, e] of arc) o.push([b - r + c * r, y - r + e * r]); o.push([a, y]); } else { o.push([b, y]); for (const [c, e] of arc) o.push([a + r - e * r, y - r + c * r]); } return o; }
function crown(g: Geo, k: Face, c: number, v: number, w: number, d: number): void { const h = w / 2, x = (u: number, y: number): V2 => [c + u * h, v + y * w]; g.use(GILT); sheet(g, k, [x(-0.85, 0), x(0.85, 0), x(1, 0.62), x(0.48, 0.32), x(0, 0.78), x(-0.48, 0.32), x(-1, 0.62)], [], d); sheet(g, k, [x(-0.85, -0.14), x(0.85, -0.14), x(0.85, -0.05), x(-0.85, -0.05)], [], d); }
function star(g: Geo, k: Face, c: number, v: number, r: number, d: number): void { sheet(g, k, Array.from({ length: 10 }, (_, i): V2 => { const t = Math.PI / 2 + (i * TAU) / 10, q = i % 2 ? r * 0.42 : r; return [c + Math.cos(t) * q, v + Math.sin(t) * q]; }), [], d); }

/** Marquee, bent in plan: boards to both sides, the blue panel in the middle. */
function marquee(g: Geo, hi: boolean): void {
  const plan: V2[] = hi ? [[4.85, 0], [4.9, 0.8], [5.1, 1.45], [5.55, 1.95], [8.35, 2.85], [11.65, 2.85], [14.45, 1.95], [14.9, 1.45], [15.1, 0.8], [15.15, 0]] : [[4.85, 0], [5.55, 1.95], [8.35, 2.85], [11.65, 2.85], [14.45, 1.95], [15.15, 0]], fan = (y: number, up: boolean, o = 0): void => { const c = f.p(C, y, 0.3); for (let i = 0; i + 1 < plan.length; i++) { const p = f.p(plan[i]![0], y, Math.max(0, plan[i]![1] - o)), q = f.p(plan[i + 1]![0], y, Math.max(0, plan[i + 1]![1] - o)); if (up) g.face3(c, p, q); else g.face3(c, q, p); } };
  g.use(GLOW); fan(LOW, false); g.use(STONE); fan(HIGH, true); for (let i = 0; i + 1 < plan.length; i++) {
    const p = f.p(plan[i]![0], 0, plan[i]![1]), q = f.p(plan[i + 1]![0], 0, plan[i + 1]![1]), k = Face.from(p[0], p[2], q[0], q[2]), mid = Math.abs(plan[i]![0] + plan[i + 1]![0] - 20) < 0.1; g.use(STONE); slab(g, k, 0, LOW, k.len, LOW + 0.36, -0.2, 0.05, 'lr'); slab(g, k, 0, HIGH - 0.13, k.len, HIGH, 0, 0.05, 'lr'); g.use(mid ? BLUE : OPAL); sheet(g, k, rect(0, LOW + 0.36, k.len, HIGH - 0.1)); if (!hi) continue; g.use(NEON); slab(g, k, 0, HIGH + 0.03, k.len, HIGH + 0.08, -0.06, -0.01, 'lr');
    if (mid) { g.use(STONE); for (const u of [0, k.len - 0.1]) slab(g, k, u, LOW + 0.36, u + 0.1, HIGH, 0, 0.1, 'b'); const w = 'ROYAL'; w.split('').forEach((t, j) => { const e = (j - 2) / 2; text(g, k, t, k.len / 2 + e * 0.98, 4.74 + (1 - e * e) * 0.12, 0.44, { center: true, weight: 0.23, depth: 0.03, d: 0.03, face: OPAL, side: OPAL }); }); crown(g, k, k.len / 2, 3.98, 0.8, 0.03); }
    else { g.use(DARK); for (const v of [4.12, 4.53, 4.94]) slab(g, k, 0, v, k.len, v + 0.018, 0, 0.02, 'lr'); if (k.len > 2) { const lines = plan[i]![0] < C ? ['TONIGHT', 'TWO FILMS'] : ['DOORS OPEN', 'AT SEVEN']; lines.forEach((t, j) => text(g, k, t, k.len / 2, 4.59 - j * 0.41, 0.28, { center: true, weight: 0.19, track: 0.2, depth: 0, d: 0.028, face: M.paintBlack, side: M.paintBlack })); } }
  }
  if (!hi) return; g.use(BULB); for (let i = -4; i <= 4; i++) for (let j = 0; j < 3; j++) { const u = C + i * 1.02, d = 0.5 + j * 0.8; if (d > 2.4 - Math.abs(i) * 0.18) continue; const p = f.p(u, LOW - 0.03, d); g.box(p[0], p[1], p[2], 0.09, 0.05, 0.09, 'Y'); }
}
/** Lobby: blue tiles, two pairs of glass doors, the ticket booth between them, cases with bills. */
function lobby(g: Geo, hi: boolean): void {
  if (!hi) { g.use(GL.lobby); sheet(g, f, rect(LA, 0.15, LB, LOW), [], -0.5); return; } const b = f.sub(LA, LB, 0, -DEEP), n = b.len; g.use(TILE); for (const [x, s] of [[LA, 1], [LB, -1]] as const) { const p = f.p(x, 0, s > 0 ? 0 : -DEEP), q = f.p(x, 0, s > 0 ? -DEEP : 0), k = Face.from(p[0], p[2], q[0], q[2]); g.use(TILE); sheet(g, k, rect(0, 0, k.len, LOW)); bill(g, k, 0.55, 0.85, s > 0 ? 'ochre' : 'sea', s > 0 ? 'ink' : 'ochre', s > 0 ? ['LATE', 'SHOW'] : ['OLD', 'PICTURES'], 1.15, 1.7, L.alu); }
  g.use(TILE); sheet(g, b, rect(0, 0, n, LOW), [rect(0.75, 0.15, 3.85, 2.75), rect(n - 3.85, 0.15, n - 0.75, 2.75)]); for (const u of [0.75, n - 3.85]) { g.use(GL.lobby); sheet(g, b, rect(u, 0.15, u + 3.1, 2.75), [], -0.05); leaves(g, b, u, 3, { w: 1.03, h: 2.6, d: -0.05, mat: L.alu, foot: 0.17 }); } g.use(GLOW); g.quad(f.p(LA, LOW - 0.02, 0), f.p(LB, LOW - 0.02, 0), f.p(LB, LOW - 0.02, -DEEP), f.p(LA, LOW - 0.02, -DEEP)); g.use(M.concrete); g.quad(f.p(LA, 0.165, 0.02), f.p(LB, 0.165, 0.02), f.p(LB, 0.165, -DEEP), f.p(LA, 0.165, -DEEP));
  const c = n / 2; g.use(TILE); slab(g, b, c - 0.62, 0.15, c + 0.62, 1.05, 0, 1.1, 'tb'); g.use(L.alu); slab(g, b, c - 0.68, 1.05, c + 0.68, 1.11, 0, 1.18, ''); slab(g, b, c - 0.68, 2.55, c + 0.68, 2.75, 0, 1.18, ''); g.use(GL.warm); slab(g, b, c - 0.6, 1.11, c + 0.6, 2.55, 0, 1.06, 'tb'); g.use(L.alu); for (const u of [-0.62, 0.56]) slab(g, b, c + u, 1.11, c + u + 0.06, 2.55, 1.04, 1.1, 'tb');
}
/** The hall behind, brick without windows, and the low strip on its west side. */
function hall(g: Geo, hi: boolean): void {
  const ring = S([-2332.48, -1688.75, -2332.64, -1684.67, -2334.5, -1684.66, -2334.5, -1647.3, -2330.12, -1647.3, -2330.12, -1648.4, -2323.72, -1648.4, -2323.72, -1647.3, -2316.93, -1647.3, -2316.48, -1688.5]), low = S([-2336.9, -1681.39, -2336.9, -1647.3, -2334.5, -1647.3, -2334.5, -1681.36]); for (const [r, y, skip] of [[ring, ROOF, [3, 4, 5, 6, 7]], [low, 3.3, [1]]] as const) { Face.ring(r).forEach((k, i) => { if ((skip as readonly number[]).includes(i)) return; g.use(CH.rubble); sheet(g, k, rect(0, 0, k.len, y)); g.use(STONE); slab(g, k, -0.03, y, k.len + 0.03, y + 0.16, -0.25, 0.05, ''); if (hi && k.len > 12) { g.use(CH.rubble); for (let u = 4; u < k.len - 1; u += 5) slab(g, k, u - 0.3, 0, u + 0.3, y - 0.5, 0, 0.18, 'b'); } }); g.use(M.asphalt); g.cap(r, y + 0.04); }
  if (hi) { const p = S([-2325, -1672]); g.use(L.panelGrey); g.box(p[0]!, ROOF + 0.85, p[1]!, 3.4, 1.5, 2.2, 'y'); g.box(p[0]! + 4.5, ROOF + 0.55, p[1]! - 5, 1.6, 1, 1.6, 'y'); }
}
function build(hi: boolean): Geo { const g = new Geo(); wings(g, hi); middle(g, hi); marquee(g, hi); lobby(g, hi); hall(g, hi); return clean(g); }
const lights: PropLight[] = [-3.2, 0, 3.2].map((x) => ({ pos: [x, 3.2, 1.2], color: [1, 0.84, 0.6], intensity: 11, range: 9, dir: [0, -1, 0], cone: 1.3 }));

export const royalCinema: LandmarkDef = {
  id: 'royal-cinema', name: 'The Royal', blurb: 'It opened in 1939 as the Pylon, with a lantern of glass blocks to be seen all along College Street, and still shows films under its crown.', x: OX, z: OZ, yaw: 0,
  clear: [[-2334.4, -1688.7, -2336.9, -1681.4, -2336.9, -1646.9, -2317, -1646.7, -2316.6, -1688.5]], view: lookFrom(-2322, -1622, -2327, -1647),
  build: () => ({ geo: build(true), far: build(false), lights, solid: [[-2332.48, -1688.75, -2332.64, -1684.67, -2336.9, -1681.39, -2336.92, -1646.9, OX - 10 + LA, -1646.9, OX - 10 + LA, OZ - DEEP, OX - 10 + LB, OZ - DEEP, OX - 10 + LB, -1646.9, -2316.93, -1646.8, -2316.48, -1688.5]] }),
};
