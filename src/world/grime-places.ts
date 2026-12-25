/**
 * Where the dirt of the city lies. Worked out from what stands in the streets anyway (extras.json, streets.json), so nothing has to be baked and
 * it stays right when something moves: rust runs from what is screwed to a wall, grease from kitchen vents, stains lie under bins and at stops,
 * oil where cars wait, litter in the gutter. Runs in src/workers/extras.ts. Pictures: tools/art/grime.ts, drawing: grime.ts.
 */
import { DOWNTOWN } from '../shared/sheets.ts';
import { rng } from '../core/geo.ts';
import type { Poly, StreetsFile } from '../shared/city-types.ts';
import { CURB_H } from '../shared/geo-ref.ts';
import { landAt } from '../shared/land.ts';
import type { ExtrasFile } from './extras-types.ts';
import { LEVEL, Marks, PICTURES, type How, type Ink } from './grime-marks.ts';

const SOOT: Ink = [34, 30, 26, 54, 48, 41, 0.55], RUST: Ink = [90, 43, 18, 128, 72, 34, 0.72], GREASE: Ink = [36, 27, 18, 60, 46, 30, 0.62], LIME: Ink = [186, 184, 176, 212, 210, 202, 0.5], DAMP: Ink = [40, 37, 32, 60, 56, 49, 0.62], MUD: Ink = [58, 49, 38, 80, 70, 56, 0.6];
const OIL: Ink = [15, 14, 14, 30, 29, 28, 0.72], SPILL: Ink = [44, 35, 27, 66, 54, 43, 0.66], GUM: Ink = [42, 41, 40, 62, 61, 60, 0.7], /** what a puddle leaves on asphalt */ DUST: Ink = [118, 112, 101, 148, 141, 128, 0.62], TAR: Ink = [12, 11, 10, 22, 20, 18, 0.8], DROPS: Ink = [92, 90, 82, 222, 222, 214, 0.88];
const named = (start: string): string[] => PICTURES.filter((p) => p.startsWith(`${start}_`)), TAGS = named('tag'), SIGNS = named('sign'), THROWS = named('throw'), BUFFS = named('buff'), PATCHES = named('patch'), RESTS = named('rest'), STREAKS = named('streak'), RUSTS = named('rust'), LIMES = named('lime'), CLOUDS = named('cloud'), SPILLS = named('spill'), OILS = named('oil');

// ---- paint ----
const pen = (r: number, g: number, b: number, s = 0.94): Ink => [r, g, b, r, g, b, s], BLACK = pen(15, 15, 17), PENS: readonly Ink[] = [BLACK, BLACK, BLACK, BLACK, pen(24, 26, 34), pen(226, 226, 222), pen(226, 226, 222), pen(158, 162, 168), pen(26, 48, 128), pen(150, 26, 30), pen(20, 86, 54), pen(84, 38, 110), pen(206, 96, 26)];
/** Outline and filling of the fat letters: chrome and white most of all, since those cans cover anything. */
const FILLS: readonly Ink[] = [[14, 14, 17, 184, 188, 194, 0.97], [14, 14, 17, 184, 188, 194, 0.97], [16, 20, 44, 190, 194, 200, 0.97], [14, 14, 17, 232, 231, 226, 0.97], [20, 28, 86, 122, 178, 222, 0.97], [120, 18, 26, 236, 232, 224, 0.97], [16, 16, 18, 226, 186, 52, 0.97], [44, 16, 62, 224, 130, 172, 0.97], [12, 52, 40, 128, 204, 168, 0.97], [230, 230, 226, 24, 24, 28, 0.97], [18, 18, 22, 206, 84, 40, 0.97]];
/** A number from 0 to 1 that belongs to a place. */
const chance = (x: number, z: number, k: number): number => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); }, pick = <T>(l: readonly T[], v: number): T => l[Math.floor(v * l.length)]!;

