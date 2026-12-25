/**
 * Where Toronto throws its litter, after the City's list of July 2026 and photographs of each kind: the wide steel bin of 2024 with three mouths, the grey
 * one of 2015 before it with a round hole and two bulging ones, the older one of plastic with a turtle's back, flaps and a pedal, and in the parks two of
 * the largest carts under hoods beside a post with a sign. Which one a `bin` of streets.json is, src/shared/bin-looks.ts tells. The mouths of the first two
 * lie where those of the bin before them lay: 1.012 m up, 0.27 m before the middle.
 */
import { m4, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { arrows, cup, drinks, papers, sack, tidy, word } from './bin-signs.ts';
import { BLACK, BLUE, HUGE, LETTERS, ring, shell, wheeled } from './carts.ts';
import type { Kit, PropSpec } from './kit.ts';
import { P } from './mats.ts';

const TAU = Math.PI * 2;
const coat = (name: string, color: V3, tint = true): number => defineMaterial(`bin.${name}`, { color, rough: 0.64, ...(tint ? { tint } : {}) });
const JET = coat('black', [0.135, 0.135, 0.143]), BELT = coat('belt', [0.3, 0.3, 0.322]), GREY = coat('grey', [0.5, 0.55, 0.585]), SLATE = coat('slate', [0.205, 0.225, 0.265]), SAGE = coat('sage', [0.45, 0.565, 0.51]);
const HOLLOW = defineMaterial('bin.inside', { color: [0.04, 0.04, 0.045], rough: 0.95, noSnow: true }), HULL = coat('hull', [0.6, 0.615, 0.625]), BACK = coat('turtle', [0.6, 0.745, 0.67]), BAND = coat('band', [0.195, 0.205, 0.225], false), FLAP = coat('flap', [0.035, 0.4, 0.68], false), PITCH = coat('pitch', [0.055, 0.055, 0.06], false);
const TEAL = coat('sign.teal', [0.02, 0.58, 0.7], false), ASH = coat('sign.grey', [0.43, 0.44, 0.5], false), NO = coat('sign.red', [0.72, 0.07, 0.08], false);

/** One little round bump: six triangles that shade like a dome. `t`, `s` lie in the plate, `n` stands on it. */
function stud(k: Kit, c: V3, t: V3, s: V3, n: V3, r = 0.0078, h = 0.0044): void {
  const g = k.g, top = g.v(v3.add(c, v3.scale(n, h)), n); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, d = v3.add(v3.scale(t, Math.cos(a)), v3.scale(s, Math.sin(a))); g.v(v3.add(c, v3.scale(d, r)), v3.norm(v3.add(v3.scale(d, 0.75), v3.scale(n, 0.66)))); }
  for (let i = 0; i < 6; i++) g.tri(top, top + 1 + i, top + 1 + ((i + 1) % 6));
}
/** A blow the plate has taken: where, how wide, how deep. */
type Dent = readonly [x: number, y: number, r: number, deep: number];
/** A pressed plate in a drawing plane, its edges rolled back by r, with rows of studs if asked for. */
function plate(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, r = 0.006, studs?: readonly [number, number], dents: readonly Dent[] = []): void {
  if (!k.near) { k.rect(x0, y0, x1 - x0, y1 - y0, z); return; }
  const many = dents.length ? 9 : 0, cut = (a: number, b: number): number[] => [a, a + r * 0.3, a + r, ...Array.from({ length: many }, (_, i) => a + r + ((b - a - 2 * r) * (i + 1)) / (many + 1)), b - r, b - r * 0.3, b], roll = (d: number): number => (d >= r ? 0 : r - Math.sqrt(Math.max(0, r * r - (r - d) ** 2)));
  const at = (x: number, y: number): number => z - Math.max(roll(Math.min(x - x0, x1 - x)), roll(Math.min(y - y0, y1 - y))) - dents.reduce((s, [a, b, q, h]) => s + h * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / (q * q)), 0);
  k.g.loft(cut(y0, y1).map((y) => cut(x0, x1).map((x): V3 => [x, y, at(x, y)]))); if (!studs) return;
  const [n, m] = studs, a = 0.058, b = 0.044; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = x0 + a + ((x1 - x0 - 2 * a) * i) / (n - 1), y = y0 + b + ((y1 - y0 - 2 * b) * j) / (m - 1); stud(k, [x, y, at(x, y) - 0.0004], [1, 0, 0], [0, 1, 0], [0, 0, 1]); }
}
/** Walls of a hole through a plate, seen from in front: `p` runs counter-clockwise, from z back to z − d. */
function sill(k: Kit, p: V2[], z: number, d: number): void { p.forEach((a, i) => { const b = p[(i + 1) % p.length]!; k.g.quad([a[0], a[1], z - d], [a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z - d]); }); }
/** A slot with a round bulge in its middle, as wide mouths for bottles and newspapers have. */
function lens(w: number, h: number, r: number, n: number): V2[] {
  const a = Math.asin(h / 2 / r), o = Array.from({ length: n + 1 }, (_, i): V2 => { const t = a + ((Math.PI - 2 * a) * i) / n; return [Math.cos(t) * r, Math.sin(t) * r]; }); return [[w / 2, -h / 2], [w / 2, h / 2], ...o, [-w / 2, h / 2], [-w / 2, -h / 2], ...o.map(([x, y]): V2 => [-x, -y])];
}
const oval = (rx: number, ry: number, n: number): V2[] => Array.from({ length: n }, (_, i): V2 => { const a = (i / n) * TAU; return [Math.cos(a) * rx, Math.sin(a) * ry]; });
const moved = (p: V2[], x: number, y: number): V2[] => p.map(([a, b]): V2 => [a + x, b + y]);
/** Round plate for cigarette ends, with the hole they go through. */
function stub(k: Kit, x: number, y: number, z: number, r: number): void {
  k.mat(P.stainless).dot(x, y, r, z, 22); if (!k.near) return; k.mat(PITCH).poly(moved(oval(0.0105, 0.0085, 12), x, y + r * 0.42), z + 0.004);
  k.stroke([[x - r * 0.55, y - r * 0.32], [x + r * 0.2, y - r * 0.08]], r * 0.17, z + 0.004).stroke([[x + r * 0.32, y - r * 0.04], [x + r * 0.55, y + r * 0.035]], r * 0.17, z + 0.004);
}
const TITLE = { align: 'c', weight: 1.05, narrow: 0.86 } as const;

