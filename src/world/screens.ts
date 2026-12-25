/**
 * LED advertising boards: where they hang, their cabinets, and the shader that plays the adverts.
 *
 *   const geo = buildScreens(buildings, { skip, panels });      // one mesh in world space, lit faces use Emit.Screen
 *   registerChunk('screens', SCREENS_WGSL);                      // before materials are made
 *   material.setParameter('screensAtlas', texture)               // public/textures/screens.webp, sRGB, mip chain, clamped
 *
 * All brands are invented. The page is drawn by tools/signs/screens-art.ts from the SCREEN_ART table below.
 */
import type { BuildingRec, BuildingsFile } from '../shared/city-types.ts';
import { defineMaterial, Emit, M } from '../core/materials.ts';
import { Geo, type V3 } from '../core/geo.ts';
import { downtown } from '../shared/sheets.ts';

// ---- the page ------------------------------------------------------------------------------------------------------------
export const SCREENS_PAGE = 2048;
/** x, y, w, h in texels. ch 0..2: white lettering kept in the red, green or blue channel; 3: a picture in full colour with alpha. */
export interface ArtCell { id: string; x: number; y: number; w: number; h: number; ch: 0 | 1 | 2 | 3 }
type Size = [id: string, w: number, h: number];

const PICTURES: Size[][] = [
  [['phones', 440, 480], ['bottle', 320, 480], ['shoe', 768, 432], ['lantern', 208, 272], ['citrus', 256, 256]],
  [['label', 640, 360], ['car', 960, 320], ['plane', 420, 160]],
  [['skyline', 1024, 256], ['crowd', 1000, 176]],
  [['bun', 512, 200], ['base', 512, 120], ['patty', 512, 104], ['cheese', 480, 100]],
  [['leaf', 512, 90], ['tomato', 512, 72], ['wheel', 160, 160]],
];
const LETTERING: Size[] = [
  ['nl_name', 747, 72], ['nl_head', 608, 60], ['nl_sub', 685, 40], ['fz_name', 321, 150], ['fz_head', 699, 62], ['fz_sub', 498, 62], ['br_name', 730, 44], ['br_head', 1142, 120], ['br_sub', 682, 42],
  ['au_name', 529, 130], ['au_head', 567, 40], ['au_sub', 527, 44], ['la_name', 396, 96], ['la_head', 345, 60], ['la_sub', 395, 34], ['mm_1', 807, 104], ['mm_2', 618, 104], ['mm_sub', 809, 42], ['mm_3', 450, 46],
  ['ke_name', 651, 72], ['ke_head', 668, 46], ['ke_sub', 452, 34], ['bb_name', 648, 104], ['bb_1', 544, 120], ['bb_2', 452, 120], ['bb_sub', 739, 40], ['od_name', 622, 150], ['od_sub', 836, 38], ['so_name', 356, 90],
  ['so_head', 615, 56], ['so_sub', 583, 34], ['gl_name', 856, 104], ['gl_head', 707, 50], ['gl_sub', 907, 34], ['pl_1', 434, 92], ['pl_2', 397, 92], ['pl_sub', 758, 44], ['pl_in', 488, 36], ['ci_name', 504, 40],
  ['ci_sub', 515, 44], ['tk_1', 1009, 44], ['tk_2', 1290, 44], ['tk_3', 891, 44], ['tk_4', 1563, 44], ['pp_1', 348, 84], ['pp_2', 420, 84], ['pp_sub', 390, 42], ['pp_hi', 282, 42], ['figures', 896, 96], ['flaps', 1672, 64],
];

function layOut(): Record<string, ArtCell> {
  const out: Record<string, ArtCell> = {}, G = 8; let y = G / 2;
  for (const row of PICTURES) { let x = G / 2, h = 0; for (const [id, w, k] of row) { out[id] = { id, x, y, w, h: k, ch: 3 }; x += w + G; h = Math.max(h, k); } y += h + G; }
  // lettering: three independent layers of shelves below the pictures
  const layers = [0, 1, 2].map(() => ({ y, shelves: [] as { x: number; y: number; h: number }[] }));
  for (const [id, w, h] of [...LETTERING].sort((a, b) => b[2] - a[2] || b[1] - a[1])) {
    let hit = false;
    for (const [c, L] of layers.entries()) { const s = L.shelves.find((q) => q.h >= h && q.h < h * 1.6 && q.x + w + G <= SCREENS_PAGE); if (s) { out[id] = { id, x: s.x, y: s.y, w, h, ch: c as 0 | 1 | 2 }; s.x += w + G; hit = true; break; } }
    if (hit) continue;
    const L = layers.reduce((a, b) => (b.y < a.y ? b : a)), c = layers.indexOf(L) as 0 | 1 | 2;
    out[id] = { id, x: G / 2, y: L.y, w, h, ch: c }; L.shelves.push({ x: G / 2 + w + G, y: L.y, h }); L.y += h + G;
  }
  for (const L of layers) if (L.y > SCREENS_PAGE) throw new Error(`screens page overflows: ${L.y}`);
  return out;
}
export const SCREEN_ART = layOut();

// ---- the boards ------------------------------------------------------------------------------------------------------------
/** The lit face of a board. `yaw` is the way it looks, like every model: 0 = grid north (−Z), counter-clockwise from above. */
export interface ScreenPanel {
  x: number; y: number; z: number; yaw: number; w: number; h: number;
  /** Which programme it plays, 0..47; 48 + n shows advert n for ever. Chosen from the position when left out. */ list?: number;
  /** Someone else models the cabinet: add the lit face only. */ bare?: boolean;
  /** What carries it (default: a wall `gap` metres behind the cabinet). */ on?: 'wall' | 'roof'; gap?: number;
  /** Printed cloth instead of lamps: one picture that stands still, lit by the sun and after dark by lamps along its edge. */ print?: boolean;
}
export interface ScreenOptions {
  /** Boards that belong to a landmark, e.g. SCREEN_PANELS of the square. Own boards closer than 9 m to one of them are left out. */ panels?: readonly ScreenPanel[];
  /** Buildings that are not drawn (replaced by a landmark): nothing is mounted on them. */ skip?: (b: BuildingRec) => boolean;
}
/** Wanted boards: a point near the wall, the way the wall faces, centre height, size. `lift` puts it on the roof edge instead. */
interface Site { x: number; z: number; n: [number, number]; y: number; w: number; h: number; lift?: number; list: number }
/** The boards round Yonge–Dundas Square hang on models of their own (src/models/landmarks); these are the others. */
const SITES: Site[] = downtown<Site>([
  // Bay & Front
  { x: 136.3, z: 134.7, n: [0, 1], y: 16.6, w: 12.8, h: 7.2, list: 15 }, { x: 128.7, z: 127.1, n: [-1, 0], y: 16.6, w: 12.8, h: 7.2, list: 15 },
  { x: 84, z: 129.5, n: [0, 1], y: 17.6, w: 14.2, h: 8, list: 16 },
  // King & John
  { x: -706.5, z: -166.8, n: [0, 1], y: 16.4, w: 13.6, h: 7.6, list: 17 }, { x: -698.6, z: -174.6, n: [1, 0], y: 16.4, w: 13.6, h: 7.6, list: 17 },
  { x: -669, z: -169.6, n: [0, 1], y: 12.7, w: 14.2, h: 8, list: 18 },
  { x: -703.2, z: -148.9, n: [0, -1], y: 0, w: 8.4, h: 5.6, lift: 1.5, list: 19 },
]);

const inside = (r: readonly number[], x: number, z: number) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1]! > z !== r[j + 1]! > z && x < ((r[j]! - r[i]!) * (z - r[i + 1]!)) / (r[j + 1]! - r[i + 1]!) + r[i]!) c = !c; return c; };

/** Finds the real wall for a wanted board and fits the board to it. Null when the building is gone or something stands in the way. */
function mount(b: BuildingsFile, s: Site, skip?: (b: BuildingRec) => boolean): ScreenPanel | null {
  const near = b.buildings.filter((q) => { const r = q.outer; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]!); x1 = Math.max(x1, r[i]!); z0 = Math.min(z0, r[i + 1]!); z1 = Math.max(z1, r[i + 1]!); } return x0 < s.x + 30 && x1 > s.x - 30 && z0 < s.z + 30 && z1 > s.z - 30 && !skip?.(q); });
  let best: ScreenPanel | null = null, score = 1e9;
  for (const q of near) {
    const r = q.outer, m = r.length / 2;
    for (let i = 0; i < m; i++) {
      const j = (i + 1) % m, ax = r[i * 2]!, az = r[i * 2 + 1]!, dx = r[j * 2]! - ax, dz = r[j * 2 + 1]! - az, L = Math.hypot(dx, dz); if (L < 3) continue;
      const tx = dx / L, tz = dz / L, nx = -tz, nz = tx; if (nx * s.n[0] + nz * s.n[1] < 0.95) continue;
      const off = (s.x - ax) * nx + (s.z - az) * nz, u0 = (s.x - ax) * tx + (s.z - az) * tz; if (Math.abs(off) > 5 || u0 < -3 || u0 > L + 3) continue;
      let w = Math.min(s.w, L - 0.5), h = (s.h * w) / s.w, y = s.y; if (w < s.w * 0.55) continue;
      if (s.lift !== undefined) y = q.y1 + s.lift + h / 2;
      else { const top = q.y1 - 0.5, low = Math.max(q.y0 + 0.4, 5.2); if (top - low < h * 0.6) continue; if (top - low < h) { h = top - low; w = (s.w * h) / s.h; } y = Math.min(top - h / 2, Math.max(low + h / 2, y)); if (Math.abs(y - s.y) > 6) continue; }
      const u = Math.min(L - w / 2 - 0.2, Math.max(w / 2 + 0.2, u0)), cx = ax + tx * u, cz = az + tz * u;
      const blocked = near.some((o) => (o !== q || s.lift !== undefined) && o.y1 > y - h / 2 + 0.3 && o.y0 < y + h / 2 - 0.3 && [-0.46, 0, 0.46].some((k) => inside(o.outer, cx + tx * w * k + nx * 0.7, cz + tz * w * k + nz * 0.7)));
      if (blocked) continue;
      const v = Math.abs(off) + Math.abs(u - u0) * 0.3 + (s.w - w) * 0.5; if (v >= score) continue;
      const out = s.lift !== undefined ? -0.6 : GAP + DEEP; score = v;
      best = { x: cx + nx * out, y, z: cz + nz * out, yaw: Math.atan2(-nx, -nz), w, h, list: s.list, on: s.lift !== undefined ? 'roof' : 'wall', gap: s.lift !== undefined ? s.lift : GAP };
    }
  }
  return best;
}
const GAP = 0.32, DEEP = 0.42, RIM = 0.14;

/** Every board that is drawn: those handed in, then the ones of this module that fit the city as it is. */
export function screenPanels(b: BuildingsFile, o: ScreenOptions = {}): ScreenPanel[] {
  const given = o.panels ?? [], out: ScreenPanel[] = [...given];
  for (const s of SITES) { const p = mount(b, s, o.skip); if (p && !given.some((g) => Math.hypot(g.x - p.x, g.y - p.y, g.z - p.z) < 9)) out.push(p); }
  return out;
}

/** Aspect classes stored in the screen id, so the shader can lay out adverts for the shape of the board. Class 0 = 16:9. */
const ASPECTS = [16 / 9, 0.24, 0.34, 0.45, 0.56, 0.7, 0.85, 1, 1.2, 1.45, 2, 2.4, 3.1, 4, 5.6, 8] as const;
/** Screen id for a programme on a board of this shape; ids stay below 1024. */
export function screenId(list: number, w: number, h: number): number {
  const a = Math.log(w / h); let k = 0; ASPECTS.forEach((q, i) => { if (Math.abs(Math.log(q) - a) < Math.abs(Math.log(ASPECTS[k]!) - a)) k = i; });
  return (list & 63) | (k << 6);
}

/** Bit of the screen id that turns lamps into printed cloth. */
export const PRINT = 1024;
/** What the board shows, as the shaders want it. */
export const panelId = (p: ScreenPanel): number => screenId(p.list ?? Math.abs(Math.round(p.x * 7.3 + p.z * 3.1 + p.y)) % 48, p.w, p.h) | (p.print ? PRINT : 0);