/** What somebody put into a free field of w x h metres on a wall, a door or a box: letters in a hurry, a throw-up, or the grey with which the owner rolled over them (`coat`: its colour, 0xAABBGGRR). x, y, z is the middle. */
export function paintField(m: Marks, what: 'tag' | 'throw' | 'coat', x: number, y: number, z: number, yaw: number, w: number, h: number, coat = 0): void {
  const a = chance(x, z, y), b = chance(z, x, y + 1), c = chance(x + z, y, 3), roll = (b - 0.5) * 0.12;
  if (what === 'coat') {
    const t = [coat & 255, (coat >>> 8) & 255, (coat >>> 16) & 255] as const, dark = t.map((v) => Math.round(v * 0.86)) as [number, number, number], mended = a < 0.3 && w < 3;
    m.add(pick(mended ? PATCHES : BUFFS, c), x, y, z, yaw, w, h, mended ? [104, 103, 99, 146, 145, 140, 0.92] : [...dark, ...t, 0.95], { level: LEVEL.Under, mirror: b > 0.5 }); return;
  }
  if (what === 'throw') { const W = Math.min(w, h * 2); m.add(pick(THROWS, a), x, y, z, yaw, W, W / 2, pick(FILLS, c), { roll: roll * 0.6 }); return; }
  if (c < 0.09 && Math.min(w, h) > 0.2) { const q = Math.min(w, h) * 1.05; m.add(pick(RESTS, a), x, y, z, yaw, q, q, [48, 48, 52, 206, 199, 181, 1], { roll }); return; } // what is left of a poster
  if (w < h * 1.3 || c > 0.88) { const q = Math.min(w, h); m.add(pick(SIGNS, a), x, y, z, yaw, q, q, pick(PENS, b), { roll }); return; }
  const W = Math.min(w, h * 2); m.add(pick(TAGS, a), x, y, z, yaw, W, W / 2, pick(PENS, b), { roll });
}

// ---- where the kerbs run ----
export const inRing = (r: readonly number[], x: number, z: number): boolean => { let c = false; for (let i = 0, n = r.length, j = n - 2; i < n; j = i, i += 2) { const zi = r[i + 1]!, zj = r[j + 1]!; if (zi > z !== zj > z && x < ((r[j]! - r[i]!) * (z - zi)) / (zj - zi) + r[i]!) c = !c; } return c; };
/** The nearest kerb: how far (negative = the place is on the road), the point on it, and the way from there onto the road. */
interface Kerb { d: number; x: number; z: number; nx: number; nz: number }
const CELL = 8;
class Kerbs {
  /** Corners and the way to the road, six numbers a piece; the pieces before and after it. */
  private readonly s: number[] = []; private readonly before: number[] = []; private readonly after: number[] = []; private readonly cells = new Map<number, number[]>();
  constructor(road: readonly Poly[]) {
    for (const p of road) for (const [k, ring] of [p.outer, ...(p.holes ?? [])].entries()) {
      let area = 0; const n = ring.length, first = this.before.length; for (let i = 0, j = n - 2; i < n; j = i, i += 2) area += ring[j]! * ring[i + 1]! - ring[i]! * ring[j + 1]!; const side = (area > 0 ? 1 : -1) * (k ? -1 : 1);
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n, x0 = ring[i]!, z0 = ring[i + 1]!, x1 = ring[j]!, z1 = ring[j + 1]!, L = Math.hypot(x1 - x0, z1 - z0); if (L < 1e-3) continue; const id = this.before.length; this.s.push(x0, z0, x1, z1, (-(z1 - z0) / L) * side, ((x1 - x0) / L) * side); this.before.push(id - 1); this.after.push(id + 1);
        let last = -1; for (let t = 0, m = Math.ceil(L / 4); t <= m; t++) { const c = this.key(x0 + ((x1 - x0) * t) / m, z0 + ((z1 - z0) * t) / m); if (c === last) continue; last = c; const l = this.cells.get(c); if (l) { if (l.at(-1) !== id) l.push(id); } else this.cells.set(c, [id]); }
      }
      const end = this.before.length - 1; if (end >= first) { this.before[first] = end; this.after[end] = first; }
    }
  }
  private key(x: number, z: number): number { return (Math.floor(x / CELL) + 2048) * 4096 + Math.floor(z / CELL) + 2048; }
  /** The nearest one that is not further away than about `r`. */
  near(x: number, z: number, r: number): Kerb | null {
    const { s } = this; let best = r * r, at = -1, bt = 0; const seen = Math.ceil(r / CELL);
    for (let i = -seen; i <= seen; i++) for (let j = -seen; j <= seen; j++) for (const id of this.cells.get(this.key(x + i * CELL, z + j * CELL)) ?? []) {
      const k = id * 6, x0 = s[k]!, z0 = s[k + 1]!, ex = s[k + 2]! - x0, ez = s[k + 3]! - z0, t = Math.max(0, Math.min(1, ((x - x0) * ex + (z - z0) * ez) / (ex * ex + ez * ez))), dx = x - x0 - ex * t, dz = z - z0 - ez * t, d = dx * dx + dz * dz; if (d < best) { best = d; at = id; bt = t; }
    }
    if (at < 0) return null; const k = at * 6, px = s[k]! + (s[k + 2]! - s[k]!) * bt, pz = s[k + 1]! + (s[k + 3]! - s[k + 1]!) * bt, nx = s[k + 4]!, nz = s[k + 5]!, o = (bt <= 0 ? this.before[at]! : bt >= 1 ? this.after[at]! : at) * 6; // at a corner both sides of it decide
    return { d: ((x - px) * (nx + s[o + 4]!) + (z - pz) * (nz + s[o + 5]!) > 0 ? -1 : 1) * Math.sqrt(best), x: px, z: pz, nx, nz };
  }
  /** Goes along all kerbs. */
  each(f: (x0: number, z0: number, x1: number, z1: number, nx: number, nz: number) => void): void { const { s } = this; for (let k = 0; k < s.length; k += 6) f(s[k]!, s[k + 1]!, s[k + 2]!, s[k + 3]!, s[k + 4]!, s[k + 5]!); }
}

