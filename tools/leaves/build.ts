/**
 * Paints public/textures/leaves.webp and leaves_autumn.webp from CC0 leaf scans.
 *
 *   bun tools/leaves/build.ts [--only maple_a,elm_b] [--sheet /abs/debug.png]
 *
 * Both pages use the same twig layout (separate random streams for placement and colour), see src/models/trees/atlas.ts.
 */
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { rng } from '../../src/core/geo.ts';
import { ATLAS_SIZE, CELLS, type CellName } from '../../src/models/trees/atlas.ts';
import { flags } from '../lib/browser.ts';
import { Canvas, lin, mixRGB, noise, type RGB, type Stamp } from './paint.ts';
import { ensureSources, loadSprites, pyramid, type Sprite } from './sources.ts';

const SS = 2; // supersampling
const { f } = flags();
const outDir = resolve(import.meta.dir, '../../public/textures');

type Season = 'summer' | 'autumn';
interface Look { s: Sprite; to?: RGB; keep?: number; gain?: number; edge?: RGB; edgeAmt?: number }
interface Item { z: number; draw(c: Canvas): void }
type Rnd = () => number;

await ensureSources();
const S = await loadSprites();
const set = (id: string, idx?: number[]): Sprite[] => (idx ? idx.map((i) => S[id]![i]!) : S[id]!);
const pick = <T>(a: readonly T[], r: number): T => a[Math.min(a.length - 1, Math.floor(r * a.length))]!;
const C = (r: number, g: number, b: number): RGB => lin([r, g, b]);
const TAU = Math.PI * 2;

/** Turn browned needles in a conifer scan back to green. */
function greenify(s: Sprite, amount: number): Sprite {
  const mips = s.mips.map((m) => {
    const d = m.d.slice();
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i]!, g = d[i + 1]!, over = r - g * 0.72;
      if (over > 0) { d[i] = r - over * amount; d[i + 1] = g * (1 - 0.18 * amount); }
    }
    return { ...m, d };
  });
  const m = mips[2]!; let n = 0; const sum: RGB = [0, 0, 0];
  for (let i = 0; i < m.d.length; i += 4) if (m.d[i + 3]! > 0.6) { n++; for (let q = 0; q < 3; q++) sum[q]! += m.d[i + q]! / m.d[i + 3]!; }
  return { ...s, mips, mean: [sum[0] / n, sum[1] / n, sum[2] / n] };
}

/** Rotate a scan whose stem is not at the bottom. */
function turned(s: Sprite, a: number): Sprite {
  const m = s.mips[0]!, c = Math.cos(a), q = Math.sin(a), W = Math.ceil(Math.abs(m.w * c) + Math.abs(m.h * q)), H = Math.ceil(Math.abs(m.w * q) + Math.abs(m.h * c)), d = new Float32Array(W * H * 4);
  let base = 0.5, by = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const dx = x - W / 2, dy = y - H / 2, sx = Math.round(dx * c + dy * q + m.w / 2), sy = Math.round(-dx * q + dy * c + m.h / 2);
    if (sx < 0 || sy < 0 || sx >= m.w || sy >= m.h) continue;
    for (let k = 0; k < 4; k++) d[(y * W + x) * 4 + k] = m.d[(sy * m.w + sx) * 4 + k]!;
    if (d[(y * W + x) * 4 + 3]! > 0.5 && y >= by) { by = y; base = x / W; }
  }
  return { ...s, mips: pyramid(W, H, d), base, aspect: W / H };
}

function fromCanvas(c: Canvas, name: string): Sprite {
  let n = 0; const m: RGB = [0, 0, 0];
  for (let i = 0; i < c.d.length; i += 4) if (c.d[i + 3]! > 0.9) { n++; for (let q = 0; q < 3; q++) m[q]! += c.d[i + q]!; }
  return { name, mips: pyramid(c.w, c.h, c.d), mean: [m[0] / n, m[1] / n, m[2] / n], base: 0.5, aspect: c.w / c.h };
}

/** Honey-locust leaf: ~12 pairs of small oval leaflets on a thin rachis. */
function pinnate(seed: number): Sprite {
  const r = rng(seed), c = new Canvas(300, 620), leaflets = set('LeafSet022', [1, 2, 4, 5]), n = 12, curve = (r() - 0.5) * 50;
  const at = (t: number): [number, number] => [150 + curve * Math.sin(t * 2.2) * t, 612 - 560 * t];
  c.stroke(Array.from({ length: 12 }, (_, i) => { const p = at(i / 11); return [p[0], p[1], 3.4 - 2 * (i / 11)] as [number, number, number]; }), C(120, 128, 62), 1, 0);
  for (let i = 0; i < n; i++) {
    const t = 0.13 + (0.83 * i) / (n - 1), p = at(t), taper = 0.72 + 0.5 * Math.sin(Math.min(1, t * 1.15) * Math.PI) - 0.1 * t;
    for (const s of [-1, 1]) {
      const L = 142 * taper * (0.88 + r() * 0.24), a = -Math.PI / 2 + s * (1.15 - 0.35 * t + (r() - 0.5) * 0.24);
      c.stamp({ s: pick(leaflets, r()), x: p[0], y: p[1] + (s > 0 ? 7 : -5), ang: a, len: L, z: 1, roll: 0.85 + r() * 0.2, to: mixRGB(C(112, 136, 52), C(92, 120, 44), r()), keep: 0.5, gain: 0.88 + r() * 0.26, fold: r() - 0.5 }, 0.22);
    }
  }
  const e = at(0.97);
  c.stamp({ s: leaflets[0]!, x: e[0], y: e[1], ang: -Math.PI / 2 + (r() - 0.5) * 0.4, len: 78, z: 1, to: C(118, 142, 56), keep: 0.5 }, 0.2);
  return fromCanvas(c, `pinnate${seed}`);
}

