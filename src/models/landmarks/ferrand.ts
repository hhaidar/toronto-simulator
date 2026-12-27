/**
 * The twin office towers on Ferrand Drive beside the Don Valley Parkway (1972): pale panels, one narrow ribbon of dark windows on every floor, and a slot of dark glass from top to bottom where two sides would meet.
 * Outlines and number of floors after OpenStreetMap, heights after the city's models; the ribbons, the margins beside them and the slots are read off a photograph of number 150 (docs/credits/landmarks.md).
 * The names on them are plain letters. Where they hang, the entrances and what stands on the roofs are guessed.
 */
import { Geo, rng } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { ccw, Face, ringOffset, ringRect, shift } from './kit.ts';
import { letters } from './letters.ts';
import { GL, L, litGlass } from './mats.ts';
import type { LandmarkBuild, LandmarkDef } from './types.ts';

const FE = {
  panel: defineMaterial('ferrand.panel', { color: [0.72, 0.7, 0.655], rough: 0.8 }), grey: defineMaterial('ferrand.panel.grey', { color: [0.6, 0.59, 0.565], rough: 0.8 }), joint: defineMaterial('ferrand.joint', { color: [0.46, 0.45, 0.425], rough: 0.9 }),
  ink: defineMaterial('ferrand.letters', { color: [0.13, 0.13, 0.14], rough: 0.45, emissive: [1, 0.94, 0.86], emit: 2.6, channel: Emit.Night }),
} as const;

/** Height of the entrance floor; margin beside a ribbon; its sill and its height; how far the glass lies back; blank wall above the last floor, where the name hangs. */
const HALL = 7, SIDE = 1.5, SILL = 1.3, PANE = 1.4, BACK = 0.24, TOP = 2.9, /** Longer than this is a side, all else belongs to a corner. */ LONG = 20;

interface Tower { id: string; name: string; blurb: string; /** outline in the world */ ring: number[]; h: number; floors: number; wall: number; sign: string; size: number; view: LandmarkDef['view'] }

