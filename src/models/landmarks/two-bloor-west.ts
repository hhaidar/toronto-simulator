/**
 * Two Bloor West on the northwest corner of Yonge and Bloor Street (1974): a tower of dark bronze mirror glass in a grid of squares, cut into bays by thin piers of pale concrete that run
 * from bottom to top, with a storey of slotted concrete at three fifths of its height and another as its crown. The shops in front were rebuilt with glass three storeys high.
 */
import { Geo } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { plain } from './campus-modern.ts';
import { Face, lerp, lookFrom, ringRect, slab } from './kit.ts';
import { letters } from './letters.ts';
import { GL, L } from './mats.ts';
import { hash } from './masonry.ts';
import { local, roof, shopfront, tinted } from './north-yonge-parts.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const X = 267, Z = -2641, loc = local(X, Z), B = {
  pier: defineMaterial('twobloor.concrete', { color: [0.62, 0.585, 0.535], rough: 0.88, tex: 'concrete_wall' }),
  slot: defineMaterial('twobloor.slot', { color: [0.1, 0.095, 0.09], rough: 0.8 }),
  blind: defineMaterial('twobloor.spandrel', { color: [0.075, 0.062, 0.052], rough: 0.07, glass: true, noSnow: true }),
  bar: defineMaterial('twobloor.bar', { color: [0.075, 0.062, 0.052], rough: 0.4, metal: 0.6 }),
  stone: defineMaterial('twobloor.stone', { color: [0.74, 0.73, 0.7], rough: 0.6, tex: 'limestone' }),
  gold: defineMaterial('twobloor.screen', { color: [0.5, 0.42, 0.28], rough: 0.4, metal: 0.5, emissive: [1, 0.8, 0.5], emit: 0.35, channel: Emit.Interior }),
  red: defineMaterial('twobloor.red', { color: [0.7, 0.05, 0.08], rough: 0.4, emissive: [1, 0.1, 0.12], emit: 2.4, channel: Emit.Night }),
}, GLASS = tinted('twobloor.glass', [0.1, 0.082, 0.068]);
const BODY = loc([247.45, -2659.1, 247.45, -2623, 286.8, -2623, 286.8, -2659.1]), FOOT = 13.2, STEP = 3.66, LOW = 20, HIGH = 13, BAND = FOOT + LOW * STEP, UP = BAND + 7.4, TOP = 146.46, PANES = [4, 5, 5, 5, 4], PIER = 0.95;