const pine = [greenify(S.pine![0]!, 0.95), greenify(turned(S.pine![1]!, -1.0), 0.95)];
const fir = S.fir!;
const locust = [11, 12, 13, 14].map(pinnate);

interface Species {
  /** Leaf length incl. petiole in metres. */ len: [number, number];
  arrange: 'alternate' | 'opposite'; gap: number; spread: number;
  /** Side shoots in the single-shoot cell and in the clump cell, filler leaves behind the clump, zig-zag of the twig. */
  side: number; laterals: number; fill: number; zig: number;
  wood: RGB;
  look(r: Rnd, season: Season, pickR: number): Look;
}

const vary = (c: RGB, r: Rnd, a = 0.16): RGB => { const g = 1 + (r() - 0.5) * 2 * a, w = (r() - 0.5) * a; return [c[0] * g * (1 + w), c[1] * g, c[2] * g * (1 - w)]; };
/** Pale leaf undersides showing here and there. */
const under = (c: RGB, r: Rnd, share: number, pale = 0.36): RGB => (r() < share ? mixRGB(c, [0.24, 0.28, 0.17], pale) : c);

const SPECIES: Record<string, Species> = {
  maple: {
    len: [0.125, 0.18], arrange: 'opposite', gap: 0.082, spread: 1.05, side: 4, laterals: 5, fill: 14, zig: 0, wood: C(98, 82, 66),
    look(r, season, k) {
      if (season === 'summer') return { s: pick(set('LeafSet010'), k), to: under(vary(mixRGB(C(74, 101, 45), C(104, 128, 56), r() ** 2), r), r, 0.08), keep: 0.72 };
      const t = r();
      if (t < 0.5) return { s: pick(set('LeafSet010'), k), to: vary(pick([C(168, 44, 24), C(192, 74, 26), C(204, 104, 30), C(150, 34, 28)], r()), r, 0.2), edge: C(150, 30, 24), edgeAmt: r() * 0.9, keep: 0.75 };
      if (t < 0.8) return { s: pick(set('LeafSet028', [0, 1, 2, 3, 5, 6, 7, 8, 14]), k), gain: 0.86 };
      return { s: pick(set('LeafSet027', [0, 2, 3, 5, 6, 7]), k), gain: 0.86 };
    },
  },
  oak: {
    len: [0.135, 0.19], arrange: 'alternate', gap: 0.032, spread: 0.95, side: 4, laterals: 6, fill: 16, zig: 0.12, wood: C(92, 78, 64),
    look(r, season, k) {
      const s = pick(set('LeafSet030', [0, 1, 2, 3, 6, 8, 9, 10, 11, 12, 13, 14, 15]), k);
      if (season === 'summer') return { s, to: under(vary(mixRGB(C(66, 90, 41), C(92, 114, 52), r() ** 1.6), r), r, 0.08), keep: 0.5 };
      return r() < 0.35 ? { s, gain: 0.92 } : { s, to: vary(pick([C(146, 66, 34), C(166, 88, 40), C(124, 48, 30), C(150, 104, 50)], r()), r, 0.2), keep: 0.7 };
    },
  },
  locust: {
    len: [0.125, 0.185], arrange: 'alternate', gap: 0.036, spread: 1.0, side: 5, laterals: 8, fill: 14, zig: 0.16, wood: C(104, 84, 66),
    look(r, season, k) {
      const s = pick(locust, k);
      if (season === 'summer') return { s, to: vary(mixRGB(C(98, 124, 50), C(128, 148, 64), r()), r, 0.12), keep: 0.9 };
      return { s, to: vary(pick([C(214, 172, 44), C(224, 188, 58), C(200, 160, 48), C(172, 160, 56)], r()), r, 0.12), keep: 0.9 };
    },
  },
  linden: {
    len: [0.075, 0.108], arrange: 'alternate', gap: 0.024, spread: 1.05, side: 7, laterals: 7, fill: 46, zig: 0.12, wood: C(94, 78, 62),
    look(r, season, k) {
      const s = pick([...set('LeafSet004', [1, 2, 5]), ...set('LeafSet009', [0, 1, 2, 3])], k);
      if (season === 'summer') return { s, to: under(vary(mixRGB(C(70, 97, 46), C(100, 122, 58), r() ** 1.8), r), r, 0.1), keep: 0.6 };
      return { s, to: vary(pick([C(206, 170, 50), C(190, 158, 46), C(150, 146, 54), C(176, 128, 44)], r()), r, 0.16), edge: C(150, 96, 40), edgeAmt: r() * 0.5, keep: 0.65 };
    },
  },
  elm: {
    len: [0.09, 0.13], arrange: 'alternate', gap: 0.026, spread: 0.95, side: 6, laterals: 7, fill: 30, zig: 0.2, wood: C(90, 78, 64),
    look(r, season, k) {
      if (season === 'summer') return { s: pick([...set('LeafSet001', [0, 1, 2, 4, 5]), ...set('LeafSet014', [1, 2, 3, 4])], k), to: under(vary(mixRGB(C(68, 92, 44), C(92, 114, 52), r() ** 1.6), r), r, 0.08), keep: 0.75 };
      return r() < 0.6 ? { s: pick(set('LeafSet007'), k), to: vary(C(204, 162, 44), r, 0.16), keep: 0.8 } : r() < 0.6 ? { s: pick(set('LeafSet008', [2, 3, 4, 5]), k), gain: 0.85 } : { s: pick(set('LeafSet006'), k), gain: 0.95 };
    },
  },
  birch: {
    len: [0.06, 0.088], arrange: 'alternate', gap: 0.024, spread: 0.9, side: 7, laterals: 7, fill: 30, zig: 0.1, wood: C(98, 66, 52),
    look(r, season, k) {
      const s = pick([...set('LeafSet014', [1, 2, 3]), ...set('LeafSet024', [1, 3, 4])], k);
      if (season === 'summer') return { s, to: under(vary(mixRGB(C(88, 114, 52), C(114, 136, 64), r() ** 1.3), r), r, 0.1), keep: 0.75 };
      return { s, to: vary(pick([C(224, 182, 46), C(214, 168, 42), C(196, 170, 60)], r()), r, 0.12), keep: 0.75 };
    },
  },
};