function shell(t: Tower, ring: number[], hi: boolean): Geo {
  const g = new Geo(), r = rng(t.h * 100), faces = Face.ring(ring), step = (t.h - HALL - TOP) / t.floors, n = faces.length;
  const wall = (f: Face, a: number, b: number, c: number, d: number, e = 0): void => void g.quad(f.p(a, c, e), f.p(b, c, e), f.p(b, d, e), f.p(a, d, e));
  faces.forEach((f, i) => {
    if (f.len < LONG) { // the corner: a chamfer, the depth of the slot, its glass, and back out
      const glass = faces[(i + n - 3) % n]!.len > LONG && faces[(i + 3) % n]!.len > LONG; g.use(glass ? GL.dark : t.wall); wall(f, 0, f.len, 0, t.h); if (!glass || !hi) return;
      g.use(L.frameDark); for (let k = 0; k <= t.floors; k++) wall(f, 0, f.len, HALL + k * step - 0.35, HALL + k * step + 0.35, 0.04); for (const u of [f.len / 3, (2 * f.len) / 3]) wall(f, u - 0.05, u + 0.05, 0, t.h, 0.06); return;
    }
    const a = SIDE, b = f.len - SIDE, panes = Math.round((b - a) / 1.45), w = (b - a) / panes, holes: [number, number, boolean][] = [[0.5, 5, true]]; for (let k = 0; k < t.floors; k++) holes.push([HALL + k * step + SILL, HALL + k * step + SILL + PANE, false]);
    g.use(t.wall); wall(f, 0, a, 0, t.h); wall(f, b, f.len, 0, t.h); let at = 0; for (const [lo, up] of holes) { wall(f, a, b, at, lo); at = up; } wall(f, a, b, at, t.h);
    for (const [lo, up, hall] of holes) {
      const deep = hall ? -1.2 : -BACK;
      if (hi) { g.use(t.wall); g.quad(f.p(a, lo, 0), f.p(b, lo, 0), f.p(b, lo, deep), f.p(a, lo, deep)); g.quad(f.p(a, up, deep), f.p(b, up, deep), f.p(b, up, 0), f.p(a, up, 0)); g.quad(f.p(a, lo, 0), f.p(a, lo, deep), f.p(a, up, deep), f.p(a, up, 0)); g.quad(f.p(b, lo, deep), f.p(b, lo, 0), f.p(b, up, 0), f.p(b, up, deep)); }
      if (hall || !hi) { g.use(hall ? GL.lobby : GL.dim); wall(f, a, b, lo, up, hi ? deep : 0); if (hall && hi) { g.use(t.wall); for (let k = 1; k < 5; k++) { const u = a + ((b - a) * k) / 5; g.quad(f.p(u - 0.45, lo, 0), f.p(u + 0.45, lo, 0), f.p(u + 0.45, up, 0), f.p(u - 0.45, up, 0)); for (const s of [-1, 1]) { const p = f.p(u + s * 0.45, lo, deep), q = f.p(u + s * 0.45, lo, 0), y = up - lo, P = [p[0], p[1] + y, p[2]] as typeof p, Q = [q[0], q[1] + y, q[2]] as typeof q; if (s > 0) g.quad(q, p, P, Q); else g.quad(p, q, Q, P); } } } continue; }
      // offices: a few panes together have their lights on, or do not
      for (let k = 0; k < panes;) { const m = Math.min(panes - k, 2 + Math.floor(r() * 5)); g.use(litGlass(r())); wall(f, a + k * w, a + (k + m) * w, lo, up, deep); k += m; }
    }
  });
  // the roof: a rim, the house for lifts and fans, and what cools the offices
  const inner = ringOffset(ring, -0.45); g.use(t.wall).cap(ring, t.h, true, [inner]); g.use(M.concrete).cap(inner, t.h - 0.9); for (const f of Face.ring(inner)) { const q = f.back(0); g.use(t.wall); wall(q, 0, q.len, t.h - 0.9, t.h); }
  const s = Math.SQRT1_2, turned = (x0: number, z0: number, x1: number, z1: number): number[] => ccw(ringRect(x0, z0, x1, z1).map((_, i, p) => (i % 2 ? (p[i - 1]! + p[i]!) * s : (p[i]! - p[i + 1]!) * s)));
  const house = turned(-9, -6, 9, 7); g.use(t.wall).extrude(house, t.h - 0.9, t.h + 3.6, { topMat: M.concrete }); if (!hi) return g;
  g.use(L.frameDark); for (const f of Face.ring(house)) for (let k = 0; k < 5; k++) wall(f, 1.4, f.len - 1.4, t.h + 1 + k * 0.42, t.h + 1.24 + k * 0.42, 0.03);
  g.use(M.galvanised); for (const [x, z, w, d, y] of [[-12, -1, 3, 5, 2.2], [-12, 5.5, 3, 5, 2.2], [11.6, 2, 2.4, 6, 1.7], [2, 10.4, 6, 2.4, 1.4]] as const) g.extrude(turned(x - w / 2, z - d / 2, x + w / 2, z + d / 2), t.h - 0.9, t.h - 0.9 + y); g.box(1.5, t.h + 6.6, 0, 0.14, 6, 0.14); g.box(-2.5, t.h + 5.4, 1, 0.1, 3.6, 0.1);
  return g;
}
/** Bars between the panes and joints between the panels: nothing the eye could tell apart from further off. */
function fine(t: Tower, ring: number[]): Geo {
  const g = new Geo(), step = (t.h - HALL - TOP) / t.floors; for (const f of Face.ring(ring)) {
    if (f.len < LONG) continue; const a = SIDE, b = f.len - SIDE, panes = Math.round((b - a) / 1.45), w = (b - a) / panes, bar = (u: number, h: number, lo: number, up: number, e: number): void => void g.quad(f.p(u - h, lo, e), f.p(u + h, lo, e), f.p(u + h, up, e), f.p(u - h, up, e));
    for (let k = 0; k < t.floors; k++) { const lo = HALL + k * step + SILL, up = lo + PANE, next = k + 1 < t.floors ? up + step - PANE : t.h; g.use(L.frameDark); for (let i = 0; i <= panes; i++) bar(a + i * w, 0.045, lo, up, -BACK + 0.03); g.use(FE.joint); for (let i = 0; i <= panes; i += 2) bar(a + i * w, 0.02, up, next, 0.012); }
  }
  return g;
}
/** The name, on the two sides that look at the parkway. */
function names(t: Tower, ring: number[]): Geo { const g = new Geo(); for (const f of Face.ring(ring)) if (f.len > LONG && f.nx > 0) letters(g, f, 'sans', t.sign, f.len / 2, t.h - TOP + (TOP - t.size) / 2 - 0.35, t.size, { center: true, depth: 0.16, d: 0.06, face: FE.ink, side: L.frameDark, tol: 0.02, track: 0.06 }); return g; }

