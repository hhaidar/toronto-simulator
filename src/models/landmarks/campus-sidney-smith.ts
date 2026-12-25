/**
 * Sidney Smith Hall (John B. Parkin, 1961) on St. George Street: a slab of six storeys between tall concrete fins, a lower hall with blank panels and slit windows,
 * the glass infill between them (2003), all on a terrace with a wide flight of steps.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, M } from '../../core/materials.ts';
import { jamb, panes, plain } from './campus-modern.ts';
import { beam, Face, lerp, rail, ringRect, shift, slab, steps, sweep } from './kit.ts';
import { GL, L } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const S = {
  frame: defineMaterial('sidney.concrete', { color: [0.52, 0.485, 0.42], rough: 0.9, tex: 'concrete', texSize: 4 }),
  panel: defineMaterial('sidney.panel', { color: [0.7, 0.685, 0.63], rough: 0.86, tex: 'concrete', texSize: 5 }),
  tan: defineMaterial('sidney.spandrel', { color: [0.565, 0.52, 0.44], rough: 0.88, tex: 'concrete', texSize: 3 }),
  brown: defineMaterial('sidney.penthouse', { color: [0.205, 0.165, 0.155], rough: 0.7, metal: 0.2 }),
  siding: defineMaterial('sidney.siding', { color: [0.6, 0.6, 0.58], rough: 0.5, metal: 0.5 }),
  bar: defineMaterial('sidney.bar', { color: [0.12, 0.115, 0.11], rough: 0.5, metal: 0.3 }),
  teal: defineMaterial('sidney.glass', { color: [0.16, 0.31, 0.29], rough: 0.12, metal: 0.3 }),
} as const;
const X = -554, Z = 562, TOP = 1.6;

function slabTower(g: Geo, hi: boolean): void {
  const x0 = -53.8, x1 = 53.9, z0 = -37.4, z1 = -19.2, y0 = 4.2, y1 = 25, F = (y1 - y0 - 0.5) / 6, n = 15; const r = ringRect(x0, z0, x1, z1);
  Face.ring(r).forEach((f, i) => { const long = i % 2 === 1, w = f.len / n;
    g.use(S.tan); plain(g, f, y0, y1); if (!long) { g.use(S.panel); for (let k = 0; k < 6; k++) { const v = y0 + 0.6 + k * F; panes(g, hi, f, f.len / 2 - 0.9, f.len / 2 + 0.9, v, v + 2, 0.02, 2, S.bar, k + i * 7); } if (hi) { g.use(S.frame); for (const u of [0.35, f.len / 2 - 1.3, f.len / 2 + 1.3, f.len - 0.35]) slab(g, f, u - 0.3, y0, u + 0.3, y1 + 0.35, 0, 0.45, 'b'); } return; }
    for (let k = 0; k < 6; k++) { const v = y0 + 1.15 + k * F; if (!hi) { panes(g, false, f, 0.4, f.len - 0.4, v, v + 2.05, 0.03, 16, S.bar, k); continue; } for (let b = 0; b < n; b++) { const blank = (i === 1 ? [9, 10] : [4, 5]).includes(b) && k > 1; const u = b * w; if (blank) { g.use(S.bar); slab(g, f, u + w / 2 - 0.04, v - 1.1, u + w / 2 + 0.04, v + F - 1.1, 0, 0.02, 'tb'); continue; } g.use(S.bar); plain(g, f, v - 0.55, v, u + 0.4, u + w - 0.4, 0.02); panes(g, true, f, u + 0.4, u + w - 0.4, v, v + 2.05, 0.03, 3, S.bar, k * 31 + b * 3 + i, { w: 0.08 }); } }
    if (hi) { g.use(S.frame); for (let b = 0; b <= n; b++) { const u = Math.min(f.len - 0.3, Math.max(0.3, b * w)); slab(g, f, u - 0.3, 0, u + 0.3, y1 + 0.35, 0, 0.95, 'b'); const q = f.back(0); plain(g, q, 0, y0, f.len - u - 0.3, f.len - u + 0.3); } }
  });
  g.use(S.frame); sweep(g, r, true, [[0, y1 - 0.05], [0.12, y1 - 0.05], [0.12, y1 + 0.3], [-0.4, y1 + 0.3], [-0.4, y1]], 0, false); g.use(M.concreteDark).cap(r, y1 + 0.02); g.use(S.frame); g.quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]);
  g.use(S.brown); for (const f of Face.ring(ringRect(-41.8, -35.8, 41.9, -21))) { plain(g, f, y1, 29.5); if (hi) for (let u = 5.2; u < f.len - 2; u += 5.2) slab(g, f, u - 0.04, y1, u + 0.04, 29.5, 0, 0.05, 'tb'); } g.use(L.panelWhite); sweep(g, ringRect(-41.8, -35.8, 41.9, -21), true, [[0, 29.35], [0.12, 29.35], [0.12, 29.7], [-0.2, 29.7], [-0.2, 29.5]], 0, false); g.use(M.concreteDark).cap(ringRect(-41.8, -35.8, 41.9, -21), 29.52);
  // the ground floor lies back behind the fins
  for (const f of Face.ring(ringRect(-42.1, -36.2, 42.3, -20.6))) panes(g, hi, f, 0, f.len, 0, y0, 0, Math.max(2, Math.round(f.len / 2.4)), S.bar, 5);
}
function hall(g: Geo, hi: boolean): void {
  const x0 = -31.9, x1 = 31.2, z0 = -6.2, z1 = 39.4, y0 = 4.5, y1 = 11, r = ringRect(x0, z0, x1, z1);
  Face.ring(r).forEach((f, i) => { const n = Math.round(f.len / 7.6), w = f.len / n; g.use(S.frame); plain(g, f, y0, y0 + 0.9); plain(g, f, y1 - 1.1, y1); const a = y0 + 0.9, b = y1 - 1.1; if (!hi) { g.use(S.panel); plain(g, f, a, b); g.use(GL.dark); for (let k = 0; k <= n; k++) { const u = Math.max(0.8, Math.min(f.len - 0.8, k * w)); plain(g, f, a, b, u - 0.7, u + 0.7, 0.02); } return; }
    for (let k = 0; k <= n; k++) { const c = k * w, u0 = k === 0 ? 0.35 : k === n ? f.len - 1.75 : c - 0.8, u1 = k === 0 ? 1.75 : k === n ? f.len - 0.35 : c + 0.8; panes(g, true, f, u0, u1, a, b, -0.45, 2, S.bar, k * 5 + i, { cross: [0.22], w: 0.08 }); g.use(S.frame); jamb(g, f, u0, u1, a, b, 0.45); if (k === 0) plain(g, f, a, b, 0, u0); if (k === n) { plain(g, f, a, b, u1, f.len); break; } const v1 = k + 1 === n ? f.len - 1.75 : c + w - 0.8; g.use(S.panel); plain(g, f, a, b, u1, v1, 0.07); g.use(S.frame); slab(g, f, u1, a, v1, b, 0, 0.068); }
  });
  g.use(L.panelWhite); sweep(g, r, true, [[0, y1 - 0.12], [0.1, y1 - 0.12], [0.1, y1 + 0.18], [-0.3, y1 + 0.18], [-0.3, y1]], 0, false); g.use(M.concreteDark).cap(r, y1 + 0.02); g.use(S.frame); g.quad([x0, y0, z1], [x0, y0, z0], [x1, y0, z0], [x1, y0, z1]); g.use(S.brown); for (const f of Face.ring(ringRect(-16.7, 3, 16.2, 30.7))) plain(g, f, y1, 13.9); g.use(M.concreteDark).cap(ringRect(-16.7, 3, 16.2, 30.7), 13.9);
  Face.ring(ringRect(-24, -6, 28, 37.6)).forEach((f, i) => { const n = Math.round(f.len / 2.6), k0 = i === 2 ? n - 5 : -9; panes(g, hi, f, 0, f.len, TOP, y0, 0, n, S.bar, 40 + i); if (hi) { g.use(S.teal); for (let k = 0; k < n; k++) if ((k * 7 + i) % 5 === 0 && k !== k0) plain(g, f, TOP, y0, (k * f.len) / n + 0.05, ((k + 1) * f.len) / n - 0.05, 0.02); } });
}
/** The infill of 2003: ribbed metal with a strip of windows and a tall pane above the doors. */
function infill(g: Geo, hi: boolean): void {
  const r = ringRect(-24, -19.2, 24.6, -6.2), y1 = 12.3; Face.ring(r).forEach((f, i) => { if (i % 2) return; g.use(S.siding); plain(g, f, 4.5, y1); if (hi) for (let v = 4.8; v < y1; v += 0.3) slab(g, f, 0, v - 0.02, f.len, v + 0.02, 0, 0.03, 'lr'); const a = f.len * 0.04, b = f.len * 0.8; g.use(S.teal); plain(g, f, 9.2, 11.8, a, b, 0.04); if (hi) { g.use(S.bar); for (let k = 0; k <= 8; k++) slab(g, f, lerp(a, b, k / 8) - 0.03, 9.2, lerp(a, b, k / 8) + 0.03, 11.8, 0.04, 0.1, 'tb'); } panes(g, hi, f, a, b, 6.4, 7.5, 0.04, 8, S.bar, 3 + i); const q = f.sub(0, f.len, 0, -2.2); panes(g, hi, q, 0, q.len, TOP, 4.5, 0, 9, S.siding, 9, { w: 0.12 }); g.use(L.panelWhite); g.quad(f.p(0, 4.5, 0), f.p(0, 4.5, -2.2), f.p(f.len, 4.5, -2.2), f.p(f.len, 4.5, 0)); });
  g.use(M.concreteDark).cap(r, y1); g.use(L.panelWhite); sweep(g, r, true, [[0, y1 - 0.15], [0.08, y1 - 0.15], [0.08, y1 + 0.15], [-0.2, y1 + 0.15], [-0.2, y1]], 0, false);
}
function terrace(g: Geo, hi: boolean): void {
  const r = ringRect(-44, -19, 42, 38.7); g.use(M.concrete).cap(r, TOP); Face.ring(r).forEach((f, i) => { if (i === 2) return; g.use(S.frame); slab(g, f, 0, 0, f.len, TOP, -0.3, 0); if (hi) rail(g, [f.p(0.1, TOP, -0.15), f.p(f.len - 0.1, TOP, -0.15)], 1.05, { every: 2.4, bars: 5, metal: M.galvanised }); });
  const e = Face.from(42, 38.7, 42, -19); g.use(M.concrete); if (!hi) { slab(g, e, 0, 0, e.len, 0.9, 0, 5.4); plain(g, e, 0.9, TOP); return; }
  steps(g, e, 0, e.len, 0.9, 4, (TOP - 0.9) / 4, 0.38, 0, true); slab(g, e, 0, 0, e.len, 0.9, 0, 3.5); steps(g, e, 0, e.len, 0, 5, 0.18, 0.38, 3.5, true);
  // beds with sloping walls set into the upper flight, a wall and rails by the entrance
  for (const u of [8, 20.5, 33]) { g.use(S.frame); for (const o of [-2.4, 2.4]) beam(g, e.p(u + o, 1.62, -0.6), e.p(u + o, 1.12, 3.1), 0.3, 1.2); beam(g, e.p(u - 2.5, 1.25, 3), e.p(u + 2.5, 1.25, 3), 0.3, 0.7); g.use(M.soil); g.quad(e.p(u - 2.3, 1.25, 2.9), e.p(u + 2.3, 1.25, 2.9), e.p(u + 2.3, 1.85, -0.5), e.p(u - 2.3, 1.85, -0.5)); g.use(M.concrete); slab(g, e, u - 2.5, TOP, u + 2.5, 2.1, -0.9, -0.5); }
  g.use(S.frame); slab(g, e, e.len - 0.4, 0, e.len, 2.2, 0, 5.5); for (const u of [42, 46.5, 51]) { rail(g, [e.p(u, TOP, 0), e.p(u, 0.9, 1.7)], 0.95, { every: 1.8, bars: 1, metal: M.galvanised }); rail(g, [e.p(u, 0.9, 3.4), e.p(u, 0.02, 5.5)], 0.95, { every: 1.8, bars: 1, metal: M.galvanised }); }
}
function back(g: Geo, hi: boolean): void { // the lower south range with the way in from Willcocks Street
  const r = ringRect(-27.5, 38.7, 19.6, 50); g.use(S.frame); for (const f of Face.ring(r)) { plain(g, f, 0, 3.5); panes(g, hi, f, 1, f.len - 1, 1, 2.9, 0.02, Math.round(f.len / 2.2), S.bar, 8); g.use(S.frame); } g.cap(r, 3.5);
}
function model(hi: boolean): Geo { const g = new Geo(); slabTower(g, hi); hall(g, hi); infill(g, hi); terrace(g, hi); back(g, hi); return g; }