interface Frame { c: Canvas; ppm: number; items: Item[]; r: Rnd; col: Rnd; season: Season }
const depth = (z: number) => 0.5 + 0.56 * Math.min(1, Math.max(0, z));

function leaf(F: Frame, sp: Species, x: number, y: number, ang: number, scale: number, z: number, contrast = 0.12): void {
  const { r, col, ppm } = F, L = (sp.len[0] + (sp.len[1] - sp.len[0]) * r()) * scale * ppm, look = sp.look(col, F.season, r());
  const pitch = 0.72 + 0.28 * r() ** 0.6; // blades tilt towards or away from us
  const st: Stamp = { ...look, x, y, ang, len: L * pitch, z, roll: (0.72 + 0.28 * r()) / pitch, bend: (r() - 0.5) * 0.35, fold: r() * 2 - 1, mirror: r() < 0.5, gain: (look.gain ?? 1) * depth(z) * (1 - contrast + 2 * contrast * r()) };
  F.items.push({ z, draw: (c) => c.stamp(st) });
}

type Inside = (x: number, y: number) => boolean;

/** A leafy shoot starting at (x, y) in px heading `ang`; it stops where it would leave the cell's outline. */
function shoot(F: Frame, sp: Species, x: number, y: number, ang: number, len: number, z: number, rad: number, inside: Inside, bare = 0.12, contrast = 0.12): [number, number][] {
  const { r, ppm } = F, n = Math.max(3, Math.round(len / sp.gap)), step = (len * ppm) / n, path: [number, number, number][] = [[x, y, rad]], m = sp.len[1] * ppm;
  const curl = (r() - 0.5) * 0.5;
  let a = ang, side = r() < 0.5 ? 1 : -1;
  for (let i = 1; i <= n; i++) {
    const t = i / n, last = i === n;
    a += curl / n + (r() - 0.5) * 0.1 + (i % 2 ? 1 : -1) * sp.zig * (i === 1 ? 0.5 : 1);
    const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
    if (!inside(nx, ny)) { put((r() - 0.5) * 0.4, 0.05, 0.8); break; }
    x = nx; y = ny;
    path.push([x, y, rad * (1 - 0.75 * t)]);
    if (t < bare) continue;
    const s = 0.84 + 0.28 * Math.sin(Math.min(1, t * 1.1) * Math.PI) - 0.12 * t, open = sp.spread * (1.15 - 0.5 * t);
    if (sp.arrange === 'opposite') { put(open + (r() - 0.5) * 0.5, (r() - 0.3) * 0.16, s); put(-open + (r() - 0.5) * 0.5, (r() - 0.3) * 0.16, s); }
    else { put(side * open + (r() - 0.5) * 0.5, (r() - 0.3) * 0.16, s); side = -side; }
    if (last) { put((r() - 0.5) * 0.3, 0.05, s); if (sp.arrange === 'opposite') { put(0.5, 0.02, s * 0.85); put(-0.5, 0.02, s * 0.85); } }
  }
  function put(da: number, dz: number, s: number): void {
    const d = a + da, px = x + Math.cos(d) * step * 0.08, py = y + Math.sin(d) * step * 0.08;
    if (inside(px + Math.cos(d) * m * 0.62, py + Math.sin(d) * m * 0.62)) leaf(F, sp, px, py, d, s, Math.min(1, Math.max(0, z + dz)), contrast);
  }
  F.items.push({ z: z - 0.05, draw: (c) => c.stroke(path, sp.wood, depth(z) * 0.95) });
  return path.map((p) => [p[0], p[1]]);
}

/** Rounded, slightly lobed outline that keeps leaves off the cell's edges. */
function outline(F: Frame, m: number, square: number, x0 = 0): Inside {
  const { c, r } = F, p = [r() * TAU, r() * TAU, r() * TAU], cx = (c.w + x0) / 2, cy = c.h / 2, rx = (c.w - x0) / 2 - m, ry = c.h / 2 - m;
  return (x, y) => {
    const dx = Math.abs(x - cx) / rx, dy = Math.abs(y - cy) / ry, a = Math.atan2(y - cy, x - cx);
    return (dx ** square + dy ** square) ** (1 / square) < 0.93 + 0.05 * Math.sin(a * 3 + p[0]!) + 0.04 * Math.sin(a * 5 + p[1]!) + 0.03 * Math.sin(a * 8 + p[2]!);
  };
}