// ---- steel ------------------------------------------------------------------------------------------------------------------------------

/** Half the width and depth of the case; the upper edge of its front. */
const HW = 0.67, HD = 0.262, FACE = 1.15;
/** The roof is one bent sheet, highest over the mouths: [z, y] from the front to the back. */
const ROOF: V2[] = [[-0.29, 1.157], [-0.2, 1.154], [-0.1, 1.145], [0, 1.13], [0.1, 1.108], [0.18, 1.084], [0.24, 1.059], [0.28, 1.037], [0.298, 1.021]];
const roofAt = (z: number): number => { let i = 1; while (i < ROOF.length - 1 && ROOF[i]![0] < z) i++; const a = ROOF[i - 1]!, b = ROOF[i]!; return a[1] + ((b[1] - a[1]) * (z - a[0])) / (b[0] - a[0]); };

interface Steel { body: number; belt: number; roof: number; /** The three wide mouths of 2024 instead of a hole and two slots. */ wide: boolean; dents: readonly Dent[] }
function steel(k: Kit, { body, belt, roof, wide, dents }: Steel): void {
  const mouths = wide ? [-0.415, 0, 0.415].map((x) => moved(k.near ? k.rr(0.36, 0.175, 0.026, 4) : k.rr(0.36, 0.175, 0.026), x, 1.012)) : [moved(oval(0.092, 0.077, k.pick(24, 10, 4)), -0.446, 1.012), ...[-0.06, 0.37].map((x) => moved(lens(0.29, 0.105, 0.08, k.pick(9, 4, 1)), x, 1.012))];
  const side = (yaw: number, out: number, f: (q: Kit) => void): Kit => k.at(m4.trs([Math.sin(yaw) * out, 0, Math.cos(yaw) * out], yaw), f);
  if (!k.mid) { // case, belt, roof, and three dark fields
    k.mat(body).prism('x', [[-HD, 0.03], [HD, 0.03], [HD, 1.02], [-HD, 1.146]], -HW, HW); k.mat(belt).slab(0, 0.606, 0.756, 0, 2 * HW + 0.024, 2 * HD + 0.024, 0, 'yY'); k.mat(roof).prism('x', [[-0.29, 1.146], [0.298, 1.012], [0.298, 1.026], [-0.29, 1.162]], -HW - 0.036, HW + 0.036);
    k.mat(HOLLOW); side(Math.PI, HD + 0.01, (q) => { for (const x of wide ? [-0.415, 0, 0.415] : [-0.446, -0.06, 0.37]) { const w = wide ? 0.35 : x < -0.2 ? 0.16 : 0.26; q.rect(x - w / 2, wide ? 0.928 : 0.945, w, wide ? 0.168 : 0.13); } }); return;
  }
  // the plinth, and the case that shows dark in the gaps between the plates; its top is the floor behind the mouths
  k.mat(body).slab(0, 0, 0.09, 0, 2 * HW - 0.07, 2 * HD - 0.06, k.pick(0.004, 0, 0), 'yY'); k.mat(HOLLOW).slab(0, 0.07, 0.872, 0, 2 * HW - 0.022, 2 * HD - 0.022, 0, 'y');
  for (const [i, yaw] of [Math.PI, 0, TAU / 4, -TAU / 4].entries()) {
    const H = i < 2 ? HW : HD, out = i < 2 ? HD : HW, doors: V2[] = i ? [[-H, H]] : [[-H, -0.003], [0.003, H]];
    side(yaw, out, (q) => {
      for (const [d, [a, b]] of doors.entries()) {
        q.mat(body); plate(q, a, b, 0.082, 0.536, 0, 0.007, i < 1 ? [11, 9] : i < 2 ? [24, 8] : [8, 9], i ? [] : dents.filter(([x]) => (x > 0) === d > 0)); plate(q, a, b, 0.543, 0.594, 0.002, 0.006); if (i < 2) plate(q, a, b, 0.772, i ? roofAt(HD) - 0.004 : 0.87, 0, 0.005);
        const o = 0.012, l = a === -H ? a - o : a, r = b === H ? b + o : b; q.mat(belt); plate(q, l, r, 0.608, 0.756, o, 0.006);
      }
      q.mat(LETTERS); if (i) { const x = i < 2 ? -0.56 : -0.215; word(q, 'Litter', x, 0.648, 0.07, { weight: 1.05, narrow: 0.88, z: 0.0165, keep: true }); arrows(q, x + 0.232, 0.68, 0.041, 0.0165); if (i === 1 && q.near) q.print(-0.57, 0.835, 0.17, 0.034, 2, 7, 0.0045, 0.25); }
    });
    if (i > 1) k.mat(body).prism('x', [[-HD, 0.772], [HD, 0.772], ...(k.near ? [0.235, 0.18, 0.1, 0, -0.1] : [0.1]).map((z): V2 => [z, roofAt(z) - 0.003]).reduce<V2[]>((l, p) => [...l, p], [[HD, roofAt(HD) - 0.003]]), [-HD, roofAt(-HD) - 0.003]], yaw > 0 ? HW - 0.012 : -HW, yaw > 0 ? HW : -HW + 0.012, { bevel: 0.004 });
  }
  // the front above the doors: a plate with holes that stands a little out over them, and the dark room behind
  side(Math.PI, HD, (q) => {
    const z = 0.008, low = 0.876; q.mat(body).poly([[-HW, low], [HW, low], [HW, FACE], [-HW, FACE]], z, mouths); q.g.quad([-HW, low, z], [-HW, low, -0.012], [HW, low, -0.012], [HW, low, z]).quad([HW, low, z], [HW, low, -0.001], [HW, FACE, -0.001], [HW, FACE, z]).quad([-HW, low, -0.001], [-HW, low, z], [-HW, FACE, z], [-HW, FACE, -0.001]); if (q.near) for (const m of mouths) sill(q, m, z, 0.024);
    q.mat(HOLLOW).rect(-HW + 0.012, 0.86, 2 * HW - 0.024, 0.25, -0.32); for (const s of [-1, 1]) { const x = s * (HW - 0.018), a: V3 = [x, 0.86, -0.32], b: V3 = [x, 0.86, 0], c: V3 = [x, 1.11, 0], d: V3 = [x, 1.11, -0.32]; if (s > 0) q.g.quad(a, b, c, d); else q.g.quad(b, a, d, c); } if (q.near) for (const x of wide ? [-0.2075, 0.2075] : [-0.27, 0.155]) q.box(x, 0.985, -0.17, 0.012, 0.235, 0.3, 0);
    // what goes where: the words under the mouths, the pictures on the doors
    q.mat(LETTERS); const names: [number, string][] = wide ? [[-0.415, 'Litter'], [0, 'Litter'], [0.415, 'Recycling']] : [[-0.446, 'Litter'], [-0.06, 'Recycling'], [0.37, 'Recycling']]; for (const [x, s] of names) word(q, s, x, wide ? 0.898 : 0.902, wide ? 0.0225 : 0.025, { ...TITLE, z: z + 0.0045 });
    const h = wide ? 0.06 : 0.068, y = 0.792, p = 0.0045; tidy(q, wide ? -0.215 : -0.446, y, h, p); for (const x of wide ? [0.415] : [-0.06, 0.37]) { drinks(q, x - 0.077, y, h * 0.95, p); arrows(q, x, y + h * 0.44, h * 0.58, p); papers(q, x + 0.083, y - 0.002, h, p); }
    stub(q, -0.43, 0.683, 0.0165, 0.034); if (!q.near) return;
    q.mat(P.stainless).cyl([-0.048, 0.683, 0.01], [-0.048, 0.683, 0.019], 0.0115, 0.0105, 14, 'top').box(-0.062, 0.765, 0.019, 0.066, 0.017, 0.024, 0.004).box(0, 0.882, 0.012, 0.12, 0.01, 0.012, 0.003); q.mat(PITCH).rect(-0.0495, 0.678, 0.003, 0.01, 0.0232);
  });
  // the roof, rolled at its edges and cut round at the back corners
  const row = (z: number, y: number, under: boolean): V3[] => { const c = 0.07, t = Math.max(0, z - (0.302 - c)), w = HW + 0.036 - (c - Math.sqrt(Math.max(0, c * c - t * t))), e = k.near ? 0.008 : 0.004; return under ? [[w, y - 0.006, z], [w - e, y - 0.0085, z], [e - w, y - 0.0085, z], [-w, y - 0.006, z]] : [[w, y - 0.006, z], [w - e, y, z], [e - w, y, z], [-w, y - 0.006, z]]; };
  const bend = k.near ? ROOF : ROOF.filter((_, i) => i % 3 === 0 || i === ROOF.length - 1), first = bend[0]!, last = bend.at(-1)!, all = (under: boolean): V3[][] => [row(first[0] - 0.004, first[1], true).map(([x, , z]): V3 => [x, first[1] - 0.006, z]), ...bend.map(([z, y]) => row(z, y, under)), row(last[0] + 0.004, last[1], true).map(([x, , z]): V3 => [x, last[1] - 0.006, z])];
  k.mat(roof).g.loft(all(false)).loft(all(true), { flip: true }); if (!k.near) return;
  for (let i = 0; i < 20; i++) for (let j = 0; j < 6; j++) { const z = -0.21 + j * 0.084, s = (roofAt(z + 0.01) - roofAt(z - 0.01)) / 0.02, n = v3.norm([0, 1, -s]); stud(k, [-0.608 + i * 0.064, roofAt(z) - 0.0004, z], [0, n[2], -n[1]], [-1, 0, 0], n, 0.0075, 0.004); }
}
/** The steel bin of 2024, black: litter, litter, recycling. The one that stands most often downtown. */
export const bin: PropSpec = { lodDist: [12, 40], maxDist: 210, solid: 0.42, build(k) { steel(k, { body: JET, belt: BELT, roof: JET, wide: true, dents: [[0.44, 0.24, 0.07, 0.011]] }); } };
/** The steel bin of 2015, grey with a dark belt and a sage roof. */
export const bin_steel: PropSpec = { lodDist: [12, 40], maxDist: 210, solid: 0.42, build(k) { steel(k, { body: GREY, belt: SLATE, roof: SAGE, wide: false, dents: [[-0.24, 0.17, 0.06, 0.009], [0.22, 0.42, 0.045, 0.006]] }); } };

