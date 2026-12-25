/**
 * Sharp Centre for Design, OCAD University, 2004 (Will Alsop): a two-storey box in white ribbed metal, sprinkled with black
 * squares, held 26 m above McCaul Street and Grange Park by six pairs of tapering, coloured steel legs.
 */
import { Geo, rng, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { Face, ccw, clean, lookFrom, rect, reveal, ringCircle, ringRect, sheet, v3, worldRing } from './kit.ts';
import { GL, L, litGlass } from './mats.ts';
import { FacadeStyle, type BuildingRec } from '../../shared/city-types.ts';
import type { LandmarkDef } from './types.ts';

const OX = -596.45, OZ = -869.9, inWorld = worldRing(OX, OZ, 0);
/** Half sizes of the box, soffit and roof, size of one square. */
const HX = 15.75, HZ = 42.3, Y0 = 26.05, Y1 = 36.65, M = 0.7;
const WHITE = defineMaterial('lm.ocad.white', { color: [0.85, 0.855, 0.85], rough: 0.5, tex: 'metal_corrugated', texSize: 2.6, emissive: [0.74, 0.7, 0.92], emit: 0.045, channel: Emit.Night });
const SOFFIT = defineMaterial('lm.ocad.soffit', { color: [0.85, 0.855, 0.85], rough: 0.5, tex: 'metal_corrugated', texSize: 2.6, noSnow: true, emissive: [0.5, 0.47, 1], emit: 0.16, channel: Emit.Night });
const BLACK = defineMaterial('lm.ocad.black', { color: [0.028, 0.029, 0.032], rough: 0.8, noSnow: true });
const RIM = defineMaterial('lm.ocad.rim', { color: [0.88, 0.885, 0.88], rough: 0.5 }), ROOF = defineMaterial('lm.ocad.roof', { color: [0.56, 0.56, 0.55], rough: 0.95, tex: 'roof_gravel' });
const CLAD = defineMaterial('lm.ocad.clad', { color: [0.075, 0.077, 0.082], rough: 0.55, metal: 0.2, tex: 'metal_corrugated', texSize: 5.2 });
const DUCT = defineMaterial('lm.ocad.duct', { color: [0.78, 0.79, 0.79], rough: 0.4, metal: 0.4 });
const paint = (n: string, c: [number, number, number]) => defineMaterial(`lm.ocad.leg.${n}`, { color: c, rough: 0.28, coat: 0.6 });
const LEG = { black: paint('black', [0.035, 0.038, 0.05]), blue: paint('blue', [0.05, 0.4, 0.68]), purple: paint('purple', [0.27, 0.12, 0.38]), white: paint('white', [0.84, 0.83, 0.78]), red: paint('red', [0.4, 0.05, 0.08]), yellow: paint('yellow', [0.92, 0.74, 0.03]), gold: paint('gold', [0.85, 0.58, 0.04]) };
const STAIR = defineMaterial('lm.ocad.stair', { color: [0.6, 0.025, 0.035], rough: 0.45 });
/** Window linings: painted, and lit by the studio behind them after dark. */
const LINING = ([[0.8, 0.07, 0.05], [0.9, 0.7, 0.05], [0.35, 0.65, 0.1], [0.08, 0.55, 0.62], [0.1, 0.25, 0.65], [0.9, 0.35, 0.06], [0.85, 0.85, 0.82]] as [number, number, number][]).map((c, i) => defineMaterial(`lm.ocad.lining.${i}`, { color: c, rough: 0.5, noSnow: true, emissive: c, emit: 1.1, channel: Emit.Interior }));

type Cell = [number, number, number, number];
/** Scatter windows and black squares over a grid; the squares like to touch corner to corner. */
function scatter(seed: number, cols: number, rows: number, windows: boolean, share: number): { black: Cell[]; win: Cell[] } {
  const R = rng(seed), used = new Uint8Array(cols * rows), free = (c: number, r: number, w: number, h: number): boolean => { if (c < 0 || r < 0 || c + w > cols || r + h > rows) return false; for (let i = c; i < c + w; i++) for (let j = r; j < r + h; j++) if (used[j * cols + i]) return false; return true; };
  const take = (list: Cell[], c: number, r: number, w: number, h: number): boolean => { if (!free(c, r, w, h)) return false; for (let i = c; i < c + w; i++) for (let j = r; j < r + h; j++) used[j * cols + i] = 1; list.push([c, r, w, h]); return true; };
  const win: Cell[] = [], black: Cell[] = [];
  if (windows) for (const base of [2, 8]) for (let c = 1 + Math.floor(R() * 3); c < cols - 2;) { const k = R(), w = k < 0.5 ? 2 : k < 0.62 ? 2 : 1, h = k < 0.5 ? 2 : k < 0.62 ? 1 : k < 0.88 ? 2 : 1; take(win, c, base + Math.floor(R() * 4), w, h); c += w + 1 + Math.floor(R() * 4); }
  if (!windows) for (let i = 0; i < 26; i++) take(black, Math.floor(R() * cols), Math.floor(R() * rows), 2, 2);
  const want = cols * rows * share, side = (c: number, r: number): boolean => ([[1, 0], [-1, 0], [0, 1], [0, -1]] as V2[]).some(([i, j]) => c + i >= 0 && c + i < cols && r + j >= 0 && r + j < rows && used[(r + j) * cols + c + i]); let n = 0, tries = 0;
  while (n < want && tries++ < 20000) { let c = Math.floor(R() * cols), r = Math.floor(R() * rows); if ((side(c, r) && R() < 0.85) || !take(black, c, r, 1, 1)) continue; n++; while (R() < 0.22) { c += 1; r += R() < 0.5 ? 1 : -1; if (!take(black, c, r, 1, 1)) break; n++; } }
  return { black, win };
}

function box(g: Geo, hi: boolean): void {
  const H = Y1 - Y0, rows = 15, mh = H / rows, ring = ringRect(-HX, -HZ, HX, HZ), IN = 0.55, YR = Y1 - 0.45, R = rng(77);
  Face.ring(ring).forEach((f, side) => {
    const cols = Math.round(f.len / M), mw = f.len / cols, { black, win } = scatter(200 + side, cols, rows, true, 0.125);
    const cell = ([c, r, w, h]: Cell, d: number): void => { const u0 = c * mw, u1 = (c + w) * mw, a = r * mh, b = (r + h) * mh; g.quad(f.p(u0, Y0 + a, d), f.p(u1, Y0 + a, d), f.p(u1, Y0 + b, d), f.p(u0, Y0 + b, d), [[u0, a], [u1, a], [u1, b], [u0, b]]); };
    const loops = win.map(([c, r, w, h]) => rect(c * mw, Y0 + r * mh, (c + w) * mw, Y0 + (r + h) * mh));
    g.use(WHITE); sheet(g, f, rect(0, Y0, f.len, Y1), hi ? loops : [], 0);
    g.use(BLACK); black.forEach((b, i) => { if (hi || i % 2 === 0) cell(b, hi ? 0.018 : 0.12); });
    // black squares of the top row turn over the rim
    if (hi) for (const [c, r, w] of black) if (r === rows - 1) { const u0 = c * mw, u1 = (c + w) * mw; g.quad(f.p(u0, Y1 + 0.012, 0.018), f.p(u1, Y1 + 0.012, 0.018), f.p(u1, Y1 + 0.012, -IN), f.p(u0, Y1 + 0.012, -IN)); }
    win.forEach((w, i) => {
      if (!hi) { g.use(litGlass(R())); cell(w, 0.12); return; }
      g.use(LINING[Math.floor(R() * LINING.length)]!); reveal(g, f, loops[i]!, 0, -0.32); g.use(R() < 0.8 ? litGlass(0.55 + 0.45 * R()) : GL.dark); cell(w, -0.3);
      if (w[2] === 2) { g.use(L.frameDark); const um = (w[0] + (R() < 0.5 ? 0.5 : 1.5)) * mw; g.quad(f.p(um - 0.03, Y0 + w[1] * mh, -0.27), f.p(um + 0.03, Y0 + w[1] * mh, -0.27), f.p(um + 0.03, Y0 + (w[1] + w[3]) * mh, -0.27), f.p(um - 0.03, Y0 + (w[1] + w[3]) * mh, -0.27)); }
    });
    if (hi) { g.use(RIM); const q = Face.ring(ringRect(-HX + IN, -HZ + IN, HX - IN, HZ - IN))[side]!; g.quad(q.p(q.len, YR), q.p(0, YR), q.p(0, Y1), q.p(q.len, Y1)); }
  });
  g.use(RIM); if (hi) g.cap(ring, Y1, true, [ringRect(-HX + IN, -HZ + IN, HX - IN, HZ - IN)]); g.use(ROOF); if (hi) g.cap(ringRect(-HX + IN, -HZ + IN, HX - IN, HZ - IN), YR, true); else g.cap(ring, Y1, true);
  // underside, seen by everybody who walks below it
  const nx = 45, nz = 121, ux = (2 * HX) / nx, uz = (2 * HZ) / nz, { black } = scatter(41, nx, nz, false, 0.08);
  const under = (x0: number, z0: number, x1: number, z1: number, y: number): void => { g.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]); };
  g.use(SOFFIT); under(-HX, -HZ, HX, HZ, Y0); g.use(BLACK); for (const [c, r, w, h] of black) if (hi || w === 2) under(-HX + c * ux, -HZ + r * uz, -HX + (c + w) * ux, -HZ + (r + h) * uz, Y0 - (hi ? 0.02 : 0.12));
}