/** Leader with side shoots; `laterals` alternate up and down and get shorter towards the tip. */
function spray(F: Frame, sp: Species, laterals: number, inside: Inside, z0: number, z1: number, main: number, side: number, rad: number, tilt = 0): void {
  const { c, r } = F, y0 = c.h / 2, W = c.w / F.ppm, first: Item[] = F.items.splice(0);
  const axis = shoot(F, sp, 0, y0, tilt + (r() - 0.5) * 0.1, main * W, z1, rad, (x, y) => x < c.w * 0.3 || inside(x, y), 0.14);
  F.items.unshift(...first);
  for (let i = 0; i < laterals; i++) {
    const t = 0.1 + (0.74 * (i + r() * 0.4)) / laterals, p = axis[Math.min(axis.length - 1, Math.round(t * (axis.length - 1)))]!, s = i % 2 ? 1 : -1;
    shoot(F, sp, p[0], p[1], tilt + s * (0.98 - 0.42 * t + (r() - 0.5) * 0.35), side * W * (1.05 - 0.62 * t) * (0.85 + 0.3 * r()), z0 + (z1 - z0) * r() * 0.8, rad * 0.62, inside, 0.1);
  }
}

function paintShoot(F: Frame, sp: Species): void {
  const m = sp.len[1] * F.ppm;
  spray(F, sp, sp.side, outline(F, 16, 3.2, m * 0.1), 0.3, 0.85, 0.94, 0.42, 0.0042 * F.ppm);
}

/**
 * A whole small branch: leafy side shoots that overlap near the stem and part towards their tips. The notches between
 * them are wide enough to survive in the small mips, so distant crowns keep a feathery edge instead of discs.
 */
function paintClump(F: Frame, sp: Species): void {
  const { c, ppm, r } = F, y0 = c.h / 2, m = sp.len[1] * ppm, n = sp.laterals, edge = 12 + m * 0.1, LOUD = 0.3;
  const box: Inside = (x, y) => x > 8 && x < c.w - edge && y > edge && y < c.h - edge;
  /** Egg-shaped outline: distance from (x, y) to it along direction d. */
  const reach = (x: number, y: number, d: number) => { let k = 0; for (; k < c.w; k += 6) { const X = x + Math.cos(d) * k, Y = y + Math.sin(d) * k, e = Math.abs((X - c.w * 0.5) / (c.w * 0.5 - edge)) ** 2.3 + Math.abs((Y - y0) / (c.h * 0.5 - edge)) ** 2.3; if (e > 1 && X > c.w * 0.3) break; if (Math.abs(Y - y0) > c.h * 0.5 - edge) break; } return k / ppm; };
  const near = (px: number, py: number, d: number, L: number, w: number): Inside => { // corridor around one shoot
    const cx = Math.cos(d), cy = Math.sin(d);
    return (x, y) => { const dx = x - px, dy = y - py, u = (dx * cx + dy * cy) / L, v = Math.abs(-dx * cy + dy * cx); return box(x, y) && u > -0.35 && u < 1.12 && v < w * (0.6 + 0.6 * Math.sin(Math.min(1, Math.max(0, u + 0.18)) * 2.8)); };
  };
  const limb = (x: number, y: number, d: number, L: number, z: number, w: number, k: number) => {
    const inside = near(x, y, d, L * ppm, w * ppm);
    const path = shoot(F, sp, x, y, d, L, z, 0.0036 * ppm, inside, 0.05, LOUD);
    for (let i = 0; i < k; i++) { const t = 0.12 + (0.7 * (i + r() * 0.5)) / k, p = path[Math.min(path.length - 1, Math.round(t * (path.length - 1)))]!, s = i % 2 ? 1 : -1; shoot(F, sp, p[0], p[1], d + s * (0.65 + 0.3 * r()), w * 1.25 * (0.8 + 0.4 * r()), Math.max(0, z - 0.06 - 0.2 * r()), 0.0022 * ppm, inside, 0, LOUD); }
  };
  const w = Math.max(0.085, sp.len[1] * 0.6), sub = sp.len[1] > 0.13 ? 3 : 6;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.35) / n, s = i % 2 ? 1 : -1, x = c.w * (0.06 + 0.6 * t), d = s * (1.02 - 0.56 * t + (r() - 0.5) * 0.24);
    limb(x, y0 + s * 3, d, Math.max(0.16, reach(x, y0, d) * (0.72 + 0.28 * r()) - sp.len[0] * 0.4), 0.1 + 0.62 * r(), w, sub);
  }
  limb(c.w * 0.32, y0, (r() - 0.5) * 0.12, reach(c.w * 0.32, y0, 0) - sp.len[0] * 0.3, 0.86, w, sub);
  F.items.push({ z: 0.45, draw: (q) => q.stroke([[0, y0, 0.0075 * ppm], [c.w * 0.3, y0 + 5, 0.006 * ppm], [c.w * 0.62, y0 - 4, 0.0038 * ppm]], sp.wood, 0.72, 0) });
  // the shaded middle, where all shoots overlap
  for (let i = 0, k = 0; k < sp.fill && i < sp.fill * 8; i++) {
    const x = c.w * (0.08 + 0.72 * r()), y = c.h * (0.5 + (r() - 0.5) * 0.52), a = Math.atan2(y - y0, x - c.w * 0.1) + (r() - 0.5) * 1.6;
    if (Math.hypot((x - c.w * 0.42) / (c.w * 0.3), (y - y0) / (c.h * 0.2)) > 1) continue;
    leaf(F, sp, x, y, a, 0.8 + r() * 0.25, r() * 0.3, LOUD); k++;
  }
}

