/**
 * The two 7-Eleven shops that belong to petrol stations: the plastered one at Queen & Walnut under a long striped light box, and the low one at Dundas &
 * Claremont under a brown metal mansard. Skin only: glass, door and room of the first bay are those of the city (grounds.ts), the other panes are drawn here.
 * After photographs (docs/credits/landmarks.md); name in plain type between the stripes.
 */
import type { Geo, V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { beam, Face, lerp, rect, sheet, slab } from './kit.ts';
import { DARK, FACE, fit, FLOOR, G0, G1, GLOSS, GREY, INK, KERB, lit, paint } from './stations-kit.ts';
import { CLARET, LEAF, stripes } from './stations-isles.ts';
import { ownRing, type Station } from './stations-plan.ts';

const PLASTER = defineMaterial('st.plaster', { color: [0.71, 0.66, 0.575], rough: 0.9, tex: 'plaster' }), FASCIA = paint('fascia', [0.185, 0.185, 0.19], 0.6), SEAMED = defineMaterial('st.seamed', { color: [0.265, 0.235, 0.21], rough: 0.5, metal: 0.25 }), UMBER = paint('umber', [0.2, 0.135, 0.105], 0.7), DADO = defineMaterial('st.dado', { color: [0.5, 0.31, 0.25], rough: 0.9, tex: 'brick_red' });
const PANE = lit('pane', [0.09, 0.105, 0.115], [1, 0.86, 0.62], 0.085, 0.06, 1), NAVY = lit('navy', [0.05, 0.1, 0.3], [0.15, 0.3, 1], 0.25), PINK = lit('pink', [0.75, 0.1, 0.4], [1, 0.1, 0.5], 0.3);

/** Dark frame with panes that are only glass to look at: no room of the city behind them. */
function panes(g: Geo, hi: boolean, f: Face, u0: number, u1: number, v0: number, v1: number, n: number, bar = 0): void {
  g.use(PANE); sheet(g, f, rect(u0, v0, u1, v1), [], 0.03); if (!hi) return; g.use(DARK); for (let i = 0; i <= n; i++) { const u = lerp(u0 + 0.03, u1 - 0.03, i / n); slab(g, f, u - 0.03, v0, u + 0.03, v1, 0.03, 0.085, 'tb'); }
  for (const v of [v0 + 0.03, ...(bar ? [bar] : []), v1 - 0.03]) for (let i = 0; i < n; i++) slab(g, f, lerp(u0 + 0.03, u1 - 0.03, i / n) + 0.03, v - 0.025, lerp(u0 + 0.03, u1 - 0.03, (i + 1) / n) - 0.03, v + 0.025, 0.03, 0.075, 'lr');
}
/** Pavement along the front, flush with the yard. */
const walk = (g: Geo, f: Face, u0: number, u1: number, d: number): void => { g.use(FLOOR); g.quad(f.p(u0, G1 + 0.005, 0), f.p(u0, G1 + 0.005, d), f.p(u1, G1 + 0.005, d), f.p(u1, G1 + 0.005, 0)); g.use(KERB); g.quad(f.p(u0, G1 + 0.01, d - 0.16), f.p(u0, G1 + 0.01, d), f.p(u1, G1 + 0.01, d), f.p(u1, G1 + 0.01, d - 0.16)); };

export function sevenShop(g: Geo, hi: boolean, s: Station): void {
  const q = s.shop!, faces = Face.ring(ownRing(s, q.ring)), bay = q.bays[0]!, f = faces[bay.e]!, L = f.len;
  if (q.look === 'plaster') {
    // the second storey in brick is the city's own; here the plastered ground floor, the dark board with its light box and the lean-to roof over it
    const t = 0.05, lo = 3.24, hiV = 4.72; g.use(PLASTER); for (const [a, b] of [[-t, bay.u0], [bay.u1, bay.u1 + 0.35], [bay.u1 + 5.55, L + t]] as const) slab(g, f, a, G0, b, 3.1, 0, t, 'tb'); slab(g, f, -t, 3.1, L + t, lo, 0, t, 't');
    const w = faces[(bay.e + 1) % faces.length]!; slab(g, w, 0, G0, w.len, lo, 0, t, 'tb'); panes(g, hi, f, bay.u1 + 0.35, bay.u1 + 4.0, 0.28, 3.1, 3, 1.55); g.use(PLASTER); slab(g, f, bay.u1 + 4.0, G0, bay.u1 + 4.35, 3.1, 0, t, 'tb'); slab(g, f, bay.u1 + 0.35, G0, bay.u1 + 4.0, 0.28, 0, t, 'lrb'); slab(g, f, bay.u1 + 4.35, G0, bay.u1 + 5.55, 0.28, 0, t, 'lrb'); panes(g, hi, f, bay.u1 + 4.35, bay.u1 + 5.55, 0.28, 3.1, 1, 2.5);
    g.use(FASCIA); for (const [k, a, b] of [[f, 0, L + 0.14], [w, -0.14, w.len]] as const) { slab(g, k, a, lo, b, hiV, 0, 0.14, k === f ? 'rt' : 'lt'); const A = k === f ? a : -0.4, B = k === f ? L + 0.4 : b; g.quad(k.p(A, hiV, 0.4), k.p(B, hiV, 0.4), k.p(k === f ? L : B, hiV + 0.46, 0), k.p(k === f ? A : 0, hiV + 0.46, 0)); g.quad(k.p(A, hiV, 0), k.p(B, hiV, 0), k.p(B, hiV, 0.4), k.p(A, hiV, 0.4)); }
    { const p: V3 = f.p(0, hiV, 0), a: V3 = f.p(0, hiV, 0.4), b: V3 = f.p(0, hiV + 0.46, 0); g.face3(p, a, b); const e: V3 = w.p(w.len, hiV, 0), c: V3 = w.p(w.len, hiV, 0.4), d: V3 = w.p(w.len, hiV + 0.46, 0); g.face3(e, d, c); }
    const u0 = 1.75, u1 = 18.6, v0 = 3.5, v1 = 4.5; g.use(GLOSS); slab(g, f, u0, v0, u1, v1, 0.14, 0.34); g.use(FACE); sheet(g, f, rect(u0 + 0.02, v0 + 0.02, u1 - 0.02, v1 - 0.02), [], 0.348); stripes(g, f, u0 + 0.02, u1 - 0.02, v0 + 0.02, v1 - 0.02, 0.358, 1.9, 9.7); if (!hi) return;
    fit(g, f, 'black', '7-ELEVEN', 9.7, (v0 + v1) / 2 - 0.15, 1.7, 0.34, LEAF, 0.36); g.use(GREY); for (let u = u0 + 2.1; u < u1 - 1; u += 2.1) if (Math.abs(u - 9.7) > 1.1) sheet(g, f, rect(u - 0.012, v0 + 0.02, u + 0.012, v1 - 0.02), [], 0.364);
    // boards on the blind wall
    for (const [a, v, mat, word, ink] of [[16.4, 2.42, LEAF, 'COFFEE', FACE], [17.5, 2.42, PINK, 'SLURPEE', FACE], [16.4, 1.82, FACE, 'Scotiabank', CLARET], [17.5, 1.82, FACE, 'LOTTO', INK]] as const) { g.use(mat); slab(g, f, a, v, a + 1.08, v + 0.58, t, t + 0.03); fit(g, f, 'black', word, a + 0.54, v + 0.21, 0.86, 0.17, ink, t + 0.034); }
    walk(g, f, -0.2, L - 0.1, 1.35); return;
  }
  // brown mansard over the front and the west side, a white box with the stripes let into it
  const eave = 3.36, top = 5.62, out = 1.0, w = faces[(bay.e + 1) % faces.length]!, W = w.len; g.use(SEAMED);
  const A = f.p(0, eave, out), B = f.p(L + out, eave, out), C = f.p(L, top, -0.02), D = f.p(1.0, top, -0.02), E = w.p(W, eave, out), F = w.p(W, top, -0.02); g.quad(A, B, C, D); g.quad(B, E, F, C); g.face3(f.p(0, eave, 0), A, D); g.face3(f.p(0, eave, 0), D, f.p(0.98, eave, 0)); g.face3(w.p(W, eave, 0), F, E);
  g.use(UMBER); g.quad(f.p(0, eave - 0.17, 0), f.p(L + out, eave - 0.17, 0), f.p(L + out, eave - 0.17, out), f.p(0, eave - 0.17, out)); g.quad(w.p(0, eave - 0.17, 0), w.p(W, eave - 0.17, 0), w.p(W, eave - 0.17, out), w.p(0, eave - 0.17, out)); g.use(SEAMED); slab(g, f, 0, eave - 0.17, L + out, eave, 0, out, 'btr'); slab(g, w, -out, eave - 0.17, W, eave, 0, out, 'btl');
  g.use(GLOSS); g.quad(w.p(0, top, -0.02), w.p(W, top, -0.02), w.p(W, top, -0.3), w.p(0, top, -0.3)); g.quad(f.p(1, top, -0.02), f.p(L, top, -0.02), f.p(L, top, -0.3), f.p(1, top, -0.3));
  const u0 = 4.7, u1 = 18.3, v0 = eave + 0.1, v1 = 5.72; slab(g, f, u0, v0, u1, v1, 0, 0.93); g.use(GREY); slab(g, f, u0 - 0.12, v1, u1 + 0.12, v1 + 0.09, -0.25, 1.02); g.use(FACE); sheet(g, f, rect(u0 + 0.04, v0 + 0.05, u1 - 0.04, v1 - 0.36), [], 0.94); stripes(g, f, u0 + 0.06, u1 - 0.06, v0 + 0.12, v1 - 0.4, 0.95, 2.1, 11.6);
  // front: brown wood between the panes, brick under the short window at the end
  const a = bay.u1 + 0.25, b = L - 0.35; g.use(UMBER); slab(g, f, 0, 3.1, L, eave - 0.17, 0, 0.05, 'lrt'); for (const [p, q] of [[0, bay.u0], [bay.u1, a], [b, L]] as const) slab(g, f, p, G0, q, 3.1, 0, 0.05, 'tb'); g.use(DADO); slab(g, f, a, G0, b, 1.22, 0, 0.12, 'b'); panes(g, hi, f, a, b, 1.22, 3.1, 4); if (!hi) return;
  fit(g, f, 'black', '7-ELEVEN', 11.6, (v0 + v1 - 0.28) / 2 - 0.17, 1.9, 0.38, LEAF, 0.952);
  g.use(SEAMED); for (let u = 1.3; u < L + 0.8; u += 0.46) { if (u > u0 - 0.1 && u < u1 + 0.1) continue; const k = Math.min(1, (L + out - u) / out), at = (r: number): V3 => f.p(u, lerp(eave, top, r) + 0.012, lerp(out, -0.02, r) + 0.012); beam(g, at(0.01), at(k * 0.99), 0.035, 0.03); }
  for (let u = -0.6; u < W; u += 0.46) { const k0 = u < 0 ? (u + out) / out : 1, at = (r: number): V3 => w.p(u, lerp(eave, top, r) + 0.012, lerp(out, -0.02, r) + 0.012); beam(g, at(0.01), at(k0 * 0.99), 0.035, 0.03); }
  g.use(NAVY); slab(g, f, 1.6, 2.78, bay.u1 - 0.6, 3.16, 0.06, 0.085); fit(g, f, 'black', 'COLD BEER & WINE   7 DAYS A WEEK', (1 + bay.u1) / 2, 2.89, 7.6, 0.19, FACE, 0.09); walk(g, f, -0.05, L + 0.3, 1.25);
}