/** Foot, top and paint of every leg, from the city's survey of the building. The feet stand on the pavement and on the lawn; the heads end under the box. */
const LEGS: [V2, V2, number][] = [
  [[-608.9, -832.6], [-604.8, -835.2], LEG.black], [[-598.9, -832.6], [-603.2, -835.2], LEG.blue], [[-593.0, -831.5], [-589.4, -835.1], LEG.black], [[-584.7, -839.8], [-588.15, -836.35], LEG.purple],
  [[-609, -858.5], [-604.8, -858.5], LEG.yellow], [[-598.9, -858.5], [-603.2, -858.5], LEG.yellow], [[-593.25, -857.1], [-590.2, -857.9], LEG.black], [[-584.35, -859.9], [-587.4, -859.06], LEG.white],
  [[-582, -877.2], [-587.66, -880.66], LEG.red], [[-582, -885.4], [-587.66, -881.94], LEG.black], [[-582.1, -900], [-587.7, -903.5], LEG.gold], [[-582.1, -908.5], [-587.7, -904.6], LEG.black],
];
function legs(g: Geo, hi: boolean): void {
  for (const [a, b, m] of LEGS) {
    const A: V3 = [a[0] - OX, 0.15, a[1] - OZ], B: V3 = [b[0] - OX, Y0 + 0.02, b[1] - OZ], n = hi ? 16 : 5, at = (t: number): V3 => v3.add(A, v3.scale(v3.sub(B, A), t)); g.use(m);
    if (!hi) { g.cylinder(A, B, 0.44, 0.4, n, false); continue; }
    g.cylinder(A, at(0.1), 0.24, 0.457, n, false); g.cylinder(at(0.1), at(0.88), 0.457, 0.457, n, false); g.cylinder(at(0.88), B, 0.457, 0.2, n, false);
    g.use(L.stoneDark); g.cylinder([A[0], 0.13, A[2]], [A[0], 0.21, A[2]], 0.62, 0.6, 16, 'top');
  }
}