// ---- how rough a street is ----
/** 1 = much is written and dropped here. Side streets take after the main street that they meet. */
const ROUGH: Record<string, number> = { 'Queen Street West': 0.9, 'Augusta Avenue': 1, 'Kensington Avenue': 1, 'Baldwin Street': 0.9, 'Nassau Street': 0.85, 'Oxford Street': 0.85, 'Denison Avenue': 0.7, 'Spadina Avenue': 0.8, 'Dundas Street West': 0.75, 'Dundas Street East': 0.8, 'Queen Street East': 0.75, 'Ossington Avenue': 0.75, 'Bathurst Street': 0.65, 'Sherbourne Street': 0.7, 'George Street': 0.75, 'Church Street': 0.5, 'Jarvis Street': 0.45, 'Yonge Street': 0.6, 'Dufferin Street': 0.65, 'Dovercourt Road': 0.5, 'Gould Street': 0.55, 'Victoria Street': 0.5, 'Bay Street': 0.15, 'King Street West': 0.3, 'University Avenue': 0.15, 'Wellington Street West': 0.15, 'Gardiner Expressway': 0.9 };
const BLOCK = 40;
/** Around Bay and King it is swept every morning; `tidyAt` in wgsl/soot.wgsl has the same corners. */
const swept = (x: number, z: number): boolean => DOWNTOWN && x > -330 && x < 290 && z > -640 && z < 330;
function roughness(s: StreetsFile): (x: number, z: number) => number {
  const map = new Map<number, number>(), key = (x: number, z: number): number => (Math.floor(x / BLOCK) + 512) * 1024 + Math.floor(z / BLOCK) + 512;
  for (const e of s.edges) { const v = ROUGH[e.name ?? '']; if (v === undefined) continue; for (let i = 2; i < e.pts.length; i += 2) { const x0 = e.pts[i - 2]!, z0 = e.pts[i - 1]!, x1 = e.pts[i]!, z1 = e.pts[i + 1]!, n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 20); for (let k = 0; k <= n; k++) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = key(x0 + ((x1 - x0) * k) / n + a * BLOCK, z0 + ((z1 - z0) * k) / n + b * BLOCK), q = v * (a || b ? 0.75 : 1); if (q > (map.get(c) ?? 0)) map.set(c, q); } } }
  return (x, z) => { const v = map.get(key(x, z)) ?? 0.25; return swept(x, z) ? v * 0.3 : v; };
}