// ---- conifers ---------------------------------------------------------------------------------------------------

function needles(F: Frame, list: Sprite[], to: RGB, x: number, y: number, ang: number, L: number, z: number, keep: number): void {
  const { r, col, ppm } = F, s = pick(list, r());
  const st: Stamp = { s, x, y, ang, len: L * ppm, z, roll: 0.8 + r() * 0.3, bend: (r() - 0.5) * 0.3, mirror: r() < 0.5, to: vary(to, col, 0.14), keep, gain: depth(z) * (0.88 + 0.24 * r()), fold: (r() - 0.5) * 0.8 };
  F.items.push({ z, draw: (c) => c.stamp(st, 0.34) });
}

const PINE = C(64, 84, 46), PINE2 = C(84, 104, 56), SPRUCE = C(66, 86, 54), SPRUCE2 = C(96, 114, 76);

function paintPine(F: Frame, clump: boolean): void {
  const { c, ppm, r } = F, cy = c.h / 2, wood = C(112, 84, 62), inside = outline(F, 14, 2.8);
  /** A brush of long needles at the end of a shoot. */
  const tuft = (x: number, y: number, a: number, z: number, n: number, L: number) => {
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) - 0.5 : 0, d = a + t * 2.0 + (r() - 0.5) * 0.35, l = L * (1 - Math.abs(t) * 0.45) * (0.9 + 0.2 * r());
      if (inside(x + Math.cos(d) * l * ppm * 0.92, y + Math.sin(d) * l * ppm * 0.92)) needles(F, pine, mixRGB(PINE, PINE2, r() ** 2), x, y, d, l, Math.min(1, z + (0.5 - Math.abs(t)) * 0.16 + (r() - 0.5) * 0.1), 0.72);
    }
  };
  const limb = (x0: number, y0: number, x1: number, y1: number, r0: number, z: number) => F.items.push({ z, draw: (q) => q.stroke([[x0, y0, r0 * ppm], [(x0 + x1) / 2 + (r() - 0.5) * 8, (y0 + y1) / 2 + (r() - 0.5) * 12, r0 * 0.8 * ppm], [x1, y1, r0 * 0.6 * ppm]], wood, depth(z) * 0.9) });
  if (!clump) {
    const tip: [number, number] = [c.w * 0.56, cy - 8];
    limb(0, cy, tip[0], tip[1], 0.007, 0.1);
    for (let i = 0; i < 5; i++) { // whorl of side shoots
      const s = i % 2 ? 1 : -1, x = c.w * (0.16 + i * 0.07), a = s * (0.55 + r() * 0.35), L = 0.1 + r() * 0.05, ex = x + Math.cos(a) * L * ppm, ey = cy + Math.sin(a) * L * ppm;
      limb(x, cy, ex, ey, 0.0045, 0.12);
      tuft(ex - Math.cos(a) * 0.08 * ppm, ey - Math.sin(a) * 0.08 * ppm, a * 0.75, 0.3 + r() * 0.25, 3, 0.29);
    }
    tuft(tip[0] - 0.12 * ppm, tip[1], 0, 0.8, 6, 0.36);
    tuft(c.w * 0.24, cy, 0, 0.6, 4, 0.3);
    return;
  }
  limb(0, cy, c.w * 0.72, cy - 10, 0.012, -1);
  const n = 26;
  for (let i = 0; i < n; i++) {
    const z = i / (n - 1), s = i % 2 ? 1 : -1, t = 0.06 + 0.66 * r(), x = c.w * t, a = s * (0.9 - 0.5 * t + (r() - 0.5) * 0.5), L = (0.12 + 0.3 * r()) * (1.05 - 0.6 * t), ex = x + Math.cos(a) * L * ppm, ey = cy + Math.sin(a) * L * ppm;
    limb(x, cy, ex, ey, 0.0055, z * 0.8 - 0.05);
    tuft(ex - Math.cos(a) * 0.08 * ppm, ey - Math.sin(a) * 0.08 * ppm, a * 0.8 + (r() - 0.5) * 0.4, 0.1 + z * 0.8, 4, 0.32);
  }
  tuft(c.w * 0.62, cy - 8, 0, 0.95, 6, 0.36);
}