export const SCREEN_MAT = defineMaterial('screen.led', { color: [0.02, 0.02, 0.022], rough: 0.25, emissive: [1, 1, 1], emit: 2.4, channel: Emit.Screen, noSnow: true });
const CASE = defineMaterial('screen.case', { color: [0.055, 0.057, 0.062], rough: 0.55, metal: 0.3, noSnow: true }), STEEL = M.galvanised;

export function buildScreens(b: BuildingsFile, o: ScreenOptions = {}): Geo {
  const g = new Geo();
  for (const p of screenPanels(b, o)) addScreen(g, p);
  return g;
}
/** A lit face that follows a plan path, walked with the wall on the left: one picture across all of a curved or folded board. Its frame is up to the caller. */
export function addWrap(g: Geo, path: readonly number[], y0: number, y1: number, list: number, print = false): Geo {
  const n = path.length / 2, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1]! + Math.hypot(path[i * 2]! - path[i * 2 - 2]!, path[i * 2 + 1]! - path[i * 2 - 1]!));
  const L = s[n - 1]!, id = screenId(list, L, y1 - y0) | (print ? PRINT : 0), u = (i: number) => id + 0.0004 + (0.9992 * s[i]!) / L; g.use(SCREEN_MAT);
  for (let i = 0; i + 1 < n; i++) { const a = path[i * 2]!, b = path[i * 2 + 1]!, c = path[i * 2 + 2]!, d = path[i * 2 + 3]!; g.quad([a, y0, b], [c, y0, d], [c, y1, d], [a, y1, b], [[u(i), 0], [u(i + 1), 0], [u(i + 1), 1], [u(i), 1]]); }
  return g;
}
/** Flat boards that stand in for such a face where only its light matters: `k` of them, each as wide as its part. They all play the same programme. */
export function wrapPanels(path: readonly number[], y0: number, y1: number, list: number, k: number, print = false): ScreenPanel[] {
  const n = path.length / 2, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1]! + Math.hypot(path[i * 2]! - path[i * 2 - 2]!, path[i * 2 + 1]! - path[i * 2 - 1]!));
  const L = s[n - 1]!, at = (t: number): [number, number] => { let i = 0; while (i < n - 2 && s[i + 1]! < t) i++; const f = (t - s[i]!) / (s[i + 1]! - s[i]!); return [path[i * 2]! + (path[i * 2 + 2]! - path[i * 2]!) * f, path[i * 2 + 1]! + (path[i * 2 + 3]! - path[i * 2 + 1]!) * f]; };
  return Array.from({ length: k }, (_, j) => { const [a, b] = at((L * j) / k), [c, d] = at((L * (j + 1)) / k), l = Math.hypot(c - a, d - b); return { x: (a + c) / 2, y: (y0 + y1) / 2, z: (b + d) / 2, yaw: Math.atan2((d - b) / l, -(c - a) / l), w: l, h: y1 - y0, list, bare: true, ...(print ? { print } : {}) }; });
}
/** One board: lit face, bevelled frame, cabinet, and the steelwork that holds it. */
export function addScreen(g: Geo, p: ScreenPanel): Geo {
  const { w, h } = p, nx = -Math.sin(p.yaw), nz = -Math.cos(p.yaw), tx = nz, tz = -nx; // t runs to the right for somebody looking at the board
  const at = (u: number, v: number, d: number): V3 => [p.x + tx * u + nx * d, p.y + v, p.z + tz * u + nz * d];
  const id = panelId(p), W = w / 2, H = h / 2, a = 0.0004;
  g.use(SCREEN_MAT); g.quad(at(-W, -H, 0), at(W, -H, 0), at(W, H, 0), at(-W, H, 0), [[id + a, 0], [id + 1 - a, 0], [id + 1 - a, 1], [id + a, 1]]);
  if (p.bare) return g;
  const R = RIM, F = 0.035, B = -DEEP, bv = 0.03, X = W + R, Y = H + R; g.use(CASE);
  // frame: a lip around the lit face, its front, a small bevel, then the sides of the cabinet
  const ring = (u: number, v: number, d: number): V3[] => [at(-u, -v, d), at(u, -v, d), at(u, v, d), at(-u, v, d)];
  const loops = [ring(W, H, -0.004), ring(W, H, F), ring(X - bv, Y - bv, F), ring(X, Y, F - bv), ring(X, Y, B)];
  for (let k = 0; k < loops.length - 1; k++) for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, p0 = loops[k]!, p1 = loops[k + 1]!; g.quad(p0[i]!, p1[i]!, p1[j]!, p0[j]!); }
  const back = loops[4]!; g.quad(back[1]!, back[0]!, back[3]!, back[2]!);
  const bar = (q: V3, r: V3, s: number) => { g.tube([q, r], s, 4, false); };
  const n = Math.max(2, Math.round(w / 3.4) + 1), gap = p.gap ?? GAP; g.use(STEEL);
  for (let i = 0; i < n; i++) {
    const u = -W + 0.5 + ((w - 1) * i) / (n - 1);
    if (p.on === 'roof') { // posts behind the cabinet, a raking strut to the roof, rails between the posts
      const foot = -H - gap - 0.02; bar(at(u, foot, B - 0.12), at(u, H * 0.9, B - 0.12), 0.09); bar(at(u, foot + 0.02, B - 0.12 - h * 0.42), at(u, H * 0.35, B - 0.16), 0.06);
      if (i) for (const v of [-H * 0.75, H * 0.6]) bar(at(u - (w - 1) / (n - 1), v, B - 0.24), at(u, v, B - 0.24), 0.05);
    } else for (const v of [-H + 0.4, H - 0.4]) bar(at(u, v, B + 0.01), at(u, v, B - gap - 0.05), 0.055);
  }
  if (w * h > 60) { // service walk below the big boards
    const v = -Y - 0.35, d0 = B - (p.on === 'roof' ? 0.05 : gap), d1 = 0.55, q = (u: number, dv: number, d: number) => at(u, v + dv, d); g.use(CASE);
    g.quad(q(-W, 0, d1), q(W, 0, d1), q(W, 0, d0), q(-W, 0, d0)); g.quad(q(-W, -0.07, d0), q(W, -0.07, d0), q(W, -0.07, d1), q(-W, -0.07, d1)); g.quad(q(-W, -0.07, d1), q(W, -0.07, d1), q(W, 0, d1), q(-W, 0, d1)); g.quad(q(W, -0.07, d1), q(W, -0.07, d0), q(W, 0, d0), q(W, 0, d1)); g.quad(q(-W, -0.07, d0), q(-W, -0.07, d1), q(-W, 0, d1), q(-W, 0, d0));
    g.use(STEEL); bar(q(-W, 0.28, d1 - 0.03), q(W, 0.28, d1 - 0.03), 0.02); for (let i = 0; i < n; i++) { const u = -W + 0.05 + ((w - 0.1) * i) / (n - 1); bar(q(u, 0, d1 - 0.03), q(u, 0.28, d1 - 0.03), 0.016); }
  }
  return g;
}

/** Soft light the boards throw on the pavement after dark, in the form LightList.add() takes (world space, yaw 0). */
export function screenLights(panels: readonly ScreenPanel[]): { pos: V3; color: [number, number, number]; intensity: number; range: number; dir: V3; cone: number }[] {
  const tints: [number, number, number][] = [[0.62, 0.78, 1], [1, 0.72, 0.86], [0.72, 1, 0.9], [1, 0.86, 0.66], [0.8, 0.74, 1]];
  return panels.map((p, i) => { const e = p.print ? 0.22 : 1, nx = -Math.sin(p.yaw), nz = -Math.cos(p.yaw), k = Math.sqrt(p.w * p.h); return { pos: [p.x + nx * 0.8, p.y - p.h * 0.2, p.z + nz * 0.8], color: tints[i % tints.length]!, intensity: p.w * p.h * 0.34 * e, range: 14 + k * 2.4, dir: [nx * 0.74, -0.67, nz * 0.74], cone: 1.35 }; });
}

// ---- the adverts -----------------------------------------------------------------------------------------------------------
export const ADVERTS = ['northlight', 'fizzley', 'boreal', 'aurelia', 'lark', 'market', 'kestrel', 'arcade', 'burger', 'odile', 'sona', 'glowlab', 'concert', 'city', 'ribbon'] as const;
/** Seconds each advert stays, including the change to the next one. */
export const SCREEN_SLOT = 9;

const cells = Object.values(SCREEN_ART).map((c) => `const SCR_${c.id} = vec4f(${c.x + (c.ch === 3 ? 0 : c.ch * 4096)}.0, ${c.y}.0, ${c.w}.0, ${c.h}.0);`).join('\n');
const FLAP = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789$', pack = (t: string) => { const u = [0, 0, 0]; [...t.padEnd(15)].forEach((ch, i) => { u[Math.floor(i / 5)]! |= FLAP.indexOf(ch) << ((i % 5) * 6); }); return `vec3u(${u.map((v) => `${v >>> 0}u`).join(', ')})`; };
const FARES = ['HALIFAX     129', 'VANCOUVER   249', 'REYKJAVIK   389', 'ST JOHNS    159', 'LISBON      459', 'WHITEHORSE  319', 'MONTREAL     89', 'MEXICO CITY 349'];

/**
 * The shader. `hour` and `temperature` are WGSL expressions for the clock and thermometer of the city board, for example
 * screensWgsl({ hour: 'frame.misc.y', temperature: 'frame.wx2.y' }); without them that board shows a time lapse instead.
 */