const PAPER: readonly Ink[] = [[112, 109, 102, 236, 233, 224, 1], [96, 92, 84, 218, 212, 198, 1]], KRAFT: readonly Ink[] = [[84, 60, 36, 188, 150, 106, 1]], LOUD: readonly Ink[] = [[118, 20, 18, 232, 200, 72, 1], [20, 62, 40, 226, 226, 216, 1], [24, 44, 104, 210, 216, 226, 1], [126, 28, 34, 236, 232, 224, 1]], METAL: readonly Ink[] = [[116, 24, 26, 206, 206, 206, 1], [30, 70, 48, 196, 200, 198, 1], [36, 40, 52, 188, 192, 198, 1]], LEAVES: readonly Ink[] = [[70, 40, 18, 150, 92, 38, 1], [84, 28, 16, 164, 62, 32, 1]], STUBS: readonly Ink[] = [[128, 84, 40, 226, 220, 206, 1]];
/** What people drop: picture, size from, to, colours. The common ones stand here more than once. */
const LITTER: readonly (readonly [string, number, number, readonly Ink[]])[] = [['lit_napkin', 0.12, 0.18, PAPER], ['lit_napkin2', 0.1, 0.16, PAPER], ['lit_napkin', 0.12, 0.2, KRAFT], ['lit_wrap', 0.17, 0.24, LOUD], ['lit_cup', 0.15, 0.2, PAPER], ['lit_cup', 0.15, 0.2, KRAFT], ['lit_lid', 0.11, 0.13, PAPER], ['lit_receipt', 0.13, 0.18, PAPER], ['lit_flyer', 0.24, 0.32, LOUD], ['lit_flyer2', 0.22, 0.3, PAPER], ['lit_news', 0.42, 0.55, PAPER], ['lit_butts', 0.14, 0.2, STUBS], ['lit_butts', 0.14, 0.2, STUBS], ['lit_butts', 0.14, 0.2, STUBS], ['lit_can', 0.14, 0.17, METAL], ['lit_straw', 0.2, 0.24, PAPER], ['lit_bag', 0.3, 0.42, PAPER], ['lit_torn', 0.16, 0.26, LOUD], ['lit_bits', 0.3, 0.5, PAPER], ['lit_bits', 0.3, 0.5, KRAFT], ['lit_leaf', 0.1, 0.15, LEAVES], ['lit_leaf', 0.1, 0.15, LEAVES], ['lit_cap', 0.07, 0.09, METAL]];

/** Things that hang only where a lane runs behind the shops. */
const BEHIND = new Set(['conduit', 'gas_meter', 'wall_lamp', 'vent_hood', 'wall_ac', 'roller_door', 'back_door']);