// ---- plastic ----------------------------------------------------------------------------------------------------------------------------

/** How far the front and the back bulge. */
const BOW = 0.06, REAR = 0.03;
/** Outlines from the ground up: height, half the width, depth to the front and to the back at the corners, radius of the corners. */
type Row = readonly [number, number, number, number, number];
const LOWER: Row[] = [[0.088, 0.556, 0.2, 0.212, 0.05], [0.097, 0.574, 0.216, 0.228, 0.06], [0.115, 0.583, 0.223, 0.234, 0.065], [0.522, 0.646, 0.264, 0.268, 0.065], [0.53, 0.64, 0.258, 0.262, 0.06]], MIDDLE: Row[] = [[0.538, 0.645, 0.263, 0.267, 0.06], [0.544, 0.652, 0.27, 0.274, 0.065], [0.682, 0.661, 0.277, 0.28, 0.065], [0.688, 0.654, 0.27, 0.273, 0.06]];
const SHOULDER: Row[] = [[0.696, 0.655, 0.271, 0.274, 0.06], [0.703, 0.663, 0.279, 0.281, 0.065], [0.8, 0.667, 0.282, 0.284, 0.07], [0.862, 0.662, 0.277, 0.28, 0.075], [0.903, 0.646, 0.262, 0.267, 0.08], [0.928, 0.62, 0.237, 0.246, 0.08], [0.937, 0.588, 0.206, 0.221, 0.07]];
/** The lid is a turtle's back: high in the middle of its front, falling to both ends and to the back. */
const LID = { hw: 0.705, zf: 0.305, zb: 0.3, r: 0.15, bow: 0.062, back: 0.04 }, MID = -0.03, rimAt = (x: number, z: number): number => 1.19 - 0.17 * Math.min(1.1, Math.abs(x) / 0.705) ** 2.4 - 0.11 * Math.min(1, Math.max(0, (z + 0.41) / 0.74)) ** 1.6;
/** From its rolled edge to the middle: share of the outline, height above the rim. */
const SHELL: V2[] = [[0.93, -0.013], [0.985, -0.02], [1, -0.004], [0.996, 0.012], [0.975, 0.024], [0.93, 0.032], [0.75, 0.044], [0.5, 0.053], [0.25, 0.057]];
/** Where the neck under the lid has its front: depth and slope at x. */
const NECK = { hw: 0.598, zf: 0.222 }, neck = (x: number): { z: number; yaw: number } => ({ z: -(NECK.zf + BOW * (1 - (x / NECK.hw) ** 2)), yaw: Math.atan2((2 * BOW * x) / NECK.hw ** 2, -1) });