export function screensWgsl(o: { hour?: string; temperature?: string } = {}): string {
  return /* wgsl */ `
// ---- LED advertising boards (src/world/screens.ts) --------------------------------------------------------------------
// Binding: the page public/textures/screens.webp as sRGB colour with a full mip chain, clamped, trilinear:
//   screensAtlas, screensAtlasSampler
// uv: 0..1 across the board, v from the bottom. id: bits 0-5 programme, bits 6-9 shape of the board.
// Returns linear colour, 1 = full white. Safe in branches. In a compute shader define SCREENS_COMPUTE.
var screensAtlas: texture_2d<f32>;
var screensAtlasSampler: sampler;
/** Width of the board when it is 1 high, and the size of one LED (or of one pixel of the image when that is larger). */
var<private> scr_a: f32;
var<private> scr_px: f32;
${cells}
const SCR_LEDS = 216.0;
const SCR_SLOT = ${SCREEN_SLOT}.0;
const SCR_ADS = 14u;

fn scr_hash(n: u32) -> f32 { let s = n * 747796405u + 2891336453u; let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u; return f32(((w >> 22u) ^ w) >> 8u) / 16777216.0; }
fn scr_h2(p: vec2f) -> f32 { return scr_hash((bitcast<u32>(i32(floor(p.x))) * 0x8da6b343u) ^ (bitcast<u32>(i32(floor(p.y))) * 0xd8163841u)); }
fn scr_noise(p: vec2f) -> f32 { let i = floor(p); let f = p - i; let w = f * f * (3.0 - 2.0 * f); return mix(mix(scr_h2(i), scr_h2(i + vec2f(1.0, 0.0)), w.x), mix(scr_h2(i + vec2f(0.0, 1.0)), scr_h2(i + vec2f(1.0, 1.0)), w.x), w.y); }
fn scr_fbm(p: vec2f) -> f32 { return scr_noise(p) * 0.57 + scr_noise(p * 2.07 + 11.3) * 0.29 + scr_noise(p * 4.19 + 5.1) * 0.14; }
fn scr_rot(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(c * p.x + s * p.y, c * p.y - s * p.x); }
fn scr_cov(d: f32) -> f32 { return clamp(0.5 - d / scr_px, 0.0, 1.0); }
fn scr_box(p: vec2f, b: vec2f, r: f32) -> f32 { let q = abs(p) - b + r; return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r; }
fn scr_bell(x: f32, w: f32) -> f32 { let q = x / w; return exp(-q * q); }
fn scr_hue(h: f32) -> vec3f { return clamp(abs(fract(vec3f(h) + vec3f(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, vec3f(0.0), vec3f(1.0)); }
/** 0 to 1, starting d seconds into the advert and settling softly. */
fn scr_in(t: f32, d: f32) -> f32 { let x = 1.0 - clamp((t - d) / 0.6, 0.0, 1.0); return 1.0 - x * x * x; }
/** As scr_in, but overshooting a little. */
fn scr_pop(t: f32, d: f32) -> f32 { let x = clamp((t - d) / 0.55, 0.0, 1.0) - 1.0; return 1.0 + x * x * (2.7 * x + 1.7); }
fn scr_tex(q: vec2f, texel: f32) -> vec4f { return textureSampleLevel(screensAtlas, screensAtlasSampler, q / ${SCREENS_PAGE}.0, max(log2(max(texel, 1e-4)), 0.0)); }
/** A strip of lettering as large as fits the box b (centre, size); al -1 left, 0 centred, 1 right. Coverage. */
fn scr_text(r: vec4f, p: vec2f, b: vec4f, al: f32) -> f32 {
  let ch = floor(r.x / 4096.0); let s = min(b.z / r.z, b.w / r.w); let q = (p - b.xy - vec2f(al * 0.5 * (b.z - r.z * s), 0.0)) / s;
  if (abs(q.x) > r.z * 0.5 + 2.0 || abs(q.y) > r.w * 0.5 + 2.0) { return 0.0; }
  let v = scr_tex(vec2f(r.x - ch * 4096.0, r.y) + r.zw * 0.5 + vec2f(q.x, -q.y), scr_px / s).rgb;
  return smoothstep(0.22, 0.78, pow(select(select(v.r, v.g, ch > 0.5), v.b, ch > 1.5), 0.4545));
}
/** A picture as large as fits the box, gamma-encoded colour with alpha. */
fn scr_pic(r: vec4f, p: vec2f, b: vec4f) -> vec4f {
  let s = min(b.z / r.z, b.w / r.w); let q = (p - b.xy) / s; if (abs(q.x) > r.z * 0.5 || abs(q.y) > r.w * 0.5) { return vec4f(0.0); }
  let v = scr_tex(r.xy + r.zw * 0.5 + vec2f(q.x, -q.y), scr_px / s); return vec4f(pow(v.rgb, vec3f(0.4545)), v.a);
}
/** One cell of a strip with equal cells, cw texels wide. */
fn scr_cell(r: vec4f, cw: f32, k: u32, p: vec2f, b: vec4f) -> f32 { return scr_text(vec4f(r.x + f32(k) * cw + 1.0, r.y, cw - 2.0, r.w), p, b, 0.0); }
fn scr_fig(k: u32, p: vec2f, c: vec2f, h: f32) -> f32 { return scr_cell(SCR_figures, 64.0, k, p, vec4f(c, h, h)); }
fn scr_two(v: u32, p: vec2f, c: vec2f, h: f32) -> f32 { return scr_fig(v / 10u % 10u, p, c - vec2f(0.31 * h, 0.0), h) + scr_fig(v % 10u, p, c + vec2f(0.31 * h, 0.0), h); }

/** Where things go: name, headline, small line and picture as boxes (centre, size), left-aligned words on wide boards. s = share of the width for words. */
struct ScrLay { name: vec4f, head: vec4f, sub: vec4f, art: vec4f, al: f32 }
fn scr_lay(s: f32) -> ScrLay {
  let a = scr_a; var l: ScrLay;
  if (a >= 1.15) {
    let w = a * s; let x = 0.055 * a + 0.5 * w - 0.5 * a; let r = a * (0.91 - s);
    l.name = vec4f(x, 0.17, w, 0.32); l.head = vec4f(x, -0.09, w, 0.13); l.sub = vec4f(x, -0.29, w, 0.075); l.art = vec4f(0.465 * a - 0.5 * r, 0.0, r, 0.9); l.al = -1.0;
  } else {
    l.name = vec4f(0.0, 0.37, 0.86 * a, 0.17); l.head = vec4f(0.0, 0.245, 0.86 * a, 0.08); l.sub = vec4f(0.0, -0.435, 0.86 * a, 0.055); l.art = vec4f(0.0, -0.1, 0.94 * a, 0.56); l.al = 0.0;
  }
  return l;
}

// ---- 0 Northlight: aurora and a telephone that sees it better ----
fn scr_aurora(q: vec2f, T: f32) -> vec3f {
  var c = mix(vec3f(0.05, 0.11, 0.24), vec3f(0.015, 0.02, 0.08), clamp(q.y + 0.5, 0.0, 1.0)); let st = q * 64.0; let r = scr_h2(st);
  c += vec3f(0.75, 0.85, 1.0) * step(0.972, r) * (0.35 + 0.65 * sin(T * 2.0 + r * 900.0) * sin(T * 0.7 + r * 300.0)) * scr_bell(length(fract(st) - 0.5), 0.33);
  for (var i = 0; i < 3; i++) {
    let k = f32(i); let x = q.x * (1.2 + 0.45 * k) + k * 2.3 + T * (0.05 + 0.02 * k); let h = q.y + 0.16 - 0.10 * k - 0.13 * sin(x * 2.2 + T * 0.23 + k) - 0.06 * sin(x * 5.7 - T * 0.37);
    let ray = 0.35 + 0.65 * scr_noise(vec2f(x * 17.0 + k * 31.0, T * 0.55 + k)); let glow = exp(-max(h, 0.0) * (3.4 + k)) * smoothstep(-0.035, 0.03, h) * ray;
    c += mix(vec3f(0.10, 1.0, 0.62), vec3f(0.55, 0.22, 1.0), clamp(h * 1.9 + k * 0.2, 0.0, 1.0)) * glow * (0.95 - k * 0.2);
  }
  return c;
}
fn scr_ridge(c: vec3f, p: vec2f, y: f32, lit: vec3f) -> vec3f { let r = y + 0.10 * scr_noise(vec2f(p.x * 3.7, 3.0)) + 0.045 * scr_noise(vec2f(p.x * 11.0, 9.0)); let f = scr_h2(vec2f(floor(p.x * 90.0), 4.0)) * 0.03 * step(0.4, fract(p.x * 90.0)); return mix(c, lit * (0.35 + 0.65 * smoothstep(-0.25, 0.0, p.y - r)), scr_cov(p.y - r - f)); }
fn scr_northlight(p: vec2f, t: f32, T: f32) -> vec3f {
  let l = scr_lay(0.58); var c = scr_ridge(scr_aurora(p, T), p, -0.46, vec3f(0.02, 0.07, 0.10));
  let h = min(l.art.w, l.art.z * 1.8) * mix(1.15, 1.0, scr_in(t, 0.0)); let yaw = 0.62 * sin(T * 0.55); let q = scr_rot(p - l.art.xy - vec2f(0.0, 0.012 * sin(T * 1.3)), 0.12 + 0.05 * sin(T * 0.6));
  let b = vec2f(0.238 * h * cos(yaw), 0.5 * h); let r = 0.062 * h; let d = scr_box(q, b, r); c += vec3f(0.12, 0.85, 0.6) * exp(-max(d, 0.0) * 8.0) * 0.30;
  let e = scr_box(q + vec2f(sin(yaw) * 0.045 * h, 0.0), b, r); c = mix(c, mix(vec3f(0.30, 0.36, 0.42), vec3f(0.86, 0.94, 1.0), scr_bell(q.y / h - 0.6 * sin(T * 0.8), 0.16)), scr_cov(min(e, d)));
  c = mix(c, vec3f(0.012), scr_cov(d + 0.006 * h)); let u = vec2f(q.x / cos(yaw), q.y) / h; var s = scr_ridge(scr_aurora(u * vec2f(1.0, 0.95) + vec2f(0.35, -0.02), T * 1.3) * 1.55 + 0.02, u + vec2f(2.0, 0.0), -0.34, vec3f(0.10, 0.34, 0.36));
  s += vec3f(0.5, 0.7, 0.8) * 0.22 * scr_bell(u.x + u.y * 0.5 - 1.6 * sin(T * 0.55), 0.09); c = mix(c, s, scr_cov(scr_box(q, b - 0.02 * h, r * 0.75))); c = mix(c, vec3f(0.0), scr_cov(length(vec2f(u.x, u.y - 0.452) * h) - 0.010 * h));
  let ink = scr_text(SCR_nl_name, p, l.name, l.al) * scr_in(t, 0.2) + scr_text(SCR_nl_head, p - vec2f(0.0, 0.03 * (1.0 - scr_in(t, 0.7))), l.head, l.al) * scr_in(t, 0.7); c = mix(c, vec3f(1.0), min(ink, 1.0));
  return mix(c, vec3f(0.55, 1.0, 0.82), scr_text(SCR_nl_sub, p, l.sub, l.al) * scr_in(t, 1.3));
}

// ---- 1 Fizzley: a turning can in a rush of bubbles, two flavours ----
fn scr_can(p: vec2f, h: f32, spin: f32, tint: vec3f, deep: vec3f) -> vec4f {
  let y = p.y / h; let r = 0.262 * (1.0 - 0.17 * smoothstep(0.40, 0.462, y) - 0.12 * smoothstep(-0.44, -0.485, y)); let x = p.x / h; let u = clamp(x / r, -1.0, 1.0); let z = sqrt(1.0 - u * u); let v = y + 0.022 * z;
  let d = max(abs(x) - r, max(y - 0.478 - 0.018 * z, -y - 0.478 - 0.016 * z)); let g = fract(asin(u) / 6.28318 + spin);
  let m = scr_tex(SCR_label.xy + vec2f(g * SCR_label.z, clamp(0.5 - v * 1.17, 0.002, 0.998) * SCR_label.w), scr_px / h * 440.0 / max(z, 0.25)).rgb;
  var c = mix(tint, vec3f(1.0), m.b * 0.45); c = mix(c, deep, m.g); c = mix(c, vec3f(1.0), smoothstep(0.1, 0.6, m.r));
  let steel = mix(vec3f(0.42, 0.45, 0.50), vec3f(0.98), 0.5 + 0.5 * cos(u * 7.0 + 0.6)); c = mix(c, steel, max(smoothstep(0.408, 0.418, v), smoothstep(-0.428, -0.436, v))); c = mix(c, vec3f(0.25, 0.27, 0.3), scr_bell(v - 0.452, 0.006) * 0.8);
  c *= 0.36 + 0.72 * pow(z, 0.75); c += vec3f(1.0) * (0.42 * scr_bell(u + 0.55, 0.13) + 0.20 * scr_bell(u - 0.74, 0.07));
  let k = p / h * 34.0; let i = floor(k); let o = vec2f(scr_h2(i + 40.0), scr_h2(i + 71.0)) * 0.5 + 0.25; let dr = length((fract(k) - o) * vec2f(1.0, 0.8)) - 0.05 - 0.16 * scr_h2(i + 13.0); c += (0.20 * smoothstep(0.05, -0.05, dr) + 0.35 * smoothstep(0.03, -0.03, length(fract(k) - o + vec2f(0.05, -0.06)) - 0.05)) * step(0.45, scr_h2(i + 5.0)) * step(abs(v), 0.4);
  return vec4f(c, scr_cov(d * h));
}
fn scr_fizzley(p0: vec2f, t: f32, T: f32) -> vec3f {
  let l = scr_lay(0.54); let e = p0 - l.art.xy; let run = (t - 4.4) * 1.7; let k = smoothstep(0.0, 0.03, run - length(e)); let p = p0 + e / (length(e) + 1e-3) * 0.05 * scr_bell(length(e) - run, 0.10) * step(0.0, run);
  let hi = mix(vec3f(0.90, 0.99, 0.38), vec3f(1.0, 0.80, 0.55), k); let lo = mix(vec3f(0.08, 0.66, 0.40), vec3f(0.98, 0.20, 0.42), k); let q = p - l.art.xy; var c = mix(hi, lo, smoothstep(0.05, 1.15, length(q)));
  c = mix(c, hi, 0.28 * smoothstep(-0.12, 0.12, sin(atan2(q.y, q.x) * 11.0 + T * 0.35)) * smoothstep(1.4, 0.3, length(q)));
  for (var i = 0; i < 3; i++) { let f = f32(i); let s = 3.4 + 2.8 * f; let g = vec2f(p.x + 0.012 * sin(T * 2.3 + p.y * 11.0 + f), p.y) * s - vec2f(0.0, T * (1.1 + 0.5 * f)); let n = floor(g) + f * 19.0; let r = scr_h2(n);
    if (r > 0.42) { let o = vec2f(scr_h2(n + 3.0), scr_h2(n + 7.0)) * 0.46 + 0.27; let v = fract(g) - o; let rad = 0.05 + 0.19 * fract(r * 13.7); let d = (length(v) - rad) / s; c = mix(c, vec3f(1.0), 0.14 * scr_cov(d) + 0.45 * scr_cov(abs(d) - 0.0022) + 0.8 * scr_cov((length(v + vec2f(rad, -rad) * 0.42) - rad * 0.2) / s)); } }
  for (var i = 0; i < 4; i++) { let f = f32(i); let a = f * 1.7 + 0.4; let y = fract(0.21 * f + T * 0.045 * (1.0 + 0.3 * f)) * 1.7 - 0.85; let w = 0.17 + 0.05 * f; let o = l.art.xy + vec2f(sin(a * 2.1) * (0.36 + 0.05 * f), -y); let z = scr_pic(SCR_citrus, scr_rot(p - o, T * (0.5 - 0.27 * f)), vec4f(0.0, 0.0, w, w)); c = mix(c, z.rgb * mix(vec3f(0.92, 1.0, 0.55), vec3f(1.0, 0.62, 0.55), k), z.a); }
  let h = min(l.art.w * 0.98, l.art.z * 1.75); let can = scr_can(scr_rot(q - vec2f(0.0, 0.05 * (scr_pop(t, 0.0) - 1.0) + 0.008 * sin(T * 1.7)), -0.13 + 0.03 * sin(T * 0.9)), h, T * 0.11, lo, mix(vec3f(0.02, 0.28, 0.22), vec3f(0.45, 0.02, 0.20), k)); c = mix(c, can.rgb, can.a);
  let ink = mix(vec3f(0.01, 0.25, 0.20), vec3f(0.42, 0.0, 0.18), k); let nm = l.name; c = mix(c, ink, 0.35 * scr_text(SCR_fz_name, p + vec2f(-0.008, 0.012), nm, l.al)); c = mix(c, vec3f(1.0), scr_text(SCR_fz_name, p, nm, l.al));
  return mix(c, ink, max(scr_text(SCR_fz_head, p - vec2f(-0.4 * (1.0 - scr_in(t, 0.35)), 0.0), l.head, l.al), scr_text(SCR_fz_sub, p - vec2f(-0.4 * (1.0 - scr_in(t, 0.5)), 0.0), vec4f(l.sub.xy + vec2f(0.0, select(0.0, 0.03, l.al < 0.0)), l.sub.z, l.head.w), l.al)));
}

// ---- 2 Boreal Run: a shoe at speed over ice ----
fn scr_boreal(p: vec2f, t: f32, T: f32) -> vec3f {
  let wide = scr_a >= 1.15; let q = vec2f(p.x + p.y * 0.42, p.y); var c = mix(vec3f(0.80, 0.93, 0.98), vec3f(0.36, 0.68, 0.88), smoothstep(-0.5, 0.6, p.y + 0.2 * p.x));
  for (var i = 0; i < 3; i++) { let f = f32(i); let x = q.x * (0.75 + 0.35 * f) + T * (0.32 + 0.30 * f) + f * 0.37; let s = fract(x); let col = select(select(vec3f(1.0, 0.36, 0.10), vec3f(1.0), i == 1), vec3f(0.05, 0.13, 0.30), i == 0); let w = 0.30 - 0.10 * f; c = mix(c, col, scr_cov((abs(s - 0.5) - w * 0.5) / (0.75 + 0.35 * f)) * (0.95 - 0.1 * f)); }
  let st = scr_noise(vec2f(p.x * 1.6 + T * 5.0, p.y * 74.0)); c = mix(c, vec3f(1.0), smoothstep(0.80, 0.94, st) * 0.65);
  let w = select(scr_a * 1.02, min(scr_a * 0.62, 1.65), wide); let o = select(vec2f(0.0, -0.10), vec2f(0.5 * scr_a - 0.53 * w, -0.04), wide) + vec2f((1.0 - scr_in(t, 0.0)) * 1.3, 0.016 * abs(sin(T * 5.2))); let an = 0.13 + 0.03 * sin(T * 5.2);
  for (var i = 3; i >= 1; i--) { let g = scr_pic(SCR_shoe, scr_rot(p - o + vec2f(0.075 * f32(i), 0.0), an), vec4f(0.0, 0.0, w, w)); c = mix(c, vec3f(0.62, 0.90, 1.0), g.a * 0.17); }
  let sh = scr_pic(SCR_shoe, scr_rot(p - o, an), vec4f(0.0, 0.0, w, w)); c = mix(c, sh.rgb, sh.a);
  for (var i = 0; i < 2; i++) { let f = f32(i); let g = (p + vec2f(T * (1.4 + 0.7 * f), 0.10 * sin(T + p.x * 4.0))) * (16.0 - 5.0 * f); let n = floor(g) + 31.0 * f; let r = scr_h2(n); let v = fract(g) - 0.3 - 0.4 * vec2f(r, fract(r * 91.0)); c = mix(c, vec3f(1.0), step(0.72, r) * smoothstep(0.16, 0.05, length(v * vec2f(0.55, 1.0))) * 0.95); }
  let sk = vec2f(p.x - 0.22 * p.y, p.y); let slide = (1.0 - scr_in(t, 0.25)) * 1.2;
  let hb = select(vec4f(0.0, 0.33, 0.90 * scr_a, 0.2), vec4f(-0.5 * scr_a + 0.05 * scr_a + 0.29 * scr_a, 0.26, 0.58 * scr_a, 0.30), wide); let d = scr_text(SCR_br_head, sk + vec2f(slide, 0.0), hb, select(0.0, -1.0, wide));
  c = mix(c, vec3f(0.03, 0.09, 0.24), 0.9 * scr_text(SCR_br_head, sk + vec2f(slide - 0.012, 0.014), hb, select(0.0, -1.0, wide))); c = mix(c, vec3f(1.0), d);
  let nb = select(vec4f(0.0, 0.46, 0.7 * scr_a, 0.05), vec4f(hb.x, 0.435, hb.z * 0.62, 0.06), wide); let nm = scr_text(SCR_br_name, p + vec2f(select(0.0, hb.z * 0.19, wide), 0.0), nb, select(0.0, -1.0, wide));
  let sb = select(vec4f(0.0, -0.44, 0.86 * scr_a, 0.06), vec4f(hb.x, -0.41, hb.z * 0.86, 0.075), wide); let plate = scr_cov(scr_box(sk - sb.xy, vec2f(sb.z * 0.53, sb.w * 0.86), 0.0)); c = mix(c, vec3f(0.03, 0.09, 0.24), plate * scr_in(t, 0.9));
  return mix(mix(c, vec3f(0.03, 0.09, 0.24), nm), vec3f(1.0), scr_text(SCR_br_sub, p, sb, 0.0) * plate * scr_in(t, 0.9));
}

// ---- 3 Aurelia: perfume, silk and gold dust ----
fn scr_aurelia(p: vec2f, t: f32, T: f32) -> vec3f {
  let l = scr_lay(0.56); let w = scr_fbm(p * 1.7 + vec2f(T * 0.06, -T * 0.04)); let f = sin(p.x * 4.2 + p.y * 2.4 + w * 9.0 + T * 0.25); var c = mix(vec3f(0.13, 0.015, 0.045), vec3f(0.46, 0.05, 0.12), 0.5 + 0.5 * f); c += vec3f(1.0, 0.62, 0.36) * pow(max(f, 0.0), 14.0) * 0.55; c *= 1.15 - 0.55 * length(p / vec2f(max(scr_a, 0.7), 1.0));
  c += vec3f(1.0, 0.70, 0.34) * 0.40 * scr_bell(length(p - l.art.xy), 0.42);
  for (var i = 0; i < 16; i++) { let k = f32(i); let r = scr_hash(u32(i) * 7u + 3u); let s = scr_hash(u32(i) * 13u + 5u); let o = vec2f((r - 0.5) * scr_a * 1.1 + 0.04 * sin(T * 0.6 + k), fract(s + T * (0.02 + 0.03 * r)) * 1.2 - 0.6); let rad = 0.008 + 0.045 * s * s; let d = length(p - o) - rad; c += vec3f(1.0, 0.78, 0.42) * smoothstep(rad * 0.5, -rad * 0.5, d) * (0.16 + 0.20 * r) * (0.6 + 0.4 * sin(T * (1.0 + r) + k)); }
  let h = min(l.art.w * 0.98, l.art.z * 1.42) * mix(0.94, 1.0, scr_in(t, 0.0)); let b = vec4f(l.art.xy + vec2f(0.0, 0.03), h, h); let z = scr_pic(SCR_bottle, p, b); let sweep = scr_bell(p.x - l.art.x + 0.4 * (p.y - l.art.y) - mix(-0.7, 0.7, fract(T * 0.22)), 0.045);
  let y0 = b.y - 0.485 * h; let m = scr_pic(SCR_bottle, vec2f(p.x + 0.006 * sin(p.y * 60.0 + T * 2.0), 2.0 * y0 - p.y), b); c = mix(c, m.rgb, m.a * 0.30 * smoothstep(-0.20, 0.0, p.y - y0) * step(p.y, y0)); c = mix(c, z.rgb + vec3f(1.0, 0.93, 0.78) * sweep * 0.75, z.a);
  let gold = mix(vec3f(0.80, 0.55, 0.24), vec3f(1.0, 0.93, 0.70), 0.5 + 0.5 * sin(p.x * 7.0 - p.y * 9.0 - T * 1.6)); c = mix(c, gold, scr_text(SCR_au_name, p, l.name, l.al) * scr_in(t, 0.3)); c = mix(c, gold, scr_text(SCR_au_head, p, l.head * vec4f(1.0, 1.0, 1.0, 0.7), l.al) * scr_in(t, 0.8));
  return mix(c, vec3f(1.0, 0.90, 0.80), scr_text(SCR_au_sub, p, l.sub, l.al) * scr_in(t, 1.4));
}

// ---- 4 Lark Air: sunset above, split-flap departures below ----
const SCR_FARES = array<vec3u, 8>(${FARES.map(pack).join(', ')});
fn scr_lark(p: vec2f, t: f32, T: f32) -> vec3f {
  let wide = scr_a >= 1.15; let cut = select(-0.06, -0.04, wide); let y = (p.y - cut) / (0.5 - cut); var c = mix(vec3f(1.0, 0.80, 0.52), vec3f(0.97, 0.45, 0.38), smoothstep(0.0, 0.42, y)); c = mix(c, vec3f(0.20, 0.24, 0.55), smoothstep(0.30, 1.05, y)); let sun = vec2f(0.22 * scr_a, cut + 0.10); c = mix(c, vec3f(1.0, 0.95, 0.76), smoothstep(0.075, 0.066, length(p - sun))); c += vec3f(1.0, 0.55, 0.25) * 0.35 * scr_bell(length(p - sun), 0.26);
  for (var i = 0; i < 2; i++) { let f = f32(i); let q = vec2f(p.x * (1.3 + f) + T * (0.05 + 0.06 * f) + f * 7.0, (p.y - cut) * (4.2 + 2.0 * f)); let n = scr_fbm(q * vec2f(1.6, 1.0) + f * 9.0); let m = smoothstep(0.50, 0.74, n + 0.22 * smoothstep(1.6 - 0.5 * f, 0.0, q.y) - 0.1); c = mix(c, mix(vec3f(0.98, 0.62, 0.50), vec3f(1.0, 0.93, 0.86), smoothstep(0.5, 0.9, n)), m * 0.8); }
  let fx = fract((t + 0.6) / 9.0); let o = vec2f(mix(-0.75, 0.75, fx) * scr_a, cut + 0.18 + 0.16 * fx); let w = 0.36 * max(min(scr_a, 1.5), 0.6); let r = scr_rot(p - o, 0.16); c = mix(c, vec3f(1.0), 0.55 * scr_cov(abs(r.y + 0.004) - 0.0035 * (1.0 + 4.0 * smoothstep(0.0, -1.0, r.x))) * step(r.x, -0.3 * w) * smoothstep(-0.95, -0.1, r.x)); let pl = scr_pic(SCR_plane, r, vec4f(0.0, 0.0, w, w)); c = mix(c, pl.rgb, pl.a);
  let nb = select(vec4f(0.0, 0.405, 0.72 * scr_a, 0.11), vec4f(-0.28 * scr_a, 0.36, 0.36 * scr_a, 0.17), wide); c = mix(c, vec3f(1.0), scr_text(SCR_la_name, p, nb, select(0.0, -1.0, wide))); let hb = select(vec4f(0.0, 0.31, 0.6 * scr_a, 0.05), vec4f(-0.28 * scr_a, 0.215, 0.36 * scr_a, 0.075), wide); c = mix(c, vec3f(1.0), scr_text(SCR_la_head, p, hb, select(0.0, -1.0, wide)) * scr_in(t, 0.6));
  if (p.y < cut) { // departures
    let rows = select(5.0, 3.0, wide); let top = cut - 0.035; let bh = (0.5 + top - 0.02) / rows; let u = (p.x / scr_a + 0.5 - 0.035) / 0.93 * 15.0; let v = (top - p.y) / bh; c = vec3f(0.045, 0.05, 0.06);
    if (v >= 0.0 && v < rows && u >= 0.0 && u < 15.0) {
      let cw = 0.93 * scr_a / 15.0; let row = floor(v); let col = floor(u); let e = vec2f((fract(u) - 0.5) * cw, (0.5 - fract(v)) * bh); let half = vec2f(cw * 0.46, bh * 0.45); let d = scr_box(e, half, 0.006); let page = floor((t - 0.2) / 4.5); let set_ = SCR_FARES[(u32(row) + u32(max(page, 0.0)) * 3u + u32(T / 9.0) * 5u) % 8u]; let i = u32(col); let word = select(select(set_.x, set_.y, i >= 5u), set_.z, i >= 10u); var ch = (word >> ((i % 5u) * 6u)) & 63u;
      let since = t - 0.2 - 4.5 * max(page, 0.0) - col * 0.055 - row * 0.22; let run = since < 0.55 && ch != 0u; if (run) { ch = 1u + u32(scr_h2(vec2f(floor(t * 16.0) + col * 7.0, row * 5.0 + 3.0)) * 36.0); } let flap = select(0.0, fract(t * 16.0), run);
      var cell = mix(vec3f(0.115, 0.12, 0.135), vec3f(0.17, 0.175, 0.19), smoothstep(-0.5, 0.5, e.y / bh)); let gl = scr_cell(SCR_flaps, 44.0, ch, e, vec4f(0.0, 0.0, half.x * 1.8, half.y * 1.62)); let money = i >= 12u; cell = mix(cell, select(vec3f(0.98, 0.97, 0.92), vec3f(1.0, 0.80, 0.25), money), gl); cell *= 1.0 - 0.35 * flap * step(e.y, 0.0); cell = mix(cell, vec3f(0.02), scr_cov(abs(e.y) - 0.0022)); c = mix(c, cell, scr_cov(d));
    }
  }
  return c;
}

// ---- 5 Midnight Market: lanterns, steam and neon ----
fn scr_market(p: vec2f, t: f32, T: f32) -> vec3f {
  var c = mix(vec3f(0.36, 0.05, 0.34), vec3f(0.035, 0.02, 0.13), smoothstep(-0.5, 0.35, p.y)); let sm = scr_fbm(vec2f(p.x * 2.2 + 0.2 * sin(T * 0.3), p.y * 1.6 - T * 0.14)); c += vec3f(0.95, 0.35, 0.45) * smoothstep(0.42, 0.85, sm) * 0.36 * smoothstep(0.35, -0.5, p.y);
  let n = max(3.0, floor(scr_a * 3.3 + 0.5)); // a string of lights and a row of lanterns
  for (var j = 0; j < 2; j++) { let g = f32(j); let x = p.x / scr_a * (3.0 + g) + 0.3 * g; let y = 0.455 - 0.10 * g - 0.09 * (1.0 - pow(abs(fract(x) - 0.5) * 2.0, 2.0)); let bx = p.x * 22.0; let bulb = vec2f((fract(bx) - 0.5) / 22.0, p.y - (0.455 - 0.10 * g - 0.09 * (1.0 - pow(abs(fract((floor(bx) + 0.5) / 22.0 / scr_a * (3.0 + g) + 0.3 * g) - 0.5) * 2.0, 2.0))) + 0.012); let on = 0.72 + 0.28 * sin(6.2832 * (scr_hash(u32(i32(floor(bx)) + 90)) + T * 0.4)); c = mix(c, vec3f(0.02), 0.6 * scr_cov(abs(p.y - y) - 0.0016)); c += vec3f(1.0, 0.76, 0.40) * on * (scr_cov(length(bulb) - 0.0065) + 0.35 * scr_bell(length(bulb), 0.022)); }
  for (var i = 0; i < i32(n); i++) { let k = f32(i); let far = f32(i % 2); let w = mix(0.24, 0.17, far) * clamp(scr_a, 0.55, 1.2); let o = vec2f((k + 0.5) / n * scr_a - 0.5 * scr_a, 0.42 - 0.03 * far); let sw = 0.11 * sin(T * (1.1 + 0.13 * k) + k * 1.9); let q = scr_rot(p - o, sw) + vec2f(0.0, w * 0.78 + 0.05 + 0.05 * far); let z = scr_pic(SCR_lantern, q, vec4f(0.0, 0.0, w, w * 1.31)); let tint = select(select(vec3f(1.0, 0.72, 0.22), vec3f(0.20, 0.85, 0.80), i % 3 == 2), vec3f(1.0, 0.24, 0.16), i % 3 == 0); c += tint * 0.42 * scr_bell(length(q), w * 0.95) * (0.9 + 0.1 * sin(T * 7.0 + k * 5.0)); c = mix(c, mix(tint * z.r * 1.15, vec3f(1.0, 0.95, 0.75), z.g * 0.85), z.a); }
  let wide = scr_a >= 1.15; let b1 = select(vec4f(0.0, -0.05, 0.88 * scr_a, 0.17), vec4f(0.0, -0.06, 0.86 * scr_a, 0.21), wide); let b2 = select(vec4f(0.0, -0.20, 0.88 * scr_a, 0.17), vec4f(0.0, -0.285, 0.86 * scr_a, 0.21), wide); let s = 0.013;
  let fl = 0.93 + 0.07 * sin(T * 1.9); /* a slow glow: a neon tube that cuts out for two or three frames looks like a fault of the picture, not of the tube */ let i1 = scr_text(SCR_mm_1, p, b1, 0.0) * scr_in(t, 0.2); let i2 = scr_text(SCR_mm_2, p, b2, 0.0) * scr_in(t, 0.5); let g1 = scr_text(SCR_mm_1, p + vec2f(-s, s), b1, 0.0) * scr_in(t, 0.2); let g2 = scr_text(SCR_mm_2, p + vec2f(-s, s), b2, 0.0) * scr_in(t, 0.5); c = mix(c, vec3f(0.10, 0.0, 0.16), max(g1, g2) * 0.9); c = mix(c, vec3f(1.0, 0.90, 0.35) * fl, i1); c = mix(c, vec3f(1.0, 0.36, 0.62), i2);
  let bar = select(-0.43, -0.445, wide); c = mix(c, vec3f(0.99, 0.86, 0.30), scr_cov(abs(p.y - bar) - 0.047) * scr_in(t, 0.9)); let pair = select(scr_text(SCR_mm_3, p, vec4f(0.0, bar, 0.8 * scr_a, 0.058), 0.0), scr_text(SCR_mm_sub, p, vec4f(0.0, bar, 0.9 * scr_a, 0.055), 0.0), fract(t / 4.5) < 0.5); return mix(c, vec3f(0.16, 0.02, 0.20), pair * scr_in(t, 0.9));
}

// ---- 6 Kestrel: a dark studio, a car, and light running along it ----
fn scr_kestrel(p: vec2f, t: f32, T: f32) -> vec3f {
  let wide = scr_a >= 1.15; let gy = select(-0.20, -0.25, wide); let w = min(scr_a * 0.92, 1.9) * mix(1.12, 1.0, scr_in(t, 0.0)); let roll = (1.0 - scr_in(t, 0.0)) * 0.9; let o = vec2f(-roll, gy + w * 0.148);
  var c = mix(vec3f(0.02, 0.025, 0.035), vec3f(0.10, 0.13, 0.17), scr_bell(p.y - gy - 0.06, 0.20)); c += vec3f(0.0, 0.55, 0.62) * 0.32 * scr_bell(p.y - gy, 0.045);
  c += vec3f(0.55, 0.95, 1.0) * scr_cov(abs(p.y - gy - 0.36) - 0.0025) * smoothstep(0.5, 0.2, abs(p.x) / scr_a) * 0.9 * scr_in(t, 0.3);
  if (p.y < gy) { let z = 0.16 / (gy - p.y + 0.02); let s = fract((p.x * z * 0.9 + T * 2.6)); c = mix(vec3f(0.03, 0.035, 0.045), c, 0.35); c += vec3f(0.5, 0.85, 0.95) * smoothstep(0.62, 0.70, s) * smoothstep(0.98, 0.9, s) * scr_bell(gy - p.y - 0.115, 0.012) * 0.8; let m = scr_pic(SCR_car, vec2f(p.x, 2.0 * (gy - 0.004) - p.y) - o, vec4f(0.0, 0.0, w, w)); c = mix(c, m.rgb, m.a * 0.32 * smoothstep(0.22, 0.0, gy - p.y)); }
  let car = scr_pic(SCR_car, p - o, vec4f(0.0, 0.0, w, w)); let sx = mix(-0.75, 0.75, fract(T * 0.28)) * w; let sweep = scr_bell(p.x - o.x - sx + 0.3 * (p.y - o.y), 0.10) + 0.6 * scr_bell(p.x - o.x - sx + 0.36, 0.035); c = mix(c, car.rgb + (car.rgb * 2.6 + 0.05) * sweep, car.a);
  for (var i = 0; i < 2; i++) { let q = p - o - vec2f(select(0.2958, -0.2958, i == 0), -0.0948) * w; let k = scr_pic(SCR_wheel, scr_rot(q, T * 7.0), vec4f(0.0, 0.0, w * 0.148, w * 0.148)); c = mix(c, k.rgb, k.a); }
  c += vec3f(0.85, 0.98, 1.0) * 0.8 * scr_bell(length((p - o - vec2f(0.455, -0.010) * w) * vec2f(1.0, 2.2)), 0.030 + 0.012 * sin(T * 1.2)); let beam = p - o - vec2f(0.455, -0.010) * w; let far = max(beam.x, 0.0); c += vec3f(0.6, 0.85, 1.0) * 0.16 * step(0.0, beam.x) * scr_bell(beam.y + far * 0.14, 0.02 + far * 0.22) * exp(-far * 2.4);
  let nb = select(vec4f(0.0, 0.33, 0.84 * scr_a, 0.10), vec4f(0.0, 0.335, 0.70 * scr_a, 0.14), wide); c = mix(c, vec3f(0.96, 0.99, 1.0), scr_text(SCR_ke_name, p, nb, 0.0) * scr_in(t, 0.3)); let hb = select(vec4f(0.0, -0.36, 0.86 * scr_a, 0.055), vec4f(0.0, -0.415, 0.60 * scr_a, 0.075), wide); c = mix(c, vec3f(0.62, 0.96, 1.0), scr_text(SCR_ke_head, p, hb, 0.0) * scr_in(t, 1.0));
  return mix(c, vec3f(0.62, 0.96, 1.0), scr_text(SCR_ke_sub, p, vec4f(0.0, nb.y - 0.115, 0.34 * scr_a, 0.04), 0.0) * scr_in(t, 0.7));
}

// ---- 7 Pixel Palace: an arcade in 60 lines ----
fn scr_sprite(k: u32, q: vec2f, f: u32) -> f32 { // 8 x 8 creatures, two frames, rows from the top
  if (any(q < vec2f(0.0)) || any(q >= vec2f(8.0))) { return 0.0; } let i = u32(q.x) + 8u * (3u - (u32(q.y) & 3u)); var hi = 0u; var lo = 0u;
  switch (k * 2u + f) {
    case 0u: { hi = 0x3c7edbffu; lo = 0xff7e2442u; } case 1u: { hi = 0x3c7edbffu; lo = 0xff7e2418u; } // round robot
    case 2u: { hi = 0x81c3e7bdu; lo = 0xffff7e24u; } case 3u: { hi = 0x0081c3ffu; lo = 0xbdff7e42u; } // cat
    case 4u: { hi = 0x66ffffffu; lo = 0x7e3c1800u; } case 5u: { hi = 0x0066ff7eu; lo = 0x3c180000u; } // heart
    default: { hi = 0x18183c7eu; lo = 0xffffdb81u; } // ship
  }
  return f32((select(lo, hi, q.y < 4.0) >> (31u - (i ^ 24u) )) & 1u);
}
fn scr_arcade(p0: vec2f, t: f32, T: f32) -> vec3f {
  let R = select(floor(60.0 / max(scr_a, 0.42)), 60.0, scr_a >= 1.0); let g = floor(p0 * R); let p = (g + 0.5) / R; let W = floor(scr_a * R * 0.5); var c = vec3f(0.035, 0.02, 0.09); let st = vec2f(g.x + floor(T * 6.0), g.y); let s = scr_h2(st); c += vec3f(0.6, 0.6, 0.9) * step(0.988, s) * (0.4 + 0.6 * step(0.5, fract(T + s * 40.0)));
  let gy = p.y + 0.30; if (gy < 0.0) { let z = 0.05 / (0.03 - gy); let u = vec2f(p.x * z * 9.0, z * 4.0 + T * 1.6); let k = (floor(u.x) + floor(u.y)); c = mix(vec3f(0.95, 0.15, 0.60), vec3f(0.18, 0.10, 0.62), abs(k - 2.0 * floor(k * 0.5))) * clamp(-gy * 5.5 + 0.25, 0.0, 1.0); }
  let step_ = floor(T * 2.5); let mx = floor(4.0 * sin(step_ * 0.42)); let fr = u32(step_) & 1u;
  for (var j = 0; j < 2; j++) { let y0 = -4.0 - 11.0 * f32(j); let q = vec2f(g.x + W + mx * select(1.0, -1.0, j == 1) + 60.0, y0 - g.y); let n = floor(q.x / 13.0); let v = scr_sprite((u32(n) + u32(j)) % 3u, vec2f(q.x - n * 13.0, q.y), fr); let hue = scr_hue(n * 0.13 + 0.4 * f32(j) + 0.08); c = mix(c, hue * 0.75 + 0.25, v * step(abs(g.x), W - 3.0)); }
  let px = floor((W - 7.0) * sin(T * 0.9)); let ship = scr_sprite(3u, vec2f(g.x - px + 4.0, floor(-0.30 * R) + 8.0 - g.y), 0u); c = mix(c, vec3f(0.35, 1.0, 0.55), ship); let shot = fract(T * 1.25); let sy = floor(mix(-0.17, 0.05, shot) * R); let sx = floor((W - 7.0) * sin((T - shot / 1.25) * 0.9)); c = mix(c, vec3f(1.0, 1.0, 0.6), f32(abs(g.x - sx) < 0.6 && abs(g.y - sy) < 2.0));
  let wide = scr_a >= 1.15; let old = scr_px; scr_px = 1.0 / R; let k = max(1.0, floor(min(scr_a * R * 0.92 / select(35.0, 65.0, wide), 0.40 * R / select(17.0, 8.0, wide)))); let hh = 7.0 * k / R; // whole pixels per dot
  var a = 0.0; if (wide) { let x0 = -32.5 * k / R; let y = (floor(0.27 * R) + 0.5 * (7.0 * k % 2.0)) / R; a = max(scr_text(SCR_pp_1, p, vec4f(x0 + 14.5 * k / R, y, 29.0 * k / R, hh), 0.0), scr_text(SCR_pp_2, p, vec4f(x0 + 47.5 * k / R, y, 35.0 * k / R, hh), 0.0)); }
  else { let y = (floor(0.36 * R) + 0.5 * (7.0 * k % 2.0)) / R; a = max(scr_text(SCR_pp_1, p, vec4f(-0.5 * (k % 2.0) / R, y, 29.0 * k / R, hh), 0.0), scr_text(SCR_pp_2, p, vec4f(-0.5 * (k % 2.0) / R, y - 9.0 * k / R, 35.0 * k / R, hh), 0.0)); }
  scr_px = old; c = mix(c, scr_hue(p.y * 1.6 - T * 0.35) * 0.72 + 0.28, step(0.5, a));
  let ib = select(vec4f(0.0, -0.415, 0.86 * scr_a, 0.085), vec4f(0.0, -0.40, 0.5 * scr_a, 0.10), wide); let sub = scr_text(SCR_pp_sub, p0, ib, 0.0) * step(0.35, fract(T * 0.9)); c = mix(c, vec3f(0.0), scr_text(SCR_pp_sub, p0 + vec2f(-0.008, 0.008), ib, 0.0) * step(0.35, fract(T * 0.9))); c = mix(c, vec3f(1.0, 0.95, 0.35), sub);
  let hb = vec4f(-0.5 * scr_a + 0.03 + 0.14, 0.462, 0.28, 0.034); if (wide) { c = mix(c, vec3f(1.0, 0.4, 0.4), scr_text(SCR_pp_hi, p0, hb, -1.0)); var sc = u32(48200.0 + floor(T * 5.0) * 10.0); for (var i = 0; i < 5; i++) { c = mix(c, vec3f(1.0), scr_fig(sc % 10u, p0, vec2f(-0.5 * scr_a + 0.40 - 0.027 * f32(i), 0.462), 0.036)); sc /= 10u; } }
  return c * (0.86 + 0.14 * step(0.5, fract(p0.y * R)));
}

// ---- 8 Bloom & Barley: a burger that builds itself ----
fn scr_burger(p: vec2f, t: f32, T: f32) -> vec3f {
  let l = scr_lay(0.44); let q = p - l.art.xy; let an = atan2(q.y, q.x); let ray = smoothstep(-0.06, 0.06, sin(an * 10.0 + T * 0.5)); var c = mix(vec3f(1.0, 0.70, 0.10), vec3f(0.99, 0.80, 0.26), ray); c = mix(c, vec3f(0.93, 0.36, 0.06), 0.55 * smoothstep(0.35, 1.25, length(q)));
  let w = min(l.art.z * 0.98, l.art.w * 0.94); let sq = 1.0 + 0.035 * sin(T * 5.0) * smoothstep(2.6, 3.2, t); let y0 = l.art.y - 0.30 * w; c = mix(c, vec3f(0.55, 0.16, 0.02), 0.45 * scr_bell(length((p - vec2f(l.art.x, y0 - 0.02 * w)) * vec2f(0.42, 2.6)), 0.20 * w));
  for (var i = 0; i < 7; i++) { // bottom to top; each layer drops in and settles
    var r = SCR_base; var y = 0.0;
    switch (i) { case 0: { r = SCR_base; y = 0.105; } case 1: { r = SCR_leaf; y = 0.205; } case 2: { r = SCR_patty; y = 0.270; } case 3: { r = SCR_cheese; y = 0.300; } case 4: { r = SCR_tomato; y = 0.385; } case 5: { r = SCR_patty; y = 0.435; } default: { r = SCR_bun; y = 0.585; } }
    let f = f32(i); let k = scr_pop(t, 0.12 * f); let lift = (1.0 - k) * 0.9 + 0.018 * f * max(0.0, sin(T * 1.6 - 0.25 * f)) * smoothstep(2.6, 3.2, t); let s = w / 512.0; let o = vec2f(l.art.x + 0.006 * sin(f * 2.4) * w, y0 + y * w * sq + lift); let z = scr_pic(r, vec2f((p.x - o.x) * sq, p.y - o.y), vec4f(0.0, 0.0, r.z * s, r.w * s)); c = mix(c, z.rgb, z.a * step(0.001, k)); }
  let ink = vec3f(0.36, 0.05, 0.02); let land = l.al < 0.0; let b1 = select(vec4f(0.0, 0.405, 0.80 * scr_a, 0.13), vec4f(l.name.x, 0.19, l.name.z, 0.25), land); let b2 = select(vec4f(0.0, 0.27, 0.80 * scr_a, 0.12), vec4f(l.name.x, -0.085, l.name.z, 0.25), land); let k1 = scr_pop(t, 1.0); let k2 = scr_pop(t, 1.2);
  let e1 = p - vec2f(-0.6 * (1.0 - k1), 0.0); let e2 = p - vec2f(-0.6 * (1.0 - k2), 0.0); c = mix(c, ink, max(scr_text(SCR_bb_1, e1 + vec2f(-0.012, 0.014), b1, l.al), scr_text(SCR_bb_2, e2 + vec2f(-0.012, 0.014), b2, l.al))); c = mix(c, vec3f(1.0, 0.98, 0.90), max(scr_text(SCR_bb_1, e1, b1, l.al), scr_text(SCR_bb_2, e2, b2, l.al)));
  let nb = select(vec4f(0.0, -0.405, 0.80 * scr_a, 0.075), vec4f(l.name.x, 0.395, l.name.z * 0.92, 0.10), land); c = mix(c, ink, scr_text(SCR_bb_name, p, nb, l.al)); let sb = select(vec4f(0.0, -0.468, 0.84 * scr_a, 0.035), vec4f(l.name.x, -0.33, l.name.z, 0.07), land); return mix(c, ink, scr_text(SCR_bb_sub, p, sb, l.al) * scr_in(t, 1.6));
}

// ---- 9 Odile: tiles that turn like a season ----
fn scr_odile(p: vec2f, t: f32, T: f32) -> vec3f {
  let n = select(4.0, 5.0, scr_a >= 1.15); let g = p * n + vec2f(0.5 * floor(scr_a * n + 0.5), 0.5 * n); let id = floor(g); var f = fract(g) - 0.5; let r = scr_h2(id + 17.0); let beat = T * 0.7 + r * 5.0; let turn = floor(beat) + smoothstep(0.55, 1.0, fract(beat)); let pal = array<vec3f, 6>(vec3f(0.96, 0.92, 0.86), vec3f(0.48, 0.09, 0.15), vec3f(0.12, 0.25, 0.82), vec3f(0.97, 0.66, 0.05), vec3f(0.06, 0.05, 0.07), vec3f(0.94, 0.55, 0.58));
  let a = u32(r * 6.0) % 6u; let b = (a + 1u + u32(fract(r * 37.0) * 4.0)) % 6u; let bg = pal[a]; let fg = pal[b]; f = scr_rot(f, turn * 1.5707963); var d = 0.0; switch (u32(fract(r * 71.0) * 5.0)) { case 0u: { d = length(f + 0.5) - 1.0; } case 1u: { d = max(length(f + vec2f(0.0, 0.5)) - 0.5, -1.0); } case 2u: { d = (f.x + f.y) * 0.707; } case 3u: { d = abs(length(f + 0.5) - 0.70) - 0.16; } default: { d = max(min(length(f - vec2f(0.0, 0.25)) - 0.25, length(f + vec2f(0.0, 0.25)) - 0.25), -1.0); } }
  var c = mix(bg, fg, scr_cov(d / n)); let wide = scr_a >= 1.15; let h = select(0.17, 0.225, wide) * scr_in(t, 0.1); let y = select(0.06, 0.03, wide); let band = scr_cov(abs(p.y - y) - h); c = mix(c, vec3f(0.965, 0.94, 0.90), band);
  let nb = vec4f(0.0, y + 0.035, 0.80 * scr_a, select(0.20, 0.27, wide)); let sb = vec4f(0.0, y - select(0.115, 0.158, wide), 0.62 * scr_a, 0.045); let shine = scr_bell(p.x + 0.5 * p.y - mix(-1.6, 1.6, fract(T * 0.24)), 0.10); c = mix(c, mix(vec3f(0.06, 0.05, 0.07), vec3f(0.55, 0.12, 0.18), shine), scr_text(SCR_od_name, p, nb, 0.0) * band * scr_in(t, 0.4)); return mix(c, vec3f(0.48, 0.09, 0.15), scr_text(SCR_od_sub, p, sb, 0.0) * band * scr_in(t, 0.9));
}

// ---- 10 Sona: rings of sound that fall silent ----
fn scr_sona(p: vec2f, t: f32, T: f32) -> vec3f {
  let l = scr_lay(0.52); let o = l.art.xy; let r = length(p - o); let an = atan2(p.y - o.y, p.x - o.x); let hush = smoothstep(4.6, 5.8, t); var c = mix(vec3f(0.98, 0.20, 0.46), vec3f(0.20, 0.07, 0.52), smoothstep(-0.7, 0.8, p.x / max(scr_a, 0.6) * 0.9 + p.y * 0.7)); c = mix(c, vec3f(0.05, 0.03, 0.16), hush * 0.72);
  let wob = 0.014 * (scr_noise(vec2f(an * 5.0, T * 3.0)) - 0.5) * (1.0 - hush); let w = sin((r + wob) * 58.0 - T * 6.5); let ring = smoothstep(0.55, 1.0, w) * exp(-max(r - 0.15, 0.0) * 1.9) * (1.0 - hush); c += vec3f(1.0, 0.72, 0.52) * ring * 0.62;
  let bw = 0.030; let bx = floor(p.x / bw); let lv = (0.03 + 0.30 * pow(scr_noise(vec2f(bx * 0.63, T * 4.2)), 2.0) * (0.55 + 0.45 * sin(bx * 0.21 + T))) * mix(1.0, 0.06, hush); let bar = scr_box(vec2f((fract(p.x / bw) - 0.5) * bw, p.y + 0.5 - lv * 0.5), vec2f(bw * 0.32, lv * 0.5), bw * 0.3); c = mix(c, mix(vec3f(1.0, 0.82, 0.45), vec3f(1.0, 0.45, 0.72), clamp((p.y + 0.5) * 3.2, 0.0, 1.0)), scr_cov(bar) * 0.92);
  let h = min(l.art.w * 0.94, l.art.z * 1.06); let beat = 1.0 + 0.012 * pow(0.5 + 0.5 * sin(T * 6.5), 4.0) * (1.0 - hush); let z = scr_pic(SCR_phones, scr_rot((p - o) / beat, 0.05 * sin(T * 0.8)), vec4f(0.0, 0.0, h, h)); c = mix(c, vec3f(0.05, 0.0, 0.12), 0.35 * scr_bell(length((p - o + vec2f(0.0, 0.42 * h)) * vec2f(0.7, 3.5)), 0.2 * h)); c = mix(c, z.rgb + 0.35 * vec3f(1.0, 0.6, 0.8) * scr_bell(p.x - o.x + 0.5 * (p.y - o.y) - 0.5 * sin(T * 0.6), 0.04), z.a);
  c = mix(c, vec3f(1.0), scr_text(SCR_so_name, p, l.name, l.al) * scr_in(t, 0.2)); c = mix(c, vec3f(1.0), scr_text(SCR_so_head, p, l.head, l.al) * scr_in(t, 0.7)); return mix(c, vec3f(1.0, 0.84, 0.55), scr_text(SCR_so_sub, p, vec4f(l.sub.x, select(l.sub.y, -0.21, l.al < 0.0), l.sub.z * 0.8, l.sub.w * 0.8), l.al) * scr_in(t, 1.2) * step(-0.36, p.y));
}

// ---- 11 Glowlab: paint that will not sit still ----
fn scr_glowlab(p: vec2f, t: f32, T: f32) -> vec3f {
  var s = 0.0; var m = vec3f(0.0); var gr = vec2f(0.0);
  for (var i = 0; i < 9; i++) { let k = f32(i); let a = T * (0.23 + 0.05 * f32(i % 4)) + k * 2.4; let o = vec2f(0.46 * scr_a * sin(a + k), 0.40 * cos(a * 1.31 + k * 1.7)); let r = 0.13 + 0.05 * sin(k * 3.1); let d = p - o; let f = r * r / (dot(d, d) + 0.003); s += f; m += f * scr_hue(k * 0.137 + T * 0.012) ; gr += -2.0 * d * f / (dot(d, d) + 0.003); }
  let col = pow(m / s, vec3f(0.85)); let edge = smoothstep(0.92, 1.08, s); let n = normalize(vec3f(-gr * 0.06, 1.0)); let sp = pow(max(dot(n, normalize(vec3f(-0.45, 0.6, 0.7))), 0.0), 26.0); var c = mix(vec3f(0.985, 0.97, 0.94), col * (0.78 + 0.22 * n.y) + sp * 0.7, edge); c = mix(c, vec3f(0.86, 0.83, 0.80), (1.0 - edge) * smoothstep(0.70, 0.92, s) * 0.5);
  let wide = scr_a >= 1.15; let nb = select(vec4f(0.0, 0.10, 0.88 * scr_a, 0.2), vec4f(0.0, 0.06, 0.80 * scr_a, 0.30), wide); let k = scr_in(t, 0.2); let tx = scr_text(SCR_gl_name, p, nb, 0.0) * k; c = mix(c, mix(vec3f(0.07, 0.05, 0.10), vec3f(1.0), edge), tx); let hb = select(vec4f(0.0, -0.05, 0.88 * scr_a, 0.07), vec4f(0.0, -0.165, 0.72 * scr_a, 0.085), wide); c = mix(c, mix(vec3f(0.07, 0.05, 0.10), vec3f(1.0), edge), scr_text(SCR_gl_head, p, hb, 0.0) * scr_in(t, 0.8));
  c = mix(c, vec3f(0.07, 0.05, 0.10), scr_cov(p.y + 0.41)); return mix(c, vec3f(1.0), scr_text(SCR_gl_sub, p, vec4f(0.0, -0.456, 0.9 * scr_a, 0.042), 0.0));
}

// ---- 12 The Paper Lanterns: beams, a crowd and a countdown ----
fn scr_concert(p: vec2f, t: f32, T: f32) -> vec3f {
  var c = mix(vec3f(0.03, 0.02, 0.12), vec3f(0.16, 0.04, 0.26), smoothstep(0.5, -0.4, p.y)); let hz = 0.55 + 0.45 * scr_fbm(vec2f(p.x * 2.0 - T * 0.12, p.y * 3.0 + T * 0.05)); let beat = pow(1.0 - fract(T * 2.0), 3.0);
  for (var i = 0; i < 7; i++) { let k = f32(i); let o = vec2f((k - 3.0) / 6.0 * scr_a * 0.92, 0.56); let a = 0.62 * sin(T * (0.6 + 0.07 * k) + k * 1.3) - 0.10 * (k - 3.0); let q = scr_rot(p - o, a); let d = max(-q.y, 0.0); let b = scr_bell(q.x, 0.012 + d * 0.085) * step(q.y, 0.0) * exp(-d * 0.9); c += scr_hue(0.55 + 0.09 * k + 0.05 * sin(T * 0.4)) * b * hz * (0.75 + 0.35 * beat); c += vec3f(1.0) * scr_bell(length(p - o), 0.035); }
  let wide = scr_a >= 1.15; let ink = vec3f(1.0, 0.97, 0.90); if (wide) { c = mix(c, ink, max(scr_text(SCR_pl_1, p, vec4f(-0.235 * scr_a, 0.27, 0.44 * scr_a, 0.23), 1.0), scr_text(SCR_pl_2, p, vec4f(0.235 * scr_a, 0.27, 0.44 * scr_a, 0.23), -1.0)) * scr_in(t, 0.2)); } else { c = mix(c, ink, max(scr_text(SCR_pl_1, p, vec4f(0.0, 0.37, 0.86 * scr_a, 0.16), 0.0), scr_text(SCR_pl_2, p, vec4f(0.0, 0.20, 0.86 * scr_a, 0.16), 0.0)) * scr_in(t, 0.2)); }
  c = mix(c, vec3f(1.0, 0.80, 0.28), scr_text(SCR_pl_sub, p, select(vec4f(0.0, 0.085, 0.86 * scr_a, 0.05), vec4f(0.0, 0.105, 0.62 * scr_a, 0.06), wide), 0.0) * scr_in(t, 0.7));
  let left = u32(3599.0 - T % 3600.0); let h = min(0.20, 0.27 * scr_a); let y = -0.115; let fig = scr_two(left / 60u, p, vec2f(-0.78 * h, y), h) + scr_fig(10u, p, vec2f(0.0, y), h) * step(fract(T), 0.6) + scr_two(left % 60u, p, vec2f(0.78 * h, y), h); c = mix(c, vec3f(1.0), min(fig, 1.0) * scr_in(t, 1.0)); c = mix(c, vec3f(0.80, 0.80, 1.0), scr_text(SCR_pl_in, p, vec4f(0.0, y + h * 0.66, 0.5 * scr_a, 0.034), 0.0) * scr_in(t, 0.9));
  for (var i = 0; i < 2; i++) { let f = f32(1 - i); let s = (0.24 - 0.05 * f) / SCR_crowd.w; let x = p.x / s + f * 370.0 + 5.0 * sin(T * 1.1 + f * 2.0); let y1 = (p.y + 0.5 - 0.05 * f - 0.010 * abs(sin(T * 6.283 + f * 1.4 + floor(p.x * 5.0) * 0.6))) / s; if (y1 < SCR_crowd.w) { let v = scr_tex(vec2f(SCR_crowd.x + fract(x / SCR_crowd.z) * SCR_crowd.z, SCR_crowd.y + SCR_crowd.w - max(y1, 1.0)), scr_px / s); c = mix(c, mix(vec3f(0.02, 0.01, 0.05), vec3f(0.22, 0.10, 0.36), f * 0.6) + v.rgb * 0.8, v.a); } }
  return c;
}

// ---- 13 the city: skyline, clock, thermometer, news line ----
fn scr_sky(h: f32) -> array<vec3f, 2> { // top and horizon by the hour
  let day = smoothstep(6.2, 8.5, h) * smoothstep(20.6, 18.4, h); let dusk = scr_bell(h - 6.8, 1.0) + scr_bell(h - 19.9, 1.2); return array<vec3f, 2>(mix(mix(vec3f(0.02, 0.03, 0.10), vec3f(0.12, 0.42, 0.82), day), vec3f(0.24, 0.16, 0.42), min(dusk, 1.0) * 0.75), mix(mix(vec3f(0.07, 0.08, 0.20), vec3f(0.66, 0.86, 0.97), day), vec3f(1.0, 0.55, 0.30), min(dusk, 1.0) * 0.85));
}
var<private> scr_ran: f32 = 0.0; // heights of the board per second
fn scr_news(p: vec2f, y: f32, h: f32, T: f32, bg: vec3f, ink: vec3f, mark: vec3f) -> vec4f { // one endless line made of four strips
  let s = h * 0.52 / 44.0; let gap = 90.0; let total = SCR_tk_1.z + SCR_tk_2.z + SCR_tk_3.z + SCR_tk_4.z + 4.0 * gap; var x = p.x / s + T * h * 1.25 / s; x -= total * floor(x / total); var o = 0.0; var c = bg;
  for (var i = 0; i < 4; i++) { var r = SCR_tk_1; if (i == 1) { r = SCR_tk_2; } else if (i == 2) { r = SCR_tk_3; } else if (i == 3) { r = SCR_tk_4; } if (x >= o && x < o + r.z + gap) { let q = vec2f(x - o - r.z * 0.5, (p.y - y) / s) * s; c = mix(c, ink, scr_text(r, q, vec4f(0.0, 0.0, r.z * s, r.w * s), 0.0)); let d = vec2f(x - o - r.z - gap * 0.5, (p.y - y) / s); c = mix(c, mark, scr_cov((abs(d.x) + abs(d.y) - 13.0) * s * 0.7)); } o += r.z + gap; }
  return vec4f(c, scr_cov(abs(p.y - y) - h * 0.5));
}
fn scr_hour() -> f32 { return ${o.hour ?? '-1.0'}; }
fn scr_degrees() -> f32 { return ${o.temperature ?? '-99.0'}; }
fn scr_city(p: vec2f, t: f32, T: f32) -> vec3f {
  let live = scr_hour() >= 0.0; let h = select(fract((t + 2.0) / 11.0) * 24.0, scr_hour(), live); let sky = scr_sky(h); let wide = scr_a >= 1.15; let gy = -0.36; let up = clamp((p.y - gy) / 0.75, 0.0, 1.0); var c = mix(sky[1], sky[0], pow(up, 0.7)); let day = smoothstep(6.2, 8.5, h) * smoothstep(20.6, 18.4, h);
  let st = p * 60.0; c += vec3f(0.9) * step(0.982, scr_h2(st)) * (1.0 - day) * scr_bell(length(fract(st) - 0.5), 0.3) * smoothstep(0.1, 0.5, up); let sa = (h - 13.2) / 7.4 * 1.5708; let so = vec2f(sin(sa) * 0.44 * scr_a, gy - 0.05 + 0.66 * cos(sa)); c += vec3f(1.0, 0.75, 0.40) * 0.4 * scr_bell(length(p - so), 0.22) * step(abs(sa), 1.9); c = mix(c, vec3f(1.0, 0.95, 0.72), scr_cov(length(p - so) - 0.055) * step(abs(sa), 1.9)); let ma = (h - select(1.2, 25.2, h > 12.0)) / 7.4 * 1.5708; let mo = vec2f(sin(ma) * 0.44 * scr_a, gy - 0.05 + 0.62 * cos(ma)); c = mix(c, vec3f(0.93, 0.94, 0.98), scr_cov(max(length(p - mo) - 0.042, 0.036 - length(p - mo - vec2f(0.022, 0.012)))) * step(abs(ma), 1.7));
  let cl = scr_fbm(vec2f(p.x * 2.4 + T * 0.08, p.y * 6.5)); c = mix(c, mix(sky[1], vec3f(1.0), 0.5 * day + 0.1), smoothstep(0.56, 0.80, cl) * 0.62 * smoothstep(0.0, 0.3, up));
  let s = max(scr_a * 1.04 / SCR_skyline.z, 0.30 / SCR_skyline.w); let z = scr_pic(SCR_skyline, p, vec4f(0.03 * sin(T * 0.1), gy + 0.5 * SCR_skyline.w * s, SCR_skyline.z * s, SCR_skyline.w * s)); let lit = step(day * 1.2 + 0.05, z.r) * z.r; c = mix(c, mix(mix(vec3f(0.03, 0.035, 0.09), vec3f(0.24, 0.36, 0.52), day), vec3f(1.0, 0.82, 0.46), lit * (1.0 - day)) + vec3f(z.g) * vec3f(0.9, 0.2, 0.25) * (1.0 - day * 0.6), z.a);
  if (live) { // clock and thermometer
    let m = u32(max(scr_hour(), 0.0) * 60.0 + 0.001); let hh = min(0.22, 0.26 * scr_a); let o = select(vec2f(0.0, 0.16), vec2f(-0.5 * scr_a + 0.055 * scr_a + 1.44 * hh, 0.13), wide); let fg = scr_two(m / 60u % 24u, p, o - vec2f(0.76 * hh, 0.0), hh) + scr_fig(10u, p, o, hh) * step(fract(T), 0.6) + scr_two(m % 60u, p, o + vec2f(0.76 * hh, 0.0), hh); c = mix(c, vec3f(1.0), min(fg, 1.0));
    let dg = round(scr_degrees()); if (dg > -60.0) { let a = u32(abs(dg)); let o2 = select(vec2f(0.0, -0.06), vec2f(0.5 * scr_a - 0.055 * scr_a - 1.1 * hh, 0.13), wide); let hs = hh * select(0.7, 1.0, wide); var e = scr_fig(a % 10u, p, o2 + vec2f(0.31 * hs, 0.0), hs) + scr_fig(11u, p, o2 + vec2f(0.86 * hs, 0.0), hs); if (a >= 10u) { e += scr_fig(a / 10u, p, o2 - vec2f(0.31 * hs, 0.0), hs); } if (dg < 0.0) { e += scr_fig(13u, p, o2 - vec2f(select(0.31, 0.88, a >= 10u) * hs, 0.0), hs); } c = mix(c, vec3f(1.0, 0.92, 0.62), min(e, 1.0)); }
  } else { let b = select(vec4f(0.0, 0.13, 0.86 * scr_a, 0.07), vec4f(-0.18 * scr_a, 0.14, 0.52 * scr_a, 0.11), wide); c = mix(c, vec3f(1.0), scr_text(SCR_ci_sub, p, b, select(0.0, -1.0, wide)) * scr_in(t, 0.8)); }
  c = mix(c, vec3f(1.0), scr_text(SCR_ci_name, p, select(vec4f(0.0, 0.40, 0.86 * scr_a, 0.07), vec4f(-0.18 * scr_a, 0.375, 0.52 * scr_a, 0.085), wide), select(0.0, -1.0, wide)));
  scr_ran = select(0.0, 0.175, abs(p.y + 0.43) < 0.07); let n = scr_news(p, -0.43, 0.14, T, vec3f(0.02, 0.10, 0.30), vec3f(1.0), vec3f(1.0, 0.78, 0.16)); return mix(c, n.rgb, n.a);
}

// ---- 14 very wide boards: one line of news on moving colour ----
fn scr_ribbon(p: vec2f, t: f32, T: f32) -> vec3f { scr_ran = 0.6875; let q = p.x + p.y * 0.5 + T * 0.22; let k = floor(q / 1.1); let f = fract(q / 1.1); let a = scr_hue(k * 0.137 + 0.58) * 0.62; let b = scr_hue((k + 1.0) * 0.137 + 0.58) * 0.62; let bg = mix(a, b, smoothstep(0.35, 0.65, f)) + 0.05 * step(0.5, fract(q * 9.0)); return scr_news(p, 0.0, 1.0, T * 0.55, bg, vec3f(1.0), vec3f(1.0, 0.88, 0.30)).rgb; }

fn scr_ad(n: u32, p: vec2f, t: f32, T: f32) -> vec3f {
  switch (n) {
    case 0u: { return scr_northlight(p, t, T); } case 1u: { return scr_fizzley(p, t, T); } case 2u: { return scr_boreal(p, t, T); } case 3u: { return scr_aurelia(p, t, T); }
    case 4u: { return scr_lark(p, t, T); } case 5u: { return scr_market(p, t, T); } case 6u: { return scr_kestrel(p, t, T); } case 7u: { return scr_arcade(p, t, T); }
    case 8u: { return scr_burger(p, t, T); } case 9u: { return scr_odile(p, t, T); } case 10u: { return scr_sona(p, t, T); } case 11u: { return scr_glowlab(p, t, T); }
    case 12u: { return scr_concert(p, t, T); } case 13u: { return scr_city(p, t, T); } default: { return scr_ribbon(p, t, T); }
  }
}
/** The advert in slot k of a programme. Every programme runs through all of them in its own order. */
fn scr_pick(list: u32, k: u32) -> u32 { if (list >= 48u) { return list - 48u; } let step_ = array<u32, 5>(3u, 5u, 9u, 11u, 13u)[list % 5u]; return (list * 5u + k * step_) % SCR_ADS; }
/** Which advert a pixel shows, where in it, how long it has been on, and the light of the change over it. */
struct ScrShow { n: u32, p: vec2f, t: f32, T: f32, glow: f32, white: f32 }
/** What a board shows. The change from one advert to the next only decides which of the two a pixel takes and from where, so one advert is evaluated. */
fn scr_show(list: u32, p0: vec2f, time: f32) -> ScrShow {
  var n = 14u; var p = p0; var t = 0.0; var T = time; var glow = 0.0; var white = 0.0;
  if (scr_a <= 3.6) {
    T = time + scr_hash(list + 77u) * SCR_SLOT; let k = u32(T / SCR_SLOT); t = T - f32(k) * SCR_SLOT; n = scr_pick(list, k); let x = t - SCR_SLOT + 1.0;
    if (x > 0.0 && list < 48u) { // the last second: change over
      let e = x * x * (3.0 - 2.0 * x); let u = p / vec2f(scr_a, 1.0) + 0.5; var over = false;
      switch ((k + list) % 5u) {
        case 0u: { over = fract(u.x * 9.0) < e * 1.02; } // blinds
        case 1u: { let r = length(p); let run = e * (0.6 + 0.6 * scr_a); glow = scr_bell(r - run, 0.09); p += p / (r + 1e-3) * 0.07 * glow; glow *= 0.25; over = r < run; } // ripple
        case 2u: { over = scr_h2(floor(vec2f(u.x * 16.0 * scr_a, u.y * 16.0)) + f32(k)) * 0.75 + 0.25 * u.x < e; } // blocks
        case 3u: { let d = u.x + 0.25 * (u.y - 0.5) - mix(-0.2, 1.2, e); white = scr_bell(d, 0.012); over = d < 0.0; } // bright wipe
        default: { p.y -= e; over = p.y <= -0.5; p.y += f32(over); } // push up
      }
      if (over) { n = scr_pick(list, k + 1u); t = 0.0; }
    }
  }
  return ScrShow(n, p, t, T, glow, white);
}
/** Size of an image pixel in uv. Fragment shaders set it before they ask for a picture: dpdx is only allowed outside of branches, and Safari refuses a whole shader that switches this rule off with @diagnostic. */
#ifdef SCREENS_COMPUTE
fn scr_pixel(uv: vec2f) -> vec2f { return vec2f(0.002); }
#else
var<private> scr_foot: vec2f = vec2f(0.002);
fn scr_pixel(uv: vec2f) -> vec2f { return scr_foot; }
#endif
/** How far the running text that screenContent has just drawn moves to the left, in widths of the board per second; 0 where nothing runs. */
fn screenRun() -> f32 { return scr_ran / scr_a; }
/** Printed boards: bit 10 of the id. The caller treats what screenContent returns as the colour of cloth, not as light. */
fn screenPrinted(id: u32) -> bool { return (id & 1024u) != 0u; }
fn screenContent(id: u32, uv: vec2f, time: f32) -> vec3f {
  let a = array<f32, 16>(${ASPECTS.map((v) => v.toFixed(4)).join(', ')})[(id >> 6u) & 15u]; scr_a = a;
  let printed = screenPrinted(id); let ad = id & 63u; var show: ScrShow; // the adverts are called in one place: the compiler writes them all out again for every call
  let n = select(vec2f(SCR_LEDS, round(SCR_LEDS / a)), vec2f(round(SCR_LEDS * a), SCR_LEDS), a >= 1.0); let g = uv * n; let w = scr_pixel(uv) * n; let f = max(w.x, w.y); // LEDs under one pixel
  if (printed) { scr_px = max(scr_pixel(uv).y, 0.0004); show = ScrShow(select(ad % SCR_ADS, ad - 48u, ad >= 48u), vec2f((uv.x - 0.5) * a, uv.y - 0.5), 4.2, 4.2 + f32(ad), 0.0, 0.0); }
  else { let q = mix((floor(g) + 0.5) / n, uv, smoothstep(0.7, 1.5, f)); scr_px = max(1.0, f) / n.y; show = scr_show(ad, vec2f((q.x - 0.5) * a, q.y - 0.5), time); }
  var c = pow(clamp(mix(scr_ad(show.n, show.p, show.t, show.T) + show.glow, vec3f(1.0), show.white), vec3f(0.0), vec3f(1.0)), vec3f(2.2)); if (printed) { return c; }
  if (f < 0.55) { // close enough to see the lamps: dots in black plastic, then their three dies, tiles of 24 with hairline joints
    let near = 1.0 - smoothstep(0.24, 0.55, f); let e = fract(g) - 0.5; let s = max(f, 0.08); let dot_ = smoothstep(0.36 + s, 0.36 - s, length(e)); var m = vec3f(0.12 + 0.88 * dot_); let die = 1.0 - smoothstep(0.045, 0.11, f);
    if (die > 0.0) { let k = max(f * 0.8, 0.035); let r = vec3f(length(e - vec2f(-0.17, 0.12)), length(e - vec2f(0.17, 0.12)), length(e - vec2f(0.0, -0.18))); m = mix(m, 0.05 + 2.2 * smoothstep(vec3f(0.13 + k), vec3f(0.13 - k), r), die); }
    let j = abs(fract(g / 24.0 + 0.5) - 0.5) * 24.0; m *= 1.0 - 0.45 * smoothstep(0.16 + f, 0.0, min(j.x, j.y)); c *= mix(vec3f(1.0), m * 2.05, near);
  }
  return c * (0.97 + 0.06 * scr_h2(floor(g / 24.0) + 3.0)); // tiles are never matched perfectly
}
`;
}
export const SCREENS_WGSL = screensWgsl();