/** Red exit stair down to the old college, lift core, and the black screen round the old roof. */
function links(g: Geo, hi: boolean): void {
  const x0 = -598.83 - OX, x1 = -596.33 - OX, P = (x: number, z: number, y: number): V3 => [x, y, z - OZ];
  const a = (x: number): V3 => P(x, -861.2, 14.2), b = (x: number): V3 => P(x, -837.8, Y0), c = (x: number): V3 => P(x, -845.1, Y0), d = (x: number): V3 => P(x, -861.2, 17.9);
  g.use(STAIR); g.quad(b(x1), a(x1), d(x1), c(x1)); g.quad(b(x0), c(x0), d(x0), a(x0)); g.quad(a(x1), b(x1), b(x0), a(x0)); g.quad(c(x1), d(x1), d(x0), c(x0));
  g.use(CLAD); const core = ringRect(-604.3 - OX, -898.1 - OZ, -596.1 - OX, -886.7 - OZ); g.extrude(core, 13.7, Y0, {}); g.extrude(core, Y1 - 0.45, Y1 + 4.05, { top: true, topMat: ROOF });
  const U = [-625.4, -870.3, -625.4, -861, -586.4, -861, -586.4, -870.3, -589.6, -870.3, -589.6, -863, -622.2, -863, -622.2, -870.3].map((v, i) => v - (i % 2 ? OZ : OX)); g.extrude(U, 13.7, 18.66, { top: true });
  // plant on the roof, placed from the city's aerial photograph
  const y = Y1 - 0.45, unit = (x: number, z: number, w: number, d: number, h: number): void => { g.box(x - OX, y + 0.25 + h / 2, z - OZ, w, h, d, 'b'); };
  g.use(DUCT); for (const [x, z, w, d, h] of [[-596, -906.4, 16.4, 1.9, 1.5], [-587.4, -896.9, 2, 7.4, 1.6], [-594.2, -898.2, 1.7, 4.2, 1.5], [-594.6, -890.2, 2.2, 5.4, 1.6], [-599.4, -870.3, 4, 2.6, 1.8]] as const) unit(x, z, w, d, h);
  if (hi) {
    for (const [x, z, w, d, h] of [[-608.6, -895, 1.8, 6, 1.4], [-608.4, -888, 2.2, 4.4, 1.5], [-590, -889, 2, 4, 1.4], [-600.4, -882.4, 3.6, 1.8, 1.3], [-599.7, -876.4, 1.6, 5, 1.2], [-593.4, -877.2, 2, 6.4, 1.3], [-587, -875.4, 1.8, 4.6, 1.3], [-606, -871.3, 6, 1.6, 1.1], [-599.6, -862.4, 1.8, 6, 1.3], [-609, -858.4, 2, 3.4, 1.5], [-588.8, -860, 2.6, 2.6, 1.5], [-600, -855.6, 2, 4.6, 1.3], [-604.4, -847.5, 6.4, 1.9, 1.3], [-590.4, -848.2, 7, 2, 1.4], [-599.6, -844.4, 1.8, 6.6, 1.3], [-604.6, -839.4, 6.2, 2.2, 1.4], [-600, -834.2, 3.6, 2.2, 1.4], [-594.4, -835, 5.4, 1.6, 1.2], [-596.6, -852, 0.8, 9, 0.7]] as const) unit(x, z, w, d, h);
    g.use(L.stoneDark); g.box(-597 - OX, y + 0.03, -870 - OZ, 1.4, 0.06, 62, 'b');
  }
}