/** The plastic bin of 2007 for litter and two kinds of recycling. In charcoal, or in light grey with a pale green lid: the place gives the colour. */
export const bin_pedal: PropSpec = {
  lodDist: [12, 40], maxDist: 210, solid: 0.42,
  build(k) {
    if (!k.mid) {
      const wall = (y0: number, a: V3, y1: number, b: V3): void => { const c = (y: number, [w, f, r]: V3): V3[] => [[w, y, -f], [-w, y, -f], [-w, y, r], [w, y, r]], l = c(y0, a), h = c(y1, b); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; k.g.quad(l[i]!, l[j]!, h[j]!, h[i]!); } };
      k.mat(HULL); wall(0.09, [0.575, 0.265, 0.245], 0.54, [0.65, 0.31, 0.285]); wall(0.69, [0.66, 0.32, 0.3], 0.93, [0.625, 0.27, 0.26]); k.mat(BAND); wall(0.54, [0.655, 0.32, 0.292], 0.69, [0.664, 0.33, 0.3]);
      k.mat(HULL); wall(0.92, [0.58, 0.255, 0.23], 1.1, [0.53, 0.255, 0.2]); for (const [x, m, w] of [[-0.41, PITCH, 0.17], [-0.01, FLAP, 0.3], [0.385, FLAP, 0.28]] as const) k.mat(m).front(-x, 1.02, -0.262, (q) => q.rect(-w / 2, -0.065, w, 0.13));
      const X = [0.7, 0.32, -0.32, -0.7], F = [-0.34, -0.395, -0.395, -0.34], e = (i: number, back: boolean, up: number): V3 => { const z = back ? 0.32 : F[i]!; return [X[i]!, rimAt(X[i]!, z) + up, z]; }; k.mat(BACK); for (let i = 0; i < 3; i++) k.g.quad(e(i, false, 0.035), e(i + 1, false, 0.035), e(i + 1, true, 0.045), e(i, true, 0.045)).quad(e(i, false, -0.015), e(i + 1, false, -0.015), e(i + 1, false, 0.035), e(i, false, 0.035)).quad(e(i + 1, true, -0.015), e(i, true, -0.015), e(i, true, 0.045), e(i + 1, true, 0.045)); return;
    }
    const n = { front: k.pick(12, 4, 1), corner: k.pick(4, 1, 1), end: k.pick(3, 1, 1) }, band = (mat: number, l: Row[]): void => shell(k, mat, (k.near ? l : l.filter((_, i) => i > 0 && i !== 4)).map(([y, hw, zf, zb, r]) => ring({ y, hw, zf, zb, r, bow: BOW, back: REAR }, n)), 36);
    // feet, what shows dark in the gaps, the three bands
    k.mat(PITCH).slab(0, 0, 0.095, -0.01, 0.86, 0.34, k.pick(0.01, 0, 0), 'yY'); shell(k, HOLLOW, [0.5, 0.95].map((y) => ring({ y, hw: 0.636, zf: 0.252, zb: 0.256, r: 0.06, bow: BOW, back: REAR }, n)).map((l, i) => (i ? l.map(([x, , z]): V3 => [x * 0.95, 0.72, z * 0.95]) : l))); band(HULL, LOWER); band(BAND, MIDDLE); band(HULL, SHOULDER);
    // the neck runs up under the lid, the lid hangs over it like a visor
    const under = (l: V3[]): V3[] => l.map(([x, , z]): V3 => [x, rimAt(x, z) - 0.006, z]); shell(k, HULL, [ring({ y: 0.925, ...NECK, zb: 0.226, r: 0.07, bow: BOW, back: REAR }, n), under(ring({ y: 0, hw: 0.588, zf: 0.218, zb: 0.215, r: 0.07, bow: BOW, back: REAR }, n))]);
    const list = k.near ? SHELL : SHELL.filter((_, i) => i === 1 || i === 2 || i === 4 || i === 7), outer = ring({ y: 0, ...LID }, n); shell(k, BACK, list.map(([s, up]) => outer.map(([x, , z]): V3 => { const X = x * s, Z = MID + (z - MID) * s; return [X, rimAt(X, Z) + up, Z]; })), 46, (x, z) => rimAt(x, z) + list.at(-1)![1] + 0.001);
    if (k.near) { const rise = (x: number, z: number): number => { const s = Math.min(1, Math.max(Math.abs(x) / LID.hw, z < MID ? (MID - z) / (LID.zf + LID.bow * (1 - (x / LID.hw) ** 2) + MID) : (z - MID) / (LID.zb + 0.02 - MID))); let i = SHELL.length - 1; while (i > 3 && SHELL[i]![0] < s) i--; const a = SHELL[i]!, b = SHELL[Math.min(SHELL.length - 1, i + 1)]!; return a === b ? a[1] : a[1] + ((b[1] - a[1]) * (s - a[0])) / (b[0] - a[0]); }; for (const s of [-1, 1]) k.mat(BACK).tube(k.path(14, (t) => { const z = -0.345 + 0.6 * t, x = s * (0.262 - 0.05 * t); return [x, rimAt(x, z) + rise(x, z) - 0.0015, z]; }), (t) => 0.0085 * Math.min(1, 0.25 + 5 * t, 0.2 + 5 * (1 - t)), 7, true); }
    // the flaps: black for litter, blue for the rest
    for (const [x, blue] of [[-0.41, false], [-0.01, true], [0.385, true]] as const) { const q0 = neck(-x), shape = blue ? lens(0.305, 0.108, 0.08, k.pick(10, 4, 1)) : oval(0.096, 0.08, k.pick(26, 10, 4)); k.at(m4.mul(m4.translate(-x, 1.02, q0.z), m4.rotY(q0.yaw)), (q) => {
      if (q.near) q.mat(HULL).prism('z', shape.map(([a, b]): V2 => { const l = Math.hypot(a, b); return [a * (1 + 0.009 / l), b * (1 + 0.009 / l)]; }), -0.02, 0.0045, { bevel: 0.003, crease: 50 }); q.mat(blue ? FLAP : PITCH).poly(shape, 0.0095); q.mat(LETTERS); const z = 0.014;
      if (!blue) { tidy(q, 0.004, -0.026, 0.078, z); word(q, 'Litter', 0, -0.053, 0.0165, { ...TITLE, z }); } else { drinks(q, -0.103, -0.031, 0.062, z); arrows(q, 0, 0.018, 0.041, z); papers(q, 0.104, -0.036, 0.066, z); word(q, 'Recycling', 0, -0.056, 0.0145, { ...TITLE, z }); }
    }); }
    if (k.near) k.at(m4.mul(m4.translate(0.02, 1.13, neck(0.02).z), m4.rotY(neck(0.02).yaw)), (q) => { q.mat(ASH).rect(-0.16, -0.012, 0.32, 0.026, 0.0045).mat(LETTERS); word(q, 'Push pedal or flaps to open', 0, -0.004, 0.0125, { ...TITLE, z: 0.009 }); });
    // on the belt: the plate for cigarette ends, the lock; on both ends the word and the arrows
    const on = (x: number, y: number, f: (q: Kit) => void): Kit => { const h = 0.652 + (y - 0.544) * 0.065, z = -(0.27 + (y - 0.544) * 0.05 + BOW * (1 - (x / h) ** 2)); return k.at(m4.mul(m4.translate(-x, y, z), m4.rotY(Math.atan2((-2 * BOW * x) / (h * h), -1))), f); };
    on(-0.317, 0.614, (q) => stub(q, 0, 0, 0.0045, 0.036)); for (const s of [-1, 1]) k.at(m4.mul(m4.translate(s * 0.6605, 0.614, 0), m4.mul(m4.rotY((s * TAU) / 4), m4.rotX(0.064))), (q) => { q.mat(LETTERS); word(q, 'Litter', -0.185, -0.034, 0.068, { weight: 1.05, narrow: 0.88, keep: true }); arrows(q, 0.055, -0.003, 0.04); });
    // the pedal: a silver bow before its whole length, on three struts
    k.mat(P.galv).bar('y', k.path(12, (t) => { const x = 0.415 - 0.83 * t; return [x, 0, -(0.375 + 0.055 * (1 - (x / 0.415) ** 2))]; }).map(([x, , z]): V2 => [x, z]), 0.052, 0.068, 0.1, { bevel: 0.009, crease: 50 }); k.mat(P.dark); for (const x of [-0.14, 0, 0.14]) k.box(x, 0.074, -0.3, 0.03, 0.018, 0.24, 0.003);
    if (!k.near) return; on(-0.612, 0.614, (q) => { q.mat(P.stainless).cyl([0, 0, 0], [0, 0, 0.009], 0.0125, 0.0115, 14, 'top'); q.mat(PITCH).rect(-0.0015, -0.005, 0.003, 0.01, 0.0132); });
    // the studs of the lower band: a finer grid than on steel, all round
    k.mat(HULL); const a = LOWER[2]!, b = LOWER[3]!; for (let j = 0; j < 8; j++) {
      const f = (0.03 + j * 0.05) / (b[0] - a[0]), y = a[0] + (b[0] - a[0]) * f, hw = a[1] + (b[1] - a[1]) * f, zf = a[2] + (b[2] - a[2]) * f, zb = a[3] + (b[3] - a[3]) * f, lean = 0.1;
      for (let i = 0; i < 21; i++) { const x = (i / 10 - 1) * (hw - 0.085); for (const [s, d, bow] of [[-1, zf, BOW], [1, zb, REAR]] as const) { const n = v3.norm([(2 * bow * x) / (hw * hw), -lean, s]), t = v3.norm([s, 0, -n[0]]); stud(k, [x, y, s * (d + bow * (1 - (x / hw) ** 2) - 0.0006)], t, v3.cross(n, t), n, 0.0072, 0.0042); } }
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const n = v3.norm([s, -0.155, 0]), t: V3 = [0, 0, -s]; stud(k, [s * (hw - 0.0006), y, -0.16 + i * 0.064], t, v3.cross(n, t), n, 0.0072, 0.0042); }
    }
  },
};