function paintSpruce(F: Frame, clump: boolean): void {
  const { c, ppm, r } = F, cy = c.h / 2, wood = C(104, 80, 58), W = c.w / ppm, inside = outline(F, 12, 3);
  const twig = (x: number, y: number, a: number, len: number, z: number, L: number) => {
    const n = Math.max(3, Math.round(len / 0.056)), dx = Math.cos(a) * len * ppm, dy = Math.sin(a) * len * ppm;
    const put = (px: number, py: number, d: number, l: number, zz: number) => { if (inside(px + Math.cos(d) * l * ppm * 0.95, py + Math.sin(d) * l * ppm * 0.95)) needles(F, fir, col2(F), px, py, d, l, Math.min(1, Math.max(0, zz)), 0.55); };
    let end = 0;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.3) / n, px = x + dx * t, py = y + dy * t, sc = (1 - 0.42 * t) * (0.85 + 0.3 * r());
      if (px > c.w * 0.1 && !inside(px, py)) break;
      end = t;
      for (const s of [-1, 1]) put(px, py, a + s * (0.85 - 0.3 * t + (r() - 0.5) * 0.2), L * sc, z + (r() - 0.5) * 0.14);
    }
    put(x + dx * (end - 0.03), y + dy * (end - 0.03), a, L * 0.8, z + 0.05);
    F.items.push({ z: z - 0.06, draw: (q) => q.stroke([[x, y, 0.0042 * ppm], [x + dx * end, y + dy * end, 0.002 * ppm]], wood, depth(z)) });
  };
  if (!clump) {
    for (const s of [-1, 1]) { twig(c.w * 0.1, cy, s * 0.72, W * 0.42, 0.3, 0.15); twig(c.w * 0.3, cy, s * 0.6, W * 0.36, 0.42, 0.14); twig(c.w * 0.5, cy, s * 0.5, W * 0.26, 0.5, 0.13); }
    twig(0, cy, 0, W * 0.86, 0.85, 0.165);
    return;
  }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) twig(c.w * (0.02 + i * 0.125), cy + s * 4, s * (0.86 - 0.07 * i + (r() - 0.5) * 0.16), W * (0.48 - 0.048 * i) * (0.9 + 0.2 * r()), 0.12 + 0.12 * r() + i * 0.05, 0.19);
  for (const s of [-1, 1]) twig(c.w * 0.08, cy, s * 0.36, W * 0.7, 0.55, 0.18);
  twig(0, cy, 0, W * 0.88, 0.88, 0.19);
}
const col2 = (F: Frame): RGB => mixRGB(SPRUCE, SPRUCE2, F.col() ** 1.5);

// ---- bottom row ---------------------------------------------------------------------------------------------------

/** Bare winter shoot growing from the middle of the bottom edge. */
function paintBare(F: Frame, kind: 'opposite' | 'alternate' | 'fine'): void {
  const { c, ppm, r } = F, dark = kind === 'fine' ? C(92, 64, 54) : kind === 'opposite' ? C(108, 92, 78) : C(98, 86, 74);
  const K = { opposite: { gap: 0.085, ang: 0.72, ratio: 0.5, zig: 0 }, alternate: { gap: 0.052, ang: 0.8, ratio: 0.52, zig: 0.17 }, fine: { gap: 0.046, ang: 0.46, ratio: 0.6, zig: 0.06 } }[kind];
  const cx = c.w / 2, wide = (y: number) => (c.w / 2 - 16) * Math.min(1, 0.25 + 1.5 * (1 - y / c.h)) * Math.min(1, 0.35 + (y / c.h) * 2.2);
  const grow = (x: number, y: number, a: number, len: number, rad: number, lvl: number) => {
    const n = Math.max(2, Math.round(len / (K.gap * (1 - 0.18 * lvl)))), step = (len * ppm) / n, path: [number, number, number][] = [[x, y, rad]], curl = (r() - 0.5) * 0.4;
    let side = r() < 0.5 ? 1 : -1;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      a += curl / n + (r() - 0.5) * 0.16 + (i % 2 ? 1 : -1) * K.zig - (a + Math.PI / 2) * (kind === 'fine' ? 0.02 : 0.07);
      const nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step;
      if (Math.abs(nx - cx) > wide(ny) || ny < 12) break;
      x = nx; y = ny;
      const R = Math.max(1.25, rad * (1 - 0.7 * t));
      path.push([x, y, R]);
      if (lvl >= 3 || t > 0.96 || (lvl === 0 && t < 0.1)) continue;
      const l = len * K.ratio * (1 - 0.5 * t) * (0.7 + 0.6 * r());
      if (l < 0.022) continue;
      for (const s of kind === 'opposite' ? [-1, 1] : [side]) if (r() < 0.9) grow(x, y, a + s * K.ang + (r() - 0.5) * 0.3, l, Math.max(1.25, R * 0.68), lvl + 1);
      side = -side;
    }
    if (path.length > 1) F.items.push({ z: 1 - lvl * 0.2, draw: (q) => q.stroke(path, dark, 0.74 + 0.1 * lvl, 0.15) });
    if (path.length > 1 && kind !== 'fine') F.items.push({ z: 1, draw: (q) => q.stroke([[x, y, 1.9], [x + Math.cos(a) * 4, y + Math.sin(a) * 4, 1.3]], C(122, 82, 62), 0.8, 0) });
  };
  grow(cx, c.h, -Math.PI / 2, 0.95 * (c.h / ppm), 0.0052 * ppm, 0);
}