const tower = (t: Tower): LandmarkDef => {
  let X = 0, Z = 0; const n = t.ring.length / 2; for (let i = 0; i < n; i++) { X += t.ring[i * 2]! / n; Z += t.ring[i * 2 + 1]! / n; } const ring = ccw(shift(t.ring, -X, -Z));
  return { id: t.id, name: t.name, blurb: t.blurb, x: X, z: Z, yaw: 0, clear: [ccw(t.ring.slice())], view: t.view, build(): LandmarkBuild { const geo = shell(t, ring, true); geo.append(names(t, ring)); return { geo, far: shell(t, ring, false), pieces: [{ id: `${t.id}-fine`, lods: [fine(t, ring)], maxDist: 330, at: [[0, 0, 0, 0]] }], solid: [ccw(t.ring.slice())] }; } };
};
export const FERRAND: readonly LandmarkDef[] = [
  tower({
    id: 'ferrand-150', name: '150 Ferrand Drive', blurb: 'One of two towers of 1972 above the parkway, with thin ribbons of windows and corners of dark glass. A bank has its Canadian head office here.', h: 58.78, floors: 12, wall: FE.panel, sign: 'ICICI BANK', size: 2.1, view: { x: 1893, z: -2395, yaw: -1.2 },
    ring: [1824.36, -2453.7, 1823.63, -2453.37, 1823.75, -2449.94, 1820.83, -2449.91, 1820.74, -2453.25, 1820, -2453.53, 1796.43, -2428.89, 1796.74, -2428.16, 1800.07, -2428.13, 1800.12, -2425.29, 1796.76, -2425.19, 1796.48, -2424.44, 1821.35, -2400.77, 1822.08, -2401.09, 1822.01, -2404.2, 1824.76, -2404.27, 1824.94, -2401.14, 1825.68, -2400.86, 1849.29, -2425.7, 1848.97, -2426.43, 1845.55, -2426.39, 1845.58, -2429.19, 1849.17, -2429.27, 1849.46, -2430.02],
  }),
  tower({
    id: 'ferrand-250', name: '250 Ferrand Drive', blurb: 'The taller of the two towers above the parkway, with a gym at its foot.', h: 63.72, floors: 13, wall: FE.grey, sign: 'GOODLIFE FITNESS', size: 2, view: { x: 1893, z: -2330, yaw: -2 },
    ring: [1827.38, -2311.41, 1826.65, -2311.09, 1826.69, -2307.67, 1823.94, -2307.56, 1823.82, -2310.99, 1823.07, -2311.27, 1799.46, -2286.39, 1799.78, -2285.66, 1803.11, -2285.73, 1803.24, -2282.89, 1799.85, -2282.78, 1799.57, -2282.04, 1824.36, -2258.36, 1825.1, -2258.69, 1824.99, -2262, 1827.83, -2262.03, 1827.87, -2258.73, 1828.62, -2258.43, 1852.45, -2283.34, 1852.13, -2284.07, 1848.75, -2284.04, 1848.64, -2286.79, 1851.96, -2286.89, 1852.25, -2287.64],
  }),
];