export const sidneySmith: LandmarkDef = {
  id: 'sidney-smith', name: 'Sidney Smith Hall', blurb: 'Lectures for thousands since 1961. The steps on St. George Street are the place to sit between two of them.',
  x: X, z: Z, yaw: 0, clear: [[-607.8, 524.2, -607.8, 543, -598.2, 543.1, -598.2, 600.7, -581.9, 600.9, -581.5, 613.4, -534.6, 613.4, -534.5, 601, -511.8, 600.7, -511.8, 543, -500.1, 543, -500.1, 525]], view: { x: -496, z: 597, yaw: 0.9 }, bare: [shift(ringRect(-44.4, -38, 42.9, 50.4), X, Z)],
  build(): LandmarkBuild { const W = (r: number[]): number[] => shift(r, X, Z); return { geo: model(true), far: model(false), solid: [W(ringRect(-42.1, -36.2, 42.3, -20.6)), W(ringRect(-44, -19, 42.5, 38.7)), W(ringRect(-27.5, 38.7, 19.6, 50))], lights: [{ pos: [27, 4, -12], color: [1, 0.9, 0.74], intensity: 9, range: 14 }, { pos: [31, 3.6, 16], color: [0.9, 1, 0.92], intensity: 7, range: 14 }] }; },
};