/** One side of the shaft: five bays of squares between four piers; two rows of squares to a storey, the upper one of which are the windows. */
function side(g: Geo, hi: boolean, f: Face, seed: number): void {
  const p = (f.len - 4 * PIER) / 23, bays: [number, number][] = []; let u = 0; for (const n of PANES) { bays.push([u, u + n * p]); u += n * p + PIER; }
  for (const [v0, n] of [[FOOT, LOW], [UP, HIGH]] as const) {
    bays.forEach(([a, b], k) => {
      if (!hi && k > 1) return; if (!hi) [a, b] = k ? [f.len / 2, f.len] : [0, f.len / 2];
      for (let i = 0; i < n; i++) { const v = v0 + i * STEP, m = v + STEP / 2; g.use(B.blind); plain(g, f, v, m, a, b); g.use(GLASS(lerp(hash(seed, i + v0), hash(seed + k, i), 0.5))); plain(g, f, m, v + STEP, a, b); if (hi) { g.use(B.bar); for (const q of [v, m]) slab(g, f, a, q - 0.05, b, q + 0.05, 0, 0.05, 'lrt'); } }
      if (hi) { g.use(B.bar); for (let i = 0; i <= PANES[k]!; i++) { const c = a + i * p; slab(g, f, Math.max(a, c - 0.045), v0, Math.min(b, c + 0.045), v0 + n * STEP, 0, 0.07, 'tb'); } }
    });
  }
  g.use(B.pier); for (let k = 0; k < 4; k++) { const a = bays[k]![1]; slab(g, f, a, FOOT, a + PIER, TOP, 0, 0.4, 'tb'); }
  // the two storeys of concrete, slotted between the piers
  for (const [v0, v1] of [[BAND, UP], [UP + HIGH * STEP, TOP + 1]] as const) { g.use(B.pier); slab(g, f, -0.28, v0, f.len + 0.28, v1, 0, 0.28, hi ? '' : 'lrtb'); if (!hi) continue; g.use(B.slot); for (const [k, [a, b]] of bays.entries()) { const n = PANES[k]! * 2 - 1; for (let i = 0; i < n; i++) { const c = lerp(a + 0.45, b - 0.45, (i + 0.5) / n); slab(g, f, c - 0.17, v0 + 1, c + 0.17, v1 - 1, 0.28, 0.3, 'lrtb'); } } }
}
function make(hi: boolean): Geo {
  const g = new Geo(), F = Face.ring(BODY), [w, s, e, n] = F as [Face, Face, Face, Face]; F.forEach((f, i) => side(g, hi, f, 11 + i * 5));
  roof(g, BODY, TOP, 1, B.pier, M.concreteDark, 0.6); { const c = ringRect(-11, -10, 11, 9); g.use(M.concreteDark).extrude(c, TOP, TOP + 2.6, { bottom: false }); }
  for (const f of [s, e]) if (hi) letters(g, f, 'sans', 'CIBC', f.len - 7.2, TOP - 3.7, 3.4, { center: true, depth: 0.3, d: 0.3, face: B.red, side: L.frameDark, tol: 0.02 }); else { g.use(B.red); plain(g, f, TOP - 3.5, TOP - 0.6, f.len - 12, f.len - 2.6, 0.5); }
  // the foot of the tower: pale stone with a tall glazed storey, the bank on Yonge Street, plain towards the lane and the neighbour
  g.use(B.stone); plain(g, s, 11.4, FOOT); for (const f of [w, n]) { g.use(B.stone); plain(g, f, 0, FOOT); if (hi) { g.use(B.bar); for (const v of [4.6, 8.9]) slab(g, f, 0, v, f.len, v + 0.12, 0, 0.04, 'lr'); } }
  { const f = n; g.use(B.bar); if (hi) for (const u of [6, 14, 22]) slab(g, f, u, 0.05, u + 4, 3.6, 0, 0.06, 'b'); }
  { const f = e; g.use(B.stone); plain(g, f, 3.9, FOOT); plain(g, f, 0, 3.9, f.len - 1, f.len); plain(g, f, 0, 3.9, 0, 0.6); shopfront(g, hi, f, 0.6, f.len - 1, 0, 3.9, -0.4, { n: 20, bar: B.bar, cross: [0.72], doors: [[12, 14, 2], [25, 28, 3]] }); g.use(B.stone); g.quad(f.p(0.6, 3.9, -0.4), f.p(f.len - 1, 3.9, -0.4), f.p(f.len - 1, 3.9, 0), f.p(0.6, 3.9, 0)); g.quad(f.p(0.6, 0, 0), f.p(0.6, 0, -0.4), f.p(0.6, 3.9, -0.4), f.p(0.6, 3.9, 0)); g.quad(f.p(f.len - 1, 0, -0.4), f.p(f.len - 1, 0, 0), f.p(f.len - 1, 3.9, 0), f.p(f.len - 1, 3.9, -0.4));
    for (const [v0, v1] of [[5.2, 8.2], [9.3, 12.2]] as const) { g.use(B.bar); slab(g, f, 1.6, v0 - 0.15, f.len - 2, v1 + 0.15, 0, 0.05); shopfront(g, hi, f, 1.7, f.len - 2.1, v0, v1, 0.07, { n: 20, bar: B.bar, foot: 0, glass: v0 > 9 ? GL.dim : GL.clear }); }
    if (hi) { g.use(B.red); slab(g, f, 24.2, 4.15, 29, 4.95, 0, 0.12); letters(g, f, 'sans', 'CIBC', 26.6, 4.3, 0.5, { center: true, d: 0.13, face: L.letterWhite, tol: 0.03 }); g.use(B.bar); slab(g, f, 10.4, 4.1, 16, 5, 0, 0.1); letters(g, f, 'sans', '2 BLOOR WEST', 13.2, 4.38, 0.42, { center: true, d: 0.11, face: L.letterWhite, tol: 0.03 }); } }
  shops(g, hi); return g;
}
/** The glass house of the shops along Bloor Street: two lower bays by the entrance of the tower, then the tall box on the corner. */
function shops(g: Geo, hi: boolean): void {
  const z0 = -2623 - Z, west = ringRect(247.6 - X, z0, 262 - X, -2619.4 - Z), box = ringRect(262 - X, z0, 286.8 - X, -2618.4 - Z);
  { const [w, s] = Face.ring(west) as [Face, Face]; g.use(B.stone); plain(g, w, 0, 11.6); slab(g, s, 0, 4.4, s.len, 5.3, -0.4, 0, 'lr'); slab(g, s, 0, 10.8, s.len, 11.6, -0.4, 0, 'lr'); slab(g, s, 0, 0, 0.7, 11.6, -0.4, 0.001, 'tb'); slab(g, s, 7, 0, 7.6, 11.6, -0.4, 0.001, 'tb'); g.use(M.concreteDark).cap(west, 11.6);
    shopfront(g, hi, s, 0.7, 7, 0, 4.4, -0.4, { n: 4, bar: B.bar, cross: [0.62], doors: [[1.9, 5.8, 3]] }); shopfront(g, hi, s, 7.6, s.len, 0, 4.4, -0.4, { n: 4, bar: B.bar, cross: [0.75] }); shopfront(g, hi, s, 0.7, 7, 5.3, 10.8, -0.4, { n: 4, bar: B.bar, cross: [0.5], glass: GL.clear, foot: 0 }); shopfront(g, hi, s, 7.6, s.len, 5.3, 10.8, -0.4, { n: 4, bar: B.bar, cross: [0.5], glass: GL.clear, foot: 0 });
    if (hi) { g.use(L.alu); slab(g, s, 1, 3.1, 6.7, 3.3, -0.3, 1.3); letters(g, s, 'sans', '2 BLOOR WEST', 3.85, 4.62, 0.44, { center: true, d: 0.02, face: B.bar, tol: 0.03 }); } }
  const [w, s, e] = Face.ring(box) as [Face, Face, Face]; g.use(M.concreteDark).cap(box, 12.9);
  for (const [k, f] of [w, s, e].entries()) {
    const m = [2, 14, 3][k]!; if (k) shopfront(g, hi, f, 0, f.len, 0, 4.5, -0.05, { n: m, bar: B.bar, cross: [0.68], w: 0.09, ...(k === 1 ? { doors: [[f.len - 6.2, f.len - 4.2, 2] as const] } : {}) }); else { g.use(B.stone); plain(g, f, 0, 4.5); }
    g.use(B.gold); plain(g, f, 5.1, 8.5, 0, f.len, -0.05); shopfront(g, hi, f, 0, f.len, 8.8, 12.5, -0.05, { n: m, bar: B.bar, cross: [0.5], glass: GL.clear, foot: 0, w: 0.09 });
    g.use(B.bar); for (const [v0, v1] of [[4.5, 5.1], [8.5, 8.8], [12.5, 12.95]] as const) slab(g, f, -0.12, v0, f.len + 0.12, v1, -0.05, 0.12); if (!hi) continue;
    for (let i = 0; i <= m; i++) { const u = lerp(0.05, f.len - 0.05, i / m); slab(g, f, u - 0.05, 5.1, u + 0.05, 8.5, -0.05, 0.06, 'tb'); } // a screen of dots behind the panes
    g.use(GL.clear); for (let r = 0; r < 5; r++) for (let i = 0; i < m * 4; i++) { const u = ((i + (r % 2 ? 0.75 : 0.25)) * f.len) / (m * 4), v = 5.45 + r * 0.66, q = 0.1 + 0.1 * hash(i, r + k); if (u + q < f.len) slab(g, f, u - q, v - q, u + q, v + q, -0.05, -0.03, 'lrtb'); }
  }
  if (hi) for (const f of [s, e]) { const c = f.p(f === s ? f.len - 2 : 2.2, 6.8, 0.1), d = f.p(f === s ? f.len - 2 : 2.2, 6.8, 0.28); g.use(B.red).cylinder(c, d, 1.25, 1.25, 28); g.use(L.letterWhite); const u = f === s ? f.len - 2 : 2.2; for (const m of [-1, 1]) { const P = Array.from({ length: 9 }, (_, i) => { const a = -0.5 + (i / 8) * 3.4; return f.p(u + m * (0.1 + 0.34 * (1 - Math.cos(a))), 6.45 + 0.5 * Math.sin(a) * 1.2, 0.29); }); g.tube(P, 0.05, 4); } if (f === s) letters(g, f, 'sans', 'lululemon', f.len - 6, 4.62, 0.36, { center: true, d: 0.13, face: L.letterWhite, tol: 0.03 }); }
}
const DEF: Omit<LandmarkDef, 'build'> = {
  id: 'two-bloor-west', name: 'Two Bloor West', blurb: 'Office tower of 1974 in dark bronze mirror glass, at the corner where the two subway lines cross.', x: X, z: Z, yaw: 0,
  clear: [[246.8, -2660, 246.8, -2618, 287.2, -2618, 287.2, -2660]], view: lookFrom(318, -2585, 270, -2640),
};
export const TWO_BLOOR_WEST: LandmarkDef = { ...DEF, build: (): LandmarkBuild => ({
  geo: make(true), far: make(false), solid: [[247.45, -2659.1, 247.45, -2619.4, 262, -2619.4, 262, -2618.4, 286.8, -2618.4, 286.8, -2659.1]],
  lights: [{ pos: [251.4 - X, 2.9, -2618.6 - Z], color: [1, 0.86, 0.66], intensity: 14, range: 9 }, { pos: [281.5 - X, 4, -2616.6 - Z], color: [1, 0.9, 0.75], intensity: 14, range: 9 }],
}) };