function paintBark(c: Canvas): void {
  const { w, h } = c;
  // seams between peeled sheets
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h, big = noise(u * 4, v * 7, 4, 1), fine = noise(u * 32, v * 180, 32, 2), mid = noise(u * 8, v * 46, 8, 3);
    let col = mixRGB(C(206, 200, 190), C(232, 228, 220), big);
    col = mixRGB(col, C(196, 172, 150), Math.max(0, noise(u * 3, v * 9, 3, 4) - 0.62) * 1.7); // pinkish inner bark
    let k = 0.9 + 0.14 * fine - 0.1 * Math.max(0, mid - 0.55);
    k *= 1 - 0.1 * noise(u * 64, v * 90, 64, 9);
    const i = (y * w + x) * 4;
    for (let q = 0; q < 3; q++) c.d[i + q] = col[q]! * k;
    c.d[i + 3] = 1;
  }
  const r = rng(77);
  const dash = (cx: number, cy: number, L: number, T: number, dark: number) => {
    for (let y = Math.max(0, cy - T * 2 | 0); y < Math.min(h, cy + T * 2); y++) for (let dx = -L; dx <= L; dx++) {
      const x = ((((cx + dx) | 0) % w) + w) % w, e = 1 - (dx / L) ** 2, t = T * e * (0.65 + 0.7 * noise((cx + dx) * 0.12, cy * 0.3, 0, 5)), a = Math.min(1, Math.max(0, t - Math.abs(y - cy - 2 * Math.sin(dx * 0.05)) + 0.5)) * dark, i = (y * w + x) * 4;
      const ink = C(52, 44, 40);
      for (let q = 0; q < 3; q++) c.d[i + q] = c.d[i + q]! * (1 - a) + ink[q]! * a;
    }
  };
  for (let i = 0; i < 95; i++) dash(r() * w, r() * h, 8 + 34 * r() ** 2, 0.9 + 1.5 * r(), 0.55 + 0.4 * r());
  for (let i = 0; i < 9; i++) dash(r() * w, r() * h, 40 + 50 * r(), 1.6 + 2.4 * r(), 0.8);
  // branch scars: dark chevrons
  for (const [sx, sy, sz] of [[0.3, 0.32, 1], [0.78, 0.7, 0.75]] as const) {
    const cx = sx * w, cy = sy * h;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let dx = x - cx; if (dx > w / 2) dx -= w; if (dx < -w / 2) dx += w;
      const ax = Math.abs(dx) / (74 * sz), dy = (y - cy - ax * ax * 46 * sz) / (30 * sz), n = noise(x * 0.09, y * 0.12, 0, 6) - 0.5, e = Math.hypot(ax, dy) + n * 0.55, a = Math.min(1, Math.max(0, (1 - e) * 5)), i = (y * w + x) * 4, ink = mixRGB(C(40, 34, 32), C(92, 82, 74), noise(x * 0.2, y * 0.35, 0, 8));
      if (a > 0) for (let q = 0; q < 3; q++) c.d[i + q] = c.d[i + q]! * (1 - a * 0.94) + ink[q]! * a * 0.94;
    }
  }
}

function paintBush(F: Frame, list: Sprite[], L: [number, number], n: number, tone: (r: Rnd) => RGB, keep: number, spread = 0.5): void {
  const { c, ppm, r, col } = F, W = c.w, H = c.h, bump = r() * 9;
  const top = (x: number) => H * (0.13 + 0.07 * Math.sin(x * 0.018 + bump) + 0.05 * Math.sin(x * 0.041 + bump * 2) + 0.16 * Math.abs(x / W - 0.5) ** 1.6);
  for (let i = 0; i < n; i++) {
    const z = i / n, x = W * (0.17 + 0.66 * r()), len = (L[0] + (L[1] - L[0]) * r()) * ppm, y0 = top(x) + len * 0.75, y = y0 + (H - y0 + len * 0.25) * (z * 0.75 + 0.25 * r()) ** 0.9;
    const a = -Math.PI / 2 + (r() - 0.5) * 2 * spread + (x / W - 0.5) * 0.9, shade = depth(0.2 + 0.8 * r()) * (1.06 - 0.3 * (y / H)), s = pick(list, r());
    const st: Stamp = { s, x, y, ang: a, len, z, roll: 0.75 + r() * 0.35, bend: (r() - 0.5) * 0.3, mirror: r() < 0.5, to: vary(tone(col), col, 0.14), keep, gain: shade, fold: r() - 0.5 };
    F.items.push({ z, draw: (q) => q.stamp(st, 0.36) });
  }
}

function paintGrass(F: Frame): void {
  const { c, ppm, r, col } = F;
  for (let i = 0; i < 150; i++) {
    const z = r(), x0 = c.w * (0.5 + (r() - 0.5) * 0.3), lean = (r() - 0.5) * 2, L = (0.42 + 0.33 * r()) * ppm * (1 - 0.25 * Math.abs(lean)), path: [number, number, number][] = [];
    for (let k = 0; k <= 9; k++) { const t = k / 9; path.push([x0 + lean * L * (0.16 * t + 0.5 * t * t), c.h + 2 - L * (t - 0.3 * Math.abs(lean) * t * t * t), 0.0034 * ppm * (1 - 0.8 * t)]); }
    if (path.some((p) => p[0] < 10 || p[0] > c.w - 10 || p[1] < 10)) continue;
    const tone = mixRGB(C(104, 116, 58), C(176, 152, 92), col() ** (F.season === 'summer' ? 1.8 : 0.6));
    F.items.push({ z, draw: (q) => q.stroke(path, tone, depth(z), 0.2) });
  }
}

function paintTrailing(F: Frame): void {
  const { c, ppm, r, col } = F, list = set('LeafSet029', [0, 1, 3, 4, 5, 6]);
  for (let v = 0; v < 9; v++) {
    let x = c.w * (0.16 + (0.68 * v) / 8), y = -4, a = Math.PI / 2; const L = (0.26 + 0.28 * r()) * ppm, z0 = r(), n = Math.round(L / 26), path: [number, number, number][] = [[x, y, 2.4]];
    for (let i = 0; i < n; i++) {
      a += (r() - 0.5) * 0.35 - (a - Math.PI / 2) * 0.25; x += Math.cos(a) * 26; y += Math.sin(a) * 26; path.push([x, y, 2]);
      if (x < 24 || x > c.w - 24 || y > c.h - 40) break;
      for (const s of [-1, 1]) {
        const z = Math.min(1, Math.max(0, z0 + (r() - 0.5) * 0.3)), st: Stamp = { s: pick(list, r()), x, y, ang: a + s * (0.9 + r() * 0.5), len: (0.042 + 0.02 * r()) * ppm * (1 - 0.35 * (i / n)), z, roll: 0.8 + r() * 0.25, to: vary(mixRGB(C(96, 128, 44), C(66, 96, 44), col()), col, 0.14), keep: 0.7, gain: depth(z), fold: r() - 0.5 };
        F.items.push({ z, draw: (q) => q.stamp(st, 0.36) });
      }
    }
    F.items.push({ z: z0 - 0.02, draw: (q) => q.stroke(path, C(92, 104, 54), depth(z0), 0.2) });
  }
}