export function layGrime(f: ExtrasFile, s: StreetsFile): Marks {
  const m = new Marks(), R = rng(20_261_223), kerbs = new Kerbs(s.road), rough = roughness(s), some = (p: number): boolean => R() < p, span = (a: number, b: number): number => a + (b - a) * R(), any = <T>(l: readonly T[]): T => l[Math.floor(R() * l.length)]!, round = (): number => R() * Math.PI * 2;
  /** On the ground, unless a kerb runs through it. In the middle of a wide road no kerb is near: `road` says so. */
  const flat = (pic: string, x: number, z: number, yaw: number, w: number, h: number, ink: Ink, level: number = LEVEL.Under, road = false): void => { const k = kerbs.near(x, z, 7); if (k && Math.abs(k.d) < 0.42 * Math.hypot(w, h) + 0.02) return; m.add(pic, x, (k ? k.d < 0 : road) ? 0 : CURB_H + landAt(x, z), z, yaw, w, h, ink, { ground: true, level, mirror: some(0.5) }); };
  const drop = (x: number, z: number): void => { const [pic, a, b, inks] = any(LITTER), q = span(a, b); flat(pic, x, z, round(), q, q, any(inks), LEVEL.Over); };
  /** `n` pieces around a place, most of them near it. */
  const litter = (x: number, z: number, n: number, from: number, to: number): void => { for (let i = 0; i < n; i++) { const a = round(), d = from + (to - from) * R() * R(); drop(x + Math.cos(a) * d, z + Math.sin(a) * d); } };
  /** On asphalt only what is much darker or much paler than it can be seen. */
  const lots = s.lot.map((p) => { const b = [1e9, 1e9, -1e9, -1e9]; for (let i = 0; i < p.outer.length; i += 2) { b[0] = Math.min(b[0]!, p.outer[i]!); b[1] = Math.min(b[1]!, p.outer[i + 1]!); b[2] = Math.max(b[2]!, p.outer[i]!); b[3] = Math.max(b[3]!, p.outer[i + 1]!); } return { r: p.outer, b }; }), black = (x: number, z: number): boolean => (kerbs.near(x, z, 7)?.d ?? 1) < 0 || lots.some(({ r, b }) => x > b[0]! && z > b[1]! && x < b[2]! && z < b[3]! && inRing(r, x, z));
  const stain = (l: readonly string[], x: number, z: number, a: number, b: number, ink: Ink, road = false): void => { const q = span(a, b); flat(any(l), x, z, round(), q, q * span(0.8, 1), ink !== OIL && (road || black(x, z)) ? (some(0.6) ? DUST : TAR) : ink, LEVEL.Under, road); };

  // ---- behind the houses: what is screwed to the walls, and what stands in front of them ----
  for (const id in f.things) for (const [x, y, z, yaw] of f.things[id]! as [number, number, number, number][]) {
    const nx = -Math.sin(yaw), nz = -Math.cos(yaw), q = rough(x, z), before = (d: number): [number, number] => [x + nx * d, z + nz * d];
    // (the wall is free of windows and doors for a hand's breadth to the left and right of these things, up to 3.4 m)
    const wall = (l: readonly string[], dy: number, w: number, h: number, ink: Ink, o: How = {}): void => m.add(any(l), x, y + dy, z, yaw, w, h, ink, { level: LEVEL.Over, mirror: some(0.5), ...o });
    // the lane before it: puddles that dried up, oil, and what the wind pushed against the wall
    if (BEHIND.has(id)) { if (some(0.6)) { const [a, b] = before(span(1.4, 3.6)), e = span(-2, 2), oil = some(0.4); stain(oil ? OILS : CLOUDS, a + nz * e, b - nx * e, oil ? 0.8 : 1.3, oil ? 1.6 : 2.8, oil ? OIL : DAMP); } if (some(0.2 + 0.4 * q)) { const [a, b] = before(span(0.12, 0.35)), e = span(-1.8, 1.8); drop(a + nz * e, b - nx * e); } }
    switch (id) {
      case 'wall_ac': { const h = span(1.2, 1.7); wall(RUSTS, -0.5 - h / 2, 0.46, h, RUST); if (some(0.6)) wall(STREAKS, -1.45, 0.48, 1.9, SOOT, { level: LEVEL.Under }); break; }
      case 'vent_hood': wall(STREAKS, 1.55, 0.48, 2.2, GREASE); wall(STREAKS, 1.9, 0.42, 1.5, GREASE); stain(SPILLS, ...before(0.6), 0.7, 1.1, GREASE); break;
      case 'gas_meter': if (some(0.5)) wall(RUSTS, 0.33, 0.42, 0.6, RUST); break;
      case 'downpipe': if (some(0.45)) wall(some(0.5) ? LIMES : STREAKS, 2.2, 0.44, 2.6, some(0.5) ? LIME : SOOT, { level: LEVEL.Under }); wall(['splash_0'], 0.24, 1.1, 0.48, MUD, { level: LEVEL.Under }); stain(CLOUDS, ...before(0.65), 0.9, 1.3, DAMP); break;
      case 'conduit': if (some(0.7)) wall(RUSTS, 0.62, 0.34, 0.95, RUST); break;
      case 'wall_lamp': if (some(0.55)) wall(RUSTS, -0.55, 0.24, 0.9, RUST); break;
      case 'back_door': if (some(0.25 + 0.45 * q)) stain(CLOUDS, ...before(0.95), 1.1, 1.7, DAMP); if (some(0.15 + 0.45 * q)) { const [a, b] = before(0.45), k = some(0.5) ? 1 : -1, e = span(0.55, 0.85) * k; flat('lit_butts', a + nz * e, b - nx * e, round(), 0.17, 0.17, STUBS[0]!, LEVEL.Over); } if (some(0.3 * q)) litter(...before(0.8), 1, 0.2, 1.1); break;
      case 'roller_door': if (some(0.55)) stain(some(0.6) ? OILS : CLOUDS, ...before(1.7), 1.3, 2.1, some(0.6) ? OIL : DAMP); if (some(0.25 * q)) litter(...before(0.7), 1, 0.2, 1.2); break;
      case 'dumpster': { // two fields between the ribs of its front
        for (const e of [-0.3, 0.3]) if (some(0.35 + 0.55 * q)) { const w = span(0.4, 0.5); m.add(any(some(0.8) ? TAGS : SIGNS), x + nx * 0.563 + nz * e, y + span(0.5, 0.85), z + nz * 0.563 - nx * e, yaw, w, w / 2, any(PENS), { roll: span(-0.1, 0.1) }); }
        stain(SPILLS, ...before(1.05), 1.4, 2.1, SPILL); stain(CLOUDS, ...before(0.5), 2, 2.6, DAMP); litter(...before(0.95), 2 + Math.floor(R() * 4), 0.2, 1.5); break;
      }
      case 'cart': case 'cart_black': case 'cart_green': case 'cart_blue': if (some(0.1)) stain(SPILLS, ...before(0.5), 0.5, 0.9, SPILL); if (some(0.05 + 0.12 * q)) litter(...before(0.45), 1, 0.1, 0.7); break;
      case 'bags_a': case 'bags_b': case 'bags_c': stain(SPILLS, ...before(0.35), 1.1, 1.7, SPILL); litter(...before(0.4), Math.floor(R() * 3), 0.5, 1.3); break;
      case 'cardboard': case 'pallets': case 'milk_crates': case 'produce_boxes': if (some(0.35)) stain(CLOUDS, ...before(0.4), 0.9, 1.4, DAMP); litter(...before(0.6), some(0.4) ? 1 : 0, 0.3, 0.9); break;
      case 'fruit_stand': stain(SPILLS, ...before(0.8), 0.7, 1.2, SPILL); litter(...before(0.9), 1, 0.2, 0.9); break;
    }
  }

  // ---- in front of them ----
  for (const [id, x, z] of s.furniture) {
    const q = rough(x, z); switch (id) {
      case 'bin': stain(SPILLS, x, z, 0.8, 1.3, SPILL); litter(x, z, Math.floor(R() * (1.4 + 3.4 * q)), 0.42, 1.25); break;
      case 'hotdog_cart': case 'food_truck': stain(SPILLS, x, z, 1.6, 2.4, GREASE); litter(x, z, 3, 1, 2.6); break;
      case 'bench': if (some(0.35)) flat('lit_gum', x + span(-0.8, 0.8), z + span(-0.8, 0.8), round(), 0.4, 0.4, GUM); if (some(0.4 * q)) litter(x, z, 1, 0.5, 1.3); break;
      case 'subway_entrance': for (let i = 0; i < 6; i++) flat('lit_gum', x + span(-3.5, 3.5), z + span(-3.5, 3.5), round(), span(0.35, 0.6), 0.5, GUM); litter(x, z, 2, 1.6, 4); break;
      case 'parking_meter': { const k = kerbs.near(x, z, 4); if (k && k.d > 0 && some(0.4)) stain(OILS, k.x + k.nx * 1.35 + k.nz * span(-2, 2), k.z + k.nz * 1.35 - k.nx * span(-2, 2), 0.7, 1.3, OIL); break; }
    }
  }
  for (const { x, z } of s.stops) {
    for (let i = 0; i < 7; i++) flat('lit_gum', x + span(-3, 3), z + span(-3, 3), round(), span(0.3, 0.55), 0.45, GUM); litter(x, z, 2 + Math.floor(3 * rough(x, z)), 0.5, 2.8);
    const k = kerbs.near(x, z, 7); if (k && k.d > 0) for (const e of [-3.5, 1.5, 6.5]) if (some(0.75)) { const a = e + span(-1.2, 1.2); stain(OILS, k.x + k.nx * 1.75 + k.nz * a, k.z + k.nz * 1.75 - k.nx * a, 1.1, 1.8, OIL); }
  }
  for (const [x, z] of s.stalls ?? []) if (some(0.7)) stain(OILS, x, z, 0.7, 1.5, OIL);
  // cars drip where they wait for the light, each in its lane
  for (const e of s.edges) {
    const n = e.fwd + e.back; if (e.cls === 'pedestrian' || e.cls === 'motorway' || !n) continue; const lane = e.width / n, p = e.pts;
    for (const end of [true, false]) {
      if (!s.nodes[end ? e.b : e.a]!.signal) continue; const mine = end ? e.fwd : e.back;
      for (let i = 0; i < mine; i++) for (const far of [13, 19]) {
        if (!some(0.55)) continue; let left = far + span(0, 4), dx = 0, dz = 0, x = NaN, z = NaN;
        for (let k = end ? p.length - 2 : 0; end ? k >= 2 : k < p.length - 2; k += end ? -2 : 2) { const j = end ? k - 2 : k + 2, L = Math.hypot(p[k]! - p[j]!, p[k + 1]! - p[j + 1]!); if (left < L) { dx = (p[k]! - p[j]!) / L; dz = (p[k + 1]! - p[j + 1]!) / L; x = p[k]! - dx * left; z = p[k + 1]! - dz * left; break; } left -= L; }
        if (Number.isNaN(x)) continue; const o = (n - mine + i + 0.5) * lane - e.width / 2; stain(OILS, x - dz * o, z + dx * o, 0.9, 1.7, OIL, true); // (dx, dz) leads to the light, and one drives on the right
      }
    }
  }

  // ---- under the expressway: square legs, a metre of flat concrete on each side ----
  for (const [x, z, nx, nz, top, b0, b1, ...legs] of (s.bents ?? []) as [number, number, number, number, number, number, number, ...number[]][]) {
    const under = top - Math.min(1.3, top * 0.45);
    for (const o of legs) for (const [ux, uz] of [[nx, nz], [-nx, -nz], [-nz, nx], [nz, -nx]] as const) {
      const on = (pic: string, y: number, w: number, h: number, ink: Ink, how: How = {}): void => m.add(pic, x + nx * o + ux * 0.6, y, z + nz * o + uz * 0.6, Math.atan2(-ux, -uz), w, h, ink, { mirror: false, ...how });
      if (some(0.75)) on('foot_6', 0.45, 0.94, 0.9, SOOT, { level: LEVEL.Under }); if (under > 3.4 && some(0.6)) { const pale = some(0.5); on(any(pale ? LIMES : STREAKS), under - 1.25, 0.94, 2.5, pale ? LIME : SOOT, { level: LEVEL.Under, mirror: some(0.5) }); }
      if (some(0.18)) on(any(BUFFS), span(1.1, 1.5), 0.92, 0.75, [112, 110, 104, 138, 136, 129, 0.95], { level: LEVEL.Under }); if (some(0.45)) { const w = span(0.5, 0.9); on(any(TAGS), span(0.8, 1.9), w, w / 2, any(PENS), { roll: span(-0.12, 0.12) }); } else if (some(0.4)) on(any(THROWS), span(0.7, 1.4), 0.94, 0.47, any(FILLS));
    }
    for (let i = Math.round((b1 - b0) / 4); i > 0; i--) { const o = span(b0, b1), a = span(-0.9, 0.9), q = span(1.5, 2.6); flat('drops_7', x + nx * o - nz * a, z + nz * o + nx * a, round(), q, q, DROPS); }
  }

  // ---- what the wind leaves in the gutter ----
  let left = 20; kerbs.each((x0, z0, x1, z1, nx, nz) => {
    const L = Math.hypot(x1 - x0, z1 - z0);
    while (left < L) { const t = left / L, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, [pic, a, b, inks] = any(LITTER), q = span(a, b), d = q / 2 + span(0.02, 0.18); m.add(pic, x + nx * d, 0, z + nz * d, round(), q, q, any(inks), { ground: true, level: LEVEL.Over }); left += (-Math.log(1 - R()) * 60) / (0.35 + 1.8 * rough(x, z)); }
    left -= L;
  });
  m.sift((x, z) => !swept(x, z) || chance(x, z, 9) < 0.3); return m;
}