// ---- parks ------------------------------------------------------------------------------------------------------------------------------

const named = (sign: (k: Kit) => void, name: string): ((k: Kit) => void) => (k) => { k.mat(LETTERS); sign(k); word(k, name, 0, -0.06, 0.034, { align: 'c', weight: 1.15, keep: true }); };
/** Two of the largest carts side by side, blue for what can be used again and black for the rest, chained to a post that says what goes where. */
export const bin_park: PropSpec = {
  lodDist: [12, 42], maxDist: 240, solid: 0.5,
  build(k) {
    k.move(0.412, 0, 0, (q) => wheeled(q, {
      size: HUGE, body: BLUE, dome: 'round', side: named((s) => arrows(s, 0, 0.034, 0.062), 'RECYCLING ONLY'),
      mouth: (m) => { m.mat(PITCH); drinks(m, -0.153, -0.012, 0.062, 0.0105); drinks(m, 0.153, -0.012, 0.062, 0.0105); if (m.near) { word(m, 'BOTTLES', -0.153, -0.046, 0.0125, { ...TITLE, z: 0.0105 }); word(m, 'CANS', 0.153, -0.046, 0.0125, { ...TITLE, z: 0.0105 }); } },
    }), 0.05);
    k.move(-0.412, 0, 0.03, (q) => wheeled(q, { size: HUGE, body: BLACK, dome: 'wide', side: named((s) => sack(s, 0, -0.012, 0.1), 'LITTER ONLY') }), -0.07);
    if (k.near) k.move(0.412, 0.985, -0.4495, (q) => { q.mat(LETTERS).rect(-0.105, -0.03, 0.21, 0.066, 0); q.mat(NO); word(q, 'NO', -0.092, -0.013, 0.034, { weight: 1.5, narrow: 0.95, z: 0.0045 }); q.mat(PITCH); cup(q, -0.004, -0.017, 0.042, 0.0045); sack(q, 0.045, -0.017, 0.042, 0.0045); tidy(q, 0.09, -0.017, 0.042, 0.0045); }, Math.PI + 0.05);
    // the post of square tube with its holes, the sign: teal above, grey below
    const z = 0.47, W = 0.305, y0 = 1.6, y1 = 1.875, y2 = 2.12; if (!k.mid) { k.mat(P.galv).front(0, 0, z, (q) => q.rect(-0.022, 0.9, 0.044, 0.7)); k.front(0, 0, z - 0.03, (q) => { q.mat(ASH).rect(-W / 2, y0, W, y1 - y0); q.mat(TEAL).rect(-W / 2, y1, W, y2 - y1); }); k.mat(P.galv).move(0, 0, z + 0.022, (q) => q.rect(-W / 2, y0, W, y2 - y0)); return; }
    k.mat(P.galv).slab(0, 0, 2.15, z, 0.044, 0.044, k.pick(0.004, 0, 0), 'y'); if (k.near) for (const s of [0, 1]) k.at(m4.trs([0, 0, z + (s ? 0.0265 : -0.0265)], s ? 0 : Math.PI), (q) => { q.mat(HOLLOW); for (let y = 0.9; y < y0 - 0.02; y += 0.0254) q.dot(0, y, 0.0058, 0, 7); });
    k.mat(P.galv).box(0, (y0 + y2) / 2, z - 0.026, W, y2 - y0, 0.004, 0.0015); k.front(0, 0, z - 0.0325, (q) => {
      q.mat(ASH).rect(-W / 2 + 0.003, y0 + 0.003, W - 0.006, y1 - y0 - 0.003); q.mat(TEAL).rect(-W / 2 + 0.003, y1, W - 0.006, y2 - y1 - 0.003); const o = 0.0045, t = 0.009; q.mat(LETTERS); word(q, 'RECYCLING', 0, y2 - 0.049, 0.031, { align: 'c', weight: 1.15, z: o, keep: true }); word(q, 'GARBAGE', 0, y1 - 0.043, 0.027, { align: 'c', weight: 1.15, z: o, keep: true }); arrows(q, 0, y1 + 0.115, 0.036, o);
      for (const s of [-1, 1]) { q.mat(LETTERS).dot(s * 0.1, y1 + 0.13, 0.037, o, 20); for (const y of [y0 + 0.17, y0 + 0.075]) q.dot(s * 0.1, y, 0.034, o, 20); if (!q.near) continue; q.mat(PITCH); drinks(q, s * 0.1, y1 + 0.107, 0.046, t); if (s < 0) { cup(q, -0.1, y0 + 0.149, 0.042, t); tidy(q, -0.1, y0 + 0.052, 0.046, t); } else { sack(q, 0.1, y0 + 0.149, 0.042, t); q.print(0.079, y0 + 0.092, 0.042, 0.034, 4, 3, t, 0.2); } q.mat(LETTERS); word(q, s < 0 ? 'EMPTY CANS' : 'EMPTY BOTTLES', s * 0.1, y1 + 0.074, 0.011, { ...TITLE, z: o }); }
      if (!q.near) return; q.print(-0.055, y1 + 0.052, 0.11, 0.012, 1, 6, o, 0.1); q.print(-0.045, y0 + 0.19, 0.09, 0.1, 6, 11, o, 0.3); q.print(-0.12, y0 + 0.026, 0.24, 0.012, 1, 9, o, 0.05); q.mat(P.stainless); for (const y of [y0 + 0.012, y2 - 0.012]) q.bolt([0, y, 0.002], [0, 0, 1], 0.008, 0.007);
    });
    if (k.near) { k.mat(P.galv); for (const s of [-1, 1]) k.tube(k.path(8, (t) => [s * 0.36 * t, 1.12 - 0.09 * t - 0.12 * Math.sin(t * Math.PI), z - 0.03 - 0.045 * t]), 0.0042, 5); k.torus([0, 1.12, z], [0, 1, 0], 0.036, 0.0045, 14, 5); }
  },
};