/**
 * The brick college of 1957 below. OpenStreetMap draws its street side two and a half metres too far out, and the legs on McCaul Street would run through
 * the wall; the city's survey has the wall where the photographs show it, a metre behind the legs at the edge of the roof. Between them the tall glass hall.
 */
const COLLEGE = { x: -586.42, /** street wall */ s: -860.8, n: -962.91, hall: [-883.1, -903.4] } as const;
const college = (): BuildingRec[] => {
  const C = COLLEGE, [h0, h1] = C.hall, of = (outer: number[], y1: number, o: Partial<BuildingRec>): BuildingRec => ({ name: 'OCAD University', outer, y0: 0, y1, style: FacadeStyle.ConcreteSlab, wall: [136, 82, 62], glass: [62, 70, 75], trim: [92, 88, 84], floorH: 4.5, groundH: 4.9, bayW: 2.88, balcony: 0, roof: 0, tier: 0, seed: 62260, use: 4, frontage: [], hall: 'campus', ...o });
  return [
    of([-623.09, -962.85, -623.03, -925.26, -625.55, -925.25, -625.46, C.s, C.x, C.s, C.x, h0, -592.5, h0, -592.5, h1, C.x, h1, C.x, -923.48, -585.91, -923.48, -585.98, C.n], 13.86, { frontage: [3, 4, 8, 10] }),
    of([-592.5, h1, -592.5, h0, C.x, h0, C.x, h1], 14.4, { style: FacadeStyle.GlassCurtain, wall: [150, 158, 156], glass: [74, 96, 94], trim: [160, 166, 164], floorH: 3, groundH: 5.2, bayW: 1.45, seed: 2004, frontage: [2] }),
  ];
};
/** No tree in the way of a leg or of the stair: the lower half of every leg with room to spare. */
const clearing = (): number[][] => [...LEGS.map(([a, b]) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, e = l * 0.55, w = 2.6, P = (s: number, t: number): V2 => [a[0] + ux * s - uz * t, a[1] + uz * s + ux * t]; return [...P(-w, w), ...P(e + w, w), ...P(e + w, -w), ...P(-w, -w)]; }), ringRect(-600.8, -861, -594.4, -846)];

function build(hi: boolean): Geo { const g = new Geo(); box(g, hi); legs(g, hi); links(g, hi); return clean(g); }

export const ocad: LandmarkDef = {
  id: 'ocad', name: 'Sharp Centre for Design', x: OX, z: OZ, yaw: 0,
  blurb: 'Will Alsop\'s flying tabletop of 2004: two floors of studios for OCAD University in a speckled box, 26 metres up on twelve steel legs painted like crayons.',
  clear: [ringRect(-606, -871.5, -598, -863.5), ringRect(-624.6, -866.2, -623, -864.8), ringRect(-606, -906.5, -603, -903)], bare: clearing().map(ccw),
  view: lookFrom(-565.6, -812, -594, -856),
  build() {
    const blue: V3 = [0.5, 0.46, 1];
    return {
      geo: build(true), far: build(false), buildings: college(), solid: LEGS.map(([a, b]) => inWorld(ringCircle(a[0] - OX + (b[0] - a[0]) * 0.03, a[1] - OZ + (b[1] - a[1]) * 0.03, 0.62, 8))),
      lights: ([[-596, -845], [-596, -874], [-590, -895]] as V2[]).map(([x, z], i) => ({ pos: [x - OX, i ? 15.2 : 12, z - OZ] as V3, color: blue, intensity: 60, range: 24, dir: [0, 1, 0] as V3, cone: 1.2 })),
    };
  },
};
