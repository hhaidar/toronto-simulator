/**
 * What theatres have in common: big brick boxes with few windows, glass doors that leave the foyer in view, show cases with bills of our
 * own, and marquees with their rows of bulbs. Used by the opera house, the King Street theatres and the cinemas.
 */
import { rng, type Geo, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { beam, Face, lerp, rect, reveal, sheet, slab, sweep, TAU, text } from './kit.ts';
import { hall, type HallName } from './halls.ts';
import { GL, litGlass } from './mats.ts';

export const STEEL = defineMaterial('lm.play.steel', { color: [0.72, 0.73, 0.74], rough: 0.28, metal: 1 }), DARK = defineMaterial('lm.play.dark', { color: [0.17, 0.17, 0.175], rough: 0.45, metal: 0.5 }), ROOF = defineMaterial('lm.play.roof', { color: [0.5, 0.49, 0.46], rough: 0.95, tex: 'roof_gravel' });
export const BULB = defineMaterial('lm.play.bulb', { color: [1, 0.93, 0.78], rough: 0.4, emissive: [1, 0.76, 0.44], emit: 13, channel: Emit.Night, noSnow: true }), GLOW = defineMaterial('lm.play.glow', { color: [0.93, 0.9, 0.82], rough: 0.5, emissive: [1, 0.86, 0.66], emit: 3.4, channel: Emit.Night, noSnow: true });
/** Lit letters: gilt on dark boards, red tubes. */
export const GILT = defineMaterial('lm.play.gilt', { color: [0.9, 0.66, 0.27], rough: 0.35, metal: 0.4, emissive: [1, 0.72, 0.3], emit: 3.2, channel: Emit.Night, noSnow: true }), NEON = defineMaterial('lm.play.neon', { color: [0.78, 0.07, 0.06], rough: 0.4, emissive: [1, 0.07, 0.04], emit: 5, channel: Emit.Night, noSnow: true }), OPAL = defineMaterial('lm.play.opal', { color: [0.93, 0.92, 0.88], rough: 0.35, emissive: [1, 0.95, 0.86], emit: 1.7, channel: Emit.Night, noSnow: true });
/** Printed cloth and paper, lit from the front after dark. */
const print = (n: string, color: V3) => defineMaterial(`lm.play.print.${n}`, { color, rough: 0.7, emissive: color, emit: 0.55, channel: Emit.Night });
export const INKS = { red: print('red', [0.62, 0.05, 0.065]), ink: print('ink', [0.05, 0.05, 0.075]), plum: print('plum', [0.27, 0.09, 0.22]), sea: print('sea', [0.06, 0.24, 0.33]), ochre: print('ochre', [0.8, 0.52, 0.14]), paper: print('paper', [0.88, 0.85, 0.78]) };
export type Ink = keyof typeof INKS;

/** Window strips by edge of the ring: [u0, v0, u1, v1]. */
export type Strip = [number, number, number, number];
/** Row of n openings, w wide, h high, evenly along a wall between a and b. */
export const row = (n: number, w: number, v: number, h: number, a: number, b: number): Strip[] => Array.from({ length: n }, (_, i): Strip => { const c = lerp(a, b, (i + 0.5) / n); return [c - w / 2, v, c + w / 2, v + h]; });

/** Box of masonry on a ring (local coordinates): walls with strips of windows cut in, thin shadow lines every `line` metres, coping, roof. */
export function block(g: Geo, hi: boolean, ring: number[], y0: number, y1: number, m: { wall: number; seam: number; line?: number; cope?: number }, o: { open?: Record<number, Strip[]>; skip?: number[]; seed?: number; roof?: boolean; /** brick piers about this far apart, a corbelled band over them */ piers?: number } = {}): void {
  const { open = {}, skip = [], seed = 1, roof = true, piers = 0 } = o, { wall, seam, line = 1.2, cope = DARK } = m, rnd = rng(seed);
  Face.ring(ring).forEach((f, i) => {
    if (skip.includes(i)) return; const hs = open[i] ?? []; g.use(wall); sheet(g, f, rect(0, y0, f.len, y1), hi ? hs.map(([a, b, c, d]) => rect(a, b, c, d)) : []);
    for (const [a, b, c, d] of hs) {
      if (!hi) { g.use(GL.dim); sheet(g, f, rect(a, b, c, d), [], 0.04); continue; } g.use(wall); reveal(g, f, rect(a, b, c, d), 0, -0.22); const n = Math.max(1, Math.round((c - a) / 1.45));
      for (let k = 0; k < n; k++) { const p = lerp(a, c, k / n), q = lerp(a, c, (k + 1) / n); g.use(litGlass(rnd())); sheet(g, f, rect(p, b, q, d), [], -0.22); g.use(DARK); if (k) slab(g, f, p - 0.03, b, p + 0.03, d, -0.22, -0.16, 'tb'); } g.use(DARK); for (const v of [b, d - 0.05]) slab(g, f, a, v, c, v + 0.05, -0.22, -0.15, 'lr'); slab(g, f, a - 0.04, b - 0.07, c + 0.04, b, -0.05, 0.06, 'lr');
    }
    if (hi && piers && f.len > 2) {
      const n = Math.max(1, Math.round(f.len / piers)); g.use(wall); slab(g, f, 0, y1 - 1, f.len, y1 - 0.12, 0, 0.13, 'lrt'); slab(g, f, 0, y1 - 1.16, f.len, y1 - 1, 0, 0.065, 'lrt');
      for (let k = 0; k <= n; k++) { const a = Math.min(Math.max(lerp(0, f.len, k / n) - 0.32, 0), f.len - 0.64); if (!hs.some((q) => q[0] < a + 0.7 && q[2] > a - 0.06)) slab(g, f, a, y0, a + 0.64, y1 - 1, 0, 0.13, 'tb'); }
    }
    if (!hi || f.len < 3 || !line) return; g.use(seam); const strip = (u: number, w: number, v: number) => { if (w - u > 0.05) g.quad(f.p(u, v, 0.006), f.p(w, v, 0.006), f.p(w, v + 0.035, 0.006), f.p(u, v + 0.035, 0.006)); };
    for (let v = Math.max(line, y0 + line); v < y1 - 0.4; v += line) { let u = 0; for (const [a, , c] of hs.filter((q) => v > q[1] - 0.12 && v < q[3] + 0.05).sort((p, q) => p[0] - q[0])) { strip(u, a, v); u = c; } strip(u, f.len, v); }
  });
  g.use(cope); sweep(g, ring, true, [[0.006, y1 - 0.12], [0.05, y1 - 0.12], [0.05, y1 + 0.04], [-0.32, y1 + 0.04], [-0.32, y1 - 0.62]]); if (roof) { g.use(ROOF); g.cap(ring, y1 - 0.6); }
}

/** Pane that shows a hall: uv in metres from its left foot, heights from the floor of the hall. */
export const pane = (g: Geo, f: Face, h: HallName, u0: number, v0: number, u1: number, v1: number, floor = 0.15): void => { g.use(hall(h)); g.quad(f.p(u0, v0), f.p(u1, v0), f.p(u1, v1), f.p(u0, v1), [[u0, v0 - floor], [u1, v0 - floor], [u1, v1 - floor], [u0, v1 - floor]]); };
/** Frames of n glass doors in front of a pane, so that one still looks through them. */
export function leaves(g: Geo, f: Face, u0: number, n: number, o: { w?: number; h?: number; mat?: number; foot?: number; d?: number } = {}): void {
  const { w = 1.02, h = 2.55, mat = STEEL, foot = 0.17, d = 0 } = o; g.use(mat); slab(g, f, u0 - 0.06, h, u0 + n * w + 0.06, h + 0.12, d, d + 0.09, '');
  for (let i = 0; i < n; i++) { const a = u0 + i * w + 0.02, b = a + w - 0.04, p = i % 2 ? a + 0.13 : b - 0.13; slab(g, f, a, foot, a + 0.06, h, d + 0.01, d + 0.06, 'tb'); slab(g, f, b - 0.06, foot, b, h, d + 0.01, d + 0.06, 'tb'); slab(g, f, a, foot, b, foot + 0.25, d + 0.01, d + 0.055, 'lrb'); slab(g, f, a, h - 0.07, b, h, d + 0.01, d + 0.055, 'lrt'); slab(g, f, p - 0.015, 0.9, p + 0.015, 1.75, d + 0.09, d + 0.12, ''); }
}

/** Moon of our own: the mark on bills and banners. */
function mark(g: Geo, f: Face, c: number, y: number, r: number, moon: number, field: number, d: number, n = 18): void {
  const disc = (x: number, z: number, q: number, e: number) => sheet(g, f, Array.from({ length: n }, (_, i): V2 => [x + Math.cos((i / n) * TAU) * q, z + Math.sin((i / n) * TAU) * q]), [], e); g.use(moon); disc(c, y, r, d); g.use(field); disc(c + r * 0.34, y + r * 0.1, r * 0.72, d + 0.008);
}
/** Banner on a wall: a field, the moon, words one above the other. */
export function banner(g: Geo, f: Face, u: number, v: number, w: number, h: number, field: Ink, moon: Ink, word: Ink, lines: string[], size: number, foot = ''): void {
  g.use(DARK); for (const q of [v + h, v - 0.07]) slab(g, f, u - 0.05, q, u + w + 0.05, q + 0.07, 0, 0.16, ''); g.use(INKS[field]); sheet(g, f, rect(u, v, u + w, v + h), [], 0.12); const r = w * 0.36, y = v + h - r - w * 0.14; mark(g, f, u + w / 2, y, r, INKS[moon], INKS[field], 0.13);
  lines.forEach((t, i) => text(g, f, t, u + w / 2, y - r - size * 1.6 - i * size * 1.45, size, { center: true, face: INKS[word], d: 0.142, weight: 0.14, sx: 0.86 })); if (foot) text(g, f, foot, u + w / 2, v + 0.3, 0.2, { center: true, face: INKS[word], d: 0.142, weight: 0.13 });
}
/** Bill in a lit case, 1.5 × 2.2 m unless said otherwise. */
export function bill(g: Geo, f: Face, u: number, v: number, field: Ink, moon: Ink, lines: string[], w = 1.5, h = 2.2, frame = DARK): void {
  g.use(frame); slab(g, f, u - 0.08, v - 0.08, u + w + 0.08, v + h + 0.08, 0, 0.1, ''); g.use(INKS[field]); sheet(g, f, rect(u, v, u + w, v + h), [], 0.106); const r = w * 0.3, c = u + w / 2, ink: Ink = field === 'paper' ? 'ink' : 'paper'; mark(g, f, c, v + h * 0.69, r, INKS[moon], INKS[field], 0.112, 14);
  lines.forEach((q, i) => text(g, f, q, c, v + h * 0.28 - i * w * 0.18, w * 0.127, { center: true, face: INKS[ink], d: 0.124, weight: 0.15, sx: q.length > 8 ? 0.62 : 0.8 }));
}

/** Marquee over the pavement: a flat box with lit soffit, bulbs along its rim and rods up to the wall. `y` = its underside. */
export function marquee(g: Geo, hi: boolean, f: Face, u0: number, u1: number, y: number, h: number, proj: number, o: { box: number; rods?: number[]; anchor?: number; bulbs?: number; d0?: number }): void {
  const { box, rods = [], anchor = 3.2, bulbs = 0.32, d0 = 0 } = o; g.use(box); slab(g, f, u0, y, u1, y + h, d0, proj, 'b'); g.use(GLOW); g.quad(f.p(u0 + 0.1, y + 0.03, d0), f.p(u1 - 0.1, y + 0.03, d0), f.p(u1 - 0.1, y + 0.03, proj - 0.1), f.p(u0 + 0.1, y + 0.03, proj - 0.1)); g.use(box);
  const rim = (a: V3, b: V3): void => { beam(g, a, b, 0.1, 0.1, [0, 1, 0]); }; rim(f.p(u0 + 0.05, y + 0.02, d0), f.p(u0 + 0.05, y + 0.02, proj)); rim(f.p(u1 - 0.05, y + 0.02, d0), f.p(u1 - 0.05, y + 0.02, proj)); rim(f.p(u0, y + 0.02, proj - 0.05), f.p(u1, y + 0.02, proj - 0.05)); if (!hi) return;
  // ribs across the soffit, bulbs round the rim
  const n = Math.max(2, Math.round((u1 - u0) / 1.5)); for (let i = 1; i < n; i++) { const u = lerp(u0, u1, i / n); g.quad(f.p(u - 0.035, y + 0.022, d0), f.p(u + 0.035, y + 0.022, d0), f.p(u + 0.035, y + 0.022, proj - 0.1), f.p(u - 0.035, y + 0.022, proj - 0.1)); }
  g.use(BULB); const dots = (a: V3, b: V3, s: V3): void => { const l = Math.hypot(b[0] - a[0], b[2] - a[2]), k = Math.round(l / bulbs), t: V3 = [(b[0] - a[0]) / l, 0, (b[2] - a[2]) / l], q = 0.035; for (let i = 0; i < k; i++) { const e = (i + 0.5) / k, c: V3 = [lerp(a[0], b[0], e) + s[0] * 0.012, a[1], lerp(a[2], b[2], e) + s[2] * 0.012]; g.quad([c[0] - t[0] * q, c[1] - q, c[2] - t[2] * q], [c[0] + t[0] * q, c[1] - q, c[2] + t[2] * q], [c[0] + t[0] * q, c[1] + q, c[2] + t[2] * q], [c[0] - t[0] * q, c[1] + q, c[2] - t[2] * q]); } };
  const out = f.n, right: V3 = [f.ux, 0, f.uz], left: V3 = [-f.ux, 0, -f.uz]; for (const v of [y + 0.09, y + h - 0.09]) { dots(f.p(u0, v, proj), f.p(u1, v, proj), out); dots(f.p(u1, v, proj), f.p(u1, v, d0), right); dots(f.p(u0, v, d0), f.p(u0, v, proj), left); }
  g.use(DARK); for (const u of rods) { beam(g, f.p(u, y + h, proj - 0.35), f.p(u, y + h + anchor, 0.05), 0.05, 0.05, [0, 1, 0], false); slab(g, f, u - 0.1, y + h + anchor - 0.18, u + 0.1, y + h + anchor + 0.12, 0, 0.09, ''); }
}
/** Sign box with lit opal panes on three sides, standing on a marquee between d0 and d1; the caller letters its front. */
export function lightbox(g: Geo, f: Face, u0: number, u1: number, v0: number, v1: number, d0: number, d1: number, panes: number): void {
  g.use(DARK); slab(g, f, u0, v0, u1, v1, d0, d1, 'b'); g.quad(f.p(u1, v0, d0), f.p(u0, v0, d0), f.p(u0, v1, d0), f.p(u1, v1, d0)); g.use(OPAL); for (let i = 0; i < panes; i++) sheet(g, f, rect(lerp(u0, u1, i / panes) + 0.07, v0 + 0.09, lerp(u0, u1, (i + 1) / panes) - 0.07, v1 - 0.09), [], d1 + 0.008);
  for (const s of [0, 1]) { const a = f.p(s ? u1 : u0, 0, s ? d1 : d0), b = f.p(s ? u1 : u0, 0, s ? d0 : d1), q = Face.from(a[0], a[2], b[0], b[2], 0); sheet(g, q, rect(0.09, v0 + 0.09, q.len - 0.09, v1 - 0.09), [], 0.008); }
}