// ---- assembly -------------------------------------------------------------------------------------------------------

function paintCell(name: CellName, season: Season): Canvas {
  const cell = CELLS[name], c = new Canvas(cell.w * SS, cell.h * SS);
  let seed = 7; for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
  const F: Frame = { c, ppm: c.w / cell.metres, items: [], r: rng(seed), col: rng(seed ^ (season === 'summer' ? 0x51ab : 0x77f3)), season };
  const [sp, v] = name.split('_') as [string, string];
  let sides = {};
  if (name === 'birch_bark') { paintBark(c); return c.half(); }
  if (SPECIES[sp]) (v === 'a' ? paintClump : paintShoot)(F, SPECIES[sp]!);
  else if (sp === 'pine') paintPine(F, v === 'a');
  else if (sp === 'spruce') paintSpruce(F, v === 'a');
  else if (sp === 'twig') { paintBare(F, v as 'fine'); sides = { b: false }; }
  else if (name === 'boxwood') { paintBush(F, S.LeafSet002!, [0.1, 0.15], 170, (q) => mixRGB(C(62, 92, 40), C(104, 132, 58), q() ** 1.5), 0.8); sides = { b: false }; }
  else if (name === 'accent') { paintBush(F, S.LeafSet025!, [0.07, 0.11], 120, (q) => (q() < 0.75 ? mixRGB(C(96, 34, 46), C(138, 52, 60), q()) : C(128, 140, 60)), 0.6, 0.9); sides = { b: false }; }
  else if (name === 'grass') { paintGrass(F); sides = { b: false }; }
  else if (name === 'trailing') { paintTrailing(F); sides = { t: false }; }
  F.items.map((it, i) => ({ it, i })).sort((a, b) => a.it.z - b.it.z || a.i - b.i).forEach(({ it }) => it.draw(c));
  c.frame(14, name.endsWith('_a') || name.endsWith('_b') ? { l: false } : sides);
  // keep the stem that touches the left edge, but close the outermost texel column
  for (let y = 0; y < c.h; y++) for (let x = 0; x < (Object.keys(sides).length ? 0 : 3); x++) for (let q = 0; q < 4; q++) c.d[(y * c.w + x) * 4 + q] = 0;
  return c.half();
}

const only = f.only?.split(',');
for (const season of ['summer', 'autumn'] as Season[]) {
  if (f.season && f.season !== season) continue;
  const page = new Uint8Array(ATLAS_SIZE * ATLAS_SIZE * 4), report: string[] = [];
  for (const [name, cell] of Object.entries(CELLS) as [CellName, (typeof CELLS)[CellName]][]) {
    if (only && !only.includes(name)) continue;
    const c = paintCell(name, season), b = c.toBytes();
    report.push(`${name} ${(c.coverage() * 100).toFixed(0)}%`);
    for (let y = 0; y < cell.h; y++) page.set(b.subarray(y * cell.w * 4, (y + 1) * cell.w * 4), ((cell.y + y) * ATLAS_SIZE + cell.x) * 4);
  }
  // the 8 spare rows repeat the last painted one
  for (let y = 2040; y < ATLAS_SIZE; y++) for (let x = 0; x < ATLAS_SIZE; x++) { const s = (2039 * ATLAS_SIZE + x) * 4, d = (y * ATLAS_SIZE + x) * 4; for (let q = 0; q < 3; q++) page[d + q] = page[s + q]!; page[d + 3] = 0; }
  const img = sharp(page, { raw: { width: ATLAS_SIZE, height: ATLAS_SIZE, channels: 4 } });
  if (!only) {
    const file = join(outDir, season === 'summer' ? 'leaves.webp' : 'leaves_autumn.webp');
    const info = await img.clone().webp({ quality: 88, alphaQuality: 100, exact: true, effort: 5, smartSubsample: true }).toFile(file);
    console.log(season, file, `${(info.size / 1e6).toFixed(2)} MB`);
  }
  console.log(season, 'coverage:', report.join(', '));
  if (f.sheet) {
    const bg = Buffer.alloc(ATLAS_SIZE * ATLAS_SIZE * 3);
    for (let i = 0; i < ATLAS_SIZE * ATLAS_SIZE; i++) { const a = page[i * 4 + 3]! / 255, k = ((i % 64 < 32) !== ((i >> 11) % 64 < 32)) ? 214 : 226; for (let q = 0; q < 3; q++) bg[i * 3 + q] = page[i * 4 + q]! * a + k * (1 - a); }
    await sharp(bg, { raw: { width: ATLAS_SIZE, height: ATLAS_SIZE, channels: 3 } }).png().toFile(f.sheet.replace(/\.png$/, `_${season}.png`));
  }
}
